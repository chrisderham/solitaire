// Mole Hunt: a field with moles hiding under some of its squares. Dig every square that has no mole
// to win. A dug square shows how many of the eight squares around it hide a mole. Everything here is
// pure: each action returns a new state, or null when it does nothing.

import { mulberry32, shuffle } from './cards';

export type MinesLevel = 'easy' | 'medium' | 'hard';
export const LEVELS: readonly MinesLevel[] = ['easy', 'medium', 'hard'];

/** Field sizes. Hard is 30 squares on its long side, which runs across a screen held sideways. */
export const LEVEL_SIZE: Record<MinesLevel, { long: number; short: number; moles: number }> = {
  easy: { long: 9, short: 9, moles: 10 },
  medium: { long: 16, short: 16, moles: 40 },
  hard: { long: 30, short: 16, moles: 99 },
};

export const MOLE = '*';
export const COVERED = '-';
export const FLAGGED = 'f';
export const DUG = 'o';

export interface MinesState {
  readonly game: 'mines';
  readonly seed: number;
  readonly level: MinesLevel;
  readonly rows: number;
  readonly cols: number;
  /**
   * One character per square, row by row: '*' for a mole, '0'–'8' for how many moles are next to it.
   * Empty until the first dig, because the moles are only hidden then, away from that square.
   */
  readonly field: string;
  /** One character per square: '-' covered, 'f' flagged, 'o' dug. */
  readonly marks: string;
  /** The square where a mole was dug up (the game is lost), or -1. */
  readonly hit: number;
}

/** A new field, nothing dug. `upright` puts a long field's long side down the screen. */
export function newMines(seed: number, level: MinesLevel = 'easy', upright = false): MinesState {
  const size = LEVEL_SIZE[level];
  let rows = size.short;
  let cols = size.long;
  if (upright) {
    rows = size.long;
    cols = size.short;
  }
  return { game: 'mines', seed, level, rows, cols, field: '', marks: COVERED.repeat(rows * cols), hit: -1 };
}

export function squares(state: MinesState): number {
  return state.rows * state.cols;
}

export function molesIn(state: MinesState): number {
  return LEVEL_SIZE[state.level].moles;
}

/** True once the first square has been dug (and the moles hidden). */
export function started(state: MinesState): boolean {
  return state.field !== '';
}

/**
 * The same field turned the other way, for when the screen is turned before the first dig. Null if
 * it is already that way round, it is square, or digging has started.
 */
export function turned(state: MinesState, upright: boolean): MinesState | null {
  const isUpright = state.rows > state.cols;
  if (started(state) || state.rows === state.cols || isUpright === upright) {
    return null;
  }
  return newMines(state.seed, state.level, upright);
}

/** The up to eight squares around `cell`. */
export function neighbours(state: MinesState, cell: number): number[] {
  const row = Math.floor(cell / state.cols);
  const col = cell % state.cols;
  const out: number[] = [];
  for (let dr = -1; dr <= 1; dr++) {
    for (let dc = -1; dc <= 1; dc++) {
      const r = row + dr;
      const c = col + dc;
      if ((dr !== 0 || dc !== 0) && r >= 0 && r < state.rows && c >= 0 && c < state.cols) {
        out.push(r * state.cols + c);
      }
    }
  }
  return out;
}

/** The counts for a field with moles in `moles`: '*' for a mole, otherwise how many are next to it. */
export function fieldFor(state: MinesState, moles: ReadonlySet<number>): string {
  let out = '';
  for (let cell = 0; cell < squares(state); cell++) {
    if (moles.has(cell)) {
      out += MOLE;
    } else {
      out += String(neighbours(state, cell).filter((n) => moles.has(n)).length);
    }
  }
  return out;
}

/**
 * Hides the moles, never on the first square dug or around it, so the first dig always opens up some
 * of the field. The same seed and first square always give the same field.
 */
