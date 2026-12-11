import { describe, expect, it } from 'vitest';
import { makeCard, mulberry32, rotatedOrder, shuffle, turnDown, turnUp, withTopUp } from './cards';

describe('mulberry32', () => {
  it('gives the same sequence for the same seed', () => {
    const a = mulberry32(42);
    const b = mulberry32(42);
    const first = Array.from({ length: 20 }, () => a());
    const second = Array.from({ length: 20 }, () => b());
    expect(first).toEqual(second);
  });

  it('gives different sequences for different seeds', () => {
    const a = mulberry32(1);
    const b = mulberry32(2);
    const first = Array.from({ length: 5 }, () => a());
    const second = Array.from({ length: 5 }, () => b());
    expect(first).not.toEqual(second);
  });

  it('produces values in [0, 1)', () => {
    const random = mulberry32(7);
    for (let i = 0; i < 1000; i++) {
      const value = random();
      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThan(1);
    }
  });
});

describe('shuffle', () => {
  const items = Array.from({ length: 52 }, (_, i) => i);

  it('is a permutation of the input', () => {
    const out = shuffle(items, mulberry32(5));
    expect(out).toHaveLength(items.length);
    expect([...out].sort((x, y) => x - y)).toEqual(items);
  });

  it('is deterministic per seed', () => {
    expect(shuffle(items, mulberry32(9))).toEqual(shuffle(items, mulberry32(9)));
    expect(shuffle(items, mulberry32(9))).not.toEqual(shuffle(items, mulberry32(10)));
  });

  it('does not mutate its input', () => {
    const before = structuredClone(items);
    shuffle(items, mulberry32(3));
    expect(items).toEqual(before);
  });
});

describe('rotatedOrder', () => {
  it('starts just after the source and wraps round', () => {
    expect(rotatedOrder(7, 2)).toEqual([3, 4, 5, 6, 0, 1, 2]);
  });

  it('treats -1 as "from nowhere" and gives plain order', () => {
    expect(rotatedOrder(7, -1)).toEqual([0, 1, 2, 3, 4, 5, 6]);
  });
});

describe('card helpers', () => {
  it('withTopUp turns up a face-down top card without touching the input', () => {
    const pile = [makeCard(0, 'S', 1, true), makeCard(1, 'S', 2, false)];
    const before = structuredClone(pile);
    const out = withTopUp(pile);
    expect(out[1].up).toBe(true);
    expect(out[0]).toBe(pile[0]);
    expect(pile).toEqual(before);
  });

  it('withTopUp returns the same pile when the top is already up or the pile is empty', () => {
    const pile = [makeCard(0, 'S', 1, true)];
    expect(withTopUp(pile)).toBe(pile);
    const empty: never[] = [];
    expect(withTopUp(empty)).toBe(empty);
  });

  it('turnUp and turnDown flip the face', () => {
    const down = makeCard(0, 'H', 5, false);
    expect(turnUp(down).up).toBe(true);
    expect(turnDown(turnUp(down)).up).toBe(false);
  });
});
