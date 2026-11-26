import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as Haptics from 'expo-haptics';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert, View } from 'react-native';

import { Money, RegPlate } from '@/components/domain';
import { PrimaryButton } from '@/components/ui/Buttons';
import { Chip, ChipRow } from '@/components/ui/Chips';
import { Field } from '@/components/ui/Field';
import { ErrorState, InlineError, Loading } from '@/components/ui/Feedback';
import { Card, Screen } from '@/components/ui/Screen';
import { Text } from '@/components/ui/Text';
import { api } from '@/lib/api';
import { rupees } from '@/lib/format';
import { useSession } from '@/lib/session';
import type { Invoice, Job } from '@/lib/types';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

type Preview = { subtotal_paise: number; discount_paise: number; cgst_paise: number; sgst_paise: number; round_off_paise: number; total_paise: number; gst_registered: boolean };

function useDebounced<T>(v: T, ms = 300) {
  const [d, setD] = useState(v);
  useEffect(() => {
    const t = setTimeout(() => setD(v), ms);
    return () => clearTimeout(t);
  }, [v, ms]);
  return d;
}

export default function Bill() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { can } = useSession();
  const { colors } = useTheme();
  const qc = useQueryClient();
  const [dtype, setDtype] = useState<'amount' | 'percent'>('amount');
  const [dval, setDval] = useState('');
  const job = useQuery({ queryKey: ['job', id], queryFn: () => api<Job>('GET', `/jobs/${id}`) });
  const discount = useDebounced(dval.trim() ? { type: dtype, value: dtype === 'amount' ? String(Math.round(Number(dval) * 100) || 0) : dval } : null);
  // Totals always come from the server (the client never computes money).
  const preview = useQuery({
    queryKey: ['bill-preview', id, discount],
    queryFn: () => api<Preview>('POST', `/jobs/${id}/invoice/preview`, { invoice_discount: discount }),
    placeholderData: (prev) => prev,
  });
  const create = useMutation({
    mutationFn: () => api<Invoice>('POST', `/jobs/${id}/invoice`, { invoice_discount: discount }),
    onSuccess: (inv) => {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
      qc.invalidateQueries({ queryKey: ['job', id] });
      qc.invalidateQueries({ queryKey: ['jobs'] });
      qc.invalidateQueries({ queryKey: ['dashboard'] });
      router.replace(`/bills/${inv.id}`);
    },
  });

  if (job.isLoading) return <Screen title="Bill"><Loading /></Screen>;
  if (job.error || !job.data) return <Screen title="Bill"><ErrorState error={job.error} onRetry={job.refetch} /></Screen>;
  const j = job.data;
  const p = preview.data;

  return (
    <Screen
      title={`Bill for job #${j.job_no}`}
      actionsNote="Bill number is given when you create it. Needs internet."
      actions={
        <PrimaryButton
          label={p ? `Create bill for ${rupees(p.total_paise)}` : 'Create bill'}
          style={{ flex: 1 }}
          loading={create.isPending}
          disabled={!p || preview.isFetching || !!preview.error}
          onPress={() =>
            Alert.alert('Create bill?', "Bills can't be edited after this. The owner can void a wrong bill.", [
              { text: 'Not yet' },
              { text: 'Create bill', onPress: () => create.mutate() },
            ])
          }
        />
      }>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[3] }}>
        <RegPlate reg={j.vehicle.reg_no} size="sm" ev={j.vehicle.is_ev} />
        <Text variant="body" color="secondary">
          {j.customer.name}
        </Text>
      </View>
      <Card style={{ gap: space[2] }}>
        {j.items.map((it) => (
          <View key={it.id} style={{ flexDirection: 'row', justifyContent: 'space-between', minHeight: 44, alignItems: 'center' }}>
            <View style={{ flex: 1 }}>
              <Text variant="body">{it.description}</Text>
              {it.kind === 'part' ? <Text variant="meta" color="secondary">{Number(it.qty)} × {rupees(it.unit_price_paise)}</Text> : null}
            </View>
            <Money paise={it.amount_paise} />
          </View>
        ))}
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          <Text variant="body" color="secondary">Subtotal</Text>
          <Money paise={p?.subtotal_paise} />
        </View>
        {can('price:edit') ? (
          <Field>
            <Field.Label>Discount</Field.Label>
            <View style={{ flexDirection: 'row', gap: space[2], alignItems: 'center' }}>
              <ChipRow>
                <Chip label="₹" selected={dtype === 'amount'} onPress={() => setDtype('amount')} />
                <Chip label="%" selected={dtype === 'percent'} onPress={() => setDtype('percent')} />
              </ChipRow>
              <View style={{ flex: 1 }}>
                <Field.Input keyboardType="decimal-pad" value={dval} onChangeText={setDval} placeholder="0" accessibilityLabel={dtype === 'amount' ? 'Discount in rupees' : 'Discount percent'} invalid={!!preview.error} />
              </View>
            </View>
          </Field>
        ) : null}
        {p && p.discount_paise ? (
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <Text variant="body" color="secondary">Discount</Text>
            <Text variant="money">-{rupees(p.discount_paise)}</Text>
          </View>
        ) : null}
        {p?.gst_registered ? (
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <Text variant="body" color="secondary">CGST + SGST</Text>
            <Money paise={p.cgst_paise + p.sgst_paise} />
          </View>
        ) : null}
        {p && p.round_off_paise ? (
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <Text variant="body" color="secondary">Round off</Text>
            <Text variant="money">{rupees(p.round_off_paise)}</Text>
          </View>
        ) : null}
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', borderTopWidth: 2, borderTopColor: colors.totalRule, paddingTop: space[2] }}>
          <Text variant="heading">Total</Text>
          <Money paise={p?.total_paise} size="lg" />
        </View>
        <Text variant="meta" color="secondary">
          {p?.gst_registered ? 'Tax invoice (intra-state GST).' : 'Simple bill. GST is off for this garage.'} A service reminder is set for 90 days.
        </Text>
      </Card>
      <InlineError error={preview.error || create.error} />
    </Screen>
  );
}