export function hideMoles(state: MinesState, first: number): string {
  const keepClear = new Set([first, ...neighbours(state, first)]);
  const candidates: number[] = [];
  for (let cell = 0; cell < squares(state); cell++) {
    if (!keepClear.has(cell)) {
      candidates.push(cell);
    }
  }
  const random = mulberry32((state.seed ^ Math.imul(first + 1, 0x9e3779b1)) >>> 0);
  const moles = new Set(shuffle(candidates, random).slice(0, molesIn(state)));
  return fieldFor(state, moles);
}

export function isLost(state: MinesState): boolean {
  return state.hit >= 0;
}

export function isWon(state: MinesState): boolean {
  if (!started(state) || isLost(state)) {
    return false;
  }
  for (let cell = 0; cell < squares(state); cell++) {
    if (state.field[cell] !== MOLE && state.marks[cell] !== DUG) {
      return false;
    }
  }
  return true;
}

function over(state: MinesState): boolean {
  return isLost(state) || isWon(state);
}

/** How many moles are not yet flagged (never below zero). */
export function molesLeft(state: MinesState): number {
  let flags = 0;
  for (const mark of state.marks) {
    if (mark === FLAGGED) {
      flags++;
    }
  }
  return Math.max(0, molesIn(state) - flags);
}

/**
 * Digs the given covered squares. A square with no moles around it opens its neighbours too, and so
 * on outwards. Flagged squares are left alone. Digging a mole loses the game.
 */
function digAll(state: MinesState, field: string, cells: readonly number[]): MinesState {
  const marks = state.marks.split('');
  let hit = -1;
  const queue: number[] = [];
  for (const cell of cells) {
    if (marks[cell] !== COVERED) {
      continue;
    }
    marks[cell] = DUG;
    if (field[cell] === MOLE) {
      if (hit < 0) {
        hit = cell;
      }
    } else {
      queue.push(cell);
    }
  }
  while (queue.length > 0) {
    const cell = queue.pop() as number;
    if (field[cell] !== '0') {
      continue;
    }
    for (const next of neighbours(state, cell)) {
      if (marks[next] === COVERED) {
        marks[next] = DUG;
        queue.push(next);
      }
    }
  }
  return { ...state, field, marks: marks.join(''), hit };
}

/** Digs one covered square. The first dig hides the moles. */
export function dig(state: MinesState, cell: number): MinesState | null {
  if (over(state) || cell < 0 || cell >= squares(state) || state.marks[cell] !== COVERED) {
    return null;
  }
  let field = state.field;
  if (!started(state)) {
    field = hideMoles(state, cell);
  }
  return digAll(state, field, [cell]);
}

/** Puts a flag on a covered square, or takes one off. */
export function toggleFlag(state: MinesState, cell: number): MinesState | null {
  if (over(state) || cell < 0 || cell >= squares(state)) {
    return null;
  }
  const mark = state.marks[cell];
  if (mark === DUG) {
    return null;
  }
  let next = FLAGGED;
  if (mark === FLAGGED) {
    next = COVERED;
  }
  return { ...state, marks: state.marks.slice(0, cell) + next + state.marks.slice(cell + 1) };
}

/**
 * On a dug number whose moles are all flagged, digs every other square around it in one go. If a
 * flag was in the wrong place, that digs up a mole.
 */
export function digAround(state: MinesState, cell: number): MinesState | null {
  if (over(state) || cell < 0 || cell >= squares(state) || state.marks[cell] !== DUG) {
    return null;
  }
  const count = Number(state.field[cell]);
  const around = neighbours(state, cell);
  const flags = around.filter((n) => state.marks[n] === FLAGGED).length;
  const covered = around.filter((n) => state.marks[n] === COVERED);
  if (count === 0 || flags !== count || covered.length === 0) {
    return null;
  }
  return digAll(state, state.field, covered);
}

/**
 * A tap on a square. On a dug number it digs around it; otherwise it digs, or with `flagging` on it
 * puts down or picks up a flag. Tapping a flag while digging does nothing, so a flag is never dug by
 * accident.
 */
export function tapSquare(state: MinesState, cell: number, flagging: boolean): MinesState | null {
  const mark = state.marks[cell];
  if (mark === DUG) {
    return digAround(state, cell);
  }
  if (flagging) {
    return toggleFlag(state, cell);
  }
  return dig(state, cell);
}
