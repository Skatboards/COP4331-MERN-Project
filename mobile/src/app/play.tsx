import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  AppState,
  Pressable,
  Share,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useLocalSearchParams } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { colors, SITE_URL } from '../constants/sweeple';
import Cell from '../components/minesweeper/Cell';
import Leaderboard from '../components/Leaderboard';
import { useAuth } from '../auth/AuthProvider';
import {
  getBoardLayout,
  getGameProgress,
  getTodayBoard,
  saveGameProgress,
  submitAttempt,
  type LoadedBoard,
} from '../api/boards';
import type { FinishedGame, PlayedGame, PlayMode } from '../api/types';
import { efficiency, parClicks } from '../game/minesweeper';
import {
  chordCell,
  newGame,
  parseSavedGame,
  revealCell,
  toggleFlag,
  type GameState,
} from '../game/state';
import { formatDate, seedDate } from '../game/dates';
import { useAudioPlayer } from 'expo-audio';
import { boardDifficulty } from '../game/difficulty';
import { getMyAttempts } from '../api/users';
import { buildShareText, shareUrl } from '../game/share';
import { usePreferences } from '../preferences/PreferencesProvider';
import { REVEAL_SOUND } from '../game/revealSound';
import { captureElapsed, elapsedAt } from '../game/timing';

const GAP = 1;
const SCREEN_PAD = 12;
const FRAME_EDGE = 2 * (8 + 1);
const BOARD_EDGE = 2 * (4 + 1);
const MAX_ZOOM = 3;

function clamp(value: number, min: number, max: number) {
  'worklet';
  return Math.min(Math.max(value, min), max);
}

function formatDuration(milliseconds: number) {
  const total = Math.floor(milliseconds / 1000);
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const seconds = String(total % 60).padStart(2, '0');
  return hours > 0
    ? `${hours}:${String(minutes).padStart(2, '0')}:${seconds}`
    : `${minutes}:${seconds}`;
}

async function loadRequestedBoard(
  seed: string | undefined,
  requestedMode: string | undefined,
): Promise<{ loaded: LoadedBoard; mode: PlayMode }> {
  if (!requestedMode || requestedMode === 'daily') {
    return { loaded: await getTodayBoard(), mode: 'daily' as const };
  }

  if (requestedMode !== 'archive' && requestedMode !== 'random') {
    throw new Error('Invalid play mode.');
  }
  if (!seed || !seedDate(seed)) {
    throw new Error(`A board seed is required for ${requestedMode} mode.`);
  }

  return { loaded: await getBoardLayout(seed), mode: requestedMode };
}

type BoardLoadResult = {
  requestKey: string;
  result: { loaded: LoadedBoard; mode: PlayMode } | null;
  error: string;
};

export default function PlayScreen() {
  const params = useLocalSearchParams<{ seed?: string; mode?: string }>();
  const requestedSeed = Array.isArray(params.seed) ? params.seed[0] : params.seed;
  const requestedMode = Array.isArray(params.mode) ? params.mode[0] : params.mode;
  const [reload, setReload] = useState(0);
  const requestKey = [requestedMode ?? 'daily', requestedSeed ?? '', reload].join(':');
  const [loadResult, setLoadResult] = useState<BoardLoadResult | null>(null);

  useEffect(() => {
    let active = true;
    loadRequestedBoard(requestedSeed, requestedMode)
      .then((result) => {
        if (active) setLoadResult({ requestKey, result, error: '' });
      })
      .catch((requestError: unknown) => {
        if (!active) return;
        setLoadResult({
          requestKey,
          result: null,
          error: requestError instanceof Error ? requestError.message : 'Could not load this board.',
        });
      });
    return () => {
      active = false;
    };
  }, [requestedSeed, requestedMode, requestKey]);

  const currentLoad = loadResult?.requestKey === requestKey ? loadResult : null;
  const loaded = currentLoad?.result ?? null;
  const error = currentLoad?.error ?? '';

  if (!loaded) {
    return (
      <SafeAreaView style={[styles.screen, styles.center]}>
        {error ? (
          <View style={styles.loadError}>
            <Text style={styles.errorText}>{error}</Text>
            <Pressable style={styles.retryButton} onPress={() => setReload((value) => value + 1)}>
              <Text style={styles.retryText}>Try again</Text>
            </Pressable>
            <Pressable onPress={() => router.back()}><Text style={styles.backText}>Back</Text></Pressable>
          </View>
        ) : <ActivityIndicator color={colors.brand} />}
      </SafeAreaView>
    );
  }

  return <PlayableBoard key={loaded.loaded.seed} loaded={loaded.loaded} mode={loaded.mode} />;
}

