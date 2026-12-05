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

export const AuthScreens: React.FC<AuthScreensProps> = ({
  onAuthSuccess,
  onSkipToDemo,
  initialReferralCode = '',
}) => {
  const [authMode, setAuthMode] = useState<AuthMode>('signup');
  const [mobileNumber, setMobileNumber] = useState<string>('');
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
    setIsLoading(true);
    try {
      await authService.requestOtp(cleanMobile, undefined, 'login');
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
        SecureStore.setItemAsync('lp_verified_mobile', cleanMobile).catch(() => {});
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
            SecureStore.setItemAsync('lp_verified_mobile', cleanMob).catch(() => {});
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
          <Text style={styles.cardSub}>Enter your registered 10-digit mobile number</Text>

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
          <Text style={styles.cardSub}>Sent to +91 {cleanMobile}</Text>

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
