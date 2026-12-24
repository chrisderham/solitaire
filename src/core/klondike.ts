// Klondike rules as pure functions: state in, new state out (or null when a move is not allowed).

import {
  ACE,
  DEFAULT_PLAY,
  KING,
  isRed,
  replaceAt,
  rotatedOrder,
  sameRef,
  shuffledDeck,
  standardCard,
  top,
  turnDown,
  turnUp,
  withTopUp,
  type Card,
  type Pile,
  type PileRef,
  type PlayOptions,
} from './cards';

export type DrawCount = 1 | 3;

export interface KlondikeState {
  readonly game: 'klondike';
  readonly seed: number;
  readonly drawCount: DrawCount;
  /** Face down. The last card is the top, drawn next. */
  readonly stock: Pile;
  /** Face up. The last card is the top, the only one that can be played. */
  readonly waste: Pile;
  /** Four piles, Ace upwards, one suit each (any suit can start any empty pile). */
  readonly foundations: readonly Pile[];
  /** Seven columns. The last card of each is the one nearest the player. */
  readonly tableau: readonly Pile[];
}

export const TABLEAU_COLUMNS = 7;
export const FOUNDATIONS = 4;

/** The card with this id in a single 52-card deck: ids 0–12 are spades, 13–25 hearts, and so on. */
export function klondikeCard(id: number, up = false): Card {
  return standardCard(id, up);
}

export function newKlondike(seed: number, drawCount: DrawCount = 1): KlondikeState {
  const cards = shuffledDeck(seed);

  // Deal row by row as at a real table: column n ends up with n + 1 cards.
  const columns: Card[][] = Array.from({ length: TABLEAU_COLUMNS }, () => []);
  let next = 0;
  for (let row = 0; row < TABLEAU_COLUMNS; row++) {
    for (let col = row; col < TABLEAU_COLUMNS; col++) {
      columns[col].push(cards[next]);
      next++;
    }
  }

  return {
    game: 'klondike',
    seed,
    drawCount,
    stock: cards.slice(next),
    waste: [],
    foundations: Array.from({ length: FOUNDATIONS }, () => []),
    tableau: columns.map(withTopUp),
  };
}

export function pileOf(state: KlondikeState, ref: PileRef): Pile {
  switch (ref.kind) {
    case 'stock':
      return state.stock;
    case 'waste':
      return state.waste;
    case 'foundation':
      return state.foundations[ref.index] ?? [];
    case 'tableau':
      return state.tableau[ref.index] ?? [];
    default:
      return [];
  }
}

/** Draws from the stock, or turns the waste back over when the stock is empty (the next tap draws). */
export function draw(state: KlondikeState): KlondikeState | null {
  if (state.stock.length > 0) {
    return drawFrom(state);
  }
  if (state.waste.length > 0) {
    return { ...state, stock: state.waste.slice().reverse().map(turnDown), waste: [] };
  }
  return null;
}

function drawFrom(state: KlondikeState): KlondikeState {
  const count = Math.min(state.drawCount, state.stock.length);
  const drawn = state.stock.slice(-count).reverse().map(turnUp);
  return {
    ...state,
    stock: state.stock.slice(0, -count),
    waste: [...state.waste, ...drawn],
  };
}

/** True when `cards` is a face-up run going down in rank with alternating colours. */
export function isAlternatingRun(cards: Pile): boolean {
  for (let i = 0; i < cards.length; i++) {
    if (!cards[i].up) {
      return false;
    }
    if (i > 0) {
      const above = cards[i - 1];
      const card = cards[i];
      if (card.rank !== above.rank - 1 || isRed(card.suit) === isRed(above.suit)) {
        return false;
      }
    }
  }
  return true;
}

/** Can this card go on top of this foundation pile? */
export function fitsFoundation(card: Card, pile: Pile): boolean {
  const last = top(pile);
  if (!last) {
    return card.rank === ACE;
  }
  return last.suit === card.suit && card.rank === last.rank + 1;
}

