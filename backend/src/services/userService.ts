import { getDb } from '../database/index.js';
import { logDatabaseUpdate } from '../utils/profileLogger.js';
import { cleanMobile } from '../validators/index.js';

export class UserService {
  public async getProfileByUserId(userId: string): Promise<any | null> {
    const sql = getDb();
    const rows = (await sql`
      SELECT id, full_name, mobile, email, city, state, gender, employment_type, monthly_income, referral_code, referred_by, pan_number, aadhaar_number, company_name, work_experience, salary_bank, company_type, dob, business_vintage, industry_sector, annual_turnover, is_gst_registered, gstin, business_premises, has_udyam_number, udyam_reg_number, business_address_line1, business_address_line2, business_landmark, business_state, business_city, business_pincode, business_start_date, official_business_email, employment_address_line1, employment_address_line2, employment_landmark, employment_state, employment_city, employment_pin, employment_applicant_designation, employment_applicant_date_of_joining, employment_reporting_auth_name, employment_reporting_auth_mobile, employment_reporting_auth_designation, educational_qualification, mothers_name, marital_status, spouse_name, spouse_dob, spouse_profile, number_of_dependents, bank_branch_name, bank_account_number, bank_account_type, bank_account_since, current_address_line1, current_address_line2, current_landmark, current_state, current_city, current_pincode, residence_type, residence_since, permanent_address_line1, permanent_address_line2, permanent_landmark, permanent_state, permanent_city, permanent_pincode, ref1_name, ref1_mobile, ref1_relation, ref1_designation, ref1_city, ref2_name, ref2_mobile, ref2_relation, ref2_designation, ref2_city, has_existing_loan, existing_loans, required_loan_amount, is_kyc_completed, documents, created_at, updated_at
      FROM users
      WHERE id = ${userId}
      LIMIT 1;
    `) as any[];
    if (!rows || rows.length === 0) return null;
    return this.mapUserRow(rows[0]);
  }

  public async getProfileByMobile(mobile: string): Promise<any | null> {
    const cleaned = cleanMobile(mobile);
    const sql = getDb();
    const rows = (await sql`
      SELECT id, full_name, mobile, email, city, state, gender, employment_type, monthly_income, referral_code, referred_by, pan_number, aadhaar_number, company_name, work_experience, salary_bank, company_type, dob, business_vintage, industry_sector, annual_turnover, is_gst_registered, gstin, business_premises, has_udyam_number, udyam_reg_number, business_address_line1, business_address_line2, business_landmark, business_state, business_city, business_pincode, business_start_date, official_business_email, employment_address_line1, employment_address_line2, employment_landmark, employment_state, employment_city, employment_pin, employment_applicant_designation, employment_applicant_date_of_joining, employment_reporting_auth_name, employment_reporting_auth_mobile, employment_reporting_auth_designation, educational_qualification, mothers_name, marital_status, spouse_name, spouse_dob, spouse_profile, number_of_dependents, bank_branch_name, bank_account_number, bank_account_type, bank_account_since, current_address_line1, current_address_line2, current_landmark, current_state, current_city, current_pincode, residence_type, residence_since, permanent_address_line1, permanent_address_line2, permanent_landmark, permanent_state, permanent_city, permanent_pincode, ref1_name, ref1_mobile, ref1_relation, ref1_designation, ref1_city, ref2_name, ref2_mobile, ref2_relation, ref2_designation, ref2_city, has_existing_loan, existing_loans, required_loan_amount, is_kyc_completed, documents, created_at, updated_at
      FROM users
      WHERE mobile = ${cleaned}
      LIMIT 1;
    `) as any[];
    if (!rows || rows.length === 0) return null;
    return this.mapUserRow(rows[0]);
  }

