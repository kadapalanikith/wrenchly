import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { MessageCircle, Phone } from 'lucide-react-native';
import { useState } from 'react';
import { Linking, Pressable, View } from 'react-native';

import { Money, RegPlate } from '@/components/domain';
import { useShareComposer } from '@/components/ShareComposer';
import { GhostButton, IconButton, PrimaryButton } from '@/components/ui/Buttons';
import { Badge } from '@/components/ui/Chips';
import { TextField } from '@/components/ui/Field';
import { ErrorState, InlineError, Loading } from '@/components/ui/Feedback';
import { Card, Screen, Section } from '@/components/ui/Screen';
import { Text } from '@/components/ui/Text';
import { api } from '@/lib/api';
import { formatPhone, relativeDay, rupees } from '@/lib/format';
import { useSession } from '@/lib/session';
import type { Customer, InvoiceSummary } from '@/lib/types';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

export default function CustomerDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { colors } = useTheme();
  const { me } = useSession();
  const qc = useQueryClient();
  const share = useShareComposer();
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState('');
  const [notes, setNotes] = useState('');
  const c = useQuery({ queryKey: ['customer', id], queryFn: () => api<Customer>('GET', `/customers/${id}`) });
  const bills = useQuery({ queryKey: ['customer-bills', id], queryFn: () => api<{ items: InvoiceSummary[] }>('GET', `/customers/${id}/invoices`) });
  const save = useMutation({
    mutationFn: () => api<Customer>('PATCH', `/customers/${id}`, { name: name.trim() || null, notes: notes.trim() || null }),
    onSuccess: (cu) => {
      qc.setQueryData(['customer', id], cu);
      qc.invalidateQueries({ queryKey: ['customers'] });
      setEditing(false);
    },
  });
  if (c.isLoading) return <Screen title="Customer"><Loading /></Screen>;
  if (c.error || !c.data) return <Screen title="Customer"><ErrorState error={c.error} onRetry={c.refetch} /></Screen>;
  const cu = c.data;
  return (
    <Screen title={cu.name || 'Customer'} actions={editing ? <PrimaryButton label="Save" style={{ flex: 1 }} loading={save.isPending} onPress={() => save.mutate()} /> : undefined}>
      <Card style={{ flexDirection: 'row', alignItems: 'center', gap: space[2] }}>
        <View style={{ flex: 1 }}>
          <Text variant="heading">{cu.name || 'No name'}</Text>
          <Text variant="body" color="secondary">{formatPhone(cu.phone)}</Text>
        </View>
        <IconButton label="Call customer" tint onPress={() => Linking.openURL(`tel:${cu.phone}`)}>
          <Phone size={22} color={colors.primary} />
        </IconButton>
        <IconButton label="WhatsApp customer" tint onPress={() => share.open({ title: 'Message customer', phone: cu.phone, text: `Namaste${cu.name ? ` ${cu.name}` : ''}, ` })}>
          <MessageCircle size={22} color={colors.primary} />
        </IconButton>
      </Card>
      {cu.dues_paise ? (
        <Card style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <View>
            <Text variant="label">Money due</Text>
            <Money paise={cu.dues_paise} tone="due" size="lg" />
          </View>
          <GhostButton
            label="Send reminder"
            onPress={() => share.open({ title: 'Payment reminder', phone: cu.phone, text: `Namaste${cu.name ? ` ${cu.name}` : ''}, a gentle reminder from ${me?.garage?.name}: ${rupees(cu.dues_paise ?? 0)} is pending for your bike service. You can pay by cash or UPI at the garage. Thank you!` })}
          />
        </Card>
      ) : null}
      {editing ? (
        <>
          <TextField label="Name" value={name} onChangeText={setName} />
          <TextField label="Notes" value={notes} onChangeText={setNotes} multiline />
          <InlineError error={save.error} />
        </>
      ) : (
        <GhostButton label="Edit name and notes" onPress={() => { setName(cu.name ?? ''); setNotes(cu.notes ?? ''); setEditing(true); }} />
      )}
      {cu.notes && !editing ? <Text variant="body" color="secondary">{cu.notes}</Text> : null}
      <Section title="Bikes">
        {cu.vehicles.map((v) => (
          <Pressable key={v.id} accessibilityRole="button" accessibilityLabel={`History for ${v.reg_display}`} onPress={() => router.push(`/vehicles/${v.id}`)}>
            <Card style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <RegPlate reg={v.reg_no} />
              <Text variant="label" color="action">History</Text>
            </Card>
          </Pressable>
        ))}
      </Section>
      <Section title="Bills">
        {bills.data?.items.length === 0 ? <Text variant="body" color="secondary">No bills yet.</Text> : null}
        {bills.data?.items.map((b) => (
          <Pressable key={b.id} accessibilityRole="button" onPress={() => router.push(`/bills/${b.id}`)} style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', minHeight: 56 }}>
            <View>
              <Text variant="body">{b.invoice_no}</Text>
              <Text variant="meta" color="secondary">{relativeDay(b.issued_at)}</Text>
            </View>
            <View style={{ alignItems: 'flex-end', gap: 2 }}>
              <Money paise={b.total_paise} tone={b.status === 'void' ? 'void' : undefined} />
              {b.due_paise ? <Badge tone="due" label={`Due ${rupees(b.due_paise)}`} /> : b.status === 'paid' ? <Badge tone="paid" label="Paid" /> : null}
            </View>
          </Pressable>
        ))}
      </Section>
      {share.element}
    </Screen>
  );
}
