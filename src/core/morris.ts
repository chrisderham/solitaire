// Nine Men's Morris against the computer. 24 points on three squares, one inside another, joined at
// the middle of each side. Each side has nine pieces: they are placed one at a time, then moved
// along the lines. Three in a line (a mill) lets that side take one of the other side's pieces off
// the board. With three pieces left a side may jump to any empty point. Fewer than three pieces, or
// no move to make, loses. She (barn red) moves first; the computer plays cream.

import { mulberry32 } from './cards';

export type MorrisLevel = 'easy' | 'medium' | 'hard';
export const LEVELS: readonly MorrisLevel[] = ['easy', 'medium', 'hard'];

export type Side = 'player' | 'computer';

/** One character per point: her piece, the computer's piece, or nothing. */
export const PLAYER = 'p';
export const COMPUTER = 'c';
export const EMPTY = '.';

export const POINTS = 24;
/** Pieces each side starts with. */
export const PIECES = 9;
/** Moves in a row, in the moving stage, with no piece taken, that make a draw. */
export const DRAW_QUIET = 50;

export interface MorrisState {
  readonly game: 'morris';
  readonly seed: number;
  readonly level: MorrisLevel;
  /** POINTS characters of PLAYER, COMPUTER and EMPTY. Point = ring * 8 + k (see POINT_XY). */
  readonly board: string;
  /** Pieces still to be placed: [hers, the computer's]. */
  readonly inHand: readonly [number, number];
  /** Whose turn it is (also whose it is to take a piece, when `taking`). */
  readonly turn: Side;
  /** The side to move has just made a mill and must now take one of the other side's pieces. */
  readonly taking: boolean;
  /** Moves made in the moving stage since the last piece was taken. */
  readonly quiet: number;
  /** Placements and moves made so far (a take does not count). */
  readonly ply: number;
  /** The last placement or move, for highlighting: from is -1 for a placement. */
  readonly last: { readonly from: number; readonly to: number } | null;
}

// --- The board -----------------------------------------------------------------------------------

/**
 * Point = ring * 8 + k. Ring 0 is the outer square, 2 the inner one. k runs clockwise from the
 * top left: 0 corner, 1 top middle, 2 corner, 3 right middle, 4 corner, 5 bottom middle, 6 corner,
 * 7 left middle.
 */
const K_STEPS: readonly (readonly [number, number])[] = [
  [-1, -1],
  [0, -1],
  [1, -1],
  [1, 0],
  [1, 1],
  [0, 1],
  [-1, 1],
  [-1, 0],
];

/** Each point's [column, row] on a 7 x 7 grid, 0..6. */
export const POINT_XY: readonly (readonly [number, number])[] = Array.from({ length: POINTS }, (_, i) => {
  const ring = Math.floor(i / 8);
  const [dx, dy] = K_STEPS[i % 8];
  const reach = 3 - ring;
  return [3 + dx * reach, 3 + dy * reach] as const;
});

/** The points a piece can slide to from each point. */
export const ADJACENT: readonly (readonly number[])[] = (() => {
  const table: number[][] = Array.from({ length: POINTS }, () => []);
  for (let ring = 0; ring < 3; ring++) {
    for (let k = 0; k < 8; k++) {
      const point = ring * 8 + k;
      table[point].push(ring * 8 + ((k + 1) % 8), ring * 8 + ((k + 7) % 8));
      if (k % 2 === 1) {
        if (ring > 0) {
          table[point].push((ring - 1) * 8 + k);
        }
        if (ring < 2) {
          table[point].push((ring + 1) * 8 + k);
        }
      }
    }
  }
  return table;
})();

