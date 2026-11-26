import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { CircleCheck } from 'lucide-react-native';
import { useEffect, useMemo, useState } from 'react';
import { View } from 'react-native';

import { PlateKeypad, RegPlate } from '@/components/domain';
import { ModelPicker } from '@/components/ModelPicker';
import { PrimaryButton, SecondaryButton } from '@/components/ui/Buttons';
import { Chip, ChipRow } from '@/components/ui/Chips';
import { Field, TextField } from '@/components/ui/Field';
import { Banner, InlineError } from '@/components/ui/Feedback';
import { Card, Screen } from '@/components/ui/Screen';
import { Text } from '@/components/ui/Text';
import { api } from '@/lib/api';
import { formatPhone, normalizeReg, phoneError, regLooksValid } from '@/lib/format';
import { useSession } from '@/lib/session';
import type { Job, Vehicle } from '@/lib/types';
import { useTheme } from '@/theme/ThemeProvider';

const QUICK_JOBS = ['General service', 'Oil change', 'Brake work', 'Chain adjust', 'Clutch', 'Electrical', 'Puncture', 'Washing'];

type Model = { id: number; make: string; model: string; segment: string };

export default function NewJob() {
  const { colors } = useTheme();
  const qc = useQueryClient();
  const { me } = useSession();
  const [step, setStep] = useState<'plate' | 'bike' | 'work'>('plate');
  const [reg, setReg] = useState('');
  const [vehicle, setVehicle] = useState<Vehicle | null>(null);
  const [model, setModel] = useState<Model | null>(null);
  const [freeModel, setFreeModel] = useState('');
  const [phone, setPhone] = useState('');
  const [name, setName] = useState('');
  const [odo, setOdo] = useState('');
  const [chips, setChips] = useState<string[]>([]);
  const [notes, setNotes] = useState('');
  const [assignee, setAssignee] = useState<string | null>(me?.user.role === 'mechanic' ? me.user.id : null);
  const [touched, setTouched] = useState(false);

  const normalized = normalizeReg(reg);
  const lookup = useQuery({
    queryKey: ['vehicle-lookup', normalized],
    queryFn: () => api<{ items: Vehicle[] }>('GET', `/vehicles?reg_no=${normalized}`),
    enabled: normalized.length >= 6,
  });
  const match = lookup.data?.items[0] ?? null;
  const staff = useQuery({ queryKey: ['staff'], queryFn: () => api<{ items: { id: string; name: string; role: string; is_active: boolean }[] }>('GET', '/staff'), enabled: me?.user.role !== 'mechanic' });

  useEffect(() => {
    if (match) Haptics.selectionAsync().catch(() => undefined);
  }, [match]);

  const createVehicle = useMutation({
    mutationFn: () =>
      api<Vehicle>('POST', '/vehicles', {
        reg_no: normalized,
        customer: { phone, name: name.trim() || null },
        vehicle_model_id: model?.id ?? null,
        model_text: model ? null : freeModel.trim() || null,
        odometer_km: odo ? Number(odo) : null,
      }),
    onSuccess: (v) => {
      setVehicle(v);
      setStep('work');
    },
  });

  const createJob = useMutation({
    mutationFn: () =>
      api<Job>('POST', '/jobs', {
        vehicle_id: vehicle!.id,
        complaints: [...chips, notes.trim()].filter(Boolean).join(', ') || null,
        odometer_km: odo ? Number(odo) : null,
        assigned_to: assignee,
      }),
    onSuccess: (job) => {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
      qc.invalidateQueries({ queryKey: ['jobs'] });
      qc.invalidateQueries({ queryKey: ['dashboard'] });
      router.replace(`/jobs/${job.id}`);
    },
  });

  const bikeErrors = useMemo(
    () => ({ phone: phoneError(phone), model: !model && !freeModel.trim() ? 'Choose the bike model' : null }),
    [phone, model, freeModel],
  );

  if (step === 'plate')
    return (
      <Screen
        title="New job"
        actions={
          match ? (
            <PrimaryButton label="Use this bike" style={{ flex: 1 }} onPress={() => { setVehicle(match); setStep('work'); }} />
          ) : (
            <PrimaryButton label="Next" style={{ flex: 1 }} disabled={normalized.length < 4 || lookup.isFetching} loading={lookup.isFetching} onPress={() => setStep('bike')} />
          )
        }>
        <Text variant="label" color="secondary">
          Bike number
        </Text>
        <RegPlate reg={reg || ' '} size="lg" unverified={normalized.length >= 6 && !regLooksValid(normalized)} />
        {match ? (
          <Card style={{ borderColor: colors.primary, borderWidth: 2, gap: 4 }}>
            <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center' }}>
              <CircleCheck size={16} color={colors.successFg} />
              <Text variant="meta" color="success" style={{ fontFamily: 'Hind_600SemiBold' }}>
                Bike you've serviced before
              </Text>
            </View>
            <Text variant="heading">{[match.make, match.model].filter(Boolean).join(' ') || 'Bike'}</Text>
            <Text variant="body" color="secondary">
              {match.customer_name || 'No name'} · {formatPhone(match.customer_phone)}
            </Text>
            {match.last_odometer_km ? (
              <Text variant="meta" color="secondary">
                Last odometer {match.last_odometer_km.toLocaleString('en-IN')} km
              </Text>
            ) : null}
          </Card>
        ) : normalized.length >= 6 && lookup.isSuccess ? (
          <Text variant="body" color="secondary">
            New bike. You'll add its details next.
          </Text>
        ) : null}
        {normalized.length >= 6 && !regLooksValid(normalized) ? <Banner>This doesn't look like a standard number. You can still use it.</Banner> : null}
        <PlateKeypad value={reg} onChange={setReg} onSpeak={() => router.replace('/voice/record')} />
      </Screen>
    );

  if (step === 'bike')
    return (
      <Screen
        title="New bike"
        actions={
          <>
            <SecondaryButton label="Back" onPress={() => setStep('plate')} />
            <PrimaryButton
              label="Continue"
              style={{ flex: 1 }}
              loading={createVehicle.isPending}
              onPress={() => {
                setTouched(true);
                if (!bikeErrors.phone && !bikeErrors.model) createVehicle.mutate();
              }}
            />
          </>
        }>
        <RegPlate reg={normalized} size="md" />
        <ModelPicker value={model} onChange={setModel} />
        {!model ? <TextField label="Not in the list? Type make and model" value={freeModel} onChangeText={setFreeModel} error={touched ? bikeErrors.model : null} /> : null}
        <TextField label="Customer mobile" prefix="+91" keyboardType="phone-pad" maxLength={11} value={phone} onChangeText={setPhone} error={touched ? bikeErrors.phone : null} hint="If this number is already a customer, the bike is added to them." />
        <TextField label="Customer name (optional)" value={name} onChangeText={setName} autoCapitalize="words" />
        <TextField label="Odometer km (optional)" keyboardType="number-pad" value={odo} onChangeText={(t) => setOdo(t.replace(/\D/g, ''))} />
        <InlineError error={createVehicle.error} />
      </Screen>
    );

  return (
    <Screen
      title="What's wrong?"
      actions={<PrimaryButton label="Create job" style={{ flex: 1 }} loading={createJob.isPending} disabled={!chips.length && !notes.trim()} onPress={() => createJob.mutate()} testID="create-job" />}
      actionsNote={!chips.length && !notes.trim() ? 'Pick a job type or describe the problem' : undefined}>
      {vehicle ? <RegPlate reg={vehicle.reg_no} ev={vehicle.is_ev} /> : null}
      <Text variant="body" color="secondary">
        {[vehicle?.make, vehicle?.model].filter(Boolean).join(' ')} · {vehicle?.customer_name || formatPhone(vehicle?.customer_phone)}
      </Text>
      <Field>
        <Field.Label>Job type</Field.Label>
        <ChipRow>
          {QUICK_JOBS.map((c) => (
            <Chip key={c} label={c} selected={chips.includes(c)} onPress={() => setChips((s) => (s.includes(c) ? s.filter((x) => x !== c) : [...s, c]))} />
          ))}
        </ChipRow>
      </Field>
      <TextField label="Customer's complaint" multiline value={notes} onChangeText={setNotes} placeholder="Brake making noise, oil change due" />
      {vehicle && !odo ? <TextField label="Odometer km (optional)" keyboardType="number-pad" value={odo} onChangeText={(t) => setOdo(t.replace(/\D/g, ''))} hint={vehicle.last_odometer_km ? `Last visit: ${vehicle.last_odometer_km.toLocaleString('en-IN')} km` : undefined} /> : null}
      {staff.data ? (
        <Field>
          <Field.Label>Mechanic</Field.Label>
          <ChipRow>
            {staff.data.items.filter((s) => s.is_active).map((s) => (
              <Chip key={s.id} label={s.name} selected={assignee === s.id} onPress={() => setAssignee(assignee === s.id ? null : s.id)} />
            ))}
          </ChipRow>
        </Field>
      ) : null}
      <InlineError error={createJob.error} />
    </Screen>
  );
}
