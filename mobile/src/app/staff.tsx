import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Switch, View } from 'react-native';

import { PrimaryButton, SecondaryButton } from '@/components/ui/Buttons';
import { Badge, Chip, ChipRow } from '@/components/ui/Chips';
import { Field, TextField } from '@/components/ui/Field';
import { ErrorState, InlineError, Loading } from '@/components/ui/Feedback';
import { Card, Screen, Section } from '@/components/ui/Screen';
import { Text } from '@/components/ui/Text';
import { api } from '@/lib/api';
import { formatPhone, phoneError } from '@/lib/format';
import { useSession } from '@/lib/session';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

type Staff = { id: string; name: string; phone: string; role: string; is_active: boolean };

export default function StaffScreen() {
  const { colors } = useTheme();
  const { me } = useSession();
  const qc = useQueryClient();
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [role, setRole] = useState<'mechanic' | 'manager'>('mechanic');
  const [password, setPassword] = useState('');
  const [touched, setTouched] = useState(false);
  const q = useQuery({ queryKey: ['staff'], queryFn: () => api<{ items: Staff[] }>('GET', '/staff') });
  const add = useMutation({
    mutationFn: () => api('POST', '/staff', { name: name.trim(), phone, role, password }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['staff'] });
      setAdding(false);
      setName(''); setPhone(''); setPassword(''); setTouched(false);
    },
  });
  const toggle = useMutation({ mutationFn: (s: Staff) => api('PATCH', `/staff/${s.id}`, { is_active: !s.is_active }), onSuccess: () => qc.invalidateQueries({ queryKey: ['staff'] }) });
  const errs = { name: !name.trim() ? 'Enter a name' : null, phone: phoneError(phone), password: password.length < 8 ? 'At least 8 characters' : null };
  return (
    <Screen title="Staff">
      {q.isLoading ? <Loading /> : q.error ? <ErrorState error={q.error} onRetry={q.refetch} /> : (
        <Section>
          {q.data!.items.map((s) => (
            <Card key={s.id} style={{ flexDirection: 'row', alignItems: 'center', gap: space[3] }}>
              <View style={{ flex: 1, gap: 2 }}>
                <Text variant="label">{s.name}{s.id === me?.user.id ? ' (you)' : ''}</Text>
                <Text variant="meta" color="secondary">{formatPhone(s.phone)}</Text>
                <Badge tone={s.role === 'owner' ? 'paid' : 'parts'} label={s.role[0].toUpperCase() + s.role.slice(1)} />
              </View>
              {s.id !== me?.user.id ? (
                <Switch accessibilityLabel={`${s.name} can sign in`} value={s.is_active} onValueChange={() => toggle.mutate(s)} trackColor={{ true: colors.primary, false: colors.borderStrong }} />
              ) : null}
            </Card>
          ))}
        </Section>
      )}
      <InlineError error={toggle.error} />
      {adding ? (
        <Card style={{ gap: space[3] }}>
          <Text variant="heading">Add staff</Text>
          <TextField label="Name" value={name} onChangeText={setName} error={touched ? errs.name : null} autoCapitalize="words" />
          <TextField label="Mobile number" prefix="+91" keyboardType="phone-pad" value={phone} onChangeText={setPhone} error={touched ? errs.phone : null} />
          <Field>
            <Field.Label>Role</Field.Label>
            <ChipRow>
              <Chip label="Mechanic" selected={role === 'mechanic'} onPress={() => setRole('mechanic')} />
              <Chip label="Manager" selected={role === 'manager'} onPress={() => setRole('manager')} />
            </ChipRow>
            <Field.Hint>{role === 'mechanic' ? 'Sees only their jobs. No bills, no revenue.' : 'Handles intake, bills and payments.'}</Field.Hint>
          </Field>
          <TextField label="Temporary password" value={password} onChangeText={setPassword} error={touched ? errs.password : null} hint="Tell them this password. They sign in with their mobile number." />
          <InlineError error={add.error} />
          <View style={{ flexDirection: 'row', gap: space[3] }}>
            <SecondaryButton label="Cancel" onPress={() => setAdding(false)} />
            <PrimaryButton label="Add staff" style={{ flex: 1 }} loading={add.isPending} onPress={() => { setTouched(true); if (!errs.name && !errs.phone && !errs.password) add.mutate(); }} />
          </View>
        </Card>
      ) : (
        <PrimaryButton label="Add staff" onPress={() => setAdding(true)} />
      )}
    </Screen>
  );
}
