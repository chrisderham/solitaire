import { describe, expect, it } from 'vitest';
import type { Card, PileRef, Suit } from './cards';
import { locate } from './game';
import {
  allCards,
  canAutoFinish,
  canPickUp,
  draw,
  fitsFoundation,
  fitsTableau,
  foundationFor,
  isWon,
  klondikeCard,
  move,
  newKlondike,
  settle,
  tap,
  type DrawCount,
  type KlondikeState,
} from './klondike';

const SUIT_INDEX: Record<Suit, number> = { S: 0, H: 1, D: 2, C: 3 };

/** A card by rank and suit, face up unless said otherwise. */
function c(rank: number, suit: Suit, up = true): Card {
  return klondikeCard(SUIT_INDEX[suit] * 13 + rank - 1, up);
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
  stock?: Card[];
  waste?: Card[];
  foundations?: Record<number, Card[]>;
  tableau?: Record<number, Card[]>;
  drawCount?: DrawCount;
}

/** A hand-made position: every pile empty unless the layout says otherwise. */
function build(layout: Layout = {}): KlondikeState {
  return {
    ...newKlondike(1, layout.drawCount ?? 1),
    stock: layout.stock ?? [],
    waste: layout.waste ?? [],
    foundations: Array.from({ length: 4 }, (_, i) => layout.foundations?.[i] ?? []),
    tableau: Array.from({ length: 7 }, (_, i) => layout.tableau?.[i] ?? []),
  };
}

const T = (index: number): PileRef => ({ kind: 'tableau', index });
const F = (index: number): PileRef => ({ kind: 'foundation', index });
const WASTE: PileRef = { kind: 'waste', index: 0 };
const STOCK: PileRef = { kind: 'stock', index: 0 };

function ids(pile: readonly Card[]): number[] {
  return pile.map((card) => card.id);
}

describe('newKlondike', () => {
  const state = newKlondike(123, 3);

  it('deals seven columns of 1..7 cards with only the last face up', () => {
    expect(state.tableau).toHaveLength(7);
    state.tableau.forEach((column, i) => {
      expect(column).toHaveLength(i + 1);
      column.forEach((card, j) => {
        expect(card.up).toBe(j === column.length - 1);
      });
    });
  });

  it('leaves 24 face-down cards in the stock and empty waste and foundations', () => {
    expect(state.stock).toHaveLength(24);
    expect(state.stock.every((card) => !card.up)).toBe(true);
    expect(state.waste).toEqual([]);
    expect(state.foundations).toHaveLength(4);
    expect(state.foundations.every((pile) => pile.length === 0)).toBe(true);
  });

  it('uses all 52 ids exactly once', () => {
    const all = ids(allCards(state));
    expect(all).toHaveLength(52);
    expect(new Set(all).size).toBe(52);
    expect([...all].sort((a, b) => a - b)).toEqual(Array.from({ length: 52 }, (_, i) => i));
  });

  it('is deterministic per seed and differs between seeds', () => {
    expect(newKlondike(5)).toEqual(newKlondike(5));
    expect(newKlondike(5)).not.toEqual(newKlondike(6));
    expect(ids(newKlondike(5).stock)).not.toEqual(ids(newKlondike(6).stock));
  });

  it('stores the draw count', () => {
    expect(newKlondike(1, 1).drawCount).toBe(1);
    expect(newKlondike(1, 3).drawCount).toBe(3);
  });
});