  public async updateProfile(mobile: string, updates: any): Promise<any> {
    const cleaned = cleanMobile(mobile);
    const sql = getDb();

    const cleanAadhaar = updates.aadhaarNumber ? updates.aadhaarNumber.replace(/\D/g, '') : '';
    const fullAadhaar = cleanAadhaar.length === 12 ? cleanAadhaar : (updates.aadhaar_number || null);
    const lastFour = cleanAadhaar.length >= 4 ? cleanAadhaar.slice(-4) : (updates.aadhaar_last_four || null);
    const docsJson = (Array.isArray(updates.documents) && updates.documents.length > 0)
      ? JSON.stringify(updates.documents)
      : null;
    const isComplete = Boolean(
      updates.city &&
      updates.panNumber &&
      Number(updates.monthlyIncome) > 0 &&
      fullAadhaar &&
      fullAadhaar.length === 12
    );

    await sql`
      UPDATE users
      SET full_name = CASE WHEN ${updates.name || updates.fullName || ''} <> '' THEN ${updates.name || updates.fullName} ELSE full_name END,
          email = CASE WHEN ${updates.email || ''} <> '' THEN ${updates.email} ELSE email END,
          city = CASE WHEN ${updates.city || ''} <> '' THEN ${updates.city} ELSE city END,
          employment_type = CASE WHEN ${updates.employmentType || ''} <> '' THEN ${updates.employmentType} ELSE employment_type END,
          monthly_income = CASE WHEN ${updates.monthlyIncome !== undefined && updates.monthlyIncome !== null} THEN ${Number(updates.monthlyIncome) || 0} ELSE monthly_income END,
          pan_number = CASE WHEN ${updates.panNumber || ''} <> '' THEN ${updates.panNumber} ELSE pan_number END,
          aadhaar_number = CASE WHEN ${fullAadhaar || ''} <> '' THEN ${fullAadhaar} ELSE aadhaar_number END,
          company_name = CASE WHEN ${updates.companyName || ''} <> '' THEN ${updates.companyName} ELSE company_name END,
          work_experience = CASE WHEN ${updates.workExperience || ''} <> '' THEN ${updates.workExperience} ELSE work_experience END,
          salary_bank = CASE WHEN ${updates.salaryBank || updates.bankName || ''} <> '' THEN ${updates.salaryBank || updates.bankName} ELSE salary_bank END,
          company_type = CASE WHEN ${updates.companyType || ''} <> '' THEN ${updates.companyType} ELSE company_type END,
          dob = CASE WHEN ${updates.dob || ''} <> '' THEN ${updates.dob} ELSE dob END,
          business_vintage = CASE WHEN ${updates.businessVintage || ''} <> '' THEN ${updates.businessVintage} ELSE business_vintage END,
          industry_sector = CASE WHEN ${updates.industrySector || updates.industryType || ''} <> '' THEN ${updates.industrySector || updates.industryType} ELSE industry_sector END,
          annual_turnover = CASE WHEN ${updates.annualTurnover || ''} <> '' THEN ${updates.annualTurnover} ELSE annual_turnover END,
          is_gst_registered = CASE WHEN ${updates.isGstRegistered || updates.hasGstRegistration || ''} <> '' THEN ${updates.isGstRegistered || updates.hasGstRegistration} ELSE is_gst_registered END,
          gstin = CASE WHEN ${updates.gstin || updates.gstNumber || ''} <> '' THEN ${updates.gstin || updates.gstNumber} ELSE gstin END,
          required_loan_amount = CASE WHEN ${updates.requiredLoanAmount || ''} <> '' THEN ${updates.requiredLoanAmount} ELSE required_loan_amount END,
          state = CASE WHEN ${updates.state || ''} <> '' THEN ${updates.state} ELSE state END,
          gender = CASE WHEN ${updates.gender || ''} <> '' THEN ${updates.gender} ELSE gender END,
          business_address_line1 = CASE WHEN ${updates.businessAddressLine1 || ''} <> '' THEN ${updates.businessAddressLine1} ELSE business_address_line1 END,
          business_address_line2 = CASE WHEN ${Array.isArray(updates.clearFields) && updates.clearFields.includes('businessAddressLine2')} THEN '' WHEN ${updates.businessAddressLine2 || ''} <> '' THEN ${updates.businessAddressLine2} ELSE business_address_line2 END,
          business_landmark = CASE WHEN ${Array.isArray(updates.clearFields) && updates.clearFields.includes('businessLandmark')} THEN '' WHEN ${updates.businessLandmark || ''} <> '' THEN ${updates.businessLandmark} ELSE business_landmark END,
          business_state = CASE WHEN ${updates.businessState || ''} <> '' THEN ${updates.businessState} ELSE business_state END,
          business_city = CASE WHEN ${updates.businessCity || ''} <> '' THEN ${updates.businessCity} ELSE business_city END,
          business_pincode = CASE WHEN ${updates.businessPincode || ''} <> '' THEN ${updates.businessPincode} ELSE business_pincode END,
          business_start_date = CASE WHEN ${updates.businessStartDate || ''} <> '' THEN ${updates.businessStartDate} ELSE business_start_date END,
          official_business_email = CASE WHEN ${Array.isArray(updates.clearFields) && updates.clearFields.includes('officialBusinessEmail')} THEN '' WHEN ${updates.officialBusinessEmail || ''} <> '' THEN ${updates.officialBusinessEmail} ELSE official_business_email END,
          employment_address_line1 = CASE WHEN ${updates.employmentAddressLine1 || ''} <> '' THEN ${updates.employmentAddressLine1} ELSE employment_address_line1 END,
          employment_address_line2 = CASE WHEN ${Array.isArray(updates.clearFields) && updates.clearFields.includes('employmentAddressLine2')} THEN '' WHEN ${updates.employmentAddressLine2 || ''} <> '' THEN ${updates.employmentAddressLine2} ELSE employment_address_line2 END,
          employment_landmark = CASE WHEN ${Array.isArray(updates.clearFields) && updates.clearFields.includes('employmentLandmark')} THEN '' WHEN ${updates.employmentLandmark || ''} <> '' THEN ${updates.employmentLandmark} ELSE employment_landmark END,
          employment_state = CASE WHEN ${updates.employmentState || ''} <> '' THEN ${updates.employmentState} ELSE employment_state END,
          employment_city = CASE WHEN ${updates.employmentCity || ''} <> '' THEN ${updates.employmentCity} ELSE employment_city END,
          employment_pin = CASE WHEN ${updates.employmentPin || ''} <> '' THEN ${updates.employmentPin} ELSE employment_pin END,
          employment_applicant_designation = CASE WHEN ${updates.employmentApplicantDesignation || ''} <> '' THEN ${updates.employmentApplicantDesignation} ELSE employment_applicant_designation END,
          employment_applicant_date_of_joining = CASE WHEN ${updates.employmentApplicantDateOfJoining || ''} <> '' THEN ${updates.employmentApplicantDateOfJoining} ELSE employment_applicant_date_of_joining END,
          employment_reporting_auth_name = CASE WHEN ${updates.employmentReportingAuthName || ''} <> '' THEN ${updates.employmentReportingAuthName} ELSE employment_reporting_auth_name END,
          employment_reporting_auth_mobile = CASE WHEN ${updates.employmentReportingAuthMobile || ''} <> '' THEN ${updates.employmentReportingAuthMobile} ELSE employment_reporting_auth_mobile END,
          employment_reporting_auth_designation = CASE WHEN ${updates.employmentReportingAuthDesignation || ''} <> '' THEN ${updates.employmentReportingAuthDesignation} ELSE employment_reporting_auth_designation END,
          educational_qualification = CASE WHEN ${updates.educationalQualification || ''} <> '' THEN ${updates.educationalQualification} ELSE educational_qualification END,
          mothers_name = CASE WHEN ${updates.mothersName || ''} <> '' THEN ${updates.mothersName} ELSE mothers_name END,
          marital_status = CASE WHEN ${updates.maritalStatus || ''} <> '' THEN ${updates.maritalStatus} ELSE marital_status END,
          spouse_name = CASE WHEN ${Array.isArray(updates.clearFields) && updates.clearFields.includes('spouseName')} THEN '' WHEN ${updates.spouseName || ''} <> '' THEN ${updates.spouseName} ELSE spouse_name END,
          spouse_dob = CASE WHEN ${updates.spouseDob || ''} <> '' THEN ${updates.spouseDob} ELSE spouse_dob END,
          spouse_profile = CASE WHEN ${updates.spouseProfile || ''} <> '' THEN ${updates.spouseProfile} ELSE spouse_profile END,
          number_of_dependents = CASE WHEN ${updates.numberOfDependents || ''} <> '' THEN ${updates.numberOfDependents} ELSE number_of_dependents END,
          bank_branch_name = CASE WHEN ${updates.bankBranchName || ''} <> '' THEN ${updates.bankBranchName} ELSE bank_branch_name END,
          bank_account_number = CASE WHEN ${updates.bankAccountNumber || ''} <> '' THEN ${updates.bankAccountNumber} ELSE bank_account_number END,
          bank_account_type = CASE WHEN ${updates.bankAccountType || ''} <> '' THEN ${updates.bankAccountType} ELSE bank_account_type END,
          bank_account_since = CASE WHEN ${updates.bankAccountSince || ''} <> '' THEN ${updates.bankAccountSince} ELSE bank_account_since END,
          current_address_line1 = CASE WHEN ${updates.currentAddressLine1 || ''} <> '' THEN ${updates.currentAddressLine1} ELSE current_address_line1 END,
          current_address_line2 = CASE WHEN ${Array.isArray(updates.clearFields) && updates.clearFields.includes('currentAddressLine2')} THEN '' WHEN ${updates.currentAddressLine2 || ''} <> '' THEN ${updates.currentAddressLine2} ELSE current_address_line2 END,
          current_landmark = CASE WHEN ${Array.isArray(updates.clearFields) && updates.clearFields.includes('currentLandmark')} THEN '' WHEN ${updates.currentLandmark || ''} <> '' THEN ${updates.currentLandmark} ELSE current_landmark END,
          current_state = CASE WHEN ${updates.currentState || ''} <> '' THEN ${updates.currentState} ELSE current_state END,
          current_city = CASE WHEN ${updates.currentCity || ''} <> '' THEN ${updates.currentCity} ELSE current_city END,
          current_pincode = CASE WHEN ${updates.currentPincode || ''} <> '' THEN ${updates.currentPincode} ELSE current_pincode END,
          residence_type = CASE WHEN ${updates.residenceType || ''} <> '' THEN ${updates.residenceType} ELSE residence_type END,
          residence_since = CASE WHEN ${updates.residenceSince || ''} <> '' THEN ${updates.residenceSince} ELSE residence_since END,
          permanent_address_line1 = CASE WHEN ${updates.permanentAddressLine1 || ''} <> '' THEN ${updates.permanentAddressLine1} ELSE permanent_address_line1 END,
          permanent_address_line2 = CASE WHEN ${Array.isArray(updates.clearFields) && updates.clearFields.includes('permanentAddressLine2')} THEN '' WHEN ${updates.permanentAddressLine2 || ''} <> '' THEN ${updates.permanentAddressLine2} ELSE permanent_address_line2 END,
          permanent_landmark = CASE WHEN ${Array.isArray(updates.clearFields) && updates.clearFields.includes('permanentLandmark')} THEN '' WHEN ${updates.permanentLandmark || ''} <> '' THEN ${updates.permanentLandmark} ELSE permanent_landmark END,
          permanent_state = CASE WHEN ${updates.permanentState || ''} <> '' THEN ${updates.permanentState} ELSE permanent_state END,
          permanent_city = CASE WHEN ${updates.permanentCity || ''} <> '' THEN ${updates.permanentCity} ELSE permanent_city END,
          permanent_pincode = CASE WHEN ${updates.permanentPincode || ''} <> '' THEN ${updates.permanentPincode} ELSE permanent_pincode END,
          documents = CASE WHEN ${docsJson || ''} <> '' THEN ${docsJson}::jsonb ELSE documents END,
          is_kyc_completed = CASE WHEN ${isComplete} THEN TRUE ELSE is_kyc_completed END,
          updated_at = NOW()
      WHERE mobile = ${cleaned};
    `;

    logDatabaseUpdate({ mobile: cleaned, fieldCount: Object.keys(updates || {}).length, success: true });
    return await this.getProfileByMobile(cleaned);
  }

