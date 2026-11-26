import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as Haptics from 'expo-haptics';
import { router, useLocalSearchParams } from 'expo-router';
import { Check, Mic, MessageCircle, Plus, Trash2 } from 'lucide-react-native';
import { Alert, Pressable, View } from 'react-native';

import { Money, RegPlate } from '@/components/domain';
import { useShareComposer } from '@/components/ShareComposer';
import { GhostButton, IconButton, PrimaryButton, SecondaryButton } from '@/components/ui/Buttons';
import { StatusChip } from '@/components/ui/Chips';
import { Banner, ErrorState, InlineError, Loading } from '@/components/ui/Feedback';
import { Card, Screen, Section } from '@/components/ui/Screen';
import { Text } from '@/components/ui/Text';
import { api } from '@/lib/api';
import { formatPhone, nextAction, relativeDay } from '@/lib/format';
import { useSession } from '@/lib/session';
import type { Job, JobItem } from '@/lib/types';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, space } from '@/theme/tokens';

const STEPS = [
  { key: 'open', label: 'Waiting' },
  { key: 'in_progress', label: 'Working' },
  { key: 'ready', label: 'Ready' },
  { key: 'delivered', label: 'Delivered' },
];

function Stepper({ status }: { status: string }) {
  const { colors } = useTheme();
  const idx = STEPS.findIndex((s) => s.key === (status === 'draft' ? 'open' : status));
  return (
    <View accessible accessibilityLabel={`Progress: ${STEPS[idx]?.label ?? status}`} style={{ gap: space[2] }}>
      <View style={{ flexDirection: 'row', gap: 4 }}>
        {STEPS.map((s, i) => (
          <View key={s.key} style={{ flex: 1, height: 6, borderRadius: 3, backgroundColor: i <= idx ? colors.primary : colors.borderSubtle }} />
        ))}
      </View>
      <View style={{ flexDirection: 'row' }}>
        {STEPS.map((s, i) => (
          <Text key={s.key} variant="meta" color={i === idx ? 'action' : 'secondary'} style={{ flex: 1, fontFamily: i === idx ? 'Hind_600SemiBold' : undefined }}>
            {s.label}
          </Text>
        ))}
      </View>
    </View>
  );
}

function ItemRow({ item, job, editable }: { item: JobItem; job: Job; editable: boolean }) {
  const { colors } = useTheme();
  const qc = useQueryClient();
  const toggle = useMutation({
    mutationFn: () => api<Job>('PATCH', `/jobs/${job.id}/items/${item.id}`, { is_done: !item.is_done }),
    onSuccess: (j) => qc.setQueryData(['job', job.id], j),
  });
  const remove = useMutation({
    mutationFn: () => api<Job>('DELETE', `/jobs/${job.id}/items/${item.id}`),
    onSuccess: (j) => {
      qc.setQueryData(['job', job.id], j);
      qc.invalidateQueries({ queryKey: ['parts'] });
    },
  });
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[3], minHeight: 60, paddingHorizontal: space[3], borderBottomWidth: 1, borderBottomColor: colors.borderSubtle }}>
      <Pressable
        accessibilityRole="checkbox"
        accessibilityState={{ checked: item.is_done }}
        accessibilityLabel={`${item.description} done`}
        onPress={() => toggle.mutate()}
        hitSlop={10}
        style={{ width: 28, height: 28, borderRadius: 6, borderWidth: 2, borderColor: item.is_done ? colors.primary : colors.borderStrong, backgroundColor: item.is_done ? colors.primary : 'transparent', alignItems: 'center', justifyContent: 'center' }}>
        {item.is_done ? <Check size={18} color={colors.textOnPrimary} /> : null}
      </Pressable>
      <View style={{ flex: 1 }}>
        <Text variant="body">{item.description}</Text>
        <Text variant="meta" color="secondary">
          {item.kind === 'part' ? `${Number(item.qty)} ×` : 'Labour'}
          {item.unit_price_paise !== null && item.kind === 'part' ? ` ₹${(item.unit_price_paise / 100).toLocaleString('en-IN')}` : ''}
        </Text>
      </View>
      {item.amount_paise !== null ? <Money paise={item.amount_paise} /> : null}
      {editable ? (
        <IconButton
          label={`Remove ${item.description}`}
          onPress={() => Alert.alert('Remove this line?', item.part_id ? 'The part goes back into stock.' : undefined, [{ text: 'Keep' }, { text: 'Remove', style: 'destructive', onPress: () => remove.mutate() }])}>
          <Trash2 size={20} color={colors.textSecondary} />
        </IconButton>
      ) : null}
    </View>
  );
}

