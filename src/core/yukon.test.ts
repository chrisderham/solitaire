import { describe, expect, it } from 'vitest';
import { standardCard, type Card, type PileRef, type Suit } from './cards';
import { allCards, canPickUp, isWon, move, newYukon, pileOf, settle, tap, type YukonState } from './yukon';

const SUIT_INDEX: Record<Suit, number> = { S: 0, H: 1, D: 2, C: 3 };

/** A card by rank and suit, face up unless said otherwise. */
function c(rank: number, suit: Suit, up = true): Card {
  return standardCard(SUIT_INDEX[suit] * 13 + rank - 1, up);
}

/** Cards from the Ace up to `rank` of one suit, as a foundation pile would hold them. */
function upTo(suit: Suit, rank: number): Card[] {
  const out: Card[] = [];
  for (let r = 1; r <= rank; r++) {
    out.push(c(r, suit));
  }
  return out;
}

interface Layout {
  foundations?: Record<number, Card[]>;
  tableau?: Record<number, Card[]>;
}

/** A hand-made position: every pile empty unless the layout says otherwise. */
function build(layout: Layout = {}): YukonState {
  return {
    ...newYukon(1),
    foundations: Array.from({ length: 4 }, (_, i) => layout.foundations?.[i] ?? []),
    tableau: Array.from({ length: 7 }, (_, i) => layout.tableau?.[i] ?? []),
  };
}

const T = (index: number): PileRef => ({ kind: 'tableau', index });
const F = (index: number): PileRef => ({ kind: 'foundation', index });

function ids(pile: readonly Card[]): number[] {
  return pile.map((card) => card.id);
}

describe('newYukon', () => {
  const state = newYukon(123);

  it('deals seven columns: one face-up card, then c face-down followed by five face-up', () => {
    expect(state.tableau).toHaveLength(7);
    expect(state.tableau[0]).toHaveLength(1);
    expect(state.tableau[0][0].up).toBe(true);
    for (let col = 1; col < 7; col++) {
      const column = state.tableau[col];
      expect(column).toHaveLength(col + 5);
      column.forEach((card, j) => {
        expect(card.up).toBe(j >= col);
      });
    }
  });

  it('has empty foundations and no other piles', () => {
    expect(state.foundations).toHaveLength(4);
    expect(state.foundations.every((pile) => pile.length === 0)).toBe(true);
  });

  it('uses all 52 ids exactly once', () => {
    const all = ids(allCards(state));
    expect(all).toHaveLength(52);
    expect([...all].sort((a, b) => a - b)).toEqual(Array.from({ length: 52 }, (_, i) => i));
  });

  it('is deterministic per seed and differs between seeds', () => {
    expect(newYukon(5)).toEqual(newYukon(5));
    expect(newYukon(5)).not.toEqual(newYukon(6));
  });

  it('records its game and seed', () => {
    expect(state.game).toBe('yukon');
    expect(state.seed).toBe(123);
  });
});

describe('pileOf', () => {
  it('finds foundations and columns and gives [] for anything else', () => {
    const state = build({ foundations: { 2: [c(1, 'D')] }, tableau: { 3: [c(9, 'C')] } });
    expect(ids(pileOf(state, F(2)))).toEqual([c(1, 'D').id]);
    expect(ids(pileOf(state, T(3)))).toEqual([c(9, 'C').id]);
    expect(pileOf(state, { kind: 'stock', index: 0 })).toEqual([]);
    expect(pileOf(state, { kind: 'cell', index: 0 })).toEqual([]);
    expect(pileOf(state, T(9))).toEqual([]);
  });
});

