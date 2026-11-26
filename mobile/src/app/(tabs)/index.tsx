import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { Bell, CircleCheck, Clock, IndianRupee, Package, Settings, Wrench, type LucideIcon } from 'lucide-react-native';
import { FlatList, Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { JobTag } from '@/components/domain';
import { ActionDock } from '@/components/MicFab';
import { IconButton } from '@/components/ui/Buttons';
import { Card } from '@/components/ui/Screen';
import { EmptyState, ErrorState, Loading } from '@/components/ui/Feedback';
import { Text } from '@/components/ui/Text';
import { api } from '@/lib/api';
import { relativeDay, rupees } from '@/lib/format';
import { useSession } from '@/lib/session';
import type { Dashboard, Job } from '@/lib/types';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, space } from '@/theme/tokens';

function StatBox({ n, label, Icon, tone, onPress }: { n: number; label: string; Icon: LucideIcon; tone?: 'info' | 'success'; onPress: () => void }) {
  const { colors } = useTheme();
  const bg = tone === 'success' ? colors.successBg : colors.bgSurface;
  const fg = tone === 'success' ? colors.successFg : tone === 'info' ? colors.infoFg : colors.textSecondary;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`${n} ${label}`} onPress={onPress} style={[styles.stat, { backgroundColor: bg, borderColor: colors.borderSubtle }]}>
      <Text variant="display" style={{ fontSize: 32, lineHeight: 36, color: tone === 'success' ? colors.successFg : colors.textPrimary }}>
        {n}
      </Text>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
        <Icon size={16} color={fg} />
        <Text variant="meta" style={{ color: fg }}>
          {label}
        </Text>
      </View>
    </Pressable>
  );
}

function Row({ Icon, tint, title, sub, right, rightTone, onPress }: { Icon: LucideIcon; tint: 'warning' | 'action' | 'neutral'; title: string; sub: string; right: string; rightTone?: 'warning'; onPress: () => void }) {
  const { colors } = useTheme();
  const bg = tint === 'warning' ? colors.warningBg : tint === 'action' ? colors.primaryTint : colors.bgApp;
  const fg = tint === 'warning' ? colors.warningFg : tint === 'action' ? colors.primary : colors.textSecondary;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`${title}, ${sub}, ${right}`} onPress={onPress} style={({ pressed }) => [styles.row, pressed ? { backgroundColor: colors.primaryTint } : null]}>
      <View style={[styles.rowIcon, { backgroundColor: bg }]}>
        <Icon size={20} color={fg} />
      </View>
      <View style={{ flex: 1 }}>
        <Text variant="label">{title}</Text>
        <Text variant="meta" color="secondary">
          {sub}
        </Text>
      </View>
      <Text variant="money" color={rightTone === 'warning' ? 'warning' : 'primary'}>
        {right}
      </Text>
    </Pressable>
  );
}

