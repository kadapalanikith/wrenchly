import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as Haptics from 'expo-haptics';
import { router, useLocalSearchParams } from 'expo-router';
import { ChevronDown, ChevronUp, CircleCheck, Mic, Package, Plus, Trash2 } from 'lucide-react-native';
import { useEffect, useMemo, useState } from 'react';
import { Alert, Pressable, View } from 'react-native';

import { RegPlate } from '@/components/domain';
import { ModelPicker } from '@/components/ModelPicker';
import { GhostButton, IconButton, PrimaryButton, SecondaryButton } from '@/components/ui/Buttons';
import { Badge } from '@/components/ui/Chips';
import { Field, TextField } from '@/components/ui/Field';
import { Banner, ErrorState, InlineError, Loading } from '@/components/ui/Feedback';
import { Card, Screen, Section } from '@/components/ui/Screen';
import { Text } from '@/components/ui/Text';
import { api } from '@/lib/api';
import { formatPhone, normalizeReg, parseRupees, phoneError } from '@/lib/format';
import type { Job, Vehicle, VoiceDraft } from '@/lib/types';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, space } from '@/theme/tokens';

type Source = 'heard' | 'parts_list' | 'you' | 'missing';
type Line = { key: string; kind: 'labour' | 'part'; description: string; evidence: string | null; partId: string | null; qty: string; qtyHeard: boolean; price: string; priceSource: Source };

const ERRORS: Record<string, string> = {
  'stt.not_configured': "Speech-to-text isn't set up on this server yet. Type the note instead.",
  'stt.mock_no_audio': "This development server can't listen to recordings yet. Type the note instead.",
  'voice.no_speech': "We didn't hear any words. Check that nothing is covering the mic.",
  'extract.not_configured': "AI reading isn't set up on this server.",
};

function ProvenanceBadge({ source, evidence }: { source: Source; evidence?: string | null }) {
  if (source === 'heard') return <Badge tone="heard" label={evidence ? `Heard “${evidence}”` : 'Heard'} />;
  if (source === 'parts_list') return <Badge tone="parts" label="Parts list price" />;
  if (source === 'missing') return <Badge tone="missing" label="Not mentioned · add" />;
  return null;
}

function toLines(d: VoiceDraft): Line[] {
  return (d.draft?.work_items ?? []).map((w, i) => ({
    key: `${i}`,
    kind: w.kind,
    description: w.description.value,
    evidence: w.description.evidence,
    partId: w.matched_part_id,
    qty: w.qty?.value ?? '1',
    qtyHeard: !!w.qty,
    price: w.unit_price_paise ? String(w.unit_price_paise.value / 100) : '',
    priceSource: w.unit_price_paise ? w.unit_price_paise.source : 'missing',
  }));
}

export default function VoiceReview() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { colors } = useTheme();
  const q = useQuery({
    queryKey: ['voice', id],
    queryFn: () => api<VoiceDraft>('GET', `/voice/drafts/${id}`),
    refetchInterval: (query) => (['queued', 'processing', 'awaiting_upload'].includes(query.state.data?.status ?? 'queued') ? 1000 : false),
  });
  const d = q.data;
  const discard = useMutation({ mutationFn: () => api('POST', `/voice/drafts/${id}/discard`), onSuccess: () => router.back() });
  if (q.isLoading) return <Screen title="Voice job"><Loading /></Screen>;
  if (q.error || !d) return <Screen title="Voice job"><ErrorState error={q.error} onRetry={q.refetch} /></Screen>;

  if (['queued', 'processing', 'awaiting_upload'].includes(d.status))
    return (
      <Screen title="Voice job" actions={<SecondaryButton label="Back to jobs" style={{ flex: 1 }} onPress={() => router.replace('/')} />}>
        <View accessibilityLiveRegion="polite" style={{ gap: space[3], paddingTop: space[5] }}>
          {[['Saved on phone', true], ['Uploaded', d.status !== 'awaiting_upload'], ['Listening…', !!d.transcript], ['Filling job card', false]].map(([label, done], i) => (
            <View key={i} style={{ flexDirection: 'row', gap: space[3], alignItems: 'center' }}>
              {done ? <CircleCheck size={22} color={colors.successFg} /> : <View style={{ width: 22, height: 22, borderRadius: 11, borderWidth: 2, borderColor: colors.borderStrong }} />}
              <Text variant="bodyLg">{label as string}</Text>
            </View>
          ))}
          {d.transcript ? <Card><Text variant="body" color="secondary">“{d.transcript}”</Text></Card> : null}
          <Text variant="body" color="secondary">You can keep working. This screen updates by itself.</Text>
        </View>
      </Screen>
    );

  if (d.status === 'failed')
    return (
      <Screen title="Voice job" actions={<><SecondaryButton label="Discard" onPress={() => discard.mutate()} /><PrimaryButton label="Try again" style={{ flex: 1 }} onPress={() => router.replace({ pathname: '/voice/record', params: d.job_card_id ? { jobId: d.job_card_id } : {} })} /></>}>
        <Banner tone="danger">{ERRORS[d.error_code ?? ''] ?? "We couldn't read this recording."}</Banner>
        <GhostButton label="Type the job instead" onPress={() => router.replace('/jobs/new')} />
      </Screen>
    );

  if (d.status !== 'ready' || !d.draft)
    return <Screen title="Voice job"><Banner tone="info">This voice job was already {d.status}.</Banner></Screen>;

  return <ReviewForm d={d} draft={d.draft} />;
}

