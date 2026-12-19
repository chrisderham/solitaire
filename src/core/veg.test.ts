import { describe, expect, it } from 'vitest';
import { mulberry32 } from './cards';
import {
  KINDS,
  LEVELS,
  MOVES,
  SIZE,
  SQUARES,
  TARGET,
  adjacent,
  canSwap,
  clearStep,
  deadEnd,
  decodeVeg,
  encodeVeg,
  fallStep,
  findRuns,
  isWon,
  kindOf,
  newVeg,
  possibleMove,
  settle,
  shuffleStep,
  stepSound,
  swap,
  type Phase,
  type VegLevel,
  type VegState,
} from './veg';

/** Eight rows of eight, with no line anywhere (five kinds, 0 to 4) and plenty of moves. */
const QUIET = ['01234012', '23401234', '40123401', '12340123', '34012340', '01234012', '23401234', '40123401'];

/** Seven kinds laid out so that no swap makes a line. */
const STUCK = [0, 1, 2, 3, 4, 5, 6, 7].map((row) => {
  let text = '';
  for (let col = 0; col < SIZE; col++) {
    text += String((row * 3 + col) % 7);
  }
  return text;
});

/** The rows with `text` written over them starting at the given row and column. */
function put(rows: readonly string[], row: number, col: number, text: string): string[] {
  const copy = rows.slice();
  copy[row] = copy[row].slice(0, col) + text + copy[row].slice(col + text.length);
  return copy;
}

/** A state from eight strings of eight characters ('.' for empty); ids count up in square order. */
function bed(rows: readonly string[], phase: Phase = 'ready', level: VegLevel = 'hard', seed = 5): VegState {
  const board: number[] = [];
  const ids: number[] = [];
  let id = 0;
  for (const letter of rows.join('')) {
    if (letter === '.') {
      board.push(-1);
      ids.push(-1);
    } else {
      board.push(Number(letter));
      ids.push(id);
      id++;
    }
  }
  return {
    game: 'veg',
    seed,
    level,
    board,
    ids,
    nextId: SQUARES,
    spawned: 0,
    score: 0,
    movesLeft: 10,
    chain: 0,
    phase,
    cleared: [],
    blasts: [],
    gained: 0,
  };
}

const sq = (row: number, col: number): number => row * SIZE + col;

function sorted(values: readonly number[]): number[] {
  return values.slice().sort((a, b) => a - b);
}

describe('newVeg', () => {
  it('deals a settled bed with a move and only the level kinds, for every level', () => {
    for (const level of LEVELS) {
      for (let seed = 1; seed <= 30; seed++) {
        const state = newVeg(seed, level);
        expect(state.board).toHaveLength(SQUARES);
        expect(findRuns(state.board)).toHaveLength(0);
        expect(possibleMove(state)).not.toBeNull();
        expect(state.board.every((kind) => kind >= 0 && kind < KINDS[level])).toBe(true);
        expect(state.phase).toBe('ready');
        expect(state.movesLeft).toBe(MOVES[level]);
        expect(state.score).toBe(0);
        expect(state.chain).toBe(0);
      }
    }
  });

  it('is the same for the same seed and level, and differs between seeds', () => {
    expect(newVeg(9, 'medium')).toEqual(newVeg(9, 'medium'));
    const boards = new Set<string>();
    for (let seed = 1; seed <= 10; seed++) {
      boards.add(newVeg(seed, 'medium').board.join(''));
    }
    expect(boards.size).toBeGreaterThan(8);
  });

  it('numbers its pieces 0 to 63 and keeps the seed given', () => {
    const state = newVeg(77, 'easy');
    expect(state.ids).toEqual(Array.from({ length: SQUARES }, (_, i) => i));
    expect(state.nextId).toBe(SQUARES);
    expect(state.spawned).toBe(0);
    expect(state.seed).toBe(77);
    expect(state.cleared).toEqual([]);
    expect(state.blasts).toEqual([]);
    expect(state.gained).toBe(0);
  });
});