/** The 16 lines of three: four sides of each square, and four lines across the middles. */
export const MILLS: readonly (readonly [number, number, number])[] = (() => {
  const lines: [number, number, number][] = [];
  for (let ring = 0; ring < 3; ring++) {
    for (const k of [0, 2, 4, 6]) {
      lines.push([ring * 8 + k, ring * 8 + k + 1, ring * 8 + ((k + 2) % 8)]);
    }
  }
  for (const k of [1, 3, 5, 7]) {
    lines.push([k, 8 + k, 16 + k]);
  }
  return lines;
})();

/** For each point, the indexes (into MILLS) of the two lines through it. */
export const MILLS_AT: readonly (readonly number[])[] = (() => {
  const table: number[][] = Array.from({ length: POINTS }, () => []);
  MILLS.forEach((line, index) => {
    for (const point of line) {
      table[point].push(index);
    }
  });
  return table;
})();

// --- Small helpers ---------------------------------------------------------------------------------

export function otherSide(side: Side): Side {
  if (side === 'player') {
    return 'computer';
  }
  return 'player';
}

export function charOf(side: Side): string {
  if (side === 'player') {
    return PLAYER;
  }
  return COMPUTER;
}

export function handOf(state: MorrisState, side: Side): number {
  if (side === 'player') {
    return state.inHand[0];
  }
  return state.inHand[1];
}

export function countOn(board: string, ch: string): number {
  let count = 0;
  for (let i = 0; i < board.length; i++) {
    if (board[i] === ch) {
      count++;
    }
  }
  return count;
}

/** Pieces a side still has: on the board and in hand. */
export function totalOf(state: MorrisState, side: Side): number {
  return countOn(state.board, charOf(side)) + handOf(state, side);
}

/** True when the side has placed everything and has exactly three pieces: it may jump. */
export function canFly(state: MorrisState, side: Side): boolean {
  return handOf(state, side) === 0 && countOn(state.board, charOf(side)) === 3;
}

/** The lines (indexes into MILLS) through `point` that are three of the same piece. */
export function millsThrough(board: string, point: number): number[] {
  const ch = board[point];
  const found: number[] = [];
  if (ch === undefined || ch === EMPTY) {
    return found;
  }
  for (const index of MILLS_AT[point]) {
    const [a, b, c] = MILLS[index];
    if (board[a] === ch && board[b] === ch && board[c] === ch) {
      found.push(index);
    }
  }
  return found;
}

/** True when the piece at `point` is part of a mill. */
export function inMill(board: string, point: number): boolean {
  return millsThrough(board, point).length > 0;
}

/** Where a piece at `from` can go: its empty neighbours, or any empty point when it may jump. */
function targetsFrom(board: string, from: number, fly: boolean): number[] {
  const found: number[] = [];
  if (fly) {
    for (let i = 0; i < POINTS; i++) {
      if (board[i] === EMPTY) {
        found.push(i);
      }
    }
    return found;
  }
  for (const next of ADJACENT[from]) {
    if (board[next] === EMPTY) {
      found.push(next);
    }
  }
  return found;
}

function withChar(board: string, index: number, ch: string): string {
  return board.slice(0, index) + ch + board.slice(index + 1);
}

// --- Rules -----------------------------------------------------------------------------------------

export function newMorris(seed: number, level: MorrisLevel = LEVELS[0]): MorrisState {
  return {
    game: 'morris',
    seed,
    level,
    board: EMPTY.repeat(POINTS),
    inHand: [PIECES, PIECES],
    turn: 'player',
    taking: false,
    quiet: 0,
    ply: 0,
    last: null,
  };
}

/** True when the side to move has a legal placement or move. */
function hasMove(state: MorrisState): boolean {
  const side = state.turn;
  if (handOf(state, side) > 0) {
    return state.board.includes(EMPTY);
  }
  const ch = charOf(side);
  const fly = canFly(state, side);
  for (let from = 0; from < POINTS; from++) {
    if (state.board[from] === ch && targetsFrom(state.board, from, fly).length > 0) {
      return true;
    }
  }
  return false;
}