describe('draw', () => {
  it('draw 1 moves the top stock card to the waste face up', () => {
    const state = build({ stock: [c(2, 'S', false), c(3, 'S', false), c(4, 'S', false)] });
    const next = draw(state);
    expect(next).not.toBeNull();
    expect(next!.stock).toHaveLength(2);
    expect(next!.waste).toHaveLength(1);
    expect(next!.waste[0].id).toBe(c(4, 'S').id);
    expect(next!.waste[0].up).toBe(true);
  });

  it('draw 3 moves three cards and the waste top is the third drawn', () => {
    const state = newKlondike(1, 3);
    const stock = state.stock;
    const next = draw(state)!;
    expect(next.stock).toHaveLength(21);
    expect(next.waste).toHaveLength(3);
    expect(ids(next.waste)).toEqual([
      stock[stock.length - 1].id,
      stock[stock.length - 2].id,
      stock[stock.length - 3].id,
    ]);
    expect(next.waste[2].id).toBe(stock[stock.length - 3].id);
    expect(next.waste.every((card) => card.up)).toBe(true);
  });

  it('draw 3 takes fewer cards when fewer are left', () => {
    const state = build({ drawCount: 3, stock: [c(2, 'S', false), c(3, 'S', false)] });
    const next = draw(state)!;
    expect(next.stock).toHaveLength(0);
    expect(next.waste).toHaveLength(2);
  });

  it('recycles the waste into the stock when the stock is empty', () => {
    const waste = [c(9, 'D'), c(8, 'D'), c(7, 'D')];
    const next = draw(build({ waste }))!;
    expect(ids(next.stock)).toEqual([7, 8, 9].map((r) => c(r, 'D').id));
    expect(next.stock.every((card) => !card.up)).toBe(true);
    expect(next.waste).toEqual([]);
  });

  it('gives the same order again after a full pass and recycle (draw 1)', () => {
    const state = newKlondike(2, 1);
    let current = state;
    for (let i = 0; i < 24; i++) {
      current = draw(current)!;
    }
    expect(current.stock).toHaveLength(0);
    const recycled = draw(current)!;
    expect(ids(recycled.stock)).toEqual(ids(state.stock));
    expect(recycled.stock.every((card) => !card.up)).toBe(true);
  });

  it('gives the same order again after a full pass and recycle (draw 3)', () => {
    const state = newKlondike(2, 3);
    let current = state;
    for (let i = 0; i < 8; i++) {
      current = draw(current)!;
    }
    expect(current.stock).toHaveLength(0);
    const recycled = draw(current)!;
    expect(ids(recycled.stock)).toEqual(ids(state.stock));
  });

  it('returns null when stock and waste are both empty', () => {
    expect(draw(build())).toBeNull();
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

  it('allows only a King onto an empty column', () => {
    const state = build({ tableau: { 1: [c(13, 'H')], 2: [c(12, 'S')] } });
    expect(move(state, T(1), 0, T(0))).not.toBeNull();
    expect(move(state, T(2), 0, T(0))).toBeNull();
  });

  it('allows a run headed by a King onto an empty column', () => {
    const state = build({ tableau: { 1: [c(13, 'H'), c(12, 'S')], 2: [c(12, 'S'), c(11, 'H')] } });
    const next = move(state, T(1), 0, T(0))!;
    expect(ids(next.tableau[0])).toEqual([c(13, 'H').id, c(12, 'S').id]);
    expect(move(state, T(2), 0, T(0))).toBeNull();
  });

  it('moves a whole run onto a valid column', () => {
    const state = build({ tableau: { 0: [c(8, 'S')], 1: [c(7, 'H'), c(6, 'S')] } });
    const next = move(state, T(1), 0, T(0))!;
    expect(ids(next.tableau[0])).toEqual([c(8, 'S').id, c(7, 'H').id, c(6, 'S').id]);
    expect(next.tableau[1]).toEqual([]);
  });

  it('cannot pick up a run that is not alternating-descending', () => {
    const state = build({ tableau: { 0: [c(7, 'H'), c(6, 'H')], 1: [c(7, 'H'), c(5, 'S')] } });
    expect(canPickUp(state, T(0), 0)).toBe(false);
    expect(canPickUp(state, T(0), 1)).toBe(true);
    expect(canPickUp(state, T(1), 0)).toBe(false);
    expect(move(state, T(0), 0, T(2))).toBeNull();
  });

  it('cannot pick up face-down cards', () => {
    const state = build({ tableau: { 0: [c(7, 'H', false), c(6, 'S')] } });
    expect(canPickUp(state, T(0), 0)).toBe(false);
    expect(canPickUp(state, T(0), 1)).toBe(true);
  });

  it('cannot pick up out-of-range indexes', () => {
    const state = build({ tableau: { 0: [c(7, 'H')] } });
    expect(canPickUp(state, T(0), 1)).toBe(false);
    expect(canPickUp(state, T(0), -1)).toBe(false);
  });

  it('turns up the card uncovered by a move', () => {
    const state = build({ tableau: { 0: [c(9, 'C', false), c(8, 'H')], 1: [c(9, 'S')] } });
    const next = move(state, T(0), 1, T(1))!;
    expect(next.tableau[0]).toHaveLength(1);
    expect(next.tableau[0][0].up).toBe(true);
  });

  it('fitsTableau does not allow dropping on a face-down card', () => {
    expect(fitsTableau(c(6, 'H'), [c(7, 'S', false)])).toBe(false);
  });

  it('returns null when moving a pile onto itself', () => {
    const state = build({ tableau: { 0: [c(7, 'S')] } });
    expect(move(state, T(0), 0, T(0))).toBeNull();
  });
});

describe('any card into an empty column', () => {
  const ANY = { anyCardToEmpty: true };

  it('refuses a Queen by default but takes it with the option, via move', () => {
    const state = build({ tableau: { 1: [c(12, 'S')] } });
    expect(move(state, T(1), 0, T(0))).toBeNull();
    expect(move(state, T(1), 0, T(0), { anyCardToEmpty: false })).toBeNull();
    const next = move(state, T(1), 0, T(0), ANY)!;
    expect(ids(next.tableau[0])).toEqual([c(12, 'S').id]);
    expect(next.tableau[1]).toEqual([]);
  });

  it('takes a run headed by a Queen with the option', () => {
    const state = build({ tableau: { 1: [c(12, 'S'), c(11, 'H')] } });
    expect(move(state, T(1), 0, T(0))).toBeNull();
    const next = move(state, T(1), 0, T(0), ANY)!;
    expect(ids(next.tableau[0])).toEqual([c(12, 'S').id, c(11, 'H').id]);
  });

  it('takes a waste card with the option', () => {
    const state = build({ waste: [c(5, 'D')] });
    expect(move(state, WASTE, 0, T(0))).toBeNull();
    expect(move(state, WASTE, 0, T(0), ANY)).not.toBeNull();
  });

  it('refuses a Queen by default but takes it with the option, via tap', () => {
    const state = build({ tableau: { 1: [c(9, 'C', false), c(12, 'S')] } });
    expect(tap(state, T(1), 1)).toBeNull();
    const next = tap(state, T(1), 1, ANY)!;
    expect(ids(next.tableau[2])).toEqual([c(12, 'S').id]);
    expect(next.tableau[1][0].up).toBe(true);
  });

  it('still does not move a card that is already at the bottom of its column', () => {
    const state = build({ tableau: { 0: [c(12, 'S')] } });
    expect(tap(state, T(0), 0, ANY)).toBeNull();
  });

  it('fitsTableau follows the option for an empty pile only', () => {
    expect(fitsTableau(c(12, 'S'), [])).toBe(false);
    expect(fitsTableau(c(12, 'S'), [], true)).toBe(true);
    expect(fitsTableau(c(6, 'H'), [c(8, 'S')], true)).toBe(false);
  });

  it('a King goes into an empty column either way', () => {
    const state = build({ tableau: { 1: [c(13, 'H')] } });
    expect(move(state, T(1), 0, T(0))).not.toBeNull();
    expect(move(state, T(1), 0, T(0), ANY)).not.toBeNull();
    const withTwo = build({ tableau: { 1: [c(9, 'C', false), c(13, 'H')] } });
    expect(tap(withTwo, T(1), 1)).not.toBeNull();
    expect(tap(withTwo, T(1), 1, ANY)).not.toBeNull();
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
    expect(fitsFoundation(c(2, 'S'), [])).toBe(false);
    expect(fitsFoundation(c(1, 'S'), [])).toBe(true);
  });

  it('does not allow a run of more than one card onto a foundation', () => {
    const state = build({ foundations: { 0: [c(1, 'S')] }, tableau: { 0: [c(2, 'S'), c(1, 'H')] } });
    expect(canPickUp(state, T(0), 0)).toBe(true);
    expect(move(state, T(0), 0, F(0))).toBeNull();
  });

  it('lets a foundation top card go back to a valid tableau column', () => {
    const state = build({ foundations: { 0: [c(1, 'S'), c(2, 'S')] }, tableau: { 0: [c(3, 'H')] } });
    const next = move(state, F(0), 1, T(0))!;
    expect(ids(next.tableau[0])).toEqual([c(3, 'H').id, c(2, 'S').id]);
    expect(ids(next.foundations[0])).toEqual([c(1, 'S').id]);
    expect(canPickUp(state, F(0), 0)).toBe(false);
  });

  it('plays only the waste top card', () => {
    const state = build({ waste: [c(5, 'S'), c(1, 'H')] });
    expect(canPickUp(state, WASTE, 0)).toBe(false);
    expect(canPickUp(state, WASTE, 1)).toBe(true);
    expect(move(state, WASTE, 0, F(0))).toBeNull();
    const next = move(state, WASTE, 1, F(0))!;
    expect(ids(next.waste)).toEqual([c(5, 'S').id]);
    expect(ids(next.foundations[0])).toEqual([c(1, 'H').id]);
  });

  it('cannot take cards from the stock', () => {
    const state = build({ stock: [c(1, 'S', false)] });
    expect(canPickUp(state, STOCK, 0)).toBe(false);
  });

  it('cannot move anything to the stock or waste', () => {
    const state = build({ tableau: { 0: [c(13, 'H')] }, waste: [c(2, 'S')] });
    expect(move(state, T(0), 0, STOCK)).toBeNull();
    expect(move(state, T(0), 0, WASTE)).toBeNull();
    expect(move(state, WASTE, 0, STOCK)).toBeNull();
  });

  it('returns null when moving to the same pile', () => {
    const state = build({ waste: [c(2, 'S')], foundations: { 0: [c(1, 'S')] } });
    expect(move(state, WASTE, 0, WASTE)).toBeNull();
    expect(move(state, F(0), 0, F(0))).toBeNull();
  });

  it('foundationFor finds the matching suit pile or the first empty one for an Ace', () => {
    const state = build({ foundations: { 0: [c(1, 'S')], 1: [c(1, 'H')] } });
    expect(foundationFor(state, c(2, 'H'))).toBe(1);
    expect(foundationFor(state, c(1, 'D'))).toBe(2);
    expect(foundationFor(state, c(5, 'C'))).toBe(-1);
  });
});

describe('tap', () => {
  it('draws when the stock is tapped', () => {
    const state = newKlondike(4, 1);
    expect(tap(state, STOCK, 0)).toEqual(draw(state));
  });

  it('sends an Ace to the first empty foundation', () => {
    const state = build({ foundations: { 0: [c(1, 'S')] }, tableau: { 0: [c(1, 'D')] } });
    const next = tap(state, T(0), 0)!;
    expect(ids(next.foundations[1])).toEqual([c(1, 'D').id]);
    const fresh = build({ tableau: { 0: [c(1, 'D')] } });
    expect(ids(tap(fresh, T(0), 0)!.foundations[0])).toEqual([c(1, 'D').id]);
  });

  it('sends a 2 to its own suit pile', () => {
    const state = build({
      foundations: { 0: [c(1, 'S')], 1: [c(1, 'H')] },
      tableau: { 3: [c(2, 'H')] },
    });
    const next = tap(state, T(3), 0)!;
    expect(ids(next.foundations[1])).toEqual([c(1, 'H').id, c(2, 'H').id]);
  });

  it('prefers a foundation over a tableau column', () => {
    const state = build({
      foundations: { 0: [c(1, 'S')] },
      tableau: { 0: [c(3, 'H')], 1: [c(2, 'S')] },
    });
    const next = tap(state, T(1), 0)!;
    expect(ids(next.foundations[0])).toEqual([c(1, 'S').id, c(2, 'S').id]);
  });

  it('tries columns starting after the source and wraps, so repeated taps cycle', () => {
    const state = build({ tableau: { 0: [c(6, 'H')], 2: [c(7, 'S')], 4: [c(7, 'C')] } });
    const first = tap(state, T(0), 0)!;
    expect(ids(first.tableau[2])).toEqual([c(7, 'S').id, c(6, 'H').id]);
    const second = tap(first, T(2), 1)!;
    expect(ids(second.tableau[4])).toEqual([c(7, 'C').id, c(6, 'H').id]);
    expect(ids(second.tableau[2])).toEqual([c(7, 'S').id]);
    const third = tap(second, T(4), 1)!;
    expect(ids(third.tableau[2])).toEqual([c(7, 'S').id, c(6, 'H').id]);
  });

  it('sends a King to an empty column when it has no other place', () => {
    const state = build({ tableau: { 3: [c(9, 'C', false), c(13, 'H')] } });
    const next = tap(state, T(3), 1)!;
    expect(ids(next.tableau[4])).toEqual([c(13, 'H').id]);
    expect(next.tableau[3]).toHaveLength(1);
    expect(next.tableau[3][0].up).toBe(true);
  });

  it('does not move a King that is already at the bottom of its column', () => {
    const state = build({ tableau: { 0: [c(13, 'H')] } });
    expect(tap(state, T(0), 0)).toBeNull();
  });

  it('moves a face-up run as a group when tapped from its first card', () => {
    const state = build({ tableau: { 0: [c(8, 'S')], 1: [c(7, 'H'), c(6, 'S')] } });
    const next = tap(state, T(1), 0)!;
    expect(ids(next.tableau[0])).toEqual([c(8, 'S').id, c(7, 'H').id, c(6, 'S').id]);
    expect(next.tableau[1]).toEqual([]);
  });

  it('returns null when nothing is legal', () => {
    const state = build({ tableau: { 0: [c(5, 'S')], 1: [c(9, 'D')] } });
    expect(tap(state, T(0), 0)).toBeNull();
    expect(tap(state, T(1), 0)).toBeNull();
  });

  it('returns null when tapping a face-down card', () => {
    const state = build({ tableau: { 0: [c(6, 'H', false), c(5, 'S')], 1: [c(7, 'S')] } });
    expect(tap(state, T(0), 0)).toBeNull();
  });

  it('plays the waste top whichever waste card was tapped', () => {
    const state = build({ waste: [c(2, 'D'), c(6, 'H')], tableau: { 1: [c(7, 'S')] } });
    const next = tap(state, WASTE, 0)!;
    expect(ids(next.tableau[1])).toEqual([c(7, 'S').id, c(6, 'H').id]);
    expect(ids(next.waste)).toEqual([c(2, 'D').id]);
  });

  it('sends the waste card down to a column before up to a foundation, and a second tap sends it up', () => {
    const state = build({
      foundations: { 0: [c(1, 'S')] },
      waste: [c(2, 'S')],
      tableau: { 1: [c(3, 'H')] },
    });
    const down = tap(state, WASTE, 0)!;
    expect(ids(down.tableau[1])).toEqual([c(3, 'H').id, c(2, 'S').id]);
    expect(ids(down.foundations[0])).toEqual([c(1, 'S').id]);
    const up = tap(down, T(1), 1)!;
    expect(ids(up.foundations[0])).toEqual([c(1, 'S').id, c(2, 'S').id]);
  });

  it('sends the waste card up when no column takes it', () => {
    const state = build({
      foundations: { 0: [c(1, 'S')] },
      waste: [c(2, 'S')],
      tableau: { 1: [c(9, 'H')] },
    });
    const next = tap(state, WASTE, 0)!;
    expect(ids(next.foundations[0])).toEqual([c(1, 'S').id, c(2, 'S').id]);
    expect(next.waste).toEqual([]);
  });
});

describe('auto finish', () => {
  /** Everything on the foundations except a few top cards left face up in the columns. */
  function nearlyDone(): KlondikeState {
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

  it('is available only with empty stock and waste and every tableau card face up', () => {
    expect(canAutoFinish(nearlyDone())).toBe(true);
    expect(canAutoFinish({ ...nearlyDone(), stock: [c(1, 'S', false)] })).toBe(false);
    expect(canAutoFinish({ ...nearlyDone(), waste: [c(1, 'S')] })).toBe(false);
    const hidden = nearlyDone();
    const withHidden = { ...hidden, tableau: [[c(13, 'S', false)], ...hidden.tableau.slice(1)] };
    expect(canAutoFinish(withHidden)).toBe(false);
  });

  it('is not available once the game is won', () => {
    const won = build({ foundations: { 0: upTo('S', 13), 1: upTo('H', 13), 2: upTo('D', 13), 3: upTo('C', 13) } });
    expect(isWon(won)).toBe(true);
    expect(canAutoFinish(won)).toBe(false);
    expect(settle(won)).toBeNull();
  });

  it('settle moves the lowest available card to its foundation', () => {
    const next = settle(nearlyDone())!;
    expect(next.foundations[1]).toHaveLength(10);
    expect(next.foundations[1][9].id).toBe(c(10, 'H').id);
    expect(next.tableau[1]).toHaveLength(3);
  });

  it('settle returns null when auto finish is not available', () => {
    expect(settle(newKlondike(1))).toBeNull();
    expect(settle({ ...nearlyDone(), stock: [c(1, 'S', false)] })).toBeNull();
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
    expect(isWon(newKlondike(1))).toBe(false);
  });
});

describe('locate (klondike)', () => {
  it('finds a card in a column, the waste, a foundation and the stock', () => {
    const state = build({
      stock: [c(4, 'C', false)],
      waste: [c(5, 'C')],
      foundations: { 2: [c(1, 'D')] },
      tableau: { 3: [c(9, 'S', false), c(8, 'H')] },
    });
    expect(locate(state, c(8, 'H').id)).toEqual({ ref: T(3), index: 1 });
    expect(locate(state, c(5, 'C').id)).toEqual({ ref: WASTE, index: 0 });
    expect(locate(state, c(1, 'D').id)).toEqual({ ref: F(2), index: 0 });
    expect(locate(state, c(4, 'C').id)).toEqual({ ref: STOCK, index: 0 });
    expect(locate(state, c(13, 'D').id)).toBeNull();
  });
});

describe('immutability', () => {
  it('never mutates the input state', () => {
    const states: KlondikeState[] = [
      newKlondike(7, 3),
      build({ tableau: { 0: [c(9, 'C', false), c(8, 'H')], 1: [c(9, 'S')], 2: [c(1, 'D')] }, waste: [c(2, 'D')] }),
    ];
    for (const state of states) {
      const before = structuredClone(state);
      draw(state);
      move(state, T(0), 1, T(1));
      move(state, T(2), 0, F(0));
      tap(state, T(0), 1);
      tap(state, T(2), 0);
      tap(state, WASTE, 0);
      settle(state);
      expect(state).toEqual(before);
    }
  });
});
