import { useEffect } from 'react';
import { BackHandler, Platform } from 'react-native';

export function useLoanStepBackHandler(
  currentStep: number,
  onStepBack: () => void,
  disabled: boolean = false
) {
  useEffect(() => {
    if (Platform.OS !== 'android') return;
    const onBackPress = () => {
      if (!disabled && currentStep > 1) {
        onStepBack();
        return true;
      }
      return false;
    };
    const sub = BackHandler.addEventListener('hardwareBackPress', onBackPress);
    return () => sub.remove();
  }, [currentStep, onStepBack, disabled]);
}
