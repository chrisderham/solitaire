// FreeCell rules as pure functions: state in, new state out (or null when a move is not allowed).

import {
  ACE,
  KING,
  replaceAt,
  rotatedOrder,
  sameRef,
  shuffledDeck,
  top,
  turnUp,
  type Card,
  type Pile,
  type PileRef,
} from './cards';
import { fitsFoundation, fitsTableau, isAlternatingRun } from './klondike';

export interface FreeCellState {
  readonly game: 'freecell';
  readonly seed: number;
  /** Four free cells, each holding 0 or 1 card. */
  readonly cells: readonly Pile[];
  /** Four piles, Ace upwards, one suit each (any suit can start any empty pile). */
  readonly foundations: readonly Pile[];
  /** Eight columns, every card face up. The last card of each is the one nearest the player. */
  readonly tableau: readonly Pile[];
}

export const CELLS = 4;
export const FOUNDATIONS = 4;
export const TABLEAU_COLUMNS = 8;

export function newFreeCell(seed: number): FreeCellState {
  const cards = shuffledDeck(seed).map(turnUp);
  const columns: Card[][] = Array.from({ length: TABLEAU_COLUMNS }, () => []);
  cards.forEach((card, i) => {
    columns[i % TABLEAU_COLUMNS].push(card);
  });
  return {
    game: 'freecell',
    seed,
    cells: Array.from({ length: CELLS }, () => []),
    foundations: Array.from({ length: FOUNDATIONS }, () => []),
    tableau: columns,
  };
}

export function pileOf(state: FreeCellState, ref: PileRef): Pile {
  switch (ref.kind) {
    case 'cell':
      return state.cells[ref.index] ?? [];
    case 'foundation':
      return state.foundations[ref.index] ?? [];
    case 'tableau':
      return state.tableau[ref.index] ?? [];
    default:
      return [];
  }
}

/**
 * The most cards that can be moved in one go: (empty cells + 1) x 2^(empty columns).
 * When the run is going to an empty column, that column does not count as a spare one.
 */
export function maxMovable(state: FreeCellState, toEmptyColumn: boolean): number {
  const emptyCells = state.cells.filter((pile) => pile.length === 0).length;
  let emptyColumns = state.tableau.filter((pile) => pile.length === 0).length;
  if (toEmptyColumn) {
    emptyColumns = Math.max(0, emptyColumns - 1);
  }
  return (emptyCells + 1) * 2 ** emptyColumns;
}

export function canPickUp(state: FreeCellState, from: PileRef, index: number): boolean {
  const pile = pileOf(state, from);
  if (index < 0 || index >= pile.length) {
    return false;
  }
  switch (from.kind) {
    case 'cell':
      return index === 0;
    case 'foundation':
      return index === pile.length - 1;
    case 'tableau': {
      const run = pile.slice(index);
      return isAlternatingRun(run) && run.length <= maxMovable(state, false);
    }
    default:
      return false;
  }
}

function setPile(state: FreeCellState, ref: PileRef, pile: Pile): FreeCellState {
  switch (ref.kind) {
    case 'cell':
      return { ...state, cells: replaceAt(state.cells, ref.index, pile) };
    case 'foundation':
      return { ...state, foundations: replaceAt(state.foundations, ref.index, pile) };
    case 'tableau':
      return { ...state, tableau: replaceAt(state.tableau, ref.index, pile) };
    default:
      return state;
  }
}

/**
 * Moves the card at `index` of `from` (and every card on top of it) onto `to`.
 * Returns null if the move breaks the rules.
 */
export function move(state: FreeCellState, from: PileRef, index: number, to: PileRef): FreeCellState | null {
  if (sameRef(from, to) || !canPickUp(state, from, index)) {
    return null;
  }
  const source = pileOf(state, from);
  const moving = source.slice(index);
  const target = pileOf(state, to);

  if (to.kind === 'foundation') {
    if (to.index < 0 || to.index >= FOUNDATIONS || moving.length !== 1 || !fitsFoundation(moving[0], target)) {
      return null;
    }
  } else if (to.kind === 'cell') {
    if (to.index < 0 || to.index >= CELLS || moving.length !== 1 || target.length > 0) {
      return null;
    }
  } else if (to.kind === 'tableau') {
    if (to.index < 0 || to.index >= TABLEAU_COLUMNS) {
      return null;
    }
    if (target.length === 0) {
      if (moving.length > maxMovable(state, true)) {
        return null;
      }
    } else if (!fitsTableau(moving[0], target, true) || moving.length > maxMovable(state, false)) {
      return null;
    }
  } else {
    return null;
  }

  const next = setPile(state, from, source.slice(0, index));
  return setPile(next, to, [...target, ...moving]);
}

