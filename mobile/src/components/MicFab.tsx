import { router } from 'expo-router';
import { Mic, Plus } from 'lucide-react-native';
import { Pressable, StyleSheet, View } from 'react-native';

import { useTheme } from '@/theme/ThemeProvider';
import { size, space } from '@/theme/tokens';

import { SecondaryButton } from './ui/Buttons';
import { Text } from './ui/Text';

/** Home/Jobs action area: New job + the 88dp mic (design/SCREENS.md §2). */
export function NewJobActions() {
  const { colors } = useTheme();
  return (
    <View style={styles.row}>
      <SecondaryButton label="New job" style={{ flex: 1 }} icon={<Plus size={22} color={colors.primary} />} onPress={() => router.push('/jobs/new')} testID="new-job" />
      <View style={{ alignItems: 'center', gap: 4 }}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Speak a new job"
          onPress={() => router.push('/voice/record')}
          style={({ pressed }) => [styles.mic, { backgroundColor: pressed ? colors.primaryPressed : colors.primary, transform: [{ scale: pressed ? 0.96 : 1 }] }]}>
          <Mic size={36} color={colors.textOnPrimary} />
        </Pressable>
        <Text variant="meta" color="action" style={{ fontFamily: 'Hind_600SemiBold' }}>
          Speak job
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space[4], paddingHorizontal: space[4], paddingVertical: space[3] },
  mic: { width: size.mic, height: size.mic, borderRadius: size.mic / 2, alignItems: 'center', justifyContent: 'center', elevation: 6 },
});
