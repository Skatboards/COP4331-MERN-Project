import { ActivityIndicator, Share, View, Text, ScrollView, StyleSheet, Pressable } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors, SITE_URL } from '../constants/sweeple';
import { Link } from 'expo-router';
import { useAuth } from '../auth/AuthProvider';
import { useMemo, useEffect, useState } from 'react';
import { boardDifficulty } from '../game/difficulty';
import DifficultyBadge from '../components/DifficultyBadge';
import BoardPreview from '../components/BoardPreview';
import { getBoard } from '../api/boards';
import { ApiError } from '../api/client';
import Ionicons from '@expo/vector-icons/Ionicons';
import { ExternalLink } from '../components/external-link';
import Leaderboard from '@/components/Leaderboard';
import Dashboard from '../components/Dashboard';
import { useTodayBoard } from '../hooks/useTodayBoard';

const rules = [
    { title: 'Starting', copy: "The board automatically reveals today's starting area."},
    { title: 'Progressing', copy: 'Each number shows how many of the 8 surrounding tiles contain mines.'},
    { title: 'Switching modes', copy: 'Use the mode button to switch between Dig and Flag. In Dig mode, tapping a tile reveals it. In Flag mode, tapping a tile marks it as a mine.'},
    { title: 'Chording', copy: 'In Dig mode, tap a number to reveal its neighbors when the flags around it match the number'},
    { title: 'Winning', copy: 'Reveal every safe tile to win.'},  
];


const perks = [
  { icon: 'flame-outline', title: 'Build a streak', copy: 'Clear a board every day and watch your streak grow. Miss one and you can still catch up from the archive.' },
  { icon: 'stats-chart-outline', title: 'Track your efficiency', copy: 'See your win rate, best score and where you rank against every other sweeper.' },
  { icon: 'shuffle-outline', title: 'Play past boards', copy: 'Pull up any day since launch, or try a random one.' },
] as const;

