import * as Haptics from 'expo-haptics';
import type { ReactNode } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View, type ViewStyle } from 'react-native';

import { useTheme } from '@/theme/ThemeProvider';
import { radius, size, space } from '@/theme/tokens';

import { Text } from './Text';

type BaseProps = {
  label: string;
  onPress?: () => void;
  icon?: ReactNode;
  loading?: boolean;
  disabled?: boolean;
  size?: 'lg' | 'md';
  style?: ViewStyle;
  accessibilityHint?: string;
  testID?: string;
};

type Look = { bg: string; bgPressed: string; fg: 'onPrimary' | 'action' | 'primary'; border?: string };
type Fg = Look['fg'] | 'disabled';

function BaseButton({ label, onPress, icon, loading, disabled, size: sz = 'lg', style, look, accessibilityHint, testID }: BaseProps & { look: Look }) {
  const { colors } = useTheme();
  const inactive = disabled || loading;
  const disabledLook = !!disabled && !loading;
  const fg: Fg = disabledLook ? 'disabled' : look.fg;
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: !!inactive, busy: !!loading }}
      disabled={inactive}
      onPress={() => {
        Haptics.selectionAsync().catch(() => undefined);
        onPress?.();
      }}
      style={({ pressed }) => [
        styles.base,
        { minHeight: sz === 'lg' ? size.button : size.buttonMd, backgroundColor: disabledLook ? (look.bg === 'transparent' ? 'transparent' : colors.disabledBg) : pressed ? look.bgPressed : look.bg },
        look.border ? { borderWidth: 2, borderColor: disabledLook ? colors.disabledFg : look.border } : null,
        pressed ? { transform: [{ scale: 0.98 }] } : null,
        style,
      ]}>
      <View style={styles.row}>
        {loading ? <ActivityIndicator color={look.fg === 'onPrimary' ? colors.textOnPrimary : colors.primary} /> : icon}
        <Text variant="label" color={fg}>
          {label}
        </Text>
      </View>
    </Pressable>
  );
}

export function PrimaryButton(p: BaseProps) {
  const { colors } = useTheme();
  return <BaseButton {...p} look={{ bg: colors.buttonPrimaryBg, bgPressed: colors.primaryPressed, fg: 'onPrimary' }} />;
}

export function SecondaryButton(p: BaseProps) {
  const { colors } = useTheme();
  return <BaseButton {...p} look={{ bg: colors.bgSurface, bgPressed: colors.primaryTint, fg: 'action', border: colors.primary }} />;
}

export function GhostButton(p: BaseProps) {
  const { colors } = useTheme();
  return <BaseButton {...p} look={{ bg: 'transparent', bgPressed: colors.primaryTint, fg: 'action' }} />;
}

export function DangerButton(p: BaseProps) {
  const { colors } = useTheme();
  return <BaseButton {...p} look={{ bg: colors.dangerSolid, bgPressed: colors.dangerFg, fg: 'onPrimary' }} />;
}

export function IconButton({ label, onPress, children, tint }: { label: string; onPress: () => void; children: ReactNode; tint?: boolean }) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      hitSlop={4}
      style={({ pressed }) => [
        styles.icon,
        { backgroundColor: pressed ? colors.primaryTint : tint ? colors.primaryTint : 'transparent' },
      ]}>
      {children}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: { borderRadius: radius.md, paddingHorizontal: space[4], alignItems: 'center', justifyContent: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: space[2] },
  icon: { width: size.tapMin, height: size.tapMin, borderRadius: radius.full, alignItems: 'center', justifyContent: 'center' },
});
