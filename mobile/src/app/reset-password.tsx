import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { Link, router, useLocalSearchParams } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { resetPassword } from '../api/auth';
import { colors } from '../constants/sweeple';

function tokenFrom(value: string) {
  const trimmed = value.trim();
  if (!trimmed) return '';
  try {
    return new URL(trimmed).searchParams.get('token')?.trim() || trimmed;
  } catch {
    return trimmed;
  }
}

export default function ResetPasswordScreen() {
  const params = useLocalSearchParams<{ token?: string }>();
  const routeToken = Array.isArray(params.token) ? params.token[0] : params.token;
  const [token, setToken] = useState(routeToken ?? '');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  async function submit() {
    const parsedToken = tokenFrom(token);
    if (!parsedToken) {
      setError('Paste the reset link or token from your email.');
      return;
    }
    if (password.length < 8) {
      setError('Password must be at least 8 characters.');
      return;
    }
    if (password !== confirm) {
      setError('Passwords do not match.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const result = await resetPassword(parsedToken, password);
      setNotice(result.message);
      setPassword('');
      setConfirm('');
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Could not reset your password. Try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <SafeAreaView style={styles.screen}>
      <Pressable onPress={() => router.back()} style={styles.back}><Text style={styles.backText}>Back</Text></Pressable>
      <View style={styles.header}>
        <Text style={styles.title}>Choose a new password</Text>
        <Text style={styles.copy}>Open a Sweeple reset deep link, or paste the full emailed reset link below.</Text>
      </View>
      {notice ? (
        <View style={styles.success}>
          <Text style={styles.notice}>{notice}</Text>
          <Link href="/sign-in" style={styles.link}>Back to sign in</Link>
        </View>
      ) : (
        <>
          <Text style={styles.label}>Reset link or token</Text>
          <TextInput
            style={styles.input}
            autoCapitalize="none"
            autoCorrect={false}
            value={token}
            onChangeText={setToken}
            placeholder="Paste from your email"
            placeholderTextColor={colors.muted}
          />
          <Text style={styles.label}>New password</Text>
          <TextInput style={styles.input} secureTextEntry autoComplete="new-password" value={password} onChangeText={setPassword} />
          <Text style={styles.label}>Confirm new password</Text>
          <TextInput style={styles.input} secureTextEntry autoComplete="new-password" value={confirm} onChangeText={setConfirm} />
          {error ? <Text style={styles.error}>{error}</Text> : null}
          <Pressable style={styles.button} disabled={busy} onPress={submit}>
            {busy ? <ActivityIndicator color={colors.text} /> : <Text style={styles.buttonText}>Update password</Text>}
          </Pressable>
        </>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, paddingHorizontal: 24, backgroundColor: colors.page },
  back: { alignSelf: 'flex-start', paddingVertical: 8, marginTop: 8 },
  backText: { fontSize: 15, fontWeight: '600', color: colors.brandText },
  header: { marginTop: 28, marginBottom: 20, gap: 8 },
  title: { fontSize: 28, fontWeight: '800', letterSpacing: -1, color: colors.text },
  copy: { fontSize: 15, lineHeight: 22, color: colors.textSoft },
  label: { marginTop: 12, marginBottom: 8, fontSize: 13, fontWeight: '600', color: colors.text },
  input: { height: 50, paddingHorizontal: 14, borderWidth: 1, borderColor: colors.line, borderRadius: 14, backgroundColor: colors.surface, fontSize: 16, color: colors.text },
  button: { height: 54, marginTop: 20, alignItems: 'center', justifyContent: 'center', borderRadius: 16, backgroundColor: colors.lime },
  buttonText: { fontSize: 17, fontWeight: '700', color: colors.text },
  error: { marginTop: 12, fontSize: 14, color: colors.error },
  success: { gap: 20, padding: 18, borderWidth: 1, borderColor: colors.line, borderRadius: 16, backgroundColor: colors.surface },
  notice: { fontSize: 15, lineHeight: 22, color: colors.brandText },
  link: { textAlign: 'center', fontSize: 14, fontWeight: '700', color: colors.brandText },
});
