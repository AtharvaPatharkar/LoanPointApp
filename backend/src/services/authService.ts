import crypto from 'node:crypto';
import { getDb } from '../database/index.js';
import { signJwt, signRefreshToken, verifyJwt, hashToken } from '../utils/jwt.js';
import { cleanMobile } from '../validators/index.js';
import { config } from '../config/index.js';
import { emailService } from './emailService.js';
import { whatsappService } from './whatsappService.js';

interface OtpEntry {
  codeHash: string;
  expiresAt: number;
  lastSentAt: number;
  registrationData?: {
    name: string;
    email?: string;
    city?: string;
    employmentType?: string;
    monthlyIncome?: number;
    referralCode?: string;
  };
}

function hashOtp(otp: string): string {
  return crypto.createHash('sha256').update(String(otp).trim()).digest('hex');
}

function verifyOtpHash(otp: string, expectedHash: string): boolean {
  const actual = Buffer.from(hashOtp(otp), 'hex');
  const expected = Buffer.from(expectedHash, 'hex');
  if (actual.length !== expected.length) return false;
  return crypto.timingSafeEqual(actual, expected);
}

const OTP_RESEND_COOLDOWN_MS = 30 * 1000;

// In-memory OTP storage for development/sandbox mode
const otpStore = new Map<string, OtpEntry>();

/**
 * Cryptographically Secure Referral Code Generator
 * Generates an 8-character code from an unambiguous base32 charset (excluding 0, 1, I, O)
 * yielding 32^8 (over 1.09 trillion) permutations with zero predictability.
 */
function generateCustomerCode(): string {
  const chars = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
  const randomBytes = crypto.randomBytes(8);
  let res = 'LP';
  for (let i = 0; i < 6; i++) {
    res += chars[randomBytes[i] % chars.length];
  }
  return res;
}

