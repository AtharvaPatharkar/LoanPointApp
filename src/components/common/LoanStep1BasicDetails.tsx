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
  Alert,
  Keyboard,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { UserProfile, LoanApplication, LoanType } from '../../types';
import { cityLocationService, CityResultItem } from '../../services/cityLocationService';
import { dbSyncService } from '../../services/dbSyncService';
import { loanService } from '../../services/loanService';
import { colors } from '../../theme/colors';
import { getChangedBorderStyle } from '../../utils/profileKycMapper';

const LOAN_TYPE_OPTIONS: { id: LoanType; label: string }[] = [
  { id: 'personal', label: 'Personal Loan' },
  { id: 'home', label: 'Home Loan' },
  { id: 'business', label: 'Business Loan' },
  { id: 'mortgage', label: 'Mortgage / Loan Against Property' },
  { id: 'car', label: 'Car Loan' },
  { id: 'education', label: 'Education Loan' },
  { id: 'agriculture', label: 'Agriculture Loan' },
  { id: 'mudra', label: 'Govt Subsidy (PMMY)' },
];

const EMPLOYMENT_OPTIONS = ['Salaried', 'Self Employed'] as const;

export interface LoanStep1Data {
  fullName: string;
  mobile: string;
  email: string;
  employmentType: string;
  state?: string;
  city: string;
  loanType: LoanType;
  loanTypeName: string;
  loanAmount: string;
  referralCode: string;
}

interface LoanStep1BasicDetailsProps {
  user: UserProfile | null;
  defaultLoanType: LoanType;
  defaultLoanTypeName: string;
  initialData?: Partial<LoanStep1Data>;
  hideState?: boolean;
  hideApplyAndClose?: boolean;
  hideLoanFields?: boolean;
  skipInternalProfileSync?: boolean;
  onSaveAndContinue: (data: LoanStep1Data) => void;
  onApplyAndClose: (newApp: LoanApplication) => void;
}