/** Can a run starting with this card go on top of this tableau column? */
export function fitsTableau(card: Card, pile: Pile, anyCardToEmpty = false): boolean {
  const last = top(pile);
  if (!last) {
    return anyCardToEmpty || card.rank === KING;
  }
  return last.up && last.rank === card.rank + 1 && isRed(last.suit) !== isRed(card.suit);
}

export function canPickUp(state: KlondikeState, from: PileRef, index: number): boolean {
  const pile = pileOf(state, from);
  if (index < 0 || index >= pile.length) {
    return false;
  }
  switch (from.kind) {
    case 'waste':
    case 'foundation':
      return index === pile.length - 1;
    case 'tableau':
      return isAlternatingRun(pile.slice(index));
    default:
      return false;
  }
}

function setPile(state: KlondikeState, ref: PileRef, pile: Pile): KlondikeState {
  switch (ref.kind) {
    case 'stock':
      return { ...state, stock: pile };
    case 'waste':
      return { ...state, waste: pile };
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
 * Returns null if the move breaks the rules. A tableau card left uncovered turns face up.
 */
export function move(
  state: KlondikeState,
  from: PileRef,
  index: number,
  to: PileRef,
  options: PlayOptions = DEFAULT_PLAY,
): KlondikeState | null {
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
export function foundationFor(state: KlondikeState, card: Card): number {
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
 * Tap-to-move. Tapping the stock draws. Tapping a card in a column sends it up to a foundation if
 * it is on its own and fits there, and otherwise (with the cards on it) to another column. The
 * waste card goes the other way round: down to a column if it can, and up only when no column
 * takes it. Returns null when there is nowhere to go, so the screen can shake the card.
 */
export function tap(
  state: KlondikeState,
  ref: PileRef,
  index: number,
  options: PlayOptions = DEFAULT_PLAY,
): KlondikeState | null {
  if (ref.kind === 'stock') {
    return draw(state);
  }
  const pile = pileOf(state, ref);
  // Only the top card of the waste or a foundation can be played, whichever card was touched.
  let at = index;
  if (ref.kind === 'waste' || ref.kind === 'foundation') {
    at = pile.length - 1;
  }
  if (!canPickUp(state, ref, at)) {
    return null;
  }
  if (ref.kind === 'foundation') {
    return tapToColumn(state, ref, at, options);
  }
  if (ref.kind === 'waste') {
    return tapToColumn(state, ref, at, options) ?? tapToFoundation(state, ref, at);
  }
  return tapToFoundation(state, ref, at) ?? tapToColumn(state, ref, at, options);
}

/** Sends a card up to its foundation. Null when it doesn't fit yet, or has other cards on it. */
function tapToFoundation(state: KlondikeState, ref: PileRef, at: number): KlondikeState | null {
  const pile = pileOf(state, ref);
  if (at !== pile.length - 1) {
    return null;
  }
  const f = foundationFor(state, pile[at]);
  if (f < 0) {
    return null;
  }
  return move(state, ref, at, { kind: 'foundation', index: f });
}

/** Sends a card (and the cards on it) to a column with cards in it that takes it, or else to an empty one. */
function tapToColumn(state: KlondikeState, ref: PileRef, at: number, options: PlayOptions): KlondikeState | null {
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

export function isWon(state: KlondikeState): boolean {
  return state.foundations.every((pile) => pile.length === 13);
}

/** The stock and waste are empty and every card is face up, so the rest can go up by itself. */
export function canAutoFinish(state: KlondikeState): boolean {
  return (
    !isWon(state) &&
    state.stock.length === 0 &&
    state.waste.length === 0 &&
    state.tableau.every((pile) => pile.every((card) => card.up))
  );
}

/**
 * One step of the automatic finish: sends the lowest card that can go up to its foundation.
 * Returns null when there is nothing automatic to do.
 */
export function settle(state: KlondikeState): KlondikeState | null {
  if (!canAutoFinish(state)) {
    return null;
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
export function allCards(state: KlondikeState): Card[] {
  return [state.stock, state.waste, ...state.foundations, ...state.tableau].flat();
}
