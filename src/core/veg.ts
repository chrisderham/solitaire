// Veg Patch, the farm match-3: swap two neighbours in the garden bed to make a line of three or more of the
// same vegetable; lines clear, lines of four or more blow up their surroundings, pieces fall and new ones drop in.
// Pure and immutable; the app calls `settle` for each automatic step (clear, fall, shuffle) and animates the results.

import { mulberry32 } from './cards';

export type VegLevel = 'easy' | 'medium' | 'hard';
export const LEVELS: readonly VegLevel[] = ['easy', 'medium', 'hard'];

export const SIZE = 8;
export const SQUARES = SIZE * SIZE;

/** How many kinds of vegetable grow in the bed. */
export const KINDS: Readonly<Record<VegLevel, number>> = { easy: 5, medium: 6, hard: 7 };
/** Swaps allowed. */
export const MOVES: Readonly<Record<VegLevel, number>> = { easy: 25, medium: 25, hard: 30 };
/** The score that wins. */
export const TARGET: Readonly<Record<VegLevel, number>> = { easy: 2500, medium: 2500, hard: 2500 };

/** What the next automatic step does: 'ready' is nothing, it is her turn. */
export type Phase = 'ready' | 'clear' | 'fall' | 'shuffle';

export interface Blast {
  /** The square the explosion is centred on. */
  readonly at: number;
  /** How many squares out it reaches (1 or 2). */
  readonly radius: number;
}

export interface VegState {
  readonly game: 'veg';
  readonly seed: number;
  readonly level: VegLevel;
  /** SQUARES entries, row by row from the top: the kind 0 to KINDS - 1, or -1 for empty (only between a clear and its fall). */
  readonly board: readonly number[];
  /** A stable id per piece, -1 where empty; it stays with a piece as it is swapped, falls or is shuffled. */
  readonly ids: readonly number[];
  readonly nextId: number;
  /** Pieces dropped in since the deal; decides the kind of the next one. */
  readonly spawned: number;
  readonly score: number;
  readonly movesLeft: number;
  /** 0 when settled; n for the nth clear of the current cascade. */
  readonly chain: number;
  readonly phase: Phase;
  /** The squares the last clear step emptied (sorted), else empty. */
  readonly cleared: readonly number[];
  /** The explosions in the last clear step, else empty. */
  readonly blasts: readonly Blast[];
  /** Points from the last clear step, else 0. */
  readonly gained: number;
}

export interface Run {
  readonly squares: number[];
  readonly kind: number;
  readonly length: number;
}

/** The kind of the nth piece dropped in. */
export function kindOf(seed: number, n: number, kinds: number): number {
  return Math.floor(mulberry32((seed ^ Math.imul(n + 1, 0x9e3779b1)) >>> 0)() * kinds);
}

/** True for left, right, up and down neighbours (never across the end of a row). */
export function adjacent(a: number, b: number): boolean {
  if (a < 0 || b < 0 || a >= SQUARES || b >= SQUARES) {
    return false;
  }
  const dRow = Math.abs(Math.floor(a / SIZE) - Math.floor(b / SIZE));
  const dCol = Math.abs((a % SIZE) - (b % SIZE));
  return dRow + dCol === 1;
}

/** Every maximal horizontal and vertical run of three or more of the same kind. */
export function findRuns(board: readonly number[]): Run[] {
  const runs: Run[] = [];
  for (let row = 0; row < SIZE; row++) {
    let start = 0;
    for (let col = 1; col <= SIZE; col++) {
      const kind = board[row * SIZE + start];
      if (col < SIZE && kind !== -1 && board[row * SIZE + col] === kind) {
        continue;
      }
      const length = col - start;
      if (kind !== -1 && length >= 3) {
        const squares: number[] = [];
        for (let i = start; i < col; i++) {
          squares.push(row * SIZE + i);
        }
        runs.push({ squares, kind, length });
      }
      start = col;
    }
  }
  for (let col = 0; col < SIZE; col++) {
    let start = 0;
    for (let row = 1; row <= SIZE; row++) {
      const kind = board[start * SIZE + col];
      if (row < SIZE && kind !== -1 && board[row * SIZE + col] === kind) {
        continue;
      }
      const length = row - start;
      if (kind !== -1 && length >= 3) {
        const squares: number[] = [];
        for (let i = start; i < row; i++) {
          squares.push(i * SIZE + col);
        }
        runs.push({ squares, kind, length });
      }
      start = row;
    }
  }
  return runs;
}

