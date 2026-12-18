import { UserProfile } from '../types';
import { ProfileKycFormData } from '../components/common/ProfileKycStepsContent';
import { dbSyncService } from '../services/dbSyncService';

/**
 * Returns an amber highlight border style when a pre-filled field has been modified.
 */
export function getChangedBorderStyle(current: unknown, original: unknown) {
  const cur = String(current ?? '').trim();
  const orig = String(original ?? '').trim();
  if (orig && cur !== orig) {
    return { borderColor: '#f59e0b', borderWidth: 1.5 } as const;
  }
  return undefined;
}

/**
 * Syncs Step 1 basic profile edits (name, email, employmentType, state, city)
 * to the backend database if any value changed.
 */
export async function syncStep1ProfileChanges(
  user: UserProfile | null | undefined,
  fields: {
    name?: string;
    email?: string;
    employmentType?: string;
    state?: string;
    city?: string;
    requiredLoanAmount?: string;
  },
  onUserUpdated?: (updated: UserProfile) => void
): Promise<void> {
  if (!user) return;
  const updates: Partial<UserProfile> = {};
  if (fields.name !== undefined && fields.name !== user.name) updates.name = fields.name;
  if (fields.email !== undefined && fields.email !== user.email) updates.email = fields.email;
  if (fields.employmentType !== undefined && fields.employmentType !== user.employmentType) {
    updates.employmentType = fields.employmentType as UserProfile['employmentType'];
  }
  if (fields.state !== undefined && fields.state !== user.state) updates.state = fields.state;
  if (fields.city !== undefined && fields.city !== user.city) updates.city = fields.city;
  if (fields.requiredLoanAmount !== undefined && fields.requiredLoanAmount !== user.requiredLoanAmount) {
    updates.requiredLoanAmount = fields.requiredLoanAmount;
  }

  if (Object.keys(updates).length > 0) {
    const merged = { ...user, ...updates };
    try {
      await dbSyncService.updateUserProfile(merged);
      onUserUpdated?.(merged);
    } catch {
      // keep existing state if API fails
    }
  }
}

/**
 * Maps ProfileKycFormData onto a UserProfile object so all top-level database
 * columns and kycDetails are consistently synced to the backend.
 */
