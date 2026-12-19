// Reversi against the computer on an 8 x 8 board. She plays the dark discs and moves first; the computer
// plays the light discs. A move puts a disc down so that it traps straight lines of the other side's discs
// against another of your own; the trapped discs turn over. A side with no move passes. More discs wins.

import { mulberry32, shuffle } from './cards';

export type ReversiLevel = 'easy' | 'medium' | 'hard';
export const LEVELS: readonly ReversiLevel[] = ['easy', 'medium', 'hard'];

/** The board is SIZE x SIZE; a square is its index, row * SIZE + column. */
export const SIZE = 8;

/** One character per square: her dark disc, the computer's light disc, or an empty square. */
export const DARK = 'd';
export const LIGHT = 'l';
export const EMPTY = '.';

export type ReversiTurn = 'player' | 'computer';

/**
 * Why the turn is where it is: nothing special, the computer had no move so she plays again, or she had no
 * move so the computer plays again. Only the status line cares.
 */
export type ReversiNote = '' | 'computerPass' | 'playerPass';
const NOTES: readonly ReversiNote[] = ['', 'computerPass', 'playerPass'];

export interface ReversiState {
  readonly game: 'reversi';
  readonly seed: number;
  readonly level: ReversiLevel;
  /** SIZE * SIZE characters of DARK, LIGHT and EMPTY. */
  readonly board: string;
  /** Whose move it is. When the game is over this stays 'player' and nobody can move. */
  readonly turn: ReversiTurn;
  /** The square of the most recent disc put down, or -1 at the start. */
  readonly last: number;
  /** The squares turned over by the most recent move (for the flip animation). */
  readonly flipped: readonly number[];
  readonly note: ReversiNote;
}

const CELLS = SIZE * SIZE;

/** In an Int8Array board: 0 empty, 1 dark (her), -1 light (the computer). */
const D = 1;
const L = -1;

// --- Geometry -------------------------------------------------------------------------------------------

const DIRECTIONS: readonly (readonly [number, number])[] = [
  [-1, -1],
  [-1, 0],
  [-1, 1],
  [0, -1],
  [0, 1],
  [1, -1],
  [1, 0],
  [1, 1],
];

/** For every square, the squares along each of the eight directions, nearest first (edges give short rays). */
const RAYS: readonly (readonly (readonly number[])[])[] = Array.from({ length: CELLS }, (_, sq) => {
  const row = Math.floor(sq / SIZE);
  const col = sq % SIZE;
  const rays: number[][] = [];
  for (const [dr, dc] of DIRECTIONS) {
    const ray: number[] = [];
    let r = row + dr;
    let c = col + dc;
    while (r >= 0 && r < SIZE && c >= 0 && c < SIZE) {
      ray.push(r * SIZE + c);
      r += dr;
      c += dc;
    }
    if (ray.length >= 2) {
      rays.push(ray);
    }
  }
  return rays;
});

export const CORNERS: readonly number[] = [0, SIZE - 1, SIZE * (SIZE - 1), CELLS - 1];

/** How good it is to hold a square (a corner is gold, the squares touching a corner are traps). */
const WEIGHT: readonly number[] = [
  100, -20, 10, 5, 5, 10, -20, 100,
  -20, -50, -2, -2, -2, -2, -50, -20,
  10, -2, 1, 1, 1, 1, -2, 10,
  5, -2, 1, 0, 0, 1, -2, 5,
  5, -2, 1, 0, 0, 1, -2, 5,
  10, -2, 1, 1, 1, 1, -2, 10,
  -20, -50, -2, -2, -2, -2, -50, -20,
  100, -20, 10, 5, 5, 10, -20, 100,
];

/** For the squares touching a corner: that corner (once it is taken they stop being traps); else -1. */
const GUARD: readonly number[] = Array.from({ length: CELLS }, (_, sq) => {
  const row = Math.floor(sq / SIZE);
  const col = sq % SIZE;
  const nearRow = row <= 1 ? 0 : row >= SIZE - 2 ? SIZE - 1 : -1;
  const nearCol = col <= 1 ? 0 : col >= SIZE - 2 ? SIZE - 1 : -1;
  if (nearRow < 0 || nearCol < 0) {
    return -1;
  }
  const corner = nearRow * SIZE + nearCol;
  if (corner === sq) {
    return -1;
  }
  return corner;
});

