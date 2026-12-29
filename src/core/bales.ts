// Hay Bales, the falling-block game: shapes of two, three or five squares fall into the loft, a full row is cleared.
// The shapes, the size of the loft and the scoring are its own on purpose, so that it is not a copy of Tetris: no
// shapes of four squares, no 10-wide loft, and nothing marking where a shape will land. Please keep it that way.
// Pure and immutable; the app owns the timing (falling, lock delay, animations) and calls these.

import { mulberry32, shuffle } from './cards';

export type BalesLevel = 'easy' | 'medium' | 'hard';
export const LEVELS: readonly BalesLevel[] = ['easy', 'medium', 'hard'];

export const COLS = 9;
export const ROWS = 15;
export const KINDS = 6;

/** The box size of each kind. */
export const BOX: readonly number[] = [3, 2, 2, 3, 3, 3];

/** The squares of each kind as [row, col] in its box, turn 0. */
const BASE: readonly (readonly (readonly [number, number])[])[] = [
  // Three in a row, a pair, and a small corner.
  [[1, 0], [1, 1], [1, 2]],
  [[0, 0], [0, 1]],
  [[0, 0], [1, 0], [1, 1]],
  // Five: a square with one more beside it, a trough, and a big corner.
  [[0, 0], [0, 1], [1, 0], [1, 1], [1, 2]],
  [[0, 0], [0, 2], [1, 0], [1, 1], [1, 2]],
  [[0, 0], [1, 0], [2, 0], [2, 1], [2, 2]],
];

function sortSquares(squares: readonly (readonly [number, number])[]): (readonly [number, number])[] {
  return squares.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]);
}

function buildShapes(): (readonly (readonly (readonly [number, number])[])[])[] {
  const shapes: (readonly (readonly (readonly [number, number])[])[])[] = [];
  for (let kind = 0; kind < KINDS; kind++) {
    const n = BOX[kind];
    const turns: (readonly (readonly [number, number])[])[] = [];
    let squares: readonly (readonly [number, number])[] = BASE[kind];
    for (let turn = 0; turn < 4; turn++) {
      turns.push(sortSquares(squares));
      // A quarter turn clockwise inside the box.
      squares = squares.map(([r, c]): readonly [number, number] => [c, n - 1 - r]);
    }
    shapes.push(turns);
  }
  return shapes;
}

/** SHAPES[kind][turn]: the [row, col] squares of a shape inside its box, for turns 0 to 3 (each a quarter turn clockwise). */
export const SHAPES: readonly (readonly (readonly (readonly [number, number])[])[])[] = buildShapes();

export interface Piece {
  readonly kind: number;
  readonly turn: number;
  /** The top left of its box on the board; may be above the top (negative). */
  readonly row: number;
  readonly col: number;
}

export interface BalesState {
  readonly game: 'bales';
  readonly seed: number;
  readonly level: BalesLevel;
  /** ROWS × COLS characters, row by row from the top: '.' empty, or the kind '0' to '5' of the bale there. */
  readonly board: string;
  /** The falling shape; null only once the game is over. */
  readonly piece: Piece | null;
  /** Which shape in the seeded sequence is falling (0 for the first). */
  readonly count: number;
  /** Rows cleared so far. */
  readonly rows: number;
  readonly score: number;
  readonly over: boolean;
}

const EMPTY_BOARD = '.'.repeat(ROWS * COLS);

/** Points for 0 to 3 rows cleared at once, before the stage multiplier. */
const POINTS: readonly number[] = [0, 10, 40, 90];

const BASE_SPEED: Readonly<Record<BalesLevel, number>> = { easy: 900, medium: 650, hard: 420 };
const FASTEST: Readonly<Record<BalesLevel, number>> = { easy: 250, medium: 150, hard: 100 };

/** The kind of the nth shape: shapes come in shuffled bags of all six, so none is missing for long. */
export function kindOf(seed: number, n: number): number {
  const bag = Math.floor(n / KINDS);
  const mixed = (seed ^ Math.imul(bag + 1, 0x9e3779b1)) >>> 0;
  const order = shuffle(Array.from({ length: KINDS }, (_, kind) => kind), mulberry32(mixed));
  return order[n % KINDS];
}

