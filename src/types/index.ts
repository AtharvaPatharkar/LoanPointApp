/**
 * Core Type Definitions for Loan Point Customer App
 * Aligned for future Expo React Native & TypeScript implementation
 */

export type LoanType =
  | 'personal'
  | 'business'
  | 'home'
  | 'mortgage'
  | 'car'
  | 'education'
  | 'agriculture'
  | 'mudra';

export type ApplicationStatus =
  | 'In Progress'
  | 'Hold'
  | 'Application Sent'
  | 'Enquiry Received'
  | 'Documents Pending'
  | 'Application Submitted'
  | 'Processing'
  | 'Approved'
  | 'Disbursed'
  | 'Rejected';

export interface LoanCategory {
  id: LoanType;
  title: string;
  shortDescription: string;
  fullDescription: string;
  minAmount: number;
  maxAmount: number;
  indicativeInterestRate: string; // e.g. "10.49% - 14.50% p.a."
  tenureRange: string; // e.g. "12 to 60 Months"
  processingFee: string;
  eligibility: string[];
  requiredDocuments: string[];
  features: string[];
  iconName: string;
}

export interface LoanApplication {
  id: string; // e.g. "LP-2026-APP-8102"
  loanType: LoanType;
  loanTypeName: string;
  requestedAmount: number;
  tenureMonths?: number;
  submissionDate: string;
  status: ApplicationStatus;
  statusUpdatedDate: string;
  emiStartDate?: string;
  emiEndDate?: string;
  topUpEligibleDate?: string;
  assignedManager?: {
    name: string;
    role: string;
    phone: string;
    email: string;
  };
  pendingDocuments: string[];
  submittedDocuments: string[];
  nextAction: string;
  remarks?: string;
  isDemoRecord?: boolean;
  applicantName?: string;
  applicantMobile?: string;
  bankName?: string;
  documents?: DocumentItem[];
  interestRate?: string;
  emiAmount?: string;
  disbursementDate?: string;
  tenureYears?: string;
  isTopUp?: boolean;
  existingLoanAmount?: number;
  topUpRequestedAmount?: number;
  currentEmi?: string;
  afterTopUpEmi?: string;
  topUpStageIndex?: number;
  rejectionReason?: string;
  rejectedOn?: string;
  nextStepText?: string;
  reapplyDate?: string;
  applicantProfile?: Partial<UserProfile>;
}

export interface UserProfile {
  id: string;
  name: string;
  mobile: string;
  email: string;
  city: string;
  state?: string;
  pincode?: string;
  employmentType: 'Salaried' | 'Self Employed' | 'Business Owner' | 'Agriculturist' | 'Others';
  monthlyIncome: number;
  panNumber?: string;
  aadhaarNumber?: string;
  aadhaarLastFour?: string;
  aadhaarLinked: boolean;
  companyName?: string;
  workExperience?: string;
  salaryBank?: string;
  companyType?: string;
  hasCreditCard?: string;
  cibilScoreRange?: string;
  dob?: string;
  businessLocation?: string;
  registeredBusiness?: string;
  businessConstitution?: string;
  businessVintage?: string;
  industrySector?: string;
  annualTurnover?: string;
  isGstRegistered?: string;
  gstin?: string;
  // Car Loan
  carCondition?: string;
  carMakeModel?: string;
  carDealerSeller?: string;
  carOnRoadPrice?: string;
  carFuelType?: string;
  carMfgYear?: string;
  carDownPayment?: string;
  // Mortgage Loan (LAP)
  propertyType?: string;
  propertyLocation?: string;
  estPropertyValue?: string;
  marketValuation?: string;
  propertyOwnership?: string;
  isPropertyFreehold?: string;
  hasExistingLoanOnProperty?: string;
  lapPurpose?: string;
  // Agriculture Loan
  landHoldingAcres?: string;
  talukaVillage?: string;
  gatNumber?: string;
  irrigationSource?: string;
  primaryCrops?: string;
  hasKccCard?: string;
  farmingType?: string;
  agriLoanType?: string;
  // Govt Subsidy
  socialCategory?: string;
  enterpriseName?: string;
  enterpriseActivity?: string;
  activitySector?: string;
  businessPremises?: string;
  businessAddressLine1?: string;
  businessAddressLine2?: string;
  businessLandmark?: string;
  businessState?: string;
  businessCity?: string;
  businessPincode?: string;
  businessStartDate?: string;
  monthlyBusinessIncome?: number | string;
  officialBusinessEmail?: string;
  employmentAddressLine1?: string;
  employmentAddressLine2?: string;
  employmentLandmark?: string;
  employmentState?: string;
  employmentCity?: string;
  employmentPin?: string;
  employmentApplicantDesignation?: string;
  employmentApplicantDateOfJoining?: string;
  employmentReportingAuthName?: string;
  employmentReportingAuthMobile?: string;
  employmentReportingAuthDesignation?: string;
  educationalQualification?: string;
  mothersName?: string;
  maritalStatus?: string;
  spouseName?: string;
  spouseDob?: string;
  spouseProfile?: string;
  numberOfDependents?: string;
  bankBranchName?: string;
  bankAccountNumber?: string;
  bankAccountType?: string;
  bankAccountSince?: string;
  gender?: string;
  currentAddressLine1?: string;
  currentAddressLine2?: string;
  currentLandmark?: string;
  currentState?: string;
  currentCity?: string;
  currentPincode?: string;
  residenceType?: string;
  residenceSince?: string;
  permanentAddressLine1?: string;
  permanentAddressLine2?: string;
  permanentLandmark?: string;
  permanentState?: string;
  permanentCity?: string;
  permanentPincode?: string;
  hasUdyamNumber?: string;
  udyamRegNumber?: string;
  mudraTier?: string;
  mudraCardRequired?: string;
  // Education Loan
  studyDestination?: string;
  courseLevel?: string;
  courseName?: string;
  instituteName?: string;
  courseDuration?: string;
  admissionStatus?: string;
  totalCourseCost?: string;
  coApplicantRelation?: string;
  coApplicantName?: string;
  moratoriumPeriod?: string;
  // Personal Loan extras
  existingEmi?: string;
  ref1Name?: string;
  ref1Mobile?: string;
  ref1Relation?: string;
  ref1Designation?: string;
  ref1City?: string;
  ref2Name?: string;
  ref2Mobile?: string;
  ref2Relation?: string;
  ref2Designation?: string;
  ref2City?: string;
  hasExistingLoan?: 'YES' | 'NO' | string;
  existingLoans?: Array<{
    bankNbfc: string;
    otherBankNbfc?: string;
    loanType: string;
    otherLoanType?: string;
    loanAmount: string;
    emi: string;
    totalEmi: string;
    emiPaid: string;
  }>;
  loanPurpose?: string;
  requiredLoanAmount?: string;
  cibilEstimateScore?: number;
  memberSince: string;
  referralCode: string;
  referredBy?: string;
  role?: 'customer' | 'admin';
  avatar?: string;
  isKycCompleted?: boolean;
  kycDetails?: Record<string, any>;
  documents?: DocumentItem[];
  createdAt?: string;
  updatedAt?: string;
}