/** The winner ('draw' for a draw), or null while the game goes on. */
export function outcome(state: MorrisState): Side | 'draw' | null {
  for (const side of ['player', 'computer'] as const) {
    if (handOf(state, side) === 0 && countOn(state.board, charOf(side)) < 3) {
      return otherSide(side);
    }
  }
  if (!state.taking && !hasMove(state)) {
    return otherSide(state.turn);
  }
  if (state.quiet >= DRAW_QUIET) {
    return 'draw';
  }
  return null;
}

export function isWon(state: MorrisState): boolean {
  return outcome(state) === 'player';
}

export function isLost(state: MorrisState): boolean {
  return outcome(state) === 'computer';
}

export function isDraw(state: MorrisState): boolean {
  return outcome(state) === 'draw';
}

export function deadEnd(state: MorrisState): boolean {
  return isLost(state) || isDraw(state);
}

/** The pieces the side to move may take, when it has just made a mill. */
export function takeable(state: MorrisState): number[] {
  if (!state.taking) {
    return [];
  }
  const victim = charOf(otherSide(state.turn));
  const all: number[] = [];
  const free: number[] = [];
  for (let i = 0; i < POINTS; i++) {
    if (state.board[i] === victim) {
      all.push(i);
      if (!inMill(state.board, i)) {
        free.push(i);
      }
    }
  }
  if (free.length > 0) {
    return free;
  }
  return all;
}

/** What follows a placement or move to `to`: a mill to take from, or the other side's turn. */
function advance(
  state: MorrisState,
  board: string,
  inHand: readonly [number, number],
  from: number,
  to: number,
  moved: boolean,
): MorrisState {
  const base: MorrisState = {
    ...state,
    board,
    inHand,
    last: { from, to },
    ply: state.ply + 1,
    quiet: moved ? state.quiet + 1 : state.quiet,
  };
  if (millsThrough(board, to).length > 0) {
    const waiting: MorrisState = { ...base, taking: true };
    if (takeable(waiting).length > 0) {
      return waiting;
    }
  }
  return { ...base, turn: otherSide(state.turn) };
}

/** The side to move puts a piece on `point` (any side: the computer uses it too). */
function placeFor(state: MorrisState, point: number): MorrisState | null {
  if (state.taking) {
    return null;
  }
  const side = state.turn;
  if (handOf(state, side) === 0 || !Number.isInteger(point) || state.board[point] !== EMPTY) {
    return null;
  }
  const hands: [number, number] = [state.inHand[0], state.inHand[1]];
  if (side === 'player') {
    hands[0]--;
  } else {
    hands[1]--;
  }
  return advance(state, withChar(state.board, point, charOf(side)), hands, -1, point, false);
}

/** The side to move slides (or jumps) the piece at `from` to `to`. */
function moveFor(state: MorrisState, from: number, to: number): MorrisState | null {
  if (state.taking) {
    return null;
  }
  const side = state.turn;
  const ch = charOf(side);
  if (handOf(state, side) > 0 || !Number.isInteger(from) || state.board[from] !== ch) {
    return null;
  }
  if (!targetsFrom(state.board, from, canFly(state, side)).includes(to)) {
    return null;
  }
  const board = withChar(withChar(state.board, from, EMPTY), to, ch);
  return advance(state, board, state.inHand, from, to, true);
}

/** The side to move takes the piece at `point`. */
function takeFor(state: MorrisState, point: number): MorrisState | null {
  if (!takeable(state).includes(point)) {
    return null;
  }
  return {
    ...state,
    board: withChar(state.board, point, EMPTY),
    taking: false,
    quiet: 0,
    turn: otherSide(state.turn),
  };
}

/** Her placing: the state after she puts a piece on `point`, or null when she can't. */
export function placeAt(state: MorrisState, point: number): MorrisState | null {
  if (state.turn !== 'player' || outcome(state) !== null) {
    return null;
  }
  return placeFor(state, point);
}

