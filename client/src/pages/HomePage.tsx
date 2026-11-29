import { useCallback, useState } from 'react';
import type { LoadedBoard } from '../api/boards';
import { useMinesweeper } from '../hooks/useMinesweeper';
import { useBoardStats } from '../hooks/useBoardStats';
import { useTodayBoard } from '../hooks/useTodayBoard';
import { formatDate } from '../game/dates.ts';
import GameView from '../components/GameView';
import ScoreCard from '../components/ScoreCard';

function DailyBoard({ today }: { today: LoadedBoard }) {
  const { seed, date, board } = today;
  const [recorded, setRecorded] = useState(0);
  const onRecorded = useCallback(() => setRecorded((value) => value + 1), []);
  const game = useMinesweeper(seed, board, { mode: 'daily', onRecorded });
  const stats = useBoardStats(seed, recorded);

  return (
    <>
      <GameView
        game={game}
        eyebrow="DAILY PUZZLE"
        title="Today's board"
        aside={formatDate(date)}
        stats={stats}
        lostMessage="Game over. Come back tomorrow for a new board, or try a random one."
      />
      <ScoreCard seed={seed} title="Today's leaderboard" reloadKey={recorded} />
    </>
  );
}

// Today's board (/play)
export default function HomePage() {
  const { today, error, retry } = useTodayBoard();

  return (
    <main className="home-content play-layout">
      {today ? <DailyBoard key={today.seed} today={today} />
        : error ? (
          <section className="board-card empty-state api-error-state" role="alert">
            <p>{error}</p>
            <button type="button" className="text-button" onClick={retry}>Try again</button>
          </section>
        ) : (
          <section className="board-card">
            <p className="api-state" role="status">Loading today's board…</p>
          </section>
        )}
    </main>
  );
}