type Model = { id: number; make: string; model: string; segment: string };

function ReviewForm({ d, draft }: { d: VoiceDraft; draft: NonNullable<VoiceDraft['draft']> }) {
  const id = d.id;
  const { colors } = useTheme();
  const qc = useQueryClient();
  const mm = draft.vehicle.make_model;
  const [showTranscript, setShowTranscript] = useState(false);
  const [lines, setLines] = useState<Line[]>(() => toLines(d));
  const [reg, setReg] = useState(draft.vehicle.reg_no?.value ?? '');
  const [model, setModel] = useState<Model | null>(() => {
    if (!mm?.vehicle_model_id) return null;
    const [make, ...rest] = mm.value.split(' ');
    return { id: mm.vehicle_model_id, make, model: rest.join(' '), segment: '' };
  });
  const [phone, setPhone] = useState(draft.customer.phone?.value ?? '');
  const [name, setName] = useState(draft.customer.name?.value ?? '');
  const [complaints, setComplaints] = useState(draft.complaints.map((c) => c.value).join(', '));
  const [odo, setOdo] = useState(draft.odometer_km?.value ?? '');
  const [touched, setTouched] = useState(false);

  useEffect(() => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
  }, []);

  const forJob = !!d.job_card_id;
  const normalized = normalizeReg(reg);
  const lookup = useQuery({ queryKey: ['vehicle-lookup', normalized], queryFn: () => api<{ items: Vehicle[] }>('GET', `/vehicles?reg_no=${normalized}`), enabled: !forJob && normalized.length >= 4 });
  const matched = lookup.data?.items[0] ?? null;

  const missing = useMemo(() => {
    const m: string[] = [];
    if (!forJob) {
      if (normalized.length < 4) m.push('bike number');
      if (!matched && !model) m.push('bike model');
      if (!matched && phoneError(phone)) m.push('customer mobile');
      if (!(lines ?? []).length && !complaints.trim()) m.push('a complaint or work item');
    } else if (!(lines ?? []).length) m.push('a work item');
    const noPrice = (lines ?? []).filter((l) => parseRupees(l.price) === null && !(l.kind === 'part' && l.partId && l.priceSource === 'parts_list')).length;
    if (noPrice) m.push(`prices for ${noPrice} line${noPrice > 1 ? 's' : ''}`);
    if ((lines ?? []).some((l) => !l.description.trim())) m.push('a description for each line');
    return m;
  }, [forJob, normalized, matched, model, phone, lines, complaints]);
  // forJob drafts only need line checks

  const unpriced = (lines ?? []).filter((l) => parseRupees(l.price) === null);

  const save = useMutation({
    mutationFn: async () => {
      let vehicleId = matched?.id ?? null;
      if (!forJob && !vehicleId) {
        const v = await api<Vehicle>('POST', '/vehicles', { reg_no: normalized, customer: { phone, name: name.trim() || null }, vehicle_model_id: model?.id ?? null, odometer_km: odo ? Number(odo) : null });
        vehicleId = v.id;
      }
      const items = (lines ?? []).map((l) => {
        const paise = parseRupees(l.price);
        if (l.kind === 'part' && l.partId)
          return { kind: 'part', part_id: l.partId, qty: l.qty || '1', unit_price_paise: l.priceSource === 'parts_list' ? null : paise };
        return { kind: 'labour', description: l.description, unit_price_paise: paise };
      });
      return api<Job>('POST', `/voice/drafts/${id}/confirm`, { vehicle_id: vehicleId, complaints: complaints.trim() || null, odometer_km: odo ? Number(odo) : null, items });
    },
    onSuccess: (job) => {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
      qc.invalidateQueries({ queryKey: ['jobs'] });
      qc.invalidateQueries({ queryKey: ['dashboard'] });
      qc.invalidateQueries({ queryKey: ['parts'] });
      qc.setQueryData(['job', job.id], job);
      router.replace(`/jobs/${job.id}`);
    },
  });
  const discard = useMutation({ mutationFn: () => api('POST', `/voice/drafts/${id}/discard`), onSuccess: () => router.back() });
  const vd = draft.vehicle;
  const setLine = (key: string, patch: Partial<Line>) => setLines((ls) => (ls ?? []).map((l) => (l.key === key ? { ...l, ...patch } : l)));

  return (
    <Screen
      title="Check before saving"
      actionsNote={missing.length ? `Add ${missing.length} thing${missing.length > 1 ? 's' : ''} before saving: ${missing.join(', ')}` : 'Nothing is saved until you tap Save job card'}
      actions={
        <>
          <SecondaryButton label="Discard" onPress={() => Alert.alert('Discard this voice job?', 'The recording will be deleted.', [{ text: 'Keep' }, { text: 'Discard', style: 'destructive', onPress: () => discard.mutate() }])} />
          <PrimaryButton label="Save job card" style={{ flex: 1 }} loading={save.isPending} onPress={() => { setTouched(true); if (!missing.length) save.mutate(); }} testID="voice-save" />
        </>
      }>
      <Pressable accessibilityRole="button" accessibilityState={{ expanded: showTranscript }} onPress={() => setShowTranscript((s) => !s)}>
        <Card style={{ flexDirection: 'row', gap: space[3], alignItems: 'center' }}>
          <Mic size={20} color={colors.primary} />
          <View style={{ flex: 1 }}>
            <Text variant="label">What we heard</Text>
            <Text variant="meta" color="secondary" numberOfLines={showTranscript ? undefined : 1}>“{d.transcript}”</Text>
          </View>
          {showTranscript ? <ChevronUp size={20} color={colors.textSecondary} /> : <ChevronDown size={20} color={colors.textSecondary} />}
        </Card>
      </Pressable>
      {d.warnings.filter((w) => w.startsWith('Some words')).map((w) => <Banner key={w}>{w}</Banner>)}

      {!forJob ? (
        <Section title="Bike">
          <Card style={{ gap: space[3] }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space[2], flexWrap: 'wrap' }}>
              {normalized ? <RegPlate reg={normalized} /> : null}
              <ProvenanceBadge source={vd.reg_no && normalizeReg(vd.reg_no.value) === normalized ? 'heard' : normalized ? 'you' : 'missing'} />
            </View>
            <TextField label="Bike number" value={reg} onChangeText={(t) => setReg(t.toUpperCase())} autoCapitalize="characters" needsReview={!normalized} error={touched && normalized.length < 4 ? 'Add the bike number' : null} />
            {matched ? (
              <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center' }}>
                <CircleCheck size={16} color={colors.successFg} />
                <Text variant="meta" color="success">Matches {matched.customer_name || formatPhone(matched.customer_phone)}'s {[matched.make, matched.model].filter(Boolean).join(' ')}</Text>
              </View>
            ) : (
              <>
                <ModelPicker value={model} onChange={setModel} />
                {vd.make_model && !vd.make_model.vehicle_model_id ? <Text variant="meta" color="secondary">Heard “{vd.make_model.evidence}”</Text> : null}
                <TextField label="Customer mobile" prefix="+91" keyboardType="phone-pad" value={phone} onChangeText={setPhone} needsReview={!phone} error={touched && phoneError(phone) ? 'Not mentioned — add the mobile number' : null} hint={draft.customer.phone ? `Heard “${draft.customer.phone.evidence}”` : 'Not mentioned'} />
                <TextField label="Customer name (optional)" value={name} onChangeText={setName} hint={draft.customer.name ? 'Heard' : 'Not mentioned'} />
              </>
            )}
            <TextField label="Odometer km" keyboardType="number-pad" value={odo} onChangeText={(t) => setOdo(t.replace(/\D/g, ''))} needsReview={!odo} hint={draft.odometer_km ? `Heard “${draft.odometer_km.evidence}”` : 'Not mentioned (optional)'} />
          </Card>
        </Section>
      ) : null}

      {!forJob ? (
        <Section title="Complaint">
          <Field.Input multiline value={complaints} onChangeText={setComplaints} placeholder="Not mentioned" needsReview={!complaints.trim()} accessibilityLabel="Complaint" />
        </Section>
      ) : null}

      <Section title="Work done" right={<GhostButton label="Add" size="md" icon={<Plus size={18} color={colors.primary} />} onPress={() => setLines((ls) => [...(ls ?? []), { key: `n${Date.now()}`, kind: 'labour', description: '', evidence: null, partId: null, qty: '1', qtyHeard: false, price: '', priceSource: 'you' }])} />}>
        {lines.length === 0 ? <Text variant="body" color="secondary">No work was recognised. Add it, or save with just the complaint.</Text> : null}
        {lines.map((l) => {
          const priceOk = parseRupees(l.price) !== null;
          return (
            <View key={l.key} style={{ backgroundColor: priceOk ? colors.bgSurface : colors.warningBg, borderRadius: radius.md, borderWidth: 1, borderColor: priceOk ? colors.borderSubtle : colors.warningFg, padding: space[3], gap: space[2] }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[2] }}>
                {l.kind === 'part' ? <Package size={18} color={colors.textSecondary} /> : null}
                <View style={{ flex: 1 }}>
                  <Field.Input value={l.description} onChangeText={(t) => setLine(l.key, { description: t })} accessibilityLabel="Work description" editable={!l.partId} />
                </View>
                <IconButton label={`Remove ${l.description}`} onPress={() => setLines((ls) => (ls ?? []).filter((x) => x.key !== l.key))}>
                  <Trash2 size={20} color={colors.textSecondary} />
                </IconButton>
              </View>
              {l.evidence ? <Badge tone="heard" label={`Heard “${l.evidence}”`} /> : null}
              <View style={{ flexDirection: 'row', gap: space[3], alignItems: 'flex-start' }}>
                {l.kind === 'part' ? (
                  <View style={{ width: 90 }}>
                    <TextField label="Qty" keyboardType="decimal-pad" value={l.qty} onChangeText={(t) => setLine(l.key, { qty: t, qtyHeard: true })} needsReview={!l.qtyHeard} hint={l.qtyHeard ? undefined : 'Check this'} />
                  </View>
                ) : null}
                <View style={{ flex: 1 }}>
                  <TextField label="Price" prefix="₹" keyboardType="decimal-pad" value={l.price} onChangeText={(t) => setLine(l.key, { price: t, priceSource: 'you' })} needsReview={!priceOk} hint={priceOk ? undefined : 'Not mentioned — add price'} />
                </View>
              </View>
              <ProvenanceBadge source={l.priceSource === 'missing' && priceOk ? 'you' : l.priceSource} />
              {l.kind === 'part' && !l.partId ? <Text variant="meta" color="warning">Not in your parts list — saved as labour/free text</Text> : null}
            </View>
          );
        })}
      </Section>
      {unpriced.length ? <Banner>{unpriced.length} line{unpriced.length > 1 ? 's have' : ' has'} no price. Add prices, or remove them before saving.</Banner> : null}
      <Text variant="meta" color="secondary">Wrenchly calculates the estimate total when the job is saved.</Text>
      <InlineError error={save.error || discard.error} />
    </Screen>
  );
}
