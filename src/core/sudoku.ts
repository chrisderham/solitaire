// Sudoku: the classic 9 × 9 puzzle. Pure, immutable rules; the view (src/ui/sudoku-view.ts)
// draws the grid and turns taps into the moves below.
//
// Cells are numbered 0 to 80, row by row. The puzzle (givens), the player's entries and the
// solution are 81-character digit strings ('0' = blank); notes are a 9-bit mask per cell.

import { mulberry32, shuffle } from './cards';

export type SudokuLevel = 'easy' | 'medium' | 'hard';
export const LEVELS: readonly SudokuLevel[] = ['easy', 'medium', 'hard'];

export const CELLS = 81;

/** How many givens each level aims for, as [fewest, most]. Easy and medium use singles only. */
export const TARGET_GIVENS: Readonly<Record<SudokuLevel, readonly [number, number]>> = {
  easy: [38, 40],
  medium: [31, 32],
  hard: [26, 27],
};

export interface SudokuState {
  readonly game: 'sudoku';
  readonly seed: number;
  readonly level: SudokuLevel;
  /** The puzzle as dealt: '0' for a blank square. */
  readonly givens: string;
  /** The player's numbers: '0' for none, and always '0' on a given square. */
  readonly entries: string;
  /** Pencil marks: bit (digit - 1) set means that digit is noted. Always 0 on a filled square. */
  readonly notes: readonly number[];
  /** The full answer, kept so that checking never depends on dealing again. */
  readonly solution: string;
}

// ---- Geometry --------------------------------------------------------------------------------

const ALL_DIGITS = 0x3fe; // bits 1 to 9

function rowOf(cell: number): number {
  return Math.floor(cell / 9);
}

function colOf(cell: number): number {
  return cell % 9;
}

function boxOf(cell: number): number {
  return Math.floor(rowOf(cell) / 3) * 3 + Math.floor(colOf(cell) / 3);
}

/** The 27 units: 9 rows, 9 columns, 9 boxes. */
const UNITS: readonly (readonly number[])[] = (() => {
  const units: number[][] = [];
  for (let i = 0; i < 27; i++) {
    units.push([]);
  }
  for (let cell = 0; cell < CELLS; cell++) {
    units[rowOf(cell)].push(cell);
    units[9 + colOf(cell)].push(cell);
    units[18 + boxOf(cell)].push(cell);
  }
  return units;
})();

/** The 20 other squares that share a row, column or box with each square. */
export const PEERS: readonly (readonly number[])[] = (() => {
  const peers: number[][] = [];
  for (let cell = 0; cell < CELLS; cell++) {
    const list: number[] = [];
    for (let other = 0; other < CELLS; other++) {
      const shares = rowOf(other) === rowOf(cell) || colOf(other) === colOf(cell) || boxOf(other) === boxOf(cell);
      if (other !== cell && shares) {
        list.push(other);
      }
    }
    peers.push(list);
  }
  return peers;
})();

const POP: readonly number[] = (() => {
  const table: number[] = [];
  for (let mask = 0; mask < 1024; mask++) {
    let n = 0;
    for (let m = mask; m > 0; m >>= 1) {
      n += m & 1;
    }
    table.push(n);
  }
  return table;
})();

// ---- Solving ---------------------------------------------------------------------------------

interface SearchResult {
  count: number;
  solution: number[] | null;
}

/**
 * Backtracking search with the fewest-candidates square first, stopping once `limit` solutions
 * are found. With `random` it tries digits in a random order (used to make a full grid).
 */