describe('adjacent and findRuns', () => {
  it('knows neighbours, and not across the end of a row', () => {
    expect(adjacent(0, 1)).toBe(true);
    expect(adjacent(1, 0)).toBe(true);
    expect(adjacent(3, 11)).toBe(true);
    expect(adjacent(7, 8)).toBe(false);
    expect(adjacent(0, 9)).toBe(false);
    expect(adjacent(0, 2)).toBe(false);
    expect(adjacent(4, 4)).toBe(false);
  });

  it('finds maximal horizontal and vertical runs, ignoring empties', () => {
    const rows = put(put(QUIET, 0, 0, '666666'), 2, 7, '6');
    const board = bed(put(put(rows, 3, 7, '6'), 4, 7, '6')).board;
    const runs = findRuns(board);
    const horizontal = runs.find((run) => run.squares[0] === 0)!;
    expect(horizontal.squares).toEqual([0, 1, 2, 3, 4, 5]);
    expect(horizontal.length).toBe(6);
    expect(horizontal.kind).toBe(6);
    const vertical = runs.find((run) => run.squares[0] === sq(2, 7))!;
    expect(vertical.squares).toEqual([sq(2, 7), sq(3, 7), sq(4, 7)]);
    expect(findRuns(bed(['........', ...QUIET.slice(1)]).board)).toHaveLength(0);
  });
});

describe('swap', () => {
  const state = bed(put(QUIET, 3, 2, '66'));
  // Row 3 becomes 12663123; a 6 sitting at (4,4) would complete 6,6,6 when swapped up.
  const ready = bed(put(put(QUIET, 3, 2, '66'), 4, 4, '6'));

  it('refuses squares that are not neighbours, across a row end, or with no line', () => {
    expect(swap(ready, sq(3, 2), sq(3, 4))).toBeNull();
    expect(swap(ready, 7, 8)).toBeNull();
    expect(swap(state, sq(0, 0), sq(0, 1))).toBeNull();
    expect(swap(ready, sq(0, 0), sq(0, 0))).toBeNull();
  });

  it('refuses with no moves left, or when the bed is busy', () => {
    expect(swap({ ...ready, movesLeft: 0 }, sq(3, 4), sq(4, 4))).toBeNull();
    expect(swap({ ...ready, phase: 'clear' }, sq(3, 4), sq(4, 4))).toBeNull();
    expect(canSwap({ ...ready, phase: 'fall' }, sq(3, 4), sq(4, 4))).toBe(false);
  });

  it('makes a good swap, using a move and moving the ids with the pieces', () => {
    expect(canSwap(ready, sq(3, 4), sq(4, 4))).toBe(true);
    const next = swap(ready, sq(3, 4), sq(4, 4))!;
    expect(next.movesLeft).toBe(9);
    expect(next.phase).toBe('clear');
    expect(next.chain).toBe(0);
    expect(next.board[sq(3, 4)]).toBe(6);
    expect(next.board[sq(4, 4)]).toBe(ready.board[sq(3, 4)]);
    expect(next.ids[sq(3, 4)]).toBe(ready.ids[sq(4, 4)]);
    expect(next.ids[sq(4, 4)]).toBe(ready.ids[sq(3, 4)]);
    expect(ready.phase).toBe('ready');
    expect(ready.board[sq(3, 4)]).not.toBe(6);
  });
});

