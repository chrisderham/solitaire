import { describe, expect, it } from 'vitest';
import { mulberry32 } from './cards';
import {
  COMPUTER,
  EMPTY,
  LEVELS,
  PLAYER,
  acrossRail,
  addRail,
  boardSize,
  boxSides,
  boxesOfRail,
  counts,
  deadEnd,
  decodeDots,
  downRail,
  encodeDots,
  isDraw,
  isLost,
  isOver,
  isWon,
  newDots,
  railCount,
  railPlace,
  railsDrawn,
  settle,
  type DotsLevel,
  type DotsState,
  type DotsTurn,
} from './dots';

/** A game with exactly these rails down (as hers), the pens they close claimed for her. */
function position(level: DotsLevel, drawn: readonly number[], turn: DotsTurn = 'player'): DotsState {
  const base = newDots(1, level);
  const n = boardSize(level);
  const rails = base.rails.split('');
  for (const rail of drawn) {
    rails[rail] = PLAYER;
  }
  const boxes = base.boxes.split('');
  for (let box = 0; box < boxes.length; box++) {
    if (boxSides(n, box).every((side) => rails[side] !== EMPTY)) {
      boxes[box] = PLAYER;
    }
  }
  return { ...base, rails: rails.join(''), boxes: boxes.join(''), turn, last: drawn.length > 0 ? drawn[drawn.length - 1] : -1 };
}

/** A game with every rail down except these. */
function allBut(level: DotsLevel, missing: readonly number[], turn: DotsTurn = 'player'): DotsState {
  const missingSet = new Set(missing);
  const drawn: number[] = [];
  for (let rail = 0; rail < railCount(boardSize(level)); rail++) {
    if (!missingSet.has(rail)) {
      drawn.push(rail);
    }
  }
  return position(level, drawn, turn);
}

function emptyRails(state: DotsState): number[] {
  const found: number[] = [];
  for (let rail = 0; rail < state.rails.length; rail++) {
    if (state.rails[rail] === EMPTY) {
      found.push(rail);
    }
  }
  return found;
}

function sidesDrawn(state: DotsState, box: number): number {
  const n = boardSize(state.level);
  return boxSides(n, box).filter((side) => state.rails[side] !== EMPTY).length;
}

/** Plays a whole game: she picks rails at random, the computer replies. Calls `watch` before each computer step. */
function playOut(
  seed: number,
  level: DotsLevel,
  watch?: (before: DotsState, after: DotsState) => void,
): DotsState {
  const random = mulberry32(seed * 7 + 3);
  let state = newDots(seed, level);
  for (let guard = 0; guard < 500 && !isOver(state); guard++) {
    if (state.turn === 'player') {
      const empties = emptyRails(state);
      const next = addRail(state, empties[Math.floor(random() * empties.length)]);
      expect(next).not.toBeNull();
      state = next as DotsState;
    } else {
      const next = settle(state);
      expect(next).not.toBeNull();
      watch?.(state, next as DotsState);
      state = next as DotsState;
    }
  }
  return state;
}