/** Her moving: the state after she slides (or, with three left, jumps) the piece at `from` to `to`. */
export function moveFrom(state: MorrisState, from: number, to: number): MorrisState | null {
  if (state.turn !== 'player' || outcome(state) !== null) {
    return null;
  }
  return moveFor(state, from, to);
}

/** Her taking, after her mill: the state after she takes the computer's piece at `point`. */
export function take(state: MorrisState, point: number): MorrisState | null {
  if (state.turn !== 'player' || outcome(state) !== null) {
    return null;
  }
  return takeFor(state, point);
}

/** Where her piece at `point` can go right now (empty when it can't move at all). */
export function movesFor(state: MorrisState, point: number): number[] {
  if (
    state.turn !== 'player' ||
    state.taking ||
    handOf(state, 'player') > 0 ||
    state.board[point] !== PLAYER ||
    outcome(state) !== null
  ) {
    return [];
  }
  return targetsFrom(state.board, point, canFly(state, 'player'));
}

// --- The computer ----------------------------------------------------------------------------------

/** Every placement or move of the side to move; the ones that make a mill come first. */
function rawMoves(state: MorrisState): MorrisState[] {
  const side = state.turn;
  const ch = charOf(side);
  const plain: MorrisState[] = [];
  const mills: MorrisState[] = [];
  const add = (next: MorrisState | null): void => {
    if (next === null) {
      return;
    }
    if (next.taking) {
      mills.push(next);
    } else {
      plain.push(next);
    }
  };
  if (handOf(state, side) > 0) {
    for (let point = 0; point < POINTS; point++) {
      if (state.board[point] === EMPTY) {
        add(placeFor(state, point));
      }
    }
  } else {
    const fly = canFly(state, side);
    for (let from = 0; from < POINTS; from++) {
      if (state.board[from] === ch) {
        for (const to of targetsFrom(state.board, from, fly)) {
          add(moveFor(state, from, to));
        }
      }
    }
  }
  return mills.concat(plain);
}

function takesOf(state: MorrisState): MorrisState[] {
  const found: MorrisState[] = [];
  for (const point of takeable(state)) {
    const next = takeFor(state, point);
    if (next !== null) {
      found.push(next);
    }
  }
  return found;
}

interface Option {
  /** What the computer does now: a placement or move (possibly waiting to take), or the take itself. */
  readonly partial: MorrisState;
  /** The whole turn, with the take, for the search. */
  readonly full: MorrisState;
}

function optionsOf(state: MorrisState): Option[] {
  const found: Option[] = [];
  if (state.taking) {
    for (const next of takesOf(state)) {
      found.push({ partial: next, full: next });
    }
    return found;
  }
  for (const raw of rawMoves(state)) {
    if (raw.taking) {
      for (const next of takesOf(raw)) {
        found.push({ partial: raw, full: next });
      }
    } else {
      found.push({ partial: raw, full: raw });
    }
  }
  return found;
}

/** Counts, for one colour: lines of three, and lines of two with the third point empty. */
function lineCounts(board: string, ch: string): { mills: number; twos: number } {
  let mills = 0;
  let twos = 0;
  for (const [a, b, c] of MILLS) {
    let mine = 0;
    let empty = 0;
    for (const point of [a, b, c]) {
      if (board[point] === ch) {
        mine++;
      } else if (board[point] === EMPTY) {
        empty++;
      }
    }
    if (mine === 3) {
      mills++;
    } else if (mine === 2 && empty === 1) {
      twos++;
    }
  }
  return { mills, twos };
}

