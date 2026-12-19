import { describe, expect, it } from 'vitest';
import {
  CELLS,
  COLUMNS,
  EMPTY,
  LEVELS,
  ROWS,
  decodeFourRow,
  deadEnd,
  drop,
  encodeFourRow,
  isDraw,
  isLost,
  isWon,
  landing,
  movesMade,
  newFourRow,
  settle,
  winningLine,
  type FourRowLevel,
  type FourRowState,
} from './fourrow';

/**
 * A rack from six rows of seven characters ('.', 'p', 'c'), top row first. The turn is worked out
 * from the counts: she goes first.
 */
function rackOf(rows: string[], level: FourRowLevel = 'medium', seed = 1): FourRowState {
  const board = rows.join('');
  let hers = 0;
  let theirs = 0;
  for (const ch of board) {
    if (ch === 'p') {
      hers++;
    } else if (ch === 'c') {
      theirs++;
    }
  }
  let turn: 'player' | 'computer' = 'player';
  if (hers > theirs) {
    turn = 'computer';
  }
  let last = -1;
  for (let i = 0; i < CELLS; i++) {
    if (board[i] !== EMPTY) {
      last = i;
      break;
    }
  }
  return { game: 'fourrow', seed, level, board, turn, last };
}

function column(state: FourRowState): number {
  return state.last % COLUMNS;
}

describe('Four in a Row rules', () => {
  it('starts with an empty rack and her turn', () => {
    const state = newFourRow(5, 'hard');
    expect(state.board).toBe('.'.repeat(42));
    expect(state.turn).toBe('player');
    expect(state.last).toBe(-1);
    expect(LEVELS[0]).toBe('easy');
    expect(isWon(state)).toBe(false);
    expect(isDraw(state)).toBe(false);
    expect(deadEnd(state)).toBe(false);
  });

  it('drops a counter to the lowest empty space', () => {
    const first = drop(newFourRow(1, 'easy'), 3);
    expect(first).not.toBeNull();
    expect(first!.board[5 * COLUMNS + 3]).toBe('p');
    expect(first!.last).toBe(5 * COLUMNS + 3);
    expect(first!.turn).toBe('computer');
    const second = drop({ ...first!, turn: 'player' }, 3);
    expect(second!.board[4 * COLUMNS + 3]).toBe('p');
    expect(landing(second!, 3)).toBe(3 * COLUMNS + 3);
  });

  it('refuses a full column, a bad column, the computer’s turn and a finished game', () => {
    const state = rackOf(['p......', 'c......', 'p......', 'c......', 'p......', 'c......']);
    expect(state.turn).toBe('player');
    expect(landing(state, 0)).toBe(-1);
    expect(drop(state, 0)).toBeNull();
    expect(drop(state, -1)).toBeNull();
    expect(drop(state, 7)).toBeNull();
    expect(drop(state, 1.5)).toBeNull();
    const waiting = drop(newFourRow(1, 'easy'), 2)!;
    expect(drop(waiting, 3)).toBeNull();
  });

  it('wins with four across', () => {
    const state = rackOf([
      '.......',
      '.......',
      '.......',
      '.......',
      'cc.....',
      'pppp...',
    ]);
    expect(isWon(state)).toBe(true);
    expect(isLost(state)).toBe(false);
    expect(winningLine(state)).toEqual([35, 36, 37, 38]);
    expect(deadEnd(state)).toBe(false);
    expect(drop(state, 5)).toBeNull();
    expect(settle(state)).toBeNull();
  });

  it('wins with four up and down', () => {
    const state = rackOf([
      '.......',
      '.......',
      'c......',
      'c......',
      'c.p....',
      'c.p.p.p',
    ]);
    expect(isLost(state)).toBe(true);
    expect(winningLine(state)).toEqual([14, 21, 28, 35]);
    expect(deadEnd(state)).toBe(true);
  });

  it('wins with four on a diagonal, both ways', () => {
    const rising = rackOf([
      '.......',
      '.......',
      '...p...',
      '..pc...',
      '.pcc...',
      'pccp...',
    ]);
    expect(isWon(rising)).toBe(true);
    expect(winningLine(rising)).toEqual([17, 23, 29, 35]);
    const falling = rackOf([
      '.......',
      '.......',
      'c......',
      'pc.....',
      'ppc....',
      'pppc...',
    ]);
    expect(isLost(falling)).toBe(true);
    expect(winningLine(falling)).toEqual([14, 22, 30, 38]);
  });

  it('is a draw when the rack is full with no four', () => {
    const state = rackOf([
      'ppcppcp',
      'ccpccpc',
      'ppcppcp',
      'ccpccpc',
      'ppcppcp',
      'ccpccpc',
    ]);
    expect(winningLine(state)).toBeNull();
    expect(state.board.includes('.')).toBe(false);
    expect(isDraw(state)).toBe(true);
    expect(isWon(state)).toBe(false);
    expect(isLost(state)).toBe(false);
    expect(deadEnd(state)).toBe(true);
    expect(settle(state)).toBeNull();
  });

  it('counts the moves made', () => {
    expect(movesMade(newFourRow(1))).toBe(0);
    expect(movesMade(drop(newFourRow(1), 0)!)).toBe(1);
  });
});