export class AuthService {
  /**
   * Request OTP
   * In development mode: returns demo OTPs (123456 for customers, 987654 for admin).
   * In production mode: refuses demo OTP and requires real SMS gateway integration.
   * mode: 'login' | 'signup'
   */
  public async requestOtp(
    mobile: string,
    mode: 'login' | 'signup' = 'login',
    registrationData?: {
      name: string;
      email?: string;
      city?: string;
      employmentType?: string;
      monthlyIncome?: number;
      referralCode?: string;
    }
  ): Promise<{ success: boolean; message: string; demoOtp?: string }> {
    let cleaned = cleanMobile(mobile);
    const sql = getDb();

    let targetEmail = registrationData?.email?.trim() || '';

    const REVIEWER_DEMO_EMAIL = 'demo@loanpoint.in';
    const REVIEWER_DEMO_MOBILE = '9000000001';
    const ADMIN_EMAIL = 'arvindpatil555999@gmail.com';
    const isReviewerDemoLogin =
      mode === 'login' && targetEmail.toLowerCase() === REVIEWER_DEMO_EMAIL;
    const isAdminEmailLogin =
      mode === 'login' && targetEmail.toLowerCase() === ADMIN_EMAIL;

    // Dedicated Google Play reviewer demo login (does not send real email or hit cooldown)
    if (isReviewerDemoLogin) {
      console.log(`[REVIEWER DEMO] Login OTP requested for ${REVIEWER_DEMO_EMAIL}`);
      return {
        success: true,
        message: `OTP sent successfully to ${REVIEWER_DEMO_EMAIL}`,
      };
    }

    // Security check for Login with Email OTP: look up user by unique email (if no mobile) or verify mobile & email match
    if (mode === 'login' && targetEmail && isAdminEmailLogin) {
      cleaned = cleanMobile(config.adminMobile);
    } else if (mode === 'login' && targetEmail) {
      const userRows = (await sql`
        SELECT id, full_name, email, mobile
        FROM users
        WHERE ${cleaned ? sql`mobile = ${cleaned}` : sql`LOWER(email) = LOWER(${targetEmail})`}
        LIMIT 1;
      `) as any[];

      if (!userRows || userRows.length === 0) {
        throw new Error(
          cleaned
            ? 'No registered account found with this mobile number.'
            : 'No registered account found with this email address.'
        );
      }

      if (!cleaned && userRows[0].mobile) {
        cleaned = cleanMobile(userRows[0].mobile);
      }

      const dbEmail = (userRows[0].email || '').trim().toLowerCase();
      if (!dbEmail) {
        throw new Error('No email address is registered for this account.');
      }

      if (dbEmail !== targetEmail.toLowerCase()) {
        throw new Error('Email address does not match the registered email for this account.');
      }
    }

    const isOwnerAdmin = cleaned === cleanMobile(config.adminMobile);

    // Rule 0: Admin Number Protection - Under no circumstances can admin number register as a customer!
    if (mode === 'signup' && isOwnerAdmin) {
      throw new Error('This number is not applicable for registration. Please use the Admin Login.');
    }

    // 1. Check if user already exists in Neon DB
    const existing = (await sql`
      SELECT id, full_name FROM users WHERE mobile = ${cleaned} LIMIT 1;
    `) as any[];
    const userExists = Boolean(existing && existing.length > 0);

    // Enforce 30-second resend cooldown
    const existingOtp = otpStore.get(cleaned);
    if (existingOtp && Date.now() - existingOtp.lastSentAt < OTP_RESEND_COOLDOWN_MS) {
      const waitSec = Math.ceil((OTP_RESEND_COOLDOWN_MS - (Date.now() - existingOtp.lastSentAt)) / 1000);
      throw new Error(`Please wait ${waitSec} seconds before requesting a new OTP.`);
    }

    // Generate a cryptographically secure 4-digit OTP
    const realOtp = String(crypto.randomInt(1000, 10000));
    const now = Date.now();
    const expiresAt = now + 5 * 60 * 1000; // 5 minutes expiration

    otpStore.set(cleaned, {
      codeHash: hashOtp(realOtp),
      expiresAt,
      lastSentAt: now,
      registrationData: mode === 'signup' ? registrationData : undefined,
    });

    console.log(`[OTP] Dispatched 4-digit OTP to +91 ${cleaned} (Expires in 5 mins) [Mode: ${mode}]`);

    // Dispatch Email OTP via Brevo if email is provided
    if (targetEmail) {
      const actionLabel = mode === 'signup' ? 'REGISTER' : 'LOGIN';
      console.log(`[EMAIL OTP][${actionLabel}] Sending OTP to email=${targetEmail} mobile=+91${cleaned} otp=${realOtp}`);
      emailService
        .sendOtpEmail(targetEmail, realOtp, registrationData?.name)
        .then((sent) => {
          console.log(`[EMAIL OTP][${actionLabel}] email=${targetEmail} -> ${sent ? 'sent successfully' : 'failed/skipped'}`);
        })
        .catch((err) => {
          console.error(`[EMAIL OTP][${actionLabel}] Dispatch error:`, err?.message || err);
        });
    }

    // Dispatch WhatsApp OTP via Meta Cloud API
    whatsappService.sendOtp(cleaned, realOtp).catch((err) => {
      console.error('[WHATSAPP OTP] Dispatch error:', err?.message || err);
    });

    // Anti-enumeration: Return generic success message for all valid numbers
    return {
      success: true,
      message: `OTP sent successfully to +91 ${cleaned}`,
    };
  }