/** The squares best first, so the search tries the likely good moves early. */
const ORDER: readonly number[] = Array.from({ length: CELLS }, (_, i) => i).sort((a, b) => WEIGHT[b] - WEIGHT[a] || a - b);

// --- Board helpers --------------------------------------------------------------------------------------

function toCells(board: string): Int8Array {
  const cells = new Int8Array(CELLS);
  for (let i = 0; i < CELLS; i++) {
    const ch = board[i];
    if (ch === DARK) {
      cells[i] = D;
    } else if (ch === LIGHT) {
      cells[i] = L;
    }
  }
  return cells;
}

function toBoard(cells: Int8Array): string {
  let out = '';
  for (let i = 0; i < CELLS; i++) {
    if (cells[i] === D) {
      out += DARK;
    } else if (cells[i] === L) {
      out += LIGHT;
    } else {
      out += EMPTY;
    }
  }
  return out;
}

/** Writes the squares a disc of `color` put on `sq` would turn into buf from `base`; returns how many. */
function collectFlips(cells: Int8Array, sq: number, color: number, buf: Int8Array, base: number): number {
  let n = 0;
  const rays = RAYS[sq];
  for (let d = 0; d < rays.length; d++) {
    const ray = rays[d];
    let k = 0;
    while (k < ray.length && cells[ray[k]] === -color) {
      k++;
    }
    if (k > 0 && k < ray.length && cells[ray[k]] === color) {
      for (let j = 0; j < k; j++) {
        buf[base + n] = ray[j];
        n++;
      }
    }
  }
  return n;
}

/** True when `color` may put a disc on the empty square `sq`. */
function canPlay(cells: Int8Array, sq: number, color: number): boolean {
  const rays = RAYS[sq];
  for (let d = 0; d < rays.length; d++) {
    const ray = rays[d];
    let k = 0;
    while (k < ray.length && cells[ray[k]] === -color) {
      k++;
    }
    if (k > 0 && k < ray.length && cells[ray[k]] === color) {
      return true;
    }
  }
  return false;
}

function hasMove(cells: Int8Array, color: number): boolean {
  for (let i = 0; i < CELLS; i++) {
    const sq = ORDER[i];
    if (cells[sq] === 0 && canPlay(cells, sq, color)) {
      return true;
    }
  }
  return false;
}

function countMoves(cells: Int8Array, color: number): number {
  let n = 0;
  for (let i = 0; i < CELLS; i++) {
    const sq = ORDER[i];
    if (cells[sq] === 0 && canPlay(cells, sq, color)) {
      n++;
    }
  }
  return n;
}

/** The legal squares for `color`, best squares first. */
function movesOf(cells: Int8Array, color: number): number[] {
  const found: number[] = [];
  for (let i = 0; i < CELLS; i++) {
    const sq = ORDER[i];
    if (cells[sq] === 0 && canPlay(cells, sq, color)) {
      found.push(sq);
    }
  }
  return found;
}

/** Puts a disc down and turns the trapped ones; returns the turned squares. */
function play(cells: Int8Array, sq: number, color: number): number[] {
  const buf = new Int8Array(CELLS);
  const n = collectFlips(cells, sq, color, buf, 0);
  cells[sq] = color;
  const turned: number[] = [];
  for (let i = 0; i < n; i++) {
    cells[buf[i]] = color;
    turned.push(buf[i]);
  }
  return turned;
}

// --- The game -------------------------------------------------------------------------------------------

/** The usual four discs in the middle: light on d4 and e5, dark on e4 and d5. */
const START_BOARD = ((): string => {
  const cells = new Int8Array(CELLS);
  const mid = SIZE / 2;
  cells[(mid - 1) * SIZE + (mid - 1)] = L;
  cells[mid * SIZE + mid] = L;
  cells[(mid - 1) * SIZE + mid] = D;
  cells[mid * SIZE + (mid - 1)] = D;
  return toBoard(cells);
})();

