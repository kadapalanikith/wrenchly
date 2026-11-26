import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { IndianRupee } from 'lucide-react-native';
import { Pressable, View } from 'react-native';

import { Money } from '@/components/domain';
import { useShareComposer } from '@/components/ShareComposer';
import { GhostButton } from '@/components/ui/Buttons';
import { EmptyState, ErrorState, Loading } from '@/components/ui/Feedback';
import { Card, Screen } from '@/components/ui/Screen';
import { Text } from '@/components/ui/Text';
import { api } from '@/lib/api';
import { formatPhone, relativeDay } from '@/lib/format';
import { space } from '@/theme/tokens';

type Due = { customer_id: string; name: string | null; phone: string; due_paise: number; bills: number; oldest_bill_at: string; whatsapp_text: string };

export default function Dues() {
  const share = useShareComposer();
  const q = useQuery({ queryKey: ['dues'], queryFn: () => api<{ items: Due[]; total_paise: number }>('GET', '/dues') });
  return (
    <Screen title="Money due" refreshing={q.isRefetching} onRefresh={q.refetch}>
      {q.isLoading ? <Loading /> : q.error ? <ErrorState error={q.error} onRetry={q.refetch} /> : (
        <>
          <View>
            <Text variant="meta" color="secondary">Total due</Text>
            <Money paise={q.data!.total_paise} size="lg" tone={q.data!.total_paise ? 'due' : undefined} />
          </View>
          {q.data!.items.length === 0 ? <EmptyState icon={IndianRupee} title="Nobody owes you money" body="Part-paid and unpaid bills show up here." /> : null}
          {q.data!.items.map((d) => (
            <Card key={d.customer_id} style={{ gap: space[2] }}>
              <Pressable accessibilityRole="button" onPress={() => router.push(`/customers/${d.customer_id}`)} style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <View style={{ flex: 1 }}>
                  <Text variant="label">{d.name || formatPhone(d.phone)}</Text>
                  <Text variant="meta" color="secondary">{d.bills} bill{d.bills > 1 ? 's' : ''} · oldest {relativeDay(d.oldest_bill_at)}</Text>
                </View>
                <Money paise={d.due_paise} tone="due" />
              </Pressable>
              <GhostButton label="Send payment reminder" size="md" onPress={() => share.open({ title: 'Payment reminder', phone: d.phone, text: d.whatsapp_text })} />
            </Card>
          ))}
        </>
      )}
      {share.element}
    </Screen>
  );
}
