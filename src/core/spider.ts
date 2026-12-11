// Spider rules as pure functions: state in, new state out (or null when a move is not allowed).

import {
  ACE,
  KING,
  SUITS,
  makeCard,
  mulberry32,
  replaceAt,
  rotatedOrder,
  sameRef,
  shuffle,
  top,
  turnUp,
  withTopUp,
  type Card,
  type Pile,
  type PileRef,
  type Suit,
} from './cards';

export type SuitCount = 1 | 2 | 4;
export type ColumnCount = 8 | 10;

export interface SpiderState {
  readonly game: 'spider';
  readonly seed: number;
  readonly suits: SuitCount;
  readonly columns: ColumnCount;
  /** Face down. Each deal takes one card per column from the end. */
  readonly stock: Pile;
  /** The last card of each column is the one nearest the player. */
  readonly tableau: readonly Pile[];
  /** Completed King-to-Ace runs, in the order they were removed. */
  readonly done: readonly Pile[];
}

export const CARDS_IN_SPIDER = 104;
export const RUNS_TO_WIN = 8;
const RUN_LENGTH = 13;

/** The suits in play for each difficulty. */
export function suitsFor(count: SuitCount): readonly Suit[] {
  if (count === 1) {
    return ['S'];
  }
  if (count === 2) {
    return ['S', 'H'];
  }
  return SUITS;
}

/** The card with this id: 8 blocks of 13 ranks, the blocks cycling through the suits in play. */
export function spiderCard(id: number, suits: SuitCount, up = false): Card {
  const inPlay = suitsFor(suits);
  const block = Math.floor(id / RUN_LENGTH);
  return makeCard(id, inPlay[block % inPlay.length], (id % RUN_LENGTH) + 1, up);
}

/** How many cards each column starts with. 10 columns: 6,6,6,6,5,5,5,5,5,5 (54). 8 columns: 6 each (48). */
export function startingCounts(columns: ColumnCount): number[] {
  if (columns === 10) {
    return [6, 6, 6, 6, 5, 5, 5, 5, 5, 5];
  }
  return Array.from({ length: columns }, () => 6);
}

export function newSpider(seed: number, suits: SuitCount = 1, columns: ColumnCount = 8): SpiderState {
  const deck: Card[] = [];
  for (let id = 0; id < CARDS_IN_SPIDER; id++) {
    deck.push(spiderCard(id, suits));
  }
  const cards = shuffle(deck, mulberry32(seed));

  // Deal round the columns one row at a time until each has its starting count.
  const counts = startingCounts(columns);
  const tableau: Card[][] = Array.from({ length: columns }, () => []);
  let next = 0;
  const deepest = Math.max(...counts);
  for (let row = 0; row < deepest; row++) {
    for (let col = 0; col < columns; col++) {
      if (tableau[col].length < counts[col]) {
        tableau[col].push(cards[next]);
        next++;
      }
    }
  }

  return {
    game: 'spider',
    seed,
    suits,
    columns,
    stock: cards.slice(next),
    tableau: tableau.map(withTopUp),
    done: [],
  };
}

export function pileOf(state: SpiderState, ref: PileRef): Pile {
  switch (ref.kind) {
    case 'stock':
      return state.stock;
    case 'tableau':
      return state.tableau[ref.index] ?? [];
    case 'done':
      return state.done[ref.index] ?? [];
    default:
      return [];
  }
}

/** True when `cards` are face up, all one suit, and go down in rank one step at a time. */
export function isSuitedRun(cards: Pile): boolean {
  for (let i = 0; i < cards.length; i++) {
    if (!cards[i].up) {
      return false;
    }
    if (i > 0 && (cards[i].suit !== cards[0].suit || cards[i].rank !== cards[i - 1].rank - 1)) {
      return false;
    }
  }
  return true;
}

/** Only a same-suit run going down can be picked up together. */
export function canPickUp(state: SpiderState, from: PileRef, index: number): boolean {
  if (from.kind !== 'tableau') {
    return false;
  }
  const pile = pileOf(state, from);
  if (index < 0 || index >= pile.length) {
    return false;
  }
  return isSuitedRun(pile.slice(index));
}

/** Any card can go on a card one rank higher, whatever its suit, or into an empty column. */
export function fitsColumn(card: Card, pile: Pile): boolean {
  const last = top(pile);
  if (!last) {
    return true;
  }
  return last.up && last.rank === card.rank + 1;
}

