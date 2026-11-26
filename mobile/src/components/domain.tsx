import { Delete, Mic } from 'lucide-react-native';
import { memo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { formatReg, normalizeReg, rupees } from '@/lib/format';
import type { Job } from '@/lib/types';
import { useTheme } from '@/theme/ThemeProvider';
import { fonts, plate, radius, space, type as typeScale } from '@/theme/tokens';

import { StatusChip } from './ui/Chips';
import { Text } from './ui/Text';

export function Money({ paise, size = 'md', tone }: { paise: number | null | undefined; size?: 'md' | 'lg'; tone?: 'due' | 'void' }) {
  return (
    <Text
      variant={size === 'lg' ? 'moneyLg' : 'money'}
      color={tone === 'due' ? 'warning' : 'primary'}
      style={tone === 'void' ? { textDecorationLine: 'line-through' } : undefined}
      accessibilityLabel={paise == null ? 'No price' : `${rupees(paise).replace('₹', '')} rupees`}>
      {rupees(paise)}
    </Text>
  );
}

/** Indian HSRP-style plate. Vehicles are always shown with this (MASTER §5). */
export function RegPlate({ reg, size = 'md', ev, unverified }: { reg: string; size?: 'sm' | 'md' | 'lg'; ev?: boolean; unverified?: boolean }) {
  const { colors } = useTheme();
  const p = ev ? plate.ev : plate.private;
  const fontSize = { sm: 18, md: 22, lg: 34 }[size];
  const h = { sm: 30, md: 36, lg: 64 }[size];
  const display = formatReg(reg) || ' ';
  return (
    <View
      accessible
      accessibilityRole="text"
      accessibilityLabel={`Bike number ${display.split('').join(' ')}`}
      style={[
        styles.plate,
        { height: h, backgroundColor: p.bg, borderColor: unverified ? colors.plateWarning : p.border, borderStyle: unverified ? 'dashed' : 'solid', borderWidth: size === 'lg' ? 3 : 2 },
      ]}>
      <View style={[styles.strip, { width: size === 'lg' ? 24 : 14 }]}>
        <Text style={{ color: plate.strip.fg, fontFamily: fonts.dataBold, fontSize: size === 'lg' ? 10 : 7, lineHeight: size === 'lg' ? 12 : 9 }} maxFontSizeMultiplier={1}>
          IND
        </Text>
      </View>
      <Text maxFontSizeMultiplier={1.3} style={{ color: p.fg, fontFamily: fonts.dataBold, fontSize, lineHeight: fontSize + 4, letterSpacing: 0.5, paddingHorizontal: size === 'lg' ? space[4] : space[2], flexShrink: 1 }} numberOfLines={1}>
        {display}
      </Text>
    </View>
  );
}

/** Manila job tag: the signature component (design-system/COMPONENTS.md §2.2). */
export const JobTag = memo(function JobTag({ job, onPress, showMoney }: { job: Job; onPress?: () => void; showMoney: boolean }) {
  const { colors } = useTheme();
  const label = `Job ${job.job_no}, ${job.vehicle.reg_display}, ${job.vehicle.model ?? ''}, ${job.customer.name ?? ''}`;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={({ pressed }) => [styles.tag, { backgroundColor: colors.bgTag, opacity: pressed ? 0.85 : 1 }]}>
      <View style={[styles.corner, { backgroundColor: colors.bgApp }]} />
      <View style={styles.tagTop}>
        <View style={[styles.hole, { borderColor: colors.tagEdge, backgroundColor: colors.bgApp }]} />
        <Text variant="display" style={{ color: colors.tagText, fontSize: 30, lineHeight: 34 }}>
          #{job.job_no}
        </Text>
        {job.source === 'voice' ? <Mic size={16} color={colors.tagTextSecondary} /> : null}
        <View style={{ flex: 1 }} />
        <View style={{ marginRight: space[5] }}>
          <StatusChip status={job.status} />
        </View>
      </View>
      <RegPlate reg={job.vehicle.reg_no} size="sm" ev={job.vehicle.is_ev} />
      <Text variant="label" style={{ color: colors.tagText }} numberOfLines={1}>
        {[job.vehicle.model, job.customer.name].filter(Boolean).join(' · ') || 'Bike'}
      </Text>
      {job.complaints ? (
        <Text variant="meta" style={{ color: colors.tagTextSecondary }} numberOfLines={1}>
          “{job.complaints}”
        </Text>
      ) : null}
      <View style={styles.tagFoot}>
        <Text variant="meta" style={{ color: colors.tagTextSecondary }}>
          {job.assigned_to ? job.assigned_to.name : 'Not assigned'}
        </Text>
        {showMoney && job.totals ? (
          <Text variant="money" style={{ color: colors.tagText }}>
            {rupees(job.totals.total_paise)}
          </Text>
        ) : null}
      </View>
    </Pressable>
  );
});

