import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Switch, View } from 'react-native';

import { PrimaryButton } from '@/components/ui/Buttons';
import { TextField } from '@/components/ui/Field';
import { Banner, InlineError } from '@/components/ui/Feedback';
import { Card, Screen, Section } from '@/components/ui/Screen';
import { Text } from '@/components/ui/Text';
import { api } from '@/lib/api';
import { useSession } from '@/lib/session';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

function Toggle({ label, value, onChange }: { label: string; value: boolean; onChange: (v: boolean) => void }) {
  const { colors } = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[3], minHeight: 56 }}>
      <Text variant="body" style={{ flex: 1 }}>{label}</Text>
      <Switch accessibilityLabel={label} value={value} onValueChange={onChange} trackColor={{ true: colors.primary, false: colors.borderStrong }} />
    </View>
  );
}

export default function GarageSettings() {
  const { me } = useSession();
  const qc = useQueryClient();
  const g = me?.garage;
  const [name, setName] = useState(g?.name ?? '');
  const [city, setCity] = useState(g?.city ?? '');
  const [gstin, setGstin] = useState(g?.gstin ?? '');
  const [mechPrices, setMechPrices] = useState(!!g?.settings.mechanic_can_see_prices);
  const [mgrRevenue, setMgrRevenue] = useState(!!g?.settings.manager_can_see_revenue);
  const save = useMutation({
    mutationFn: () => api('PATCH', '/garage', { name: name.trim(), city: city.trim(), gstin: gstin.trim() || null, mechanic_can_see_prices: mechPrices, manager_can_see_revenue: mgrRevenue }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['me'] }),
  });
  return (
    <Screen title="Garage settings" actions={<PrimaryButton label="Save changes" style={{ flex: 1 }} loading={save.isPending} onPress={() => save.mutate()} />}>
      <TextField label="Garage name" value={name} onChangeText={setName} />
      <TextField label="Area / town" value={city} onChangeText={setCity} />
      <TextField label="GSTIN" value={gstin} onChangeText={(t) => setGstin(t.toUpperCase())} autoCapitalize="characters" maxLength={15} hint="Leave empty if you don't have GST. Bills then show no tax." />
      <Section title="Permissions">
        <Card>
          <Toggle label="Mechanics can see prices" value={mechPrices} onChange={setMechPrices} />
          <Toggle label="Managers can see revenue" value={mgrRevenue} onChange={setMgrRevenue} />
        </Card>
      </Section>
      {save.isSuccess ? <Banner tone="success">Saved</Banner> : null}
      <InlineError error={save.error} />
    </Screen>
  );
}
