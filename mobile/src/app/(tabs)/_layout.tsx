import { Redirect, Tabs } from 'expo-router';
import { House, Menu, Users, Wrench } from 'lucide-react-native';

import { sessionRoute } from '@/lib/onboarding';
import { useSession } from '@/lib/session';
import { useTheme } from '@/theme/ThemeProvider';
import { fonts } from '@/theme/tokens';

export default function TabsLayout() {
  const { signedIn, me } = useSession();
  const { colors } = useTheme();
  const route = sessionRoute(signedIn, me);
  if (route === 'login') return <Redirect href="/login" />;
  if (route === 'create-garage' || route === 'parts-setup') return <Redirect href="/onboarding" />;
  const isMechanic = me?.user.role === 'mechanic';
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.textSecondary,
        tabBarStyle: { backgroundColor: colors.bgSurface, borderTopColor: colors.borderSubtle, height: 64, paddingBottom: 8 },
        tabBarLabelStyle: { fontFamily: fonts.uiSemi, fontSize: 13 },
        animation: 'none',
      }}>
      <Tabs.Screen name="index" options={{ title: isMechanic ? 'My jobs' : 'Home', tabBarIcon: ({ color }) => <House color={color} size={24} /> }} />
      <Tabs.Screen name="jobs" options={{ title: 'Jobs', href: isMechanic ? null : undefined, tabBarIcon: ({ color }) => <Wrench color={color} size={24} /> }} />
      <Tabs.Screen name="customers" options={{ title: 'Customers', href: isMechanic ? null : undefined, tabBarIcon: ({ color }) => <Users color={color} size={24} /> }} />
      <Tabs.Screen name="more" options={{ title: 'More', tabBarIcon: ({ color }) => <Menu color={color} size={24} /> }} />
    </Tabs>
  );
}
