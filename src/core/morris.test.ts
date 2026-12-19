import { describe, expect, it } from 'vitest';
import { mulberry32 } from './cards';
import {
  ADJACENT,
  COMPUTER,
  DRAW_QUIET,
  EMPTY,
  LEVELS,
  MILLS,
  MILLS_AT,
  PLAYER,
  POINTS,
  POINT_XY,
  canFly,
  countOn,
  deadEnd,
  decodeMorris,
  encodeMorris,
  inMill,
  isDraw,
  isLost,
  isWon,
  millsThrough,
  moveFrom,
  movesFor,
  newMorris,
  outcome,
  placeAt,
  settle,
  take,
  takeable,
  totalOf,
  type MorrisLevel,
  type MorrisState,
} from './morris';

/** A game in the middle: `p` and `c` list the points each side holds. */
function position(
  p: number[],
  c: number[],
  extra: Partial<MorrisState> = {},
  level: MorrisLevel = 'medium',
): MorrisState {
  const cells = Array.from({ length: POINTS }, () => EMPTY);
  for (const point of p) {
    cells[point] = PLAYER;
  }
  for (const point of c) {
    cells[point] = COMPUTER;
  }
  return { ...newMorris(3, level), board: cells.join(''), inHand: [0, 0], ...extra };
}

/** Every move she could make right now. */
function playerMoves(state: MorrisState): MorrisState[] {
  const found: MorrisState[] = [];
  if (state.taking) {
    for (const point of takeable(state)) {
      const next = take(state, point);
      if (next) {
        found.push(next);
      }
    }
    return found;
  }
  if (state.inHand[0] > 0) {
    for (let point = 0; point < POINTS; point++) {
      const next = placeAt(state, point);
      if (next) {
        found.push(next);
      }
    }
    return found;
  }
  for (let from = 0; from < POINTS; from++) {
    for (const to of movesFor(state, from)) {
      const next = moveFrom(state, from, to);
      if (next) {
        found.push(next);
      }
    }
  }
  return found;
}

/** Checks that `after` is something the computer could legally do from `before`. */
function expectLegalStep(before: MorrisState, after: MorrisState): void {
  const changed: number[] = [];
  for (let i = 0; i < POINTS; i++) {
    if (before.board[i] !== after.board[i]) {
      changed.push(i);
    }
  }
  if (before.taking) {
    expect(changed).toHaveLength(1);
    expect(before.board[changed[0]]).toBe(PLAYER);
    expect(takeable(before)).toContain(changed[0]);
    expect(after.board[changed[0]]).toBe(EMPTY);
    return;
  }
  expect(after.last).not.toBeNull();
  const { from, to } = after.last!;
  expect(before.board[to]).toBe(EMPTY);
  expect(after.board[to]).toBe(COMPUTER);
  if (before.inHand[1] > 0) {
    expect(from).toBe(-1);
    expect(changed).toEqual([to]);
    expect(after.inHand[1]).toBe(before.inHand[1] - 1);
  } else {
    expect(before.board[from]).toBe(COMPUTER);
    expect(after.board[from]).toBe(EMPTY);
    expect(changed.sort()).toEqual([from, to].sort());
    if (!canFly(before, 'computer')) {
      expect(ADJACENT[from]).toContain(to);
    }
  }
}

describe('the board', () => {
  it('has 24 points with 16 mills, two through every point', () => {
    expect(POINTS).toBe(24);
    expect(POINT_XY).toHaveLength(24);
    expect(MILLS).toHaveLength(16);
    for (let point = 0; point < POINTS; point++) {
      expect(MILLS_AT[point]).toHaveLength(2);
    }
    for (const line of MILLS) {
      expect(new Set(line).size).toBe(3);
    }
  });

  it('joins points both ways and in the right numbers', () => {
    let lines = 0;
    for (let a = 0; a < POINTS; a++) {
      for (const b of ADJACENT[a]) {
        expect(ADJACENT[b]).toContain(a);
        lines++;
      }
      const corner = a % 2 === 0;
      const ring = Math.floor(a / 8);
      if (corner) {
        expect(ADJACENT[a]).toHaveLength(2);
      } else if (ring === 1) {
        expect(ADJACENT[a]).toHaveLength(4);
      } else {
        expect(ADJACENT[a]).toHaveLength(3);
      }
    }
    expect(lines / 2).toBe(32);
  });

  it('puts the points where the squares are', () => {
    expect(POINT_XY[0]).toEqual([0, 0]);
    expect(POINT_XY[4]).toEqual([6, 6]);
    expect(POINT_XY[8]).toEqual([1, 1]);
    expect(POINT_XY[23]).toEqual([2, 3]);
    expect(POINT_XY[17]).toEqual([3, 2]);
    // every mill is a straight line on the picture
    for (const [a, b, c] of MILLS) {
      const [ax, ay] = POINT_XY[a];
      const [bx, by] = POINT_XY[b];
      const [cx, cy] = POINT_XY[c];
      expect((bx - ax) * (cy - ay) - (by - ay) * (cx - ax)).toBe(0);
    }
  });
});

