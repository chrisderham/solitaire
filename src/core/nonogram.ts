// Nonograms: the numbers beside each row and above each column give the lengths of the runs of
// filled squares in that line. Fill the right squares to reveal a farm picture. Pure rules: the
// view (src/ui/nonogram-view.ts) draws it, and the app owns undo, saving and the win screen.

import { mulberry32 } from './cards';
import { LARGE_PICTURES, MEDIUM_PICTURES, SMALL_PICTURES, type Picture } from './nonogram-pictures';

export type NonogramLevel = 'small' | 'medium' | 'large';
export const LEVELS: readonly NonogramLevel[] = ['small', 'medium', 'large'];

export const LEVEL_SIZE: Readonly<Record<NonogramLevel, number>> = { small: 5, medium: 10, large: 15 };

const PICTURES: Readonly<Record<NonogramLevel, readonly Picture[]>> = {
  small: SMALL_PICTURES,
  medium: MEDIUM_PICTURES,
  large: LARGE_PICTURES,
};

/** A square's mark: empty, filled or crossed out. */
export const EMPTY = '.';
export const FILLED = '#';
export const CROSSED = 'x';
export type Mark = typeof EMPTY | typeof FILLED | typeof CROSSED;

export interface NonogramState {
  readonly game: 'nonogram';
  readonly seed: number;
  readonly level: NonogramLevel;
  /** The picture, row by row: '#' filled, '.' empty. Kept in the state so saves don't need the library. */
  readonly solution: string;
  /** The colour of the filled squares once the picture is revealed, like '#d32f2f'. */
  readonly color: string;
  /** What she has put on each square, row by row: '.' empty, '#' filled, 'x' crossed. */
  readonly marks: string;
}

export function sizeOf(state: NonogramState): number {
  return LEVEL_SIZE[state.level];
}

export function newNonogram(seed: number, level: NonogramLevel = LEVELS[0], _upright = false): NonogramState {
  const size = LEVEL_SIZE[level];
  const random = mulberry32(seed);
  const list = PICTURES[level];
  const picture = list[Math.floor(random() * list.length)];
  // A mirrored picture has mirrored clues, so it is just as solvable and doubles the variety.
  const mirror = random() < 0.5;
  let solution = '';
  for (const row of picture.rows) {
    let line = row;
    if (mirror) {
      line = [...row].reverse().join('');
    }
    solution += line;
  }
  return {
    game: 'nonogram',
    seed,
    level,
    solution,
    color: picture.color,
    marks: EMPTY.repeat(size * size),
  };
}

/** The run lengths of `line` ('#' is filled); [0] for an empty line, as printed beside it. */
export function cluesOf(line: string): number[] {
  const runs: number[] = [];
  let run = 0;
  for (const ch of line) {
    if (ch === FILLED) {
      run++;
    } else if (run > 0) {
      runs.push(run);
      run = 0;
    }
  }
  if (run > 0) {
    runs.push(run);
  }
  if (runs.length === 0) {
    return [0];
  }
  return runs;
}

/** A clue as spoken or read out, like "3 2". */
export function clueText(clue: readonly number[]): string {
  return clue.join(' ');
}

/** Row `r` of a size × size grid held as one string. */
export function rowOf(grid: string, size: number, r: number): string {
  return grid.slice(r * size, (r + 1) * size);
}

/** Column `c` of a size × size grid held as one string. */
export function colOf(grid: string, size: number, c: number): string {
  let out = '';
  for (let r = 0; r < size; r++) {
    out += grid[r * size + c];
  }
  return out;
}

/** Clues for every row, top to bottom. */
export function rowClues(solution: string, size: number): number[][] {
  const out: number[][] = [];
  for (let r = 0; r < size; r++) {
    out.push(cluesOf(rowOf(solution, size, r)));
  }
  return out;
}

/** Clues for every column, left to right. */
export function colClues(solution: string, size: number): number[][] {
  const out: number[][] = [];
  for (let c = 0; c < size; c++) {
    out.push(cluesOf(colOf(solution, size, c)));
  }
  return out;
}

