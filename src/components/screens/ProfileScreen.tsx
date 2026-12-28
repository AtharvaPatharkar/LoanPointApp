import React, { useState, useEffect, useRef } from 'react';
import {
  StyleSheet,
  Dimensions,
  Image,
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  Switch,
  Modal,
  ActivityIndicator,
  Alert,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  Animated,
  Easing,
} from 'react-native';
import { Ionicons, FontAwesome5, MaterialCommunityIcons } from '@expo/vector-icons';
import { UserProfile, NotificationPreferences } from '../../types';
import { notificationService } from '../../services/notificationService';
import { authService } from '../../services/authService';
import { dbSyncService } from '../../services/dbSyncService';
import { cityLocationService } from '../../services/cityLocationService';
import { ProfileKycStepsContent, ProfileKycFormData } from '../common/ProfileKycStepsContent';
import { CityAutocompleteInput } from '../common/CityAutocompleteInput';
import { LoanDocItemRow } from '../common/LoanDocItemRow';
import { OtherDocumentUploadCard } from '../common/OtherDocumentUploadCard';
import { DocumentViewPreviewModal } from '../common/DocumentViewPreviewModal';
import { UppercaseTextInput as TextInput } from '../common/UppercaseTextInput';
import { LoanStep1BasicDetails, LoanStep1Data } from '../common/LoanStep1BasicDetails';
import { COMPANY_INFO } from '../../data/mockData';
import { colors } from '../../theme/colors';
import {
  validatePAN,
  validateAadhaar,
  validateMonthlyIncome,
  validateEmail,
  getEmailDomainSuggestions,
} from '../../utils/calculator';

interface ProfileScreenProps {
  user: UserProfile | null;
  onUpdateUser?: (updated: UserProfile) => void;
  currentLanguage?: 'en' | 'mr' | 'hi';
  onLanguageChange?: (lang: 'en' | 'mr' | 'hi') => void;
  onLogout: () => void;
  onNavigate: (screen: string) => void;
  onResetDemoData?: () => void;
}

const { width: SCREEN_WIDTH } = Dimensions.get('window');

