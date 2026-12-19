// Four in a Row against the computer: a rack of 7 columns and 6 rows. Counters drop to the lowest empty
// space in a column. Four of one colour in a line wins; a full rack with no four is a draw. She plays
// first with the red counters; the computer plays cream. The computer's reply is `settle`.

import { mulberry32 } from './cards';

export type FourRowLevel = 'easy' | 'medium' | 'hard';
export const LEVELS: readonly FourRowLevel[] = ['easy', 'medium', 'hard'];

export const COLUMNS = 7;
export const ROWS = 6;
export const CELLS = COLUMNS * ROWS;

/** One character per space: empty, her counter, or the computer's. A space is row * COLUMNS + column, row 0 on top. */
export const EMPTY = '.';
export const PLAYER = 'p';
export const COMPUTER = 'c';

export type FourRowTurn = 'player' | 'computer';

export interface FourRowState {
  readonly game: 'fourrow';
  readonly seed: number;
  readonly level: FourRowLevel;
  /** CELLS characters of EMPTY, PLAYER and COMPUTER. */
  readonly board: string;
  readonly turn: FourRowTurn;
  /** The space of the most recent counter, or -1 before the first one. */
  readonly last: number;
}

export function newFourRow(seed: number, level: FourRowLevel = LEVELS[0]): FourRowState {
  return {
    game: 'fourrow',
    seed,
    level,
    board: EMPTY.repeat(CELLS),
    turn: 'player',
    last: -1,
  };
}

// ---------------------------------------------------------------------------------------------
// The lines of four

/** All 69 lines of four spaces: across, up-and-down and both diagonals. */
const LINES: readonly (readonly number[])[] = (() => {
  const lines: number[][] = [];
  const directions: readonly (readonly [number, number])[] = [
    [0, 1],
    [1, 0],
    [1, 1],
    [1, -1],
  ];
  for (let row = 0; row < ROWS; row++) {
    for (let col = 0; col < COLUMNS; col++) {
      for (const [dr, dc] of directions) {
        const endRow = row + 3 * dr;
        const endCol = col + 3 * dc;
        if (endRow < 0 || endRow >= ROWS || endCol < 0 || endCol >= COLUMNS) {
          continue;
        }
        const line: number[] = [];
        for (let k = 0; k < 4; k++) {
          line.push((row + k * dr) * COLUMNS + (col + k * dc));
        }
        lines.push(line);
      }
    }
  }
  return lines;
})();

/** For each space, the lines of four that pass through it. */
const LINES_THROUGH: readonly (readonly (readonly number[])[])[] = (() => {
  const through: number[][][] = Array.from({ length: CELLS }, () => []);
  for (const line of LINES) {
    for (const cell of line) {
      through[cell].push([...line]);
    }
  }
  return through;
})();

/** The four spaces of the first line a colour holds, or null. */
function lineOf(board: string): number[] | null {
  for (const line of LINES) {
    const first = board[line[0]];
    if (first === EMPTY) {
      continue;
    }
    if (board[line[1]] === first && board[line[2]] === first && board[line[3]] === first) {
      return [...line];
    }
  }
  return null;
}

/** The four spaces that won the game, or null while nobody has four. */
export function winningLine(state: FourRowState): number[] | null {
  return lineOf(state.board);
}

function winner(state: FourRowState): string | null {
  const line = lineOf(state.board);
  if (!line) {
    return null;
  }
  return state.board[line[0]];
}

export function movesMade(state: FourRowState): number {
  let count = 0;
  for (const ch of state.board) {
    if (ch !== EMPTY) {
      count++;
    }
  }
  return count;
}

/** She won: the game is over and the four are hers. */
export function isWon(state: FourRowState): boolean {
  return winner(state) === PLAYER;
}

/** The computer won. */
export function isLost(state: FourRowState): boolean {
  return winner(state) === COMPUTER;
}