/** The filled squares of `marks` only ('x' counts as empty), as '#' and '.'. */
export function filledOnly(marks: string): string {
  let out = '';
  for (const ch of marks) {
    if (ch === FILLED) {
      out += FILLED;
    } else {
      out += EMPTY;
    }
  }
  return out;
}

/** True when the filled squares exactly match the picture; crosses don't matter. */
export function isWon(state: NonogramState): boolean {
  return filledOnly(state.marks) === state.solution;
}

/** True when the filled squares of this row or column already give exactly its clue. */
export function lineSatisfied(marksLine: string, clue: readonly number[]): boolean {
  const have = cluesOf(filledOnly(marksLine));
  return have.length === clue.length && have.every((n, i) => n === clue[i]);
}

/**
 * Sets every square in `cells` to `mark` ('#', 'x' or '.') as one move, so a whole drag is one
 * undo step. Returns null when nothing changes.
 */
export function paint(state: NonogramState, cells: readonly number[], mark: Mark): NonogramState | null {
  if (mark !== EMPTY && mark !== FILLED && mark !== CROSSED) {
    return null;
  }
  const next = state.marks.split('');
  let changed = false;
  for (const cell of cells) {
    if (cell >= 0 && cell < next.length && next[cell] !== mark) {
      next[cell] = mark;
      changed = true;
    }
  }
  if (!changed) {
    return null;
  }
  return { ...state, marks: next.join('') };
}

// ---- The line solver ---------------------------------------------------------------------------

const UNKNOWN = -1;

/**
 * Everything one line forces: tries every placement of the runs that fits what is already known
 * and keeps the squares that agree in all of them. Returns null if no placement fits.
 */
export function solveLine(clue: readonly number[], line: readonly number[]): number[] | null {
  const n = line.length;
  const runs = clue.filter((c) => c > 0);
  // canFill[i] / canEmpty[i]: some placement has square i filled / empty.
  const canFill = new Array<boolean>(n).fill(false);
  const canEmpty = new Array<boolean>(n).fill(false);
  // dead[pos * (runs.length + 1) + k]: runs k.. can't be placed from pos on (memo for pruning).
  const dead = new Set<number>();
  const stride = runs.length + 1;
  const current = new Array<number>(n).fill(0);
  let any = false;

  const place = (pos: number, k: number): boolean => {
    const key = pos * stride + k;
    if (dead.has(key)) {
      return false;
    }
    let found = false;
    if (k === runs.length) {
      // Only empty squares may remain.
      for (let i = pos; i < n; i++) {
        if (line[i] === 1) {
          dead.add(key);
          return false;
        }
      }
      for (let i = pos; i < n; i++) {
        current[i] = 0;
      }
      for (let i = 0; i < n; i++) {
        if (current[i] === 1) {
          canFill[i] = true;
        } else {
          canEmpty[i] = true;
        }
      }
      any = true;
      return true;
    }
    const len = runs[k];
    // The room the later runs need, with one gap before each.
    let rest = 0;
    for (let j = k + 1; j < runs.length; j++) {
      rest += runs[j] + 1;
    }
    for (let start = pos; start + len + rest <= n; start++) {
      // Squares before `start` stay empty: none of them may be known filled.
      if (start > pos && line[start - 1] === 1) {
        break;
      }
      let ok = true;
      for (let i = start; i < start + len; i++) {
        if (line[i] === 0) {
          ok = false;
          break;
        }
      }
      if (ok && start + len < n && line[start + len] === 1) {
        ok = false;
      }
      if (!ok) {
        continue;
      }
      for (let i = pos; i < start; i++) {
        current[i] = 0;
      }
      for (let i = start; i < start + len; i++) {
        current[i] = 1;
      }
      if (start + len < n) {
        current[start + len] = 0;
      }
      if (place(Math.min(n, start + len + 1), k + 1)) {
        found = true;
      }
    }
    if (!found) {
      dead.add(key);
    }
    return found;
  };

  place(0, 0);
  if (!any) {
    return null;
  }
  const out = line.slice();
  for (let i = 0; i < n; i++) {
    if (canFill[i] && !canEmpty[i]) {
      out[i] = 1;
    } else if (canEmpty[i] && !canFill[i]) {
      out[i] = 0;
    }
  }
  return out;
}

