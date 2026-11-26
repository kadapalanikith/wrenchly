import { CloudOff, RefreshCw, TriangleAlert, type LucideIcon } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { ApiError } from '@/lib/api';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, space } from '@/theme/tokens';

import { SecondaryButton } from './Buttons';
import { Text } from './Text';

export function Banner({ tone = 'warning', children }: { tone?: 'warning' | 'info' | 'danger' | 'success'; children: ReactNode }) {
  const { colors } = useTheme();
  const bg = { warning: colors.warningBg, info: colors.infoBg, danger: colors.dangerBg, success: colors.successBg }[tone];
  const fg = { warning: 'warning', info: 'info', danger: 'danger', success: 'success' }[tone] as 'warning';
  return (
    <View style={[styles.banner, { backgroundColor: bg }]} accessibilityLiveRegion="polite">
      <TriangleAlert size={18} color={{ warning: colors.warningFg, info: colors.infoFg, danger: colors.dangerFg, success: colors.successFg }[tone]} />
      <Text variant="body" color={fg} style={{ flex: 1 }}>
        {children}
      </Text>
    </View>
  );
}

export function EmptyState({ icon: Icon, title, body, action }: { icon: LucideIcon; title: string; body?: string; action?: ReactNode }) {
  const { colors } = useTheme();
  return (
    <View style={styles.empty}>
      <Icon size={36} color={colors.textSecondary} />
      <Text variant="heading" style={{ textAlign: 'center' }}>
        {title}
      </Text>
      {body ? (
        <Text variant="body" color="secondary" style={{ textAlign: 'center' }}>
          {body}
        </Text>
      ) : null}
      {action}
    </View>
  );
}

export function ErrorState({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  const { colors } = useTheme();
  const offline = error instanceof ApiError && error.code === 'network.offline';
  const msg = error instanceof ApiError ? error.userMessage : 'Something went wrong. Try again.';
  return (
    <View style={styles.empty} accessibilityLiveRegion="polite">
      {offline ? <CloudOff size={32} color={colors.textSecondary} /> : <TriangleAlert size={32} color={colors.dangerFg} />}
      <Text variant="body" style={{ textAlign: 'center' }}>
        {msg}
      </Text>
      {onRetry ? <SecondaryButton label="Try again" size="md" icon={<RefreshCw size={18} color={colors.primary} />} onPress={onRetry} /> : null}
    </View>
  );
}

export function Loading({ label = 'Loading' }: { label?: string }) {
  const { colors } = useTheme();
  return (
    <View style={styles.empty} accessibilityLabel={label}>
      <ActivityIndicator color={colors.primary} size="large" />
    </View>
  );
}

export function InlineError({ error }: { error: unknown }) {
  if (!error) return null;
  const msg = error instanceof ApiError ? error.userMessage : 'Something went wrong. Try again.';
  return <Banner tone="danger">{msg}</Banner>;
}

const styles = StyleSheet.create({
  banner: { flexDirection: 'row', gap: space[2], padding: space[3], borderRadius: radius.md, alignItems: 'flex-start' },
  empty: { alignItems: 'center', justifyContent: 'center', gap: space[3], paddingVertical: space[7], paddingHorizontal: space[4] },
});
