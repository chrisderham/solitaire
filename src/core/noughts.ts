// Noughts and Crosses against the computer: a 3 x 3 grid. She plays crosses and always goes first; the
// computer plays noughts. Three in a row across, down or slanting wins; a full grid with no line is a draw.
// The computer's reply is `settle`.

import { mulberry32 } from './cards';

export type NoughtsLevel = 'easy' | 'medium' | 'hard';
export const LEVELS: readonly NoughtsLevel[] = ['easy', 'medium', 'hard'];

export const SIDE = 3;
export const CELLS = SIDE * SIDE;

/** One character per square: empty, her cross, or the computer's nought. A square is row * SIDE + column, row 0 on top. */
export const EMPTY = '.';
export const PLAYER = 'p';
export const COMPUTER = 'c';

export type NoughtsTurn = 'player' | 'computer';

export interface NoughtsState {
  readonly game: 'noughts';
  readonly seed: number;
  readonly level: NoughtsLevel;
  /** CELLS characters of EMPTY, PLAYER and COMPUTER. */
  readonly board: string;
  readonly turn: NoughtsTurn;
  /** The square of the most recent mark, or -1 before the first one. */
  readonly last: number;
}

export function newNoughts(seed: number, level: NoughtsLevel = LEVELS[0]): NoughtsState {
  return {
    game: 'noughts',
    seed,
    level,
    board: EMPTY.repeat(CELLS),
    turn: 'player',
    last: -1,
  };
}

// ---------------------------------------------------------------------------------------------
// The lines of three

const LINES: readonly (readonly number[])[] = [
  [0, 1, 2],
  [3, 4, 5],
  [6, 7, 8],
  [0, 3, 6],
  [1, 4, 7],
  [2, 5, 8],
  [0, 4, 8],
  [2, 4, 6],
];

/** The three squares of the first line one side holds, or null. */
function lineOf(board: string): number[] | null {
  for (const line of LINES) {
    const first = board[line[0]];
    if (first !== EMPTY && board[line[1]] === first && board[line[2]] === first) {
      return [...line];
    }
  }
  return null;
}

/** The three squares that won the game, or null while nobody has a line. */
export function winningLine(state: NoughtsState): number[] | null {
  return lineOf(state.board);
}

function winner(board: string): string | null {
  const line = lineOf(board);
  if (!line) {
    return null;
  }
  return board[line[0]];
}

export function movesMade(state: NoughtsState): number {
  let count = 0;
  for (const ch of state.board) {
    if (ch !== EMPTY) {
      count++;
    }
  }
  return count;
}

/** She won: the game is over and the three are hers. */
export function isWon(state: NoughtsState): boolean {
  return winner(state.board) === PLAYER;
}

/** The computer won. */
export function isLost(state: NoughtsState): boolean {
  return winner(state.board) === COMPUTER;
}

/** Every square is full and nobody has a line. */
export function isDraw(state: NoughtsState): boolean {
  return !state.board.includes(EMPTY) && winner(state.board) === null;
}

/** The game is over and she did not win: shows the banner beside Undo. */
export function deadEnd(state: NoughtsState): boolean {
  return isLost(state) || isDraw(state);
}

function isOver(state: NoughtsState): boolean {
  return winner(state.board) !== null || !state.board.includes(EMPTY);
}

function mark(board: string, cell: number, who: string): string {
  return board.slice(0, cell) + who + board.slice(cell + 1);
}

function put(state: NoughtsState, cell: number, who: string, next: NoughtsTurn): NoughtsState {
  return { ...state, board: mark(state.board, cell, who), turn: next, last: cell };
}

/** Her move: a cross on `cell`, or null when it is not her turn, the game is over or the square is taken. */
export function place(state: NoughtsState, cell: number): NoughtsState | null {
  if (state.turn !== 'player' || isOver(state)) {
    return null;
  }
  if (!Number.isInteger(cell) || cell < 0 || cell >= CELLS || state.board[cell] !== EMPTY) {
    return null;
  }
  return put(state, cell, PLAYER, 'computer');
}

// ---------------------------------------------------------------------------------------------
// The computer

/** Centre first, then the corners, then the edges. */
const CENTRE: readonly number[] = [4];
const CORNERS: readonly number[] = [0, 2, 6, 8];
const EDGES: readonly number[] = [1, 3, 5, 7];

function emptySquares(board: string): number[] {
  const open: number[] = [];
  for (let i = 0; i < CELLS; i++) {
    if (board[i] === EMPTY) {
      open.push(i);
    }
  }
  return open;
}

/** The squares where `who` would complete a line. */
function completing(board: string, who: string): number[] {
  const found: number[] = [];
  for (const cell of emptySquares(board)) {
    if (winner(mark(board, cell, who)) === who) {
      found.push(cell);
    }
  }
  return found;
}

function pick(cells: readonly number[], random: () => number): number {
  return cells[Math.floor(random() * cells.length)];
}

/**
 * How good the position is for the computer with `who` to move: 1 a win, -1 a loss, 0 a draw, scaled so that
 * quicker wins and slower losses score better. Searches the whole game, which is tiny.
 */