export default function LandingScreen() {
    const {user} = useAuth();
    const { today, error: boardError, retry: retryBoard } = useTodayBoard();
    const details = useMemo(() => today ? boardDifficulty(today.board) : null, [today]);
    const difficulty = details?.difficulty ?? 'Easy';
    const minClicks = details?.minClicks ?? 0;
    const [solvedBy, setSolvedBy] = useState<number | null>(null);

    useEffect(() => {
    if (!today) return;
    let active = true;
    getBoard(today.seed)
        .then(({ board }) => {
        if (active) setSolvedBy(board.totalCompletions);
        })
        .catch((error: unknown) => {
        if (!active) return;
        // 404 = nobody has finished today's board yet; anything else = unknown
        setSolvedBy(error instanceof ApiError && error.status === 404 ? 0 : null);
        });
    return () => {
        active = false;
    };
    }, [today]);
    const todayLabel = today
      ? new Date(`${today.date}T00:00:00Z`).toLocaleDateString('en-US', {
          weekday: 'long', month: 'long', day: 'numeric', timeZone: 'UTC',
        })
      : 'Today';
    async function shareToday() {
        if (!details) return;
        try {
            await Share.share({
            message: `Sweeple · ${todayLabel} (${difficulty})\nOne Minesweeper board a day, the same for everyone. Can you clear it?\n${SITE_URL}/play`,
            });
        } catch {
            // The share sheet couldn't open; nothing else to do
        }
        }

    // Signed in: show the dashboard instead of the landing page
    if (user) return <Dashboard />;
    return (
        <SafeAreaView style={styles.screen}>
            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
                <View style={styles.header}>
                    <Text style={styles.wordmark}>
                        sweeple<Text style={{ color: colors.brand }}>.</Text>
                    </Text>
                </View>

                <View style={styles.hero}>
                    <Text style={styles.eyebrow}>DAILY MINESWEEPER · {todayLabel.toUpperCase()}</Text>
                    <Text style={styles.headline}>One board a day.{'\n'}The same board for everyone.</Text>
                    <Text style={styles.lede}>{`Clear today's 16 × 16 field in as few taps as you can, then see how you stack up.`}</Text>
                    {details ? <DifficultyBadge difficulty={difficulty} minClicks={minClicks} /> : null}
                    {boardError ? (
                        <View style={styles.boardError}>
                            <Text style={styles.errorText}>{boardError}</Text>
                            <Pressable onPress={retryBoard}><Text style={styles.retryText}>Try again</Text></Pressable>
                        </View>
                    ) : null}
                    <Text style={styles.solvedBy}>
                        Solved by{' '}
                        <Text style={styles.solvedByCount}>{solvedBy === null ? '–' : solvedBy.toLocaleString('en-US')}</Text>
                        {' '}{solvedBy === 1 ? 'player' : 'players'} today.
                        </Text>
                        <View style={styles.ctaRow}>
                            <Link href="/play" asChild>
                                <Pressable style={styles.primaryButton}>
                                <Text style={styles.primaryButtonText}>{`Play today's puzzle →`}</Text>
                                </Pressable>
                            </Link>
                            <Pressable style={styles.secondaryButton} onPress={shareToday}>
                                <Ionicons name="share-outline" size={16} color={colors.text} />
                                <Text style={styles.secondaryButtonText}>Share</Text>
                            </Pressable>
                            </View>
                    {today ? (
                        <Link href="/play" asChild>
                            <Pressable style={styles.previewLink}>
                                <BoardPreview board={today.board}/>
                            </Pressable>
                        </Link>
                    ) : !boardError ? <ActivityIndicator color={colors.brand} /> : null}
                    </View>
                <View style={styles.signInRow}>
                    <Link href="/sign-in" style={styles.signIn}>Sign in</Link>
                    </View>
                <View style = {styles.navRow}>
                    <Link href="/archive" style = {styles.navLink}>Archive</Link>
                    <Link href="/random" style = {styles.navLink}>Random</Link>
                    <Link href="/settings" style = {styles.navLink}>Settings</Link>
                </View>
                {user ? null : (
                    <View style={styles.perks}>
                        {perks.map((perk) => (
                        <View key={perk.title} style={styles.perkCard}>
                            <View style={styles.perkIcon}>
                            <Ionicons name={perk.icon} size={20} color={colors.brandText} />
                            </View>
                            <Text style={styles.perkTitle}>{perk.title}</Text>
                            <Text style={styles.perkCopy}>{perk.copy}</Text>
                        </View>
                        ))}
                    </View>
                    )}
                <View style = {styles.rules}>
                    <Text style = {styles.rulesTitle}>How to play</Text>
                    {rules.map((rule, index) => (
                        <View key={rule.title} style={styles.ruleCard}>
                            <Text style = {styles.ruleNumber}>{String(index + 1).padStart(2,'0')}</Text>
                            <Text style = {styles.ruleTitle}>{rule.title}</Text>
                            <Text style = {styles.ruleCopy}>{rule.copy}</Text>
                        </View>
                    ))}
                    <ExternalLink href="https://minesweeper.online/help/gameplay" style={styles.helpLink}>
                        More detailed Minesweeper help ↗
                        </ExternalLink>
                </View>
                <Leaderboard tabs />
            </ScrollView>
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    screen: { flex: 1, backgroundColor: colors.page },
    content: { paddingHorizontal: 24, paddingBottom: 40 },
    wordmark: { fontSize: 36, fontWeight: '800', letterSpacing: -1.8, color: colors.text },
    tagline: { fontSize: 15, color: colors.textSoft, textAlign: 'center' },
    card: {
        alignItems: 'center', gap: 14, paddingTop: 18, paddingBottom: 14,
        borderWidth: 1, borderColor: colors.line, borderRadius: 18, backgroundColor: colors.surface,
    },
    previewTile: {
        width: 42, height: 42, borderRadius: 6,
        borderWidth: 1, borderColor: colors.cellBorder,
        borderBottomWidth: 4, borderBottomColor: colors.cellShadow,
        backgroundColor: colors.cell,
    },
    cardLabel: { fontSize: 14, fontWeight: '700', color: colors.text },
    rules: { marginTop: 28, paddingTop: 24, borderTopWidth: 1, borderTopColor: colors.line, gap: 10},
    rulesTitle: {fontSize: 23, fontWeight: '800', letterSpacing: -0.6, color: colors.text, marginBottom: 4},
    ruleCard: { padding: 16, borderWidth: 1, borderColor: colors.line, borderRadius: 13, backgroundColor: colors.surface, gap: 4},
    ruleNumber: { fontSize: 11, fontWeight: '800', letterSpacing: 1, color: colors.brand},
    ruleTitle: { fontSize: 15, fontWeight: '700', color: colors.text},
    ruleCopy: { fontSize: 13, lineHeight: 19, color: colors.muted},
    signedIn: {alignSelf: 'center', marginTop: 12, padding: 8, fontSize: 14, color: colors.textSoft},
    signedInName: { fontWeight: '700', color: colors.brandText },
    navRow: { flexDirection: 'row', justifyContent: 'center', gap: 24, marginTop: 4 },
    navLink: { padding: 8, fontSize: 14, fontWeight: '700', color: colors.text },
    signInRow: { alignItems: 'center', marginTop: 12 },
    signIn: {
        padding: 8,
        fontSize: 14,
        fontWeight: '700',
        color: colors.textSoft,
    },
    header: { alignItems: 'center', marginTop: 32, marginBottom: 20 },
    hero: {
    gap: 12,
    padding: 20,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 18,
    backgroundColor: colors.surface,
  },
  eyebrow: { fontSize: 10, fontWeight: '700', letterSpacing: 1.35, color: colors.muted },
  headline: { fontSize: 28, lineHeight: 32, fontWeight: '800', letterSpacing: -1, color: colors.text },
  lede: { fontSize: 14, lineHeight: 21, color: colors.textSoft },
  previewLink: { alignSelf: 'stretch', alignItems: 'center', marginTop: 8 },
  solvedBy: { fontSize: 12, color: colors.textSoft },
  solvedByCount: { fontSize: 14, fontWeight: '700', color: colors.text, fontVariant: ['tabular-nums'] },
  ctaRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 4 },
  primaryButton: {
    minHeight: 44,
    paddingHorizontal: 16,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primary,
  },
  primaryButtonText: { fontSize: 14, fontWeight: '700', color: colors.onPrimary },
  secondaryButton: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 14,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 10,
    backgroundColor: colors.surface,
  },
  secondaryButtonText: { fontSize: 14, fontWeight: '700', color: colors.text },
  perks: { marginTop: 20, gap: 12 },
  perkCard: {
    gap: 8,
    padding: 18,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 14,
    backgroundColor: colors.surface,
  },
  perkIcon: {
    width: 38,
    height: 38,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.brandSoft,
  },
  perkTitle: { fontSize: 15, fontWeight: '700', letterSpacing: -0.3, color: colors.text },
  perkCopy: { fontSize: 13, lineHeight: 19, color: colors.textSoft },
    helpLink: {
    alignSelf: 'flex-end',
    marginTop: 4,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 9,
    overflow: 'hidden',
    fontSize: 12,
    fontWeight: '600',
    color: colors.brand,
  },
  boardError: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  errorText: { flex: 1, fontSize: 12, color: colors.error },
  retryText: { fontSize: 13, fontWeight: '700', color: colors.brandText },
});