/** Every space is full and nobody has four. */
export function isDraw(state: FourRowState): boolean {
  return !state.board.includes(EMPTY) && winner(state) === null;
}

/** The game is over and she did not win: shows the banner beside Undo. */
export function deadEnd(state: FourRowState): boolean {
  return isLost(state) || isDraw(state);
}

function isOver(state: FourRowState): boolean {
  return winner(state) !== null || !state.board.includes(EMPTY);
}

/** The space a counter dropped into `column` would land on, or -1 when the column is full or not there. */
export function landing(state: FourRowState, column: number): number {
  if (!Number.isInteger(column) || column < 0 || column >= COLUMNS) {
    return -1;
  }
  for (let row = ROWS - 1; row >= 0; row--) {
    const cell = row * COLUMNS + column;
    if (state.board[cell] === EMPTY) {
      return cell;
    }
  }
  return -1;
}

function put(state: FourRowState, cell: number, who: string, next: FourRowTurn): FourRowState {
  const board = state.board.slice(0, cell) + who + state.board.slice(cell + 1);
  return { ...state, board, turn: next, last: cell };
}

/** Her move: a red counter dropped into `column`, or null when it is not her turn, the game is over or the column is full. */
export function drop(state: FourRowState, column: number): FourRowState | null {
  if (state.turn !== 'player' || isOver(state)) {
    return null;
  }
  const cell = landing(state, column);
  if (cell < 0) {
    return null;
  }
  return put(state, cell, PLAYER, 'computer');
}

// ---------------------------------------------------------------------------------------------
// The computer

const WIN = 100000;
const INFINITY = 1e9;
/** The middle column first: it makes the most lines, and it makes the search prune well. */
const ORDER: readonly number[] = [3, 2, 4, 1, 5, 0, 6];
/** How likely each column is to be picked at random on easy: the middle is favoured. */
const EASY_WEIGHTS: readonly number[] = [1, 2, 3, 4, 3, 2, 1];

const DEPTH: Readonly<Record<FourRowLevel, number>> = { easy: 0, medium: 4, hard: 7 };

/** A search position: 0 empty, 1 the computer, 2 her; heights count the counters in each column. */
interface Position {
  readonly b: Uint8Array;
  readonly h: Int8Array;
  n: number;
}

function positionOf(board: string): Position {
  const b = new Uint8Array(CELLS);
  const h = new Int8Array(COLUMNS);
  let n = 0;
  for (let i = 0; i < CELLS; i++) {
    const ch = board[i];
    if (ch === COMPUTER) {
      b[i] = 1;
    } else if (ch === PLAYER) {
      b[i] = 2;
    }
    if (ch !== EMPTY) {
      n++;
      h[i % COLUMNS]++;
    }
  }
  return { b, h, n };
}

function cellAt(h: Int8Array, col: number): number {
  return (ROWS - 1 - h[col]) * COLUMNS + col;
}

function makesFour(b: Uint8Array, cell: number, who: number): boolean {
  for (const line of LINES_THROUGH[cell]) {
    if (b[line[0]] === who && b[line[1]] === who && b[line[2]] === who && b[line[3]] === who) {
      return true;
    }
  }
  return false;
}

/** How good the position is for `side`: threes and twos in lines nobody has blocked, and the centre column. */
function evaluate(b: Uint8Array, side: number): number {
  const other = 3 - side;
  let score = 0;
  for (const line of LINES) {
    let mine = 0;
    let theirs = 0;
    for (let k = 0; k < 4; k++) {
      const v = b[line[k]];
      if (v === side) {
        mine++;
      } else if (v === other) {
        theirs++;
      }
    }
    if (mine > 0 && theirs > 0) {
      continue;
    }
    if (mine === 3) {
      score += 5;
    } else if (mine === 2) {
      score += 2;
    } else if (theirs === 3) {
      score -= 5;
    } else if (theirs === 2) {
      score -= 2;
    }
  }
  for (let row = 0; row < ROWS; row++) {
    const v = b[row * COLUMNS + 3];
    if (v === side) {
      score += 3;
    } else if (v === other) {
      score -= 3;
    }
  }
  return score;
}