export function newReversi(seed: number, level: ReversiLevel = LEVELS[0], _upright = false): ReversiState {
  return { game: 'reversi', seed, level, board: START_BOARD, turn: 'player', last: -1, flipped: [], note: '' };
}

export function counts(state: ReversiState): { player: number; computer: number } {
  let player = 0;
  let computer = 0;
  for (const ch of state.board) {
    if (ch === DARK) {
      player++;
    } else if (ch === LIGHT) {
      computer++;
    }
  }
  return { player, computer };
}

/** The game is over when neither side has a move (a full board is the usual way). */
export function isOver(state: ReversiState): boolean {
  const cells = toCells(state.board);
  return !hasMove(cells, D) && !hasMove(cells, L);
}

/** The squares she can play now: empty when it is not her turn or the game is over. */
export function legalMoves(state: ReversiState): number[] {
  if (state.turn !== 'player') {
    return [];
  }
  return movesOf(toCells(state.board), D);
}

/** The squares the computer could play now (not her turn: empty when it is hers). */
export function computerMoves(state: ReversiState): number[] {
  if (state.turn !== 'computer') {
    return [];
  }
  return movesOf(toCells(state.board), L);
}

export function isWon(state: ReversiState): boolean {
  const c = counts(state);
  return isOver(state) && c.player > c.computer;
}

export function isDraw(state: ReversiState): boolean {
  const c = counts(state);
  return isOver(state) && c.player === c.computer;
}

export function isLost(state: ReversiState): boolean {
  const c = counts(state);
  return isOver(state) && c.computer > c.player;
}

/** The computer won or it is a draw: the app shows a banner beside Undo. */
export function deadEnd(state: ReversiState): boolean {
  return isLost(state) || isDraw(state);
}

/** After a move by `mover` ('player' = dark), who is next and why. A finished game hands the turn back to her. */
function advance(cells: Int8Array, mover: ReversiTurn): { turn: ReversiTurn; note: ReversiNote } {
  if (mover === 'player') {
    if (hasMove(cells, L)) {
      return { turn: 'computer', note: '' };
    }
    if (hasMove(cells, D)) {
      return { turn: 'player', note: 'computerPass' };
    }
    return { turn: 'player', note: '' };
  }
  if (hasMove(cells, D)) {
    return { turn: 'player', note: '' };
  }
  if (hasMove(cells, L)) {
    return { turn: 'computer', note: 'playerPass' };
  }
  return { turn: 'player', note: '' };
}

/** Her move: the state after she puts a dark disc on `square`, or null when she may not. */
export function place(state: ReversiState, square: number): ReversiState | null {
  if (state.turn !== 'player' || !Number.isInteger(square) || square < 0 || square >= CELLS) {
    return null;
  }
  const cells = toCells(state.board);
  if (cells[square] !== 0 || !canPlay(cells, square, D)) {
    return null;
  }
  const flipped = play(cells, square, D);
  const next = advance(cells, 'player');
  return { ...state, board: toBoard(cells), turn: next.turn, last: square, flipped, note: next.note };
}

// --- The computer ---------------------------------------------------------------------------------------

const INF = 1000000;

/** Discs held, weighted by square, as dark minus light. Squares touching a taken corner stop being traps. */
function positional(cells: Int8Array): number {
  let sum = 0;
  for (let sq = 0; sq < CELLS; sq++) {
    const v = cells[sq];
    if (v === 0) {
      continue;
    }
    let w = WEIGHT[sq];
    const guard = GUARD[sq];
    if (guard >= 0 && cells[guard] !== 0) {
      w = 2;
    }
    sum += v * w;
  }
  return sum;
}

function discDiff(cells: Int8Array): number {
  let sum = 0;
  for (let sq = 0; sq < CELLS; sq++) {
    sum += cells[sq];
  }
  return sum;
}