  public async getAllUsers(): Promise<any[]> {
    const sql = getDb();
    const rows = (await sql`
      SELECT id, full_name, mobile, email, city, state, gender, employment_type, monthly_income, referral_code, referred_by, pan_number, aadhaar_number, company_name, work_experience, salary_bank, company_type, dob, business_vintage, industry_sector, annual_turnover, is_gst_registered, gstin, business_premises, has_udyam_number, udyam_reg_number, business_address_line1, business_address_line2, business_landmark, business_state, business_city, business_pincode, business_start_date, official_business_email, employment_address_line1, employment_address_line2, employment_landmark, employment_state, employment_city, employment_pin, employment_applicant_designation, employment_applicant_date_of_joining, employment_reporting_auth_name, employment_reporting_auth_mobile, employment_reporting_auth_designation, educational_qualification, mothers_name, marital_status, spouse_name, spouse_dob, spouse_profile, number_of_dependents, bank_branch_name, bank_account_number, bank_account_type, bank_account_since, current_address_line1, current_address_line2, current_landmark, current_state, current_city, current_pincode, residence_type, residence_since, permanent_address_line1, permanent_address_line2, permanent_landmark, permanent_state, permanent_city, permanent_pincode, ref1_name, ref1_mobile, ref1_relation, ref1_designation, ref1_city, ref2_name, ref2_mobile, ref2_relation, ref2_designation, ref2_city, has_existing_loan, existing_loans, required_loan_amount, is_kyc_completed, documents, created_at, updated_at
      FROM users
      ORDER BY created_at DESC;
    `) as any[];
    return rows.map((r: any) => this.mapUserRow(r));
  }

  public async adminUpdateUser(userId: string, updates: any): Promise<any | null> {
    const sql = getDb();
    const cleanAadhaar = updates.aadhaarNumber ? updates.aadhaarNumber.replace(/\D/g, '') : '';
    const fullAadhaar = cleanAadhaar.length === 12 ? cleanAadhaar : (updates.aadhaar_number || null);
    const lastFour = cleanAadhaar.length >= 4 ? cleanAadhaar.slice(-4) : (updates.aadhaar_last_four || null);
    const docsJson = (Array.isArray(updates.documents) && updates.documents.length > 0)
      ? JSON.stringify(updates.documents)
      : null;
    const isKyc = updates.isKycCompleted !== undefined ? Boolean(updates.isKycCompleted) : null;

    await sql`
      UPDATE users
      SET full_name = CASE WHEN ${updates.name || updates.fullName || ''} <> '' THEN ${updates.name || updates.fullName} ELSE full_name END,
          email = CASE WHEN ${updates.email || ''} <> '' THEN ${updates.email} ELSE email END,
          city = CASE WHEN ${updates.city || ''} <> '' THEN ${updates.city} ELSE city END,
          employment_type = CASE WHEN ${updates.employmentType || ''} <> '' THEN ${updates.employmentType} ELSE employment_type END,
          monthly_income = CASE WHEN ${updates.monthlyIncome !== undefined && updates.monthlyIncome !== null} THEN ${Number(updates.monthlyIncome) || 0} ELSE monthly_income END,
          pan_number = CASE WHEN ${updates.panNumber || ''} <> '' THEN ${updates.panNumber} ELSE pan_number END,
          aadhaar_number = CASE WHEN ${fullAadhaar || ''} <> '' THEN ${fullAadhaar} ELSE aadhaar_number END,
          company_name = CASE WHEN ${updates.companyName !== undefined} THEN ${updates.companyName || ''} ELSE company_name END,
          company_type = CASE WHEN ${updates.companyType !== undefined} THEN ${updates.companyType || ''} ELSE company_type END,
          work_experience = CASE WHEN ${updates.workExperience !== undefined} THEN ${updates.workExperience || ''} ELSE work_experience END,
          salary_bank = CASE WHEN ${updates.salaryBank !== undefined} THEN ${updates.salaryBank || ''} ELSE salary_bank END,
          ref1_name = CASE WHEN ${updates.ref1Name !== undefined} THEN ${updates.ref1Name || ''} ELSE ref1_name END,
          ref1_mobile = CASE WHEN ${updates.ref1Mobile !== undefined} THEN ${updates.ref1Mobile || ''} ELSE ref1_mobile END,
          ref1_relation = CASE WHEN ${updates.ref1Relation !== undefined} THEN ${updates.ref1Relation || ''} ELSE ref1_relation END,
          ref1_designation = CASE WHEN ${updates.ref1Designation !== undefined} THEN ${updates.ref1Designation || ''} ELSE ref1_designation END,
          ref1_city = CASE WHEN ${updates.ref1City !== undefined} THEN ${updates.ref1City || ''} ELSE ref1_city END,
          ref2_name = CASE WHEN ${updates.ref2Name !== undefined} THEN ${updates.ref2Name || ''} ELSE ref2_name END,
          ref2_mobile = CASE WHEN ${updates.ref2Mobile !== undefined} THEN ${updates.ref2Mobile || ''} ELSE ref2_mobile END,
          ref2_relation = CASE WHEN ${updates.ref2Relation !== undefined} THEN ${updates.ref2Relation || ''} ELSE ref2_relation END,
          ref2_designation = CASE WHEN ${updates.ref2Designation !== undefined} THEN ${updates.ref2Designation || ''} ELSE ref2_designation END,
          ref2_city = CASE WHEN ${updates.ref2City !== undefined} THEN ${updates.ref2City || ''} ELSE ref2_city END,
          has_existing_loan = CASE WHEN ${updates.hasExistingLoan !== undefined} THEN ${updates.hasExistingLoan || 'NO'} ELSE has_existing_loan END,
          existing_loans = CASE WHEN ${updates.existingLoans !== undefined} THEN ${JSON.stringify(Array.isArray(updates.existingLoans) ? updates.existingLoans : [])}::jsonb ELSE existing_loans END,
          required_loan_amount = CASE WHEN ${updates.requiredLoanAmount !== undefined} THEN ${updates.requiredLoanAmount || ''} ELSE required_loan_amount END,
          dob = CASE WHEN ${updates.dob !== undefined} THEN ${updates.dob || ''} ELSE dob END,
          gstin = CASE WHEN ${updates.gstin !== undefined} THEN ${updates.gstin || ''} ELSE gstin END,
          business_premises = CASE WHEN ${updates.businessPremises !== undefined} THEN ${updates.businessPremises || ''} ELSE business_premises END,
          has_udyam_number = CASE WHEN ${updates.hasUdyamNumber !== undefined} THEN ${updates.hasUdyamNumber || ''} ELSE has_udyam_number END,
          udyam_reg_number = CASE WHEN ${updates.udyamRegNumber !== undefined} THEN ${updates.udyamRegNumber || ''} ELSE udyam_reg_number END,
          documents = CASE WHEN ${docsJson || ''} <> '' THEN ${docsJson}::jsonb ELSE documents END,
          is_kyc_completed = CASE WHEN ${isKyc !== null} THEN ${isKyc} ELSE is_kyc_completed END,
          updated_at = NOW()
      WHERE id = ${userId};
    `;

    return await this.getProfileByUserId(userId);
  }

