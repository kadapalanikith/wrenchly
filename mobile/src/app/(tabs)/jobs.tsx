import { useQuery } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { Wrench } from 'lucide-react-native';
import { useState } from 'react';
import { FlatList, RefreshControl, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { JobTag } from '@/components/domain';
import { ActionDock } from '@/components/MicFab';
import { Chip, ChipRow } from '@/components/ui/Chips';
import { Field } from '@/components/ui/Field';
import { EmptyState, ErrorState, Loading } from '@/components/ui/Feedback';
import { Text } from '@/components/ui/Text';
import { api } from '@/lib/api';
import { useSession } from '@/lib/session';
import type { Job } from '@/lib/types';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const TABS = [
  { key: 'open', label: 'Waiting', filter: 'draft,open' },
  { key: 'in_progress', label: 'Working', filter: 'in_progress' },
  { key: 'ready', label: 'Ready', filter: 'ready' },
  { key: 'done', label: 'Done', filter: 'delivered,cancelled' },
];

export default function Jobs() {
  const { colors } = useTheme();
  const { can } = useSession();
  const params = useLocalSearchParams<{ status?: string }>();
  const [tab, setTab] = useState(params.status && TABS.some((t) => t.key === params.status) ? params.status : 'open');
  const [q, setQ] = useState('');
  const filter = TABS.find((t) => t.key === tab)!.filter;
  const query = useQuery({
    queryKey: ['jobs', filter, q],
    queryFn: () => api<{ items: Job[] }>('GET', `/jobs?status=${filter}${q.trim() ? `&q=${encodeURIComponent(q.trim())}` : ''}`),
  });
  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: colors.bgApp }}>
      <View style={{ padding: space[4], gap: space[3] }}>
        <Text variant="title" accessibilityRole="header">
          Jobs
        </Text>
        <Field.Input placeholder="Search bike number or name" value={q} onChangeText={setQ} accessibilityLabel="Search jobs" autoCapitalize="characters" />
        <ChipRow>
          {TABS.map((t) => (
            <Chip key={t.key} label={t.label} selected={tab === t.key} onPress={() => setTab(t.key)} />
          ))}
        </ChipRow>
      </View>
      {query.isLoading ? <Loading /> : query.error ? <ErrorState error={query.error} onRetry={query.refetch} /> : (
        <FlatList
          data={query.data?.items ?? []}
          keyExtractor={(j) => j.id}
          style={{ flex: 1 }}
          contentContainerStyle={{ paddingHorizontal: space[4], paddingBottom: space[6], gap: space[3] }}
          refreshControl={<RefreshControl refreshing={query.isRefetching} onRefresh={() => { void query.refetch(); }} colors={[colors.primary]} />}
          renderItem={({ item }) => <JobTag job={item} showMoney={can('price:see')} onPress={() => router.push(`/jobs/${item.id}`)} />}
          ListEmptyComponent={<EmptyState icon={Wrench} title={q ? `No jobs match “${q}”` : `No bikes ${TABS.find((t) => t.key === tab)!.label.toLowerCase()}`} />}
        />
      )}
      <ActionDock />
    </SafeAreaView>
  );
}
