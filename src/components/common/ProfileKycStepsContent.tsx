import React, { useState, useEffect } from 'react';
import { UppercaseTextInput as TextInput } from './UppercaseTextInput';
import { CityAutocompleteInput } from './CityAutocompleteInput';
import {
  StyleSheet,
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
  Keyboard,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { UserProfile } from '../../types';
import { cityLocationService } from '../../services/cityLocationService';
import { CalendarPickerModal } from './CalendarPickerModal';
import { colors } from '../../theme/colors';

const GENDER_OPTIONS = ['Male', 'Female', 'Other'] as const;
const EDUCATION_OPTIONS = [
  'Below 10th',
  '10th Pass',
  '12th Pass',
  'Graduate',
  'Post Graduate',
  'Professional',
] as const;
const MARITAL_OPTIONS = ['Single', 'Married', 'Divorced', 'Widowed'] as const;
const SPOUSE_PROFILE_OPTIONS = ['Salaried', 'Self Employed', 'Homemaker', 'Other'] as const;
const RESIDENCE_TYPE_OPTIONS = ['Owned', 'Rented', 'Parental / Family', 'Company Provided'] as const;
const SELF_EMP_DESIGNATION_OPTIONS = [
  'Owner',
  'Proprietor',
  'Partner',
  'Director',
  'Managing Director',
  'Other',
] as const;
const BUSINESS_TYPE_OPTIONS = ['Proprietorship', 'Partnership', 'LLP', 'Pvt. Ltd.', 'Other'] as const;
const BUSINESS_CATEGORY_OPTIONS = [
  'Trading / Wholesale / Retail',
  'Manufacturing / Production',
  'Service Provider',
  'Construction / Real Estate',
  'Transport / Logistics',
  'Hotel / Restaurant / Food Business',
  'Agriculture / Allied Activities',
  'Healthcare / Medical / Pharmacy',
  'IT / Software / Consultancy',
  'Other Business',
] as const;
const PREMISES_TYPE_OPTIONS = ['Owned', 'Rented', 'Family Owned', 'Other'] as const;
const YES_NO_OPTIONS = ['Yes', 'No'] as const;
const INDIAN_BANKS = [
  'State Bank of India (SBI)',
  'HDFC Bank',
  'ICICI Bank',
  'Axis Bank',
  'Kotak Mahindra Bank',
  'Bank of Baroda',
  'Punjab National Bank (PNB)',
  'Canara Bank',
  'Union Bank of India',
  'Bank of India',
  'Bank of Maharashtra',
  'Indian Bank',
  'Central Bank of India',
  'IDBI Bank',
  'IndusInd Bank',
  'Yes Bank',
  'Federal Bank',
  'IDFC First Bank',
  'Bandhan Bank',
  'RBL Bank',
  'South Indian Bank',
  'UCO Bank',
  'Indian Overseas Bank',
  'Punjab & Sind Bank',
  'Other Indian Bank',
] as const;
const ACCOUNT_TYPE_OPTIONS = [
  'Savings Account',
  'Current Account',
  'Salary Account',
  'CC/OD Account',
] as const;
const RELATION_OPTIONS = [
  'Friend',
  'Colleague',
  'Neighbor',
  'Relative',
  'Business Associate',
  'Other',
] as const;

export interface ProfileKycFormData {
  // Step 1
  name: string;
  email: string;
  employmentType: 'Salaried' | 'Self Employed';
  state: string;
  city: string;
  // Step 2
  dob: string;
  gender: string;
  panNumber: string;
  aadhaarNumber: string;
  education: string;
  motherName: string;
  maritalStatus: string;
  spouseName: string;
  spouseDob: string;
  spouseProfile: string;
  dependents: string;
  // Step 3
  currLine1: string;
  currLine2: string;
  currLandmark: string;
  currState: string;
  currCity: string;
  currPin: string;
  residenceType: string;
  residenceSince: string;
  sameAsCurrent: boolean;
  permLine1: string;
  permLine2: string;
  permLandmark: string;
  permState: string;
  permCity: string;
  permPin: string;
  [key: string]: any;
}

interface ProfileKycStepsContentProps {
  user: UserProfile | null;
  isSaving: boolean;
  onSaveProfile: (data: ProfileKycFormData) => void;
  onCancel: () => void;
  hideBasicFields?: boolean;
  initialState?: string;
  initialCity?: string;
  initialEmploymentType?: 'Salaried' | 'Self Employed';
  controlledSubStep?: 1 | 2 | 3;
  onSubStepChange?: (subStep: 1 | 2 | 3) => void;
  submitButtonLabel?: string;
  customSection?: 'applicant' | 'address' | 'employment' | 'bank';
  onCustomStepChange?: (nextStep: number) => void;
}

export const ProfileKycStepsContent: React.FC<ProfileKycStepsContentProps> = ({
  user,
  isSaving,
  onSaveProfile,
  onCancel,
  hideBasicFields = false,
  initialState = '',
  initialCity = '',
  initialEmploymentType,
  controlledSubStep,
  onSubStepChange,
  submitButtonLabel,
  customSection,
  onCustomStepChange,
}) => {
  const [internalStep, setInternalStep] = useState<1 | 2 | 3>(controlledSubStep ?? 1);
  const step: 1 | 2 | 3 | 4 =
    customSection === 'employment'
      ? 1
      : customSection === 'applicant'
      ? 2
      : customSection === 'address'
      ? 3
      : customSection === 'bank'
      ? 4
      : controlledSubStep ?? internalStep;
  const setStep = (next: 1 | 2 | 3) => {
    if (customSection && onCustomStepChange) {
      if (customSection === 'applicant' && next === 3) onCustomStepChange(3);
      else if (customSection === 'address' && next === 2) onCustomStepChange(2);
      else if (customSection === 'employment' && next === 2) onCustomStepChange(5);
      return;
    }
    setInternalStep(next);
    onSubStepChange?.(next);
  };
  const parseKycDetails = (raw: unknown): Record<string, any> => {
    if (!raw) return {};
    if (typeof raw === 'string') {
      try {
        const parsed = JSON.parse(raw);
        return parsed && typeof parsed === 'object' ? parsed : {};
      } catch {
        return {};
      }
    }
    return typeof raw === 'object' ? (raw as Record<string, any>) : {};
  };
  const kyc = parseKycDetails(user?.kycDetails);

  // Step 1
  const [name, setName] = useState<string>(user?.name || '');
  const [email, setEmail] = useState<string>(user?.email || '');
  const [employmentType, setEmploymentType] = useState<'Salaried' | 'Self Employed'>(
    initialEmploymentType ??
      (user?.employmentType === 'Self Employed' || user?.employmentType === 'Business Owner'
        ? 'Self Employed'
        : 'Salaried')
  );
  useEffect(() => {
    if (initialEmploymentType) {
      setEmploymentType(initialEmploymentType);
    }
  }, [initialEmploymentType]);
  const [state, setState] = useState<string>(kyc.state || '');
  const [city, setCity] = useState<string>(user?.city || '');

  // Step 2
  const [dob, setDob] = useState<string>(user?.dob || '');
  const [gender, setGender] = useState<string>(kyc.gender || user?.gender || '');
  const [panNumber, setPanNumber] = useState<string>(user?.panNumber || '');
  const [aadhaarNumber, setAadhaarNumber] = useState<string>(user?.aadhaarNumber || '');
  const [education, setEducation] = useState<string>(kyc.education || user?.educationalQualification || '');
  const [motherName, setMotherName] = useState<string>(kyc.motherName || user?.mothersName || '');
  const [maritalStatus, setMaritalStatus] = useState<string>(kyc.maritalStatus || user?.maritalStatus || '');
  const [spouseName, setSpouseName] = useState<string>(kyc.spouseName || user?.spouseName || '');
  const [spouseDob, setSpouseDob] = useState<string>(kyc.spouseDob || user?.spouseDob || '');
  const [spouseProfile, setSpouseProfile] = useState<string>(kyc.spouseProfile || user?.spouseProfile || '');
  const [dependents, setDependents] = useState<string>(kyc.dependents || user?.numberOfDependents || '');

  // Step 3
  const [currLine1, setCurrLine1] = useState<string>(kyc.currLine1 || user?.currentAddressLine1 || '');
  const [currLine2, setCurrLine2] = useState<string>(kyc.currLine2 || user?.currentAddressLine2 || '');
  const [currLandmark, setCurrLandmark] = useState<string>(kyc.currLandmark || user?.currentLandmark || '');
  const [currState, setCurrState] = useState<string>(kyc.currState || user?.currentState || user?.state || '');
  const [currCity, setCurrCity] = useState<string>(kyc.currCity || user?.currentCity || user?.city || '');
  const [currPin, setCurrPin] = useState<string>(kyc.currPin || user?.currentPincode || user?.pincode || '');
  const [residenceType, setResidenceType] = useState<string>(kyc.residenceType || user?.residenceType || '');
  const [residenceSince, setResidenceSince] = useState<string>(kyc.residenceSince || user?.residenceSince || '');
  const [sameAsCurrent, setSameAsCurrent] = useState<boolean>(Boolean(kyc.sameAsCurrent));
  const [permLine1, setPermLine1] = useState<string>(kyc.permLine1 || user?.permanentAddressLine1 || '');
  const [permLine2, setPermLine2] = useState<string>(kyc.permLine2 || user?.permanentAddressLine2 || '');
  const [permLandmark, setPermLandmark] = useState<string>(kyc.permLandmark || user?.permanentLandmark || '');
  const [permState, setPermState] = useState<string>(kyc.permState || user?.permanentState || '');
  const [permCity, setPermCity] = useState<string>(kyc.permCity || user?.permanentCity || '');
  const [permPin, setPermPin] = useState<string>(kyc.permPin || user?.permanentPincode || '');

  // Bank Account Details
  const [bankName, setBankName] = useState<string>(user?.salaryBank || kyc.bankName || '');
  const [branchDetails, setBranchDetails] = useState<string>(kyc.branchDetails || user?.bankBranchName || '');
  const [accountNumber, setAccountNumber] = useState<string>(kyc.accountNumber || user?.bankAccountNumber || '');
  const [accountType, setAccountType] = useState<string>(kyc.accountType || user?.bankAccountType || '');
  const [accountSince, setAccountSince] = useState<string>(kyc.accountSince || user?.bankAccountSince || '');

  // 2 Local References
  const [ref1Name, setRef1Name] = useState<string>(kyc.ref1Name || '');
  const [ref1Mobile, setRef1Mobile] = useState<string>(kyc.ref1Mobile || '');
  const [ref1Relation, setRef1Relation] = useState<string>(kyc.ref1Relation || 'Friend');
  const [ref1Designation, setRef1Designation] = useState<string>(kyc.ref1Designation || '');
  const [ref1State, setRef1State] = useState<string>(kyc.ref1State || '');
  const [ref1City, setRef1City] = useState<string>(kyc.ref1City || '');

  const [ref2Name, setRef2Name] = useState<string>(kyc.ref2Name || '');
  const [ref2Mobile, setRef2Mobile] = useState<string>(kyc.ref2Mobile || '');
  const [ref2Relation, setRef2Relation] = useState<string>(kyc.ref2Relation || 'Colleague');
  const [ref2Designation, setRef2Designation] = useState<string>(kyc.ref2Designation || '');
  const [ref2State, setRef2State] = useState<string>(kyc.ref2State || '');
  const [ref2City, setRef2City] = useState<string>(kyc.ref2City || '');

  // Salaried Employment Details
  const [officeName, setOfficeName] = useState<string>(user?.companyName || kyc.officeName || '');
  const [officeLine1, setOfficeLine1] = useState<string>(kyc.officeLine1 || user?.employmentAddressLine1 || '');
  const [officeLine2, setOfficeLine2] = useState<string>(kyc.officeLine2 || user?.employmentAddressLine2 || '');
  const [officeLandmark, setOfficeLandmark] = useState<string>(kyc.officeLandmark || user?.employmentLandmark || '');
  const [officeState, setOfficeState] = useState<string>(kyc.officeState || user?.employmentState || initialState || '');
  const [officeCity, setOfficeCity] = useState<string>(kyc.officeCity || user?.employmentCity || initialCity || '');
  const [officePin, setOfficePin] = useState<string>(kyc.officePin || user?.employmentPin || '');
  const [designation, setDesignation] = useState<string>(kyc.designation || user?.employmentApplicantDesignation || '');
  const [dateOfJoining, setDateOfJoining] = useState<string>(kyc.dateOfJoining || user?.employmentApplicantDateOfJoining || '');
  const [salariedMonthlyIncome, setSalariedMonthlyIncome] = useState<string>(
    user?.monthlyIncome ? String(user.monthlyIncome) : ''
  );
  const [reportingAuthName, setReportingAuthName] = useState<string>(kyc.reportingAuthName || user?.employmentReportingAuthName || '');
  const [reportingAuthMobile, setReportingAuthMobile] = useState<string>(kyc.reportingAuthMobile || user?.employmentReportingAuthMobile || '');
  const [reportingAuthDesignation, setReportingAuthDesignation] = useState<string>(kyc.reportingAuthDesignation || user?.employmentReportingAuthDesignation || '');

  // Self Employed Business Details
  const [selfEmpDesignation, setSelfEmpDesignation] = useState<string>(kyc.selfEmpDesignation || user?.employmentApplicantDesignation || '');
  const [businessName, setBusinessName] = useState<string>(user?.registeredBusiness || kyc.businessName || '');
  const [businessType, setBusinessType] = useState<string>(user?.businessConstitution || kyc.businessType || '');
  const [businessCategory, setBusinessCategory] = useState<string>(user?.industrySector || kyc.businessCategory || '');
  const [bizLine1, setBizLine1] = useState<string>(kyc.bizLine1 || user?.businessAddressLine1 || '');
  const [bizLine2, setBizLine2] = useState<string>(kyc.bizLine2 || user?.businessAddressLine2 || '');
  const [bizLandmark, setBizLandmark] = useState<string>(kyc.bizLandmark || user?.businessLandmark || '');
  const [bizState, setBizState] = useState<string>(kyc.bizState || user?.businessState || '');
  const [bizCity, setBizCity] = useState<string>(kyc.bizCity || user?.businessCity || '');
  const [bizPin, setBizPin] = useState<string>(kyc.bizPin || user?.businessPincode || '');
  const [bizPremises, setBizPremises] = useState<string>(kyc.bizPremises || user?.businessPremises || '');
  const [bizStartDate, setBizStartDate] = useState<string>(kyc.bizStartDate || user?.businessStartDate || '');
  const [bizMonthlyIncome, setBizMonthlyIncome] = useState<string>(
    kyc.bizMonthlyIncome || (user?.monthlyBusinessIncome != null ? String(user.monthlyBusinessIncome) : '')
  );
  const [hasUdyam, setHasUdyam] = useState<string>(kyc.hasUdyam || user?.hasUdyamNumber || '');
  const [hasGst, setHasGst] = useState<string>(user?.isGstRegistered || kyc.hasGst || '');
  const [bizEmail, setBizEmail] = useState<string>(kyc.bizEmail || user?.officialBusinessEmail || '');

  // Auto-calculate Business Vintage from bizStartDate
  const bizVintage = React.useMemo(() => {
    if (!bizStartDate) return 'Auto-calculated after entering start date';
    let parsedDate: Date | null = null;
    const ddmmyyyy = bizStartDate.trim().match(/^(\d{2})-(\d{2})-(\d{4})$/);
    if (ddmmyyyy) {
      const d = Number(ddmmyyyy[1]);
      const m = Number(ddmmyyyy[2]);
      const y = Number(ddmmyyyy[3]);
      if (m >= 1 && m <= 12 && d >= 1 && d <= 31) {
        parsedDate = new Date(y, m - 1, d);
      }
    } else {
      const ts = Date.parse(bizStartDate);
      if (!isNaN(ts)) parsedDate = new Date(ts);
    }
    if (!parsedDate || isNaN(parsedDate.getTime())) return '—';
    const now = new Date();
    if (parsedDate > now) return '0 Years 0 Months';
    let years = now.getFullYear() - parsedDate.getFullYear();
    let months = now.getMonth() - parsedDate.getMonth();
    if (now.getDate() < parsedDate.getDate()) months -= 1;
    if (months < 0) {
      years -= 1;
      months += 12;
    }
    if (years < 0) return '0 Years 0 Months';
    return `${years} Year(s) ${months} Month(s)`;
  }, [bizStartDate]);

  // Dropdown & Picker states
  const [activeDropdown, setActiveDropdown] = useState<string | null>(null);
  const formatDateInput = (text: string, prevText: string = ''): string => {
    const digits = text.replace(/\D/g, '').slice(0, 8);
    const isDeleting = text.length < prevText.length;
    if (digits.length < 2) return digits;
    if (digits.length === 2) return isDeleting ? digits : `${digits}-`;
    if (digits.length < 4) return `${digits.slice(0, 2)}-${digits.slice(2)}`;
    if (digits.length === 4) return isDeleting ? `${digits.slice(0, 2)}-${digits.slice(2)}` : `${digits.slice(0, 2)}-${digits.slice(2)}-`;
    return `${digits.slice(0, 2)}-${digits.slice(2, 4)}-${digits.slice(4)}`;
  };

  const [calendarTarget, setCalendarTarget] = useState<'dob' | 'spouseDob' | 'dateOfJoining' | 'bizStartDate' | null>(null);

  useEffect(() => {
    cityLocationService.fetchCitiesData().catch(() => {});
  }, []);

  useEffect(() => {
    if (initialState) {
      setState(initialState);
      setCurrState(initialState);
    }
    if (initialCity) {
      setCity(initialCity);
      setCurrCity(initialCity);
    }
  }, [initialState, initialCity]);

  useEffect(() => {
    if (!user) return;
    if (user.name && user.name !== 'Valued Customer') setName(user.name);
    if (user.email !== undefined) setEmail(user.email || '');
    if (user.employmentType) {
      setEmploymentType(
        user.employmentType === 'Self Employed' || user.employmentType === 'Business Owner'
          ? 'Self Employed'
          : 'Salaried'
      );
    }
    if (user.state) setState(user.state);
    if (user.city) setCity(user.city);
  }, [user?.name, user?.email, user?.employmentType, user?.state, user?.city]);

  // Sync fields from user database data if user prop updates after mount
  useEffect(() => {
    if (!user) return;
    const k = parseKycDetails(user.kycDetails);
    if (!state && (k.state || user.state)) setState(k.state || user.state || '');
    if (!city && (k.city || user.city)) setCity(k.city || user.city || '');
    if (!dob && (k.dob || user.dob)) setDob(k.dob || user.dob || '');
    if (!panNumber && (k.panNumber || user.panNumber)) setPanNumber(k.panNumber || user.panNumber || '');
    if (!aadhaarNumber && (k.aadhaarNumber || user.aadhaarNumber)) setAadhaarNumber(k.aadhaarNumber || user.aadhaarNumber || '');
    if (!gender && (k.gender || user.gender)) setGender(k.gender || user.gender || 'Male');
    if (!education && (k.education || user.educationalQualification)) setEducation(k.education || user.educationalQualification || 'Graduate');
    if (!motherName && (k.motherName || user.mothersName)) setMotherName(k.motherName || user.mothersName || '');
    if (!maritalStatus && (k.maritalStatus || user.maritalStatus)) setMaritalStatus(k.maritalStatus || user.maritalStatus || 'Single');
    if (!spouseName && (k.spouseName || user.spouseName)) setSpouseName(k.spouseName || user.spouseName || '');
    if (!spouseDob && (k.spouseDob || user.spouseDob)) setSpouseDob(k.spouseDob || user.spouseDob || '');
    if (!spouseProfile && (k.spouseProfile || user.spouseProfile)) setSpouseProfile(k.spouseProfile || user.spouseProfile || 'Salaried');
    if (!dependents && (k.dependents || user.numberOfDependents)) setDependents(k.dependents || user.numberOfDependents || '0');
    if (!currLine1 && (k.currLine1 || user.currentAddressLine1)) setCurrLine1(k.currLine1 || user.currentAddressLine1 || '');
    if (!currLine2 && (k.currLine2 || user.currentAddressLine2)) setCurrLine2(k.currLine2 || user.currentAddressLine2 || '');
    if (!currLandmark && (k.currLandmark || user.currentLandmark)) setCurrLandmark(k.currLandmark || user.currentLandmark || '');
    if (!currState && (k.currState || user.currentState || user.state)) setCurrState(k.currState || user.currentState || user.state || '');
    if (!currCity && (k.currCity || user.currentCity || user.city)) setCurrCity(k.currCity || user.currentCity || user.city || '');
    if (!currPin && (k.currPin || user.currentPincode || user.pincode)) setCurrPin(k.currPin || user.currentPincode || user.pincode || '');
    if (!residenceType && (k.residenceType || user.residenceType)) setResidenceType(k.residenceType || user.residenceType || 'Owned');
    if (!residenceSince && (k.residenceSince || user.residenceSince)) setResidenceSince(k.residenceSince || user.residenceSince || '');
    if (!permLine1 && (k.permLine1 || user.permanentAddressLine1)) setPermLine1(k.permLine1 || user.permanentAddressLine1 || '');
    if (!permLine2 && (k.permLine2 || user.permanentAddressLine2)) setPermLine2(k.permLine2 || user.permanentAddressLine2 || '');
    if (!permLandmark && (k.permLandmark || user.permanentLandmark)) setPermLandmark(k.permLandmark || user.permanentLandmark || '');
    if (!permState && (k.permState || user.permanentState)) setPermState(k.permState || user.permanentState || '');
    if (!permCity && (k.permCity || user.permanentCity)) setPermCity(k.permCity || user.permanentCity || '');
    if (!permPin && (k.permPin || user.permanentPincode)) setPermPin(k.permPin || user.permanentPincode || '');
    if (!branchDetails && (k.branchDetails || user.bankBranchName)) setBranchDetails(k.branchDetails || user.bankBranchName || '');
    if (!accountNumber && (k.accountNumber || user.bankAccountNumber)) setAccountNumber(k.accountNumber || user.bankAccountNumber || '');
    if (!accountType && (k.accountType || user.bankAccountType)) setAccountType(k.accountType || user.bankAccountType || 'Savings Account');
    if (!accountSince && (k.accountSince || user.bankAccountSince)) setAccountSince(k.accountSince || user.bankAccountSince || '');
    if (!officeLine1 && (k.officeLine1 || user.employmentAddressLine1)) setOfficeLine1(k.officeLine1 || user.employmentAddressLine1 || '');
    if (!officeLine2 && (k.officeLine2 || user.employmentAddressLine2)) setOfficeLine2(k.officeLine2 || user.employmentAddressLine2 || '');
    if (!officeLandmark && (k.officeLandmark || user.employmentLandmark)) setOfficeLandmark(k.officeLandmark || user.employmentLandmark || '');
    if (!officeState && (k.officeState || user.employmentState)) setOfficeState(k.officeState || user.employmentState || '');
    if (!officeCity && (k.officeCity || user.employmentCity)) setOfficeCity(k.officeCity || user.employmentCity || '');
    if (!officePin && (k.officePin || user.employmentPin)) setOfficePin(k.officePin || user.employmentPin || '');
    if (!designation && (k.designation || user.employmentApplicantDesignation)) setDesignation(k.designation || user.employmentApplicantDesignation || '');
    if (!dateOfJoining && (k.dateOfJoining || user.employmentApplicantDateOfJoining)) setDateOfJoining(k.dateOfJoining || user.employmentApplicantDateOfJoining || '');
    if (!reportingAuthName && (k.reportingAuthName || user.employmentReportingAuthName)) setReportingAuthName(k.reportingAuthName || user.employmentReportingAuthName || '');
    if (!reportingAuthMobile && (k.reportingAuthMobile || user.employmentReportingAuthMobile)) setReportingAuthMobile(k.reportingAuthMobile || user.employmentReportingAuthMobile || '');
    if (!reportingAuthDesignation && (k.reportingAuthDesignation || user.employmentReportingAuthDesignation)) setReportingAuthDesignation(k.reportingAuthDesignation || user.employmentReportingAuthDesignation || '');
    if (!selfEmpDesignation && (k.selfEmpDesignation || user.employmentApplicantDesignation)) setSelfEmpDesignation(k.selfEmpDesignation || user.employmentApplicantDesignation || '');
    if (!businessName && (user.registeredBusiness || k.businessName)) setBusinessName(user.registeredBusiness || k.businessName || '');
    if (!businessType && (k.businessType || user.businessConstitution)) setBusinessType(k.businessType || user.businessConstitution || '');
    if (!businessCategory && (k.businessCategory || user.industrySector)) setBusinessCategory(k.businessCategory || user.industrySector || '');
    if (!bizLine1 && (k.bizLine1 || user.businessAddressLine1)) setBizLine1(k.bizLine1 || user.businessAddressLine1 || '');
    if (!bizLine2 && (k.bizLine2 || user.businessAddressLine2)) setBizLine2(k.bizLine2 || user.businessAddressLine2 || '');
    if (!bizLandmark && (k.bizLandmark || user.businessLandmark)) setBizLandmark(k.bizLandmark || user.businessLandmark || '');
    if (!bizState && (k.bizState || user.businessState)) setBizState(k.bizState || user.businessState || '');
    if (!bizCity && (k.bizCity || user.businessCity)) setBizCity(k.bizCity || user.businessCity || '');
    if (!bizPin && (k.bizPin || user.businessPincode)) setBizPin(k.bizPin || user.businessPincode || '');
    if (!bizPremises && (k.bizPremises || user.businessPremises)) setBizPremises(k.bizPremises || user.businessPremises || 'Owned');
    if (!bizStartDate && (k.bizStartDate || user.businessStartDate)) setBizStartDate(k.bizStartDate || user.businessStartDate || '');
    if (!bizMonthlyIncome && (k.bizMonthlyIncome || user.monthlyBusinessIncome != null)) setBizMonthlyIncome(k.bizMonthlyIncome || (user.monthlyBusinessIncome != null ? String(user.monthlyBusinessIncome) : ''));
    if (!bizEmail && (k.bizEmail || user.officialBusinessEmail)) setBizEmail(k.bizEmail || user.officialBusinessEmail || '');
  }, [user]);

  // Auto-copy Current Address to Permanent Address when checked
  useEffect(() => {
    if (sameAsCurrent) {
      setPermLine1(currLine1);
      setPermLine2(currLine2);
      setPermLandmark(currLandmark);
      setPermState(currState);
      setPermCity(currCity);
      setPermPin(currPin);
    }
  }, [sameAsCurrent, currLine1, currLine2, currLandmark, currState, currCity, currPin]);

  const toggleDropdown = (key: string) => {
    Keyboard.dismiss();
    setActiveDropdown((prev) => (prev === key ? null : key));
  };

  const lookupPincode = async (
    pin: string,
    onFound: (foundState: string, foundCity: string) => void
  ) => {
    if (pin.length !== 6) return;
    try {
      const res = await fetch(`https://api.postalpincode.in/pincode/${pin}`);
      const json = await res.json();
      const postOffice = json?.[0]?.PostOffice?.[0];
      if (postOffice?.State && postOffice?.District) {
        onFound(postOffice.State, postOffice.District);
      }
    } catch {
      // Ignore network errors on pincode lookup
    }
  };

  const handleFinalSave = () => {
    onSaveProfile({
      name: name.trim(),
      email: email.trim(),
      employmentType,
      state,
      city: city.trim() || currCity.trim(),
      dob,
      gender,
      panNumber: panNumber.trim().toUpperCase(),
      aadhaarNumber: aadhaarNumber.replace(/\D/g, '').slice(0, 12),
      education,
      motherName: motherName.trim(),
      maritalStatus,
      spouseName: spouseName.trim(),
      spouseDob,
      spouseProfile,
      dependents,
      currLine1: currLine1.trim(),
      currLine2: currLine2.trim(),
      currLandmark: currLandmark.trim(),
      currState,
      currCity: currCity.trim(),
      currPin: currPin.replace(/\D/g, '').slice(0, 6),
      residenceType,
      residenceSince: residenceSince.trim(),
      sameAsCurrent,
      permLine1: permLine1.trim(),
      permLine2: permLine2.trim(),
      permLandmark: permLandmark.trim(),
      permState,
      permCity: permCity.trim(),
      permPin: permPin.replace(/\D/g, '').slice(0, 6),
      // Salaried
      officeName: officeName.trim(),
      officeLine1: officeLine1.trim(),
      officeLine2: officeLine2.trim(),
      officeLandmark: officeLandmark.trim(),
      officeState,
      officeCity,
      officePin,
      designation: designation.trim(),
      dateOfJoining,
      salariedMonthlyIncome,
      reportingAuthName: reportingAuthName.trim(),
      reportingAuthMobile,
      reportingAuthDesignation: reportingAuthDesignation.trim(),
      // Self Employed Business
      selfEmpDesignation,
      businessName: businessName.trim(),
      businessType,
      businessCategory,
      bizLine1: bizLine1.trim(),
      bizLine2: bizLine2.trim(),
      bizLandmark: bizLandmark.trim(),
      bizState,
      bizCity,
      bizPin,
      bizPremises,
      bizStartDate,
      bizVintage,
      bizMonthlyIncome,
      hasUdyam,
      hasGst,
      bizEmail: bizEmail.trim(),
      // Bank
      bankName,
      branchDetails: branchDetails.trim(),
      accountNumber: accountNumber.trim(),
      accountType,
      accountSince: accountSince.trim(),
      // References
      ref1Name: ref1Name.trim(),
      ref1Mobile,
      ref1Relation,
      ref1Designation: ref1Designation.trim(),
      ref1State,
      ref1City,
      ref2Name: ref2Name.trim(),
      ref2Mobile,
      ref2Relation,
      ref2Designation: ref2Designation.trim(),
      ref2State,
      ref2City,
    });
  };

  const renderDropdownOptions = (
    key: string,
    options: readonly string[],
    selected: string,
    onSelect: (val: string) => void
  ) => {
    if (activeDropdown !== key) return null;
    return (
      <View style={styles.dropdownCard}>
        <ScrollView style={{ maxHeight: 150 }} nestedScrollEnabled>
          {options.map((opt) => (
            <TouchableOpacity
              key={opt}
              style={styles.dropdownOption}
              onPress={() => {
                onSelect(opt);
                setActiveDropdown(null);
              }}
            >
              <Text style={styles.dropdownText}>{opt}</Text>
              {selected === opt && <Ionicons name="checkmark-circle" size={15} color="#16a34a" />}
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>
    );
  };

  return (
    <View>
      {/* 3-Step Indicator (only shown when used standalone outside 6/7-step loan flow) */}
      {controlledSubStep === undefined && customSection === undefined && (
        <View style={styles.stepBar}>
          {[
            { num: 1, label: 'Basic' },
            { num: 2, label: 'Applicant' },
            { num: 3, label: 'Address' },
          ].map((s) => {
            const active = step === s.num;
            const done = step > s.num;
            return (
              <TouchableOpacity
                key={s.num}
                style={[styles.stepPill, active && styles.stepPillActive, done && styles.stepPillDone]}
                onPress={() => setStep(s.num as 1 | 2 | 3)}
              >
                <Text style={[styles.stepPillText, (active || done) && { color: '#ffffff' }]}>
                  {s.num}. {s.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      )}

      {/* ================= STEP 1: BASIC & EMPLOYMENT ================= */}
      {step === 1 && (
        <View>
          <Text style={styles.stepHeading}>
            {customSection === 'employment'
              ? 'Step 4: Employment Details'
              : controlledSubStep !== undefined
              ? 'Step 2: Employment Details'
              : hideBasicFields
              ? 'Step 1: Employment Details'
              : 'Step 1: Basic & Employment Details'}
          </Text>

          {!hideBasicFields && (
            <>
              <Text style={styles.label}>Full Name *</Text>
              <TextInput style={styles.input} value={name} onChangeText={setName} placeholder="Enter full name" maxLength={60} />

              <Text style={styles.label}>Email ID (Optional)</Text>
              <TextInput
                style={styles.input}
                value={email}
                onChangeText={setEmail}
                placeholder="name@example.com"
                keyboardType="email-address"
                autoCapitalize="none"
                maxLength={100}
              />

            </>
          )}

          {(!hideBasicFields || customSection === 'employment') && (
            <>
              <Text style={styles.label}>Employment Type (Salaried / Self Employed) *</Text>
              <TouchableOpacity style={styles.selectBox} onPress={() => toggleDropdown('emp')}>
                <Text style={styles.selectText}>{employmentType}</Text>
                <Ionicons name="chevron-down" size={16} color={colors.primary} />
              </TouchableOpacity>
              {renderDropdownOptions('emp', ['Salaried', 'Self Employed'], employmentType, (v) =>
                setEmploymentType(v as 'Salaried' | 'Self Employed')
              )}
            </>
          )}

          {employmentType === 'Salaried' && (
            <View style={styles.spouseBox}>
              <Text style={styles.spouseTitle}>Employment Details (Salaried)</Text>

              <Text style={styles.label}>1. Name of Office</Text>
              <TextInput style={styles.input} value={officeName} onChangeText={setOfficeName} placeholder="Enter company / office name" />

              <Text style={styles.label}>2. Address Line 1</Text>
              <TextInput style={styles.input} value={officeLine1} onChangeText={setOfficeLine1} placeholder="Office No. / Building" />

              <Text style={styles.label}>3. Address Line 2</Text>
              <TextInput style={styles.input} value={officeLine2} onChangeText={setOfficeLine2} placeholder="Street / Area" />

              <Text style={styles.label}>4. Landmark</Text>
              <TextInput style={styles.input} value={officeLandmark} onChangeText={setOfficeLandmark} placeholder="Nearby landmark" />

              {customSection === undefined && (
                <>
                  <Text style={styles.label}>5. State (India)</Text>
              <TouchableOpacity style={styles.selectBox} onPress={() => toggleDropdown('officeState')}>
                <Text style={[styles.selectText, !officeState && { color: '#94a3b8' }]}>
                  {officeState || 'Select State'}
                </Text>
                <Ionicons name="chevron-down" size={16} color={colors.primary} />
              </TouchableOpacity>
              {activeDropdown === 'officeState' && (
                <View style={styles.dropdownCard}>
                  <ScrollView style={{ maxHeight: 150 }} nestedScrollEnabled>
                    {cityLocationService.getStates().map((st) => (
                      <TouchableOpacity
                        key={`off-st-${st}`}
                        style={styles.dropdownOption}
                        onPress={() => {
                          setOfficeState(st);
                          setOfficeCity('');
                          setActiveDropdown('officeCity');
                        }}
                      >
                        <Text style={styles.dropdownText}>{st}</Text>
                      </TouchableOpacity>
                    ))}
                  </ScrollView>
                </View>
              )}
                </>
              )}

              <Text style={styles.label}>City (All India Cities)</Text>
              {customSection !== undefined ? (
                <CityAutocompleteInput value={officeCity} onChangeText={setOfficeCity} placeholder="Type city / district name" style={styles.input} />
              ) : (
                <>
                  <TouchableOpacity style={styles.selectBox} onPress={() => toggleDropdown('officeCity')}>
                <Text style={[styles.selectText, !officeCity && { color: '#94a3b8' }]}>
                  {officeCity || 'Select City'}
                </Text>
                <Ionicons name="chevron-down" size={16} color={colors.primary} />
              </TouchableOpacity>
              {activeDropdown === 'officeCity' && (
                <View style={styles.dropdownCard}>
                  <ScrollView style={{ maxHeight: 150 }} nestedScrollEnabled>
                    {(officeState
                      ? cityLocationService.getDistrictsByState(officeState)
                      : cityLocationService.searchSuggestions('a', 30)
                    ).map((item, idx) => (
                      <TouchableOpacity
                        key={`off-c-${item.city}-${idx}`}
                        style={styles.dropdownOption}
                        onPress={() => {
                          setOfficeCity(item.city);
                          setActiveDropdown(null);
                        }}
                      >
                        <Text style={styles.dropdownText}>{item.city}</Text>
                      </TouchableOpacity>
                    ))}
                  </ScrollView>
                </View>
              )}
                </>
              )}

              <Text style={styles.label}>PIN Code (6-digit — auto-fills State &amp; City)</Text>
              <TextInput
                style={styles.input}
                value={officePin}
                onChangeText={(t) => {
                  const clean = t.replace(/\D/g, '').slice(0, 6);
                  setOfficePin(clean);
                  if (clean.length === 6) {
                    lookupPincode(clean, (st, ct) => {
                      setOfficeState(st);
                      setOfficeCity(ct);
                    });
                  }
                }}
                placeholder="6-digit PIN"
                keyboardType="numeric"
                maxLength={6}
              />

              <Text style={styles.label}>6. Applicant Designation</Text>
              <TextInput style={styles.input} value={designation} onChangeText={setDesignation} placeholder="e.g. Senior Executive" />

              <Text style={styles.label}>7. Applicant Date of Joining</Text>
              <TextInput
                style={styles.input}
                value={dateOfJoining}
                onChangeText={(t) => setDateOfJoining(formatDateInput(t, dateOfJoining))}
                placeholder="DD-MM-YYYY"
                placeholderTextColor="#94a3b8"
                keyboardType="numeric"
                maxLength={10}
              />

              <Text style={styles.label}>8. Monthly Income (₹)</Text>
              <TextInput
                style={styles.input}
                value={salariedMonthlyIncome}
                onChangeText={(t) => setSalariedMonthlyIncome(t.replace(/\D/g, ''))}
                placeholder="e.g. 45000"
                keyboardType="numeric"
              />

              <Text style={styles.label}>9. Reporting Auth. Name</Text>
              <TextInput style={styles.input} value={reportingAuthName} onChangeText={setReportingAuthName} placeholder="Manager / HR Name" />

              <Text style={styles.label}>10. Reporting Auth. Mobile Number</Text>
              <TextInput
                style={styles.input}
                value={reportingAuthMobile}
                onChangeText={(t) => setReportingAuthMobile(t.replace(/\D/g, '').slice(0, 10))}
                placeholder="10-digit mobile number"
                keyboardType="numeric"
                maxLength={10}
              />

              <Text style={styles.label}>11. Reporting Auth. Designation</Text>
              <TextInput style={styles.input} value={reportingAuthDesignation} onChangeText={setReportingAuthDesignation} placeholder="e.g. Branch Manager" />
            </View>
          )}

          {employmentType === 'Self Employed' && (
            <View style={styles.spouseBox}>
              <Text style={styles.spouseTitle}>Employment Details – Self Employed (Business Details)</Text>

              <Text style={styles.label}>Applicant Designation</Text>
              <TouchableOpacity style={styles.selectBox} onPress={() => toggleDropdown('selfEmpDesig')}>
                <Text style={styles.selectText}>{selfEmpDesignation}</Text>
                <Ionicons name="chevron-down" size={16} color={colors.primary} />
              </TouchableOpacity>
              {renderDropdownOptions('selfEmpDesig', SELF_EMP_DESIGNATION_OPTIONS, selfEmpDesignation, setSelfEmpDesignation)}

              <Text style={styles.label}>1. Business / Firm Name</Text>
              <TextInput style={styles.input} value={businessName} onChangeText={setBusinessName} placeholder="Enter business / firm name" />

              <Text style={styles.label}>2. Business Type</Text>
              <TouchableOpacity style={styles.selectBox} onPress={() => toggleDropdown('bizType')}>
                <Text style={styles.selectText}>{businessType}</Text>
                <Ionicons name="chevron-down" size={16} color={colors.primary} />
              </TouchableOpacity>
              {renderDropdownOptions('bizType', BUSINESS_TYPE_OPTIONS, businessType, setBusinessType)}

              <Text style={styles.label}>3. Business Category / Nature of Business</Text>
              <TouchableOpacity style={styles.selectBox} onPress={() => toggleDropdown('bizCat')}>
                <Text style={styles.selectText}>{businessCategory}</Text>
                <Ionicons name="chevron-down" size={16} color={colors.primary} />
              </TouchableOpacity>
              {renderDropdownOptions('bizCat', BUSINESS_CATEGORY_OPTIONS, businessCategory, setBusinessCategory)}

              <Text style={styles.label}>4. Business Address Line 1</Text>
              <TextInput style={styles.input} value={bizLine1} onChangeText={setBizLine1} placeholder="Shop / Office No." />

              <Text style={styles.label}>5. Business Address Line 2</Text>
              <TextInput style={styles.input} value={bizLine2} onChangeText={setBizLine2} placeholder="Street / Market / Area" />

              <Text style={styles.label}>6. Landmark</Text>
              <TextInput style={styles.input} value={bizLandmark} onChangeText={setBizLandmark} placeholder="Nearby landmark" />

              {customSection === undefined && (
                <>
                  <Text style={styles.label}>7. State (India)</Text>
              <TouchableOpacity style={styles.selectBox} onPress={() => toggleDropdown('bizState')}>
                <Text style={[styles.selectText, !bizState && { color: '#94a3b8' }]}>
                  {bizState || 'Select State'}
                </Text>
                <Ionicons name="chevron-down" size={16} color={colors.primary} />
              </TouchableOpacity>
              {activeDropdown === 'bizState' && (
                <View style={styles.dropdownCard}>
                  <ScrollView style={{ maxHeight: 150 }} nestedScrollEnabled>
                    {cityLocationService.getStates().map((st) => (
                      <TouchableOpacity
                        key={`biz-st-${st}`}
                        style={styles.dropdownOption}
                        onPress={() => {
                          setBizState(st);
                          setBizCity('');
                          setActiveDropdown('bizCity');
                        }}
                      >
                        <Text style={styles.dropdownText}>{st}</Text>
                      </TouchableOpacity>
                    ))}
                  </ScrollView>
                </View>
              )}
                </>
              )}

              <Text style={styles.label}>City (All India Cities)</Text>
              {customSection !== undefined ? (
                <CityAutocompleteInput value={bizCity} onChangeText={setBizCity} placeholder="Type city / district name" style={styles.input} />
              ) : (
                <>
                  <TouchableOpacity style={styles.selectBox} onPress={() => toggleDropdown('bizCity')}>
                <Text style={[styles.selectText, !bizCity && { color: '#94a3b8' }]}>
                  {bizCity || 'Select City'}
                </Text>
                <Ionicons name="chevron-down" size={16} color={colors.primary} />
              </TouchableOpacity>
              {activeDropdown === 'bizCity' && (
                <View style={styles.dropdownCard}>
                  <ScrollView style={{ maxHeight: 150 }} nestedScrollEnabled>
                    {(bizState
                      ? cityLocationService.getDistrictsByState(bizState)
                      : cityLocationService.searchSuggestions('a', 30)
                    ).map((item, idx) => (
                      <TouchableOpacity
                        key={`biz-c-${item.city}-${idx}`}
                        style={styles.dropdownOption}
                        onPress={() => {
                          setBizCity(item.city);
                          setActiveDropdown(null);
                        }}
                      >
                        <Text style={styles.dropdownText}>{item.city}</Text>
                      </TouchableOpacity>
                    ))}
                  </ScrollView>
                </View>
              )}
                </>
              )}

              <Text style={styles.label}>8. PIN Code (6-digit — auto-fills State &amp; City)</Text>
              <TextInput
                style={styles.input}
                value={bizPin}
                onChangeText={(t) => {
                  const clean = t.replace(/\D/g, '').slice(0, 6);
                  setBizPin(clean);
                  if (clean.length === 6) {
                    lookupPincode(clean, (st, ct) => {
                      setBizState(st);
                      setBizCity(ct);
                    });
                  }
                }}
                placeholder="6-digit PIN"
                keyboardType="numeric"
                maxLength={6}
              />

              <Text style={styles.label}>9. Business Premises Type</Text>
              <TouchableOpacity style={styles.selectBox} onPress={() => toggleDropdown('bizPrem')}>
                <Text style={styles.selectText}>{bizPremises}</Text>
                <Ionicons name="chevron-down" size={16} color={colors.primary} />
              </TouchableOpacity>
              {renderDropdownOptions('bizPrem', PREMISES_TYPE_OPTIONS, bizPremises, setBizPremises)}

              <Text style={styles.label}>10. Business Start Date</Text>
              <TextInput
                style={styles.input}
                value={bizStartDate}
                onChangeText={(t) => setBizStartDate(formatDateInput(t, bizStartDate))}
                placeholder="DD-MM-YYYY"
                placeholderTextColor="#94a3b8"
                keyboardType="numeric"
                maxLength={10}
              />

              <Text style={styles.label}>11. Business Vintage (Auto Calculated)</Text>
              <TextInput style={[styles.input, styles.disabledInput]} editable={false} value={bizVintage} />

              <Text style={styles.label}>12. Monthly Business Income (₹)</Text>
              <TextInput
                style={styles.input}
                value={bizMonthlyIncome}
                onChangeText={(t) => setBizMonthlyIncome(t.replace(/\D/g, ''))}
                placeholder="e.g. 75000"
                keyboardType="numeric"
              />

              <Text style={styles.label}>13. Udyam Registration</Text>
              <TouchableOpacity style={styles.selectBox} onPress={() => toggleDropdown('udyam')}>
                <Text style={styles.selectText}>{hasUdyam}</Text>
                <Ionicons name="chevron-down" size={16} color={colors.primary} />
              </TouchableOpacity>
              {renderDropdownOptions('udyam', YES_NO_OPTIONS, hasUdyam, setHasUdyam)}

              <Text style={styles.label}>14. GST Registration</Text>
              <TouchableOpacity style={styles.selectBox} onPress={() => toggleDropdown('gst')}>
                <Text style={styles.selectText}>{hasGst}</Text>
                <Ionicons name="chevron-down" size={16} color={colors.primary} />
              </TouchableOpacity>
              {renderDropdownOptions('gst', YES_NO_OPTIONS, hasGst, setHasGst)}

              <Text style={styles.label}>15. Official Business Email ID (Optional)</Text>
              <TextInput
                style={styles.input}
                value={bizEmail}
                onChangeText={setBizEmail}
                placeholder="business@company.com"
                keyboardType="email-address"
                autoCapitalize="none"
              />
            </View>
          )}

          <View style={styles.navRow}>
            <TouchableOpacity style={styles.cancelBtn} onPress={onCancel}>
              <Text style={styles.cancelBtnText}>Cancel</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.nextBtn} onPress={() => setStep(2)}>
              <Text style={styles.nextBtnText}>{submitButtonLabel || 'Next: Applicant Details →'}</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}

      {/* ================= STEP 2: ADDITIONAL APPLICANT DETAILS ================= */}
      {step === 2 && (
        <View>
          <Text style={styles.stepHeading}>
            {customSection === 'applicant'
              ? 'Step 2: Applicant Details'
              : controlledSubStep !== undefined
              ? 'Step 3: Applicant Details'
              : 'Step 2: Additional Applicant Details'}
          </Text>

          <Text style={styles.label}>1. Applicant Date of Birth</Text>
          <TextInput
            style={styles.input}
            value={dob}
            onChangeText={(t) => setDob(formatDateInput(t, dob))}
            placeholder="DD-MM-YYYY"
            placeholderTextColor="#94a3b8"
            keyboardType="numeric"
            maxLength={10}
          />

          <Text style={styles.label}>2. Applicant Gender</Text>
          <TouchableOpacity style={styles.selectBox} onPress={() => toggleDropdown('gender')}>
            <Text style={styles.selectText}>{gender}</Text>
            <Ionicons name="chevron-down" size={16} color={colors.primary} />
          </TouchableOpacity>
          {renderDropdownOptions('gender', GENDER_OPTIONS, gender, setGender)}

          <Text style={styles.label}>3. PAN Card Number</Text>
          <TextInput
            style={styles.input}
            value={panNumber}
            onChangeText={(t) => setPanNumber(t.toUpperCase().slice(0, 10))}
            placeholder="e.g. ABCDE1234F"
            autoCapitalize="characters"
            maxLength={10}
          />

          <Text style={styles.label}>4. Aadhaar Card Number</Text>
          <TextInput
            style={styles.input}
            value={aadhaarNumber}
            onChangeText={(t) => setAadhaarNumber(t.replace(/\D/g, '').slice(0, 12))}
            placeholder="12-digit Aadhaar number"
            keyboardType="numeric"
            maxLength={12}
          />

          <Text style={styles.label}>5. Educational Qualification</Text>
          <TouchableOpacity style={styles.selectBox} onPress={() => toggleDropdown('edu')}>
            <Text style={styles.selectText}>{education}</Text>
            <Ionicons name="chevron-down" size={16} color={colors.primary} />
          </TouchableOpacity>
          {renderDropdownOptions('edu', EDUCATION_OPTIONS, education, setEducation)}

          <Text style={styles.label}>6. Mother&apos;s Name</Text>
          <TextInput
            style={styles.input}
            value={motherName}
            onChangeText={setMotherName}
            placeholder="Enter mother's full name"
          />

          <Text style={styles.label}>7. Marital Status</Text>
          <TouchableOpacity style={styles.selectBox} onPress={() => toggleDropdown('marital')}>
            <Text style={styles.selectText}>{maritalStatus}</Text>
            <Ionicons name="chevron-down" size={16} color={colors.primary} />
          </TouchableOpacity>
          {renderDropdownOptions('marital', MARITAL_OPTIONS, maritalStatus, setMaritalStatus)}

          {maritalStatus === 'Married' && (
            <View style={styles.spouseBox}>
              <Text style={styles.spouseTitle}>Spouse / Husband Details (Required)</Text>

              <Text style={styles.label}>a. Spouse / Husband Name</Text>
              <TextInput
                style={styles.input}
                value={spouseName}
                onChangeText={setSpouseName}
                placeholder="Enter spouse name"
              />

              <Text style={styles.label}>b. Spouse Date of Birth</Text>
              <TextInput
                style={styles.input}
                value={spouseDob}
                onChangeText={(t) => setSpouseDob(formatDateInput(t, spouseDob))}
                placeholder="DD-MM-YYYY"
                placeholderTextColor="#94a3b8"
                keyboardType="numeric"
                maxLength={10}
              />

              <Text style={styles.label}>c. Spouse / Husband Profile</Text>
              <TouchableOpacity style={styles.selectBox} onPress={() => toggleDropdown('spouseProf')}>
                <Text style={styles.selectText}>{spouseProfile}</Text>
                <Ionicons name="chevron-down" size={16} color={colors.primary} />
              </TouchableOpacity>
              {renderDropdownOptions('spouseProf', SPOUSE_PROFILE_OPTIONS, spouseProfile, setSpouseProfile)}
            </View>
          )}

          <Text style={styles.label}>8. Number of Dependents</Text>
          <TextInput
            style={styles.input}
            value={dependents}
            onChangeText={(t) => setDependents(t.replace(/\D/g, '').slice(0, 2))}
            placeholder="0"
            keyboardType="numeric"
          />

          {customSection !== 'applicant' && (
            <>
              <Text style={styles.subHeading}>Bank Account Details</Text>

          <Text style={styles.label}>1. Name of Bank (All Indian Banks)</Text>
          <TouchableOpacity style={styles.selectBox} onPress={() => toggleDropdown('bankName')}>
            <Text style={styles.selectText}>{bankName}</Text>
            <Ionicons name="chevron-down" size={16} color={colors.primary} />
          </TouchableOpacity>
          {renderDropdownOptions('bankName', INDIAN_BANKS, bankName, setBankName)}

          <Text style={styles.label}>2. Branch Name &amp; Details</Text>
          <TextInput
            style={styles.input}
            value={branchDetails}
            onChangeText={setBranchDetails}
            placeholder="Search / enter branch name & IFSC"
          />

          <Text style={styles.label}>3. Account Number</Text>
          <TextInput
            style={styles.input}
            value={accountNumber}
            onChangeText={(t) => setAccountNumber(t.replace(/[^a-zA-Z0-9]/g, ''))}
            placeholder="Enter account number"
            autoCapitalize="characters"
          />

          <Text style={styles.label}>4. Account Type</Text>
          <TouchableOpacity style={styles.selectBox} onPress={() => toggleDropdown('accType')}>
            <Text style={styles.selectText}>{accountType}</Text>
            <Ionicons name="chevron-down" size={16} color={colors.primary} />
          </TouchableOpacity>
          {renderDropdownOptions('accType', ACCOUNT_TYPE_OPTIONS, accountType, setAccountType)}

          <Text style={styles.label}>5. Account Since</Text>
          <TextInput
            style={styles.input}
            value={accountSince}
            onChangeText={setAccountSince}
            placeholder="e.g. Jan 2019"
          />
            </>
          )}

          <View style={styles.navRow}>
            <TouchableOpacity style={styles.cancelBtn} onPress={() => setStep(1)}>
              <Text style={styles.cancelBtnText}>← Back</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.nextBtn} onPress={() => setStep(3)}>
              <Text style={styles.nextBtnText}>{submitButtonLabel || 'Next: Address Details →'}</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}

      {/* ================= STEP 3: ADDRESS DETAILS (KYC FORM 3) ================= */}
      {step === 3 && (
        <View>
          <Text style={styles.stepHeading}>
            {customSection === 'address'
              ? 'Step 3: Address Details'
              : controlledSubStep !== undefined
              ? 'Step 4: Address Details'
              : 'Step 3: Address Details (KYC Form 3)'}
          </Text>

          <Text style={styles.subHeading}>Current Address</Text>
          <Text style={styles.label}>Address Line 1 (House / Flat / Building)</Text>
          <TextInput style={styles.input} value={currLine1} onChangeText={setCurrLine1} placeholder="House / Flat No." />

          <Text style={styles.label}>Address Line 2 (Street / Area / Locality)</Text>
          <TextInput style={styles.input} value={currLine2} onChangeText={setCurrLine2} placeholder="Street / Area" />

          <Text style={styles.label}>Landmark</Text>
          <TextInput style={styles.input} value={currLandmark} onChangeText={setCurrLandmark} placeholder="Nearby landmark" />

          {customSection === undefined && (
            <>
              <Text style={styles.label}>State (India)</Text>
          <TouchableOpacity style={styles.selectBox} onPress={() => toggleDropdown('currState')}>
            <Text style={[styles.selectText, !currState && { color: '#94a3b8' }]}>
              {currState || 'Select State'}
            </Text>
            <Ionicons name="chevron-down" size={16} color={colors.primary} />
          </TouchableOpacity>
          {activeDropdown === 'currState' && (
            <View style={styles.dropdownCard}>
              <ScrollView style={{ maxHeight: 150 }} nestedScrollEnabled>
                {cityLocationService.getStates().map((st) => (
                  <TouchableOpacity
                    key={`curr-st-${st}`}
                    style={styles.dropdownOption}
                    onPress={() => {
                      setCurrState(st);
                      setCurrCity('');
                      setActiveDropdown('currCity');
                    }}
                  >
                    <Text style={styles.dropdownText}>{st}</Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            </View>
          )}
          {(bankName === 'Other Indian Bank' || bankName === 'Other' || (bankName !== '' && !(INDIAN_BANKS as readonly string[]).includes(bankName))) && (
            <TextInput
              style={[styles.input, { marginTop: 8 }]}
              value={bankName === 'Other Indian Bank' || bankName === 'Other' ? '' : bankName}
              onChangeText={setBankName}
              placeholder="Enter your bank name"
              placeholderTextColor="#94a3b8"
            />
          )}
            </>
          )}

          <Text style={styles.label}>City (All India)</Text>
          {customSection !== undefined ? (
            <CityAutocompleteInput value={currCity} onChangeText={setCurrCity} placeholder="Type city / district name" style={styles.input} />
          ) : (
            <>
              <TouchableOpacity style={styles.selectBox} onPress={() => toggleDropdown('currCity')}>
            <Text style={[styles.selectText, !currCity && { color: '#94a3b8' }]}>
              {currCity || (currState ? 'Select City' : 'Select State first')}
            </Text>
            <Ionicons name="chevron-down" size={16} color={colors.primary} />
          </TouchableOpacity>
          {activeDropdown === 'currCity' && (
            <View style={styles.dropdownCard}>
              <ScrollView style={{ maxHeight: 150 }} nestedScrollEnabled>
                {(currState ? cityLocationService.getDistrictsByState(currState) : []).map((ct) => (
                  <TouchableOpacity
                    key={`curr-ct-${ct.city}`}
                    style={styles.dropdownOption}
                    onPress={() => {
                      setCurrCity(ct.city);
                      setActiveDropdown(null);
                    }}
                  >
                    <Text style={styles.dropdownText}>{ct.city}</Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            </View>
          )}
          {(bankName === 'Other Indian Bank' || bankName === 'Other' || (bankName !== '' && !(INDIAN_BANKS as readonly string[]).includes(bankName))) && (
            <TextInput
              style={[styles.input, { marginTop: 8 }]}
              value={bankName === 'Other Indian Bank' || bankName === 'Other' ? '' : bankName}
              onChangeText={setBankName}
              placeholder="Enter your bank name"
              placeholderTextColor="#94a3b8"
            />
          )}
            </>
          )}

          <Text style={styles.label}>PIN Code (6-digit)</Text>
          <TextInput
            style={styles.input}
            value={currPin}
            onChangeText={(t) => setCurrPin(t.replace(/\D/g, '').slice(0, 6))}
            placeholder="6-digit PIN"
            keyboardType="numeric"
            maxLength={6}
          />

          <Text style={styles.label}>Residence Type</Text>
          <TouchableOpacity style={styles.selectBox} onPress={() => toggleDropdown('resType')}>
            <Text style={styles.selectText}>{residenceType}</Text>
            <Ionicons name="chevron-down" size={16} color={colors.primary} />
          </TouchableOpacity>
          {renderDropdownOptions('resType', RESIDENCE_TYPE_OPTIONS, residenceType, setResidenceType)}

          <Text style={styles.label}>Residence Since (Month & Year)</Text>
          <TextInput
            style={styles.input}
            value={residenceSince}
            onChangeText={setResidenceSince}
            placeholder="e.g. Jan 2020"
          />

          {/* Same Address Checkbox */}
          <TouchableOpacity
            style={styles.checkboxRow}
            onPress={() => setSameAsCurrent((p) => !p)}
            activeOpacity={0.75}
          >
            <Ionicons
              name={sameAsCurrent ? 'checkbox' : 'square-outline'}
              size={22}
              color={sameAsCurrent ? '#075665' : '#64748b'}
            />
            <Text style={styles.checkboxText}>Permanent Address same as Current Address</Text>
          </TouchableOpacity>

          <Text style={styles.subHeading}>Permanent Address</Text>
          <Text style={styles.label}>Address Line 1</Text>
          <TextInput
            style={[styles.input, sameAsCurrent && styles.disabledInput]}
            editable={!sameAsCurrent}
            value={permLine1}
            onChangeText={setPermLine1}
            placeholder="House / Flat No."
          />

          <Text style={styles.label}>Address Line 2</Text>
          <TextInput
            style={[styles.input, sameAsCurrent && styles.disabledInput]}
            editable={!sameAsCurrent}
            value={permLine2}
            onChangeText={setPermLine2}
            placeholder="Street / Area"
          />

          <Text style={styles.label}>Landmark</Text>
          <TextInput
            style={[styles.input, sameAsCurrent && styles.disabledInput]}
            editable={!sameAsCurrent}
            value={permLandmark}
            onChangeText={setPermLandmark}
            placeholder="Nearby landmark"
          />

          <Text style={styles.label}>State (India)</Text>
          <TouchableOpacity
            style={[styles.selectBox, sameAsCurrent && styles.disabledInput]}
            disabled={sameAsCurrent}
            onPress={() => toggleDropdown('permState')}
          >
            <Text style={[styles.selectText, !permState && { color: '#94a3b8' }]}>
              {permState || 'Select State'}
            </Text>
            <Ionicons name="chevron-down" size={16} color={colors.primary} />
          </TouchableOpacity>
          {activeDropdown === 'permState' && !sameAsCurrent && (
            <View style={styles.dropdownCard}>
              <ScrollView style={{ maxHeight: 150 }} nestedScrollEnabled>
                {cityLocationService.getStates().map((st) => (
                  <TouchableOpacity
                    key={`perm-st-${st}`}
                    style={styles.dropdownOption}
                    onPress={() => {
                      setPermState(st);
                      setPermCity('');
                      setActiveDropdown('permCity');
                    }}
                  >
                    <Text style={styles.dropdownText}>{st}</Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            </View>
          )}
          {(bankName === 'Other Indian Bank' || bankName === 'Other' || (bankName !== '' && !(INDIAN_BANKS as readonly string[]).includes(bankName))) && (
            <TextInput
              style={[styles.input, { marginTop: 8 }]}
              value={bankName === 'Other Indian Bank' || bankName === 'Other' ? '' : bankName}
              onChangeText={setBankName}
              placeholder="Enter your bank name"
              placeholderTextColor="#94a3b8"
            />
          )}

          <Text style={styles.label}>City (All India)</Text>
          <TouchableOpacity
            style={[styles.selectBox, sameAsCurrent && styles.disabledInput]}
            disabled={sameAsCurrent}
            onPress={() => toggleDropdown('permCity')}
          >
            <Text style={[styles.selectText, !permCity && { color: '#94a3b8' }]}>
              {permCity || (permState ? 'Select City' : 'Select State first')}
            </Text>
            <Ionicons name="chevron-down" size={16} color={colors.primary} />
          </TouchableOpacity>
          {activeDropdown === 'permCity' && !sameAsCurrent && (
            <View style={styles.dropdownCard}>
              <ScrollView style={{ maxHeight: 150 }} nestedScrollEnabled>
                {(permState ? cityLocationService.getDistrictsByState(permState) : []).map((ct) => (
                  <TouchableOpacity
                    key={`perm-ct-${ct.city}`}
                    style={styles.dropdownOption}
                    onPress={() => {
                      setPermCity(ct.city);
                      setActiveDropdown(null);
                    }}
                  >
                    <Text style={styles.dropdownText}>{ct.city}</Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            </View>
          )}
          {(bankName === 'Other Indian Bank' || bankName === 'Other' || (bankName !== '' && !(INDIAN_BANKS as readonly string[]).includes(bankName))) && (
            <TextInput
              style={[styles.input, { marginTop: 8 }]}
              value={bankName === 'Other Indian Bank' || bankName === 'Other' ? '' : bankName}
              onChangeText={setBankName}
              placeholder="Enter your bank name"
              placeholderTextColor="#94a3b8"
            />
          )}

          <Text style={styles.label}>PIN Code (6-digit)</Text>
          <TextInput
            style={[styles.input, sameAsCurrent && styles.disabledInput]}
            editable={!sameAsCurrent}
            value={permPin}
            onChangeText={(t) => setPermPin(t.replace(/\D/g, '').slice(0, 6))}
            placeholder="6-digit PIN"
            keyboardType="numeric"
            maxLength={6}
          />

          {/* 2 Local References */}
          {customSection !== 'address' && (
            <>
              <Text style={styles.subHeading}>Local Reference 1</Text>
          <Text style={styles.label}>1. Full Name</Text>
          <TextInput style={styles.input} value={ref1Name} onChangeText={setRef1Name} placeholder="Enter full name" />

          <Text style={styles.label}>2. Mobile Number (+91)</Text>
          <TextInput
            style={styles.input}
            value={ref1Mobile}
            onChangeText={(t) => setRef1Mobile(t.replace(/\D/g, '').slice(0, 10))}
            placeholder="10-digit mobile number"
            keyboardType="numeric"
            maxLength={10}
          />

          <Text style={styles.label}>3. Relation</Text>
          <TouchableOpacity style={styles.selectBox} onPress={() => toggleDropdown('ref1Rel')}>
            <Text style={styles.selectText}>{ref1Relation}</Text>
            <Ionicons name="chevron-down" size={16} color={colors.primary} />
          </TouchableOpacity>
          {renderDropdownOptions('ref1Rel', RELATION_OPTIONS, ref1Relation, setRef1Relation)}

          <Text style={styles.label}>4. Designation</Text>
          <TextInput style={styles.input} value={ref1Designation} onChangeText={setRef1Designation} placeholder="e.g. Manager / Business" />

          <Text style={styles.label}>5. State of India</Text>
          <TouchableOpacity style={styles.selectBox} onPress={() => toggleDropdown('ref1State')}>
            <Text style={[styles.selectText, !ref1State && { color: '#94a3b8' }]}>
              {ref1State || 'Select State'}
            </Text>
            <Ionicons name="chevron-down" size={16} color={colors.primary} />
          </TouchableOpacity>
          {activeDropdown === 'ref1State' && (
            <View style={styles.dropdownCard}>
              <ScrollView style={{ maxHeight: 150 }} nestedScrollEnabled>
                {cityLocationService.getStates().map((st) => (
                  <TouchableOpacity
                    key={`r1-${st}`}
                    style={styles.dropdownOption}
                    onPress={() => {
                      setRef1State(st);
                      setRef1City('');
                      setActiveDropdown('ref1City');
                    }}
                  >
                    <Text style={styles.dropdownText}>{st}</Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            </View>
          )}
          {(bankName === 'Other Indian Bank' || bankName === 'Other' || (bankName !== '' && !(INDIAN_BANKS as readonly string[]).includes(bankName))) && (
            <TextInput
              style={[styles.input, { marginTop: 8 }]}
              value={bankName === 'Other Indian Bank' || bankName === 'Other' ? '' : bankName}
              onChangeText={setBankName}
              placeholder="Enter your bank name"
              placeholderTextColor="#94a3b8"
            />
          )}

          <Text style={styles.label}>6. City</Text>
          <TouchableOpacity style={styles.selectBox} onPress={() => toggleDropdown('ref1City')}>
            <Text style={[styles.selectText, !ref1City && { color: '#94a3b8' }]}>
              {ref1City || 'Select City'}
            </Text>
            <Ionicons name="chevron-down" size={16} color={colors.primary} />
          </TouchableOpacity>
          {activeDropdown === 'ref1City' && (
            <View style={styles.dropdownCard}>
              <ScrollView style={{ maxHeight: 150 }} nestedScrollEnabled>
                {(ref1State
                  ? cityLocationService.getDistrictsByState(ref1State)
                  : cityLocationService.searchSuggestions('a', 30)
                ).map((item, idx) => (
                  <TouchableOpacity
                    key={`r1c-${item.city}-${idx}`}
                    style={styles.dropdownOption}
                    onPress={() => {
                      setRef1City(item.city);
                      setActiveDropdown(null);
                    }}
                  >
                    <Text style={styles.dropdownText}>{item.city}</Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            </View>
          )}
          {(bankName === 'Other Indian Bank' || bankName === 'Other' || (bankName !== '' && !(INDIAN_BANKS as readonly string[]).includes(bankName))) && (
            <TextInput
              style={[styles.input, { marginTop: 8 }]}
              value={bankName === 'Other Indian Bank' || bankName === 'Other' ? '' : bankName}
              onChangeText={setBankName}
              placeholder="Enter your bank name"
              placeholderTextColor="#94a3b8"
            />
          )}

          <Text style={styles.subHeading}>Local Reference 2</Text>
          <Text style={styles.label}>1. Full Name</Text>
          <TextInput style={styles.input} value={ref2Name} onChangeText={setRef2Name} placeholder="Enter full name" />

          <Text style={styles.label}>2. Mobile Number (+91)</Text>
          <TextInput
            style={styles.input}
            value={ref2Mobile}
            onChangeText={(t) => setRef2Mobile(t.replace(/\D/g, '').slice(0, 10))}
            placeholder="10-digit mobile number"
            keyboardType="numeric"
            maxLength={10}
          />

          <Text style={styles.label}>3. Relation</Text>
          <TouchableOpacity style={styles.selectBox} onPress={() => toggleDropdown('ref2Rel')}>
            <Text style={styles.selectText}>{ref2Relation}</Text>
            <Ionicons name="chevron-down" size={16} color={colors.primary} />
          </TouchableOpacity>
          {renderDropdownOptions('ref2Rel', RELATION_OPTIONS, ref2Relation, setRef2Relation)}

          <Text style={styles.label}>4. Designation</Text>
          <TextInput style={styles.input} value={ref2Designation} onChangeText={setRef2Designation} placeholder="e.g. Manager / Business" />

          <Text style={styles.label}>5. State of India</Text>
          <TouchableOpacity style={styles.selectBox} onPress={() => toggleDropdown('ref2State')}>
            <Text style={[styles.selectText, !ref2State && { color: '#94a3b8' }]}>
              {ref2State || 'Select State'}
            </Text>
            <Ionicons name="chevron-down" size={16} color={colors.primary} />
          </TouchableOpacity>
          {activeDropdown === 'ref2State' && (
            <View style={styles.dropdownCard}>
              <ScrollView style={{ maxHeight: 150 }} nestedScrollEnabled>
                {cityLocationService.getStates().map((st) => (
                  <TouchableOpacity
                    key={`r2-${st}`}
                    style={styles.dropdownOption}
                    onPress={() => {
                      setRef2State(st);
                      setRef2City('');
                      setActiveDropdown('ref2City');
                    }}
                  >
                    <Text style={styles.dropdownText}>{st}</Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            </View>
          )}
          {(bankName === 'Other Indian Bank' || bankName === 'Other' || (bankName !== '' && !(INDIAN_BANKS as readonly string[]).includes(bankName))) && (
            <TextInput
              style={[styles.input, { marginTop: 8 }]}
              value={bankName === 'Other Indian Bank' || bankName === 'Other' ? '' : bankName}
              onChangeText={setBankName}
              placeholder="Enter your bank name"
              placeholderTextColor="#94a3b8"
            />
          )}

          <Text style={styles.label}>6. City</Text>
          <TouchableOpacity style={styles.selectBox} onPress={() => toggleDropdown('ref2City')}>
            <Text style={[styles.selectText, !ref2City && { color: '#94a3b8' }]}>
              {ref2City || 'Select City'}
            </Text>
            <Ionicons name="chevron-down" size={16} color={colors.primary} />
          </TouchableOpacity>
          {activeDropdown === 'ref2City' && (
            <View style={styles.dropdownCard}>
              <ScrollView style={{ maxHeight: 150 }} nestedScrollEnabled>
                {(ref2State
                  ? cityLocationService.getDistrictsByState(ref2State)
                  : cityLocationService.searchSuggestions('a', 30)
                ).map((item, idx) => (
                  <TouchableOpacity
                    key={`r2c-${item.city}-${idx}`}
                    style={styles.dropdownOption}
                    onPress={() => {
                      setRef2City(item.city);
                      setActiveDropdown(null);
                    }}
                  >
                    <Text style={styles.dropdownText}>{item.city}</Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            </View>
          )}
          {(bankName === 'Other Indian Bank' || bankName === 'Other' || (bankName !== '' && !(INDIAN_BANKS as readonly string[]).includes(bankName))) && (
            <TextInput
              style={[styles.input, { marginTop: 8 }]}
              value={bankName === 'Other Indian Bank' || bankName === 'Other' ? '' : bankName}
              onChangeText={setBankName}
              placeholder="Enter your bank name"
              placeholderTextColor="#94a3b8"
            />
          )}
            </>
          )}

          <View style={styles.navRow}>
            <TouchableOpacity
              style={styles.cancelBtn}
              onPress={() => (customSection === 'address' && onCustomStepChange ? onCustomStepChange(2) : setStep(2))}
            >
              <Text style={styles.cancelBtnText}>← Back</Text>
            </TouchableOpacity>
            {customSection === 'address' && onCustomStepChange ? (
              <TouchableOpacity style={styles.nextBtn} onPress={() => onCustomStepChange(4)}>
                <Text style={styles.nextBtnText}>Next →</Text>
              </TouchableOpacity>
            ) : (
              <TouchableOpacity
                style={[styles.nextBtn, { backgroundColor: '#16a34a' }]}
                onPress={handleFinalSave}
                disabled={isSaving}
              >
                {isSaving ? (
                  <ActivityIndicator size="small" color="#ffffff" />
                ) : (
                  <Text style={styles.nextBtnText}>{submitButtonLabel || 'Complete KYC'}</Text>
                )}
              </TouchableOpacity>
            )}
          </View>
        </View>
      )}

      {/* ================= STEP 5 (7-Step Mode): BANK DETAILS ================= */}
      {step === 4 && (
        <View>
          <Text style={styles.stepHeading}>Step 5: Bank Account Details</Text>

          <Text style={styles.label}>1. Name of Bank (All Indian Banks)</Text>
          <TouchableOpacity style={styles.selectBox} onPress={() => toggleDropdown('bankName')}>
            <Text style={[styles.selectText, !bankName && { color: '#94a3b8' }]}>
              {bankName || 'Select Bank'}
            </Text>
            <Ionicons name="chevron-down" size={16} color={colors.primary} />
          </TouchableOpacity>
          {activeDropdown === 'bankName' && (
            <View style={styles.dropdownCard}>
              <ScrollView style={{ maxHeight: 160 }} nestedScrollEnabled>
                {INDIAN_BANKS.map((b) => (
                  <TouchableOpacity
                    key={b}
                    style={styles.dropdownOption}
                    onPress={() => {
                      setBankName(b);
                      setActiveDropdown(null);
                    }}
                  >
                    <Text style={styles.dropdownText}>{b}</Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            </View>
          )}
          {(bankName === 'Other Indian Bank' || bankName === 'Other' || (bankName !== '' && !(INDIAN_BANKS as readonly string[]).includes(bankName))) && (
            <TextInput
              style={[styles.input, { marginTop: 8 }]}
              value={bankName === 'Other Indian Bank' || bankName === 'Other' ? '' : bankName}
              onChangeText={setBankName}
              placeholder="Enter your bank name"
              placeholderTextColor="#94a3b8"
            />
          )}

          <Text style={styles.label}>2. Branch Name &amp; Details</Text>
          <TextInput
            style={styles.input}
            value={branchDetails}
            onChangeText={setBranchDetails}
            placeholder="Search or enter branch name & IFSC"
            placeholderTextColor="#94a3b8"
          />

          <Text style={styles.label}>3. Account Number</Text>
          <TextInput
            style={styles.input}
            value={accountNumber}
            onChangeText={setAccountNumber}
            placeholder="Enter bank account number"
            placeholderTextColor="#94a3b8"
          />

          <Text style={styles.label}>4. Account Type</Text>
          <TouchableOpacity style={styles.selectBox} onPress={() => toggleDropdown('accountType')}>
            <Text style={[styles.selectText, !accountType && { color: '#94a3b8' }]}>
              {accountType || 'Select Account Type'}
            </Text>
            <Ionicons name="chevron-down" size={16} color={colors.primary} />
          </TouchableOpacity>
          {activeDropdown === 'accountType' && (
            <View style={styles.dropdownCard}>
              {['Savings Account', 'Current Account', 'Salary Account', 'CC/OD Account'].map((t) => (
                <TouchableOpacity
                  key={t}
                  style={styles.dropdownOption}
                  onPress={() => {
                    setAccountType(t);
                    setActiveDropdown(null);
                  }}
                >
                  <Text style={styles.dropdownText}>{t}</Text>
                </TouchableOpacity>
              ))}
            </View>
          )}

          <Text style={styles.label}>5. Account Since</Text>
          <TextInput
            style={styles.input}
            value={accountSince}
            onChangeText={setAccountSince}
            placeholder="e.g. Jan 2019"
            placeholderTextColor="#94a3b8"
          />

          <View style={styles.navRow}>
            <TouchableOpacity
              style={styles.cancelBtn}
              onPress={() => onCustomStepChange?.(4)}
            >
              <Text style={styles.cancelBtnText}>← Back</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.nextBtn, { backgroundColor: '#16a34a' }]}
              onPress={handleFinalSave}
              disabled={isSaving}
            >
              {isSaving ? (
                <ActivityIndicator size="small" color="#ffffff" />
              ) : (
                <Text style={styles.nextBtnText}>Save & Continue →</Text>
              )}
            </TouchableOpacity>
          </View>
        </View>
      )}

      {/* Calendar Picker Modal for DOB, Spouse DOB & Date of Joining */}
    </View>
  );
};

const styles = StyleSheet.create({
  stepBar: {
    flexDirection: 'row',
    gap: 6,
    marginBottom: 14,
  },
  stepPill: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 8,
    backgroundColor: '#f1f5f9',
    alignItems: 'center',
  },
  stepPillActive: {
    backgroundColor: '#075665',
  },
  stepPillDone: {
    backgroundColor: '#16a34a',
  },
  stepPillText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#475569',
  },
  stepHeading: {
    fontSize: 15,
    fontWeight: '800',
    color: '#0b2027',
    marginBottom: 10,
  },
  subHeading: {
    fontSize: 13.5,
    fontWeight: '800',
    color: '#075665',
    marginTop: 8,
    marginBottom: 6,
  },
  label: {
    fontSize: 12,
    fontWeight: '700',
    color: '#334155',
    marginBottom: 4,
    marginTop: 8,
  },
  input: {
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 10,
    paddingHorizontal: 12,
    height: 44,
    fontSize: 13.5,
    color: '#0f172a',
    fontWeight: '600',
  },
  disabledInput: {
    backgroundColor: '#e2e8f0',
    color: '#475569',
  },
  selectBox: {
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 10,
    paddingHorizontal: 12,
    height: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  selectText: {
    fontSize: 13.5,
    color: '#0f172a',
    fontWeight: '600',
    textTransform: 'uppercase',
  },
  dropdownCard: {
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 10,
    marginTop: 4,
    overflow: 'hidden',
  },
  dropdownOption: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
  },
  dropdownText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#0f172a',
    textTransform: 'uppercase',
  },
  spouseBox: {
    backgroundColor: '#f0f9ff',
    borderWidth: 1,
    borderColor: '#bae6fd',
    borderRadius: 10,
    padding: 10,
    marginTop: 10,
  },
  spouseTitle: {
    fontSize: 12.5,
    fontWeight: '800',
    color: '#0369a1',
    marginBottom: 4,
  },
  checkboxRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginVertical: 12,
    backgroundColor: '#f8fafc',
    padding: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  checkboxText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#0f172a',
    flex: 1,
  },
  navRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 18,
  },
  cancelBtn: {
    flex: 1,
    backgroundColor: '#f1f5f9',
    paddingVertical: 13,
    borderRadius: 10,
    alignItems: 'center',
  },
  cancelBtnText: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#475569',
  },
  nextBtn: {
    flex: 2,
    backgroundColor: '#075665',
    paddingVertical: 13,
    borderRadius: 10,
    alignItems: 'center',
  },
  nextBtnText: {
    fontSize: 13.5,
    fontWeight: '800',
    color: '#ffffff',
  },
});