describe('canPickUp', () => {
  it('allows any face-up column card, in sequence or not', () => {
    const state = build({ tableau: { 0: [c(2, 'D', false), c(9, 'S'), c(4, 'H'), c(13, 'C')] } });
    expect(canPickUp(state, T(0), 0)).toBe(false);
    expect(canPickUp(state, T(0), 1)).toBe(true);
    expect(canPickUp(state, T(0), 2)).toBe(true);
    expect(canPickUp(state, T(0), 3)).toBe(true);
  });

  it('allows only the top card of a foundation', () => {
    const state = build({ foundations: { 0: upTo('S', 3) } });
    expect(canPickUp(state, F(0), 2)).toBe(true);
    expect(canPickUp(state, F(0), 1)).toBe(false);
  });

  it('refuses out-of-range indexes and other pile kinds', () => {
    const state = build({ tableau: { 0: [c(7, 'H')] } });
    expect(canPickUp(state, T(0), 1)).toBe(false);
    expect(canPickUp(state, T(0), -1)).toBe(false);
    expect(canPickUp(state, { kind: 'stock', index: 0 }, 0)).toBe(false);
  });
});

describe('tableau moves', () => {
  it('allows a card one rank lower in the opposite colour', () => {
    const state = build({ tableau: { 0: [c(7, 'S')], 1: [c(6, 'H')] } });
    const next = move(state, T(1), 0, T(0))!;
    expect(ids(next.tableau[0])).toEqual([c(7, 'S').id, c(6, 'H').id]);
    expect(next.tableau[1]).toEqual([]);
  });

  it('rejects red on red, black on black and the wrong rank', () => {
    const state = build({
      tableau: { 0: [c(7, 'D')], 1: [c(6, 'H')], 2: [c(7, 'C')], 3: [c(6, 'S')], 4: [c(5, 'H')], 5: [c(7, 'S')] },
    });
    expect(move(state, T(1), 0, T(0))).toBeNull();
    expect(move(state, T(3), 0, T(2))).toBeNull();
    expect(move(state, T(4), 0, T(5))).toBeNull();
  });

  it('moves a card with the cards on it even when they are out of sequence', () => {
    const state = build({ tableau: { 0: [c(8, 'S')], 1: [c(9, 'C', false), c(7, 'H'), c(2, 'D'), c(12, 'S')] } });
    const next = move(state, T(1), 1, T(0))!;
    expect(ids(next.tableau[0])).toEqual([c(8, 'S').id, c(7, 'H').id, c(2, 'D').id, c(12, 'S').id]);
    expect(ids(next.tableau[1])).toEqual([c(9, 'C').id]);
  });

  it('only the first moved card has to fit', () => {
    const state = build({ tableau: { 0: [c(8, 'S')], 1: [c(2, 'D'), c(7, 'H')] } });
    // The 2D is under the 7H, but 7H is what lands on 8S, not 2D.
    expect(move(state, T(1), 0, T(0))).toBeNull();
    expect(move(state, T(1), 1, T(0))).not.toBeNull();
  });

  it('allows only a King onto an empty column by default', () => {
    const state = build({ tableau: { 1: [c(13, 'H')], 2: [c(12, 'S')] } });
    expect(move(state, T(1), 0, T(0))).not.toBeNull();
    expect(move(state, T(2), 0, T(0))).toBeNull();
  });

  it('allows a King with a jumble on top of it onto an empty column', () => {
    const state = build({ tableau: { 1: [c(13, 'H'), c(3, 'S'), c(9, 'D')] } });
    const next = move(state, T(1), 0, T(0))!;
    expect(ids(next.tableau[0])).toEqual([c(13, 'H').id, c(3, 'S').id, c(9, 'D').id]);
  });

  it('allows any card onto an empty column with anyCardToEmpty', () => {
    const state = build({ tableau: { 1: [c(12, 'S'), c(4, 'D')] } });
    expect(move(state, T(1), 0, T(0))).toBeNull();
    const next = move(state, T(1), 0, T(0), { anyCardToEmpty: true })!;
    expect(ids(next.tableau[0])).toEqual([c(12, 'S').id, c(4, 'D').id]);
  });

  it('refuses to drop on a face-down card', () => {
    const state = build({ tableau: { 0: [c(7, 'S', false)], 1: [c(6, 'H')] } });
    expect(move(state, T(1), 0, T(0))).toBeNull();
  });

  it('refuses to pick up a face-down card', () => {
    const state = build({ tableau: { 0: [c(7, 'H', false), c(6, 'S')], 1: [c(8, 'S')] } });
    expect(move(state, T(0), 0, T(1))).toBeNull();
  });

  it('turns up the card uncovered by a move', () => {
    const state = build({ tableau: { 0: [c(9, 'C', false), c(8, 'H')], 1: [c(9, 'S')] } });
    const next = move(state, T(0), 1, T(1))!;
    expect(next.tableau[0]).toHaveLength(1);
    expect(next.tableau[0][0].up).toBe(true);
  });

  it('refuses a column index out of range and a move onto itself', () => {
    const state = build({ tableau: { 0: [c(13, 'S')] } });
    expect(move(state, T(0), 0, T(7))).toBeNull();
    expect(move(state, T(0), 0, T(-1))).toBeNull();
    expect(move(state, T(0), 0, T(0))).toBeNull();
  });

  it('cannot move to the stock, waste or a cell', () => {
    const state = build({ tableau: { 0: [c(13, 'S')] } });
    expect(move(state, T(0), 0, { kind: 'stock', index: 0 })).toBeNull();
    expect(move(state, T(0), 0, { kind: 'waste', index: 0 })).toBeNull();
    expect(move(state, T(0), 0, { kind: 'cell', index: 0 })).toBeNull();
  });
});

