// Tractor Jam: a sliding-block puzzle in a farmyard. Farm vehicles lie across or up and down in a
// 6 x 6 yard, and each can only slide along its own length. Get the red tractor to the gate on the
// right of the third row. One slide, however far, is one move.

import { mulberry32 } from './cards';

export type TractorLevel = 'easy' | 'medium' | 'hard';
export const LEVELS: readonly TractorLevel[] = ['easy', 'medium', 'hard'];

/** The yard is SIZE x SIZE squares. */
export const SIZE = 6;
/** The tractor lies across this row (counting from 0 at the top), and the gate is at its right end. */
export const GATE_ROW = 2;
/** The tractor has reached the gate when its left end is in this column (its right end is in the last). */
export const WIN_COL = SIZE - 2;

/** How long each kind of vehicle is. Kind 0 is the red tractor. */
export const KIND_LENGTH: readonly number[] = [2, 2, 2, 2, 2, 2, 3, 3, 3];
export const KIND_COUNT = KIND_LENGTH.length;

export interface TractorPiece {
  /** Which vehicle to draw: 0 tractor, 1 to 5 are 2 long, 6 to 8 are 3 long. */
  readonly kind: number;
  /** The top row of the piece. */
  readonly row: number;
  /** The left column of the piece. */
  readonly col: number;
  readonly length: number;
  /** True when it lies across (slides left and right), false when up and down. */
  readonly across: boolean;
}

export interface TractorState {
  readonly game: 'tractor';
  readonly seed: number;
  readonly level: TractorLevel;
  /** The tractor is always piece 0. Pieces keep their place in this list for the whole game. */
  readonly pieces: readonly TractorPiece[];
  /** Slides made so far. */
  readonly moves: number;
  /** The fewest slides the starting position needs. */
  readonly par: number;
}

/** One slide: the piece (its index) with its new top row and left column. */
export interface TractorSlide {
  readonly piece: number;
  readonly row: number;
  readonly col: number;
}

/** How far a piece can go: the lowest and highest value of its row (up and down) or column (across). */
export interface SlideRange {
  readonly min: number;
  readonly max: number;
}

interface LevelConfig {
  /** The fewest slides the puzzle may need, and the most. */
  readonly lo: number;
  readonly hi: number;
  /** How many vehicles besides the tractor. */
  readonly others: readonly [number, number];
}

const CONFIG: Record<TractorLevel, LevelConfig> = {
  easy: { lo: 5, hi: 9, others: [7, 9] },
  medium: { lo: 10, hi: 16, others: [9, 11] },
  hard: { lo: 17, hi: Infinity, others: [10, 13] },
};

/** On the hard level, when 17 can't be found quickly, the hardest board found is used, never under this. */
const HARD_FALLBACK = 14;
/** Hard boards tried before settling for the hardest found so far. */
const HARD_PATIENCE = 250;
/** Boards tried at most before giving up. */
const MAX_ATTEMPTS = 20000;
/** A board with more reachable positions than this is thrown away. */
const POSITION_CAP = 12000;
/** The most positions `solve` will explore for a game that was not generated here. */
const SOLVE_CAP = 400000;

export function isWon(state: TractorState): boolean {
  return state.pieces[0].col === WIN_COL;
}

/** For each square (row * SIZE + column), the index of the piece on it, or -1. */
export function occupancy(state: TractorState): number[] {
  const grid: number[] = new Array<number>(SIZE * SIZE).fill(-1);
  state.pieces.forEach((piece, index) => {
    for (let k = 0; k < piece.length; k++) {
      if (piece.across) {
        grid[piece.row * SIZE + piece.col + k] = index;
      } else {
        grid[(piece.row + k) * SIZE + piece.col] = index;
      }
    }
  });
  return grid;
}

/** The lowest and highest column (across) or row (up and down) the piece can slide to right now. */
export function slideRange(state: TractorState, index: number): SlideRange {
  const piece = state.pieces[index];
  const grid = occupancy(state);
  const at = (x: number): number => {
    if (piece.across) {
      return grid[piece.row * SIZE + x];
    }
    return grid[x * SIZE + piece.col];
  };
  let here = piece.row;
  if (piece.across) {
    here = piece.col;
  }
  let min = here;
  while (min > 0 && at(min - 1) === -1) {
    min--;
  }
  let max = here;
  while (max + piece.length < SIZE && at(max + piece.length) === -1) {
    max++;
  }
  return { min, max };
}