function search(cells: readonly number[], limit: number, random: (() => number) | null): SearchResult {
  const grid = Int8Array.from(cells);
  const rows = new Array<number>(9).fill(0);
  const cols = new Array<number>(9).fill(0);
  const boxes = new Array<number>(9).fill(0);
  for (let cell = 0; cell < CELLS; cell++) {
    const digit = grid[cell];
    if (digit !== 0) {
      const bit = 1 << digit;
      rows[rowOf(cell)] |= bit;
      cols[colOf(cell)] |= bit;
      boxes[boxOf(cell)] |= bit;
    }
  }
  const result: SearchResult = { count: 0, solution: null };

  const go = (): void => {
    let best = -1;
    let bestAvail = 0;
    let bestCount = 10;
    for (let cell = 0; cell < CELLS; cell++) {
      if (grid[cell] === 0) {
        const avail = ~(rows[rowOf(cell)] | cols[colOf(cell)] | boxes[boxOf(cell)]) & ALL_DIGITS;
        const n = POP[avail];
        if (n < bestCount) {
          best = cell;
          bestAvail = avail;
          bestCount = n;
          if (n <= 1) {
            break;
          }
        }
      }
    }
    if (best < 0) {
      result.count++;
      if (!result.solution) {
        result.solution = Array.from(grid);
      }
      return;
    }
    if (bestCount === 0) {
      return;
    }
    let digits: number[] = [];
    for (let d = 1; d <= 9; d++) {
      if (bestAvail & (1 << d)) {
        digits.push(d);
      }
    }
    if (random) {
      digits = shuffle(digits, random);
    }
    const r = rowOf(best);
    const c = colOf(best);
    const b = boxOf(best);
    for (const d of digits) {
      const bit = 1 << d;
      grid[best] = d;
      rows[r] |= bit;
      cols[c] |= bit;
      boxes[b] |= bit;
      go();
      grid[best] = 0;
      rows[r] &= ~bit;
      cols[c] &= ~bit;
      boxes[b] &= ~bit;
      if (result.count >= limit) {
        return;
      }
    }
  };

  go();
  return result;
}

/** How many solutions the puzzle has, counting no further than `limit`. */
export function countSolutions(cells: readonly number[], limit = 2): number {
  return search(cells, limit, null).count;
}

/** True when naked and hidden singles alone (no other technique, no guessing) finish the puzzle. */
export function solvesWithSingles(cells: readonly number[]): boolean {
  const grid = Int8Array.from(cells);
  const used = new Array<number>(27).fill(0);
  // used[0..8] rows, used[9..17] columns, used[18..26] boxes
  const place = (cell: number, digit: number): void => {
    const bit = 1 << digit;
    grid[cell] = digit;
    used[rowOf(cell)] |= bit;
    used[9 + colOf(cell)] |= bit;
    used[18 + boxOf(cell)] |= bit;
  };
  const avail = (cell: number): number => {
    return ~(used[rowOf(cell)] | used[9 + colOf(cell)] | used[18 + boxOf(cell)]) & ALL_DIGITS;
  };
  for (let cell = 0; cell < CELLS; cell++) {
    if (grid[cell] !== 0) {
      const digit = grid[cell];
      const bit = 1 << digit;
      used[rowOf(cell)] |= bit;
      used[9 + colOf(cell)] |= bit;
      used[18 + boxOf(cell)] |= bit;
    }
  }
  let empty = 0;
  for (let cell = 0; cell < CELLS; cell++) {
    if (grid[cell] === 0) {
      empty++;
    }
  }

  let progress = true;
  while (empty > 0 && progress) {
    progress = false;
    // Naked singles: a square with only one digit left that fits.
    for (let cell = 0; cell < CELLS; cell++) {
      if (grid[cell] === 0) {
        const mask = avail(cell);
        if (POP[mask] === 1) {
          place(cell, Math.log2(mask));
          empty--;
          progress = true;
        } else if (mask === 0) {
          return false;
        }
      }
    }
    // Hidden singles: a digit with only one square left for it in a row, column or box.
    for (const unit of UNITS) {
      for (let d = 1; d <= 9; d++) {
        let spot = -1;
        let spots = 0;
        let placed = false;
        for (const cell of unit) {
          if (grid[cell] === d) {
            placed = true;
            break;
          }
          if (grid[cell] === 0 && (avail(cell) & (1 << d)) !== 0) {
            spot = cell;
            spots++;
          }
        }
        if (!placed && spots === 1) {
          place(spot, d);
          empty--;
          progress = true;
        }
      }
    }
  }
  return empty === 0;
}

// ---- Dealing ---------------------------------------------------------------------------------

function asText(digits: readonly number[]): string {
  return digits.join('');
}

