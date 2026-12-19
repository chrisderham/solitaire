import { describe, expect, it } from 'vitest';
import { mulberry32 } from './cards';
import {
  CORNERS,
  LEVELS,
  computerChoice,
  computerMoves,
  counts,
  deadEnd,
  decodeReversi,
  encodeReversi,
  isDraw,
  isLost,
  isOver,
  isWon,
  legalMoves,
  newReversi,
  place,
  settle,
  type ReversiLevel,
  type ReversiState,
  type ReversiTurn,
} from './reversi';

/** A position from eight rows of 'd' (hers), 'l' (the computer's) and '.'. */
function boardOf(rows: string[], turn: ReversiTurn = 'player', level: ReversiLevel = 'hard'): ReversiState {
  const base = newReversi(1, level);
  return { ...base, board: rows.join(''), turn, last: 0 };
}

const sq = (row: number, col: number): number => row * 8 + col;

/** A game played out with her making random legal moves and the computer answering at `level`. */
function randomGame(seed: number, plies: number, level: ReversiLevel = 'easy'): ReversiState {
  let state = newReversi(seed, level);
  const random = mulberry32(seed * 7 + 1);
  for (let i = 0; i < plies; i++) {
    if (isOver(state)) {
      break;
    }
    if (state.turn === 'player') {
      const moves = legalMoves(state);
      state = place(state, moves[Math.floor(random() * moves.length)]) as ReversiState;
    } else {
      state = settle(state) as ReversiState;
    }
  }
  return state;
}