describe('clear', () => {
  it('clears a line of three: three squares, 30 points, no blast', () => {
    const next = clearStep(bed(put(QUIET, 3, 2, '666'), 'clear'));
    expect(next.cleared).toEqual([sq(3, 2), sq(3, 3), sq(3, 4)]);
    expect(next.blasts).toEqual([]);
    expect(next.gained).toBe(30);
    expect(next.score).toBe(30);
    expect(next.chain).toBe(1);
    expect(next.phase).toBe('fall');
    expect(next.board[sq(3, 3)]).toBe(-1);
    expect(next.ids[sq(3, 3)]).toBe(-1);
    expect(next.board.filter((kind) => kind === -1)).toHaveLength(3);
  });

  it('explodes a line of four in the middle into a block of 3 by 6', () => {
    const next = clearStep(bed(put(QUIET, 3, 2, '6666'), 'clear'));
    expect(next.cleared).toHaveLength(18);
    expect(next.gained).toBe(180);
    expect(next.blasts).toEqual([{ at: sq(3, 3), radius: 1 }]);
    expect(next.cleared).toContain(sq(2, 1));
    expect(next.cleared).toContain(sq(4, 6));
    expect(next.cleared).not.toContain(sq(3, 0));
    expect(next.cleared).not.toContain(sq(1, 3));
  });

  it('explodes a vertical line of four too, and keeps a blast inside the bed at an edge', () => {
    const rows = put(put(put(put(QUIET, 0, 0, '6'), 1, 0, '6'), 2, 0, '6'), 3, 0, '6');
    const next = clearStep(bed(rows, 'clear'));
    // Rows 0 to 4, columns 0 to 1 (the column 0 line plus one square either side, nothing off the edge).
    expect(next.cleared).toHaveLength(10);
    expect(next.blasts).toEqual([{ at: sq(1, 0), radius: 1 }]);
  });

  it('explodes a line of five with radius 2', () => {
    const next = clearStep(bed(put(QUIET, 3, 1, '66666'), 'clear'));
    // Rows 1 to 5, and columns 0 to 7 (1 - 2 and 5 + 2 are clipped to the bed on the left only).
    expect(next.cleared).toHaveLength(40);
    expect(next.gained).toBe(400);
    expect(next.blasts).toEqual([{ at: sq(3, 3), radius: 2 }]);
  });

  it('caps the radius at 2 for a line of six', () => {
    const next = clearStep(bed(put(QUIET, 3, 1, '666666'), 'clear'));
    expect(next.blasts).toEqual([{ at: sq(3, 3), radius: 2 }]);
    expect(next.cleared).toHaveLength(40);
  });

  it('clears the union of an L and a T with no blast', () => {
    const ell = put(put(put(put(QUIET, 3, 2, '666'), 4, 2, '6'), 5, 2, '6'), 6, 6, '6');
    const nextL = clearStep(bed(ell, 'clear'));
    expect(nextL.cleared).toEqual(sorted([sq(3, 2), sq(3, 3), sq(3, 4), sq(4, 2), sq(5, 2)]));
    expect(nextL.blasts).toEqual([]);
    expect(nextL.gained).toBe(50);

    const tee = put(put(put(QUIET, 3, 2, '666'), 4, 3, '6'), 5, 3, '6');
    const nextT = clearStep(bed(tee, 'clear'));
    expect(nextT.cleared).toEqual(sorted([sq(3, 2), sq(3, 3), sq(3, 4), sq(4, 3), sq(5, 3)]));
    expect(nextT.blasts).toEqual([]);
  });

  it('doubles the points on the second clear of a cascade', () => {
    const next = clearStep({ ...bed(put(QUIET, 3, 2, '666'), 'clear'), chain: 1, score: 100 });
    expect(next.chain).toBe(2);
    expect(next.gained).toBe(60);
    expect(next.score).toBe(160);
  });

  it('does not change the state it was given', () => {
    const before = bed(put(QUIET, 3, 2, '6666'), 'clear');
    const copy = JSON.parse(JSON.stringify(before)) as VegState;
    clearStep(before);
    expect(before).toEqual(copy);
  });
});