/** Takes givens away in random order, keeping only removals that leave a puzzle of the right kind. */
function carve(solution: readonly number[], level: SudokuLevel, random: () => number): number[] {
  const [low, high] = TARGET_GIVENS[level];
  const target = low + Math.floor(random() * (high - low + 1));
  let best: number[] = solution.slice();
  let bestCount = CELLS;
  // Greedy removal can get stuck a few givens short of the target on the singles-only levels:
  // try another order a few times and keep the closest.
  for (let attempt = 0; attempt < 8 && bestCount > target; attempt++) {
    const givens = solution.slice();
    let count = CELLS;
    for (const cell of shuffle(Array.from({ length: CELLS }, (_, i) => i), random)) {
      if (count <= target) {
        break;
      }
      const digit = givens[cell];
      givens[cell] = 0;
      let fine: boolean;
      if (level === 'hard') {
        fine = countSolutions(givens, 2) === 1;
      } else {
        // Singles reaching the end also proves there is only one solution.
        fine = solvesWithSingles(givens);
      }
      if (fine) {
        count--;
      } else {
        givens[cell] = digit;
      }
    }
    if (count < bestCount) {
      best = givens;
      bestCount = count;
    }
  }
  return best;
}

export function newSudoku(seed: number, level: SudokuLevel = LEVELS[0], _upright = false): SudokuState {
  const random = mulberry32(seed);
  const full = search(new Array<number>(CELLS).fill(0), 1, random).solution as number[];
  const givens = carve(full, level, random);
  return {
    game: 'sudoku',
    seed,
    level,
    givens: asText(givens),
    entries: '0'.repeat(CELLS),
    notes: new Array<number>(CELLS).fill(0),
    solution: asText(full),
  };
}

// ---- Reading the board -----------------------------------------------------------------------

/** The digit showing on a square (given or entered), 0 for an empty one. */
export function valueAt(state: SudokuState, cell: number): number {
  const given = state.givens.charCodeAt(cell) - 48;
  if (given !== 0) {
    return given;
  }
  return state.entries.charCodeAt(cell) - 48;
}

export function isGiven(state: SudokuState, cell: number): boolean {
  return state.givens[cell] !== '0';
}

export function hasNote(state: SudokuState, cell: number, digit: number): boolean {
  return (state.notes[cell] & (1 << (digit - 1))) !== 0;
}

/** For each square, true when its digit also stands elsewhere in its row, column or box. */
export function clashes(state: SudokuState): boolean[] {
  const out = new Array<boolean>(CELLS).fill(false);
  for (let cell = 0; cell < CELLS; cell++) {
    const digit = valueAt(state, cell);
    if (digit !== 0) {
      for (const other of PEERS[cell]) {
        if (valueAt(state, other) === digit) {
          out[cell] = true;
          break;
        }
      }
    }
  }
  return out;
}

/** How many of each digit are on the board, indexed 1 to 9 (index 0 is unused). */
export function digitCounts(state: SudokuState): number[] {
  const counts = new Array<number>(10).fill(0);
  for (let cell = 0; cell < CELLS; cell++) {
    counts[valueAt(state, cell)]++;
  }
  counts[0] = 0;
  return counts;
}

export function givensCount(state: SudokuState): number {
  let n = 0;
  for (const ch of state.givens) {
    if (ch !== '0') {
      n++;
    }
  }
  return n;
}

export function isWon(state: SudokuState): boolean {
  for (let cell = 0; cell < CELLS; cell++) {
    if (valueAt(state, cell) !== state.solution.charCodeAt(cell) - 48) {
      return false;
    }
  }
  return true;
}

// ---- Moves -----------------------------------------------------------------------------------

function validMove(cell: number, digit: number): boolean {
  return Number.isInteger(cell) && cell >= 0 && cell < CELLS && Number.isInteger(digit) && digit >= 1 && digit <= 9;
}

function withEntry(entries: string, cell: number, digit: number): string {
  return entries.slice(0, cell) + String(digit) + entries.slice(cell + 1);
}

/**
 * Puts `digit` on a square that was not given, or takes it off if it is already there. Putting
 * a digit down also wipes that square's notes and the digit from the notes of its row, column
 * and box.
 */