describe('Reversi rules', () => {
  it('starts with the four middle discs and four moves for her', () => {
    const state = newReversi(3, 'medium');
    expect(state.board.length).toBe(64);
    expect(state.board[sq(3, 3)]).toBe('l');
    expect(state.board[sq(4, 4)]).toBe('l');
    expect(state.board[sq(3, 4)]).toBe('d');
    expect(state.board[sq(4, 3)]).toBe('d');
    expect(counts(state)).toEqual({ player: 2, computer: 2 });
    expect(state.turn).toBe('player');
    expect([...legalMoves(state)].sort((a, b) => a - b)).toEqual([sq(2, 3), sq(3, 2), sq(4, 5), sq(5, 4)]);
    expect(LEVELS).toEqual(['easy', 'medium', 'hard']);
    expect(isOver(state)).toBe(false);
  });

  it('turns the trapped disc and hands over to the computer', () => {
    const state = newReversi(1);
    const next = place(state, sq(2, 3)) as ReversiState;
    expect(next).not.toBeNull();
    expect(next.board[sq(2, 3)]).toBe('d');
    expect(next.board[sq(3, 3)]).toBe('d');
    expect(next.flipped).toEqual([sq(3, 3)]);
    expect(next.last).toBe(sq(2, 3));
    expect(next.turn).toBe('computer');
    expect(counts(next)).toEqual({ player: 4, computer: 1 });
    expect(state.board[sq(3, 3)]).toBe('l');
  });

  it('turns discs in all eight directions at once', () => {
    const state = boardOf(['........', '.d.d.d..', '..lll...', '.dl.ld..', '..lll...', '.d.d.d..', '........', '........']);
    const moves = legalMoves(state);
    expect(moves).toContain(sq(3, 3));
    const next = place(state, sq(3, 3)) as ReversiState;
    const expected = [sq(2, 2), sq(2, 3), sq(2, 4), sq(3, 2), sq(3, 4), sq(4, 2), sq(4, 3), sq(4, 4)];
    expect([...next.flipped].sort((a, b) => a - b)).toEqual(expected);
    for (const square of expected) {
      expect(next.board[square]).toBe('d');
    }
    expect(counts(next)).toEqual({ player: 17, computer: 0 });
  });

  it('turns more than one disc in a line, and only a line closed by her own disc', () => {
    const state = boardOf(['dlll.dll', 'dll.....', '........', '........', '........', '........', '........', '........']);
    const next = place(state, sq(0, 4)) as ReversiState;
    expect(next).not.toBeNull();
    expect([...next.flipped].sort((a, b) => a - b)).toEqual([sq(0, 1), sq(0, 2), sq(0, 3)]);
    expect(next.board.slice(0, 8)).toBe('ddddddll');
  });

  it('refuses moves that turn nothing, occupied squares, other squares, and out-of-turn moves', () => {
    const state = newReversi(1);
    expect(place(state, sq(0, 0))).toBeNull();
    expect(place(state, sq(3, 3))).toBeNull();
    expect(place(state, sq(3, 4))).toBeNull();
    expect(place(state, -1)).toBeNull();
    expect(place(state, 64)).toBeNull();
    expect(place(state, 2.5)).toBeNull();
    const computersTurn = place(state, sq(2, 3)) as ReversiState;
    expect(legalMoves(computersTurn)).toEqual([]);
    expect(place(computersTurn, sq(2, 2))).toBeNull();
    expect(settle(state)).toBeNull();
  });

  it('lets her go again when the computer has no move', () => {
    const state = boardOf(['dl......', '........', '........', '........', '......ld', '........', '........', '........']);
    expect(legalMoves(state)).toContain(sq(0, 2));
    const next = place(state, sq(0, 2)) as ReversiState;
    expect(next.turn).toBe('player');
    expect(next.note).toBe('computerPass');
    expect(legalMoves(next)).toEqual([sq(4, 5)]);
    expect(isOver(next)).toBe(false);
    expect(settle(next)).toBeNull();
    const done = place(next, sq(4, 5)) as ReversiState;
    expect(done.note).toBe('');
    expect(isOver(done)).toBe(true);
    expect(isWon(done)).toBe(true);
  });

  it('lets the computer go again when she has no move', () => {
    const state = boardOf(['ld......', '........', '........', '........', '......dl', '........', '........', '........'], 'computer');
    expect(computerMoves(state).sort((a, b) => a - b)).toEqual([sq(0, 2), sq(4, 5)]);
    const next = settle(state) as ReversiState;
    expect(next.turn).toBe('computer');
    expect(next.note).toBe('playerPass');
    expect(legalMoves(next)).toEqual([]);
    expect(isOver(next)).toBe(false);
    const after = settle(next) as ReversiState;
    expect(after).not.toBeNull();
    expect(isOver(after)).toBe(true);
    expect(after.turn).toBe('player');
    expect(isLost(after)).toBe(true);
  });

  it('ends when neither side can move, and counts the discs', () => {
    // One empty square left, and it turns the last light disc.
    const state = boardOf(['.ldddddd',...Array.from({ length: 7 }, () => 'd'.repeat(8))]);
    const next = place(state, 0) as ReversiState;
    expect(next).not.toBeNull();
    expect(counts(next)).toEqual({ player: 64, computer: 0 });
    expect(isOver(next)).toBe(true);
    expect(isWon(next)).toBe(true);
    expect(isLost(next)).toBe(false);
    expect(deadEnd(next)).toBe(false);
    expect(legalMoves(next)).toEqual([]);
    expect(isWon(newReversi(1))).toBe(false);
  });

  it('is lost when the computer has more discs at the end', () => {
    const state = boardOf(['.d' + 'l'.repeat(6), ...Array.from({ length: 7 }, () => 'l'.repeat(8))], 'computer');
    const next = settle(state) as ReversiState;
    expect(next.last).toBe(0);
    expect(counts(next)).toEqual({ player: 0, computer: 64 });
    expect(isOver(next)).toBe(true);
    expect(isLost(next)).toBe(true);
    expect(deadEnd(next)).toBe(true);
    expect(isWon(next)).toBe(false);
    expect(isDraw(next)).toBe(false);
  });

  it('is a draw when the discs are level on a full board', () => {
    const state = boardOf(['d'.repeat(8), 'd'.repeat(8), 'd'.repeat(8), 'd'.repeat(8), 'l'.repeat(8), 'l'.repeat(8), 'l'.repeat(8), 'l'.repeat(8)]);
    expect(isOver(state)).toBe(true);
    expect(isDraw(state)).toBe(true);
    expect(isWon(state)).toBe(false);
    expect(isLost(state)).toBe(false);
    expect(deadEnd(state)).toBe(true);
  });

  it('meets both kinds of pass, and always ends, in whole games', () => {
    let computerPasses = 0;
    let playerPasses = 0;
    for (let seed = 1; seed <= 150; seed++) {
      let state = newReversi(seed, 'easy');
      const random = mulberry32(seed + 1000);
      let steps = 0;
      while (!isOver(state) && steps < 200) {
        steps++;
        if (state.turn === 'player') {
          expect(legalMoves(state).length).toBeGreaterThan(0);
          if (state.note === 'computerPass') {
            computerPasses++;
          }
          const moves = legalMoves(state);
          state = place(state, moves[Math.floor(random() * moves.length)]) as ReversiState;
        } else {
          if (state.note === 'playerPass') {
            playerPasses++;
            expect(legalMoves(state)).toEqual([]);
          }
          expect(computerMoves(state).length).toBeGreaterThan(0);
          state = settle(state) as ReversiState;
        }
      }
      expect(isOver(state)).toBe(true);
      expect(state.turn).toBe('player');
      expect(settle(state)).toBeNull();
      expect(legalMoves(state)).toEqual([]);
    }
    expect(computerPasses).toBeGreaterThan(0);
    expect(playerPasses).toBeGreaterThan(0);
  });
});