function OwnerHome() {
  const { me, can } = useSession();
  const { colors } = useTheme();
  const q = useQuery({ queryKey: ['dashboard'], queryFn: () => api<Dashboard>('GET', '/dashboard/today'), refetchInterval: 60_000 });
  const d = q.data;
  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: colors.bgApp }}>
      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: space[4], paddingBottom: space[6], gap: space[5] }} refreshControl={<RefreshControl refreshing={q.isRefetching} onRefresh={() => { void q.refetch(); }} colors={[colors.primary]} />}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[2] }}>
          <View style={{ flex: 1 }}>
            <Text variant="title" accessibilityRole="header" numberOfLines={1}>
              {me?.garage?.name}
            </Text>
            <Text variant="meta" color="secondary">
              {new Date().toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' })}
            </Text>
          </View>
          <IconButton label={me?.user.role === 'owner' ? 'Garage settings' : 'More'} onPress={() => router.push(me?.user.role === 'owner' ? '/garage-settings' : '/more')}>
            <Settings size={24} color={colors.textSecondary} />
          </IconButton>
        </View>
        {q.isLoading ? <Loading /> : q.error ? <ErrorState error={q.error} onRetry={q.refetch} /> : d ? (
          <>
            {d.collected_total_paise !== null ? (
              <View accessible accessibilityLabel={`Collected today ${rupees(d.collected_total_paise)}`}>
                <Text variant="meta" color="secondary">
                  Collected today
                </Text>
                <Text variant="display" style={{ fontSize: 44, lineHeight: 50 }}>
                  {rupees(d.collected_total_paise)}
                </Text>
                <Text variant="body" color="secondary">
                  {Object.entries(d.collected_paise_by_method ?? {}).map(([m, v]) => `${m === 'upi' ? 'UPI' : m[0].toUpperCase() + m.slice(1)} ${rupees(v)}`).join(' · ') || 'No payments yet today'}
                  {d.invoices_issued ? ` · ${d.invoices_issued} bill${d.invoices_issued > 1 ? 's' : ''}` : ''}
                </Text>
              </View>
            ) : null}
            <View style={{ flexDirection: 'row', gap: space[2] }}>
              <StatBox n={d.jobs_by_status.open + d.jobs_by_status.draft} label="Waiting" Icon={Clock} onPress={() => router.push({ pathname: '/jobs', params: { status: 'open' } })} />
              <StatBox n={d.jobs_by_status.in_progress} label="Working" Icon={Wrench} tone="info" onPress={() => router.push({ pathname: '/jobs', params: { status: 'in_progress' } })} />
              <StatBox n={d.jobs_by_status.ready} label="Ready" Icon={CircleCheck} tone="success" onPress={() => router.push({ pathname: '/jobs', params: { status: 'ready' } })} />
            </View>
            <Text variant="meta" color="secondary">
              {d.jobs_created_today} new today · {d.delivered_today} delivered today
            </Text>
            <Card padded={false}>
              {can('invoice:write') ? (
                <Row Icon={IndianRupee} tint="warning" title="Money due" sub={d.dues_customers ? `${d.dues_customers} customer${d.dues_customers > 1 ? 's' : ''}` : 'Nothing pending'} right={rupees(d.dues_total_paise)} rightTone={d.dues_total_paise ? 'warning' : undefined} onPress={() => router.push('/dues')} />
              ) : null}
              <Row Icon={Bell} tint="action" title="Service reminders" sub={d.reminders_due_count ? `${d.reminders_due_count} bike${d.reminders_due_count > 1 ? 's' : ''} due` : 'None due today'} right={String(d.reminders_due_count)} onPress={() => router.push('/reminders')} />
              <Row Icon={Package} tint="neutral" title="Parts running low" sub={d.low_stock_count ? 'Tap to see which' : 'Stock looks fine'} right={String(d.low_stock_count)} onPress={() => router.push('/parts')} />
            </Card>
            <View style={{ gap: space[2] }}>
              <Text variant="label" color="secondary" accessibilityRole="header">
                Recent activity
              </Text>
              {d.recent_activity.length === 0 ? (
                <Text variant="body" color="secondary">
                  No activity yet today. Tap Speak job or New job to start.
                </Text>
              ) : (
                d.recent_activity.slice(0, 6).map((a, i) => (
                  <Pressable
                    key={i}
                    disabled={a.entity_type !== 'job' && a.entity_type !== 'invoice'}
                    onPress={() => a.entity_id && router.push(a.entity_type === 'invoice' ? `/bills/${a.entity_id}` : `/jobs/${a.entity_id}`)}
                    style={{ flexDirection: 'row', justifyContent: 'space-between', gap: space[2], minHeight: 40, alignItems: 'center' }}>
                    <Text variant="body" style={{ flex: 1 }} numberOfLines={1}>
                      {a.text}
                      {a.detail?.invoice_no ? ` ${a.detail.invoice_no}` : a.detail?.job_no ? ` #${a.detail.job_no}` : a.detail?.status ? ` → ${a.detail.status.replace('_', ' ')}` : ''}
                      {a.detail?.amount_paise ? ` ${rupees(a.detail.amount_paise)}` : ''}
                      {a.by ? ` · ${a.by}` : ''}
                    </Text>
                    <Text variant="meta" color="secondary">
                      {relativeDay(a.at)}
                    </Text>
                  </Pressable>
                ))
              )}
            </View>
          </>
        ) : null}
      </ScrollView>
      <ActionDock />
    </SafeAreaView>
  );
}

function MechanicHome() {
  const { colors } = useTheme();
  const { can } = useSession();
  const q = useQuery({ queryKey: ['jobs', 'mine'], queryFn: () => api<{ items: Job[] }>('GET', '/jobs?assigned_to=me&status=open,in_progress,ready') });
  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: colors.bgApp }}>
      <Text variant="title" style={{ padding: space[4] }} accessibilityRole="header">
        My jobs
      </Text>
      {q.isLoading ? <Loading /> : q.error ? <ErrorState error={q.error} onRetry={q.refetch} /> : (
        <FlatList
          data={q.data?.items ?? []}
          keyExtractor={(j) => j.id}
          style={{ flex: 1 }}
          contentContainerStyle={{ padding: space[4], paddingBottom: space[6], gap: space[3] }}
          refreshControl={<RefreshControl refreshing={q.isRefetching} onRefresh={() => { void q.refetch(); }} />}
          renderItem={({ item }) => <JobTag job={item} showMoney={can('price:see')} onPress={() => router.push(`/jobs/${item.id}`)} />}
          ListEmptyComponent={<EmptyState icon={Wrench} title="No jobs assigned to you right now" body="New jobs you create are assigned to you." />}
        />
      )}
      <ActionDock />
    </SafeAreaView>
  );
}

export default function Home() {
  const { me } = useSession();
  return me?.user.role === 'mechanic' ? <MechanicHome /> : <OwnerHome />;
}

const styles = StyleSheet.create({
  stat: { flex: 1, minHeight: 88, borderRadius: radius.md, borderWidth: 1, padding: space[3], justifyContent: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: space[3], minHeight: 64, paddingHorizontal: space[4] },
  rowIcon: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
});
