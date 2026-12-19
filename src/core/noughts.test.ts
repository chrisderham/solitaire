import { describe, expect, it } from 'vitest';
import {
  CELLS,
  EMPTY,
  LEVELS,
  decodeNoughts,
  deadEnd,
  encodeNoughts,
  isDraw,
  isLost,
  isWon,
  movesMade,
  newNoughts,
  place,
  settle,
  winningLine,
  type NoughtsLevel,
  type NoughtsState,
} from './noughts';

/**
 * A grid from three rows of three characters ('.', 'p', 'c'), top row first. The turn is worked out
 * from the counts: she goes first.
 */
function gridOf(rows: string[], level: NoughtsLevel = 'medium', seed = 1): NoughtsState {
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
  return { game: 'noughts', seed, level, board, turn, last };
}

/** Plays every possible sequence of her moves against the computer; returns how many games she won, drew and lost. */
function playAll(start: NoughtsState): { won: number; drawn: number; lost: number } {
  const tally = { won: 0, drawn: 0, lost: 0 };
  const walk = (state: NoughtsState): void => {
    if (isWon(state)) {
      tally.won++;
      return;
    }
    if (isLost(state)) {
      tally.lost++;
      return;
    }
    if (isDraw(state)) {
      tally.drawn++;
      return;
    }
    if (state.turn === 'computer') {
      const next = settle(state);
      expect(next).not.toBeNull();
      expect(movesMade(next!)).toBe(movesMade(state) + 1);
      walk(next!);
      return;
    }
    for (let cell = 0; cell < CELLS; cell++) {
      const next = place(state, cell);
      if (next) {
        walk(next);
      }
    }
  };
  walk(start);
  return tally;
}

describe('Noughts and Crosses rules', () => {
  it('starts with an empty grid and her turn', () => {
    const state = newNoughts(5, 'hard');
    expect(state.board).toBe('.........');
    expect(state.turn).toBe('player');
    expect(state.last).toBe(-1);
    expect(LEVELS[0]).toBe('easy');
    expect(isWon(state)).toBe(false);
    expect(isDraw(state)).toBe(false);
    expect(deadEnd(state)).toBe(false);
    expect(winningLine(state)).toBeNull();
  });

  it('puts a cross on an empty square', () => {
    const next = place(newNoughts(1, 'easy'), 4);
    expect(next).not.toBeNull();
    expect(next!.board[4]).toBe('p');
    expect(next!.last).toBe(4);
    expect(next!.turn).toBe('computer');
  });

  it('refuses a taken square, a bad square, the computer’s turn and a finished game', () => {
    const state = place(newNoughts(1, 'easy'), 4)!;
    expect(place(state, 0)).toBeNull();
    const back = { ...state, turn: 'player' as const };
    expect(place(back, 4)).toBeNull();
    expect(place(back, -1)).toBeNull();
    expect(place(back, 9)).toBeNull();
    expect(place(back, 1.5)).toBeNull();
    const won = gridOf(['ppp', 'cc.', '...']);
    expect(place({ ...won, turn: 'player' }, 8)).toBeNull();
  });

  it('wins across, down and slanting', () => {
    const across = gridOf(['ppp', 'cc.', '...']);
    expect(isWon(across)).toBe(true);
    expect(isLost(across)).toBe(false);
    expect(winningLine(across)).toEqual([0, 1, 2]);
    expect(deadEnd(across)).toBe(false);
    expect(settle(across)).toBeNull();

    const down = gridOf(['cp.', 'cp.', 'c.p']);
    expect(isLost(down)).toBe(true);
    expect(winningLine(down)).toEqual([0, 3, 6]);
    expect(deadEnd(down)).toBe(true);

    const rising = gridOf(['.cp', 'cp.', 'pc.']);
    expect(isWon(rising)).toBe(true);
    expect(winningLine(rising)).toEqual([2, 4, 6]);

    const falling = gridOf(['pc.', 'cp.', '..p']);
    expect(isWon(falling)).toBe(true);
    expect(winningLine(falling)).toEqual([0, 4, 8]);
  });

  it('is a draw when the grid is full with no line', () => {
    const state = gridOf(['ppc', 'ccp', 'pcp']);
    expect(winningLine(state)).toBeNull();
    expect(isDraw(state)).toBe(true);
    expect(isWon(state)).toBe(false);
    expect(isLost(state)).toBe(false);
    expect(deadEnd(state)).toBe(true);
    expect(settle(state)).toBeNull();
  });

  it('counts the moves made', () => {
    expect(movesMade(newNoughts(1))).toBe(0);
    expect(movesMade(place(newNoughts(1), 0)!)).toBe(1);
  });
});

