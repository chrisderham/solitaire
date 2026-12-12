import { describe, expect, it } from 'vitest';
import type { PileRef } from './cards';
import {
  KINDS,
  LAYOUTS,
  SHAPES,
  TILES,
  allCards,
  canPickUp,
  dealWithSolution,
  freePositions,
  hasMoves,
  isFree,
  isWon,
  kindOf,
  move,
  newMahjong,
  pileOf,
  reshuffleWithSolution,
  settle,
  shuffleRemaining,
  tap,
  tileCard,
  type MahjongState,
} from './mahjong';

/** Most tests use the wide shape; the tall one has its own checks further down. */
const LAYOUT = LAYOUTS.wide;

function ref(index: number): PileRef {
  return { kind: 'tableau', index };
}

/** Index of the layout position at these coordinates. */
function at(x: number, y: number, layer: number): number {
  const i = LAYOUT.findIndex((p) => p.x === x && p.y === y && p.layer === layer);
  if (i < 0) {
    throw new Error(`no position at ${x},${y},${layer}`);
  }
  return i;
}

/** A hand-made position holding the given tile ids at the given position indexes. */
function build(tiles: Record<number, number>): MahjongState {
  return {
    game: 'mahjong',
    seed: 1,
    shape: 'wide',
    tableau: LAYOUT.map((_, i) => {
      if (tiles[i] === undefined) {
        return [];
      }
      return [tileCard(tiles[i])];
    }),
    done: [],
  };
}

function play(state: MahjongState, pairs: readonly (readonly [number, number])[]): MahjongState {
  let s = state;
  for (const [a, b] of pairs) {
    const next = move(s, ref(a), 0, ref(b));
    expect(next).not.toBeNull();
    s = next as MahjongState;
  }
  return s;
}

describe('LAYOUT', () => {
  it('has 72 unique positions', () => {
    expect(LAYOUT.length).toBe(TILES);
    const keys = new Set(LAYOUT.map((p) => `${p.x},${p.y},${p.layer}`));
    expect(keys.size).toBe(TILES);
  });

  it('has the right count per layer', () => {
    const count = (layer: number): number => LAYOUT.filter((p) => p.layer === layer).length;
    expect([count(0), count(1), count(2), count(3)]).toEqual([44, 18, 8, 2]);
  });

  it('has the wings beside the middle row', () => {
    const wings = LAYOUT.filter((p) => p.layer === 0 && (p.x < 0 || p.x > 14));
    expect(wings.map((p) => p.x).sort((a, b) => a - b)).toEqual([-4, -2, 16, 18]);
    expect(wings.every((p) => p.y === 4)).toBe(true);
  });

  it('starts with the 8 by 5 grid, row by row', () => {
    expect(LAYOUT[0]).toEqual({ x: 0, y: 0, layer: 0 });
    expect(LAYOUT[7]).toEqual({ x: 14, y: 0, layer: 0 });
    expect(LAYOUT[8]).toEqual({ x: 0, y: 2, layer: 0 });
    expect(LAYOUT[39]).toEqual({ x: 14, y: 8, layer: 0 });
  });
});

describe('tiles and the deal', () => {
  it('tileCard and kindOf', () => {
    expect(kindOf(tileCard(0))).toBe(0);
    expect(kindOf(tileCard(3))).toBe(0);
    expect(kindOf(tileCard(4))).toBe(1);
    expect(kindOf(tileCard(71))).toBe(KINDS - 1);
    expect(tileCard(9)).toEqual({ id: 9, suit: 'S', rank: 3, up: true });
  });

  it('uses every tile exactly once, face up, with done empty', () => {
    const state = newMahjong(5);
    const ids = allCards(state)
      .map((c) => c.id)
      .sort((a, b) => a - b);
    expect(ids).toEqual(Array.from({ length: TILES }, (_, i) => i));
    expect(allCards(state).every((c) => c.up)).toBe(true);
    expect(state.done).toEqual([]);
    expect(state.tableau.length).toBe(TILES);
    expect(state.tableau.every((p) => p.length === 1)).toBe(true);
  });

  it('is repeatable for a seed and differs between seeds', () => {
    expect(newMahjong(7)).toEqual(newMahjong(7));
    expect(newMahjong(7)).not.toEqual(newMahjong(8));
  });
});