/** How good the position is for `color` to move: squares held, how many moves each side has, and the count late on. */
function evaluate(cells: Int8Array, color: number): number {
  let empties = 0;
  for (let sq = 0; sq < CELLS; sq++) {
    if (cells[sq] === 0) {
      empties++;
    }
  }
  let score = positional(cells) * color;
  score += 12 * (countMoves(cells, color) - countMoves(cells, -color));
  if (empties <= 14) {
    score += (14 - empties) * 2 * discDiff(cells) * color;
  }
  return score;
}

interface Search {
  nodes: number;
  limit: number;
  aborted: boolean;
  /** Squares turned by the moves on the way down, so they can be turned back. */
  stack: Int8Array;
  sp: number;
}

function newSearch(limit: number): Search {
  return { nodes: 0, limit, aborted: false, stack: new Int8Array(CELLS * 70), sp: 0 };
}

/** Negamax with alpha-beta: the value for `color` to move, `depth` more moves ahead. */
function search(s: Search, cells: Int8Array, color: number, depth: number, alpha: number, beta: number): number {
  if (s.aborted) {
    return 0;
  }
  s.nodes++;
  if (s.nodes > s.limit) {
    s.aborted = true;
    return 0;
  }
  if (depth <= 0) {
    return evaluate(cells, color);
  }
  let best = -INF;
  let any = false;
  for (let i = 0; i < CELLS; i++) {
    const sq = ORDER[i];
    if (cells[sq] !== 0) {
      continue;
    }
    const base = s.sp;
    const n = collectFlips(cells, sq, color, s.stack, base);
    if (n === 0) {
      continue;
    }
    any = true;
    cells[sq] = color;
    for (let j = 0; j < n; j++) {
      cells[s.stack[base + j]] = color;
    }
    s.sp = base + n;
    const v = -search(s, cells, -color, depth - 1, -beta, -alpha);
    s.sp = base;
    cells[sq] = 0;
    for (let j = 0; j < n; j++) {
      cells[s.stack[base + j]] = -color;
    }
    if (s.aborted) {
      return 0;
    }
    if (v > best) {
      best = v;
    }
    if (v > alpha) {
      alpha = v;
    }
    if (alpha >= beta) {
      return best;
    }
  }
  if (!any) {
    if (!hasMove(cells, -color)) {
      return discDiff(cells) * color * 1000;
    }
    return -search(s, cells, -color, depth - 1, -beta, -alpha);
  }
  return best;
}

/** Plays the game out exactly: the final disc difference for `color` to move. */
function solve(s: Search, cells: Int8Array, color: number, alpha: number, beta: number): number {
  if (s.aborted) {
    return 0;
  }
  s.nodes++;
  if (s.nodes > s.limit) {
    s.aborted = true;
    return 0;
  }
  let best = -INF;
  let any = false;
  for (let i = 0; i < CELLS; i++) {
    const sq = ORDER[i];
    if (cells[sq] !== 0) {
      continue;
    }
    const base = s.sp;
    const n = collectFlips(cells, sq, color, s.stack, base);
    if (n === 0) {
      continue;
    }
    any = true;
    cells[sq] = color;
    for (let j = 0; j < n; j++) {
      cells[s.stack[base + j]] = color;
    }
    s.sp = base + n;
    const v = -solve(s, cells, -color, -beta, -alpha);
    s.sp = base;
    cells[sq] = 0;
    for (let j = 0; j < n; j++) {
      cells[s.stack[base + j]] = -color;
    }
    if (s.aborted) {
      return 0;
    }
    if (v > best) {
      best = v;
    }
    if (v > alpha) {
      alpha = v;
    }
    if (alpha >= beta) {
      return best;
    }
  }
  if (!any) {
    if (!hasMove(cells, -color)) {
      return discDiff(cells) * color;
    }
    return -solve(s, cells, -color, -beta, -alpha);
  }
  return best;
}

