import React, { useState, useEffect } from 'react';
import {
  StyleSheet,
  View,
  Text,
  TextInput,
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
  currCity: string;
  currPin: string;
  residenceType: string;
  residenceSince: string;
  sameAsCurrent: boolean;
  permLine1: string;
  permLine2: string;
  permLandmark: string;
  permCity: string;
  permPin: string;
}

interface ProfileKycStepsContentProps {
  user: UserProfile | null;
  isSaving: boolean;
  onSaveProfile: (data: ProfileKycFormData) => void;
  onCancel: () => void;
}

export const ProfileKycStepsContent: React.FC<ProfileKycStepsContentProps> = ({
  user,
  isSaving,
  onSaveProfile,
  onCancel,
}) => {
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const kyc = (user?.kycDetails || {}) as Record<string, any>;

  // Step 1
  const [name, setName] = useState<string>(user?.name || '');
  const [email, setEmail] = useState<string>(user?.email || '');
  const [employmentType, setEmploymentType] = useState<'Salaried' | 'Self Employed'>(
    user?.employmentType === 'Self Employed' || user?.employmentType === 'Business Owner'
      ? 'Self Employed'
      : 'Salaried'
  );
  const [state, setState] = useState<string>(kyc.state || '');
  const [city, setCity] = useState<string>(user?.city || '');

  // Step 2
  const [dob, setDob] = useState<string>(user?.dob || '');
  const [gender, setGender] = useState<string>(kyc.gender || 'Male');
  const [panNumber, setPanNumber] = useState<string>(user?.panNumber || '');
  const [aadhaarNumber, setAadhaarNumber] = useState<string>(user?.aadhaarNumber || '');
  const [education, setEducation] = useState<string>(kyc.education || 'Graduate');
  const [motherName, setMotherName] = useState<string>(kyc.motherName || '');
  const [maritalStatus, setMaritalStatus] = useState<string>(kyc.maritalStatus || 'Single');
  const [spouseName, setSpouseName] = useState<string>(kyc.spouseName || '');
  const [spouseDob, setSpouseDob] = useState<string>(kyc.spouseDob || '');
  const [spouseProfile, setSpouseProfile] = useState<string>(kyc.spouseProfile || 'Salaried');
  const [dependents, setDependents] = useState<string>(kyc.dependents || '0');

  // Step 3
  const [currLine1, setCurrLine1] = useState<string>(kyc.currLine1 || '');
  const [currLine2, setCurrLine2] = useState<string>(kyc.currLine2 || '');
  const [currLandmark, setCurrLandmark] = useState<string>(kyc.currLandmark || '');
  const [currCity, setCurrCity] = useState<string>(user?.city || '');
  const [currPin, setCurrPin] = useState<string>(user?.pincode || '');
  const [residenceType, setResidenceType] = useState<string>(kyc.residenceType || 'Owned');
  const [residenceSince, setResidenceSince] = useState<string>(kyc.residenceSince || '');
  const [sameAsCurrent, setSameAsCurrent] = useState<boolean>(Boolean(kyc.sameAsCurrent));
  const [permLine1, setPermLine1] = useState<string>(kyc.permLine1 || '');
  const [permLine2, setPermLine2] = useState<string>(kyc.permLine2 || '');
  const [permLandmark, setPermLandmark] = useState<string>(kyc.permLandmark || '');
  const [permCity, setPermCity] = useState<string>(kyc.permCity || '');
  const [permPin, setPermPin] = useState<string>(kyc.permPin || '');

  // Bank Account Details
  const [bankName, setBankName] = useState<string>(user?.salaryBank || 'State Bank of India (SBI)');
  const [branchDetails, setBranchDetails] = useState<string>('');
  const [accountNumber, setAccountNumber] = useState<string>('');
  const [accountType, setAccountType] = useState<string>('Savings Account');
  const [accountSince, setAccountSince] = useState<string>('');

  // 2 Local References
  const [ref1Name, setRef1Name] = useState<string>('');
  const [ref1Mobile, setRef1Mobile] = useState<string>('');
  const [ref1Relation, setRef1Relation] = useState<string>('Friend');
  const [ref1Designation, setRef1Designation] = useState<string>('');
  const [ref1State, setRef1State] = useState<string>('');
  const [ref1City, setRef1City] = useState<string>('');

  const [ref2Name, setRef2Name] = useState<string>('');
  const [ref2Mobile, setRef2Mobile] = useState<string>('');
  const [ref2Relation, setRef2Relation] = useState<string>('Colleague');
  const [ref2Designation, setRef2Designation] = useState<string>('');
  const [ref2State, setRef2State] = useState<string>('');
  const [ref2City, setRef2City] = useState<string>('');

  // Salaried Employment Details
  const [officeName, setOfficeName] = useState<string>(user?.companyName || '');
  const [officeLine1, setOfficeLine1] = useState<string>('');
  const [officeLine2, setOfficeLine2] = useState<string>('');
  const [officeLandmark, setOfficeLandmark] = useState<string>('');
  const [officeCity, setOfficeCity] = useState<string>('');
  const [officePin, setOfficePin] = useState<string>('');
  const [designation, setDesignation] = useState<string>('');
  const [dateOfJoining, setDateOfJoining] = useState<string>('');
  const [salariedMonthlyIncome, setSalariedMonthlyIncome] = useState<string>(
    user?.monthlyIncome ? String(user.monthlyIncome) : ''
  );
  const [reportingAuthName, setReportingAuthName] = useState<string>('');
  const [reportingAuthMobile, setReportingAuthMobile] = useState<string>('');
  const [reportingAuthDesignation, setReportingAuthDesignation] = useState<string>('');

  // Self Employed Business Details
  const [selfEmpDesignation, setSelfEmpDesignation] = useState<string>('Owner');
  const [businessName, setBusinessName] = useState<string>(user?.registeredBusiness || '');
  const [businessType, setBusinessType] = useState<string>('Proprietorship');
  const [businessCategory, setBusinessCategory] = useState<string>('Trading / Wholesale / Retail');
  const [bizLine1, setBizLine1] = useState<string>('');
  const [bizLine2, setBizLine2] = useState<string>('');
  const [bizLandmark, setBizLandmark] = useState<string>('');
  const [bizCity, setBizCity] = useState<string>('');
  const [bizPin, setBizPin] = useState<string>('');
  const [bizPremises, setBizPremises] = useState<string>('Owned');
  const [bizStartDate, setBizStartDate] = useState<string>('');
  const [bizMonthlyIncome, setBizMonthlyIncome] = useState<string>('');
  const [hasUdyam, setHasUdyam] = useState<string>('No');
  const [hasGst, setHasGst] = useState<string>('No');
  const [bizEmail, setBizEmail] = useState<string>('');

  // Auto-calculate Business Vintage from bizStartDate
  const bizVintage = React.useMemo(() => {
    if (!bizStartDate) return 'Auto-calculated after selecting start date';
    const parsed = Date.parse(bizStartDate);
    if (isNaN(parsed)) return '—';
    const diffMs = Date.now() - parsed;
    if (diffMs < 0) return '0 Years';
    const years = Math.floor(diffMs / (1000 * 60 * 60 * 24 * 365.25));
    const months = Math.floor((diffMs % (1000 * 60 * 60 * 24 * 365.25)) / (1000 * 60 * 60 * 24 * 30.44));
    return `${years} Year(s) ${months} Month(s)`;
  }, [bizStartDate]);

  // Dropdown & Picker states
  const [activeDropdown, setActiveDropdown] = useState<string | null>(null);
  const [calendarTarget, setCalendarTarget] = useState<'dob' | 'spouseDob' | 'dateOfJoining' | 'bizStartDate' | null>(null);

  useEffect(() => {
    cityLocationService.fetchCitiesData().catch(() => {});
  }, []);

  // Auto-copy Current Address to Permanent Address when checked
  useEffect(() => {
    if (sameAsCurrent) {
      setPermLine1(currLine1);
      setPermLine2(currLine2);
      setPermLandmark(currLandmark);
      setPermCity(currCity);
      setPermPin(currPin);
    }
  }, [sameAsCurrent, currLine1, currLine2, currLandmark, currCity, currPin]);

  const toggleDropdown = (key: string) => {
    Keyboard.dismiss();
    setActiveDropdown((prev) => (prev === key ? null : key));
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
      currCity: currCity.trim(),
      currPin: currPin.replace(/\D/g, '').slice(0, 6),
      residenceType,
      residenceSince: residenceSince.trim(),
      sameAsCurrent,
      permLine1: permLine1.trim(),
      permLine2: permLine2.trim(),
      permLandmark: permLandmark.trim(),
      permCity: permCity.trim(),
      permPin: permPin.replace(/\D/g, '').slice(0, 6),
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
      {/* 3-Step Indicator */}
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

      {/* ================= STEP 1: BASIC & EMPLOYMENT ================= */}
      {step === 1 && (
        <View>
          <Text style={styles.stepHeading}>Step 1: Basic & Employment Details</Text>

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

          <Text style={styles.label}>Employment Type (Salaried / Self Employed) *</Text>
          <TouchableOpacity style={styles.selectBox} onPress={() => toggleDropdown('emp')}>
            <Text style={styles.selectText}>{employmentType}</Text>
            <Ionicons name="chevron-down" size={16} color={colors.primary} />
          </TouchableOpacity>
          {renderDropdownOptions('emp', ['Salaried', 'Self Employed'], employmentType, (v) =>
            setEmploymentType(v as 'Salaried' | 'Self Employed')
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

              <Text style={styles.label}>5. City (All India Cities)</Text>
              <TextInput style={styles.input} value={officeCity} onChangeText={setOfficeCity} placeholder="Enter office city" />

              <Text style={styles.label}>PIN Code (6-digit)</Text>
              <TextInput
                style={styles.input}
                value={officePin}
                onChangeText={(t) => setOfficePin(t.replace(/\D/g, '').slice(0, 6))}
                placeholder="6-digit PIN"
                keyboardType="numeric"
                maxLength={6}
              />

              <Text style={styles.label}>6. Applicant Designation</Text>
              <TextInput style={styles.input} value={designation} onChangeText={setDesignation} placeholder="e.g. Senior Executive" />

              <Text style={styles.label}>7. Applicant Date of Joining</Text>
              <TouchableOpacity style={styles.selectBox} onPress={() => setCalendarTarget('dateOfJoining')}>
                <Text style={[styles.selectText, !dateOfJoining && { color: '#94a3b8' }]}>
                  {dateOfJoining || 'Select Date of Joining'}
                </Text>
                <Ionicons name="calendar-outline" size={16} color={colors.primary} />
              </TouchableOpacity>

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

              <Text style={styles.label}>7. City (All India Cities)</Text>
              <TextInput style={styles.input} value={bizCity} onChangeText={setBizCity} placeholder="Enter business city" />

              <Text style={styles.label}>8. PIN Code (6-digit)</Text>
              <TextInput
                style={styles.input}
                value={bizPin}
                onChangeText={(t) => setBizPin(t.replace(/\D/g, '').slice(0, 6))}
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
              <TouchableOpacity style={styles.selectBox} onPress={() => setCalendarTarget('bizStartDate')}>
                <Text style={[styles.selectText, !bizStartDate && { color: '#94a3b8' }]}>
                  {bizStartDate || 'Select Business Start Date'}
                </Text>
                <Ionicons name="calendar-outline" size={16} color={colors.primary} />
              </TouchableOpacity>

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

          <Text style={styles.label}>State (India) *</Text>
          <TouchableOpacity style={styles.selectBox} onPress={() => toggleDropdown('state')}>
            <Text style={[styles.selectText, !state && { color: '#94a3b8' }]}>
              {state || 'Select State'}
            </Text>
            <Ionicons name="chevron-down" size={16} color={colors.primary} />
          </TouchableOpacity>
          {activeDropdown === 'state' && (
            <View style={styles.dropdownCard}>
              <ScrollView style={{ maxHeight: 160 }} nestedScrollEnabled>
                {cityLocationService.getStates().map((st) => (
                  <TouchableOpacity
                    key={st}
                    style={styles.dropdownOption}
                    onPress={() => {
                      setState(st);
                      setCity('');
                      setActiveDropdown('city');
                    }}
                  >
                    <Text style={styles.dropdownText}>{st}</Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            </View>
          )}

          <Text style={styles.label}>City / District *</Text>
          <TouchableOpacity style={styles.selectBox} onPress={() => toggleDropdown('city')}>
            <Text style={[styles.selectText, !city && { color: '#94a3b8' }]}>
              {city || 'Select City / District'}
            </Text>
            <Ionicons name="chevron-down" size={16} color={colors.primary} />
          </TouchableOpacity>
          {activeDropdown === 'city' && (
            <View style={styles.dropdownCard}>
              <ScrollView style={{ maxHeight: 160 }} nestedScrollEnabled>
                {(state
                  ? cityLocationService.getDistrictsByState(state)
                  : cityLocationService.searchSuggestions('a', 30)
                ).map((item, idx) => (
                  <TouchableOpacity
                    key={`${item.city}-${idx}`}
                    style={styles.dropdownOption}
                    onPress={() => {
                      setCity(item.city);
                      if (!currCity) setCurrCity(item.city);
                      setActiveDropdown(null);
                    }}
                  >
                    <Text style={styles.dropdownText}>{item.city}</Text>
                    <Text style={{ fontSize: 11, color: '#64748b' }}>{item.state}</Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            </View>
          )}

          <View style={styles.navRow}>
            <TouchableOpacity style={styles.cancelBtn} onPress={onCancel}>
              <Text style={styles.cancelBtnText}>Cancel</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.nextBtn} onPress={() => setStep(2)}>
              <Text style={styles.nextBtnText}>Next: Applicant Details →</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}

      {/* ================= STEP 2: ADDITIONAL APPLICANT DETAILS ================= */}
      {step === 2 && (
        <View>
          <Text style={styles.stepHeading}>Step 2: Additional Applicant Details</Text>

          <Text style={styles.label}>1. Applicant Date of Birth</Text>
          <TouchableOpacity style={styles.selectBox} onPress={() => setCalendarTarget('dob')}>
            <Text style={[styles.selectText, !dob && { color: '#94a3b8' }]}>
              {dob || 'Select Date of Birth'}
            </Text>
            <Ionicons name="calendar-outline" size={16} color={colors.primary} />
          </TouchableOpacity>

          <Text style={styles.label}>2. Applicant Gender</Text>
          <TouchableOpacity style={styles.selectBox} onPress={() => toggleDropdown('gender')}>
            <Text style={styles.selectText}>{gender}</Text>
            <Ionicons name="chevron-down" size={16} color={colors.primary} />
          </TouchableOpacity>
          {renderDropdownOptions('gender', GENDER_OPTIONS, gender, setGender)}

          <Text style={styles.label}>3a. PAN Card Number</Text>
          <TextInput
            style={styles.input}
            value={panNumber}
            onChangeText={(t) => setPanNumber(t.toUpperCase().slice(0, 10))}
            placeholder="e.g. ABCDE1234F"
            autoCapitalize="characters"
            maxLength={10}
          />

          <Text style={styles.label}>3b. Aadhaar Card Number</Text>
          <TextInput
            style={styles.input}
            value={aadhaarNumber}
            onChangeText={(t) => setAadhaarNumber(t.replace(/\D/g, '').slice(0, 12))}
            placeholder="12-digit Aadhaar number"
            keyboardType="numeric"
            maxLength={12}
          />

          <Text style={styles.label}>4. Educational Qualification</Text>
          <TouchableOpacity style={styles.selectBox} onPress={() => toggleDropdown('edu')}>
            <Text style={styles.selectText}>{education}</Text>
            <Ionicons name="chevron-down" size={16} color={colors.primary} />
          </TouchableOpacity>
          {renderDropdownOptions('edu', EDUCATION_OPTIONS, education, setEducation)}

          <Text style={styles.label}>5. Mother&apos;s Name</Text>
          <TextInput
            style={styles.input}
            value={motherName}
            onChangeText={setMotherName}
            placeholder="Enter mother's full name"
          />

          <Text style={styles.label}>6. Marital Status</Text>
          <TouchableOpacity style={styles.selectBox} onPress={() => toggleDropdown('marital')}>
            <Text style={styles.selectText}>{maritalStatus}</Text>
            <Ionicons name="chevron-down" size={16} color={colors.primary} />
          </TouchableOpacity>
          {renderDropdownOptions('marital', MARITAL_OPTIONS, maritalStatus, setMaritalStatus)}

          {maritalStatus === 'Married' && (
            <View style={styles.spouseBox}>
              <Text style={styles.spouseTitle}>Spouse / Husband Details (Required)</Text>

              <Text style={styles.label}>7. Spouse / Husband Name</Text>
              <TextInput
                style={styles.input}
                value={spouseName}
                onChangeText={setSpouseName}
                placeholder="Enter spouse name"
              />

              <Text style={styles.label}>8. Spouse Date of Birth</Text>
              <TouchableOpacity style={styles.selectBox} onPress={() => setCalendarTarget('spouseDob')}>
                <Text style={[styles.selectText, !spouseDob && { color: '#94a3b8' }]}>
                  {spouseDob || 'Select Spouse DOB'}
                </Text>
                <Ionicons name="calendar-outline" size={16} color={colors.primary} />
              </TouchableOpacity>

              <Text style={styles.label}>9. Spouse / Husband Profile</Text>
              <TouchableOpacity style={styles.selectBox} onPress={() => toggleDropdown('spouseProf')}>
                <Text style={styles.selectText}>{spouseProfile}</Text>
                <Ionicons name="chevron-down" size={16} color={colors.primary} />
              </TouchableOpacity>
              {renderDropdownOptions('spouseProf', SPOUSE_PROFILE_OPTIONS, spouseProfile, setSpouseProfile)}
            </View>
          )}

          <Text style={styles.label}>10. Number of Dependents</Text>
          <TextInput
            style={styles.input}
            value={dependents}
            onChangeText={(t) => setDependents(t.replace(/\D/g, '').slice(0, 2))}
            placeholder="0"
            keyboardType="numeric"
          />

          <View style={styles.navRow}>
            <TouchableOpacity style={styles.cancelBtn} onPress={() => setStep(1)}>
              <Text style={styles.cancelBtnText}>← Back</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.nextBtn} onPress={() => setStep(3)}>
              <Text style={styles.nextBtnText}>Next: Address Details →</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}

      {/* ================= STEP 3: ADDRESS DETAILS (KYC FORM 3) ================= */}
      {step === 3 && (
        <View>
          <Text style={styles.stepHeading}>Step 3: Address Details (KYC Form 3)</Text>

          <Text style={styles.subHeading}>Current Address</Text>
          <Text style={styles.label}>Address Line 1 (House / Flat / Building)</Text>
          <TextInput style={styles.input} value={currLine1} onChangeText={setCurrLine1} placeholder="House / Flat No." />

          <Text style={styles.label}>Address Line 2 (Street / Area / Locality)</Text>
          <TextInput style={styles.input} value={currLine2} onChangeText={setCurrLine2} placeholder="Street / Area" />

          <Text style={styles.label}>Landmark</Text>
          <TextInput style={styles.input} value={currLandmark} onChangeText={setCurrLandmark} placeholder="Nearby landmark" />

          <Text style={styles.label}>City (All India)</Text>
          <TextInput style={styles.input} value={currCity} onChangeText={setCurrCity} placeholder="Enter city" />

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

          <Text style={styles.label}>City (All India)</Text>
          <TextInput
            style={[styles.input, sameAsCurrent && styles.disabledInput]}
            editable={!sameAsCurrent}
            value={permCity}
            onChangeText={setPermCity}
            placeholder="Enter city"
          />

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

          {/* 2 Local References */}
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

          <View style={styles.navRow}>
            <TouchableOpacity style={styles.cancelBtn} onPress={() => setStep(2)}>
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
                <Text style={styles.nextBtnText}>Complete KYC</Text>
              )}
            </TouchableOpacity>
          </View>
        </View>
      )}

      {/* Calendar Picker Modal for DOB, Spouse DOB & Date of Joining */}
      <CalendarPickerModal
        visible={calendarTarget !== null}
        title={
          calendarTarget === 'spouseDob'
            ? 'Select Spouse Date of Birth'
            : calendarTarget === 'dateOfJoining'
            ? 'Select Date of Joining'
            : calendarTarget === 'bizStartDate'
            ? 'Select Business Start Date'
            : 'Select Applicant Date of Birth'
        }
        onClose={() => setCalendarTarget(null)}
        onSelectDate={(selectedDate) => {
          if (calendarTarget === 'spouseDob') {
            setSpouseDob(selectedDate);
          } else if (calendarTarget === 'dateOfJoining') {
            setDateOfJoining(selectedDate);
          } else if (calendarTarget === 'bizStartDate') {
            setBizStartDate(selectedDate);
          } else {
            setDob(selectedDate);
          }
          setCalendarTarget(null);
        }}
      />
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
