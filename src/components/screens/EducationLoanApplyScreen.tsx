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
import { COMPANY_INFO } from '../../data/mockData';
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

interface EducationLoanApplyScreenProps {
  user: UserProfile | null;
  onSuccess: (newApp: LoanApplication) => void;
  onCancel: () => void;
}

interface UploadedDocState {
  studentPanAadhaar: boolean;
  coApplicantKyc: boolean;
  admissionLetter: boolean;
  academicRecords: boolean;
  coApplicantIncome: boolean;
  bankStatements: boolean;
  photograph: boolean;
}

export const EducationLoanApplyScreen: React.FC<EducationLoanApplyScreenProps> = ({
  user,
  onSuccess,
  onCancel,
}) => {
  const [currentStep, setCurrentStep] = useState<1 | 2 | 3 | 4 | 5 | 6>(1);
  const [step1SavedData, setStep1SavedData] = useState<LoanStep1Data | null>(null);

  // Check previous application for this loan type
  const [existingPastApp, setExistingPastApp] = useState<LoanApplication | null>(null);

  useEffect(() => {
    const apps = loanService.getApplications();
    const past = getLatestApplicationForType(apps, 'education');
    if (past) {
      setExistingPastApp(past);
      const parsedPurpose = parseApplicationPurposeData(past.remarks || (past as any).purpose);
      if (!requiredLoanAmount && past.requestedAmount) {
        setRequiredLoanAmount(`₹${past.requestedAmount.toLocaleString('en-IN')}`);
      }
      if (!loanTenure && past.tenureMonths) {
        setLoanTenure(`${past.tenureMonths} Months`);
      }
      if (!studyDestination && parsedPurpose['destination']) {
        setStudyDestination(parsedPurpose['destination'] === 'Abroad / Overseas' ? 'Abroad / Overseas' : 'India');
      }
      if (!courseName && parsedPurpose['course']) {
        setCourseName(parsedPurpose['course']);
      }
      if (!instituteName && parsedPurpose['university']) {
        setInstituteName(parsedPurpose['university']);
      }
      if (!totalCourseCost && parsedPurpose['total cost']) {
        setTotalCourseCost(parsedPurpose['total cost']);
      }
      if (!coApplicantName && parsedPurpose['co-applicant']) {
        setCoApplicantName(parsedPurpose['co-applicant']);
      }
      if (!moratoriumPeriod && parsedPurpose['moratorium']) {
        setMoratoriumPeriod(parsedPurpose['moratorium']);
      }
    }
  }, []);

  // ---------------- STEP 1: Student Basic Details ----------------
  const [fullName, setFullName] = useState<string>(user?.name && user.name !== 'Valued Customer' ? user.name : '');
  const [mobileNumber, setMobileNumber] = useState<string>(user?.mobile || '');
  const [emailId, setEmailId] = useState<string>(user?.email || '');
  const [dob, setDob] = useState<string>(user?.dob || '');
  const [city, setCity] = useState<string>(user?.city || '');
  const [isAgreedStep1, setIsAgreedStep1] = useState<boolean>(true);

  // ---------------- STEP 2: Education & Course Details ----------------
  const [studyDestination, setStudyDestination] = useState<'India' | 'Abroad / Overseas'>(
    user?.studyDestination === 'Abroad / Overseas' ? 'Abroad / Overseas' : 'India'
  );
  const [courseLevel, setCourseLevel] = useState<string>(user?.courseLevel || '');
  const [courseName, setCourseName] = useState<string>(user?.courseName || '');
  const [instituteName, setInstituteName] = useState<string>(user?.instituteName || '');
  const [courseDuration, setCourseDuration] = useState<string>(user?.courseDuration || '');
  const [admissionStatus, setAdmissionStatus] = useState<string>(user?.admissionStatus || '');
  const [totalCourseCost, setTotalCourseCost] = useState<string>(user?.totalCourseCost || '');

  // ---------------- STEP 4: Co-Applicant & Financing Details ----------------
  const [coApplicantRelation, setCoApplicantRelation] = useState<string>(user?.coApplicantRelation || '');
  const [coApplicantName, setCoApplicantName] = useState<string>(user?.coApplicantName || '');
  const [coApplicantIncome, setCoApplicantIncome] = useState<string>(
    user?.monthlyIncome && user.monthlyIncome > 0 ? `₹${user.monthlyIncome.toLocaleString('en-IN')}` : ''
  );
  const [requiredLoanAmount, setRequiredLoanAmount] = useState<string>('');
  const [loanTenure, setLoanTenure] = useState<string>('');
  const [moratoriumPeriod, setMoratoriumPeriod] = useState<string>(user?.moratoriumPeriod || '');
  const [cibilScoreRange, setCibilScoreRange] = useState<string>(
    user?.cibilScoreRange || (user?.cibilEstimateScore ? (user.cibilEstimateScore >= 750 ? '750 and Above (Excellent)' : '700 - 749 (Good)') : '')
  );

  // Sync fields from user database data if user prop updates after mount
  useEffect(() => {
    if (!user) return;
    if (!courseLevel && user.courseLevel) setCourseLevel(user.courseLevel);
    if (!courseName && user.courseName) setCourseName(user.courseName);
    if (!instituteName && user.instituteName) setInstituteName(user.instituteName);
    if (!courseDuration && user.courseDuration) setCourseDuration(user.courseDuration);
    if (!admissionStatus && user.admissionStatus) setAdmissionStatus(user.admissionStatus);
    if (!totalCourseCost && user.totalCourseCost) setTotalCourseCost(user.totalCourseCost);
    if (!coApplicantRelation && user.coApplicantRelation) setCoApplicantRelation(user.coApplicantRelation);
    if (!coApplicantName && user.coApplicantName) setCoApplicantName(user.coApplicantName);
    if (!coApplicantIncome && user.monthlyIncome && user.monthlyIncome > 0) setCoApplicantIncome(`₹${user.monthlyIncome.toLocaleString('en-IN')}`);
    if (!moratoriumPeriod && user.moratoriumPeriod) setMoratoriumPeriod(user.moratoriumPeriod);
    if (!cibilScoreRange && user.cibilScoreRange) setCibilScoreRange(user.cibilScoreRange);
  }, [user]);

  // ---------------- STEP 4: Documents (Pre-fill ONLY if authentic document exists in database) ----------------
  const [panNumber, setPanNumber] = useState<string>(user?.panNumber || '');
  const [aadhaarNumber, setAadhaarNumber] = useState<string>(user?.aadhaarNumber || '');
  const [uploadedDocs, setUploadedDocs] = useState<UploadedDocState>({
    studentPanAadhaar: isUserDocUploaded(user, 'student_pan_aadhaar', ['student', 'pan', 'aadhaar', 'kyc']),
    coApplicantKyc: isUserDocUploaded(user, 'co_applicant_kyc', ['co-applicant', 'parent', 'guardian', 'aadhaar']),
    admissionLetter: isUserDocUploaded(user, 'admission_letter', ['admission', 'offer', 'bonafide', 'college']),
    academicRecords: isUserDocUploaded(user, 'academic_records', ['mark', 'academic', 'degree', 'ssc', 'hsc', '10th', '12th']),
    coApplicantIncome: isUserDocUploaded(user, 'salary_slips', ['salary', 'itr', 'payslip', 'income']),
    bankStatements: isUserDocUploaded(user, 'bank_statement', ['statement', 'passbook']),
    photograph: isUserDocUploaded(user, 'passport_photo', ['photo', 'passport']),
  });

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
      if (docKey === 'student_pan_aadhaar' || docKey === 'pan_card' || docKey === 'aadhaar_card') next.studentPanAadhaar = true;
      else if (docKey === 'co_applicant_kyc') next.coApplicantKyc = true;
      else if (docKey === 'admission_letter') next.admissionLetter = true;
      else if (docKey === 'academic_records') next.academicRecords = true;
      else if (docKey === 'salary_slips') next.coApplicantIncome = true;
      else if (docKey === 'bank_statement') next.bankStatements = true;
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
  const [showCourseLevelModal, setShowCourseLevelModal] = useState<boolean>(false);
  const [showDurationModal, setShowDurationModal] = useState<boolean>(false);
  const [showAdmissionModal, setShowAdmissionModal] = useState<boolean>(false);
  const [showCoApplicantRelModal, setShowCoApplicantRelModal] = useState<boolean>(false);
  const [showAmountModal, setShowAmountModal] = useState<boolean>(false);
  const [showTenureModal, setShowTenureModal] = useState<boolean>(false);
  const [showMoratoriumModal, setShowMoratoriumModal] = useState<boolean>(false);
  const [showCibilModal, setShowCibilModal] = useState<boolean>(false);

  // City Search
  const [citySearch, setCitySearch] = useState<string>('');
  const [allCities, setAllCities] = useState<CityResultItem[]>(cityLocationService.getFallbackCities());

  // Error validation
  const [formError, setFormError] = useState<string | null>(null);

  // Document counts
  const uploadedCount = Object.values(uploadedDocs).filter(Boolean).length;
  const totalDocsCount = Object.keys(uploadedDocs).length;

  const courseLevels = [
    'Under-Graduate (B.Tech / MBBS / BBA / B.Sc)',
    'Post-Graduate (Master / MBA / MS)',
    'Doctorate (Ph.D / Research)',
    'Professional Certification / Pilot Training',
    'Diploma / Vocational Course',
    'Custom',
  ];

  const courseDurations = [
    '1 Year',
    '2 Years',
    '3 Years',
    '4 Years',
    '5 Years (e.g. Dual Degree / Medicine)',
    'Custom',
  ];

  const admissionStatuses = [
    'Confirmed / Offer Letter Received',
    'Exam Cleared / Awaiting Counselling',
    'Applied / Awaiting Final Admission',
    'Custom',
  ];

  const coApplicantRelations = [
    'Father / Mother',
    'Spouse (Husband / Wife)',
    'Brother / Sister',
    'Legal Guardian',
    'Custom',
  ];

  const amountOptions = [
    '₹3,00,000',
    '₹5,00,000',
    '₹7,50,000 (Collateral Free Tier)',
    '₹10,00,000',
    '₹15,00,000',
    '₹20,00,000',
    '₹30,00,000',
    '₹50,00,000',
    'Above ₹50,00,000 (Overseas)',
    'Custom',
  ];

  const tenureOptions = [
    '5 Years (60 Months)',
    '7 Years (84 Months)',
    '10 Years (120 Months)',
    '12 Years (144 Months)',
    '15 Years (180 Months)',
    'Custom',
  ];

  const moratoriumOptions = [
    'Course Duration + 6 Months',
    'Course Duration + 1 Year',
    'Course Duration only',
    'Custom',
  ];

  const cibilOptions = [
    '750 and Above (Excellent)',
    '700 - 749 (Good)',
    '650 - 699 (Fair)',
    'Below 650 (Needs Review)',
    'Co-applicant has no credit history',
    'Custom',
  ];

  const [customCourseLevel, setCustomCourseLevel] = useState<string>('');
  const [customDuration, setCustomDuration] = useState<string>('');
  const [customAdmission, setCustomAdmission] = useState<string>('');
  const [customCoAppRel, setCustomCoAppRel] = useState<string>('');
  const [customLoanAmount, setCustomLoanAmount] = useState<string>('');
  const [customMoratorium, setCustomMoratorium] = useState<string>('');
  const [customTenure, setCustomTenure] = useState<string>('');
  const [customCibilScore, setCustomCibilScore] = useState<string>('');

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
      setFormError('Please enter student full name');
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
    if (!instituteName.trim()) {
      setFormError('Please enter college / university name');
      return;
    }
    if (!courseName.trim()) {
      setFormError('Please enter course title');
      return;
    }
    setCurrentStep(4);
  };

  const handleStep3Continue = () => {
    setFormError(null);
    if (!coApplicantName.trim()) {
      setFormError('Please enter co-applicant name');
      return;
    }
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
      studentPanAadhaar: isUserDocUploaded(user, 'student_pan_aadhaar', ['student', 'pan', 'aadhaar', 'kyc']),
      coApplicantKyc: isUserDocUploaded(user, 'co_applicant_kyc', ['co-applicant', 'parent', 'guardian', 'aadhaar']),
      admissionLetter: isUserDocUploaded(user, 'admission_letter', ['admission', 'offer', 'bonafide', 'college']),
      academicRecords: isUserDocUploaded(user, 'academic_records', ['mark', 'academic', 'degree', 'ssc', 'hsc', '10th', '12th']),
      coApplicantIncome: isUserDocUploaded(user, 'salary_slips', ['salary', 'itr', 'payslip', 'income']),
      bankStatements: isUserDocUploaded(user, 'bank_statement', ['statement', 'passbook']),
      photograph: isUserDocUploaded(user, 'passport_photo', ['photo', 'passport']),
    });
    setCurrentStep(6);
  };

  const handleFinalSubmit = async () => {
    setFormError(null);
    if (!isFinalConfirmed) {
      setFormError('Please confirm the verification checkbox to submit your application');
      return;
    }

    setIsSubmitting(true);
    try {
      const cleanMobile = mobileNumber.replace(/\D/g, '');
      const numericAmount = parseInt(requiredLoanAmount.replace(/[^0-9]/g, ''), 10) || 1500000;
      const tenureMatch = loanTenure.match(/(\d+)\s*Months/);
      const tenureMonths = tenureMatch ? parseInt(tenureMatch[1], 10) : 84;

      const app = await loanService.submitEnquiry({
        loanType: 'education',
        applicantName: fullName.trim(),
        mobile: cleanMobile,
        requestedAmount: numericAmount,
        tenureMonths: tenureMonths,
        monthlyIncome: parseInt(coApplicantIncome.replace(/[^0-9]/g, ''), 10) || 95000,
        employmentType: 'Salaried',
        city: city.trim(),
        dob: dob || undefined,
        panNumber: panNumber.trim().toUpperCase() || undefined,
        aadhaarNumber: aadhaarNumber.replace(/\D/g, '') || undefined,
        bankName: 'State Bank of India',
        cibilScoreRange: cibilScoreRange || undefined,
        studyDestination: studyDestination,
        courseLevel: courseLevel.trim() || undefined,
        courseName: courseName.trim() || undefined,
        instituteName: instituteName.trim() || undefined,
        courseDuration: courseDuration.trim() || undefined,
        admissionStatus: admissionStatus.trim() || undefined,
        totalCourseCost: totalCourseCost.trim() || undefined,
        coApplicantRelation: coApplicantRelation.trim() || undefined,
        coApplicantName: coApplicantName.trim() || undefined,
        moratoriumPeriod: moratoriumPeriod.trim() || undefined,
        purpose: `Education Loan | Student: ${fullName.trim()} | Destination: ${studyDestination} | Course: ${courseName} (${courseLevel}) | University: ${instituteName} | Total Cost: ${totalCourseCost} | Co-Applicant: ${coApplicantName} (${coApplicantRelation}) | Moratorium: ${moratoriumPeriod}`,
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
    { num: 3, label: 'Course Details' },
    { num: 4, label: 'Co-Applicant' },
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
        {/* 2. Hero Section: Top Banner with assets/inner-banner/education-inner.png */}
        <View style={styles.heroBannerImageContainer}>
          <Image
            source={require('../../../assets/inner-banner/education-inner.png')}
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
              <Text style={styles.reapplyTitle}>Existing Education Loan Application Found</Text>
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
            defaultLoanType="education"
            defaultLoanTypeName="Education Loan"
            onSaveAndContinue={(data) => {
              setStep1SavedData(data);
              setFullName(data.fullName);
              setEmailId(data.email);
              setCity(data.city);
              syncStep1ProfileChanges(user, {
                name: data.fullName,
                email: data.email,
                employmentType: data.employmentType,
                state: data.state,
                city: data.city,
              });
              setCurrentStep(2);
            }}
            onApplyAndClose={(newApp) => {
              onSuccess(newApp);
            }}
          />
        )}
        {currentStep === 2 && !submittedApp && (
          <View style={styles.formCard}>
            <ProfileKycStepsContent
              user={user}
              isSaving={false}
              hideBasicFields={true}
              initialState={step1SavedData?.state || user?.state || user?.kycDetails?.state || ''}
              initialCity={step1SavedData?.city || user?.city || ''}
              onCancel={() => setCurrentStep(1)}
              onSaveProfile={async (data: ProfileKycFormData) => {
                if (user) {
                  try {
                    await dbSyncService.updateUserProfile(buildUpdatedUserProfile(user, data));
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
                <MaterialCommunityIcons name="school-outline" size={22} color="#002e75" />
              </View>
              <View style={styles.stepHeaderTextCol}>
                <Text style={styles.stepHeaderTitle}>Step 3 – Course & Institute Details</Text>
                <Text style={styles.stepHeaderSubtitle}>University, destination & admission status</Text>
              </View>
            </View>

            {/* Study Destination: India vs Abroad */}
            <View style={styles.fieldGroup}>
              <Text style={styles.fieldLabel}>Study Destination <Text style={styles.asterisk}>*</Text></Text>
              <View style={styles.segmentRow}>
                <TouchableOpacity
                  style={[
                    styles.segmentButton,
                    studyDestination === 'India' && styles.segmentButtonActive,
                  ]}
                  onPress={() => setStudyDestination('India')}
                  activeOpacity={0.8}
                >
                  <Ionicons
                    name={studyDestination === 'India' ? 'radio-button-on' : 'radio-button-off'}
                    size={16}
                    color={studyDestination === 'India' ? '#004aad' : '#94a3b8'}
                  />
                  <Text
                    style={[
                      styles.segmentButtonText,
                      studyDestination === 'India' && styles.segmentButtonTextActive,
                    ]}
                  >
                    Studies in India
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[
                    styles.segmentButton,
                    studyDestination === 'Abroad / Overseas' && styles.segmentButtonActive,
                  ]}
                  onPress={() => setStudyDestination('Abroad / Overseas')}
                  activeOpacity={0.8}
                >
                  <Ionicons
                    name={studyDestination === 'Abroad / Overseas' ? 'radio-button-on' : 'radio-button-off'}
                    size={16}
                    color={studyDestination === 'Abroad / Overseas' ? '#004aad' : '#94a3b8'}
                  />
                  <Text
                    style={[
                      styles.segmentButtonText,
                      studyDestination === 'Abroad / Overseas' && styles.segmentButtonTextActive,
                    ]}
                  >
                    Studies Abroad / Overseas
                  </Text>
                </TouchableOpacity>
              </View>
            </View>

            {/* University / Institute Name */}
            <View style={styles.fieldGroup}>
              <Text style={styles.fieldLabel}>
                College / University Name <Text style={styles.asterisk}>*</Text>
              </Text>
              <View style={styles.inputWrapper}>
                <View style={styles.inputIconBox}>
                  <MaterialCommunityIcons name="town-hall" size={20} color="#64748b" />
                </View>
                <TextInput
                  style={styles.textInput}
                  placeholder="e.g. IIT, IIM, Symbiosis, University of Texas"
                  placeholderTextColor="#94a3b8"
                  value={instituteName}
                  onChangeText={setInstituteName}
                />
              </View>
            </View>

            {/* Course Name & Degree Level */}
            <View style={styles.fieldGroup}>
              <Text style={styles.fieldLabel}>Course / Program Title <Text style={styles.asterisk}>*</Text></Text>
              <View style={styles.inputWrapper}>
                <View style={styles.inputIconBox}>
                  <MaterialCommunityIcons name="book-education-outline" size={20} color="#64748b" />
                </View>
                <TextInput
                  style={styles.textInput}
                  placeholder="e.g. Master of Science in Data Science"
                  placeholderTextColor="#94a3b8"
                  value={courseName}
                  onChangeText={setCourseName}
                />
              </View>
            </View>

            {/* Course Level & Duration Row */}
            <View style={styles.rowTwoCols}>
              <View style={[styles.fieldGroup, { flex: 1.2, marginRight: 8 }]}>
                <Text style={styles.fieldLabel}>Program Level <Text style={styles.asterisk}>*</Text></Text>
                <TouchableOpacity
                  style={styles.dropdownPickerBox}
                  onPress={() => setShowCourseLevelModal(true)}
                  activeOpacity={0.8}
                >
                  <Text style={styles.dropdownPickerText} numberOfLines={1}>{courseLevel}</Text>
                  <Ionicons name="chevron-down" size={14} color="#64748b" />
                </TouchableOpacity>
                  {courseLevel === 'Custom' && (
                    <TextInput style={[styles.dropdownPickerBox, { marginTop: 8, color: '#0f172a', fontSize: 13.5, fontWeight: '600' }]} value={customCourseLevel} onChangeText={setCustomCourseLevel} placeholder="Enter course level" placeholderTextColor="#94a3b8" />
                  )}
              </View>

              <View style={[styles.fieldGroup, { flex: 0.8, marginLeft: 8 }]}>
                <Text style={styles.fieldLabel}>Duration</Text>
                <TouchableOpacity
                  style={styles.dropdownPickerBox}
                  onPress={() => setShowDurationModal(true)}
                  activeOpacity={0.8}
                >
                  <Text style={styles.dropdownPickerText} numberOfLines={1}>{courseDuration}</Text>
                  <Ionicons name="chevron-down" size={14} color="#64748b" />
                </TouchableOpacity>
                  {courseDuration === 'Custom' && (
                    <TextInput style={[styles.dropdownPickerBox, { marginTop: 8, color: '#0f172a', fontSize: 13.5, fontWeight: '600' }]} value={customDuration} onChangeText={setCustomDuration} placeholder="Enter duration" placeholderTextColor="#94a3b8" />
                  )}
              </View>
            </View>

            {/* Total Estimated Cost */}
            <View style={styles.fieldGroup}>
              <Text style={styles.fieldLabel}>
                Total Course Fee (Tuition + Living Expenses) <Text style={styles.asterisk}>*</Text>
              </Text>
              <View style={styles.inputWrapper}>
                <View style={styles.inputIconBox}>
                  <MaterialCommunityIcons name="currency-inr" size={20} color="#64748b" />
                </View>
                <TextInput
                  style={styles.textInput}
                  placeholder="e.g. ₹18,00,000"
                  placeholderTextColor="#94a3b8"
                  value={totalCourseCost}
                  onChangeText={setTotalCourseCost}
                />
              </View>
            </View>

            {/* Admission Status */}
            <View style={styles.fieldGroup}>
              <Text style={styles.fieldLabel}>Admission Status</Text>
              <TouchableOpacity
                style={styles.dropdownPickerBox}
                onPress={() => setShowAdmissionModal(true)}
                activeOpacity={0.8}
              >
                <View style={styles.inputIconBox}>
                  <Ionicons name="checkmark-done-circle-outline" size={18} color="#64748b" />
                </View>
                <Text style={styles.dropdownPickerText}>{admissionStatus}</Text>
                <Ionicons name="chevron-down" size={16} color="#64748b" />
              </TouchableOpacity>
                {admissionStatus === 'Custom' && (
                  <TextInput style={[styles.dropdownPickerBox, { marginTop: 8, color: '#0f172a', fontSize: 13.5, fontWeight: '600' }]} value={customAdmission} onChangeText={setCustomAdmission} placeholder="Enter admission status" placeholderTextColor="#94a3b8" />
                )}
            </View>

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
                <Text style={styles.primaryActionButtonText}>Continue to Co-Applicant</Text>
                <Ionicons name="arrow-forward" size={18} color="#002e75" />
              </TouchableOpacity>
            </View>
          </View>
        )}

        {/* ---------------- STEP 4: Co-Applicant & Loan Details ---------------- */}
        {currentStep === 4 && !submittedApp && (
          <View style={styles.cardContainer}>
            <View style={styles.stepHeaderRow}>
              <View style={styles.stepHeaderIconBox}>
                <MaterialCommunityIcons name="account-multiple-outline" size={22} color="#002e75" />
              </View>
              <View style={styles.stepHeaderTextCol}>
                <Text style={styles.stepHeaderTitle}>Step 4 – Co-Applicant & Financials</Text>
                <Text style={styles.stepHeaderSubtitle}>Financial guarantor, loan amount & moratorium</Text>
              </View>
            </View>

            {/* Co-Applicant Relationship */}
            <View style={styles.fieldGroup}>
              <Text style={styles.fieldLabel}>Co-Applicant Relationship <Text style={styles.asterisk}>*</Text></Text>
              <TouchableOpacity
                style={styles.dropdownPickerBox}
                onPress={() => setShowCoApplicantRelModal(true)}
                activeOpacity={0.8}
              >
                <View style={styles.inputIconBox}>
                  <Ionicons name="people-outline" size={18} color="#64748b" />
                </View>
                <Text style={styles.dropdownPickerText}>{coApplicantRelation}</Text>
                <Ionicons name="chevron-down" size={16} color="#64748b" />
              </TouchableOpacity>
                {coApplicantRelation === 'Custom' && (
                  <TextInput style={[styles.dropdownPickerBox, { marginTop: 8, color: '#0f172a', fontSize: 13.5, fontWeight: '600' }]} value={customCoAppRel} onChangeText={setCustomCoAppRel} placeholder="Enter relation" placeholderTextColor="#94a3b8" />
                )}
            </View>

            {/* Co-Applicant Full Name */}
            <View style={styles.fieldGroup}>
              <Text style={styles.fieldLabel}>
                Co-Applicant Full Name <Text style={styles.asterisk}>*</Text>
              </Text>
              <View style={styles.inputWrapper}>
                <View style={styles.inputIconBox}>
                  <Ionicons name="person-outline" size={20} color="#64748b" />
                </View>
                <TextInput
                  style={styles.textInput}
                  placeholder="Enter parent / co-applicant name"
                  placeholderTextColor="#94a3b8"
                  value={coApplicantName}
                  onChangeText={setCoApplicantName}
                />
              </View>
            </View>

            {/* Co-Applicant Monthly Income */}
            <View style={styles.fieldGroup}>
              <Text style={styles.fieldLabel}>Co-Applicant Monthly Income / Salary</Text>
              <View style={styles.inputWrapper}>
                <View style={styles.inputIconBox}>
                  <MaterialCommunityIcons name="wallet-outline" size={20} color="#64748b" />
                </View>
                <TextInput
                  style={styles.textInput}
                  placeholder="e.g. ₹95,000 / month"
                  placeholderTextColor="#94a3b8"
                  value={coApplicantIncome}
                  onChangeText={setCoApplicantIncome}
                />
              </View>
            </View>

            {/* Required Loan Amount */}
            <View style={styles.fieldGroup}>
              <Text style={styles.fieldLabel}>
                Required Education Loan Amount <Text style={styles.asterisk}>*</Text>
              </Text>
              <TouchableOpacity
                style={styles.dropdownPickerBox}
                onPress={() => setShowAmountModal(true)}
                activeOpacity={0.8}
              >
                <View style={styles.inputIconBox}>
                  <MaterialCommunityIcons name="currency-inr" size={20} color="#64748b" />
                </View>
                <Text style={styles.dropdownPickerTextHighlight}>{requiredLoanAmount}</Text>
                <Ionicons name="chevron-down" size={16} color="#64748b" />
              </TouchableOpacity>
                {requiredLoanAmount === 'Custom' && (
                  <TextInput style={[styles.dropdownPickerBox, { marginTop: 8, color: '#0f172a', fontSize: 13.5, fontWeight: '600' }]} value={customLoanAmount} onChangeText={(t) => setCustomLoanAmount(t.replace(/\D/g, ''))} placeholder="Enter custom loan amount (₹)" placeholderTextColor="#94a3b8" keyboardType="numeric" />
                )}
            </View>

            {/* Moratorium & Tenure Row */}
            <View style={styles.rowTwoCols}>
              <View style={[styles.fieldGroup, { flex: 1, marginRight: 8 }]}>
                <Text style={styles.fieldLabel}>Moratorium Period</Text>
                <TouchableOpacity
                  style={styles.dropdownPickerBox}
                  onPress={() => setShowMoratoriumModal(true)}
                  activeOpacity={0.8}
                >
                  <Text style={styles.dropdownPickerText} numberOfLines={1}>{moratoriumPeriod}</Text>
                  <Ionicons name="chevron-down" size={14} color="#64748b" />
                </TouchableOpacity>
                  {moratoriumPeriod === 'Custom' && (
                    <TextInput style={[styles.dropdownPickerBox, { marginTop: 8, color: '#0f172a', fontSize: 13, fontWeight: '600' }]} value={customMoratorium} onChangeText={setCustomMoratorium} placeholder="Enter moratorium" placeholderTextColor="#94a3b8" />
                  )}
              </View>

              <View style={[styles.fieldGroup, { flex: 1, marginLeft: 8 }]}>
                <Text style={styles.fieldLabel}>Repayment Tenure</Text>
                <TouchableOpacity
                  style={styles.dropdownPickerBox}
                  onPress={() => setShowTenureModal(true)}
                  activeOpacity={0.8}
                >
                  <Text style={styles.dropdownPickerText} numberOfLines={1}>{loanTenure}</Text>
                  <Ionicons name="chevron-down" size={14} color="#64748b" />
                </TouchableOpacity>
                  {loanTenure === 'Custom' && (
                    <TextInput style={[styles.dropdownPickerBox, { marginTop: 8, color: '#0f172a', fontSize: 13, fontWeight: '600' }]} value={customTenure} onChangeText={(t) => setCustomTenure(t.replace(/\D/g, '').slice(0, 3))} placeholder="Tenure (months)" placeholderTextColor="#94a3b8" keyboardType="numeric" />
                  )}
              </View>
            </View>

            {/* Co-applicant CIBIL */}
            <View style={styles.fieldGroup}>
              <Text style={styles.fieldLabel}>Co-Applicant CIBIL Score</Text>
              <TouchableOpacity
                style={styles.dropdownPickerBox}
                onPress={() => setShowCibilModal(true)}
                activeOpacity={0.8}
              >
                <View style={styles.inputIconBox}>
                  <MaterialCommunityIcons name="gauge" size={18} color="#64748b" />
                </View>
                <Text style={styles.dropdownPickerText}>{cibilScoreRange}</Text>
                <Ionicons name="chevron-down" size={16} color="#64748b" />
              </TouchableOpacity>
                {cibilScoreRange === 'Custom' && (
                  <TextInput style={[styles.dropdownPickerBox, { marginTop: 8, color: '#0f172a', fontSize: 13.5, fontWeight: '600' }]} value={customCibilScore} onChangeText={(t) => setCustomCibilScore(t.replace(/\D/g, '').slice(0, 3))} placeholder="Score (300-900)" placeholderTextColor="#94a3b8" keyboardType="numeric" maxLength={3} />
                )}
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

        {/* ---------------- STEP 5: Documents Section (Exact Reference Layout) ---------------- */}
        {currentStep === 5 && !submittedApp && (
          <View style={styles.cardContainer}>
            {/* Header: Step 5 – Upload Documents */}
            <View style={styles.step4BannerHeader}>
              <View style={styles.step4UploadIconBox}>
                <Feather name="upload" size={26} color="#000000" />
              </View>
              <View style={styles.step4BannerTextCol}>
                <Text style={styles.step4BannerTitle}>Step 5& – Upload Documents</Text>
                <Text style={styles.step4BannerSubtitle}>
                  Upload clear and valid education loan documents for faster approval
                </Text>
              </View>
            </View>

            {/* Document List (7 Rows) */}
            <View style={styles.docListContainer}>
              {/* Row 1: Student KYC (PAN / Aadhaar) */}
              <LoanDocItemRow
                title="Student PAN & Aadhaar"
                subtitle="Clear copy of Student KYC (Front & Back)"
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
                uploadedDoc={findUserDocument(user, 'student_pan_aadhaar', ['student kyc', 'pan', 'aadhaar'])}
                onView={handleViewDocument}
                onUploadOrReupload={() => handleUploadOrReuploadDoc('student_pan_aadhaar', 'Student PAN & Aadhaar', 'Identity Proof')}
              />
              <View style={styles.docRowDivider} />

              {/* Row 2: Co-Applicant KYC (Mandatory) */}
              <LoanDocItemRow
                title="Co-Applicant KYC (Parent / Guardian)"
                subtitle="PAN & Aadhaar card of parent or co-borrower"
                isMandatory
                iconNode={
                  <View style={styles.aadhaarBadgeFrame}>
                    <Ionicons name="sunny-outline" size={14} color="#dc2626" />
                    <Text style={styles.aadhaarBadgeText}>AADHAAR</Text>
                  </View>
                }
                uploadedDoc={findUserDocument(user, 'co_applicant_kyc', ['co-applicant', 'parent', 'guardian', 'aadhaar'])}
                onView={handleViewDocument}
                onUploadOrReupload={() => handleUploadOrReuploadDoc('co_applicant_kyc', 'Co-Applicant KYC', 'Identity Proof')}
              />
              <View style={styles.docRowDivider} />

              {/* Row 3: Admission Letter & Fee Schedule */}
              <LoanDocItemRow
                title="Admission Letter & Fee Structure"
                subtitle="Offer letter from College/University and breakdown of fees"
                isMandatory
                iconNode={
                  <View style={styles.docRoundIconWrap}>
                    <MaterialCommunityIcons name="school-outline" size={24} color="#002e75" />
                  </View>
                }
                uploadedDoc={findUserDocument(user, 'admission_letter', ['admission', 'fee structure', 'offer letter', 'college'])}
                onView={handleViewDocument}
                onUploadOrReupload={() => handleUploadOrReuploadDoc('admission_letter', 'Admission Letter', 'Other')}
              />
              <View style={styles.docRowDivider} />

              {/* Row 4: Academic Records */}
              <LoanDocItemRow
                title="Academic Records (10th, 12th, Degree)"
                subtitle="Mark sheets & passing certificates / Entrance exam scorecard"
                iconNode={
                  <View style={styles.docRoundIconWrap}>
                    <MaterialCommunityIcons name="certificate-outline" size={24} color="#002e75" />
                  </View>
                }
                uploadedDoc={findUserDocument(user, 'academic_records', ['mark sheet', 'academic', 'degree', '10th', '12th'])}
                onView={handleViewDocument}
                onUploadOrReupload={() => handleUploadOrReuploadDoc('academic_records', 'Academic Records', 'Other')}
              />
              <View style={styles.docRowDivider} />

              {/* Row 5: Co-Applicant Income Proof */}
              <LoanDocItemRow
                title="Co-Applicant Income Proof"
                subtitle="Salary slips (last 3 months) or 2 years ITR with computation"
                iconNode={
                  <View style={styles.docRoundIconWrap}>
                    <MaterialCommunityIcons name="file-document-outline" size={24} color="#002e75" />
                  </View>
                }
                uploadedDoc={findUserDocument(user, 'salary_slips', ['salary', 'payslip', 'itr', 'income'])}
                onView={handleViewDocument}
                onUploadOrReupload={() => handleUploadOrReuploadDoc('salary_slips', 'Co-Applicant Income Proof', 'Income Proof')}
              />
              <View style={styles.docRowDivider} />

              {/* Row 6: Bank Statements */}
              <LoanDocItemRow
                title="Bank Statements (Last 6 Months)"
                subtitle="Co-applicant salary / savings bank account PDF"
                iconNode={
                  <View style={styles.docRoundIconWrap}>
                    <MaterialCommunityIcons name="bank" size={24} color="#002e75" />
                  </View>
                }
                uploadedDoc={findUserDocument(user, 'bank_statement', ['statement', 'passbook'])}
                onView={handleViewDocument}
                onUploadOrReupload={() => handleUploadOrReuploadDoc('bank_statement', 'Bank Statement', 'Income Proof')}
              />
              <View style={styles.docRowDivider} />

              {/* Row 7: Photograph */}
              <LoanDocItemRow
                title="Photograph (Student & Co-Applicant)"
                subtitle="Recent passport size photos (clear & front facing)"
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

            {/* Action Buttons */}
            <View style={styles.dualButtonRow}>
              <TouchableOpacity
                style={styles.backStepButton}
                onPress={() => setCurrentStep(4)}
                activeOpacity={0.8}
              >
                <Ionicons name="arrow-back" size={18} color="#000000" />
                <Text style={styles.backStepButtonText}>Back</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.primaryActionButton}
                onPress={handleStep4Continue}
                activeOpacity={0.85}
              >
                <Text style={styles.primaryActionButtonText}>Submit Application</Text>
                <Ionicons name="arrow-forward" size={18} color="#000000" />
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
                  Please review your details and submit your education loan application.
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
                    <Text style={styles.summaryLabel}>Student Applicant</Text>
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
                    <MaterialCommunityIcons name="town-hall" size={16} color="#0f172a" style={styles.rowIcon} />
                    <Text style={styles.summaryLabel}>University / College</Text>
                  </View>
                  <Text style={styles.summaryColon}>:</Text>
                  <Text style={styles.summaryValue}>{instituteName}</Text>
                </View>

                <View style={styles.summaryRow}>
                  <View style={styles.rowLabelCol}>
                    <MaterialCommunityIcons name="book-education-outline" size={16} color="#0f172a" style={styles.rowIcon} />
                    <Text style={styles.summaryLabel}>Course Program</Text>
                  </View>
                  <Text style={styles.summaryColon}>:</Text>
                  <Text style={styles.summaryValue}>{courseName} ({studyDestination})</Text>
                </View>

                <View style={styles.summaryRow}>
                  <View style={styles.rowLabelCol}>
                    <Ionicons name="people-outline" size={16} color="#0f172a" style={styles.rowIcon} />
                    <Text style={styles.summaryLabel}>Co-Applicant</Text>
                  </View>
                  <Text style={styles.summaryColon}>:</Text>
                  <Text style={styles.summaryValue}>{coApplicantName} ({coApplicantRelation})</Text>
                </View>

                <View style={styles.summaryRow}>
                  <View style={styles.rowLabelCol}>
                    <MaterialCommunityIcons name="currency-inr" size={16} color="#0f172a" style={styles.rowIcon} />
                    <Text style={styles.summaryLabel}>Required Loan</Text>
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

            {/* Uploaded Documents Grid (7/7) */}
            <View style={styles.docsSummaryCard}>
              <View style={styles.docsSummaryHeader}>
                <View style={styles.docsSummaryTitleRow}>
                  <MaterialCommunityIcons name="file-check-outline" size={18} color="#004aad" />
                  <Text style={styles.docsSummaryTitle}>Uploaded Documents ({uploadedCount}/{totalDocsCount})</Text>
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
                    <MaterialCommunityIcons name="card-account-details-outline" size={16} color="#334155" />
                    <Text style={styles.docCheckText}>
                      Student KYC <Text style={styles.mandatoryBadge}>(Mandatory)</Text>
                    </Text>
                    <Ionicons
                      name={uploadedDocs.studentPanAadhaar ? 'checkmark-circle' : 'alert-circle'}
                      size={16}
                      color={uploadedDocs.studentPanAadhaar ? '#16a34a' : '#94a3b8'}
                      style={styles.checkIconEnd}
                    />
                  </View>

                  <View style={styles.docCheckItem}>
                    <MaterialCommunityIcons name="card-account-details" size={16} color="#334155" />
                    <Text style={styles.docCheckText}>
                      Co-Applicant KYC <Text style={styles.mandatoryBadge}>(Mandatory)</Text>
                    </Text>
                    <Ionicons
                      name={uploadedDocs.coApplicantKyc ? 'checkmark-circle' : 'alert-circle'}
                      size={16}
                      color={uploadedDocs.coApplicantKyc ? '#16a34a' : '#94a3b8'}
                      style={styles.checkIconEnd}
                    />
                  </View>

                  <View style={styles.docCheckItem}>
                    <MaterialCommunityIcons name="school-outline" size={16} color="#334155" />
                    <Text style={styles.docCheckText}>Admission Offer</Text>
                    <Ionicons
                      name={uploadedDocs.admissionLetter ? 'checkmark-circle' : 'alert-circle'}
                      size={16}
                      color={uploadedDocs.admissionLetter ? '#16a34a' : '#94a3b8'}
                      style={styles.checkIconEnd}
                    />
                  </View>

                  <View style={styles.docCheckItem}>
                    <MaterialCommunityIcons name="certificate-outline" size={16} color="#334155" />
                    <Text style={styles.docCheckText}>Academic Records</Text>
                    <Ionicons
                      name={uploadedDocs.academicRecords ? 'checkmark-circle' : 'alert-circle'}
                      size={16}
                      color={uploadedDocs.academicRecords ? '#16a34a' : '#94a3b8'}
                      style={styles.checkIconEnd}
                    />
                  </View>
                </View>

                <View style={styles.docGridCol}>
                  <View style={styles.docCheckItem}>
                    <MaterialCommunityIcons name="file-chart-outline" size={16} color="#334155" />
                    <Text style={styles.docCheckText}>Co-Applicant Income</Text>
                    <Ionicons
                      name={uploadedDocs.coApplicantIncome ? 'checkmark-circle' : 'alert-circle'}
                      size={16}
                      color={uploadedDocs.coApplicantIncome ? '#16a34a' : '#94a3b8'}
                      style={styles.checkIconEnd}
                    />
                  </View>

                  <View style={styles.docCheckItem}>
                    <MaterialCommunityIcons name="bank-transfer" size={16} color="#334155" />
                    <Text style={styles.docCheckText}>Bank Statements (6M)</Text>
                    <Ionicons
                      name={uploadedDocs.bankStatements ? 'checkmark-circle' : 'alert-circle'}
                      size={16}
                      color={uploadedDocs.bankStatements ? '#16a34a' : '#94a3b8'}
                      style={styles.checkIconEnd}
                    />
                  </View>

                  <View style={styles.docCheckItem}>
                    <Ionicons name="person-outline" size={16} color="#334155" />
                    <Text style={styles.docCheckText}>Photograph</Text>
                    <Ionicons
                      name={uploadedDocs.photograph ? 'checkmark-circle' : 'alert-circle'}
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
                I hereby confirm that the academic and co-applicant details provided are true and correct. I authorize{' '}
                <Text style={styles.declarationBold}>Loan Point</Text> to share my application with education loan partner
                banks for university tuition and living expense disbursement.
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
                Thank you for choosing Loan Point. Your Education Loan application has been received.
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
                  <Text style={styles.lifecycleLabel}>Admission & KYC Check</Text>
                </View>

                <View style={styles.lifecycleConnector} />

                <View style={styles.lifecycleNode}>
                  <View style={styles.lifecycleCircle}>
                    <MaterialCommunityIcons name="bank-outline" size={16} color="#64748b" />
                  </View>
                  <Text style={styles.lifecycleLabel}>Bank Appraisal</Text>
                </View>

                <View style={styles.lifecycleConnector} />

                <View style={styles.lifecycleNode}>
                  <View style={styles.lifecycleCircle}>
                    <MaterialCommunityIcons name="handshake-outline" size={16} color="#64748b" />
                  </View>
                  <Text style={styles.lifecycleLabel}>Sanction & Disbursement</Text>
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
                    onPress={() => Linking.openURL('tel:9545555999').catch(() => {})}
                    activeOpacity={0.8}
                  >
                    <Ionicons name="call" size={14} color="#002e75" />
                    <Text style={styles.rmCallBtnText}>Call Now</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={styles.rmWhatsappBtn}
                    onPress={() => {
                      const msg = encodeURIComponent(
                        `Hello Arvind Patil, I just submitted Education Loan Application ${submittedApp.id} for ${courseName} at ${instituteName}. Please assist.`
                      );
                      Linking.openURL(`https://api.whatsapp.com/send?phone=919545555999&text=${msg}`).catch(() => {});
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
                    Our student education finance expert will verify the university course fee schedule and connect you with student loan subsidy programs.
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

      {/* Course Level Modal */}
      <Modal visible={showCourseLevelModal} animationType="slide" transparent onRequestClose={() => setShowCourseLevelModal(false)}>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalSheet}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Select Course Level</Text>
              <TouchableOpacity onPress={() => setShowCourseLevelModal(false)}>
                <Ionicons name="close" size={24} color="#0f172a" />
              </TouchableOpacity>
            </View>
            <FlatList
              data={courseLevels}
              keyExtractor={(item) => item}
              renderItem={({ item }) => (
                <TouchableOpacity
                  style={styles.modalOptionItem}
                  onPress={() => {
                    setCourseLevel(item);
                    setShowCourseLevelModal(false);
                  }}
                >
                  <Text style={styles.modalOptionText}>{item}</Text>
                </TouchableOpacity>
              )}
            />
          </View>
        </View>
      </Modal>

      {/* Duration Modal */}
      <Modal visible={showDurationModal} animationType="slide" transparent onRequestClose={() => setShowDurationModal(false)}>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalSheet}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Select Course Duration</Text>
              <TouchableOpacity onPress={() => setShowDurationModal(false)}>
                <Ionicons name="close" size={24} color="#0f172a" />
              </TouchableOpacity>
            </View>
            <FlatList
              data={courseDurations}
              keyExtractor={(item) => item}
              renderItem={({ item }) => (
                <TouchableOpacity
                  style={styles.modalOptionItem}
                  onPress={() => {
                    setCourseDuration(item);
                    setShowDurationModal(false);
                  }}
                >
                  <Text style={styles.modalOptionText}>{item}</Text>
                </TouchableOpacity>
              )}
            />
          </View>
        </View>
      </Modal>

      {/* Admission Status Modal */}
      <Modal visible={showAdmissionModal} animationType="slide" transparent onRequestClose={() => setShowAdmissionModal(false)}>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalSheet}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Select Admission Status</Text>
              <TouchableOpacity onPress={() => setShowAdmissionModal(false)}>
                <Ionicons name="close" size={24} color="#0f172a" />
              </TouchableOpacity>
            </View>
            <FlatList
              data={admissionStatuses}
              keyExtractor={(item) => item}
              renderItem={({ item }) => (
                <TouchableOpacity
                  style={styles.modalOptionItem}
                  onPress={() => {
                    setAdmissionStatus(item);
                    setShowAdmissionModal(false);
                  }}
                >
                  <Text style={styles.modalOptionText}>{item}</Text>
                </TouchableOpacity>
              )}
            />
          </View>
        </View>
      </Modal>

      {/* Co-Applicant Relationship Modal */}
      <Modal visible={showCoApplicantRelModal} animationType="slide" transparent onRequestClose={() => setShowCoApplicantRelModal(false)}>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalSheet}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Select Relationship</Text>
              <TouchableOpacity onPress={() => setShowCoApplicantRelModal(false)}>
                <Ionicons name="close" size={24} color="#0f172a" />
              </TouchableOpacity>
            </View>
            <FlatList
              data={coApplicantRelations}
              keyExtractor={(item) => item}
              renderItem={({ item }) => (
                <TouchableOpacity
                  style={styles.modalOptionItem}
                  onPress={() => {
                    setCoApplicantRelation(item);
                    setShowCoApplicantRelModal(false);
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

      {/* Moratorium Modal */}
      <Modal visible={showMoratoriumModal} animationType="slide" transparent onRequestClose={() => setShowMoratoriumModal(false)}>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalSheet}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Select Moratorium Period</Text>
              <TouchableOpacity onPress={() => setShowMoratoriumModal(false)}>
                <Ionicons name="close" size={24} color="#0f172a" />
              </TouchableOpacity>
            </View>
            <FlatList
              data={moratoriumOptions}
              keyExtractor={(item) => item}
              renderItem={({ item }) => (
                <TouchableOpacity
                  style={styles.modalOptionItem}
                  onPress={() => {
                    setMoratoriumPeriod(item);
                    setShowMoratoriumModal(false);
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
              <Text style={styles.modalTitle}>Select Repayment Tenure</Text>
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

      {/* CIBIL Modal */}
      <Modal visible={showCibilModal} animationType="slide" transparent onRequestClose={() => setShowCibilModal(false)}>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalSheet}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Select Co-Applicant CIBIL</Text>
              <TouchableOpacity onPress={() => setShowCibilModal(false)}>
                <Ionicons name="close" size={24} color="#0f172a" />
              </TouchableOpacity>
            </View>
            <FlatList
              data={cibilOptions}
              keyExtractor={(item) => item}
              renderItem={({ item }) => (
                <TouchableOpacity
                  style={styles.modalOptionItem}
                  onPress={() => {
                    setCibilScoreRange(item);
                    setShowCibilModal(false);
                  }}
                >
                  <Text style={styles.modalOptionText}>{item}</Text>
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

  inputBox: {
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 12,
    paddingHorizontal: 14,
    height: 44,
    justifyContent: 'center',
  },

  requiredStar: {
    color: '#ef4444',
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

  continueText: {
    fontSize: 18,
    fontWeight: '800',
    color: '#000000',
    marginRight: 8,
  },

  continueArrow: {
    marginTop: 2,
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
  continueButtonText: {
    color: '#002e75',
    fontWeight: '800',
    fontSize: 16,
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