describe('fall', () => {
  const cleared = clearStep(bed(put(QUIET, 3, 2, '666'), 'clear', 'hard', 123));

  it('drops pieces straight down keeping their ids and order, and fills from the top with the next ids', () => {
    const next = fallStep(cleared);
    for (const col of [2, 3, 4]) {
      // The piece that was at row 2 is now at row 3, and so on up the column.
      for (let row = 1; row <= 3; row++) {
        expect(next.board[sq(row, col)]).toBe(cleared.board[sq(row - 1, col)]);
        expect(next.ids[sq(row, col)]).toBe(cleared.ids[sq(row - 1, col)]);
      }
      // Below the gap nothing moved.
      expect(next.board[sq(4, col)]).toBe(cleared.board[sq(4, col)]);
    }
    // Untouched columns are as they were.
    expect(next.board[sq(0, 0)]).toBe(cleared.board[sq(0, 0)]);
    expect(next.ids[sq(7, 7)]).toBe(cleared.ids[sq(7, 7)]);
    // New pieces: columns left to right, one each here.
    expect(next.ids[sq(0, 2)]).toBe(64);
    expect(next.ids[sq(0, 3)]).toBe(65);
    expect(next.ids[sq(0, 4)]).toBe(66);
    expect(next.board[sq(0, 2)]).toBe(kindOf(123, 0, 7));
    expect(next.board[sq(0, 3)]).toBe(kindOf(123, 1, 7));
    expect(next.board[sq(0, 4)]).toBe(kindOf(123, 2, 7));
    expect(next.spawned).toBe(3);
    expect(next.nextId).toBe(67);
    expect(next.cleared).toEqual([]);
    expect(next.blasts).toEqual([]);
    expect(next.gained).toBe(0);
    expect(next.score).toBe(cleared.score);
  });

  it('gives a column with several gaps its new pieces from the lowest empty square upwards', () => {
    const gappy = bed(put(put(put(QUIET, 4, 0, '.'), 5, 0, '.'), 6, 0, '.'), 'fall', 'hard', 31);
    const next = fallStep(gappy);
    // Three new pieces in column 0, the lowest empty square (now row 2) first.
    expect(next.ids[sq(2, 0)]).toBe(64);
    expect(next.ids[sq(1, 0)]).toBe(65);
    expect(next.ids[sq(0, 0)]).toBe(66);
    expect(next.board[sq(2, 0)]).toBe(kindOf(31, 0, 7));
    expect(next.board[sq(1, 0)]).toBe(kindOf(31, 1, 7));
    expect(next.board[sq(0, 0)]).toBe(kindOf(31, 2, 7));
    // The old pieces of the column are now at the bottom, in order.
    expect(next.ids[sq(3, 0)]).toBe(gappy.ids[sq(0, 0)]);
    expect(next.ids[sq(7, 0)]).toBe(gappy.ids[sq(7, 0)]);
  });

  it('goes to clear if the new arrangement has a line, otherwise settles the chain', () => {
    for (let seed = 1; seed <= 40; seed++) {
      const start = clearStep(bed(put(QUIET, 3, 2, '666'), 'clear', 'hard', seed));
      const next = fallStep({ ...start, chain: 1 });
      if (findRuns(next.board).length > 0) {
        expect(next.phase).toBe('clear');
        expect(next.chain).toBe(1);
      } else if (possibleMove(next) === null) {
        expect(next.phase).toBe('shuffle');
        expect(next.chain).toBe(0);
      } else {
        expect(next.phase).toBe('ready');
        expect(next.chain).toBe(0);
      }
    }
  });

  it('asks for a shuffle when the bed has no line and no move', () => {
    const stuck = bed(STUCK, 'fall');
    expect(findRuns(stuck.board)).toHaveLength(0);
    expect(possibleMove(stuck)).toBeNull();
    const next = fallStep({ ...stuck, chain: 2 });
    expect(next.phase).toBe('shuffle');
    expect(next.chain).toBe(0);
    expect(next.spawned).toBe(0);
  });

  it('is ready when settled with a move', () => {
    const next = fallStep({ ...bed(put(put(QUIET, 3, 2, '66'), 4, 4, '6'), 'fall'), chain: 3 });
    expect(next.phase).toBe('ready');
    expect(next.chain).toBe(0);
  });
});