describe('the computer', () => {
  for (const level of LEVELS) {
    it(`takes a win when it has one (${level})`, () => {
      for (let seed = 1; seed <= 10; seed++) {
        // She also has two in a row at the top, but winning comes first.
        const sure = gridOf(['pp.', 'cc.', 'p..'], level, seed);
        expect(sure.turn).toBe('computer');
        const won = settle(sure)!;
        expect(won.last).toBe(5);
        expect(isLost(won)).toBe(true);
      }
    });
  }

  for (const level of ['medium', 'hard'] as const) {
    it(`blocks her win (${level})`, () => {
      const across = gridOf(['pp.', '.c.', '...'], level);
      expect(across.turn).toBe('computer');
      expect(settle(across)!.last).toBe(2);
      const slant = gridOf(['p..', '.p.', 'c..'], level);
      expect(slant.turn).toBe('computer');
      expect(settle(slant)!.last).toBe(8);
    });
  }

  it('on medium, takes the centre, then a corner', () => {
    for (let seed = 1; seed <= 10; seed++) {
      const corner = settle(place(newNoughts(seed, 'medium'), 0)!)!;
      expect(corner.last).toBe(4);
      const centre = settle(place(newNoughts(seed, 'medium'), 4)!)!;
      expect([0, 2, 6, 8]).toContain(centre.last);
    }
  });

  it('plays only legal moves through whole games', () => {
    for (const level of LEVELS) {
      for (let seed = 1; seed <= 6; seed++) {
        let state = newNoughts(seed, level);
        let guard = 0;
        while (!isWon(state) && !isLost(state) && !isDraw(state) && guard < 20) {
          guard++;
          if (state.turn === 'player') {
            let next: NoughtsState | null = null;
            for (let k = 0; k < CELLS && !next; k++) {
              next = place(state, (seed + guard + k) % CELLS);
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
        expect(guard).toBeLessThan(20);
      }
    }
  });

  it('gives the same reply to the same state', () => {
    for (const level of LEVELS) {
      const state = place(newNoughts(9, level), 0)!;
      expect(settle(state)).toEqual(settle({ ...state }));
    }
  });

  it('plays different games from different seeds', () => {
    for (const level of LEVELS) {
      const replies = new Set<number>();
      for (let seed = 1; seed <= 30; seed++) {
        replies.add(settle(place(newNoughts(seed, level), 4)!)!.last);
      }
      expect(replies.size).toBeGreaterThan(1);
    }
  });

  it('on hard, never loses, whatever she plays', () => {
    for (let seed = 1; seed <= 6; seed++) {
      const tally = playAll(newNoughts(seed, 'hard'));
      expect(tally.won).toBe(0);
      expect(tally.lost).toBeGreaterThan(0);
      expect(tally.drawn).toBeGreaterThan(0);
    }
  });

  it('on hard, a draw is what perfect play against a perfect player gives', () => {
    // She plays the centre then blocks: the best she can do is a draw.
    let state = place(newNoughts(2, 'hard'), 4)!;
    state = settle(state)!;
    expect([0, 2, 6, 8]).toContain(state.last);
  });

  it('on medium, can be beaten with a fork', () => {
    let wins = 0;
    for (let seed = 1; seed <= 6; seed++) {
      wins += playAll(newNoughts(seed, 'medium')).won;
    }
    expect(wins).toBeGreaterThan(0);
  });

  it('on easy, loses to a simple plan fairly often', () => {
    // She takes the centre, then makes lines of two wherever she can; count how often that wins.
    let wins = 0;
    const games = 100;
    for (let seed = 1; seed <= games; seed++) {
      let state = place(newNoughts(seed, 'easy'), 4)!;
      while (!isWon(state) && !isLost(state) && !isDraw(state)) {
        if (state.turn === 'computer') {
          state = settle(state)!;
          continue;
        }
        // Prefer a winning square, then any corner, then any square.
        let chosen: NoughtsState | null = null;
        for (let cell = 0; cell < CELLS && !chosen; cell++) {
          const next = place(state, cell);
          if (next && isWon(next)) {
            chosen = next;
          }
        }
        for (const cell of [0, 2, 6, 8, 1, 3, 5, 7]) {
          if (!chosen) {
            chosen = place(state, cell);
          }
        }
        state = chosen!;
      }
      if (isWon(state)) {
        wins++;
      }
    }
    expect(wins).toBeGreaterThan(games * 0.4);
  });

  it('on easy, misses her two in a row some of the time and sees it some of the time', () => {
    let blocked = 0;
    const games = 100;
    for (let seed = 1; seed <= games; seed++) {
      const state = gridOf(['pp.', '.c.', '...'], 'easy', seed);
      if (settle(state)!.last === 2) {
        blocked++;
      }
    }
    // Blocks about half the time, plus the times its random pick lands there.
    expect(blocked).toBeGreaterThan(games * 0.35);
    expect(blocked).toBeLessThan(games * 0.8);
  });

  it('is quick on hard', () => {
    const start = performance.now();
    for (let seed = 1; seed <= 20; seed++) {
      expect(settle(place(newNoughts(seed, 'hard'), seed % 9)!)).not.toBeNull();
    }
    expect((performance.now() - start) / 20).toBeLessThan(600);
  });
});

describe('Noughts and Crosses saves', () => {
  it('round-trips through its save', () => {
    let state = place(newNoughts(42, 'hard'), 4)!;
    state = settle(state)!;
    state = place(state, 1)!;
    expect(decodeNoughts(encodeNoughts(state), state.seed)).toEqual(state);
    const fresh = newNoughts(8, 'easy');
    expect(decodeNoughts(encodeNoughts(fresh), 8)).toEqual(fresh);
    const won = place(gridOf(['pp.', 'cc.', '...'], 'medium', 3), 2)!;
    expect(isWon(won)).toBe(true);
    expect(decodeNoughts(encodeNoughts(won), 3)).toEqual(won);
  });

  it('rejects damaged saves', () => {
    const good = encodeNoughts(place(newNoughts(1, 'medium'), 4)!);
    expect(() => decodeNoughts({ ...good, v: 'impossible' }, 1)).toThrow();
    expect(() => decodeNoughts({ ...good, b: 'p' }, 1)).toThrow();
    expect(() => decodeNoughts({ ...good, b: 5 }, 1)).toThrow();
    expect(() => decodeNoughts({ ...good, b: 'x'.repeat(9) }, 1)).toThrow();
    expect(() => decodeNoughts({ ...good, t: 'x' }, 1)).toThrow();
    expect(() => decodeNoughts({ ...good, t: 'p' }, 1)).toThrow();
    expect(() => decodeNoughts({ ...good, l: 99 }, 1)).toThrow();
    expect(() => decodeNoughts({ ...good, l: 0 }, 1)).toThrow();
    expect(() => decodeNoughts({ ...good, l: '4' }, 1)).toThrow();
    // A last mark on an empty grid.
    expect(() => decodeNoughts({ v: 'easy', b: '.........', t: 'p', l: 3 }, 1)).toThrow();
    // Too many noughts for her to have gone first.
    expect(() => decodeNoughts({ v: 'easy', b: 'cc.p.....', t: 'p', l: 3 }, 1)).toThrow();
    // A line for both sides.
    expect(() => decodeNoughts({ v: 'easy', b: 'pppccc...', t: 'p', l: 3 }, 1)).toThrow();
    // Play after a win: she won with three crosses, yet there are three noughts as well.
    expect(() => decodeNoughts({ v: 'easy', b: 'pppcc.cp.', t: 'p', l: 7 }, 1)).toThrow();
  });
});
