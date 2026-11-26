import { router } from 'expo-router';
import { ArrowLeft } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { useTheme } from '@/theme/ThemeProvider';
import { size, space } from '@/theme/tokens';

import { IconButton } from './Buttons';
import { Text } from './Text';

export function Header({ title, back = true, right }: { title: string; back?: boolean; right?: ReactNode }) {
  const { colors } = useTheme();
  return (
    <View style={styles.header}>
      {back ? (
        <IconButton label="Back" onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}>
          <ArrowLeft size={24} color={colors.textPrimary} />
        </IconButton>
      ) : null}
      <Text variant="title" style={{ flex: 1, paddingLeft: back ? 0 : space[2] }} numberOfLines={1} accessibilityRole="header">
        {title}
      </Text>
      {right}
    </View>
  );
}

export function BottomActionBar({ children, note }: { children: ReactNode; note?: string }) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.bar, { backgroundColor: colors.bgSurface, borderTopColor: colors.borderSubtle, paddingBottom: space[4] + insets.bottom }]}>
      {note ? (
        <Text variant="meta" color="secondary" style={{ textAlign: 'center' }}>
          {note}
        </Text>
      ) : null}
      <View style={styles.barRow}>{children}</View>
    </View>
  );
}

type ScreenProps = {
  title?: string;
  back?: boolean;
  headerRight?: ReactNode;
  children: ReactNode;
  actions?: ReactNode;
  actionsNote?: string;
  scroll?: boolean;
  refreshing?: boolean;
  onRefresh?: () => void;
  edgesTop?: boolean;
};

export function Screen({ title, back, headerRight, children, actions, actionsNote, scroll = true, refreshing, onRefresh }: ScreenProps) {
  const { colors } = useTheme();
  const body = scroll ? (
    <ScrollView
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
      refreshControl={onRefresh ? <RefreshControl refreshing={!!refreshing} onRefresh={onRefresh} colors={[colors.primary]} /> : undefined}>
      {children}
    </ScrollView>
  ) : (
    <View style={[styles.content, { flex: 1 }]}>{children}</View>
  );
  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={{ flex: 1, backgroundColor: colors.bgApp }}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        {title ? <Header title={title} back={back} right={headerRight} /> : null}
        <View style={styles.maxWidth}>{body}</View>
        {actions ? <BottomActionBar note={actionsNote}>{actions}</BottomActionBar> : null}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

export function Section({ title, right, children }: { title?: string; right?: ReactNode; children: ReactNode }) {
  return (
    <View style={{ gap: space[2] }}>
      {title || right ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 32 }}>
          {title ? (
            <Text variant="label" color="secondary" accessibilityRole="header">
              {title}
            </Text>
          ) : (
            <View />
          )}
          {right}
        </View>
      ) : null}
      {children}
    </View>
  );
}

export function Card({ children, padded = true, style }: { children: ReactNode; padded?: boolean; style?: object }) {
  const { colors } = useTheme();
  return (
    <View style={[{ backgroundColor: colors.bgSurface, borderColor: colors.borderSubtle, borderWidth: 1, borderRadius: 10 }, padded ? { padding: space[4] } : null, style]}>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  header: { minHeight: size.header, flexDirection: 'row', alignItems: 'center', paddingHorizontal: space[2], gap: space[1] },
  content: { padding: space[4], gap: space[5], paddingBottom: space[6] },
  maxWidth: { flex: 1, width: '100%', maxWidth: size.maxContent, alignSelf: 'center' },
  bar: { paddingHorizontal: space[4], paddingTop: space[3], borderTopWidth: 1, gap: space[2] },
  barRow: { flexDirection: 'row', gap: space[3] },
});