  public async adminCreateCustomer(payload: any): Promise<any> {
    const sql = getDb();
    const rawMobile = payload.mobile || '';
    const cleaned = cleanMobile(rawMobile);
    if (!cleaned || cleaned.length !== 10) {
      throw new Error('Please enter a valid 10-digit mobile number.');
    }

    const name = (payload.name || payload.fullName || '').trim();
    if (!name) {
      throw new Error('Customer full name is required.');
    }

    // Check duplicate mobile
    const existing = (await sql`
      SELECT id, full_name, mobile FROM users WHERE mobile = ${cleaned} LIMIT 1;
    `) as any[];
    if (existing && existing.length > 0) {
      throw new Error(`A customer with mobile number ${cleaned} is already registered (${existing[0].full_name}).`);
    }

    // Referral code is the user's 10-digit mobile number
    const newRefCode = cleaned;

    const cleanAadhaar = payload.aadhaarNumber ? payload.aadhaarNumber.replace(/\D/g, '') : '';
    const fullAadhaar = cleanAadhaar.length === 12 ? cleanAadhaar : (payload.aadhaar_number || null);
    const lastFour = cleanAadhaar.length >= 4 ? cleanAadhaar.slice(-4) : (payload.aadhaar_last_four || null);
    const panNumber = (payload.panNumber || '').trim().toUpperCase() || null;
    const email = (payload.email || '').trim().toLowerCase() || null;
    const city = (payload.city || '').trim() || null;
    const employmentType = payload.employmentType || 'Salaried';
    const monthlyIncome = Number(payload.monthlyIncome) || 0;
    const isKyc = Boolean(payload.isKycCompleted);
    const docsJson = Array.isArray(payload.documents) ? JSON.stringify(payload.documents) : '[]';

    const insertResult = (await sql`
      INSERT INTO users (
        full_name,
        mobile,
        email,
        city,
        employment_type,
        monthly_income,
        pan_number,
        aadhaar_number,
       
        referral_code,
        is_kyc_completed,
        documents,
        created_at,
        updated_at
      ) VALUES (
        ${name},
        ${cleaned},
        ${email},
        ${city},
        ${employmentType},
        ${monthlyIncome},
        ${panNumber},
        ${fullAadhaar},
        ${lastFour},
        ${newRefCode},
        ${isKyc},
        ${docsJson}::jsonb,
        NOW(),
        NOW()
      )
      RETURNING id, full_name, mobile, email, city, employment_type, monthly_income, referral_code, pan_number, aadhaar_number, is_kyc_completed, documents, created_at, updated_at;
    `) as any[];

    if (!insertResult || insertResult.length === 0) {
      throw new Error('Failed to create customer record in database.');
    }

    return this.mapUserRow(insertResult[0]);
  }

  public async adminDeleteCustomer(userId: string): Promise<{ success: boolean; deletedUser: any }> {
    const sql = getDb();
    const existing = await this.getProfileByUserId(userId);
    if (!existing) {
      throw new Error('Customer not found or already deleted.');
    }

    const cleaned = cleanMobile(existing.mobile);

    // 1. Archive customer record in deleted_users table for full historical auditing
    try {
      const docsJson = Array.isArray(existing.documents) ? JSON.stringify(existing.documents) : '[]';
      await sql`
        INSERT INTO deleted_users (
          original_user_id,
          full_name,
          mobile,
          email,
          city,
          employment_type,
          monthly_income,
          pan_number,
          aadhaar_number,
          referral_code,
          is_kyc_completed,
          documents,
          deleted_by,
          deleted_at,
          metadata
        ) VALUES (
          ${existing.id || userId},
          ${existing.name || null},
          ${cleaned},
          ${existing.email || null},
          ${existing.city || null},
          ${existing.employmentType || null},
          ${Number(existing.monthlyIncome) || 0},
          ${existing.panNumber || null},
          ${existing.aadhaarNumber || null},
          ${existing.referralCode || null},
          ${Boolean(existing.isKycCompleted)},
          ${docsJson}::jsonb,
          'admin',
          NOW(),
          ${JSON.stringify({ originalCreatedAt: existing.createdAt || null })}::jsonb
        );
      `;
    } catch (archiveErr: any) {
      console.warn('[UserService] Could not archive user into deleted_users table:', archiveErr.message);
    }

    // 2. Delete user sessions to revoke active tokens
    try {
      await sql`DELETE FROM user_sessions WHERE user_id = ${userId} OR mobile = ${cleaned};`;
    } catch (e: any) {
      console.warn('[UserService] Could not delete user_sessions:', e.message);
    }

    // 3. Unlink or clean up loan applications if any
    try {
      // Soft-unlink or retain loan records with an unlinked flag so financial auditing is not lost
      await sql`
        UPDATE loan_applications
        SET applicant_name = applicant_name || ' (Deleted Account)',
            remarks = COALESCE(remarks, '') || ' [Customer deleted by admin]'
        WHERE mobile = ${cleaned};
      `;
    } catch (e: any) {
      console.warn('[UserService] Could not update loan_applications on delete:', e.message);
    }

    // 4. Delete user record from users table
    await sql`DELETE FROM users WHERE id = ${userId};`;

    return {
      success: true,
      deletedUser: existing,
    };
  }

  public async saveUserDocument(mobile: string, documentItem: any): Promise<any[]> {
    const cleaned = cleanMobile(mobile);
    const sql = getDb();

    const user = await this.getProfileByMobile(cleaned);
    let docs: any[] = user?.documents || [];
    if (!Array.isArray(docs)) docs = [];

    docs = docs.filter((d: any) => d.id !== documentItem.id);
    docs.unshift(documentItem);

    await sql`
      UPDATE users
      SET documents = ${JSON.stringify(docs)}::jsonb,
          updated_at = NOW()
      WHERE mobile = ${cleaned};
    `;

    return docs;
  }

  public async deleteUserDocument(mobile: string, docId: string): Promise<any[]> {
    const cleaned = cleanMobile(mobile);
    const sql = getDb();

    const user = await this.getProfileByMobile(cleaned);
    let docs: any[] = user?.documents || [];
    if (!Array.isArray(docs)) docs = [];

    docs = docs.filter((d: any) => d.id !== docId);

    await sql`
      UPDATE users
      SET documents = ${JSON.stringify(docs)}::jsonb,
          updated_at = NOW()
      WHERE mobile = ${cleaned};
    `;

    return docs;
  }