describe('placing', () => {
  it('starts empty with nine each and her turn', () => {
    const state = newMorris(5, 'easy');
    expect(state.board).toBe(EMPTY.repeat(24));
    expect(state.inHand).toEqual([9, 9]);
    expect(state.turn).toBe('player');
    expect(LEVELS).toEqual(['easy', 'medium', 'hard']);
  });

  it('puts a piece down and passes the turn', () => {
    const next = placeAt(newMorris(5), 4)!;
    expect(next.board[4]).toBe(PLAYER);
    expect(next.inHand).toEqual([8, 9]);
    expect(next.turn).toBe('computer');
    expect(next.last).toEqual({ from: -1, to: 4 });
    expect(next.ply).toBe(1);
  });

  it('refuses an occupied point, a bad point, or the computer’s turn', () => {
    const one = placeAt(newMorris(5), 4)!;
    expect(placeAt(one, 5)).toBeNull();
    const two = settle({ ...one, level: 'easy' })!;
    const taken = two.last!.to;
    expect(placeAt(two, taken)).toBeNull();
    expect(placeAt(newMorris(5), 24)).toBeNull();
    expect(placeAt(newMorris(5), -1)).toBeNull();
  });

  it('does not allow placing once her pieces are down', () => {
    const state = position([0, 1, 2], [10, 11, 12]);
    expect(placeAt(state, 5)).toBeNull();
  });
});

describe('mills and taking', () => {
  it('makes her wait to take after a mill', () => {
    const state = position([0, 1], [10, 12, 14], { inHand: [5, 5] });
    const next = placeAt(state, 2)!;
    expect(next.taking).toBe(true);
    expect(next.turn).toBe('player');
    expect(millsThrough(next.board, 2)).toHaveLength(1);
    expect(takeable(next).sort((a, b) => a - b)).toEqual([10, 12, 14]);
    expect(placeAt(next, 5)).toBeNull();
    expect(moveFrom(next, 0, 7)).toBeNull();
  });

  it('takes a piece and passes the turn', () => {
    const state = position([0, 1], [10, 12, 14], { inHand: [5, 5] });
    const waiting = placeAt(state, 2)!;
    const done = take(waiting, 12)!;
    expect(done.board[12]).toBe(EMPTY);
    expect(countOn(done.board, COMPUTER)).toBe(2);
    expect(done.taking).toBe(false);
    expect(done.turn).toBe('computer');
    expect(take(done, 10)).toBeNull();
    expect(take(waiting, 0)).toBeNull();
    expect(take(waiting, 5)).toBeNull();
  });

  it('only lets her take pieces that are not in a mill, unless all are', () => {
    // computer holds the whole top of the middle square (8, 9, 10) and a loose piece at 20
    const waiting = position([0, 1, 2], [8, 9, 10, 20], { inHand: [4, 5], taking: true, turn: 'player' });
    expect(takeable(waiting)).toEqual([20]);
    expect(take(waiting, 9)).toBeNull();
    const all = position([0, 1, 2], [8, 9, 10], { inHand: [5, 6], taking: true, turn: 'player' });
    expect(takeable(all).sort((a, b) => a - b)).toEqual([8, 9, 10]);
    expect(take(all, 9)).not.toBeNull();
  });

  it('knows which pieces are in a mill', () => {
    const state = position([], [8, 9, 10, 20]);
    expect(inMill(state.board, 9)).toBe(true);
    expect(inMill(state.board, 20)).toBe(false);
    expect(inMill(state.board, 3)).toBe(false);
  });

  it('counts a mill made by moving', () => {
    // 0 and 1 are hers; the piece at 3 slides to 2 to close the top line
    const state = position([0, 1, 3, 12], [16, 18, 20, 22]);
    const next = moveFrom(state, 3, 2)!;
    expect(next.taking).toBe(true);
    expect(next.quiet).toBe(1);
    const done = take(next, 16)!;
    expect(done.quiet).toBe(0);
    expect(done.board[16]).toBe(EMPTY);
  });
});

