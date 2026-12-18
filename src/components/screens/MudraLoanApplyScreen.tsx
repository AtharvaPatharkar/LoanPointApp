import React, { useState, useEffect } from 'react';
import {
  StyleSheet,
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  KeyboardAvoidingView,
  Image,
  Dimensions,
  Modal,
  FlatList,
  Alert,
  ActivityIndicator,
  Linking,
} from 'react-native';
import {
  Ionicons,
  Feather,
  MaterialCommunityIcons,
  FontAwesome5,
} from '@expo/vector-icons';
import { UserProfile, LoanApplication } from '../../types';
import { loanService } from '../../services/loanService';
import { cityLocationService, CityResultItem } from '../../services/cityLocationService';
import { BankLogo } from '../common/BankLogo';
import { COMPANY_INFO } from '../../data/mockData';
import { LoanIcon } from '../common/LoanIcon';
import { isUserDocUploaded, findUserDocument, getLatestApplicationForType, parseApplicationPurposeData } from '../../utils/formPreFill';
import { LoanDocItemRow } from '../common/LoanDocItemRow';
import { LoanStep1BasicDetails, LoanStep1Data } from '../common/LoanStep1BasicDetails';
import { ProfileKycStepsContent, ProfileKycFormData } from '../common/ProfileKycStepsContent';
import { buildUpdatedUserProfile, syncStep1ProfileChanges } from '../../utils/profileKycMapper';
import { OtherDocumentUploadCard } from '../common/OtherDocumentUploadCard';
import { dbSyncService } from '../../services/dbSyncService';
import { DocumentViewPreviewModal } from '../common/DocumentViewPreviewModal';
import { CalendarPickerModal } from '../common/CalendarPickerModal';
import { DocumentItem } from '../../types';
import { documentService } from '../../services/documentService';
import { Platform } from 'react-native';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

interface MudraLoanApplyScreenProps {
  user: UserProfile | null;
  onUserUpdated?: (updated: UserProfile) => void;
  onSuccess: (newApp: LoanApplication) => void;
  onCancel: () => void;
}

interface UploadedDocState {
  panCard: boolean;
  aadhaarCard: boolean;
  businessProofUdyam: boolean;
  machineryStockQuotation: boolean;
  bankStatements: boolean;
  projectOutline: boolean;
  photograph: boolean;
}