  private mapUserRow(row: any) {
    const docs = typeof row.documents === 'string' ? JSON.parse(row.documents) : row.documents || [];
    const passportDoc = Array.isArray(docs)
      ? docs.find((d: any) => d.docKey === 'passport_photo' || d.name?.toLowerCase().includes('passport'))
      : undefined;

    return {
      id: row.id,
      name: row.full_name || 'Valued Customer',
      mobile: row.mobile,
      email: row.email || '',
      city: row.city || '',
      state: row.state || '',
      gender: row.gender || '',
      businessAddressLine1: row.business_address_line1 || '',
      businessAddressLine2: row.business_address_line2 || '',
      businessLandmark: row.business_landmark || '',
      businessState: row.business_state || '',
      businessCity: row.business_city || '',
      businessPincode: row.business_pincode || '',
      businessStartDate: row.business_start_date || '',
      officialBusinessEmail: row.official_business_email || '',
      employmentAddressLine1: row.employment_address_line1 || '',
      employmentAddressLine2: row.employment_address_line2 || '',
      employmentLandmark: row.employment_landmark || '',
      employmentState: row.employment_state || '',
      employmentCity: row.employment_city || '',
      employmentPin: row.employment_pin || '',
      employmentApplicantDesignation: row.employment_applicant_designation || '',
      employmentApplicantDateOfJoining: row.employment_applicant_date_of_joining || '',
      employmentReportingAuthName: row.employment_reporting_auth_name || '',
      employmentReportingAuthMobile: row.employment_reporting_auth_mobile || '',
      employmentReportingAuthDesignation: row.employment_reporting_auth_designation || '',
      educationalQualification: row.educational_qualification || '',
      mothersName: row.mothers_name || '',
      maritalStatus: row.marital_status || '',
      spouseName: row.spouse_name || '',
      spouseDob: row.spouse_dob || '',
      spouseProfile: row.spouse_profile || '',
      numberOfDependents: row.number_of_dependents || '',
      bankBranchName: row.bank_branch_name || '',
      bankAccountNumber: row.bank_account_number || '',
      bankAccountType: row.bank_account_type || '',
      bankAccountSince: row.bank_account_since || '',
      currentAddressLine1: row.current_address_line1 || '',
      currentAddressLine2: row.current_address_line2 || '',
      currentLandmark: row.current_landmark || '',
      currentState: row.current_state || '',
      currentCity: row.current_city || '',
      currentPincode: row.current_pincode || '',
      residenceType: row.residence_type || '',
      residenceSince: row.residence_since || '',
      permanentAddressLine1: row.permanent_address_line1 || '',
      permanentAddressLine2: row.permanent_address_line2 || '',
      permanentLandmark: row.permanent_landmark || '',
      permanentState: row.permanent_state || '',
      permanentCity: row.permanent_city || '',
      permanentPincode: row.permanent_pincode || '',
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
      businessPremises: row.business_premises || '',
      hasUdyamNumber: row.has_udyam_number || '',
      udyamRegNumber: row.udyam_reg_number || '',
      // Car Loan
      // Mortgage Loan (LAP)
      // Agriculture Loan
      // Govt Subsidy
      // Education Loan
      // Personal Loan extras
      ref1Name: row.ref1_name || '',
      ref1Mobile: row.ref1_mobile || '',
      ref1Relation: row.ref1_relation || '',
      ref1Designation: row.ref1_designation || '',
      ref1City: row.ref1_city || '',
      ref2Name: row.ref2_name || '',
      ref2Mobile: row.ref2_mobile || '',
      ref2Relation: row.ref2_relation || '',
      ref2Designation: row.ref2_designation || '',
      ref2City: row.ref2_city || '',
      hasExistingLoan: row.has_existing_loan || 'NO',
      existingLoans: Array.isArray(row.existing_loans) ? row.existing_loans : [],
      requiredLoanAmount: row.required_loan_amount || '',
      cibilEstimateScore: undefined,
      memberSince: new Date(row.created_at).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' }),
      referralCode: row.referral_code,
      referredBy: row.referred_by || undefined,
      role: 'customer',
      avatar: passportDoc?.fileUri || undefined,
      isKycCompleted: Boolean(row.is_kyc_completed),
      documents: Array.isArray(docs) ? docs : [],
      createdAt: row.created_at ? new Date(row.created_at).toISOString() : undefined,
      updatedAt: row.updated_at ? new Date(row.updated_at).toISOString() : undefined,
    };
  }

