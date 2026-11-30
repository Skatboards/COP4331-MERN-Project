import { useCallback } from 'react';
import { View, Text, Pressable, ScrollView, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Link, router, useFocusEffect } from 'expo-router';
import { useAuth } from '../auth/AuthProvider';
import { colors } from '../constants/sweeple';
import { usePreferences } from '../preferences/PreferencesProvider';

function PreferenceToggle({ label, copy, enabled, onChange }: {
    label: string;
    copy: string;
    enabled: boolean;
    onChange: (enabled: boolean) => void;
}) {
    return (
        <View style={styles.preferenceRow}>
            <View style={styles.preferenceCopy}>
                <Text style={styles.preferenceLabel}>{label}</Text>
                <Text style={styles.preferenceDescription}>{copy}</Text>
            </View>
            <Pressable
                accessibilityRole="switch"
                accessibilityLabel={label}
                accessibilityState={{ checked: enabled }}
                onPress={() => onChange(!enabled)}
                style={[styles.toggle, enabled && styles.toggleOn]}
            >
                <View style={[styles.toggleKnob, enabled && styles.toggleKnobOn]} />
            </Pressable>
        </View>
    );
}

export default function SettingsScreen(){
    const { user, logout, refreshUser, sessionError } = useAuth();
    const { soundEnabled, highContrast, setSoundEnabled, setHighContrast } = usePreferences();

    useFocusEffect(useCallback(() => {
        void refreshUser();
    }, [refreshUser]));

    return(
        <SafeAreaView style={styles.screen}>
            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
                <Pressable onPress={()=> router.back()} style={styles.back}>
                    <Text style={styles.backText}>← Back</Text>
                </Pressable>

                <Text style={styles.title}>Settings</Text>

                <View style={styles.card}>
                    <Text style={styles.cardTitle}>Preferences</Text>
                    <PreferenceToggle
                        label="Sound effects"
                        copy="Play a sound when you reveal a tile."
                        enabled={soundEnabled}
                        onChange={setSoundEnabled}
                    />
                    <PreferenceToggle
                        label="High contrast"
                        copy="Increase contrast on board tiles and text."
                        enabled={highContrast}
                        onChange={setHighContrast}
                    />
                </View>

                <View style={styles.card}>
                    <Text style= {styles.cardTitle}>Account</Text>

                    {sessionError ? <Text style={styles.error}>{sessionError}</Text> : null}

                    {user ? (
                        <>
                        <View style={styles.row}>
                            <Text style={styles.rowLabel}>Username</Text>
                            <Text style={styles.rowValue}>{user.username}</Text>
                        </View>
                        <View style = {styles.row}>
                            <Text style = {styles.rowLabel}>Email</Text>
                            <Text style={styles.rowValue} numberOfLines={1}>{user.email}</Text>
                        </View>

                        <View style={styles.stats}>
                            <View style={styles.stat}>
                                <Text style={styles.statValue}>{user.boardsCompleted}</Text>
                                <Text style={styles.statLabel}>Boards completed</Text>
                            </View>
                            <View style={styles.stat}>
                                <Text style={styles.statValue}>{user.totalClicks}</Text>
                                <Text style={styles.statLabel}>Total clicks</Text>
                            </View>
                            <View style = {styles.stat}>
                                <Text style={styles.statValue}>{user.efficiency}%</Text>
                                <Text style={styles.statLabel}>Efficiency</Text>
                            </View>
                            </View>

                            <Pressable style={styles.signOut} onPress={logout}>
                                <Text style={styles.signOutText}>Sign out</Text>
                            </Pressable>

                        </>
                    ): (
                        <View style={styles.row}>
                            <Text style={styles.rowLabel}>Sign in to view your profile.</Text>
                            <Link href="/sign-in" style={styles.link}>Sign in</Link>
                        </View>
                    )}
                </View>
            </ScrollView>
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.page },
  content: { paddingHorizontal: 24, paddingBottom: 40 },
  back: { alignSelf: 'flex-start', paddingVertical: 8, marginTop: 8 },
  backText: { fontSize: 15, fontWeight: '600', color: colors.brandText },
  title: { fontSize: 28, fontWeight: '800', letterSpacing: -1, color: colors.text, marginTop: 16, marginBottom: 20 },
  card: {
    marginBottom: 16,
    padding: 18,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 16,
    backgroundColor: colors.surface,
    gap: 12,
  },
  cardTitle: { fontSize: 18, fontWeight: '800', color: colors.text },
  preferenceRow: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 8 },
  preferenceCopy: { flex: 1, gap: 2 },
  preferenceLabel: { fontSize: 14, fontWeight: '700', color: colors.text },
  preferenceDescription: { fontSize: 12, lineHeight: 17, color: colors.textSoft },
  toggle: { width: 48, height: 28, padding: 3, justifyContent: 'center', borderRadius: 14, backgroundColor: colors.line },
  toggleOn: { backgroundColor: colors.brand },
  toggleKnob: { width: 22, height: 22, borderRadius: 11, backgroundColor: colors.surface },
  toggleKnobOn: { alignSelf: 'flex-end' },
  error: { fontSize: 13, color: colors.error },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 6,
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
  },
  rowLabel: { fontSize: 14, color: colors.textSoft, flexShrink: 1 },
  rowValue: { fontSize: 14, fontWeight: '700', color: colors.text, flexShrink: 1 },
  link: { fontSize: 14, fontWeight: '700', color: colors.brandText, padding: 4 },
  stats: { flexDirection: 'row', gap: 8, marginTop: 4 },
  stat: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: colors.surfaceTint,
    gap: 2,
  },
  statValue: { fontSize: 20, fontWeight: '800', color: colors.text, fontVariant: ['tabular-nums'] },
  statLabel: { fontSize: 11, color: colors.muted, textAlign: 'center' },
  signOut: {
    height: 50,
    marginTop: 4,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.line,
    alignItems: 'center',
    justifyContent: 'center',
  },
  signOutText: { fontSize: 15, fontWeight: '700', color: colors.error },
});
