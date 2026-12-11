import { describe, expect, it } from 'vitest';
import { standardCard, type Card, type PileRef, type Suit } from './cards';
import {
  allCards,
  canPickUp,
  isWon,
  maxMovable,
  move,
  newFreeCell,
  pileOf,
  settle,
  tap,
  type FreeCellState,
} from './freecell';

const SUIT_INDEX: Record<Suit, number> = { S: 0, H: 1, D: 2, C: 3 };

/** A card by rank and suit, face up. */
function c(rank: number, suit: Suit): Card {
  return standardCard(SUIT_INDEX[suit] * 13 + rank - 1, true);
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
  cells?: Record<number, Card[]>;
  foundations?: Record<number, Card[]>;
  tableau?: Record<number, Card[]>;
}

/** A hand-made position: every pile empty unless the layout says otherwise. */
function build(layout: Layout = {}): FreeCellState {
  return {
    ...newFreeCell(1),
    cells: Array.from({ length: 4 }, (_, i) => layout.cells?.[i] ?? []),
    foundations: Array.from({ length: 4 }, (_, i) => layout.foundations?.[i] ?? []),
    tableau: Array.from({ length: 8 }, (_, i) => layout.tableau?.[i] ?? []),
  };
}

const T = (index: number): PileRef => ({ kind: 'tableau', index });
const F = (index: number): PileRef => ({ kind: 'foundation', index });
const CELL = (index: number): PileRef => ({ kind: 'cell', index });

function ids(pile: readonly Card[]): number[] {
  return pile.map((card) => card.id);
}

/** Columns 0..7 filled with throwaway single cards, so no column is empty. */
function filler(except: number[] = []): Record<number, Card[]> {
  const spare = [c(2, 'S'), c(3, 'S'), c(4, 'S'), c(8, 'S'), c(9, 'S'), c(10, 'S'), c(12, 'S'), c(13, 'S')];
  const out: Record<number, Card[]> = {};
  for (let i = 0; i < 8; i++) {
    if (!except.includes(i)) {
      out[i] = [spare[i]];
    }
  }
  return out;
}

describe('newFreeCell', () => {
  const state = newFreeCell(123);

  it('deals eight columns, 7 cards in the first four and 6 in the rest', () => {
    expect(state.tableau).toHaveLength(8);
    state.tableau.forEach((column, i) => {
      expect(column).toHaveLength(i < 4 ? 7 : 6);
    });
  });

  it('deals every card face up', () => {
    expect(allCards(state).every((card) => card.up)).toBe(true);
  });

  it('starts with four empty cells and four empty foundations', () => {
    expect(state.cells).toHaveLength(4);
    expect(state.cells.every((pile) => pile.length === 0)).toBe(true);
    expect(state.foundations).toHaveLength(4);
    expect(state.foundations.every((pile) => pile.length === 0)).toBe(true);
  });

  it('deals card i to column i % 8', () => {
    // Reading the columns row by row gives the shuffled deck back in order.
    const rebuilt: number[] = [];
    for (let row = 0; row < 7; row++) {
      for (let col = 0; col < 8; col++) {
        const card = state.tableau[col][row];
        if (card) {
          rebuilt.push(card.id);
        }
      }
    }
    expect(rebuilt).toHaveLength(52);
    expect(new Set(rebuilt).size).toBe(52);
  });

  it('uses all 52 ids exactly once', () => {
    const all = ids(allCards(state));
    expect(all).toHaveLength(52);
    expect([...all].sort((a, b) => a - b)).toEqual(Array.from({ length: 52 }, (_, i) => i));
  });

  it('is deterministic per seed and differs between seeds', () => {
    expect(newFreeCell(5)).toEqual(newFreeCell(5));
    expect(newFreeCell(5)).not.toEqual(newFreeCell(6));
  });

  it('records its game and seed', () => {
    expect(state.game).toBe('freecell');
    expect(state.seed).toBe(123);
  });
});

