// Pyramid rules as pure functions: state in, new state out (or null when a move is not allowed).

import {
  KING,
  replaceAt,
  sameRef,
  shuffledDeck,
  top,
  turnDown,
  turnUp,
  type Card,
  type Pile,
  type PileRef,
} from './cards';

export interface PyramidState {
  readonly game: 'pyramid';
  readonly seed: number;
  /** Face down. The last card is the top, drawn next. */
  readonly stock: Pile;
  /** Face up. The last card is the top, the only one that can be played. */
  readonly waste: Pile;
  /** 28 positions, each holding 0 or 1 card (always face up). Position 0 is the top of the pyramid. */
  readonly tableau: readonly Pile[];
  /** Removed cards, face up. */
  readonly done: Pile;
}

export const ROWS = 7;
export const POSITIONS = 28;

const DONE: PileRef = { kind: 'done', index: 0 };

/** Row 0 is the single top card; row r has r + 1 cards and starts at position r(r+1)/2. */
export function rowOf(position: number): { row: number; k: number } {
  let row = 0;
  while (((row + 1) * (row + 2)) / 2 <= position) {
    row++;
  }
  return { row, k: position - (row * (row + 1)) / 2 };
}

/** The two positions in the row below that overlap this one. Empty for the bottom row. */
export function coveredBy(position: number): number[] {
  const { row, k } = rowOf(position);
  if (row >= ROWS - 1) {
    return [];
  }
  const first = ((row + 1) * (row + 2)) / 2 + k;
  return [first, first + 1];
}

/** A position that has a card and nothing overlapping it. */
export function isFree(state: PyramidState, position: number): boolean {
  const pile = state.tableau[position];
  if (!pile || pile.length === 0) {
    return false;
  }
  return coveredBy(position).every((p) => state.tableau[p].length === 0);
}

export function newPyramid(seed: number): PyramidState {
  const cards = shuffledDeck(seed);
  return {
    game: 'pyramid',
    seed,
    stock: cards.slice(POSITIONS),
    waste: [],
    tableau: cards.slice(0, POSITIONS).map((card) => [turnUp(card)]),
    done: [],
  };
}

export function pileOf(state: PyramidState, ref: PileRef): Pile {
  switch (ref.kind) {
    case 'stock':
      return state.stock;
    case 'waste':
      return state.waste;
    case 'tableau':
      return state.tableau[ref.index] ?? [];
    case 'done':
      if (ref.index === 0) {
        return state.done;
      }
      return [];
    default:
      return [];
  }
}

export function canPickUp(state: PyramidState, from: PileRef, index: number): boolean {
  const pile = pileOf(state, from);
  if (index < 0 || index >= pile.length) {
    return false;
  }
  switch (from.kind) {
    case 'waste':
      return index === pile.length - 1;
    case 'tableau':
      return index === 0 && isFree(state, from.index);
    default:
      return false;
  }
}

function setPile(state: PyramidState, ref: PileRef, pile: Pile): PyramidState {
  switch (ref.kind) {
    case 'stock':
      return { ...state, stock: pile };
    case 'waste':
      return { ...state, waste: pile };
    case 'tableau':
      return { ...state, tableau: replaceAt(state.tableau, ref.index, pile) };
    case 'done':
      return { ...state, done: pile };
    default:
      return state;
  }
}

/** Takes the playable card out of a tableau position or off the top of the waste. */
function removeCard(state: PyramidState, ref: PileRef): PyramidState {
  if (ref.kind === 'tableau') {
    return setPile(state, ref, []);
  }
  return setPile(state, ref, state.waste.slice(0, -1));
}

/**
 * Pairs the free card at `from` with the card at `to` when their ranks add up to 13, and sends
 * both to `done`. A free King goes to `done` on its own. Returns null if the move breaks the rules.
 */
export function move(state: PyramidState, from: PileRef, index: number, to: PileRef): PyramidState | null {
  if (sameRef(from, to) || !canPickUp(state, from, index)) {
    return null;
  }
  const a = pileOf(state, from)[index];

  if (to.kind === 'done') {
    if (a.rank !== KING) {
      return null;
    }
    const next = removeCard(state, from);
    return { ...next, done: [...next.done, a] };
  }

  let b: Card | undefined;
  if (to.kind === 'tableau') {
    if (!isFree(state, to.index)) {
      return null;
    }
    b = state.tableau[to.index][0];
  } else if (to.kind === 'waste') {
    b = top(state.waste);
  } else {
    return null;
  }
  if (!b || a.rank + b.rank !== KING) {
    return null;
  }
  const next = removeCard(removeCard(state, from), to);
  return { ...next, done: [...next.done, a, b] };
}

/**
 * Draws one card from the stock. When the stock is empty the waste is turned back over and the
 * first card drawn straight away, so one tap does both. Null when that would change nothing.
 */
function draw(state: PyramidState): PyramidState | null {
  if (state.stock.length > 0) {
    return drawFrom(state);
  }
  if (state.waste.length > 1) {
    return drawFrom({ ...state, stock: state.waste.slice().reverse().map(turnDown), waste: [] });
  }
  return null;
}

function drawFrom(state: PyramidState): PyramidState {
  const drawn = turnUp(state.stock[state.stock.length - 1]);
  return {
    ...state,
    stock: state.stock.slice(0, -1),
    waste: [...state.waste, drawn],
  };
}

/**
 * Tap. The stock draws (or recycles the waste). A free King is removed. Anything else returns
 * null: pairing two cards is done by selecting one and then the other, through `move`.
 */
export function tap(state: PyramidState, ref: PileRef, index: number): PyramidState | null {
  if (ref.kind === 'stock') {
    return draw(state);
  }
  let at = index;
  if (ref.kind === 'waste') {
    at = state.waste.length - 1;
  }
  if (!canPickUp(state, ref, at)) {
    return null;
  }
  if (pileOf(state, ref)[at].rank === KING) {
    return move(state, ref, at, DONE);
  }
  return null;
}

/** Pyramid has no automatic finish. */
export function settle(_state: PyramidState): PyramidState | null {
  return null;
}

export function isWon(state: PyramidState): boolean {
  return state.tableau.every((pile) => pile.length === 0);
}

/** Every card in the game, for checks such as "no card lost or duplicated". */
export function allCards(state: PyramidState): Card[] {
  return [state.stock, state.waste, state.done, ...state.tableau].flat();
}