/** Negamax with alpha-beta: the value of the position for `side` to move. Quicker wins and slower losses score better. */
function negamax(p: Position, depth: number, alpha: number, beta: number, side: number): number {
  let best = -INFINITY;
  for (const col of ORDER) {
    if (p.h[col] >= ROWS) {
      continue;
    }
    const cell = cellAt(p.h, col);
    p.b[cell] = side;
    p.h[col]++;
    p.n++;
    let value: number;
    if (makesFour(p.b, cell, side)) {
      value = WIN - p.n;
    } else if (p.n === CELLS) {
      value = 0;
    } else if (depth <= 1) {
      value = evaluate(p.b, side);
    } else {
      value = -negamax(p, depth - 1, -beta, -alpha, 3 - side);
    }
    p.n--;
    p.h[col]--;
    p.b[cell] = 0;
    if (value > best) {
      best = value;
    }
    if (value > alpha) {
      alpha = value;
    }
    if (alpha >= beta) {
      break;
    }
  }
  return best;
}

/** The columns that score best for the computer among `candidates`, searching `depth` counters ahead. */
function bestColumns(board: string, candidates: readonly number[], depth: number): number[] {
  const p = positionOf(board);
  let best = -INFINITY;
  let found: number[] = [];
  for (const col of ORDER) {
    if (!candidates.includes(col)) {
      continue;
    }
    const cell = cellAt(p.h, col);
    p.b[cell] = 1;
    p.h[col]++;
    p.n++;
    let value: number;
    if (makesFour(p.b, cell, 1)) {
      value = WIN - p.n;
    } else if (p.n === CELLS) {
      value = 0;
    } else if (depth <= 1) {
      value = evaluate(p.b, 1);
    } else {
      // Only scores that reach the best so far need to be exact, which keeps the search quick.
      value = -negamax(p, depth - 1, -INFINITY, -(best - 1), 2);
    }
    p.n--;
    p.h[col]--;
    p.b[cell] = 0;
    if (value > best) {
      best = value;
      found = [col];
    } else if (value === best) {
      found.push(col);
    }
  }
  return found;
}

function openColumns(state: FourRowState): number[] {
  const open: number[] = [];
  for (let col = 0; col < COLUMNS; col++) {
    if (landing(state, col) >= 0) {
      open.push(col);
    }
  }
  return open;
}

/** Whether `who` would make four by dropping into `column`. */
function wouldWin(state: FourRowState, column: number, who: string): boolean {
  const cell = landing(state, column);
  if (cell < 0) {
    return false;
  }
  const board = state.board.slice(0, cell) + who + state.board.slice(cell + 1);
  for (const line of LINES_THROUGH[cell]) {
    if (board[line[0]] === who && board[line[1]] === who && board[line[2]] === who && board[line[3]] === who) {
      return true;
    }
  }
  return false;
}

/** Whether a computer counter in `column` would let her win with the next counter dropped on top of it. */
function letsHerWin(state: FourRowState, column: number): boolean {
  const cell = landing(state, column);
  if (cell < 0 || cell < COLUMNS) {
    return false;
  }
  const after = put(state, cell, COMPUTER, 'player');
  return wouldWin(after, column, PLAYER);
}

function pick(columns: readonly number[], random: () => number): number {
  return columns[Math.floor(random() * columns.length)];
}

