import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Package } from 'lucide-react-native';
import { useState } from 'react';
import { FlatList, Pressable, View } from 'react-native';

import { PrimaryButton, SecondaryButton } from '@/components/ui/Buttons';
import { Badge, Chip, ChipRow } from '@/components/ui/Chips';
import { Field, TextField } from '@/components/ui/Field';
import { EmptyState, ErrorState, InlineError, Loading } from '@/components/ui/Feedback';
import { Card, Screen } from '@/components/ui/Screen';
import { Text } from '@/components/ui/Text';
import { api } from '@/lib/api';
import { parseRupees, rupees } from '@/lib/format';
import { useSession } from '@/lib/session';
import type { Part } from '@/lib/types';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

function PartEditor({ part, onDone }: { part: Part | null; onDone: () => void }) {
  const qc = useQueryClient();
  const [name, setName] = useState(part?.name ?? '');
  const [price, setPrice] = useState(part?.has_price ? String(part.sale_price_paise / 100) : '');
  const [cost, setCost] = useState(part?.purchase_price_paise ? String(part.purchase_price_paise / 100) : '');
  const [reorder, setReorder] = useState(part ? String(Number(part.reorder_level)) : '0');
  const [stock, setStock] = useState('');
  const [adjust, setAdjust] = useState('');
  const [touched, setTouched] = useState(false);
  const priceP = parseRupees(price);
  const save = useMutation({
    mutationFn: async () => {
      const body = { name: name.trim(), sale_price_paise: priceP ?? 0, purchase_price_paise: cost ? parseRupees(cost) : null, reorder_level: reorder || '0' };
      if (!part) return api('POST', '/parts', { ...body, opening_stock: stock || '0' });
      await api('PATCH', `/parts/${part.id}`, body);
      if (adjust && Number(adjust)) await api('POST', `/parts/${part.id}/adjust`, { qty_delta: adjust, note: 'Stock count at counter' });
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['parts'] });
      qc.invalidateQueries({ queryKey: ['dashboard'] });
      onDone();
    },
  });
  return (
    <Card style={{ gap: space[3] }}>
      <Text variant="heading">{part ? `Edit ${part.name}` : 'New part'}</Text>
      <TextField label="Part name" value={name} onChangeText={setName} error={touched && !name.trim() ? 'Enter the part name' : null} />
      <TextField label="Selling price" prefix="₹" keyboardType="decimal-pad" value={price} onChangeText={setPrice} error={touched && priceP === null ? 'Enter the price customers pay' : null} />
      <TextField label="Purchase price (only you see this)" prefix="₹" keyboardType="decimal-pad" value={cost} onChangeText={setCost} />
      <TextField label="Warn when stock is at or below" keyboardType="decimal-pad" value={reorder} onChangeText={setReorder} />
      {part ? (
        <TextField label={`Correct stock (now ${Number(part.stock_qty)})`} keyboardType="numbers-and-punctuation" value={adjust} onChangeText={setAdjust} hint="Use + or − amount, e.g. 5 or -2" />
      ) : (
        <TextField label="Stock now" keyboardType="decimal-pad" value={stock} onChangeText={setStock} />
      )}
      <InlineError error={save.error} />
      <View style={{ flexDirection: 'row', gap: space[3] }}>
        <SecondaryButton label="Cancel" onPress={onDone} />
        <PrimaryButton label="Save part" style={{ flex: 1 }} loading={save.isPending} onPress={() => { setTouched(true); if (name.trim() && priceP !== null) save.mutate(); }} />
      </View>
    </Card>
  );
}

export default function Parts() {
  const { colors } = useTheme();
  const { can } = useSession();
  const [q, setQ] = useState('');
  const [low, setLow] = useState(false);
  const [editing, setEditing] = useState<Part | 'new' | null>(null);
  const parts = useQuery({ queryKey: ['parts', q, low], queryFn: () => api<{ items: Part[] }>('GET', `/parts?low_stock=${low}${q ? `&q=${encodeURIComponent(q)}` : ''}`) });
  const canEdit = can('inventory:write');
  return (
    <Screen title="Parts and stock" scroll={false}>
      {editing ? (
        <PartEditor part={editing === 'new' ? null : editing} onDone={() => setEditing(null)} />
      ) : (
        <View style={{ gap: space[3] }}>
          <Field.Input placeholder="Search parts" value={q} onChangeText={setQ} accessibilityLabel="Search parts" />
          <ChipRow>
            <Chip label="All" selected={!low} onPress={() => setLow(false)} />
            <Chip label="Running low" selected={low} onPress={() => setLow(true)} />
            {canEdit ? <Chip label="+ New part" onPress={() => setEditing('new')} /> : null}
          </ChipRow>
        </View>
      )}
      {parts.isLoading ? <Loading /> : parts.error ? <ErrorState error={parts.error} onRetry={parts.refetch} /> : (
        <FlatList
          data={editing ? [] : parts.data?.items ?? []}
          keyExtractor={(p) => p.id}
          style={{ flex: 1 }}
          contentContainerStyle={{ gap: space[2], paddingBottom: space[6] }}
          renderItem={({ item: p }) => (
            <Pressable accessibilityRole="button" disabled={!canEdit} onPress={() => setEditing(p)} style={({ pressed }) => ({ minHeight: 64, flexDirection: 'row', alignItems: 'center', gap: space[3], padding: space[3], borderRadius: 10, borderWidth: 1, borderColor: colors.borderSubtle, backgroundColor: pressed ? colors.primaryTint : colors.bgSurface })}>
              <View style={{ flex: 1, gap: 2 }}>
                <Text variant="body">{p.name}</Text>
                <View style={{ flexDirection: 'row', gap: space[2], alignItems: 'center' }}>
                  <Text variant="meta" color={p.low_stock ? 'warning' : 'secondary'}>{Number(p.stock_qty)} {p.unit}</Text>
                  {Number(p.stock_qty) <= 0 && p.low_stock ? <Badge tone="out" label="Out" /> : p.low_stock ? <Badge tone="low" label="Low" /> : null}
                </View>
              </View>
              {p.has_price ? <Text variant="money">{rupees(p.sale_price_paise)}</Text> : <Badge tone="missing" label="Set price" />}
            </Pressable>
          )}
          ListEmptyComponent={editing ? undefined : <EmptyState icon={Package} title={low ? 'Nothing is running low' : 'No parts yet'} body={low ? undefined : 'Add the parts you stock to use them in jobs.'} />}
        />
      )}
    </Screen>
  );
}
