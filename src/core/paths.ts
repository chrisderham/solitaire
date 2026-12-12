// Tile Paths: the classic two-turn tile-matching game. Two tiles with the same picture can be
// taken away together when a line of at most three straight pieces (so at most two turns) joins
// them through empty squares. The line may run round the outside of the board, one square beyond
// each edge. Every deal is built so that it can be cleared.

import { mulberry32, shuffle } from './cards';

export type PathsLevel = 'standard';
export const LEVELS: readonly PathsLevel[] = ['standard'];

/** Eighteen pictures, four tiles of each. */
export const KINDS = 18;
export const COPIES = 4;
export const TILES = KINDS * COPIES;

/** Sideways the board is 6 rows by 12 columns; upright it is 12 rows by 6 columns. */
const SHORT = 6;
const LONG = 12;

/** A square in the tiles string that has been taken away. */
export const GONE = '.';

export interface PathsState {
  readonly game: 'paths';
  readonly seed: number;
  readonly level: PathsLevel;
  /** True when the board is 12 rows by 6 columns. */
  readonly upright: boolean;
  /** One character per square, row by row: 'a' + picture (0 to 17), or GONE. */
  readonly tiles: string;
}

/** A square as [row, col]; row -1 and column -1, `rows` and `cols`, are the margin round the board. */
export type Point = readonly [number, number];

export function rowsOf(upright: boolean): number {
  if (upright) {
    return LONG;
  }
  return SHORT;
}

export function colsOf(upright: boolean): number {
  if (upright) {
    return SHORT;
  }
  return LONG;
}

/** The picture (0 to 17) on square `cell`, or -1 when it has been taken away. */
export function kindAt(state: PathsState, cell: number): number {
  const char = state.tiles[cell];
  if (char === undefined || char === GONE) {
    return -1;
  }
  return char.charCodeAt(0) - 97;
}

/** How many tiles are still on the board. */
export function tilesLeft(state: PathsState): number {
  let count = 0;
  for (const char of state.tiles) {
    if (char !== GONE) {
      count++;
    }
  }
  return count;
}

/**
 * The corner points of the shortest line joining squares `a` and `b` (fewest turns, then shortest),
 * the two squares included: [a, corner, corner, b]. Null when no line of at most three pieces runs
 * through empty squares. `occupied` says which squares hold a tile; `a` and `b` themselves count as free.
 */
function joinLine(occupied: ArrayLike<unknown>, rows: number, cols: number, a: number, b: number): Point[] | null {
  const ar = Math.floor(a / cols);
  const ac = a % cols;
  const br = Math.floor(b / cols);
  const bc = b % cols;

  const free = (r: number, c: number): boolean => {
    if (r < 0 || r >= rows || c < 0 || c >= cols) {
      return true;
    }
    const cell = r * cols + c;
    return cell === a || cell === b || !occupied[cell];
  };
  const clear = (p: Point, q: Point): boolean => {
    const dr = Math.sign(q[0] - p[0]);
    const dc = Math.sign(q[1] - p[1]);
    let r = p[0];
    let c = p[1];
    for (;;) {
      if (!free(r, c)) {
        return false;
      }
      if (r === q[0] && c === q[1]) {
        return true;
      }
      r += dr;
      c += dc;
    }
  };

  const candidates: Point[][] = [];
  const start: Point = [ar, ac];
  const end: Point = [br, bc];
  if (ar === br || ac === bc) {
    candidates.push([start, end]);
  }
  candidates.push([start, [ar, bc], end], [start, [br, ac], end]);
  for (let c = -1; c <= cols; c++) {
    candidates.push([start, [ar, c], [br, c], end]);
  }
  for (let r = -1; r <= rows; r++) {
    candidates.push([start, [r, ac], [r, bc], end]);
  }

  let best: Point[] | null = null;
  let bestScore = Infinity;
  for (const candidate of candidates) {
    const points = tidy(candidate);
    let score = (points.length - 2) * 1000;
    for (let i = 1; i < points.length; i++) {
      score += Math.abs(points[i][0] - points[i - 1][0]) + Math.abs(points[i][1] - points[i - 1][1]);
    }
    if (score >= bestScore) {
      continue;
    }
    let ok = true;
    for (let i = 1; i < points.length && ok; i++) {
      ok = clear(points[i - 1], points[i]);
    }
    if (ok) {
      best = points;
      bestScore = score;
    }
  }
  return best;
}

