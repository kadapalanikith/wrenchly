import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { Users } from 'lucide-react-native';
import { useState } from 'react';
import { FlatList, Pressable, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { RegPlate } from '@/components/domain';
import { Badge } from '@/components/ui/Chips';
import { Field } from '@/components/ui/Field';
import { EmptyState, ErrorState, Loading } from '@/components/ui/Feedback';
import { Text } from '@/components/ui/Text';
import { api } from '@/lib/api';
import { formatPhone, rupees } from '@/lib/format';
import type { Customer } from '@/lib/types';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

export default function Customers() {
  const { colors } = useTheme();
  const [q, setQ] = useState('');
  const query = useQuery({ queryKey: ['customers', q], queryFn: () => api<{ items: Customer[] }>('GET', `/customers${q.trim() ? `?q=${encodeURIComponent(q.trim())}` : ''}`) });
  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: colors.bgApp }}>
      <View style={{ padding: space[4], gap: space[3] }}>
        <Text variant="title" accessibilityRole="header">
          Customers
        </Text>
        <Field.Input placeholder="Name, mobile or bike number" value={q} onChangeText={setQ} accessibilityLabel="Search customers" />
      </View>
      {query.isLoading ? <Loading /> : query.error ? <ErrorState error={query.error} onRetry={query.refetch} /> : (
        <FlatList
          data={query.data?.items ?? []}
          keyExtractor={(c) => c.id}
          contentContainerStyle={{ paddingHorizontal: space[4], gap: space[2], paddingBottom: space[6] }}
          renderItem={({ item }) => (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`${item.name ?? 'Customer'}, ${formatPhone(item.phone)}`}
              onPress={() => router.push(`/customers/${item.id}`)}
              style={({ pressed }) => ({ backgroundColor: pressed ? colors.primaryTint : colors.bgSurface, borderRadius: 10, borderWidth: 1, borderColor: colors.borderSubtle, padding: space[3], gap: space[2] })}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: space[2] }}>
                <View style={{ flex: 1 }}>
                  <Text variant="label">{item.name || 'No name'}</Text>
                  <Text variant="meta" color="secondary">
                    {formatPhone(item.phone)}
                  </Text>
                </View>
                {item.dues_paise ? <Badge tone="due" label={`Due ${rupees(item.dues_paise)}`} /> : null}
              </View>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space[2] }}>
                {item.vehicles.map((v) => (
                  <RegPlate key={v.id} reg={v.reg_no} size="sm" />
                ))}
              </View>
            </Pressable>
          )}
          ListEmptyComponent={<EmptyState icon={Users} title={q ? `No match for “${q}”` : 'No customers yet'} body="Customers are added when you create a job for a new bike." />}
        />
      )}
    </SafeAreaView>
  );
}