describe('the computer', () => {
  for (const level of ['medium', 'hard'] as const) {
    it(`takes a win when it has one (${level})`, () => {
      // Red also has three in column 0 here, but winning comes first.
      const sure = rackOf(
        [
          '.......',
          '.......',
          '.......',
          '.......',
          'p.p.p..',
          'ccc.pp.',
        ],
        level,
      );
      expect(sure.turn).toBe('computer');
      expect(sure.board[35]).toBe('c');
      const won = settle(sure)!;
      expect(column(won)).toBe(3);
      expect(isLost(won)).toBe(true);
    });

    it(`blocks her win (${level})`, () => {
      const across = rackOf(
        [
          '.......',
          '.......',
          '.......',
          '.......',
          '..c....',
          'cppp...',
        ],
        level,
      );
      expect(across.turn).toBe('computer');
      expect(column(settle(across)!)).toBe(4);

      const upright = rackOf(
        [
          '.......',
          '.......',
          '.......',
          'p......',
          'p...c..',
          'p..c...',
        ],
        level,
      );
      expect(upright.turn).toBe('computer');
      expect(column(settle(upright)!)).toBe(0);
    });
  }

  it('blocks a diagonal threat', () => {
    // Red holds the diagonal (5,0), (4,1), (3,2); the fourth space is the next one up in column 3.
    for (const level of ['medium', 'hard'] as const) {
      const state = rackOf(
        [
          '.......',
          '.......',
          '.......',
          '..pc...',
          '.pcp...',
          'pcpc...',
        ],
        level,
      );
      expect(state.turn).toBe('computer');
      expect(column(settle(state)!)).toBe(3);
    }
  });

  it('never plays into a full column', () => {
    for (const level of LEVELS) {
      // Columns 0 to 5 are full; only column 6 is open.
      const rows = ['ppcppc.', 'ccpccp.', 'ppcppc.', 'ccpccp.', 'ppcppc.', 'ccpccp.'];
      const board = rows.join('');
      let hers = 0;
      let theirs = 0;
      for (const ch of board) {
        if (ch === 'p') {
          hers++;
        } else if (ch === 'c') {
          theirs++;
        }
      }
      expect(hers).toBe(theirs);
      const state: FourRowState = { game: 'fourrow', seed: 3, level, board, turn: 'player', last: 0 };
      const next = settle({ ...state, turn: 'computer' });
      expect(next).not.toBeNull();
      expect(column(next!)).toBe(6);
    }
  });

  it('plays only legal moves through whole games', () => {
    for (const level of LEVELS) {
      for (let seed = 1; seed <= 4; seed++) {
        let state = newFourRow(seed, level);
        let guard = 0;
        while (!isWon(state) && !isLost(state) && !isDraw(state) && guard < 60) {
          guard++;
          if (state.turn === 'player') {
            // She plays the first open column from a seeded spot.
            let next: FourRowState | null = null;
            for (let k = 0; k < COLUMNS && !next; k++) {
              next = drop(state, (seed + guard + k) % COLUMNS);
            }
            expect(next).not.toBeNull();
            state = next!;
          } else {
            const next = settle(state);
            expect(next).not.toBeNull();
            expect(movesMade(next!)).toBe(movesMade(state) + 1);
            state = next!;
          }
        }
        expect(guard).toBeLessThan(60);
      }
    }
  });

  it('gives the same reply to the same state', () => {
    for (const level of LEVELS) {
      let state: FourRowState = drop(newFourRow(9, level), 3)!;
      for (let i = 0; i < 3; i++) {
        const a = settle(state)!;
        const b = settle({ ...state })!;
        expect(a).toEqual(b);
        state = drop(a, i)!;
      }
    }
  });

  it('plays different games from different seeds', () => {
    const replies = new Set<number>();
    for (let seed = 1; seed <= 30; seed++) {
      const state = drop(newFourRow(seed, 'easy'), 3)!;
      replies.add(settle(state)!.last);
    }
    expect(replies.size).toBeGreaterThan(1);
  });

  it('on easy, misses her threat some of the time and sees it some of the time', () => {
    let blocked = 0;
    const games = 60;
    for (let seed = 1; seed <= games; seed++) {
      const state = rackOf(
        [
          '.......',
          '.......',
          '.......',
          '.......',
          '.......',
          'ppp.c..',
        ],
        'easy',
        seed,
      );
      expect(state.turn).toBe('computer');
      if (column(settle(state)!) === 3) {
        blocked++;
      }
    }
    // Blocks about half the time, plus the times its random pick lands there.
    expect(blocked).toBeGreaterThan(games * 0.3);
    expect(blocked).toBeLessThan(games * 0.85);
  });

  it('on easy, takes a win when it has one', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const state = rackOf(
        [
          '.......',
          '.......',
          '.......',
          '.......',
          'p.p.p..',
          'ccc.pp.',
        ],
        'easy',
        seed,
      );
      expect(isLost(settle(state)!)).toBe(true);
    }
  });

  it('is quick on hard', () => {
    const lines: number[][] = [
      [],
      [3],
      [3, 3],
      [3, 2, 4],
      [3, 3, 2, 2, 4],
      [3, 4, 2, 5, 1, 3],
      [0, 6, 1, 5, 3, 3, 2, 4],
    ];
    for (const columns of lines) {
      // Build a position by letting her play and the computer answer along the way, then time the next reply.
      let state = newFourRow(7, 'hard');
      for (const col of columns) {
        const mine = drop(state, col) ?? drop(state, 3) ?? drop(state, 0);
        if (!mine) {
          break;
        }
        const reply = settle(mine);
        if (!reply) {
          state = mine;
          break;
        }
        state = reply;
      }
      const start = performance.now();
      let next = state;
      if (state.turn === 'player') {
        const mine = drop(state, 2) ?? drop(state, 3);
        if (mine) {
          next = mine;
        }
      }
      const reply = settle(next);
      const took = performance.now() - start;
      if (reply) {
        expect(movesMade(reply)).toBe(movesMade(next) + 1);
      }
      expect(took).toBeLessThan(600);
    }
  });
});