describe('isFree', () => {
  const full = newMahjong(1);

  it('frees the outer wings and the top tiles at the start', () => {
    expect(isFree(full, at(-4, 4, 0))).toBe(true);
    expect(isFree(full, at(18, 4, 0))).toBe(true);
    expect(isFree(full, at(6, 4, 3))).toBe(true);
    expect(isFree(full, at(8, 4, 3))).toBe(true);
  });

  it('blocks the inner wings (both sides taken)', () => {
    expect(isFree(full, at(-2, 4, 0))).toBe(false);
    expect(isFree(full, at(16, 4, 0))).toBe(false);
  });

  it('does not free covered tiles', () => {
    expect(isFree(full, at(2, 2, 0))).toBe(false);
    expect(isFree(full, at(6, 3, 2))).toBe(false);
    // Lone tile with a tile on the layer above.
    const s = build({ [at(2, 2, 0)]: 0, [at(2, 2, 1)]: 1 });
    expect(isFree(s, at(2, 2, 0))).toBe(false);
    expect(isFree(s, at(2, 2, 1))).toBe(true);
  });

  it('does not free a tile with both sides blocked', () => {
    const s = build({ [at(0, 0, 0)]: 0, [at(2, 0, 0)]: 1, [at(4, 0, 0)]: 2 });
    expect(isFree(s, at(2, 0, 0))).toBe(false);
    expect(isFree(s, at(0, 0, 0))).toBe(true);
    expect(isFree(s, at(4, 0, 0))).toBe(true);
  });

  it('needs only one open side', () => {
    const s = build({ [at(0, 0, 0)]: 0, [at(2, 0, 0)]: 1 });
    expect(isFree(s, at(2, 0, 0))).toBe(true);
    expect(isFree(s, at(0, 0, 0))).toBe(true);
  });

  it('treats a tile on a different row as not blocking', () => {
    const s = build({ [at(4, 3, 2)]: 0, [at(6, 5, 2)]: 1 });
    expect(isFree(s, at(4, 3, 2))).toBe(true);
    expect(isFree(s, at(6, 5, 2))).toBe(true);
  });

  it('is false for empty and out-of-range positions', () => {
    const s = build({});
    expect(isFree(s, 0)).toBe(false);
    expect(isFree(s, -1)).toBe(false);
    expect(isFree(s, 500)).toBe(false);
  });

  it('lists the free positions', () => {
    expect(freePositions(build({ [at(0, 0, 0)]: 0, [at(2, 0, 0)]: 1 }))).toEqual([0, 1]);
    const start = freePositions(full);
    expect(start).toContain(at(-4, 4, 0));
    expect(start).not.toContain(at(2, 2, 0));
  });
});

describe('move', () => {
  const a = at(0, 0, 0);
  const b = at(14, 0, 0);
  const c = at(0, 8, 0);

  it('pairs free same-kind tiles into done, from first', () => {
    const s = build({ [a]: 0, [b]: 1, [c]: 4 });
    const next = move(s, ref(a), 0, ref(b));
    expect(next).not.toBeNull();
    expect(next?.tableau[a]).toEqual([]);
    expect(next?.tableau[b]).toEqual([]);
    expect(next?.done.map((t) => t.id)).toEqual([0, 1]);
    expect(next?.tableau[c].length).toBe(1);
  });

  it('rejects different kinds', () => {
    const s = build({ [a]: 0, [c]: 4 });
    expect(move(s, ref(a), 0, ref(c))).toBeNull();
  });

  it('rejects a non-free source or target', () => {
    const s = build({ [at(2, 2, 0)]: 0, [at(2, 2, 1)]: 1, [a]: 2, [b]: 3 });
    // (2,2,0) is covered.
    expect(move(s, ref(at(2, 2, 0)), 0, ref(a))).toBeNull();
    expect(move(s, ref(a), 0, ref(at(2, 2, 0)))).toBeNull();
    // Empty source or target.
    expect(move(s, ref(c), 0, ref(a))).toBeNull();
    expect(move(s, ref(a), 0, ref(c))).toBeNull();
  });

  it('rejects the same position, a bad index and non-tableau targets', () => {
    const s = build({ [a]: 0, [b]: 1 });
    expect(move(s, ref(a), 0, ref(a))).toBeNull();
    expect(move(s, ref(a), 1, ref(b))).toBeNull();
    expect(move(s, ref(a), 0, { kind: 'done', index: 0 })).toBeNull();
    expect(move(s, ref(a), 0, { kind: 'waste', index: 0 })).toBeNull();
    expect(move(s, { kind: 'done', index: 0 }, 0, ref(b))).toBeNull();
  });

  it('does not change the original state', () => {
    const s = build({ [a]: 0, [b]: 1 });
    const copy = JSON.parse(JSON.stringify(s)) as MahjongState;
    move(s, ref(a), 0, ref(b));
    expect(s).toEqual(copy);
  });

  it('canPickUp and pileOf', () => {
    const s = build({ [a]: 0, [at(2, 2, 0)]: 1, [at(2, 2, 1)]: 2 });
    expect(canPickUp(s, ref(a), 0)).toBe(true);
    expect(canPickUp(s, ref(a), 1)).toBe(false);
    expect(canPickUp(s, ref(at(2, 2, 0)), 0)).toBe(false);
    expect(canPickUp(s, { kind: 'done', index: 0 }, 0)).toBe(false);
    expect(pileOf(s, ref(a)).length).toBe(1);
    expect(pileOf(s, ref(9999))).toEqual([]);
    expect(pileOf(s, { kind: 'done', index: 0 })).toBe(s.done);
    expect(pileOf(s, { kind: 'done', index: 1 })).toEqual([]);
    expect(pileOf(s, { kind: 'stock', index: 0 })).toEqual([]);
  });

  it('tap and settle do nothing', () => {
    const s = newMahjong(1);
    expect(tap(s, ref(at(-4, 4, 0)), 0)).toBeNull();
    expect(settle(s)).toBeNull();
  });
});