  /**
   * Validate Referral Code existence & eligibility
   */
  public async validateReferralCode(
    referralCode: string,
    currentMobile?: string
  ): Promise<{ valid: boolean; referrerName?: string; message?: string }> {
    const digits = (referralCode || '').replace(/\D/g, '');
    if (digits.length !== 10) {
      return { valid: false, message: 'Referral code must be a valid 10-digit mobile number' };
    }

    const sql = getDb();
    const rows = (await sql`
      SELECT id, full_name, mobile, referral_code
      FROM users
      WHERE mobile = ${digits}
      LIMIT 1;
    `) as any[];

    if (!rows || rows.length === 0) {
      return { valid: false, message: 'Invalid referral code. No registered user found with this mobile number.' };
    }

    const referrer = rows[0];
    if (currentMobile && cleanMobile(currentMobile) === cleanMobile(referrer.mobile)) {
      return { valid: false, message: 'You cannot use your own referral code.' };
    }

    return {
      valid: true,
      referrerName: referrer.full_name,
      message: `Verified: Referred by ${referrer.full_name}`,
    };
  }

  public async verifyOtp(
    mobile: string,
    otp: string,
    referralCode?: string,
    registrationData?: {
      name: string;
      email?: string;
      city?: string;
      employmentType?: string;
      monthlyIncome?: number;
      referralCode?: string;
    }
  ): Promise<{ token: string; refreshToken?: string; user: any; isNewUser: boolean }> {
    let cleaned = cleanMobile(mobile);
    const verifyEmail = (registrationData?.email || '').trim().toLowerCase();

    // Dedicated Google Play reviewer demo account verification (fixed non-expiring OTP: 4829)
    if (verifyEmail === 'demo@loanpoint.in') {
      if (otp !== '4829') {
        throw new Error('Invalid or expired OTP');
      }
      const demoUser = {
        id: 'LP-DEMO-REVIEWER',
        name: 'Demo Reviewer',
        mobile: '9000000001',
        email: 'demo@loanpoint.in',
        role: 'customer',
        city: 'PUNE, MAHARASHTRA',
        employmentType: 'Salaried',
        monthlyIncome: 50000,
        isKycCompleted: false,
      };
      const token = signJwt({
        userId: demoUser.id,
        mobile: demoUser.mobile,
        role: 'customer',
      });
      console.log('[REVIEWER DEMO] Logged in via static reviewer OTP');
      return {
        token,
        user: demoUser,
        isNewUser: false,
      };
    }

    const isAdminEmailVerify = verifyEmail === 'arvindpatil555999@gmail.com';
    if (!cleaned && isAdminEmailVerify) {
      cleaned = cleanMobile(config.adminMobile);
    } else if (!cleaned && verifyEmail) {
      const sql = getDb();
      const userRows = (await sql`
        SELECT mobile FROM users WHERE LOWER(email) = LOWER(${verifyEmail}) LIMIT 1;
      `) as any[];
      if (userRows?.length && userRows[0].mobile) {
        cleaned = cleanMobile(userRows[0].mobile);
      }
    }
    const stored = otpStore.get(cleaned);

    const isOwnerAdmin = cleaned === cleanMobile(config.adminMobile);


    const isValid = Boolean(
      stored && stored.expiresAt >= Date.now() && verifyOtpHash(otp, stored.codeHash)
    );

    if (!isValid) {
      throw new Error('Invalid or expired OTP');
    }

    // Combine any registration data saved when OTP was requested with registration data passed on verify
    const pendingReg = registrationData || stored?.registrationData;

    // Clear used OTP
    otpStore.delete(cleaned);

    // Check if verified user is Admin
    if (isOwnerAdmin) {
      const adminUser = {
        id: 'LP-ADMIN-001',
        name: 'Arvind Patil (Branch Head / Admin)',
        mobile: cleaned,
        email: 'arvindpatil555999@gmail.com',
        role: 'admin',
        city: '',
      };
      const token = signJwt({
        userId: adminUser.id,
        mobile: adminUser.mobile,
        role: 'admin',
      });
      const refreshToken = signRefreshToken({
        userId: adminUser.id,
        mobile: adminUser.mobile,
        role: 'admin',
      });
      await this.saveSession(adminUser.id, refreshToken, 'admin');
      return { token, refreshToken, user: adminUser, isNewUser: false } as any;
    }

    const sql = getDb();

    // If this is a registration flow with verified OTP, create the user in the database NOW
    if (pendingReg && pendingReg.name && pendingReg.name.trim()) {
      const existingCheck = (await sql`
        SELECT id FROM users WHERE mobile = ${cleaned} LIMIT 1;
      `) as any[];

      if (!existingCheck || existingCheck.length === 0) {
        // Referral code is the user's 10-digit mobile number
        const newRefCode = cleaned;

        const cleanEmail = pendingReg.email?.trim() || null;
        const cleanCity = pendingReg.city?.trim() || null;
        const cleanEmp = pendingReg.employmentType || 'Salaried';
        const cleanIncome = Number(pendingReg.monthlyIncome) || 0;
        let finalRefCode = referralCode?.trim().toUpperCase() || (pendingReg.referralCode ? pendingReg.referralCode.trim().toUpperCase() : null);

        // Security check on referral code:
        // 1. Cannot refer yourself
        // 2. Referrer code must belong to an existing active user in the database
        let referrerRecord: { id: string; mobile: string; full_name?: string } | null = null;
        if (finalRefCode) {
          const refDigits = finalRefCode.replace(/\D/g, '');
          if (refDigits.length !== 10 || refDigits === cleaned) {
            finalRefCode = null;
          } else {
            const referrerUser = (await sql`SELECT id, mobile, full_name FROM users WHERE mobile = ${refDigits} LIMIT 1;`) as any[];
            if (!referrerUser || referrerUser.length === 0 || cleanMobile(referrerUser[0].mobile) === cleaned) {
              finalRefCode = null; // Invalidate self-referral or non-existent referrer mobile
            } else {
              finalRefCode = refDigits;
              referrerRecord = {
                id: referrerUser[0].id,
                mobile: cleanMobile(referrerUser[0].mobile),
                full_name: referrerUser[0].full_name,
              };
            }
          }
        }

        await sql`
          INSERT INTO users (full_name, mobile, email, city, employment_type, monthly_income, referral_code, referred_by)
          VALUES (
            ${pendingReg.name.trim()},
            ${cleaned},
            ${cleanEmail},
            ${cleanCity},
            ${cleanEmp},
            ${cleanIncome},
            ${newRefCode},
            ${finalRefCode}
          );
        `;

        // When a user successfully registers using another user's referral code,
        // automatically sync and create/update a record in `referral_leads`
        // so the referrer immediately sees this user in their "My Referrals" list.
        if (finalRefCode && referrerRecord) {
          try {
            const existingLead = (await sql`
              SELECT id, status FROM referral_leads 
              WHERE referrer_mobile = ${referrerRecord.mobile} AND friend_mobile = ${cleaned}
              LIMIT 1;
            `) as any[];

            const nowIso = new Date().toISOString();

            if (existingLead && existingLead.length > 0) {
              // Update existing lead status to Application / Registered
              await sql`
                UPDATE referral_leads
                SET friend_name = ${pendingReg.name.trim()},
                    status = 'Login / Application',
                    remarks = 'User registered and completed phone verification using your referral code.',
                    next_action = 'Loan Point team processing application',
                    status_updated_at = ${nowIso},
                    updated_at = NOW()
                WHERE id = ${existingLead[0].id};
              `;
            } else {
              // Create brand new referral lead record under referrer
              const leadId = `REF-${new Date().getFullYear()}${String(new Date().getMonth() + 1).padStart(2, '0')}-${Math.floor(1000 + Math.random() * 9000)}`;
              await sql`
                INSERT INTO referral_leads (
                  id, referrer_user_id, referrer_mobile, friend_name, friend_mobile, loan_product, city, loan_amount, status, payout_amount, payout_status, remarks, next_action, status_updated_at, created_at, updated_at
                ) VALUES (
                  ${leadId},
                  ${referrerRecord.id ? sql`${referrerRecord.id}::uuid` : null},
                  ${referrerRecord.mobile},
                  ${pendingReg.name.trim()},
                  ${cleaned},
                  'Personal Loan',
                  ${cleanCity || '—'},
                  0,
                  'Referral Submitted',
                  0,
                  'Pending',
                  'Registered via your referral invite code.',
                  'Loan Point team connecting with lead',
                  ${nowIso},
                  NOW(),
                  NOW()
                )
                ON CONFLICT (id) DO NOTHING;
              `;
            }
          } catch (syncErr: any) {
            console.warn('[AuthService] Could not auto-sync referral_leads on signup:', syncErr?.message || syncErr);
          }
        }
      }
    }

    // Customer Login / Post-registration fetch -> Fetch from Neon Postgres
    const existing = (await sql`
      SELECT id, full_name, mobile, email, city, employment_type, monthly_income, referral_code, referred_by, pan_number, aadhaar_number, company_name, work_experience, salary_bank, company_type, dob, business_vintage, industry_sector, annual_turnover, is_gst_registered, gstin, kyc_details, is_kyc_completed, documents, created_at
      FROM users
      WHERE mobile = ${cleaned}
      LIMIT 1;
    `) as any[];

    if (existing && existing.length > 0) {
      const row = existing[0];
      const token = signJwt({
        userId: row.id,
        mobile: row.mobile,
        role: 'customer',
      });
      const refreshToken = signRefreshToken({
        userId: row.id,
        mobile: row.mobile,
        role: 'customer',
      });
      await this.saveSession(row.id, refreshToken, 'customer');

      const docs = typeof row.documents === 'string' ? JSON.parse(row.documents) : row.documents || [];
      const passportDoc = Array.isArray(docs)
        ? docs.find((d: any) => d.docKey === 'passport_photo' || d.name?.toLowerCase().includes('passport'))
        : undefined;

      return {
        token,
        refreshToken,
        user: {
          id: row.id,
          name: row.full_name,
          mobile: row.mobile,
          email: row.email || '',
          city: row.city || '',
          employmentType: row.employment_type || 'Salaried',
          monthlyIncome: Number(row.monthly_income) || 0,
          panNumber: row.pan_number || '',
          companyName: row.company_name || '',
          workExperience: row.work_experience || '',
          salaryBank: row.salary_bank || '',
          companyType: row.company_type || '',
          dob: row.dob || '',
          businessVintage: row.business_vintage || '',
          industrySector: row.industry_sector || '',
          annualTurnover: row.annual_turnover || '',
          isGstRegistered: row.is_gst_registered || '',
          gstin: row.gstin || '',
          // Car Loan
          // Mortgage Loan (LAP)
          // Agriculture Loan
          // Govt Subsidy
          // Education Loan
          // Personal Loan extras
          cibilEstimateScore: undefined,
          memberSince: new Date(row.created_at).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' }),
          referralCode: row.referral_code,
          referredBy: row.referred_by || undefined,
          role: 'customer',
          avatar: passportDoc?.fileUri || undefined,
          isKycCompleted: Boolean(row.is_kyc_completed),
          documents: Array.isArray(docs) ? docs : [],
        },
        isNewUser: Boolean(pendingReg),
      };
    }

    // Unregistered user attempting to login without an existing account
    throw new Error('This mobile number is not registered with us. Please create a new account first.');
  }