type SyncIssue =
  | { kind: 'load'; message: string }
  | { kind: 'progress'; message: string; game: GameState; completionPercentage: number }
  | { kind: 'attempt'; message: string; game: GameState };

function percentCleared(value: GameState, safeCells: number) {
  if (safeCells <= 0) return 100;
  return Math.floor((new Set(value.revealed).size / safeCells) * 100);
}

function finishedPayload(value: GameState, safeCells: number, par: number, mode: PlayMode): FinishedGame {
  const status = value.status === 'won' ? 'won' : 'lost';
  return {
    clicks: value.clicks,
    status,
    efficiency: status === 'won' ? efficiency(par, value.clicks) : 0,
    completionPercentage: percentCleared(value, safeCells),
    timeMs: Math.round(value.elapsedMs ?? 0),
    mode,
    finalState: {
      revealed: value.revealed,
      flags: value.flags,
      explodedAt: value.explodedAt,
    },
  };
}

function PlayableBoard({ loaded, mode }: { loaded: LoadedBoard; mode: PlayMode }) {
  const { seed, date, board } = loaded;
  const storageKey = `sweeple.game.${seed}`;
  const { width } = useWindowDimensions();
  const room = width - 2 * SCREEN_PAD - FRAME_EDGE - BOARD_EDGE - (board.cols - 1) * GAP;
  const tile = Math.max(18, Math.min(32, Math.floor(room / board.cols)));
  const viewWidth = board.cols * tile + (board.cols - 1) * GAP;
  const viewHeight = board.rows * tile + (board.rows - 1) * GAP;
  const [game, setGame] = useState<GameState>(() => newGame(board, seed));
  const gameRef = useRef(game);
  const [flagMode, setFlagMode] = useState(false);
  const [recorded, setRecorded] = useState(0);
  const [playedResult, setPlayedResult] = useState<PlayedGame | null>(null);
  const [syncIssue, setSyncIssue] = useState<SyncIssue | null>(null);
  const [loadReload, setLoadReload] = useState(0);
  const [clock, setClock] = useState(0);
  const [runStartedAt, setRunStartedAt] = useState<number | null>(null);
  const [restoredFor, setRestoredFor] = useState<string | null>(null);
  const [shareError, setShareError] = useState('');
  const { token, loading: authLoading } = useAuth();
  const { soundEnabled, highContrast } = usePreferences();
  const revealPlayer = useAudioPlayer(REVEAL_SOUND);
  const savedMilestone = useRef(0);
  const runStart = useRef<number | null>(null);
  const submitted = useRef(false);
  const setRunStart = useCallback((startedAt: number | null) => {
    runStart.current = startedAt;
    setRunStartedAt(startedAt);
    if (startedAt !== null) setClock(startedAt);
  }, []);
  const safeCells = board.rows * board.cols - board.mineCount;
  const par = useMemo(() => parClicks(board), [board]);
  const difficulty = useMemo(() => boardDifficulty(board).difficulty, [board]);
  const revealed = useMemo(() => new Set(game.revealed), [game.revealed]);
  const flags = useMemo(() => new Set(game.flags), [game.flags]);
  const finished = game.status !== 'playing';
  const won = game.status === 'won';
  const score = won ? playedResult?.efficiency ?? efficiency(par, game.clicks) : 0;
  const isPast = mode !== 'daily';
  const isArchive = mode === 'archive';
  const isRandom = mode === 'random';
  const minesLeft = board.mineCount - game.flags.length;
  const restoreKey = `${storageKey}:${token ?? 'anonymous'}:${loadReload}`;
  const ready = !authLoading && restoredFor === restoreKey;

  const scale = useSharedValue(1);
  const x = useSharedValue(0);
  const y = useSharedValue(0);
  const pinchStart = useSharedValue({ scale: 1, x: 0, y: 0, focalX: 0, focalY: 0 });
  const panStart = useSharedValue({ x: 0, y: 0 });

  const recordAttempt = useCallback(async (value: GameState) => {
    if (!token) return;
    try {
      await submitAttempt(token, seed, finishedPayload(value, safeCells, par, mode));
      submitted.current = true;
      setSyncIssue(null);
      setRecorded((count) => count + 1);
    } catch (requestError) {
      setSyncIssue({
        kind: 'attempt',
        game: value,
        message: requestError instanceof Error ? requestError.message : 'Could not save your finished game.',
      });
    }
  }, [mode, par, safeCells, seed, token]);

  async function saveProgress(value: GameState, completionPercentage: number) {
    if (!token) return;
    try {
      await saveGameProgress(token, seed, value, completionPercentage);
      setSyncIssue(null);
    } catch (requestError) {
      setSyncIssue({
        kind: 'progress',
        game: value,
        completionPercentage,
        message: requestError instanceof Error ? requestError.message : 'Could not sync your progress.',
      });
    }
  }

  useEffect(() => {
    gameRef.current = game;
  }, [game]);

  useEffect(() => {
    if (authLoading) return;
    let active = true;

    async function restore() {
      const raw = await AsyncStorage.getItem(storageKey).catch(() => null);
      if (!active) return;
      setSyncIssue(null);
      setPlayedResult(null);
      submitted.current = false;
      savedMilestone.current = 0;
      setRunStart(null);
      const local = parseSavedGame(raw, seed, board.rows * board.cols);
      if (!token) {
        const restored = local ?? newGame(board, seed);
        setGame(restored);
        if (restored.status === 'playing' && restored.clicks > 0) setRunStart(Date.now());
        return;
      }

      try {
        const { game: serverGame, played } = await getGameProgress(token, seed);
        if (!active) return;
        if (played) {
          setPlayedResult(played);
          const final = played.finalState;
          setGame({
            seed,
            revealed: final?.revealed ?? Array.from({ length: board.rows * board.cols }, (_, index) => index)
              .filter((index) => !board.isMine[index]),
            flags: final?.flags ?? [],
            clicks: played.clicks,
            status: played.status,
            explodedAt: final?.explodedAt ?? null,
            elapsedMs: played.timeMs ?? undefined,
          });
          submitted.current = true;
          return;
        }

        const fromServer = parseSavedGame(
          serverGame ? JSON.stringify(serverGame) : null,
          seed,
          board.rows * board.cols,
        );
        const restored = fromServer ?? local ?? newGame(board, seed);
        setGame(restored);
        savedMilestone.current = fromServer ? Math.floor(percentCleared(fromServer, safeCells) / 10) * 10 : 0;
        if (restored.status === 'playing' && restored.clicks > 0) setRunStart(Date.now());
        if (!fromServer && restored.status !== 'playing' && restored.clicks > 0) {
          void recordAttempt(restored);
        }
      } catch (requestError) {
        if (!active) return;
        const restored = local ?? newGame(board, seed);
        setGame(restored);
        if (restored.status === 'playing' && restored.clicks > 0) setRunStart(Date.now());
        setSyncIssue({
          kind: 'load',
          message: requestError instanceof Error ? requestError.message : 'Could not load your saved game.',
        });
      }
    }

    restore().finally(() => {
      if (active) setRestoredFor(restoreKey);
    });
    return () => {
      active = false;
    };
  }, [authLoading, token, seed, storageKey, board, restoreKey, safeCells, recordAttempt, setRunStart]);

  useEffect(() => {
    if (!ready) return;
    AsyncStorage.setItem(storageKey, JSON.stringify(game)).catch(() => undefined);
  }, [game, ready, storageKey]);

  useEffect(() => {
    if (!ready || game.status !== 'playing' || game.clicks === 0) return;
    const timer = setInterval(() => setClock(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [ready, game.status, game.clicks]);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (nextState) => {
      const current = gameRef.current;
      if (nextState !== 'active') {
        if (runStart.current === null) return;
        const elapsedMs = elapsedAt(current.elapsedMs, runStart.current, Date.now());
        setRunStart(null);
        setGame({ ...current, elapsedMs: Math.round(elapsedMs) });
      } else if (current.status === 'playing' && current.clicks > 0 && runStart.current === null) {
        setRunStart(Date.now());
      }
    });
    return () => subscription.remove();
  }, [setRunStart]);

  function update(moved: GameState, at: number) {
    if (moved === game) return;
    const timed = captureElapsed(game, moved, runStart.current, at);
    setRunStart(timed.runStartedAt);
    const next = timed.game;
    setGame(next);
    if (!token) return;

    if (next.status !== 'playing') {
      if (!submitted.current) void recordAttempt(next);
      return;
    }

    const milestone = Math.floor(percentCleared(next, safeCells) / 10) * 10;
    if (milestone > savedMilestone.current) {
      savedMilestone.current = milestone;
      void saveProgress(next, percentCleared(next, safeCells));
    }
  }

  function retrySync() {
    if (!syncIssue) return;
    if (syncIssue.kind === 'load') {
      setLoadReload((value) => value + 1);
    } else if (syncIssue.kind === 'attempt') {
      void recordAttempt(syncIssue.game);
    } else {
      void saveProgress(syncIssue.game, syncIssue.completionPercentage);
    }
  }

  function onCellPress(index: number) {
    const at = Date.now();
    if (revealed.has(index)) update(chordCell(board, game, index), at);
    else if (flagMode) update(toggleFlag(game, index), at);
    else {
      const next = revealCell(board, game, index);
      update(next, at);
      if (soundEnabled && next !== game && next.clicks > game.clicks && next.status !== 'lost') {
        revealPlayer.pause();
        void revealPlayer.seekTo(0).then(() => revealPlayer.play()).catch(() => undefined);
      }
    }
  }

  function onCellLongPress(index: number) {
    if (!revealed.has(index)) update(toggleFlag(game, index), Date.now());
  }

  function resetForTesting() {
    AsyncStorage.removeItem(storageKey).catch(() => undefined);
    setRunStart(null);
    submitted.current = false;
    savedMilestone.current = 0;
    setSyncIssue(null);
    setPlayedResult(null);
    setGame(newGame(board, seed));
  }

  async function shareResult() {
    setShareError('');
    let streak: number | null = null;
    if (token) {
      try {
        streak = (await getMyAttempts(token, { limit: 1 })).stats.currentStreak;
      } catch {
        // Sharing still works when the optional streak lookup fails.
      }
    }
    const status = game.status === 'won' ? 'won' : 'lost';
    const message = buildShareText({
      dateLabel: formatDate(date, 'long'),
      status,
      completion: playedResult?.completionPercentage ?? percentCleared(game, safeCells),
      clicks: game.clicks,
      timeMs: playedResult?.timeMs ?? game.elapsedMs ?? 0,
      efficiency: status === 'won' ? score : 0,
      streak,
      difficulty,
      url: shareUrl(seed, SITE_URL),
    });
    try {
      await Share.share({ message, title: 'Share your Sweeple result' });
    } catch (requestError) {
      setShareError(requestError instanceof Error ? requestError.message : 'Could not open sharing. Try again.');
    }
  }

  const pinch = Gesture.Pinch()
    .onStart((event) => {
      pinchStart.value = {
        scale: scale.value,
        x: x.value,
        y: y.value,
        focalX: event.focalX - viewWidth / 2,
        focalY: event.focalY - viewHeight / 2,
      };
    })
    .onUpdate((event) => {
      const start = pinchStart.value;
      const nextScale = clamp(start.scale * event.scale, 1, MAX_ZOOM);
      const ratio = nextScale / start.scale;
      const maxX = ((nextScale - 1) * viewWidth) / 2;
      const maxY = ((nextScale - 1) * viewHeight) / 2;
      scale.value = nextScale;
      x.value = clamp(event.focalX - viewWidth / 2 - ratio * (start.focalX - start.x), -maxX, maxX);
      y.value = clamp(event.focalY - viewHeight / 2 - ratio * (start.focalY - start.y), -maxY, maxY);
    })
    .onEnd(() => {
      if (scale.value < 1.1) {
        scale.value = withTiming(1);
        x.value = withTiming(0);
        y.value = withTiming(0);
      }
    });

  const pan = Gesture.Pan()
    .maxPointers(1)
    .onStart(() => {
      panStart.value = { x: x.value, y: y.value };
    })
    .onUpdate((event) => {
      const maxX = ((scale.value - 1) * viewWidth) / 2;
      const maxY = ((scale.value - 1) * viewHeight) / 2;
      x.value = clamp(panStart.value.x + event.translationX, -maxX, maxX);
      y.value = clamp(panStart.value.y + event.translationY, -maxY, maxY);
    });

  const zoomGesture = Gesture.Simultaneous(pinch, pan);
  const zoomStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: x.value }, { translateY: y.value }, { scale: scale.value }],
  }));
  const elapsed = game.status === 'playing' && runStartedAt !== null
    ? elapsedAt(game.elapsedMs, runStartedAt, clock)
    : game.elapsedMs ?? 0;

  if (!ready) {
    return (
      <SafeAreaView style={[styles.screen, styles.center]}>
        <ActivityIndicator color={colors.brand} />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.screen}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
        <Pressable onPress={() => router.back()} style={styles.back}>
          <Text style={styles.backText}>Back</Text>
        </Pressable>

        <View style={styles.topline}>
          <View>
            <Text style={styles.title}>{isArchive ? 'Archive board' : isRandom ? 'Random board' : "Today's board"}</Text>
            <Text style={styles.date}>{formatDate(date, isPast ? 'weekdayLong' : 'short')}</Text>
          </View>
        </View>

        {syncIssue ? (
          <View style={styles.syncError}>
            <Text style={styles.errorText}>{syncIssue.message}</Text>
            <Pressable onPress={retrySync}><Text style={styles.retryText}>Try again</Text></Pressable>
          </View>
        ) : null}

        <View style={styles.frame}>
          <View style={styles.scoreboard}>
            <Text style={styles.counter}>Flags {String(minesLeft).padStart(3, '0')}</Text>
            <Text style={styles.counter}>{String(game.clicks).padStart(3, '0')} clicks</Text>
            <Text style={styles.counter}>{formatDuration(elapsed)}</Text>
          </View>
          <View style={styles.board}>
            <GestureDetector gesture={zoomGesture}>
              <View style={[styles.viewport, { width: viewWidth, height: viewHeight }]}>
                <Animated.View style={[styles.grid, { width: viewWidth }, zoomStyle]}>
                  {board.isMine.map((isMine, index) => (
                    <Cell
                      key={index}
                      size={tile}
                      revealed={revealed.has(index)}
                      adjacent={board.adjacent[index]}
                      index={index}
                      onPress={onCellPress}
                      flagged={flags.has(index)}
                      onLongPress={onCellLongPress}
                      showMine={finished && isMine && !revealed.has(index)}
                      exploded={game.explodedAt === index}
                      wrongFlag={finished && flags.has(index) && !isMine}
                      won={won}
                      disabled={finished}
                      highContrast={highContrast}
                    />
                  ))}
                </Animated.View>
              </View>
            </GestureDetector>
          </View>
        </View>

        {finished ? (
          <View style={styles.result}>
            <Text style={styles.resultTitle}>{won ? 'Board cleared!' : 'Boom.'}</Text>
            <Text style={styles.resultCopy}>
              {won
                ? `${game.clicks} clicks - ${score}% efficiency - ${formatDuration(elapsed)}`
                : `${playedResult?.completionPercentage ?? percentCleared(game, safeCells)}% cleared after ${game.clicks} clicks.`}
            </Text>
            {shareError ? <Text style={styles.shareError}>{shareError}</Text> : null}
            <Pressable style={styles.shareButton} onPress={shareResult}>
              <Text style={styles.shareButtonText}>Share result</Text>
            </Pressable>
          </View>
        ) : (
          <Pressable
            style={[styles.modeButton, flagMode && styles.modeButtonOn]}
            onPress={() => setFlagMode(!flagMode)}
          >
            <Text style={styles.modeText}>{flagMode ? 'Tapping places flags' : 'Tapping reveals tiles'}</Text>
          </Pressable>
        )}

        {isRandom ? (
          <View style={styles.randomBox}>
            <Text style={styles.randomNote}>
              {`Random boards count on that day's leaderboard, but not toward your streak.`}
            </Text>
            <Pressable style={styles.randomButton} onPress={() => router.replace('/random')}>
              <Text style={styles.randomButtonText}>Another random board</Text>
            </Pressable>
          </View>
        ) : null}

        <Leaderboard
          seed={seed}
          title={isPast ? `Leaderboard for ${formatDate(date, 'short')}` : "Today's leaderboard"}
          reloadKey={recorded}
        />

        {__DEV__ ? (
          <Pressable onPress={resetForTesting}>
            <Text style={styles.devReset}>Reset (testing only)</Text>
          </Pressable>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.page, paddingHorizontal: 24 },
  back: { alignSelf: 'flex-start', paddingVertical: 8, marginTop: 8 },
  backText: { fontSize: 15, fontWeight: '600', color: colors.brandText },
  topline: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', marginTop: 16, marginBottom: 20 },
  title: { fontSize: 24, fontWeight: '800', letterSpacing: -0.6, color: colors.text },
  date: { marginTop: 4, fontSize: 13, color: colors.muted },
  content: { paddingHorizontal: SCREEN_PAD, paddingBottom: 40 },
  frame: {
    alignSelf: 'center',
    padding: 8,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 12,
    backgroundColor: colors.surfaceTint,
  },
  board: {
    padding: 4,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 7,
    backgroundColor: colors.surfaceTint,
  },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: GAP },
  scoreboard: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 8,
    paddingHorizontal: 10,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 8,
    backgroundColor: colors.surface,
  },
  counter: {
    fontSize: 13,
    fontWeight: '800',
    color: colors.brand,
    fontVariant: ['tabular-nums'],
  },
  modeButton: {
    height: 50,
    marginTop: 16,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modeButtonOn: { backgroundColor: colors.lime, borderColor: colors.brand },
  modeText: { fontSize: 15, fontWeight: '700', color: colors.text },
  result: {
    marginTop: 16,
    padding: 16,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.surface,
    alignItems: 'center',
    gap: 4,
  },
  resultTitle: { fontSize: 20, fontWeight: '800', color: colors.text },
  resultCopy: { fontSize: 14, color: colors.textSoft },
  shareError: { marginTop: 6, textAlign: 'center', fontSize: 13, color: colors.error },
  shareButton: { minHeight: 44, marginTop: 10, paddingHorizontal: 18, alignItems: 'center', justifyContent: 'center', borderRadius: 10, backgroundColor: colors.primary },
  shareButtonText: { fontSize: 14, fontWeight: '700', color: colors.onPrimary },
  center: { alignItems: 'center', justifyContent: 'center' },
  loadError: { alignItems: 'center', gap: 14, paddingHorizontal: 24 },
  retryButton: { minHeight: 42, paddingHorizontal: 18, alignItems: 'center', justifyContent: 'center', borderRadius: 10, backgroundColor: colors.primary },
  retryText: { fontSize: 14, fontWeight: '700', color: colors.brandText },
  errorText: { flex: 1, textAlign: 'center', fontSize: 13, color: colors.error },
  syncError: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 14, padding: 12, borderWidth: 1, borderColor: colors.error, borderRadius: 10, backgroundColor: colors.dangerSoft },
  devReset: { textAlign: 'center', marginTop: 20, fontSize: 13, color: colors.muted },
  viewport: { overflow: 'hidden' },
  randomBox: { marginTop: 16, gap: 10 },
  randomNote: { fontSize: 12, lineHeight: 18, color: colors.muted },
  randomButton: {
    height: 50,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  randomButtonText: { fontSize: 15, fontWeight: '700', color: colors.text },
});