export const LoanStep1BasicDetails: React.FC<LoanStep1BasicDetailsProps> = ({
  user,
  defaultLoanType,
  defaultLoanTypeName,
  initialData,
  hideState = false,
  hideApplyAndClose = false,
  hideLoanFields = false,
  skipInternalProfileSync = false,
  onSaveAndContinue,
  onApplyAndClose,
}) => {
  const [fullName, setFullName] = useState<string>(initialData?.fullName || user?.name || '');
  const [mobile] = useState<string>(initialData?.mobile || user?.mobile || '');
  const [email, setEmail] = useState<string>(initialData?.email || user?.email || '');
  const [employmentType, setEmploymentType] = useState<string>(
    initialData?.employmentType ||
    (user?.employmentType === 'Self Employed' || user?.employmentType === 'Business Owner'
      ? 'Self Employed'
      : 'Salaried')
  );
  const [city, setCity] = useState<string>(initialData?.city || user?.city || '');
  const [loanType, setLoanType] = useState<LoanType>(initialData?.loanType || defaultLoanType);
  const [loanTypeName, setLoanTypeName] = useState<string>(
    initialData?.loanTypeName || defaultLoanTypeName
  );
  const [loanAmount, setLoanAmount] = useState<string>(initialData?.loanAmount || '');
  const [referralCode, setReferralCode] = useState<string>(
    initialData?.referralCode || (user as any)?.referralCode || user?.referredBy || ''
  );
  useEffect(() => {
    const incoming = initialData?.referralCode || (user as any)?.referralCode || user?.referredBy || '';
    if (incoming && !referralCode) {
      setReferralCode(String(incoming).replace(/\D/g, '').slice(0, 10));
    }
  }, [initialData?.referralCode, (user as any)?.referralCode, user?.referredBy]);

  // Dropdown states
  const [selectedState, setSelectedState] = useState<string>(
    initialData?.state || (user as any)?.state || user?.kycDetails?.state || ''
  );

  useEffect(() => {
    if (!selectedState) {
      const savedState = initialData?.state || (user as any)?.state || user?.kycDetails?.state || '';
      if (savedState) setSelectedState(savedState);
    }
    if (!city) {
      const savedCity = initialData?.city || user?.city || '';
      if (savedCity) setCity(savedCity);
    }
  }, [user, initialData]);
  const [showStateDropdown, setShowStateDropdown] = useState<boolean>(false);
  const [showEmpDropdown, setShowEmpDropdown] = useState<boolean>(false);
  const [showCityDropdown, setShowCityDropdown] = useState<boolean>(false);
  const [showLoanTypeDropdown, setShowLoanTypeDropdown] = useState<boolean>(false);
  const [citySuggestions, setCitySuggestions] = useState<CityResultItem[]>([]);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);

  useEffect(() => {
    cityLocationService.fetchCitiesData().catch(() => { });
  }, []);

  useEffect(() => {
    const q = city.trim();
    if (selectedState && q.length < 2) {
      setCitySuggestions(cityLocationService.getDistrictsByState(selectedState));
      return;
    }
    if (q.length < 2) {
      setCitySuggestions(cityLocationService.searchSuggestions('a', 30));
      return;
    }
    const local = selectedState
      ? cityLocationService
        .getDistrictsByState(selectedState)
        .filter((item) => item.city.toLowerCase().includes(q.toLowerCase()))
      : cityLocationService.searchSuggestions(q, 20);
    setCitySuggestions(local);
    if (q.length >= 3) {
      const searchStr = selectedState ? `${q}, ${selectedState}` : q;
      cityLocationService
        .fetchGoogleCitySuggestions(searchStr, 6)
        .then((res) => {
          if (res && res.length > 0) setCitySuggestions(res);
        })
        .catch(() => { });
    }
  }, [city, selectedState]);

  const validateFields = (): boolean => {
    if (!fullName.trim() || fullName.trim().length < 2) {
      Alert.alert('Required', 'Please enter your Full Name.');
      return false;
    }
    if (!mobile || mobile.replace(/\D/g, '').length < 10) {
      Alert.alert('Required', 'Verified 10-digit Mobile Number is required.');
      return false;
    }
    const trimmedEmail = email.trim();
    if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      Alert.alert('Required', 'Please enter a valid Email ID.');
      return false;
    }
    if (!city.trim()) {
      Alert.alert('Required', 'Please select or enter your City / District.');
      return false;
    }
    if (!hideLoanFields) {
      const amt = Number(loanAmount.replace(/\D/g, ''));
      if (!amt || amt < 10000) {
        Alert.alert('Required', 'Please enter a valid Loan Amount Required (min ₹10,000).');
        return false;
      }
    }
    return true;
  };

  const buildPayload = (): LoanStep1Data => ({
    fullName: fullName.trim(),
    mobile: mobile.replace(/\D/g, '').slice(-10),
    email: email.trim(),
    employmentType,
    state: selectedState,
    city: city.trim(),
    loanType,
    loanTypeName,
    loanAmount: loanAmount.replace(/\D/g, ''),
    referralCode: referralCode.replace(/\D/g, '').slice(0, 10),
  });

  const handleSaveAndContinue = () => {
    if (!validateFields()) return;
    const payload = buildPayload();
    if (!skipInternalProfileSync && user) {
      dbSyncService
        .updateUserProfile({
          ...user,
          name: payload.fullName || user.name,
          email: payload.email || user.email,
          employmentType:
            payload.employmentType === 'Self Employed' ? 'Self Employed' : 'Salaried',
          city: payload.city || user.city,
          state: payload.state || (user as any).state || '',
          kycDetails: {
            ...(user.kycDetails || {}),
            name: payload.fullName || user.name,
            email: payload.email || user.email,
            employmentType:
              payload.employmentType === 'Self Employed' ? 'Self Employed' : 'Salaried',
            state: payload.state || user.kycDetails?.state || '',
            city: payload.city || user.city,
          },
        })
        .catch(() => { });
    }
    onSaveAndContinue(payload);
  };

  const handleApplyAndClose = async () => {
    if (!validateFields()) return;
    const data = buildPayload();
    setIsSubmitting(true);
    try {
      await dbSyncService.updateKycStep(1, {
        name: data.fullName,
        email: data.email,
        employmentType: data.employmentType,
        city: data.city,
        requiredLoanAmount: data.loanAmount,
        referralCode: data.referralCode,
      });
      const newApp = await loanService.submitEnquiry({
        loanType: data.loanType,
        requestedAmount: Number(data.loanAmount),
        applicantName: data.fullName,
        mobile: data.mobile,
        monthlyIncome: user?.monthlyIncome || 0,
        employmentType: data.employmentType,
        city: data.city,
        bankName: user?.salaryBank || undefined,
        purpose: data.referralCode ? `Referred By: ${data.referralCode}` : undefined,
      });
      onApplyAndClose(newApp);
    } catch (err: any) {
      Alert.alert('Submission Failed', err?.message || 'Could not submit loan application.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <View style={styles.card}>
      <Text style={styles.sectionTitle}>Basic Details</Text>
      <Text style={styles.sectionSub}>
        Complete your basic details to continue KYC or apply immediately.
      </Text>

      {/* 1. FULL NAME (EDITABLE) */}
      <View style={styles.fieldGroup}>
        <Text style={styles.label}>1. Full Name *</Text>
        <View style={styles.inputBox}>
          <Ionicons name="person-outline" size={16} color={colors.primary} style={styles.icon} />
          <TextInput
            style={[styles.input, getChangedBorderStyle(fullName, user?.name && user.name !== 'Valued Customer' ? user.name : '')]}
            value={fullName}
            onChangeText={setFullName}
            placeholder="Enter your full name"
            placeholderTextColor="#94a3b8"
          />
        </View>
      </View>

      {/* 2. MOBILE NUMBER (VERIFIED) */}
      <View style={styles.fieldGroup}>
        <View style={styles.labelRow}>
          <Text style={styles.label}>2. Mobile Number *</Text>
          <View style={styles.verifiedBadge}>
            <Ionicons name="checkmark-circle" size={12} color="#16a34a" />
            <Text style={styles.verifiedText}>Verified</Text>
          </View>
        </View>
        <View style={[styles.inputBox, styles.readOnlyBox]}>
          <Ionicons name="call-outline" size={16} color="#16a34a" style={styles.icon} />
          <Text style={styles.readOnlyText}>+91 {mobile}</Text>
        </View>
      </View>

      {/* 3. EMAIL ID (REQUIRED) */}
      <View style={styles.fieldGroup}>
        <Text style={styles.label}>3. Email ID *</Text>
        <View style={styles.inputBox}>
          <Ionicons name="mail-outline" size={16} color={colors.primary} style={styles.icon} />
          <TextInput
            style={styles.input}
            value={email}
            onChangeText={setEmail}
            placeholder="name@example.com"
            placeholderTextColor="#94a3b8"
            keyboardType="email-address"
            autoCapitalize="none"
          />
        </View>
      </View>

      {/* 4. SALARIED OR SELF EMPLOYED (DROP DOWN) */}
      <View style={styles.fieldGroup}>
        <Text style={styles.label}>4. Employment Type *</Text>
        <TouchableOpacity
          style={styles.inputBox}
          onPress={() => {
            Keyboard.dismiss();
            setShowEmpDropdown((p) => !p);
            setShowCityDropdown(false);
            setShowLoanTypeDropdown(false);
          }}
          activeOpacity={0.75}
        >
          <Ionicons name="briefcase-outline" size={16} color={colors.primary} style={styles.icon} />
          <Text style={styles.input}>{employmentType}</Text>
          <Ionicons name={showEmpDropdown ? 'chevron-up' : 'chevron-down'} size={16} color={colors.primary} />
        </TouchableOpacity>
        {showEmpDropdown && (
          <View style={styles.dropdownCard}>
            {EMPLOYMENT_OPTIONS.map((opt) => (
              <TouchableOpacity
                key={opt}
                style={styles.dropdownOption}
                onPress={() => {
                  setEmploymentType(opt);
                  setShowEmpDropdown(false);
                }}
              >
                <Text style={styles.dropdownText}>{opt}</Text>
                {employmentType === opt && <Ionicons name="checkmark-circle" size={16} color="#16a34a" />}
              </TouchableOpacity>
            ))}
          </View>
        )}
      </View>

      {/* 5. STATE & CITY / DISTRICT (ALL INDIA) */}
      {!hideState && (
      <View style={styles.fieldGroup}>
        <Text style={styles.label}>5. State (India) *</Text>
        <TouchableOpacity
          style={styles.inputBox}
          onPress={() => {
            Keyboard.dismiss();
            setShowStateDropdown((p) => !p);
            setShowCityDropdown(false);
            setShowEmpDropdown(false);
            setShowLoanTypeDropdown(false);
          }}
          activeOpacity={0.75}
        >
          <Ionicons name="map-outline" size={16} color={colors.primary} style={styles.icon} />
          <Text style={[styles.input, !selectedState && { color: '#94a3b8' }]}>
            {selectedState || 'Select your State'}
          </Text>
          <Ionicons name={showStateDropdown ? 'chevron-up' : 'chevron-down'} size={16} color={colors.primary} />
        </TouchableOpacity>
        {showStateDropdown && (
          <View style={styles.dropdownCard}>
            <ScrollView style={{ maxHeight: 160 }} nestedScrollEnabled>
              {cityLocationService.getStates().map((st, idx) => (
                <TouchableOpacity
                  key={`step1-state-${st}-${idx}`}
                  style={styles.dropdownOption}
                  onPress={() => {
                    setSelectedState(st);
                    setShowStateDropdown(false);
                    setCity('');
                    setShowCityDropdown(true);
                  }}
                >
                  <Text style={styles.dropdownText}>{st}</Text>
                  {selectedState === st && <Ionicons name="checkmark-circle" size={16} color="#16a34a" />}
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        )}
      </View>
      )}

      <View style={styles.fieldGroup}>
        <Text style={styles.label}>City / District *</Text>
        {hideState ? (
          <CityAutocompleteInput
            value={city}
            onChangeText={setCity}
            placeholder="Type city / district name"
          />
        ) : (
        <View style={styles.inputBox}>
          <Ionicons name="location-outline" size={16} color={colors.primary} style={styles.icon} />
          <TextInput
            style={styles.input}
            value={city}
            onChangeText={(t) => {
              setCity(t);
              setShowCityDropdown(true);
            }}
            placeholder={selectedState ? `Select district in ${selectedState}` : 'Select State first or search city'}
            placeholderTextColor="#94a3b8"
          />
          <TouchableOpacity
            onPress={() => {
              Keyboard.dismiss();
              setShowCityDropdown((p) => !p);
              setShowStateDropdown(false);
              setShowEmpDropdown(false);
              setShowLoanTypeDropdown(false);
            }}
          >
            <Ionicons name={showCityDropdown ? 'chevron-up' : 'chevron-down'} size={16} color={colors.primary} />
          </TouchableOpacity>
        </View>
        )}
        {showCityDropdown && citySuggestions.length > 0 && (
          <View style={styles.dropdownCard}>
            <ScrollView style={{ maxHeight: 160 }} nestedScrollEnabled>
              {citySuggestions.map((item, idx) => (
                <TouchableOpacity
                  key={`${item.city}-${idx}`}
                  style={styles.dropdownOption}
                  onPress={() => {
                    setCity(item.city);
                    setShowCityDropdown(false);
                    Keyboard.dismiss();
                  }}
                >
                  <Text style={styles.dropdownText}>{item.city}</Text>
                  <Text style={styles.dropdownSub}>{item.state}</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        )}
      </View>

      {!hideLoanFields && (
        <>
          {/* 6. LOAN TYPE REQUIRED (READ-ONLY) */}
          <View style={styles.fieldGroup}>
            <Text style={styles.label}>6. Loan Type Required</Text>
            <View style={[styles.inputBox, styles.readOnlyBox]}>
              <Ionicons name="cash-outline" size={16} color={colors.primary} style={styles.icon} />
              <Text style={styles.readOnlyText}>{loanTypeName}</Text>
            </View>
          </View>

          {/* 7. LOAN AMOUNT REQUIRED */}
          <View style={styles.fieldGroup}>
            <Text style={styles.label}>7. Loan Amount Required (₹) *</Text>
            <View style={styles.inputBox}>
              <Text style={styles.currency}>₹</Text>
              <TextInput
                style={[styles.input, loanAmount.trim() ? { borderColor: '#f59e0b', borderWidth: 1.5 } : undefined]}
                value={loanAmount}
                onChangeText={(t) => setLoanAmount(t.replace(/\D/g, ''))}
                placeholder="e.g. 500000"
                placeholderTextColor="#94a3b8"
                keyboardType="numeric"
              />
            </View>
          </View>
        </>
      )}

      {/* 8. REFERRAL CODE */}
      <View style={styles.fieldGroup}>
        <View style={styles.labelRow}>
          <Text style={styles.label}>8. Referral Code (10-Digit Mobile)</Text>
          <Text style={styles.optionalTag}>Optional</Text>
        </View>
        <View style={styles.inputBox}>
          <Ionicons name="gift-outline" size={16} color={colors.primary} style={styles.icon} />
          <TextInput
            style={[styles.input, referralCode.trim() ? { borderColor: '#f59e0b', borderWidth: 1.5 } : undefined]}
            value={referralCode}
            onChangeText={(t) => setReferralCode(t.replace(/\D/g, '').slice(0, 10))}
            placeholder="10-digit mobile of referrer"
            placeholderTextColor="#94a3b8"
            keyboardType="numeric"
            maxLength={10}
          />
        </View>
      </View>

      {/* TWO ACTION BUTTONS */}
      <View style={styles.buttonStack}>
        <TouchableOpacity
          style={styles.primaryBtn}
          onPress={handleSaveAndContinue}
          disabled={isSubmitting}
          activeOpacity={0.85}
        >
          <Text style={styles.primaryBtnText}>SAVE & COMPLETE KYC</Text>
          <Ionicons name="arrow-forward" size={16} color="#ffffff" />
        </TouchableOpacity>

        {!hideApplyAndClose && (
          <TouchableOpacity
            style={styles.secondaryBtn}
            onPress={handleApplyAndClose}
            disabled={isSubmitting}
            activeOpacity={0.85}
          >
            {isSubmitting ? (
              <ActivityIndicator size="small" color="#075665" />
            ) : (
              <>
                <Ionicons name="checkmark-done-circle-outline" size={18} color="#075665" />
                <Text style={styles.secondaryBtnText}>APPLY LOAN & CLOSE</Text>
              </>
            )}
          </TouchableOpacity>
        )}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    marginBottom: 16,
  },
  sectionTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: '#0b2027',
    marginBottom: 4,
  },
  sectionSub: {
    fontSize: 12.5,
    color: '#526671',
    marginBottom: 16,
  },
  fieldGroup: {
    marginBottom: 14,
  },
  labelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  label: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#1e293b',
    marginBottom: 6,
  },
  optionalTag: {
    fontSize: 11,
    color: '#64748b',
    fontWeight: '600',
  },
  verifiedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#dcfce7',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 10,
  },
  verifiedText: {
    fontSize: 10.5,
    fontWeight: '700',
    color: '#15803d',
  },
  inputBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 10,
    paddingHorizontal: 12,
    height: 46,
  },
  readOnlyBox: {
    backgroundColor: '#f1f5f9',
    borderColor: '#e2e8f0',
  },
  readOnlyText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0f172a',
  },
  icon: {
    marginRight: 8,
  },
  currency: {
    fontSize: 15,
    fontWeight: '800',
    color: '#075665',
    marginRight: 6,
  },
  input: {
    flex: 1,
    fontSize: 14,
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
    elevation: 4,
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
    fontSize: 13.5,
    fontWeight: '600',
    color: '#0f172a',
    textTransform: 'uppercase',
  },
  dropdownSub: {
    fontSize: 11.5,
    color: '#64748b',
  },
  buttonStack: {
    marginTop: 10,
    gap: 10,
  },
  primaryBtn: {
    backgroundColor: '#ffd700',
    borderRadius: 25,
    minHeight: 50,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  primaryBtnText: {
    color: '#000000',
    fontSize: 14,
    fontWeight: '800',
    letterSpacing: 0.4,
  },
  secondaryBtn: {
    backgroundColor: '#e6f6fc',
    borderWidth: 1.5,
    borderColor: '#075665',
    borderRadius: 12,
    paddingVertical: 13,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  secondaryBtnText: {
    color: '#075665',
    fontSize: 14,
    fontWeight: '800',
    letterSpacing: 0.4,
  },
});
