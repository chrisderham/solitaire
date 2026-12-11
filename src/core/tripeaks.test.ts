import { describe, expect, it } from 'vitest';
import { shuffledDeck, standardCard, type Card, type PileRef, type Suit } from './cards';
import {
  POSITIONS,
  allCards,
  canPickUp,
  coveredBy,
  isWon,
  move,
  newTriPeaks,
  pileOf,
  rowOf,
  settle,
  tap,
  type TriPeaksState,
} from './tripeaks';

const SUIT_INDEX: Record<Suit, number> = { S: 0, H: 1, D: 2, C: 3 };

/** A card by rank and suit, face up unless said otherwise. */
function c(rank: number, suit: Suit, up = true): Card {
  return standardCard(SUIT_INDEX[suit] * 13 + rank - 1, up);
}

interface Layout {
  stock?: Card[];
  waste?: Card[];
  /** Cards by position; every other position is empty. */
  tableau?: Record<number, Card>;
}

/** A hand-made position: every pile empty unless the layout says otherwise. */
function build(layout: Layout = {}): TriPeaksState {
  return {
    ...newTriPeaks(1),
    stock: layout.stock ?? [],
    waste: layout.waste ?? [],
    tableau: Array.from({ length: POSITIONS }, (_, i) => {
      const card = layout.tableau?.[i];
      if (card) {
        return [card];
      }
      return [];
    }),
  };
}

const T = (index: number): PileRef => ({ kind: 'tableau', index });
const WASTE: PileRef = { kind: 'waste', index: 0 };
const STOCK: PileRef = { kind: 'stock', index: 0 };

function ids(pile: readonly Card[]): number[] {
  return pile.map((card) => card.id);
}

describe('newTriPeaks', () => {
  const state = newTriPeaks(123);
  const deck = shuffledDeck(123);

  it('deals 28 single-card positions: rows 0-2 face down, the bottom row face up', () => {
    expect(state.tableau).toHaveLength(28);
    state.tableau.forEach((pile, position) => {
      expect(pile).toHaveLength(1);
      expect(pile[0].up).toBe(position >= 18);
    });
  });

  it('puts 23 face-down cards in the stock and one face-up card on the waste', () => {
    expect(state.stock).toHaveLength(23);
    expect(state.stock.every((card) => !card.up)).toBe(true);
    expect(state.waste).toHaveLength(1);
    expect(state.waste[0].up).toBe(true);
  });

  it('takes positions, stock and waste from the shuffled deck in order', () => {
    expect(ids(state.tableau.flat())).toEqual(ids(deck.slice(0, 28)));
    expect(ids(state.stock)).toEqual(ids(deck.slice(28, 51)));
    expect(state.waste[0].id).toBe(deck[51].id);
  });

  it('uses all 52 cards exactly once', () => {
    const all = allCards(state);
    expect(all).toHaveLength(52);
    expect(new Set(all.map((card) => card.id)).size).toBe(52);
  });

  it('gives the same deal for the same seed and a different one for another seed', () => {
    expect(newTriPeaks(123)).toEqual(state);
    expect(ids(newTriPeaks(124).tableau.flat())).not.toEqual(ids(state.tableau.flat()));
  });

  it('records game and seed', () => {
    expect(state.game).toBe('tripeaks');
    expect(state.seed).toBe(123);
  });
});

