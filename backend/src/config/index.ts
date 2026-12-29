import fs from 'node:fs';
import path from 'node:path';

function loadEnvFile(filePath: string) {
  if (!fs.existsSync(filePath)) return;
  const content = fs.readFileSync(filePath, 'utf-8');
  for (const line of content.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eqIdx = trimmed.indexOf('=');
    if (eqIdx !== -1) {
      const key = trimmed.slice(0, eqIdx).trim();
      let val = trimmed.slice(eqIdx + 1).trim();
      if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
        val = val.slice(1, -1);
      }
      if (!process.env[key]) {
        process.env[key] = val;
      }
    }
  }
}

// Load backend/.env specifically
const backendRootEnv = path.resolve(__dirname, '../../.env');
const cwdEnv = path.resolve(process.cwd(), '.env');
const cwdBackendEnv = path.resolve(process.cwd(), 'backend/.env');

[backendRootEnv, cwdBackendEnv, cwdEnv].forEach(loadEnvFile);

export interface Config {
  env: string;
  port: number;
  host: string;
  databaseUrl: string;
  brevoApiKey?: string;
  brevoSenderEmail?: string;
  brevoSenderName?: string;
  resendApiKey: string;
  resendFromEmail: string;
  resendFromName: string;
  smtpHost: string;
  smtpPort: number;
  smtpSecure: boolean;
  smtpUser: string;
  smtpPass: string;
  smtpFromEmail: string;
  smtpFromName: string;
  googlePlacesApiKey?: string;
  googlePlaceId?: string;
  imageKitPublicKey: string;
  imageKitPrivateKey: string;
  imageKitUrlEndpoint: string;
  jwtSecret: string;
  corsOrigins: string;
  adminMobile: string;
  adminPin: string;
  adminPasswordHash: string;
  otpMode: 'development' | 'production';
  whatsappApiVersion: string;
  whatsappPhoneNumberId: string;
  whatsappBusinessAccountId: string;
  whatsappAccessToken: string;
  whatsappTemplateId: string;
  whatsappTemplateName: string;
  upstashRedisRestUrl?: string;
  upstashRedisRestToken?: string;
}

export function getConfig(): Config {
  return {
    env: process.env.NODE_ENV || 'development',
    port: parseInt(process.env.PORT || '4000', 10),
    host: process.env.HOST || '0.0.0.0',
    databaseUrl: process.env.DATABASE_URL || '',
    brevoApiKey: process.env.BREVO_API_KEY || '',
    brevoSenderEmail: process.env.BREVO_SENDER_EMAIL || 'arvindpatil555999@gmail.com',
    brevoSenderName: process.env.BREVO_SENDER_NAME || 'Loan Point',
    resendApiKey: process.env.RESEND_API_KEY || '',
    resendFromEmail: process.env.RESEND_FROM_EMAIL || 'onboarding@resend.dev',
    resendFromName: process.env.RESEND_FROM_NAME || 'LoanPoint',
    smtpHost: process.env.SMTP_HOST || 'smtpout.secureserver.net',
    smtpPort: Number(process.env.SMTP_PORT || 587),
    smtpSecure: (process.env.SMTP_SECURE || 'false').toLowerCase() === 'true',
    smtpUser: process.env.SMTP_USER || 'info@loanpoint.in',
    smtpPass: process.env.SMTP_PASS || '',
    smtpFromEmail: process.env.SMTP_FROM_EMAIL || 'info@loanpoint.in',
    smtpFromName: process.env.SMTP_FROM_NAME || 'LoanPoint',
    googlePlacesApiKey: process.env.GOOGLE_PLACES_API_KEY || '',
    googlePlaceId: process.env.GOOGLE_PLACE_ID || 'ChIJLy2Wo0HW0TsRiEKAhjtJx9U',
    imageKitPublicKey: process.env.IMAGEKIT_PUBLIC_KEY || '',
    imageKitPrivateKey: process.env.IMAGEKIT_PRIVATE_KEY || '',
    imageKitUrlEndpoint: process.env.IMAGEKIT_URL_ENDPOINT || '',
    jwtSecret: process.env.JWT_SECRET || '',
    corsOrigins: process.env.CORS_ORIGINS || '*',
    adminMobile: process.env.ADMIN_MOBILE || '',
    adminPin: process.env.ADMIN_PIN || '',
    adminPasswordHash: process.env.ADMIN_PASSWORD_HASH || '',
    otpMode: (process.env.OTP_MODE || 'development') as 'development' | 'production',
    whatsappApiVersion: process.env.WHATSAPP_API_VERSION || 'v21.0',
    whatsappPhoneNumberId: process.env.WHATSAPP_PHONE_NUMBER_ID || '',
    whatsappBusinessAccountId: process.env.WHATSAPP_BUSINESS_ACCOUNT_ID || '',
    whatsappAccessToken: process.env.WHATSAPP_ACCESS_TOKEN || '',
    whatsappTemplateId: process.env.WHATSAPP_TEMPLATES_ID || '',
    whatsappTemplateName: process.env.WHATSAPP_TEMPLATES_NAME || 'opt',
    upstashRedisRestUrl: process.env.UPSTASH_REDIS_REST_URL,
    upstashRedisRestToken: process.env.UPSTASH_REDIS_REST_TOKEN,
  };
}

export function validateEnvironment(): void {
  const current = getConfig();
  const errors: string[] = [];

  if (!current.databaseUrl) {
    errors.push('DATABASE_URL is required but not configured.');
  }

  if (!current.jwtSecret || current.jwtSecret.length < 32) {
    errors.push('JWT_SECRET must be configured and contain at least 32 characters for HMAC-SHA256 security.');
  }

  if (!current.adminMobile) {
    errors.push('ADMIN_MOBILE is required in environment configuration.');
  }

  if (!current.adminPin && !current.adminPasswordHash) {
    errors.push('ADMIN_PIN or ADMIN_PASSWORD_HASH must be configured in environment configuration.');
  }

  if (!current.imageKitPrivateKey) {
    errors.push('IMAGEKIT_PRIVATE_KEY is required for backend file signing.');
  }

  if (current.env === 'production') {
    if (current.otpMode === 'development') {
      errors.push('CRITICAL: Demo OTP mode (OTP_MODE=development) is strictly forbidden when NODE_ENV=production. A production SMS provider must be configured.');
    }
  }

  if (errors.length > 0) {
    const errorMsg = `[Configuration Error] Backend cannot start due to missing or insecure configuration:\n - ${errors.join('\n - ')}`;
    console.error(errorMsg);
    throw new Error(errorMsg);
  }
}

export const config: Config = getConfig();
