-- Migration: Complete LoanPoint Schema for Neon Postgres
-- Created: 2026-11-17

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 1. Users Table (Organized by KYC Steps 1-8)
CREATE TABLE IF NOT EXISTS users (
  -- Core / Auth
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  mobile VARCHAR(15) UNIQUE NOT NULL,
  referral_code VARCHAR(20) UNIQUE,
  referred_by VARCHAR(20),

  -- Step 1: Basic Details
  full_name VARCHAR(150) NOT NULL,
  email VARCHAR(150),
  employment_type VARCHAR(50),
  state VARCHAR(100),
  city VARCHAR(100),
  required_loan_amount VARCHAR(50),

  -- Step 2: Applicant Details
  dob VARCHAR(20),
  gender VARCHAR(20),
  pan_number VARCHAR(10),
  aadhaar_number VARCHAR(12),
  aadhaar_last_four VARCHAR(4),
  educational_qualification VARCHAR(100),
  mothers_name VARCHAR(150),
  marital_status VARCHAR(30),
  spouse_name VARCHAR(150),
  spouse_dob VARCHAR(20),
  spouse_profile VARCHAR(100),
  number_of_dependents VARCHAR(20),

  -- Step 3: Address Details
  current_address_line1 TEXT,
  current_address_line2 TEXT,
  current_landmark VARCHAR(150),
  current_state VARCHAR(100),
  current_city VARCHAR(100),
  current_pincode VARCHAR(10),
  residence_type VARCHAR(50),
  residence_since VARCHAR(30),
  permanent_address_line1 TEXT,
  permanent_address_line2 TEXT,
  permanent_landmark VARCHAR(150),
  permanent_state VARCHAR(100),
  permanent_city VARCHAR(100),
  permanent_pincode VARCHAR(10),

  -- Step 4: Employment & Business Details
  monthly_income NUMERIC(12, 2) DEFAULT 0,
  company_name VARCHAR(150),
  company_type VARCHAR(50),
  work_experience VARCHAR(50),
  industry_sector VARCHAR(100),
  annual_turnover VARCHAR(50),
  is_gst_registered VARCHAR(10),
  gstin VARCHAR(20),
  business_vintage VARCHAR(50),
  business_premises VARCHAR(50),
  has_udyam_number VARCHAR(10),
  udyam_reg_number VARCHAR(50),
  business_address_line1 TEXT,
  business_address_line2 TEXT,
  business_landmark VARCHAR(150),
  business_state VARCHAR(100),
  business_city VARCHAR(100),
  business_pincode VARCHAR(10),
  business_start_date VARCHAR(20),
  official_business_email VARCHAR(150),
  employment_address_line1 TEXT,
  employment_address_line2 TEXT,
  employment_landmark VARCHAR(150),
  employment_state VARCHAR(100),
  employment_city VARCHAR(100),
  employment_pin VARCHAR(10),
  employment_applicant_designation VARCHAR(100),
  employment_applicant_date_of_joining VARCHAR(20),
  employment_reporting_auth_name VARCHAR(150),
  employment_reporting_auth_mobile VARCHAR(15),
  employment_reporting_auth_designation VARCHAR(100),

  -- Step 5: Bank Details
  salary_bank VARCHAR(100),
  bank_branch_name VARCHAR(150),
  bank_account_number VARCHAR(50),
  bank_account_type VARCHAR(50),
  bank_account_since VARCHAR(30),

  -- Step 6: Local References
  ref1_name VARCHAR(150),
  ref1_mobile VARCHAR(15),
  ref1_relation VARCHAR(50),
  ref1_designation VARCHAR(100),
  ref1_city VARCHAR(100),
  ref2_name VARCHAR(150),
  ref2_mobile VARCHAR(15),
  ref2_relation VARCHAR(50),
  ref2_designation VARCHAR(100),
  ref2_city VARCHAR(100),

  -- Step 7: Existing Loan Details
  has_existing_loan VARCHAR(10),
  existing_loans JSONB DEFAULT '[]'::jsonb,

  -- Step 8: Document Upload & KYC Status
  documents JSONB DEFAULT '[]'::jsonb,
  is_kyc_completed BOOLEAN DEFAULT FALSE,
  kyc_details JSONB DEFAULT '{}'::jsonb,

  -- Timestamps
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Index for phone number lookups
CREATE INDEX IF NOT EXISTS idx_users_mobile ON users(mobile);

-- 2. Loan Applications Table
CREATE TABLE IF NOT EXISTS loan_applications (
  id VARCHAR(50) PRIMARY KEY,
  user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  applicant_name VARCHAR(150) NOT NULL,
  mobile VARCHAR(15) NOT NULL,
  loan_type VARCHAR(30) NOT NULL,
  requested_amount NUMERIC(14, 2) NOT NULL,
  tenure_months INTEGER NOT NULL,
  aadhaar_number VARCHAR(12),
  status VARCHAR(50) DEFAULT 'Enquiry Received',
  status_updated_at TIMESTAMPTZ DEFAULT NOW(),
  assigned_manager JSONB,
  remarks TEXT,
  next_action TEXT,
  pending_documents JSONB DEFAULT '[]'::jsonb,
  submitted_documents JSONB DEFAULT '[]'::jsonb,
  data JSONB DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_loan_apps_mobile ON loan_applications(mobile);
CREATE INDEX IF NOT EXISTS idx_loan_apps_status ON loan_applications(status);

-- 3. Application Documents Table
CREATE TABLE IF NOT EXISTS application_documents (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  application_id VARCHAR(50) REFERENCES loan_applications(id) ON DELETE CASCADE,
  document_name VARCHAR(100) NOT NULL,
  document_type VARCHAR(50),
  status VARCHAR(30) DEFAULT 'pending',
  file_url TEXT,
  uploaded_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_app_docs_application_id ON application_documents(application_id);

-- 4. Callback Requests Table
CREATE TABLE IF NOT EXISTS callback_requests (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  applicant_name VARCHAR(150) NOT NULL,
  mobile VARCHAR(15) NOT NULL,
  loan_type VARCHAR(30),
  preferred_time VARCHAR(50),
  status VARCHAR(30) DEFAULT 'open',
  agent_notes TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_callback_mobile ON callback_requests(mobile);

-- 5. Support Tickets Table
CREATE TABLE IF NOT EXISTS support_tickets (
  id VARCHAR(50) PRIMARY KEY,
  user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  category VARCHAR(50) NOT NULL,
  subject VARCHAR(200) NOT NULL,
  description TEXT NOT NULL,
  status VARCHAR(30) DEFAULT 'Open',
  resolution_notes TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_tickets_user_id ON support_tickets(user_id);

-- 6. Notifications Table
CREATE TABLE IF NOT EXISTS notifications (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID REFERENCES users(id) ON DELETE CASCADE,
  title VARCHAR(150) NOT NULL,
  message TEXT NOT NULL,
  type VARCHAR(30) DEFAULT 'system',
  is_read BOOLEAN DEFAULT FALSE,
  action_route VARCHAR(100),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_notifications_user_id ON notifications(user_id);
