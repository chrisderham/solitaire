import { describe, expect, it } from 'vitest';
import type { Card, PileRef, Suit } from './cards';
import { locate } from './game';
import {
  allCards,
  canPickUp,
  deal,
  dealsLeft,
  isSuitedRun,
  isWon,
  move,
  newSpider,
  settle,
  settleAll,
  spiderCard,
  tap,
  type ColumnCount,
  type SpiderState,
} from './spider';

const SUIT_INDEX: Record<Suit, number> = { S: 0, H: 1, D: 2, C: 3 };

/**
 * A card by rank and suit, for a four-suit game (blocks of 13 cycle S, H, D, C).
 * `copy` picks the first (0) or second (1) deck so that ids stay unique.
 */
function s(rank: number, suit: Suit, up = true, copy = 0): Card {
  return spiderCard((copy * 4 + SUIT_INDEX[suit]) * 13 + rank - 1, 4, up);
}

/** A descending run of one suit from rank `from` down to rank `to`, face up. */
function run(suit: Suit, from: number, to: number, copy = 0): Card[] {
  const out: Card[] = [];
  for (let r = from; r >= to; r--) {
    out.push(s(r, suit, true, copy));
  }
  return out;
}

interface Layout {
  columns?: ColumnCount;
  stock?: Card[];
  tableau?: Record<number, Card[]>;
  done?: Card[][];
}

/** A hand-made four-suit position: every pile empty unless the layout says otherwise. */
function build(layout: Layout = {}): SpiderState {
  const columns = layout.columns ?? 8;
  return {
    ...newSpider(1, 4, columns),
    stock: layout.stock ?? [],
    tableau: Array.from({ length: columns }, (_, i) => layout.tableau?.[i] ?? []),
    done: layout.done ?? [],
  };
}

const T = (index: number): PileRef => ({ kind: 'tableau', index });
const STOCK: PileRef = { kind: 'stock', index: 0 };

function ids(pile: readonly Card[]): number[] {
  return pile.map((card) => card.id);
}

function countSuit(cards: readonly Card[], suit: Suit): number {
  return cards.filter((card) => card.suit === suit).length;
}

describe('newSpider', () => {
  it('deals 8 columns of 6 with a 56-card stock and only the last card face up', () => {
    const state = newSpider(11, 1, 8);
    expect(state.tableau).toHaveLength(8);
    for (const column of state.tableau) {
      expect(column).toHaveLength(6);
      column.forEach((card, j) => {
        expect(card.up).toBe(j === column.length - 1);
      });
    }
    expect(state.stock).toHaveLength(56);
    expect(state.stock.every((card) => !card.up)).toBe(true);
    expect(dealsLeft(state)).toBe(7);
    expect(state.done).toEqual([]);
  });

  it('deals 10 columns with 6,6,6,6 then 5 cards and a 50-card stock', () => {
    const state = newSpider(11, 1, 10);
    expect(state.tableau.map((column) => column.length)).toEqual([6, 6, 6, 6, 5, 5, 5, 5, 5, 5]);
    expect(state.stock).toHaveLength(50);
    expect(dealsLeft(state)).toBe(5);
    for (const column of state.tableau) {
      column.forEach((card, j) => {
        expect(card.up).toBe(j === column.length - 1);
      });
    }
  });

  it('uses 104 unique ids', () => {
    for (const columns of [8, 10] as const) {
      const all = ids(allCards(newSpider(3, 4, columns)));
      expect(all).toHaveLength(104);
      expect(new Set(all).size).toBe(104);
    }
  });

  it('uses only spades for one suit', () => {
    const all = allCards(newSpider(2, 1, 8));
    expect(countSuit(all, 'S')).toBe(104);
  });

  it('uses 52 spades and 52 hearts for two suits', () => {
    const all = allCards(newSpider(2, 2, 8));
    expect(countSuit(all, 'S')).toBe(52);
    expect(countSuit(all, 'H')).toBe(52);
  });

  it('uses 26 of each suit for four suits', () => {
    const all = allCards(newSpider(2, 4, 8));
    for (const suit of ['S', 'H', 'D', 'C'] as const) {
      expect(countSuit(all, suit)).toBe(26);
    }
  });

  it('has eight of every rank', () => {
    const all = allCards(newSpider(2, 4, 10));
    for (let rank = 1; rank <= 13; rank++) {
      expect(all.filter((card) => card.rank === rank)).toHaveLength(8);
    }
  });

  it('is deterministic per seed and differs between seeds', () => {
    expect(newSpider(8, 2, 10)).toEqual(newSpider(8, 2, 10));
    expect(newSpider(8, 2, 10)).not.toEqual(newSpider(9, 2, 10));
  });

  it('stores suits and columns', () => {
    const state = newSpider(1, 2, 10);
    expect(state.suits).toBe(2);
    expect(state.columns).toBe(10);
  });
});