describe('moving and flying', () => {
  it('slides along a line to an empty neighbour only', () => {
    const state = position([0, 12, 20, 18], [5, 6, 21, 22]);
    expect(movesFor(state, 0).sort((a, b) => a - b)).toEqual([1, 7]);
    expect(moveFrom(state, 0, 1)).not.toBeNull();
    expect(moveFrom(state, 0, 2)).toBeNull(); // not a neighbour
    expect(moveFrom(state, 0, 8)).toBeNull();
    expect(moveFrom(state, 5, 4)).toBeNull(); // not hers
    expect(moveFrom(state, 1, 2)).toBeNull(); // empty
    expect(movesFor(state, 5)).toEqual([]);
    const next = moveFrom(state, 0, 1)!;
    expect(next.board[0]).toBe(EMPTY);
    expect(next.board[1]).toBe(PLAYER);
    expect(next.turn).toBe('computer');
    expect(next.last).toEqual({ from: 0, to: 1 });
  });

  it('does not let a piece slide onto another piece', () => {
    const state = position([0, 1, 12, 20], [7, 21, 22, 23]);
    expect(movesFor(state, 0)).toEqual([]);
    expect(moveFrom(state, 0, 1)).toBeNull();
    expect(moveFrom(state, 0, 7)).toBeNull();
  });

  it('lets a side with three pieces jump anywhere empty', () => {
    const state = position([0, 12, 20], [5, 6, 21, 22]);
    expect(canFly(state, 'player')).toBe(true);
    expect(canFly(state, 'computer')).toBe(false);
    expect(movesFor(state, 0)).toHaveLength(24 - 7);
    const jumped = moveFrom(state, 0, 17)!;
    expect(jumped.board[17]).toBe(PLAYER);
    expect(moveFrom(state, 0, 5)).toBeNull();
  });

  it('does not let her move while it is the computer’s turn', () => {
    const state = position([0, 12, 20, 3], [5, 6, 21, 22], { turn: 'computer' });
    expect(movesFor(state, 0)).toEqual([]);
    expect(moveFrom(state, 0, 1)).toBeNull();
  });
});

describe('the end of the game', () => {
  it('is won when the computer is down to two pieces', () => {
    // she has 0, 1, 2 in a row already: it is her turn to take
    const waiting = position([0, 1, 2], [10, 12, 14], { taking: true });
    expect(outcome(waiting)).toBeNull();
    const done = take(waiting, 12)!;
    expect(outcome(done)).toBe('player');
    expect(isWon(done)).toBe(true);
    expect(deadEnd(done)).toBe(false);
    expect(placeAt(done, 5)).toBeNull();
  });

  it('is lost when she is down to two pieces', () => {
    const state = position([0, 4], [10, 12, 14], { turn: 'computer' });
    expect(isLost(state)).toBe(true);
    expect(deadEnd(state)).toBe(true);
    expect(settle(state)).toBeNull();
  });

  it('does not count pieces still in hand as lost', () => {
    const state = position([0, 4], [10, 12, 14], { inHand: [3, 4], turn: 'player' });
    expect(outcome(state)).toBeNull();
    expect(totalOf(state, 'player')).toBe(5);
  });

  it('is lost when she cannot move, and won when the computer cannot', () => {
    const boxedIn = position([0, 2, 4, 6], [1, 3, 5, 7], { turn: 'player' });
    expect(isLost(boxedIn)).toBe(true);
    const theirs = position([1, 3, 5, 7], [0, 2, 4, 6], { turn: 'computer' });
    expect(isWon(theirs)).toBe(true);
    expect(settle(theirs)).toBeNull();
    // a side with three pieces can always jump, so it is never blocked
    const flying = position([1, 3, 5], [0, 2, 4, 6, 7], { turn: 'player' });
    expect(outcome(flying)).toBeNull();
  });

  it('is a draw after 50 moves with no piece taken', () => {
    const state = position([0, 12, 20, 3], [5, 6, 21, 22], { quiet: DRAW_QUIET - 1 });
    expect(outcome(state)).toBeNull();
    const next = moveFrom(state, 0, 1)!;
    expect(next.quiet).toBe(DRAW_QUIET);
    expect(isDraw(next)).toBe(true);
    expect(deadEnd(next)).toBe(true);
    expect(isWon(next)).toBe(false);
    expect(isLost(next)).toBe(false);
    expect(settle({ ...next, turn: 'computer' })).toBeNull();
  });

  it('starts counting quiet moves only in the moving stage, and resets on a take', () => {
    const state = newMorris(1);
    const next = placeAt(state, 0)!;
    expect(next.quiet).toBe(0);
    const moving = position([0, 12, 20, 3], [5, 6, 21, 22], { quiet: 7 });
    expect(moveFrom(moving, 0, 1)!.quiet).toBe(8);
  });
});

