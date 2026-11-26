import * as Haptics from 'expo-haptics';
import { Moon, Smartphone, Sun, type LucideIcon } from 'lucide-react-native';
import { Pressable, StyleSheet, View } from 'react-native';

import { APPEARANCE_OPTIONS, type AppearancePreference } from '@/theme/appearance';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, size, space } from '@/theme/tokens';

import { Text } from './ui/Text';

const ICONS: Record<AppearancePreference, LucideIcon> = { light: Sun, dark: Moon, system: Smartphone };

/** Light / Dark / System default. Applies immediately and is remembered on this phone. */
export function AppearancePicker() {
  const { colors, preference, setPreference } = useTheme();
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel="Appearance" style={[styles.group, { backgroundColor: colors.bgSurface, borderColor: colors.borderSubtle }]}>
      {APPEARANCE_OPTIONS.map((o, i) => {
        const selected = preference === o.value;
        const Icon = ICONS[o.value];
        return (
          <Pressable
            key={o.value}
            accessibilityRole="radio"
            accessibilityState={{ checked: selected }}
            accessibilityLabel={`${o.label}. ${o.description}`}
            testID={`appearance-${o.value}`}
            onPress={() => {
              if (!selected) Haptics.selectionAsync().catch(() => undefined);
              setPreference(o.value);
            }}
            style={({ pressed }) => [
              styles.row,
              i > 0 ? { borderTopWidth: StyleSheet.hairlineWidth * 2, borderTopColor: colors.divider } : null,
              { backgroundColor: selected ? colors.primaryTint : pressed ? colors.bgSurfaceSecondary : 'transparent' },
            ]}>
            <Icon size={22} color={selected ? colors.primary : colors.textSecondary} />
            <View style={{ flex: 1, gap: 2 }}>
              <Text variant="label" color={selected ? 'action' : 'primary'}>
                {o.label}
              </Text>
              <Text variant="meta" color="secondary">
                {o.description}
              </Text>
            </View>
            {/* Radio mark: shape + fill, not colour alone */}
            <View style={[styles.radio, { borderColor: selected ? colors.primary : colors.inputBorder }]}>
              {selected ? <View style={[styles.dot, { backgroundColor: colors.primary }]} /> : null}
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  group: { borderWidth: 1, borderRadius: radius.md, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', gap: space[3], minHeight: size.row + 8, paddingHorizontal: space[4], paddingVertical: space[3] },
  radio: { width: 24, height: 24, borderRadius: 12, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  dot: { width: 12, height: 12, borderRadius: 6 },
});