describe('foundation moves', () => {
  it('accepts an Ace on an empty foundation and then the same suit +1 only', () => {
    let state = build({ tableau: { 0: [c(1, 'S')], 1: [c(2, 'S')], 2: [c(2, 'H')], 3: [c(3, 'S')] } });
    expect(move(state, T(2), 0, F(0))).toBeNull();
    state = move(state, T(0), 0, F(0))!;
    expect(ids(state.foundations[0])).toEqual([c(1, 'S').id]);
    expect(move(state, T(2), 0, F(0))).toBeNull();
    expect(move(state, T(3), 0, F(0))).toBeNull();
    const next = move(state, T(1), 0, F(0))!;
    expect(ids(next.foundations[0])).toEqual([c(1, 'S').id, c(2, 'S').id]);
  });

  it('rejects a non-Ace on an empty foundation', () => {
    const state = build({ tableau: { 0: [c(2, 'S')] } });
    expect(move(state, T(0), 0, F(0))).toBeNull();
  });

  it('does not allow more than one card onto a foundation', () => {
    const state = build({ foundations: { 0: [c(1, 'S')] }, tableau: { 0: [c(2, 'S'), c(9, 'H')] } });
    expect(canPickUp(state, T(0), 0)).toBe(true);
    expect(move(state, T(0), 0, F(0))).toBeNull();
  });

  it('turns up the card uncovered by playing to a foundation', () => {
    const state = build({ foundations: { 0: [c(1, 'S')] }, tableau: { 0: [c(9, 'C', false), c(2, 'S')] } });
    const next = move(state, T(0), 1, F(0))!;
    expect(next.tableau[0][0].up).toBe(true);
  });

  it('lets a foundation top card go back to a valid column but not to another foundation', () => {
    const state = build({ foundations: { 0: upTo('S', 2) }, tableau: { 0: [c(3, 'H')] } });
    const next = move(state, F(0), 1, T(0))!;
    expect(ids(next.tableau[0])).toEqual([c(3, 'H').id, c(2, 'S').id]);
    expect(ids(next.foundations[0])).toEqual([c(1, 'S').id]);
    expect(move(state, F(0), 1, F(1))).toBeNull();
    expect(move(state, F(0), 1, F(0))).toBeNull();
    expect(canPickUp(state, F(0), 0)).toBe(false);
  });

  it('refuses a foundation index out of range', () => {
    const state = build({ tableau: { 0: [c(1, 'S')] } });
    expect(move(state, T(0), 0, F(4))).toBeNull();
  });
});