export function enter(state: SudokuState, cell: number, digit: number): SudokuState | null {
  if (!validMove(cell, digit) || isGiven(state, cell)) {
    return null;
  }
  if (valueAt(state, cell) === digit) {
    return { ...state, entries: withEntry(state.entries, cell, 0) };
  }
  const notes = state.notes.slice();
  notes[cell] = 0;
  const bit = 1 << (digit - 1);
  for (const peer of PEERS[cell]) {
    notes[peer] &= ~bit;
  }
  return { ...state, entries: withEntry(state.entries, cell, digit), notes };
}

/** Clears a square's number and notes. */
export function erase(state: SudokuState, cell: number): SudokuState | null {
  if (!validMove(cell, 1) || isGiven(state, cell)) {
    return null;
  }
  if (valueAt(state, cell) === 0 && state.notes[cell] === 0) {
    return null;
  }
  const notes = state.notes.slice();
  notes[cell] = 0;
  return { ...state, entries: withEntry(state.entries, cell, 0), notes };
}

/** Switches a pencil note on or off; only on an empty square that was not given. */
export function toggleNote(state: SudokuState, cell: number, digit: number): SudokuState | null {
  if (!validMove(cell, digit) || isGiven(state, cell) || valueAt(state, cell) !== 0) {
    return null;
  }
  const notes = state.notes.slice();
  notes[cell] ^= 1 << (digit - 1);
  return { ...state, notes };
}

// ---- Saving ----------------------------------------------------------------------------------

/** Notes as two base-32 characters a square. */
function packNotes(notes: readonly number[]): string {
  let out = '';
  for (const mask of notes) {
    out += (mask >> 5).toString(32) + (mask & 31).toString(32);
  }
  return out;
}

function unpackNotes(text: string): number[] {
  const out: number[] = [];
  for (let i = 0; i < text.length; i += 2) {
    out.push(parseInt(text[i], 32) * 32 + parseInt(text[i + 1], 32));
  }
  return out;
}

/** The save, without `g` and `seed` (the codec adds those). */
export function encodeSudoku(state: SudokuState): Record<string, unknown> {
  return { v: state.level, p: state.givens, e: state.entries, n: packNotes(state.notes), s: state.solution };
}

function isFullGrid(solution: string): boolean {
  for (const unit of UNITS) {
    let seen = 0;
    for (const cell of unit) {
      seen |= 1 << (solution.charCodeAt(cell) - 48);
    }
    if (seen !== ALL_DIGITS) {
      return false;
    }
  }
  return true;
}

/** Rebuilds a game from its save. Throws if anything in it is damaged or doesn't fit together. */
export function decodeSudoku(raw: Record<string, unknown>, seed: number): SudokuState {
  const level = raw.v as SudokuLevel;
  if (!LEVELS.includes(level)) {
    throw new Error('Saved Sudoku game has an unknown level');
  }
  const { p: givens, e: entries, n: notesText, s: solution } = raw;
  if (typeof givens !== 'string' || !/^[0-9]{81}$/.test(givens)) {
    throw new Error('Saved Sudoku game has damaged givens');
  }
  if (typeof entries !== 'string' || !/^[0-9]{81}$/.test(entries)) {
    throw new Error('Saved Sudoku game has damaged entries');
  }
  if (typeof solution !== 'string' || !/^[1-9]{81}$/.test(solution) || !isFullGrid(solution)) {
    throw new Error('Saved Sudoku game has a damaged solution');
  }
  if (typeof notesText !== 'string' || !/^[0-9a-v]{162}$/.test(notesText)) {
    throw new Error('Saved Sudoku game has damaged notes');
  }
  const notes = unpackNotes(notesText);
  for (let cell = 0; cell < CELLS; cell++) {
    if (givens[cell] !== '0' && givens[cell] !== solution[cell]) {
      throw new Error('Saved Sudoku game has a given that is not in the solution');
    }
    if (givens[cell] !== '0' && entries[cell] !== '0') {
      throw new Error('Saved Sudoku game has an entry on a given square');
    }
    if (notes[cell] > 511) {
      throw new Error('Saved Sudoku game has damaged notes');
    }
    if ((givens[cell] !== '0' || entries[cell] !== '0') && notes[cell] !== 0) {
      throw new Error('Saved Sudoku game has notes on a filled square');
    }
  }
  return { game: 'sudoku', seed, level, givens, entries, notes, solution };
}