/** Drops repeated points and points in the middle of a straight run, leaving only the real corners. */
function tidy(points: Point[]): Point[] {
  const out: Point[] = [];
  for (const p of points) {
    const last = out[out.length - 1];
    if (last && last[0] === p[0] && last[1] === p[1]) {
      continue;
    }
    while (out.length >= 2) {
      const a = out[out.length - 2];
      const b = out[out.length - 1];
      const straight = (a[0] === b[0] && b[0] === p[0]) || (a[1] === b[1] && b[1] === p[1]);
      if (!straight) {
        break;
      }
      out.pop();
    }
    out.push(p);
  }
  return out;
}

function occupiedOf(state: PathsState): boolean[] {
  return [...state.tiles].map((char) => char !== GONE);
}

/** The corner points of the shortest line joining tiles `a` and `b`, or null. Ignores whether the pictures match. */
export function path(state: PathsState, a: number, b: number): Point[] | null {
  if (a === b || kindAt(state, a) < 0 || kindAt(state, b) < 0) {
    return null;
  }
  return joinLine(occupiedOf(state), rowsOf(state.upright), colsOf(state.upright), a, b);
}

/** Takes away tiles `a` and `b`, or null when they don't show the same picture or can't be joined. */
export function remove(state: PathsState, a: number, b: number): PathsState | null {
  if (a === b || kindAt(state, a) < 0 || kindAt(state, a) !== kindAt(state, b)) {
    return null;
  }
  if (!path(state, a, b)) {
    return null;
  }
  const chars = [...state.tiles];
  chars[a] = GONE;
  chars[b] = GONE;
  return { ...state, tiles: chars.join('') };
}

export function isWon(state: PathsState): boolean {
  return tilesLeft(state) === 0;
}

/** Every pair of tiles that can be taken away now, as [a, b] with a < b. */
export function movesOf(state: PathsState): [number, number][] {
  const occupied = occupiedOf(state);
  const rows = rowsOf(state.upright);
  const cols = colsOf(state.upright);
  const byKind: number[][] = Array.from({ length: KINDS }, () => []);
  for (let cell = 0; cell < state.tiles.length; cell++) {
    const kind = kindAt(state, cell);
    if (kind >= 0) {
      byKind[kind].push(cell);
    }
  }
  const moves: [number, number][] = [];
  for (const cells of byKind) {
    for (let i = 0; i < cells.length; i++) {
      for (let j = i + 1; j < cells.length; j++) {
        if (joinLine(occupied, rows, cols, cells[i], cells[j])) {
          moves.push([cells[i], cells[j]]);
        }
      }
    }
  }
  return moves;
}

/** True while some pair can still be joined. */
export function hasMoves(state: PathsState): boolean {
  return movesOf(state).length > 0;
}

/**
 * Lays pictures over the squares in `squares` so that they can all be cleared. It works the way the
 * player will: repeatedly it picks two squares that can be joined through the squares still
 * occupied, takes them away and gives that pair the next picture from `pairKinds`. Played back in that
 * order the deal always clears. Two tiles are always joinable while at least two are left (the
 * nearest two in a row or column, or two in neighbouring rows), so this never gets stuck.
 */
export function construct(
  squares: readonly number[],
  rows: number,
  cols: number,
  pairKinds: readonly number[],
  random: () => number,
): { tiles: string[]; order: [number, number][] } {
  const occupied: boolean[] = new Array(rows * cols).fill(false);
  for (const cell of squares) {
    occupied[cell] = true;
  }
  const tiles: string[] = new Array(rows * cols).fill(GONE);
  const order: [number, number][] = [];
  let left = squares.slice();
  while (left.length > 0) {
    let found = false;
    for (const a of shuffle(left, random)) {
      const partners = left.filter((b) => b !== a && joinLine(occupied, rows, cols, a, b) !== null);
      if (partners.length === 0) {
        continue;
      }
      const b = partners[Math.floor(random() * partners.length)];
      const char = String.fromCharCode(97 + pairKinds[order.length]);
      tiles[a] = char;
      tiles[b] = char;
      order.push([a, b]);
      occupied[a] = false;
      occupied[b] = false;
      left = left.filter((cell) => cell !== a && cell !== b);
      found = true;
      break;
    }
    if (!found) {
      throw new Error('Tile Paths could not pair the squares');
    }
  }
  // The pairs were taken away first to last, so the first pair is the one to clear first.
  return { tiles, order };
}