/** A shape just appearing: turn 0, centred, with its topmost square on row 0. */
function appearing(kind: number): Piece {
  let top = BOX[kind];
  for (const [row] of SHAPES[kind][0]) {
    if (row < top) {
      top = row;
    }
  }
  return { kind, turn: 0, row: 0 - top, col: Math.floor((COLS - BOX[kind]) / 2) };
}

/** A new game: an empty loft and the first shape just appearing at the top. */
export function newBales(seed: number, level: BalesLevel): BalesState {
  return {
    game: 'bales',
    seed,
    level,
    board: EMPTY_BOARD,
    piece: appearing(kindOf(seed, 0)),
    count: 0,
    rows: 0,
    score: 0,
    over: false,
  };
}

/** The kind of shape that comes after the falling one. */
export function nextKind(state: BalesState): number {
  return kindOf(state.seed, state.count + 1);
}

/** The [row, col] squares the piece covers on the board (rows may be negative). */
export function pieceSquares(piece: Piece): [number, number][] {
  return SHAPES[piece.kind][piece.turn].map(([r, c]): [number, number] => [piece.row + r, piece.col + c]);
}

/** True when every square of `piece` is inside the walls and floor, on an empty square or above the top. */
export function fits(board: string, piece: Piece): boolean {
  for (const [row, col] of pieceSquares(piece)) {
    if (col < 0 || col >= COLS || row >= ROWS) {
      return false;
    }
    if (row >= 0 && board[row * COLS + col] !== '.') {
      return false;
    }
  }
  return true;
}

/** Moves the falling shape one square left (-1) or right (1). Null when blocked, or no piece. */
export function shift(state: BalesState, dCol: -1 | 1): BalesState | null {
  if (!state.piece) {
    return null;
  }
  const moved = { ...state.piece, col: state.piece.col + dCol };
  if (!fits(state.board, moved)) {
    return null;
  }
  return { ...state, piece: moved };
}

/**
 * Turns the falling shape a quarter clockwise. If it doesn't fit, tries nudging it sideways by -1, +1, -2, +2 columns,
 * then the same five (0, -1, +1, -2, +2) one row higher. Null if none fit.
 */
export function turn(state: BalesState): BalesState | null {
  if (!state.piece) {
    return null;
  }
  const turned = { ...state.piece, turn: (state.piece.turn + 1) % 4 };
  const nudges = [0, -1, 1, -2, 2];
  for (const dRow of [0, -1]) {
    for (const dCol of nudges) {
      const candidate = { ...turned, row: turned.row + dRow, col: turned.col + dCol };
      if (fits(state.board, candidate)) {
        return { ...state, piece: candidate };
      }
    }
  }
  return null;
}

/** Moves the falling shape down one row. Null when it is resting on something or the floor. */
export function fall(state: BalesState): BalesState | null {
  if (!state.piece) {
    return null;
  }
  const moved = { ...state.piece, row: state.piece.row + 1 };
  if (!fits(state.board, moved)) {
    return null;
  }
  return { ...state, piece: moved };
}

/** The row (`piece.row`) the falling shape would come to rest at if dropped straight down. */
export function landingRow(state: BalesState): number {
  if (!state.piece) {
    return 0;
  }
  let piece = state.piece;
  for (;;) {
    const lower = { ...piece, row: piece.row + 1 };
    if (!fits(state.board, lower)) {
      return piece.row;
    }
    piece = lower;
  }
}

/** Drops the falling shape straight down to where it would rest (does not place it). */
export function drop(state: BalesState): BalesState {
  if (!state.piece) {
    return state;
  }
  return { ...state, piece: { ...state.piece, row: landingRow(state) } };
}

/** Puts the falling shape into the loft where it is: piece becomes null. If any of its squares is above the top, the game is over. */
export function place(state: BalesState): BalesState {
  if (!state.piece) {
    return state;
  }
  const cells = state.board.split('');
  let over = false;
  for (const [row, col] of pieceSquares(state.piece)) {
    if (row < 0) {
      over = true;
    } else {
      cells[row * COLS + col] = String(state.piece.kind);
    }
  }
  return { ...state, board: cells.join(''), piece: null, over };
}

/** The rows (top to bottom, ascending) with no gap. */
export function fullRows(state: BalesState): number[] {
  const full: number[] = [];
  for (let row = 0; row < ROWS; row++) {
    if (!state.board.slice(row * COLS, (row + 1) * COLS).includes('.')) {
      full.push(row);
    }
  }
  return full;
}