describe('Dots and Boxes rules', () => {
  it('sizes the field by level', () => {
    expect(LEVELS).toEqual(['easy', 'medium', 'hard']);
    expect(newDots(1, 'easy').rails).toHaveLength(24);
    expect(newDots(1, 'medium').rails).toHaveLength(40);
    expect(newDots(1, 'hard').rails).toHaveLength(60);
    expect(newDots(1, 'hard').boxes).toHaveLength(25);
    expect(newDots(1).level).toBe('easy');
    const fresh = newDots(5, 'medium');
    expect(fresh.turn).toBe('player');
    expect(fresh.last).toBe(-1);
    expect(isOver(fresh)).toBe(false);
  });

  it('numbers the rails across first, then up and down', () => {
    // 3 x 3 pens: 12 rails across (4 rows of 3), then 12 up and down (3 rows of 4).
    expect(railCount(3)).toBe(24);
    expect(acrossRail(3, 0, 0)).toBe(0);
    expect(acrossRail(3, 3, 2)).toBe(11);
    expect(downRail(3, 0, 0)).toBe(12);
    expect(downRail(3, 2, 3)).toBe(23);
    expect(railPlace(3, 11)).toEqual({ horizontal: true, row: 3, col: 2 });
    expect(railPlace(3, 12)).toEqual({ horizontal: false, row: 0, col: 0 });
    expect(railPlace(3, 23)).toEqual({ horizontal: false, row: 2, col: 3 });
  });

  it('gives every pen four sides and every rail one or two pens', () => {
    for (const n of [3, 4, 5]) {
      for (let box = 0; box < n * n; box++) {
        expect(new Set(boxSides(n, box)).size).toBe(4);
      }
      let edges = 0;
      for (let rail = 0; rail < railCount(n); rail++) {
        const owners = boxesOfRail(n, rail);
        expect(owners.length === 1 || owners.length === 2).toBe(true);
        for (const box of owners) {
          expect(boxSides(n, box)).toContain(rail);
        }
        if (owners.length === 1) {
          edges++;
        }
      }
      expect(edges).toBe(4 * n);
    }
    // Pen 4 (row 1, column 1) on the small field: top, bottom, left, right.
    expect(boxSides(3, 4)).toEqual([4, 7, 17, 18]);
    expect(boxesOfRail(3, 4)).toEqual([1, 4]);
  });

  it('passes the turn after a rail that closes nothing', () => {
    const next = addRail(newDots(1, 'easy'), 5);
    expect(next).not.toBeNull();
    expect(next?.rails[5]).toBe(PLAYER);
    expect(next?.turn).toBe('computer');
    expect(next?.last).toBe(5);
  });

  it('closes a pen with the fourth side and goes again', () => {
    const n = 3;
    const state = position('easy', [0, 3, 12]);
    const next = addRail(state, 13) as DotsState;
    expect(boxSides(n, 0)).toEqual([0, 3, 12, 13]);
    expect(next.boxes[0]).toBe(PLAYER);
    expect(next.turn).toBe('player');
    expect(counts(next)).toEqual({ player: 1, computer: 0 });
  });

  it('closes two pens with one rail', () => {
    // Pens 0 and 1 share the rail down(0,1): every other side is down.
    const shared = downRail(3, 0, 1);
    const sides = new Set([...boxSides(3, 0), ...boxSides(3, 1)]);
    sides.delete(shared);
    const state = position('easy', [...sides]);
    const next = addRail(state, shared) as DotsState;
    expect(next.boxes.slice(0, 2)).toBe(PLAYER + PLAYER);
    expect(next.turn).toBe('player');
    expect(counts(next).player).toBe(2);
  });

  it('refuses a taken rail, a rail off the field and a rail on the computer’s turn', () => {
    const state = addRail(newDots(1, 'easy'), 5) as DotsState;
    expect(addRail(state, 7)).toBeNull();
    const back = { ...state, turn: 'player' as const };
    expect(addRail(back, 5)).toBeNull();
    expect(addRail(back, -1)).toBeNull();
    expect(addRail(back, 24)).toBeNull();
    expect(addRail(back, 1.5)).toBeNull();
  });

  it('ends when every rail is down, and the most pens wins', () => {
    const state = allBut('easy', [13]);
    // Rail 13 is the right side of pen 0: it closes just that pen for her.
    const done = addRail(state, 13) as DotsState;
    expect(isOver(done)).toBe(true);
    expect(addRail(done, 0)).toBeNull();
    expect(settle({ ...done, turn: 'computer' })).toBeNull();
    // Every pen was closed by her rails in `position`, so she holds most pens: a win.
    expect(counts(done).player).toBe(9);
    expect(isWon(done)).toBe(true);
    expect(isLost(done)).toBe(false);
    expect(isDraw(done)).toBe(false);
    expect(deadEnd(done)).toBe(false);
  });

  it('is a loss for her when the computer has more pens', () => {
    const state = position('easy', Array.from({ length: 24 }, (_, i) => i));
    const lost = { ...state, boxes: 'cccccccpp' };
    expect(isLost(lost)).toBe(true);
    expect(deadEnd(lost)).toBe(true);
    expect(isWon(lost)).toBe(false);
    expect(isDraw(lost)).toBe(false);
  });

  it('is a draw on the 4 x 4 field with eight pens each', () => {
    const state = position('medium', Array.from({ length: 40 }, (_, i) => i));
    const drawn = { ...state, boxes: 'ppppppppcccccccc' };
    expect(counts(drawn)).toEqual({ player: 8, computer: 8 });
    expect(isDraw(drawn)).toBe(true);
    expect(deadEnd(drawn)).toBe(true);
    expect(isWon(drawn)).toBe(false);
    expect(isLost(drawn)).toBe(false);
  });

  it('is nothing yet while rails remain', () => {
    const state = newDots(1, 'hard');
    expect(isWon(state)).toBe(false);
    expect(isDraw(state)).toBe(false);
    expect(isLost(state)).toBe(false);
    expect(deadEnd(state)).toBe(false);
  });
});