export const ProfileScreen: React.FC<ProfileScreenProps> = ({
  user,
  onUpdateUser,
  onLogout,
  onNavigate,
  onResetDemoData,
}) => {
  const [prefs, setPrefs] = useState<NotificationPreferences>(notificationService.getPreferences());
  const [activeModal, setActiveModal] = useState<'privacy' | 'terms' | 'consent' | null>(null);

  // Edit Profile Modal State
  const [isEditModalOpen, setIsEditModalOpen] = useState<boolean>(false);
  const [profileStep, setProfileStep] = useState<number>(1); // Steps 1-8

  useEffect(() => {
    if (!isEditModalOpen || !user?.mobile || !onUpdateUser) return;
    let cancelled = false;
    dbSyncService
      .getKycStep(profileStep)
      .then((stepData) => {
        if (!cancelled && stepData && Object.keys(stepData).length > 0) {
          if (profileStep === 5) {
            if (stepData.salaryBank !== undefined) setBankNameInput(stepData.salaryBank || '');
            if (stepData.bankBranchName !== undefined) setBankBranchInput(stepData.bankBranchName || '');
            if (stepData.bankAccountNumber !== undefined) setBankAccountNoInput(stepData.bankAccountNumber || '');
            if (stepData.bankAccountType !== undefined) setBankAccountTypeInput(stepData.bankAccountType || 'SAVINGS ACCOUNT');
            if (stepData.bankAccountSince !== undefined) setBankAccountSinceInput(stepData.bankAccountSince || '');
          } else if (profileStep === 6) {
            if (stepData.ref1Name !== undefined) setRef1Name(stepData.ref1Name || '');
            if (stepData.ref1Mobile !== undefined) setRef1Mobile(stepData.ref1Mobile || '');
            if (stepData.ref1Relation !== undefined) setRef1Relation(stepData.ref1Relation || '');
            if (stepData.ref1Designation !== undefined) setRef1Designation(stepData.ref1Designation || '');
            if (stepData.ref1City !== undefined) setRef1City(stepData.ref1City || '');
            if (stepData.ref2Name !== undefined) setRef2Name(stepData.ref2Name || '');
            if (stepData.ref2Mobile !== undefined) setRef2Mobile(stepData.ref2Mobile || '');
            if (stepData.ref2Relation !== undefined) setRef2Relation(stepData.ref2Relation || '');
            if (stepData.ref2Designation !== undefined) setRef2Designation(stepData.ref2Designation || '');
            if (stepData.ref2City !== undefined) setRef2City(stepData.ref2City || '');
          }
          onUpdateUser({ ...user, ...stepData } as UserProfile);
        }
      })
      .catch(() => {
        // fallback to existing user state if step fetch fails
      });
    return () => {
      cancelled = true;
    };
  }, [isEditModalOpen, profileStep]);
  const [bankNameInput, setBankNameInput] = useState<string>(user?.salaryBank || '');
  const [bankBranchInput, setBankBranchInput] = useState<string>('');
  const [bankAccountNoInput, setBankAccountNoInput] = useState<string>('');
  const [bankAccountTypeInput, setBankAccountTypeInput] = useState<string>('SAVINGS ACCOUNT');
  const [bankAccountSinceInput, setBankAccountSinceInput] = useState<string>('');
  const [previewDoc, setPreviewDoc] = useState<any | null>(null);
  const [openProfileBankDropdown, setOpenProfileBankDropdown] = useState<boolean>(false);
  const [openProfileAccTypeDropdown, setOpenProfileAccTypeDropdown] = useState<boolean>(false);
  const [ref1Name, setRef1Name] = useState<string>(user?.ref1Name || '');
  const [ref1Mobile, setRef1Mobile] = useState<string>(user?.ref1Mobile || '');
  const [ref1Relation, setRef1Relation] = useState<string>(user?.ref1Relation || '');
  const [ref1Designation, setRef1Designation] = useState<string>(user?.ref1Designation || '');
  const [ref1City, setRef1City] = useState<string>(user?.ref1City || '');
  const [ref2Name, setRef2Name] = useState<string>(user?.ref2Name || '');
  const [ref2Mobile, setRef2Mobile] = useState<string>(user?.ref2Mobile || '');
  const [ref2Relation, setRef2Relation] = useState<string>(user?.ref2Relation || '');
  const [ref2Designation, setRef2Designation] = useState<string>(user?.ref2Designation || '');
  const [ref2City, setRef2City] = useState<string>(user?.ref2City || '');
  const [openRefRelationIdx, setOpenRefRelationIdx] = useState<1 | 2 | null>(null);
  const [refRelationSearch, setRefRelationSearch] = useState<string>('');
  const [hasExistingLoan, setHasExistingLoan] = useState<'NO' | 'YES'>(
    user?.hasExistingLoan === 'YES' ? 'YES' : 'NO'
  );
  const [existingLoans, setExistingLoans] = useState<
    Array<{ bankNbfc: string; loanAmount: string; emi: string; currentBalance: string }>
  >(
    Array.isArray(user?.existingLoans) && user.existingLoans.length > 0
      ? user.existingLoans.map((l) => ({
        bankNbfc: l.bankNbfc || '',
        loanAmount: l.loanAmount || '',
        emi: l.emi || '',
        currentBalance: l.currentBalance || '',
      }))
      : [{ bankNbfc: '', loanAmount: '', emi: '', currentBalance: '' }]
  );
  const [openExistingBankIdx, setOpenExistingBankIdx] = useState<number | null>(null);

  useEffect(() => {
    if (!user) return;
    setHasExistingLoan(user.hasExistingLoan === 'YES' ? 'YES' : 'NO');
    if (Array.isArray(user.existingLoans) && user.existingLoans.length > 0) {
      setExistingLoans(
        user.existingLoans.map((l) => ({
          bankNbfc: l.bankNbfc || '',
          loanAmount: l.loanAmount || '',
          emi: l.emi || '',
          currentBalance: l.currentBalance || '',
        }))
      );
    }
  }, [user?.id, user?.hasExistingLoan, user?.existingLoans]);
  const [editEmail, setEditEmail] = useState<string>(user?.email || '');
  const [editCity, setEditCity] = useState<string>(user?.city || '');
  const [editEmploymentType, setEditEmploymentType] = useState<
    'Salaried' | 'Self Employed' | 'Business Owner' | 'Agriculturist' | 'Others'
  >(user?.employmentType || 'Salaried');
  const [editMonthlyIncome, setEditMonthlyIncome] = useState<string>(
    user?.monthlyIncome && user.monthlyIncome > 0 ? user.monthlyIncome.toString() : ''
  );
  const [editPanNumber, setEditPanNumber] = useState<string>(user?.panNumber || '');
  const [editAadhaarNumber, setEditAadhaarNumber] = useState<string>(
    user?.aadhaarNumber && user.aadhaarNumber.length === 12 ? user.aadhaarNumber : ''
  );

  // Keep local fields in sync with user prop updates
  useEffect(() => {
    setEditEmail(user?.email || '');
    setEditCity(user?.city || '');
    setEditEmploymentType(user?.employmentType || 'Salaried');
    setEditMonthlyIncome(user?.monthlyIncome && user.monthlyIncome > 0 ? user.monthlyIncome.toString() : '');
    setEditPanNumber(user?.panNumber || '');
    // If user's stored aadhaar was masked or only 4 digits, do not put masked text in the input
    if (user?.aadhaarNumber && user.aadhaarNumber.length === 12 && /^\d{12}$/.test(user.aadhaarNumber)) {
      setEditAadhaarNumber(user.aadhaarNumber);
    } else {
      setEditAadhaarNumber('');
    }
  }, [user]);

  // Fetch freshest user data from Neon DB when Profile screen loads
  useEffect(() => {
    if (user?.mobile && onUpdateUser) {
      dbSyncService.getUserByMobile(user.mobile).then((freshUser) => {
        if (freshUser) {
          onUpdateUser(freshUser);
        }
      }).catch((e) => {
        console.warn('Failed to load fresh user from DB:', e);
      });
    }
  }, [user?.mobile]);

  // Dropdowns & Autocomplete within Edit Modal
  const [showEmploymentDropdown, setShowEmploymentDropdown] = useState<boolean>(false);
  const [selectedState, setSelectedState] = useState<string>('');
  const [showStatePicker, setShowStatePicker] = useState<boolean>(false);
  const [showCityPicker, setShowCityPicker] = useState<boolean>(false);
  const [isCitySelected, setIsCitySelected] = useState<boolean>(false);
  const [googleCitySuggestions, setGoogleCitySuggestions] = useState<{ city: string; state: string }[]>([]);
  const [editSuccessMessage, setEditSuccessMessage] = useState<string | null>(null);
  const [editErrorMessage, setEditErrorMessage] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState<boolean>(false);

  // Load All-India States & Districts dataset on mount
  useEffect(() => {
    cityLocationService.fetchCitiesData().catch(() => { });
  }, []);

  // Fetch live Google Places suggestions when typing city/district
  useEffect(() => {
    let active = true;
    const query = editCity.trim();
    if (query.length < 3 || isCitySelected) {
      setGoogleCitySuggestions([]);
      return;
    }
    const searchStr = selectedState ? `${query}, ${selectedState}` : query;
    cityLocationService.fetchGoogleCitySuggestions(searchStr, 5).then((res) => {
      if (active) setGoogleCitySuggestions(res || []);
    }).catch(() => { });
    return () => {
      active = false;
    };
  }, [editCity, selectedState, isCitySelected]);

  // Validation Checks for Edit Profile
  const isCityWrong = editCity.trim().length >= 3 && cityLocationService.isWrongCity(editCity);

  const isEmailEntered = editEmail.trim().length > 0;
  const isEmailValid = !isEmailEntered || validateEmail(editEmail);
  const emailDomainSuggestions = isEmailEntered ? getEmailDomainSuggestions(editEmail) : [];

  const incomeValidation = validateMonthlyIncome(editMonthlyIncome);
  const isIncomeValid = incomeValidation.isValid;

  const isPanEntered = editPanNumber.trim().length > 0;
  const isPanValid = !isPanEntered || validatePAN(editPanNumber);

  const isAadhaarEntered = editAadhaarNumber.replace(/[\s-]/g, '').length > 0;
  const aadhaarValidation = validateAadhaar(editAadhaarNumber);
  const isAadhaarValid = aadhaarValidation.isValid;

  const openEditModal = (targetStep = 1) => {
    setEditEmail(user?.email || '');
    setEditCity(user?.city || '');
    setEditEmploymentType(user?.employmentType || 'Salaried');
    setEditMonthlyIncome(user?.monthlyIncome && user.monthlyIncome > 0 ? user.monthlyIncome.toString() : '');
    setEditPanNumber(user?.panNumber || '');
    if (user?.aadhaarNumber && user.aadhaarNumber.length === 12 && /^\d{12}$/.test(user.aadhaarNumber)) {
      setEditAadhaarNumber(user.aadhaarNumber);
    } else {
      setEditAadhaarNumber('');
    }
    setEditSuccessMessage(null);
    setEditErrorMessage(null);
    setShowEmploymentDropdown(false);
    setShowCityPicker(false);
    setIsCitySelected(false);
    setProfileStep(1);
    setIsEditModalOpen(true);
  };

  const handleNextStep = () => {
    setEditErrorMessage(null);

    if (profileStep === 1) {
      if (isEmailEntered && !isEmailValid) {
        setEditErrorMessage('Please enter a valid email address (e.g. name@domain.com)');
        return;
      }
      if (isCityWrong) {
        setEditErrorMessage(`"${editCity.trim()}" is not a recognized Indian city/district.`);
        return;
      }
      setProfileStep(2);
      return;
    }

    if (profileStep === 2) {
      if (!isIncomeValid) {
        setEditErrorMessage(incomeValidation.error || 'Please enter a valid monthly net income');
        return;
      }
      setProfileStep(3);
      return;
    }
  };

  const handlePrevStep = () => {
    setEditErrorMessage(null);
    if (profileStep > 1) {
      setProfileStep(profileStep - 1);
    }
  };

  const handleSaveProfile = async () => {
    setEditErrorMessage(null);
    if (isEmailEntered && !isEmailValid) {
      setEditErrorMessage('Please enter a valid email address (e.g. name@domain.com)');
      return;
    }
    if (!isIncomeValid) {
      setEditErrorMessage(incomeValidation.error || 'Please enter a valid monthly net income');
      return;
    }
    if (isPanEntered && !isPanValid) {
      setEditErrorMessage('Please enter a valid 10-character PAN format (e.g. ABCDE1234F)');
      return;
    }
    if (!isAadhaarEntered) {
      setEditErrorMessage('Please enter your 12-digit Aadhaar number');
      return;
    }
    if (!isAadhaarValid) {
      setEditErrorMessage(aadhaarValidation.error || 'Please enter a valid 12-digit Aadhaar number');
      return;
    }
    if (isCityWrong) {
      setEditErrorMessage(`"${editCity.trim()}" is not a recognized Indian city/district.`);
      return;
    }

    setIsSaving(true);
    try {
      const cleanAadhaar = editAadhaarNumber.replace(/\D/g, '');
      const updatedUser = await authService.updateProfile({
        email: editEmail.trim() || undefined,
        city: editCity.trim(),
        state: selectedState.trim() || user?.state || undefined,
        employmentType: editEmploymentType,
        monthlyIncome: incomeValidation.value || (user?.monthlyIncome || 0),
        panNumber: editPanNumber.trim().toUpperCase() || undefined,
        aadhaarNumber: cleanAadhaar || undefined,
        documents: (user?.documents && user.documents.length > 0) ? user.documents : undefined,
      });

      if (onUpdateUser) {
        onUpdateUser(updatedUser);
      }
      setEditSuccessMessage('Profile details updated successfully!');
      setTimeout(() => {
        setIsEditModalOpen(false);
        setEditSuccessMessage(null);
      }, 1200);
    } catch (err: unknown) {
      setEditErrorMessage(err instanceof Error ? err.message : 'Failed to update profile');
    } finally {
      setIsSaving(false);
    }
  };


  const toggleChannel = (channel: keyof NotificationPreferences['channels']) => {
    const updated = notificationService.updatePreferences({
      channels: {
        ...prefs.channels,
        [channel]: !prefs.channels[channel],
      },
    });
    setPrefs(updated);
  };

  const toggleReminder = (reminder: keyof NotificationPreferences['reminders']) => {
    const updated = notificationService.updatePreferences({
      reminders: {
        ...prefs.reminders,
        [reminder]: !prefs.reminders[reminder],
      },
    });
    setPrefs(updated);
  };

  // Micro-animations for Profile:
  // Interactive Chevron micro-slide on touchable rows
  const chevronSlideAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    // Chevron Arrow forward micro bounce
    const chevronLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(chevronSlideAnim, {
          toValue: 3.5,
          duration: 850,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: true,
        }),
        Animated.timing(chevronSlideAnim, {
          toValue: 0,
          duration: 850,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: true,
        }),
      ])
    );

    chevronLoop.start();

    return () => {
      chevronLoop.stop();
    };
  }, [chevronSlideAnim]);

  return (
    <ScrollView contentContainerStyle={styles.container} showsVerticalScrollIndicator={false}>
      {/* Top Banner: Your Profile & Account from assets/profile */}
      <View style={styles.profileBannerContainer}>
        <Image
          source={require('../../../assets/profile/profile-banner.png')}
          style={styles.profileBannerImage}
          resizeMode="contain"
        />
      </View>
      {/* 1B. Profile Completion Stepper / Progress Tracker Widget */}
      {(() => {
        const hasCity = !!user?.city && user.city.length > 1;
        const hasIncome = (user?.monthlyIncome || 0) > 0;
        const hasPan = !!user?.panNumber && user.panNumber.length === 10;
        const hasAadhaar = !!user?.aadhaarNumber && user.aadhaarNumber.length >= 4;
        const completedCount = [hasCity, hasIncome, hasPan, hasAadhaar].filter(Boolean).length;
        const completionPercent = Math.round((completedCount / 4) * 100);

        return (
          <View style={styles.stepperCard}>
            <View style={styles.stepperHeader}>
              <View style={styles.stepperHeaderLeft}>
                <View style={styles.stepperProgressBadge}>
                  <Text style={styles.stepperBadgeText}>PROFILE STRENGTH</Text>
                </View>
                <Text style={styles.stepperTitle}>{completionPercent}% Completed</Text>
              </View>
              <TouchableOpacity
                style={styles.stepStartBtn}
                onPress={() => openEditModal(!hasCity ? 1 : !hasIncome ? 2 : 3)}
                activeOpacity={0.85}
              >
                <Text style={styles.stepStartBtnText}>
                  {completionPercent === 100 ? 'View Details' : 'Complete Next Step'}
                </Text>
                <Ionicons name="arrow-forward" size={13} color="#ffffff" />
              </TouchableOpacity>
            </View>

            {/* Visual Progress Bar */}
            <View style={styles.stepperProgressBarBg}>
              <View style={[styles.stepperProgressBarFill, { width: `${Math.max(10, completionPercent)}%` }]} />
            </View>

            {/* 3 Step Milestone Pills */}
            <View style={styles.stepperMilestonesRow}>
              {/* Step 1 Pill */}
              <TouchableOpacity
                style={[styles.stepMilestonePill, hasCity && styles.stepMilestonePillDone]}
                onPress={() => openEditModal(1)}
                activeOpacity={0.8}
              >
                <View style={[styles.stepMilestoneCircle, hasCity && styles.stepMilestoneCircleDone]}>
                  {hasCity ? (
                    <Ionicons name="checkmark" size={12} color="#ffffff" />
                  ) : (
                    <Text style={styles.stepMilestoneNumber}>1</Text>
                  )}
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.stepMilestoneTitle, hasCity && styles.stepMilestoneTitleDone]}>
                    Contact & City
                  </Text>
                  <Text style={styles.stepMilestoneSub}>
                    {hasCity ? user?.city : 'Add City'}
                  </Text>
                </View>
              </TouchableOpacity>

              {/* Step 2 Pill */}
              <TouchableOpacity
                style={[styles.stepMilestonePill, hasIncome && styles.stepMilestonePillDone]}
                onPress={() => openEditModal(2)}
                activeOpacity={0.8}
              >
                <View style={[styles.stepMilestoneCircle, hasIncome && styles.stepMilestoneCircleDone]}>
                  {hasIncome ? (
                    <Ionicons name="checkmark" size={12} color="#ffffff" />
                  ) : (
                    <Text style={styles.stepMilestoneNumber}>2</Text>
                  )}
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.stepMilestoneTitle, hasIncome && styles.stepMilestoneTitleDone]}>
                    Income & Work
                  </Text>
                  <Text style={styles.stepMilestoneSub}>
                    {hasIncome ? `₹${(user?.monthlyIncome || 0).toLocaleString('en-IN')}` : 'Add Salary'}
                  </Text>
                </View>
              </TouchableOpacity>

              {/* Step 3 Pill */}
              <TouchableOpacity
                style={[styles.stepMilestonePill, hasPan && styles.stepMilestonePillDone]}
                onPress={() => openEditModal(3)}
                activeOpacity={0.8}
              >
                <View style={[styles.stepMilestoneCircle, hasPan && styles.stepMilestoneCircleDone]}>
                  {hasPan ? (
                    <Ionicons name="checkmark" size={12} color="#ffffff" />
                  ) : (
                    <Text style={styles.stepMilestoneNumber}>3</Text>
                  )}
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.stepMilestoneTitle, hasPan && styles.stepMilestoneTitleDone]}>
                    KYC & Identity
                  </Text>
                  <Text style={styles.stepMilestoneSub}>
                    {hasPan ? 'PAN Verified' : 'Add PAN'}
                  </Text>
                </View>
              </TouchableOpacity>
            </View>
          </View>
        );
      })()}

      {/* 2. Registration & Account Information Card */}
      <View style={styles.section}>
        <View style={styles.sectionHeaderRow}>
          <View style={styles.sectionHeaderLeft}>
            <View style={styles.tileIcon3D}>
              <View style={styles.tileSheenHighlight} />
              <Ionicons name="card" size={14} color="#008ecc" />
            </View>
            <Text style={styles.sectionTitle}>Registration Information</Text>
          </View>
          <TouchableOpacity onPress={() => openEditModal(1)} activeOpacity={0.7}>
            <Text style={styles.changeActionLink}>Change Details</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.regInfoCard}>
          {/* Full Legal Name */}
          <View style={styles.regInfoRow}>
            <View style={styles.regInfoLeft}>
              <View style={[styles.fieldIcon3D, { backgroundColor: '#e0f2fe', borderColor: '#bae6fd' }]}>
                <View style={styles.fieldSheen} />
                <Ionicons name="person" size={13} color="#0284c7" />
              </View>
              <Text style={styles.regInfoLabel}>Full Legal Name</Text>
            </View>
            <View style={styles.regInfoRight}>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ maxWidth: 150 }}>
                <Text style={styles.regInfoValue}>{user?.name && user.name !== 'Valued Customer' ? user.name : 'Not provided'}</Text>
              </ScrollView>
              <View style={styles.lockedBadge}>
                <Ionicons name="lock-closed" size={10} color="#059669" />
                <Text style={styles.lockedBadgeText}>Verified</Text>
              </View>
            </View>
          </View>

          {/* Registered Mobile Number (Locked / Read-Only) */}
          <View style={styles.regInfoRow}>
            <View style={styles.regInfoLeft}>
              <View style={[styles.fieldIcon3D, { backgroundColor: '#dcfce7', borderColor: '#bbf7d0' }]}>
                <View style={styles.fieldSheen} />
                <Ionicons name="logo-whatsapp" size={14} color="#16a34a" />
              </View>
              <Text style={styles.regInfoLabel}>WhatsApp Mobile</Text>
            </View>
            <View style={styles.regInfoRight}>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ maxWidth: 150 }}>
                <Text style={styles.regInfoValue}>{user?.mobile || 'Not provided'}</Text>
              </ScrollView>
              <View style={styles.lockedBadge}>
                <Ionicons name="lock-closed" size={10} color="#059669" />
                <Text style={styles.lockedBadgeText}>Verified</Text>
              </View>
            </View>
          </View>

          {/* Email Address (Editable) */}
          <View style={styles.regInfoRow}>
            <View style={styles.regInfoLeft}>
              <View style={[styles.fieldIcon3D, { backgroundColor: '#fee2e2', borderColor: '#fecaca' }]}>
                <View style={styles.fieldSheen} />
                <Ionicons name="mail" size={13} color="#ee1c25" />
              </View>
              <Text style={styles.regInfoLabel}>Email Address</Text>
            </View>
            <View style={styles.regInfoRight}>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ maxWidth: 170 }}>
                <Text style={styles.regInfoValue}>
                  {user?.email || 'Not specified'}
                </Text>
              </ScrollView>
              <Ionicons name="pencil" size={12} color="#94a3b8" />
            </View>
          </View>

          {/* City & District (Editable) */}
          <View style={styles.regInfoRow}>
            <View style={styles.regInfoLeft}>
              <View style={[styles.fieldIcon3D, { backgroundColor: '#fef3c7', borderColor: '#fde68a' }]}>
                <View style={styles.fieldSheen} />
                <Ionicons name="location" size={13} color="#d97706" />
              </View>
              <Text style={styles.regInfoLabel}>City / District</Text>
            </View>
            <View style={styles.regInfoRight}>
              <Text style={[styles.regInfoValue, { fontWeight: '700', color: '#0f172a' }]}>
                {user?.city || 'Not specified'}
              </Text>
              <Ionicons name="pencil" size={12} color="#94a3b8" />
            </View>
          </View>

          {/* Employment Type (Editable) */}
          <View style={styles.regInfoRow}>
            <View style={styles.regInfoLeft}>
              <View style={[styles.fieldIcon3D, { backgroundColor: '#e0e7ff', borderColor: '#c7d2fe' }]}>
                <View style={styles.fieldSheen} />
                <Ionicons name="briefcase" size={13} color="#2d3091" />
              </View>
              <Text style={styles.regInfoLabel}>Employment Type</Text>
            </View>
            <View style={styles.regInfoRight}>
              <Text style={[styles.regInfoValue, { fontWeight: '700', color: '#0f172a' }]}>
                {user?.employmentType || 'Salaried'}
              </Text>
              <Ionicons name="pencil" size={12} color="#94a3b8" />
            </View>
          </View>

          {/* Monthly Income (Editable) */}
          <View style={styles.regInfoRow}>
            <View style={styles.regInfoLeft}>
              <View style={[styles.fieldIcon3D, { backgroundColor: '#dcfce7', borderColor: '#bbf7d0' }]}>
                <View style={styles.fieldSheen} />
                <Ionicons name="cash" size={13} color="#16a34a" />
              </View>
              <Text style={styles.regInfoLabel}>Monthly Net Income</Text>
            </View>
            <View style={styles.regInfoRight}>
              <Text style={[styles.regInfoValue, { fontWeight: '800', color: user?.monthlyIncome && user.monthlyIncome > 0 ? '#16a34a' : '#94a3b8' }]}>
                {user?.monthlyIncome && user.monthlyIncome > 0 ? `₹${user.monthlyIncome.toLocaleString('en-IN')}` : 'Not provided'}
              </Text>
              <Ionicons name="pencil" size={12} color="#94a3b8" />
            </View>
          </View>

          {/* PAN Card */}
          <View style={styles.regInfoRow}>
            <View style={styles.regInfoLeft}>
              <View style={[styles.fieldIcon3D, { backgroundColor: '#e0e7ff', borderColor: '#c7d2fe' }]}>
                <View style={styles.fieldSheen} />
                <FontAwesome5 name="id-card" size={11} color="#4f46e5" />
              </View>
              <Text style={styles.regInfoLabel}>PAN Card Number</Text>
            </View>
            <View style={styles.regInfoRight}>
              <Text style={[styles.regInfoValue, { fontWeight: '700', color: '#0f172a' }]}>
                {user?.panNumber || 'Not provided'}
              </Text>
              <Ionicons name="pencil" size={12} color="#94a3b8" />
            </View>
          </View>

          {/* Aadhaar Number (Mandatory) */}
          <View style={styles.regInfoRow}>
            <View style={styles.regInfoLeft}>
              <View style={[styles.fieldIcon3D, { backgroundColor: '#e0f2fe', borderColor: '#bae6fd' }]}>
                <View style={styles.fieldSheen} />
                <Ionicons name="finger-print" size={13} color="#0284c7" />
              </View>
              <Text style={styles.regInfoLabel}>Aadhaar Number</Text>
            </View>
            <View style={styles.regInfoRight}>
              <Text style={[styles.regInfoValue, { fontWeight: '700', color: '#0f172a' }]}>
                {user?.aadhaarNumber
                  ? (user.aadhaarNumber.length === 12
                    ? `${user.aadhaarNumber.slice(0, 4)} ${user.aadhaarNumber.slice(4, 8)} ${user.aadhaarNumber.slice(8, 12)}`
                    : user.aadhaarNumber)
                  : 'Not provided'}
              </Text>
              <Ionicons name="pencil" size={12} color="#94a3b8" />
            </View>
          </View>

          {/* Customer ID & Referral */}
          <View style={[styles.regInfoRow, { borderBottomWidth: 0 }]}>
            <View style={styles.regInfoLeft}>
              <View style={[styles.fieldIcon3D, { backgroundColor: '#fef3c7', borderColor: '#fde68a' }]}>
                <View style={styles.fieldSheen} />
                <Ionicons name="shield-checkmark" size={13} color="#d97706" />
              </View>
              <Text style={styles.regInfoLabel}>Customer ID & Code</Text>
            </View>
            <View style={styles.regInfoRight}>
              <Text style={[styles.regInfoValue, { color: colors.primary, fontWeight: '800' }]}>
                {user?.mobile || user?.referralCode || 'Not Available'}
              </Text>
            </View>
          </View>
        </View>
      </View>


      {/* 3. Account & Documents Navigation */}
      <View style={styles.section}>
        <View style={styles.sectionHeaderRow}>
          <View style={styles.sectionHeaderLeft}>
            <View style={[styles.tileIcon3D, { backgroundColor: '#eff6ff', borderColor: '#bfdbfe' }]}>
              <View style={styles.tileSheenHighlight} />
              <Ionicons name="apps" size={14} color="#0284c7" />
            </View>
            <Text style={styles.sectionTitle}>Account & Services</Text>
          </View>
        </View>

        <View style={styles.menuCard}>
          <TouchableOpacity
            style={styles.menuRow}
            onPress={() => onNavigate('documents')}
            activeOpacity={0.7}
          >
            <View style={styles.menuLeft}>
              <View style={[styles.menuIconWrap, { backgroundColor: '#e0f2fe' }]}>
                <Ionicons name="folder-outline" size={17} color="#0284c7" />
              </View>
              <Text style={styles.menuLabel}>My KYC Documents & Vault</Text>
            </View>
            <Animated.View style={{ transform: [{ translateX: chevronSlideAnim }] }}>
              <Ionicons name="chevron-forward" size={16} color="#0284c7" />
            </Animated.View>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.menuRow}
            onPress={() => onNavigate('offers_referral')}
            activeOpacity={0.7}
          >
            <View style={styles.menuLeft}>
              <View style={[styles.menuIconWrap, { backgroundColor: '#fef3c7' }]}>
                <Ionicons name="gift-outline" size={17} color="#d97706" />
              </View>
              <Text style={styles.menuLabel}>Offers & Referral Rewards</Text>
            </View>
            <Animated.View style={{ transform: [{ translateX: chevronSlideAnim }] }}>
              <Ionicons name="chevron-forward" size={16} color="#d97706" />
            </Animated.View>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.menuRow}
            onPress={() => onNavigate('support')}
            activeOpacity={0.7}
          >
            <View style={styles.menuLeft}>
              <View style={[styles.menuIconWrap, { backgroundColor: '#dcfce7' }]}>
                <Ionicons name="help-circle-outline" size={17} color="#16a34a" />
              </View>
              <Text style={styles.menuLabel}>Help & Support Desk</Text>
            </View>
            <Animated.View style={{ transform: [{ translateX: chevronSlideAnim }] }}>
              <Ionicons name="chevron-forward" size={16} color="#16a34a" />
            </Animated.View>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.menuRow}
            onPress={() => onNavigate('rate_us')}
            activeOpacity={0.7}
          >
            <View style={styles.menuLeft}>
              <View style={[styles.menuIconWrap, { backgroundColor: '#f3e8ff' }]}>
                <Ionicons name="star-outline" size={17} color="#9333ea" />
              </View>
              <Text style={styles.menuLabel}>Rate Us & Feedback</Text>
            </View>
            <Animated.View style={{ transform: [{ translateX: chevronSlideAnim }] }}>
              <Ionicons name="chevron-forward" size={16} color="#9333ea" />
            </Animated.View>
          </TouchableOpacity>

          {/* Admin Console Entry (Only visible to verified Administrators) */}
          {user?.role === 'admin' && (
            <TouchableOpacity
              style={[styles.menuRow, { borderBottomWidth: 0, backgroundColor: '#f0fdf4' }]}
              onPress={() => onNavigate('admin')}
              activeOpacity={0.7}
            >
              <View style={styles.menuLeft}>
                <View style={[styles.menuIconWrap, { backgroundColor: '#002e75' }]}>
                  <Ionicons name="shield-checkmark" size={17} color="#ffffff" />
                </View>
                <View>
                  <Text style={[styles.menuLabel, { color: '#002e75', fontWeight: '800' }]}>Admin Console Portal</Text>
                  <Text style={{ fontSize: 10.5, color: '#059669', fontWeight: '600' }}>Manage Users, Loans, Docs & Referrals</Text>
                </View>
              </View>
              <Animated.View style={{ transform: [{ translateX: chevronSlideAnim }] }}>
                <Ionicons name="chevron-forward" size={16} color="#002e75" />
              </Animated.View>
            </TouchableOpacity>
          )}
        </View>
      </View>

      {/* 4. Notification Settings */}
      <View style={styles.section}>
        <View style={styles.sectionHeaderRow}>
          <View style={styles.sectionHeaderLeft}>
            <View style={[styles.tileIcon3D, { backgroundColor: '#f0fdf4', borderColor: '#bbf7d0' }]}>
              <View style={styles.tileSheenHighlight} />
              <Ionicons name="logo-whatsapp" size={15} color="#16a34a" />
            </View>
            <Text style={styles.sectionTitle}>WhatsApp Alerts & Reminders</Text>
          </View>
        </View>

        <View style={styles.menuCard}>
          <View style={styles.switchRow}>
            <View style={styles.switchLabelWrap}>
              <View style={[styles.fieldIcon3D, { backgroundColor: '#dcfce7', borderColor: '#bbf7d0' }]}>
                <View style={styles.fieldSheen} />
                <Ionicons name="logo-whatsapp" size={13} color="#16a34a" />
              </View>
              <Text style={styles.switchLabel}>WhatsApp Loan Updates</Text>
            </View>
            <Switch
              value={prefs.channels.whatsapp}
              onValueChange={() => toggleChannel('whatsapp')}
              trackColor={{ false: colors.border, true: '#16a34a' }}
            />
          </View>

          <View style={[styles.switchRow, { borderBottomWidth: 0 }]}>
            <View style={styles.switchLabelWrap}>
              <View style={[styles.fieldIcon3D, { backgroundColor: '#e0f2fe', borderColor: '#bae6fd' }]}>
                <View style={styles.fieldSheen} />
                <Ionicons name="document-text" size={13} color="#0284c7" />
              </View>
              <Text style={styles.switchLabel}>WhatsApp Document Alerts</Text>
            </View>
            <Switch
              value={prefs.reminders.pendingDocuments}
              onValueChange={() => toggleReminder('pendingDocuments')}
              trackColor={{ false: colors.border, true: colors.primary }}
            />
          </View>
        </View>
      </View>

      {/* 5. Legal & Policies */}
      <View style={styles.section}>
        <View style={styles.sectionHeaderRow}>
          <View style={styles.sectionHeaderLeft}>
            <View style={[styles.tileIcon3D, { backgroundColor: '#f8fafc', borderColor: '#cbd5e1' }]}>
              <View style={styles.tileSheenHighlight} />
              <Ionicons name="shield-checkmark" size={14} color="#475569" />
            </View>
            <Text style={styles.sectionTitle}>Legal & Privacy</Text>
          </View>
        </View>

        <View style={styles.menuCard}>
          <TouchableOpacity
            style={styles.menuRow}
            onPress={() => setActiveModal('privacy')}
            activeOpacity={0.7}
          >
            <View style={styles.menuLeft}>
              <View style={[styles.fieldIcon3D, { backgroundColor: '#eff6ff', borderColor: '#bfdbfe' }]}>
                <View style={styles.fieldSheen} />
                <Ionicons name="lock-closed" size={13} color="#0284c7" />
              </View>
              <Text style={styles.menuLabel}>Privacy Policy</Text>
            </View>
            <Animated.View style={{ transform: [{ translateX: chevronSlideAnim }] }}>
              <Ionicons name="chevron-forward" size={16} color="#0284c7" />
            </Animated.View>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.menuRow}
            onPress={() => setActiveModal('terms')}
            activeOpacity={0.7}
          >
            <View style={styles.menuLeft}>
              <View style={[styles.fieldIcon3D, { backgroundColor: '#fef3c7', borderColor: '#fde68a' }]}>
                <View style={styles.fieldSheen} />
                <Ionicons name="document-text" size={13} color="#d97706" />
              </View>
              <Text style={styles.menuLabel}>Terms of Service</Text>
            </View>
            <Animated.View style={{ transform: [{ translateX: chevronSlideAnim }] }}>
              <Ionicons name="chevron-forward" size={16} color="#d97706" />
            </Animated.View>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.menuRow, { borderBottomWidth: 0 }]}
            onPress={() => setActiveModal('consent')}
            activeOpacity={0.7}
          >
            <View style={styles.menuLeft}>
              <View style={[styles.fieldIcon3D, { backgroundColor: '#f3e8ff', borderColor: '#e9d5ff' }]}>
                <View style={styles.fieldSheen} />
                <Ionicons name="shield" size={13} color="#9333ea" />
              </View>
              <Text style={styles.menuLabel}>Credit Bureau Consent & Disclosures</Text>
            </View>
            <Animated.View style={{ transform: [{ translateX: chevronSlideAnim }] }}>
              <Ionicons name="chevron-forward" size={16} color="#9333ea" />
            </Animated.View>
          </TouchableOpacity>
        </View>
      </View>

      {/* Logout Action */}
      <View style={styles.actionSection}>
        <TouchableOpacity style={styles.logoutBtn} onPress={onLogout} activeOpacity={0.8}>
          <Ionicons name="log-out-outline" size={18} color={colors.danger} />
          <Text style={styles.logoutText}>Sign Out</Text>
        </TouchableOpacity>
      </View>

      <Text style={styles.versionText}>
        {COMPANY_INFO.name} · Version 1.0
      </Text>

      {/* EDIT & CHANGE PROFILE MODAL */}
      <Modal
        visible={isEditModalOpen}
        animationType="slide"
        transparent={false}
        onRequestClose={() => setIsEditModalOpen(false)}
      >
        <KeyboardAvoidingView
          style={{ flex: 1, backgroundColor: '#f8fafc' }}
          behavior="padding"
          keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 48}
        >
          <View style={[styles.editModalCard, { flex: 1, borderRadius: 0, maxHeight: '100%', paddingTop: Platform.OS === 'ios' ? 48 : 16 }]}>
            <View style={styles.editModalHeader}>
              <View>
                <Text style={styles.editModalTitle}>Complete Your KYC</Text>
                <Text style={styles.editModalSub}>
                  {profileStep === 1
                    ? 'Step 1 of 8: Basic Details'
                    : profileStep === 2
                      ? 'Step 2 of 8: Applicant Details'
                      : profileStep === 3
                        ? 'Step 3 of 8: Address Details'
                        : profileStep === 4
                          ? 'Step 4 of 8: Employment Details'
                          : profileStep === 5
                            ? 'Step 5 of 8: Bank Details'
                            : profileStep === 6
                              ? 'Step 6 of 8: Local References'
                              : profileStep === 7
                                ? 'Step 7 of 8: Existing Loan Details'
                                : 'Step 8 of 8: Document Upload'}
                </Text>
              </View>
              <TouchableOpacity
                style={styles.editModalCloseBtn}
                onPress={() => setIsEditModalOpen(false)}
                activeOpacity={0.7}
              >
                <Ionicons name="close" size={20} color="#64748b" />
              </TouchableOpacity>
            </View>

            <ScrollView
              showsVerticalScrollIndicator={true}
              persistentScrollbar={true}
              contentContainerStyle={{ paddingBottom: 120 }}
              keyboardShouldPersistTaps="handled"
            >
              {profileStep === 1 ? (
                <LoanStep1BasicDetails
                  user={user}
                  defaultLoanType="personal"
                  defaultLoanTypeName="Personal Loan"
                  hideState={true}
                  hideApplyAndClose={true}
                  hideLoanFields={true}
                  skipInternalProfileSync={true}
                  onSaveAndContinue={async (data) => {
                    setIsSaving(true);
                    try {
                      const freshUser = await dbSyncService.updateKycStep(1, {
                        name: data.fullName,
                        email: data.email,
                        employmentType: data.employmentType,
                        state: data.state,
                        city: data.city,
                      });
                      if (onUpdateUser) onUpdateUser(freshUser);
                      Alert.alert('Saved', 'Step saved successfully!');
                      setProfileStep(2);
                    } catch (err: any) {
                      Alert.alert('Save Failed', err?.message || 'Unable to save basic details.');
                    } finally {
                      setIsSaving(false);
                    }
                  }}
                  onApplyAndClose={() => {
                    setIsEditModalOpen(false);
                  }}
                />
              ) : profileStep === 5 ? (
                <View style={{ padding: 16, gap: 12 }}>
                  <Text style={{ fontSize: 16, fontWeight: '800', color: '#0f172a', marginBottom: 4 }}>
                    Bank Account Details
                  </Text>
                  <View>
                    <Text style={{ fontSize: 12, fontWeight: '700', color: '#334155', marginBottom: 4 }}>1. Name of Bank *</Text>
                    <TouchableOpacity
                      style={{ borderWidth: 1, borderColor: '#cbd5e1', borderRadius: 10, paddingHorizontal: 12, paddingVertical: 11, backgroundColor: '#ffffff', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}
                      onPress={() => { setOpenProfileBankDropdown((p) => !p); setOpenProfileAccTypeDropdown(false); }}
                      activeOpacity={0.8}
                    >
                      <Text style={{ fontSize: 14, color: bankNameInput ? '#0f172a' : '#94a3b8' }}>
                        {bankNameInput || 'SELECT BANK'}
                      </Text>
                      <Ionicons name={openProfileBankDropdown ? 'chevron-up' : 'chevron-down'} size={18} color="#64748b" />
                    </TouchableOpacity>
                    {openProfileBankDropdown && (
                      <View style={{ marginTop: 4, backgroundColor: '#ffffff', borderRadius: 10, borderWidth: 1, borderColor: '#cbd5e1', maxHeight: 180, overflow: 'hidden' }}>
                        <ScrollView nestedScrollEnabled showsVerticalScrollIndicator={true}>
                          {[
                            'STATE BANK OF INDIA (SBI)', 'HDFC BANK', 'ICICI BANK', 'AXIS BANK', 'KOTAK MAHINDRA BANK',
                            'PUNJAB NATIONAL BANK', 'BANK OF BARODA', 'CANARA BANK', 'UNION BANK OF INDIA', 'BANK OF INDIA',
                            'INDUSIND BANK', 'YES BANK', 'IDFC FIRST BANK', 'FEDERAL BANK', 'INDIAN BANK', 'OTHER INDIAN BANK',
                          ].map((opt, idx) => (
                            <TouchableOpacity
                              key={`pb-${idx}`}
                              style={{ paddingVertical: 10, paddingHorizontal: 12, borderBottomWidth: 1, borderBottomColor: '#f1f5f9', backgroundColor: bankNameInput === opt ? '#eff6ff' : '#ffffff' }}
                              onPress={() => { setBankNameInput(opt); setOpenProfileBankDropdown(false); }}
                            >
                              <Text style={{ fontSize: 13, fontWeight: bankNameInput === opt ? '700' : '500', color: '#0f172a' }}>{opt}</Text>
                            </TouchableOpacity>
                          ))}
                        </ScrollView>
                      </View>
                    )}
                    {bankNameInput === 'OTHER INDIAN BANK' && (
                      <TextInput
                        style={{ marginTop: 8, borderWidth: 1, borderColor: '#cbd5e1', borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, fontSize: 14, color: '#0f172a', backgroundColor: '#ffffff' }}
                        value=""
                        onChangeText={setBankNameInput}
                        placeholder="ENTER YOUR BANK NAME"
                        placeholderTextColor="#94a3b8"
                      />
                    )}
                  </View>
                  <View>
                    <Text style={{ fontSize: 12, fontWeight: '700', color: '#334155', marginBottom: 4 }}>2. Branch Name & Details</Text>
                    <TextInput
                      style={{ borderWidth: 1, borderColor: '#cbd5e1', borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, fontSize: 14, color: '#0f172a', backgroundColor: '#ffffff' }}
                      value={bankBranchInput}
                      onChangeText={setBankBranchInput}
                      placeholder="E.G. PUNE MAIN BRANCH"
                      placeholderTextColor="#94a3b8"
                    />
                  </View>
                  <View>
                    <Text style={{ fontSize: 12, fontWeight: '700', color: '#334155', marginBottom: 4 }}>3. Account Number</Text>
                    <TextInput
                      style={{ borderWidth: 1, borderColor: '#cbd5e1', borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, fontSize: 14, color: '#0f172a', backgroundColor: '#ffffff' }}
                      value={bankAccountNoInput}
                      onChangeText={setBankAccountNoInput}
                      placeholder="ENTER ACCOUNT NUMBER"
                      placeholderTextColor="#94a3b8"
                      keyboardType="number-pad"
                    />
                  </View>
                  <View>
                    <Text style={{ fontSize: 12, fontWeight: '700', color: '#334155', marginBottom: 4 }}>4. Account Type</Text>
                    <TouchableOpacity
                      style={{ borderWidth: 1, borderColor: '#cbd5e1', borderRadius: 10, paddingHorizontal: 12, paddingVertical: 11, backgroundColor: '#ffffff', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}
                      onPress={() => { setOpenProfileAccTypeDropdown((p) => !p); setOpenProfileBankDropdown(false); }}
                      activeOpacity={0.8}
                    >
                      <Text style={{ fontSize: 14, color: bankAccountTypeInput ? '#0f172a' : '#94a3b8' }}>
                        {bankAccountTypeInput || 'SELECT ACCOUNT TYPE'}
                      </Text>
                      <Ionicons name={openProfileAccTypeDropdown ? 'chevron-up' : 'chevron-down'} size={18} color="#64748b" />
                    </TouchableOpacity>
                    {openProfileAccTypeDropdown && (
                      <View style={{ marginTop: 4, backgroundColor: '#ffffff', borderRadius: 10, borderWidth: 1, borderColor: '#cbd5e1', overflow: 'hidden' }}>
                        {['SAVINGS ACCOUNT', 'CURRENT ACCOUNT', 'SALARY ACCOUNT', 'CC/OD ACCOUNT'].map((opt, idx) => (
                          <TouchableOpacity
                            key={`pat-${idx}`}
                            style={{ paddingVertical: 10, paddingHorizontal: 12, borderBottomWidth: idx < 3 ? 1 : 0, borderBottomColor: '#f1f5f9', backgroundColor: bankAccountTypeInput === opt ? '#eff6ff' : '#ffffff' }}
                            onPress={() => { setBankAccountTypeInput(opt); setOpenProfileAccTypeDropdown(false); }}
                          >
                            <Text style={{ fontSize: 13, fontWeight: bankAccountTypeInput === opt ? '700' : '500', color: '#0f172a' }}>{opt}</Text>
                          </TouchableOpacity>
                        ))}
                      </View>
                    )}
                  </View>
                  <View>
                    <Text style={{ fontSize: 12, fontWeight: '700', color: '#334155', marginBottom: 4 }}>5. Account Since</Text>
                    <TextInput
                      style={{ borderWidth: 1, borderColor: '#cbd5e1', borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, fontSize: 14, color: '#0f172a', backgroundColor: '#ffffff' }}
                      value={bankAccountSinceInput}
                      onChangeText={setBankAccountSinceInput}
                      placeholder="E.G. 2019"
                      placeholderTextColor="#94a3b8"
                    />
                  </View>
                  <View style={{ flexDirection: 'row', gap: 10, marginTop: 10 }}>
                    <TouchableOpacity
                      style={{ flex: 1, borderWidth: 1, borderColor: '#cbd5e1', borderRadius: 12, paddingVertical: 13, alignItems: 'center', backgroundColor: '#ffffff' }}
                      onPress={() => setProfileStep(4)}
                      activeOpacity={0.8}
                    >
                      <Text style={{ fontSize: 14, fontWeight: '700', color: '#334155' }}>Back</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={{ flex: 2, borderRadius: 12, paddingVertical: 13, alignItems: 'center', backgroundColor: '#002e75' }}
                      disabled={isSaving}
                      activeOpacity={0.85}
                      onPress={async () => {
                        setIsSaving(true);
                        try {
                          const freshUser = await dbSyncService.updateKycStep(5, {
                            salaryBank: bankNameInput.trim(),
                            bankBranchName: bankBranchInput.trim(),
                            bankAccountNumber: bankAccountNoInput.trim(),
                            bankAccountType: bankAccountTypeInput.trim(),
                            bankAccountSince: bankAccountSinceInput.trim(),
                          });
                          if (onUpdateUser) onUpdateUser(freshUser);
                          Alert.alert('Saved', 'Step saved successfully!');
                          setProfileStep(6);
                        } catch (err: any) {
                          Alert.alert('Save Failed', err?.message || 'Unable to save bank details.');
                        } finally {
                          setIsSaving(false);
                        }
                      }}
                    >
                      {isSaving ? (
                        <ActivityIndicator size="small" color="#ffffff" />
                      ) : (
                        <Text style={{ fontSize: 14, fontWeight: '800', color: '#ffffff' }}>Save & Next</Text>
                      )}
                    </TouchableOpacity>
                  </View>
                </View>
              ) : profileStep === 6 ? (
                <View style={{ padding: 16, gap: 12 }}>
                  <Text style={{ fontSize: 16, fontWeight: '800', color: '#0f172a' }}>Local References</Text>
                  {[
                    { idx: 1 as const, title: 'Reference 1', name: ref1Name, setName: setRef1Name, mobile: ref1Mobile, setMobile: setRef1Mobile, relation: ref1Relation, setRelation: setRef1Relation, designation: ref1Designation, setDesignation: setRef1Designation, city: ref1City, setCity: setRef1City },
                    { idx: 2 as const, title: 'Reference 2', name: ref2Name, setName: setRef2Name, mobile: ref2Mobile, setMobile: setRef2Mobile, relation: ref2Relation, setRelation: setRef2Relation, designation: ref2Designation, setDesignation: setRef2Designation, city: ref2City, setCity: setRef2City },
                  ].map((refItem) => {
                    const relationOptions = ['FRIEND', 'RELATIVE', 'COLLEAGUE', 'NEIGHBOR', 'BUSINESS PARTNER', 'FAMILY MEMBER', 'OTHER']
                      .filter((r) => !refRelationSearch.trim() || r.includes(refRelationSearch.trim().toUpperCase()));
                    return (
                      <View key={refItem.idx} style={{ backgroundColor: '#f8fafc', borderRadius: 12, borderWidth: 1, borderColor: '#cbd5e1', padding: 12, gap: 10 }}>
                        <Text style={{ fontSize: 14, fontWeight: '800', color: '#0f172a' }}>{refItem.title}</Text>
                        <View>
                          <Text style={{ fontSize: 12, fontWeight: '700', color: '#334155', marginBottom: 4 }}>Full Name</Text>
                          <TextInput style={{ borderWidth: 1, borderColor: '#cbd5e1', borderRadius: 10, paddingHorizontal: 12, paddingVertical: 9, fontSize: 14, color: '#0f172a', backgroundColor: '#ffffff' }} value={refItem.name} onChangeText={refItem.setName} placeholder="ENTER FULL NAME" placeholderTextColor="#94a3b8" />
                        </View>
                        <View>
                          <Text style={{ fontSize: 12, fontWeight: '700', color: '#334155', marginBottom: 4 }}>Mobile Number</Text>
                          <View style={{ flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderColor: '#cbd5e1', borderRadius: 10, backgroundColor: '#ffffff', overflow: 'hidden' }}>
                            <View style={{ paddingHorizontal: 12, paddingVertical: 10, backgroundColor: '#f1f5f9', borderRightWidth: 1, borderRightColor: '#cbd5e1' }}>
                              <Text style={{ fontSize: 14, fontWeight: '700', color: '#0f172a' }}>+91</Text>
                            </View>
                            <TextInput style={{ flex: 1, paddingHorizontal: 12, paddingVertical: 9, fontSize: 14, color: '#0f172a' }} value={refItem.mobile} onChangeText={(t) => refItem.setMobile(t.replace(/\D/g, '').slice(0, 10))} placeholder="10-DIGIT MOBILE" placeholderTextColor="#94a3b8" keyboardType="number-pad" maxLength={10} />
                          </View>
                        </View>
                        <View>
                          <Text style={{ fontSize: 12, fontWeight: '700', color: '#334155', marginBottom: 4 }}>Relation</Text>
                          <TouchableOpacity style={{ borderWidth: 1, borderColor: '#cbd5e1', borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, backgroundColor: '#ffffff', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }} onPress={() => { setRefRelationSearch(''); setOpenRefRelationIdx(openRefRelationIdx === refItem.idx ? null : refItem.idx); }}>
                            <Text style={{ fontSize: 14, color: refItem.relation ? '#0f172a' : '#94a3b8' }}>{refItem.relation || 'SELECT RELATION'}</Text>
                            <Ionicons name={openRefRelationIdx === refItem.idx ? 'chevron-up' : 'chevron-down'} size={18} color="#64748b" />
                          </TouchableOpacity>
                          {openRefRelationIdx === refItem.idx && (
                            <View style={{ marginTop: 4, backgroundColor: '#ffffff', borderRadius: 10, borderWidth: 1, borderColor: '#cbd5e1', padding: 6 }}>
                              <TextInput style={{ borderWidth: 1, borderColor: '#e2e8f0', borderRadius: 8, paddingHorizontal: 10, paddingVertical: 6, fontSize: 13, marginBottom: 4, color: '#0f172a' }} value={refRelationSearch} onChangeText={setRefRelationSearch} placeholder="SEARCH RELATION..." placeholderTextColor="#94a3b8" />
                              <ScrollView style={{ maxHeight: 140 }} nestedScrollEnabled>
                                {relationOptions.map((opt, optIdx) => (
                                  <TouchableOpacity key={`p-rel-${refItem.idx}-${optIdx}`} style={{ paddingVertical: 8, paddingHorizontal: 10, borderBottomWidth: 1, borderBottomColor: '#f1f5f9' }} onPress={() => { refItem.setRelation(opt); setOpenRefRelationIdx(null); }}>
                                    <Text style={{ fontSize: 13, color: '#0f172a' }}>{opt}</Text>
                                  </TouchableOpacity>
                                ))}
                              </ScrollView>
                            </View>
                          )}
                        </View>
                        <View>
                          <Text style={{ fontSize: 12, fontWeight: '700', color: '#334155', marginBottom: 4 }}>Designation</Text>
                          <TextInput style={{ borderWidth: 1, borderColor: '#cbd5e1', borderRadius: 10, paddingHorizontal: 12, paddingVertical: 9, fontSize: 14, color: '#0f172a', backgroundColor: '#ffffff' }} value={refItem.designation} onChangeText={refItem.setDesignation} placeholder="ENTER DESIGNATION" placeholderTextColor="#94a3b8" />
                        </View>
                        <View>
                          <Text style={{ fontSize: 12, fontWeight: '700', color: '#334155', marginBottom: 4 }}>City</Text>
                          <CityAutocompleteInput value={refItem.city} onChangeText={refItem.setCity} placeholder="TYPE CITY / DISTRICT" style={{ borderWidth: 1, borderColor: '#cbd5e1', borderRadius: 10, paddingHorizontal: 12, paddingVertical: 9, fontSize: 14, color: '#0f172a', backgroundColor: '#ffffff' }} />
                        </View>
                      </View>
                    );
                  })}
                  <View style={{ flexDirection: 'row', gap: 10, marginTop: 10 }}>
                    <TouchableOpacity style={{ flex: 1, borderWidth: 1, borderColor: '#cbd5e1', borderRadius: 12, paddingVertical: 13, alignItems: 'center', backgroundColor: '#ffffff' }} onPress={() => setProfileStep(5)}>
                      <Text style={{ fontSize: 14, fontWeight: '700', color: '#334155' }}>Back</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={{ flex: 2, borderRadius: 12, paddingVertical: 13, alignItems: 'center', backgroundColor: '#002e75' }}
                      disabled={isSaving}
                      onPress={async () => {
                        setIsSaving(true);
                        try {
                          const freshUser = await dbSyncService.updateKycStep(6, {
                            ref1Name: ref1Name.trim().toUpperCase(),
                            ref1Mobile: ref1Mobile.replace(/\D/g, '').slice(-10),
                            ref1Relation: ref1Relation.trim().toUpperCase(),
                            ref1Designation: ref1Designation.trim().toUpperCase(),
                            ref1City: ref1City.trim().toUpperCase(),
                            ref2Name: ref2Name.trim().toUpperCase(),
                            ref2Mobile: ref2Mobile.replace(/\D/g, '').slice(-10),
                            ref2Relation: ref2Relation.trim().toUpperCase(),
                            ref2Designation: ref2Designation.trim().toUpperCase(),
                            ref2City: ref2City.trim().toUpperCase(),
                          });
                          if (onUpdateUser) onUpdateUser(freshUser);
                          Alert.alert('Saved', 'Step saved successfully!');
                          setProfileStep(7);
                        } catch (err: any) {
                          Alert.alert('Save Failed', err?.message || 'Unable to save references.');
                        } finally {
                          setIsSaving(false);
                        }
                      }}
                    >
                      {isSaving ? <ActivityIndicator size="small" color="#ffffff" /> : <Text style={{ fontSize: 14, fontWeight: '800', color: '#ffffff' }}>Save & Next</Text>}
                    </TouchableOpacity>
                  </View>
                </View>
              ) : profileStep === 7 ? (
                <View style={{ padding: 16, gap: 12 }}>
                  <Text style={{ fontSize: 16, fontWeight: '800', color: '#0f172a' }}>Existing Loan Details</Text>
                  <View style={{ flexDirection: 'row', gap: 10 }}>
                    {(['NO', 'YES'] as const).map((opt) => (
                      <TouchableOpacity key={`p-has-${opt}`} style={{ flex: 1, paddingVertical: 11, borderRadius: 10, borderWidth: 1.5, borderColor: hasExistingLoan === opt ? '#002e75' : '#cbd5e1', backgroundColor: hasExistingLoan === opt ? '#eff6ff' : '#ffffff', alignItems: 'center' }} onPress={() => setHasExistingLoan(opt)}>
                        <Text style={{ fontSize: 13, fontWeight: '800', color: hasExistingLoan === opt ? '#002e75' : '#475569' }}>{opt}</Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                  {hasExistingLoan === 'YES' && existingLoans.map((loanItem, idx) => (
                    <View key={idx} style={{ backgroundColor: '#f8fafc', borderRadius: 12, borderWidth: 1, borderColor: '#cbd5e1', padding: 12, gap: 10 }}>
                      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                        <Text style={{ fontSize: 14, fontWeight: '800', color: '#0f172a' }}>Loan {idx + 1}</Text>
                        {existingLoans.length > 1 && (
                          <TouchableOpacity onPress={() => setExistingLoans((prev) => prev.filter((_, i) => i !== idx))}>
                            <Ionicons name="trash-outline" size={18} color="#dc2626" />
                          </TouchableOpacity>
                        )}
                      </View>
                      <View>
                        <Text style={{ fontSize: 12, fontWeight: '700', color: '#334155', marginBottom: 4 }}>Bank / NBFC</Text>
                        <TextInput style={{ borderWidth: 1, borderColor: '#cbd5e1', borderRadius: 10, paddingHorizontal: 12, paddingVertical: 9, fontSize: 14, color: '#0f172a', backgroundColor: '#ffffff' }} value={loanItem.bankNbfc} onChangeText={(t) => { setExistingLoans((prev) => prev.map((it, i) => (i === idx ? { ...it, bankNbfc: t } : it))); setOpenExistingBankIdx(t.trim().length > 0 ? idx : null); }} placeholder="TYPE BANK / NBFC" placeholderTextColor="#94a3b8" />
                        {openExistingBankIdx === idx && loanItem.bankNbfc.trim().length > 0 && (() => {
                          const q = loanItem.bankNbfc.trim().toUpperCase();
                          const sugs = ['STATE BANK OF INDIA (SBI)', 'HDFC BANK', 'ICICI BANK', 'AXIS BANK', 'KOTAK MAHINDRA BANK', 'BAJAJ FINSERV', 'TATA CAPITAL', 'IDFC FIRST BANK'].filter((b) => b.includes(q) && b !== q);
                          if (!sugs.length) return null;
                          return (
                            <View style={{ marginTop: 4, backgroundColor: '#ffffff', borderRadius: 10, borderWidth: 1, borderColor: '#cbd5e1', maxHeight: 120 }}>
                              <ScrollView nestedScrollEnabled>
                                {sugs.map((opt, oIdx) => (
                                  <TouchableOpacity key={`p-bank-${idx}-${oIdx}`} style={{ padding: 9, borderBottomWidth: 1, borderBottomColor: '#f1f5f9' }} onPress={() => { setExistingLoans((prev) => prev.map((it, i) => (i === idx ? { ...it, bankNbfc: opt } : it))); setOpenExistingBankIdx(null); }}>
                                    <Text style={{ fontSize: 13, color: '#0f172a' }}>{opt}</Text>
                                  </TouchableOpacity>
                                ))}
                              </ScrollView>
                            </View>
                          );
                        })()}
                      </View>
                      <View style={{ flexDirection: 'row', gap: 10 }}>
                        <View style={{ flex: 1 }}>
                          <Text style={{ fontSize: 12, fontWeight: '700', color: '#334155', marginBottom: 4 }}>Loan Amount (₹)</Text>
                          <TextInput style={{ borderWidth: 1, borderColor: '#cbd5e1', borderRadius: 10, paddingHorizontal: 12, paddingVertical: 9, fontSize: 14, color: '#0f172a', backgroundColor: '#ffffff' }} value={loanItem.loanAmount} onChangeText={(t) => setExistingLoans((prev) => prev.map((it, i) => (i === idx ? { ...it, loanAmount: t.replace(/\D/g, '') } : it)))} placeholder="0" keyboardType="numeric" />
                        </View>
                        <View style={{ flex: 1 }}>
                          <Text style={{ fontSize: 12, fontWeight: '700', color: '#334155', marginBottom: 4 }}>EMI (₹)</Text>
                          <TextInput style={{ borderWidth: 1, borderColor: '#cbd5e1', borderRadius: 10, paddingHorizontal: 12, paddingVertical: 9, fontSize: 14, color: '#0f172a', backgroundColor: '#ffffff' }} value={loanItem.emi} onChangeText={(t) => setExistingLoans((prev) => prev.map((it, i) => (i === idx ? { ...it, emi: t.replace(/\D/g, '') } : it)))} placeholder="0" keyboardType="numeric" />
                        </View>
                      </View>
                      <View>
                        <Text style={{ fontSize: 12, fontWeight: '700', color: '#334155', marginBottom: 4 }}>Current Balance (₹)</Text>
                        <TextInput style={{ borderWidth: 1, borderColor: '#cbd5e1', borderRadius: 10, paddingHorizontal: 12, paddingVertical: 9, fontSize: 14, color: '#0f172a', backgroundColor: '#ffffff' }} value={loanItem.currentBalance} onChangeText={(t) => setExistingLoans((prev) => prev.map((it, i) => (i === idx ? { ...it, currentBalance: t.replace(/\D/g, '') } : it)))} placeholder="OUTSTANDING BALANCE" keyboardType="numeric" />
                      </View>
                    </View>
                  ))}
                  {hasExistingLoan === 'YES' && existingLoans.length < 5 && (
                    <TouchableOpacity style={{ paddingVertical: 10, borderRadius: 10, borderWidth: 1.5, borderColor: '#002e75', borderStyle: 'dashed', alignItems: 'center' }} onPress={() => setExistingLoans((prev) => [...prev, { bankNbfc: '', loanAmount: '', emi: '', currentBalance: '' }])}>
                      <Text style={{ fontSize: 13, fontWeight: '800', color: '#002e75' }}>+ Add Other Loan (S/N {existingLoans.length + 1})</Text>
                    </TouchableOpacity>
                  )}
                  <View style={{ flexDirection: 'row', gap: 10, marginTop: 10 }}>
                    <TouchableOpacity style={{ flex: 1, borderWidth: 1, borderColor: '#cbd5e1', borderRadius: 12, paddingVertical: 13, alignItems: 'center', backgroundColor: '#ffffff' }} onPress={() => setProfileStep(6)}>
                      <Text style={{ fontSize: 14, fontWeight: '700', color: '#334155' }}>Back</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={{ flex: 2, borderRadius: 12, paddingVertical: 13, alignItems: 'center', backgroundColor: '#002e75' }}
                      disabled={isSaving}
                      onPress={async () => {
                        setIsSaving(true);
                        try {
                          const freshUser = await dbSyncService.updateKycStep(7, {
                            hasExistingLoan,
                            existingLoans: hasExistingLoan === 'YES' ? existingLoans : [],
                          });
                          if (onUpdateUser) onUpdateUser(freshUser);
                          Alert.alert('Saved', 'Step saved successfully!');
                          setProfileStep(8);
                        } catch (err: any) {
                          Alert.alert('Save Failed', err?.message || 'Unable to save existing loan details.');
                        } finally {
                          setIsSaving(false);
                        }
                      }}
                    >
                      {isSaving ? <ActivityIndicator size="small" color="#ffffff" /> : <Text style={{ fontSize: 14, fontWeight: '800', color: '#ffffff' }}>Save & Next</Text>}
                    </TouchableOpacity>
                  </View>
                </View>
              ) : profileStep === 8 ? (
                <View style={{ padding: 16, gap: 10 }}>
                  <Text style={{ fontSize: 16, fontWeight: '800', color: '#0f172a', marginBottom: 4 }}>Document Upload</Text>
                  {[
                    { id: 'pan_card', label: 'PAN Card', required: true, keywords: ['pan'] },
                    { id: 'aadhaar_card', label: 'Aadhaar Card', required: true, keywords: ['aadhaar', 'uidai'] },
                    { id: 'address_proof', label: 'Address Proof', required: false, keywords: ['electricity', 'utility', 'rent', 'address'] },
                    { id: 'salary_slips', label: 'Income Proof (Salary Slips / ITR)', required: false, keywords: ['salary', 'payslip', 'itr'] },
                    { id: 'bank_statement', label: 'Bank Statements (6 Months)', required: false, keywords: ['statement', 'passbook'] },
                    { id: 'existing_loan', label: 'Existing Loan Statement (if any)', required: false, keywords: ['existing loan', 'loan statement'] },
                    { id: 'passport_photo', label: 'Applicant Photograph', required: false, keywords: ['photo', 'passport'] },
                  ].map((docDef) => {
                    const docs = user?.documents || [];
                    const matchedDoc = docs.find((d) => {
                      const t = (d.category || '').toLowerCase();
                      const n = (d.name || '').toLowerCase();
                      return t === docDef.id || docDef.keywords.some((k) => t.includes(k) || n.includes(k));
                    });
                    return (
                      <LoanDocItemRow
                        key={docDef.id}
                        title={docDef.label}
                        subtitle={matchedDoc ? 'Uploaded & Verified' : 'Tap to upload'}
                        isMandatory={docDef.required}
                        uploadedDoc={matchedDoc || null}
                        onUploadOrReupload={async () => {
                          try {
                            const DocumentPicker = require('expo-document-picker');
                            const res = await DocumentPicker.getDocumentAsync({
                              type: ['application/pdf', 'image/*'],
                              copyToCacheDirectory: true,
                            });
                            if (res.canceled || !res.assets?.length) return;
                            const asset = res.assets[0];
                            if (!user?.mobile) return;
                            const { documentService } = require('../../services/documentService');
                            const newDoc = await documentService.uploadDocument(
                              {
                                name: docDef.label || asset.name,
                                size: asset.size || 0,
                                type: asset.mimeType || 'application/pdf',
                                uri: asset.uri,
                              },
                              docDef.id,
                              user.mobile,
                              docDef.id
                            );
                            if (newDoc && onUpdateUser) {
                              const currentDocs = [...(user.documents || [])];
                              const idx = currentDocs.findIndex(
                                (d) => d.docKey === docDef.id || (d.category || '').toLowerCase() === docDef.id
                              );
                              if (idx >= 0) {
                                currentDocs[idx] = newDoc;
                              } else {
                                currentDocs.push(newDoc);
                              }
                              onUpdateUser({ ...user, documents: currentDocs });
                            }
                            Alert.alert('Uploaded', `${docDef.label} uploaded successfully.`);
                          } catch (err: any) {
                            Alert.alert('Upload Failed', err?.message || `Could not upload ${docDef.label}.`);
                          }
                        }}
                        onView={() => {
                          if (matchedDoc) {
                            const uri = matchedDoc.fileUri || (matchedDoc as any).url || (matchedDoc as any).uri || '';
                            setPreviewDoc({ ...matchedDoc, fileUri: uri });
                          }
                        }}
                      />
                    );
                  })}

                  <OtherDocumentUploadCard
                    otherDocs={(user?.documents || []).filter((d) => (d.category || '').toLowerCase() === 'other')}
                    onUpload={(docName) => Alert.alert('Upload Other Document', `Please upload "${docName}" from your Documents section.`)}
                    onView={(doc) => setPreviewDoc(doc)}
                    onRemove={async (doc) => {
                      if (!user?.mobile) return;
                      try {
                        const updatedDocs = await dbSyncService.deleteUserDocument(user.mobile, doc.id);
                        if (onUpdateUser) onUpdateUser({ ...user, documents: updatedDocs });
                      } catch {
                        Alert.alert('Delete Failed', 'Could not delete document.');
                      }
                    }}
                  />

                  <DocumentViewPreviewModal
                    visible={Boolean(previewDoc)}
                    doc={previewDoc}
                    onClose={() => setPreviewDoc(null)}
                  />

                  <View style={{ flexDirection: 'row', gap: 10, marginTop: 10 }}>
                    <TouchableOpacity style={{ flex: 1, borderWidth: 1, borderColor: '#cbd5e1', borderRadius: 12, paddingVertical: 13, alignItems: 'center', backgroundColor: '#ffffff' }} onPress={() => setProfileStep(7)}>
                      <Text style={{ fontSize: 14, fontWeight: '700', color: '#334155' }}>Back</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={{ flex: 2, borderRadius: 12, paddingVertical: 13, alignItems: 'center', backgroundColor: '#15803d' }}
                      disabled={isSaving}
                      onPress={async () => {
                        setIsSaving(true);
                        try {
                          const freshUser = await dbSyncService.updateKycStep(8, {});
                          if (onUpdateUser) onUpdateUser(freshUser);
                          Alert.alert('KYC Submitted', 'Your KYC has been submitted successfully!');
                          setIsEditModalOpen(false);
                        } catch (err: any) {
                          Alert.alert('Submit Failed', err?.message || 'Unable to submit KYC.');
                        } finally {
                          setIsSaving(false);
                        }
                      }}
                    >
                      {isSaving ? <ActivityIndicator size="small" color="#ffffff" /> : <Text style={{ fontSize: 14, fontWeight: '800', color: '#ffffff' }}>Submit KYC</Text>}
                    </TouchableOpacity>
                  </View>
                </View>
              ) : (
                <ProfileKycStepsContent
                  user={user}
                  isSaving={isSaving}
                  controlledSubStep={
                    profileStep === 2 ? 2 : profileStep === 3 ? 3 : 1
                  }
                  submitButtonLabel="Save & Next"
                  onSaveSubStep={async (subStep, data) => {
                    setIsSaving(true);
                    try {
                      if (subStep === 2) {
                        const freshUser = await dbSyncService.updateKycStep(2, {
                          dob: data.dob,
                          gender: data.gender,
                          panNumber: data.panNumber,
                          aadhaarNumber: data.aadhaarNumber,
                          educationalQualification: data.education,
                          mothersName: data.motherName,
                          maritalStatus: data.maritalStatus,
                          spouseName: data.spouseName,
                          spouseDob: data.spouseDob,
                          spouseProfile: data.spouseProfile,
                          numberOfDependents: data.dependents,
                        });
                        if (onUpdateUser) onUpdateUser(freshUser);
                        return true;
                      }
                      if (subStep === 1) {
                        const freshUser = await dbSyncService.updateKycStep(4, {
                          companyName: data.employmentType === 'Self Employed' ? data.businessName : data.officeName,
                          companyType: data.businessType,
                          industrySector: data.businessCategory,
                          isGstRegistered: data.hasGst,
                          gstin: data.gstNumber,
                          hasUdyamNumber: data.hasUdyam,
                          udyamRegNumber: data.udyamNumber,
                          businessAddressLine1: data.bizLine1,
                          businessAddressLine2: data.bizLine2,
                          businessLandmark: data.bizLandmark,
                          businessCity: data.bizCity,
                          businessPincode: data.bizPin,
                          businessPremises: data.bizPremises,
                          businessStartDate: data.bizStartDate,
                          officialBusinessEmail: data.bizEmail,
                          monthlyIncome: data.employmentType === 'Self Employed' ? data.bizMonthlyIncome : undefined,
                          employmentAddressLine1: data.officeLine1,
                          employmentAddressLine2: data.officeLine2,
                          employmentLandmark: data.officeLandmark,
                          employmentCity: data.officeCity,
                          employmentPin: data.officePin,
                          employmentApplicantDesignation: data.employmentType === 'Self Employed' ? data.selfEmpDesignation : data.designation,
                          employmentApplicantDateOfJoining: data.dateOfJoining,
                          employmentReportingAuthName: data.reportingAuthName,
                          employmentReportingAuthMobile: data.reportingAuthMobile,
                          employmentReportingAuthDesignation: data.reportingAuthDesignation,
                        });
                        if (onUpdateUser) onUpdateUser(freshUser);
                        return true;
                      }
                      return true;
                    } catch (err: any) {
                      Alert.alert('Save Failed', err?.message || 'Unable to save step details.');
                      return false;
                    } finally {
                      setIsSaving(false);
                    }
                  }}
                  onSubStepChange={(nextSubStep: number) => {
                    if (profileStep === 2) {
                      if (nextSubStep >= 2) Alert.alert('Saved', 'Step saved successfully!');
                      setProfileStep(nextSubStep < 2 ? 1 : 3);
                    } else if (profileStep === 3) {
                      if (nextSubStep >= 3) Alert.alert('Saved', 'Step saved successfully!');
                      setProfileStep(nextSubStep < 3 ? 2 : 4);
                    } else if (profileStep === 4) {
                      if (nextSubStep >= 1) Alert.alert('Saved', 'Step saved successfully!');
                      setProfileStep(nextSubStep < 1 ? 3 : 5);
                    } else if (profileStep === 5) {
                      if (nextSubStep < 4) setProfileStep(4);
                    }
                  }}
                  onCancel={() => {
                    if (profileStep > 1) {
                      setProfileStep(profileStep - 1);
                    } else {
                      setIsEditModalOpen(false);
                    }
                  }}
                  onSaveProfile={async (data: ProfileKycFormData) => {
                    setIsSaving(true);
                    try {
                      const freshUser = await dbSyncService.updateKycStep(3, {
                        currentAddressLine1: data.currLine1,
                        currentAddressLine2: data.currLine2,
                        currentLandmark: data.currLandmark,
                        currentCity: data.currCity,
                        currentPincode: data.currPin,
                        residenceType: data.residenceType,
                        residenceSince: data.residenceSince,
                        permanentAddressLine1: data.permLine1,
                        permanentAddressLine2: data.permLine2,
                        permanentLandmark: data.permLandmark,
                        permanentCity: data.permCity,
                        permanentPincode: data.permPin,
                      });
                      if (onUpdateUser) {
                        onUpdateUser(freshUser);
                      }
                      Alert.alert('Saved', 'Step saved successfully!');
                      if (profileStep < 5) {
                        setProfileStep(profileStep + 1);
                      } else {
                        setIsEditModalOpen(false);
                      }
                    } catch (err: any) {
                      Alert.alert('Save Failed', err?.message || 'Unable to save address details.');
                    } finally {
                      setIsSaving(false);
                    }
                  }}
                />
              )}
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* Info Modals */}
      <Modal visible={!!activeModal} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>
              {activeModal === 'privacy' && 'Privacy Policy'}
              {activeModal === 'terms' && 'Terms of Service'}
              {activeModal === 'consent' && 'Credit Bureau Consent'}
            </Text>
            <Text style={styles.modalBody}>
              {activeModal === 'privacy' &&
                'Loan Point values your privacy. Your personal and financial information is used solely to evaluate loan options, verify eligibility, and submit applications to RBI-approved lending partners.'}
              {activeModal === 'terms' &&
                'By using Loan Point Mobile, you agree to our terms of service. Loan approvals and interest rates are determined by partnering banks and NBFCs based on underwriting criteria.'}
              {activeModal === 'consent' &&
                'You consent to Loan Point retrieving your credit score and report from authorized credit rating agencies (CIBIL, Experian, Equifax, CRIF High Mark) to calculate loan eligibility.'}
            </Text>
            <TouchableOpacity
              style={styles.modalCloseBtn}
              onPress={() => setActiveModal(null)}
              activeOpacity={0.8}
            >
              <Text style={styles.modalCloseText}>Close</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  profileBannerContainer: {
    width: '100%',
    backgroundColor: '#ffffff',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  profileBannerImage: {
    width: SCREEN_WIDTH,
    height: Math.round(SCREEN_WIDTH * (341 / 1024)),
  },

  container: {
    padding: 16,
    paddingBottom: 40,
    backgroundColor: colors.background,
  },
  card: {
    backgroundColor: colors.white,
    borderRadius: 0,
    padding: 16,
    borderWidth: 1,
    borderColor: colors.border,
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 6,
    elevation: 2,
    marginBottom: 16,
  },
  /* 1. Profile Summary Spotlight Hero Card */
  headerHeroCard: {
    position: 'relative',
    overflow: 'hidden',
    backgroundColor: "#002e75", borderWidth: 1.5, borderColor: "#004aad",
    borderRadius: 18,
    padding: 20,
    shadowColor: colors.cardNavyFrom,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.25,
    shadowRadius: 12,
    elevation: 6,
    marginBottom: 16,
  },
  heroGlowCircle: {
    position: 'absolute',
    top: -50,
    right: -50,
    width: 140,
    height: 140,
    borderRadius: 70,
    backgroundColor: 'rgba(0, 142, 204, 0.2)',
  },
  userHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    marginBottom: 16,
  },
  avatarHaloWrapper: {
    alignItems: 'center',
    justifyContent: 'center',
    padding: 3,
    borderRadius: 36,
    borderWidth: 2,
    borderColor: 'rgba(0, 142, 204, 0.4)',
  },
  avatar: {
    width: 58,
    height: 58,
    borderRadius: 29,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: 'rgba(255, 255, 255, 0.4)',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.2,
    shadowRadius: 6,
    elevation: 4,
  },
  avatarText: {
    color: colors.white,
    fontSize: 20,
    fontWeight: '900',
    letterSpacing: 0.5,
  },
  userInfo: {
    flex: 1,
  },
  customerBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(255, 255, 255, 0.15)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    alignSelf: 'flex-start',
    marginBottom: 4,
  },
  customerBadgeDot: {
    width: 5,
    height: 5,
    borderRadius: 2.5,
    backgroundColor: '#38bdf8',
  },
  customerBadgeText: {
    fontSize: 9,
    fontWeight: '800',
    color: '#bae6fd',
    letterSpacing: 0.5,
  },
  userName: {
    fontSize: 19,
    fontWeight: '900',
    color: colors.white,
    letterSpacing: -0.2,
  },
  userMobile: {
    fontSize: 13,
    color: '#e0f2fe',
    marginTop: 2,
    fontWeight: '600',
  },
  userCity: {
    fontSize: 12,
    color: '#93c5fd',
    marginTop: 2,
    fontWeight: '700',
  },
  editProfileBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ffd700',
    borderWidth: 1,
    borderColor: '#eab308',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 9,
    gap: 8,
  },
  editIconCircle: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: colors.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  editProfileBtnText: {
    fontSize: 12.5,
    fontWeight: '800',
    color: colors.white,
    flex: 1,
  },
  section: {
    marginBottom: 16,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
    paddingHorizontal: 2,
  },
  sectionHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  tileIcon3D: {
    width: 26,
    height: 26,
    borderRadius: 8,
    backgroundColor: '#f0f9ff',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: '#bae6fd',
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1.5 },
    shadowOpacity: 0.1,
    shadowRadius: 2.5,
    elevation: 2,
  },
  tileSheenHighlight: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: '50%',
    backgroundColor: 'rgba(255, 255, 255, 0.55)',
    borderTopLeftRadius: 8,
    borderTopRightRadius: 8,
  },
  fieldIcon3D: {
    width: 28,
    height: 28,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1.5 },
    shadowOpacity: 0.08,
    shadowRadius: 2,
    elevation: 2,
  },
  fieldSheen: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: '50%',
    backgroundColor: 'rgba(255, 255, 255, 0.5)',
    borderTopLeftRadius: 8,
    borderTopRightRadius: 8,
  },
  sectionIconBox: {
    width: 24,
    height: 24,
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: colors.primaryDeep,
    letterSpacing: -0.2,
  },
  changeActionLink: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.primary,
  },
  regInfoCard: {
    backgroundColor: colors.white,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 14,
    paddingVertical: 4,
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 5,
    elevation: 2,
  },
  regInfoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 12,
    gap: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
  },
  regInfoLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flexShrink: 0,
  },
  fieldIconBox: {
    width: 28,
    height: 28,
    borderRadius: 7,
    alignItems: 'center',
    justifyContent: 'center',
  },
  regInfoLabel: {
    fontSize: 12.5,
    color: '#475569',
    fontWeight: '700',
  },
  regInfoRight: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 6,
  },
  regInfoValue: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0f172a',
    textAlign: 'right',
  },
  lockedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: '#ecfdf5',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 5,
    borderWidth: 1,
    borderColor: '#a7f3d0',
  },
  lockedBadgeText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#065f46',
  },
  menuCard: {
    backgroundColor: colors.white,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 14,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 2,
  },
  menuRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
  },
  menuLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  menuIconWrap: {
    width: 32,
    height: 32,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  menuLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.text,
  },
  menuText: {
    fontSize: 13,
    color: colors.textMuted,
    fontWeight: '500',
  },
  switchRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
  },
  switchLabelWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  switchLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.text,
  },
  actionSection: {
    marginTop: 8,
    gap: 10,
  },
  adminAccessBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primaryLight,
    borderWidth: 1,
    borderColor: colors.primaryBorder,
    paddingVertical: 13,
    borderRadius: 14,
    gap: 8,
    shadowColor: colors.primary,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 2,
  },
  adminAccessText: {
    fontSize: 13,
    fontWeight: '800',
    color: colors.primary,
  },
  logoutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#fef2f2',
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: '#fca5a5',
    paddingVertical: 13,
    gap: 8,
    shadowColor: colors.danger,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 2,
  },
  logoutText: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.danger,
  },
  resetBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    paddingHorizontal: 16,
    backgroundColor: colors.surfaceSubtle,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    marginTop: 4,
  },
  resetText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.textMuted,
  },
  versionText: {
    fontSize: 11,
    color: colors.textLight,
    textAlign: 'center',
    marginTop: 16,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.4)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: colors.white,
    borderTopLeftRadius: 18,
    borderTopRightRadius: 18,
    padding: 20,
  },
  modalTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.text,
    marginBottom: 8,
  },
  modalBody: {
    fontSize: 13,
    color: colors.textMuted,
    lineHeight: 18,
    marginBottom: 16,
  },
  modalCloseBtn: {
    backgroundColor: colors.primary,
    paddingVertical: 12,
    borderRadius: 8,
    alignItems: 'center',
  },
  modalCloseText: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.white,
  },

  // EDIT MODAL STYLES
  editBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.6)',
    justifyContent: 'flex-end',
  },
  editModalCard: {
    backgroundColor: '#ffffff',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    maxHeight: '90%',
    padding: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.15,
    shadowRadius: 12,
    elevation: 8,
  },
  editModalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
    paddingBottom: 12,
    marginBottom: 14,
  },
  editModalTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#0f172a',
  },
  editModalSub: {
    fontSize: 12,
    color: '#64748b',
    marginTop: 2,
  },
  editModalCloseBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#f1f5f9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  editModalScroll: {
    marginBottom: 10,
  },
  lockedNoticeBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#f0fdf4',
    borderWidth: 1,
    borderColor: '#bbf7d0',
    borderRadius: 10,
    padding: 10,
    marginBottom: 14,
  },
  lockedNoticeText: {
    flex: 1,
    fontSize: 11,
    color: '#15803d',
    lineHeight: 15,
    fontWeight: '500',
  },
  fieldGroup: {
    marginBottom: 14,
  },
  fieldLabelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  fieldLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: '#334155',
    marginBottom: 6,
  },
  fieldHint: {
    fontSize: 11,
    color: '#94a3b8',
  },
  inputBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ffffff',
    borderWidth: 1.5,
    borderColor: '#cbd5e1',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: Platform.OS === 'ios' ? 12 : 8,
  },
  inputBoxDisabled: {
    backgroundColor: '#f1f5f9',
    borderColor: '#e2e8f0',
  },
  inputDisabledText: {
    flex: 1,
    fontSize: 13,
    fontWeight: '600',
    color: '#64748b',
  },
  inputBoxActive: {
    borderColor: 'colors.primary',
  },
  inputBoxError: {
    borderColor: '#ef4444',
    backgroundColor: '#fff5f5',
  },
  textInputField: {
    flex: 1,
    fontSize: 13,
    fontWeight: '600',
    color: '#0f172a',
    padding: 0,
    backgroundColor: 'transparent',
    borderWidth: 0,
    ...(Platform.OS === 'web' ? ({ outlineStyle: 'none', outlineWidth: 0 } as any) : {}),
  },

  currencyPrefix: {
    fontSize: 14,
    fontWeight: '700',
    color: '#16a34a',
    marginRight: 6,
  },
  pickerTriggerBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: 'colors.primaryLight',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: 'colors.primaryBorder',
  },
  pickerTriggerBtnText: {
    fontSize: 11,
    fontWeight: '700',
    color: 'colors.primary',
  },
  cityErrorAlert: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#fef2f2',
    borderColor: '#fecaca',
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    marginTop: 4,
  },
  cityErrorAlertText: {
    fontSize: 11,
    color: '#dc2626',
    fontWeight: '600',
  },
  autoSuggestCard: {
    backgroundColor: '#ffffff',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: 'colors.primaryBorder',
    marginTop: 4,
    overflow: 'hidden',
    elevation: 2,
  },
  autoSuggestItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
  },
  autoSuggestCityName: {
    fontSize: 12,
    fontWeight: '700',
    color: '#0f172a',
  },
  autoSuggestStateName: {
    fontSize: 10,
    color: '#64748b',
  },
  allCitiesCard: {
    backgroundColor: '#ffffff',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#cbd5e1',
    marginTop: 4,
    overflow: 'hidden',
  },
  cityDropdownOption: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
  },
  cityDropdownText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#0f172a',
  },
  cityDropdownSub: {
    fontSize: 10,
    color: '#64748b',
  },
  dropdownValueText: {
    flex: 1,
    fontSize: 13,
    fontWeight: '700',
    color: '#0f172a',
  },
  empDropdownMenu: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: 'colors.primaryBorder',
    marginTop: 6,
    overflow: 'hidden',
    elevation: 3,
  },
  empOptionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
  },
  empOptionRowActive: {
    backgroundColor: 'colors.primaryLight',
  },
  empOptionText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#334155',
  },
  empOptionTextActive: {
    color: 'colors.primaryDark',
    fontWeight: '800',
  },
  editErrorAlert: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#fef2f2',
    borderWidth: 1,
    borderColor: '#fecaca',
    borderRadius: 10,
    padding: 10,
    marginBottom: 12,
  },
  editErrorText: {
    flex: 1,
    fontSize: 12,
    color: '#dc2626',
    fontWeight: '600',
  },
  editSuccessAlert: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#ecfdf5',
    borderWidth: 1,
    borderColor: '#a7f3d0',
    borderRadius: 10,
    padding: 10,
    marginBottom: 12,
  },
  editSuccessText: {
    flex: 1,
    fontSize: 12,
    color: '#059669',
    fontWeight: '700',
  },
  saveBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'colors.primary',
    borderRadius: 12,
    paddingVertical: 14,
    gap: 8,
    marginTop: 6,
    marginBottom: 20,
    shadowColor: 'colors.primary',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 4,
  },
  saveBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#ffffff',
  },
  domainSuggestBox: {
    marginTop: 6,
    backgroundColor: '#f8fafc',
    padding: 8,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  domainSuggestTitle: {
    fontSize: 11,
    fontWeight: '700',
    color: '#64748b',
    marginBottom: 6,
  },
  domainChip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'colors.primaryLight',
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: 'colors.primaryBorder',
  },
  domainChipAt: {
    fontSize: 12,
    fontWeight: '800',
    color: 'colors.primary',
    marginRight: 2,
  },
  domainChipText: {
    fontSize: 11,
    fontWeight: '700',
    color: 'colors.primaryDark',
  },

  /* STEPPER PROGRESS TRACKER CARD */
  stepperCard: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 16,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    shadowColor: '#1e3a8a',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.08,
    shadowRadius: 10,
    elevation: 3,
  },
  stepperHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  stepperHeaderLeft: {
    gap: 3,
  },
  stepperProgressBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#eff6ff',
    alignSelf: 'flex-start',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#bfdbfe',
  },
  stepperBadgeText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#1d4ed8',
    letterSpacing: 0.5,
  },
  stepperTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: '#0f172a',
  },
  stepStartBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#2563eb',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    shadowColor: '#2563eb',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 2,
  },
  stepStartBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#ffffff',
  },
  stepperProgressBarBg: {
    height: 7,
    backgroundColor: '#f1f5f9',
    borderRadius: 6,
    overflow: 'hidden',
    marginBottom: 14,
  },
  stepperProgressBarFill: {
    height: '100%',
    backgroundColor: '#2563eb',
    borderRadius: 6,
  },
  stepperMilestonesRow: {
    flexDirection: 'row',
    gap: 8,
  },
  stepMilestonePill: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#f8fafc',
    padding: 8,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  stepMilestonePillDone: {
    backgroundColor: '#f0fdf4',
    borderColor: '#bbf7d0',
  },
  stepMilestoneCircle: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: '#cbd5e1',
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepMilestoneCircleDone: {
    backgroundColor: '#16a34a',
  },
  stepMilestoneNumber: {
    fontSize: 11,
    fontWeight: '800',
    color: '#475569',
  },
  stepMilestoneTitle: {
    fontSize: 11,
    fontWeight: '700',
    color: '#475569',
  },
  stepMilestoneTitleDone: {
    color: '#15803d',
  },
  stepMilestoneSub: {
    fontSize: 10,
    color: '#94a3b8',
    marginTop: 1,
  },

  /* MODAL STEPPER INDICATORS & WIZARD ACTIONS */
  modalStepTrackerBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f8fafc',
    borderRadius: 12,
    padding: 6,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    gap: 6,
  },
  modalStepIndicator: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 8,
    borderRadius: 8,
  },
  modalStepIndicatorActive: {
    backgroundColor: '#ffffff',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.08,
    shadowRadius: 2,
    elevation: 2,
  },
  modalStepIndicatorPassed: {},
  modalStepDot: {
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: '#e2e8f0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalStepDotActive: {
    backgroundColor: '#2563eb',
  },
  modalStepDotPassed: {
    backgroundColor: '#16a34a',
  },
  modalStepDotText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#64748b',
  },
  modalStepDotTextActive: {
    color: '#ffffff',
  },
  modalStepLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: '#94a3b8',
  },
  modalStepLabelActive: {
    color: '#0f172a',
    fontWeight: '800',
  },
  modalStepLabelPassed: {
    color: '#15803d',
    fontWeight: '700',
  },

  stepInfoCallout: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    backgroundColor: '#eff6ff',
    borderRadius: 12,
    padding: 12,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#bfdbfe',
  },
  stepInfoCalloutTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: '#1e40af',
  },
  stepInfoCalloutSub: {
    fontSize: 11,
    color: '#3b82f6',
    marginTop: 2,
    lineHeight: 16,
  },

  wizardActionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 14,
    marginBottom: 24,
  },
  wizardBackBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#f1f5f9',
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#cbd5e1',
  },
  wizardBackBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#475569',
  },
  wizardNextBtn: {
    flex: 2,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#2563eb',
    paddingVertical: 14,
    paddingHorizontal: 18,
    borderRadius: 12,
    shadowColor: '#2563eb',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.3,
    shadowRadius: 6,
    elevation: 3,
  },
  wizardNextBtnText: {
    fontSize: 14,
    fontWeight: '800',
    color: '#ffffff',
  },
  wizardSubmitBtn: {
    flex: 2,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#16a34a',
    paddingVertical: 14,
    paddingHorizontal: 18,
    borderRadius: 12,
    shadowColor: '#16a34a',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.3,
    shadowRadius: 6,
    elevation: 3,
  },
  wizardSubmitBtnText: {
    fontSize: 14,
    fontWeight: '800',
    color: '#ffffff',
  },
});