function swapped<T>(items: readonly T[], a: number, b: number): T[] {
  const copy = items.slice();
  copy[a] = items[b];
  copy[b] = items[a];
  return copy;
}

function moveOnBoard(board: readonly number[]): [number, number] | null {
  for (let square = 0; square < SQUARES; square++) {
    const neighbours: number[] = [];
    if (square % SIZE < SIZE - 1) {
      neighbours.push(square + 1);
    }
    if (square + SIZE < SQUARES) {
      neighbours.push(square + SIZE);
    }
    for (const other of neighbours) {
      if (findRuns(swapped(board, square, other)).length > 0) {
        return [square, other];
      }
    }
  }
  return null;
}

/** A swap that would make a line: scanning in order, the first square whose right or lower neighbour does; else null. */
export function possibleMove(state: VegState): [number, number] | null {
  return moveOnBoard(state.board);
}

/** A fresh board dealt from `rng`: no line of three anywhere. */
function deal(rng: () => number, kinds: number): number[] {
  const board: number[] = [];
  for (let square = 0; square < SQUARES; square++) {
    const row = Math.floor(square / SIZE);
    const col = square % SIZE;
    let kind = Math.floor(rng() * kinds);
    for (;;) {
      const lineLeft = col >= 2 && board[square - 1] === kind && board[square - 2] === kind;
      const lineAbove = row >= 2 && board[square - SIZE] === kind && board[square - 2 * SIZE] === kind;
      if (!lineLeft && !lineAbove) {
        break;
      }
      kind = Math.floor(rng() * kinds);
    }
    board.push(kind);
  }
  return board;
}

/** A new game: a settled bed with no lines and at least one move. Same seed and level, same bed. */
export function newVeg(seed: number, level: VegLevel): VegState {
  const kinds = KINDS[level];
  let dealt = seed >>> 0;
  let board = deal(mulberry32(dealt), kinds);
  while (moveOnBoard(board) === null) {
    dealt = (dealt + 1) >>> 0;
    board = deal(mulberry32(dealt), kinds);
  }
  return {
    game: 'veg',
    seed,
    level,
    board,
    ids: board.map((_, square) => square),
    nextId: SQUARES,
    spawned: 0,
    score: 0,
    movesLeft: MOVES[level],
    chain: 0,
    phase: 'ready',
    cleared: [],
    blasts: [],
    gained: 0,
  };
}

/** True when it is her turn, she has a swap left, the squares are neighbours and swapping them makes a line. */
export function canSwap(state: VegState, a: number, b: number): boolean {
  if (state.phase !== 'ready' || state.movesLeft <= 0 || !adjacent(a, b)) {
    return false;
  }
  return findRuns(swapped(state.board, a, b)).length > 0;
}

/** Swaps two neighbours and uses a move; null unless canSwap. The lines are then cleared by `settle`. */
export function swap(state: VegState, a: number, b: number): VegState | null {
  if (!canSwap(state, a, b)) {
    return null;
  }
  return {
    ...state,
    board: swapped(state.board, a, b),
    ids: swapped(state.ids, a, b),
    movesLeft: state.movesLeft - 1,
    phase: 'clear',
    chain: 0,
    cleared: [],
    blasts: [],
    gained: 0,
  };
}

