// Sheepdog, the line-growing game: the dog runs on, one square a step, and every sheep it reaches joins
// the line behind it. The game ends when the dog runs into its own line (or the fence). Pure and
// immutable; the app owns the clock and calls `step` and `turn`.

import { mulberry32 } from './cards';

export type SheepdogLevel = 'easy' | 'medium' | 'hard';
export const LEVELS: readonly SheepdogLevel[] = ['easy', 'medium', 'hard'];

export type Dir = 'up' | 'down' | 'left' | 'right';
export const DIRS: readonly Dir[] = ['up', 'down', 'left', 'right'];

export const SIZE = 15;
export const SQUARES = SIZE * SIZE;

/** Where the dog starts: row 7, column 5, facing right. */
const START = 7 * SIZE + 5;

export interface SheepdogState {
  readonly game: 'sheepdog';
  readonly seed: number;
  readonly level: SheepdogLevel;
  /** The way the dog is running now. */
  readonly dir: Dir;
  /** The dog first, then the sheep that follow it, as square numbers (row * 15 + col). */
  readonly line: readonly number[];
  /** The loose sheep, as a square number; -1 only when the field is full. */
  readonly sheep: number;
  /** Sheep gathered so far (the score). */
  readonly gathered: number;
  /** Steps taken so far. */
  readonly steps: number;
  readonly over: boolean;
}

/** Milliseconds a step at the start, and the quickest it ever gets, for each level. */
const BASE_MS: Readonly<Record<SheepdogLevel, number>> = { easy: 280, medium: 190, hard: 130 };
const FLOOR_MS: Readonly<Record<SheepdogLevel, number>> = { easy: 180, medium: 120, hard: 85 };

/** Milliseconds between steps: about 4 % quicker for every 5 sheep gathered, down to a floor for the level. */
export function stepMs(state: SheepdogState): number {
  const wanted = Math.round(BASE_MS[state.level] * Math.pow(0.96, Math.floor(state.gathered / 5)));
  return Math.max(FLOOR_MS[state.level], wanted);
}

export function isWon(_state: SheepdogState): boolean {
  return false;
}

/** The square one step from `square` in `dir`; wraps round the field when `wrap`, otherwise -1 off the edge. */
export function neighbour(square: number, dir: Dir, wrap: boolean): number {
  let row = Math.floor(square / SIZE);
  let col = square % SIZE;
  if (dir === 'up') {
    row -= 1;
  } else if (dir === 'down') {
    row += 1;
  } else if (dir === 'left') {
    col -= 1;
  } else {
    col += 1;
  }
  if (wrap) {
    row = (row + SIZE) % SIZE;
    col = (col + SIZE) % SIZE;
  } else if (row < 0 || row >= SIZE || col < 0 || col >= SIZE) {
    return -1;
  }
  return row * SIZE + col;
}

/** One of `candidates`, chosen from the seed and how many sheep have been gathered; -1 when there are none. */
function pick(seed: number, gathered: number, candidates: readonly number[]): number {
  if (candidates.length === 0) {
    return -1;
  }
  const mixed = (seed ^ Math.imul(gathered + 1, 0x9e3779b1)) >>> 0;
  return candidates[Math.floor(mulberry32(mixed)() * candidates.length)];
}

/** The square of the next loose sheep: a random empty square, the same every time for the same seed and count. */
export function placeSheep(seed: number, gathered: number, line: readonly number[]): number {
  const taken = new Set(line);
  const empty: number[] = [];
  for (let square = 0; square < SQUARES; square++) {
    if (!taken.has(square)) {
      empty.push(square);
    }
  }
  return pick(seed, gathered, empty);
}

/** A new game: the dog alone near the middle facing right, and a sheep a few squares away and not in line with it. */
export function newSheepdog(seed: number, level: SheepdogLevel): SheepdogState {
  const dogRow = Math.floor(START / SIZE);
  const dogCol = START % SIZE;
  const candidates: number[] = [];
  for (let square = 0; square < SQUARES; square++) {
    const row = Math.floor(square / SIZE);
    const col = square % SIZE;
    const away = Math.abs(row - dogRow) + Math.abs(col - dogCol);
    if (row !== dogRow && col !== dogCol && away >= 4 && away <= 9) {
      candidates.push(square);
    }
  }
  return {
    game: 'sheepdog',
    seed,
    level,
    dir: 'right',
    line: [START],
    sheep: pick(seed, 0, candidates),
    gathered: 0,
    steps: 0,
    over: false,
  };
}

