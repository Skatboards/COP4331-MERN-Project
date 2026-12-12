import {
  useEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent, type MouseEvent, type PointerEvent,
} from 'react';
import { neighbors, type Board as BoardData } from '../../game/minesweeper.ts';
import type { GameState } from '../../game/state.ts';
import Cell from './Cell.tsx';
import './Minesweeper.css';

interface BoardProps {
  board: BoardData;
  game: GameState;
  flagMode: boolean;
  onReveal: (index: number) => void;
  onFlag: (index: number) => void;
  onChord: (index: number) => void;
}

export default function Board({ board, game, flagMode, onReveal, onFlag, onChord }: BoardProps) {
  const { rows, cols } = board;
  const finished = game.status !== 'playing';
  const won = game.status === 'won';
  const revealed = useMemo(() => new Set(game.revealed), [game.revealed]);
  const flags = useMemo(() => new Set(game.flags), [game.flags]);

  // The number whose neighbours are highlighted while the button is held.
  // With a mouse it follows the cursor across other numbers (drag-chording);
  // `dragOrigin` is the number the press started on.
  const [pressed, setPressed] = useState<number | null>(null);
  const dragOrigin = useRef<number | null>(null);
  const boardRef = useRef<HTMLDivElement>(null);

  const isChordable = (i: number) => !finished && revealed.has(i) && board.adjacent[i] > 0;

  // Index of the board cell at a screen point, or null if there isn't one
  const cellAt = (x: number, y: number) => {
    const el = document.elementFromPoint(x, y)?.closest<HTMLElement>('[data-index]');
    if (!el || !boardRef.current?.contains(el)) return null;
    return Number(el.dataset.index);
  };

  useEffect(() => {
    if (dragOrigin.current === null && pressed === null) return;
    const end = () => {
      dragOrigin.current = null;
      setPressed(null);
    };
    const release = (e: globalThis.PointerEvent) => {
      const origin = dragOrigin.current;
      end();
      // Releasing on the starting number is a normal click: the cell's own
      // onClick chords it. Releasing on a different number chords that one,
      // because the browser sends that click to the board, not the cell.
      if (pressed === null || pressed === origin) return;
      if (cellAt(e.clientX, e.clientY) === pressed && isChordable(pressed)) onChord(pressed);
    };
    window.addEventListener('pointerup', release);
    window.addEventListener('pointercancel', end);
    return () => {
      window.removeEventListener('pointerup', release);
      window.removeEventListener('pointercancel', end);
    };
  });

  const pressedCells = useMemo(
    () =>
      pressed === null
        ? new Set<number>()
        : new Set(neighbors(pressed, rows, cols).filter((n) => !revealed.has(n) && !flags.has(n))),
    [pressed, rows, cols, revealed, flags]
  );

  const [focusIndex, setFocusIndex] = useState(0);

  const focusCell = (i: number) => {
    setFocusIndex(i);
    boardRef.current?.querySelector<HTMLButtonElement>(`[data-index="${i}"]`)?.focus();
  };

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const moves: Record<string, [number, number]> = {
      ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1],
    };
    if (e.key in moves) {
      e.preventDefault();
      const [dr, dc] = moves[e.key];
      const r = Math.min(rows - 1, Math.max(0, Math.floor(focusIndex / cols) + dr));
      const c = Math.min(cols - 1, Math.max(0, (focusIndex % cols) + dc));
      focusCell(r * cols + c);
    } else if (e.key === 'f' || e.key === 'F') {
      e.preventDefault();
      onFlag(focusIndex);
    }
  };

  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 || finished) return;
    const btn = (e.target as HTMLElement).closest<HTMLButtonElement>('[data-index]');
    if (!btn) return;
    const i = Number(btn.dataset.index);
    if (isChordable(i)) {
      dragOrigin.current = i;
      setPressed(i);
    }
  };

  // While the button is held, move the highlight to whichever number is
  // under the cursor; over anything else nothing is highlighted. Touch keeps
  // the highlight on the starting number so dragging a finger still scrolls.
  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (dragOrigin.current === null || e.pointerType === 'touch') return;
    const i = cellAt(e.clientX, e.clientY);
    setPressed(i !== null && isChordable(i) ? i : null);
  };

  // The tile at a screen point, or for a point in the gaps or border, the
  // nearest tile within half a tile's width; null if nothing is that close
  const nearestCell = (x: number, y: number, target: EventTarget) => {
    const hit = (target as HTMLElement).closest?.<HTMLElement>('[data-index]');
    if (hit && boardRef.current?.contains(hit)) return Number(hit.dataset.index);
    let best: number | null = null;
    let bestDist = Infinity;
    for (const el of boardRef.current?.querySelectorAll<HTMLElement>('[data-index]') ?? []) {
      const r = el.getBoundingClientRect();
      const dist = Math.hypot(Math.max(r.left - x, 0, x - r.right), Math.max(r.top - y, 0, y - r.bottom));
      if (dist < bestDist && dist <= r.width / 2) {
        best = Number(el.dataset.index);
        bestDist = dist;
      }
    }
    return best;
  };

  // Right-click flags. Handled on the board rather than each tile so the
  // browser menu never opens anywhere on the board (gaps, border, finished
  // games) and a click that just misses a tile still flags it.
  const onContextMenu = (e: MouseEvent<HTMLDivElement>) => {
    e.preventDefault();
    if (finished) return;
    const i = nearestCell(e.clientX, e.clientY, e.target);
    if (i !== null) onFlag(i);
  };

  const onPointerLeave = () => {
    if (dragOrigin.current !== null) setPressed(null);
  };

  const activate = (i: number) => {
    if (revealed.has(i)) onChord(i);
    else if (flagMode) onFlag(i);
    else onReveal(i);
  };

  const cells = [];
  for (let i = 0; i < rows * cols; i++) {
    const isMine = board.isMine[i];
    cells.push(
      <Cell
        key={i}
        index={i}
        row={Math.floor(i / cols)}
        col={i % cols}
        revealed={revealed.has(i)}
        adjacent={board.adjacent[i]}
        flagged={flags.has(i)}
        showMine={finished && isMine && !revealed.has(i)}
        exploded={game.explodedAt === i}
        won={won}
        wrongFlag={finished && flags.has(i) && !isMine}
        finished={finished}
        chordable={!finished && revealed.has(i) && board.adjacent[i] > 0}
        pressed={pressedCells.has(i)}
        focusable={i === focusIndex}
        onActivate={activate}
        onFocusCell={setFocusIndex}
      />
    );
  }

  return (
    <div
      ref={boardRef}
      className="ms-board"
      role="group"
      aria-label="Minesweeper board. Arrow keys move, Enter reveals or chords, F flags."
      style={{ '--ms-cols': cols } as CSSProperties}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerLeave={onPointerLeave}
      onContextMenu={onContextMenu}
      onKeyDown={onKeyDown}
    >
      {cells}
    </div>
  );
}