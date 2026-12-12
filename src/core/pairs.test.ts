import { describe, expect, it } from 'vitest';
import {
  LEVELS,
  PAIR_COUNT,
  decodePairs,
  encodePairs,
  flip,
  isWon,
  kindAt,
  newPairs,
  rowsOf,
  settle,
  type PairsLevel,
  type PairsState,
} from './pairs';

/** The two positions of the first picture, and two positions of different pictures. */
function aPair(state: PairsState): [number, number] {
  const first = state.cards.indexOf(state.cards[0]);
  return [first, state.cards.indexOf(state.cards[0], first + 1)];
}

function aMismatch(state: PairsState): [number, number] {
  for (let card = 1; card < state.cards.length; card++) {
    if (state.cards[card] !== state.cards[0]) {
      return [0, card];
    }
  }
  throw new Error('no mismatch');
}

function play(state: PairsState, ...cards: number[]): PairsState {
  let current = state;
  for (const card of cards) {
    const next = flip(current, card);
    if (!next) {
      throw new Error(`flip ${card} did nothing`);
    }
    current = next;
  }
  return current;
}

/** Plays the whole game through, matching every pair. */
function solve(state: PairsState): PairsState {
  let current = state;
  for (let card = 0; card < current.cards.length; card++) {
    if (current.matched[card] === '0') {
      const partner = current.cards.indexOf(current.cards[card], card + 1);
      current = play(current, card, partner);
    }
  }
  return current;
}

describe('newPairs', () => {
  it.each(LEVELS)('deals each picture of a %s game twice, all face down', (level) => {
    const state = newPairs(7, level);
    expect(state.cards.length).toBe(PAIR_COUNT[level] * 2);
    const counts = new Map<string, number>();
    for (const ch of state.cards) {
      counts.set(ch, (counts.get(ch) ?? 0) + 1);
    }
    expect(counts.size).toBe(PAIR_COUNT[level]);
    expect([...counts.values()].every((n) => n === 2)).toBe(true);
    expect(state.matched).toBe('0'.repeat(state.cards.length));
    expect(state.up).toEqual([]);
    expect(state.tries).toBe(0);
    for (let card = 0; card < state.cards.length; card++) {
      expect(kindAt(state, card)).toBeLessThan(18);
    }
  });

  it('is the same for the same seed and different for another', () => {
    expect(newPairs(5, 'hard')).toEqual(newPairs(5, 'hard'));
    expect(newPairs(5, 'hard').cards).not.toBe(newPairs(6, 'hard').cards);
  });

  it('lays out 4 x 4, 6 x 4 or 4 x 6, and 6 x 6', () => {
    const easy = newPairs(1, 'easy');
    expect([easy.cols, rowsOf(easy)]).toEqual([4, 4]);
    const sideways = newPairs(1, 'medium', false);
    expect([sideways.cols, rowsOf(sideways)]).toEqual([6, 4]);
    const upright = newPairs(1, 'medium', true);
    expect([upright.cols, rowsOf(upright)]).toEqual([4, 6]);
    const hard = newPairs(1, 'hard', true);
    expect([hard.cols, rowsOf(hard)]).toEqual([6, 6]);
  });

  it('does not start won', () => {
    expect(isWon(newPairs(3, 'easy'))).toBe(false);
  });
});