function value(board: string, who: string): number {
  const won = winner(board);
  const left = emptySquares(board);
  if (won === COMPUTER) {
    return 10 + left.length;
  }
  if (won === PLAYER) {
    return -10 - left.length;
  }
  if (left.length === 0) {
    return 0;
  }
  let best = who === COMPUTER ? -Infinity : Infinity;
  for (const cell of left) {
    const v = value(mark(board, cell, who), who === COMPUTER ? PLAYER : COMPUTER);
    if (who === COMPUTER) {
      best = Math.max(best, v);
    } else {
      best = Math.min(best, v);
    }
  }
  return best;
}

/** The squares that play the whole game best for the computer. */
function perfectSquares(board: string): number[] {
  let best = -Infinity;
  let found: number[] = [];
  for (const cell of emptySquares(board)) {
    const v = value(mark(board, cell, COMPUTER), PLAYER);
    if (v > best) {
      best = v;
      found = [cell];
    } else if (v === best) {
      found.push(cell);
    }
  }
  return found;
}

/** Which square the computer plays. Needs an empty square. */
function chooseSquare(state: NoughtsState): number {
  const random = mulberry32(state.seed + movesMade(state));
  const board = state.board;
  const open = emptySquares(board);

  if (state.level === 'hard') {
    return pick(perfectSquares(board), random);
  }

  const wins = completing(board, COMPUTER);
  if (wins.length > 0) {
    return wins[0];
  }
  const threats = completing(board, PLAYER);

  if (state.level === 'easy') {
    // Sees her two in a row only about half the time, and otherwise plays anywhere.
    const sees = random() < 0.5;
    if (threats.length > 0 && sees) {
      return threats[0];
    }
    return pick(open, random);
  }

  if (threats.length > 0) {
    return threats[0];
  }
  for (const group of [CENTRE, CORNERS, EDGES]) {
    const free = group.filter((cell) => board[cell] === EMPTY);
    if (free.length > 0) {
      return pick(free, random);
    }
  }
  return open[0];
}

/**
 * The state after the computer's next nought, or null when it is not the computer's turn or the game is over.
 * The same state always gets the same reply.
 */
export function settle(state: NoughtsState): NoughtsState | null {
  if (state.turn !== 'computer' || isOver(state)) {
    return null;
  }
  return put(state, chooseSquare(state), COMPUTER, 'player');
}

// ---------------------------------------------------------------------------------------------
// Saving

/** The save, without `g` and `seed` (the codec adds those). */
export function encodeNoughts(state: NoughtsState): Record<string, unknown> {
  let turn = 'p';
  if (state.turn === 'computer') {
    turn = 'c';
  }
  return { v: state.level, b: state.board, t: turn, l: state.last };
}

/** Rebuilds a game from its save. Throws if anything in it is damaged or doesn't fit together. */
export function decodeNoughts(raw: Record<string, unknown>, seed: number): NoughtsState {
  const level = raw.v as NoughtsLevel;
  if (!LEVELS.includes(level)) {
    throw new Error('Saved Noughts and Crosses game has an unknown level');
  }
  const board = raw.b;
  if (typeof board !== 'string' || board.length !== CELLS) {
    throw new Error('Saved Noughts and Crosses board has the wrong length');
  }
  let hers = 0;
  let theirs = 0;
  for (const ch of board) {
    if (ch === PLAYER) {
      hers++;
    } else if (ch === COMPUTER) {
      theirs++;
    } else if (ch !== EMPTY) {
      throw new Error('Saved Noughts and Crosses board has a bad square');
    }
  }
  let turn: NoughtsTurn;
  if (raw.t === 'p') {
    turn = 'player';
  } else if (raw.t === 'c') {
    turn = 'computer';
  } else {
    throw new Error('Saved Noughts and Crosses game has a bad turn');
  }
  // She goes first, so the counts say whose turn it is, unless the game is already over.
  const line = lineOf(board);
  if (line) {
    // The side that just moved made the line: she moved last when there is one more cross than noughts.
    const who = board[line[0]];
    if (who === PLAYER && hers !== theirs + 1) {
      throw new Error('Saved Noughts and Crosses board has an impossible win');
    }
    if (who === COMPUTER && hers !== theirs) {
      throw new Error('Saved Noughts and Crosses board has an impossible win');
    }
    // Two different lines for the two sides cannot both be there.
    const other = who === PLAYER ? COMPUTER : PLAYER;
    for (const l of LINES) {
      if (l.every((cell) => board[cell] === other)) {
        throw new Error('Saved Noughts and Crosses board has a line for both sides');
      }
    }
  }
  let expected = hers;
  if (turn === 'computer') {
    expected = hers - 1;
  }
  if (theirs !== expected) {
    throw new Error('Saved Noughts and Crosses marks do not fit whose turn it is');
  }
  const last = raw.l;
  if (typeof last !== 'number' || !Number.isInteger(last) || last < -1 || last >= CELLS) {
    throw new Error('Saved Noughts and Crosses game has a bad last mark');
  }
  if (hers + theirs === 0) {
    if (last !== -1) {
      throw new Error('Saved Noughts and Crosses game has a last mark on an empty grid');
    }
  } else if (last < 0 || board[last] === EMPTY) {
    throw new Error('Saved Noughts and Crosses last mark is not on the board');
  }
  return { game: 'noughts', seed, level, board, turn, last };
}