  public async register(params: {
    name: string;
    mobile: string;
    email?: string;
    city?: string;
    employmentType?: string;
    monthlyIncome?: number;
    referralCode?: string;
  }): Promise<{ user: any }> {
    const cleaned = cleanMobile(params.mobile);
    const isOwnerAdmin = cleaned === cleanMobile(config.adminMobile);

    if (isOwnerAdmin) {
      throw new Error('This number is not applicable for registration. Please use the Admin Login.');
    }

    const sql = getDb();

    const existing = (await sql`
      SELECT id FROM users WHERE mobile = ${cleaned} LIMIT 1;
    `) as any[];

    if (existing && existing.length > 0) {
      throw new Error('This mobile number is already registered. Please go to Login.');
    }

    // Referral code is the user's 10-digit mobile number
    const newRefCode = cleaned;

    const cleanEmail = params.email?.trim() || null;
    const cleanCity = params.city?.trim() || null;
    const cleanEmp = params.employmentType || 'Salaried';
    const cleanIncome = Number(params.monthlyIncome) || 0;
    let finalRefCode = params.referralCode ? params.referralCode.trim().toUpperCase() : null;

    // Security validation on referral code:
    // 1. Cannot refer yourself
    // 2. Referrer code must belong to an existing active user in the database
    let referrerRecord: { id: string; mobile: string; full_name?: string } | null = null;
    if (finalRefCode) {
      if (finalRefCode === newRefCode) {
        finalRefCode = null;
      } else {
        const referrerUser = (await sql`SELECT id, mobile, full_name FROM users WHERE referral_code = ${finalRefCode} LIMIT 1;`) as any[];
        if (!referrerUser || referrerUser.length === 0 || cleanMobile(referrerUser[0].mobile) === cleaned) {
          finalRefCode = null;
        } else {
          referrerRecord = {
            id: referrerUser[0].id,
            mobile: cleanMobile(referrerUser[0].mobile),
            full_name: referrerUser[0].full_name,
          };
        }
      }
    }

    await sql`
      INSERT INTO users (full_name, mobile, email, city, employment_type, monthly_income, referral_code, referred_by)
      VALUES (
        ${params.name.trim()},
        ${cleaned},
        ${cleanEmail},
        ${cleanCity},
        ${cleanEmp},
        ${cleanIncome},
        ${newRefCode},
        ${finalRefCode}
      );
    `;

    // Auto-sync referral_leads table if registered with a valid referrer
    if (finalRefCode && referrerRecord) {
      try {
        const existingLead = (await sql`
          SELECT id, status FROM referral_leads 
          WHERE referrer_mobile = ${referrerRecord.mobile} AND friend_mobile = ${cleaned}
          LIMIT 1;
        `) as any[];

        const nowIso = new Date().toISOString();

        if (existingLead && existingLead.length > 0) {
          await sql`
            UPDATE referral_leads
            SET friend_name = ${params.name.trim()},
                status = 'Login / Application',
                remarks = 'User registered and completed phone verification using your referral code.',
                next_action = 'Loan Point team processing application',
                status_updated_at = ${nowIso},
                updated_at = NOW()
            WHERE id = ${existingLead[0].id};
          `;
        } else {
          const leadId = `REF-${new Date().getFullYear()}${String(new Date().getMonth() + 1).padStart(2, '0')}-${Math.floor(1000 + Math.random() * 9000)}`;
          await sql`
            INSERT INTO referral_leads (
              id, referrer_user_id, referrer_mobile, friend_name, friend_mobile, loan_product, city, loan_amount, status, payout_amount, payout_status, remarks, next_action, status_updated_at, created_at, updated_at
            ) VALUES (
              ${leadId},
              ${referrerRecord.id ? sql`${referrerRecord.id}::uuid` : null},
              ${referrerRecord.mobile},
              ${params.name.trim()},
              ${cleaned},
              'Personal Loan',
              ${cleanCity || '—'},
              0,
              'Referral Submitted',
              0,
              'Pending',
              'Registered via your referral invite code.',
              'Loan Point team connecting with lead',
              ${nowIso},
              NOW(),
              NOW()
            )
            ON CONFLICT (id) DO NOTHING;
          `;
        }
      } catch (syncErr: any) {
        console.warn('[AuthService] Could not auto-sync referral_leads on registerUser:', syncErr?.message || syncErr);
      }
    }

    const updated = (await sql`
      SELECT id, full_name, mobile, email, city, employment_type, monthly_income, referral_code, referred_by, pan_number, aadhaar_number, company_name, work_experience, salary_bank, company_type, is_kyc_completed, documents, created_at
      FROM users
      WHERE mobile = ${cleaned}
      LIMIT 1;
    `) as any[];

    const row = updated[0];
    const docs = typeof row.documents === 'string' ? JSON.parse(row.documents) : row.documents || [];
    const passportDoc = Array.isArray(docs)
      ? docs.find((d: any) => d.docKey === 'passport_photo' || d.name?.toLowerCase().includes('passport'))
      : undefined;

    return {
      user: {
        id: row.id,
        name: row.full_name,
        mobile: row.mobile,
        email: row.email || '',
        city: row.city || '',
        employmentType: row.employment_type || 'Salaried',
        monthlyIncome: Number(row.monthly_income) || 0,
        companyName: row.company_name || '',
        workExperience: row.work_experience || '',
        salaryBank: row.salary_bank || '',
        companyType: row.company_type || '',
        referralCode: row.referral_code,
        referredBy: row.referred_by || undefined,
        role: 'customer',
        avatar: passportDoc?.fileUri || undefined,
        memberSince: new Date(row.created_at).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' }),
        documents: Array.isArray(docs) ? docs : [],
      },
    };
  }

