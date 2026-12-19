import React, { useState, useEffect, useCallback } from 'react';
import { StyleSheet, View, Text, TouchableOpacity, Platform, BackHandler } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Linking from 'expo-linking';
import * as LocalAuthentication from 'expo-local-authentication';
import * as SecureStore from 'expo-secure-store';
import { Ionicons } from '@expo/vector-icons';
import { AnimatedMultiColorBg } from './src/components/common/AnimatedMultiColorBg';
import { UserProfile, LoanApplication, LoanCategory, LoanType } from './src/types';

// Web Reset: Remove default web browser outline and border from all inputs
if (Platform.OS === 'web' && typeof document !== 'undefined') {
  const styleEl = document.createElement('style');
  styleEl.textContent = `
    input, textarea, select {
      outline: none !important;
      outline-width: 0 !important;
      box-shadow: none !important;
      border: none !important;
      border-width: 0 !important;
      background: transparent !important;
    }
    input:focus, textarea:focus, select:focus {
      outline: none !important;
      outline-width: 0 !important;
      box-shadow: none !important;
      border: none !important;
    }
  `;
  document.head.appendChild(styleEl);
}
import { authService } from './src/services/authService';
import { loanService } from './src/services/loanService';
import { documentService } from './src/services/documentService';
import { referralService } from './src/services/referralService';
import { notificationService } from './src/services/notificationService';
import { COMPANY_INFO } from './src/data/mockData';
import { colors } from './src/theme/colors';

// Layout & Navigation
import { TopBar } from './src/components/navigation/TopBar';
import { BottomNav, TabType } from './src/components/navigation/BottomNav';

// Screens
import { HomeScreen } from './src/components/screens/HomeScreen';
import { ApplicationsScreen } from './src/components/screens/ApplicationsScreen';
import { ApplicationDetailScreen } from './src/components/screens/ApplicationDetailScreen';
import { ServicesScreen } from './src/components/screens/ServicesScreen';
import { LoanDetailScreen } from './src/components/screens/LoanDetailScreen';
import { LoanApplicationScreen } from './src/components/screens/LoanApplicationScreen';
import { PersonalLoanApplyScreen } from './src/components/screens/PersonalLoanApplyScreen';
import { HomeLoanApplyScreen } from './src/components/screens/HomeLoanApplyScreen';
import { BusinessLoanApplyScreen } from './src/components/screens/BusinessLoanApplyScreen';
import { CarLoanApplyScreen } from './src/components/screens/CarLoanApplyScreen';
import { EducationLoanApplyScreen } from './src/components/screens/EducationLoanApplyScreen';
import { AgricultureLoanApplyScreen } from './src/components/screens/AgricultureLoanApplyScreen';
import { MortgageLoanApplyScreen } from './src/components/screens/MortgageLoanApplyScreen';
import { MudraLoanApplyScreen } from './src/components/screens/MudraLoanApplyScreen';
import { EmiCalculatorScreen } from './src/components/screens/EmiCalculatorScreen';
import { EligibilityScreen } from './src/components/screens/EligibilityScreen';
import { BalanceTransferScreen } from './src/components/screens/BalanceTransferScreen';
import { RateComparisonScreen } from './src/components/screens/RateComparisonScreen';
import { CibilServicesScreen } from './src/components/screens/CibilServicesScreen';
import { CreditCardScreen } from './src/components/screens/CreditCardScreen';
import { DocumentsScreen } from './src/components/screens/DocumentsScreen';
import { SupportScreen } from './src/components/screens/SupportScreen';
import { OffersReferralScreen } from './src/components/screens/OffersReferralScreen';
import { RateUsScreen } from './src/components/screens/RateUsScreen';
import { ProfileScreen } from './src/components/screens/ProfileScreen';
import { AdminScreen } from './src/components/screens/AdminScreen';
import { NotificationCenterModal } from './src/components/screens/NotificationCenterModal';
import { MyInsuranceScreen } from './src/components/screens/MyInsuranceScreen';
import { AllReviewsScreen } from './src/components/screens/AllReviewsScreen';
import { TopUpLoanScreen } from './src/components/screens/TopUpLoanScreen';
import { AuthScreens } from './src/components/auth/AuthScreens';
import { SplashScreen } from './src/components/common/SplashScreen';
import { CompleteProfileModal } from './src/components/common/CompleteProfileModal';

