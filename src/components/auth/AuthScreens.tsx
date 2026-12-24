import React, { useState, useEffect } from 'react';
import {
  StyleSheet,
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
  Platform,
  Image,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as SecureStore from 'expo-secure-store';
import * as LocalAuthentication from 'expo-local-authentication';
import { UserProfile } from '../../types';
import { authService } from '../../services/authService';
import { SignUpScreen } from './SignUpScreen';
import { SixDigitOtpInput } from './SixDigitOtpInput';
import { colors } from '../../theme/colors';

interface AuthScreensProps {
  onAuthSuccess: (user: UserProfile) => void;
  onSkipToDemo: () => void;
  initialReferralCode?: string;
}

export type AuthMode = 'signup' | 'login' | 'otp';

// Temporary toggle: when true, clicking "Send 4-Digit OTP" skips WhatsApp OTP entry and opens the account directly
const TEMP_BYPASS_WHATSAPP_OTP = true;

export const AuthScreens: React.FC<AuthScreensProps> = ({
  onAuthSuccess,
  onSkipToDemo,
  initialReferralCode = '',
}) => {
  const [authMode, setAuthMode] = useState<AuthMode>('signup');
  const [otpChannel, setOtpChannel] = useState<'whatsapp' | 'email'>('email');
  const [mobileNumber, setMobileNumber] = useState<string>('');
  const [loginEmail, setLoginEmail] = useState<string>('');
  const [otpCode, setOtpCode] = useState<string>('');
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const cleanMobile = mobileNumber.replace(/\D/g, '');
  const isMobileValid = cleanMobile.length === 10;

  // If this mobile was already verified before on this device (not logged out), unlock with Screen Lock directly
  useEffect(() => {
    let isMounted = true;
    const tryAutoUnlockSameMobile = async () => {
      if (Platform.OS === 'web') return;
      try {
        const savedMobile = await SecureStore.getItemAsync('lp_verified_mobile');
        if (!savedMobile || savedMobile.length !== 10 || !isMounted) return;

        const hasHardware = await LocalAuthentication.hasHardwareAsync();
        const isEnrolled = await LocalAuthentication.isEnrolledAsync();
        if (hasHardware && isEnrolled) {
          const authRes = await LocalAuthentication.authenticateAsync({
            promptMessage: 'Unlock LoanPoint',
            fallbackLabel: 'Use Screen Lock',
            disableDeviceFallback: false,
          });
          if (!authRes.success || !isMounted) return;
        }

        await authService.requestOtp(savedMobile, undefined, 'login');
        const res = await authService.verifyOtp('1234');
        if (isMounted) {
          onAuthSuccess(res.user);
        }
      } catch {
        // Fallback to SignUpScreen if auto-unlock fails
      }
    };
    tryAutoUnlockSameMobile();
    return () => {
      isMounted = false;
    };
  }, [onAuthSuccess]);

  const handleRequestOtp = async () => {
    setErrorMessage(null);
    if (!isMobileValid) {
      setErrorMessage('Please enter a valid 10-digit mobile number');
      return;
    }
    if (otpChannel === 'email' && (!loginEmail.trim() || !loginEmail.includes('@'))) {
      setErrorMessage('Please enter a valid email address for Email OTP');
      return;
    }
    setIsLoading(true);
    try {
      await authService.requestOtp(
        cleanMobile,
        undefined,
        'login',
        otpChannel === 'email' ? { name: '', email: loginEmail.trim() } : undefined
      );
      if (TEMP_BYPASS_WHATSAPP_OTP && otpChannel === 'whatsapp') {
        const res = await authService.verifyOtp('1234');
        if (Platform.OS !== 'web' && cleanMobile.length === 10) {
          SecureStore.setItemAsync('lp_verified_mobile', cleanMobile).catch(() => { });
        }
        onAuthSuccess(res.user);
        return;
      }
      setOtpCode('');
      setAuthMode('otp');
    } catch (err: unknown) {
      setErrorMessage(err instanceof Error ? err.message : 'Failed to send OTP');
    } finally {
      setIsLoading(false);
    }
  };

  const handleVerifyOtp = async () => {
    setErrorMessage(null);
    setIsLoading(true);
    try {
      const res = await authService.verifyOtp(otpCode);
      if (Platform.OS !== 'web' && cleanMobile.length === 10) {
        SecureStore.setItemAsync('lp_verified_mobile', cleanMobile).catch(() => { });
      }
      onAuthSuccess(res.user);
    } catch (err: unknown) {
      setErrorMessage(err instanceof Error ? err.message : 'Invalid OTP entered');
    } finally {
      setIsLoading(false);
    }
  };

  if (authMode === 'signup') {
    return (
      <SignUpScreen
        onSignUpSuccess={(registeredUser) => {
          const cleanMob = (registeredUser.mobile || '').replace(/\D/g, '').slice(-10);
          if (Platform.OS !== 'web' && cleanMob.length === 10) {
            SecureStore.setItemAsync('lp_verified_mobile', cleanMob).catch(() => { });
          }
          onAuthSuccess(registeredUser);
        }}
        onNavigateToLogin={() => {
          setErrorMessage(null);
          setAuthMode('login');
        }}
        onSkipToDemo={onSkipToDemo}
        initialReferralCode={initialReferralCode}
      />
    );
  }

  return (
    <ScrollView contentContainerStyle={styles.container} showsVerticalScrollIndicator={false}>
      <View style={styles.headerBox}>
        <Image
          source={require('../../../assets/logo/loan-point-logo.png')}
          style={styles.logoImage}
          resizeMode="contain"
        />
        <Text style={styles.brandTitle}>Loan Point</Text>
        <Text style={styles.brandSub}>
          {authMode === 'login' ? 'Login with Mobile Number' : 'Enter 4-Digit OTP'}
        </Text>
      </View>

      {authMode === 'login' ? (
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Welcome Back</Text>
          <Text style={styles.cardSub}>Choose OTP method &amp; enter your registered details</Text>

          {/* OTP Channel Selector: WhatsApp OTP vs Email OTP */}
          <View style={{ flexDirection: 'row', gap: 8, marginBottom: 14 }}>
            <TouchableOpacity
              onPress={() => setOtpChannel('whatsapp')}
              style={{
                flex: 1,
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 6,
                paddingVertical: 10,
                borderRadius: 10,
                borderWidth: 1.5,
                borderColor: otpChannel === 'whatsapp' ? '#16a34a' : '#cbd5e1',
                backgroundColor: otpChannel === 'whatsapp' ? '#f0fdf4' : '#f8fafc',
              }}
            >
              <Ionicons name="logo-whatsapp" size={16} color={otpChannel === 'whatsapp' ? '#16a34a' : '#64748b'} />
              <Text style={{ fontSize: 12.5, fontWeight: '700', color: otpChannel === 'whatsapp' ? '#15803d' : '#475569' }}>
                WhatsApp OTP
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={() => setOtpChannel('email')}
              style={{
                flex: 1,
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 6,
                paddingVertical: 10,
                borderRadius: 10,
                borderWidth: 1.5,
                borderColor: otpChannel === 'email' ? '#008ecc' : '#cbd5e1',
                backgroundColor: otpChannel === 'email' ? '#e6f6fc' : '#f8fafc',
              }}
            >
              <Ionicons name="mail-outline" size={16} color={otpChannel === 'email' ? '#008ecc' : '#64748b'} />
              <Text style={{ fontSize: 12.5, fontWeight: '700', color: otpChannel === 'email' ? '#075665' : '#475569' }}>
                Email OTP
              </Text>
            </TouchableOpacity>
          </View>

          <View style={styles.inputBox}>
            <Text style={styles.prefix}>+91</Text>
            <TextInput
              style={styles.input}
              placeholder="10-digit mobile number"
              placeholderTextColor="#94a3b8"
              keyboardType="numeric"
              maxLength={10}
              value={mobileNumber}
              onChangeText={(t) => setMobileNumber(t.replace(/\D/g, '').slice(0, 10))}
            />
          </View>

          {otpChannel === 'email' && (
            <View style={styles.inputBox}>
              <Ionicons name="mail-outline" size={18} color="#008ecc" style={{ marginRight: 8 }} />
              <TextInput
                style={styles.input}
                placeholder="Enter your email address"
                placeholderTextColor="#94a3b8"
                keyboardType="email-address"
                autoCapitalize="none"
                value={loginEmail}
                onChangeText={setLoginEmail}
              />
            </View>
          )}

          {errorMessage && <Text style={styles.errorText}>{errorMessage}</Text>}

          <TouchableOpacity
            style={[styles.primaryBtn, (!isMobileValid || isLoading) && styles.disabledBtn]}
            onPress={handleRequestOtp}
            disabled={!isMobileValid || isLoading}
          >
            {isLoading ? (
              <ActivityIndicator color="#ffffff" />
            ) : (
              <Text style={styles.primaryBtnText}>Send 4-Digit OTP</Text>
            )}
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.switchLink}
            onPress={() => {
              setErrorMessage(null);
              setAuthMode('signup');
            }}
          >
            <Text style={styles.switchLinkText}>New user? Create your account</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Verify 4-Digit OTP</Text>
          <Text style={styles.cardSub}>
            {otpChannel === 'email' ? `Sent to ${loginEmail.trim()}` : `Sent to +91 ${cleanMobile}`}
          </Text>

          <SixDigitOtpInput
            value={otpCode}
            onChangeOtp={setOtpCode}
            disabled={isLoading}
            autoFocus
          />

          {errorMessage && <Text style={styles.errorText}>{errorMessage}</Text>}

          <TouchableOpacity
            style={[styles.primaryBtn, (otpCode.length < 4 || isLoading) && styles.disabledBtn]}
            onPress={handleVerifyOtp}
            disabled={otpCode.length < 4 || isLoading}
          >
            {isLoading ? (
              <ActivityIndicator color="#ffffff" />
            ) : (
              <Text style={styles.primaryBtnText}>Verify &amp; Open Home</Text>
            )}
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.switchLink}
            onPress={() => {
              setErrorMessage(null);
              setAuthMode('login');
            }}
          >
            <Text style={styles.switchLinkText}>Change mobile number</Text>
          </TouchableOpacity>
        </View>
      )}
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flexGrow: 1,
    backgroundColor: '#f8fafc',
    padding: 20,
    justifyContent: 'center',
  },
  headerBox: {
    alignItems: 'center',
    marginBottom: 24,
  },
  logoImage: {
    width: 72,
    height: 72,
    marginBottom: 8,
  },
  brandTitle: {
    fontSize: 22,
    fontWeight: '900',
    color: '#075665',
  },
  brandSub: {
    fontSize: 13,
    color: '#64748b',
    marginTop: 2,
    fontWeight: '600',
  },
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 20,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  cardTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#0f172a',
    marginBottom: 4,
  },
  cardSub: {
    fontSize: 13,
    color: '#64748b',
    marginBottom: 16,
  },
  inputBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 12,
    paddingHorizontal: 14,
    height: 48,
    marginBottom: 14,
  },
  prefix: {
    fontSize: 15,
    fontWeight: '700',
    color: '#075665',
    marginRight: 8,
  },
  input: {
    flex: 1,
    fontSize: 15,
    fontWeight: '700',
    color: '#0f172a',
  },
  errorText: {
    color: '#dc2626',
    fontSize: 12.5,
    fontWeight: '600',
    marginBottom: 10,
  },
  primaryBtn: {
    backgroundColor: colors.primary,
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: 4,
  },
  disabledBtn: {
    opacity: 0.55,
  },
  primaryBtnText: {
    color: '#ffffff',
    fontSize: 14.5,
    fontWeight: '800',
  },
  switchLink: {
    alignItems: 'center',
    marginTop: 14,
  },
  switchLinkText: {
    color: '#008ecc',
    fontSize: 13,
    fontWeight: '700',
  },
});