describe('the computer', () => {
  for (const level of LEVELS) {
    it(`plays only legal steps at ${level}, to the end of a game`, () => {
      for (const seed of [1, 2]) {
        let state = newMorris(seed, level);
        const random = mulberry32(seed * 11 + 5);
        let steps = 0;
        while (outcome(state) === null && steps < 700) {
          steps++;
          if (state.turn === 'player') {
            const options = playerMoves(state);
            expect(options.length).toBeGreaterThan(0);
            state = options[Math.floor(random() * options.length)];
          } else {
            const next = settle(state);
            expect(next).not.toBeNull();
            expectLegalStep(state, next!);
            state = next!;
          }
        }
        expect(outcome(state)).not.toBeNull();
        expect(settle(state)).toBeNull();
      }
    }, 60000);

    it(`completes a mill when it can at ${level}`, () => {
      // the computer holds 0 and 1 and takes 2
      const state = position([10, 12, 18], [0, 1, 20], { inHand: [4, 5], turn: 'computer' }, level);
      const next = settle(state)!;
      expect(next.board[2]).toBe(COMPUTER);
      expect(next.taking).toBe(true);
      expect(next.turn).toBe('computer');
      const taken = settle(next)!;
      expect(takeable(next)).toContain(PLAYER_POINTS.find((p) => next.board[p] === PLAYER && taken.board[p] === EMPTY));
      expect(taken.turn).toBe('player');
      expect(totalOf(taken, 'player')).toBe(totalOf(state, 'player') - 1);
    });

    it(`completes a mill by moving at ${level}`, () => {
      // 0 and 1 are the computer's; the piece at 3 slides to 2
      const state = position([10, 12, 20, 22], [0, 1, 3, 16], { turn: 'computer' }, level);
      const next = settle(state)!;
      expect(next.last).toEqual({ from: 3, to: 2 });
      expect(next.taking).toBe(true);
    });

    it(`is the same every time for the same game at ${level}`, () => {
      const state = placeAt(newMorris(9, level), 9)!;
      expect(settle(state)).toEqual(settle(state));
      const later = position([10, 12, 20, 22], [0, 1, 3, 16], { turn: 'computer' }, level);
      expect(settle(later)).toEqual(settle(later));
    });
  }

  for (const level of ['medium', 'hard'] as const) {
    it(`blocks her two in a row while placing at ${level}`, () => {
      // she holds 0 and 1: the computer must take 2
      const state = position([0, 1], [10], { inHand: [7, 8], turn: 'computer' }, level);
      const next = settle(state)!;
      expect(next.board[2]).toBe(COMPUTER);
    });

    it(`blocks a mill she could make by sliding at ${level}`, () => {
      // she holds 0 and 1, and the piece at 3 could slide to 2; the computer can slide 4's neighbour in
      // to 2 from 3... so give it a piece at 3's other side: its piece at 10 can't reach, but 3 is hers.
      // The computer's piece at 2's other neighbour is none, so it must occupy 2 by jumping (it has three).
      const state = position([0, 1, 3, 20], [10, 14, 22], { turn: 'computer' }, level);
      expect(canFly(state, 'computer')).toBe(true);
      const next = settle(state)!;
      expect(next.board[2]).toBe(COMPUTER);
    });
  }

  it('medium takes a piece that is part of her line of two when it can', () => {
    const state = position([0, 1, 13, 23], [10, 12, 14, 16], { taking: true, turn: 'computer' }, 'medium');
    const next = settle(state)!;
    expect([0, 1]).toContain(PLAYER_POINTS.find((p) => state.board[p] === PLAYER && next.board[p] === EMPTY));
  });

  it('is quick on the hard level', () => {
    // sample positions from a game: placing, moving and jumping
    const samples: MorrisState[] = [];
    let state = newMorris(4, 'hard');
    const random = mulberry32(99);
    let steps = 0;
    while (outcome(state) === null && steps < 120) {
      steps++;
      if (state.turn === 'player') {
        const options = playerMoves(state);
        state = options[Math.floor(random() * options.length)];
      } else {
        if (steps % 3 === 0 || state.inHand[1] === 8 || state.inHand[1] === 9) {
          samples.push(state);
        }
        state = settle({ ...state, level: 'easy' })!;
      }
    }
    samples.push(position([0, 12, 20], [1, 3, 5, 7, 9, 11], { turn: 'computer' }, 'hard'));
    samples.push(position([0, 12, 20, 22], [1, 3, 5], { turn: 'computer' }, 'hard'));
    samples.push(placeAt(newMorris(2, 'hard'), 9)!);
    expect(samples.length).toBeGreaterThan(5);
    let worst = 0;
    for (const sample of samples) {
      const hard = { ...sample, level: 'hard' as const };
      const started = Date.now();
      const next = settle(hard);
      worst = Math.max(worst, Date.now() - started);
      expect(next).not.toBeNull();
    }
    expect(worst).toBeLessThan(600);
  }, 60000);

  it('plays differently in different games', () => {
    const replies = new Set<number>();
    for (let seed = 1; seed <= 12; seed++) {
      const state = placeAt(newMorris(seed, 'easy'), 9)!;
      replies.add(settle(state)!.last!.to);
    }
    expect(replies.size).toBeGreaterThan(1);
  });
});