describe('the computer', () => {
  it('does nothing on her turn or when the game is over', () => {
    expect(settle(newDots(1, 'hard'))).toBeNull();
    const over = position('easy', Array.from({ length: 24 }, (_, i) => i), 'computer');
    expect(settle(over)).toBeNull();
  });

  it('draws one rail per step and keeps the turn only when it closes a pen', () => {
    const state = { ...newDots(3, 'medium'), turn: 'computer' as const };
    const next = settle(state) as DotsState;
    expect(railsDrawn(next)).toBe(1);
    expect(next.rails[next.last]).toBe(COMPUTER);
    expect(next.turn).toBe('player');
  });

  for (const level of ['medium', 'hard'] as const) {
    it(`always takes a pen that is ready on ${level}`, () => {
      const n = boardSize(level);
      for (let seed = 1; seed <= 20; seed++) {
        // Pen 5 has three sides down; a few unrelated rails are down too.
        const sides = [...boxSides(n, 5)];
        const missing = sides[seed % 4];
        const drawn = [...sides.filter((side) => side !== missing), 0, 1];
        const state = { ...position(level, drawn, 'computer'), seed };
        const next = settle(state) as DotsState;
        expect(next.last).toBe(missing);
        expect(next.boxes[5]).toBe(COMPUTER);
        expect(next.turn).toBe('computer');
      }
    });

    it(`plays a safe rail on ${level} when it has one and nothing is ready`, () => {
      const finished = [];
      for (let seed = 1; seed <= 6; seed++) {
        finished.push(
          playOut(seed, level, (before, after) => {
            const anyReady = Array.from({ length: before.boxes.length }, (_, box) => box).some(
              (box) => sidesDrawn(before, box) === 3,
            );
            const safeExists = emptyRails(before).some((rail) =>
              boxesOfRail(boardSize(level), rail).every((box) => sidesDrawn(before, box) < 2),
            );
            if (!anyReady && safeExists) {
              for (const box of boxesOfRail(boardSize(level), after.last)) {
                expect(sidesDrawn(before, box)).toBeLessThan(2);
              }
            }
          }),
        );
      }
      expect(finished.every(isOver)).toBe(true);
    });
  }

  it('gives away the smaller chain when every rail is unsafe', () => {
    // Medium field (4 x 4). A chain of two round the top left corner (edge, pen 0, pen 1, edge) and a
    // chain of four along the bottom row. Every other rail is down.
    const n = 4;
    const corner = [downRail(n, 0, 0), downRail(n, 0, 1), acrossRail(n, 0, 1)];
    const bottom = [0, 1, 2, 3, 4].map((col) => downRail(n, 3, col));
    const state = allBut('medium', [...corner, ...bottom], 'computer');
    expect(sidesDrawn(state, 0)).toBe(2);
    expect(sidesDrawn(state, 1)).toBe(2);
    const next = settle(state) as DotsState;
    expect(corner).toContain(next.last);
  });

  it('on hard, gives away a pair by drawing the rail between the two pens', () => {
    const n = 5;
    const corner = [downRail(n, 0, 0), downRail(n, 0, 1), acrossRail(n, 0, 1)];
    const bottom = [0, 1, 2, 3, 4, 5].map((col) => downRail(n, 4, col));
    for (let seed = 1; seed <= 10; seed++) {
      const state = { ...allBut('hard', [...corner, ...bottom], 'computer'), seed };
      const next = settle(state) as DotsState;
      expect(next.last).toBe(downRail(n, 0, 1));
    }
  });

  it('on hard, takes all but two pens of a chain and hands them over when long chains remain', () => {
    const n = 5;
    // Row 0 is a long chain of five (both ends on the edge of the field). In the last row, pen 23 has
    // three sides down and pen 24 (the corner) has two: a chain end of two. No safe rail is left.
    const shared = downRail(n, 4, 4);
    const far = downRail(n, 4, 5);
    const rowZero = [0, 1, 2, 3, 4, 5].map((col) => downRail(n, 0, col));
    const state = allBut('hard', [...rowZero, shared, far], 'computer');
    expect(sidesDrawn(state, 23)).toBe(3);
    expect(sidesDrawn(state, 24)).toBe(2);
    const next = settle(state) as DotsState;
    expect(next.last).toBe(far);
    // Both pens now have three sides, nothing was claimed, and it is her turn: she can take the two
    // with one rail but must then open the long chain.
    expect(next.boxes[23]).toBe(EMPTY);
    expect(next.boxes[24]).toBe(EMPTY);
    expect(sidesDrawn(next, 23)).toBe(3);
    expect(sidesDrawn(next, 24)).toBe(3);
    expect(next.turn).toBe('player');
    const taken = addRail(next, shared) as DotsState;
    expect(counts(taken).player).toBeGreaterThanOrEqual(2);
    expect(taken.turn).toBe('player');
  });

  it('on hard, takes every pen when there is no long chain left to fight for', () => {
    const n = 5;
    const shared = downRail(n, 4, 4);
    const far = downRail(n, 4, 5);
    const state = allBut('hard', [shared, far], 'computer');
    const first = settle(state) as DotsState;
    expect(first.last).toBe(shared);
    expect(first.boxes[23]).toBe(COMPUTER);
    expect(first.turn).toBe('computer');
    const second = settle(first) as DotsState;
    expect(second.last).toBe(far);
    expect(second.boxes[24]).toBe(COMPUTER);
    expect(isOver(second)).toBe(true);
  });

  it('on hard, hands over the middle of the last four pens of a loop when other long chains remain', () => {
    const n = 5;
    // The last four pens of a loop of pens 0, 1, 6, 5 (the 2 x 2 block at the top left, ring order
    // 0 - 1 - 6 - 5 and back to 0). The rail between 5 and 0 is down (it opened the loop). Pens 0 and 5
    // are ready (pen 0 misses rail01, pen 5 misses rail65); pens 1 and 6 have two sides down, so the
    // rail between them (rail16) is the middle of the path 0 - 1 - 6 - 5.
    // A long chain of five in the bottom row (pens 20 to 24, edge to edge) is still waiting.
    const rail01 = downRail(n, 0, 1);
    const rail16 = acrossRail(n, 1, 1);
    const rail65 = downRail(n, 1, 1);
    const bottom = [0, 1, 2, 3, 4, 5].map((col) => downRail(n, 4, col));
    const state = allBut('hard', [rail01, rail16, rail65, ...bottom], 'computer');
    expect(sidesDrawn(state, 0)).toBe(3);
    expect(sidesDrawn(state, 5)).toBe(3);
    expect(sidesDrawn(state, 1)).toBe(2);
    expect(sidesDrawn(state, 6)).toBe(2);
    const next = settle(state) as DotsState;
    expect(next.last).toBe(rail16);
    expect(counts(next).computer).toBe(0);
    expect(next.turn).toBe('player');
  });

  it('plays only legal rails and finishes whole games on every level', () => {
    for (const level of LEVELS) {
      for (let seed = 1; seed <= 4; seed++) {
        const state = playOut(seed, level);
        expect(isOver(state)).toBe(true);
        const score = counts(state);
        expect(score.player + score.computer).toBe(boardSize(level) ** 2);
        expect(isWon(state) || isLost(state) || isDraw(state)).toBe(true);
      }
    }
  });

  it('takes a ready pen on easy most of the time, but not always', () => {
    const n = 3;
    let taken = 0;
    const runs = 300;
    for (let seed = 1; seed <= runs; seed++) {
      const sides = [...boxSides(n, 4)];
      const missing = sides[0];
      const state = { ...position('easy', sides.filter((side) => side !== missing), 'computer'), seed };
      const next = settle(state) as DotsState;
      if (next.last === missing) {
        taken++;
      }
    }
    expect(taken / runs).toBeGreaterThan(0.6);
    expect(taken / runs).toBeLessThan(0.9);
  });

  it('is deterministic', () => {
    for (const level of LEVELS) {
      const state = { ...position(level, [0, 1, 2], 'computer'), seed: 42 };
      expect(settle(state)).toEqual(settle(state));
    }
    // Different games play differently (somewhere among a few seeds).
    const replies = new Set<number>();
    for (let seed = 1; seed <= 12; seed++) {
      replies.add((settle({ ...newDots(seed, 'hard'), turn: 'computer' }) as DotsState).last);
    }
    expect(replies.size).toBeGreaterThan(1);
  });

  it('is quick on the hard level', () => {
    let slowest = 0;
    for (let seed = 1; seed <= 3; seed++) {
      const random = mulberry32(seed);
      let state = newDots(seed, 'hard');
      for (let guard = 0; guard < 200 && !isOver(state); guard++) {
        if (state.turn === 'player') {
          const empties = emptyRails(state);
          state = addRail(state, empties[Math.floor(random() * empties.length)]) as DotsState;
        } else {
          const start = performance.now();
          state = settle(state) as DotsState;
          slowest = Math.max(slowest, performance.now() - start);
        }
      }
    }
    expect(slowest).toBeLessThan(600);
  });
});

