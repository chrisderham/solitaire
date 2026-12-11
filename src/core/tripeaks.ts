// TriPeaks rules as pure functions: state in, new state out (or null when a move is not allowed).

import {
  isNextRank,
  replaceAt,
  shuffledDeck,
  top,
  turnUp,
  type Card,
  type Pile,
  type PileRef,
} from './cards';

export interface TriPeaksState {
  readonly game: 'tripeaks';
  readonly seed: number;
  /** Face down. The last card is the top, drawn next. */
  readonly stock: Pile;
  /** Face up. The top card is the one to match. */
  readonly waste: Pile;
  /** 28 positions, each holding 0 or 1 card. Rows of 3, 6, 9 and 10 (the bottom row). */
  readonly tableau: readonly Pile[];
}

export const POSITIONS = 28;

const ROW_STARTS: readonly number[] = [0, 3, 9, 18];
const WASTE: PileRef = { kind: 'waste', index: 0 };

export function rowOf(position: number): { row: number; k: number } {
  let row = 0;
  while (row < ROW_STARTS.length - 1 && ROW_STARTS[row + 1] <= position) {
    row++;
  }
  return { row, k: position - ROW_STARTS[row] };
}

/** The positions that overlap this one. Empty for the bottom row. */
export function coveredBy(position: number): number[] {
  const { row, k } = rowOf(position);
  switch (row) {
    case 0:
      return [ROW_STARTS[1] + 2 * k, ROW_STARTS[1] + 2 * k + 1];
    case 1: {
      const first = 3 * Math.floor(k / 2) + (k % 2);
      return [ROW_STARTS[2] + first, ROW_STARTS[2] + first + 1];
    }
    case 2:
      return [ROW_STARTS[3] + k, ROW_STARTS[3] + k + 1];
    default:
      return [];
  }
}

/** True when nothing overlaps this position any more. */
function isUncovered(tableau: readonly Pile[], position: number): boolean {
  return coveredBy(position).every((p) => tableau[p].length === 0);
}

export function newTriPeaks(seed: number): TriPeaksState {
  const cards = shuffledDeck(seed);
  const bottomStart = ROW_STARTS[3];
  return {
    game: 'tripeaks',
    seed,
    stock: cards.slice(POSITIONS, cards.length - 1),
    waste: [turnUp(cards[cards.length - 1])],
    tableau: cards.slice(0, POSITIONS).map((card, position) => {
      if (position >= bottomStart) {
        return [turnUp(card)];
      }
      return [card];
    }),
  };
}

export function pileOf(state: TriPeaksState, ref: PileRef): Pile {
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

export function canPickUp(state: TriPeaksState, from: PileRef, index: number): boolean {
  if (from.kind !== 'tableau' || index !== 0) {
    return false;
  }
  const pile = state.tableau[from.index];
  if (!pile || pile.length === 0 || !pile[0].up) {
    return false;
  }
  return isUncovered(state.tableau, from.index);
}

/** Turns face up every face-down card that nothing overlaps any more. */
function revealUncovered(tableau: readonly Pile[]): Pile[] {
  return tableau.map((pile, position) => {
    if (pile.length === 1 && !pile[0].up && isUncovered(tableau, position)) {
      return [turnUp(pile[0])];
    }
    return pile;
  });
}

/** Moves a free card onto the waste when its rank is one above or below the waste's top card. */
export function move(state: TriPeaksState, from: PileRef, index: number, to: PileRef): TriPeaksState | null {
  if (to.kind !== 'waste' || !canPickUp(state, from, index)) {
    return null;
  }
  const card = state.tableau[from.index][0];
  const target = top(state.waste);
  if (!target || !isNextRank(card.rank, target.rank)) {
    return null;
  }
  const emptied = replaceAt(state.tableau, from.index, []);
  return {
    ...state,
    waste: [...state.waste, card],
    tableau: revealUncovered(emptied),
  };
}

/** Tap. The stock draws a card onto the waste (no recycling); a tableau card tries to go to the waste. */
export function tap(state: TriPeaksState, ref: PileRef, index: number): TriPeaksState | null {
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

/** TriPeaks has no automatic finish. */
export function settle(_state: TriPeaksState): TriPeaksState | null {
  return null;
}

export function isWon(state: TriPeaksState): boolean {
  return state.tableau.every((pile) => pile.length === 0);
}

/** Every card in the game, for checks such as "no card lost or duplicated". */
export function allCards(state: TriPeaksState): Card[] {
  return [state.stock, state.waste, ...state.tableau].flat();
}
