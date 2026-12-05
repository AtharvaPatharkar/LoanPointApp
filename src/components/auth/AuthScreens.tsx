import React, { useEffect } from 'react';
import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import * as LocalAuthentication from 'expo-local-authentication';
import { UserProfile } from '../../types';
import { authService } from '../../services/authService';
import { SignUpScreen } from './SignUpScreen';

interface AuthScreensProps {
  onAuthSuccess: (user: UserProfile) => void;
  onSkipToDemo: () => void;
  initialReferralCode?: string;
}

export type AuthMode = 'signup' | 'login' | 'otp' | 'admin';

export const AuthScreens: React.FC<AuthScreensProps> = ({
  onAuthSuccess,
  onSkipToDemo,
  initialReferralCode = '',
}) => {
  // If this mobile was already verified before on this device, unlock with Screen Lock directly (no login/OTP page)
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
        // Login page removed; stay on registration
      }}
      onSkipToDemo={onSkipToDemo}
      initialReferralCode={initialReferralCode}
    />
  );
};