/**
 * Solves a picture from its clues by line logic alone (no guessing). Returns the grid as a string
 * of '#', '.' and '?' (still unknown): no '?' means the clues have one solution reachable by line
 * logic.
 */
export function solveByLines(rowClueList: readonly (readonly number[])[], colClueList: readonly (readonly number[])[]): string {
  const size = rowClueList.length;
  const grid = new Array<number>(size * size).fill(UNKNOWN);
  let changed = true;
  while (changed) {
    changed = false;
    for (let r = 0; r < size; r++) {
      const line = grid.slice(r * size, (r + 1) * size);
      const solved = solveLine(rowClueList[r], line);
      if (!solved) {
        return '!'.repeat(size * size);
      }
      for (let c = 0; c < size; c++) {
        if (solved[c] !== line[c]) {
          grid[r * size + c] = solved[c];
          changed = true;
        }
      }
    }
    for (let c = 0; c < size; c++) {
      const line: number[] = [];
      for (let r = 0; r < size; r++) {
        line.push(grid[r * size + c]);
      }
      const solved = solveLine(colClueList[c], line);
      if (!solved) {
        return '!'.repeat(size * size);
      }
      for (let r = 0; r < size; r++) {
        if (solved[r] !== line[r]) {
          grid[r * size + c] = solved[r];
          changed = true;
        }
      }
    }
  }
  return grid
    .map((v) => {
      if (v === 1) {
        return FILLED;
      }
      if (v === 0) {
        return EMPTY;
      }
      return '?';
    })
    .join('');
}

/** True when line logic alone solves the picture and lands exactly on it. */
export function solvableByLines(solution: string, size: number): boolean {
  return solveByLines(rowClues(solution, size), colClues(solution, size)) === solution;
}

// ---- Saving ------------------------------------------------------------------------------------

function packBits(solution: string): string {
  let out = '';
  for (let i = 0; i < solution.length; i += 4) {
    let nibble = 0;
    for (let j = 0; j < 4; j++) {
      nibble = nibble * 2;
      if (solution[i + j] === FILLED) {
        nibble += 1;
      }
    }
    out += nibble.toString(16);
  }
  return out;
}

function unpackBits(hex: string, cells: number): string {
  let out = '';
  for (const ch of hex) {
    out += parseInt(ch, 16).toString(2).padStart(4, '0');
  }
  // Squares past the end are padding and must be zero.
  if (out.slice(cells).includes('1')) {
    throw new Error('Saved Nonograms picture has stray squares');
  }
  return out.slice(0, cells).replace(/1/g, FILLED).replace(/0/g, EMPTY);
}

/** The save, without `g` and `seed` (the codec adds those). */
export function encodeNonogram(state: NonogramState): Record<string, unknown> {
  return { v: state.level, s: packBits(state.solution), c: state.color, k: state.marks };
}

/** Rebuilds a game from its save. Throws if anything in it is damaged or doesn't fit together. */
export function decodeNonogram(raw: Record<string, unknown>, seed: number): NonogramState {
  const level = raw.v as NonogramLevel;
  if (!LEVELS.includes(level)) {
    throw new Error('Saved Nonograms game has an unknown level');
  }
  const cells = LEVEL_SIZE[level] * LEVEL_SIZE[level];
  const packed = raw.s;
  if (typeof packed !== 'string' || packed.length !== Math.ceil(cells / 4) || !/^[0-9a-f]+$/.test(packed)) {
    throw new Error('Saved Nonograms picture is damaged');
  }
  const solution = unpackBits(packed, cells);
  if (!solution.includes(FILLED)) {
    throw new Error('Saved Nonograms picture is empty');
  }
  const color = raw.c;
  if (typeof color !== 'string' || !/^#[0-9a-fA-F]{6}$/.test(color)) {
    throw new Error('Saved Nonograms colour is damaged');
  }
  const marks = raw.k;
  if (typeof marks !== 'string' || marks.length !== cells || !/^[.#x]+$/.test(marks)) {
    throw new Error('Saved Nonograms marks are damaged');
  }
  return { game: 'nonogram', seed, level, solution, color, marks };
}