/**
 * Clears every line: its squares go, and a line of four or more also takes every square within
 * min(length - 3, 2) squares of it. Scores the squares × 10 × the chain number.
 */
export function clearStep(state: VegState): VegState {
  const runs = findRuns(state.board);
  const gone = new Set<number>();
  const blasts: Blast[] = [];
  for (const run of runs) {
    for (const square of run.squares) {
      gone.add(square);
    }
    if (run.length >= 4) {
      const radius = Math.min(run.length - 3, 2);
      for (const square of run.squares) {
        const row = Math.floor(square / SIZE);
        const col = square % SIZE;
        for (let r = Math.max(0, row - radius); r <= Math.min(SIZE - 1, row + radius); r++) {
          for (let c = Math.max(0, col - radius); c <= Math.min(SIZE - 1, col + radius); c++) {
            gone.add(r * SIZE + c);
          }
        }
      }
      blasts.push({ at: run.squares[Math.floor((run.length - 1) / 2)], radius });
    }
  }
  const cleared = Array.from(gone).sort((a, b) => a - b);
  const chain = state.chain + 1;
  const gained = cleared.length * 10 * chain;
  const board = state.board.slice();
  const ids = state.ids.slice();
  for (const square of cleared) {
    board[square] = -1;
    ids[square] = -1;
  }
  return { ...state, board, ids, chain, cleared, blasts, gained, score: state.score + gained, phase: 'fall' };
}

/** Pieces drop to fill the gaps, then new ones drop in at the top; then on to the next clear, a shuffle, or her turn. */
export function fallStep(state: VegState): VegState {
  const kinds = KINDS[state.level];
  const board: number[] = new Array<number>(SQUARES).fill(-1);
  const ids: number[] = new Array<number>(SQUARES).fill(-1);
  let spawned = state.spawned;
  let nextId = state.nextId;
  for (let col = 0; col < SIZE; col++) {
    let low = SIZE - 1;
    for (let row = SIZE - 1; row >= 0; row--) {
      const square = row * SIZE + col;
      if (state.board[square] !== -1) {
        board[low * SIZE + col] = state.board[square];
        ids[low * SIZE + col] = state.ids[square];
        low--;
      }
    }
    for (let row = low; row >= 0; row--) {
      board[row * SIZE + col] = kindOf(state.seed, spawned, kinds);
      ids[row * SIZE + col] = nextId;
      spawned++;
      nextId++;
    }
  }
  const next: VegState = { ...state, board, ids, spawned, nextId, cleared: [], blasts: [], gained: 0 };
  if (findRuns(board).length > 0) {
    return { ...next, phase: 'clear' };
  }
  if (moveOnBoard(board) === null) {
    return { ...next, chain: 0, phase: 'shuffle' };
  }
  return { ...next, chain: 0, phase: 'ready' };
}

/** Rearranges the pieces (ids travel with them) until there are no lines and a move exists. */
export function shuffleStep(state: VegState): VegState {
  const rng = mulberry32((state.seed ^ Math.imul(state.spawned + 7919, 0x85ebca6b) ^ state.movesLeft) >>> 0);
  const kinds = KINDS[state.level];
  let board = state.board.slice();
  let ids = state.ids.slice();
  for (let attempt = 0; attempt < 1000; attempt++) {
    for (let i = SQUARES - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      board = swapped(board, i, j);
      ids = swapped(ids, i, j);
    }
    if (findRuns(board).length === 0 && moveOnBoard(board) !== null) {
      return { ...state, board, ids, phase: 'ready', chain: 0, cleared: [], blasts: [], gained: 0 };
    }
  }
  // Very unlikely: give the pieces fresh kinds, as if dropped in, keeping their ids.
  let spawned = state.spawned;
  for (;;) {
    board = board.map(() => {
      const kind = kindOf(state.seed, spawned, kinds);
      spawned++;
      return kind;
    });
    if (findRuns(board).length === 0 && moveOnBoard(board) !== null) {
      return { ...state, board, ids, spawned, phase: 'ready', chain: 0, cleared: [], blasts: [], gained: 0 };
    }
  }
}