describe('flip and settle', () => {
  it('turns a first card up without counting a try', () => {
    const state = newPairs(2, 'easy');
    const next = flip(state, 3);
    expect(next?.up).toEqual([3]);
    expect(next?.tries).toBe(0);
    expect(settle(next as PairsState)).toBeNull();
  });

  it('keeps a matching pair up at once and counts a try', () => {
    const state = newPairs(2, 'easy');
    const [a, b] = aPair(state);
    const next = play(state, a, b);
    expect(next.matched[a]).toBe('1');
    expect(next.matched[b]).toBe('1');
    expect(next.up).toEqual([]);
    expect(next.tries).toBe(1);
    expect(settle(next)).toBeNull();
  });

  it('leaves a mismatch face up until settle turns it back', () => {
    const state = newPairs(2, 'easy');
    const [a, b] = aMismatch(state);
    const shown = play(state, a, b);
    expect(shown.up).toEqual([a, b]);
    expect(shown.tries).toBe(1);
    expect(shown.matched).toBe(state.matched);
    const settled = settle(shown);
    expect(settled?.up).toEqual([]);
    expect(settled?.tries).toBe(1);
    expect(settle(settled as PairsState)).toBeNull();
  });

  it('refuses matched cards, a card already up, a third card and bad positions', () => {
    const state = newPairs(2, 'easy');
    const [a, b] = aPair(state);
    const matched = play(state, a, b);
    expect(flip(matched, a)).toBeNull();
    expect(flip(play(state, 5), 5)).toBeNull();
    const [x, y] = aMismatch(state);
    const shown = play(state, x, y);
    const other = [...state.cards].findIndex((_, card) => card !== x && card !== y);
    expect(flip(shown, other)).toBeNull();
    expect(flip(state, -1)).toBeNull();
    expect(flip(state, 16)).toBeNull();
    expect(flip(state, 1.5)).toBeNull();
  });

  it('is won once every pair is found, and never earlier', () => {
    const state = newPairs(9, 'easy');
    expect(isWon(state)).toBe(false);
    const [a, b] = aPair(state);
    expect(isWon(play(state, a, b))).toBe(false);
    const done = solve(state);
    expect(isWon(done)).toBe(true);
    expect(done.tries).toBe(8);
  });

  it('does not mutate the state it was given', () => {
    const state = newPairs(2, 'easy');
    const copy = JSON.stringify(state);
    flip(state, 0);
    expect(JSON.stringify(state)).toBe(copy);
  });
});

describe('save and load', () => {
  it.each(LEVELS)('round-trips a %s game mid-play', (level: PairsLevel) => {
    const fresh = newPairs(11, level, true);
    const [a, b] = aPair(fresh);
    const found = play(fresh, a, b);
    const open = [...found.cards].map((_, card) => card).filter((card) => found.matched[card] === '0');
    const x = open[0];
    const y = open.find((card) => found.cards[card] !== found.cards[x]) as number;
    const mid = play(found, x, y);
    const raw = JSON.parse(JSON.stringify(encodePairs(mid)));
    expect(decodePairs(raw, 11)).toEqual(mid);
    const one = play(found, x);
    expect(decodePairs(JSON.parse(JSON.stringify(encodePairs(one))), 11)).toEqual(one);
  });

  it('round-trips a won game', () => {
    const won = solve(newPairs(4, 'medium'));
    expect(decodePairs(encodePairs(won), 4)).toEqual(won);
  });

  const good = (): Record<string, unknown> => ({ ...encodePairs(newPairs(1, 'easy')) });

  it('rejects damaged saves', () => {
    const bad: Record<string, unknown>[] = [
      { ...good(), v: 'huge' },
      { ...good(), w: 5 },
      { ...good(), w: '4' },
      { ...good(), c: 'abc' },
      { ...good(), c: undefined },
      { ...good(), c: 'z'.repeat(16) },
      { ...good(), c: '0'.repeat(16) },
      { ...good(), m: '0'.repeat(15) },
      { ...good(), m: '2'.repeat(16) },
      { ...good(), u: '99' },
      { ...good(), u: '1,2,3' },
      { ...good(), u: 'x' },
      { ...good(), u: 3 },
      { ...good(), t: -1 },
      { ...good(), t: 1.5 },
      { ...good(), t: '0' },
    ];
    for (const raw of bad) {
      expect(() => decodePairs(raw, 1)).toThrow(Error);
    }
  });

  it('rejects contradictions', () => {
    const state = newPairs(1, 'easy');
    const [a, b] = aPair(state);
    // Half a pair found.
    const half = state.matched.split('');
    half[a] = '1';
    expect(() => decodePairs({ ...good(), m: half.join(''), t: 1 }, 1)).toThrow(Error);
    // A pair found without a try.
    const both = state.matched.split('');
    both[a] = '1';
    both[b] = '1';
    expect(() => decodePairs({ ...good(), m: both.join('') }, 1)).toThrow(Error);
    // A matched card face up.
    expect(() => decodePairs({ ...good(), m: both.join(''), t: 1, u: String(a) }, 1)).toThrow(Error);
    // Two face-up cards that match (they would already be matched).
    expect(() => decodePairs({ ...good(), u: `${a},${b}`, t: 1 }, 1)).toThrow(Error);
    // The same card twice.
    expect(() => decodePairs({ ...good(), u: '2,2', t: 1 }, 1)).toThrow(Error);
    // Two cards where one picture is three times and another once.
    const cards = state.cards.split('');
    cards[b] = cards[aMismatch(state)[1]];
    expect(() => decodePairs({ ...good(), c: cards.join('') }, 1)).toThrow(Error);
  });
});