/** Takes away the full rows, moves everything above them down, and scores them: [0, 10, 40, 90][rows taken] × stage. */
export function clearRows(state: BalesState): BalesState {
  const full = fullRows(state);
  if (full.length === 0) {
    return state;
  }
  const kept: string[] = [];
  for (let row = 0; row < ROWS; row++) {
    if (!full.includes(row)) {
      kept.push(state.board.slice(row * COLS, (row + 1) * COLS));
    }
  }
  const board = '.'.repeat(full.length * COLS) + kept.join('');
  return {
    ...state,
    board,
    rows: state.rows + full.length,
    score: state.score + POINTS[full.length] * stage(state),
  };
}

/**
 * The next shape appears at the top: count + 1, turn 0, centred, topmost square on row 0.
 * If it doesn't fit, the game is over (piece null). Does nothing if already over.
 */
export function spawn(state: BalesState): BalesState {
  if (state.over) {
    return state;
  }
  const count = state.count + 1;
  const piece = appearing(kindOf(state.seed, count));
  if (!fits(state.board, piece)) {
    return { ...state, count, piece: null, over: true };
  }
  return { ...state, count, piece };
}

/** place, then clearRows, then spawn (unless placing ended the game). */
export function land(state: BalesState): BalesState {
  const placed = place(state);
  if (placed.over) {
    return placed;
  }
  return spawn(clearRows(placed));
}

/** 1 to start, one more for every 10 rows cleared. */
export function stage(state: BalesState): number {
  return Math.floor(state.rows / 10) + 1;
}

/** Milliseconds between one-row falls, quicker every stage down to a floor for the level. */
export function speed(state: BalesState): number {
  const wanted = Math.round(BASE_SPEED[state.level] * Math.pow(0.85, stage(state) - 1));
  return Math.max(FASTEST[state.level], wanted);
}

/** The save, without `g` and `seed` (the codec adds those). */
export function encodeBales(state: BalesState): Record<string, unknown> {
  let piece = '';
  if (state.piece) {
    piece = `${state.piece.kind},${state.piece.turn},${state.piece.row},${state.piece.col}`;
  }
  let over = 0;
  if (state.over) {
    over = 1;
  }
  return { v: state.level, b: state.board, p: piece, n: state.count, r: state.rows, s: state.score, o: over };
}

function wholeNumber(value: unknown, what: string): number {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < 0 || value > 10000000) {
    throw new Error(`Saved Hay Bales game has a bad ${what}`);
  }
  return value;
}

/** Rebuilds a game from its save. Throws if anything in it is damaged or doesn't fit together. */
export function decodeBales(raw: Record<string, unknown>, seed: number): BalesState {
  const level = raw.v as BalesLevel;
  if (!LEVELS.includes(level)) {
    throw new Error('Saved Hay Bales game has an unknown level');
  }
  const board = raw.b;
  if (typeof board !== 'string' || board.length !== ROWS * COLS || !/^[.0-5]+$/.test(board)) {
    throw new Error('Saved Hay Bales game has a bad loft');
  }
  const count = wholeNumber(raw.n, 'count of shapes');
  const rows = wholeNumber(raw.r, 'count of rows');
  const score = wholeNumber(raw.s, 'score');
  if (raw.o !== 0 && raw.o !== 1) {
    throw new Error('Saved Hay Bales game has a bad game-over mark');
  }
  const over = raw.o === 1;

  const pieceText = raw.p;
  if (typeof pieceText !== 'string' || !/^(\d,\d,-?\d+,-?\d+)?$/.test(pieceText)) {
    throw new Error('Saved Hay Bales game has a bad shape');
  }
  let piece: Piece | null = null;
  if (pieceText !== '') {
    const [kind, turnNumber, row, col] = pieceText.split(',').map(Number);
    if (kind >= KINDS || turnNumber > 3 || row < -4 || row >= ROWS || col < -4 || col >= COLS) {
      throw new Error('Saved Hay Bales game has a shape out of range');
    }
    piece = { kind, turn: turnNumber, row, col };
    if (!fits(board, piece)) {
      throw new Error('Saved Hay Bales game has a shape that does not fit');
    }
  }
  if (over && piece) {
    throw new Error('Saved Hay Bales game is over but still has a shape');
  }
  if (!over && !piece) {
    throw new Error('Saved Hay Bales game has no shape');
  }
  return { game: 'bales', seed, level, board, piece, count, rows, score, over };
}
