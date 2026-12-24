import React, { useState, useEffect, useRef } from 'react';
import {
  StyleSheet,
  View,
  Text,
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
import { useLoanStepBackHandler } from '../../hooks/useLoanStepBackHandler';
import { loanService } from '../../services/loanService';
import { cityLocationService, CityResultItem } from '../../services/cityLocationService';
import { CityAutocompleteInput } from '../common/CityAutocompleteInput';
import { BankLogo } from '../common/BankLogo';
import { calculateEMI, formatINR } from '../../utils/calculator';
import { COMPANY_INFO } from '../../data/mockData';
import { LoanIcon } from '../common/LoanIcon';
import { isUserDocUploaded, getUserIncomeFormatted, getUserEmploymentType, findUserDocument, getLatestApplicationForType, parseApplicationPurposeData } from '../../utils/formPreFill';
import { LoanDocItemRow } from '../common/LoanDocItemRow';
import { LoanStep1BasicDetails, LoanStep1Data } from '../common/LoanStep1BasicDetails';
import { ProfileKycStepsContent, ProfileKycFormData } from '../common/ProfileKycStepsContent';
import { buildUpdatedUserProfile, syncStep1ProfileChanges } from '../../utils/profileKycMapper';
import { OtherDocumentUploadCard } from '../common/OtherDocumentUploadCard';
import { dbSyncService } from '../../services/dbSyncService';
import { DocumentViewPreviewModal } from '../common/DocumentViewPreviewModal';
import { DocumentItem } from '../../types';
import { documentService } from '../../services/documentService';
import { Platform } from 'react-native';
import { UppercaseTextInput as TextInput } from '../common/UppercaseTextInput';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

interface PersonalLoanApplyScreenProps {
  user: UserProfile | null;
  onUserUpdated?: (updated: UserProfile) => void;
  onSuccess: (newApp: LoanApplication) => void;
  onCancel: () => void;
}

interface UploadedDocState {
  panCard: boolean;
  aadhaarCard: boolean;
  addressProof: boolean;
  incomeProof: boolean;
  bankStatements: boolean;
  existingLoanStatement: boolean;
  photograph: boolean;
}

export const PersonalLoanApplyScreen: React.FC<PersonalLoanApplyScreenProps> = ({
  user,
  onUserUpdated,
  onSuccess,
  onCancel,
}) => {

  const [currentStep, setCurrentStep] = useState<1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9>(1);
  useLoanStepBackHandler(currentStep, () => { setFormError(null); setCurrentStep((prev) => (prev - 1) as 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9); });
  const scrollViewRef = useRef<any>(null);
  useEffect(() => { scrollViewRef.current?.scrollTo({ y: 0, animated: false }); }, [currentStep]);
  useEffect(() => {
    if (currentStep >= 1 && currentStep <= 8) {
      dbSyncService
        .getKycStep(currentStep)
        .then((data) => {
          if (data) {
            if (currentStep === 6) {
              if (data.ref1Name !== undefined) setRef1Name(data.ref1Name || '');
              if (data.ref1Mobile !== undefined) setRef1Mobile(data.ref1Mobile || '');
              if (data.ref1Relation !== undefined) setRef1Relation(data.ref1Relation || '');
              if (data.ref1Designation !== undefined) setRef1Designation(data.ref1Designation || '');
              if (data.ref1City !== undefined) setRef1City(data.ref1City || '');
              if (data.ref2Name !== undefined) setRef2Name(data.ref2Name || '');
              if (data.ref2Mobile !== undefined) setRef2Mobile(data.ref2Mobile || '');
              if (data.ref2Relation !== undefined) setRef2Relation(data.ref2Relation || '');
              if (data.ref2Designation !== undefined) setRef2Designation(data.ref2Designation || '');
              if (data.ref2City !== undefined) setRef2City(data.ref2City || '');
            }
            if (onUserUpdated && user) {
              onUserUpdated({ ...user, ...data });
            }
          }
        })
        .catch(() => { });
    }
  }, [currentStep]);
  const [step1SavedData, setStep1SavedData] = useState<LoanStep1Data | null>(null);


  const [existingPastApp, setExistingPastApp] = useState<LoanApplication | null>(null);

  useEffect(() => {
    const apps = loanService.getApplications();
    const past = getLatestApplicationForType(apps, 'personal');
    if (past) {
      setExistingPastApp(past);
      // Auto-prefill if fields not already filled by user profile
      const parsedPurpose = parseApplicationPurposeData(past.remarks || (past as any).purpose);
      if (!companyName && parsedPurpose['personal loan']) {
        setCompanyName(parsedPurpose['personal loan']);
      }
      if (!salaryBankAccount && (past.bankName || parsedPurpose['bank'])) {
        setSalaryBankAccount(past.bankName || parsedPurpose['bank']);
      }
      if (!loanAmount && past.requestedAmount) {
        setLoanAmount(`Ã¢â€šÂ¹${past.requestedAmount.toLocaleString('en-IN')}`);
        setDetailedLoanAmount(`Ã¢â€šÂ¹${past.requestedAmount.toLocaleString('en-IN')}`);
      }
      if (!loanTenure && past.tenureMonths) {
        setLoanTenure(`${past.tenureMonths} Months`);
        setDetailedTenure(`${past.tenureMonths} Months`);
      }
      if (!loanPurpose && parsedPurpose['purpose']) {
        setLoanPurpose(parsedPurpose['purpose']);
      }
      if (!existingEmi && parsedPurpose['existing emi']) {
        setExistingEmi(parsedPurpose['existing emi']);
      }
    }
  }, []);

  // ---------------- STEP 1: Basic Details ----------------
  const [fullName, setFullName] = useState<string>(user?.name && user.name !== 'Valued Customer' ? user.name : '');
  const [mobileNumber, setMobileNumber] = useState<string>(user?.mobile || '');
  const [emailId, setEmailId] = useState<string>(user?.email || '');
  const [monthlyIncome, setMonthlyIncome] = useState<string>(getUserIncomeFormatted(user));
  const [city, setCity] = useState<string>(user?.city || '');
  const [loanAmount, setLoanAmount] = useState<string>('');
  const [loanTenure, setLoanTenure] = useState<string>('');
  const [isAgreedStep1, setIsAgreedStep1] = useState<boolean>(true);

  // ---------------- STEP 2–5: KYC (Applicant, Address, Employment, Bank) ----------------
  const [employmentType, setEmploymentType] = useState<'Salaried' | 'Self-Employed'>(getUserEmploymentType(user));
  const [companyName, setCompanyName] = useState<string>(user?.companyName || '');
  const [workExperience, setWorkExperience] = useState<string>(user?.workExperience || '');
  const [monthlySalaryInHand, setMonthlySalaryInHand] = useState<string>(
    user?.monthlyIncome && user.monthlyIncome > 0 ? String(user.monthlyIncome) : ''
  );
  const [salaryBankAccount, setSalaryBankAccount] = useState<string>(user?.salaryBank || '');
  const [companyType, setCompanyType] = useState<string>(user?.companyType || '');

  // ---------------- Legacy / Additional Profile Sync State ----------------
  const [detailedLoanAmount, setDetailedLoanAmount] = useState<string>(user?.requiredLoanAmount || '');
  const [detailedTenure, setDetailedTenure] = useState<string>('');
  const [loanPurpose, setLoanPurpose] = useState<string>(user?.loanPurpose || '');
  const [existingEmi, setExistingEmi] = useState<string>(user?.existingEmi || '');
  const [cibilScoreRange, setCibilScoreRange] = useState<string>(
    user?.cibilScoreRange || (user?.cibilEstimateScore ? (user.cibilEstimateScore >= 750 ? '750 and Above (Excellent)' : '700 - 749 (Good)') : '')
  );
  const [hasCreditCard, setHasCreditCard] = useState<'Yes' | 'No'>((user?.hasCreditCard as 'Yes' | 'No') || 'No');

  // Sync fields from user database data if user prop updates after mount
  useEffect(() => {
    if (!user) return;
    if (!fullName && user.name && user.name !== 'Valued Customer') setFullName(user.name);
    if (!mobileNumber && user.mobile) setMobileNumber(user.mobile);
    if (!emailId && user.email) setEmailId(user.email);
    if (currentStep <= 2 && user.monthlyIncome && user.monthlyIncome > 0) {
      setMonthlyIncome(getUserIncomeFormatted(user));
      setMonthlySalaryInHand(String(user.monthlyIncome));
    }
    if (!city && user.city) setCity(user.city);
    if (!companyName && user.companyName) setCompanyName(user.companyName);
    if (!workExperience && user.workExperience) setWorkExperience(user.workExperience);
    if (!monthlySalaryInHand && user.monthlyIncome && user.monthlyIncome > 0) setMonthlySalaryInHand(String(user.monthlyIncome));
    if (!salaryBankAccount && user.salaryBank) setSalaryBankAccount(user.salaryBank);
    if (!companyType && user.companyType) setCompanyType(user.companyType);
    if (!loanPurpose && user.loanPurpose) setLoanPurpose(user.loanPurpose);
    if (!existingEmi && user.existingEmi) setExistingEmi(user.existingEmi);
    if (!cibilScoreRange && user.cibilScoreRange) setCibilScoreRange(user.cibilScoreRange);
  }, [user]);

  // ---------------- STEP 6: Documents (Pre-fill ONLY if authentic document exists in database) ----------------
  const [panNumber, setPanNumber] = useState<string>(user?.panNumber || '');
  const [aadhaarNumber, setAadhaarNumber] = useState<string>(user?.aadhaarNumber || '');
  const [uploadedDocs, setUploadedDocs] = useState<UploadedDocState>({
    panCard: isUserDocUploaded(user, 'pan_card', ['pan']),
    aadhaarCard: isUserDocUploaded(user, 'aadhaar_card', ['aadhaar', 'uidai']),
    addressProof: isUserDocUploaded(user, 'address_proof', ['electricity', 'utility', 'rent']),
    incomeProof: isUserDocUploaded(user, 'salary_slips', ['salary', 'payslip', 'itr']),
    bankStatements: isUserDocUploaded(user, 'bank_statement', ['statement', 'passbook']),
    existingLoanStatement: isUserDocUploaded(user, 'existing_loan', ['existing loan', 'loan statement']),
    photograph: isUserDocUploaded(user, 'passport_photo', ['photo', 'passport']),
  });

  // ---------------- STEP 7: Final Confirmation Checkbox & Submitted Data ----------------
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
  const [openExistingBankIdx, setOpenExistingBankIdx] = useState<number | null>(null);
  const [openExistingLoanTypeIdx, setOpenExistingLoanTypeIdx] = useState<number | null>(null);

  useEffect(() => {
    if (!user) return;
    setHasExistingLoan(user.hasExistingLoan === 'YES' ? 'YES' : 'NO');
    if (Array.isArray(user.existingLoans) && user.existingLoans.length > 0) {
      setExistingLoans(user.existingLoans);
    }
  }, [user?.id, user?.hasExistingLoan, user?.existingLoans]);
  const [hasExistingLoan, setHasExistingLoan] = useState<'NO' | 'YES'>(
    user?.hasExistingLoan === 'YES' ? 'YES' : 'NO'
  );
  const [existingLoans, setExistingLoans] = useState<
    Array<{
      bankNbfc: string;
      otherBankNbfc?: string;
      loanType: string;
      otherLoanType?: string;
      loanAmount: string;
      emi: string;
      currentBalance: string;
    }>
  >(
    Array.isArray(user?.existingLoans) && user.existingLoans.length > 0
      ? user.existingLoans
      : [{ bankNbfc: '', otherBankNbfc: '', loanType: '', otherLoanType: '', loanAmount: '', emi: user?.existingEmi || '', currentBalance: '' }]
  );

  const [isFinalConfirmed, setIsFinalConfirmed] = useState<boolean>(true);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [isSavingKycStep, setIsSavingKycStep] = useState<boolean>(false);
  const [isApplyingAndClosing, setIsApplyingAndClosing] = useState<boolean>(false);
  const [submittedApp, setSubmittedApp] = useState<LoanApplication | null>(null);
  const [submittedDateString, setSubmittedDateString] = useState<string>('');

  // Document Preview & Upload State
  const [previewDoc, setPreviewDoc] = useState<DocumentItem | null>(null);
  const [showPreviewModal, setShowPreviewModal] = useState<boolean>(false);
  const [isDocUploading, setIsDocUploading] = useState<boolean>(false);

  // Handle View Document Modal
  const handleViewDocument = (doc: DocumentItem) => {
    setPreviewDoc(doc);
    setShowPreviewModal(true);
  };

  const syncDocKeyToState = (docKey: string) => {
    setUploadedDocs((prev) => {
      const next = { ...prev };
      if (docKey === 'pan_card') next.panCard = true;
      else if (docKey === 'aadhaar_card') next.aadhaarCard = true;
      else if (docKey === 'address_proof') next.addressProof = true;
      else if (docKey === 'salary_slips') next.incomeProof = true;
      else if (docKey === 'bank_statement') next.bankStatements = true;
      else if (docKey === 'existing_loan') next.existingLoanStatement = true;
      else if (docKey === 'passport_photo') next.photograph = true;
      return next;
    });
  };

  // Central Document Upload & Re-upload Handler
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
  const [showIncomeModal, setShowIncomeModal] = useState<boolean>(false);
  const [showCityModal, setShowCityModal] = useState<boolean>(false);
  const [showAmountModal, setShowAmountModal] = useState<boolean>(false);
  const [showTenureModal, setShowTenureModal] = useState<boolean>(false);
  const [showExpModal, setShowExpModal] = useState<boolean>(false);
  const [showBankModal, setShowBankModal] = useState<boolean>(false);
  const [showCompanyTypeModal, setShowCompanyTypeModal] = useState<boolean>(false);
  const [showPurposeModal, setShowPurposeModal] = useState<boolean>(false);
  const [showExistingEmiModal, setShowExistingEmiModal] = useState<boolean>(false);
  const [showCibilModal, setShowCibilModal] = useState<boolean>(false);

  // City search
  const [citySearch, setCitySearch] = useState<string>('');
  const [allCities, setAllCities] = useState<CityResultItem[]>(cityLocationService.getFallbackCities());

  // Error validation
  const [formError, setFormError] = useState<string | null>(null);



  const bankOptions = [
    'State Bank of India (SBI)',
    'HDFC Bank',
    'ICICI Bank',
    'Axis Bank',
    'Kotak Mahindra Bank',
    'Punjab National Bank (PNB)',
    'Bank of Baroda',
    'Canara Bank',
    'Union Bank of India',
    'IDFC FIRST Bank',
    'IndusInd Bank',
    'Yes Bank',
    'Other Bank',
  ];

  const companyTypeOptions = [
    'Private Limited (Pvt Ltd)',
    'Public Limited',
    'Government / PSU',
    'Partnership Firm',
    'Proprietorship',
    'LLP (Limited Liability Partnership)',
    'MNC (Multinational Corporation)',
    'NGO / Trust',
    'Other',
  ];





  const [customLoanAmount, setCustomLoanAmount] = useState<string>('');
  const [customTenure, setCustomTenure] = useState<string>('');
  const [customPurpose, setCustomPurpose] = useState<string>('');
  const [customExistingEmi, setCustomExistingEmi] = useState<string>('');
  const [customCibilScore, setCustomCibilScore] = useState<string>('');

  // Count uploaded docs
  const uploadedCount = Object.values(uploadedDocs).filter(Boolean).length;
  const totalDocsCount = Object.keys(uploadedDocs).length;

  // Fetch cities
  useEffect(() => {
    let isMounted = true;
    const fetchCities = async () => {
      try {
        const data = await cityLocationService.fetchCitiesData();
        if (isMounted && data && data.length > 0) {
          setAllCities(data);
        }
      } catch (e) {
        console.warn('Cities load failed:', e);
      }
    };
    fetchCities();
    return () => {
      isMounted = false;
    };
  }, []);

  const filteredCities = citySearch.trim() === ''
    ? allCities.slice(0, 80)
    : allCities.filter((c) =>
      c.city.toLowerCase().includes(citySearch.toLowerCase()) ||
      c.state.toLowerCase().includes(citySearch.toLowerCase())
    ).slice(0, 80);

  // Step 1 Continue Handler
  const handleStep1Continue = () => {
    setFormError(null);

    if (!fullName.trim() || fullName.trim().length < 2) {
      setFormError('Please enter your full name');
      return;
    }

    const cleanMobile = mobileNumber.replace(/\D/g, '');
    if (cleanMobile.length !== 10) {
      setFormError('Please enter valid 10-digit mobile number');
      return;
    }

    if (!monthlyIncome) {
      setFormError('Please select your monthly income range');
      return;
    }

    // City is optional

    if (!loanAmount) {
      setFormError('Please select loan amount requirement');
      return;
    }

    if (!loanTenure) {
      setFormError('Please select loan tenure');
      return;
    }

    if (!isAgreedStep1) {
      setFormError('Please agree to terms & conditions and privacy policy to continue');
      return;
    }

    syncStep1ProfileChanges(user, {
      name: fullName.trim(),
      email: emailId.trim(),
      city: city.trim(),
      employmentType: employmentType === 'Self-Employed' ? 'Self Employed' : 'Salaried',
      requiredLoanAmount: loanAmount.trim(),
    }, onUserUpdated);
    setDetailedLoanAmount(loanAmount);
    setDetailedTenure(loanTenure);
    setCurrentStep(2);
  };

  // Step 4 Continue Handler -> Opens Step 5 (Submit / Review)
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
      addressProof: isUserDocUploaded(user, 'address_proof', ['electricity', 'utility', 'rent']),
      incomeProof: isUserDocUploaded(user, 'salary_slips', ['salary', 'payslip', 'itr']),
      bankStatements: isUserDocUploaded(user, 'bank_statement', ['statement', 'passbook']),
      existingLoanStatement: isUserDocUploaded(user, 'existing_loan', ['existing loan', 'loan statement']),
      photograph: isUserDocUploaded(user, 'passport_photo', ['photo', 'passport']),
    });

    setCurrentStep(9);
  };

  const kycFormGetterRef = useRef<(() => ProfileKycFormData) | null>(null);

  const handleSaveKycStep = async () => {
    if (isSavingKycStep || isSubmitting || isApplyingAndClosing) return;
    if (currentStep === 2 || currentStep === 3 || currentStep === 4 || currentStep === 5) {
      const formData = kycFormGetterRef.current?.();
      if (formData) {
        setIsSavingKycStep(true);
        try {
          let freshUser: UserProfile;
          if (currentStep === 2) {
            freshUser = await dbSyncService.updateKycStep(2, {
              dob: formData.dob,
              gender: formData.gender,
              panNumber: formData.panNumber,
              aadhaarNumber: formData.aadhaarNumber,
              educationalQualification: formData.education,
              mothersName: formData.motherName,
              maritalStatus: formData.maritalStatus,
              spouseName: formData.spouseName,
              spouseDob: formData.spouseDob,
              spouseProfile: formData.spouseProfile,
              numberOfDependents: formData.dependents,
            });
          } else if (currentStep === 3) {
            freshUser = await dbSyncService.updateKycStep(3, {
              currentAddressLine1: formData.currLine1,
              currentAddressLine2: formData.currLine2,
              currentLandmark: formData.currLandmark,
              currentState: formData.currState || formData.state,
              currentCity: formData.currCity,
              currentPincode: formData.currPin,
              residenceType: formData.residenceType,
              residenceSince: formData.residenceSince,
              permanentAddressLine1: formData.permLine1,
              permanentAddressLine2: formData.permLine2,
              permanentLandmark: formData.permLandmark,
              permanentState: formData.permState || formData.state,
              permanentCity: formData.permCity,
              permanentPincode: formData.permPin,
            });
          } else if (currentStep === 4) {
            freshUser = await dbSyncService.updateKycStep(4, {
              employmentType: formData.employmentType,
              companyName: formData.employmentType === 'Self Employed' ? formData.businessName : formData.officeName,
              companyType: formData.businessType,
              industrySector: formData.businessCategory,
              isGstRegistered: formData.hasGst,
              gstin: formData.gstNumber,
              hasUdyamNumber: formData.hasUdyam,
              udyamRegNumber: formData.udyamNumber,
              businessAddressLine1: formData.bizLine1,
              businessAddressLine2: formData.bizLine2,
              businessLandmark: formData.bizLandmark,
              businessCity: formData.bizCity,
              businessPincode: formData.bizPin,
              businessPremises: formData.bizPremises,
              businessStartDate: formData.bizStartDate,
              officialBusinessEmail: formData.bizEmail,
              monthlyIncome: formData.employmentType === 'Self Employed' ? formData.bizMonthlyIncome : undefined,
              employmentAddressLine1: formData.officeLine1,
              employmentAddressLine2: formData.officeLine2,
              employmentLandmark: formData.officeLandmark,
              employmentCity: formData.officeCity,
              employmentPin: formData.officePin,
              employmentApplicantDesignation: formData.employmentType === 'Self Employed' ? formData.selfEmpDesignation : formData.designation,
              employmentApplicantDateOfJoining: formData.dateOfJoining,
              employmentReportingAuthName: formData.reportingAuthName,
              employmentReportingAuthMobile: formData.reportingAuthMobile,
              employmentReportingAuthDesignation: formData.reportingAuthDesignation,
            });
          } else {
            freshUser = await dbSyncService.updateKycStep(5, {
              salaryBank: formData.bankName,
              bankBranchName: formData.branchDetails,
              bankAccountNumber: formData.accountNumber,
              bankAccountType: formData.accountType,
              bankAccountSince: formData.accountSince,
            });
          }
          onUserUpdated?.(freshUser);
          Alert.alert('Saved', 'Step saved successfully!');
          setCurrentStep((prev) => (prev + 1) as 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9);
        } catch (err: any) {
          Alert.alert('Save Failed', err?.message || 'Unable to save details. Please try again.');
        } finally {
          setIsSavingKycStep(false);
        }
        return;
      }
    }
    if (currentStep === 6) {
      setIsSavingKycStep(true);
      try {
        const payload: Partial<UserProfile> = {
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
        };
        const updated = await dbSyncService.updateKycStep(6, payload as Record<string, any>);
        onUserUpdated?.(updated);
        Alert.alert('Saved', 'Step saved successfully!');
        setCurrentStep(7);
      } catch (err: any) {
        Alert.alert('Save Failed', err?.message || 'Unable to save details. Please try again.');
      } finally {
        setIsSavingKycStep(false);
      }
      return;
    }
    if (currentStep === 7) {
      setIsSavingKycStep(true);
      try {
        const payload: Partial<UserProfile> = {
          hasExistingLoan,
          existingLoans: hasExistingLoan === 'YES' ? existingLoans : [],
          existingEmi:
            hasExistingLoan === 'YES'
              ? String(existingLoans.reduce((sum, l) => sum + (Number(l.emi) || 0), 0))
              : existingEmi.trim() || user?.existingEmi,
        };
        const updated = await dbSyncService.updateKycStep(7, {
          hasExistingLoan,
          existingLoans: hasExistingLoan === 'YES' ? existingLoans : [],
        });
        onUserUpdated?.(updated);
        Alert.alert('Saved', 'Step saved successfully!');
        setCurrentStep(8);
      } catch (err: any) {
        Alert.alert('Save Failed', err?.message || 'Unable to save details. Please try again.');
      } finally {
        setIsSavingKycStep(false);
      }
      return;
    }
    setIsSavingKycStep(true);
    try {
      const updated = await dbSyncService.updateKycStep(8, {});
      onUserUpdated?.(updated);
      Alert.alert('Saved', 'Step saved successfully!');
      if (currentStep < 9) {
        setCurrentStep((prev) => (prev + 1) as 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9);
      }
    } catch (err: any) {
      Alert.alert('Save Failed', err?.message || 'Unable to save details. Please try again.');
    } finally {
      setIsSavingKycStep(false);
    }
  };

  const handleApplyLoanAndClose = async () => {
    if (isApplyingAndClosing || isSubmitting || isSavingKycStep) return;
    if (currentStep >= 2 && currentStep <= 8) {
      try {
        const formData = kycFormGetterRef.current?.();
        let freshUser: UserProfile | null = null;
        if (currentStep === 2 && formData) {
          freshUser = await dbSyncService.updateKycStep(2, {
            dob: formData.dob, gender: formData.gender, panNumber: formData.panNumber,
            aadhaarNumber: formData.aadhaarNumber, educationalQualification: formData.education,
            mothersName: formData.motherName, maritalStatus: formData.maritalStatus,
            spouseName: formData.spouseName, spouseDob: formData.spouseDob,
            spouseProfile: formData.spouseProfile, numberOfDependents: formData.dependents,
          });
        } else if (currentStep === 3 && formData) {
          freshUser = await dbSyncService.updateKycStep(3, {
            currentAddressLine1: formData.currLine1, currentAddressLine2: formData.currLine2,
            currentLandmark: formData.currLandmark, currentState: formData.currState || formData.state,
            currentCity: formData.currCity, currentPincode: formData.currPin,
            residenceType: formData.residenceType, residenceSince: formData.residenceSince,
            permanentAddressLine1: formData.permLine1, permanentAddressLine2: formData.permLine2,
            permanentLandmark: formData.permLandmark, permanentState: formData.permState || formData.state,
            permanentCity: formData.permCity, permanentPincode: formData.permPin,
          });
        } else if (currentStep === 4 && formData) {
          freshUser = await dbSyncService.updateKycStep(4, {
            employmentType: formData.employmentType,
            companyName: formData.employmentType === 'Self Employed' ? formData.businessName : formData.officeName,
            companyType: formData.businessType, industrySector: formData.businessCategory,
            isGstRegistered: formData.hasGst, gstin: formData.gstNumber,
            hasUdyamNumber: formData.hasUdyam, udyamRegNumber: formData.udyamNumber,
            businessAddressLine1: formData.bizLine1, businessAddressLine2: formData.bizLine2,
            businessLandmark: formData.bizLandmark,
            businessCity: formData.bizCity, businessPincode: formData.bizPin,
            businessPremises: formData.bizPremises, businessStartDate: formData.bizStartDate,
            officialBusinessEmail: formData.bizEmail,
            monthlyIncome: formData.employmentType === 'Self Employed' ? formData.bizMonthlyIncome : (formData as any).monthlyIncome || user?.monthlyIncome || undefined,
            employmentAddressLine1: formData.officeLine1, employmentAddressLine2: formData.officeLine2,
            employmentLandmark: formData.officeLandmark,
            employmentCity: formData.officeCity, employmentPin: formData.officePin,
            employmentApplicantDesignation: formData.employmentType === 'Self Employed' ? formData.selfEmpDesignation : formData.designation,
            employmentApplicantDateOfJoining: formData.dateOfJoining,
            employmentReportingAuthName: formData.reportingAuthName,
            employmentReportingAuthMobile: formData.reportingAuthMobile,
            employmentReportingAuthDesignation: formData.reportingAuthDesignation,
          });
        } else if (currentStep === 5 && formData) {
          freshUser = await dbSyncService.updateKycStep(5, {
            salaryBank: formData.bankName, bankBranchName: formData.branchDetails,
            bankAccountNumber: formData.accountNumber, bankAccountType: formData.accountType,
            bankAccountSince: formData.accountSince,
          });
          if (freshUser.salaryBank || formData.bankName) setSalaryBankAccount(freshUser.salaryBank || formData.bankName);
        } else if (currentStep === 6) {
          freshUser = await dbSyncService.updateKycStep(6, {
            ref1Name: ref1Name.trim().toUpperCase(), ref1Mobile: ref1Mobile.replace(/\D/g, '').slice(-10),
            ref1Relation: ref1Relation.trim().toUpperCase(), ref1Designation: ref1Designation.trim().toUpperCase(),
            ref1City: ref1City.trim().toUpperCase(), ref2Name: ref2Name.trim().toUpperCase(),
            ref2Mobile: ref2Mobile.replace(/\D/g, '').slice(-10), ref2Relation: ref2Relation.trim().toUpperCase(),
            ref2Designation: ref2Designation.trim().toUpperCase(), ref2City: ref2City.trim().toUpperCase(),
          });
        } else if (currentStep === 7) {
          freshUser = await dbSyncService.updateKycStep(7, {
            hasExistingLoan, existingLoans: hasExistingLoan === 'YES' ? existingLoans : [],
          });
        } else if (currentStep === 8) {
          freshUser = await dbSyncService.updateKycStep(8, {});
        }
        if (freshUser) onUserUpdated?.(freshUser);
      } catch (err: any) {
        Alert.alert('Save Failed', err?.message || 'Unable to save current step before applying.');
        return;
      }
    }
    if (!fullName.trim() || mobileNumber.replace(/\D/g, '').length < 10 || !city.trim()) {
      setCurrentStep(1);
      Alert.alert('Required', 'Please complete Step 1 Basic Details before applying.');
      return;
    }
    if (!uploadedDocs.panCard || !uploadedDocs.aadhaarCard) {
      setCurrentStep(8);
      Alert.alert('Required', 'Please upload PAN Card and Aadhaar Card in Step 8 before applying.');
      return;
    }
    setIsApplyingAndClosing(true);
    try {
      await handleFinalSubmit();
      onCancel();
    } catch (err: any) {
      Alert.alert('Submission Failed', err?.message || 'Unable to submit application.');
    } finally {
      setIsApplyingAndClosing(false);
    }
  };

  // Step 5 Final Submit Handler
  const handleFinalSubmit = async () => {
    setFormError(null);

    if (!isFinalConfirmed) {
      setFormError('Please confirm the verification checkbox to submit your application');
      return;
    }

    setIsSubmitting(true);

    try {
      const cleanMobile = mobileNumber.replace(/\D/g, '');
      const numericAmount = parseInt(detailedLoanAmount.replace(/[^0-9]/g, ''), 10) || 500000;
      const tenureMatch = detailedTenure.match(/(\d+)\s*Months/);
      const tenureMonths = tenureMatch ? parseInt(tenureMatch[1], 10) : 36;
      if (!user?.monthlyIncome || user.monthlyIncome <= 0) {
        setFormError('Please complete your Monthly Income in Step 2 (User KYC) before submitting.');
        return;
      }
      const numericSalary = user.monthlyIncome;

      const app = await loanService.submitEnquiry({
        loanType: 'personal',
        applicantName: fullName.trim(),
        mobile: cleanMobile,
        requestedAmount: numericAmount,
        tenureMonths: undefined,
        monthlyIncome: numericSalary,
        employmentType: employmentType,
        city: city.trim(),
        panNumber: panNumber.trim().toUpperCase() || undefined,
        aadhaarNumber: aadhaarNumber.replace(/\D/g, '') || undefined,
        bankName: salaryBankAccount ? salaryBankAccount.toUpperCase() : undefined,
        companyName: companyName.trim().toUpperCase() || undefined,
        workExperience: workExperience.trim().toUpperCase() || undefined,
        salaryBank: salaryBankAccount ? salaryBankAccount.toUpperCase() : undefined,
        companyType: companyType ? companyType.toUpperCase() : undefined,
        hasCreditCard: hasCreditCard ? hasCreditCard.toUpperCase() : undefined,
        cibilScoreRange: cibilScoreRange ? cibilScoreRange.toUpperCase() : undefined,
        loanPurpose: loanPurpose.trim().toUpperCase() || undefined,
        existingEmi:
          hasExistingLoan === 'YES'
            ? String(existingLoans.reduce((sum, l) => sum + (Number(l.emi) || 0), 0))
            : existingEmi.trim() || undefined,
        hasExistingLoan,
        existingLoans:
          hasExistingLoan === 'YES'
            ? existingLoans.map((l) => ({
              bankNbfc: (l.bankNbfc === 'OTHER' ? l.otherBankNbfc || 'OTHER' : l.bankNbfc).trim().toUpperCase(),
              loanType: (l.loanType === 'OTHER' ? l.otherLoanType || 'OTHER' : l.loanType).trim().toUpperCase(),
              loanAmount: l.loanAmount,
              emi: l.emi,
              currentBalance: l.currentBalance,
            }))
            : [],
        purpose: `PERSONAL LOAN | ${companyName.trim().toUpperCase()} (${companyType.toUpperCase()}) | BANK: ${salaryBankAccount.toUpperCase()} | PURPOSE: ${loanPurpose.toUpperCase()} | EXISTING EMI: ${hasExistingLoan === 'YES' ? existingLoans.reduce((sum, l) => sum + (Number(l.emi) || 0), 0) : existingEmi} | CIBIL: ${cibilScoreRange.toUpperCase()}`,
      });

      // Format current timestamp e.g. "12 Nov 2026, 09:41 AM"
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

  // Toggle simulated doc upload
  const handleToggleDocUpload = (key: keyof UploadedDocState, label: string) => {
    setUploadedDocs((prev) => {
      const newState = !prev[key];
      return { ...prev, [key]: newState };
    });
  };

  const stepsList = [
    { num: 1, label: 'Basic Details' },
    { num: 2, label: 'Applicant' },
    { num: 3, label: 'Address' },
    { num: 4, label: 'Employment' },
    { num: 5, label: 'Bank Details' },
    { num: 6, label: 'References' },
    { num: 7, label: 'Existing Loan' },
    { num: 8, label: 'Documents' },
    { num: 9, label: 'Submit' },
  ];

  return (
    <View style={styles.screen}>
      {/* 1. Header Bar: Back arrow and LOAN POINT logo */}
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => {
            if (submittedApp) {
              onCancel();
            } else if (currentStep > 1) {
              setFormError(null);
              setCurrentStep((prev) => (prev - 1) as 1 | 2 | 3 | 4 | 5 | 6 | 7);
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
        <ScrollView ref={scrollViewRef}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {/* 2. Hero Section: Top Banner with assets/inner-banner/personal-inner.png */}
          <View style={styles.heroBannerImageContainer}>
            <Image
              source={require('../../../assets/inner-banner/personal-inner.png')}
              style={styles.heroBannerImage}
              resizeMode="contain"
            />
          </View>

          {/* 3. 5-Step Tracker (Hidden on Post-Submit Success Screen to match reference design) */}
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
                <Text style={styles.reapplyTitle}>Existing Personal Loan Application Found</Text>
                <Text style={styles.reapplySubtitle}>
                  You previously submitted on {existingPastApp.submissionDate} (Status: <Text style={styles.reapplyStatusHighlight}>{existingPastApp.status}</Text>). We have auto-filled your details below for your convenience.
                </Text>
              </View>
            </View>
          )}

          {/* ================= STEP 1 VIEW ================= */}
          {currentStep === 1 && (
            <LoanStep1BasicDetails
              user={user}
              initialData={step1SavedData || undefined}
              defaultLoanType="personal"
              defaultLoanTypeName="Personal Loan"
              hideState={true}
              skipInternalProfileSync={true}
              onSaveAndContinue={async (data) => {
                setStep1SavedData(data);
                setFullName(data.fullName);
                setEmailId(data.email);
                setCity(data.city);
                setLoanAmount(data.loanAmount);
                if (data.loanAmount) {
                  setDetailedLoanAmount(data.loanAmount);
                }
                try {
                  const freshUser = await dbSyncService.updateKycStep(1, {
                    name: data.fullName,
                    email: data.email,
                    employmentType: data.employmentType,
                    city: data.city,
                    requiredLoanAmount: data.loanAmount,
                  });
                  onUserUpdated?.(freshUser);
                } catch {
                  // continue
                }
                setCurrentStep(2);
              }}
              onApplyAndClose={(newApp) => {
                onSuccess(newApp);
              }}
            />
          )}

          {(currentStep === 2 || currentStep === 3 || currentStep === 4 || currentStep === 5) && (
            <View style={styles.formCard}>
              <ProfileKycStepsContent
                user={user}
                isSaving={false}
                submitButtonLabel="Continue →"
                hideNavigationButtons={true}
                formDataRef={kycFormGetterRef}
                hideBasicFields={true}
                initialState={step1SavedData?.state || user?.kycDetails?.state || ''}
                initialCity={step1SavedData?.city || city || ''}
                initialEmploymentType={step1SavedData?.employmentType === 'Self Employed' ? 'Self Employed' : step1SavedData?.employmentType === 'Salaried' ? 'Salaried' : undefined}
                customSection={
                  currentStep === 2
                    ? 'applicant'
                    : currentStep === 3
                      ? 'address'
                      : currentStep === 4
                        ? 'employment'
                        : 'bank'
                }
                onCustomStepChange={(next) => setCurrentStep(next as 1 | 2 | 3 | 4 | 5 | 6 | 7)}
                onCancel={() => setCurrentStep(1)}
                onSaveProfile={async (data: ProfileKycFormData) => {
                  setEmploymentType(data.employmentType === 'Self Employed' ? 'Self-Employed' : 'Salaried');
                  if (data.officeName || data.businessName) {
                    setCompanyName(data.officeName || data.businessName || '');
                  }
                  if (data.salariedMonthlyIncome || data.bizMonthlyIncome) {
                    const savedIncome = data.salariedMonthlyIncome || data.bizMonthlyIncome || '';
                    setMonthlySalaryInHand(String(savedIncome));
                    setMonthlyIncome(getUserIncomeFormatted(user ? { ...user, monthlyIncome: Number(savedIncome) } : undefined));
                  }
                  if (data.bankName) {
                    setSalaryBankAccount(data.bankName);
                  }
                  if (data.panNumber) setPanNumber(data.panNumber);
                  if (data.aadhaarNumber) setAadhaarNumber(data.aadhaarNumber);
                  if (user) {
                    try {
                      await dbSyncService.updateKycStep(2, {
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
                      await dbSyncService.updateKycStep(3, {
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
                      await dbSyncService.updateKycStep(4, {
                        employmentType: data.employmentType,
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
                        monthlyIncome: data.employmentType === 'Self Employed' ? data.bizMonthlyIncome : (data as any).monthlyIncome || user?.monthlyIncome || undefined,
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
                      const freshUser = await dbSyncService.updateKycStep(5, {
                        salaryBank: data.bankName,
                        bankBranchName: data.branchDetails,
                        bankAccountNumber: data.accountNumber,
                        bankAccountType: data.accountType,
                        bankAccountSince: data.accountSince,
                      });
                      onUserUpdated?.(freshUser);
                    } catch {
                      // continue
                    }
                  }
                  setCurrentStep(6);
                }}
              />
            </View>
          )}

          {currentStep === 6 && (
            <View style={styles.formCard}>
              <View style={styles.step4BannerHeader}>
                <View style={styles.step4UploadIconBox}>
                  <Ionicons name="people-outline" size={26} color="#000000" />
                </View>
                <View style={styles.step4BannerTextCol}>
                  <Text style={styles.step4BannerTitle}>Step 6 – Local References</Text>
                  <Text style={styles.step4BannerSubtitle}>
                    Provide two local references for verification
                  </Text>
                </View>
              </View>

              {[
                {
                  idx: 1 as const,
                  title: 'Reference 1',
                  name: ref1Name,
                  setName: setRef1Name,
                  mobile: ref1Mobile,
                  setMobile: setRef1Mobile,
                  relation: ref1Relation,
                  setRelation: setRef1Relation,
                  designation: ref1Designation,
                  setDesignation: setRef1Designation,
                  city: ref1City,
                  setCity: setRef1City,
                },
                {
                  idx: 2 as const,
                  title: 'Reference 2',
                  name: ref2Name,
                  setName: setRef2Name,
                  mobile: ref2Mobile,
                  setMobile: setRef2Mobile,
                  relation: ref2Relation,
                  setRelation: setRef2Relation,
                  designation: ref2Designation,
                  setDesignation: setRef2Designation,
                  city: ref2City,
                  setCity: setRef2City,
                },
              ].map((refItem) => {
                const relationOptions = [
                  'FRIEND',
                  'RELATIVE',
                  'COLLEAGUE',
                  'NEIGHBOR',
                  'BUSINESS PARTNER',
                  'FAMILY MEMBER',
                  'OTHER',
                ].filter((r) => !refRelationSearch.trim() || r.includes(refRelationSearch.trim().toUpperCase()));

                return (
                  <View
                    key={refItem.idx}
                    style={{
                      marginTop: 14,
                      backgroundColor: '#f8fafc',
                      borderRadius: 12,
                      borderWidth: 1,
                      borderColor: '#cbd5e1',
                      padding: 12,
                      gap: 10,
                    }}
                  >
                    <Text style={{ fontSize: 14, fontWeight: '800', color: '#0f172a' }}>
                      {refItem.title}
                    </Text>

                    <View>
                      <Text style={{ fontSize: 12, fontWeight: '700', color: '#334155', marginBottom: 4 }}>
                        Full Name *
                      </Text>
                      <TextInput
                        style={{ borderWidth: 1, borderColor: '#cbd5e1', borderRadius: 10, paddingHorizontal: 12, paddingVertical: 9, fontSize: 14, color: '#0f172a', backgroundColor: '#ffffff' }}
                        value={refItem.name}
                        onChangeText={refItem.setName}
                        placeholder="ENTER FULL NAME"
                        placeholderTextColor="#94a3b8"
                      />
                    </View>

                    <View>
                      <Text style={{ fontSize: 12, fontWeight: '700', color: '#334155', marginBottom: 4 }}>
                        Mobile Number *
                      </Text>
                      <View style={{ flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderColor: '#cbd5e1', borderRadius: 10, backgroundColor: '#ffffff', overflow: 'hidden' }}>
                        <View style={{ paddingHorizontal: 12, paddingVertical: 10, backgroundColor: '#f1f5f9', borderRightWidth: 1, borderRightColor: '#cbd5e1' }}>
                          <Text style={{ fontSize: 14, fontWeight: '700', color: '#0f172a' }}>+91</Text>
                        </View>
                        <TextInput
                          style={{ flex: 1, paddingHorizontal: 12, paddingVertical: 9, fontSize: 14, color: '#0f172a' }}
                          value={refItem.mobile}
                          onChangeText={(t) => refItem.setMobile(t.replace(/\D/g, '').slice(0, 10))}
                          placeholder="10-DIGIT MOBILE NUMBER"
                          placeholderTextColor="#94a3b8"
                          keyboardType="number-pad"
                          maxLength={10}
                        />
                      </View>
                    </View>

                    <View>
                      <Text style={{ fontSize: 12, fontWeight: '700', color: '#334155', marginBottom: 4 }}>
                        Relation *
                      </Text>
                      <TouchableOpacity
                        style={{
                          borderWidth: 1,
                          borderColor: '#cbd5e1',
                          borderRadius: 10,
                          paddingHorizontal: 12,
                          paddingVertical: 10,
                          backgroundColor: '#ffffff',
                          flexDirection: 'row',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                        }}
                        onPress={() => {
                          setRefRelationSearch('');
                          setOpenRefRelationIdx(openRefRelationIdx === refItem.idx ? null : refItem.idx);
                        }}
                        activeOpacity={0.8}
                      >
                        <Text style={{ fontSize: 14, color: refItem.relation ? '#0f172a' : '#94a3b8' }}>
                          {refItem.relation || 'SELECT RELATION'}
                        </Text>
                        <Ionicons name={openRefRelationIdx === refItem.idx ? 'chevron-up' : 'chevron-down'} size={18} color="#64748b" />
                      </TouchableOpacity>
                      {openRefRelationIdx === refItem.idx && (
                        <View style={{ marginTop: 4, backgroundColor: '#ffffff', borderRadius: 10, borderWidth: 1, borderColor: '#cbd5e1', padding: 6 }}>
                          <TextInput
                            style={{ borderWidth: 1, borderColor: '#e2e8f0', borderRadius: 8, paddingHorizontal: 10, paddingVertical: 6, fontSize: 13, marginBottom: 4, color: '#0f172a' }}
                            value={refRelationSearch}
                            onChangeText={setRefRelationSearch}
                            placeholder="SEARCH RELATION..."
                            placeholderTextColor="#94a3b8"
                          />
                          <ScrollView style={{ maxHeight: 150 }} nestedScrollEnabled>
                            {relationOptions.map((opt, optIdx) => (
                              <TouchableOpacity
                                key={`rel-${refItem.idx}-${optIdx}`}
                                style={{ paddingVertical: 9, paddingHorizontal: 10, borderBottomWidth: 1, borderBottomColor: '#f1f5f9', backgroundColor: refItem.relation === opt ? '#eff6ff' : '#ffffff' }}
                                onPress={() => {
                                  refItem.setRelation(opt);
                                  setOpenRefRelationIdx(null);
                                }}
                              >
                                <Text style={{ fontSize: 13, fontWeight: refItem.relation === opt ? '700' : '500', color: '#0f172a' }}>{opt}</Text>
                              </TouchableOpacity>
                            ))}
                          </ScrollView>
                        </View>
                      )}
                    </View>

                    <View>
                      <Text style={{ fontSize: 12, fontWeight: '700', color: '#334155', marginBottom: 4 }}>
                        Designation *
                      </Text>
                      <TextInput
                        style={{ borderWidth: 1, borderColor: '#cbd5e1', borderRadius: 10, paddingHorizontal: 12, paddingVertical: 9, fontSize: 14, color: '#0f172a', backgroundColor: '#ffffff' }}
                        value={refItem.designation}
                        onChangeText={refItem.setDesignation}
                        placeholder="ENTER DESIGNATION"
                        placeholderTextColor="#94a3b8"
                      />
                    </View>

                    <View>
                      <Text style={{ fontSize: 12, fontWeight: '700', color: '#334155', marginBottom: 4 }}>
                        City *
                      </Text>
                      <CityAutocompleteInput
                        value={refItem.city}
                        onChangeText={refItem.setCity}
                        placeholder="TYPE CITY / DISTRICT NAME"
                        style={{ borderWidth: 1, borderColor: '#cbd5e1', borderRadius: 10, paddingHorizontal: 12, paddingVertical: 9, fontSize: 14, color: '#0f172a', backgroundColor: '#ffffff' }}
                      />
                    </View>
                  </View>
                );
              })}
            </View>
          )}

          {currentStep === 7 && (
            <View style={styles.formCard}>
              <View style={styles.step4BannerHeader}>
                <View style={styles.step4UploadIconBox}>
                  <MaterialCommunityIcons name="bank-transfer" size={26} color="#000000" />
                </View>
                <View style={styles.step4BannerTextCol}>
                  <Text style={styles.step4BannerTitle}>Step 7 – Existing Loan Details</Text>
                  <Text style={styles.step4BannerSubtitle}>
                    Share any active loan or EMI details for accurate eligibility assessment
                  </Text>
                </View>
              </View>

              <View style={{ marginTop: 12, gap: 12 }}>
                <View>
                  <Text style={{ fontSize: 12, fontWeight: '700', color: '#334155', marginBottom: 6 }}>
                    Do you have any existing loan?
                  </Text>
                  <View style={{ flexDirection: 'row', gap: 10 }}>
                    {(['NO', 'YES'] as const).map((opt, optIdx) => (
                      <TouchableOpacity
                        key={`has-loan-${optIdx}`}
                        style={{
                          flex: 1,
                          paddingVertical: 11,
                          borderRadius: 10,
                          borderWidth: 1.5,
                          borderColor: hasExistingLoan === opt ? '#002e75' : '#cbd5e1',
                          backgroundColor: hasExistingLoan === opt ? '#eff6ff' : '#ffffff',
                          alignItems: 'center',
                        }}
                        onPress={() => setHasExistingLoan(opt)}
                        activeOpacity={0.8}
                      >
                        <Text style={{ fontSize: 13, fontWeight: '800', color: hasExistingLoan === opt ? '#002e75' : '#475569' }}>
                          {opt}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                </View>

                {hasExistingLoan === 'YES' && (
                  <View style={{ gap: 12 }}>
                    {existingLoans.map((loanItem, idx) => (
                      <View
                        key={idx}
                        style={{
                          backgroundColor: '#f8fafc',
                          borderRadius: 12,
                          borderWidth: 1,
                          borderColor: '#cbd5e1',
                          padding: 12,
                          gap: 10,
                        }}
                      >
                        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                          <Text style={{ fontSize: 14, fontWeight: '800', color: '#0f172a' }}>
                            Loan {idx + 1}
                          </Text>
                          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                            <View style={{ backgroundColor: '#dbeafe', paddingHorizontal: 10, paddingVertical: 3, borderRadius: 12 }}>
                              <Text style={{ fontSize: 11, fontWeight: '800', color: '#002e75' }}>S/N {idx + 1}</Text>
                            </View>
                            {existingLoans.length > 1 && (
                              <TouchableOpacity
                                onPress={() =>
                                  setExistingLoans((prev) => prev.filter((_, i) => i !== idx))
                                }
                                activeOpacity={0.7}
                              >
                                <Ionicons name="trash-outline" size={18} color="#dc2626" />
                              </TouchableOpacity>
                            )}
                          </View>
                        </View>

                        <View>
                          <Text style={{ fontSize: 12, fontWeight: '700', color: '#334155', marginBottom: 4 }}>
                            Bank / NBFC
                          </Text>
                          <TextInput
                            style={{ borderWidth: 1, borderColor: '#cbd5e1', borderRadius: 10, paddingHorizontal: 12, paddingVertical: 9, fontSize: 14, color: '#0f172a', backgroundColor: '#ffffff' }}
                            value={loanItem.bankNbfc}
                            onChangeText={(t) => {
                              setExistingLoans((prev) =>
                                prev.map((item, i) => (i === idx ? { ...item, bankNbfc: t } : item))
                              );
                              setOpenExistingBankIdx(t.trim().length > 0 ? idx : null);
                            }}
                            placeholder="TYPE BANK / NBFC NAME"
                            placeholderTextColor="#94a3b8"
                          />
                          {openExistingBankIdx === idx && loanItem.bankNbfc.trim().length > 0 && (() => {
                            const query = loanItem.bankNbfc.trim().toUpperCase();
                            const suggestions = [
                              'STATE BANK OF INDIA (SBI)',
                              'HDFC BANK',
                              'ICICI BANK',
                              'AXIS BANK',
                              'KOTAK MAHINDRA BANK',
                              'INDUSIND BANK',
                              'BAJAJ FINSERV',
                              'TATA CAPITAL',
                              'IDFC FIRST BANK',
                              'YES BANK',
                              'BANK OF BARODA',
                              'PUNJAB NATIONAL BANK',
                              'CANARA BANK',
                              'UNION BANK OF INDIA',
                              'BANK OF INDIA',
                              'INDIAN BANK',
                              'CENTRAL BANK OF INDIA',
                              'FEDERAL BANK',
                              'RBL BANK',
                              'BANDHAN BANK',
                              'HDB FINANCIAL SERVICES',
                              'L&T FINANCE',
                              'CHOLAMANDALAM FINANCE',
                              'SHRIRAM FINANCE',
                              'MUTHOOT FINANCE',
                              'MAHINDRA FINANCE',
                              'FULLERTON INDIA / SMFG',
                              'PIRAMAL FINANCE',
                            ].filter((b) => b.includes(query) && b !== query);
                            if (suggestions.length === 0) return null;
                            return (
                              <View style={{ marginTop: 4, backgroundColor: '#ffffff', borderRadius: 10, borderWidth: 1, borderColor: '#cbd5e1', maxHeight: 160, overflow: 'hidden' }}>
                                <ScrollView nestedScrollEnabled showsVerticalScrollIndicator={true}>
                                  {suggestions.slice(0, 8).map((opt, optIdx) => (
                                    <TouchableOpacity
                                      key={`bank-${idx}-${optIdx}`}
                                      style={{ paddingVertical: 10, paddingHorizontal: 12, borderBottomWidth: 1, borderBottomColor: '#f1f5f9' }}
                                      onPress={() => {
                                        setExistingLoans((prev) =>
                                          prev.map((item, i) => (i === idx ? { ...item, bankNbfc: opt } : item))
                                        );
                                        setOpenExistingBankIdx(null);
                                      }}
                                    >
                                      <Text style={{ fontSize: 13, fontWeight: '600', color: '#0f172a' }}>{opt}</Text>
                                    </TouchableOpacity>
                                  ))}
                                </ScrollView>
                              </View>
                            );
                          })()}
                        </View>

                        <View>
                          <Text style={{ fontSize: 12, fontWeight: '700', color: '#334155', marginBottom: 4 }}>
                            Loan Type
                          </Text>
                          <TextInput
                            style={{ borderWidth: 1, borderColor: '#cbd5e1', borderRadius: 10, paddingHorizontal: 12, paddingVertical: 9, fontSize: 14, color: '#0f172a', backgroundColor: '#ffffff' }}
                            value={loanItem.loanType}
                            onChangeText={(t) =>
                              setExistingLoans((prev) =>
                                prev.map((item, i) => (i === idx ? { ...item, loanType: t } : item))
                              )
                            }
                            placeholder="PERSONAL / HOME / BUSINESS"
                            placeholderTextColor="#94a3b8"
                          />
                        </View>

                        <View style={{ flexDirection: 'row', gap: 10 }}>
                          <View style={{ flex: 1 }}>
                            <Text style={{ fontSize: 12, fontWeight: '700', color: '#334155', marginBottom: 4 }}>
                              Loan Amount (₹)
                            </Text>
                            <TextInput
                              style={{ borderWidth: 1, borderColor: '#cbd5e1', borderRadius: 10, paddingHorizontal: 12, paddingVertical: 9, fontSize: 14, color: '#0f172a', backgroundColor: '#ffffff' }}
                              value={loanItem.loanAmount}
                              onChangeText={(t) =>
                                setExistingLoans((prev) =>
                                  prev.map((item, i) => (i === idx ? { ...item, loanAmount: t.replace(/\D/g, '') } : item))
                                )
                              }
                              placeholder="0"
                              placeholderTextColor="#94a3b8"
                              keyboardType="numeric"
                            />
                          </View>
                          <View style={{ flex: 1 }}>
                            <Text style={{ fontSize: 12, fontWeight: '700', color: '#334155', marginBottom: 4 }}>
                              EMI (₹)
                            </Text>
                            <TextInput
                              style={{ borderWidth: 1, borderColor: '#cbd5e1', borderRadius: 10, paddingHorizontal: 12, paddingVertical: 9, fontSize: 14, color: '#0f172a', backgroundColor: '#ffffff' }}
                              value={loanItem.emi}
                              onChangeText={(t) =>
                                setExistingLoans((prev) =>
                                  prev.map((item, i) => (i === idx ? { ...item, emi: t.replace(/\D/g, '') } : item))
                                )
                              }
                              placeholder="0"
                              placeholderTextColor="#94a3b8"
                              keyboardType="numeric"
                            />
                          </View>
                        </View>

                        <View>
                          <Text style={{ fontSize: 12, fontWeight: '700', color: '#334155', marginBottom: 4 }}>
                            Current Balance (₹)
                          </Text>
                          <TextInput
                            style={{ borderWidth: 1, borderColor: '#cbd5e1', borderRadius: 10, paddingHorizontal: 12, paddingVertical: 9, fontSize: 14, color: '#0f172a', backgroundColor: '#ffffff' }}
                            value={loanItem.currentBalance}
                            onChangeText={(t) =>
                              setExistingLoans((prev) =>
                                prev.map((item, i) => (i === idx ? { ...item, currentBalance: t.replace(/\D/g, '') } : item))
                              )
                            }
                            placeholder="OUTSTANDING BALANCE"
                            placeholderTextColor="#94a3b8"
                            keyboardType="numeric"
                          />
                        </View>
                      </View>
                    ))}

                    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: '#eff6ff', borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, borderWidth: 1, borderColor: '#bfdbfe' }}>
                      <Text style={{ fontSize: 13, fontWeight: '800', color: '#002e75' }}>TOTAL EMI (₹)</Text>
                      <Text style={{ fontSize: 15, fontWeight: '900', color: '#002e75' }}>
                        ₹{existingLoans.reduce((sum, l) => sum + (Number(l.emi) || 0), 0).toLocaleString('en-IN')}
                      </Text>
                    </View>

                    {existingLoans.length < 5 && (
                      <TouchableOpacity
                        style={{
                          flexDirection: 'row',
                          alignItems: 'center',
                          justifyContent: 'center',
                          paddingVertical: 11,
                          borderRadius: 10,
                          borderWidth: 1.5,
                          borderColor: '#002e75',
                          borderStyle: 'dashed',
                          backgroundColor: '#f8fafc',
                        }}
                        onPress={() =>
                          setExistingLoans((prev) => [
                            ...prev,
                            { bankNbfc: '', loanType: '', loanAmount: '', emi: '', currentBalance: '' },
                          ])
                        }
                        activeOpacity={0.8}
                      >
                        <Ionicons name="add-circle-outline" size={18} color="#002e75" style={{ marginRight: 6 }} />
                        <Text style={{ fontSize: 13, fontWeight: '800', color: '#002e75' }}>
                          Save & Add Other Loan (S/N {existingLoans.length + 1})
                        </Text>
                      </TouchableOpacity>
                    )}
                  </View>
                )}
              </View>
            </View>
          )}

          {currentStep === 8 && (
            <View style={styles.formCard}>
              {/* Header: Step 8 – Upload Documents */}
              <View style={styles.step4BannerHeader}>
                <View style={styles.step4UploadIconBox}>
                  <Feather name="upload" size={26} color="#000000" />
                </View>
                <View style={styles.step4BannerTextCol}>
                  <Text style={styles.step4BannerTitle}>Step 8 – Upload Documents</Text>
                  <Text style={styles.step4BannerSubtitle}>
                    Upload clear and valid documents for faster loan approval
                  </Text>
                </View>
              </View>

              {/* Document List (7 Rows) */}
              <View style={styles.docListContainer}>
                {/* Row 1: PAN Card (Mandatory) */}
                <LoanDocItemRow
                  title="PAN Card"
                  subtitle="Copy of your PAN Card (Front Side)"
                  isMandatory
                  iconNode={
                    <View style={styles.panBadgeFrame}>
                      <Text style={styles.panBadgeText}>PAN</Text>
                      <View style={styles.panBadgeLines}>
                        <View style={styles.panBadgeLine} />
                        <View style={[styles.panBadgeLine, { width: '60%' }]} />
                      </View>
                    </View>
                  }
                  uploadedDoc={findUserDocument(user, 'pan_card', ['pan'])}
                  onView={handleViewDocument}
                  onUploadOrReupload={() => handleUploadOrReuploadDoc('pan_card', 'PAN Card', 'Identity Proof')}
                />
                <View style={styles.docRowDivider} />

                {/* Row 2: Aadhaar Card (Mandatory) */}
                <LoanDocItemRow
                  title="Aadhaar Card"
                  subtitle="Front & Back (Both Sides)"
                  isMandatory
                  iconNode={
                    <View style={styles.aadhaarBadgeFrame}>
                      <Ionicons name="sunny-outline" size={14} color="#dc2626" />
                      <Text style={styles.aadhaarBadgeText}>AADHAAR</Text>
                    </View>
                  }
                  uploadedDoc={findUserDocument(user, 'aadhaar_card', ['aadhaar', 'uidai'])}
                  onView={handleViewDocument}
                  onUploadOrReupload={() => handleUploadOrReuploadDoc('aadhaar_card', 'Aadhaar Card', 'Identity Proof')}
                />
                <View style={styles.docRowDivider} />

                {/* Row 3: Address Proof */}
                <LoanDocItemRow
                  title="Address Proof"
                  subtitle="Utility bill (Electricity / Water / Gas) / Rent Agreement"
                  iconNode={
                    <View style={styles.docRoundIconWrap}>
                      <Ionicons name="home-outline" size={24} color="#002e75" />
                    </View>
                  }
                  uploadedDoc={findUserDocument(user, 'address_proof', ['electricity', 'utility', 'rent'])}
                  onView={handleViewDocument}
                  onUploadOrReupload={() => handleUploadOrReuploadDoc('address_proof', 'Address Proof', 'Address Proof')}
                />
                <View style={styles.docRowDivider} />

                {/* Row 4: Income Proof */}
                <LoanDocItemRow
                  title="Income Proof"
                  subtitle="Last 3 months' salary slips / Form 16 / ITR"
                  iconNode={
                    <View style={styles.docRoundIconWrap}>
                      <MaterialCommunityIcons name="file-document-outline" size={24} color="#002e75" />
                    </View>
                  }
                  uploadedDoc={findUserDocument(user, 'salary_slips', ['salary', 'payslip', 'itr', 'income'])}
                  onView={handleViewDocument}
                  onUploadOrReupload={() => handleUploadOrReuploadDoc('salary_slips', 'Income Proof', 'Income Proof')}
                />
                <View style={styles.docRowDivider} />

                {/* Row 5: Bank Statements */}
                <LoanDocItemRow
                  title="Bank Statements"
                  subtitle="Last 6 months' salary account bank statements"
                  iconNode={
                    <View style={styles.docRoundIconWrap}>
                      <MaterialCommunityIcons name="bank" size={24} color="#002e75" />
                    </View>
                  }
                  uploadedDoc={findUserDocument(user, 'bank_statement', ['statement', 'passbook'])}
                  onView={handleViewDocument}
                  onUploadOrReupload={() => handleUploadOrReuploadDoc('bank_statement', 'Income Proof', 'Income Proof')}
                />
                <View style={styles.docRowDivider} />

                {/* Row 6: Existing Loan Statement (if Available) */}
                <LoanDocItemRow
                  title="Existing Loan Statement"
                  subtitle="Latest statement of your existing loan / credit card (if any)"
                  iconNode={
                    <View style={styles.docRoundIconWrap}>
                      <MaterialCommunityIcons name="file-check-outline" size={24} color="#002e75" />
                    </View>
                  }
                  uploadedDoc={findUserDocument(user, 'existing_loan', ['existing loan', 'loan statement'])}
                  onView={handleViewDocument}
                  onUploadOrReupload={() => handleUploadOrReuploadDoc('existing_loan', 'Existing Loan Statement', 'Other')}
                />
                <View style={styles.docRowDivider} />

                {/* Row 7: Photograph (Applicant) */}
                <LoanDocItemRow
                  title="Photograph (Applicant)"
                  subtitle="Recent passport-size photo (clear and front facing)"
                  iconNode={
                    <View style={styles.docRoundIconWrap}>
                      <Ionicons name="person-outline" size={24} color="#002e75" />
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

              {/* Bottom 100% Safe & Secure Card */}
              <View style={styles.safeSecureCard}>
                <View style={styles.shieldIconWrap}>
                  <MaterialCommunityIcons name="shield-check" size={28} color="#16a34a" />
                </View>
                <View style={styles.safeSecureTextCol}>
                  <Text style={styles.safeSecureTitle}>Your documents are 100% safe & secure</Text>
                  <Text style={styles.safeSecureDesc}>
                    We use bank-level encryption and share your documents only with our lending partners for loan processing.
                  </Text>
                </View>
              </View>

              {formError ? (
                <View style={styles.errorBanner}>
                  <Ionicons name="alert-circle" size={18} color="#ef4444" />
                  <Text style={styles.errorText}>{formError}</Text>
                </View>
              ) : null}
            </View>
          )}

          {currentStep === 9 && (
            <>
              {!submittedApp ? (
                <>
                  {/* Step 5 Header Banner Pill */}
                  <View style={styles.step5TitleCard}>
                    <View style={styles.step5TitleIconWrap}>
                      <MaterialCommunityIcons name="file-document-check" size={26} color="#000000" />
                    </View>
                    <View style={styles.step5TitleTextCol}>
                      <Text style={styles.step5MainHeading}>Step 9 Submit Application</Text>
                      <Text style={styles.step5SubHeading}>
                        Please review your details and submit your loan application.
                      </Text>
                    </View>
                  </View>

                  {/* 1. Application Summary Card */}
                  <View style={styles.summaryCard}>
                    <View style={styles.summaryCardHeader}>
                      <Text style={styles.summaryCardTitle}>Application Summary</Text>
                      <TouchableOpacity
                        style={styles.editBtnTouch}
                        onPress={() => setCurrentStep(1)}
                        activeOpacity={0.7}
                      >
                        <Feather name="edit-2" size={14} color="#004aad" style={{ marginRight: 4 }} />
                        <Text style={styles.editBtnText}>Edit</Text>
                      </TouchableOpacity>
                    </View>

                    <View style={styles.summaryTable}>
                      <View style={styles.summaryRow}>
                        <View style={styles.rowLabelCol}>
                          <Feather name="user" size={16} color="#0f172a" style={styles.rowIcon} />
                          <Text style={styles.summaryLabel}>Applicant Name</Text>
                        </View>
                        <Text style={styles.summaryColon}>:</Text>
                        <Text style={styles.summaryValue}>{fullName}</Text>
                      </View>

                      <View style={styles.summaryRow}>
                        <View style={styles.rowLabelCol}>
                          <Feather name="phone" size={16} color="#0f172a" style={styles.rowIcon} />
                          <Text style={styles.summaryLabel}>Mobile Number</Text>
                        </View>
                        <Text style={styles.summaryColon}>:</Text>
                        <Text style={styles.summaryValue}>+91 {mobileNumber}</Text>
                      </View>

                      <View style={styles.summaryRow}>
                        <View style={styles.rowLabelCol}>
                          <MaterialCommunityIcons name="office-building" size={16} color="#0f172a" style={styles.rowIcon} />
                          <Text style={styles.summaryLabel}>Employment Type</Text>
                        </View>
                        <Text style={styles.summaryColon}>:</Text>
                        <Text style={styles.summaryValue}>{employmentType}</Text>
                      </View>

                      <View style={styles.summaryRow}>
                        <View style={styles.rowLabelCol}>
                          <MaterialCommunityIcons name="currency-inr" size={16} color="#0f172a" style={styles.rowIcon} />
                          <Text style={styles.summaryLabel}>Monthly Income</Text>
                        </View>
                        <Text style={styles.summaryColon}>:</Text>
                        <Text style={styles.summaryValue}>{user?.monthlyIncome ? `₹${user.monthlyIncome.toLocaleString('en-IN')}` : monthlyIncome || '—'}</Text>
                      </View>

                      <View style={styles.summaryRow}>
                        <View style={styles.rowLabelCol}>
                          <MaterialCommunityIcons name="briefcase-outline" size={16} color="#0f172a" style={styles.rowIcon} />
                          <Text style={styles.summaryLabel}>Organization</Text>
                        </View>
                        <Text style={styles.summaryColon}>:</Text>
                        <Text style={styles.summaryValue}>{companyName || user?.companyName || '—'}</Text>
                      </View>

                      <View style={styles.summaryRow}>
                        <View style={styles.rowLabelCol}>
                          <Ionicons name="location-outline" size={16} color="#0f172a" style={styles.rowIcon} />
                          <Text style={styles.summaryLabel}>Location</Text>
                        </View>
                        <Text style={styles.summaryColon}>:</Text>
                        <Text style={styles.summaryValue}>{city}</Text>
                      </View>

                      <View style={styles.summaryRow}>
                        <View style={styles.rowLabelCol}>
                          <MaterialCommunityIcons name="bank-outline" size={16} color="#0f172a" style={styles.rowIcon} />
                          <Text style={styles.summaryLabel}>Salary Bank</Text>
                        </View>
                        <Text style={styles.summaryColon}>:</Text>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flex: 1, minWidth: 0 }}>
                          {salaryBankAccount ? <BankLogo bank={salaryBankAccount} width={18} height={18} /> : null}
                          <Text style={styles.summaryValue} numberOfLines={1} ellipsizeMode="tail">
                            {salaryBankAccount || user?.salaryBank || '—'}
                          </Text>
                        </View>
                      </View>

                      <View style={styles.summaryRow}>
                        <View style={styles.rowLabelCol}>
                          <MaterialCommunityIcons name="cash-multiple" size={16} color="#0f172a" style={styles.rowIcon} />
                          <Text style={styles.summaryLabel}>Required Loan Amount</Text>
                        </View>
                        <Text style={styles.summaryColon}>:</Text>
                        <Text style={styles.summaryValueHighlight}>{step1SavedData?.loanAmount || loanAmount || user?.requiredLoanAmount || '—'}</Text>
                      </View>
                    </View>
                  </View>

                  {/* 2. Uploaded Documents Card */}
                  <View style={styles.summaryCard}>
                    <View style={styles.summaryCardHeader}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                        <MaterialCommunityIcons name="file-document-outline" size={18} color="#002e75" />
                        <Text style={styles.summaryCardTitle}>Uploaded Documents ({uploadedCount}/{totalDocsCount})</Text>
                      </View>
                      <TouchableOpacity
                        style={styles.editBtnTouch}
                        onPress={() => setCurrentStep(3)}
                        activeOpacity={0.7}
                      >
                        <Feather name="edit-2" size={14} color="#004aad" style={{ marginRight: 4 }} />
                        <Text style={styles.editBtnText}>Edit / Add</Text>
                      </TouchableOpacity>
                    </View>

                    <View style={styles.docGridRow}>
                      <View style={styles.docGridCol}>
                        <View style={styles.docBadgeBox}>
                          <MaterialCommunityIcons name="file-document-outline" size={18} color="#0f172a" />
                          <Text style={styles.docBadgeText}>
                            PAN Card <Text style={styles.mandatoryRed}>(Mandatory)</Text>
                          </Text>
                          <Ionicons
                            name={uploadedDocs.panCard ? 'checkmark-circle' : 'alert-circle'}
                            size={18}
                            color={uploadedDocs.panCard ? '#16a34a' : '#94a3b8'}
                          />
                        </View>

                        <View style={styles.docBadgeBox}>
                          <MaterialCommunityIcons name="card-text-outline" size={18} color="#0f172a" />
                          <Text style={styles.docBadgeText}>
                            Aadhaar Card <Text style={styles.mandatoryRed}>(Mandatory)</Text>
                          </Text>
                          <Ionicons
                            name={uploadedDocs.aadhaarCard ? 'checkmark-circle' : 'alert-circle'}
                            size={18}
                            color={uploadedDocs.aadhaarCard ? '#16a34a' : '#94a3b8'}
                          />
                        </View>

                        <View style={styles.docBadgeBox}>
                          <MaterialCommunityIcons name="file-document-outline" size={18} color="#0f172a" />
                          <Text style={styles.docBadgeText}>Address Proof</Text>
                          <Ionicons
                            name={uploadedDocs.addressProof ? 'checkmark-circle' : 'alert-circle'}
                            size={18}
                            color={uploadedDocs.addressProof ? '#16a34a' : '#94a3b8'}
                          />
                        </View>

                        <View style={styles.docBadgeBox}>
                          <MaterialCommunityIcons name="file-document-outline" size={18} color="#0f172a" />
                          <Text style={styles.docBadgeText}>Income Proof</Text>
                          <Ionicons
                            name={uploadedDocs.incomeProof ? 'checkmark-circle' : 'alert-circle'}
                            size={18}
                            color={uploadedDocs.incomeProof ? '#16a34a' : '#94a3b8'}
                          />
                        </View>
                      </View>

                      <View style={styles.docGridCol}>
                        <View style={styles.docBadgeBox}>
                          <MaterialCommunityIcons name="file-document-outline" size={18} color="#0f172a" />
                          <Text style={styles.docBadgeText}>Bank Statements</Text>
                          <Ionicons
                            name={uploadedDocs.bankStatements ? 'checkmark-circle' : 'alert-circle'}
                            size={18}
                            color={uploadedDocs.bankStatements ? '#16a34a' : '#94a3b8'}
                          />
                        </View>

                        <View style={styles.docBadgeBox}>
                          <MaterialCommunityIcons name="file-document-outline" size={18} color="#0f172a" />
                          <Text style={styles.docBadgeText}>
                            Existing Loan Statement{'\n'}
                            <Text style={styles.optionalGray}>(If Available)</Text>
                          </Text>
                          <Ionicons
                            name={uploadedDocs.existingLoanStatement ? 'checkmark-circle' : 'alert-circle'}
                            size={18}
                            color={uploadedDocs.existingLoanStatement ? '#16a34a' : '#94a3b8'}
                          />
                        </View>

                        <View style={styles.docBadgeBox}>
                          <MaterialCommunityIcons name="image-outline" size={18} color="#0f172a" />
                          <Text style={styles.docBadgeText}>
                            Photograph{'\n'}
                            <Text style={styles.optionalGray}>(Applicant)</Text>
                          </Text>
                          <Ionicons
                            name={uploadedDocs.photograph ? 'checkmark-circle' : 'alert-circle'}
                            size={18}
                            color={uploadedDocs.photograph ? '#16a34a' : '#94a3b8'}
                          />
                        </View>
                      </View>
                    </View>
                  </View>

                  {/* 3. Confirmation Blue Checkbox & Legal Authorization Text */}
                  <View style={styles.finalConfirmContainer}>
                    <TouchableOpacity
                      style={styles.finalCheckboxTouch}
                      onPress={() => setIsFinalConfirmed(!isFinalConfirmed)}
                      activeOpacity={0.75}
                    >
                      <View style={[styles.finalCheckSquare, isFinalConfirmed && styles.finalCheckSquareChecked]}>
                        {isFinalConfirmed && <Ionicons name="checkmark" size={16} color="#ffffff" />}
                      </View>
                    </TouchableOpacity>

                    <Text style={styles.finalConfirmText}>
                      I hereby confirm that the information provided is true and correct. I authorize{' '}
                      <Text style={{ fontWeight: '800', color: '#002e75' }}>Loan Point</Text> to share my
                      application and documents with relevant banks/NBFCs for Personal Loan processing.
                    </Text>
                  </View>

                  {formError ? (
                    <View style={styles.errorBanner}>
                      <Ionicons name="alert-circle" size={18} color="#ef4444" />
                      <Text style={styles.errorText}>{formError}</Text>
                    </View>
                  ) : null}
                </>
              ) : (
                /* ================= POST-SUBMISSION SUCCESS SCREEN (EXACT MATCH TO REFERENCE IMAGE) ================= */
                <View style={styles.postSubmitContainer}>
                  {/* 1. Celebratory Green Badge Header */}
                  <View style={styles.celebrationHeroWrap}>
                    <View style={styles.confettiCluster}>
                      <View style={[styles.confettiDot, { top: 0, left: 20, backgroundColor: '#f59e0b' }]} />
                      <View style={[styles.confettiDot, { top: 12, right: 28, backgroundColor: '#38bdf8' }]} />
                      <View style={[styles.confettiDot, { bottom: 6, left: 36, backgroundColor: '#ec4899' }]} />
                      <View style={[styles.confettiDot, { bottom: 10, right: 38, backgroundColor: '#10b981' }]} />

                      {/* Scalloped Green Success Badge */}
                      <View style={styles.scallopedGreenBadge}>
                        <Ionicons name="checkmark" size={38} color="#ffffff" />
                      </View>
                    </View>

                    <Text style={styles.postSubmitTitle}>Application Submitted{'\n'}Successfully!</Text>
                    <Text style={styles.postSubmitSubtitle}>
                      Thank you for choosing Loan Point.{'\n'}Your Personal Loan application has been received.
                    </Text>
                  </View>

                  {/* 2. Application ID & Submitted On Dual Pill Card */}
                  <View style={styles.appMetaDualCard}>
                    {/* Left Pill: Application ID */}
                    <View style={styles.appMetaLeftPill}>
                      <View style={styles.appMetaIconWrap}>
                        <MaterialCommunityIcons name="file-document-outline" size={24} color="#004aad" />
                      </View>
                      <View style={{ flex: 1, flexShrink: 1 }}>
                        <Text style={styles.appMetaLabel}>Application ID</Text>
                        <Text style={styles.appMetaIdVal} numberOfLines={1} ellipsizeMode="tail">
                          {submittedApp.id}
                        </Text>
                      </View>
                    </View>

                    <View style={styles.appMetaDivider} />

                    {/* Right Pill: Submitted On */}
                    <View style={styles.appMetaRightPill}>
                      <View style={styles.appMetaIconWrap}>
                        <MaterialCommunityIcons name="calendar-clock-outline" size={24} color="#004aad" />
                      </View>
                      <View style={{ flex: 1, flexShrink: 1 }}>
                        <Text style={styles.appMetaLabel}>Submitted On</Text>
                        <Text style={styles.appMetaDateVal} numberOfLines={1} ellipsizeMode="tail">
                          {submittedDateString || 'Today'}
                        </Text>
                      </View>
                    </View>
                  </View>

                  {/* 3. 4-Stage Status Flow Tracker */}
                  <View style={styles.lifecycleCard}>
                    <View style={styles.lifecycleTrack}>
                      {/* Node 1: In Progress */}
                      <View style={styles.lifecycleNode}>
                        <View style={[styles.lifecycleCircle, styles.lifecycleCircleDone]}>
                          <Ionicons name="checkmark" size={16} color="#ffffff" />
                        </View>
                        <Text style={styles.lifecycleLabelActive}>In{'\n'}Progress</Text>
                      </View>

                      <View style={styles.lifecycleLine} />

                      {/* Node 2: On Hold */}
                      <View style={styles.lifecycleNode}>
                        <View style={styles.lifecycleCircle}>
                          <Ionicons name="pause-circle-outline" size={16} color="#0f172a" />
                        </View>
                        <Text style={styles.lifecycleLabel}>On{'\n'}Hold</Text>
                      </View>

                      <View style={styles.lifecycleLine} />

                      {/* Node 3: Approved */}
                      <View style={styles.lifecycleNode}>
                        <View style={styles.lifecycleCircle}>
                          <Ionicons name="checkmark-done-outline" size={16} color="#0f172a" />
                        </View>
                        <Text style={styles.lifecycleLabel}>Approved</Text>
                      </View>

                      <View style={styles.lifecycleLine} />

                      {/* Node 4: Disbursed / Rejected */}
                      <View style={styles.lifecycleNode}>
                        <View style={styles.lifecycleCircle}>
                          <MaterialCommunityIcons name="cash-check" size={16} color="#0f172a" />
                        </View>
                        <Text style={styles.lifecycleLabel}>Disbursed /{'\n'}Rejected</Text>
                      </View>
                    </View>
                  </View>

                  {/* 4. Relationship Manager Card (Arvind Patil) with Call Now & WhatsApp */}
                  <View style={styles.managerCard}>
                    <View style={styles.managerLeftRow}>
                      {/* Manager Avatar Frame with Arvind Patil Profile Photo */}
                      <View style={styles.managerAvatarFrame}>
                        <Image
                          source={require('../../../assets/logo/arvind_patil.png')}
                          style={styles.managerAvatarImage}
                          resizeMode="cover"
                        />
                      </View>
                      <View style={styles.managerInfoCol}>
                        <Text style={styles.managerRoleLabel}>Your Relationship Manager</Text>
                        <Text style={styles.managerNameText}>Arvind Patil</Text>
                        <TouchableOpacity
                          style={styles.managerPhoneRow}
                          onPress={() => Linking.openURL('tel:+919545555999')}
                          activeOpacity={0.7}
                        >
                          <Ionicons name="call" size={14} color="#16a34a" />
                          <Text style={styles.managerPhoneText}>+91 95455 55999</Text>
                        </TouchableOpacity>
                      </View>
                    </View>

                    <View style={styles.managerActionsCol}>
                      {/* Call Now Yellow Button */}
                      <TouchableOpacity
                        style={styles.mgrCallBtn}
                        onPress={() => Linking.openURL('tel:+919545555999')}
                        activeOpacity={0.8}
                      >
                        <Ionicons name="call" size={15} color="#000000" style={{ marginRight: 5 }} />
                        <Text style={styles.mgrCallBtnText}>Call Now</Text>
                      </TouchableOpacity>

                      {/* WhatsApp Green Button */}
                      <TouchableOpacity
                        style={styles.mgrWhatsAppBtn}
                        onPress={() =>
                          Linking.openURL(
                            `https://wa.me/919545555999?text=${encodeURIComponent(
                              `Hello Arvind Patil, I have submitted my Personal Loan application (ID: ${submittedApp.id}). Please assist with the next steps.`
                            )}`
                          )
                        }
                        activeOpacity={0.8}
                      >
                        <Ionicons name="logo-whatsapp" size={16} color="#ffffff" style={{ marginRight: 5 }} />
                        <Text style={styles.mgrWhatsAppBtnText}>WhatsApp</Text>
                      </TouchableOpacity>
                    </View>
                  </View>

                  {/* 5. What's Next? Yellow Bell Notice Strip */}
                  <View style={styles.whatsNextCard}>
                    <View style={styles.whatsNextBellWrap}>
                      <MaterialCommunityIcons name="bell-ring" size={24} color="#f59e0b" />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.whatsNextTitle}>What's Next?</Text>
                      <Text style={styles.whatsNextDesc}>
                        Our team will verify your details and share the best Personal Loan offers from our banking partners within 24Ã¢â‚¬â€œ48 hours.
                      </Text>
                    </View>
                  </View>

                  {/* 6. Bottom Dual Action Buttons: [Go to Home] [Track My Application] */}
                  <View style={styles.postSubmitBtnRow}>
                    {/* Go to Home Button */}
                    <TouchableOpacity
                      style={styles.goHomeBtn}
                      onPress={onCancel}
                      activeOpacity={0.8}
                    >
                      <Ionicons name="home-outline" size={18} color="#000000" style={{ marginRight: 6 }} />
                      <Text style={styles.goHomeBtnText}>Go to Home</Text>
                    </TouchableOpacity>

                    {/* Track My Application Button */}
                    <TouchableOpacity
                      style={styles.trackAppBtnYellow}
                      onPress={() => onSuccess(submittedApp)}
                      activeOpacity={0.88}
                    >
                      <MaterialCommunityIcons name="file-document-edit-outline" size={18} color="#000000" style={{ marginRight: 6 }} />
                      <Text style={styles.trackAppBtnYellowText}>Track My Application</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              )}
            </>
          )}
          {!submittedApp && currentStep >= 2 && (
            <View style={{ marginTop: 14, paddingHorizontal: 14, gap: 10 }}>
              <View style={{ flexDirection: 'row', gap: 10 }}>
                <TouchableOpacity
                  style={styles.step2BackBtn}
                  onPress={() => {
                    setFormError(null);
                    setCurrentStep((prev) => (prev > 1 ? ((prev - 1) as 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9) : 1));
                  }}
                  activeOpacity={0.8}
                >
                  <Ionicons name="arrow-back" size={18} color="#000000" style={{ marginRight: 6 }} />
                  <Text style={styles.step2BackBtnText}>Back</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.step2ContinueBtn, (isSavingKycStep || isSubmitting) && { opacity: 0.7 }]}
                  onPress={currentStep === 9 ? handleFinalSubmit : handleSaveKycStep}
                  disabled={isSavingKycStep || isSubmitting || isApplyingAndClosing}
                  activeOpacity={0.85}
                >
                  {isSavingKycStep || isSubmitting ? (
                    <ActivityIndicator size="small" color="#000000" />
                  ) : (
                    <Text style={styles.step2ContinueBtnText}>
                      {currentStep === 9 ? 'Complete KYC & Apply Loan' : 'Save & Complete KYC'}
                    </Text>
                  )}
                </TouchableOpacity>
              </View>
              {currentStep < 9 && (
                <TouchableOpacity
                  style={{
                    minHeight: 48,
                    borderRadius: 25,
                    borderWidth: 1.5,
                    borderColor: '#075665',
                    backgroundColor: '#e6f6fc',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexDirection: 'row',
                    gap: 6,
                  }}
                  onPress={handleApplyLoanAndClose}
                  disabled={isApplyingAndClosing || isSubmitting || isSavingKycStep}
                  activeOpacity={0.85}
                >
                  {isApplyingAndClosing ? (
                    <ActivityIndicator size="small" color="#075665" />
                  ) : (
                    <>
                      <Ionicons name="checkmark-done-circle-outline" size={18} color="#075665" />
                      <Text style={{ fontSize: 13.5, fontWeight: '800', color: '#075665' }}>
                        APPLY LOAN & CLOSE
                      </Text>
                    </>
                  )}
                </TouchableOpacity>
              )}
            </View>
          )}
        </ScrollView>
      </KeyboardAvoidingView>

      {/* Income Modal */}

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
      <Modal visible={showCityModal} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Select City</Text>
              <TouchableOpacity onPress={() => setShowCityModal(false)}>
                <Ionicons name="close" size={24} color="#0f172a" />
              </TouchableOpacity>
            </View>

            <View style={styles.citySearchBox}>
              <Ionicons name="search" size={18} color="#94a3b8" />
              <TextInput
                style={styles.citySearchInput}
                placeholder="Search your city or district..."
                placeholderTextColor="#94a3b8"
                value={citySearch}
                onChangeText={setCitySearch}
              />
              {citySearch ? (
                <TouchableOpacity onPress={() => setCitySearch('')}>
                  <Ionicons name="close-circle" size={18} color="#94a3b8" />
                </TouchableOpacity>
              ) : null}
            </View>

            <FlatList
              data={filteredCities}
              keyExtractor={(item, idx) => `${item.city}-${idx}`}
              renderItem={({ item }) => (
                <TouchableOpacity
                  style={[
                    styles.modalOption,
                    city === item.city && styles.modalOptionSelected,
                  ]}
                  onPress={() => {
                    setCity(item.city);
                    setShowCityModal(false);
                    setCitySearch('');
                  }}
                >
                  <View>
                    <Text
                      style={[
                        styles.modalOptionText,
                        city === item.city && styles.modalOptionTextSelected,
                      ]}
                    >
                      {item.city}
                    </Text>
                    <Text style={styles.modalOptionSubText}>{item.state}</Text>
                  </View>
                  {city === item.city && (
                    <Ionicons name="checkmark-circle" size={20} color="#004aad" />
                  )}
                </TouchableOpacity>
              )}
            />
          </View>
        </View>
      </Modal>

      {/* Amount Modal */}

      {/* Tenure Modal */}

      {/* Experience Modal */}

      {/* Salary Bank Modal */}
      <Modal visible={showBankModal} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Select Salary Bank Account</Text>
              <TouchableOpacity onPress={() => setShowBankModal(false)}>
                <Ionicons name="close" size={24} color="#0f172a" />
              </TouchableOpacity>
            </View>
            <FlatList
              data={bankOptions}
              keyExtractor={(item) => item}
              renderItem={({ item }) => (
                <TouchableOpacity
                  style={[
                    styles.modalOption,
                    salaryBankAccount === item && styles.modalOptionSelected,
                  ]}
                  onPress={() => {
                    setSalaryBankAccount(item);
                    setShowBankModal(false);
                  }}
                >
                  <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1, gap: 10 }}>
                    <BankLogo bank={item} width={26} height={26} />
                    <Text
                      style={[
                        styles.modalOptionText,
                        salaryBankAccount === item && styles.modalOptionTextSelected,
                      ]}
                    >
                      {item}
                    </Text>
                  </View>
                  {salaryBankAccount === item && (
                    <Ionicons name="checkmark-circle" size={20} color="#004aad" />
                  )}
                </TouchableOpacity>
              )}
            />
          </View>
        </View>
      </Modal>

      {/* Company Type Modal */}
      <Modal visible={showCompanyTypeModal} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Select Company Type</Text>
              <TouchableOpacity onPress={() => setShowCompanyTypeModal(false)}>
                <Ionicons name="close" size={24} color="#0f172a" />
              </TouchableOpacity>
            </View>
            <FlatList
              data={companyTypeOptions}
              keyExtractor={(item) => item}
              renderItem={({ item }) => (
                <TouchableOpacity
                  style={[
                    styles.modalOption,
                    companyType === item && styles.modalOptionSelected,
                  ]}
                  onPress={() => {
                    setCompanyType(item);
                    setShowCompanyTypeModal(false);
                  }}
                >
                  <Text
                    style={[
                      styles.modalOptionText,
                      companyType === item && styles.modalOptionTextSelected,
                    ]}
                  >
                    {item}
                  </Text>
                  {companyType === item && (
                    <Ionicons name="checkmark-circle" size={20} color="#004aad" />
                  )}
                </TouchableOpacity>
              )}
            />
          </View>
        </View>
      </Modal>

      {/* Purpose Modal */}

      {/* Existing EMI Modal */}

      {/* CIBIL Modal */}
    </View >
  );
};

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#ffffff',
  },
  header: {
    height: 56,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    backgroundColor: '#ffffff',
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
  },
  backButton: {
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'flex-start',
  },
  headerCenter: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerLogo: {
    width: 170,
    height: 38,
  },
  headerPlaceholder: {
    width: 40,
  },
  scrollContent: {
    paddingBottom: 40,
  },
  heroBannerImageContainer: {
    width: '100%',
    backgroundColor: '#ffffff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroBannerImage: {
    width: SCREEN_WIDTH,
    height: Math.round(SCREEN_WIDTH * (647 / 2048)),
  },
  heroBanner: {
    width: '100%',
    minHeight: 120,
    backgroundColor: '#002e75',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingVertical: 14,
    position: 'relative',
    overflow: 'hidden',
  },
  heroSunCircle: {
    position: 'absolute',
    right: -25,
    top: -20,
    width: 130,
    height: 130,
    borderRadius: 65,
    backgroundColor: '#fbbf24',
    opacity: 0.85,
  },
  heroContentLeft: {
    flex: 1,
    paddingRight: 10,
    zIndex: 2,
  },
  heroTitle: {
    fontSize: 21,
    fontWeight: '900',
    color: '#ffffff',
    letterSpacing: -0.3,
    marginBottom: 6,
  },
  heroTitleYellow: {
    color: '#ffd700',
  },
  heroSubtitle: {
    fontSize: 12,
    color: '#e2e8f0',
    lineHeight: 16,
    fontWeight: '500',
  },
  heroGraphicRight: {
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
    zIndex: 2,
    marginLeft: 6,
  },
  avatarPillBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#001b44',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 8,
    marginBottom: 4,
    gap: 3,
  },
  avatarPillText: {
    fontSize: 9,
    fontWeight: '700',
    color: '#ffffff',
  },
  avatarCircleFrame: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: '#1d4ed8',
    borderWidth: 2.5,
    borderColor: '#ffffff',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.25,
    shadowRadius: 5,
    elevation: 4,
  },
  thumbsUpBubble: {
    position: 'absolute',
    bottom: -2,
    right: -4,
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#ffd700',
    borderWidth: 1.5,
    borderColor: '#ffffff',
    alignItems: 'center',
    justifyContent: 'center',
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
  step5TitleCard: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: 16,
    marginBottom: 14,
    gap: 10,
  },
  step5TitleIconWrap: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: '#ffd700',
    alignItems: 'center',
    justifyContent: 'center',
  },
  step5TitleTextCol: {
    flex: 1,
  },
  step5MainHeading: {
    fontSize: 18,
    fontWeight: '900',
    color: '#000000',
    marginBottom: 2,
  },
  step5SubHeading: {
    fontSize: 12,
    color: '#475569',
    lineHeight: 16,
  },
  summaryCard: {
    marginHorizontal: 16,
    marginBottom: 14,
    backgroundColor: '#ffffff',
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: '#dbeafe',
    padding: 16,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 5,
    elevation: 2,
  },
  summaryCardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
    paddingBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
  },
  summaryCardTitle: {
    fontSize: 16,
    fontWeight: '900',
    color: '#002e75',
  },
  editBtnTouch: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 2,
    paddingHorizontal: 6,
  },
  editBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#004aad',
  },
  summaryTable: {
    gap: 8,
  },
  summaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 3,
  },
  rowLabelCol: {
    flexDirection: 'row',
    alignItems: 'center',
    width: 145,
    gap: 6,
  },
  rowIcon: {
    width: 18,
  },
  summaryLabel: {
    fontSize: 12,
    color: '#475569',
    fontWeight: '600',
    flexShrink: 1,
  },
  summaryColon: {
    fontSize: 12,
    color: '#0f172a',
    fontWeight: '700',
    marginRight: 8,
  },
  summaryValue: {
    fontSize: 12,
    color: '#0f172a',
    fontWeight: '700',
    flex: 1,
  },
  summaryValueHighlight: {
    fontSize: 14,
    color: '#002e75',
    fontWeight: '900',
    flex: 1,
  },
  docGridRow: {
    flexDirection: 'row',
    gap: 8,
  },
  docGridCol: {
    flex: 1,
    gap: 8,
  },
  docBadgeBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#f8fafc',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    paddingHorizontal: 8,
    paddingVertical: 8,
  },
  docBadgeText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#0f172a',
    flex: 1,
    marginHorizontal: 6,
    lineHeight: 13,
  },
  mandatoryRed: {
    color: '#ef4444',
    fontSize: 9,
    fontWeight: '700',
  },
  optionalGray: {
    color: '#94a3b8',
    fontSize: 9,
    fontWeight: '500',
  },
  finalConfirmContainer: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginHorizontal: 16,
    marginBottom: 16,
    paddingHorizontal: 4,
    gap: 10,
  },
  finalCheckboxTouch: {
    marginTop: 2,
  },
  finalCheckSquare: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: '#94a3b8',
    backgroundColor: '#ffffff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  finalCheckSquareChecked: {
    backgroundColor: '#004aad',
    borderColor: '#004aad',
  },
  finalConfirmText: {
    flex: 1,
    fontSize: 12,
    color: '#1e293b',
    lineHeight: 18,
  },
  formCard: {
    marginHorizontal: 16,
    marginBottom: 14,
    backgroundColor: '#f8fafc',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    padding: 16,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 2,
  },
  docSubHeading: {
    fontSize: 11,
    color: '#64748b',
    marginTop: 2,
  },
  uploadItemBox: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    padding: 12,
    marginBottom: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  uploadItemBoxDone: {
    borderColor: '#86efac',
    backgroundColor: '#f0fdf4',
  },
  uploadItemLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    gap: 10,
  },
  uploadIconBadge: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#e0f2fe',
    alignItems: 'center',
    justifyContent: 'center',
  },
  uploadIconBadgeDone: {
    backgroundColor: '#16a34a',
  },
  uploadItemTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0f172a',
  },
  uploadItemDesc: {
    fontSize: 11,
    color: '#64748b',
    marginTop: 1,
  },
  uploadActionPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f8fafc',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#cbd5e1',
    gap: 4,
  },
  uploadActionText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#004aad',
  },
  empTypeRow: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 4,
    marginBottom: 16,
  },
  empTypeCard: {
    flex: 1,
    backgroundColor: '#ffffff',
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: '#e2e8f0',
    padding: 12,
  },
  empTypeCardActive: {
    borderColor: '#0284c7',
    backgroundColor: '#f0f9ff',
  },
  empCardTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  empRadioOuter: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: '#94a3b8',
    alignItems: 'center',
    justifyContent: 'center',
  },
  empRadioOuterActive: {
    borderColor: '#0284c7',
  },
  empRadioInner: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: '#0284c7',
  },
  empCardTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: '#000000',
    marginBottom: 2,
  },
  empCardSub: {
    fontSize: 11,
    color: '#64748b',
    lineHeight: 14,
  },
  inputGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 14,
  },
  inputIconCol: {
    width: 38,
    alignItems: 'flex-start',
    justifyContent: 'center',
    marginTop: 18,
  },
  inputRightCol: {
    flex: 1,
  },
  fieldLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: '#000000',
    marginBottom: 5,
  },
  requiredStar: {
    color: '#ef4444',
  },
  inputBox: {
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 12,
    paddingHorizontal: 14,
    height: 44,
    justifyContent: 'center',
  },
  textInput: {
    fontSize: 14,
    color: '#0f172a',
    padding: 0,
    margin: 0,
  },
  twoColRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 10,
  },
  halfColGroup: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
  },
  twoColIconCol: {
    width: 32,
    alignItems: 'flex-start',
    justifyContent: 'center',
    marginTop: 18,
  },
  twoColRight: {
    flex: 1,
  },
  dropdownBox: {
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 12,
    paddingHorizontal: 10,
    height: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  dropdownText: {
    fontSize: 13,
    color: '#0f172a',
    fontWeight: '500',
    flex: 1,
  },
  requirementCard: {
    marginHorizontal: 16,
    marginBottom: 14,
    backgroundColor: '#f8fafc',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    padding: 16,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 2,
  },
  reqHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 14,
  },
  reqIconWrap: {
    width: 28,
    height: 28,
    borderRadius: 6,
    backgroundColor: '#fef3c7',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 8,
  },
  reqTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#000000',
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: 16,
    marginBottom: 12,
    padding: 10,
    backgroundColor: '#fef2f2',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#fecaca',
    gap: 8,
  },
  errorText: {
    fontSize: 12,
    color: '#ef4444',
    fontWeight: '600',
    flex: 1,
  },
  checkboxContainer: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginHorizontal: 16,
    marginBottom: 18,
    paddingHorizontal: 4,
  },
  checkboxTouch: {
    marginTop: 2,
    marginRight: 10,
  },
  customBox: {
    width: 20,
    height: 20,
    borderRadius: 4,
    borderWidth: 1.5,
    borderColor: '#94a3b8',
    backgroundColor: '#ffffff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  customBoxChecked: {
    borderColor: '#004aad',
  },
  agreementText: {
    flex: 1,
    fontSize: 12,
    color: '#334155',
    lineHeight: 17,
  },
  linkText: {
    color: '#004aad',
    textDecorationLine: 'underline',
  },
  continueButton: {
    marginHorizontal: 16,
    minHeight: 52,
    paddingVertical: 12,
    paddingHorizontal: 16,
    backgroundColor: '#ffd700',
    borderRadius: 26,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.12,
    shadowRadius: 6,
    elevation: 4,
  },
  continueText: {
    fontSize: 16,
    fontWeight: '800',
    color: '#000000',
    marginRight: 8,
    flexShrink: 1,
    textAlign: 'center',
  },
  continueArrow: {
    marginTop: 2,
  },
  step2BtnRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginHorizontal: 16,
    marginTop: 6,
  },
  step2BackBtn: {
    paddingHorizontal: 16,
    height: 50,
    borderRadius: 25,
    borderWidth: 1.5,
    borderColor: '#000000',
    backgroundColor: '#ffffff',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  step2BackBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#000000',
  },
  step2ContinueBtn: {
    flex: 1,
    minHeight: 50,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 25,
    backgroundColor: '#ffd700',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  step2ContinueBtnText: {
    fontSize: 14,
    fontWeight: '800',
    color: '#000000',
    flexShrink: 1,
    textAlign: 'center',
  },
  // ================= POST-SUBMIT SUCCESS SCREEN STYLES (MATCHING REFERENCE IMAGE) =================
  postSubmitContainer: {
    marginHorizontal: 16,
    marginTop: 8,
    paddingBottom: 20,
  },
  celebrationHeroWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    marginBottom: 12,
    position: 'relative',
  },
  confettiCluster: {
    width: 140,
    height: 94,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
    marginBottom: 12,
  },
  confettiDot: {
    position: 'absolute',
    width: 6,
    height: 10,
    borderRadius: 2,
    transform: [{ rotate: '45deg' }],
  },
  scallopedGreenBadge: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: '#16a34a',
    borderWidth: 3,
    borderColor: '#22c55e',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#16a34a',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.35,
    shadowRadius: 10,
    elevation: 6,
  },
  postSubmitTitle: {
    fontSize: 22,
    fontWeight: '900',
    color: '#001b44',
    textAlign: 'center',
    letterSpacing: -0.3,
    marginBottom: 6,
    lineHeight: 28,
  },
  postSubmitSubtitle: {
    fontSize: 13,
    color: '#334155',
    textAlign: 'center',
    lineHeight: 18,
    fontWeight: '500',
  },
  appMetaDualCard: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: '#e2e8f0',
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    marginBottom: 14,
    overflow: 'hidden',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 2,
  },
  appMetaLeftPill: {
    flex: 1,
    flexShrink: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  appMetaRightPill: {
    flex: 1,
    flexShrink: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  appMetaIconWrap: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: '#eff6ff',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  appMetaLabel: {
    fontSize: 10,
    color: '#64748b',
    fontWeight: '600',
    marginBottom: 2,
  },
  appMetaIdVal: {
    fontSize: 13,
    fontWeight: '900',
    color: '#002e75',
    flexShrink: 1,
  },
  appMetaDateVal: {
    fontSize: 11,
    fontWeight: '800',
    color: '#0f172a',
    lineHeight: 14,
    flexShrink: 1,
  },
  appMetaDivider: {
    width: 1,
    height: 38,
    backgroundColor: '#cbd5e1',
    marginHorizontal: 8,
  },
  lifecycleCard: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: '#e2e8f0',
    paddingVertical: 14,
    paddingHorizontal: 10,
    marginBottom: 14,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.03,
    shadowRadius: 5,
    elevation: 2,
  },
  lifecycleTrack: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
  },
  lifecycleNode: {
    alignItems: 'center',
    width: 70,
  },
  lifecycleCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: '#cbd5e1',
    backgroundColor: '#ffffff',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 6,
  },
  lifecycleCircleDone: {
    backgroundColor: '#16a34a',
    borderColor: '#16a34a',
  },
  lifecycleLabelActive: {
    fontSize: 10,
    fontWeight: '800',
    color: '#16a34a',
    textAlign: 'center',
    lineHeight: 13,
  },
  lifecycleLabel: {
    fontSize: 10,
    fontWeight: '600',
    color: '#475569',
    textAlign: 'center',
    lineHeight: 13,
  },
  lifecycleLine: {
    flex: 1,
    height: 1.5,
    backgroundColor: '#cbd5e1',
    marginTop: 15,
    marginHorizontal: 1,
  },
  managerCard: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: '#e2e8f0',
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 2,
  },
  managerLeftRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    gap: 10,
  },
  managerAvatarFrame: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: '#eff6ff',
    borderWidth: 2,
    borderColor: '#ffd700',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  managerAvatarImage: {
    width: '100%',
    height: '100%',
  },
  managerInfoCol: {
    flex: 1,
  },
  managerRoleLabel: {
    fontSize: 10,
    color: '#64748b',
    fontWeight: '600',
    marginBottom: 1,
  },
  managerNameText: {
    fontSize: 15,
    fontWeight: '900',
    color: '#002e75',
    marginBottom: 2,
  },
  managerPhoneRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  managerPhoneText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#16a34a',
  },
  managerActionsCol: {
    gap: 6,
  },
  mgrCallBtn: {
    backgroundColor: '#ffd700',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    minWidth: 88,
  },
  mgrCallBtnText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#000000',
  },
  mgrWhatsAppBtn: {
    backgroundColor: '#22c55e',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    minWidth: 88,
  },
  mgrWhatsAppBtnText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#ffffff',
  },
  whatsNextCard: {
    backgroundColor: '#fffdf5',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#fef08a',
    padding: 12,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    marginBottom: 16,
  },
  whatsNextBellWrap: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#fef3c7',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  whatsNextTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: '#000000',
    marginBottom: 3,
  },
  whatsNextDesc: {
    fontSize: 11,
    color: '#475569',
    lineHeight: 16,
  },
  postSubmitBtnRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 4,
  },
  goHomeBtn: {
    width: 120,
    height: 48,
    borderRadius: 24,
    borderWidth: 1.5,
    borderColor: '#000000',
    backgroundColor: '#ffffff',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  goHomeBtnText: {
    fontSize: 13,
    fontWeight: '800',
    color: '#000000',
  },
  trackAppBtnYellow: {
    flex: 1,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#ffd700',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  trackAppBtnYellowText: {
    fontSize: 13,
    fontWeight: '900',
    color: '#000000',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: '#ffffff',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    maxHeight: '75%',
    padding: 20,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0',
  },
  modalTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: '#0f172a',
  },
  citySearchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f1f5f9',
    borderRadius: 10,
    paddingHorizontal: 12,
    height: 42,
    marginBottom: 14,
    gap: 8,
  },
  citySearchInput: {
    flex: 1,
    fontSize: 14,
    color: '#0f172a',
    padding: 0,
  },
  modalOption: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#f8fafc',
  },
  modalOptionSelected: {
    backgroundColor: '#eff6ff',
    paddingHorizontal: 8,
    borderRadius: 8,
  },
  modalOptionText: {
    fontSize: 15,
    color: '#1e293b',
    fontWeight: '500',
  },
  modalOptionTextSelected: {
    color: '#004aad',
    fontWeight: '700',
  },
  modalOptionSubText: {
    fontSize: 12,
    color: '#64748b',
    marginTop: 2,
  },
  // Step 4 exact reference styling
  step4BannerHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 16,
    paddingBottom: 4,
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
    fontWeight: '900',
    color: '#000000',
    marginBottom: 2,
  },
  step4BannerSubtitle: {
    fontSize: 11.5,
    color: '#475569',
    lineHeight: 16,
  },
  docListContainer: {
    marginBottom: 16,
  },
  docRowItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    gap: 12,
  },
  docRowDivider: {
    height: 1,
    backgroundColor: '#f1f5f9',
  },
  docLeftIconBadge: {
    width: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  panBadgeFrame: {
    width: 42,
    height: 30,
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: '#002e75',
    backgroundColor: '#ffffff',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 2,
  },
  panBadgeText: {
    fontSize: 9,
    fontWeight: '900',
    color: '#002e75',
    letterSpacing: 0.5,
  },
  panBadgeLines: {
    width: 24,
    marginTop: 2,
    gap: 1.5,
  },
  panBadgeLine: {
    height: 1.5,
    backgroundColor: '#002e75',
    borderRadius: 1,
  },
  aadhaarBadgeFrame: {
    width: 44,
    height: 32,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#fed7aa',
    backgroundColor: '#fff7ed',
    alignItems: 'center',
    justifyContent: 'center',
  },
  aadhaarBadgeText: {
    fontSize: 7.5,
    fontWeight: '900',
    color: '#dc2626',
    marginTop: 1,
  },
  docRoundIconWrap: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  docInfoCol: {
    flex: 1,
  },
  docTitleWithBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexWrap: 'wrap',
  },
  docRowTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#000000',
  },
  mandatoryPill: {
    backgroundColor: '#dc2626',
    borderRadius: 4,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  mandatoryPillText: {
    fontSize: 9,
    fontWeight: '800',
    color: '#ffffff',
  },
  ifAvailableItalic: {
    fontSize: 12,
    fontWeight: '600',
    fontStyle: 'italic',
    color: '#002e75',
  },
  docRowSubtitle: {
    fontSize: 11,
    color: '#64748b',
    marginTop: 3,
    lineHeight: 15,
  },
  uploadPillBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    borderWidth: 1.5,
    borderColor: '#004aad',
    backgroundColor: '#ffffff',
  },
  uploadPillBtnDone: {
    borderColor: '#16a34a',
    backgroundColor: '#f0fdf4',
  },
  uploadPillBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#004aad',
  },
  uploadPillBtnTextDone: {
    color: '#16a34a',
  },
  safeSecureCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#f0fdf4',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#bbf7d0',
    padding: 12,
    marginBottom: 16,
  },
  shieldIconWrap: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#ffffff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  safeSecureTextCol: {
    flex: 1,
  },
  safeSecureTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: '#000000',
    marginBottom: 2,
  },
  safeSecureDesc: {
    fontSize: 11,
    color: '#475569',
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
