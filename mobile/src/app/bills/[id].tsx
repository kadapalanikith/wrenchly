import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as Haptics from 'expo-haptics';
import { router, useLocalSearchParams } from 'expo-router';
import { MessageCircle } from 'lucide-react-native';
import { useState } from 'react';
import { Alert, View } from 'react-native';

import { Money, RegPlate } from '@/components/domain';
import { useShareComposer } from '@/components/ShareComposer';
import { DangerButton, GhostButton, PrimaryButton, SecondaryButton } from '@/components/ui/Buttons';
import { Badge, Chip, ChipRow } from '@/components/ui/Chips';
import { TextField } from '@/components/ui/Field';
import { ErrorState, InlineError, Loading } from '@/components/ui/Feedback';
import { Card, Screen, Section } from '@/components/ui/Screen';
import { Text } from '@/components/ui/Text';
import { api } from '@/lib/api';
import { parseRupees, relativeDay, rupees } from '@/lib/format';
import { useSession } from '@/lib/session';
import type { Invoice } from '@/lib/types';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const METHODS = [
  { k: 'cash', l: 'Cash' },
  { k: 'upi', l: 'UPI' },
  { k: 'card', l: 'Card' },
  { k: 'other', l: 'Other' },
];

export default function BillDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { colors } = useTheme();
  const { can } = useSession();
  const qc = useQueryClient();
  const share = useShareComposer();
  const [amount, setAmount] = useState<string | null>(null);
  const [method, setMethod] = useState('cash');
  const [voidReason, setVoidReason] = useState<string | null>(null);
  const q = useQuery({ queryKey: ['invoice', id], queryFn: () => api<Invoice>('GET', `/invoices/${id}`) });
  const refreshAll = (inv: Invoice) => {
    qc.setQueryData(['invoice', id], inv);
    qc.invalidateQueries({ queryKey: ['dashboard'] });
    qc.invalidateQueries({ queryKey: ['dues'] });
    if (inv.job_card_id) qc.invalidateQueries({ queryKey: ['job', inv.job_card_id] });
  };
  const pay = useMutation({
    mutationFn: (paise: number) => api<Invoice>('POST', `/invoices/${id}/payments`, { amount_paise: paise, method }),
    onSuccess: (inv) => {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
      setAmount(null);
      refreshAll(inv);
    },
  });
  const sendBill = useMutation({
    mutationFn: () => api<{ url: string; whatsapp_text: string; phone: string }>('POST', `/invoices/${id}/share`),
    onSuccess: (r) => share.open({ title: 'Send bill', text: r.whatsapp_text, phone: r.phone }),
  });
  const voidInv = useMutation({
    mutationFn: (reason: string) => api<Invoice>('POST', `/invoices/${id}/void`, { reason }),
    onSuccess: (inv) => {
      setVoidReason(null);
      refreshAll(inv);
    },
  });

  if (q.isLoading) return <Screen title="Bill"><Loading /></Screen>;
  if (q.error || !q.data) return <Screen title="Bill"><ErrorState error={q.error} onRetry={q.refetch} /></Screen>;
  const inv = q.data;
  const due = inv.due_paise;
  const amt = amount ?? (due ? String(due / 100) : '');
  const amtP = parseRupees(amt);
  const amtErr = amount !== null && (amtP === null || amtP <= 0) ? 'Enter the amount received' : amtP && amtP > due ? `More than the due amount (${rupees(due)})` : null;

  return (
    <Screen
      title={`Bill ${inv.invoice_no}`}
      actions={
        <>
          <SecondaryButton label="Send bill" icon={<MessageCircle size={20} color={colors.primary} />} loading={sendBill.isPending} onPress={() => sendBill.mutate()} />
          {due > 0 && inv.status !== 'void' ? (
            <PrimaryButton label={`Record ${amtP ? rupees(amtP) : 'payment'}`} style={{ flex: 1 }} loading={pay.isPending} disabled={!amtP || !!amtErr} onPress={() => amtP && pay.mutate(amtP)} />
          ) : inv.job_card_id ? (
            <PrimaryButton label="Back to job" style={{ flex: 1 }} onPress={() => router.replace(`/jobs/${inv.job_card_id}`)} />
          ) : null}
        </>
      }>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[3], flexWrap: 'wrap' }}>
        {inv.reg_no ? <RegPlate reg={inv.reg_no} size="sm" /> : null}
        <Text variant="body" color="secondary">{inv.customer.name}</Text>
        <Badge tone={inv.status === 'paid' ? 'paid' : inv.status === 'void' ? 'check' : 'due'} label={inv.status === 'paid' ? 'Paid' : inv.status === 'void' ? 'Void' : `Due ${rupees(due)}`} />
      </View>
      <Card style={{ gap: space[2] }}>
        {inv.lines.map((ln, i) => (
          <View key={i} style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <Text variant="body" style={{ flex: 1 }}>{ln.description}{ln.kind === 'part' ? ` × ${Number(ln.qty)}` : ''}</Text>
            <Money paise={ln.line_total_paise} />
          </View>
        ))}
        {inv.discount_paise ? <Text variant="meta" color="secondary">Includes discount of {rupees(inv.discount_paise)}</Text> : null}
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', borderTopWidth: 2, borderTopColor: colors.totalRule, paddingTop: space[2] }}>
          <Text variant="heading">Total</Text>
          <Money paise={inv.total_paise} size="lg" tone={inv.status === 'void' ? 'void' : undefined} />
        </View>
        <Text variant="meta" color="secondary">{inv.doc_kind === 'tax_invoice' ? 'Tax invoice' : 'Bill of supply'} · {relativeDay(inv.issued_at)}</Text>
      </Card>
      {due > 0 && inv.status !== 'void' ? (
        <Section title="Record payment">
          <TextField label="Amount received" prefix="₹" keyboardType="decimal-pad" value={amt} onChangeText={setAmount} error={amtErr} />
          <ChipRow>
            {METHODS.map((m) => (
              <Chip key={m.k} label={m.l} selected={method === m.k} onPress={() => setMethod(m.k)} />
            ))}
          </ChipRow>
          <Text variant="meta" color="secondary">Customer paying later? Leave it — the amount shows under Money due.</Text>
        </Section>
      ) : null}
      {inv.payments.length ? (
        <Section title="Payments">
          {inv.payments.map((p) => (
            <View key={p.id} style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <Text variant="body">{p.method === 'upi' ? 'UPI' : p.method[0].toUpperCase() + p.method.slice(1)} · {relativeDay(p.received_at)}</Text>
              <Money paise={p.amount_paise} />
            </View>
          ))}
        </Section>
      ) : null}
      <InlineError error={pay.error || sendBill.error || voidInv.error} />
      {can('invoice:void') && inv.status !== 'void' ? (
        voidReason === null ? (
          <GhostButton label="Void this bill" onPress={() => setVoidReason('')} />
        ) : (
          <Card style={{ gap: space[3] }}>
            <TextField label="Why is this bill wrong?" value={voidReason} onChangeText={setVoidReason} />
            <DangerButton
              label="Void bill"
              disabled={voidReason.trim().length < 3}
              loading={voidInv.isPending}
              onPress={() => Alert.alert('Void this bill?', "The bill number stays used. Stock isn't changed.", [{ text: 'Keep' }, { text: 'Void', style: 'destructive', onPress: () => voidInv.mutate(voidReason.trim()) }])}
            />
          </Card>
        )
      ) : null}
      {share.element}
    </Screen>
  );
}