/** The position from `me`'s side: pieces, mills, two-in-a-rows and blocked pieces. */
function evaluate(state: MorrisState, me: Side): number {
  const board = state.board;
  const mine = charOf(me);
  const theirs = charOf(otherSide(me));
  const moving = state.inHand[0] === 0 && state.inHand[1] === 0;
  let myBlocked = 0;
  let theirBlocked = 0;
  if (moving) {
    for (let i = 0; i < POINTS; i++) {
      const ch = board[i];
      if (ch === EMPTY) {
        continue;
      }
      let stuck = true;
      for (const next of ADJACENT[i]) {
        if (board[next] === EMPTY) {
          stuck = false;
          break;
        }
      }
      if (stuck) {
        if (ch === mine) {
          myBlocked++;
        } else {
          theirBlocked++;
        }
      }
    }
  }
  const my = lineCounts(board, mine);
  const their = lineCounts(board, theirs);
  const pieces = totalOf(state, me) - totalOf(state, otherSide(me));
  return 14 * pieces + 7 * (my.mills - their.mills) + 4 * (my.twos - their.twos) + 3 * (theirBlocked - myBlocked);
}

const WIN = 10000;
/** Depth 3 always finishes; depth 4 is tried while the search stays under this many positions. */
const DEEPER_BUDGET = 30000;

interface Budget {
  nodes: number;
  readonly limit: number;
}

const OUT_OF_TIME = new Error('search budget used up');

/** Negamax with alpha-beta from the point of view of the side to move; a move that makes a mill includes its take. */
function search(state: MorrisState, depth: number, alpha: number, beta: number, budget: Budget): number {
  budget.nodes++;
  if (budget.nodes > budget.limit) {
    throw OUT_OF_TIME;
  }
  const side = state.turn;
  const other = otherSide(side);
  if (handOf(state, side) === 0 && countOn(state.board, charOf(side)) < 3) {
    return -WIN - depth;
  }
  if (handOf(state, other) === 0 && countOn(state.board, charOf(other)) < 3) {
    return WIN + depth;
  }
  if (state.quiet >= DRAW_QUIET) {
    return 0;
  }
  if (depth === 0) {
    return evaluate(state, side);
  }
  let found = false;
  let best = -Infinity;
  for (const raw of rawMoves(state)) {
    const kids = raw.taking ? takesOf(raw) : [raw];
    for (const kid of kids) {
      found = true;
      const score = -search(kid, depth - 1, -beta, -alpha, budget);
      if (score > best) {
        best = score;
      }
      if (best > alpha) {
        alpha = best;
      }
      if (alpha >= beta) {
        return best;
      }
    }
  }
  if (!found) {
    return -WIN - depth;
  }
  return best;
}

/** Scores every option for the side to move at `depth`; throws when the budget runs out. */
function scoreOptions(options: readonly Option[], depth: number, budget: Budget): number[] {
  const scores: number[] = [];
  let best = -Infinity;
  for (const option of options) {
    // Searching just above best - 1 gives every move that ties the best its exact score.
    const score = -search(option.full, depth - 1, -Infinity, 1 - best, budget);
    scores.push(score);
    if (score > best) {
      best = score;
    }
  }
  return scores;
}

function pick<T>(items: readonly T[], random: () => number): T {
  return items[Math.floor(random() * items.length)];
}

function chooseHard(options: Option[], random: () => number): Option {
  if (options.length === 1) {
    return options[0];
  }
  let ordered = options;
  let scores: number[] | null = null;
  for (let depth = 3; depth <= 4; depth++) {
    const budget: Budget = { nodes: 0, limit: depth === 3 ? Infinity : DEEPER_BUDGET };
    try {
      const got = scoreOptions(ordered, depth, budget);
      // The best first makes the next, deeper search prune more.
      const order = got.map((_, i) => i).sort((a, b) => got[b] - got[a]);
      ordered = order.map((i) => ordered[i]);
      scores = order.map((i) => got[i]);
    } catch (error) {
      if (error !== OUT_OF_TIME) {
        throw error;
      }
      break;
    }
  }
  const top = Math.max(...(scores as number[]));
  const tied: Option[] = [];
  (scores as number[]).forEach((score, i) => {
    if (score === top) {
      tied.push(ordered[i]);
    }
  });
  // Pick among ties from a fixed order, so the same game always picks the same way.
  tied.sort((a, b) => keyOf(a.full).localeCompare(keyOf(b.full)));
  return pick(tied, random);
}

