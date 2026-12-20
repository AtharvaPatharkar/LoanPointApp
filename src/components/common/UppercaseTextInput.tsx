import React from 'react';
import { TextInput as RNTextInput, TextInputProps } from 'react-native';

const NUMERIC_KEYBOARDS = new Set(['numeric', 'number-pad', 'phone-pad', 'decimal-pad']);

export const UppercaseTextInput = React.forwardRef<any, TextInputProps>(
  ({ onChangeText, keyboardType, secureTextEntry, autoCapitalize, ...rest }, ref) => {
    const shouldPreserveCase =
      Boolean(secureTextEntry) ||
      keyboardType === 'email-address' ||
      keyboardType === 'url' ||
      (keyboardType !== undefined && NUMERIC_KEYBOARDS.has(keyboardType)) ||
      autoCapitalize === 'none';

    const handleChangeText = (text: string) => {
      if (!onChangeText) return;
      onChangeText(shouldPreserveCase ? text : text.toUpperCase());
    };

    return (
      <RNTextInput
        ref={ref}
        keyboardType={keyboardType}
        secureTextEntry={secureTextEntry}
        autoCapitalize={shouldPreserveCase ? autoCapitalize : 'characters'}
        onChangeText={onChangeText ? handleChangeText : undefined}
        {...rest}
      />
    );
  }
);

UppercaseTextInput.displayName = 'UppercaseTextInput';
