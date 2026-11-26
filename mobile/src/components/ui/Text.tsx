import { Text as RNText, type TextProps } from 'react-native';

import { useTheme } from '@/theme/ThemeProvider';
import { type as typeScale, type TypeVariant } from '@/theme/tokens';

type Props = TextProps & { variant?: TypeVariant; color?: 'primary' | 'secondary' | 'muted' | 'disabled' | 'action' | 'success' | 'warning' | 'danger' | 'onPrimary' | 'info' };

export function Text({ variant = 'body', color = 'primary', style, ...rest }: Props) {
  const { colors } = useTheme();
  const map = {
    primary: colors.textPrimary,
    secondary: colors.textSecondary,
    muted: colors.textMuted,
    disabled: colors.disabledFg,
    action: colors.primary,
    success: colors.successFg,
    warning: colors.warningFg,
    danger: colors.dangerFg,
    onPrimary: colors.textOnPrimary,
    info: colors.infoFg,
  } as const;
  return <RNText maxFontSizeMultiplier={2} {...rest} style={[typeScale[variant], { color: map[color] }, style]} />;
}
