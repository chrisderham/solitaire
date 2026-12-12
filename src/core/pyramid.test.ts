import { describe, expect, it } from 'vitest';
import { shuffledDeck, standardCard, type Card, type PileRef, type Suit } from './cards';
import {
  POSITIONS,
  allCards,
  canPickUp,
  coveredBy,
  isFree,
  isWon,
  move,
  newPyramid,
  pileOf,
  rowOf,
  settle,
  tap,
  type PyramidState,
} from './pyramid';

const SUIT_INDEX: Record<Suit, number> = { S: 0, H: 1, D: 2, C: 3 };

/** A card by rank and suit, face up. */
function c(rank: number, suit: Suit, up = true): Card {
  return standardCard(SUIT_INDEX[suit] * 13 + rank - 1, up);
}

interface Layout {
  stock?: Card[];
  waste?: Card[];
  /** Cards by position; every other position is empty. */
  tableau?: Record<number, Card>;
  done?: Card[];
}

/** A hand-made position: every pile empty unless the layout says otherwise. */
function build(layout: Layout = {}): PyramidState {
  return {
    ...newPyramid(1),
    stock: layout.stock ?? [],
    waste: layout.waste ?? [],
    tableau: Array.from({ length: POSITIONS }, (_, i) => {
      const card = layout.tableau?.[i];
      if (card) {
        return [card];
      }
      return [];
    }),
    done: layout.done ?? [],
  };
}

const T = (index: number): PileRef => ({ kind: 'tableau', index });
const WASTE: PileRef = { kind: 'waste', index: 0 };
const STOCK: PileRef = { kind: 'stock', index: 0 };
const DONE: PileRef = { kind: 'done', index: 0 };

function ids(pile: readonly Card[]): number[] {
  return pile.map((card) => card.id);
}

describe('newPyramid', () => {
  const state = newPyramid(123);

  it('deals 28 single-card face-up positions', () => {
    expect(state.tableau).toHaveLength(28);
    state.tableau.forEach((pile) => {
      expect(pile).toHaveLength(1);
      expect(pile[0].up).toBe(true);
    });
  });

  it('puts the other 24 cards face down in the stock, with empty waste and done', () => {
    expect(state.stock).toHaveLength(24);
    expect(state.stock.every((card) => !card.up)).toBe(true);
    expect(state.waste).toEqual([]);
    expect(state.done).toEqual([]);
  });

  it('uses all 52 cards exactly once', () => {
    const all = allCards(state);
    expect(all).toHaveLength(52);
    expect(new Set(all.map((card) => card.id)).size).toBe(52);
  });

  it('fills positions from the start of the shuffled deck', () => {
    const deck = shuffledDeck(123);
    expect(ids(state.tableau.flat())).toEqual(ids(deck.slice(0, 28)));
    expect(ids(state.stock)).toEqual(ids(deck.slice(28)));
  });

  it('gives the same deal for the same seed and a different one for another seed', () => {
    expect(newPyramid(123)).toEqual(state);
    expect(ids(newPyramid(124).tableau.flat())).not.toEqual(ids(state.tableau.flat()));
  });

  it('records game and seed', () => {
    expect(state.game).toBe('pyramid');
    expect(state.seed).toBe(123);
  });
});