function keyOf(state: MorrisState): string {
  return `${state.board}|${state.last?.from}|${state.last?.to}`;
}

/** Whether the other side could make a mill with its very next placement or move. */
function threatens(state: MorrisState, side: Side): boolean {
  const probe: MorrisState = { ...state, taking: false, turn: side };
  return rawMoves(probe).some((next) => next.taking);
}

function chooseMedium(state: MorrisState, options: Option[], random: () => number): Option {
  const mine = charOf(state.turn);
  const theirs = charOf(otherSide(state.turn));
  const seen = new Set<string>();
  const scored: { option: Option; score: number }[] = [];
  for (const option of options) {
    const raw = option.partial;
    const key = keyOf(raw);
    if (seen.has(key)) {
      continue;
    }
    seen.add(key);
    let score = 0;
    if (raw.taking) {
      score += 100;
    } else if (threatens(raw, otherSide(state.turn))) {
      score -= 60;
    }
    const my = lineCounts(raw.board, mine);
    const their = lineCounts(raw.board, theirs);
    score += 4 * (my.twos - their.twos) + 2 * my.mills;
    scored.push({ option, score });
  }
  const top = Math.max(...scored.map((s) => s.score));
  return pick(
    scored.filter((s) => s.score === top),
    random,
  ).option;
}

/** Whether taking the piece at `point` would break one of her lines of two. */
function inOpenTwo(board: string, point: number, ch: string): boolean {
  for (const index of MILLS_AT[point]) {
    let mine = 0;
    let empty = 0;
    for (const p of MILLS[index]) {
      if (board[p] === ch) {
        mine++;
      } else if (board[p] === EMPTY) {
        empty++;
      }
    }
    if (mine === 2 && empty === 1) {
      return true;
    }
  }
  return false;
}

function chooseTakeMedium(state: MorrisState, options: Option[], random: () => number): Option {
  const victim = charOf(otherSide(state.turn));
  const points = takeable(state);
  const threats = points.filter((p) => inOpenTwo(state.board, p, victim));
  const from = threats.length > 0 ? threats : points;
  const chosen = pick(from, random);
  const found = options.find((o) => o.partial.board[chosen] === EMPTY);
  return found ?? options[0];
}

/**
 * The computer's next visible step, or null when it is not its turn or the game is over. A step is
 * one placement or move; when that makes a mill, the next call takes one of her pieces.
 */
export function settle(state: MorrisState): MorrisState | null {
  if (state.turn !== 'computer' || outcome(state) !== null) {
    return null;
  }
  const options = optionsOf(state);
  if (options.length === 0) {
    return null;
  }
  const random = mulberry32(state.seed + state.ply);
  if (state.level === 'easy') {
    if (state.taking) {
      return pick(options, random).partial;
    }
    const mills = options.filter((o) => o.partial.taking);
    if (mills.length > 0) {
      return pick(mills, random).partial;
    }
    return pick(options, random).partial;
  }
  if (state.level === 'medium') {
    if (state.taking) {
      return chooseTakeMedium(state, options, random).partial;
    }
    return chooseMedium(state, options, random).partial;
  }
  return chooseHard(options, random).partial;
}

// --- Saving ----------------------------------------------------------------------------------------

/** The save, without `g` and `seed` (the codec adds those). */
export function encodeMorris(state: MorrisState): Record<string, unknown> {
  let last: number[] | null = null;
  if (state.last) {
    last = [state.last.from, state.last.to];
  }
  let turn = 'p';
  if (state.turn === 'computer') {
    turn = 'c';
  }
  let taking = 0;
  if (state.taking) {
    taking = 1;
  }
  return {
    v: state.level,
    b: state.board,
    h: [state.inHand[0], state.inHand[1]],
    t: turn,
    k: taking,
    q: state.quiet,
    n: state.ply,
    l: last,
  };
}