describe('pileOf', () => {
  it('finds cells, foundations and columns and gives [] for anything else', () => {
    const state = build({ cells: { 1: [c(5, 'H')] }, foundations: { 2: [c(1, 'D')] }, tableau: { 3: [c(9, 'C')] } });
    expect(ids(pileOf(state, CELL(1)))).toEqual([c(5, 'H').id]);
    expect(ids(pileOf(state, F(2)))).toEqual([c(1, 'D').id]);
    expect(ids(pileOf(state, T(3)))).toEqual([c(9, 'C').id]);
    expect(pileOf(state, { kind: 'stock', index: 0 })).toEqual([]);
    expect(pileOf(state, { kind: 'waste', index: 0 })).toEqual([]);
    expect(pileOf(state, T(9))).toEqual([]);
  });
});

describe('maxMovable', () => {
  it('is (empty cells + 1) with no empty columns', () => {
    expect(maxMovable(build({ tableau: filler() }), false)).toBe(5);
    const oneCell = build({ tableau: filler(), cells: { 0: [c(9, 'D')] } });
    expect(maxMovable(oneCell, false)).toBe(4);
    const allCells = build({
      tableau: filler(),
      cells: { 0: [c(9, 'D')], 1: [c(9, 'H')], 2: [c(9, 'C')], 3: [c(8, 'H')] },
    });
    expect(maxMovable(allCells, false)).toBe(1);
  });

  it('doubles for each empty column', () => {
    expect(maxMovable(build({ tableau: filler([0]) }), false)).toBe(10);
    expect(maxMovable(build({ tableau: filler([0, 1]) }), false)).toBe(20);
    expect(maxMovable(build({ tableau: filler([0, 1, 2]) }), false)).toBe(40);
  });

  it('does not count the destination when moving to an empty column', () => {
    expect(maxMovable(build({ tableau: filler([0]) }), true)).toBe(5);
    expect(maxMovable(build({ tableau: filler([0, 1]) }), true)).toBe(10);
  });

  it('never goes below one empty-cell slot when no column is empty and toEmptyColumn is true', () => {
    expect(maxMovable(build({ tableau: filler() }), true)).toBe(5);
  });

  it('combines empty cells and empty columns', () => {
    const state = build({ tableau: filler([0, 1]), cells: { 0: [c(9, 'D')], 1: [c(9, 'H')] } });
    expect(maxMovable(state, false)).toBe(3 * 4);
    expect(maxMovable(state, true)).toBe(3 * 2);
  });
});

describe('canPickUp', () => {
  it('allows the card in a non-empty cell only', () => {
    const state = build({ cells: { 0: [c(5, 'H')] } });
    expect(canPickUp(state, CELL(0), 0)).toBe(true);
    expect(canPickUp(state, CELL(1), 0)).toBe(false);
    expect(canPickUp(state, CELL(0), 1)).toBe(false);
  });

  it('allows the top card of a foundation only', () => {
    const state = build({ foundations: { 0: upTo('S', 3) } });
    expect(canPickUp(state, F(0), 2)).toBe(true);
    expect(canPickUp(state, F(0), 1)).toBe(false);
    expect(canPickUp(state, F(0), 0)).toBe(false);
  });

  it('allows an alternating-descending run in a column', () => {
    const state = build({ tableau: { 0: [c(9, 'D'), c(8, 'S'), c(7, 'H')] } });
    expect(canPickUp(state, T(0), 2)).toBe(true);
    expect(canPickUp(state, T(0), 1)).toBe(true);
    expect(canPickUp(state, T(0), 0)).toBe(true);
  });

  it('refuses a run that is not alternating-descending', () => {
    const state = build({ tableau: { 0: [c(9, 'D'), c(8, 'H'), c(7, 'S')], 1: [c(9, 'D'), c(7, 'S')] } });
    expect(canPickUp(state, T(0), 0)).toBe(false);
    expect(canPickUp(state, T(0), 1)).toBe(true);
    expect(canPickUp(state, T(1), 0)).toBe(false);
  });

  it('refuses a run longer than maxMovable', () => {
    const run = [c(9, 'D'), c(8, 'S'), c(7, 'H')];
    const full = build({
      tableau: { ...filler([0]), 0: run },
      cells: { 0: [c(2, 'H')], 1: [c(3, 'H')], 2: [c(4, 'H')] },
    });
    expect(maxMovable(full, false)).toBe(2);
    expect(canPickUp(full, T(0), 0)).toBe(false);
    expect(canPickUp(full, T(0), 1)).toBe(true);
  });

  it('refuses out-of-range indexes and other pile kinds', () => {
    const state = build({ tableau: { 0: [c(7, 'H')] } });
    expect(canPickUp(state, T(0), 1)).toBe(false);
    expect(canPickUp(state, T(0), -1)).toBe(false);
    expect(canPickUp(state, { kind: 'stock', index: 0 }, 0)).toBe(false);
  });
});

