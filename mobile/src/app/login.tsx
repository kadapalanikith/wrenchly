import { Link, Redirect } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { PrimaryButton } from '@/components/ui/Buttons';
import { TextField } from '@/components/ui/Field';
import { InlineError } from '@/components/ui/Feedback';
import { Screen } from '@/components/ui/Screen';
import { Text } from '@/components/ui/Text';
import { api } from '@/lib/api';
import { phoneError } from '@/lib/format';
import { useSession } from '@/lib/session';
import type { AuthTokens } from '@/lib/types';
import { space } from '@/theme/tokens';

export default function Login() {
  const { signedIn, signIn } = useSession();
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [touched, setTouched] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  if (signedIn) return <Redirect href="/" />;
  const pErr = touched ? phoneError(phone) : null;

  async function submit() {
    setTouched(true);
    if (phoneError(phone) || !password) return;
    setBusy(true);
    setError(null);
    try {
      const t = await api<AuthTokens>('POST', '/auth/login', { phone, password }, { auth: false });
      await signIn(t);
    } catch (e) {
      setError(e);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen actions={<PrimaryButton label="Sign in" onPress={submit} loading={busy} style={{ flex: 1 }} testID="login-submit" />}>
      <View style={{ gap: space[2], paddingTop: space[6] }}>
        <Text variant="display" color="action">
          Wrenchly
        </Text>
        <Text variant="bodyLg" color="secondary">
          The smarter way to run your garage.
        </Text>
      </View>
      <TextField label="Mobile number" prefix="+91" keyboardType="phone-pad" maxLength={11} value={phone} onChangeText={setPhone} error={pErr} autoFocus textContentType="telephoneNumber" />
      <TextField label="Password" secureTextEntry value={password} onChangeText={setPassword} error={touched && !password ? 'Enter your password' : null} onSubmitEditing={submit} />
      <InlineError error={error} />
      <Link href="/register" style={{ paddingVertical: space[3] }}>
        <Text variant="label" color="action">
          New to Wrenchly? Create an account
        </Text>
      </Link>
    </Screen>
  );
}