/** The next automatic step, or null when it is her turn. */
export function settle(state: VegState): VegState | null {
  switch (state.phase) {
    case 'clear':
      return clearStep(state);
    case 'fall':
      return fallStep(state);
    case 'shuffle':
      return shuffleStep(state);
    case 'ready':
      return null;
  }
}

/** The sound for a step just made: a burst for an explosion, a pop for a clear, else silence. */
export function stepSound(state: VegState): 'burst' | 'pop' | null {
  if (state.blasts.length > 0) {
    return 'burst';
  }
  if (state.cleared.length > 0) {
    return 'pop';
  }
  return null;
}

export function isWon(state: VegState): boolean {
  return state.phase === 'ready' && state.score >= TARGET[state.level];
}

/** Out of swaps with the target not reached. */
export function deadEnd(state: VegState): boolean {
  return state.phase === 'ready' && !isWon(state) && state.movesLeft === 0;
}

const PHASE_LETTER: Readonly<Record<Phase, string>> = { ready: 'r', clear: 'c', fall: 'f', shuffle: 's' };

/** The save, without `g` and `seed` (the codec adds those). Ids and the last step's effects are not kept. */
export function encodeVeg(state: VegState): Record<string, unknown> {
  let board = '';
  for (const kind of state.board) {
    if (kind === -1) {
      board += '.';
    } else {
      board += String(kind);
    }
  }
  return {
    v: state.level,
    b: board,
    n: state.spawned,
    s: state.score,
    m: state.movesLeft,
    c: state.chain,
    p: PHASE_LETTER[state.phase],
  };
}

function wholeNumber(value: unknown, what: string): number {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < 0 || value > 100000000) {
    throw new Error(`Saved Veg Patch game has a bad ${what}`);
  }
  return value;
}

/** Rebuilds a game from its save. Throws if anything in it is damaged or doesn't fit together. */
export function decodeVeg(raw: Record<string, unknown>, seed: number): VegState {
  const level = raw.v as VegLevel;
  if (!LEVELS.includes(level)) {
    throw new Error('Saved Veg Patch game has an unknown level');
  }
  const phases = Object.keys(PHASE_LETTER) as Phase[];
  const phase = phases.find((name) => PHASE_LETTER[name] === raw.p);
  if (phase === undefined) {
    throw new Error('Saved Veg Patch game has a bad phase');
  }
  const text = raw.b;
  if (typeof text !== 'string' || text.length !== SQUARES) {
    throw new Error('Saved Veg Patch game has a bad bed');
  }
  const board: number[] = [];
  for (const letter of text) {
    if (letter === '.') {
      if (phase !== 'fall') {
        throw new Error('Saved Veg Patch game has a bad bed');
      }
      board.push(-1);
    } else if (letter >= '0' && letter <= '9' && Number(letter) < KINDS[level]) {
      board.push(Number(letter));
    } else {
      throw new Error('Saved Veg Patch game has a bad bed');
    }
  }
  const spawned = wholeNumber(raw.n, 'count of new pieces');
  const score = wholeNumber(raw.s, 'score');
  const movesLeft = wholeNumber(raw.m, 'count of moves');
  if (movesLeft > MOVES[level]) {
    throw new Error('Saved Veg Patch game has a bad count of moves');
  }
  const chain = wholeNumber(raw.c, 'chain');
  let id = 0;
  const ids = board.map((kind) => {
    if (kind === -1) {
      return -1;
    }
    id++;
    return id - 1;
  });
  return {
    game: 'veg',
    seed,
    level,
    board,
    ids,
    nextId: SQUARES,
    spawned,
    score,
    movesLeft,
    chain,
    phase,
    cleared: [],
    blasts: [],
    gained: 0,
  };
}
