// Peg Solitaire on the English board: 33 holes in a plus shape, a peg in every hole but the centre.
// A peg jumps over a neighbouring peg into the empty hole beyond and takes it. One peg left wins.

export type PegLevel = 'english';
export const LEVELS: readonly PegLevel[] = ['english'];

/** The board is 7 x 7 with the corners cut off; a hole is its index, row * SIZE + column. */
export const SIZE = 7;
export const CENTRE = 24;

/** One character per square: a peg, an empty hole, or not part of the board. */
export const PEG = 'o';
export const EMPTY = '.';
export const OFF = '#';

export interface PegState {
  readonly game: 'peg';
  readonly seed: number;
  readonly level: PegLevel;
  /** SIZE * SIZE characters of PEG, EMPTY and OFF. */
  readonly board: string;
}

/** True for the 33 squares that are holes (the 2 x 2 corners are not). */
export function isHole(index: number): boolean {
  if (!Number.isInteger(index) || index < 0 || index >= SIZE * SIZE) {
    return false;
  }
  const row = Math.floor(index / SIZE);
  const col = index % SIZE;
  const rowIn = row >= 2 && row <= 4;
  const colIn = col >= 2 && col <= 4;
  return rowIn || colIn;
}

/** The holes in reading order. */
export const HOLES: readonly number[] = Array.from({ length: SIZE * SIZE }, (_, i) => i).filter(isHole);

const START_BOARD = Array.from({ length: SIZE * SIZE }, (_, i) => {
  if (!isHole(i)) {
    return OFF;
  }
  if (i === CENTRE) {
    return EMPTY;
  }
  return PEG;
}).join('');

/** The game is the same every time; the seed only labels it. */
export function newPeg(seed: number, level: PegLevel = LEVELS[0], _upright = false): PegState {
  return { game: 'peg', seed, level, board: START_BOARD };
}

export function pegCount(state: PegState): number {
  let count = 0;
  for (const ch of state.board) {
    if (ch === PEG) {
      count++;
    }
  }
  return count;
}

export function isWon(state: PegState): boolean {
  return pegCount(state) === 1;
}

/** Whether the centre hole holds the last peg: the perfect finish. */
export function isPerfect(state: PegState): boolean {
  return isWon(state) && state.board[CENTRE] === PEG;
}

const STEPS: readonly (readonly [number, number])[] = [
  [-1, 0],
  [1, 0],
  [0, -1],
  [0, 1],
];

export interface PegMove {
  readonly from: number;
  readonly over: number;
  readonly to: number;
}

/** Every hole the peg at `hole` can jump to right now (empty when there is no peg there). */
export function jumpsFrom(state: PegState, hole: number): number[] {
  const found: number[] = [];
  if (!isHole(hole) || state.board[hole] !== PEG) {
    return found;
  }
  const row = Math.floor(hole / SIZE);
  const col = hole % SIZE;
  for (const [dr, dc] of STEPS) {
    const overRow = row + dr;
    const overCol = col + dc;
    const toRow = row + 2 * dr;
    const toCol = col + 2 * dc;
    if (toRow < 0 || toRow >= SIZE || toCol < 0 || toCol >= SIZE) {
      continue;
    }
    if (state.board[overRow * SIZE + overCol] === PEG && state.board[toRow * SIZE + toCol] === EMPTY) {
      found.push(toRow * SIZE + toCol);
    }
  }
  return found;
}

/** Every legal jump on the board. */
export function moves(state: PegState): PegMove[] {
  const all: PegMove[] = [];
  for (const from of HOLES) {
    for (const to of jumpsFrom(state, from)) {
      all.push({ from, over: (from + to) / 2, to });
    }
  }
  return all;
}

/** True while some peg can still jump. */
export function hasMoves(state: PegState): boolean {
  for (const from of HOLES) {
    if (jumpsFrom(state, from).length > 0) {
      return true;
    }
  }
  return false;
}

/** The state after the peg at `from` jumps to `to`, or null when that is not a legal jump. */
export function jump(state: PegState, from: number, to: number): PegState | null {
  if (!jumpsFrom(state, from).includes(to)) {
    return null;
  }
  const over = (from + to) / 2;
  const cells = state.board.split('');
  cells[from] = EMPTY;
  cells[over] = EMPTY;
  cells[to] = PEG;
  return { ...state, board: cells.join('') };
}

/** The save, without `g` and `seed` (the codec adds those). */
export function encodePeg(state: PegState): Record<string, unknown> {
  return { v: state.level, b: state.board };
}

/** Rebuilds a game from its save. Throws if anything in it is damaged or doesn't fit together. */
export function decodePeg(raw: Record<string, unknown>, seed: number): PegState {
  const level = raw.v as PegLevel;
  if (!LEVELS.includes(level)) {
    throw new Error('Saved Peg Solitaire game has an unknown level');
  }
  const board = raw.b;
  if (typeof board !== 'string' || board.length !== SIZE * SIZE) {
    throw new Error('Saved Peg Solitaire board has the wrong length');
  }
  let pegs = 0;
  for (let i = 0; i < board.length; i++) {
    const ch = board[i];
    if (isHole(i)) {
      if (ch === PEG) {
        pegs++;
      } else if (ch !== EMPTY) {
        throw new Error('Saved Peg Solitaire board has a bad hole');
      }
    } else if (ch !== OFF) {
      throw new Error('Saved Peg Solitaire board has a hole outside the board');
    }
  }
  if (pegs < 1 || pegs > HOLES.length - 1) {
    throw new Error('Saved Peg Solitaire board has an impossible number of pegs');
  }
  return { game: 'peg', seed, level, board };
}
