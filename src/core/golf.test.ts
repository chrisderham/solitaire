import { describe, expect, it } from 'vitest';
import { shuffledDeck, standardCard, type Card, type PileRef, type Suit } from './cards';
import {
  TABLEAU_COLUMNS,
  allCards,
  canPickUp,
  isWon,
  move,
  newGolf,
  pileOf,
  settle,
  tap,
  type GolfState,
} from './golf';

const SUIT_INDEX: Record<Suit, number> = { S: 0, H: 1, D: 2, C: 3 };

/** A card by rank and suit, face up unless said otherwise. */
function c(rank: number, suit: Suit, up = true): Card {
  return standardCard(SUIT_INDEX[suit] * 13 + rank - 1, up);
}

interface Layout {
  stock?: Card[];
  waste?: Card[];
  tableau?: Record<number, Card[]>;
}

/** A hand-made position: every pile empty unless the layout says otherwise. */
function build(layout: Layout = {}): GolfState {
  return {
    ...newGolf(1),
    stock: layout.stock ?? [],
    waste: layout.waste ?? [],
    tableau: Array.from({ length: TABLEAU_COLUMNS }, (_, i) => layout.tableau?.[i] ?? []),
  };
}

const T = (index: number): PileRef => ({ kind: 'tableau', index });
const WASTE: PileRef = { kind: 'waste', index: 0 };
const STOCK: PileRef = { kind: 'stock', index: 0 };

function ids(pile: readonly Card[]): number[] {
  return pile.map((card) => card.id);
}

describe('newGolf', () => {
  const state = newGolf(123);
  const deck = shuffledDeck(123);

  it('deals seven face-up columns of five', () => {
    expect(state.tableau).toHaveLength(7);
    state.tableau.forEach((column) => {
      expect(column).toHaveLength(5);
      expect(column.every((card) => card.up)).toBe(true);
    });
  });

  it('deals row by row: card i goes to column i % 7', () => {
    state.tableau.forEach((column, col) => {
      column.forEach((card, row) => {
        expect(card.id).toBe(deck[row * 7 + col].id);
      });
    });
  });

  it('puts 16 face-down cards in the stock and one face-up card on the waste', () => {
    expect(state.stock).toHaveLength(16);
    expect(state.stock.every((card) => !card.up)).toBe(true);
    expect(ids(state.stock)).toEqual(ids(deck.slice(35, 51)));
    expect(state.waste).toHaveLength(1);
    expect(state.waste[0].up).toBe(true);
    expect(state.waste[0].id).toBe(deck[51].id);
  });

  it('uses all 52 cards exactly once', () => {
    const all = allCards(state);
    expect(all).toHaveLength(52);
    expect(new Set(all.map((card) => card.id)).size).toBe(52);
  });

  it('gives the same deal for the same seed and a different one for another seed', () => {
    expect(newGolf(123)).toEqual(state);
    expect(ids(newGolf(124).tableau.flat())).not.toEqual(ids(state.tableau.flat()));
  });

  it('records game and seed', () => {
    expect(state.game).toBe('golf');
    expect(state.seed).toBe(123);
  });
});

describe('pileOf', () => {
  it('returns the named piles and empty for unknown ones', () => {
    const s = build({ stock: [c(1, 'S', false)], waste: [c(2, 'S')], tableau: { 3: [c(3, 'S')] } });
    expect(ids(pileOf(s, STOCK))).toEqual([c(1, 'S').id]);
    expect(ids(pileOf(s, WASTE))).toEqual([c(2, 'S').id]);
    expect(ids(pileOf(s, T(3)))).toEqual([c(3, 'S').id]);
    expect(pileOf(s, T(9))).toEqual([]);
    expect(pileOf(s, { kind: 'foundation', index: 0 })).toEqual([]);
  });
});

describe('canPickUp', () => {
  const state = newGolf(7);

  it('allows only the last card of a column', () => {
    for (let col = 0; col < 7; col++) {
      for (let row = 0; row < 5; row++) {
        expect(canPickUp(state, T(col), row)).toBe(row === 4);
      }
    }
  });

  it('rejects the stock, the waste, unknown columns and empty columns', () => {
    expect(canPickUp(state, STOCK, 15)).toBe(false);
    expect(canPickUp(state, WASTE, 0)).toBe(false);
    expect(canPickUp(state, T(9), 0)).toBe(false);
    expect(canPickUp(build(), T(0), 0)).toBe(false);
    expect(canPickUp(build(), T(0), -1)).toBe(false);
  });
});