/** The squares in `moves` that score best by `rate`; the first one wins ties because `moves` is shuffled. */
function bestBy(moves: readonly number[], rate: (sq: number) => number): number {
  let best = moves[0];
  let bestScore = -INF;
  for (const sq of moves) {
    const score = rate(sq);
    if (score > bestScore) {
      bestScore = score;
      best = sq;
    }
  }
  return best;
}

/** Easy: greedy and short-sighted. Likes turning many discs, takes a corner only about half the time. */
function chooseEasy(cells: Int8Array, moves: readonly number[], random: () => number): number {
  const buf = new Int8Array(CELLS);
  let pool = moves.filter((sq) => !CORNERS.includes(sq) || random() < 0.5);
  if (pool.length === 0) {
    pool = moves.slice();
  }
  const weights = pool.map((sq) => collectFlips(cells, sq, L, buf, 0));
  let total = 0;
  for (const w of weights) {
    total += w;
  }
  let pick = random() * total;
  for (let i = 0; i < pool.length; i++) {
    pick -= weights[i];
    if (pick < 0) {
      return pool[i];
    }
  }
  return pool[pool.length - 1];
}

/** Medium: one move ahead, judged by the position weights (and the disc count near the end). */
function chooseMedium(cells: Int8Array, moves: readonly number[], random: () => number): number {
  let empties = 0;
  for (let sq = 0; sq < CELLS; sq++) {
    if (cells[sq] === 0) {
      empties++;
    }
  }
  const shuffled = shuffle(moves, random);
  return bestBy(shuffled, (sq) => {
    const trial = cells.slice();
    play(trial, sq, L);
    let score = -positional(trial);
    if (empties <= 10) {
      score -= 10 * discDiff(trial);
    }
    return score;
  });
}

/** The node budgets keep the thinking time the same on every machine, and the answer the same every time. */
const HARD_NODES = 200000;
const HARD_DEPTH = 6;
const EXACT_EMPTIES = 12;
const EXACT_NODES = 500000;

/** Hard: searches a few moves ahead, and plays the last squares out exactly. */
function chooseHard(cells: Int8Array, moves: readonly number[], random: () => number): number {
  if (moves.length === 1) {
    return moves[0];
  }
  const shuffled = shuffle(moves, random);
  let chosen = shuffled[0];

  const rootSearch = (s: Search, depth: number, exact: boolean): number | null => {
    let best = -INF;
    let pick = shuffled[0];
    for (const sq of shuffled) {
      const trial = cells.slice();
      play(trial, sq, L);
      let score: number;
      if (exact) {
        score = -solve(s, trial, D, -INF, -(best - 1));
      } else {
        score = -search(s, trial, D, depth - 1, -INF, -(best - 1));
      }
      if (s.aborted) {
        return null;
      }
      if (score > best) {
        best = score;
        pick = sq;
      }
    }
    return pick;
  };

  const s = newSearch(HARD_NODES);
  for (let depth = 1; depth <= HARD_DEPTH; depth++) {
    const pick = rootSearch(s, depth, false);
    if (pick === null) {
      break;
    }
    chosen = pick;
  }

  let empties = 0;
  for (let sq = 0; sq < CELLS; sq++) {
    if (cells[sq] === 0) {
      empties++;
    }
  }
  if (empties <= EXACT_EMPTIES) {
    const exact = newSearch(EXACT_NODES);
    const pick = rootSearch(exact, 0, true);
    if (pick !== null) {
      chosen = pick;
    }
  }
  return chosen;
}

/** The square the computer plays now (its turn), or -1 when it has no move. */
export function computerChoice(state: ReversiState): number {
  const cells = toCells(state.board);
  const moves = movesOf(cells, L);
  if (moves.length === 0) {
    return -1;
  }
  const made = CELLS - 4 - (cells.reduce((n, v) => n + (v === 0 ? 1 : 0), 0));
  const random = mulberry32(state.seed + made);
  if (state.level === 'easy') {
    return chooseEasy(cells, moves, random);
  }
  if (state.level === 'medium') {
    return chooseMedium(cells, moves, random);
  }
  return chooseHard(cells, moves, random);
}