describe('Four in a Row saves', () => {
  it('round-trips through its save', () => {
    let state = drop(newFourRow(42, 'hard'), 3)!;
    state = settle(state)!;
    state = drop(state, 2)!;
    const back = decodeFourRow(encodeFourRow(state), state.seed);
    expect(back).toEqual(state);
    const fresh = newFourRow(8, 'easy');
    expect(decodeFourRow(encodeFourRow(fresh), 8)).toEqual(fresh);
  });

  it('rejects damaged saves', () => {
    const good = encodeFourRow(drop(newFourRow(1, 'medium'), 3)!);
    expect(() => decodeFourRow({ ...good, v: 'impossible' }, 1)).toThrow();
    expect(() => decodeFourRow({ ...good, b: 'p' }, 1)).toThrow();
    expect(() => decodeFourRow({ ...good, b: 5 }, 1)).toThrow();
    expect(() => decodeFourRow({ ...good, b: 'x'.repeat(42) }, 1)).toThrow();
    expect(() => decodeFourRow({ ...good, t: 'x' }, 1)).toThrow();
    expect(() => decodeFourRow({ ...good, t: 'p' }, 1)).toThrow();
    expect(() => decodeFourRow({ ...good, l: 99 }, 1)).toThrow();
    expect(() => decodeFourRow({ ...good, l: 0 }, 1)).toThrow();
    expect(() => decodeFourRow({ ...good, l: '38' }, 1)).toThrow();
    // A counter hanging over an empty space.
    const floating = '.'.repeat(21) + 'p' + '.'.repeat(20);
    expect(() => decodeFourRow({ v: 'easy', b: floating, t: 'c', l: 21 }, 1)).toThrow();
    // A last counter on an empty rack.
    expect(() => decodeFourRow({ v: 'easy', b: '.'.repeat(42), t: 'p', l: 3 }, 1)).toThrow();
    // Four for both sides.
    const both = ['.......', '.......', '.......', '.......', 'cccc...', 'pppp...'].join('');
    expect(() => decodeFourRow({ v: 'easy', b: both, t: 'p', l: 28 }, 1)).toThrow();
    expect(ROWS * COLUMNS).toBe(CELLS);
  });
});