describe('moves', () => {
  it('puts any card on a card one rank higher regardless of suit', () => {
    const state = build({ tableau: { 0: [s(7, 'S')], 1: [s(6, 'H')] } });
    const next = move(state, T(1), 0, T(0))!;
    expect(ids(next.tableau[0])).toEqual([s(7, 'S').id, s(6, 'H').id]);
    expect(next.tableau[1]).toEqual([]);
  });

  it('rejects a wrong rank and a higher card on a lower one', () => {
    const state = build({ tableau: { 0: [s(7, 'S')], 1: [s(5, 'S')], 2: [s(8, 'S')] } });
    expect(move(state, T(1), 0, T(0))).toBeNull();
    expect(move(state, T(2), 0, T(0))).toBeNull();
  });

  it('does not allow dropping on a face-down card', () => {
    const state = build({ tableau: { 0: [s(7, 'S', false)], 1: [s(6, 'S')] } });
    expect(move(state, T(1), 0, T(0))).toBeNull();
  });

  it('puts any card or run into an empty column', () => {
    const state = build({ tableau: { 1: [s(3, 'H')], 2: run('D', 9, 7) } });
    expect(move(state, T(1), 0, T(0))).not.toBeNull();
    const next = move(state, T(2), 0, T(0))!;
    expect(ids(next.tableau[0])).toEqual(ids(run('D', 9, 7)));
  });

  it('picks up only a same-suit descending face-up run as a group', () => {
    const state = build({
      tableau: {
        0: [s(7, 'S'), s(6, 'S'), s(5, 'S')],
        1: [s(7, 'S'), s(6, 'H'), s(5, 'H')],
        2: [s(7, 'S', false), s(6, 'S')],
        3: [s(7, 'S'), s(5, 'S')],
      },
    });
    expect(canPickUp(state, T(0), 0)).toBe(true);
    expect(canPickUp(state, T(1), 0)).toBe(false);
    expect(canPickUp(state, T(1), 1)).toBe(true);
    expect(canPickUp(state, T(1), 2)).toBe(true);
    expect(canPickUp(state, T(2), 0)).toBe(false);
    expect(canPickUp(state, T(2), 1)).toBe(true);
    expect(canPickUp(state, T(3), 0)).toBe(false);
    expect(canPickUp(state, T(0), 3)).toBe(false);
    expect(canPickUp(state, STOCK, 0)).toBe(false);
  });

  it('isSuitedRun rejects an ascending or gapped run', () => {
    expect(isSuitedRun([s(5, 'S'), s(6, 'S')])).toBe(false);
    expect(isSuitedRun([s(7, 'S'), s(5, 'S')])).toBe(false);
    expect(isSuitedRun([s(7, 'S'), s(6, 'S')])).toBe(true);
  });

  it('cannot move a mixed-suit run from its first card, but can move its tail', () => {
    const state = build({ tableau: { 0: [s(9, 'S')], 1: [s(8, 'S'), s(7, 'H'), s(6, 'H')] } });
    expect(move(state, T(1), 0, T(0))).toBeNull();
    const tail = move(state, T(1), 1, T(2))!;
    expect(ids(tail.tableau[2])).toEqual([s(7, 'H').id, s(6, 'H').id]);
  });

  it('turns up the card a move uncovers', () => {
    const state = build({ tableau: { 0: [s(9, 'C', false), s(8, 'H')], 1: [s(9, 'S')] } });
    const next = move(state, T(0), 1, T(1))!;
    expect(next.tableau[0]).toHaveLength(1);
    expect(next.tableau[0][0].up).toBe(true);
  });

  it('returns null for the same column, a non-tableau target or a bad column', () => {
    const state = build({ tableau: { 0: [s(9, 'S')], 1: [s(8, 'S')] } });
    expect(move(state, T(0), 0, T(0))).toBeNull();
    expect(move(state, T(1), 0, STOCK)).toBeNull();
    expect(move(state, T(1), 0, T(8))).toBeNull();
  });

  it('does not itself remove a completed run', () => {
    const state = build({ tableau: { 0: run('S', 13, 2), 1: [s(1, 'S')] } });
    const next = move(state, T(1), 0, T(0))!;
    expect(next.tableau[0]).toHaveLength(13);
    expect(next.done).toEqual([]);
  });
});