/** The state after the piece slides so its top left is at (toRow, toCol), or null when it can't. */
export function slide(state: TractorState, index: number, toRow: number, toCol: number): TractorState | null {
  const piece = state.pieces[index];
  if (!piece || !Number.isInteger(toRow) || !Number.isInteger(toCol)) {
    return null;
  }
  const range = slideRange(state, index);
  let target = toRow;
  let here = piece.row;
  if (piece.across) {
    target = toCol;
    here = piece.col;
    if (toRow !== piece.row) {
      return null;
    }
  } else if (toCol !== piece.col) {
    return null;
  }
  if (target === here || target < range.min || target > range.max) {
    return null;
  }
  const moved: TractorPiece = piece.across ? { ...piece, col: target } : { ...piece, row: target };
  const pieces = state.pieces.map((p, i) => {
    if (i === index) {
      return moved;
    }
    return p;
  });
  return { ...state, pieces, moves: state.moves + 1 };
}

// ---------------------------------------------------------------------------------------------
// Searching every position a board can reach.

interface Graph {
  /** Pieces on the board. */
  readonly n: number;
  /** Positions found; position 0 is the one the search started from. */
  readonly count: number;
  /** For each position, the sliding coordinate (column or row) of every piece. */
  readonly coords: number[];
  /** For each position, the fewest slides to a position with the tractor at the gate, or -1. */
  readonly dist: Int16Array;
  readonly adjStart: number[];
  readonly adj: number[];
}

/**
 * Every position reachable from `pieces` by slides (a slide is reversible, so this is a graph with
 * two-way edges), with each one's distance to a solved position. Null when there are more than `cap`.
 */
function analyse(pieces: readonly TractorPiece[], cap: number): Graph | null {
  const n = pieces.length;
  const across = pieces.map((p) => p.across);
  const length = pieces.map((p) => p.length);
  const fixed = pieces.map((p) => {
    if (p.across) {
      return p.row;
    }
    return p.col;
  });
  const power: number[] = [];
  const first: number[] = [];
  let startKey = 0;
  for (let i = 0; i < n; i++) {
    power.push(8 ** i);
    let v = pieces[i].row;
    if (pieces[i].across) {
      v = pieces[i].col;
    }
    first.push(v);
    startKey += v * power[i];
  }
  const coords: number[] = [...first];
  const keys: number[] = [startKey];
  const seen = new Map<number, number>();
  seen.set(startKey, 0);
  const adjStart: number[] = [];
  const adj: number[] = [];
  const occ = new Int8Array(SIZE * SIZE);

  for (let node = 0; node < keys.length; node++) {
    const base = node * n;
    occ.fill(-1);
    for (let i = 0; i < n; i++) {
      const v = coords[base + i];
      for (let k = 0; k < length[i]; k++) {
        if (across[i]) {
          occ[fixed[i] * SIZE + v + k] = i;
        } else {
          occ[(v + k) * SIZE + fixed[i]] = i;
        }
      }
    }
    adjStart.push(adj.length);
    for (let i = 0; i < n; i++) {
      const v = coords[base + i];
      let origin = fixed[i];
      let step = SIZE;
      if (across[i]) {
        origin = fixed[i] * SIZE;
        step = 1;
      }
      const len = length[i];
      for (let pass = 0; pass < 2; pass++) {
        let w = v - 1;
        if (pass === 1) {
          w = v + len;
        }
        while (w >= 0 && w < SIZE && occ[origin + w * step] === -1) {
          let u = w;
          if (pass === 1) {
            u = w - len + 1;
          }
          const key = keys[node] + (u - v) * power[i];
          let target = seen.get(key);
          if (target === undefined) {
            if (keys.length >= cap) {
              return null;
            }
            target = keys.length;
            seen.set(key, target);
            keys.push(key);
            for (let j = 0; j < n; j++) {
              if (j === i) {
                coords.push(u);
              } else {
                coords.push(coords[base + j]);
              }
            }
          }
          adj.push(target);
          if (pass === 0) {
            w--;
          } else {
            w++;
          }
        }
      }
    }
  }

  const count = keys.length;
  const dist = new Int16Array(count).fill(-1);
  const queue: number[] = [];
  for (let node = 0; node < count; node++) {
    if (coords[node * n] === WIN_COL) {
      dist[node] = 0;
      queue.push(node);
    }
  }
  for (let head = 0; head < queue.length; head++) {
    const node = queue[head];
    const end = node + 1 < count ? adjStart[node + 1] : adj.length;
    for (let e = adjStart[node]; e < end; e++) {
      const next = adj[e];
      if (dist[next] === -1) {
        dist[next] = dist[node] + 1;
        queue.push(next);
      }
    }
  }
  return { n, count, coords, dist, adjStart, adj };
}

function piecesAt(pieces: readonly TractorPiece[], graph: Graph, node: number): TractorPiece[] {
  return pieces.map((p, i) => {
    const v = graph.coords[node * graph.n + i];
    if (p.across) {
      return { ...p, col: v };
    }
    return { ...p, row: v };
  });
}

