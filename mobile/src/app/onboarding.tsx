import { useQueryClient } from '@tanstack/react-query';
import { Redirect } from 'expo-router';
import { useState } from 'react';

import { PrimaryButton, SecondaryButton } from '@/components/ui/Buttons';
import { Chip, ChipRow } from '@/components/ui/Chips';
import { Field, TextField } from '@/components/ui/Field';
import { InlineError, Loading } from '@/components/ui/Feedback';
import { Screen } from '@/components/ui/Screen';
import { Text } from '@/components/ui/Text';
import { api, ApiError } from '@/lib/api';
import { sessionRoute } from '@/lib/onboarding';
import { useSession } from '@/lib/session';
import type { AuthTokens } from '@/lib/types';

const LANGS = [
  { code: 'en', label: 'English' },
  { code: 'te', label: 'తెలుగు' },
  { code: 'hi', label: 'हिंदी' },
  { code: 'ta', label: 'தமிழ்' },
];

/**
 * Onboarding is resumable and idempotent:
 * - steps 1–2 create the garage exactly once (on "Next" of step 2), then refresh the session;
 * - step 3 only runs for an existing garage whose onboarding isn't complete, and uses
 *   POST /garage/parts-template (idempotent) or PATCH /garage {onboarding_complete} (Skip).
 */
export default function Onboarding() {
  const { signedIn, me, signIn, refreshSession } = useSession();
  const qc = useQueryClient();
  const [step, setStep] = useState<1 | 2>(1);
  const [name, setName] = useState('');
  const [city, setCity] = useState('');
  const [lang, setLang] = useState('en');
  const [gst, setGst] = useState<boolean | null>(null);
  const [gstin, setGstin] = useState('');
  const [busy, setBusy] = useState<null | 'create' | 'parts' | 'skip'>(null);
  const [error, setError] = useState<unknown>(null);
  const [touched, setTouched] = useState(false);

  const route = sessionRoute(signedIn, me);
  if (route === 'login') return <Redirect href="/login" />;
  if (route === 'app') return <Redirect href="/" />;
  if (route === 'loading') return <Screen><Loading /></Screen>;

  async function createGarage() {
    setBusy('create');
    setError(null);
    try {
      const t = await api<AuthTokens>('POST', '/garages', {
        name: name.trim(),
        city: city.trim(),
        ui_language: lang,
        gstin: gst && gstin.trim() ? gstin.trim().toUpperCase() : null,
      });
      await signIn(t); // new tokens carry the garage; session re-renders into step 3
    } catch (e) {
      if (e instanceof ApiError && e.code === 'garage.already_set_up') {
        // The garage exists (e.g. an earlier response was lost). Don't create another: reload it.
        await refreshSession().catch(setError);
      } else {
        setError(e);
        if (e instanceof ApiError && e.errors.some((x) => x.field === 'gstin')) setStep(2);
      }
    } finally {
      setBusy(null);
    }
  }

  async function finishParts(addParts: boolean) {
    setBusy(addParts ? 'parts' : 'skip');
    setError(null);
    try {
      if (addParts) await api('POST', '/garage/parts-template', { template: '2w_basic' });
      else await api('PATCH', '/garage', { onboarding_complete: true });
      await refreshSession(); // onboarding.completed -> redirect to the dashboard
      qc.invalidateQueries({ queryKey: ['parts'] });
    } catch (e) {
      setError(e);
    } finally {
      setBusy(null);
    }
  }

  if (route === 'parts-setup')
    return (
      <Screen
        title="Set up your garage · 3 of 3"
        back={false}
        actions={
          <>
            <SecondaryButton label="Skip" onPress={() => finishParts(false)} disabled={busy !== null} loading={busy === 'skip'} testID="onboarding-skip" />
            <PrimaryButton label="Add these parts" style={{ flex: 1 }} loading={busy === 'parts'} disabled={busy !== null} onPress={() => finishParts(true)} testID="onboarding-add-parts" />
          </>
        }>
        <Text variant="heading">Start with common two-wheeler parts?</Text>
        <Text variant="body" color="secondary">
          We'll add 20 parts to {me?.garage?.name} like engine oil, brake shoe, spark plug and clutch cable. Prices start empty — you set your own prices in Parts. Parts you already have are not duplicated.
        </Text>
        <InlineError error={error} />
      </Screen>
    );

  // route === 'create-garage'
  const step1Errors = { name: name.trim().length < 2 ? 'Enter the garage name' : null, city: city.trim().length < 2 ? 'Enter the area or town' : null };
  if (step === 1)
    return (
      <Screen
        title="Set up your garage · 1 of 3"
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

  return (
    <Screen
      title="Set up your garage · 2 of 3"
      back={false}
      actions={
        <>
          <SecondaryButton label="Back" onPress={() => setStep(1)} disabled={busy !== null} />
          <PrimaryButton label="Create garage" style={{ flex: 1 }} disabled={gst === null || busy !== null} loading={busy === 'create'} onPress={createGarage} testID="onboarding-create" />
        </>
      }>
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
}