describe('win and moves', () => {
  it('isWon only when every position is empty', () => {
    expect(isWon(newMahjong(1))).toBe(false);
    expect(isWon(build({}))).toBe(true);
    expect(isWon(build({ 0: 0 }))).toBe(false);
  });

  it('has moves on a fresh deal', () => {
    for (let seed = 1; seed <= 20; seed++) {
      expect(hasMoves(newMahjong(seed))).toBe(true);
    }
  });

  it('has no moves on a stuck position', () => {
    // Two free tiles of different kinds, and a same-kind tile buried under one.
    const s = build({ [at(0, 0, 0)]: 0, [at(2, 2, 0)]: 1, [at(2, 2, 1)]: 4, [at(14, 8, 0)]: 8 });
    expect(freePositions(s).sort((x, y) => x - y)).toEqual([at(0, 0, 0), at(2, 2, 1), at(14, 8, 0)].sort((x, y) => x - y));
    expect(hasMoves(s)).toBe(false);
    expect(hasMoves(build({}))).toBe(false);
  });
});

describe('the tall shape', () => {
  const TALL = LAYOUTS.tall;
  const tallAt = (x: number, y: number, layer: number): number =>
    TALL.findIndex((p) => p.x === x && p.y === y && p.layer === layer);

  it('has 72 unique positions: 44 on the floor, then 20, 6 and 2', () => {
    expect(TALL.length).toBe(TILES);
    expect(new Set(TALL.map((p) => `${p.x},${p.y},${p.layer}`)).size).toBe(TILES);
    const count = (layer: number): number => TALL.filter((p) => p.layer === layer).length;
    expect([count(0), count(1), count(2), count(3)]).toEqual([44, 20, 6, 2]);
  });

  it('is 6 tiles across and 9 down, half as wide as the wide shape', () => {
    const span = (layout: typeof TALL, axis: 'x' | 'y'): number =>
      (Math.max(...layout.map((p) => p[axis])) + 2 - Math.min(...layout.map((p) => p[axis]))) / 2;
    expect([span(TALL, 'x'), span(TALL, 'y')]).toEqual([6, 9]);
    expect([span(LAYOUT, 'x'), span(LAYOUT, 'y')]).toEqual([12, 5]);
  });

  it('starts with the row ends, the tiles above and below, and the top pair free', () => {
    const state = newMahjong(3, 'tall');
    expect(state.shape).toBe('tall');
    const free = new Set(freePositions(state));
    for (let y = 0; y <= 12; y += 2) {
      expect(free.has(tallAt(0, y, 0))).toBe(true);
      expect(free.has(tallAt(10, y, 0))).toBe(true);
      expect(free.has(tallAt(4, y, 0))).toBe(false);
    }
    expect(free.has(tallAt(5, -2, 0))).toBe(true);
    expect(free.has(tallAt(5, 14, 0))).toBe(true);
    expect(free.has(tallAt(5, 5, 3))).toBe(true);
    expect(free.has(tallAt(5, 7, 3))).toBe(true);
    // The top pair covers every tile on the layer below it.
    for (const p of TALL.flatMap((spot, i) => (spot.layer === 2 ? [i] : []))) {
      expect(free.has(p)).toBe(false);
    }
  });
});