describe('rowOf and coveredBy', () => {
  it('maps positions to rows of 3, 6, 9 and 10', () => {
    expect(rowOf(0)).toEqual({ row: 0, k: 0 });
    expect(rowOf(2)).toEqual({ row: 0, k: 2 });
    expect(rowOf(3)).toEqual({ row: 1, k: 0 });
    expect(rowOf(8)).toEqual({ row: 1, k: 5 });
    expect(rowOf(9)).toEqual({ row: 2, k: 0 });
    expect(rowOf(17)).toEqual({ row: 2, k: 8 });
    expect(rowOf(18)).toEqual({ row: 3, k: 0 });
    expect(rowOf(27)).toEqual({ row: 3, k: 9 });
  });

  it('covers the peak tops by two cards of row 1', () => {
    expect(coveredBy(0)).toEqual([3, 4]);
    expect(coveredBy(1)).toEqual([5, 6]);
    expect(coveredBy(2)).toEqual([7, 8]);
  });

  it('covers row 1 by two cards of row 2, peak by peak', () => {
    expect(coveredBy(3)).toEqual([9, 10]);
    expect(coveredBy(4)).toEqual([10, 11]);
    expect(coveredBy(5)).toEqual([12, 13]);
    expect(coveredBy(6)).toEqual([13, 14]);
    expect(coveredBy(7)).toEqual([15, 16]);
    expect(coveredBy(8)).toEqual([16, 17]);
  });

  it('covers row 2 by two cards of the bottom row', () => {
    expect(coveredBy(9)).toEqual([18, 19]);
    expect(coveredBy(13)).toEqual([22, 23]);
    expect(coveredBy(17)).toEqual([26, 27]);
  });

  it('has nothing over the bottom row', () => {
    for (let p = 18; p < 28; p++) {
      expect(coveredBy(p)).toEqual([]);
    }
  });

  it('covers every non-bottom position by exactly two later positions in the next row', () => {
    for (let p = 0; p < 18; p++) {
      const covers = coveredBy(p);
      expect(covers).toHaveLength(2);
      covers.forEach((q) => {
        expect(q).toBeGreaterThan(p);
        expect(q).toBeLessThan(28);
        expect(rowOf(q).row).toBe(rowOf(p).row + 1);
      });
    }
  });
});

describe('canPickUp', () => {
  const state = newTriPeaks(7);

  it('only the face-up bottom row can be picked up at the start', () => {
    for (let p = 0; p < 28; p++) {
      expect(canPickUp(state, T(p), 0)).toBe(p >= 18);
    }
  });

  it('rejects other indexes, the stock, the waste and unknown positions', () => {
    expect(canPickUp(state, T(20), 1)).toBe(false);
    expect(canPickUp(state, STOCK, 0)).toBe(false);
    expect(canPickUp(state, WASTE, 0)).toBe(false);
    expect(canPickUp(state, T(40), 0)).toBe(false);
  });

  it('rejects an empty position and a face-down card even when uncovered', () => {
    expect(canPickUp(build(), T(20), 0)).toBe(false);
    expect(canPickUp(build({ tableau: { 20: c(5, 'S', false) } }), T(20), 0)).toBe(false);
  });

  it('allows a card whose covering positions are all empty', () => {
    const s = build({ tableau: { 9: c(5, 'S') } });
    expect(canPickUp(s, T(9), 0)).toBe(true);
    const covered = build({ tableau: { 9: c(5, 'S'), 19: c(6, 'S') } });
    expect(canPickUp(covered, T(9), 0)).toBe(false);
  });
});

describe('pileOf', () => {
  it('returns the named piles and empty for unknown ones', () => {
    const s = build({ stock: [c(1, 'S', false)], waste: [c(2, 'S')], tableau: { 3: c(3, 'S') } });
    expect(ids(pileOf(s, STOCK))).toEqual([c(1, 'S').id]);
    expect(ids(pileOf(s, WASTE))).toEqual([c(2, 'S').id]);
    expect(ids(pileOf(s, T(3)))).toEqual([c(3, 'S').id]);
    expect(pileOf(s, T(99))).toEqual([]);
    expect(pileOf(s, { kind: 'done', index: 0 })).toEqual([]);
  });
});

