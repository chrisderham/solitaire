// Maze rules as pure functions: state in, new state out (or null when a move is not allowed).

import { KING, replaceAt, shuffledDeck, turnUp, type Card, type Pile, type PileRef } from './cards';

export interface MazeState {
  readonly game: 'maze';
  readonly seed: number;
  /** 54 cells in reading order; null is an empty space. Cyclic: cell 53 is followed by cell 0. */
  readonly cells: readonly (Card | null)[];
}

export const CELLS = 54;
export const GAPS = 6;
/** The grid is 9 cells wide. The deal leaves the last cell of the first two rows empty. */
export const ROW_LENGTH = 9;
export const SHORT_ROW_ENDS: readonly number[] = [ROW_LENGTH - 1, 2 * ROW_LENGTH - 1];
const QUEEN = 12;

/** All 52 cards go out row by row, the first two rows one short; then the Kings are taken out, leaving six spaces. */
export function newMaze(seed: number): MazeState {
  const deck = shuffledDeck(seed);
  const cells: (Card | null)[] = [];
  let next = 0;
  for (let i = 0; i < CELLS; i++) {
    if (SHORT_ROW_ENDS.includes(i)) {
      cells.push(null);
      continue;
    }
    const card = deck[next];
    next++;
    if (card.rank === KING) {
      cells.push(null);
    } else {
      cells.push(turnUp(card));
    }
  }
  return { game: 'maze', seed, cells };
}

/** True when `b` is the next card of the same suit after `a`. */
function nextInSuit(a: Card, b: Card): boolean {
  return a.suit === b.suit && b.rank === a.rank + 1;
}

/** True when `b` may come right after `a` in the finished layout: the next card of the same suit, or any Ace after a Queen. */
export function follows(a: Card, b: Card): boolean {
  if (a.rank === QUEEN && b.rank === 1) {
    return true;
  }
  return nextInSuit(a, b);
}

function wrap(index: number): number {
  return (index + CELLS) % CELLS;
}

/**
 * True when `card` may go into the empty cell `gap`: it follows the card on the left (any Ace after a
 * Queen), or it is one below the card on the right in the same suit. Nothing comes before an Ace, so a
 * space just before an Ace can only be filled from its left. Any Ace may also go in the top left, so the
 * finished layout can start there.
 */
export function fits(state: MazeState, card: Card, gap: number): boolean {
  if (gap < 0 || gap >= CELLS || state.cells[gap] !== null) {
    return false;
  }
  if (gap === 0 && card.rank === 1) {
    return true;
  }
  const left = state.cells[wrap(gap - 1)];
  const right = state.cells[wrap(gap + 1)];
  if (left && follows(left, card)) {
    return true;
  }
  if (right && nextInSuit(card, right)) {
    return true;
  }
  return false;
}

export function pileOf(state: MazeState, ref: PileRef): Pile {
  if (ref.kind !== 'tableau') {
    return [];
  }
  const card = state.cells[ref.index];
  if (!card) {
    return [];
  }
  return [card];
}

export function canPickUp(state: MazeState, ref: PileRef, index: number): boolean {
  if (ref.kind !== 'tableau' || index !== 0) {
    return false;
  }
  return !!state.cells[ref.index];
}

/** Moves a card into an empty cell where it fits. */
export function move(state: MazeState, from: PileRef, index: number, to: PileRef): MazeState | null {
  if (to.kind !== 'tableau' || !canPickUp(state, from, index)) {
    return null;
  }
  const card = state.cells[from.index];
  if (!card || !fits(state, card, to.index)) {
    return null;
  }
  let cells = replaceAt(state.cells, to.index, card);
  cells = replaceAt(cells, from.index, null);
  return { ...state, cells };
}

function tapCard(state: MazeState, position: number): MazeState | null {
  const card = state.cells[position];
  if (!card) {
    return null;
  }
  let best = -1;
  let bestScore = 0;
  let bestDistance = CELLS;
  for (let gap = 0; gap < CELLS; gap++) {
    if (!fits(state, card, gap)) {
      continue;
    }
    let score = 0;
    const left = state.cells[wrap(gap - 1)];
    const right = state.cells[wrap(gap + 1)];
    if (left && follows(left, card)) {
      score++;
    }
    if (right && follows(card, right)) {
      score++;
    }
    if (gap === 0 && card.rank === 1) {
      score++; // The top left is a good home for an Ace: the layout can start there.
    }
    const distance = (gap - position + CELLS) % CELLS;
    if (score > bestScore || (score === bestScore && distance < bestDistance)) {
      best = gap;
      bestScore = score;
      bestDistance = distance;
    }
  }
  if (best < 0) {
    return null;
  }
  return move(state, { kind: 'tableau', index: position }, 0, { kind: 'tableau', index: best });
}

/**
 * Tap. A card goes to the space where it fits best. Tapping a space does nothing: finding the card
 * that belongs there is the game.
 */
export function tap(state: MazeState, ref: PileRef, _index: number): MazeState | null {
  if (ref.kind !== 'tableau' || ref.index < 0 || ref.index >= CELLS) {
    return null;
  }
  return tapCard(state, ref.index);
}

/** Maze has no automatic finish. */
export function settle(_state: MazeState): MazeState | null {
  return null;
}

/** Every card's next card, skipping spaces and wrapping round, follows it. */
export function isWon(state: MazeState): boolean {
  const positions: number[] = [];
  for (let i = 0; i < CELLS; i++) {
    if (state.cells[i]) {
      positions.push(i);
    }
  }
  if (positions.length === 0) {
    return false;
  }
  for (let k = 0; k < positions.length; k++) {
    const a = state.cells[positions[k]] as Card;
    const b = state.cells[positions[(k + 1) % positions.length]] as Card;
    if (!follows(a, b)) {
      return false;
    }
  }
  return true;
}

/** Every card in the game, for checks such as "no card lost or duplicated". */
export function allCards(state: MazeState): Card[] {
  return state.cells.filter((cell): cell is Card => cell !== null);
}