/** Where a single card could go up: the pile of its suit, or the first empty one for an Ace. */
function foundationFor(state: FreeCellState, card: Card): number {
  for (let i = 0; i < FOUNDATIONS; i++) {
    const pile = state.foundations[i];
    if (pile.length > 0 && fitsFoundation(card, pile)) {
      return i;
    }
  }
  if (card.rank === ACE) {
    return state.foundations.findIndex((pile) => pile.length === 0);
  }
  return -1;
}

/**
 * Tap-to-move. Sends a card (and the cards on it) to the best legal place: a foundation first
 * for a single card, then a column with cards in it, then an empty column, and last of all a
 * free cell. Returns null when there is nowhere to go, so the screen can shake the card.
 */
export function tap(state: FreeCellState, ref: PileRef, index: number): FreeCellState | null {
  const pile = pileOf(state, ref);
  // Only the top card of a foundation can be played, whichever card was touched.
  let at = index;
  if (ref.kind === 'foundation') {
    at = pile.length - 1;
  }
  if (!canPickUp(state, ref, at)) {
    return null;
  }
  const moving = pile.slice(at);
  const card = moving[0];

  if (moving.length === 1 && ref.kind !== 'foundation') {
    const f = foundationFor(state, card);
    if (f >= 0) {
      return move(state, ref, at, { kind: 'foundation', index: f });
    }
  }

  const fromColumn = ref.kind === 'tableau' ? ref.index : -1;
  const order = rotatedOrder(TABLEAU_COLUMNS, fromColumn);
  for (const col of order) {
    if (col !== fromColumn && state.tableau[col].length > 0) {
      const result = move(state, ref, at, { kind: 'tableau', index: col });
      if (result) {
        return result;
      }
    }
  }
  // An empty column only helps if the card isn't already at the bottom of its own column.
  const alreadyAtBottom = ref.kind === 'tableau' && at === 0;
  if (!alreadyAtBottom) {
    for (const col of order) {
      if (col !== fromColumn && state.tableau[col].length === 0) {
        const result = move(state, ref, at, { kind: 'tableau', index: col });
        if (result) {
          return result;
        }
      }
    }
  }
  if (moving.length === 1 && ref.kind !== 'cell' && ref.kind !== 'foundation') {
    const cell = state.cells.findIndex((p) => p.length === 0);
    if (cell >= 0) {
      return move(state, ref, at, { kind: 'cell', index: cell });
    }
  }
  return null;
}

export function isWon(state: FreeCellState): boolean {
  return state.foundations.every((pile) => pile.length === 13);
}

/**
 * One step of the automatic finish. It only starts once every column runs downwards in rank
 * from bottom to top (so nothing is buried), and then the lowest remaining card can always go
 * up. Sends the lowest column top or free cell card that fits a foundation; null if none.
 */
export function settle(state: FreeCellState): FreeCellState | null {
  if (isWon(state)) {
    return null;
  }
  for (const column of state.tableau) {
    for (let i = 1; i < column.length; i++) {
      if (column[i].rank > column[i - 1].rank) {
        return null;
      }
    }
  }

  let bestFrom: PileRef | null = null;
  let bestIndex = 0;
  let bestRank = KING + 1;
  for (let col = 0; col < TABLEAU_COLUMNS; col++) {
    const card = top(state.tableau[col]);
    if (card && card.rank < bestRank && foundationFor(state, card) >= 0) {
      bestFrom = { kind: 'tableau', index: col };
      bestIndex = state.tableau[col].length - 1;
      bestRank = card.rank;
    }
  }
  for (let i = 0; i < CELLS; i++) {
    const card = state.cells[i][0];
    if (card && card.rank < bestRank && foundationFor(state, card) >= 0) {
      bestFrom = { kind: 'cell', index: i };
      bestIndex = 0;
      bestRank = card.rank;
    }
  }
  if (!bestFrom) {
    return null;
  }
  const card = pileOf(state, bestFrom)[bestIndex];
  return move(state, bestFrom, bestIndex, { kind: 'foundation', index: foundationFor(state, card) });
}

/** Every card in the game, for checks such as "no card lost or duplicated". */
export function allCards(state: FreeCellState): Card[] {
  return [...state.cells, ...state.foundations, ...state.tableau].flat();
}
