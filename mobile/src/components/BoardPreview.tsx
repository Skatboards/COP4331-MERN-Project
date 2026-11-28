import { useMemo } from 'react';
import { View, Text, StyleSheet, useWindowDimensions } from 'react-native';
import { colors, numberColors } from '../constants/sweeple';
import { generateBoard, openingReveal } from '../game/minesweeper';

const GAP = 1;
const MAX_TILE = 20;
// Space around the preview on the landing page: screen padding (24 × 2),
// hero card padding (20 × 2) and this board's padding + border ((4 + 1) × 2).
// Change it if you change any of those paddings.
const EDGE = 2 * 24 + 2 * 20 + 2 * (4 + 1);

type Props = { seed: string };

// A small picture of a board with its free starting area opened. Just for
// looks: the landing page wraps it in a link to /play.
export default function BoardPreview({ seed }: Props) {
  const board = useMemo(() => generateBoard(seed), [seed]);
  const open = useMemo(() => openingReveal(board), [board]);

  const { width } = useWindowDimensions();
  const room = width - EDGE - (board.cols - 1) * GAP;
  const tile = Math.min(MAX_TILE, Math.floor(room / board.cols));
  const gridWidth = board.cols * tile + (board.cols - 1) * GAP;

  return (
    <View style={styles.board}>
      <View style={[styles.grid, { width: gridWidth }]}>
        {board.adjacent.map((count, index) => {
          const isOpen = open.has(index) && !board.isMine[index];
          return (
            <View key={index} style={[{ width: tile, height: tile }, isOpen ? styles.open : styles.hidden]}>
              {isOpen && count > 0 ? (
                <Text style={[styles.number, { fontSize: tile * 0.6, color: numberColors[count] }]}>{count}</Text>
              ) : null}
            </View>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  board: {
    padding: 4,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 7,
    backgroundColor: colors.surfaceTint,
  },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: GAP },
  hidden: {
    backgroundColor: colors.cell,
    borderWidth: 1,
    borderTopColor: colors.surfaceHover,
    borderLeftColor: colors.surfaceHover,
    borderBottomColor: colors.cellBorder,
    borderRightColor: colors.cellBorder,
  },
  open: { backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
  number: { fontWeight: '800', includeFontPadding: false },
});