describe('the computer', () => {
  it('only ever plays legal moves, turning the right discs, at every level', () => {
    for (const level of LEVELS) {
      for (let seed = 1; seed <= 6; seed++) {
        let state = newReversi(seed, level);
        const random = mulberry32(seed * 31);
        let steps = 0;
        while (!isOver(state) && steps < 120) {
          steps++;
          if (state.turn === 'player') {
            const moves = legalMoves(state);
            state = place(state, moves[Math.floor(random() * moves.length)]) as ReversiState;
          } else {
            const options = computerMoves(state);
            const before = counts(state);
            const next = settle(state) as ReversiState;
            expect(options).toContain(next.last);
            expect(state.board[next.last]).toBe('.');
            expect(next.flipped.length).toBeGreaterThan(0);
            const after = counts(next);
            expect(after.computer).toBe(before.computer + 1 + next.flipped.length);
            expect(after.player).toBe(before.player - next.flipped.length);
            for (const flipped of next.flipped) {
              expect(state.board[flipped]).toBe('d');
              expect(next.board[flipped]).toBe('l');
            }
            state = next;
          }
        }
        expect(isOver(state)).toBe(true);
      }
    }
  });

  it('plays the same reply to the same position', () => {
    for (const level of LEVELS) {
      const state = randomGame(5, 12, level);
      if (state.turn === 'computer') {
        expect(settle(state)).toEqual(settle(state));
        expect(computerChoice(state)).toBe(computerChoice({ ...state }));
      }
    }
    const start = place(newReversi(1, 'easy'), sq(2, 3)) as ReversiState;
    expect(settle(start)).toEqual(settle({ ...start }));
  });

  it('plays differently in different games', () => {
    const replies = new Set<number>();
    for (let seed = 1; seed <= 30; seed++) {
      const start = place(newReversi(seed, 'easy'), sq(2, 3)) as ReversiState;
      replies.add((settle(start) as ReversiState).last);
    }
    expect(replies.size).toBeGreaterThan(1);
  });

  it('takes a corner when the medium and hard computer can', () => {
    const rows = ['.dl.....', '........', '........', '........', '........', '....dl..', '........', '........'];
    for (const level of ['medium', 'hard'] as const) {
      const state = boardOf(rows, 'computer', level);
      expect(computerMoves(state)).toContain(0);
      expect(CORNERS).toContain(computerChoice(state));
    }
  });

  it('is quick on hard, early, middle and late', () => {
    const positions: ReversiState[] = [];
    for (const plies of [2, 10, 20, 30, 40, 48, 52]) {
      for (let seed = 1; seed <= 3; seed++) {
        let state = randomGame(seed * 11 + plies, plies, 'easy');
        if (state.turn === 'player' && !isOver(state)) {
          const moves = legalMoves(state);
          state = place(state, moves[0]) as ReversiState;
        }
        if (state.turn === 'computer') {
          positions.push({ ...state, level: 'hard' });
        }
      }
    }
    expect(positions.length).toBeGreaterThan(10);
    let slowest = 0;
    for (const state of positions) {
      const started = Date.now();
      const next = settle(state);
      const took = Date.now() - started;
      slowest = Math.max(slowest, took);
      expect(next).not.toBeNull();
      expect(took).toBeLessThan(600);
    }
    expect(slowest).toBeLessThan(600);
  });

  it('hard beats a player who moves at random', () => {
    let hardWins = 0;
    for (let seed = 1; seed <= 3; seed++) {
      if (isLost(randomGame(seed, 200, 'hard'))) {
        hardWins++;
      }
    }
    expect(hardWins).toBe(3);
  });
});

describe('Reversi save', () => {
  it('round trips, in the middle of a game and after a pass', () => {
    const states = [
      newReversi(9, 'hard'),
      randomGame(4, 15),
      randomGame(6, 31, 'medium'),
      randomGame(8, 200, 'easy'),
      place(boardOf(['dl......', '........', '........', '........', '......ld', '........', '........', '........']), sq(0, 2)) as ReversiState,
    ];
    for (const state of states) {
      expect(decodeReversi(JSON.parse(JSON.stringify(encodeReversi(state))), state.seed)).toEqual(state);
    }
  });

  it('rejects damaged saves', () => {
    const good = encodeReversi(randomGame(4, 15));
    const reload = (patch: Record<string, unknown>): void => {
      expect(() => decodeReversi({ ...good, ...patch }, 4)).toThrow(Error);
    };
    const board = good.b as string;
    reload({ v: 'brutal' });
    reload({ b: undefined });
    reload({ b: 42 });
    reload({ b: board.slice(1) });
    reload({ b: board + '.' });
    reload({ b: board.replace('d', 'x') });
    reload({ b: '.'.repeat(64) });
    reload({ b: 'd' + '.'.repeat(63) });
    reload({ t: 'x' });
    reload({ l: 64 });
    reload({ l: -2 });
    reload({ l: 1.5 });
    reload({ l: board.indexOf('.') });
    reload({ f: 'nope' });
    reload({ f: [99] });
    reload({ f: [board.indexOf('.')] });
    reload({ f: [(good.l as number)] });
    reload({ f: [(good.f as number[])[0], (good.f as number[])[0]] });
    reload({ n: 7 });
    reload({ n: 'x' });
    // The turn has to fit the board: the computer cannot be to move when it has no move.
    reload({ b: 'd'.repeat(8) + 'l'.repeat(8) + '.'.repeat(48), t: 'c', l: 0, f: [] });
    // A note has to fit the turn.
    reload({ n: 1, t: 'c' });
    reload({ n: 2, t: 'p' });
    expect(() => decodeReversi({ ...good }, 4)).not.toThrow();
  });
});