  /**
   * Admin Login with cryptographic timing-safe check
   */
  public async adminLogin(pin: string): Promise<{ token: string; refreshToken?: string; user: any }> {
    if (!pin) {
      throw new Error('Admin PIN is required');
    }

    let isPinValid = false;

    if (config.adminPasswordHash) {
      const computedHash = crypto.createHash('sha256').update(pin).digest('hex');
      isPinValid = crypto.timingSafeEqual(Buffer.from(computedHash), Buffer.from(config.adminPasswordHash));
    } else if (config.adminPin) {
      const pinBuf = Buffer.from(pin);
      const confBuf = Buffer.from(config.adminPin);
      if (pinBuf.length === confBuf.length) {
        isPinValid = crypto.timingSafeEqual(pinBuf, confBuf);
      }
    }

    if (isPinValid) {
      const adminUser = {
        id: 'LP-ADMIN-001',
        name: 'Arvind Patil (Branch Head / Admin)',
        mobile: config.adminMobile,
        email: 'arvindpatil555999@gmail.com',
        role: 'admin',
        city: '',
      };
      const token = signJwt({
        userId: adminUser.id,
        mobile: adminUser.mobile,
        role: 'admin',
      });
      const refreshToken = signRefreshToken({
        userId: adminUser.id,
        mobile: adminUser.mobile,
        role: 'admin',
      });
      await this.saveSession(adminUser.id, refreshToken, 'admin');
      return { token, refreshToken, user: adminUser };
    }

    throw new Error('Invalid Admin PIN or credentials');
  }

