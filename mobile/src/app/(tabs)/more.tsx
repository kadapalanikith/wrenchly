import { router, type Href } from 'expo-router';
import { Bell, Building2, ChevronRight, IndianRupee, LogOut, Package, Users, type LucideIcon } from 'lucide-react-native';
import { Pressable, View } from 'react-native';

import { AppearancePicker } from '@/components/AppearancePicker';
import { Card, Screen, Section } from '@/components/ui/Screen';
import { Text } from '@/components/ui/Text';
import { formatPhone } from '@/lib/format';
import { useSession } from '@/lib/session';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

function Item({ Icon, label, href, onPress }: { Icon: LucideIcon; label: string; href?: Href; onPress?: () => void }) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress ?? (() => href && router.push(href))}
      style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: space[3], minHeight: 60, paddingHorizontal: space[4], backgroundColor: pressed ? colors.primaryTint : 'transparent' })}>
      <Icon size={22} color={colors.textSecondary} />
      <Text variant="bodyLg" style={{ flex: 1 }}>
        {label}
      </Text>
      <ChevronRight size={20} color={colors.textSecondary} />
    </Pressable>
  );
}

export default function More() {
  const { me, can, signOut } = useSession();
  const role = me?.user.role;
  return (
    <Screen title="More" back={false}>
      <Card padded={false}>
        {can('invoice:write') ? <Item Icon={IndianRupee} label="Money due" href="/dues" /> : null}
        {role !== 'mechanic' ? <Item Icon={Bell} label="Service reminders" href="/reminders" /> : null}
        <Item Icon={Package} label="Parts and stock" href="/parts" />
        {role === 'owner' ? <Item Icon={Users} label="Staff" href="/staff" /> : null}
        {role === 'owner' ? <Item Icon={Building2} label="Garage settings" href="/garage-settings" /> : null}
      </Card>
      <Section title="Appearance">
        <AppearancePicker />
      </Section>
      <Card>
        <View style={{ gap: 2 }}>
          <Text variant="label">{me?.user.name}</Text>
          <Text variant="meta" color="secondary">
            {formatPhone(me?.user.phone)} · {role ? role[0].toUpperCase() + role.slice(1) : ''} at {me?.garage?.name}
          </Text>
        </View>
      </Card>
      <Card padded={false}>
        <Item Icon={LogOut} label="Sign out" onPress={signOut} />
      </Card>
    </Screen>
  );
}