describe('move', () => {
  it('plays a column top one rank above or below the waste top', () => {
    const s = build({ waste: [c(5, 'S')], tableau: { 0: [c(9, 'S'), c(6, 'H')], 1: [c(4, 'D')] } });
    const up = move(s, T(0), 1, WASTE)!;
    expect(ids(up.waste)).toEqual([c(5, 'S').id, c(6, 'H').id]);
    expect(ids(up.tableau[0])).toEqual([c(9, 'S').id]);
    const down = move(s, T(1), 0, WASTE)!;
    expect(ids(down.waste)).toEqual([c(5, 'S').id, c(4, 'D').id]);
    expect(down.tableau[1]).toEqual([]);
  });

  it('ignores suit', () => {
    const s = build({ waste: [c(5, 'S')], tableau: { 0: [c(6, 'S')] } });
    expect(move(s, T(0), 0, WASTE)).not.toBeNull();
  });

  it('rejects the same rank and ranks two or more apart', () => {
    const s = build({ waste: [c(5, 'S')], tableau: { 0: [c(5, 'H')], 1: [c(7, 'H')], 2: [c(2, 'H')] } });
    expect(move(s, T(0), 0, WASTE)).toBeNull();
    expect(move(s, T(1), 0, WASTE)).toBeNull();
    expect(move(s, T(2), 0, WASTE)).toBeNull();
  });

  it('lets an Ace go on a King and a King go on an Ace', () => {
    const onKing = build({ waste: [c(13, 'S')], tableau: { 0: [c(1, 'H')] } });
    expect(move(onKing, T(0), 0, WASTE)).not.toBeNull();
    const onAce = build({ waste: [c(1, 'S')], tableau: { 0: [c(13, 'H')] } });
    expect(move(onAce, T(0), 0, WASTE)).not.toBeNull();
  });

  it('does not wrap anywhere else', () => {
    const s = build({ waste: [c(13, 'S')], tableau: { 0: [c(2, 'H')], 1: [c(12, 'H')] } });
    expect(move(s, T(0), 0, WASTE)).toBeNull();
    expect(move(s, T(1), 0, WASTE)).not.toBeNull();
  });

  it('rejects a covered card', () => {
    const s = build({ waste: [c(5, 'S')], tableau: { 0: [c(6, 'H'), c(9, 'H')] } });
    expect(move(s, T(0), 0, WASTE)).toBeNull();
  });

  it('rejects an empty column or an empty waste', () => {
    expect(move(build({ waste: [c(5, 'S')] }), T(0), 0, WASTE)).toBeNull();
    expect(move(build({ tableau: { 0: [c(6, 'H')] } }), T(0), 0, WASTE)).toBeNull();
  });

  it('rejects other sources and targets', () => {
    const s = build({ waste: [c(5, 'S')], stock: [c(6, 'H', false)], tableau: { 0: [c(6, 'H')] } });
    expect(move(s, STOCK, 0, WASTE)).toBeNull();
    expect(move(s, WASTE, 0, WASTE)).toBeNull();
    expect(move(s, T(0), 0, T(1))).toBeNull();
    expect(move(s, T(0), 0, STOCK)).toBeNull();
  });

  it('does not change the original state', () => {
    const s = build({ waste: [c(5, 'S')], tableau: { 0: [c(9, 'S'), c(6, 'H')] } });
    const snapshot = JSON.stringify(s);
    move(s, T(0), 1, WASTE);
    expect(JSON.stringify(s)).toBe(snapshot);
  });

  it('keeps every card exactly once', () => {
    const s = newGolf(5);
    for (let col = 0; col < 7; col++) {
      const next = move(s, T(col), 4, WASTE);
      if (next) {
        expect(new Set(allCards(next).map((card) => card.id)).size).toBe(52);
        expect(next.waste).toHaveLength(2);
        expect(next.tableau[col]).toHaveLength(4);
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
    expect(tap(build({ waste: [c(9, 'S'), c(4, 'S')] }), STOCK, 0)).toBeNull();
  });

  it('plays a column top to the waste when legal', () => {
    const s = build({ waste: [c(5, 'S')], tableau: { 2: [c(9, 'S'), c(4, 'H')] } });
    const next = tap(s, T(2), 1)!;
    expect(ids(next.waste)).toEqual([c(5, 'S').id, c(4, 'H').id]);
    expect(ids(next.tableau[2])).toEqual([c(9, 'S').id]);
  });

  it('returns null for an illegal card, a covered card or an empty column', () => {
    const s = build({ waste: [c(5, 'S')], tableau: { 0: [c(6, 'H'), c(9, 'H')] } });
    expect(tap(s, T(0), 1)).toBeNull();
    expect(tap(s, T(0), 0)).toBeNull();
    expect(tap(s, T(1), 0)).toBeNull();
  });

  it('returns null when tapping the waste', () => {
    expect(tap(build({ waste: [c(5, 'S')] }), WASTE, 0)).toBeNull();
  });

  it('does not change the original state', () => {
    const s = build({ stock: [c(2, 'S', false)], waste: [c(5, 'S')], tableau: { 0: [c(6, 'H')] } });
    const snapshot = JSON.stringify(s);
    tap(s, STOCK, 0);
    tap(s, T(0), 0);
    expect(JSON.stringify(s)).toBe(snapshot);
  });
});

describe('settle and isWon', () => {
  it('settle never does anything', () => {
    expect(settle(newGolf(1))).toBeNull();
    expect(settle(build())).toBeNull();
  });

  it('is not won at the start', () => {
    expect(isWon(newGolf(1))).toBe(false);
  });

  it('is won when every column is empty, whatever is left in the stock', () => {
    expect(isWon(build({ stock: [c(2, 'S', false)], waste: [c(3, 'S')] }))).toBe(true);
  });

  it('is not won while any column holds a card', () => {
    expect(isWon(build({ tableau: { 6: [c(13, 'S')] } }))).toBe(false);
  });

  it('is won by playing the last card', () => {
    const s = build({ waste: [c(5, 'S')], tableau: { 3: [c(6, 'H')] } });
    expect(isWon(tap(s, T(3), 0)!)).toBe(true);
  });
});