describe('deal', () => {
  it('puts one face-up card on every column, empty ones included', () => {
    // Ids 52.. are not used by the hand-made columns, so they stay unique.
    const stock = Array.from({ length: 16 }, (_, i) => spiderCard(52 + i, 4, false));
    const state = build({ stock, tableau: { 0: [s(9, 'S')], 3: [s(4, 'H')] } });
    const next = deal(state)!;
    expect(next.stock).toHaveLength(8);
    next.tableau.forEach((column, i) => {
      const before = state.tableau[i].length;
      expect(column).toHaveLength(before + 1);
      expect(column[column.length - 1].up).toBe(true);
    });
    // The first column gets the last card of the stock.
    expect(next.tableau[0][1].id).toBe(stock[15].id);
    expect(next.tableau[7][0].id).toBe(stock[8].id);
  });

  it('shrinks the stock by the column count', () => {
    const state = newSpider(5, 2, 10);
    expect(deal(state)!.stock).toHaveLength(40);
    expect(deal(newSpider(5, 2, 8))!.stock).toHaveLength(48);
  });

  it('returns null when the stock is empty', () => {
    expect(deal(build())).toBeNull();
  });

  it('counts deals left down to zero', () => {
    let state = newSpider(5, 1, 8);
    expect(dealsLeft(state)).toBe(7);
    for (let expected = 6; expected >= 0; expected--) {
      state = deal(state)!;
      expect(dealsLeft(state)).toBe(expected);
    }
    expect(deal(state)).toBeNull();
  });
});

describe('settle', () => {
  it('removes a same-suit King-to-Ace run and turns up the card underneath', () => {
    const state = build({ tableau: { 2: [s(9, 'C', false), ...run('H', 13, 1)] } });
    const next = settle(state)!;
    expect(next.done).toHaveLength(1);
    expect(ids(next.done[0])).toEqual(ids(run('H', 13, 1)));
    expect(next.tableau[2]).toHaveLength(1);
    expect(next.tableau[2][0].up).toBe(true);
  });

  it('leaves an empty column when the run was the whole column', () => {
    const next = settle(build({ tableau: { 0: run('S', 13, 1) } }))!;
    expect(next.tableau[0]).toEqual([]);
    expect(next.done).toHaveLength(1);
  });

  it('does not remove a mixed-suit King-to-Ace run', () => {
    const mixed = [...run('S', 13, 2), s(1, 'H')];
    expect(settle(build({ tableau: { 0: mixed } }))).toBeNull();
  });

  it('does not remove a run that is not all face up', () => {
    const cards = run('S', 13, 1).map((card, i) => (i === 3 ? { ...card, up: false } : card));
    expect(settle(build({ tableau: { 0: cards } }))).toBeNull();
  });

  it('returns null when there is nothing to remove', () => {
    expect(settle(build())).toBeNull();
    expect(settle(newSpider(4, 1, 8))).toBeNull();
    expect(settle(build({ tableau: { 0: run('S', 12, 1) } }))).toBeNull();
  });

  it('removes a run completed by a deal', () => {
    const stock = [
      ...Array.from({ length: 7 }, (_, i) => spiderCard(60 + i, 4, false)),
      s(1, 'S', false, 0),
    ];
    const state = build({ stock, tableau: { 0: run('S', 13, 2) } });
    const dealt = deal(state)!;
    expect(dealt.tableau[0]).toHaveLength(13);
    expect(dealt.done).toEqual([]);
    const next = settle(dealt)!;
    expect(next.done).toHaveLength(1);
    expect(next.tableau[0]).toEqual([]);
  });

  it('settleAll removes every completed run', () => {
    const state = build({ tableau: { 0: run('S', 13, 1), 4: [s(5, 'D'), ...run('H', 13, 1)] } });
    const next = settleAll(state);
    expect(next.done).toHaveLength(2);
    expect(next.tableau[0]).toEqual([]);
    expect(ids(next.tableau[4])).toEqual([s(5, 'D').id]);
  });
});