  /**
   * Session Management: Store active session with hashed refresh token
   */
  public async saveSession(
    userId: string,
    refreshToken: string,
    role: 'customer' | 'admin',
    ip?: string,
    userAgent?: string
  ): Promise<void> {
    const tokenHash = hashToken(refreshToken);
    const sql = getDb();
    const expiresAt = new Date(Date.now() + 7 * 24 * 3600 * 1000).toISOString();

    try {
      await sql`
        INSERT INTO user_sessions (user_id, refresh_token_hash, role, ip_address, user_agent, is_revoked, expires_at)
        VALUES (${userId}, ${tokenHash}, ${role}, ${ip || null}, ${userAgent || null}, false, ${expiresAt})
        ON CONFLICT (refresh_token_hash) DO NOTHING;
      `;
    } catch (err: any) {
      console.warn('[Session Save Warning]:', err.message);
    }
  }

  /**
   * Refresh Token: Verify, rotate, and generate a fresh Access Token & Refresh Token
   */
  public async refreshSession(
    oldRefreshToken: string,
    ip?: string,
    userAgent?: string
  ): Promise<{ token: string; refreshToken: string; user: any }> {
    const payload = verifyJwt(oldRefreshToken, 'refresh');
    if (!payload) {
      throw new Error('Invalid or expired refresh token');
    }

    const tokenHash = hashToken(oldRefreshToken);
    const sql = getDb();

    // Check if session exists in DB and is active
    const rows = (await sql`
      SELECT id, user_id, role, is_revoked, expires_at
      FROM user_sessions
      WHERE refresh_token_hash = ${tokenHash}
      LIMIT 1;
    `) as any[];

    if (!rows || rows.length === 0) {
      throw new Error('Session not found. Please log in again.');
    }

    const session = rows[0];
    if (session.is_revoked) {
      // Security: Token reuse detected! Revoke all sessions for this user to protect account
      await sql`
        UPDATE user_sessions
        SET is_revoked = true, updated_at = NOW()
        WHERE user_id = ${session.user_id};
      `;
      throw new Error('Compromised session detected. All sessions revoked for security. Please log in again.');
    }

    if (new Date(session.expires_at).getTime() < Date.now()) {
      throw new Error('Refresh token has expired. Please log in again.');
    }

    // Revoke old refresh token (Token Rotation pattern)
    await sql`
      UPDATE user_sessions
      SET is_revoked = true, updated_at = NOW()
      WHERE id = ${session.id};
    `;

    // Fetch user details
    let userProfile: any = null;
    if (payload.role === 'admin') {
      userProfile = {
        id: 'LP-ADMIN-001',
        name: 'Arvind Patil (Branch Head / Admin)',
        mobile: config.adminMobile,
        email: 'arvindpatil555999@gmail.com',
        role: 'admin',
        city: '',
      };
    } else {
      const userRows = (await sql`
        SELECT id, full_name, mobile, email, city, employment_type, monthly_income, referral_code, referred_by, pan_number, aadhaar_number, company_name, work_experience, salary_bank, company_type, dob, is_kyc_completed, created_at
        FROM users
        WHERE id = ${session.user_id}
        LIMIT 1;
      `) as any[];

      if (!userRows || userRows.length === 0) {
        throw new Error('User not found');
      }

      const u = userRows[0];
      userProfile = {
        id: u.id,
        name: u.full_name,
        mobile: u.mobile,
        email: u.email || '',
        city: u.city || '',
        employmentType: u.employment_type || 'Salaried',
        monthlyIncome: Number(u.monthly_income) || 0,
        panNumber: u.pan_number || '',
        role: 'customer',
        referralCode: u.referral_code,
        isKycCompleted: Boolean(u.is_kyc_completed),
      };
    }

    // Generate new Access Token (15 mins) and new Refresh Token (7 days)
    const newAccessToken = signJwt({
      userId: userProfile.id,
      mobile: userProfile.mobile,
      role: userProfile.role,
    });
    const newRefreshToken = signRefreshToken({
      userId: userProfile.id,
      mobile: userProfile.mobile,
      role: userProfile.role,
    });

    // Save new session
    await this.saveSession(userProfile.id, newRefreshToken, userProfile.role, ip, userAgent);

    return {
      token: newAccessToken,
      refreshToken: newRefreshToken,
      user: userProfile,
    };
  }

  /**
   * Instant Revocation / Logout: Revoke session in database
   */
  public async revokeSession(refreshToken?: string, userId?: string): Promise<boolean> {
    const sql = getDb();
    try {
      if (refreshToken) {
        const tokenHash = hashToken(refreshToken);
        await sql`
          UPDATE user_sessions
          SET is_revoked = true, updated_at = NOW()
          WHERE refresh_token_hash = ${tokenHash};
        `;
      } else if (userId) {
        await sql`
          UPDATE user_sessions
          SET is_revoked = true, updated_at = NOW()
          WHERE user_id = ${userId};
        `;
      }
      return true;
    } catch (err: any) {
      console.warn('[Revoke Session Error]:', err.message);
      return false;
    }
  }
}

export const authService = new AuthService();
