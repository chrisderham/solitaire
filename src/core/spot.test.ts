import { describe, expect, it } from 'vitest';
import { SCENE_IDS, boxOf, SCENES } from './scenes';
import { DIFFERENCES, LEVELS, LEVEL_CHANGES, decodeSpot, differenceAt, encodeSpot, find, foundCount, isWon, newSpot, tapAreas, type SpotState } from './spot';

const SEEDS = Array.from({ length: 150 }, (_, i) => i * 104729 + 3);

describe('newSpot', () => {
  for (const level of LEVELS) {
    it(`always makes ${DIFFERENCES[level]} differences on ${level}, of the right kinds, on different things`, () => {
      for (const scene of SCENE_IDS) {
        for (const seed of SEEDS) {
          const state = newSpot(seed, level, scene);
          expect(state.differences).toHaveLength(DIFFERENCES[level]);
          expect(new Set(state.differences.map((one) => one.item)).size).toBe(DIFFERENCES[level]);
          for (const one of state.differences) {
            expect(LEVEL_CHANGES[level]).toContain(one.change);
          }
          expect(state.found).toBe('0'.repeat(DIFFERENCES[level]));
        }
      }
    });
  }

  it('is a mixture: never nearly all things that have gone', () => {
    for (const scene of SCENE_IDS) {
      for (const seed of SEEDS) {
        const gone = newSpot(seed, 'hard', scene).differences.filter((one) => one.change === 'gone').length;
        expect(gone).toBeLessThanOrEqual(5);
      }
    }
  });

  it('puts changes in both pictures', () => {
    const sides = SEEDS.flatMap((seed) => newSpot(seed, 'medium', 'yard').differences.map((one) => one.side));
    const left = sides.filter((side) => side === 0).length;
    expect(left).toBeGreaterThan(sides.length * 0.4);
    expect(left).toBeLessThan(sides.length * 0.6);
  });

  it('makes the same puzzle from the same seed', () => {
    expect(newSpot(9, 'hard', 'pond')).toEqual(newSpot(9, 'hard', 'pond'));
    expect(newSpot(9, 'hard', 'pond').differences).not.toEqual(newSpot(10, 'hard', 'pond').differences);
  });
});

describe('finding differences', () => {
  it('finds each one with a tap on the middle of the thing', () => {
    for (const scene of SCENE_IDS) {
      for (const seed of SEEDS.slice(0, 40)) {
        const state = newSpot(seed, 'hard', scene);
        state.differences.forEach((one, index) => {
          for (const area of tapAreas(scene, one)) {
            expect(differenceAt(state, area.x + area.w / 2, area.y + area.h / 2)).toBe(index);
          }
        });
      }
    }
  });

  it('finds nothing where nothing has changed', () => {
    for (const seed of SEEDS.slice(0, 40)) {
      const state = newSpot(seed, 'easy', 'yard');
      const changed = new Set(state.differences.map((one) => one.item));
      let misses = 0;
      SCENES.yard.forEach((thing, item) => {
        const box = boxOf(thing);
        if (!changed.has(item) && differenceAt(state, box.x + box.w / 2, box.y + box.h / 2) === -1) {
          misses++;
        }
      });
      // One or two may stand close beside something that has changed.
      expect(misses).toBeGreaterThan(SCENES.yard.length - DIFFERENCES.easy - 5);
    }
  });

  it('is won when they are all found, and each counts once', () => {
    let state: SpotState = newSpot(5, 'easy', 'kitchen');
    expect(find(state, -1)).toBeNull();
    expect(find(state, 5)).toBeNull();
    for (let i = 0; i < 5; i++) {
      expect(isWon(state)).toBe(false);
      expect(foundCount(state)).toBe(i);
      state = find(state, i)!;
      expect(find(state, i)).toBeNull();
    }
    expect(isWon(state)).toBe(true);
  });
});

describe('Spot the Difference saves', () => {
  const save = (state: SpotState) => JSON.parse(JSON.stringify(encodeSpot(state))) as Record<string, unknown>;

  it('round-trips at every level and in every scene', () => {
    for (const level of LEVELS) {
      for (const scene of SCENE_IDS) {
        const state = find(newSpot(77, level, scene), 2)!;
        expect(decodeSpot(save(state), 77)).toEqual(state);
      }
    }
  });

  it('rejects damage', () => {
    const good = save(newSpot(77, 'easy', 'yard'));
    const barn = SCENES.yard.findIndex((thing) => thing.still);
    const bad: Record<string, unknown>[] = [
      { v: 'silly' },
      { p: 'moon' },
      { d: '' },
      { d: '1.0.0.0' },
      { d: `${barn}.0.0.0,0.0.0.0,1.0.0.0,2.0.0.0,3.0.0.0` },
      { d: '0.0.0.0,0.0.0.0,1.0.0.0,2.0.0.0,3.0.0.0' },
      { d: '99.0.0.0,0.0.0.0,1.0.0.0,2.0.0.0,3.0.0.0' },
      { d: '0.9.0.0,1.0.0.0,2.0.0.0,3.0.0.0,4.0.0.0' },
      { d: '3.4.7.0,1.0.0.0,2.0.0.0,4.0.0.0,5.0.0.0' },
      { f: '000' },
      { f: '0000x' },
      { f: undefined },
    ];
    for (const change of bad) {
      expect(() => decodeSpot({ ...good, ...change }, 77), JSON.stringify(change)).toThrow();
    }
  });
});