/**
 * Points the dog another way. Null when the game is over, when it already runs that way, or when it would
 * turn straight back onto the first sheep in the line.
 */
export function turn(state: SheepdogState, dir: Dir): SheepdogState | null {
  if (state.over || dir === state.dir) {
    return null;
  }
  if (state.line.length > 1 && neighbour(state.line[0], dir, state.level === 'easy') === state.line[1]) {
    return null;
  }
  return { ...state, dir };
}

/** The dog runs one square. A sheep there joins the line and a new one appears; the line or fence there ends the game. */
export function step(state: SheepdogState): SheepdogState {
  if (state.over) {
    return state;
  }
  const to = neighbour(state.line[0], state.dir, state.level === 'easy');
  if (to < 0) {
    return { ...state, over: true };
  }
  const eats = to === state.sheep;
  // When nothing is eaten the last sheep moves on, so its square is free.
  let kept = state.line;
  if (!eats) {
    kept = state.line.slice(0, -1);
  }
  if (kept.includes(to)) {
    return { ...state, over: true };
  }
  const line = [to, ...kept];
  if (!eats) {
    return { ...state, line, steps: state.steps + 1 };
  }
  const gathered = state.gathered + 1;
  const sheep = placeSheep(state.seed, gathered, line);
  return { ...state, line, sheep, gathered, steps: state.steps + 1, over: sheep < 0 };
}

const DIR_CODE: Readonly<Record<Dir, string>> = { up: 'u', down: 'd', left: 'l', right: 'r' };

/** The save, without `g` and `seed` (the codec adds those). */
export function encodeSheepdog(state: SheepdogState): Record<string, unknown> {
  let over = 0;
  if (state.over) {
    over = 1;
  }
  return {
    v: state.level,
    d: DIR_CODE[state.dir],
    l: state.line.join(','),
    s: state.sheep,
    n: state.gathered,
    t: state.steps,
    o: over,
  };
}

function wholeNumber(value: unknown, what: string): number {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < 0 || value > 10000000) {
    throw new Error(`Saved Sheepdog game has a bad ${what}`);
  }
  return value;
}

/** Rebuilds a game from its save. Throws if anything in it is damaged or doesn't fit together. */
export function decodeSheepdog(raw: Record<string, unknown>, seed: number): SheepdogState {
  const level = raw.v as SheepdogLevel;
  if (!LEVELS.includes(level)) {
    throw new Error('Saved Sheepdog game has an unknown level');
  }
  const dir = DIRS.find((d) => DIR_CODE[d] === raw.d);
  if (!dir) {
    throw new Error('Saved Sheepdog game has a bad direction');
  }
  if (typeof raw.l !== 'string' || !/^\d+(,\d+)*$/.test(raw.l)) {
    throw new Error('Saved Sheepdog game has a bad line');
  }
  const line = raw.l.split(',').map(Number);
  const gathered = wholeNumber(raw.n, 'count of sheep');
  const steps = wholeNumber(raw.t, 'count of steps');
  if (raw.o !== 0 && raw.o !== 1) {
    throw new Error('Saved Sheepdog game has a bad game-over mark');
  }
  const over = raw.o === 1;
  if (line.length !== gathered + 1 || line.length > SQUARES) {
    throw new Error('Saved Sheepdog game has a line that does not match the sheep gathered');
  }
  if (new Set(line).size !== line.length || line.some((square) => square >= SQUARES)) {
    throw new Error('Saved Sheepdog game has a line off the field or doubled up');
  }
  const wrap = level === 'easy';
  for (let i = 1; i < line.length; i++) {
    const joined = DIRS.some((d) => neighbour(line[i - 1], d, wrap) === line[i]);
    if (!joined) {
      throw new Error('Saved Sheepdog game has a broken line');
    }
  }
  const sheep = raw.s;
  if (typeof sheep !== 'number' || !Number.isInteger(sheep) || sheep < -1 || sheep >= SQUARES) {
    throw new Error('Saved Sheepdog game has a bad sheep');
  }
  if (sheep === -1 && !over) {
    throw new Error('Saved Sheepdog game has no sheep');
  }
  if (sheep >= 0 && line.includes(sheep)) {
    throw new Error('Saved Sheepdog game has a sheep inside the line');
  }
  if (steps < gathered) {
    throw new Error('Saved Sheepdog game has fewer steps than sheep');
  }
  return { game: 'sheepdog', seed, level, dir, line, sheep, gathered, steps, over };
}