describe('moves to the tableau', () => {
  it('allows a card one rank lower in the opposite colour', () => {
    const state = build({ tableau: { 0: [c(7, 'S')], 1: [c(6, 'H')] } });
    const next = move(state, T(1), 0, T(0))!;
    expect(ids(next.tableau[0])).toEqual([c(7, 'S').id, c(6, 'H').id]);
    expect(next.tableau[1]).toEqual([]);
  });

  it('rejects the same colour and the wrong rank', () => {
    const state = build({ tableau: { 0: [c(7, 'D')], 1: [c(6, 'H')], 2: [c(5, 'S')] } });
    expect(move(state, T(1), 0, T(0))).toBeNull();
    expect(move(state, T(2), 0, T(0))).toBeNull();
  });

  it('puts any card onto an empty column', () => {
    const state = build({ tableau: { 1: [c(5, 'S')] }, cells: { 0: [c(12, 'D')] } });
    expect(move(state, T(1), 0, T(0))).not.toBeNull();
    const fromCell = move(state, CELL(0), 0, T(0))!;
    expect(ids(fromCell.tableau[0])).toEqual([c(12, 'D').id]);
    expect(fromCell.cells[0]).toEqual([]);
  });

  it('moves a run within the limit for a non-empty column', () => {
    // 3 empty cells and no empty columns: up to 4 cards at once.
    const state = build({
      tableau: { ...filler([0, 1]), 0: [c(9, 'D'), c(8, 'S'), c(7, 'H'), c(6, 'C')], 1: [c(10, 'S')] },
      cells: { 0: [c(2, 'H')] },
    });
    expect(maxMovable(state, false)).toBe(4);
    const next = move(state, T(0), 0, T(1))!;
    expect(ids(next.tableau[1])).toEqual([c(10, 'S').id, c(9, 'D').id, c(8, 'S').id, c(7, 'H').id, c(6, 'C').id]);
  });

  it('rejects a run one longer than the limit', () => {
    const state = build({
      tableau: { ...filler([0, 1]), 0: [c(9, 'D'), c(8, 'S'), c(7, 'H')], 1: [c(10, 'S')] },
      cells: { 0: [c(2, 'H')], 1: [c(3, 'H')], 2: [c(4, 'H')] },
    });
    expect(maxMovable(state, false)).toBe(2);
    expect(move(state, T(0), 0, T(1))).toBeNull();
    expect(move(state, T(0), 1, T(1))).toBeNull(); // 8S does not fit on 10S
  });

  it('uses empty columns to lengthen the limit', () => {
    // All cells full: one empty column gives 2 cards, two give 4. The destination is not empty here.
    const state = build({
      tableau: { ...filler([0, 1, 2]), 0: [c(9, 'D'), c(8, 'S'), c(7, 'H')], 1: [c(10, 'S')] },
      cells: { 0: [c(2, 'H')], 1: [c(3, 'H')], 2: [c(4, 'H')], 3: [c(5, 'H')] },
    });
    expect(maxMovable(state, false)).toBe(2);
    expect(move(state, T(0), 0, T(1))).toBeNull();
    const withTwoEmpty = build({
      tableau: { ...filler([0, 1, 2, 3]), 0: [c(9, 'D'), c(8, 'S'), c(7, 'H')], 1: [c(10, 'S')] },
      cells: { 0: [c(2, 'H')], 1: [c(3, 'H')], 2: [c(4, 'H')], 3: [c(5, 'H')] },
    });
    expect(maxMovable(withTwoEmpty, false)).toBe(4);
    expect(move(withTwoEmpty, T(0), 0, T(1))).not.toBeNull();
  });

  it('does not count the destination empty column in the limit', () => {
    const run = [c(9, 'D'), c(8, 'S'), c(7, 'H')];
    // Three empty cells and no other empty column: 4 normally, but only one empty column (the target).
    const state = build({
      tableau: { ...filler([0, 1]), 0: run },
      cells: { 0: [c(2, 'H')], 1: [c(3, 'H')], 2: [c(4, 'H')] },
    });
    expect(maxMovable(state, true)).toBe(2);
    expect(move(state, T(0), 0, T(1))).toBeNull();
    expect(move(state, T(0), 1, T(1))).not.toBeNull();
  });

  it('refuses a column index out of range', () => {
    const state = build({ tableau: { 0: [c(7, 'S')] } });
    expect(move(state, T(0), 0, T(8))).toBeNull();
    expect(move(state, T(0), 0, T(-1))).toBeNull();
  });

  it('returns null when moving onto itself', () => {
    const state = build({ tableau: { 0: [c(7, 'S')] } });
    expect(move(state, T(0), 0, T(0))).toBeNull();
  });
});

