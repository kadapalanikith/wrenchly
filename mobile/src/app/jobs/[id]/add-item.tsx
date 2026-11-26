import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { QtyStepper } from '@/components/QtyStepper';
import { PrimaryButton } from '@/components/ui/Buttons';
import { Badge, Chip, ChipRow } from '@/components/ui/Chips';
import { Field, TextField } from '@/components/ui/Field';
import { InlineError } from '@/components/ui/Feedback';
import { Card, Screen } from '@/components/ui/Screen';
import { Text } from '@/components/ui/Text';
import { api } from '@/lib/api';
import { parseRupees, rupees } from '@/lib/format';
import { useSession } from '@/lib/session';
import type { Job, Part } from '@/lib/types';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const LABOUR_PRESETS = ['Labour', 'General service', 'Chain adjustment', 'Brake adjustment', 'Carburettor cleaning', 'Wheel alignment', 'Washing'];

export default function AddItem() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { can } = useSession();
  const { colors } = useTheme();
  const qc = useQueryClient();
  const [mode, setMode] = useState<'part' | 'labour'>('part');
  const [q, setQ] = useState('');
  const [part, setPart] = useState<Part | null>(null);
  const [qty, setQty] = useState(1);
  const [desc, setDesc] = useState('Labour');
  const [price, setPrice] = useState('');
  const [touched, setTouched] = useState(false);
  const parts = useQuery({ queryKey: ['parts', q], queryFn: () => api<{ items: Part[] }>('GET', `/parts${q ? `?q=${encodeURIComponent(q)}` : ''}`) });

  const priceP = price ? parseRupees(price) : null;
  const needsPrice = mode === 'labour' || (part && !part.has_price);
  const priceErr = touched && needsPrice && (priceP === null) ? 'Enter the amount in rupees' : null;

  const add = useMutation({
    mutationFn: () =>
      api<Job>('POST', `/jobs/${id}/items`, mode === 'part'
        ? { kind: 'part', part_id: part!.id, qty: String(qty), unit_price_paise: needsPrice || (price && can('price:edit')) ? priceP : null }
        : { kind: 'labour', description: desc.trim(), unit_price_paise: priceP }),
    onSuccess: (j) => {
      qc.setQueryData(['job', id], j);
      qc.invalidateQueries({ queryKey: ['parts'] });
      router.back();
    },
  });

  function submit() {
    setTouched(true);
    if (mode === 'part' && !part) return;
    if (needsPrice && priceP === null) return;
    if (mode === 'labour' && !desc.trim()) return;
    add.mutate();
  }

  return (
    <Screen title="Add work or part" actions={<PrimaryButton label={mode === 'part' ? 'Add part' : 'Add labour'} style={{ flex: 1 }} loading={add.isPending} disabled={mode === 'part' && !part} onPress={submit} />}>
      <ChipRow>
        <Chip label="Part" selected={mode === 'part'} onPress={() => setMode('part')} />
        <Chip label="Labour" selected={mode === 'labour'} onPress={() => setMode('labour')} />
      </ChipRow>
      {mode === 'part' ? (
        part ? (
          <Card style={{ gap: space[3] }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <View style={{ flex: 1 }}>
                <Text variant="heading">{part.name}</Text>
                <Text variant="meta" color="secondary">
                  In stock: {Number(part.stock_qty)} {part.unit}
                </Text>
              </View>
              <Pressable onPress={() => setPart(null)} accessibilityRole="button" hitSlop={8}>
                <Text variant="label" color="action">
                  Change
                </Text>
              </Pressable>
            </View>
            {Number(part.stock_qty) < qty ? <Badge tone="check" label={`Only ${Number(part.stock_qty)} in stock — you can still add it`} /> : null}
            <QtyStepper value={qty} onChange={setQty} step={part.unit === 'litre' ? 0.5 : 1} />
            {part.has_price && !can('price:edit') ? (
              <Text variant="body">Price from parts list: {rupees(part.sale_price_paise)}</Text>
            ) : (
              <TextField
                label={part.has_price ? `Price (parts list: ${rupees(part.sale_price_paise)})` : 'Price — not set in parts list'}
                prefix="₹"
                keyboardType="decimal-pad"
                value={price}
                onChangeText={setPrice}
                placeholder={part.has_price ? String(part.sale_price_paise / 100) : ''}
                error={priceErr}
              />
            )}
          </Card>
        ) : (
          <Field>
            <Field.Input placeholder="Search parts" value={q} onChangeText={setQ} accessibilityLabel="Search parts" autoFocus />
            {(parts.data?.items ?? []).slice(0, 30).map((p) => (
              <Pressable key={p.id} accessibilityRole="button" accessibilityLabel={`${p.name}, ${Number(p.stock_qty)} in stock`} onPress={() => { setPart(p); setQty(1); }} style={({ pressed }) => ({ minHeight: 56, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: space[3], borderBottomWidth: 1, borderBottomColor: colors.borderSubtle, backgroundColor: pressed ? colors.primaryTint : colors.bgSurface })}>
                <View>
                  <Text variant="body">{p.name}</Text>
                  <Text variant="meta" color={p.low_stock ? 'warning' : 'secondary'}>
                    {Number(p.stock_qty)} {p.unit} in stock{p.low_stock ? ' · low' : ''}
                  </Text>
                </View>
                <Text variant="money">{p.has_price ? rupees(p.sale_price_paise) : 'No price'}</Text>
              </Pressable>
            ))}
            {parts.data && parts.data.items.length === 0 ? <Text variant="body" color="secondary">No part named “{q}”. Add it in Parts and stock.</Text> : null}
          </Field>
        )
      ) : (
        <>
          <ChipRow>
            {LABOUR_PRESETS.map((l) => (
              <Chip key={l} label={l} selected={desc === l} onPress={() => setDesc(l)} />
            ))}
          </ChipRow>
          <TextField label="Description" value={desc} onChangeText={setDesc} error={touched && !desc.trim() ? 'Describe the work' : null} />
          <TextField label="Amount" prefix="₹" keyboardType="decimal-pad" value={price} onChangeText={setPrice} error={priceErr} />
        </>
      )}
      <InlineError error={add.error} />
    </Screen>
  );
}
