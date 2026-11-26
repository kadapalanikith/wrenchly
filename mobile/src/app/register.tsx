import { Redirect } from 'expo-router';
import { useState } from 'react';

import { PrimaryButton } from '@/components/ui/Buttons';
import { TextField } from '@/components/ui/Field';
import { InlineError } from '@/components/ui/Feedback';
import { Screen } from '@/components/ui/Screen';
import { Text } from '@/components/ui/Text';
import { api } from '@/lib/api';
import { phoneError } from '@/lib/format';
import { useSession } from '@/lib/session';
import type { AuthTokens } from '@/lib/types';

export default function Register() {
  const { signedIn, signIn } = useSession();
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [touched, setTouched] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  if (signedIn) return <Redirect href="/" />;

  const errs = {
    name: !name.trim() ? 'Enter your name' : null,
    phone: phoneError(phone),
    password: password.length < 8 ? 'Use at least 8 characters' : null,
  };

  async function submit() {
    setTouched(true);
    if (errs.name || errs.phone || errs.password) return;
    setBusy(true);
    setError(null);
    try {
      const t = await api<AuthTokens>('POST', '/auth/register', { name: name.trim(), phone, password }, { auth: false });
      await signIn(t);
    } catch (e) {
      setError(e);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen title="Create account" actions={<PrimaryButton label="Create account" onPress={submit} loading={busy} style={{ flex: 1 }} />}>
      <Text variant="body" color="secondary">
        You'll set up your garage next. Staff get their own login from the owner.
      </Text>
      <TextField label="Your name" value={name} onChangeText={setName} error={touched ? errs.name : null} autoCapitalize="words" />
      <TextField label="Mobile number" prefix="+91" keyboardType="phone-pad" maxLength={11} value={phone} onChangeText={setPhone} error={touched ? errs.phone : null} />
      <TextField label="Password" secureTextEntry value={password} onChangeText={setPassword} error={touched ? errs.password : null} hint="At least 8 characters" />
      <InlineError error={error} />
    </Screen>
  );
}