/** The fewest slides that solve the position, in order, or null when it can't be solved. */
export function solve(state: TractorState): TractorSlide[] | null {
  const graph = analyse(state.pieces, SOLVE_CAP);
  if (!graph || graph.dist[0] < 0) {
    return null;
  }
  const slides: TractorSlide[] = [];
  let node = 0;
  while (graph.dist[node] > 0) {
    const end = node + 1 < graph.count ? graph.adjStart[node + 1] : graph.adj.length;
    let next = -1;
    for (let e = graph.adjStart[node]; e < end; e++) {
      if (graph.dist[graph.adj[e]] === graph.dist[node] - 1) {
        next = graph.adj[e];
        break;
      }
    }
    if (next < 0) {
      return null;
    }
    for (let i = 0; i < graph.n; i++) {
      const was = graph.coords[node * graph.n + i];
      const now = graph.coords[next * graph.n + i];
      if (was !== now) {
        const piece = state.pieces[i];
        if (piece.across) {
          slides.push({ piece: i, row: piece.row, col: now });
        } else {
          slides.push({ piece: i, row: now, col: piece.col });
        }
      }
    }
    node = next;
  }
  return slides;
}

/** The first slide of a shortest solution, or null when the tractor is out or it can't be solved. */
export function hint(state: TractorState): TractorSlide | null {
  const slides = solve(state);
  if (!slides || slides.length === 0) {
    return null;
  }
  return slides[0];
}

// ---------------------------------------------------------------------------------------------
// Making a game.

function randomInt(random: () => number, lo: number, hi: number): number {
  return lo + Math.floor(random() * (hi - lo + 1));
}

/** A random board: the tractor in the gate row, then other vehicles wherever they fit. */
function randomBoard(random: () => number, level: TractorLevel): TractorPiece[] {
  const taken = new Array<boolean>(SIZE * SIZE).fill(false);
  const pieces: TractorPiece[] = [];
  const place = (piece: TractorPiece): boolean => {
    const cells: number[] = [];
    for (let k = 0; k < piece.length; k++) {
      if (piece.across) {
        cells.push(piece.row * SIZE + piece.col + k);
      } else {
        cells.push((piece.row + k) * SIZE + piece.col);
      }
    }
    if (cells.some((c) => taken[c])) {
      return false;
    }
    for (const c of cells) {
      taken[c] = true;
    }
    pieces.push(piece);
    return true;
  };
  place({ kind: 0, row: GATE_ROW, col: randomInt(random, 0, WIN_COL - 1), length: 2, across: true });
  const wanted = randomInt(random, CONFIG[level].others[0], CONFIG[level].others[1]);
  for (let made = 0; made < wanted; made++) {
    for (let tries = 0; tries < 40; tries++) {
      let length = 3;
      if (random() < 0.6) {
        length = 2;
      }
      const across = random() < 0.5;
      let kind = 6 + Math.floor(random() * 3);
      if (length === 2) {
        kind = 1 + Math.floor(random() * 5);
      }
      let row: number;
      let col: number;
      if (across) {
        row = randomInt(random, 0, SIZE - 1);
        col = randomInt(random, 0, SIZE - length);
        if (row === GATE_ROW) {
          continue;
        }
      } else {
        row = randomInt(random, 0, SIZE - length);
        col = randomInt(random, 0, SIZE - 1);
      }
      if (place({ kind, row, col, length, across })) {
        break;
      }
    }
  }
  return pieces;
}

interface Found {
  readonly pieces: TractorPiece[];
  readonly par: number;
}

/** Picks a starting position from a board's reachable ones: any in range, or on hard the hardest. */
function choose(
  pieces: readonly TractorPiece[],
  graph: Graph,
  level: TractorLevel,
  random: () => number,
): Found | null {
  const { lo, hi } = CONFIG[level];
  let best = -1;
  const candidates: number[] = [];
  for (let node = 0; node < graph.count; node++) {
    const d = graph.dist[node];
    if (d < 0) {
      continue;
    }
    if (level === 'hard') {
      if (d > best) {
        best = d;
        candidates.length = 0;
      }
      if (d === best) {
        candidates.push(node);
      }
    } else if (d >= lo && d <= hi) {
      candidates.push(node);
    }
  }
  if (candidates.length === 0) {
    return null;
  }
  const node = candidates[Math.floor(random() * candidates.length)];
  return { pieces: piecesAt(pieces, graph, node), par: graph.dist[node] };
}