describe('Dots and Boxes saves', () => {
  it('round-trips a game in progress on every level', () => {
    for (const level of LEVELS) {
      let state = newDots(9, level);
      state = addRail(state, 3) as DotsState;
      state = settle(state) as DotsState;
      const raw = JSON.parse(JSON.stringify(encodeDots(state)));
      expect(decodeDots(raw, state.seed)).toEqual(state);
    }
  });

  it('round-trips a finished game', () => {
    const done = playOut(2, 'medium');
    expect(decodeDots(JSON.parse(JSON.stringify(encodeDots(done))), done.seed)).toEqual(done);
  });

  it('refuses damaged saves', () => {
    const state = addRail(newDots(1, 'easy'), 3) as DotsState;
    const good = encodeDots(state);
    expect(() => decodeDots(good, 1)).not.toThrow();
    expect(() => decodeDots({ ...good, v: 'extreme' }, 1)).toThrow();
    expect(() => decodeDots({ ...good, v: undefined }, 1)).toThrow();
    expect(() => decodeDots({ ...good, r: (good.r as string).slice(1) }, 1)).toThrow();
    expect(() => decodeDots({ ...good, r: 5 }, 1)).toThrow();
    expect(() => decodeDots({ ...good, r: (good.r as string).replace('.', 'z') }, 1)).toThrow();
    expect(() => decodeDots({ ...good, x: '.'.repeat(8) }, 1)).toThrow();
    expect(() => decodeDots({ ...good, x: 'p' + '.'.repeat(8) }, 1)).toThrow();
    expect(() => decodeDots({ ...good, t: 'x' }, 1)).toThrow();
    expect(() => decodeDots({ ...good, l: 99 }, 1)).toThrow();
    expect(() => decodeDots({ ...good, l: 4 }, 1)).toThrow();
    expect(() => decodeDots({ ...good, l: -1 }, 1)).toThrow();
    expect(() => decodeDots({ ...good, l: 'a' }, 1)).toThrow();
    // A closed pen nobody owns.
    const closed = position('easy', [0, 3, 12, 13]);
    expect(() => decodeDots({ ...encodeDots(closed), x: '.'.repeat(9) }, 1)).toThrow();
    // A big save from one level cannot be read as another.
    const hard = encodeDots(newDots(1, 'hard'));
    expect(() => decodeDots({ ...hard, v: 'easy' }, 1)).toThrow();
  });
});
