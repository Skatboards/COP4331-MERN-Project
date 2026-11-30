import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { Link, router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { requestPasswordReset } from '../api/auth';
import { colors } from '../constants/sweeple';

export default function ForgotPasswordScreen() {
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  async function submit() {
    if (!email.trim()) {
      setError('Enter the email address for your account.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const result = await requestPasswordReset(email.trim());
      setNotice(result.message);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Could not send the email. Try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <SafeAreaView style={styles.screen}>
      <Pressable onPress={() => router.back()} style={styles.back}><Text style={styles.backText}>Back</Text></Pressable>
      <View style={styles.header}>
        <Text style={styles.title}>Reset your password</Text>
        <Text style={styles.copy}>Enter your account email and we’ll send a reset link if it matches an account.</Text>
      </View>
      <Text style={styles.label}>Email</Text>
      <TextInput
        style={styles.input}
        autoCapitalize="none"
        keyboardType="email-address"
        autoComplete="email"
        value={email}
        onChangeText={setEmail}
        placeholder="you@example.com"
        placeholderTextColor={colors.muted}
      />
      {error ? <Text style={styles.error}>{error}</Text> : null}
      {notice ? <Text style={styles.notice}>{notice}</Text> : null}
      <Pressable style={styles.button} disabled={busy} onPress={submit}>
        {busy ? <ActivityIndicator color={colors.text} /> : <Text style={styles.buttonText}>Send reset link</Text>}
      </Pressable>
      <Link href="/reset-password" style={styles.link}>Already have a reset link or token?</Link>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, paddingHorizontal: 24, backgroundColor: colors.page },
  back: { alignSelf: 'flex-start', paddingVertical: 8, marginTop: 8 },
  backText: { fontSize: 15, fontWeight: '600', color: colors.brandText },
  header: { marginTop: 36, marginBottom: 24, gap: 8 },
  title: { fontSize: 28, fontWeight: '800', letterSpacing: -1, color: colors.text },
  copy: { fontSize: 15, lineHeight: 22, color: colors.textSoft },
  label: { marginBottom: 8, fontSize: 13, fontWeight: '600', color: colors.text },
  input: { height: 50, paddingHorizontal: 14, borderWidth: 1, borderColor: colors.line, borderRadius: 14, backgroundColor: colors.surface, fontSize: 16, color: colors.text },
  button: { height: 54, marginTop: 16, alignItems: 'center', justifyContent: 'center', borderRadius: 16, backgroundColor: colors.lime },
  buttonText: { fontSize: 17, fontWeight: '700', color: colors.text },
  error: { marginTop: 12, fontSize: 14, color: colors.error },
  notice: { marginTop: 12, fontSize: 14, lineHeight: 20, color: colors.brandText },
  link: { marginTop: 18, textAlign: 'center', fontSize: 14, fontWeight: '700', color: colors.brandText },
});