/** Each picture twice (four tiles make two pairs), in a random order. */
function allPairKinds(random: () => number): number[] {
  const kinds: number[] = [];
  for (let kind = 0; kind < KINDS; kind++) {
    for (let i = 0; i < COPIES / 2; i++) {
      kinds.push(kind);
    }
  }
  return shuffle(kinds, random);
}

function transpose(tiles: string, rows: number, cols: number): string {
  const out: string[] = [];
  for (let r = 0; r < cols; r++) {
    for (let c = 0; c < rows; c++) {
      out.push(tiles[c * cols + r]);
    }
  }
  return out.join('');
}

/** A new deal and the order in which its pairs can be cleared (a solution). */
export function deal(seed: number, upright = false): { state: PathsState; order: [number, number][] } {
  const random = mulberry32(seed);
  const squares = Array.from({ length: TILES }, (_, i) => i);
  const built = construct(squares, SHORT, LONG, allPairKinds(random), random);
  let tiles = built.tiles.join('');
  let order = built.order;
  if (upright) {
    // The same deal laid the other way, so turning the tablet doesn't change the game.
    tiles = transpose(tiles, SHORT, LONG);
    order = order.map(([a, b]) => [swapCell(a), swapCell(b)]);
  }
  return { state: { game: 'paths', seed, level: LEVELS[0], upright, tiles }, order };
}

/** A square of the 6 by 12 board as the same square of the 12 by 6 board turned over. */
function swapCell(cell: number): number {
  const r = Math.floor(cell / LONG);
  const c = cell % LONG;
  return c * SHORT + r;
}

export function newPaths(seed: number, level: PathsLevel = LEVELS[0], upright = false): PathsState {
  const state = deal(seed, upright).state;
  return { ...state, level };
}

/** Rearranges the tiles left over the squares they occupy so that they can still all be cleared. */
export function shuffleRemaining(state: PathsState, seed: number): PathsState {
  const random = mulberry32(seed);
  const squares: number[] = [];
  const counts: number[] = new Array(KINDS).fill(0);
  for (let cell = 0; cell < state.tiles.length; cell++) {
    const kind = kindAt(state, cell);
    if (kind >= 0) {
      squares.push(cell);
      counts[kind]++;
    }
  }
  const pairKinds: number[] = [];
  for (let kind = 0; kind < KINDS; kind++) {
    for (let i = 0; i < Math.floor(counts[kind] / 2); i++) {
      pairKinds.push(kind);
    }
  }
  const built = construct(squares, rowsOf(state.upright), colsOf(state.upright), shuffle(pairKinds, random), random);
  return { ...state, tiles: built.tiles.join('') };
}

/** The same deal turned for the screen, before the first pair is taken; null if nothing changes. */
export function turned(state: PathsState, upright: boolean): PathsState | null {
  if (state.upright === upright || tilesLeft(state) !== TILES) {
    return null;
  }
  const tiles = transpose(state.tiles, rowsOf(state.upright), colsOf(state.upright));
  return { ...state, upright, tiles };
}

/** The save, without `g` and `seed` (the codec adds those). */
export function encodePaths(state: PathsState): Record<string, unknown> {
  return { v: state.level, u: state.upright ? 1 : 0, t: state.tiles };
}

/** Rebuilds a game from its save. Throws if anything in it is damaged or doesn't fit together. */
export function decodePaths(raw: Record<string, unknown>, seed: number): PathsState {
  const level = raw.v as PathsLevel;
  if (!LEVELS.includes(level)) {
    throw new Error('Saved Tile Paths game has an unknown level');
  }
  if (raw.u !== 0 && raw.u !== 1) {
    throw new Error('Saved Tile Paths game has a bad board shape');
  }
  const tiles = raw.t;
  if (typeof tiles !== 'string' || tiles.length !== TILES) {
    throw new Error('Saved Tile Paths game has the wrong number of squares');
  }
  const counts: number[] = new Array(KINDS).fill(0);
  for (const char of tiles) {
    if (char === GONE) {
      continue;
    }
    const kind = char.charCodeAt(0) - 97;
    if (char.length !== 1 || kind < 0 || kind >= KINDS) {
      throw new Error('Saved Tile Paths game has a bad tile');
    }
    counts[kind]++;
  }
  for (const count of counts) {
    // Tiles go in pairs, so a picture has 0, 2 or 4 tiles left.
    if (count % 2 !== 0) {
      throw new Error('Saved Tile Paths game has a tile without its pair');
    }
  }
  return { game: 'paths', seed, level, upright: raw.u === 1, tiles };
}
