import * as Haptics from 'expo-haptics';
import { Bike, Check, CircleCheck, CircleX, Clock, FilePen, Wrench } from 'lucide-react-native';
import { Pressable, StyleSheet, View } from 'react-native';

import { STATUS_LABEL } from '@/lib/format';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, size, space } from '@/theme/tokens';

import { Text } from './Text';

export function Chip({ label, selected, onPress }: { label: string; selected?: boolean; onPress: () => void }) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: !!selected }}
      accessibilityLabel={label}
      hitSlop={4}
      onPress={() => {
        Haptics.selectionAsync().catch(() => undefined);
        onPress();
      }}
      style={[
        styles.chip,
        { backgroundColor: selected ? colors.primaryTint : colors.bgSurface, borderColor: selected ? colors.primary : colors.borderStrong },
      ]}>
      {selected ? <Check size={18} color={colors.primary} /> : null}
      <Text variant="label" color={selected ? 'action' : 'primary'}>
        {label}
      </Text>
    </Pressable>
  );
}

export function ChipRow({ children }: { children: React.ReactNode }) {
  return <View style={styles.row}>{children}</View>;
}

export function StatusChip({ status }: { status: string }) {
  const { colors } = useTheme();
  const look: Record<string, { bg: string; fg: string; Icon: typeof Clock; border?: string }> = {
    draft: { bg: 'transparent', fg: colors.textSecondary, Icon: FilePen, border: colors.borderStrong },
    open: { bg: colors.bgSurface, fg: colors.textPrimary, Icon: Clock, border: colors.borderStrong },
    in_progress: { bg: colors.infoBg, fg: colors.infoFg, Icon: Wrench },
    ready: { bg: colors.successBg, fg: colors.successFg, Icon: CircleCheck },
    delivered: { bg: colors.borderSubtle, fg: colors.textPrimary, Icon: Bike },
    cancelled: { bg: colors.dangerBg, fg: colors.dangerFg, Icon: CircleX },
  };
  const l = look[status] ?? look.open;
  return (
    <View
      accessibilityLabel={`Status ${STATUS_LABEL[status] ?? status}`}
      style={[styles.status, { backgroundColor: l.bg }, l.border ? { borderWidth: 1, borderColor: l.border } : null]}>
      <l.Icon size={16} color={l.fg} />
      <Text variant="meta" style={{ color: l.fg, fontFamily: 'Hind_600SemiBold' }}>
        {STATUS_LABEL[status] ?? status}
      </Text>
    </View>
  );
}

export function Badge({ label, tone }: { label: string; tone: 'heard' | 'parts' | 'missing' | 'check' | 'due' | 'paid' }) {
  const { colors } = useTheme();
  const t = {
    heard: { bg: colors.primaryTint, fg: colors.primary },
    parts: { bg: colors.bgApp, fg: colors.textSecondary },
    missing: { bg: colors.warningBg, fg: colors.warningFg, dashed: true },
    check: { bg: colors.warningBg, fg: colors.warningFg },
    due: { bg: colors.warningBg, fg: colors.warningFg },
    paid: { bg: colors.successBg, fg: colors.successFg },
  }[tone];
  return (
    <View style={[styles.badge, { backgroundColor: t.bg }, 'dashed' in t ? { borderWidth: 1.5, borderStyle: 'dashed', borderColor: t.fg } : null]}>
      <Text variant="meta" style={{ color: t.fg, fontFamily: 'Hind_600SemiBold' }}>
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  chip: { minHeight: size.chip, borderRadius: radius.sm, borderWidth: 1, paddingHorizontal: space[3], flexDirection: 'row', alignItems: 'center', gap: space[1] },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: space[2] },
  status: { flexDirection: 'row', alignItems: 'center', gap: space[1], paddingHorizontal: space[2], height: 30, borderRadius: radius.sm, alignSelf: 'flex-start' },
  badge: { paddingHorizontal: space[2], minHeight: 26, borderRadius: radius.sm, justifyContent: 'center', alignSelf: 'flex-start' },
});