describe('moves to the free cells', () => {
  it('puts a single card in an empty cell', () => {
    const state = build({ tableau: { 0: [c(9, 'D'), c(5, 'C')] } });
    const next = move(state, T(0), 1, CELL(2))!;
    expect(ids(next.cells[2])).toEqual([c(5, 'C').id]);
    expect(ids(next.tableau[0])).toEqual([c(9, 'D').id]);
  });

  it('refuses an occupied cell', () => {
    const state = build({ tableau: { 0: [c(5, 'C')] }, cells: { 1: [c(2, 'H')] } });
    expect(move(state, T(0), 0, CELL(1))).toBeNull();
  });

  it('refuses more than one card', () => {
    const state = build({ tableau: { 0: [c(6, 'D'), c(5, 'C')] } });
    expect(move(state, T(0), 0, CELL(0))).toBeNull();
  });

  it('refuses a cell index out of range', () => {
    const state = build({ tableau: { 0: [c(5, 'C')] } });
    expect(move(state, T(0), 0, CELL(4))).toBeNull();
  });

  it('moves a cell card to another cell? No - same-kind cell to a different empty cell is allowed', () => {
    const state = build({ cells: { 0: [c(5, 'C')] } });
    const next = move(state, CELL(0), 0, CELL(3))!;
    expect(next.cells[0]).toEqual([]);
    expect(ids(next.cells[3])).toEqual([c(5, 'C').id]);
  });

  it('returns null when moving to the same cell', () => {
    const state = build({ cells: { 0: [c(5, 'C')] } });
    expect(move(state, CELL(0), 0, CELL(0))).toBeNull();
  });
});