/**
 * The state after the computer's next move, or null when it is not its turn (or the game is over). One call
 * is one disc; when she has no move the app simply calls again.
 */
export function settle(state: ReversiState): ReversiState | null {
  if (state.turn !== 'computer') {
    return null;
  }
  const square = computerChoice(state);
  if (square < 0) {
    return null;
  }
  const cells = toCells(state.board);
  const flipped = play(cells, square, L);
  const next = advance(cells, 'computer');
  return { ...state, board: toBoard(cells), turn: next.turn, last: square, flipped, note: next.note };
}

// --- Saving ---------------------------------------------------------------------------------------------

/** The save, without `g` and `seed` (the codec adds those). */
export function encodeReversi(state: ReversiState): Record<string, unknown> {
  return {
    v: state.level,
    b: state.board,
    t: state.turn === 'player' ? 'p' : 'c',
    l: state.last,
    f: [...state.flipped],
    n: NOTES.indexOf(state.note),
  };
}

/** Rebuilds a game from its save. Throws if anything in it is damaged or doesn't fit together. */
export function decodeReversi(raw: Record<string, unknown>, seed: number): ReversiState {
  const level = raw.v as ReversiLevel;
  if (!LEVELS.includes(level)) {
    throw new Error('Saved Reversi game has an unknown level');
  }
  const board = raw.b;
  if (typeof board !== 'string' || board.length !== CELLS) {
    throw new Error('Saved Reversi board has the wrong length');
  }
  let discs = 0;
  for (const ch of board) {
    if (ch === DARK || ch === LIGHT) {
      discs++;
    } else if (ch !== EMPTY) {
      throw new Error('Saved Reversi board has a bad square');
    }
  }
  if (discs < 4) {
    throw new Error('Saved Reversi board has too few discs');
  }
  let turn: ReversiTurn;
  if (raw.t === 'p') {
    turn = 'player';
  } else if (raw.t === 'c') {
    turn = 'computer';
  } else {
    throw new Error('Saved Reversi game has a bad turn');
  }
  const last = raw.l;
  if (typeof last !== 'number' || !Number.isInteger(last) || last < -1 || last >= CELLS) {
    throw new Error('Saved Reversi game has a bad last move');
  }
  if (last >= 0 && board[last] === EMPTY) {
    throw new Error('Saved Reversi last move is on an empty square');
  }
  if (last < 0 && discs !== 4) {
    throw new Error('Saved Reversi game is missing its last move');
  }
  const flippedRaw = raw.f;
  if (!Array.isArray(flippedRaw) || flippedRaw.length > 19) {
    throw new Error('Saved Reversi game has bad turned discs');
  }
  const flipped: number[] = [];
  for (const sq of flippedRaw) {
    if (typeof sq !== 'number' || !Number.isInteger(sq) || sq < 0 || sq >= CELLS || sq === last || board[sq] === EMPTY || flipped.includes(sq)) {
      throw new Error('Saved Reversi game has bad turned discs');
    }
    flipped.push(sq);
  }
  if (last < 0 && flipped.length > 0) {
    throw new Error('Saved Reversi game has turned discs but no move');
  }
  const note = NOTES[raw.n as number];
  if (note === undefined) {
    throw new Error('Saved Reversi game has a bad note');
  }
  // The turn has to make sense: whoever is to move can move, unless the game is over (then it is hers).
  const cells = toCells(board);
  const darkCan = hasMove(cells, D);
  const lightCan = hasMove(cells, L);
  if (turn === 'computer' && !lightCan) {
    throw new Error('Saved Reversi game has the computer to move with no move');
  }
  if (turn === 'player' && !darkCan && lightCan) {
    throw new Error('Saved Reversi game has her to move with no move');
  }
  if (note === 'computerPass' && turn !== 'player') {
    throw new Error('Saved Reversi note does not fit the turn');
  }
  if (note === 'playerPass' && turn !== 'computer') {
    throw new Error('Saved Reversi note does not fit the turn');
  }
  return { game: 'reversi', seed, level, board, turn, last, flipped, note };
}
