import { UserProfile } from '../types';
import { ProfileKycFormData } from '../components/common/ProfileKycStepsContent';

/**
 * Maps ProfileKycFormData onto a UserProfile object so all top-level database
 * columns and kycDetails are consistently synced to the backend.
 */
export function buildUpdatedUserProfile(
  user: UserProfile | null | undefined,
  data: ProfileKycFormData
): UserProfile {
  return {
    ...(user || {}),
    name: data.name || user?.name || '',
    email: data.email || user?.email || '',
    employmentType: data.employmentType,
    state: data.state || user?.state || '',
    city: data.city || user?.city || '',
    pincode: data.currPin || user?.pincode || '',
    dob: data.dob || user?.dob || '',
    gender: data.gender || user?.gender || '',
    panNumber: data.panNumber || user?.panNumber || '',
    aadhaarNumber: data.aadhaarNumber || user?.aadhaarNumber || '',
    salaryBank: data.bankName || user?.salaryBank || '',
    educationalQualification: data.education || user?.educationalQualification || '',
    mothersName: data.motherName || user?.mothersName || '',
    maritalStatus: data.maritalStatus || user?.maritalStatus || '',
    spouseName: data.spouseName || user?.spouseName || '',
    spouseDob: data.spouseDob || user?.spouseDob || '',
    spouseProfile: data.spouseProfile || user?.spouseProfile || '',
    numberOfDependents: data.dependents || user?.numberOfDependents || '',
    bankBranchName: data.branchDetails || user?.bankBranchName || '',
    bankAccountNumber: data.accountNumber || user?.bankAccountNumber || '',
    bankAccountType: data.accountType || user?.bankAccountType || '',
    bankAccountSince: data.accountSince || user?.bankAccountSince || '',
    currentAddressLine1: data.currLine1 || user?.currentAddressLine1 || '',
    currentAddressLine2: data.currLine2 || user?.currentAddressLine2 || '',
    currentLandmark: data.currLandmark || user?.currentLandmark || '',
    currentState: data.state || user?.currentState || user?.state || '',
    currentCity: data.currCity || user?.currentCity || user?.city || '',
    currentPincode: data.currPin || user?.currentPincode || user?.pincode || '',
    residenceType: data.residenceType || user?.residenceType || '',
    residenceSince: data.residenceSince || user?.residenceSince || '',
    permanentAddressLine1: data.permLine1 || user?.permanentAddressLine1 || '',
    permanentAddressLine2: data.permLine2 || user?.permanentAddressLine2 || '',
    permanentLandmark: data.permLandmark || user?.permanentLandmark || '',
    permanentState: data.state || user?.permanentState || '',
    permanentCity: data.permCity || user?.permanentCity || '',
    permanentPincode: data.permPin || user?.permanentPincode || '',
    businessAddressLine1: data.bizLine1 || user?.businessAddressLine1 || '',
    businessAddressLine2: data.bizLine2 || user?.businessAddressLine2 || '',
    businessLandmark: data.bizLandmark || user?.businessLandmark || '',
    businessState: data.bizState || user?.businessState || '',
    businessCity: data.bizCity || user?.businessCity || '',
    businessPincode: data.bizPin || user?.businessPincode || '',
    businessPremises: data.bizPremises || user?.businessPremises || '',
    businessStartDate: data.bizStartDate || user?.businessStartDate || '',
    monthlyBusinessIncome: data.bizMonthlyIncome
      ? Number(data.bizMonthlyIncome)
      : user?.monthlyBusinessIncome,
    officialBusinessEmail: data.bizEmail || user?.officialBusinessEmail || '',
    ...(data.employmentType === 'Salaried'
      ? {
          employmentAddressLine1: data.officeLine1 || user?.employmentAddressLine1 || '',
          employmentAddressLine2: data.officeLine2 || user?.employmentAddressLine2 || '',
          employmentLandmark: data.officeLandmark || user?.employmentLandmark || '',
          employmentState: data.officeState || user?.employmentState || '',
          employmentCity: data.officeCity || user?.employmentCity || '',
          employmentPin: data.officePin || user?.employmentPin || '',
          employmentApplicantDesignation:
            data.designation || user?.employmentApplicantDesignation || '',
          employmentApplicantDateOfJoining:
            data.dateOfJoining || user?.employmentApplicantDateOfJoining || '',
          employmentReportingAuthMobile:
            data.reportingAuthMobile || user?.employmentReportingAuthMobile || '',
          employmentReportingAuthDesignation:
            data.reportingAuthDesignation || user?.employmentReportingAuthDesignation || '',
        }
      : {}),
    kycDetails: data,
    isKycCompleted: Boolean(data.panNumber && data.aadhaarNumber && data.currLine1),
  } as UserProfile;
}