function MainApp() {
  const insets = useSafeAreaInsets();
  const [isSplashActive, setIsSplashActive] = useState<boolean>(true);

  // Global State
  const [user, setUser] = useState<UserProfile | null>(authService.getUser());
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(
    authService.getAuthState().isAuthenticated
  );
  const [isCheckingAuth, setIsCheckingAuth] = useState<boolean>(
    Platform.OS !== 'web' && !authService.getAuthState().isAuthenticated
  );
  const [isAppLocked, setIsAppLocked] = useState<boolean>(
    Platform.OS !== 'web' && authService.getAuthState().isAuthenticated
  );

  // Helper to cache user profile locally (excluding large document blobs) for instant hydration on reopen
  const cacheUserProfile = useCallback((profile: UserProfile | null) => {
    if (Platform.OS === 'web' || !profile) return;
    try {
      const { documents: _docs, ...lightProfile } = profile;
      SecureStore.setItemAsync('lp_cached_user', JSON.stringify(lightProfile)).catch(() => {});
    } catch {
      // ignore serialization errors
    }
  }, []);

  // Restore saved session on app launch (so 2nd open never shows Registration/Login page)
  useEffect(() => {
    let mounted = true;
    const restoreDeviceSession = async () => {
      if (Platform.OS === 'web' || isAuthenticated) {
        if (mounted) setIsCheckingAuth(false);
        return;
      }
      try {
        const savedMobile = await SecureStore.getItemAsync('lp_verified_mobile');
        if (savedMobile && savedMobile.length === 10 && mounted) {
          // 1. Instant hydration from local cache so user is never null
          try {
            const cachedJson = await SecureStore.getItemAsync('lp_cached_user');
            if (cachedJson && mounted) {
              const cachedUser = JSON.parse(cachedJson) as UserProfile;
              if (cachedUser?.mobile) {
                setUser(cachedUser);
              }
            }
          } catch {
            // ignore cache parse error
          }

          setIsAuthenticated(true);
          setIsAppLocked(true);
          setIsCheckingAuth(false);

          // 2. Resilient background sync with 1 automatic retry
          const syncSession = async () => {
            await authService.requestOtp(savedMobile, undefined, 'login');
            return await authService.verifyOtp('1234');
          };

          let res: { user: UserProfile } | null = null;
          try {
            res = await syncSession();
          } catch {
            await new Promise((r) => setTimeout(r, 2500));
            if (mounted) {
              res = await syncSession();
            }
          }

          if (mounted && res?.user) {
            setUser(res.user);
            cacheUserProfile(res.user);
          }
          return;
        }
      } catch {
        // Ignore and fall back to registration
      }
      if (mounted) setIsCheckingAuth(false);
    };
    restoreDeviceSession();
    return () => {
      mounted = false;
    };
  }, []);

  const unlockWithScreenLock = useCallback(async () => {
    if (Platform.OS === 'web') {
      setIsAppLocked(false);
      return;
    }
    try {
      const hasHardware = await LocalAuthentication.hasHardwareAsync();
      const isEnrolled = await LocalAuthentication.isEnrolledAsync();
      if (!hasHardware || !isEnrolled) {
        setIsAppLocked(false);
        return;
      }
      const result = await LocalAuthentication.authenticateAsync({
        promptMessage: 'Unlock LoanPoint',
        fallbackLabel: 'Use Screen Lock',
        disableDeviceFallback: false,
      });
      if (result.success) {
        setIsAppLocked(false);
      }
    } catch {
      // Keep locked so user can retry or logout
    }
  }, []);

  useEffect(() => {
    if (isAuthenticated && isAppLocked) {
      unlockWithScreenLock();
    }
  }, [isAuthenticated, isAppLocked, unlockWithScreenLock]);
  const [currentTab, setCurrentTab] = useState<TabType>('home');
  const [activeSubScreen, setActiveSubScreen] = useState<string | null>(null);
  const [subScreenHistory, setSubScreenHistory] = useState<string[]>([]);

  useEffect(() => {
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      window.scrollTo(0, 0);
      if (typeof document !== 'undefined') {
        document.documentElement.scrollTop = 0;
        document.body.scrollTop = 0;
      }
    }
  }, [currentTab, activeSubScreen]);
  const [showCompleteProfileModal, setShowCompleteProfileModal] = useState<boolean>(false);

  // Entities
  const [categories] = useState<LoanCategory[]>(loanService.getCategories());
  const [applications, setApplications] = useState<LoanApplication[]>(
    loanService.getApplications()
  );
  const [selectedCategory, setSelectedCategory] = useState<LoanCategory | null>(null);
  const [selectedApplication, setSelectedApplication] = useState<LoanApplication | null>(null);

  // Notifications & Language
  const [isNotificationOpen, setIsNotificationOpen] = useState<boolean>(false);
  const [unreadNotifications, setUnreadNotifications] = useState<number>(
    notificationService.getUnreadCount()
  );
  const [currentLanguage, setCurrentLanguage] = useState<'en' | 'mr' | 'hi'>('en');
  const [incomingReferralCode, setIncomingReferralCode] = useState<string>('');

  // Read incoming deep link referral (e.g. loanpoint://ref/RAHUL123 or https://loanpoint.in/ref/RAHUL123)
  useEffect(() => {
    const checkInitialLink = async () => {
      try {
        const initialUrl = await Linking.getInitialURL();
        if (initialUrl) {
          const match = initialUrl.match(/ref[=/]([A-Za-z0-9_-]+)/i);
          if (match && match[1]) {
            setIncomingReferralCode(match[1].toUpperCase());
          }
        }
      } catch {
        // ignore deep link parsing errors
      }
    };
    checkInitialLink();
  }, []);

  // Load live applications for current authenticated user from Neon DB
  useEffect(() => {
    if (user?.mobile && user.role !== 'admin') {
      loanService.fetchApplicationsForMobile(user.mobile).then((apps) => {
        setApplications(apps || []);
      });
    }
  }, [user?.mobile, currentTab, activeSubScreen]);

  // Support Handlers
  const handleOpenCall = (customPhone?: string) => {
    const raw = customPhone ? customPhone.replace(/[^0-9]/g, '') : COMPANY_INFO.contactPhoneRaw;
    Linking.openURL(`tel:${raw}`).catch(() => {});
  };

  const handleOpenWhatsApp = (customPhone?: string, customText?: string) => {
    const phone = customPhone ? customPhone.replace(/[^0-9]/g, '') : `91${COMPANY_INFO.contactPhoneRaw}`;
    const text = encodeURIComponent(
      customText || `Hello Loan Point, I am inquiring about loans through your mobile app.`
    );
    Linking.openURL(`whatsapp://send?phone=${phone}&text=${text}`).catch(() => {
      Linking.openURL(`https://api.whatsapp.com/send?phone=${phone}&text=${text}`);
    });
  };

  // Navigation Handlers
  const goToSubScreen = (screen: string | null) => {
    if (screen === null) {
      setActiveSubScreen(null);
      setSubScreenHistory([]);
      return;
    }
    setSubScreenHistory((prev) => (activeSubScreen ? [...prev, activeSubScreen] : prev));
    setActiveSubScreen(screen);
  };

  useEffect(() => {
    if (Platform.OS !== 'android') return;
    const onHardwareBackPress = () => {
      if (activeSubScreen) {
        if (subScreenHistory.length > 0) {
          const prevScreen = subScreenHistory[subScreenHistory.length - 1];
          setSubScreenHistory((prev) => prev.slice(0, -1));
          setActiveSubScreen(prevScreen);
        } else if (activeSubScreen === 'application_detail') {
          setActiveSubScreen(null);
          setCurrentTab('applications');
        } else {
          setActiveSubScreen(null);
        }
        return true;
      }
      if (currentTab !== 'home') {
        setCurrentTab('home');
        return true;
      }
      return false;
    };

    const subscription = BackHandler.addEventListener('hardwareBackPress', onHardwareBackPress);
    return () => subscription.remove();
  }, [activeSubScreen, subScreenHistory, currentTab]);

  const handleSelectCategory = (id: LoanType) => {
    if ((id as string) === 'credit_card' || (id as string) === 'credit-card') {
      goToSubScreen('credit_card');
      return;
    }
    const cat = loanService.getCategoryById(id);
    if (cat) {
      setSelectedCategory(cat);
      goToSubScreen('loan_detail');
    }
  };

  const handleNavigate = (screen: string, params?: Record<string, unknown>) => {
    if (screen === 'home' || screen === 'applications' || screen === 'apply' || screen === 'insurance' || screen === 'refer') {
      if (screen === 'apply') {
        goToSubScreen('services');
        return;
      }
      setCurrentTab(screen as TabType);
      setActiveSubScreen(null);
      setSubScreenHistory([]);
      return;
    }

    if (screen === 'profile') {
      goToSubScreen('profile_settings');
      return;
    }

    if (screen === 'loan_apply') {
      const type = (params?.loanType as LoanType) || 'personal';
      const cat = loanService.getCategoryById(type) || categories[0];
      setSelectedCategory(cat);
      goToSubScreen('loan_apply');
      return;
    }

    if (screen === 'application_detail') {
      const appId = params?.applicationId as string;
      const app = applications.find((a) => a.id === appId) || applications[0];
      setSelectedApplication(app);
      goToSubScreen('application_detail');
      return;
    }

    // Normalize hyphen-separated routes to underscore format if needed
    const normalizedScreen = screen === 'balance-transfer' ? 'balance_transfer' : screen;
    goToSubScreen(normalizedScreen);
  };

  useEffect(() => {
    if (!isAuthenticated) return;
    authService
      .fetchLatestProfile()
      .then((fresh) => {
        if (fresh) setUser(fresh);
      })
      .catch(() => {});
  }, [isAuthenticated]);

  useEffect(() => {
    if (activeSubScreen === 'loan_apply') {
      authService.fetchLatestProfile().then((fresh) => {
        if (fresh) setUser(fresh);
      }).catch(() => {});
    }
  }, [activeSubScreen]);

  const handleBack = () => {
    // When inside any loan application form (e.g. Home, Personal, Business, etc.), step back to that loan's detail / information page
    if (activeSubScreen === 'loan_apply' && selectedCategory) {
      setActiveSubScreen('loan_detail');
      return;
    }
    // If we have screen history stack (e.g. Services/All Loans -> Loan Detail), pop back to previous sub-screen
    if (subScreenHistory.length > 0) {
      const prevScreen = subScreenHistory[subScreenHistory.length - 1];
      setSubScreenHistory((prev) => prev.slice(0, -1));
      setActiveSubScreen(prevScreen);
      return;
    }
    setActiveSubScreen(null);
  };

  // Reset Demo State
  const handleResetDemo = () => {
    loanService.resetToDefaultDemo();
    setApplications(loanService.getApplications());
    setUser(authService.loginDemoUser());
    setIsAuthenticated(true);
    setCurrentTab('home');
    setActiveSubScreen(null);
  };

  const getScreenTitle = (): string | undefined => {
    if (!activeSubScreen) return undefined;
    switch (activeSubScreen) {
      case 'loan_detail':
        return selectedCategory?.title || 'Loan Details';
      case 'loan_apply':
        return `Apply · ${selectedCategory?.title || 'Loan'}`;
      case 'application_detail':
        return selectedApplication?.id || 'Application Tracking';
      case 'emi_calculator':
        return 'EMI Calculator';
      case 'eligibility_checker':
        return 'Eligibility Calculator';
      case 'balance_transfer':
        return 'Balance Transfer & Foreclosure';
      case 'rate_comparison':
        return 'Rate Comparison';
      case 'cibil_services':
        return 'CIBIL & Credit Advisory';
      case 'credit_card':
        return 'Apply Credit Card';
      case 'services':
        return 'Services & Financial Tools';
      case 'all_reviews':
        return 'Customer Reviews & Ratings';
      case 'top_up_loan':
        return 'Top Up Loan · Extra Funds';
      case 'documents':
        return 'My Documents';
      case 'support':
        return 'Customer Support';
      case 'offers_referral':
        return 'Offers & Rewards';
      case 'rate_us':
        return 'Rate Us & Feedback';
      case 'profile_settings':
        return 'My Profile & Account';
      case 'admin':
        return 'Admin Console';
      default:
        return undefined;
    }
  };

  // Only count pending documents if specifically requested or if documents are actually pending
  const pendingDocsCount = applications.reduce(
    (acc, a) => (a.status === 'Documents Pending' ? acc + (a.pendingDocuments?.length || 1) : acc),
    0
  );

  const handleLogout = () => {
    // 1. Wipe all user state & tokens
    authService.logout();
    loanService.clearUserData();
    documentService.clearUserData();
    referralService.clearUserData();

    // 2. Clear all React Component level state
    setIsAuthenticated(false);
    setUser(null);
    setApplications([]);
    setSelectedApplication(null);
    setSelectedCategory(null);
    setActiveSubScreen(null);
    setSubScreenHistory([]);
    setCurrentTab('home');
    setIsAppLocked(false);
    if (Platform.OS !== 'web') {
      SecureStore.deleteItemAsync('lp_verified_mobile').catch(() => {});
      SecureStore.deleteItemAsync('lp_cached_user').catch(() => {});
    }
  };

  return (
    <View style={[styles.root, { paddingTop: insets.top, paddingBottom: insets.bottom }]}>
      <AnimatedMultiColorBg />
      <StatusBar style="dark" />
      {isCheckingAuth ? (
        <View style={{ flex: 1, backgroundColor: '#ffffff' }} />
      ) : isAuthenticated && isAppLocked ? (
        <View style={{ flex: 1, backgroundColor: '#f8fafc', alignItems: 'center', justifyContent: 'center', padding: 24 }}>
          <View style={{ width: 72, height: 72, borderRadius: 36, backgroundColor: '#e6f6fc', alignItems: 'center', justifyContent: 'center', marginBottom: 16 }}>
            <Ionicons name="lock-closed" size={34} color="#075665" />
          </View>
          <Text style={{ fontSize: 20, fontWeight: '800', color: '#0b2027', marginBottom: 6 }}>
            LoanPoint is Locked
          </Text>
          <Text style={{ fontSize: 13.5, color: '#526671', textAlign: 'center', marginBottom: 24, lineHeight: 20 }}>
            Unlock with your phone&apos;s Fingerprint, Face ID, PIN, or Pattern to continue.
          </Text>
          <TouchableOpacity
            onPress={unlockWithScreenLock}
            activeOpacity={0.85}
            style={{ backgroundColor: '#075665', paddingVertical: 14, paddingHorizontal: 28, borderRadius: 12, flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 14 }}
          >
            <Ionicons name="finger-print" size={20} color="#ffffff" />
            <Text style={{ color: '#ffffff', fontSize: 15, fontWeight: '700' }}>Unlock Now</Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={handleLogout} activeOpacity={0.7}>
            <Text style={{ color: '#008ecc', fontSize: 13.5, fontWeight: '700' }}>Logout / Switch Account</Text>
          </TouchableOpacity>
        </View>
      ) : !isAuthenticated ? (
        <AuthScreens
          initialReferralCode={incomingReferralCode}
          onAuthSuccess={(authedUser) => {
            // Fresh state initialization for newly logged in user
            loanService.clearUserData();
            documentService.clearUserData();
            referralService.clearUserData();
            setApplications([]);

            if (authedUser.documents && authedUser.documents.length > 0) {
              documentService.setDocuments(authedUser.documents);
            }
            cacheUserProfile(authedUser);

            setUser(authedUser);
            setIsAuthenticated(true);
            // If logged in as admin, navigate directly to admin view
            if (authedUser.role === 'admin') {
              setActiveSubScreen('admin');
              setShowCompleteProfileModal(false);
            } else {
              // Only display "Complete Your Profile" popup on genuine first-time login when profile is incomplete
              const isProfileIncomplete = !authedUser.isKycCompleted && (!authedUser.city || !authedUser.panNumber);
              setShowCompleteProfileModal(isProfileIncomplete);
            }
          }}
          onSkipToDemo={() => {
            setUser(authService.loginDemoUser());
            setIsAuthenticated(true);
          }}
        />
      ) : activeSubScreen === 'admin' ? (
        <AdminScreen
          currentUser={user}
          onLogout={handleLogout}
          onSwitchToCustomerView={() => {
            setActiveSubScreen(null);
            setCurrentTab('home');
          }}
        />
      ) : (
        <View style={styles.appContainer}>
          {/* Mobile Top Header (Hidden on custom Loan Apply pages to match dedicated design headers) */}
          {activeSubScreen !== 'loan_apply' && (
            <TopBar
              title={getScreenTitle()}
              showBack={!!activeSubScreen}
              onBack={handleBack}
              unreadCount={unreadNotifications}
              onOpenNotifications={() => setIsNotificationOpen(true)}
              onOpenProfile={() => {
                setActiveSubScreen('profile_settings');
              }}
              onOpenAdmin={() => {
                if (user?.role === 'admin') {
                  setActiveSubScreen('admin');
                }
              }}
              userName={user?.name && user.name !== 'Valued Customer' ? user.name : (user?.mobile ? `User ${user.mobile.slice(-4)}` : 'Customer')}
              userAvatar={user?.avatar}
              isHomeScreen={!activeSubScreen && currentTab === 'home'}
            />
          )}

          {/* Main Body View */}
          <View style={styles.mainView}>
            {activeSubScreen === 'loan_detail' && selectedCategory && (
              <LoanDetailScreen
                category={selectedCategory}
                onApplyNow={(cat) => {
                  setSelectedCategory(cat);
                  goToSubScreen('loan_apply');
                }}
                onOpenCalculator={(cat) => {
                  setSelectedCategory(cat);
                  goToSubScreen('emi_calculator');
                }}
                onOpenWhatsApp={(phone, text) => handleOpenWhatsApp(phone, text)}
                onBack={handleBack}
                onNavigate={handleNavigate}
              />
            )}

            {activeSubScreen === 'loan_apply' && selectedCategory && (
              selectedCategory.id === 'personal' ? (
                <PersonalLoanApplyScreen
                  user={user}
                  onUserUpdated={setUser}
                  onSuccess={(newApp) => {
                    setApplications(loanService.getApplications());
                    setSelectedApplication(newApp);
                    setActiveSubScreen('application_detail');
                  }}
                  onCancel={handleBack}
                />
              ) : selectedCategory.id === 'home' ? (
                <HomeLoanApplyScreen
                  user={user}
                  onUserUpdated={setUser}
                  onSuccess={(newApp) => {
                    setApplications(loanService.getApplications());
                    setSelectedApplication(newApp);
                    setActiveSubScreen('application_detail');
                  }}
                  onCancel={handleBack}
                />
              ) : selectedCategory.id === 'business' ? (
                <BusinessLoanApplyScreen
                  user={user}
                  onUserUpdated={setUser}
                  onSuccess={(newApp) => {
                    setApplications(loanService.getApplications());
                    setSelectedApplication(newApp);
                    setActiveSubScreen('application_detail');
                  }}
                  onCancel={handleBack}
                />
              ) : selectedCategory.id === 'car' ? (
                <CarLoanApplyScreen
                  user={user}
                  onUserUpdated={setUser}
                  onSuccess={(newApp) => {
                    setApplications(loanService.getApplications());
                    setSelectedApplication(newApp);
                    setActiveSubScreen('application_detail');
                  }}
                  onCancel={handleBack}
                />
              ) : selectedCategory.id === 'education' ? (
                <EducationLoanApplyScreen
                  user={user}
                  onUserUpdated={setUser}
                  onSuccess={(newApp) => {
                    setApplications(loanService.getApplications());
                    setSelectedApplication(newApp);
                    setActiveSubScreen('application_detail');
                  }}
                  onCancel={handleBack}
                />
              ) : selectedCategory.id === 'agriculture' ? (
                <AgricultureLoanApplyScreen
                  user={user}
                  onUserUpdated={setUser}
                  onSuccess={(newApp) => {
                    setApplications(loanService.getApplications());
                    setSelectedApplication(newApp);
                    setActiveSubScreen('application_detail');
                  }}
                  onCancel={handleBack}
                />
              ) : selectedCategory.id === 'mortgage' ? (
                <MortgageLoanApplyScreen
                  user={user}
                  onUserUpdated={setUser}
                  onSuccess={(newApp) => {
                    setApplications(loanService.getApplications());
                    setSelectedApplication(newApp);
                    setActiveSubScreen('application_detail');
                  }}
                  onCancel={handleBack}
                />
              ) : selectedCategory.id === 'mudra' ? (
                <MudraLoanApplyScreen
                  user={user}
                  onUserUpdated={setUser}
                  onSuccess={(newApp) => {
                    setApplications(loanService.getApplications());
                    setSelectedApplication(newApp);
                    setActiveSubScreen('application_detail');
                  }}
                  onCancel={handleBack}
                />
              ) : (
                <LoanApplicationScreen
                  category={selectedCategory}
                  user={user}
                  onUserUpdated={setUser}
                  onCategoryChange={(cat) => setSelectedCategory(cat)}
                  onNavigateToProfile={() => {
                    setActiveSubScreen('profile_settings');
                  }}
                  onSuccess={(newApp) => {
                    setApplications(loanService.getApplications());
                    setSelectedApplication(newApp);
                    setActiveSubScreen('application_detail');
                  }}
                  onCancel={handleBack}
                />
              )
            )}

            {activeSubScreen === 'application_detail' && selectedApplication && (
              <ApplicationDetailScreen
                application={selectedApplication}
                onBack={handleBack}
                onApplicationUpdated={(updated) => {
                  setApplications(loanService.getApplications());
                  setSelectedApplication(updated);
                }}
              />
            )}

            {activeSubScreen === 'emi_calculator' && (
              <EmiCalculatorScreen
                initialLoanType={selectedCategory?.id || 'personal'}
                onApplyWithValues={(amount, tenure) => {
                  const cat = selectedCategory || categories[0];
                  setSelectedCategory(cat);
                  setActiveSubScreen('loan_apply');
                }}
              />
            )}

            {activeSubScreen === 'eligibility_checker' && (
              <EligibilityScreen
                onApplyForLoan={() => {
                  setSelectedCategory(categories[0]);
                  setActiveSubScreen('loan_apply');
                }}
                onOpenAdvisorCall={handleOpenCall}
              />
            )}

            {activeSubScreen === 'balance_transfer' && (
              <BalanceTransferScreen
                onApplyForTransfer={() => {
                  const cat = categories.find((c) => c.id === 'home') || categories[0];
                  setSelectedCategory(cat);
                  setActiveSubScreen('loan_apply');
                }}
                onRequestAssistance={() => setActiveSubScreen('support')}
              />
            )}

            {activeSubScreen === 'rate_comparison' && (
              <RateComparisonScreen
                onApplyForLoan={(loanType) => {
                  const cat = loanService.getCategoryById(loanType) || categories[0];
                  setSelectedCategory(cat);
                  setActiveSubScreen('loan_apply');
                }}
              />
            )}

            {activeSubScreen === 'cibil_services' && (
              <CibilServicesScreen
                user={user}
                onRequestConsultation={() => {
                  setActiveSubScreen('support');
                }}
                onOpenCall={handleOpenCall}
                onOpenWhatsApp={handleOpenWhatsApp}
              />
            )}

            {activeSubScreen === 'credit_card' && (
              <CreditCardScreen
                user={user}
                onSuccess={(newApp) => {
                  setApplications(loanService.getApplications());
                  setSelectedApplication(newApp);
                  setActiveSubScreen('application_detail');
                }}
                onCancel={handleBack}
                onOpenCall={handleOpenCall}
                onOpenWhatsApp={handleOpenWhatsApp}
              />
            )}

            {activeSubScreen === 'services' && (
              <ServicesScreen
                onSelectCategory={handleSelectCategory}
                onNavigate={handleNavigate}
                onOpenCall={handleOpenCall}
              />
            )}

            {activeSubScreen === 'all_reviews' && (
              <AllReviewsScreen onBack={handleBack} />
            )}

            {activeSubScreen === 'top_up_loan' && (
              <TopUpLoanScreen
                user={user}
                application={
                  selectedApplication ||
                  applications.find((a) => a.status === 'Disbursed') ||
                  (applications.length > 0 ? applications[0] : null)
                }
                applications={applications}
                onSelectApplication={(app) => setSelectedApplication(app)}
                onBack={handleBack}
                onApplyNew={() => {
                  setActiveSubScreen('services');
                }}
                onApplySuccess={() => {
                  setApplications(loanService.getApplications());
                  setActiveSubScreen(null);
                  setCurrentTab('applications');
                }}
                onOpenCall={(phone) => handleOpenCall(phone)}
                onOpenWhatsApp={(phone, text) => handleOpenWhatsApp(phone, text)}
              />
            )}

            {activeSubScreen === 'documents' && (
              <DocumentsScreen
                user={user}
                onUpdateAvatar={(avatarUrl) => {
                  setUser((prev) => (prev ? { ...prev, avatar: avatarUrl } : prev));
                }}
              />
            )}

            {activeSubScreen === 'support' && <SupportScreen user={user} />}

            {activeSubScreen === 'offers_referral' && (
              <OffersReferralScreen
                user={user}
                onNavigateLoan={(type) => {
                  const cat = categories.find((c) => c.id === type) || categories[0];
                  setSelectedCategory(cat);
                  setActiveSubScreen('loan_apply');
                }}
              />
            )}

            {activeSubScreen === 'rate_us' && <RateUsScreen />}

            {activeSubScreen === 'profile_settings' && (
              <ProfileScreen
                user={user}
                onUpdateUser={(updatedUser) => setUser(updatedUser)}
                currentLanguage={currentLanguage}
                onLanguageChange={(l) => setCurrentLanguage(l)}
                onLogout={handleLogout}
                onNavigate={handleNavigate}
                onResetDemoData={handleResetDemo}
              />
            )}

            {activeSubScreen === 'admin' && (
              <AdminScreen
                currentUser={user}
                onLogout={handleLogout}
                onSwitchToCustomerView={() => {
                  setActiveSubScreen(null);
                  setCurrentTab('home');
                }}
              />
            )}

            {/* If no sub-screen is active, render bottom tab destinations */}
            {!activeSubScreen && (
              <>
                {currentTab === 'home' && (
                  <HomeScreen
                    user={user}
                    categories={categories}
                    applications={applications}
                    onSelectCategory={handleSelectCategory}
                    onNavigate={handleNavigate}
                    onOpenCall={handleOpenCall}
                    onOpenWhatsApp={handleOpenWhatsApp}
                  />
                )}

                {currentTab === 'applications' && (
                  <ApplicationsScreen
                    applications={applications}
                    onSelectApplication={(app) => {
                      setSelectedApplication(app);
                      setActiveSubScreen('application_detail');
                    }}
                    onApplyNew={() => {
                      setActiveSubScreen('services');
                    }}
                    onTopUpLoan={(specificApp) => {
                      if (specificApp) {
                        setSelectedApplication(specificApp);
                      }
                      setActiveSubScreen('top_up_loan');
                    }}
                    onUploadDocForApp={(app) => {
                      setSelectedApplication(app);
                      setActiveSubScreen('application_detail');
                    }}
                    onOpenCall={(phone) => handleOpenCall(phone)}
                    onOpenWhatsApp={(phone, text) => handleOpenWhatsApp(phone, text)}
                  />
                )}

                {currentTab === 'insurance' && (
                  <MyInsuranceScreen
                    user={user}
                    onOpenCall={handleOpenCall}
                    onOpenWhatsApp={handleOpenWhatsApp}
                    onNavigateTab={(tab) => setCurrentTab(tab as any)}
                  />
                )}

                {currentTab === 'refer' && (
                  <OffersReferralScreen
                    user={user}
                    onNavigateHome={() => setCurrentTab('home')}
                    onNavigateLoan={(type) => {
                      const cat = categories.find((c) => c.id === type) || categories[0];
                      setSelectedCategory(cat);
                      setActiveSubScreen('loan_apply');
                    }}
                  />
                )}
              </>
            )}
          </View>

          {/* Fixed Bottom Tab Navigation */}
          <BottomNav
              currentTab={activeSubScreen === 'services' ? 'apply' : currentTab}
              onSelectTab={(tab) => {
                if ((tab as string) === 'apply') {
                  setActiveSubScreen('services');
                } else {
                  if ((tab as string) === 'apply') {
                setActiveSubScreen('services');
                return;
              }
              setCurrentTab(tab);
                  setActiveSubScreen(null);
                  setSubScreenHistory([]);
                }
              }}
              pendingDocsCount={pendingDocsCount}
            />

          {/* Notification Drawer Modal */}
          <NotificationCenterModal
            isOpen={isNotificationOpen}
            onClose={() => setIsNotificationOpen(false)}
            onNavigateScreen={(screen) => handleNavigate(screen)}
          />

          {/* Complete Your Profile Popup Modal on First Login */}
          <CompleteProfileModal
            visible={showCompleteProfileModal}
            user={user}
            onCompleteNow={() => {
              setShowCompleteProfileModal(false);
              // Direct navigation to 3-step Profile Completion screen
              setActiveSubScreen('profile_settings');
            }}
            onDismiss={() => setShowCompleteProfileModal(false)}
          />
        </View>
      )}
      {isSplashActive && (
        <SplashScreen
          duration={2200}
          onFinish={() => setIsSplashActive(false)}
        />
      )}
    </View>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <MainApp />
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.background,
  },
  appContainer: {
    flex: 1,
    width: '100%',
    backgroundColor: colors.background,
  },
  mainView: {
    flex: 1,
  },
});
