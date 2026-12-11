// Golf rules as pure functions: state in, new state out (or null when a move is not allowed).

import { isNextRank, replaceAt, shuffledDeck, top, turnUp, type Card, type Pile, type PileRef } from './cards';

export interface GolfState {
  readonly game: 'golf';
  readonly seed: number;
  /** Face down. The last card is the top, drawn next. */
  readonly stock: Pile;
  /** Face up. The top card is the one to match. */
  readonly waste: Pile;
  /** Seven columns of five, all face up. The last card of each is the only one that can be played. */
  readonly tableau: readonly Pile[];
}

export const TABLEAU_COLUMNS = 7;
const CARDS_PER_COLUMN = 5;
const WASTE: PileRef = { kind: 'waste', index: 0 };

export function newGolf(seed: number): GolfState {
  const cards = shuffledDeck(seed);
  const dealt = TABLEAU_COLUMNS * CARDS_PER_COLUMN;

  // Deal row by row: card i goes to column i % 7.
  const columns: Card[][] = Array.from({ length: TABLEAU_COLUMNS }, () => []);
  for (let i = 0; i < dealt; i++) {
    columns[i % TABLEAU_COLUMNS].push(turnUp(cards[i]));
  }

  return {
    game: 'golf',
    seed,
    stock: cards.slice(dealt, cards.length - 1),
    waste: [turnUp(cards[cards.length - 1])],
    tableau: columns,
  };
}

export function pileOf(state: GolfState, ref: PileRef): Pile {
  switch (ref.kind) {
    case 'stock':
      return state.stock;
    case 'waste':
      return state.waste;
    case 'tableau':
      return state.tableau[ref.index] ?? [];
    default:
      return [];
  }
}

/** Only the last card of a column can be played. */
export function canPickUp(state: GolfState, from: PileRef, index: number): boolean {
  if (from.kind !== 'tableau') {
    return false;
  }
  const pile = pileOf(state, from);
  return index >= 0 && index === pile.length - 1;
}

/** Moves the last card of a column onto the waste when its rank is one above or below the waste's top card. */
export function move(state: GolfState, from: PileRef, index: number, to: PileRef): GolfState | null {
  if (to.kind !== 'waste' || !canPickUp(state, from, index)) {
    return null;
  }
  const column = state.tableau[from.index];
  const card = column[index];
  const target = top(state.waste);
  if (!target || !isNextRank(card.rank, target.rank)) {
    return null;
  }
  return {
    ...state,
    waste: [...state.waste, card],
    tableau: replaceAt(state.tableau, from.index, column.slice(0, -1)),
  };
}

/** Tap. The stock draws a card onto the waste (no recycling); a column's last card tries to go to the waste. */
export function tap(state: GolfState, ref: PileRef, index: number): GolfState | null {
  if (ref.kind === 'stock') {
    if (state.stock.length === 0) {
      return null;
    }
    return {
      ...state,
      stock: state.stock.slice(0, -1),
      waste: [...state.waste, turnUp(state.stock[state.stock.length - 1])],
    };
  }
  if (ref.kind === 'tableau') {
    return move(state, ref, index, WASTE);
  }
  return null;
}

/** Golf has no automatic finish. */
export function settle(_state: GolfState): GolfState | null {
  return null;
}

export function isWon(state: GolfState): boolean {
  return state.tableau.every((pile) => pile.length === 0);
}

/** Every card in the game, for checks such as "no card lost or duplicated". */
export function allCards(state: GolfState): Card[] {
  return [state.stock, state.waste, ...state.tableau].flat();
}