describe('rowOf and coveredBy', () => {
  it('maps positions to rows', () => {
    expect(rowOf(0)).toEqual({ row: 0, k: 0 });
    expect(rowOf(1)).toEqual({ row: 1, k: 0 });
    expect(rowOf(2)).toEqual({ row: 1, k: 1 });
    expect(rowOf(3)).toEqual({ row: 2, k: 0 });
    expect(rowOf(5)).toEqual({ row: 2, k: 2 });
    expect(rowOf(20)).toEqual({ row: 5, k: 5 });
    expect(rowOf(21)).toEqual({ row: 6, k: 0 });
    expect(rowOf(27)).toEqual({ row: 6, k: 6 });
  });

  it('lists the two positions that overlap each card', () => {
    expect(coveredBy(0)).toEqual([1, 2]);
    expect(coveredBy(1)).toEqual([3, 4]);
    expect(coveredBy(2)).toEqual([4, 5]);
    expect(coveredBy(5)).toEqual([8, 9]);
    expect(coveredBy(14)).toEqual([19, 20]);
    expect(coveredBy(20)).toEqual([26, 27]);
  });

  it('has nothing over the bottom row', () => {
    for (let p = 21; p < 28; p++) {
      expect(coveredBy(p)).toEqual([]);
    }
  });

  it('covers every non-bottom position by exactly two valid positions in the next row', () => {
    for (let p = 0; p < 21; p++) {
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

describe('isFree and canPickUp', () => {
  const state = newPyramid(7);

  it('only the bottom row is free at the start', () => {
    for (let p = 0; p < 28; p++) {
      expect(isFree(state, p)).toBe(p >= 21);
    }
  });

  it('frees a card once both cards over it are gone', () => {
    const open = build({ tableau: { 1: c(5, 'S'), 3: c(2, 'S'), 4: c(3, 'S') } });
    expect(isFree(open, 1)).toBe(false);
    expect(isFree({ ...open, tableau: open.tableau.map((p, i) => (i === 3 ? [] : p)) }, 1)).toBe(false);
    const clear = build({ tableau: { 1: c(5, 'S') } });
    expect(isFree(clear, 1)).toBe(true);
  });

  it('an empty position is not free', () => {
    expect(isFree(build(), 27)).toBe(false);
    expect(isFree(build(), 99)).toBe(false);
  });

  it('can pick up free tableau cards at index 0 only', () => {
    expect(canPickUp(state, T(25), 0)).toBe(true);
    expect(canPickUp(state, T(25), 1)).toBe(false);
    expect(canPickUp(state, T(0), 0)).toBe(false);
    expect(canPickUp(state, T(30), 0)).toBe(false);
  });

  it('can pick up the top of the waste but not the stock or done', () => {
    const s = build({ waste: [c(1, 'S'), c(2, 'S')], stock: [c(3, 'S', false)], done: [c(4, 'S')] });
    expect(canPickUp(s, WASTE, 1)).toBe(true);
    expect(canPickUp(s, WASTE, 0)).toBe(false);
    expect(canPickUp(s, STOCK, 0)).toBe(false);
    expect(canPickUp(s, DONE, 0)).toBe(false);
    expect(canPickUp(build(), WASTE, 0)).toBe(false);
  });
});

describe('pileOf', () => {
  it('returns the named piles and empty for unknown ones', () => {
    const s = build({ stock: [c(1, 'S', false)], waste: [c(2, 'S')], tableau: { 3: c(3, 'S') }, done: [c(4, 'S')] });
    expect(ids(pileOf(s, STOCK))).toEqual([c(1, 'S').id]);
    expect(ids(pileOf(s, WASTE))).toEqual([c(2, 'S').id]);
    expect(ids(pileOf(s, T(3)))).toEqual([c(3, 'S').id]);
    expect(ids(pileOf(s, DONE))).toEqual([c(4, 'S').id]);
    expect(pileOf(s, { kind: 'done', index: 1 })).toEqual([]);
    expect(pileOf(s, T(99))).toEqual([]);
    expect(pileOf(s, { kind: 'foundation', index: 0 })).toEqual([]);
  });
});

describe('move (pairing)', () => {
  it('removes two free cards that add up to 13, the moved card first', () => {
    const s = build({ tableau: { 21: c(6, 'S'), 22: c(7, 'H') } });
    const next = move(s, T(21), 0, T(22));
    expect(next).not.toBeNull();
    expect(next!.tableau[21]).toEqual([]);
    expect(next!.tableau[22]).toEqual([]);
    expect(ids(next!.done)).toEqual([c(6, 'S').id, c(7, 'H').id]);
  });

  it('pairs a Queen with an Ace and a Jack with a 2', () => {
    const s = build({ tableau: { 21: c(12, 'S'), 22: c(1, 'H'), 23: c(11, 'D'), 24: c(2, 'C') } });
    expect(move(s, T(21), 0, T(22))).not.toBeNull();
    expect(move(s, T(23), 0, T(24))).not.toBeNull();
  });

  it('rejects a pair that does not add up to 13', () => {
    const s = build({ tableau: { 21: c(6, 'S'), 22: c(8, 'H') } });
    expect(move(s, T(21), 0, T(22))).toBeNull();
  });

  it('rejects a covered card as either half of the pair', () => {
    const s = build({ tableau: { 10: c(6, 'S'), 15: c(1, 'S'), 16: c(1, 'H'), 21: c(7, 'H') } });
    expect(move(s, T(10), 0, T(21))).toBeNull();
    expect(move(s, T(21), 0, T(10))).toBeNull();
  });

  it('rejects an empty target position', () => {
    const s = build({ tableau: { 21: c(6, 'S') } });
    expect(move(s, T(21), 0, T(22))).toBeNull();
  });

  it('rejects pairing a card with itself', () => {
    const s = build({ tableau: { 21: c(6, 'S') }, waste: [c(7, 'S')] });
    expect(move(s, T(21), 0, T(21))).toBeNull();
    expect(move(s, WASTE, 0, WASTE)).toBeNull();
  });

  it('rejects moving a card that cannot be picked up', () => {
    const s = build({ tableau: { 21: c(6, 'S'), 22: c(7, 'H') }, waste: [c(7, 'D'), c(1, 'S')] });
    expect(move(s, T(21), 1, T(22))).toBeNull();
    expect(move(s, WASTE, 0, T(22))).toBeNull();
    expect(move(s, STOCK, 0, T(22))).toBeNull();
    expect(move(s, T(5), 0, T(22))).toBeNull();
  });

  it('pairs the waste top with a free tableau card, in either direction', () => {
    const s = build({ tableau: { 21: c(6, 'S') }, waste: [c(2, 'S'), c(7, 'H')] });
    const fromWaste = move(s, WASTE, 1, T(21));
    expect(fromWaste).not.toBeNull();
    expect(ids(fromWaste!.waste)).toEqual([c(2, 'S').id]);
    expect(fromWaste!.tableau[21]).toEqual([]);
    expect(ids(fromWaste!.done)).toEqual([c(7, 'H').id, c(6, 'S').id]);

    const toWaste = move(s, T(21), 0, WASTE);
    expect(toWaste).not.toBeNull();
    expect(ids(toWaste!.waste)).toEqual([c(2, 'S').id]);
    expect(toWaste!.tableau[21]).toEqual([]);
    expect(ids(toWaste!.done)).toEqual([c(6, 'S').id, c(7, 'H').id]);
  });

  it('rejects pairing with an empty waste or the wrong waste card', () => {
    const s = build({ tableau: { 21: c(6, 'S') } });
    expect(move(s, T(21), 0, WASTE)).toBeNull();
    const t = build({ tableau: { 21: c(6, 'S') }, waste: [c(7, 'H'), c(9, 'H')] });
    expect(move(t, T(21), 0, WASTE)).toBeNull();
  });

  it('only the top of the waste can pair', () => {
    const s = build({ tableau: { 21: c(6, 'S') }, waste: [c(7, 'H'), c(9, 'H')] });
    expect(move(s, WASTE, 0, T(21))).toBeNull();
  });

  it('sends a free King to done on its own', () => {
    const s = build({ tableau: { 21: c(13, 'S') } });
    const next = move(s, T(21), 0, DONE);
    expect(next).not.toBeNull();
    expect(next!.tableau[21]).toEqual([]);
    expect(ids(next!.done)).toEqual([c(13, 'S').id]);
  });

  it('sends a King from the waste to done', () => {
    const s = build({ waste: [c(2, 'S'), c(13, 'H')] });
    const next = move(s, WASTE, 1, DONE);
    expect(ids(next!.waste)).toEqual([c(2, 'S').id]);
    expect(ids(next!.done)).toEqual([c(13, 'H').id]);
  });

  it('rejects sending a non-King to done', () => {
    const s = build({ tableau: { 21: c(12, 'S') } });
    expect(move(s, T(21), 0, DONE)).toBeNull();
  });

  it('rejects a King paired with another card', () => {
    const s = build({ tableau: { 21: c(13, 'S'), 22: c(13, 'H') } });
    expect(move(s, T(21), 0, T(22))).toBeNull();
  });

  it('rejects other target kinds', () => {
    const s = build({ tableau: { 21: c(13, 'S') } });
    expect(move(s, T(21), 0, STOCK)).toBeNull();
    expect(move(s, T(21), 0, { kind: 'foundation', index: 0 })).toBeNull();
  });

  it('frees the card underneath once its two cover cards are gone', () => {
    const s = build({ tableau: { 14: c(3, 'S'), 19: c(6, 'S'), 20: c(7, 'H') } });
    expect(isFree(s, 14)).toBe(false);
    const next = move(s, T(19), 0, T(20))!;
    expect(isFree(next, 14)).toBe(true);
  });

  it('does not change the original state', () => {
    const s = build({ tableau: { 21: c(6, 'S'), 22: c(7, 'H') }, waste: [c(1, 'S')] });
    const snapshot = JSON.stringify(s);
    move(s, T(21), 0, T(22));
    expect(JSON.stringify(s)).toBe(snapshot);
  });

  it('keeps every card exactly once', () => {
    const s = newPyramid(9);
    // Find a legal pairing among the free bottom cards by brute force, if any.
    for (let a = 21; a < 28; a++) {
      for (let b = a + 1; b < 28; b++) {
        const next = move(s, T(a), 0, T(b));
        if (next) {
          expect(new Set(allCards(next).map((card) => card.id)).size).toBe(52);
          expect(next.done).toHaveLength(2);
        }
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

  it('turns the waste back over and draws its first card in one go when the stock is empty', () => {
    const s = build({ waste: [c(2, 'S'), c(3, 'S'), c(4, 'S')] });
    const next = tap(s, STOCK, 0)!;
    expect(ids(next.waste)).toEqual([c(2, 'S').id]);
    expect(next.waste[0].up).toBe(true);
    expect(ids(next.stock)).toEqual([c(4, 'S').id, c(3, 'S').id]);
    expect(next.stock.every((card) => !card.up)).toBe(true);
  });

  it('does nothing when only one card is left to turn over', () => {
    expect(tap(build({ waste: [c(2, 'S')] }), STOCK, 0)).toBeNull();
  });

  it('can go round again and again', () => {
    const first = tap(build({ stock: [c(2, 'S', false), c(3, 'S', false)] }), STOCK, 0)!;
    let s: PyramidState = first;
    for (let round = 0; round < 3; round++) {
      s = tap(s, STOCK, 0)!;
      expect(s.stock).toEqual([]);
      s = tap(s, STOCK, 0)!;
      expect(s).toEqual(first);
    }
  });

  it('returns null when stock and waste are both empty', () => {
    expect(tap(build(), STOCK, 0)).toBeNull();
  });

  it('removes a free King from the tableau', () => {
    const s = build({ tableau: { 22: c(13, 'D') } });
    const next = tap(s, T(22), 0)!;
    expect(next.tableau[22]).toEqual([]);
    expect(ids(next.done)).toEqual([c(13, 'D').id]);
  });

  it('removes a King from the top of the waste', () => {
    const s = build({ waste: [c(13, 'C')] });
    const next = tap(s, WASTE, 5)!;
    expect(next.waste).toEqual([]);
    expect(ids(next.done)).toEqual([c(13, 'C').id]);
  });

  it('does nothing for a covered King', () => {
    const s = build({ tableau: { 10: c(13, 'S'), 15: c(1, 'S'), 16: c(1, 'H') } });
    expect(tap(s, T(10), 0)).toBeNull();
  });

  it('does nothing for a non-King card or an empty position', () => {
    const s = build({ tableau: { 22: c(5, 'D') }, waste: [c(5, 'S')] });
    expect(tap(s, T(22), 0)).toBeNull();
    expect(tap(s, WASTE, 0)).toBeNull();
    expect(tap(s, T(23), 0)).toBeNull();
    expect(tap(s, DONE, 0)).toBeNull();
  });

  it('does not change the original state', () => {
    const s = build({ stock: [c(2, 'S', false)], tableau: { 22: c(13, 'D') } });
    const snapshot = JSON.stringify(s);
    tap(s, STOCK, 0);
    tap(s, T(22), 0);
    expect(JSON.stringify(s)).toBe(snapshot);
  });
});

describe('settle and isWon', () => {
  it('settle never does anything', () => {
    expect(settle(newPyramid(1))).toBeNull();
    expect(settle(build())).toBeNull();
  });

  it('is not won at the start', () => {
    expect(isWon(newPyramid(1))).toBe(false);
  });

  it('is won when every position is empty, whatever is left in the stock and waste', () => {
    expect(isWon(build({ stock: [c(2, 'S', false)], waste: [c(3, 'S')] }))).toBe(true);
  });

  it('is not won while any position holds a card', () => {
    expect(isWon(build({ tableau: { 0: c(13, 'S') } }))).toBe(false);
  });

  it('is won by removing the last card', () => {
    const s = build({ tableau: { 21: c(13, 'S') } });
    expect(isWon(tap(s, T(21), 0)!)).toBe(true);
  });
});
