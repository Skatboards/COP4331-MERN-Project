import { useState } from 'react';
import { Pressable, View, Text, StyleSheet, TextInput, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors } from '../constants/sweeple';
import { useAuth } from '../auth/AuthProvider';
import { Link, router } from 'expo-router';
import { ApiError } from '../api/client';

export default function SignInScreen() {
  const [loginName, setLoginName] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [unverifiedLogin, setUnverifiedLogin] = useState('');
  const { login, sessionError } = useAuth();
  async function onSignIn(){
    setError('');
    setLoading(true);
    try {
      await login(loginName, password);
      router.back();
    } catch (e) {
      if (e instanceof ApiError && e.code === 'EMAIL_NOT_VERIFIED') {
        setUnverifiedLogin(loginName.trim());
      }
      setError (e instanceof Error ? e.message : 'something went wrong.');
    } finally {
      setLoading(false);
    }
  } 
  return (
    <SafeAreaView style={styles.screen}>
      <Pressable onPress={() => router.back()} style = {styles.back}>
           <Text style = {styles.backText}>← Back</Text>
         </Pressable>
      <View style = {styles.header}>
        <Text style = {styles.wordmark}>
          {/* sweeple title */}
          sweeple<Text style={{ color: colors.brand}}>.</Text>
        </Text>
      </View>
            
      <View style = {styles.form}>
          <Text style = {styles.label}>Email or username</Text>
          <TextInput
            style = {styles.input}
            placeholder = "you@example.com"
            placeholderTextColor= "#999a92"
            autoCapitalize="none"
            value = {loginName}
            onChangeText = {setLoginName}/>
          <Text style = {styles.label}>Password</Text>
          <TextInput 
          style = {styles.input} 
          secureTextEntry
          value = {password}
          onChangeText = {setPassword}
          />
          {error || sessionError ? <Text style={styles.error}>{error || sessionError}</Text>: null}
          {unverifiedLogin ? (
            <Link
              href={{
                pathname: '/resend-verification',
                params: unverifiedLogin.includes('@') ? { email: unverifiedLogin } : {},
              }}
              style={styles.inlineLink}
            >
              Resend verification email
            </Link>
          ) : null}
          
          <Pressable style = {styles.button}
          disabled={loading}
          onPress = {onSignIn}>
            {loading
              ? <ActivityIndicator color={colors.text} />
              : <Text style={styles.buttonText}>Sign in</Text>}
          </Pressable>
          <Link href="/forgot-password" style={styles.inlineLink}>Forgot password?</Link>
          <Link href="/register" style = {styles.Link}>
            No Account? <Text style={styles.linkStrong}>Create one</Text>
          </Link>
          </View>
    </SafeAreaView>
  );
}



const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.page,
    paddingHorizontal: 24,
  },
  header: {alignItems: 'center', marginTop: 60, marginBottom: 32, gap: 8},
  wordmark: { fontSize: 36, fontWeight: '800', letterSpacing: -1.8, color: colors.text},
  tagline: {fontSize: 15, color: colors.textSoft, textAlign: 'center'},
  form: { gap: 8},
  label: { fontSize: 13, fontWeight: '600', color: colors.text, marginTop: 8},
  input: {
    height: 50, 
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.surface,
    paddingHorizontal: 14, 
    fontSize: 16,
    color: colors.text
  },

  button:{
    height: 54,
    borderRadius: 16,
    backgroundColor: colors.lime,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 16,
  },
  buttonText: {fontSize: 17, fontWeight: '700', color: colors.text},
  error: { color: colors.error, fontSize: 14, marginTop: 8},
  Link: { textAlign: 'center', marginTop: 16, fontSize: 14, color: colors.textSoft},
  inlineLink: { textAlign: 'center', marginTop: 8, fontSize: 14, fontWeight: '700', color: colors.brandText },
  linkStrong: { color: colors.brandText, fontWeight: '700'},
  backText: { fontSize: 15, fontWeight: '600', color: colors.brandText},
  back: {alignSelf: 'flex-start', paddingVertical: 8, marginTop: 8},
});