function isCount(value: unknown, max: number): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= max;
}

/** Rebuilds a game from its save. Throws if anything in it is damaged or doesn't fit together. */
export function decodeMorris(raw: Record<string, unknown>, seed: number): MorrisState {
  const level = raw.v as MorrisLevel;
  if (!LEVELS.includes(level)) {
    throw new Error('Saved Nine Men’s Morris game has an unknown level');
  }
  const board = raw.b;
  if (typeof board !== 'string' || board.length !== POINTS || !/^[pc.]+$/.test(board)) {
    throw new Error('Saved Nine Men’s Morris board is damaged');
  }
  const hands = raw.h;
  if (!Array.isArray(hands) || hands.length !== 2 || !isCount(hands[0], PIECES) || !isCount(hands[1], PIECES)) {
    throw new Error('Saved Nine Men’s Morris pieces in hand are damaged');
  }
  const inHand: [number, number] = [hands[0], hands[1]];
  if (countOn(board, PLAYER) + inHand[0] > PIECES || countOn(board, COMPUTER) + inHand[1] > PIECES) {
    throw new Error('Saved Nine Men’s Morris game has too many pieces');
  }
  if (raw.t !== 'p' && raw.t !== 'c') {
    throw new Error('Saved Nine Men’s Morris game has no turn');
  }
  let turn: Side = 'player';
  if (raw.t === 'c') {
    turn = 'computer';
  }
  if (raw.k !== 0 && raw.k !== 1) {
    throw new Error('Saved Nine Men’s Morris game has a bad taking flag');
  }
  const taking = raw.k === 1;
  const quiet = raw.q;
  if (!isCount(quiet, DRAW_QUIET)) {
    throw new Error('Saved Nine Men’s Morris quiet count is damaged');
  }
  const ply = raw.n;
  if (!isCount(ply, 100000)) {
    throw new Error('Saved Nine Men’s Morris move count is damaged');
  }
  if (quiet > 0 && (inHand[0] !== 0 || inHand[1] !== 0)) {
    throw new Error('Saved Nine Men’s Morris quiet count does not fit the stage');
  }
  // While pieces are being placed she places first, so the computer has the same or one more to place.
  const gap = inHand[1] - inHand[0];
  const moving = inHand[0] === 0 && inHand[1] === 0;
  let fits = false;
  if (turn === 'player' && !taking) {
    fits = gap === 0;
  } else if (turn === 'computer' && !taking) {
    fits = gap === 1 || (gap === 0 && moving);
  } else if (turn === 'player') {
    fits = gap === 1 || (gap === 0 && moving);
  } else {
    fits = gap === 0;
  }
  if (!fits) {
    throw new Error('Saved Nine Men’s Morris pieces in hand do not fit whose turn it is');
  }
  let last: { from: number; to: number } | null = null;
  if (raw.l !== null && raw.l !== undefined) {
    const pair = raw.l;
    if (
      !Array.isArray(pair) ||
      pair.length !== 2 ||
      typeof pair[0] !== 'number' ||
      typeof pair[1] !== 'number' ||
      !Number.isInteger(pair[0]) ||
      !Number.isInteger(pair[1]) ||
      pair[0] < -1 ||
      pair[0] >= POINTS ||
      pair[1] < 0 ||
      pair[1] >= POINTS
    ) {
      throw new Error('Saved Nine Men’s Morris last move is damaged');
    }
    last = { from: pair[0], to: pair[1] };
  }
  const state: MorrisState = { game: 'morris', seed, level, board, inHand, turn, taking, quiet, ply, last };
  if (taking && takeable(state).length === 0) {
    throw new Error('Saved Nine Men’s Morris game waits to take a piece that is not there');
  }
  return state;
}