describe('move', () => {
  it('plays a free card one rank above or below the waste top', () => {
    const s = build({ waste: [c(5, 'S')], tableau: { 20: c(6, 'H'), 21: c(4, 'D') } });
    const up = move(s, T(20), 0, WASTE)!;
    expect(ids(up.waste)).toEqual([c(5, 'S').id, c(6, 'H').id]);
    expect(up.tableau[20]).toEqual([]);
    const down = move(s, T(21), 0, WASTE)!;
    expect(ids(down.waste)).toEqual([c(5, 'S').id, c(4, 'D').id]);
    expect(down.tableau[21]).toEqual([]);
  });

  it('ignores suit', () => {
    const s = build({ waste: [c(5, 'S')], tableau: { 20: c(6, 'S') } });
    expect(move(s, T(20), 0, WASTE)).not.toBeNull();
  });

  it('rejects the same rank and ranks two or more apart', () => {
    const s = build({ waste: [c(5, 'S')], tableau: { 20: c(5, 'H'), 21: c(7, 'H'), 22: c(2, 'H') } });
    expect(move(s, T(20), 0, WASTE)).toBeNull();
    expect(move(s, T(21), 0, WASTE)).toBeNull();
    expect(move(s, T(22), 0, WASTE)).toBeNull();
  });

  it('lets an Ace go on a King and a King go on an Ace', () => {
    const onKing = build({ waste: [c(13, 'S')], tableau: { 20: c(1, 'H') } });
    expect(move(onKing, T(20), 0, WASTE)).not.toBeNull();
    const onAce = build({ waste: [c(1, 'S')], tableau: { 20: c(13, 'H') } });
    expect(move(onAce, T(20), 0, WASTE)).not.toBeNull();
  });

  it('does not wrap anywhere else', () => {
    const s = build({ waste: [c(13, 'S')], tableau: { 20: c(2, 'H'), 21: c(12, 'H') } });
    expect(move(s, T(20), 0, WASTE)).toBeNull();
    expect(move(s, T(21), 0, WASTE)).not.toBeNull();
  });

  it('rejects covered and face-down cards', () => {
    const covered = build({ waste: [c(5, 'S')], tableau: { 9: c(6, 'H'), 19: c(1, 'S') } });
    expect(move(covered, T(9), 0, WASTE)).toBeNull();
    const down = build({ waste: [c(5, 'S')], tableau: { 20: c(6, 'H', false) } });
    expect(move(down, T(20), 0, WASTE)).toBeNull();
  });

  it('rejects an empty position, a bad index and an empty waste', () => {
    const s = build({ waste: [c(5, 'S')], tableau: { 20: c(6, 'H') } });
    expect(move(s, T(21), 0, WASTE)).toBeNull();
    expect(move(s, T(20), 1, WASTE)).toBeNull();
    const bare = build({ tableau: { 20: c(6, 'H') } });
    expect(move(bare, T(20), 0, WASTE)).toBeNull();
  });

  it('rejects other sources and targets', () => {
    const s = build({ waste: [c(5, 'S')], stock: [c(6, 'H', false)], tableau: { 20: c(6, 'H') } });
    expect(move(s, STOCK, 0, WASTE)).toBeNull();
    expect(move(s, WASTE, 0, WASTE)).toBeNull();
    expect(move(s, T(20), 0, T(21))).toBeNull();
    expect(move(s, T(20), 0, STOCK)).toBeNull();
  });

  it('turns a face-down card up once both cards over it are gone', () => {
    const s = build({
      waste: [c(5, 'S')],
      tableau: { 9: c(10, 'D', false), 18: c(6, 'H'), 19: c(5, 'H') },
    });
    const first = move(s, T(18), 0, WASTE)!;
    expect(first.tableau[9][0].up).toBe(false);
    const second = move(first, T(19), 0, WASTE)!;
    expect(second.tableau[9][0].up).toBe(true);
    expect(second.tableau[9][0].id).toBe(c(10, 'D').id);
  });

  it('keeps a face-down card down while one cover card remains', () => {
    const s = build({
      waste: [c(5, 'S')],
      tableau: { 9: c(10, 'D', false), 18: c(6, 'H'), 19: c(1, 'H') },
    });
    const next = move(s, T(18), 0, WASTE)!;
    expect(next.tableau[9][0].up).toBe(false);
    expect(canPickUp(next, T(9), 0)).toBe(false);
  });

  it('lets a card shared between two peaks stay covered until both sides are cleared', () => {
    // Row 2 position 10 is under row 1 positions 3 and 4; its covers are bottom positions 19 and 20.
    const s = build({
      waste: [c(8, 'S')],
      tableau: { 10: c(2, 'D', false), 19: c(7, 'H'), 20: c(6, 'H') },
    });
    const a = move(s, T(19), 0, WASTE)!;
    const b = move(a, T(20), 0, WASTE)!;
    expect(b.tableau[10][0].up).toBe(true);
  });

  it('does not change the original state', () => {
    const s = build({
      waste: [c(5, 'S')],
      tableau: { 9: c(10, 'D', false), 18: c(6, 'H'), 19: c(4, 'H') },
    });
    const snapshot = JSON.stringify(s);
    move(s, T(18), 0, WASTE);
    expect(JSON.stringify(s)).toBe(snapshot);
  });

  it('keeps every card exactly once', () => {
    const s = newTriPeaks(5);
    const top = s.waste[0].rank;
    for (let p = 18; p < 28; p++) {
      const next = move(s, T(p), 0, WASTE);
      if (next) {
        expect(new Set(allCards(next).map((card) => card.id)).size).toBe(52);
        expect(next.waste).toHaveLength(2);
        expect(Math.abs(next.waste[1].rank - top) === 1 || Math.abs(next.waste[1].rank - top) === 12).toBe(true);
      }
    }
  });
});

