// Yukon rules as pure functions: state in, new state out (or null when a move is not allowed).

import {
  ACE,
  DEFAULT_PLAY,
  KING,
  replaceAt,
  rotatedOrder,
  sameRef,
  shuffledDeck,
  top,
  turnUp,
  withTopUp,
  type Card,
  type Pile,
  type PileRef,
  type PlayOptions,
} from './cards';
import { fitsFoundation, fitsTableau } from './klondike';

export interface YukonState {
  readonly game: 'yukon';
  readonly seed: number;
  /** Four piles, Ace upwards, one suit each (any suit can start any empty pile). */
  readonly foundations: readonly Pile[];
  /** Seven columns. The last card of each is the one nearest the player. */
  readonly tableau: readonly Pile[];
}

export const FOUNDATIONS = 4;
export const TABLEAU_COLUMNS = 7;

/** How many face-up cards the deal puts on each column after the first. */
const DEALT_UP = 5;

export function newYukon(seed: number): YukonState {
  const cards = shuffledDeck(seed);
  const columns: Card[][] = [];
  let next = 0;
  for (let col = 0; col < TABLEAU_COLUMNS; col++) {
    const column: Card[] = [];
    // Column 0 is a single face-up card; column c has c face-down cards and then five face up.
    const faceDown = col;
    const faceUp = col === 0 ? 1 : DEALT_UP;
    for (let i = 0; i < faceDown; i++) {
      column.push(cards[next]);
      next++;
    }
    for (let i = 0; i < faceUp; i++) {
      column.push(turnUp(cards[next]));
      next++;
    }
    columns.push(column);
  }
  return {
    game: 'yukon',
    seed,
    foundations: Array.from({ length: FOUNDATIONS }, () => []),
    tableau: columns,
  };
}

export function pileOf(state: YukonState, ref: PileRef): Pile {
  switch (ref.kind) {
    case 'foundation':
      return state.foundations[ref.index] ?? [];
    case 'tableau':
      return state.tableau[ref.index] ?? [];
    default:
      return [];
  }
}

/** Any face-up column card can be lifted, with everything on top of it, in sequence or not. */
export function canPickUp(state: YukonState, from: PileRef, index: number): boolean {
  const pile = pileOf(state, from);
  if (index < 0 || index >= pile.length) {
    return false;
  }
  switch (from.kind) {
    case 'foundation':
      return index === pile.length - 1;
    case 'tableau':
      return pile[index].up;
    default:
      return false;
  }
}

function setPile(state: YukonState, ref: PileRef, pile: Pile): YukonState {
  switch (ref.kind) {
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
 * Only the first moved card has to fit. Returns null if the move breaks the rules.
 * A tableau card left uncovered turns face up.
 */
export function move(
  state: YukonState,
  from: PileRef,
  index: number,
  to: PileRef,
  options: PlayOptions = DEFAULT_PLAY,
): YukonState | null {
  if (sameRef(from, to) || !canPickUp(state, from, index)) {
    return null;
  }
  const source = pileOf(state, from);
  const moving = source.slice(index);
  const target = pileOf(state, to);

  if (to.kind === 'foundation') {
    if (
      from.kind !== 'tableau' ||
      to.index < 0 ||
      to.index >= FOUNDATIONS ||
      moving.length !== 1 ||
      !fitsFoundation(moving[0], target)
    ) {
      return null;
    }
  } else if (to.kind === 'tableau') {
    if (to.index < 0 || to.index >= TABLEAU_COLUMNS || !fitsTableau(moving[0], target, options.anyCardToEmpty)) {
      return null;
    }
  } else {
    return null;
  }

  let remaining: Pile = source.slice(0, index);
  if (from.kind === 'tableau') {
    remaining = withTopUp(remaining);
  }
  const next = setPile(state, from, remaining);
  return setPile(next, to, [...target, ...moving]);
}

/** Where a single card could go up: the pile of its suit, or the first empty one for an Ace. */
function foundationFor(state: YukonState, card: Card): number {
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
 * for a single top card, then a column with cards in it, then an empty column. Returns null
 * when there is nowhere to go, so the screen can shake the card.
 */
export function tap(
  state: YukonState,
  ref: PileRef,
  index: number,
  options: PlayOptions = DEFAULT_PLAY,
): YukonState | null {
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
      const result = move(state, ref, at, { kind: 'tableau', index: col }, options);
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
        const result = move(state, ref, at, { kind: 'tableau', index: col }, options);
        if (result) {
          return result;
        }
      }
    }
  }
  return null;
}

export function isWon(state: YukonState): boolean {
  return state.foundations.every((pile) => pile.length === 13);
}

/**
 * One step of the automatic finish. It only starts once every card is face up and every column
 * runs downwards in rank from bottom to top, so nothing is buried. Sends the lowest column top
 * that fits a foundation; null if none.
 */
export function settle(state: YukonState): YukonState | null {
  if (isWon(state)) {
    return null;
  }
  for (const column of state.tableau) {
    for (let i = 0; i < column.length; i++) {
      if (!column[i].up) {
        return null;
      }
      if (i > 0 && column[i].rank > column[i - 1].rank) {
        return null;
      }
    }
  }

  let best = -1;
  let bestRank = KING + 1;
  for (let col = 0; col < TABLEAU_COLUMNS; col++) {
    const card = top(state.tableau[col]);
    if (card && card.rank < bestRank && foundationFor(state, card) >= 0) {
      best = col;
      bestRank = card.rank;
    }
  }
  if (best < 0) {
    return null;
  }
  const card = top(state.tableau[best]) as Card;
  const from: PileRef = { kind: 'tableau', index: best };
  return move(state, from, state.tableau[best].length - 1, { kind: 'foundation', index: foundationFor(state, card) });
}

/** Every card in the game, for checks such as "no card lost or duplicated". */
export function allCards(state: YukonState): Card[] {
  return [...state.foundations, ...state.tableau].flat();
}