/** A new game: a random board whose fewest-move solution has a length that fits the level. */
export function newTractor(seed: number, level: TractorLevel = LEVELS[0], _upright = false): TractorState {
  const random = mulberry32(seed);
  const { lo } = CONFIG[level];
  let fallback: Found | null = null;
  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
    const board = randomBoard(random, level);
    const graph = analyse(board, POSITION_CAP);
    if (!graph) {
      continue;
    }
    const found = choose(board, graph, level, random);
    if (found) {
      if (level !== 'hard' || found.par >= lo) {
        return { game: 'tractor', seed, level, pieces: found.pieces, moves: 0, par: found.par };
      }
      if (found.par >= HARD_FALLBACK && (!fallback || found.par > fallback.par)) {
        fallback = found;
      }
    }
    if (fallback && attempt >= HARD_PATIENCE) {
      return { game: 'tractor', seed, level, pieces: fallback.pieces, moves: 0, par: fallback.par };
    }
  }
  throw new Error('Could not make a Tractor Jam board');
}

// ---------------------------------------------------------------------------------------------
// Saving.

const PIECE_CHARS = 5;

/** The save, without `g` and `seed` (the codec adds those). A piece is 5 characters: kind, length, a or d, row, column. */
export function encodeTractor(state: TractorState): Record<string, unknown> {
  const text = state.pieces
    .map((p) => {
      let direction = 'd';
      if (p.across) {
        direction = 'a';
      }
      return `${p.kind}${p.length}${direction}${p.row}${p.col}`;
    })
    .join('');
  return { v: state.level, p: text, m: state.moves, r: state.par };
}

/** Rebuilds a game from its save. Throws if anything in it is damaged or doesn't fit together. */
export function decodeTractor(raw: Record<string, unknown>, seed: number): TractorState {
  const level = raw.v as TractorLevel;
  if (!LEVELS.includes(level)) {
    throw new Error('Saved Tractor Jam game has an unknown level');
  }
  const text = raw.p;
  if (typeof text !== 'string' || text.length % PIECE_CHARS !== 0) {
    throw new Error('Saved Tractor Jam yard has the wrong length');
  }
  const count = text.length / PIECE_CHARS;
  if (count < 2 || count > 14) {
    throw new Error('Saved Tractor Jam yard has the wrong number of vehicles');
  }
  const taken = new Array<boolean>(SIZE * SIZE).fill(false);
  const pieces: TractorPiece[] = [];
  for (let i = 0; i < count; i++) {
    const part: string = text.slice(i * PIECE_CHARS, (i + 1) * PIECE_CHARS);
    const kind = Number(part[0]);
    const length = Number(part[1]);
    const direction = part[2];
    const row = Number(part[3]);
    const col = Number(part[4]);
    if (!Number.isInteger(kind) || kind < 0 || kind >= KIND_COUNT || length !== KIND_LENGTH[kind]) {
      throw new Error('Saved Tractor Jam vehicle is not a known kind');
    }
    if (direction !== 'a' && direction !== 'd') {
      throw new Error('Saved Tractor Jam vehicle has no direction');
    }
    const across = direction === 'a';
    if (!Number.isInteger(row) || !Number.isInteger(col) || row < 0 || col < 0) {
      throw new Error('Saved Tractor Jam vehicle has a bad place');
    }
    const lastRow = row + (across ? 0 : length - 1);
    const lastCol = col + (across ? length - 1 : 0);
    if (lastRow >= SIZE || lastCol >= SIZE) {
      throw new Error('Saved Tractor Jam vehicle sticks out of the yard');
    }
    if ((kind === 0) !== (i === 0)) {
      throw new Error('Saved Tractor Jam must have the tractor first, and only once');
    }
    if (i === 0 && (!across || row !== GATE_ROW)) {
      throw new Error('Saved Tractor Jam tractor is not in the gate row');
    }
    if (i > 0 && across && row === GATE_ROW) {
      throw new Error('Saved Tractor Jam has a vehicle across the gate row');
    }
    for (let k = 0; k < length; k++) {
      let cell = (row + k) * SIZE + col;
      if (across) {
        cell = row * SIZE + col + k;
      }
      if (taken[cell]) {
        throw new Error('Saved Tractor Jam vehicles overlap');
      }
      taken[cell] = true;
    }
    pieces.push({ kind, row, col, length, across });
  }
  const moves = raw.m;
  const par = raw.r;
  if (typeof moves !== 'number' || !Number.isInteger(moves) || moves < 0 || moves > 1_000_000) {
    throw new Error('Saved Tractor Jam has a bad move count');
  }
  if (typeof par !== 'number' || !Number.isInteger(par) || par < 1 || par > 500) {
    throw new Error('Saved Tractor Jam has a bad fewest-moves number');
  }
  return { game: 'tractor', seed, level, pieces, moves, par };
}