describe('shuffle', () => {
  it('rearranges the same pieces into a bed with no lines and a move', () => {
    const stuck = bed(STUCK, 'shuffle');
    const next = shuffleStep(stuck);
    expect(next.phase).toBe('ready');
    expect(sorted(next.board)).toEqual(sorted(stuck.board));
    expect(sorted(next.ids)).toEqual(sorted(stuck.ids));
    expect(findRuns(next.board)).toHaveLength(0);
    expect(possibleMove(next)).not.toBeNull();
    expect(next.board).not.toEqual(stuck.board);
    // Each piece's id still goes with its kind.
    for (let square = 0; square < SQUARES; square++) {
      const was = stuck.ids.indexOf(next.ids[square]);
      expect(stuck.board[was]).toBe(next.board[square]);
    }
    expect(shuffleStep(stuck)).toEqual(next);
  });
});

/** Every legal swap on a ready state. */
function legalSwaps(state: VegState): [number, number][] {
  const swaps: [number, number][] = [];
  for (let square = 0; square < SQUARES; square++) {
    if (square % SIZE < SIZE - 1 && canSwap(state, square, square + 1)) {
      swaps.push([square, square + 1]);
    }
    if (square + SIZE < SQUARES && canSwap(state, square, square + SIZE)) {
      swaps.push([square, square + SIZE]);
    }
  }
  return swaps;
}

describe('whole games', () => {
  it('always settles back to ready, scores only grow, and ids stay unique', () => {
    for (let game = 0; game < 200; game++) {
      const level = LEVELS[game % 3];
      const pick = mulberry32(game * 31 + 7);
      let state = newVeg(1000 + game * 13, level);
      for (let turn = 0; turn < 4; turn++) {
        const swaps = legalSwaps(state);
        expect(swaps.length).toBeGreaterThan(0);
        const [a, b] = swaps[Math.floor(pick() * swaps.length)];
        state = swap(state, a, b)!;
        let steps = 0;
        let next = settle(state);
        while (next) {
          expect(next.score).toBeGreaterThanOrEqual(state.score);
          state = next;
          steps++;
          expect(steps).toBeLessThan(300);
          next = settle(state);
        }
        expect(state.phase).toBe('ready');
        expect(state.chain).toBe(0);
        expect(state.board.every((kind) => kind >= 0 && kind < KINDS[level])).toBe(true);
        expect(findRuns(state.board)).toHaveLength(0);
        expect(possibleMove(state)).not.toBeNull();
        expect(new Set(state.ids).size).toBe(SQUARES);
        expect(state.score).toBeGreaterThan(0);
      }
    }
  });

  it('settle does nothing when it is her turn', () => {
    expect(settle(newVeg(1, 'easy'))).toBeNull();
  });
});

describe('isWon, deadEnd and stepSound', () => {
  const base = newVeg(4, 'easy');

  it('is won only when ready with the target score', () => {
    expect(isWon(base)).toBe(false);
    expect(isWon({ ...base, score: TARGET.easy })).toBe(true);
    expect(isWon({ ...base, score: TARGET.easy + 500 })).toBe(true);
    expect(isWon({ ...base, score: TARGET.easy, phase: 'clear' })).toBe(false);
  });

  it('is a dead end only when ready, not won and out of moves', () => {
    expect(deadEnd(base)).toBe(false);
    expect(deadEnd({ ...base, movesLeft: 0 })).toBe(true);
    expect(deadEnd({ ...base, movesLeft: 0, score: TARGET.easy })).toBe(false);
    expect(deadEnd({ ...base, movesLeft: 0, phase: 'fall' })).toBe(false);
  });

  it('makes a burst for explosions, a pop for clears, and nothing otherwise', () => {
    expect(stepSound(clearStep(bed(put(QUIET, 3, 2, '666'), 'clear')))).toBe('pop');
    expect(stepSound(clearStep(bed(put(QUIET, 3, 2, '6666'), 'clear')))).toBe('burst');
    expect(stepSound(base)).toBeNull();
    expect(stepSound(fallStep(clearStep(bed(put(QUIET, 3, 2, '666'), 'clear'))))).toBeNull();
  });
});