describe('tap', () => {
  it('sends an Ace to the first empty foundation', () => {
    const state = build({ foundations: { 0: [c(1, 'S')] }, tableau: { 0: [c(1, 'D')] } });
    const next = tap(state, T(0), 0)!;
    expect(ids(next.foundations[1])).toEqual([c(1, 'D').id]);
  });

  it('sends a 2 to its own suit pile', () => {
    const state = build({ foundations: { 0: [c(1, 'S')], 1: [c(1, 'H')] }, tableau: { 3: [c(2, 'H')] } });
    const next = tap(state, T(3), 0)!;
    expect(ids(next.foundations[1])).toEqual([c(1, 'H').id, c(2, 'H').id]);
  });

  it('prefers a foundation over a column', () => {
    const state = build({ foundations: { 0: [c(1, 'S')] }, tableau: { 0: [c(3, 'H')], 1: [c(2, 'S')] } });
    const next = tap(state, T(1), 0)!;
    expect(ids(next.foundations[0])).toEqual([c(1, 'S').id, c(2, 'S').id]);
  });

  it('does not try a foundation for a card with others on top of it', () => {
    const state = build({
      foundations: { 0: [c(1, 'S')] },
      tableau: { 0: [c(2, 'S'), c(9, 'D')], 1: [c(3, 'H')] },
    });
    const next = tap(state, T(0), 0)!;
    // 2S + 9D is a run of two, so it can only go to a column where 2S fits (on the 3H).
    expect(ids(next.tableau[1])).toEqual([c(3, 'H').id, c(2, 'S').id, c(9, 'D').id]);
  });

  it('tries columns starting after the source and wraps, so repeated taps cycle', () => {
    const state = build({ tableau: { 0: [c(6, 'H')], 2: [c(7, 'S')], 4: [c(7, 'C')] } });
    const first = tap(state, T(0), 0)!;
    expect(ids(first.tableau[2])).toEqual([c(7, 'S').id, c(6, 'H').id]);
    const second = tap(first, T(2), 1)!;
    expect(ids(second.tableau[4])).toEqual([c(7, 'C').id, c(6, 'H').id]);
    const third = tap(second, T(4), 1)!;
    expect(ids(third.tableau[2])).toEqual([c(7, 'S').id, c(6, 'H').id]);
  });

  it('moves a card with a jumble on top as a group when it fits a column', () => {
    const state = build({ tableau: { 0: [c(8, 'S')], 1: [c(7, 'H'), c(2, 'C'), c(11, 'D')] } });
    const next = tap(state, T(1), 0)!;
    expect(ids(next.tableau[0])).toEqual([c(8, 'S').id, c(7, 'H').id, c(2, 'C').id, c(11, 'D').id]);
    expect(next.tableau[1]).toEqual([]);
  });

  it('prefers a column with cards over an empty column', () => {
    const state = build({ tableau: { 1: [c(9, 'C', false), c(13, 'H')], 5: [] } });
    const next = tap(state, T(1), 1)!;
    expect(ids(next.tableau[2])).toEqual([c(13, 'H').id]);
  });

  it('sends a King to an empty column when it has no other place', () => {
    const state = build({ tableau: { 3: [c(9, 'C', false), c(13, 'H')] } });
    const next = tap(state, T(3), 1)!;
    expect(ids(next.tableau[4])).toEqual([c(13, 'H').id]);
    expect(next.tableau[3][0].up).toBe(true);
  });

  it('does not move a King that is already at the bottom of its column', () => {
    const state = build({ tableau: { 0: [c(13, 'H')] } });
    expect(tap(state, T(0), 0)).toBeNull();
  });

  it('passes the option through to empty-column moves', () => {
    const state = build({ tableau: { 1: [c(9, 'C', false), c(5, 'D')] } });
    expect(tap(state, T(1), 1)).toBeNull();
    const next = tap(state, T(1), 1, { anyCardToEmpty: true })!;
    expect(ids(next.tableau[2])).toEqual([c(5, 'D').id]);
  });

  it('taps a foundation card using its top card', () => {
    const state = build({ foundations: { 0: upTo('S', 3) }, tableau: { 0: [c(4, 'H')] } });
    const next = tap(state, F(0), 0)!;
    expect(ids(next.tableau[0])).toEqual([c(4, 'H').id, c(3, 'S').id]);
  });

  it('returns null when nothing is legal, or for a face-down card or an empty pile', () => {
    const state = build({ tableau: { 0: [c(5, 'S')], 1: [c(9, 'D')], 2: [c(6, 'H', false), c(5, 'C')] } });
    expect(tap(state, T(0), 0)).toBeNull();
    expect(tap(state, T(2), 0)).toBeNull();
    expect(tap(state, T(3), 0)).toBeNull();
  });
});

