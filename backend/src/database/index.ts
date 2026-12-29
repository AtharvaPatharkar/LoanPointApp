import { neon, NeonQueryFunction } from '@neondatabase/serverless';
import { config } from '../config/index.js';

let sqlClient: NeonQueryFunction<false, false> | null = null;

export function getDb() {
  if (!sqlClient) {
    if (!config.databaseUrl) {
      throw new Error('DATABASE_URL is not configured on the server');
    }
    sqlClient = neon(config.databaseUrl);
  }
  return sqlClient;
}

export async function testDbConnection(): Promise<boolean> {
  try {
    const sql = getDb();
    const result = (await sql`SELECT 1 as connected;`) as any[];
    
    // Automatically ensure all required columns exist in Neon DB for users & loan_applications
    await sql`ALTER TABLE users ADD COLUMN IF NOT EXISTS aadhaar_number VARCHAR(12);`;
    await sql`ALTER TABLE users ADD COLUMN IF NOT EXISTS company_name VARCHAR(150);`;
    await sql`ALTER TABLE users ADD COLUMN IF NOT EXISTS work_experience VARCHAR(50);`;
    await sql`ALTER TABLE users ADD COLUMN IF NOT EXISTS salary_bank VARCHAR(100);`;
    await sql`ALTER TABLE users ADD COLUMN IF NOT EXISTS company_type VARCHAR(50);`;
    await sql`ALTER TABLE users ADD COLUMN IF NOT EXISTS dob VARCHAR(20);`;
    await sql`ALTER TABLE users ADD COLUMN IF NOT EXISTS business_vintage VARCHAR(50);`;
    await sql`ALTER TABLE users ADD COLUMN IF NOT EXISTS industry_sector VARCHAR(100);`;
    await sql`ALTER TABLE users ADD COLUMN IF NOT EXISTS annual_turnover VARCHAR(50);`;
    await sql`ALTER TABLE users ADD COLUMN IF NOT EXISTS is_gst_registered VARCHAR(10);`;
    await sql`ALTER TABLE users ADD COLUMN IF NOT EXISTS gstin VARCHAR(20);`;
    // Car loan
    // Mortgage / LAP / Home loan
    await sql`ALTER TABLE users ADD COLUMN IF NOT EXISTS market_valuation VARCHAR(50);`;
    await sql`ALTER TABLE users ADD COLUMN IF NOT EXISTS has_existing_loan_on_property VARCHAR(10);`;
    // Agriculture loan
    // Govt subsidy loan
    await sql`ALTER TABLE users ADD COLUMN IF NOT EXISTS business_premises VARCHAR(50);`;
    await sql`ALTER TABLE users ADD COLUMN IF NOT EXISTS has_udyam_number VARCHAR(10);`;
    await sql`ALTER TABLE users ADD COLUMN IF NOT EXISTS udyam_reg_number VARCHAR(50);`;
    // Education loan
    // Personal loan extras
    await sql`ALTER TABLE loan_applications ADD COLUMN IF NOT EXISTS aadhaar_number VARCHAR(12);`;
    // Sessions table for hardened JWT session management
    await sql`CREATE TABLE IF NOT EXISTS user_sessions (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      user_id VARCHAR(100) NOT NULL,
      refresh_token_hash VARCHAR(128) NOT NULL UNIQUE,
      role VARCHAR(20) NOT NULL DEFAULT 'customer',
      ip_address VARCHAR(50),
      user_agent TEXT,
      is_revoked BOOLEAN DEFAULT false,
      expires_at TIMESTAMPTZ NOT NULL,
      created_at TIMESTAMPTZ DEFAULT NOW(),
      updated_at TIMESTAMPTZ DEFAULT NOW()
    );`;
    await sql`CREATE INDEX IF NOT EXISTS idx_user_sessions_user_id ON user_sessions(user_id);`;
    await sql`CREATE INDEX IF NOT EXISTS idx_user_sessions_hash ON user_sessions(refresh_token_hash);`;

    // Deleted Users Table for archiving removed customer accounts
    await sql`CREATE TABLE IF NOT EXISTS deleted_users (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      original_user_id VARCHAR(100),
      full_name VARCHAR(150),
      mobile VARCHAR(20),
      email VARCHAR(150),
      city VARCHAR(100),
      employment_type VARCHAR(50),
      monthly_income NUMERIC,
      pan_number VARCHAR(20),
      aadhaar_number VARCHAR(20),
      referral_code VARCHAR(50),
      is_kyc_completed BOOLEAN,
      documents JSONB,
      deleted_by VARCHAR(50) DEFAULT 'admin',
      deleted_at TIMESTAMPTZ DEFAULT NOW(),
      metadata JSONB
    );`;
    await sql`CREATE INDEX IF NOT EXISTS idx_deleted_users_mobile ON deleted_users(mobile);`;
    try {
      await sql`CREATE UNIQUE INDEX IF NOT EXISTS idx_users_email_unique ON users (LOWER(email)) WHERE email IS NOT NULL AND TRIM(email) <> '';`;
    } catch (idxErr: any) {
      console.warn('[Database] Could not create unique email index (duplicate emails may exist):', idxErr?.message || idxErr);
    }
    
    return Boolean(result && result.length > 0);
  } catch (error) {
    console.error('[Database Connection Error]:', error);
    return false;
  }
}