const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');

function Key({ label, onPress, wide, tint, a11y }: { label: string; onPress: () => void; wide?: boolean; tint?: boolean; a11y?: string }) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={a11y ?? label}
      onPress={onPress}
      style={({ pressed }) => [styles.key, wide ? { flexGrow: 2 } : null, { backgroundColor: pressed ? colors.primaryTint : tint ? colors.primaryTint : colors.bgApp }]}>
      <Text style={[typeScale.plateMd, { color: tint ? colors.primary : colors.textPrimary }]}>{label}</Text>
    </Pressable>
  );
}

/** Plate keypad: state codes first, then letters/digits. No system keyboard needed. */
export function PlateKeypad({ value, onChange, stateCodes = ['AP', 'TS', 'KA', 'TN', 'BH'], onSpeak }: { value: string; onChange: (v: string) => void; stateCodes?: string[]; onSpeak?: () => void }) {
  const { colors } = useTheme();
  const v = normalizeReg(value);
  const add = (s: string) => v.length < 12 && onChange(v + s);
  return (
    <View style={{ gap: space[2] }}>
      <View style={styles.keyRow}>
        {stateCodes.map((c) => (
          <Key key={c} label={c} tint onPress={() => onChange(c === 'BH' ? v + 'BH' : c)} a11y={`State ${c}`} />
        ))}
      </View>
      <View style={[styles.keyRow, { flexWrap: 'wrap' }]}>
        {LETTERS.map((l) => (
          <Pressable key={l} accessibilityRole="button" accessibilityLabel={l} onPress={() => add(l)} style={({ pressed }) => [styles.letter, { backgroundColor: pressed ? colors.primaryTint : colors.bgSurface, borderColor: colors.borderSubtle }]}>
            <Text style={[typeScale.plateMd, { color: colors.textPrimary, fontSize: 18 }]}>{l}</Text>
          </Pressable>
        ))}
      </View>
      {[['1', '2', '3'], ['4', '5', '6'], ['7', '8', '9']].map((row) => (
        <View key={row[0]} style={styles.keyRow}>
          {row.map((d) => (
            <Key key={d} label={d} onPress={() => add(d)} />
          ))}
        </View>
      ))}
      <View style={styles.keyRow}>
        {onSpeak ? (
          <Pressable accessibilityRole="button" accessibilityLabel="Say the job instead" onPress={onSpeak} style={[styles.key, { backgroundColor: colors.primaryTint, flexDirection: 'row', gap: 6 }]}>
            <Mic size={20} color={colors.primary} />
            <Text variant="label" color="action">
              Speak
            </Text>
          </Pressable>
        ) : (
          <View style={{ flex: 1 }} />
        )}
        <Key label="0" onPress={() => add('0')} />
        <Pressable accessibilityRole="button" accessibilityLabel="Delete" onPress={() => onChange(v.slice(0, -1))} onLongPress={() => onChange('')} style={[styles.key, { backgroundColor: colors.bgApp }]}>
          <Delete size={24} color={colors.textPrimary} />
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  plate: { flexDirection: 'row', alignItems: 'stretch', borderRadius: radius.plate, overflow: 'hidden', alignSelf: 'flex-start' },
  strip: { backgroundColor: plate.strip.bg, alignItems: 'center', justifyContent: 'flex-end', paddingBottom: 2 },
  tag: { borderRadius: radius.tag, padding: space[4], gap: space[2], overflow: 'hidden' },
  corner: { position: 'absolute', top: -20, right: -20, width: 40, height: 40, transform: [{ rotate: '45deg' }] },
  tagTop: { flexDirection: 'row', alignItems: 'center', gap: space[2] },
  hole: { width: 14, height: 14, borderRadius: 7, borderWidth: 3 },
  tagFoot: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  keyRow: { flexDirection: 'row', gap: space[2] },
  key: { flex: 1, minHeight: 52, borderRadius: radius.sm, alignItems: 'center', justifyContent: 'center' },
  letter: { width: 44, height: 44, borderRadius: radius.sm, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
});