describe('settle', () => {
  function nearlyDone(): YukonState {
    return build({
      foundations: { 0: upTo('S', 11), 1: upTo('H', 9), 2: upTo('D', 11), 3: upTo('C', 11) },
      tableau: {
        0: [c(13, 'S'), c(12, 'S')],
        1: [c(13, 'H'), c(12, 'H'), c(11, 'H'), c(10, 'H')],
        2: [c(13, 'D'), c(12, 'D')],
        3: [c(13, 'C'), c(12, 'C')],
      },
    });
  }

  it('sends the lowest available card to its foundation', () => {
    const next = settle(nearlyDone())!;
    expect(next.foundations[1]).toHaveLength(10);
    expect(next.foundations[1][9].id).toBe(c(10, 'H').id);
    expect(next.tableau[1]).toHaveLength(3);
  });

  it('returns null when a card is face down', () => {
    const state = nearlyDone();
    const hidden = { ...state, tableau: [[c(13, 'S', false), c(12, 'S')], ...state.tableau.slice(1)] };
    expect(settle(hidden)).toBeNull();
  });

  it('returns null when a column is out of order', () => {
    const state = build({
      foundations: { 0: upTo('S', 11), 1: upTo('H', 9) },
      tableau: { 0: [c(10, 'H'), c(12, 'S')], 1: [c(12, 'H')] },
    });
    expect(settle(state)).toBeNull();
  });

  it('returns null at the start of a normal deal', () => {
    expect(settle(newYukon(1))).toBeNull();
  });

  it('returns null when the game is won', () => {
    const won = build({ foundations: { 0: upTo('S', 13), 1: upTo('H', 13), 2: upTo('D', 13), 3: upTo('C', 13) } });
    expect(settle(won)).toBeNull();
  });

  it('repeated settle reaches a win', () => {
    let current = nearlyDone();
    let steps = 0;
    let next = settle(current);
    while (next && steps < 100) {
      current = next;
      steps++;
      next = settle(current);
    }
    expect(steps).toBe(52 - 11 - 9 - 11 - 11);
    expect(isWon(current)).toBe(true);
    expect(new Set(ids(allCards(current))).size).toBe(52);
  });
});

describe('isWon', () => {
  it('is true only when all four foundations hold 13 cards', () => {
    const full = { 0: upTo('S', 13), 1: upTo('H', 13), 2: upTo('D', 13), 3: upTo('C', 13) };
    expect(isWon(build({ foundations: full }))).toBe(true);
    expect(isWon(build({ foundations: { ...full, 3: upTo('C', 12) } }))).toBe(false);
    expect(isWon(newYukon(1))).toBe(false);
  });
});

describe('immutability', () => {
  it('never mutates the input state', () => {
    const states: YukonState[] = [
      newYukon(7),
      build({
        tableau: { 0: [c(9, 'C', false), c(8, 'H')], 1: [c(9, 'S')], 2: [c(1, 'D')] },
        foundations: { 0: [c(1, 'S')] },
      }),
    ];
    for (const state of states) {
      const before = structuredClone(state);
      move(state, T(0), 1, T(1));
      move(state, T(2), 0, F(0));
      tap(state, T(0), 1);
      tap(state, T(2), 0);
      settle(state);
      expect(state).toEqual(before);
    }
  });
});