/**
 * Moves the run from `index` of column `from` onto column `to`. A card left uncovered turns face up.
 * Completed runs are not removed here: `settle` does that, so the screen can show the last card land first.
 */
export function move(state: SpiderState, from: PileRef, index: number, to: PileRef): SpiderState | null {
  if (to.kind !== 'tableau' || sameRef(from, to) || to.index < 0 || to.index >= state.columns) {
    return null;
  }
  if (!canPickUp(state, from, index)) {
    return null;
  }
  const source = pileOf(state, from);
  const moving = source.slice(index);
  const target = state.tableau[to.index];
  if (!fitsColumn(moving[0], target)) {
    return null;
  }
  let tableau = replaceAt(state.tableau, from.index, withTopUp(source.slice(0, index)));
  tableau = replaceAt(tableau, to.index, [...target, ...moving]);
  return { ...state, tableau };
}

/** Deals one face-up card onto every column, empty ones included. Null when the stock is used up. */
export function deal(state: SpiderState): SpiderState | null {
  if (state.stock.length < state.columns) {
    return null;
  }
  const stock = state.stock.slice();
  const tableau = state.tableau.map((pile) => {
    const card = stock.pop() as Card;
    return [...pile, turnUp(card)];
  });
  return { ...state, stock, tableau };
}

/** Number of deals left in the stock. */
export function dealsLeft(state: SpiderState): number {
  return Math.floor(state.stock.length / state.columns);
}

/** The column whose last 13 cards are a complete same-suit King-to-Ace run, or -1. */
export function completedColumn(state: SpiderState): number {
  return state.tableau.findIndex((pile) => {
    if (pile.length < RUN_LENGTH) {
      return false;
    }
    const run = pile.slice(-RUN_LENGTH);
    return run[0].rank === KING && run[RUN_LENGTH - 1].rank === ACE && isSuitedRun(run);
  });
}

/**
 * The automatic step after a move or a deal: removes one complete King-to-Ace run and turns up
 * the card it uncovers. Returns null when there is nothing to remove.
 */
export function settle(state: SpiderState): SpiderState | null {
  const col = completedColumn(state);
  if (col < 0) {
    return null;
  }
  const pile = state.tableau[col];
  const run = pile.slice(-RUN_LENGTH);
  return {
    ...state,
    tableau: replaceAt(state.tableau, col, withTopUp(pile.slice(0, -RUN_LENGTH))),
    done: [...state.done, run],
  };
}

/** Applies `settle` until nothing is left to remove. */
export function settleAll(state: SpiderState): SpiderState {
  let current = state;
  let next = settle(current);
  while (next) {
    current = next;
    next = settle(current);
  }
  return current;
}

/**
 * Tap-to-move. Tapping the stock deals. Tapping a card sends its run to the best legal column:
 * one ending in the next rank up of the same suit, then the next rank up of any suit, then an
 * empty column. Returns null when there is nowhere to go, so the screen can shake the card.
 */
export function tap(state: SpiderState, ref: PileRef, index: number): SpiderState | null {
  if (ref.kind === 'stock') {
    return deal(state);
  }
  if (!canPickUp(state, ref, index)) {
    return null;
  }
  const pile = pileOf(state, ref);
  const card = pile[index];
  const order = rotatedOrder(state.columns, ref.index).filter((col) => col !== ref.index);

  const sameSuit = order.filter((col) => {
    const last = top(state.tableau[col]);
    return last !== undefined && last.suit === card.suit && fitsColumn(card, state.tableau[col]);
  });
  const anySuit = order.filter((col) => {
    const last = top(state.tableau[col]);
    return last !== undefined && fitsColumn(card, state.tableau[col]);
  });
  // Moving a whole column into an empty one would change nothing.
  let empty: number[] = [];
  if (index > 0) {
    empty = order.filter((col) => state.tableau[col].length === 0);
  }

  for (const col of [...sameSuit, ...anySuit, ...empty]) {
    const result = move(state, ref, index, { kind: 'tableau', index: col });
    if (result) {
      return result;
    }
  }
  return null;
}

export function isWon(state: SpiderState): boolean {
  return state.done.length === RUNS_TO_WIN;
}

/** Every card in the game, for checks such as "no card lost or duplicated". */
export function allCards(state: SpiderState): Card[] {
  return [state.stock, ...state.tableau, ...state.done].flat();
}