describe('saving', () => {
  it('round-trips a game', () => {
    const state = { ...newVeg(12, 'medium'), score: 340, movesLeft: 17, spawned: 22 };
    const saved = JSON.parse(JSON.stringify(encodeVeg(state))) as Record<string, unknown>;
    expect(saved.b).toHaveLength(SQUARES);
    expect(decodeVeg(saved, 12)).toEqual(state);
  });

  it('round-trips the middle of a cascade, holes and all', () => {
    const state = clearStep({ ...bed(put(QUIET, 3, 2, '666'), 'clear', 'hard', 8), chain: 1, score: 50, spawned: 9 });
    const saved = JSON.parse(JSON.stringify(encodeVeg(state))) as { b: string; p: string; c: number };
    expect(saved.b.split('.')).toHaveLength(4);
    expect(saved.p).toBe('f');
    expect(saved.c).toBe(2);
    const back = decodeVeg(saved as unknown as Record<string, unknown>, 8);
    expect(back.board).toEqual(state.board);
    expect(back.phase).toBe('fall');
    expect(back.chain).toBe(2);
    expect(back.score).toBe(state.score);
    expect(back.spawned).toBe(9);
    expect(back.movesLeft).toBe(state.movesLeft);
    expect(back.cleared).toEqual([]);
    expect(back.blasts).toEqual([]);
    expect(back.gained).toBe(0);
    expect(back.nextId).toBe(64);
    expect(back.ids.filter((id) => id === -1)).toHaveLength(3);
    expect(sorted(back.ids.filter((id) => id !== -1))).toEqual(Array.from({ length: 61 }, (_, i) => i));
    expect(settle(back)!.phase).not.toBe('fall');
  });

  it('round-trips every phase letter', () => {
    for (const phase of ['ready', 'clear', 'shuffle'] as Phase[]) {
      const saved = encodeVeg({ ...newVeg(3, 'hard'), phase });
      expect(decodeVeg(saved, 3).phase).toBe(phase);
    }
  });

  describe('rejects', () => {
    const good = (): Record<string, unknown> => encodeVeg({ ...newVeg(3, 'easy'), spawned: 5, score: 10 });
    const withBad = (key: string, value: unknown): Record<string, unknown> => ({ ...good(), [key]: value });

    it('an unknown level', () => {
      expect(() => decodeVeg(withBad('v', 'huge'), 3)).toThrow('Saved Veg Patch game has an unknown level');
    });

    it('a damaged bed', () => {
      const text = good().b as string;
      expect(() => decodeVeg(withBad('b', text.slice(1)), 3)).toThrow('bad bed');
      expect(() => decodeVeg(withBad('b', text + '0'), 3)).toThrow('bad bed');
      expect(() => decodeVeg(withBad('b', '5' + text.slice(1)), 3)).toThrow('bad bed');
      expect(() => decodeVeg(withBad('b', 'x' + text.slice(1)), 3)).toThrow('bad bed');
      expect(() => decodeVeg(withBad('b', '.' + text.slice(1)), 3)).toThrow('bad bed');
      expect(() => decodeVeg(withBad('b', 12), 3)).toThrow('bad bed');
    });

    it('bad counts', () => {
      expect(() => decodeVeg(withBad('n', -1), 3)).toThrow('bad count of new pieces');
      expect(() => decodeVeg(withBad('n', 1.5), 3)).toThrow('bad count of new pieces');
      expect(() => decodeVeg(withBad('s', -10), 3)).toThrow('bad score');
      expect(() => decodeVeg(withBad('s', '10'), 3)).toThrow('bad score');
      expect(() => decodeVeg(withBad('m', -1), 3)).toThrow('bad count of moves');
      expect(() => decodeVeg(withBad('m', MOVES.easy + 1), 3)).toThrow('bad count of moves');
      expect(() => decodeVeg(withBad('c', -1), 3)).toThrow('bad chain');
      expect(() => decodeVeg(withBad('c', 0.5), 3)).toThrow('bad chain');
    });

    it('a bad phase', () => {
      expect(() => decodeVeg(withBad('p', 'z'), 3)).toThrow('bad phase');
      expect(() => decodeVeg(withBad('p', undefined), 3)).toThrow('bad phase');
    });
  });
});
