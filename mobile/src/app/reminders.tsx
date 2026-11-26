import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Bell } from 'lucide-react-native';
import { useState } from 'react';
import { View } from 'react-native';

import { RegPlate } from '@/components/domain';
import { useShareComposer } from '@/components/ShareComposer';
import { GhostButton, PrimaryButton } from '@/components/ui/Buttons';
import { Chip, ChipRow } from '@/components/ui/Chips';
import { EmptyState, ErrorState, InlineError, Loading } from '@/components/ui/Feedback';
import { Card, Screen } from '@/components/ui/Screen';
import { Text } from '@/components/ui/Text';
import { api } from '@/lib/api';
import { formatPhone } from '@/lib/format';
import { space } from '@/theme/tokens';

type Reminder = { id: string; kind: string; due_on: string; status: string; reg_no: string; customer_name: string | null; phone: string; whatsapp_text: string };

export default function Reminders() {
  const qc = useQueryClient();
  const share = useShareComposer();
  const [scope, setScope] = useState<'due' | 'all'>('due');
  const today = new Date().toISOString().slice(0, 10);
  const q = useQuery({ queryKey: ['reminders', scope], queryFn: () => api<{ items: Reminder[] }>('GET', `/reminders?status=pending${scope === 'due' ? `&due_before=${today}` : ''}`) });
  const markSent = useMutation({ mutationFn: (id: string) => api('POST', `/reminders/${id}/share`), onSuccess: () => qc.invalidateQueries({ queryKey: ['reminders'] }) });
  const dismiss = useMutation({ mutationFn: (id: string) => api('PATCH', `/reminders/${id}`, { status: 'dismissed' }), onSuccess: () => qc.invalidateQueries({ queryKey: ['reminders'] }) });
  return (
    <Screen title="Service reminders" refreshing={q.isRefetching} onRefresh={q.refetch}>
      <ChipRow>
        <Chip label="Due now" selected={scope === 'due'} onPress={() => setScope('due')} />
        <Chip label="All upcoming" selected={scope === 'all'} onPress={() => setScope('all')} />
      </ChipRow>
      {q.isLoading ? <Loading /> : q.error ? <ErrorState error={q.error} onRetry={q.refetch} /> : q.data!.items.length === 0 ? (
        <EmptyState icon={Bell} title={scope === 'due' ? 'No reminders due today' : 'No upcoming reminders'} body="A reminder is set for 90 days after each bill." />
      ) : (
        q.data!.items.map((r) => (
          <Card key={r.id} style={{ gap: space[2] }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <RegPlate reg={r.reg_no} size="sm" />
              <Text variant="meta" color={r.due_on <= today ? 'warning' : 'secondary'}>Due {new Date(r.due_on).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}</Text>
            </View>
            <Text variant="body">{r.customer_name || formatPhone(r.phone)} · {r.kind.replace('_', ' ')}</Text>
            <View style={{ flexDirection: 'row', gap: space[2] }}>
              <GhostButton label="Dismiss" size="md" onPress={() => dismiss.mutate(r.id)} />
              <PrimaryButton label="Send reminder" size="md" style={{ flex: 1 }} onPress={() => share.open({ title: 'Service reminder', phone: r.phone, text: r.whatsapp_text, onSent: () => markSent.mutate(r.id) })} />
            </View>
          </Card>
        ))
      )}
      <InlineError error={markSent.error || dismiss.error} />
      {share.element}
    </Screen>
  );
}