describe('solvability', () => {
  for (const shape of SHAPES) {
    it(`every ${shape} deal can be cleared by its solution`, () => {
      for (let seed = 1; seed <= 30; seed++) {
        const { state, solution } = dealWithSolution(seed, shape);
        expect(state.shape).toBe(shape);
        expect(solution.length).toBe(TILES / 2);
        const end = play(state, solution);
        expect(isWon(end)).toBe(true);
        expect(end.done.length).toBe(TILES);
      }
    });
  }

  it('keeps the shape when shuffling', () => {
    const { state, solution } = dealWithSolution(9, 'tall');
    const shuffled = shuffleRemaining(play(state, solution.slice(0, 10)), 77);
    expect(shuffled.shape).toBe('tall');
  });

  it('shuffleRemaining keeps tiles, positions and done, and can still be cleared', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const { state, solution } = dealWithSolution(seed, SHAPES[seed % 2]);
      const partial = play(state, solution.slice(0, 12));
      const { state: shuffled, solution: rest } = reshuffleWithSolution(partial, seed + 1000);

      expect(shuffleRemaining(partial, seed + 1000)).toEqual(shuffled);
      expect(shuffled.done).toEqual(partial.done);
      expect(hasMoves(shuffled)).toBe(true);

      const occupied = (s: MahjongState): number[] => s.tableau.flatMap((p, i) => (p.length > 0 ? [i] : []));
      expect(occupied(shuffled)).toEqual(occupied(partial));
      const ids = (s: MahjongState): number[] =>
        s.tableau.flatMap((p) => p.map((t) => t.id)).sort((x, y) => x - y);
      expect(ids(shuffled)).toEqual(ids(partial));
      expect(allCards(shuffled).length).toBe(TILES);

      expect(rest.length).toBe(TILES / 2 - 12);
      expect(isWon(play(shuffled, rest))).toBe(true);
    }
  });

  for (const shape of SHAPES) {
    it(`moves the last two tiles apart when one sits on the other (${shape})`, () => {
      const layout = LAYOUTS[shape];
      const top = layout.findIndex((p) => p.layer === 3);
      const under = layout.findIndex(
        (p) => p.layer === 2 && Math.abs(p.x - layout[top].x) < 2 && Math.abs(p.y - layout[top].y) < 2,
      );
      const stacked: MahjongState = {
        game: 'mahjong',
        seed: 1,
        shape,
        tableau: layout.map((_, i) => {
          if (i === top) {
            return [tileCard(0)];
          }
          if (i === under) {
            return [tileCard(1)];
          }
          return [];
        }),
        done: [tileCard(2), tileCard(3)],
      };
      expect(hasMoves(stacked)).toBe(false);

      for (let seed = 1; seed <= 20; seed++) {
        const { state: shuffled, solution } = reshuffleWithSolution(stacked, seed);
        expect(hasMoves(shuffled)).toBe(true);
        expect(shuffled.done).toEqual(stacked.done);
        expect(shuffled.shape).toBe(shape);
        expect(allCards(shuffled).map((t) => t.id).sort((a, b) => a - b)).toEqual([0, 1, 2, 3]);
        expect(solution.length).toBe(1);
        expect(isWon(play(shuffled, solution))).toBe(true);
      }
    });
  }

  it('moves four tiles stacked one on another, keeping every tile', () => {
    // Only the top of a stack is ever free, so two can never be taken together where they are.
    const state = build({ [at(6, 4, 3)]: 0, [at(6, 3, 2)]: 1, [at(6, 2, 1)]: 4, [at(6, 2, 0)]: 5 });
    expect(hasMoves(state)).toBe(false);
    for (let seed = 1; seed <= 20; seed++) {
      const { state: shuffled, solution } = reshuffleWithSolution(state, seed);
      expect(allCards(shuffled).map((t) => t.id).sort((a, b) => a - b)).toEqual([0, 1, 4, 5]);
      expect(solution.length).toBe(2);
      expect(isWon(play(shuffled, solution))).toBe(true);
    }
  });

  it('shuffleRemaining handles an empty table', () => {
    const empty = build({});
    expect(isWon(shuffleRemaining(empty, 3))).toBe(true);
  });
});