export const MudraLoanApplyScreen: React.FC<MudraLoanApplyScreenProps> = ({
  user,
  onUserUpdated,
  onSuccess,
  onCancel,
}) => {
  const [currentStep, setCurrentStep] = useState<1 | 2 | 3 | 4 | 5 | 6>(1);
  const [step1SavedData, setStep1SavedData] = useState<LoanStep1Data | null>(null);

  // Check previous application for this loan type
  const [existingPastApp, setExistingPastApp] = useState<LoanApplication | null>(null);

  useEffect(() => {
    const apps = loanService.getApplications();
    const past = getLatestApplicationForType(apps, 'mudra');
    if (past) {
      setExistingPastApp(past);
      const parsedPurpose = parseApplicationPurposeData(past.remarks || (past as any).purpose);
      if (!requiredLoanAmount && past.requestedAmount) {
        setRequiredLoanAmount(`₹${past.requestedAmount.toLocaleString('en-IN')}`);
      }
      if (!loanTenure && past.tenureMonths) {
        setLoanTenure(`${past.tenureMonths} Months`);
      }
      if (!bankPreference && (past.bankName || parsedPurpose['bank'])) {
        setBankPreference(past.bankName || parsedPurpose['bank']);
      }
      if (!mudraTier && parsedPurpose['scheme tier']) {
        setMudraTier(parsedPurpose['scheme tier']);
      }
      if (!enterpriseName && parsedPurpose['unit']) {
        setEnterpriseName(parsedPurpose['unit']);
      }
      if (!activitySector && parsedPurpose['sector']) {
        setActivitySector(parsedPurpose['sector']);
      }
      if (!loanPurpose && parsedPurpose['purpose']) {
        setLoanPurpose(parsedPurpose['purpose']);
      }
      if (parsedPurpose['mudra card']) {
        setMudraCardRequired(parsedPurpose['mudra card'] === 'Yes' ? 'Yes' : 'No');
      }
    }
  }, []);

  // ---------------- STEP 1: Basic Details ----------------
  const [fullName, setFullName] = useState<string>(user?.name && user.name !== 'Valued Customer' ? user.name : '');
  const [mobileNumber, setMobileNumber] = useState<string>(user?.mobile || '');
  const [emailId, setEmailId] = useState<string>(user?.email || '');
  const [dob, setDob] = useState<string>(user?.dob || '');
  const [city, setCity] = useState<string>(user?.city || '');
  const [socialCategory, setSocialCategory] = useState<string>(user?.socialCategory || '');
  const [isAgreedStep1, setIsAgreedStep1] = useState<boolean>(true);

  // ---------------- STEP 2: Enterprise / Activity Details ----------------
  const [enterpriseName, setEnterpriseName] = useState<string>(user?.enterpriseName || user?.registeredBusiness || user?.companyName || '');
  const [enterpriseActivity, setEnterpriseActivity] = useState<string>(user?.enterpriseActivity || '');
  const [activitySector, setActivitySector] = useState<string>(user?.activitySector || user?.industrySector || '');
  const [businessPremises, setBusinessPremises] = useState<string>(user?.businessPremises || '');
  const [businessVintage, setBusinessVintage] = useState<string>(user?.businessVintage || user?.workExperience || '');
  const [hasUdyamNumber, setHasUdyamNumber] = useState<'Yes' | 'No'>((user?.hasUdyamNumber as 'Yes' | 'No') || (user?.udyamRegNumber ? 'Yes' : 'No'));
  const [udyamRegNumber, setUdyamRegNumber] = useState<string>(user?.udyamRegNumber || '');

  // ---------------- STEP 3: Govt subsidy Tier & Financing Details ----------------
  const [mudraTier, setMudraTier] = useState<string>(user?.mudraTier || '');
  const [requiredLoanAmount, setRequiredLoanAmount] = useState<string>(user?.requiredLoanAmount || '');
  const [loanTenure, setLoanTenure] = useState<string>('');
  const [loanPurpose, setLoanPurpose] = useState<string>('');
  const [bankPreference, setBankPreference] = useState<string>(user?.salaryBank || '');
  const [mudraCardRequired, setMudraCardRequired] = useState<'Yes' | 'No'>((user?.mudraCardRequired as 'Yes' | 'No') || 'No');

  // Sync fields from user database data if user prop updates after mount
  useEffect(() => {
    if (!user) return;
    if (!enterpriseName && (user.enterpriseName || user.registeredBusiness || user.companyName)) setEnterpriseName(user.enterpriseName || user.registeredBusiness || user.companyName || '');
    if (!enterpriseActivity && user.enterpriseActivity) setEnterpriseActivity(user.enterpriseActivity);
    if (!activitySector && (user.activitySector || user.industrySector)) setActivitySector(user.activitySector || user.industrySector || '');
    if (!businessPremises && user.businessPremises) setBusinessPremises(user.businessPremises);
    if (!businessVintage && (user.businessVintage || user.workExperience)) setBusinessVintage(user.businessVintage || user.workExperience || '');
    if (!udyamRegNumber && user.udyamRegNumber) setUdyamRegNumber(user.udyamRegNumber);
    if (!mudraTier && user.mudraTier) setMudraTier(user.mudraTier);
    if (!bankPreference && user.salaryBank) setBankPreference(user.salaryBank);
  }, [user]);

  // ---------------- STEP 4: Documents (Pre-fill ONLY if authentic document exists in database) ----------------
  const [panNumber, setPanNumber] = useState<string>(user?.panNumber || '');
  const [aadhaarNumber, setAadhaarNumber] = useState<string>(user?.aadhaarNumber || '');
  const [uploadedDocs, setUploadedDocs] = useState<UploadedDocState>({
    panCard: isUserDocUploaded(user, 'pan_card', ['pan']),
    aadhaarCard: isUserDocUploaded(user, 'aadhaar_card', ['aadhaar', 'uidai']),
    businessProofUdyam: isUserDocUploaded(user, 'business_proof_udyam', ['udyam', 'shop act', 'registration', 'msme']),
    machineryStockQuotation: isUserDocUploaded(user, 'machinery_stock_quotation', ['quotation', 'invoice', 'machinery', 'stock']),
    bankStatements: isUserDocUploaded(user, 'bank_statement', ['statement', 'passbook']),
    projectOutline: isUserDocUploaded(user, 'project_outline', ['project', 'outline', 'report']),
    photograph: isUserDocUploaded(user, 'passport_photo', ['photo', 'passport']),
  });

  const uploadedCount = Object.values(uploadedDocs).filter(Boolean).length;
  const totalDocsCount = Object.keys(uploadedDocs).length;

  // ---------------- STEP 5: Final Confirmation & Submission ----------------
  const [isFinalConfirmed, setIsFinalConfirmed] = useState<boolean>(true);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [submittedApp, setSubmittedApp] = useState<LoanApplication | null>(null);
  const [submittedDateString, setSubmittedDateString] = useState<string>('');

  // Calendar & Document Preview & Upload State
  const [showDobCalendar, setShowDobCalendar] = useState<boolean>(false);
  const [previewDoc, setPreviewDoc] = useState<DocumentItem | null>(null);
  const [showPreviewModal, setShowPreviewModal] = useState<boolean>(false);
  const [isDocUploading, setIsDocUploading] = useState<boolean>(false);

  const handleViewDocument = (doc: DocumentItem) => {
    setPreviewDoc(doc);
    setShowPreviewModal(true);
  };

  const syncDocKeyToState = (docKey: string) => {
    setUploadedDocs((prev) => {
      const next = { ...prev };
      if (docKey === 'pan_card') next.panCard = true;
      else if (docKey === 'aadhaar_card') next.aadhaarCard = true;
      else if (docKey === 'machinery_stock_quotation') next.machineryStockQuotation = true;
      else if (docKey === 'business_proof_udyam') next.businessProofUdyam = true;
      else if (docKey === 'bank_statement') next.bankStatements = true;
      else if (docKey === 'project_outline') next.projectOutline = true;
      else if (docKey === 'passport_photo') next.photograph = true;
      return next;
    });
  };

  const handleUploadOrReuploadDoc = (docKey: string, defaultTitle: string, category: DocumentItem['category']) => {
    if (Platform.OS === 'web' && typeof document !== 'undefined') {
      const input = document.createElement('input');
      input.type = 'file';
      input.accept = '.pdf,.jpg,.jpeg,.png,image/*,application/pdf';
      input.onchange = async (e: Event) => {
        const target = e.target as HTMLInputElement;
        const file = target?.files?.[0];
        if (!file) return;

        const validation = documentService.validateFile({
          name: file.name,
          size: file.size,
          type: file.type || 'application/pdf',
        });

        if (!validation.valid) {
          Alert.alert('Invalid File', validation.error || 'Please select a valid PDF, JPG, or PNG under 5MB.');
          return;
        }

        setIsDocUploading(true);
        const reader = new FileReader();
        reader.onload = async () => {
          try {
            const newDoc = await documentService.uploadDocument(
              {
                name: defaultTitle || file.name,
                size: file.size,
                type: file.type || 'application/pdf',
                uri: reader.result as string,
              },
              category,
              user?.mobile,
              docKey
            );
            if (user) {
              if (!user.documents) user.documents = [];
              const idx = user.documents.findIndex((d) => d.docKey === docKey || d.name.toLowerCase().includes(docKey.replace(/_/g, ' ')));
              if (idx >= 0) {
                user.documents[idx] = newDoc;
              } else {
                user.documents.push(newDoc);
              }
            }
            syncDocKeyToState(docKey);
            Alert.alert('Success', `"${defaultTitle}" uploaded successfully!`);
          } catch {
            Alert.alert('Error', 'Document upload failed. Please try again.');
          } finally {
            setIsDocUploading(false);
          }
        };
        reader.readAsDataURL(file);
      };
      input.click();
      return;
    }

    Alert.alert(
      'Upload Document',
      `Upload authentic file for ${defaultTitle}:`,
      [
        {
          text: 'Choose Document (PDF/Doc)',
          onPress: async () => {
            try {
              const DocumentPicker = require('expo-document-picker');
              const res = await DocumentPicker.getDocumentAsync({
                type: ['application/pdf', 'image/*'],
                copyToCacheDirectory: true,
              });
              if (res.canceled || !res.assets || res.assets.length === 0) return;
              const asset = res.assets[0];
              setIsDocUploading(true);
              const newDoc = await documentService.uploadDocument(
                {
                  name: defaultTitle || asset.name,
                  size: asset.size || 0,
                  type: asset.mimeType || 'application/pdf',
                  uri: asset.uri,
                },
                category,
                user?.mobile,
                docKey
              );
              if (user) {
                if (!user.documents) user.documents = [];
                const idx = user.documents.findIndex((d) => d.docKey === docKey || d.name.toLowerCase().includes(docKey.replace(/_/g, ' ')));
                if (idx >= 0) {
                  user.documents[idx] = newDoc;
                } else {
                  user.documents.push(newDoc);
                }
              }
              syncDocKeyToState(docKey);
              Alert.alert('Success', `"${defaultTitle}" uploaded successfully!`);
            } catch (err) {
              Alert.alert('Error', 'Unable to pick or upload document.');
            } finally {
              setIsDocUploading(false);
            }
          },
        },
        {
          text: 'Take Photo / Choose Photo',
          onPress: async () => {
            try {
              const ImagePicker = require('expo-image-picker');
              const res = await ImagePicker.launchImageLibraryAsync({
                mediaTypes: ImagePicker.MediaTypeOptions.Images,
                quality: 0.8,
              });
              if (res.canceled || !res.assets || res.assets.length === 0) return;
              const asset = res.assets[0];
              setIsDocUploading(true);
              const newDoc = await documentService.uploadDocument(
                {
                  name: `${defaultTitle}.jpg`,
                  size: asset.fileSize || 0,
                  type: 'image/jpeg',
                  uri: asset.uri,
                },
                category,
                user?.mobile,
                docKey
              );
              if (user) {
                if (!user.documents) user.documents = [];
                const idx = user.documents.findIndex((d) => d.docKey === docKey || d.name.toLowerCase().includes(docKey.replace(/_/g, ' ')));
                if (idx >= 0) {
                  user.documents[idx] = newDoc;
                } else {
                  user.documents.push(newDoc);
                }
              }
              syncDocKeyToState(docKey);
              Alert.alert('Success', `"${defaultTitle}" photo uploaded successfully!`);
            } catch (err) {
              Alert.alert('Error', 'Unable to choose photo.');
            } finally {
              setIsDocUploading(false);
            }
          },
        },
        { text: 'Cancel', style: 'cancel' },
      ]
    );
  };

  // ---------------- Modals State ----------------
  const [showCityModal, setShowCityModal] = useState<boolean>(false);
  const [showActivityModal, setShowActivityModal] = useState<boolean>(false);
  const [showSectorModal, setShowSectorModal] = useState<boolean>(false);
  const [showMudraTierModal, setShowMudraTierModal] = useState<boolean>(false);
  const [showAmountModal, setShowAmountModal] = useState<boolean>(false);
  const [showTenureModal, setShowTenureModal] = useState<boolean>(false);
  const [showBankModal, setShowBankModal] = useState<boolean>(false);

  // City Search
  const [citySearch, setCitySearch] = useState<string>('');
  const [allCities, setAllCities] = useState<CityResultItem[]>(cityLocationService.getFallbackCities());

  // Error validation
  const [formError, setFormError] = useState<string | null>(null);

  const activities = [
    'Small Manufacturing / Artisan Unit',
    'Retail Kirana / Grocery / General Store',
    'Service Enterprise (Salon / Repair / Tech)',
    'Food Processing / Sweet Mart / Bakery',
    'Transport Vehicle (Auto / Delivery Van)',
    'Custom',
  ];

  const activitySectors = [
    'Textile / Apparel / Tailoring',
    'Food Products & Dairy',
    'Small Scale Engineering / Welding',
    'Carpentry / Furniture Works',
    'Printing & Stationary',
    'Beauty & Wellness Services',
    'Custom',
  ];

  const mudraTiers = [
    'Shishu (Loans up to ₹50,000)',
    'Kishore (₹50,000 to ₹5,00,000)',
    'Tarun (₹5,00,000 to ₹10,00,000)',
    'Custom',
  ];

  const amountOptions = [
    '₹50,000 (Shishu Limit)',
    '₹1,00,000',
    '₹2,00,000',
    '₹3,50,000',
    '₹5,00,000 (Kishore Limit)',
    '₹7,50,000',
    '₹10,00,000 (Tarun Limit)',
    'Custom',
  ];

  const tenureOptions = [
    '1 Year (12 Months)',
    '2 Years (24 Months)',
    '3 Years (36 Months)',
    '5 Years (60 Months)',
    'Custom',
  ];

  const mudraBanks = [
    'Bank of Maharashtra',
    'State Bank of India',
    'Canara Bank',
    'Punjab National Bank',
    'Union Bank of India',
    'Maharashtra Gramin Bank',
    'Custom',
  ];

  const [customActivity, setCustomActivity] = useState<string>('');
  const [customSector, setCustomSector] = useState<string>('');
  const [customMudraTier, setCustomMudraTier] = useState<string>('');
  const [customLoanAmount, setCustomLoanAmount] = useState<string>('');
  const [customTenure, setCustomTenure] = useState<string>('');
  const [customBank, setCustomBank] = useState<string>('');

  useEffect(() => {
    if (!citySearch.trim()) {
      setAllCities(cityLocationService.getFallbackCities());
    } else {
      const filtered = cityLocationService
        .getFallbackCities()
        .filter(
          (c) =>
            c.city.toLowerCase().includes(citySearch.toLowerCase()) ||
            c.state.toLowerCase().includes(citySearch.toLowerCase())
        );
      setAllCities(filtered);
    }
  }, [citySearch]);

  const handleStep1Continue = () => {
    setFormError(null);
    if (!fullName.trim()) {
      setFormError('Please enter entrepreneur full name');
      return;
    }
    const cleanMobile = mobileNumber.replace(/\D/g, '');
    if (cleanMobile.length !== 10) {
      setFormError('Please enter a valid 10-digit mobile number');
      return;
    }
    // City is optional
    if (!isAgreedStep1) {
      setFormError('Please accept terms & conditions');
      return;
    }
    setCurrentStep(3);
  };

  const handleStep2Continue = () => {
    setFormError(null);
    if (!enterpriseName.trim()) {
      setFormError('Please enter enterprise unit name');
      return;
    }
    setCurrentStep(4);
  };

  const handleStep3Continue = () => {
    setFormError(null);
    setCurrentStep(5);
  };

  const handleStep4Continue = () => {
    setFormError(null);
    if (panNumber.trim() && panNumber.trim().length !== 10) {
      setFormError('PAN Number must be 10 characters (e.g. ABCDE1234F)');
      return;
    }
    const cleanAadhaar = aadhaarNumber.replace(/\D/g, '');
    const isMaskedValid = (cleanAadhaar.length === 4 && (aadhaarNumber.includes('XXXX') || aadhaarNumber.includes('xxxx')));
    if (cleanAadhaar && cleanAadhaar.length !== 12 && !isMaskedValid) {
      setFormError('Aadhaar Number must be 12 digits');
      return;
    }
    // Re-sync uploadedDocs state from user.documents
    setUploadedDocs({
      panCard: isUserDocUploaded(user, 'pan_card', ['pan']),
      aadhaarCard: isUserDocUploaded(user, 'aadhaar_card', ['aadhaar', 'uidai']),
      businessProofUdyam: isUserDocUploaded(user, 'business_proof_udyam', ['udyam', 'shop act', 'registration', 'msme']),
      machineryStockQuotation: isUserDocUploaded(user, 'machinery_stock_quotation', ['quotation', 'invoice', 'machinery', 'stock']),
      bankStatements: isUserDocUploaded(user, 'bank_statement', ['statement', 'passbook']),
      projectOutline: isUserDocUploaded(user, 'project_outline', ['project', 'outline', 'report']),
      photograph: isUserDocUploaded(user, 'passport_photo', ['photo', 'passport']),
    });
    setCurrentStep(6);
  };

  const handleFinalSubmit = async () => {
    setFormError(null);
    if (!isFinalConfirmed) {
      setFormError('Please confirm verification checkbox to submit your application');
      return;
    }

    setIsSubmitting(true);
    try {
      const cleanMobile = mobileNumber.replace(/\D/g, '');
      const numericAmount = parseInt(requiredLoanAmount.replace(/[^0-9]/g, ''), 10) || 350000;
      const tenureMatch = loanTenure.match(/(\d+)\s*Months/);
      const tenureMonths = tenureMatch ? parseInt(tenureMatch[1], 10) : 36;

      const app = await loanService.submitEnquiry({
        loanType: 'mudra',
        applicantName: fullName.trim(),
        mobile: cleanMobile,
        requestedAmount: numericAmount,
        tenureMonths: tenureMonths,
        monthlyIncome: user?.monthlyIncome && user.monthlyIncome > 0 ? user.monthlyIncome : (() => { throw new Error('Please complete your Monthly Income in Step 2 (User KYC) before submitting.'); })(),
        employmentType: 'Self-Employed',
        city: city.trim(),
        panNumber: panNumber.trim().toUpperCase() || undefined,
        aadhaarNumber: aadhaarNumber.replace(/\D/g, '') || undefined,
        bankName: bankPreference || undefined,
        companyName: enterpriseName.trim() || undefined,
        workExperience: businessVintage.trim() || undefined,
        salaryBank: bankPreference || undefined,
        dob: dob.trim() || undefined,
        socialCategory: socialCategory || undefined,
        enterpriseName: enterpriseName.trim() || undefined,
        enterpriseActivity: enterpriseActivity.trim() || undefined,
        activitySector: activitySector.trim() || undefined,
        businessPremises: businessPremises || undefined,
        hasUdyamNumber: hasUdyamNumber,
        udyamRegNumber: udyamRegNumber.trim().toUpperCase() || undefined,
        mudraTier: mudraTier || undefined,
        mudraCardRequired: mudraCardRequired,
        purpose: `Govt Subsidy Loan (PMMY) | Scheme Tier: ${mudraTier} | Unit: ${enterpriseName.trim()} (${enterpriseActivity}) | Sector: ${activitySector} | Purpose: ${loanPurpose} | Bank: ${bankPreference} | Govt subsidy Card: ${mudraCardRequired}`,
      });

      const now = new Date();
      const dateStr = now.toLocaleDateString('en-GB', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      });
      const timeStr = now.toLocaleTimeString('en-US', {
        hour: '2-digit',
        minute: '2-digit',
        hour12: true,
      });
      setSubmittedDateString(`${dateStr}, ${timeStr}`);
      setSubmittedApp(app);
      setIsSubmitting(false);
    } catch (err: unknown) {
      setIsSubmitting(false);
      setFormError(err instanceof Error ? err.message : 'Submission failed');
    }
  };

  const handleToggleDocUpload = (key: keyof UploadedDocState) => {
    setUploadedDocs((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const stepsList = [
    { num: 1, label: 'Basic Details' },
    { num: 2, label: 'User KYC' },
    { num: 3, label: 'Enterprise' },
    { num: 4, label: 'Govt subsidy Tier' },
    { num: 5, label: 'Documents' },
    { num: 6, label: 'Submit' },
  ];

  return (
    <View style={styles.screen}>
      {/* 1. Header Bar */}
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => {
            if (submittedApp) {
              onCancel();
            } else if (currentStep > 1) {
              setFormError(null);
              setCurrentStep((prev) => (prev - 1) as 1 | 2 | 3 | 4 | 5 | 6);
            } else {
              onCancel();
            }
          }}
          activeOpacity={0.7}
        >
          <Ionicons name="chevron-back" size={26} color="#0f172a" />
        </TouchableOpacity>

        <View style={styles.headerCenter}>
          <Image
            source={require('../../../assets/logo/loan-point-logo.png')}
            style={styles.headerLogo}
            resizeMode="contain"
          />
        </View>

        <View style={styles.headerPlaceholder} />
      </View>

      <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding" keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 48}>
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {/* 2. Hero Section: Top Banner with assets/inner-banner/mudra-inner.png */}
          <View style={styles.heroBannerImageContainer}>
            <Image
              source={require('../../../assets/inner-banner/mudra-inner.png')}
              style={styles.heroBannerImage}
              resizeMode="contain"
            />
          </View>

          {/* 3. 5-Step Tracker */}
          {!submittedApp && (
            <View style={styles.stepperContainer}>
              <View style={styles.stepperTrack}>
                {stepsList.map((st, index) => {
                  const isCompleted = currentStep > st.num;
                  const isActive = currentStep === st.num;
                  return (
                    <React.Fragment key={st.num}>
                      <View style={styles.stepItem}>
                        {isCompleted ? (
                          <View style={[styles.stepCircle, styles.stepCircleCompleted]}>
                            <Ionicons name="checkmark" size={16} color="#ffffff" />
                          </View>
                        ) : (
                          <View style={[styles.stepCircle, isActive && styles.stepCircleActive]}>
                            <Text style={isActive ? styles.stepCircleTextActive : styles.stepCircleText}>
                              {st.num}
                            </Text>
                          </View>
                        )}
                        <Text
                          style={
                            isActive
                              ? styles.stepLabelActive
                              : isCompleted
                                ? styles.stepLabelCompleted
                                : styles.stepLabel
                          }
                          numberOfLines={1}
                        >
                          {`Step ${st.num}`}
                        </Text>
                      </View>
                      {index < stepsList.length - 1 && (
                        <View
                          style={[
                            styles.stepLine,
                            currentStep > st.num && styles.stepLineActive,
                          ]}
                        />
                      )}
                    </React.Fragment>
                  );
                })}
              </View>
            </View>
          )}

          {/* Re-application alert banner if previous application exists */}
          {existingPastApp && !submittedApp && (
            <View style={styles.reapplyBanner}>
              <View style={styles.reapplyIconWrap}>
                <MaterialCommunityIcons name="history" size={22} color="#004aad" />
              </View>
              <View style={styles.reapplyTextCol}>
                <Text style={styles.reapplyTitle}>Existing Govt Subsidy Loan Application Found</Text>
                <Text style={styles.reapplySubtitle}>
                  You previously submitted on {existingPastApp.submissionDate} (Status: <Text style={styles.reapplyStatusHighlight}>{existingPastApp.status}</Text>). We have auto-filled your details below for your convenience.
                </Text>
              </View>
            </View>
          )}

          {/* Error Box */}
          {!!formError && (
            <View style={styles.errorBox}>
              <Ionicons name="alert-circle" size={18} color="#dc2626" />
              <Text style={styles.errorText}>{formError}</Text>
            </View>
          )}

          {/* ---------------- STEP 1: Basic Details ---------------- */}
          {currentStep === 1 && (
            <LoanStep1BasicDetails
              user={user}
              initialData={step1SavedData || undefined}
              defaultLoanType="mudra"
              defaultLoanTypeName="Govt Subsidy Loan (PMMY)"
              onSaveAndContinue={(data) => {
                setStep1SavedData(data);
                setFullName(data.fullName);
                setEmailId(data.email);
                setCity(data.city);
                setCurrentStep(2);
              syncStep1ProfileChanges(user, {
                name: data.fullName,
                email: data.email,
                employmentType: data.employmentType,
                state: data.state,
                city: data.city,
                requiredLoanAmount: data.loanAmount,
              }, onUserUpdated);
              if (data.loanAmount) setRequiredLoanAmount(data.loanAmount);
              }}
              onApplyAndClose={(newApp) => {
                onSuccess(newApp);
              }}
            />
          )}
          {currentStep === 2 && !submittedApp && (
            <View style={styles.cardContainer}>
              <ProfileKycStepsContent
                user={user}
                isSaving={false}
                hideBasicFields={true}
                initialState={step1SavedData?.state || user?.state || user?.kycDetails?.state || ''}
                initialCity={step1SavedData?.city || user?.city || ''}
                onCancel={() => setCurrentStep(1)}
                onSaveProfile={async (data: ProfileKycFormData) => {
                  if (data.businessName) setEnterpriseName(data.businessName);
                  if (data.businessCategory) setActivitySector(data.businessCategory);
                  if (data.bizPremises) setBusinessPremises(data.bizPremises);
                  if (data.hasUdyam) setHasUdyamNumber(data.hasUdyam === 'Yes' ? 'Yes' : 'No');
                  if (data.udyamNumber) setUdyamRegNumber(data.udyamNumber);
                  if (data.bankName) setBankPreference(data.bankName);
                  if (data.panNumber) setPanNumber(data.panNumber);
                  if (data.aadhaarNumber) setAadhaarNumber(data.aadhaarNumber);
                  if (user) {
                    try {
                      const updated = buildUpdatedUserProfile(user, data, { preserveBasicFields: true });
                      await dbSyncService.updateUserProfile(updated);
                      onUserUpdated?.({ ...user, ...updated });
                    } catch {
                      // continue
                    }
                  }
                  setCurrentStep(3);
                }}
              />
            </View>
          )}



          {currentStep === 3 && !submittedApp && (
            <View style={styles.cardContainer}>
              <View style={styles.stepHeaderRow}>
                <View style={styles.stepHeaderIconBox}>
                  <MaterialCommunityIcons name="storefront-outline" size={22} color="#002e75" />
                </View>
                <View style={styles.stepHeaderTextCol}>
                  <Text style={styles.stepHeaderTitle}>Step 3 – Enterprise & Activity</Text>
                  <Text style={styles.stepHeaderSubtitle}>Micro unit name, sector & Udyam registration</Text>
                </View>
              </View>

              {/* Enterprise Name */}
              <View style={styles.fieldGroup}>
                <Text style={styles.fieldLabel}>
                  Enterprise / Shop / Unit Name <Text style={styles.asterisk}>*</Text>
                </Text>
                <View style={styles.inputWrapper}>
                  <View style={styles.inputIconBox}>
                    <MaterialCommunityIcons name="store" size={20} color="#64748b" />
                  </View>
                  <TextInput
                    style={styles.textInput}
                    placeholder="e.g. Patil Tailoring & Garment Works"
                    placeholderTextColor="#94a3b8"
                    value={enterpriseName}
                    onChangeText={setEnterpriseName}
                  />
                </View>
              </View>

              {/* Enterprise Activity */}
              <View style={styles.fieldGroup}>
                <Text style={styles.fieldLabel}>Activity Category <Text style={styles.asterisk}>*</Text></Text>
                <View style={styles.dropdownPickerBox}>
                  <View style={styles.inputIconBox}>
                    <MaterialCommunityIcons name="hammer-wrench" size={18} color="#64748b" />
                  </View>
                  <TextInput style={[styles.dropdownPickerText, { flex: 1 }]} value={enterpriseActivity} onChangeText={setEnterpriseActivity} placeholder="Enter value" placeholderTextColor="#94a3b8" /></View>
                {enterpriseActivity === 'Custom' && (
                  <TextInput style={[styles.dropdownPickerBox, { marginTop: 8, color: '#0f172a', fontSize: 13.5, fontWeight: '600' }]} value={customActivity} onChangeText={setCustomActivity} placeholder="Enter business activity" placeholderTextColor="#94a3b8" />
                )}
              </View>

              {/* Sector / Trade */}
              <View style={styles.fieldGroup}>
                <Text style={styles.fieldLabel}>Trade Sector</Text>
                <View style={styles.dropdownPickerBox}>
                  <View style={styles.inputIconBox}>
                    <MaterialCommunityIcons name="tag-outline" size={18} color="#64748b" />
                  </View>
                  <TextInput style={[styles.dropdownPickerText, { flex: 1 }]} value={activitySector} onChangeText={setActivitySector} placeholder="Enter value" placeholderTextColor="#94a3b8" /></View>
                {activitySector === 'Custom' && (
                  <TextInput style={[styles.dropdownPickerBox, { marginTop: 8, color: '#0f172a', fontSize: 13.5, fontWeight: '600' }]} value={customSector} onChangeText={setCustomSector} placeholder="Enter sector" placeholderTextColor="#94a3b8" />
                )}
              </View>

              {/* Business Premises & Vintage Row */}
              <View style={styles.rowTwoCols}>
                <View style={[styles.fieldGroup, { flex: 1, marginRight: 8 }]}>
                  <Text style={styles.fieldLabel}>Shop Premises</Text>
                  <View style={styles.inputWrapper}>
                    <TextInput
                      style={styles.textInput}
                      placeholder="Rented / Owned"
                      placeholderTextColor="#94a3b8"
                      value={businessPremises}
                      onChangeText={setBusinessPremises}
                    />
                  </View>
                </View>

                <View style={[styles.fieldGroup, { flex: 1, marginLeft: 8 }]}>
                  <Text style={styles.fieldLabel}>Vintage / Experience</Text>
                  <View style={styles.inputWrapper}>
                    <TextInput
                      style={styles.textInput}
                      placeholder="e.g. 2 - 3 Years"
                      placeholderTextColor="#94a3b8"
                      value={businessVintage}
                      onChangeText={setBusinessVintage}
                    />
                  </View>
                </View>
              </View>

              {/* Udyam Aadhar Question */}
              <View style={styles.fieldGroup}>
                <Text style={styles.fieldLabel}>Do you hold Udyam Aadhar / MSME Registration?</Text>
                <View style={styles.segmentRow}>
                  <TouchableOpacity
                    style={[
                      styles.segmentButton,
                      hasUdyamNumber === 'Yes' && styles.segmentButtonActive,
                    ]}
                    onPress={() => setHasUdyamNumber('Yes')}
                    activeOpacity={0.8}
                  >
                    <Ionicons
                      name={hasUdyamNumber === 'Yes' ? 'radio-button-on' : 'radio-button-off'}
                      size={16}
                      color={hasUdyamNumber === 'Yes' ? '#004aad' : '#94a3b8'}
                    />
                    <Text
                      style={[
                        styles.segmentButtonText,
                        hasUdyamNumber === 'Yes' && styles.segmentButtonTextActive,
                      ]}
                    >
                      Yes (Registered)
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[
                      styles.segmentButton,
                      hasUdyamNumber === 'No' && styles.segmentButtonActive,
                    ]}
                    onPress={() => setHasUdyamNumber('No')}
                    activeOpacity={0.8}
                  >
                    <Ionicons
                      name={hasUdyamNumber === 'No' ? 'radio-button-on' : 'radio-button-off'}
                      size={16}
                      color={hasUdyamNumber === 'No' ? '#004aad' : '#94a3b8'}
                    />
                    <Text
                      style={[
                        styles.segmentButtonText,
                        hasUdyamNumber === 'No' && styles.segmentButtonTextActive,
                      ]}
                    >
                      No (Assistance Needed)
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>

              {/* Udyam Number Input if Yes */}
              {hasUdyamNumber === 'Yes' && (
                <View style={styles.fieldGroup}>
                  <Text style={styles.fieldLabel}>Udyam Registration Number</Text>
                  <View style={styles.inputWrapper}>
                    <View style={styles.inputIconBox}>
                      <MaterialCommunityIcons name="card-bulleted-outline" size={20} color="#64748b" />
                    </View>
                    <TextInput
                      style={styles.textInput}
                      placeholder="e.g. UDYAM-MH-26-0012345"
                      placeholderTextColor="#94a3b8"
                      value={udyamRegNumber}
                      onChangeText={setUdyamRegNumber}
                    />
                  </View>
                </View>
              )}

              {/* Action Buttons */}
              <View style={styles.dualButtonRow}>
                <TouchableOpacity
                  style={styles.backStepButton}
                  onPress={() => setCurrentStep(1)}
                  activeOpacity={0.8}
                >
                  <Ionicons name="arrow-back" size={18} color="#002e75" />
                  <Text style={styles.backStepButtonText}>Back</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.primaryActionButton}
                  onPress={handleStep2Continue}
                  activeOpacity={0.85}
                >
                  <Text style={styles.primaryActionButtonText}>Continue to Govt subsidy Tier</Text>
                  <Ionicons name="arrow-forward" size={18} color="#002e75" />
                </TouchableOpacity>
              </View>
            </View>
          )}

          {/* ---------------- STEP 4: Govt subsidy Tier & Financing Details ---------------- */}
          {currentStep === 4 && !submittedApp && (
            <View style={styles.cardContainer}>
              <View style={styles.stepHeaderRow}>
                <View style={styles.stepHeaderIconBox}>
                  <MaterialCommunityIcons name="layers-outline" size={22} color="#002e75" />
                </View>
                <View style={styles.stepHeaderTextCol}>
                  <Text style={styles.stepHeaderTitle}>Step 4 – Govt subsidy Scheme & Limit</Text>
                  <Text style={styles.stepHeaderSubtitle}>Select Govt subsidy tier, loan amount & equipment purpose</Text>
                </View>
              </View>

              {/* Govt subsidy Tier */}
              <View style={styles.fieldGroup}>
                <Text style={styles.fieldLabel}>Govt subsidy Scheme Tier <Text style={styles.asterisk}>*</Text></Text>
                <View style={styles.dropdownPickerBox}>
                  <View style={styles.inputIconBox}>
                    <MaterialCommunityIcons name="medal-outline" size={18} color="#64748b" />
                  </View>
                  <TextInput style={[styles.dropdownPickerText, { flex: 1 }]} value={mudraTier} onChangeText={setMudraTier} placeholder="Enter value" placeholderTextColor="#94a3b8" /></View>
                {mudraTier === 'Custom' && (
                  <TextInput style={[styles.dropdownPickerBox, { marginTop: 8, color: '#0f172a', fontSize: 13.5, fontWeight: '600' }]} value={customMudraTier} onChangeText={setCustomMudraTier} placeholder="Enter subsidy scheme / tier" placeholderTextColor="#94a3b8" />
                )}
              </View>

              {/* Required Loan Amount */}
              <View style={styles.fieldGroup}>
                <Text style={styles.fieldLabel}>
                  Required Govt Subsidy Loan Amount <Text style={styles.asterisk}>*</Text>
                </Text>
                <View style={styles.dropdownPickerBox}>
                  <View style={styles.inputIconBox}>
                    <MaterialCommunityIcons name="currency-inr" size={20} color="#64748b" />
                  </View>
                  <TextInput style={[styles.dropdownPickerTextHighlight, { flex: 1 }]} value={requiredLoanAmount} onChangeText={setRequiredLoanAmount} placeholder="Enter value" placeholderTextColor="#94a3b8" /></View>
                {requiredLoanAmount === 'Custom' && (
                  <TextInput style={[styles.dropdownPickerBox, { marginTop: 8, color: '#0f172a', fontSize: 13.5, fontWeight: '600' }]} value={customLoanAmount} onChangeText={(t) => setCustomLoanAmount(t.replace(/\D/g, ''))} placeholder="Enter custom loan amount (₹)" placeholderTextColor="#94a3b8" keyboardType="numeric" />
                )}
              </View>

              {/* Equipment / Machinery Purpose */}
              <View style={styles.fieldGroup}>
                <Text style={styles.fieldLabel}>Purpose of Govt Subsidy Loan / Machinery to Buy</Text>
                <View style={styles.inputWrapper}>
                  <View style={styles.inputIconBox}>
                    <MaterialCommunityIcons name="cog-outline" size={20} color="#64748b" />
                  </View>
                  <TextInput
                    style={styles.textInput}
                    placeholder="e.g. Purchase of Sewing & Overlock Machines"
                    placeholderTextColor="#94a3b8"
                    value={loanPurpose}
                    onChangeText={setLoanPurpose}
                  />
                </View>
              </View>

              {/* Tenure & Bank Row */}
              <View style={styles.rowTwoCols}>
                <View style={[styles.fieldGroup, { flex: 1, marginRight: 8 }]}>
                  <Text style={styles.fieldLabel}>Tenure</Text>
                  <View style={styles.dropdownPickerBox}>
                    <TextInput style={[styles.dropdownPickerText, { flex: 1 }]} value={loanTenure} onChangeText={setLoanTenure} placeholder="Enter value" placeholderTextColor="#94a3b8" /></View>
                  {loanTenure === 'Custom' && (
                    <TextInput style={[styles.dropdownPickerBox, { marginTop: 8, color: '#0f172a', fontSize: 13, fontWeight: '600' }]} value={customTenure} onChangeText={(t) => setCustomTenure(t.replace(/\D/g, '').slice(0, 3))} placeholder="Tenure (months)" placeholderTextColor="#94a3b8" keyboardType="numeric" />
                  )}
                </View>

                <View style={[styles.fieldGroup, { flex: 1, marginLeft: 8 }]}>
                  <Text style={styles.fieldLabel}>Preferred Bank</Text>
                  <TouchableOpacity
                    style={styles.dropdownPickerBox}
                    onPress={() => setShowBankModal(true)}
                    activeOpacity={0.8}
                  >
                    <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1, gap: 6 }}>
                      {bankPreference ? (
                        <BankLogo bank={bankPreference} width={18} height={18} />
                      ) : null}
                      <Text style={styles.dropdownPickerText} numberOfLines={1}>{bankPreference}</Text>
                    </View>
                    <Ionicons name="chevron-down" size={14} color="#64748b" />
                  </TouchableOpacity>
                  {bankPreference === 'Custom' && (
                    <TextInput style={[styles.dropdownPickerBox, { marginTop: 8, color: '#0f172a', fontSize: 13, fontWeight: '600' }]} value={customBank} onChangeText={setCustomBank} placeholder="Enter bank name" placeholderTextColor="#94a3b8" />
                  )}
                </View>
              </View>

              {/* Govt subsidy Card Request */}
              <View style={styles.fieldGroup}>
                <Text style={styles.fieldLabel}>Do you require a Govt subsidy Debit Card for working capital?</Text>
                <View style={styles.segmentRow}>
                  <TouchableOpacity
                    style={[
                      styles.segmentButton,
                      mudraCardRequired === 'Yes' && styles.segmentButtonActive,
                    ]}
                    onPress={() => setMudraCardRequired('Yes')}
                    activeOpacity={0.8}
                  >
                    <Ionicons
                      name={mudraCardRequired === 'Yes' ? 'radio-button-on' : 'radio-button-off'}
                      size={16}
                      color={mudraCardRequired === 'Yes' ? '#004aad' : '#94a3b8'}
                    />
                    <Text
                      style={[
                        styles.segmentButtonText,
                        mudraCardRequired === 'Yes' && styles.segmentButtonTextActive,
                      ]}
                    >
                      Yes (Govt subsidy Card)
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[
                      styles.segmentButton,
                      mudraCardRequired === 'No' && styles.segmentButtonActive,
                    ]}
                    onPress={() => setMudraCardRequired('No')}
                    activeOpacity={0.8}
                  >
                    <Ionicons
                      name={mudraCardRequired === 'No' ? 'radio-button-on' : 'radio-button-off'}
                      size={16}
                      color={mudraCardRequired === 'No' ? '#004aad' : '#94a3b8'}
                    />
                    <Text
                      style={[
                        styles.segmentButtonText,
                        mudraCardRequired === 'No' && styles.segmentButtonTextActive,
                      ]}
                    >
                      Term Loan Only
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>

              {/* Action Buttons */}
              <View style={styles.dualButtonRow}>
                <TouchableOpacity
                  style={styles.backStepButton}
                  onPress={() => setCurrentStep(3)}
                  activeOpacity={0.8}
                >
                  <Ionicons name="arrow-back" size={18} color="#002e75" />
                  <Text style={styles.backStepButtonText}>Back</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.primaryActionButton}
                  onPress={handleStep3Continue}
                  activeOpacity={0.85}
                >
                  <Text style={styles.primaryActionButtonText}>Continue to Documents</Text>
                  <Ionicons name="arrow-forward" size={18} color="#002e75" />
                </TouchableOpacity>
              </View>
            </View>
          )}

          {/* ---------------- STEP 5: Documents Section ---------------- */}
          {currentStep === 5 && !submittedApp && (
            <View style={styles.cardContainer}>
              {/* Step 4 Banner Header matching reference format */}
              <View style={styles.step4BannerHeader}>
                <View style={styles.step4UploadIconBox}>
                  <Feather name="upload" size={24} color="#002e75" />
                </View>
                <View style={styles.step4BannerTextCol}>
                  <Text style={styles.step4BannerTitle}>Step 5 – Upload Documents</Text>
                  <Text style={styles.step4BannerSubtitle}>
                    Upload clear and valid documents for faster loan approval
                  </Text>
                </View>
              </View>

              {/* List of 7 Required Documents matching reference design */}
              <View style={styles.docsListContainer}>
                {/* Row 1: PAN Card (Mandatory) */}
                <LoanDocItemRow
                  title="Applicant PAN Card"
                  subtitle="Copy of applicant PAN Card (Front Side)"
                  isMandatory
                  iconNode={
                    <View style={styles.panBadgeFrame}>
                      <Text style={styles.panBadgeText}>PAN</Text>
                      <View style={styles.panBadgeLineLong} />
                      <View style={styles.panBadgeLineLong} />
                    </View>
                  }
                  uploadedDoc={findUserDocument(user, 'pan_card', ['pan'])}
                  onView={handleViewDocument}
                  onUploadOrReupload={() => handleUploadOrReuploadDoc('pan_card', 'Applicant PAN Card', 'Identity Proof')}
                />
                <View style={styles.docDivider} />

                {/* Row 2: Aadhaar Card (Mandatory) */}
                <LoanDocItemRow
                  title="Applicant Aadhaar Card"
                  subtitle="Front & Back (Both Sides)"
                  isMandatory
                  iconNode={
                    <View style={styles.aadhaarBadgeFrame}>
                      <Ionicons name="sunny-outline" size={14} color="#dc2626" />
                      <Text style={styles.aadhaarBadgeLabel}>AADHAAR</Text>
                    </View>
                  }
                  uploadedDoc={findUserDocument(user, 'aadhaar_card', ['aadhaar', 'uidai'])}
                  onView={handleViewDocument}
                  onUploadOrReupload={() => handleUploadOrReuploadDoc('aadhaar_card', 'Applicant Aadhaar Card', 'Identity Proof')}
                />
                <View style={styles.docDivider} />

                {/* Row 3: Machinery / Stock Quotation (Mandatory) */}
                <LoanDocItemRow
                  title="Machinery / Stock Quotation"
                  subtitle="Proforma invoice / quotation for equipment, plant machinery or inventory"
                  isMandatory
                  iconNode={
                    <View style={styles.genericDocCircle}>
                      <MaterialCommunityIcons name="cog-outline" size={20} color="#004aad" />
                    </View>
                  }
                  uploadedDoc={findUserDocument(user, 'machinery_stock_quotation', ['machinery', 'quotation', 'equipment', 'stock'])}
                  onView={handleViewDocument}
                  onUploadOrReupload={() => handleUploadOrReuploadDoc('machinery_stock_quotation', 'Machinery / Stock Quotation', 'Other')}
                />
                <View style={styles.docDivider} />

                {/* Row 4: Udyam Aadhar / Business Registration */}
                <LoanDocItemRow
                  title="Udyam Aadhar / Business Registration"
                  subtitle="MSME Udyam registration / Shop Act license / Partnership deed (if registered)"
                  iconNode={
                    <View style={styles.genericDocCircle}>
                      <MaterialCommunityIcons name="certificate-outline" size={20} color="#004aad" />
                    </View>
                  }
                  uploadedDoc={findUserDocument(user, 'business_proof_udyam', ['udyam', 'msme', 'shop act', 'business registration'])}
                  onView={handleViewDocument}
                  onUploadOrReupload={() => handleUploadOrReuploadDoc('business_proof_udyam', 'Udyam Registration', 'Other')}
                />
                <View style={styles.docDivider} />

                {/* Row 5: Bank Statements */}
                <LoanDocItemRow
                  title="Bank Statements"
                  subtitle="Last 6 months' bank statements (Operating account / Savings)"
                  iconNode={
                    <View style={styles.bankDocSquare}>
                      <Ionicons name="business" size={14} color="#004aad" />
                      <View style={styles.bankSquareBottom}>
                        <Text style={styles.bankSquareBottomText}>BANK</Text>
                      </View>
                    </View>
                  }
                  uploadedDoc={findUserDocument(user, 'bank_statement', ['statement', 'passbook'])}
                  onView={handleViewDocument}
                  onUploadOrReupload={() => handleUploadOrReuploadDoc('bank_statement', 'Bank Statement', 'Income Proof')}
                />
                <View style={styles.docDivider} />

                {/* Row 6: Project Outline / Business Plan */}
                <LoanDocItemRow
                  title="Project Outline"
                  subtitle="Brief business activity profile / estimated sales & costs"
                  iconNode={
                    <View style={styles.genericDocCircle}>
                      <MaterialCommunityIcons name="file-chart-outline" size={20} color="#004aad" />
                    </View>
                  }
                  uploadedDoc={findUserDocument(user, 'project_outline', ['project', 'outline', 'business plan', 'profile'])}
                  onView={handleViewDocument}
                  onUploadOrReupload={() => handleUploadOrReuploadDoc('project_outline', 'Project Outline', 'Other')}
                />
                <View style={styles.docDivider} />

                {/* Row 7: Photograph (Applicant) */}
                <LoanDocItemRow
                  title="Photograph (Applicant)"
                  subtitle="Recent passport-size photo (clear and front facing)"
                  iconNode={
                    <View style={styles.photoDocFrame}>
                      <Ionicons name="person" size={18} color="#004aad" />
                    </View>
                  }
                  uploadedDoc={findUserDocument(user, 'passport_photo', ['photo', 'passport'])}
                  onView={handleViewDocument}
                  onUploadOrReupload={() => handleUploadOrReuploadDoc('passport_photo', 'Passport Size Photo', 'Identity Proof')}
                />
                <OtherDocumentUploadCard
                  otherDocs={(user?.documents || []).filter((d) => d.docKey?.startsWith('other_') || d.category === 'Other')}
                  onView={handleViewDocument}
                  onReupload={(doc) => handleUploadOrReuploadDoc(doc.docKey || `other_${Date.now()}`, doc.name, 'Other')}
                  onRemove={async (doc) => {
                    if (user?.mobile && doc.id) {
                      await dbSyncService.deleteUserDocument(user.mobile, doc.id);
                    }
                  }}
                  onUpload={(name) => handleUploadOrReuploadDoc(`other_${Date.now()}`, name, 'Other')}
                />
              </View>

              {/* Safe & Secure Bottom Card */}
              <View style={styles.safeSecureCard}>
                <View style={styles.safeShieldIconBox}>
                  <Ionicons name="shield-checkmark" size={26} color="#16a34a" />
                </View>
                <View style={styles.safeSecureTextCol}>
                  <Text style={styles.safeSecureTitle}>Your documents are 100% safe & secure</Text>
                  <Text style={styles.safeSecureSubtitle}>
                    We use bank-level encryption and share your documents only with our lending partners for loan processing.
                  </Text>
                </View>
              </View>

              {/* Bottom Actions Row matching reference */}
              <View style={styles.dualButtonRow}>
                <TouchableOpacity
                  style={styles.backStepButton}
                  onPress={() => setCurrentStep(4)}
                  activeOpacity={0.8}
                >
                  <Ionicons name="arrow-back" size={18} color="#002e75" />
                  <Text style={styles.backStepButtonText}>Back</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.primaryActionButton}
                  onPress={handleStep4Continue}
                  activeOpacity={0.85}
                >
                  <Text style={styles.primaryActionButtonText}>Submit Application</Text>
                  <Ionicons name="arrow-forward" size={18} color="#002e75" />
                </TouchableOpacity>
              </View>
            </View>
          )}

          {/* ---------------- STEP 5: Review & Submit ---------------- */}
          {currentStep === 6 && !submittedApp && (
            <View style={styles.cardContainer}>
              <View style={styles.stepHeaderRow}>
                <View style={styles.stepHeaderIconBox}>
                  <MaterialCommunityIcons name="file-document-edit-outline" size={24} color="#002e75" />
                </View>
                <View style={styles.stepHeaderTextCol}>
                  <Text style={styles.stepHeaderTitle}>Step 6 – Submit Application</Text>
                  <Text style={styles.stepHeaderSubtitle}>
                    Please review your details and submit your Govt subsidy loan application.
                  </Text>
                </View>
              </View>

              {/* Summary Card */}
              <View style={styles.summaryCard}>
                <View style={styles.summaryCardHeader}>
                  <Text style={styles.summaryCardTitle}>Application Summary</Text>
                  <TouchableOpacity
                    style={styles.editButtonPill}
                    onPress={() => setCurrentStep(1)}
                    activeOpacity={0.8}
                  >
                    <Feather name="edit-2" size={14} color="#004aad" />
                    <Text style={styles.editButtonText}>Edit</Text>
                  </TouchableOpacity>
                </View>

                <View style={styles.summaryTable}>
                  <View style={styles.summaryRow}>
                    <View style={styles.rowLabelCol}>
                      <Ionicons name="person-outline" size={16} color="#0f172a" style={styles.rowIcon} />
                      <Text style={styles.summaryLabel}>Entrepreneur</Text>
                    </View>
                    <Text style={styles.summaryColon}>:</Text>
                    <Text style={styles.summaryValue}>{fullName}</Text>
                  </View>

                  <View style={styles.summaryRow}>
                    <View style={styles.rowLabelCol}>
                      <Ionicons name="call-outline" size={16} color="#0f172a" style={styles.rowIcon} />
                      <Text style={styles.summaryLabel}>Mobile Number</Text>
                    </View>
                    <Text style={styles.summaryColon}>:</Text>
                    <Text style={styles.summaryValue}>+91 {mobileNumber}</Text>
                  </View>

                  <View style={styles.summaryRow}>
                    <View style={styles.rowLabelCol}>
                      <MaterialCommunityIcons name="store" size={16} color="#0f172a" style={styles.rowIcon} />
                      <Text style={styles.summaryLabel}>Enterprise Name</Text>
                    </View>
                    <Text style={styles.summaryColon}>:</Text>
                    <Text style={styles.summaryValue}>{enterpriseName}</Text>
                  </View>

                  <View style={styles.summaryRow}>
                    <View style={styles.rowLabelCol}>
                      <MaterialCommunityIcons name="medal-outline" size={16} color="#0f172a" style={styles.rowIcon} />
                      <Text style={styles.summaryLabel}>Govt subsidy Scheme</Text>
                    </View>
                    <Text style={styles.summaryColon}>:</Text>
                    <Text style={styles.summaryValue}>{mudraTier}</Text>
                  </View>

                  <View style={styles.summaryRow}>
                    <View style={styles.rowLabelCol}>
                      <MaterialCommunityIcons name="bank" size={16} color="#0f172a" style={styles.rowIcon} />
                      <Text style={styles.summaryLabel}>Bank Preference</Text>
                    </View>
                    <Text style={styles.summaryColon}>:</Text>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flex: 1, minWidth: 0 }}>
                      {bankPreference ? <BankLogo bank={bankPreference} width={18} height={18} /> : null}
                      <Text style={styles.summaryValue} numberOfLines={1} ellipsizeMode="tail">
                        {bankPreference || 'Primary Bank'}
                      </Text>
                    </View>
                  </View>

                  <View style={styles.summaryRow}>
                    <View style={styles.rowLabelCol}>
                      <MaterialCommunityIcons name="currency-inr" size={16} color="#0f172a" style={styles.rowIcon} />
                      <Text style={styles.summaryLabel}>Required Amount</Text>
                    </View>
                    <Text style={styles.summaryColon}>:</Text>
                    <Text style={styles.summaryValueHighlight}>{requiredLoanAmount}</Text>
                  </View>

                  <View style={styles.summaryRow}>
                    <View style={styles.rowLabelCol}>
                      <Ionicons name="calendar-outline" size={16} color="#0f172a" style={styles.rowIcon} />
                      <Text style={styles.summaryLabel}>Tenure</Text>
                    </View>
                    <Text style={styles.summaryColon}>:</Text>
                    <Text style={styles.summaryValue}>{loanTenure}</Text>
                  </View>
                </View>
              </View>

              {/* Uploaded Documents Grid */}
              <View style={styles.docsSummaryCard}>
                <View style={styles.docsSummaryHeader}>
                  <View style={styles.docsSummaryTitleRow}>
                    <MaterialCommunityIcons name="file-check-outline" size={18} color="#004aad" />
                    <Text style={styles.docsSummaryTitle}>
                      Uploaded Documents ({uploadedCount}/{totalDocsCount})
                    </Text>
                  </View>
                  <TouchableOpacity
                    style={styles.editAddButton}
                    onPress={() => setCurrentStep(5)}
                    activeOpacity={0.8}
                  >
                    <Feather name="edit-2" size={13} color="#004aad" />
                    <Text style={styles.editAddButtonText}>Edit / Add</Text>
                  </TouchableOpacity>
                </View>

                <View style={styles.docsGrid}>
                  <View style={styles.docGridCol}>
                    <View style={styles.docCheckItem}>
                      <MaterialCommunityIcons name="file-document-outline" size={16} color="#334155" />
                      <Text style={styles.docCheckText}>
                        PAN Card <Text style={styles.mandatoryBadge}>(Mandatory)</Text>
                      </Text>
                      <Ionicons
                        name={uploadedDocs.panCard ? 'checkmark-circle' : 'ellipse-outline'}
                        size={16}
                        color={uploadedDocs.panCard ? '#16a34a' : '#94a3b8'}
                        style={styles.checkIconEnd}
                      />
                    </View>

                    <View style={styles.docCheckItem}>
                      <MaterialCommunityIcons name="file-document-outline" size={16} color="#334155" />
                      <Text style={styles.docCheckText}>
                        Aadhaar Card <Text style={styles.mandatoryBadge}>(Mandatory)</Text>
                      </Text>
                      <Ionicons
                        name={uploadedDocs.aadhaarCard ? 'checkmark-circle' : 'ellipse-outline'}
                        size={16}
                        color={uploadedDocs.aadhaarCard ? '#16a34a' : '#94a3b8'}
                        style={styles.checkIconEnd}
                      />
                    </View>

                    <View style={styles.docCheckItem}>
                      <MaterialCommunityIcons name="tools" size={16} color="#334155" />
                      <Text style={styles.docCheckText}>
                        Machinery Quotation <Text style={styles.mandatoryBadge}>(Mandatory)</Text>
                      </Text>
                      <Ionicons
                        name={uploadedDocs.machineryStockQuotation ? 'checkmark-circle' : 'ellipse-outline'}
                        size={16}
                        color={uploadedDocs.machineryStockQuotation ? '#16a34a' : '#94a3b8'}
                        style={styles.checkIconEnd}
                      />
                    </View>

                    <View style={styles.docCheckItem}>
                      <MaterialCommunityIcons name="certificate-outline" size={16} color="#334155" />
                      <Text style={styles.docCheckText}>Udyam / Shop Act</Text>
                      <Ionicons
                        name={uploadedDocs.businessProofUdyam ? 'checkmark-circle' : 'ellipse-outline'}
                        size={16}
                        color={uploadedDocs.businessProofUdyam ? '#16a34a' : '#94a3b8'}
                        style={styles.checkIconEnd}
                      />
                    </View>
                  </View>

                  <View style={styles.docGridCol}>
                    <View style={styles.docCheckItem}>
                      <MaterialCommunityIcons name="bank-outline" size={16} color="#334155" />
                      <Text style={styles.docCheckText}>Bank Statements (6M)</Text>
                      <Ionicons
                        name={uploadedDocs.bankStatements ? 'checkmark-circle' : 'ellipse-outline'}
                        size={16}
                        color={uploadedDocs.bankStatements ? '#16a34a' : '#94a3b8'}
                        style={styles.checkIconEnd}
                      />
                    </View>

                    <View style={styles.docCheckItem}>
                      <MaterialCommunityIcons name="file-chart-outline" size={16} color="#334155" />
                      <Text style={styles.docCheckText}>Project Outline</Text>
                      <Ionicons
                        name={uploadedDocs.projectOutline ? 'checkmark-circle' : 'ellipse-outline'}
                        size={16}
                        color={uploadedDocs.projectOutline ? '#16a34a' : '#94a3b8'}
                        style={styles.checkIconEnd}
                      />
                    </View>

                    <View style={styles.docCheckItem}>
                      <MaterialCommunityIcons name="account-box-outline" size={16} color="#334155" />
                      <Text style={styles.docCheckText}>Photograph (Applicant)</Text>
                      <Ionicons
                        name={uploadedDocs.photograph ? 'checkmark-circle' : 'ellipse-outline'}
                        size={16}
                        color={uploadedDocs.photograph ? '#16a34a' : '#94a3b8'}
                        style={styles.checkIconEnd}
                      />
                    </View>
                  </View>
                </View>
              </View>

              {/* Legal Confirmation Checkbox */}
              <TouchableOpacity
                style={styles.declarationRow}
                onPress={() => setIsFinalConfirmed(!isFinalConfirmed)}
                activeOpacity={0.8}
              >
                <View style={[styles.finalCheckbox, isFinalConfirmed && styles.finalCheckboxChecked]}>
                  {isFinalConfirmed && <Ionicons name="checkmark" size={16} color="#ffffff" />}
                </View>
                <Text style={styles.declarationText}>
                  I hereby declare that the micro enterprise information and quotations provided are accurate. I authorize{' '}
                  <Text style={styles.declarationBold}>Loan Point</Text> to assist with Govt subsidy loan submission and bank branch liaison.
                </Text>
              </TouchableOpacity>

              {/* Bottom Actions */}
              <View style={styles.dualButtonRow}>
                <TouchableOpacity
                  style={styles.backStepButton}
                  onPress={() => setCurrentStep(5)}
                  disabled={isSubmitting}
                  activeOpacity={0.8}
                >
                  <Ionicons name="arrow-back" size={18} color="#002e75" />
                  <Text style={styles.backStepButtonText}>Back</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.submitBigButton, isSubmitting && styles.submitBigButtonDisabled]}
                  onPress={handleFinalSubmit}
                  disabled={isSubmitting}
                  activeOpacity={0.85}
                >
                  {isSubmitting ? (
                    <ActivityIndicator size="small" color="#002e75" />
                  ) : (
                    <>
                      <Text style={styles.submitBigButtonText}>Submit Application</Text>
                      <Ionicons name="arrow-forward" size={18} color="#002e75" />
                    </>
                  )}
                </TouchableOpacity>
              </View>
            </View>
          )}

          {/* ---------------- POST-SUBMIT SUCCESS VIEW ---------------- */}
          {submittedApp && (
            <View style={styles.successScreenWrapper}>
              <View style={styles.successCard}>
                <View style={styles.successCelebrationBadge}>
                  <Ionicons name="checkmark" size={38} color="#ffffff" />
                </View>

                <Text style={styles.successCardTitle}>Application Submitted Successfully!</Text>
                <Text style={styles.successCardSubtitle}>
                  Thank you for choosing Loan Point. Your Govt Subsidy Loan (PMMY) application has been received.
                </Text>

                {/* ID & Date Pill Cards */}
                <View style={styles.applicationIdPillRow}>
                  <View style={styles.appIdBox}>
                    <View style={styles.appIdIconWrap}>
                      <MaterialCommunityIcons name="file-document-outline" size={20} color="#004aad" />
                    </View>
                    <View style={styles.appIdTextWrap}>
                      <Text style={styles.appIdLabel}>Application ID</Text>
                      <Text style={styles.appIdValue} numberOfLines={1} ellipsizeMode="tail">
                        {submittedApp.id}
                      </Text>
                    </View>
                  </View>

                  <View style={styles.appIdBox}>
                    <View style={styles.appIdIconWrap}>
                      <Ionicons name="calendar-outline" size={20} color="#004aad" />
                    </View>
                    <View style={styles.appIdTextWrap}>
                      <Text style={styles.appIdLabel}>Submitted On</Text>
                      <Text style={styles.appIdDateValue} numberOfLines={1} ellipsizeMode="tail">
                        {submittedDateString || 'Today'}
                      </Text>
                    </View>
                  </View>
                </View>

                {/* 4-Step Lifecycle Tracker */}
                <View style={styles.lifecycleTrackerRow}>
                  <View style={styles.lifecycleNode}>
                    <View style={[styles.lifecycleCircle, styles.lifecycleCircleCompleted]}>
                      <Ionicons name="checkmark" size={16} color="#ffffff" />
                    </View>
                    <Text style={[styles.lifecycleLabel, styles.lifecycleLabelActive]}>Application Received</Text>
                  </View>

                  <View style={styles.lifecycleConnector} />

                  <View style={styles.lifecycleNode}>
                    <View style={styles.lifecycleCircle}>
                      <Ionicons name="search-outline" size={16} color="#64748b" />
                    </View>
                    <Text style={styles.lifecycleLabel}>Udyam & Unit Check</Text>
                  </View>

                  <View style={styles.lifecycleConnector} />

                  <View style={styles.lifecycleNode}>
                    <View style={styles.lifecycleCircle}>
                      <MaterialCommunityIcons name="bank-outline" size={16} color="#64748b" />
                    </View>
                    <Text style={styles.lifecycleLabel}>Bank Branch Review</Text>
                  </View>

                  <View style={styles.lifecycleConnector} />

                  <View style={styles.lifecycleNode}>
                    <View style={styles.lifecycleCircle}>
                      <MaterialCommunityIcons name="handshake-outline" size={16} color="#64748b" />
                    </View>
                    <Text style={styles.lifecycleLabel}>Disbursement & Card</Text>
                  </View>
                </View>

                {/* Relationship Manager Card */}
                <View style={styles.rmCard}>
                  <View style={styles.rmAvatarFrame}>
                    <Image
                      source={require('../../../assets/logo/arvind_patil.png')}
                      style={styles.rmImage}
                      resizeMode="cover"
                    />
                  </View>

                  <View style={styles.rmInfoCol}>
                    <Text style={styles.rmRoleLabel}>Your Relationship Manager</Text>
                    <Text style={styles.rmName}>Arvind Patil</Text>
                    <View style={styles.rmPhoneRow}>
                      <Ionicons name="call" size={14} color="#16a34a" />
                      <Text style={styles.rmPhoneNumber}>+91 95455 55999</Text>
                    </View>
                  </View>

                  <View style={styles.rmActionCol}>
                    <TouchableOpacity
                      style={styles.rmCallBtn}
                      onPress={() => Linking.openURL('tel:9545555999').catch(() => { })}
                      activeOpacity={0.8}
                    >
                      <Ionicons name="call" size={14} color="#002e75" />
                      <Text style={styles.rmCallBtnText}>Call Now</Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={styles.rmWhatsappBtn}
                      onPress={() => {
                        const msg = encodeURIComponent(
                          `Hello Arvind Patil, I submitted Govt Subsidy Loan Application ${submittedApp.id} for ${enterpriseName} (${mudraTier}). Please assist.`
                        );
                        Linking.openURL(`https://api.whatsapp.com/send?phone=9545555999&text=${msg}`).catch(() => { });
                      }}
                      activeOpacity={0.8}
                    >
                      <Ionicons name="logo-whatsapp" size={14} color="#ffffff" />
                      <Text style={styles.rmWhatsappBtnText}>WhatsApp</Text>
                    </TouchableOpacity>
                  </View>
                </View>

                {/* What's Next */}
                <View style={styles.whatsNextCard}>
                  <View style={styles.whatsNextBellWrap}>
                    <MaterialCommunityIcons name="bell-ring-outline" size={22} color="#f59e0b" />
                  </View>
                  <View style={styles.whatsNextTextWrap}>
                    <Text style={styles.whatsNextTitle}>What's Next?</Text>
                    <Text style={styles.whatsNextDesc}>
                      Our micro-enterprise loan counselor will prepare the bank branch Govt subsidy dossier and assist with immediate branch submission.
                    </Text>
                  </View>
                </View>

                {/* Success Action Buttons */}
                <View style={styles.successActionsRow}>
                  <TouchableOpacity
                    style={styles.goHomeBtn}
                    onPress={onCancel}
                    activeOpacity={0.8}
                  >
                    <Ionicons name="home-outline" size={18} color="#002e75" />
                    <Text style={styles.goHomeBtnText}>Go to Home</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={styles.trackAppBtn}
                    onPress={() => onSuccess(submittedApp)}
                    activeOpacity={0.85}
                  >
                    <MaterialCommunityIcons name="file-search-outline" size={18} color="#002e75" />
                    <Text style={styles.trackAppBtnText}>Track My Application</Text>
                  </TouchableOpacity>
                </View>
              </View>
            </View>
          )}
        </ScrollView>
      </KeyboardAvoidingView>

      {/* Calendar Picker Modal for DOB */}
      <CalendarPickerModal
        visible={showDobCalendar}
        currentDateStr={dob}
        onSelectDate={(selectedDate) => {
          setDob(selectedDate);
          setShowDobCalendar(false);
        }}
        onClose={() => setShowDobCalendar(false)}
      />

      {/* Document View Preview Modal */}
      <DocumentViewPreviewModal
        visible={showPreviewModal}
        doc={previewDoc}
        onClose={() => {
          setShowPreviewModal(false);
          setPreviewDoc(null);
        }}
      />

      {/* City Modal */}
      <Modal visible={showCityModal} animationType="slide" transparent onRequestClose={() => setShowCityModal(false)}>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalSheet}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Select Your City</Text>
              <TouchableOpacity onPress={() => setShowCityModal(false)}>
                <Ionicons name="close" size={24} color="#0f172a" />
              </TouchableOpacity>
            </View>
            <View style={styles.modalSearchBox}>
              <Ionicons name="search" size={18} color="#64748b" />
              <TextInput
                style={styles.modalSearchInput}
                placeholder="Search city, district or state..."
                placeholderTextColor="#94a3b8"
                value={citySearch}
                onChangeText={setCitySearch}
              />
            </View>
            <FlatList
              data={allCities}
              keyExtractor={(item) => `${item.city}-${item.state}`}
              renderItem={({ item }) => (
                <TouchableOpacity
                  style={styles.modalOptionItem}
                  onPress={() => {
                    setCity(`${item.city}, ${item.state}`);
                    setShowCityModal(false);
                  }}
                >
                  <Text style={styles.modalOptionText}>{item.city}, {item.state}</Text>
                </TouchableOpacity>
              )}
            />
          </View>
        </View>
      </Modal>

      {/* Activity Modal */}
      <Modal visible={showActivityModal} animationType="slide" transparent onRequestClose={() => setShowActivityModal(false)}>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalSheet}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Select Activity Category</Text>
              <TouchableOpacity onPress={() => setShowActivityModal(false)}>
                <Ionicons name="close" size={24} color="#0f172a" />
              </TouchableOpacity>
            </View>
            <FlatList
              data={activities}
              keyExtractor={(item) => item}
              renderItem={({ item }) => (
                <TouchableOpacity
                  style={styles.modalOptionItem}
                  onPress={() => {
                    setEnterpriseActivity(item);
                    setShowActivityModal(false);
                  }}
                >
                  <Text style={styles.modalOptionText}>{item}</Text>
                </TouchableOpacity>
              )}
            />
          </View>
        </View>
      </Modal>

      {/* Sector Modal */}
      <Modal visible={showSectorModal} animationType="slide" transparent onRequestClose={() => setShowSectorModal(false)}>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalSheet}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Select Trade Sector</Text>
              <TouchableOpacity onPress={() => setShowSectorModal(false)}>
                <Ionicons name="close" size={24} color="#0f172a" />
              </TouchableOpacity>
            </View>
            <FlatList
              data={activitySectors}
              keyExtractor={(item) => item}
              renderItem={({ item }) => (
                <TouchableOpacity
                  style={styles.modalOptionItem}
                  onPress={() => {
                    setActivitySector(item);
                    setShowSectorModal(false);
                  }}
                >
                  <Text style={styles.modalOptionText}>{item}</Text>
                </TouchableOpacity>
              )}
            />
          </View>
        </View>
      </Modal>

      {/* Govt subsidy Tier Modal */}
      <Modal visible={showMudraTierModal} animationType="slide" transparent onRequestClose={() => setShowMudraTierModal(false)}>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalSheet}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Select Govt subsidy Scheme Tier</Text>
              <TouchableOpacity onPress={() => setShowMudraTierModal(false)}>
                <Ionicons name="close" size={24} color="#0f172a" />
              </TouchableOpacity>
            </View>
            <FlatList
              data={mudraTiers}
              keyExtractor={(item) => item}
              renderItem={({ item }) => (
                <TouchableOpacity
                  style={styles.modalOptionItem}
                  onPress={() => {
                    setMudraTier(item);
                    setShowMudraTierModal(false);
                  }}
                >
                  <Text style={styles.modalOptionText}>{item}</Text>
                </TouchableOpacity>
              )}
            />
          </View>
        </View>
      </Modal>

      {/* Amount Modal */}
      <Modal visible={showAmountModal} animationType="slide" transparent onRequestClose={() => setShowAmountModal(false)}>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalSheet}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Select Loan Amount</Text>
              <TouchableOpacity onPress={() => setShowAmountModal(false)}>
                <Ionicons name="close" size={24} color="#0f172a" />
              </TouchableOpacity>
            </View>
            <FlatList
              data={amountOptions}
              keyExtractor={(item) => item}
              renderItem={({ item }) => (
                <TouchableOpacity
                  style={styles.modalOptionItem}
                  onPress={() => {
                    setRequiredLoanAmount(item);
                    setShowAmountModal(false);
                  }}
                >
                  <Text style={styles.modalOptionText}>{item}</Text>
                </TouchableOpacity>
              )}
            />
          </View>
        </View>
      </Modal>

      {/* Tenure Modal */}
      <Modal visible={showTenureModal} animationType="slide" transparent onRequestClose={() => setShowTenureModal(false)}>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalSheet}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Select Tenure</Text>
              <TouchableOpacity onPress={() => setShowTenureModal(false)}>
                <Ionicons name="close" size={24} color="#0f172a" />
              </TouchableOpacity>
            </View>
            <FlatList
              data={tenureOptions}
              keyExtractor={(item) => item}
              renderItem={({ item }) => (
                <TouchableOpacity
                  style={styles.modalOptionItem}
                  onPress={() => {
                    setLoanTenure(item);
                    setShowTenureModal(false);
                  }}
                >
                  <Text style={styles.modalOptionText}>{item}</Text>
                </TouchableOpacity>
              )}
            />
          </View>
        </View>
      </Modal>

      {/* Bank Modal */}
      <Modal visible={showBankModal} animationType="slide" transparent onRequestClose={() => setShowBankModal(false)}>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalSheet}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Select Bank</Text>
              <TouchableOpacity onPress={() => setShowBankModal(false)}>
                <Ionicons name="close" size={24} color="#0f172a" />
              </TouchableOpacity>
            </View>
            <FlatList
              data={mudraBanks}
              keyExtractor={(item) => item}
              renderItem={({ item }) => (
                <TouchableOpacity
                  style={[styles.modalOptionItem, { flexDirection: 'row', alignItems: 'center', gap: 10 }]}
                  onPress={() => {
                    setBankPreference(item);
                    setShowBankModal(false);
                  }}
                >
                  <BankLogo bank={item} width={26} height={26} />
                  <Text style={[styles.modalOptionText, { flex: 1 }]}>{item}</Text>
                  {bankPreference === item && (
                    <Ionicons name="checkmark-circle" size={20} color="#004aad" />
                  )}
                </TouchableOpacity>
              )}
            />
          </View>
        </View>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  heroBannerImageContainer: {
    width: '100%',
    backgroundColor: '#ffffff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroBannerImage: {
    width: SCREEN_WIDTH,
    height: Math.round(SCREEN_WIDTH * (341 / 1024)),
  },

  screen: {
    flex: 1,
    backgroundColor: '#f8fafc',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 10,
    backgroundColor: '#ffffff',
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
  },
  backButton: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerCenter: {
    alignItems: 'center',
  },
  headerLogo: {
    width: 140,
    height: 42,
  },
  headerPlaceholder: {
    width: 40,
  },
  scrollContent: {
    paddingBottom: 40,
  },
  heroBanner: {
    backgroundColor: '#002e75',
    marginHorizontal: 14,
    marginTop: 12,
    borderRadius: 20,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    overflow: 'hidden',
    position: 'relative',
    elevation: 3,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.12,
    shadowRadius: 6,
  },
  heroSunCircle: {
    position: 'absolute',
    right: -25,
    top: -20,
    width: 150,
    height: 150,
    borderRadius: 75,
    backgroundColor: '#ffd700',
    opacity: 0.88,
  },
  heroContentLeft: {
    flex: 1,
    paddingRight: 10,
    zIndex: 2,
  },
  heroTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: '#ffffff',
    letterSpacing: -0.3,
  },
  heroTitleYellow: {
    color: '#ffd700',
  },
  heroSubtitle: {
    fontSize: 12,
    color: '#e2e8f0',
    marginTop: 4,
    lineHeight: 16,
  },
  heroGraphicRight: {
    width: 82,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
    zIndex: 3,
  },
  avatarCircleFrame: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: 'rgba(0, 46, 117, 0.45)',
    borderWidth: 2.5,
    borderColor: '#ffffff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarPillBadge: {
    position: 'absolute',
    top: -8,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#001a45',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#ffd700',
    zIndex: 5,
  },
  avatarPillText: {
    color: '#ffd700',
    fontSize: 9,
    fontWeight: '800',
    marginLeft: 3,
  },
  thumbsUpBubble: {
    position: 'absolute',
    bottom: -4,
    right: 6,
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#ffd700',
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 3,
  },
  stepperContainer: {
    paddingVertical: 18,
    paddingHorizontal: 14,
    backgroundColor: '#ffffff',
  },
  stepperTrack: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  stepItem: {
    alignItems: 'center',
    flex: 1,
    minWidth: 0,
  },
  stepCircle: {
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: '#cbd5e1',
    backgroundColor: '#ffffff',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 5,
  },
  stepCircleActive: {
    borderColor: '#f59e0b',
    backgroundColor: '#fed7aa',
  },
  stepCircleCompleted: {
    borderColor: '#10b981',
    backgroundColor: '#10b981',
  },
  stepCircleText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#0f172a',
  },
  stepCircleTextActive: {
    fontSize: 12,
    fontWeight: '800',
    color: '#000000',
  },
  stepLabel: {
    fontSize: 10,
    color: '#64748b',
    fontWeight: '500',
    textAlign: 'center',
  },
  stepLabelActive: {
    fontSize: 10,
    color: '#000000',
    fontWeight: '800',
    textAlign: 'center',
  },
  stepLabelCompleted: {
    fontSize: 10,
    color: '#000000',
    fontWeight: '700',
    textAlign: 'center',
  },
  stepLine: {
    flex: 1,
    height: 1.5,
    backgroundColor: '#cbd5e1',
    marginHorizontal: 1,
    marginBottom: 16,
  },
  stepLineActive: {
    backgroundColor: '#10b981',
  },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fef2f2',
    borderWidth: 1,
    borderColor: '#fecaca',
    padding: 10,
    marginHorizontal: 14,
    marginTop: 10,
    borderRadius: 10,
  },
  errorText: {
    color: '#dc2626',
    fontSize: 12,
    marginLeft: 8,
    flex: 1,
    fontWeight: '600',
  },
  cardContainer: {
    backgroundColor: '#ffffff',
    marginHorizontal: 14,
    marginTop: 12,
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 3,
  },
  stepHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
  },
  stepHeaderIconBox: {
    width: 38,
    height: 38,
    borderRadius: 10,
    backgroundColor: '#eff6ff',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  stepHeaderTextCol: {
    flex: 1,
  },
  stepHeaderTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#002e75',
  },
  stepHeaderSubtitle: {
    fontSize: 12,
    color: '#64748b',
    marginTop: 2,
  },
  fieldGroup: {
    marginBottom: 14,
  },
  fieldLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: '#334155',
    marginBottom: 6,
  },
  asterisk: {
    color: '#dc2626',
  },
  inputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 10,
    paddingHorizontal: 10,
    height: 46,
  },
  inputIconBox: {
    marginRight: 8,
  },
  textInput: {
    flex: 1,
    fontSize: 14,
    color: '#0f172a',
    paddingVertical: 0,
  },
  rowTwoCols: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  dropdownPickerBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 10,
    paddingHorizontal: 10,
    height: 46,
  },
  dropdownPickerText: {
    flex: 1,
    fontSize: 13,
    color: '#0f172a',
    fontWeight: '500',
  },
  dropdownPickerTextHighlight: {
    flex: 1,
    fontSize: 14,
    color: '#004aad',
    fontWeight: '800',
  },
  segmentRow: {
    flexDirection: 'row',
    gap: 10,
  },
  segmentButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    paddingHorizontal: 8,
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: '#e2e8f0',
    backgroundColor: '#f8fafc',
  },
  segmentButtonActive: {
    borderColor: '#004aad',
    backgroundColor: '#eff6ff',
  },
  segmentButtonText: {
    fontSize: 12,
    color: '#64748b',
    fontWeight: '600',
    marginLeft: 6,
  },
  segmentButtonTextActive: {
    color: '#004aad',
    fontWeight: '700',
  },
  safetyStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f0fdf4',
    borderWidth: 1,
    borderColor: '#bbf7d0',
    padding: 10,
    borderRadius: 10,
    marginVertical: 10,
  },
  safetyIconBox: {
    marginRight: 8,
  },
  safetyTextBox: {
    flex: 1,
  },
  safetyTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: '#166534',
  },
  safetyDesc: {
    fontSize: 10,
    color: '#15803d',
    marginTop: 1,
  },
  consentRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginTop: 6,
    marginBottom: 14,
  },
  checkboxBox: {
    width: 18,
    height: 18,
    borderRadius: 4,
    borderWidth: 1.5,
    borderColor: '#94a3b8',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
    marginRight: 8,
    backgroundColor: '#ffffff',
  },
  checkboxBoxChecked: {
    backgroundColor: '#004aad',
    borderColor: '#004aad',
  },
  consentText: {
    flex: 1,
    fontSize: 11,
    color: '#64748b',
    lineHeight: 16,
  },
  consentLink: {
    color: '#004aad',
    fontWeight: '700',
    textDecorationLine: 'underline',
  },
  buttonRow: {
    marginTop: 6,
  },
  continueButton: {
    backgroundColor: '#ffd700',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 48,
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: 12,
    elevation: 2,
  },
  continueButtonText: {
    color: '#002e75',
    fontWeight: '800',
    fontSize: 14,
    marginRight: 6,
    flexShrink: 1,
    textAlign: 'center',
  },
  dualButtonRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 16,
    gap: 10,
  },
  backStepButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: '#cbd5e1',
    backgroundColor: '#ffffff',
  },
  backStepButtonText: {
    color: '#002e75',
    fontWeight: '700',
    fontSize: 14,
    marginLeft: 4,
  },
  primaryActionButton: {
    flex: 1,
    backgroundColor: '#ffd700',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 48,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 12,
    elevation: 2,
  },
  primaryActionButtonText: {
    color: '#002e75',
    fontWeight: '800',
    fontSize: 13.5,
    marginRight: 6,
    flexShrink: 1,
    textAlign: 'center',
  },
  subSectionTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: '#002e75',
    marginTop: 10,
    marginBottom: 10,
  },
  uploadItemBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 12,
    padding: 10,
    marginBottom: 10,
  },
  uploadItemBoxDone: {
    borderColor: '#bbf7d0',
    backgroundColor: '#f0fdf4',
  },
  uploadItemLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    paddingRight: 6,
  },
  uploadIconBadge: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#e0f2fe',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  uploadIconBadgeDone: {
    backgroundColor: '#16a34a',
  },
  uploadItemTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: '#0f172a',
  },
  uploadItemDesc: {
    fontSize: 10,
    color: '#64748b',
    marginTop: 2,
  },
  uploadActionPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#cbd5e1',
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 8,
  },
  uploadActionText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#004aad',
    marginLeft: 4,
  },
  summaryCard: {
    backgroundColor: '#f8fafc',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    padding: 12,
    marginBottom: 14,
  },
  summaryCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
    paddingBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0',
  },
  summaryCardTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: '#002e75',
  },
  editButtonPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#eff6ff',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#bfdbfe',
  },
  editButtonText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#004aad',
    marginLeft: 4,
  },
  summaryTable: {
    gap: 8,
  },
  summaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  rowLabelCol: {
    flexDirection: 'row',
    alignItems: 'center',
    width: 145,
  },
  rowIcon: {
    marginRight: 6,
  },
  summaryLabel: {
    fontSize: 12,
    color: '#334155',
    fontWeight: '600',
  },
  summaryColon: {
    fontSize: 12,
    fontWeight: '700',
    color: '#64748b',
    marginRight: 8,
  },
  summaryValue: {
    flex: 1,
    fontSize: 12,
    color: '#0f172a',
    fontWeight: '700',
  },
  summaryValueHighlight: {
    flex: 1,
    fontSize: 13,
    color: '#004aad',
    fontWeight: '800',
  },
  docsSummaryCard: {
    backgroundColor: '#f8fafc',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    padding: 12,
    marginBottom: 14,
  },
  docsSummaryHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
    paddingBottom: 6,
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0',
  },
  docsSummaryTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  docsSummaryTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: '#002e75',
    marginLeft: 6,
  },
  editAddButton: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  editAddButtonText: {
    fontSize: 11,
    color: '#004aad',
    fontWeight: '700',
    marginLeft: 3,
  },
  docsGrid: {
    flexDirection: 'row',
    gap: 8,
  },
  docGridCol: {
    flex: 1,
    gap: 6,
  },
  docCheckItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 7,
  },
  docCheckText: {
    flex: 1,
    fontSize: 10,
    color: '#0f172a',
    fontWeight: '600',
    marginLeft: 5,
  },
  mandatoryBadge: {
    color: '#dc2626',
    fontSize: 9,
  },
  checkIconEnd: {
    marginLeft: 4,
  },
  declarationRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: 14,
  },
  finalCheckbox: {
    width: 20,
    height: 20,
    borderRadius: 5,
    borderWidth: 1.5,
    borderColor: '#94a3b8',
    backgroundColor: '#ffffff',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
    marginRight: 8,
  },
  finalCheckboxChecked: {
    backgroundColor: '#004aad',
    borderColor: '#004aad',
  },
  declarationText: {
    flex: 1,
    fontSize: 11,
    color: '#475569',
    lineHeight: 16,
  },
  declarationBold: {
    fontWeight: '800',
    color: '#0f172a',
  },
  submitBigButton: {
    flex: 1,
    backgroundColor: '#ffd700',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 48,
    paddingVertical: 12,
    paddingHorizontal: 12,
    borderRadius: 12,
    elevation: 3,
  },
  submitBigButtonDisabled: {
    opacity: 0.65,
  },
  submitBigButtonText: {
    color: '#002e75',
    fontWeight: '800',
    fontSize: 14,
    marginRight: 6,
    flexShrink: 1,
    textAlign: 'center',
  },
  successScreenWrapper: {
    marginHorizontal: 14,
    marginTop: 10,
  },
  successCard: {
    backgroundColor: '#ffffff',
    borderRadius: 20,
    padding: 16,
    borderWidth: 1,
    borderColor: '#bbf7d0',
    elevation: 3,
    shadowColor: '#16a34a',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    alignItems: 'center',
  },
  successCelebrationBadge: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: '#16a34a',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
    marginBottom: 12,
    elevation: 4,
  },
  successCardTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#0f172a',
    textAlign: 'center',
  },
  successCardSubtitle: {
    fontSize: 12,
    color: '#475569',
    textAlign: 'center',
    marginTop: 4,
    lineHeight: 18,
    paddingHorizontal: 8,
  },
  applicationIdPillRow: {
    flexDirection: 'row',
    width: '100%',
    gap: 8,
    marginTop: 14,
    marginBottom: 14,
    overflow: 'hidden',
  },
  appIdBox: {
    flex: 1,
    flexShrink: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#eff6ff',
    borderWidth: 1,
    borderColor: '#bfdbfe',
    borderRadius: 12,
    padding: 10,
    overflow: 'hidden',
  },
  appIdIconWrap: {
    width: 32,
    height: 32,
    borderRadius: 8,
    backgroundColor: '#ffffff',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 8,
    flexShrink: 0,
  },
  appIdTextWrap: {
    flex: 1,
    flexShrink: 1,
  },
  appIdLabel: {
    fontSize: 10,
    color: '#64748b',
    fontWeight: '600',
  },
  appIdValue: {
    fontSize: 12,
    fontWeight: '800',
    color: '#002e75',
    flexShrink: 1,
  },
  appIdDateValue: {
    fontSize: 11,
    fontWeight: '700',
    color: '#0f172a',
    flexShrink: 1,
  },
  lifecycleTrackerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    width: '100%',
    paddingVertical: 12,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: '#f1f5f9',
    marginBottom: 14,
  },
  lifecycleNode: {
    alignItems: 'center',
    flex: 1,
  },
  lifecycleCircle: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#f1f5f9',
    borderWidth: 1.5,
    borderColor: '#cbd5e1',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  lifecycleCircleCompleted: {
    backgroundColor: '#16a34a',
    borderColor: '#16a34a',
  },
  lifecycleLabel: {
    fontSize: 9,
    color: '#64748b',
    textAlign: 'center',
    fontWeight: '600',
  },
  lifecycleLabelActive: {
    color: '#16a34a',
    fontWeight: '800',
  },
  lifecycleConnector: {
    height: 2,
    flex: 0.5,
    backgroundColor: '#e2e8f0',
    marginBottom: 16,
  },
  rmCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#eff6ff',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#bfdbfe',
    padding: 10,
    width: '100%',
    marginBottom: 14,
  },
  rmAvatarFrame: {
    width: 48,
    height: 48,
    borderRadius: 24,
    overflow: 'hidden',
    borderWidth: 2,
    borderColor: '#004aad',
    marginRight: 10,
  },
  rmImage: {
    width: '100%',
    height: '100%',
  },
  rmInfoCol: {
    flex: 1,
  },
  rmRoleLabel: {
    fontSize: 10,
    color: '#64748b',
    fontWeight: '600',
  },
  rmName: {
    fontSize: 14,
    fontWeight: '800',
    color: '#002e75',
  },
  rmPhoneRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 2,
  },
  rmPhoneNumber: {
    fontSize: 11,
    fontWeight: '700',
    color: '#16a34a',
    marginLeft: 4,
  },
  rmActionCol: {
    gap: 6,
  },
  rmCallBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ffd700',
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 8,
  },
  rmCallBtnText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#002e75',
    marginLeft: 4,
  },
  rmWhatsappBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#25d366',
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 8,
  },
  rmWhatsappBtnText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#ffffff',
    marginLeft: 4,
  },
  whatsNextCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: '#fffbeb',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#fde68a',
    padding: 10,
    width: '100%',
    marginBottom: 16,
  },
  whatsNextBellWrap: {
    marginRight: 8,
    marginTop: 2,
  },
  whatsNextTextWrap: {
    flex: 1,
  },
  whatsNextTitle: {
    fontSize: 12,
    fontWeight: '800',
    color: '#92400e',
  },
  whatsNextDesc: {
    fontSize: 11,
    color: '#b45309',
    marginTop: 2,
    lineHeight: 15,
  },
  successActionsRow: {
    flexDirection: 'row',
    width: '100%',
    gap: 10,
  },
  goHomeBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#ffffff',
    borderWidth: 1.5,
    borderColor: '#cbd5e1',
    paddingVertical: 12,
    borderRadius: 12,
  },
  goHomeBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#002e75',
    marginLeft: 6,
  },
  trackAppBtn: {
    flex: 1.2,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#ffd700',
    paddingVertical: 12,
    borderRadius: 12,
    elevation: 2,
  },
  trackAppBtnText: {
    fontSize: 13,
    fontWeight: '800',
    color: '#002e75',
    marginLeft: 6,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },
  modalSheet: {
    backgroundColor: '#ffffff',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 16,
    maxHeight: '75%',
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
  },
  modalTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#002e75',
  },
  modalSearchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 10,
    paddingHorizontal: 10,
    height: 42,
    marginVertical: 10,
  },
  modalSearchInput: {
    flex: 1,
    fontSize: 13,
    color: '#0f172a',
    marginLeft: 6,
    paddingVertical: 0,
  },
  modalOptionItem: {
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
  },
  modalOptionText: {
    fontSize: 14,
    color: '#1e293b',
    fontWeight: '600',
  },

  // ---------------- Reference Step 4 Styles ----------------
  step4BannerHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 16,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
  },
  step4UploadIconBox: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: '#ffd700',
    alignItems: 'center',
    justifyContent: 'center',
  },
  step4BannerTextCol: {
    flex: 1,
  },
  step4BannerTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: '#002e75',
    marginBottom: 2,
  },
  step4BannerSubtitle: {
    fontSize: 12,
    color: '#475569',
    fontWeight: '500',
    lineHeight: 16,
  },
  docsListContainer: {
    backgroundColor: '#ffffff',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    paddingHorizontal: 12,
    paddingVertical: 4,
    marginBottom: 16,
  },
  docRowItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    gap: 10,
  },
  docDivider: {
    height: 1,
    backgroundColor: '#f1f5f9',
    marginHorizontal: -12,
  },
  docInfoCol: {
    flex: 1,
  },
  docTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
    marginBottom: 2,
  },
  docTitleText: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#0f172a',
  },
  docSubtitleText: {
    fontSize: 11,
    color: '#64748b',
    fontWeight: '500',
  },
  mandatoryPill: {
    backgroundColor: '#dc2626',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  mandatoryPillText: {
    fontSize: 9.5,
    fontWeight: '800',
    color: '#ffffff',
    letterSpacing: 0.2,
  },
  ifAvailableText: {
    fontSize: 11,
    fontStyle: 'italic',
    color: '#64748b',
    fontWeight: '500',
  },
  uploadPillBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    borderWidth: 1.2,
    borderColor: '#004aad',
    borderRadius: 8,
    paddingVertical: 5,
    paddingHorizontal: 10,
    backgroundColor: '#ffffff',
  },
  uploadPillBtnDone: {
    borderColor: '#16a34a',
    backgroundColor: '#f0fdf4',
  },
  uploadPillText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#004aad',
  },
  uploadPillTextDone: {
    color: '#16a34a',
  },
  panBadgeFrame: {
    width: 38,
    height: 28,
    borderRadius: 4,
    borderWidth: 1.2,
    borderColor: '#004aad',
    backgroundColor: '#f8fafc',
    padding: 3,
    justifyContent: 'space-between',
  },
  panTopMiniRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  panBadgeText: {
    fontSize: 7.5,
    fontWeight: '900',
    color: '#004aad',
  },
  panBadgeLineShort: {
    width: 10,
    height: 2,
    backgroundColor: '#004aad',
    borderRadius: 1,
  },
  panBadgeLineLong: {
    width: '100%',
    height: 2,
    backgroundColor: '#94a3b8',
    borderRadius: 1,
  },
  aadhaarBadgeFrame: {
    width: 38,
    height: 28,
    borderRadius: 4,
    borderWidth: 1,
    borderColor: '#fed7aa',
    backgroundColor: '#fff7ed',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 2,
  },
  aadhaarSunCircle: {
    width: 14,
    height: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  aadhaarBadgeLabel: {
    fontSize: 5.5,
    fontWeight: '900',
    color: '#c2410c',
    letterSpacing: 0.3,
  },
  genericDocCircle: {
    width: 36,
    height: 36,
    borderRadius: 8,
    backgroundColor: '#eff6ff',
    borderWidth: 1,
    borderColor: '#bfdbfe',
    alignItems: 'center',
    justifyContent: 'center',
  },
  bankDocSquare: {
    width: 36,
    height: 32,
    borderRadius: 4,
    borderWidth: 1.2,
    borderColor: '#004aad',
    backgroundColor: '#eff6ff',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 3,
    overflow: 'hidden',
  },
  bankSquareBottom: {
    backgroundColor: '#004aad',
    width: '100%',
    alignItems: 'center',
    paddingVertical: 1,
  },
  bankSquareBottomText: {
    fontSize: 6,
    fontWeight: '900',
    color: '#ffffff',
    letterSpacing: 0.5,
  },
  photoDocFrame: {
    width: 34,
    height: 34,
    borderRadius: 6,
    borderWidth: 1.2,
    borderColor: '#004aad',
    backgroundColor: '#eff6ff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  safeSecureCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f0fdf4',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#bbf7d0',
    padding: 12,
    gap: 12,
    marginBottom: 20,
  },
  safeShieldIconBox: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#dcfce7',
    alignItems: 'center',
    justifyContent: 'center',
  },
  safeSecureTextCol: {
    flex: 1,
  },
  safeSecureTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: '#15803d',
    marginBottom: 2,
  },
  safeSecureSubtitle: {
    fontSize: 11,
    color: '#166534',
    lineHeight: 15,
  },
  reapplyBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#eff6ff',
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: '#93c5fd',
    padding: 14,
    marginHorizontal: 16,
    marginBottom: 16,
  },
  reapplyIconWrap: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#dbeafe',
    alignItems: 'center',
    justifyContent: 'center',
  },
  reapplyTextCol: {
    flex: 1,
  },
  reapplyTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: '#1e3a8a',
    marginBottom: 3,
  },
  reapplySubtitle: {
    fontSize: 12,
    color: '#334155',
    lineHeight: 16,
  },
  reapplyStatusHighlight: {
    fontWeight: '700',
    color: '#004aad',
  },
});