  public async updateKycStep(
    userId: string,
    step: number,
    payload: Record<string, any>
  ): Promise<any | null> {
    const sql = getDb();
    const logPayload =
      step === 1 && payload.requiredLoanAmount !== undefined && payload.loanAmount === undefined
        ? { ...payload, loanAmount: payload.requiredLoanAmount }
        : payload;
    console.log(`[KYC STEP ${step}][PUT] user=${userId}`, logPayload);

    if (step === 1) {
      const fullName = payload.name !== undefined ? payload.name : payload.fullName;
      const rawReferralCode =
        payload.referralCode !== undefined ? payload.referralCode : payload.referral_code;
      await sql`
        UPDATE users
        SET full_name = CASE WHEN ${fullName !== undefined} THEN ${String(fullName ?? '')} ELSE full_name END,
            email = CASE WHEN ${payload.email !== undefined} THEN ${String(payload.email ?? '')} ELSE email END,
            employment_type = CASE WHEN ${payload.employmentType !== undefined} THEN ${String(payload.employmentType ?? '')} ELSE employment_type END,
            city = CASE WHEN ${payload.city !== undefined} THEN ${String(payload.city ?? '')} ELSE city END,
            current_city = CASE WHEN ${payload.city !== undefined} THEN ${String(payload.city ?? '')} ELSE current_city END,
            required_loan_amount = CASE WHEN ${payload.requiredLoanAmount !== undefined} THEN ${String(payload.requiredLoanAmount ?? '')} ELSE required_loan_amount END,
            referral_code = CASE WHEN ${rawReferralCode !== undefined} THEN ${String(rawReferralCode ?? '')} ELSE referral_code END,
            updated_at = NOW()
        WHERE id = ${userId};
      `;
    } else if (step === 2) {
      const rawAadhaar =
        payload.aadhaarNumber !== undefined ? payload.aadhaarNumber : payload.aadhaar_number;
      const cleanAadhaar =
        rawAadhaar !== undefined ? String(rawAadhaar ?? '').replace(/\D/g, '') : undefined;
      await sql`
        UPDATE users
        SET dob = CASE WHEN ${payload.dob !== undefined} THEN ${String(payload.dob ?? '')} ELSE dob END,
            gender = CASE WHEN ${payload.gender !== undefined} THEN ${String(payload.gender ?? '')} ELSE gender END,
            pan_number = CASE WHEN ${payload.panNumber !== undefined} THEN ${String(payload.panNumber ?? '')} ELSE pan_number END,
            aadhaar_number = CASE WHEN ${Boolean(cleanAadhaar !== undefined && (cleanAadhaar.length === 12 || cleanAadhaar === ''))} THEN ${cleanAadhaar ?? ''} ELSE aadhaar_number END,
            educational_qualification = CASE WHEN ${payload.educationalQualification !== undefined} THEN ${String(payload.educationalQualification ?? '')} ELSE educational_qualification END,
            mothers_name = CASE WHEN ${payload.mothersName !== undefined} THEN ${String(payload.mothersName ?? '')} ELSE mothers_name END,
            marital_status = CASE WHEN ${payload.maritalStatus !== undefined} THEN ${String(payload.maritalStatus ?? '')} ELSE marital_status END,
            spouse_name = CASE WHEN ${payload.spouseName !== undefined} THEN ${String(payload.spouseName ?? '')} ELSE spouse_name END,
            spouse_dob = CASE WHEN ${payload.spouseDob !== undefined} THEN ${String(payload.spouseDob ?? '')} ELSE spouse_dob END,
            spouse_profile = CASE WHEN ${payload.spouseProfile !== undefined} THEN ${String(payload.spouseProfile ?? '')} ELSE spouse_profile END,
            number_of_dependents = CASE WHEN ${payload.numberOfDependents !== undefined} THEN ${String(payload.numberOfDependents ?? '')} ELSE number_of_dependents END,
            updated_at = NOW()
        WHERE id = ${userId};
      `;
    } else if (step === 3) {
      await sql`
        UPDATE users
        SET current_address_line1 = CASE WHEN ${payload.currentAddressLine1 !== undefined} THEN ${String(payload.currentAddressLine1 ?? '')} ELSE current_address_line1 END,
            current_address_line2 = CASE WHEN ${payload.currentAddressLine2 !== undefined} THEN ${String(payload.currentAddressLine2 ?? '')} ELSE current_address_line2 END,
            current_landmark = CASE WHEN ${payload.currentLandmark !== undefined} THEN ${String(payload.currentLandmark ?? '')} ELSE current_landmark END,
            current_city = CASE WHEN ${payload.currentCity !== undefined} THEN ${String(payload.currentCity ?? '')} ELSE current_city END,
            city = CASE WHEN ${payload.currentCity !== undefined} THEN ${String(payload.currentCity ?? '')} ELSE city END,
            current_pincode = CASE WHEN ${payload.currentPincode !== undefined} THEN ${String(payload.currentPincode ?? '')} ELSE current_pincode END,
            residence_type = CASE WHEN ${payload.residenceType !== undefined} THEN ${String(payload.residenceType ?? '')} ELSE residence_type END,
            residence_since = CASE WHEN ${payload.residenceSince !== undefined} THEN ${String(payload.residenceSince ?? '')} ELSE residence_since END,
            permanent_address_line1 = CASE WHEN ${payload.permanentAddressLine1 !== undefined} THEN ${String(payload.permanentAddressLine1 ?? '')} ELSE permanent_address_line1 END,
            permanent_address_line2 = CASE WHEN ${payload.permanentAddressLine2 !== undefined} THEN ${String(payload.permanentAddressLine2 ?? '')} ELSE permanent_address_line2 END,
            permanent_landmark = CASE WHEN ${payload.permanentLandmark !== undefined} THEN ${String(payload.permanentLandmark ?? '')} ELSE permanent_landmark END,
            permanent_city = CASE WHEN ${payload.permanentCity !== undefined} THEN ${String(payload.permanentCity ?? '')} ELSE permanent_city END,
            permanent_pincode = CASE WHEN ${payload.permanentPincode !== undefined} THEN ${String(payload.permanentPincode ?? '')} ELSE permanent_pincode END,
            updated_at = NOW()
        WHERE id = ${userId};
      `;
    } else if (step === 4) {
      const rawEmploymentType =
        payload.employmentType !== undefined ? payload.employmentType : payload.employment_type;
      const rawCompanyName =
        payload.companyName !== undefined ? payload.companyName : payload.businessName;
      const rawCompanyType =
        payload.companyType !== undefined ? payload.companyType : payload.businessType;
      const rawIncome =
        payload.monthlyIncome !== undefined
          ? payload.monthlyIncome
          : payload.monthly_income !== undefined
          ? payload.monthly_income
          : payload.bizMonthlyIncome;
      const rawDesignation =
        payload.employmentApplicantDesignation !== undefined
          ? payload.employmentApplicantDesignation
          : payload.selfEmpDesignation !== undefined
          ? payload.selfEmpDesignation
          : payload.applicantDesignation;
      const cleanedIncome =
        rawIncome !== undefined && rawIncome !== null && String(rawIncome).trim() !== ''
          ? Number(String(rawIncome).replace(/[^0-9.-]/g, ''))
          : NaN;
      const hasValidIncome = Number.isFinite(cleanedIncome) && cleanedIncome >= 0;

      await sql`
        UPDATE users
        SET employment_type = CASE WHEN ${rawEmploymentType !== undefined && String(rawEmploymentType).trim() !== ''} THEN ${String(rawEmploymentType ?? '')} ELSE employment_type END,
            company_name = CASE WHEN ${rawCompanyName !== undefined} THEN ${String(rawCompanyName ?? '')} ELSE company_name END,
            company_type = CASE WHEN ${rawCompanyType !== undefined} THEN ${String(rawCompanyType ?? '')} ELSE company_type END,
            industry_sector = CASE WHEN ${payload.industrySector !== undefined} THEN ${String(payload.industrySector ?? '')} ELSE industry_sector END,
            is_gst_registered = CASE WHEN ${payload.isGstRegistered !== undefined} THEN ${String(payload.isGstRegistered ?? '')} ELSE is_gst_registered END,
            gstin = CASE WHEN ${payload.gstin !== undefined && String(payload.gstin ?? '').trim() !== ''} THEN ${String(payload.gstin ?? '')} ELSE gstin END,
            has_udyam_number = CASE WHEN ${payload.hasUdyamNumber !== undefined} THEN ${String(payload.hasUdyamNumber ?? '')} ELSE has_udyam_number END,
            udyam_reg_number = CASE WHEN ${payload.udyamRegNumber !== undefined} THEN ${String(payload.udyamRegNumber ?? '')} ELSE udyam_reg_number END,
            business_address_line1 = CASE WHEN ${payload.businessAddressLine1 !== undefined} THEN ${String(payload.businessAddressLine1 ?? '')} ELSE business_address_line1 END,
            business_address_line2 = CASE WHEN ${payload.businessAddressLine2 !== undefined} THEN ${String(payload.businessAddressLine2 ?? '')} ELSE business_address_line2 END,
            business_landmark = CASE WHEN ${payload.businessLandmark !== undefined} THEN ${String(payload.businessLandmark ?? '')} ELSE business_landmark END,
            business_city = CASE WHEN ${payload.businessCity !== undefined} THEN ${String(payload.businessCity ?? '')} ELSE business_city END,
            business_pincode = CASE WHEN ${payload.businessPincode !== undefined} THEN ${String(payload.businessPincode ?? '')} ELSE business_pincode END,
            business_premises = CASE WHEN ${payload.businessPremises !== undefined} THEN ${String(payload.businessPremises ?? '')} ELSE business_premises END,
            business_start_date = CASE WHEN ${payload.businessStartDate !== undefined} THEN ${String(payload.businessStartDate ?? '')} ELSE business_start_date END,
            official_business_email = CASE WHEN ${payload.officialBusinessEmail !== undefined} THEN ${String(payload.officialBusinessEmail ?? '')} ELSE official_business_email END,
            monthly_income = CASE WHEN ${hasValidIncome} THEN ${hasValidIncome ? cleanedIncome : 0} ELSE monthly_income END,
            employment_address_line1 = CASE WHEN ${payload.employmentAddressLine1 !== undefined} THEN ${String(payload.employmentAddressLine1 ?? '')} ELSE employment_address_line1 END,
            employment_address_line2 = CASE WHEN ${payload.employmentAddressLine2 !== undefined} THEN ${String(payload.employmentAddressLine2 ?? '')} ELSE employment_address_line2 END,
            employment_landmark = CASE WHEN ${payload.employmentLandmark !== undefined} THEN ${String(payload.employmentLandmark ?? '')} ELSE employment_landmark END,
            employment_city = CASE WHEN ${payload.employmentCity !== undefined} THEN ${String(payload.employmentCity ?? '')} ELSE employment_city END,
            employment_pin = CASE WHEN ${payload.employmentPin !== undefined} THEN ${String(payload.employmentPin ?? '')} ELSE employment_pin END,
            employment_applicant_designation = CASE WHEN ${rawDesignation !== undefined} THEN ${String(rawDesignation ?? '')} ELSE employment_applicant_designation END,
            employment_applicant_date_of_joining = CASE WHEN ${payload.employmentApplicantDateOfJoining !== undefined} THEN ${String(payload.employmentApplicantDateOfJoining ?? '')} ELSE employment_applicant_date_of_joining END,
            employment_reporting_auth_name = CASE WHEN ${payload.employmentReportingAuthName !== undefined} THEN ${String(payload.employmentReportingAuthName ?? '')} ELSE employment_reporting_auth_name END,
            employment_reporting_auth_mobile = CASE WHEN ${payload.employmentReportingAuthMobile !== undefined} THEN ${String(payload.employmentReportingAuthMobile ?? '')} ELSE employment_reporting_auth_mobile END,
            employment_reporting_auth_designation = CASE WHEN ${payload.employmentReportingAuthDesignation !== undefined} THEN ${String(payload.employmentReportingAuthDesignation ?? '')} ELSE employment_reporting_auth_designation END,
            updated_at = NOW()
        WHERE id = ${userId};
      `;
    } else if (step === 5) {
      const salaryBank = payload.salaryBank !== undefined ? payload.salaryBank : payload.bankName;
      await sql`
        UPDATE users
        SET salary_bank = CASE WHEN ${Boolean(salaryBank && String(salaryBank).trim() !== '')} THEN ${String(salaryBank ?? '')} ELSE salary_bank END,
            bank_branch_name = CASE WHEN ${Boolean(payload.bankBranchName && String(payload.bankBranchName).trim() !== '')} THEN ${String(payload.bankBranchName ?? '')} ELSE bank_branch_name END,
            bank_account_number = CASE WHEN ${Boolean(payload.bankAccountNumber && String(payload.bankAccountNumber).trim() !== '')} THEN ${String(payload.bankAccountNumber ?? '')} ELSE bank_account_number END,
            bank_account_type = CASE WHEN ${Boolean(payload.bankAccountType && String(payload.bankAccountType).trim() !== '')} THEN ${String(payload.bankAccountType ?? '')} ELSE bank_account_type END,
            bank_account_since = CASE WHEN ${Boolean(payload.bankAccountSince && String(payload.bankAccountSince).trim() !== '')} THEN ${String(payload.bankAccountSince ?? '')} ELSE bank_account_since END,
            updated_at = NOW()
        WHERE id = ${userId};
      `;
    } else if (step === 6) {
      await sql`
        UPDATE users
        SET ref1_name = CASE WHEN ${Boolean(payload.ref1Name && String(payload.ref1Name).trim() !== '')} THEN ${String(payload.ref1Name ?? '')} ELSE ref1_name END,
            ref1_mobile = CASE WHEN ${Boolean(payload.ref1Mobile && String(payload.ref1Mobile).trim() !== '')} THEN ${String(payload.ref1Mobile ?? '')} ELSE ref1_mobile END,
            ref1_relation = CASE WHEN ${Boolean(payload.ref1Relation && String(payload.ref1Relation).trim() !== '')} THEN ${String(payload.ref1Relation ?? '')} ELSE ref1_relation END,
            ref1_designation = CASE WHEN ${Boolean(payload.ref1Designation && String(payload.ref1Designation).trim() !== '')} THEN ${String(payload.ref1Designation ?? '')} ELSE ref1_designation END,
            ref1_city = CASE WHEN ${Boolean(payload.ref1City && String(payload.ref1City).trim() !== '')} THEN ${String(payload.ref1City ?? '')} ELSE ref1_city END,
            ref2_name = CASE WHEN ${Boolean(payload.ref2Name && String(payload.ref2Name).trim() !== '')} THEN ${String(payload.ref2Name ?? '')} ELSE ref2_name END,
            ref2_mobile = CASE WHEN ${Boolean(payload.ref2Mobile && String(payload.ref2Mobile).trim() !== '')} THEN ${String(payload.ref2Mobile ?? '')} ELSE ref2_mobile END,
            ref2_relation = CASE WHEN ${Boolean(payload.ref2Relation && String(payload.ref2Relation).trim() !== '')} THEN ${String(payload.ref2Relation ?? '')} ELSE ref2_relation END,
            ref2_designation = CASE WHEN ${Boolean(payload.ref2Designation && String(payload.ref2Designation).trim() !== '')} THEN ${String(payload.ref2Designation ?? '')} ELSE ref2_designation END,
            ref2_city = CASE WHEN ${Boolean(payload.ref2City && String(payload.ref2City).trim() !== '')} THEN ${String(payload.ref2City ?? '')} ELSE ref2_city END,
            updated_at = NOW()
        WHERE id = ${userId};
      `;
    } else if (step === 7) {
      const hasLoan = payload.hasExistingLoan !== undefined ? String(payload.hasExistingLoan || 'NO') : undefined;
      const sanitizedLoans = Array.isArray(payload.existingLoans)
        ? payload.existingLoans.map((loan: any) => {
            if (!loan || typeof loan !== 'object') return loan;
            const copy = { ...loan };
            if (!copy.otherBankNbfc || String(copy.otherBankNbfc).trim() === '') delete copy.otherBankNbfc;
            if (!copy.otherLoanType || String(copy.otherLoanType).trim() === '') delete copy.otherLoanType;
            return copy;
          })
        : [];
      const loansJson =
        payload.existingLoans !== undefined ? JSON.stringify(sanitizedLoans) : undefined;
      await sql`
        UPDATE users
        SET has_existing_loan = CASE WHEN ${Boolean(hasLoan && hasLoan.trim() !== '')} THEN ${hasLoan ?? 'NO'} ELSE has_existing_loan END,
            existing_loans = CASE WHEN ${Boolean(loansJson !== undefined && Array.isArray(payload.existingLoans))} THEN ${loansJson ?? '[]'}::jsonb ELSE existing_loans END,
            updated_at = NOW()
        WHERE id = ${userId};
      `;
    } else if (step === 8) {
      await sql`
        UPDATE users
        SET is_kyc_completed = TRUE,
            updated_at = NOW()
        WHERE id = ${userId};
      `;
      const rows = (await sql`
        SELECT documents, is_kyc_completed
        FROM users WHERE id = ${userId} LIMIT 1;
      `) as any[];
      const r = rows?.[0];
      console.log(`[KYC STEP 8][PUT] user=${userId} -> saved`, {
        documents: Array.isArray(r?.documents) ? r.documents : [],
        isKycCompleted: Boolean(r?.is_kyc_completed),
      });
    } else {
      throw new Error(`Invalid KYC step: ${step}`);
    }

    console.log(`[KYC STEP ${step}][PUT] user=${userId} -> saved successfully`, logPayload);
    return await this.getProfileByUserId(userId);
  }