const PLAYER_POINTS = Array.from({ length: POINTS }, (_, i) => i);

describe('saving', () => {
  it('round trips a game in the middle', () => {
    let state = newMorris(21, 'medium');
    const random = mulberry32(8);
    for (let i = 0; i < 40 && outcome(state) === null; i++) {
      if (state.turn === 'player') {
        const options = playerMoves(state);
        state = options[Math.floor(random() * options.length)];
      } else {
        state = settle(state)!;
      }
      expect(decodeMorris(encodeMorris(state), state.seed)).toEqual(state);
    }
  });

  it('round trips a game waiting for her to take', () => {
    const state = position([0, 1], [10, 12, 14], { inHand: [5, 5] });
    const waiting = placeAt(state, 2)!;
    expect(decodeMorris(encodeMorris(waiting), waiting.seed)).toEqual(waiting);
    const fresh = newMorris(5, 'hard');
    expect(decodeMorris(encodeMorris(fresh), 5)).toEqual(fresh);
  });

  it('survives JSON', () => {
    const state = placeAt(newMorris(6, 'easy'), 3)!;
    const raw = JSON.parse(JSON.stringify(encodeMorris(state)));
    expect(decodeMorris(raw, 6)).toEqual(state);
  });

  it('refuses a damaged save', () => {
    const good = encodeMorris(placeAt(newMorris(6, 'easy'), 3)!);
    const bad: Record<string, unknown>[] = [
      { ...good, v: 'impossible' },
      { ...good, b: 'p' },
      { ...good, b: 'x'.repeat(24) },
      { ...good, b: 5 },
      { ...good, h: [8] },
      { ...good, h: [8, 10] },
      { ...good, h: [8, 1.5] },
      { ...good, h: 'no' },
      { ...good, t: 'x' },
      { ...good, k: 2 },
      { ...good, k: 1 },
      { ...good, q: 51 },
      { ...good, q: 3 },
      { ...good, q: -1 },
      { ...good, n: 'a' },
      { ...good, l: [3] },
      { ...good, l: [3, 30] },
      { ...good, l: [-2, 3] },
      // a whole extra piece
      { ...good, b: 'pp' + 'p'.repeat(8) + '.'.repeat(14), h: [8, 9] },
      // her turn, but the hands say it is the computer's
      { ...good, t: 'p' },
      {},
    ];
    for (const raw of bad) {
      expect(() => decodeMorris(raw, 6)).toThrow();
    }
  });
});
