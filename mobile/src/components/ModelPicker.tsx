import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Pressable } from 'react-native';

import { api } from '@/lib/api';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

import { Chip, ChipRow } from './ui/Chips';
import { Field } from './ui/Field';
import { Text } from './ui/Text';

export type Model = { id: number; make: string; model: string; segment: string };

export function ModelPicker({ value, onChange }: { value: Model | null; onChange: (m: Model | null) => void }) {
  const { colors } = useTheme();
  const [q, setQ] = useState('');
  const models = useQuery({ queryKey: ['models', q], queryFn: () => api<{ items: Model[] }>('GET', `/catalog/vehicle-models?q=${encodeURIComponent(q)}`), enabled: !value });
  if (value)
    return (
      <Field>
        <Field.Label>Bike model</Field.Label>
        <Pressable accessibilityRole="button" accessibilityLabel={`Bike model ${value.make} ${value.model}. Change`} onPress={() => onChange(null)} style={{ minHeight: 56, borderWidth: 1, borderColor: colors.borderStrong, borderRadius: 6, padding: space[3], backgroundColor: colors.bgSurface, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <Text variant="bodyLg">
            {value.make} {value.model}
          </Text>
          <Text variant="label" color="action">
            Change
          </Text>
        </Pressable>
      </Field>
    );
  return (
    <Field>
      <Field.Label>Bike model</Field.Label>
      <Field.Input placeholder="Search: Splendor, Activa, Classic…" value={q} onChangeText={setQ} accessibilityLabel="Search bike model" />
      <ChipRow>
        {(models.data?.items ?? []).slice(0, 12).map((m) => (
          <Chip key={m.id} label={`${m.make} ${m.model}`} onPress={() => onChange(m)} />
        ))}
      </ChipRow>
    </Field>
  );
}