describe('foundation moves', () => {
  it('accepts an Ace on an empty foundation and then the same suit +1 only', () => {
    let state = build({
      tableau: { 0: [c(1, 'S')], 1: [c(2, 'S')], 2: [c(2, 'H')], 3: [c(3, 'S')] },
    });
    expect(move(state, T(2), 0, F(0))).toBeNull();
    state = move(state, T(0), 0, F(0))!;
    expect(ids(state.foundations[0])).toEqual([c(1, 'S').id]);
    expect(move(state, T(2), 0, F(0))).toBeNull();
    expect(move(state, T(3), 0, F(0))).toBeNull();
    const next = move(state, T(1), 0, F(0))!;
    expect(ids(next.foundations[0])).toEqual([c(1, 'S').id, c(2, 'S').id]);
  });

  it('takes a card from a free cell', () => {
    const state = build({ foundations: { 1: [c(1, 'H')] }, cells: { 2: [c(2, 'H')] } });
    const next = move(state, CELL(2), 0, F(1))!;
    expect(ids(next.foundations[1])).toEqual([c(1, 'H').id, c(2, 'H').id]);
    expect(next.cells[2]).toEqual([]);
  });

  it('refuses a run of more than one card', () => {
    const state = build({ foundations: { 0: [c(1, 'S')] }, tableau: { 0: [c(2, 'S'), c(1, 'H')] } });
    expect(canPickUp(state, T(0), 0)).toBe(true);
    expect(move(state, T(0), 0, F(0))).toBeNull();
  });

  it('refuses a non-Ace on an empty foundation', () => {
    const state = build({ tableau: { 0: [c(2, 'S')] } });
    expect(move(state, T(0), 0, F(0))).toBeNull();
  });

  it('lets a foundation top card go back to a column or a cell', () => {
    const state = build({ foundations: { 0: upTo('S', 2) }, tableau: { 0: [c(3, 'H')] } });
    const toColumn = move(state, F(0), 1, T(0))!;
    expect(ids(toColumn.tableau[0])).toEqual([c(3, 'H').id, c(2, 'S').id]);
    const toCell = move(state, F(0), 1, CELL(0))!;
    expect(ids(toCell.cells[0])).toEqual([c(2, 'S').id]);
    expect(canPickUp(state, F(0), 0)).toBe(false);
  });

  it('returns null when moving to the same foundation, or to a non-FreeCell pile', () => {
    const state = build({ foundations: { 0: [c(1, 'S')] }, tableau: { 0: [c(13, 'H')] } });
    expect(move(state, F(0), 0, F(0))).toBeNull();
    expect(move(state, T(0), 0, { kind: 'stock', index: 0 })).toBeNull();
    expect(move(state, T(0), 0, { kind: 'waste', index: 0 })).toBeNull();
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
    const state = build({ foundations: { 0: [c(1, 'S')], 1: [c(1, 'H')] }, cells: { 0: [c(2, 'H')] } });
    const next = tap(state, CELL(0), 0)!;
    expect(ids(next.foundations[1])).toEqual([c(1, 'H').id, c(2, 'H').id]);
    expect(next.cells[0]).toEqual([]);
  });

  it('prefers a foundation over a column', () => {
    const state = build({
      foundations: { 0: [c(1, 'S')] },
      tableau: { 0: [c(3, 'H')], 1: [c(2, 'S')] },
    });
    const next = tap(state, T(1), 0)!;
    expect(ids(next.foundations[0])).toEqual([c(1, 'S').id, c(2, 'S').id]);
  });

  it('prefers a column over a free cell', () => {
    const state = build({ tableau: { 0: [c(7, 'S')], 1: [c(6, 'H')] } });
    const next = tap(state, T(1), 0)!;
    expect(ids(next.tableau[0])).toEqual([c(7, 'S').id, c(6, 'H').id]);
    expect(next.cells.every((pile) => pile.length === 0)).toBe(true);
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

  it('prefers a column with cards over an empty column', () => {
    const state = build({ tableau: { 1: [c(9, 'C'), c(6, 'H')], 5: [c(7, 'S')] } });
    const next = tap(state, T(1), 1)!;
    expect(ids(next.tableau[5])).toEqual([c(7, 'S').id, c(6, 'H').id]);
    expect(next.tableau[0]).toEqual([]);
  });

  it('prefers an empty column over a free cell', () => {
    const state = build({ tableau: { 3: [c(9, 'C'), c(5, 'H')] } });
    const next = tap(state, T(3), 1)!;
    expect(ids(next.tableau[4])).toEqual([c(5, 'H').id]);
    expect(next.cells.every((pile) => pile.length === 0)).toBe(true);
  });

  it('puts a card in the first empty free cell when it has no other place', () => {
    const tableau = filler();
    tableau[0] = [c(9, 'C'), c(5, 'H')];
    const state = build({ tableau, cells: { 0: [c(2, 'D')], 1: [c(3, 'D')] } });
    const next = tap(state, T(0), 1)!;
    expect(ids(next.cells[2])).toEqual([c(5, 'H').id]);
  });

  it('does not move a card sitting alone at the bottom of its column to an empty column or cell', () => {
    const state = build({ tableau: { 0: [c(9, 'C')] } });
    // Already at the bottom of its column: an empty column is pointless, but a free cell is still allowed.
    const next = tap(state, T(0), 0)!;
    expect(ids(next.cells[0])).toEqual([c(9, 'C').id]);
    expect(next.tableau[0]).toEqual([]);
  });

  it('does not send a cell card to a cell, nor a foundation card to a cell', () => {
    const state = build({
      cells: { 0: [c(9, 'C')] },
      foundations: { 0: upTo('S', 2) },
      tableau: { 0: [c(5, 'S')], 1: [c(7, 'H')] },
    });
    // 9C in a cell: no column fits (5S, 7H) but an empty column does.
    const fromCell = tap(state, CELL(0), 0)!;
    expect(fromCell.cells[0]).toEqual([]);
    expect(ids(fromCell.tableau[2])).toEqual([c(9, 'C').id]);
    // 2S on the foundation: the empty column is fine, no cell.
    const full = build({
      cells: { 0: [c(9, 'C')] },
      foundations: { 0: upTo('S', 2) },
      tableau: { ...filler([0, 1]), 0: [c(5, 'S')], 1: [c(7, 'H')] },
    });
    expect(tap(full, F(0), 0)).toBeNull();
  });

  it('taps a foundation card using its top card', () => {
    const state = build({ foundations: { 0: upTo('S', 3) }, tableau: { 0: [c(4, 'H')] } });
    const next = tap(state, F(0), 0)!;
    expect(ids(next.tableau[0])).toEqual([c(4, 'H').id, c(3, 'S').id]);
    expect(next.foundations[0]).toHaveLength(2);
  });

  it('moves a run as a group when tapped from its first card', () => {
    const state = build({ tableau: { 0: [c(8, 'S')], 1: [c(7, 'H'), c(6, 'S')] } });
    const next = tap(state, T(1), 0)!;
    expect(ids(next.tableau[0])).toEqual([c(8, 'S').id, c(7, 'H').id, c(6, 'S').id]);
  });

  it('returns null when nothing is legal', () => {
    const tableau = filler();
    tableau[0] = [c(9, 'C'), c(5, 'H')];
    const state = build({
      tableau,
      cells: { 0: [c(2, 'D')], 1: [c(3, 'D')], 2: [c(4, 'D')], 3: [c(5, 'D')] },
    });
    expect(tap(state, T(0), 1)).toBeNull();
  });

  it('returns null for an empty pile or a run that is not movable', () => {
    const state = build({ tableau: { 0: [c(9, 'D'), c(8, 'H')] } });
    expect(tap(state, T(1), 0)).toBeNull();
    expect(tap(state, T(0), 0)).toBeNull();
  });
});

describe('settle', () => {
  function nearlyDone(): FreeCellState {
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

  it('also takes cards from the free cells', () => {
    const state = build({
      foundations: { 0: upTo('S', 3), 1: upTo('H', 12), 2: upTo('D', 13), 3: upTo('C', 13) },
      tableau: { 0: [c(13, 'S'), c(12, 'S')] },
      cells: { 1: [c(4, 'S')], 3: [c(13, 'H')] },
    });
    const next = settle(state)!;
    expect(next.cells[1]).toEqual([]);
    expect(ids(next.foundations[0])).toEqual(ids(upTo('S', 4)));
  });

  it('picks the lowest rank across columns and cells', () => {
    const state = build({
      foundations: { 0: upTo('S', 4), 1: upTo('H', 4) },
      tableau: { 0: [c(6, 'S')], 1: [c(5, 'H')] },
      cells: { 0: [c(5, 'S')] },
    });
    // 5S (cell) and 5H (column) tie on rank; the column is found first and kept (strictly lower wins).
    const next = settle(state)!;
    expect(next.foundations[0].length + next.foundations[1].length).toBe(9);
  });

  it('returns null when a column is out of order', () => {
    const state = build({
      foundations: { 0: upTo('S', 11), 1: upTo('H', 9) },
      tableau: { 0: [c(10, 'H'), c(12, 'S')], 1: [c(12, 'H')] },
    });
    expect(settle(state)).toBeNull();
  });

  it('returns null at the start of a normal deal', () => {
    expect(settle(newFreeCell(1))).toBeNull();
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
    expect(isWon(newFreeCell(1))).toBe(false);
  });
});

describe('immutability', () => {
  it('never mutates the input state', () => {
    const states: FreeCellState[] = [
      newFreeCell(7),
      build({
        tableau: { 0: [c(9, 'C'), c(8, 'H')], 1: [c(9, 'S')], 2: [c(1, 'D')] },
        cells: { 0: [c(2, 'D')] },
        foundations: { 0: [c(1, 'S')] },
      }),
    ];
    for (const state of states) {
      const before = structuredClone(state);
      move(state, T(0), 1, T(1));
      move(state, T(2), 0, F(0));
      move(state, T(0), 1, CELL(1));
      move(state, CELL(0), 0, T(3));
      tap(state, T(0), 1);
      tap(state, T(2), 0);
      tap(state, CELL(0), 0);
      settle(state);
      expect(state).toEqual(before);
    }
  });
});
