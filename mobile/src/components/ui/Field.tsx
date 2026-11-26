import { CircleAlert } from 'lucide-react-native';
import { useState, type ReactNode } from 'react';
import { StyleSheet, TextInput as RNTextInput, View, type TextInputProps } from 'react-native';

import { useTheme } from '@/theme/ThemeProvider';
import { fonts, radius, space } from '@/theme/tokens';

import { Text } from './Text';

function Root({ children }: { children: ReactNode }) {
  return <View style={styles.root}>{children}</View>;
}

function Label({ children, nativeID }: { children: ReactNode; nativeID?: string }) {
  return (
    <Text nativeID={nativeID} variant="label" color="secondary">
      {children}
    </Text>
  );
}

function Hint({ children }: { children: ReactNode }) {
  return (
    <Text variant="meta" color="secondary">
      {children}
    </Text>
  );
}

function Error({ children }: { children: ReactNode }) {
  const { colors } = useTheme();
  return (
    <View style={styles.err} accessibilityLiveRegion="assertive">
      <CircleAlert size={16} color={colors.dangerFg} />
      <Text variant="meta" color="danger" style={{ flex: 1 }}>
        {children}
      </Text>
    </View>
  );
}

type InputProps = TextInputProps & { invalid?: boolean; needsReview?: boolean; prefix?: string };

function Input({ invalid, needsReview, prefix, style, onFocus, onBlur, ...rest }: InputProps) {
  const { colors, scheme } = useTheme();
  const [focused, setFocused] = useState(false);
  const borderColor = invalid ? colors.dangerFg : needsReview ? colors.warningFg : focused ? colors.inputBorderFocus : colors.inputBorder;
  return (
    <View
      style={[
        styles.inputWrap,
        { borderColor, backgroundColor: needsReview ? colors.warningBg : colors.inputBg, borderWidth: focused || invalid ? 2 : 1 },
        needsReview ? { borderStyle: 'dashed', borderWidth: 2 } : null,
      ]}>
      {prefix ? (
        <Text variant="bodyLg" color="secondary">
          {prefix}
        </Text>
      ) : null}
      <RNTextInput
        placeholderTextColor={colors.placeholder}
        keyboardAppearance={scheme}
        selectionColor={colors.primary}
        maxFontSizeMultiplier={2}
        {...rest}
        onFocus={(e) => {
          setFocused(true);
          onFocus?.(e);
        }}
        onBlur={(e) => {
          setFocused(false);
          onBlur?.(e);
        }}
        style={[styles.input, { color: colors.textPrimary }, style]}
      />
    </View>
  );
}

/** Compound field: <Field><Field.Label/><Field.Input/><Field.Error/></Field> */
export const Field = Object.assign(Root, { Label, Hint, Error, Input });

/** Convenience wrapper for the common label + input + error case. */
export function TextField({ label, error, hint, ...input }: InputProps & { label: string; error?: string | null; hint?: string }) {
  return (
    <Field>
      <Field.Label>{label}</Field.Label>
      <Field.Input accessibilityLabel={label} invalid={!!error} {...input} />
      {error ? <Field.Error>{error}</Field.Error> : hint ? <Field.Hint>{hint}</Field.Hint> : null}
    </Field>
  );
}

const styles = StyleSheet.create({
  root: { gap: space[2] },
  inputWrap: { minHeight: 56, borderRadius: radius.sm, paddingHorizontal: space[3], flexDirection: 'row', alignItems: 'center', gap: space[2] },
  input: { flex: 1, fontSize: 18, fontFamily: fonts.ui, paddingVertical: space[3] },
  err: { flexDirection: 'row', gap: space[1], alignItems: 'flex-start' },
});