  public async getKycStep(userId: string, step: number): Promise<Record<string, any> | null> {
    const sql = getDb();
    console.log(`[KYC STEP ${step}][GET] user=${userId} -> fetching`);
    const logLoaded = (data: Record<string, any> | null) => {
      console.log(`[KYC STEP ${step}][GET] user=${userId} -> loaded`, data);
      return data;
    };

    if (step === 1) {
      const rows = (await sql`
        SELECT full_name, email, employment_type, city, required_loan_amount, referral_code
        FROM users WHERE id = ${userId} LIMIT 1;
      `) as any[];
      if (!rows?.length) return null;
      const r = rows[0];
      return logLoaded({
        name: r.full_name || '',
        email: r.email || '',
        employmentType: r.employment_type || 'Salaried',
        city: r.city || '',
        requiredLoanAmount: r.required_loan_amount || '',
        referralCode: r.referral_code || '',
      });
    }

    if (step === 2) {
      const rows = (await sql`
        SELECT dob, gender, pan_number, aadhaar_number, educational_qualification,
               mothers_name, marital_status, spouse_name, spouse_dob, spouse_profile,
               number_of_dependents
        FROM users WHERE id = ${userId} LIMIT 1;
      `) as any[];
      if (!rows?.length) return null;
      const r = rows[0];
      return logLoaded({
        dob: r.dob || '',
        gender: r.gender || '',
        panNumber: r.pan_number || '',
        aadhaarNumber: r.aadhaar_number || '',
        educationalQualification: r.educational_qualification || '',
        mothersName: r.mothers_name || '',
        maritalStatus: r.marital_status || '',
        spouseName: r.spouse_name || '',
        spouseDob: r.spouse_dob || '',
        spouseProfile: r.spouse_profile || '',
        numberOfDependents: r.number_of_dependents || '',
      });
    }

    if (step === 3) {
      const rows = (await sql`
        SELECT current_address_line1, current_address_line2, current_landmark,
               current_city, current_pincode, residence_type, residence_since,
               permanent_address_line1, permanent_address_line2, permanent_landmark,
               permanent_city, permanent_pincode
        FROM users WHERE id = ${userId} LIMIT 1;
      `) as any[];
      if (!rows?.length) return null;
      const r = rows[0];
      return logLoaded({
        currentAddressLine1: r.current_address_line1 || '',
        currentAddressLine2: r.current_address_line2 || '',
        currentLandmark: r.current_landmark || '',
        currentCity: r.current_city || '',
        currentPincode: r.current_pincode || '',
        residenceType: r.residence_type || '',
        residenceSince: r.residence_since || '',
        permanentAddressLine1: r.permanent_address_line1 || '',
        permanentAddressLine2: r.permanent_address_line2 || '',
        permanentLandmark: r.permanent_landmark || '',
        permanentCity: r.permanent_city || '',
        permanentPincode: r.permanent_pincode || '',
      });
    }

    if (step === 4) {
      const rows = (await sql`
        SELECT employment_type, company_name, company_type, industry_sector, is_gst_registered, gstin,
               has_udyam_number, udyam_reg_number, business_address_line1, business_address_line2,
               business_landmark, business_city, business_pincode,
               business_premises, business_start_date, official_business_email, monthly_income,
               employment_address_line1, employment_address_line2, employment_landmark,
               employment_city, employment_pin,
               employment_applicant_designation, employment_applicant_date_of_joining,
               employment_reporting_auth_name, employment_reporting_auth_mobile,
               employment_reporting_auth_designation
        FROM users WHERE id = ${userId} LIMIT 1;
      `) as any[];
      if (!rows?.length) return null;
      const r = rows[0];
      return logLoaded({
        employmentType: r.employment_type || '',
        companyName: r.company_name || '',
        companyType: r.company_type || '',
        industrySector: r.industry_sector || '',
        isGstRegistered: r.is_gst_registered || '',
        ...(r.gstin ? { gstin: r.gstin } : {}),
        hasUdyamNumber: r.has_udyam_number || '',
        ...(r.udyam_reg_number ? { udyamRegNumber: r.udyam_reg_number } : {}),
        businessAddressLine1: r.business_address_line1 || '',
        businessAddressLine2: r.business_address_line2 || '',
        businessLandmark: r.business_landmark || '',
        businessCity: r.business_city || '',
        businessPincode: r.business_pincode || '',
        businessPremises: r.business_premises || '',
        businessStartDate: r.business_start_date || '',
        officialBusinessEmail: r.official_business_email || '',
        monthlyIncome: r.monthly_income !== null && r.monthly_income !== undefined ? Number(r.monthly_income) : undefined,
        employmentAddressLine1: r.employment_address_line1 || '',
        employmentAddressLine2: r.employment_address_line2 || '',
        employmentLandmark: r.employment_landmark || '',
        employmentCity: r.employment_city || '',
        employmentPin: r.employment_pin || '',
        employmentApplicantDesignation: r.employment_applicant_designation || '',
        employmentApplicantDateOfJoining: r.employment_applicant_date_of_joining || '',
        employmentReportingAuthName: r.employment_reporting_auth_name || '',
        employmentReportingAuthMobile: r.employment_reporting_auth_mobile || '',
        employmentReportingAuthDesignation: r.employment_reporting_auth_designation || '',
      });
    }

    if (step === 5) {
      const rows = (await sql`
        SELECT salary_bank, bank_branch_name, bank_account_number, bank_account_type, bank_account_since
        FROM users WHERE id = ${userId} LIMIT 1;
      `) as any[];
      if (!rows?.length) return null;
      const r = rows[0];
      return logLoaded({
        salaryBank: r.salary_bank || '',
        bankBranchName: r.bank_branch_name || '',
        bankAccountNumber: r.bank_account_number || '',
        bankAccountType: r.bank_account_type || '',
        bankAccountSince: r.bank_account_since || '',
      });
    }

    if (step === 6) {
      const rows = (await sql`
        SELECT ref1_name, ref1_mobile, ref1_relation, ref1_designation, ref1_city,
               ref2_name, ref2_mobile, ref2_relation, ref2_designation, ref2_city
        FROM users WHERE id = ${userId} LIMIT 1;
      `) as any[];
      if (!rows?.length) return null;
      const r = rows[0];
      return logLoaded({
        ref1Name: r.ref1_name || '',
        ref1Mobile: r.ref1_mobile || '',
        ref1Relation: r.ref1_relation || '',
        ref1Designation: r.ref1_designation || '',
        ref1City: r.ref1_city || '',
        ref2Name: r.ref2_name || '',
        ref2Mobile: r.ref2_mobile || '',
        ref2Relation: r.ref2_relation || '',
        ref2Designation: r.ref2_designation || '',
        ref2City: r.ref2_city || '',
      });
    }

    if (step === 7) {
      const rows = (await sql`
        SELECT has_existing_loan, existing_loans
        FROM users WHERE id = ${userId} LIMIT 1;
      `) as any[];
      if (!rows?.length) return null;
      const r = rows[0];
      return logLoaded({
        hasExistingLoan: r.has_existing_loan || 'NO',
        existingLoans: Array.isArray(r.existing_loans) ? r.existing_loans : [],
      });
    }

    if (step === 8) {
      const rows = (await sql`
        SELECT documents, is_kyc_completed
        FROM users WHERE id = ${userId} LIMIT 1;
      `) as any[];
      if (!rows?.length) return null;
      const r = rows[0];
      return logLoaded({
        documents: Array.isArray(r.documents) ? r.documents : [],
        isKycCompleted: Boolean(r.is_kyc_completed),
      });
    }

    throw new Error(`Invalid KYC step: ${step}`);
  }
}

export const userService = new UserService();