export default function JobDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { colors } = useTheme();
  const { can, me } = useSession();
  const qc = useQueryClient();
  const share = useShareComposer();
  const q = useQuery({ queryKey: ['job', id], queryFn: () => api<Job>('GET', `/jobs/${id}`) });

  const move = useMutation({
    mutationFn: (body: { to: string; reason?: string }) => api<Job>('POST', `/jobs/${id}/transition`, body),
    onSuccess: (j) => {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
      qc.setQueryData(['job', id], j);
      qc.invalidateQueries({ queryKey: ['jobs'] });
      qc.invalidateQueries({ queryKey: ['dashboard'] });
      if (j.status === 'ready' && can('invoice:write')) {
        share.open({
          title: 'Tell the customer the bike is ready',
          phone: j.customer.phone,
          text: `Namaste${j.customer.name ? ` ${j.customer.name}` : ''}, your bike ${j.vehicle.reg_display} is ready for pickup at ${me?.garage?.name}.${j.totals ? ` Amount: ₹${(j.totals.total_paise / 100).toLocaleString('en-IN')}.` : ''}`,
        });
      }
    },
  });
  const estimate = useMutation({
    mutationFn: () => api<{ url: string; whatsapp_text: string; phone: string }>('POST', `/jobs/${id}/estimate/share`),
    onSuccess: (r) => share.open({ title: 'Send estimate', text: r.whatsapp_text, phone: r.phone }),
  });

  if (q.isLoading) return <Screen title="Job"><Loading /></Screen>;
  if (q.error || !q.data) return <Screen title="Job"><ErrorState error={q.error} onRetry={q.refetch} /></Screen>;
  const job = q.data;
  const editable = ['draft', 'open', 'in_progress', 'ready'].includes(job.status) && !job.invoice;
  const action = nextAction(job.status);
  const isManager = can('invoice:write');

  let primary = null;
  if (action) primary = <PrimaryButton label={action.label} style={{ flex: 1 }} loading={move.isPending} onPress={() => move.mutate({ to: action.to })} />;
  else if (job.status === 'ready' && isManager)
    primary = job.invoice ? (
      <PrimaryButton label="Deliver bike" style={{ flex: 1 }} loading={move.isPending} onPress={() => move.mutate({ to: 'delivered' })} />
    ) : (
      <PrimaryButton label="Create bill" style={{ flex: 1 }} onPress={() => router.push(`/jobs/${id}/bill`)} />
    );
  else if (job.invoice && isManager) primary = <PrimaryButton label="View bill" style={{ flex: 1 }} onPress={() => router.push(`/bills/${job.invoice!.id}`)} />;

  return (
    <Screen
      title={`Job #${job.job_no}`}
      refreshing={q.isRefetching}
      onRefresh={q.refetch}
      actions={primary || isManager ? (
        <>
          {isManager && ['open', 'in_progress', 'ready'].includes(job.status) && !job.invoice ? (
            <SecondaryButton label="Estimate" icon={<MessageCircle size={20} color={colors.primary} />} loading={estimate.isPending} onPress={() => estimate.mutate()} />
          ) : null}
          {primary}
        </>
      ) : undefined}>
      <View style={{ backgroundColor: colors.bgTag, borderRadius: radius.tag, padding: space[4], gap: space[2] }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[2] }}>
          <View style={{ width: 16, height: 16, borderRadius: 8, borderWidth: 3, borderColor: colors.tagEdge, backgroundColor: colors.bgApp }} />
          <Text variant="display" style={{ color: colors.tagText }}>
            #{job.job_no}
          </Text>
          {job.source === 'voice' ? <Mic size={18} color={colors.tagTextSecondary} /> : null}
          <View style={{ flex: 1 }} />
          <StatusChip status={job.status} />
        </View>
        <RegPlate reg={job.vehicle.reg_no} size="md" ev={job.vehicle.is_ev} />
        <Text variant="heading" style={{ color: colors.tagText }}>
          {[job.vehicle.model, job.customer.name].filter(Boolean).join(' · ')}
        </Text>
        {job.complaints ? (
          <Text variant="body" style={{ color: colors.tagTextSecondary }}>
            “{job.complaints}”
          </Text>
        ) : null}
        <Text variant="meta" style={{ color: colors.tagTextSecondary }}>
          {job.assigned_to ? job.assigned_to.name : 'Not assigned'} · {relativeDay(job.created_at)} · {formatPhone(job.customer.phone)}
        </Text>
      </View>
      {job.status !== 'cancelled' ? <Stepper status={job.status} /> : null}
      {job.warnings.map((w) => (
        <Banner key={w}>{w}</Banner>
      ))}
      <InlineError error={move.error || estimate.error} />
      <Section
        title="Work and parts"
        right={editable ? (
          <View style={{ flexDirection: 'row' }}>
            <IconButton label="Add work by voice" tint onPress={() => router.push({ pathname: '/voice/record', params: { jobId: job.id } })}>
              <Mic size={22} color={colors.primary} />
            </IconButton>
            <GhostButton label="Add" size="md" icon={<Plus size={20} color={colors.primary} />} onPress={() => router.push(`/jobs/${id}/add-item`)} />
          </View>
        ) : undefined}>
        <Card padded={false}>
          {job.items.length === 0 ? (
            <View style={{ padding: space[4] }}>
              <Text variant="body" color="secondary">
                No work added yet. Tap Add, or the mic to say what was done.
              </Text>
            </View>
          ) : (
            job.items.map((it) => <ItemRow key={it.id} item={it} job={job} editable={editable} />)
          )}
        </Card>
        {job.totals ? (
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', paddingHorizontal: 2 }}>
            <Text variant="label">Estimate</Text>
            <Money paise={job.totals.total_paise} size="lg" />
          </View>
        ) : null}
      </Section>
      {job.invoice ? (
        <Pressable onPress={() => router.push(`/bills/${job.invoice!.id}`)}>
          <Banner tone="info">
            Bill {job.invoice.invoice_no} created. Items can't be changed now.
          </Banner>
        </Pressable>
      ) : null}
      {isManager && ['open', 'in_progress', 'draft'].includes(job.status) && !job.invoice ? (
        <GhostButton
          label="Cancel job"
          onPress={() =>
            Alert.alert('Cancel this job?', 'Parts on this job go back into stock.', [
              { text: 'Keep job' },
              { text: 'Cancel job', style: 'destructive', onPress: () => move.mutate({ to: 'cancelled', reason: 'Cancelled at counter' }) },
            ])
          }
        />
      ) : null}
      {share.element}
    </Screen>
  );
}