describe('tap', () => {
  it('draws the top stock card face up onto the waste', () => {
    const s = build({ stock: [c(2, 'S', false), c(3, 'S', false)], waste: [c(9, 'S')] });
    const next = tap(s, STOCK, 0)!;
    expect(ids(next.stock)).toEqual([c(2, 'S').id]);
    expect(ids(next.waste)).toEqual([c(9, 'S').id, c(3, 'S').id]);
    expect(next.waste[1].up).toBe(true);
  });

  it('does not recycle: an empty stock returns null even with a waste', () => {
    const s = build({ waste: [c(9, 'S'), c(4, 'S')] });
    expect(tap(s, STOCK, 0)).toBeNull();
  });

  it('plays a tapped tableau card to the waste when legal', () => {
    const s = build({ waste: [c(5, 'S')], tableau: { 20: c(6, 'H') } });
    const next = tap(s, T(20), 0)!;
    expect(ids(next.waste)).toEqual([c(5, 'S').id, c(6, 'H').id]);
    expect(next.tableau[20]).toEqual([]);
  });

  it('returns null for an illegal, covered or empty tableau card', () => {
    const s = build({ waste: [c(5, 'S')], tableau: { 9: c(6, 'H'), 19: c(1, 'S'), 20: c(9, 'H') } });
    expect(tap(s, T(20), 0)).toBeNull();
    expect(tap(s, T(9), 0)).toBeNull();
    expect(tap(s, T(21), 0)).toBeNull();
  });

  it('returns null when tapping the waste', () => {
    expect(tap(build({ waste: [c(5, 'S')] }), WASTE, 0)).toBeNull();
  });

  it('does not change the original state', () => {
    const s = build({ stock: [c(2, 'S', false)], waste: [c(5, 'S')], tableau: { 20: c(6, 'H') } });
    const snapshot = JSON.stringify(s);
    tap(s, STOCK, 0);
    tap(s, T(20), 0);
    expect(JSON.stringify(s)).toBe(snapshot);
  });
});

describe('settle and isWon', () => {
  it('settle never does anything', () => {
    expect(settle(newTriPeaks(1))).toBeNull();
    expect(settle(build())).toBeNull();
  });

  it('is not won at the start', () => {
    expect(isWon(newTriPeaks(1))).toBe(false);
  });

  it('is won when every position is empty, whatever is left in the stock', () => {
    expect(isWon(build({ stock: [c(2, 'S', false)], waste: [c(3, 'S')] }))).toBe(true);
  });

  it('is not won while any position holds a card', () => {
    expect(isWon(build({ tableau: { 0: c(13, 'S', false) } }))).toBe(false);
  });

  it('is won by playing the last card', () => {
    const s = build({ waste: [c(5, 'S')], tableau: { 20: c(6, 'H') } });
    expect(isWon(tap(s, T(20), 0)!)).toBe(true);
  });
});
