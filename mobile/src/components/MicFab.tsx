import { router } from 'expo-router';
import { Mic, Plus } from 'lucide-react-native';
import { Pressable, StyleSheet, View } from 'react-native';

import { useTheme } from '@/theme/ThemeProvider';
import { radius, size, space } from '@/theme/tokens';

import { SecondaryButton } from './ui/Buttons';
import { Text } from './ui/Text';

/**
 * Fixed bottom action dock: New job + Speak job.
 *
 * Layout contract (home, jobs, mechanic home):
 *   SafeAreaView(top) > [ scrollable content (flex: 1) ] [ ActionDock ] , then the tab bar.
 * The dock is an in-flow sibling below the scroll view (not an overlay), so content can never
 * slide under it. It adds no bottom safe-area inset: the tab bar below owns that inset.
 */
export function ActionDock() {
  const { colors } = useTheme();
  return (
    <View style={[styles.dock, { backgroundColor: colors.bgSurface, borderTopColor: colors.borderSubtle }]}>
      <SecondaryButton
        label="New job"
        style={styles.newJob}
        icon={<Plus size={20} color={colors.primary} />}
        onPress={() => router.push('/jobs/new')}
        testID="new-job"
      />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Speak job"
        accessibilityHint="Record the job by voice"
        onPress={() => router.push('/voice/record')}
        hitSlop={4}
        testID="speak-job"
        style={styles.speak}>
        {({ pressed }) => (
          <>
            <View style={[styles.mic, { backgroundColor: pressed ? colors.primaryPressed : colors.primary, transform: [{ scale: pressed ? 0.96 : 1 }] }]}>
              <Mic size={26} color={colors.textOnPrimary} />
            </View>
            <Text variant="meta" color="action" style={styles.speakLabel} maxFontSizeMultiplier={1.4}>
              Speak job
            </Text>
          </>
        )}
      </Pressable>
    </View>
  );
}

/** @deprecated kept for existing imports; use ActionDock. */
export const NewJobActions = ActionDock;

const styles = StyleSheet.create({
  dock: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[3],
    paddingHorizontal: space[4],
    paddingTop: space[2] + 2,
    paddingBottom: space[2],
    borderTopWidth: StyleSheet.hairlineWidth * 2,
  },
  newJob: { flex: 1, minHeight: size.dockButton, borderRadius: radius.md },
  speak: { alignItems: 'center', gap: 2, minWidth: size.tapMin },
  mic: { width: size.micDock, height: size.micDock, borderRadius: size.micDock / 2, alignItems: 'center', justifyContent: 'center' },
  speakLabel: { fontFamily: 'Hind_600SemiBold', fontSize: 13, lineHeight: 16 },
});