export interface DocumentItem {
  id: string;
  name: string;
  docKey?: string; // Standard key matching checklist: pan_card, aadhaar_card, passport_photo, salary_slips, bank_statement, etc.
  category: 'Identity Proof' | 'Address Proof' | 'Income Proof' | 'Property Document' | 'Other';
  fileType: string;
  fileSizeKb: number;
  uploadDate: string;
  status: 'Verified' | 'Under Review' | 'Action Needed';
  fileName: string;
  downloadUrl?: string;
  fileUri?: string;
  mimeType?: string;
}

export interface NotificationItem {
  id: string;
  title: string;
  message: string;
  type: 'application' | 'emi_due' | 'reminder' | 'offer' | 'support' | 'admin_direct' | 'user_query';
  timestamp: string;
  read: boolean;
  actionScreen?: string;
  sender?: 'admin' | 'user';
  userId?: string;
  userName?: string;
  userMobile?: string;
}

export interface NotificationPreferences {
  channels: {
    sms: boolean;
    whatsapp: boolean;
    email: boolean;
  };
  reminders: {
    emiReminders: boolean;
    loanTopUpFollowUps: boolean;
    birthdayGreetings: boolean;
    anniversaryGreetings: boolean;
    pendingDocuments: boolean;
    applicationStatusUpdates: boolean;
    callbackReminders: boolean;
    complaintUpdates: boolean;
    offersAndReferralUpdates: boolean;
  };
}

export interface CallbackRequest {
  id: string;
  customerName: string;
  mobile: string;
  preferredDate: string;
  preferredTimeSlot: string;
  topic: string;
  notes?: string;
  status: 'Pending' | 'Completed';
  createdAt: string;
}

export interface ComplaintTicket {
  id: string; // e.g. "LP-TKT-5512"
  category: string;
  subject: string;
  description: string;
  status: 'Received' | 'In Investigation' | 'Resolved';
  createdAt: string;
  updatedAt: string;
  assignedTo: string;
  resolutionRemarks?: string;
}

export interface ReferralRecord {
  id: string;
  refereeName: string;
  refereeMobileMasked: string;
  loanType: string;
  status: 'Enquiry Registered' | 'Loan Disbursed' | 'In Progress';
  date: string;
  rewardPoints: number;
}

export interface BankRateComparison {
  lenderName: string;
  loanType: LoanType;
  indicativeRateMin: number;
  indicativeRateMax: number;
  processingFee: string;
  maxTenureYears: number;
  isPublicSector: boolean;
  note: string;
}

export type InsuranceType =
  | 'health'
  | 'life'
  | 'motor'
  | 'personal_accident'
  | 'home_property'
  | 'travel';

export type InsuranceStatus =
  | 'Request Received'
  | 'Quote Shared'
  | 'Inspection Scheduled'
  | 'Documents Verified'
  | 'Policy Issued'
  | 'Rejected';

export interface InsuranceApplication {
  id: string; // e.g. "INS-2026-9812"
  userId?: string | null;
  applicantName: string;
  mobile: string;
  insuranceType: InsuranceType | string;
  insuranceTypeName?: string;
  details?: Record<string, any>;
  status: InsuranceStatus | string;
  statusUpdatedAt: string;
  remarks?: string;
  nextAction?: string;
  createdAt: string;
}

export type ReferralStatus =
  | 'Referral Submitted'
  | 'Login / Application'
  | 'Loan Approval'
  | 'Disbursed'
  | 'Rejected';

export interface ReferralLead {
  id: string; // e.g. "REF-202611-1042"
  referrerUserId?: string | null;
  referrerMobile: string;
  friendName: string;
  friendMobile: string;
  loanProduct: string;
  city: string;
  state?: string;
  loanAmount: number;
  status: ReferralStatus | string;
  payoutAmount: number;
  payoutStatus: 'Pending' | 'Approved' | 'Paid' | 'Rejected' | string;
  remarks?: string;
  nextAction?: string;
  statusUpdatedAt: string;
  createdAt: string;
}