export function buildUpdatedUserProfile(
  user: UserProfile | null | undefined,
  data: ProfileKycFormData,
  options?: { preserveBasicFields?: boolean }
): UserProfile {
  const base: Record<string, any> = {
    ...(user || {}),
    name: data.name || user?.name || '',
    email: data.email ?? user?.email ?? '',
    employmentType: data.employmentType,
    state: data.state ?? user?.state ?? '',
    city: data.city ?? user?.city ?? '',
    pincode: data.currPin ?? user?.pincode ?? '',
    dob: data.dob ?? user?.dob ?? '',
    gender: data.gender ?? user?.gender ?? '',
    panNumber: data.panNumber ?? user?.panNumber ?? '',
    aadhaarNumber: data.aadhaarNumber ?? user?.aadhaarNumber ?? '',
    salaryBank: data.bankName ?? user?.salaryBank ?? '',
    educationalQualification: data.education ?? user?.educationalQualification ?? '',
    mothersName: data.motherName ?? user?.mothersName ?? '',
    maritalStatus: data.maritalStatus ?? user?.maritalStatus ?? '',
    spouseName: data.spouseName || user?.spouseName || '',
    spouseDob: data.spouseDob ?? user?.spouseDob ?? '',
    spouseProfile: data.spouseProfile ?? user?.spouseProfile ?? '',
    numberOfDependents: data.dependents ?? user?.numberOfDependents ?? '',
    bankBranchName: data.branchDetails ?? user?.bankBranchName ?? '',
    bankAccountNumber: data.accountNumber ?? user?.bankAccountNumber ?? '',
    bankAccountType: data.accountType ?? user?.bankAccountType ?? '',
    bankAccountSince: data.accountSince ?? user?.bankAccountSince ?? '',
    currentAddressLine1: data.currLine1 ?? user?.currentAddressLine1 ?? '',
    currentAddressLine2: data.currLine2 || user?.currentAddressLine2 || '',
    currentLandmark: data.currLandmark || user?.currentLandmark || '',
    currentState: data.currState ?? data.state ?? user?.currentState ?? user?.state ?? '',
    currentCity: data.currCity ?? user?.currentCity ?? user?.city ?? '',
    currentPincode: data.currPin ?? user?.currentPincode ?? user?.pincode ?? '',
    residenceType: data.residenceType ?? user?.residenceType ?? '',
    residenceSince: data.residenceSince ?? user?.residenceSince ?? '',
    permanentAddressLine1: data.permLine1 ?? user?.permanentAddressLine1 ?? '',
    permanentAddressLine2: data.permLine2 || user?.permanentAddressLine2 || '',
    permanentLandmark: data.permLandmark || user?.permanentLandmark || '',
    permanentState: data.permState ?? data.state ?? user?.permanentState ?? '',
    permanentCity: data.permCity ?? user?.permanentCity ?? '',
    permanentPincode: data.permPin ?? user?.permanentPincode ?? '',
    businessAddressLine1: data.bizLine1 ?? user?.businessAddressLine1 ?? '',
    registeredBusiness: data.businessName ?? user?.registeredBusiness ?? '',
    businessConstitution: data.businessType ?? user?.businessConstitution ?? '',
    industrySector: data.businessCategory ?? user?.industrySector ?? '',
    isGstRegistered: data.hasGst ?? user?.isGstRegistered ?? '',
    gstin: data.gstNumber ?? user?.gstin ?? '',
    hasUdyamNumber: data.hasUdyam ?? user?.hasUdyamNumber ?? '',
    udyamRegNumber: data.udyamNumber ?? user?.udyamRegNumber ?? '',
    companyName: data.officeName ?? user?.companyName ?? '',
    ...(data.employmentType === 'Self Employed'
      ? {
          employmentApplicantDesignation:
            data.selfEmpDesignation ?? user?.employmentApplicantDesignation ?? '',
        }
      : {}),
    businessAddressLine2: data.bizLine2 || user?.businessAddressLine2 || '',
    businessLandmark: data.bizLandmark || user?.businessLandmark || '',
    businessState: data.bizState ?? user?.businessState ?? '',
    businessCity: data.bizCity ?? user?.businessCity ?? '',
    businessPincode: data.bizPin ?? user?.businessPincode ?? '',
    businessPremises: data.bizPremises ?? user?.businessPremises ?? '',
    businessStartDate: data.bizStartDate ?? user?.businessStartDate ?? '',
    monthlyBusinessIncome:
      data.bizMonthlyIncome !== undefined && data.bizMonthlyIncome !== null && data.bizMonthlyIncome !== ''
        ? Number(data.bizMonthlyIncome)
        : user?.monthlyBusinessIncome,
    officialBusinessEmail: data.bizEmail || user?.officialBusinessEmail || '',
    ...(data.employmentType === 'Salaried'
      ? {
          employmentAddressLine1: data.officeLine1 ?? user?.employmentAddressLine1 ?? '',
          employmentAddressLine2: data.officeLine2 || user?.employmentAddressLine2 || '',
          employmentLandmark: data.officeLandmark || user?.employmentLandmark || '',
          employmentState: data.officeState ?? user?.employmentState ?? '',
          employmentCity: data.officeCity ?? user?.employmentCity ?? '',
          employmentPin: data.officePin ?? user?.employmentPin ?? '',
          employmentApplicantDesignation:
            data.designation ?? user?.employmentApplicantDesignation ?? '',
          employmentApplicantDateOfJoining:
            data.dateOfJoining ?? user?.employmentApplicantDateOfJoining ?? '',
          employmentReportingAuthName:
            data.reportingAuthName ?? user?.employmentReportingAuthName ?? '',
          employmentReportingAuthMobile:
            data.reportingAuthMobile ?? user?.employmentReportingAuthMobile ?? '',
          employmentReportingAuthDesignation:
            data.reportingAuthDesignation ?? user?.employmentReportingAuthDesignation ?? '',
        }
      : {}),
    kycDetails: data,
    isKycCompleted: Boolean(data.panNumber && data.aadhaarNumber && data.currLine1),
  };
  if (options?.preserveBasicFields) {
    delete base.name;
    delete base.email;
    delete base.employmentType;
    delete base.state;
    delete base.city;
  }
  return base as UserProfile;
}