describe('tap', () => {
  it('deals when the stock is tapped', () => {
    const state = newSpider(6, 1, 8);
    expect(tap(state, STOCK, 0)).toEqual(deal(state));
  });

  it('prefers same suit one rank higher over a different suit', () => {
    const state = build({ tableau: { 0: [s(5, 'H')], 1: [s(6, 'S')], 2: [s(6, 'H')] } });
    const next = tap(state, T(0), 0)!;
    expect(ids(next.tableau[2])).toEqual([s(6, 'H').id, s(5, 'H').id]);
    expect(ids(next.tableau[1])).toEqual([s(6, 'S').id]);
  });

  it('prefers a different-suit match over an empty column', () => {
    const state = build({ tableau: { 0: [s(5, 'H')], 2: [s(6, 'S')] } });
    const next = tap(state, T(0), 0)!;
    expect(ids(next.tableau[2])).toEqual([s(6, 'S').id, s(5, 'H').id]);
    expect(next.tableau[1]).toEqual([]);
  });

  it('uses an empty column when nothing else fits and the run is not a whole column', () => {
    const state = build({ tableau: { 0: [s(9, 'C'), s(5, 'H')] } });
    const next = tap(state, T(0), 1)!;
    expect(ids(next.tableau[1])).toEqual([s(5, 'H').id]);
    expect(ids(next.tableau[0])).toEqual([s(9, 'C').id]);
  });

  it('does not move a whole column into an empty column', () => {
    const state = build({ tableau: { 0: [s(5, 'H')] } });
    expect(tap(state, T(0), 0)).toBeNull();
  });

  it('returns null when nothing is legal', () => {
    const state = build({ tableau: { 0: [s(5, 'H')], 1: [s(9, 'S')] } });
    expect(tap(state, T(0), 0)).toBeNull();
  });

  it('returns null for a card that cannot be picked up', () => {
    const state = build({ tableau: { 0: [s(7, 'S'), s(6, 'H')], 1: [s(8, 'S')] } });
    expect(tap(state, T(0), 0)).toBeNull();
  });

  it('tries columns starting just after the source', () => {
    const state = build({ tableau: { 3: [s(5, 'H')], 1: [s(6, 'S')], 5: [s(6, 'D')] } });
    const next = tap(state, T(3), 0)!;
    expect(ids(next.tableau[5])).toEqual([s(6, 'D').id, s(5, 'H').id]);
  });
});

describe('isWon', () => {
  it('is true only when eight runs are done', () => {
    const runs = Array.from({ length: 8 }, (_, i) => run('S', 13, 1, i % 2));
    expect(isWon(build({ done: runs }))).toBe(true);
    expect(isWon(build({ done: runs.slice(0, 7) }))).toBe(false);
    expect(isWon(newSpider(1))).toBe(false);
  });
});

describe('locate (spider)', () => {
  it('finds a card in a column, the stock and a done pile', () => {
    const state = build({
      stock: [s(3, 'D', false, 1)],
      tableau: { 2: [s(9, 'C'), s(8, 'H')] },
      done: [run('S', 13, 1)],
    });
    expect(locate(state, s(8, 'H').id)).toEqual({ ref: { kind: 'tableau', index: 2 }, index: 1 });
    expect(locate(state, s(3, 'D', false, 1).id)).toEqual({ ref: { kind: 'stock', index: 0 }, index: 0 });
    expect(locate(state, s(5, 'S').id)).toEqual({ ref: { kind: 'done', index: 0 }, index: 8 });
    expect(locate(state, 9999)).toBeNull();
  });
});

describe('immutability', () => {
  it('never mutates the input state', () => {
    const settled: SpiderState = build({ tableau: { 0: [s(9, 'C', false), ...run('S', 13, 1)] } });
    const fresh: SpiderState = newSpider(7, 2, 10);
    const states = [fresh, settled, build({ tableau: { 0: [s(7, 'S')], 1: [s(6, 'H'), s(5, 'H')] } })];
    for (const state of states) {
      const before = structuredClone(state);
      move(state, T(1), 0, T(0));
      deal(state);
      settle(state);
      settleAll(state);
      tap(state, T(1), 0);
      tap(state, T(0), 0);
      tap(state, STOCK, 0);
      expect(state).toEqual(before);
    }
  });

  it('allCards of a dealt game keeps all 104 cards', () => {
    const state: SpiderState = deal(newSpider(2, 4, 8))!;
    expect(new Set(ids(allCards(state))).size).toBe(104);
  });
});
