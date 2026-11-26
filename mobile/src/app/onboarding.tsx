import { useQueryClient } from '@tanstack/react-query';
import { Redirect } from 'expo-router';
import { useState } from 'react';

import { PrimaryButton, SecondaryButton } from '@/components/ui/Buttons';
import { Chip, ChipRow } from '@/components/ui/Chips';
import { Field, TextField } from '@/components/ui/Field';
import { InlineError } from '@/components/ui/Feedback';
import { Screen } from '@/components/ui/Screen';
import { Text } from '@/components/ui/Text';
import { api } from '@/lib/api';
import { useSession } from '@/lib/session';
import type { AuthTokens } from '@/lib/types';

const LANGS = [
  { code: 'en', label: 'English' },
  { code: 'te', label: 'తెలుగు' },
  { code: 'hi', label: 'हिंदी' },
  { code: 'ta', label: 'தமிழ்' },
];

export default function Onboarding() {
  const { signedIn, me, signIn } = useSession();
  const qc = useQueryClient();
  const [step, setStep] = useState(1);
  const [name, setName] = useState('');
  const [city, setCity] = useState('');
  const [lang, setLang] = useState('en');
  const [gst, setGst] = useState<boolean | null>(null);
  const [gstin, setGstin] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [touched, setTouched] = useState(false);

  if (!signedIn) return <Redirect href="/login" />;
  if (me?.garage) return <Redirect href="/" />;

  const step1Errors = { name: name.trim().length < 2 ? 'Enter the garage name' : null, city: city.trim().length < 2 ? 'Enter the area or town' : null };

  async function finish(seed: boolean) {
    setBusy(true);
    setError(null);
    try {
      const t = await api<AuthTokens>('POST', '/garages', {
        name: name.trim(),
        city: city.trim(),
        ui_language: lang,
        gstin: gst && gstin.trim() ? gstin.trim().toUpperCase() : null,
        seed_parts_template: seed ? '2w_basic' : null,
      });
      await signIn(t);
      qc.invalidateQueries();
    } catch (e) {
      setError(e);
      setStep(e && (e as any).errors?.some((x: any) => x.field === 'gstin') ? 2 : step);
    } finally {
      setBusy(false);
    }
  }

  const title = `Set up your garage · ${step} of 3`;
  if (step === 1)
    return (
      <Screen
        title={title}
        back={false}
        actions={
          <PrimaryButton
            label="Next"
            style={{ flex: 1 }}
            onPress={() => {
              setTouched(true);
              if (!step1Errors.name && !step1Errors.city) setStep(2);
            }}
          />
        }>
        <TextField label="Garage name" value={name} onChangeText={setName} error={touched ? step1Errors.name : null} placeholder="Sri Sai Bike Works" autoCapitalize="words" />
        <TextField label="Area / town" value={city} onChangeText={setCity} error={touched ? step1Errors.city : null} placeholder="Gajuwaka, Visakhapatnam" autoCapitalize="words" />
        <Field>
          <Field.Label>Language for the app</Field.Label>
          <ChipRow>
            {LANGS.map((l) => (
              <Chip key={l.code} label={l.label} selected={lang === l.code} onPress={() => setLang(l.code)} />
            ))}
          </ChipRow>
          <Field.Hint>Screens are in English for now. Voice language uses this choice.</Field.Hint>
        </Field>
      </Screen>
    );

  if (step === 2)
    return (
      <Screen title={title} back={false} actions={<><SecondaryButton label="Back" onPress={() => setStep(1)} /><PrimaryButton label="Next" style={{ flex: 1 }} disabled={gst === null} onPress={() => setStep(3)} /></>}>
        <Text variant="heading">Do you have GST registration?</Text>
        <ChipRow>
          <Chip label="No" selected={gst === false} onPress={() => setGst(false)} />
          <Chip label="Yes" selected={gst === true} onPress={() => setGst(true)} />
        </ChipRow>
        {gst ? (
          <TextField label="GSTIN (optional now)" value={gstin} onChangeText={(t) => setGstin(t.toUpperCase())} autoCapitalize="characters" maxLength={15} hint="15 characters. You can add it later in Settings." />
        ) : null}
        <Text variant="body" color="secondary">
          Without GST, bills are printed as a simple bill (no tax lines).
        </Text>
        <InlineError error={error} />
      </Screen>
    );

  return (
    <Screen
      title={title}
      back={false}
      actions={
        <>
          <SecondaryButton label="Skip" onPress={() => finish(false)} disabled={busy} />
          <PrimaryButton label="Add these parts" style={{ flex: 1 }} loading={busy} onPress={() => finish(true)} />
        </>
      }>
      <Text variant="heading">Start with common two-wheeler parts?</Text>
      <Text variant="body" color="secondary">
        We'll add 20 parts like engine oil, brake shoe, spark plug and clutch cable. Prices start empty — you set your own prices in Parts.
      </Text>
      <InlineError error={error} />
    </Screen>
  );
}