/** Which column the computer drops its counter into. Needs an open column. */
function chooseColumn(state: FourRowState): number {
  const random = mulberry32(state.seed + movesMade(state));
  const open = openColumns(state);

  for (const col of open) {
    if (wouldWin(state, col, COMPUTER)) {
      return col;
    }
  }
  const threats = open.filter((col) => wouldWin(state, col, PLAYER));

  if (state.level === 'easy') {
    // Sees her threat only about half the time, and never looks further ahead.
    const sees = random() < 0.5;
    if (threats.length > 0 && sees) {
      return threats[0];
    }
    let total = 0;
    for (const col of open) {
      total += EASY_WEIGHTS[col];
    }
    let roll = random() * total;
    for (const col of open) {
      roll -= EASY_WEIGHTS[col];
      if (roll < 0) {
        return col;
      }
    }
    return open[open.length - 1];
  }

  if (threats.length > 0) {
    return threats[0];
  }
  let candidates = open.filter((col) => !letsHerWin(state, col));
  if (candidates.length === 0) {
    candidates = open;
  }
  return pick(bestColumns(state.board, candidates, DEPTH[state.level]), random);
}

/**
 * The state after the computer's next counter, or null when it is not the computer's turn or the game is over.
 * The same state always gets the same reply.
 */
export function settle(state: FourRowState): FourRowState | null {
  if (state.turn !== 'computer' || isOver(state)) {
    return null;
  }
  const cell = landing(state, chooseColumn(state));
  if (cell < 0) {
    return null;
  }
  return put(state, cell, COMPUTER, 'player');
}

// ---------------------------------------------------------------------------------------------
// Saving

/** The save, without `g` and `seed` (the codec adds those). */
export function encodeFourRow(state: FourRowState): Record<string, unknown> {
  let turn = 'p';
  if (state.turn === 'computer') {
    turn = 'c';
  }
  return { v: state.level, b: state.board, t: turn, l: state.last };
}

/** Rebuilds a game from its save. Throws if anything in it is damaged or doesn't fit together. */
export function decodeFourRow(raw: Record<string, unknown>, seed: number): FourRowState {
  const level = raw.v as FourRowLevel;
  if (!LEVELS.includes(level)) {
    throw new Error('Saved Four in a Row game has an unknown level');
  }
  const board = raw.b;
  if (typeof board !== 'string' || board.length !== CELLS) {
    throw new Error('Saved Four in a Row board has the wrong length');
  }
  let hers = 0;
  let theirs = 0;
  for (const ch of board) {
    if (ch === PLAYER) {
      hers++;
    } else if (ch === COMPUTER) {
      theirs++;
    } else if (ch !== EMPTY) {
      throw new Error('Saved Four in a Row board has a bad space');
    }
  }
  // Counters fall: nothing may hang over an empty space.
  for (let i = 0; i < CELLS - COLUMNS; i++) {
    if (board[i] !== EMPTY && board[i + COLUMNS] === EMPTY) {
      throw new Error('Saved Four in a Row board has a floating counter');
    }
  }
  let turn: FourRowTurn;
  if (raw.t === 'p') {
    turn = 'player';
  } else if (raw.t === 'c') {
    turn = 'computer';
  } else {
    throw new Error('Saved Four in a Row game has a bad turn');
  }
  // She goes first, so the counts say whose turn it is.
  let expected = hers;
  if (turn === 'computer') {
    expected = hers - 1;
  }
  if (theirs !== expected) {
    throw new Error('Saved Four in a Row counters do not fit whose turn it is');
  }
  const last = raw.l;
  if (typeof last !== 'number' || !Number.isInteger(last) || last < -1 || last >= CELLS) {
    throw new Error('Saved Four in a Row game has a bad last counter');
  }
  if (hers + theirs === 0) {
    if (last !== -1) {
      throw new Error('Saved Four in a Row game has a last counter on an empty rack');
    }
  } else if (last < 0 || board[last] === EMPTY) {
    throw new Error('Saved Four in a Row last counter is not on the board');
  }
  const state: FourRowState = { game: 'fourrow', seed, level, board, turn, last };
  const holds = new Set<string>();
  for (const line of LINES) {
    const first = board[line[0]];
    if (first !== EMPTY && line.every((cell) => board[cell] === first)) {
      holds.add(first);
    }
  }
  if (holds.size > 1) {
    throw new Error('Saved Four in a Row board has four for both sides');
  }
  return state;
}
