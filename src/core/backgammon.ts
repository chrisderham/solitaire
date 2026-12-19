// Backgammon against the computer. 24 points, 15 checkers each. She plays barn red and moves from point 24
// down to point 1, then bears off from her home board (points 1 to 6); the computer plays cream and moves the
// other way. She rolls first. A lone checker can be hit and goes to the bar; a point with two or more checkers
// is blocked. No doubling cube and no gammons: the first side to bear off all 15 wins.
//
// A computer turn is a handful of visible steps (see `settle`): it rolls and plans its whole move in the first
// step, then makes one checker's move per step, then hands back to her.

import { mulberry32, shuffle } from './cards';

export type BackgammonLevel = 'easy' | 'medium' | 'hard';
export const LEVELS: readonly BackgammonLevel[] = ['easy', 'medium', 'hard'];

/** A move starts on a point (0..23, point 1 is index 0) or on the bar, and ends on a point or off the board. */
export const BAR = 24;
export const OFF = -1;
export const POINTS = 24;
export const CHECKERS = 15;

/** 'p' is the player (barn red), 'c' the computer (cream). */
export type Side = 'p' | 'c';

/** Why the turn is where it is: nothing special, or the computer could not use all its dice. */
export type BackgammonNote = 'none' | 'computerBlocked';
const NOTES: readonly BackgammonNote[] = ['none', 'computerBlocked'];

/** One checker moved one die's worth, in board coordinates (BAR, OFF and 0..23 whoever moves). */
export interface Move {
  readonly from: number;
  readonly to: number;
  readonly die: number;
}

export interface BackgammonState {
  readonly game: 'backgammon';
  readonly seed: number;
  readonly level: BackgammonLevel;
  /** 24 counts, index 0 = point 1: positive = her checkers, negative = the computer's. */
  readonly points: readonly number[];
  /** Checkers on the bar: [hers, the computer's]. */
  readonly bar: readonly [number, number];
  /** Checkers borne off: [hers, the computer's]. */
  readonly off: readonly [number, number];
  readonly turn: Side;
  /** The two dice faces shown this turn (whoever's turn it is), or null before she rolls. */
  readonly rolled: readonly [number, number] | null;
  /** The dice still to use this turn, e.g. [6, 5], [4, 4, 4], or []. */
  readonly dice: readonly number[];
  /** How many rolls there have been (hers and the computer's). Roll n is always the same dice. */
  readonly rolls: number;
  /** The computer's moves still to make this turn (chosen when it rolled). */
  readonly plan: readonly Move[];
  /** The computer's moves in its latest turn, for highlighting. Cleared when anyone rolls. */
  readonly last: readonly Move[];
  readonly note: BackgammonNote;
}

// --- Dice -----------------------------------------------------------------------------------------------

/** Roll number `n` of a game: the same dice every time, so Undo can never fish for a better roll. */
export function rollDice(seed: number, n: number): [number, number] {
  const random = mulberry32((Math.imul(seed | 0, 0x9e3779b1) ^ Math.imul(n + 1, 0x85ebca6b)) >>> 0);
  return [1 + Math.floor(random() * 6), 1 + Math.floor(random() * 6)];
}

/** The dice to play with: doubles give four of the same number. */
export function expandDice(rolled: readonly [number, number]): number[] {
  if (rolled[0] === rolled[1]) {
    return [rolled[0], rolled[0], rolled[0], rolled[0]];
  }
  return [rolled[0], rolled[1]];
}

// --- The position, from one side's point of view --------------------------------------------------------

/**
 * A position as the side to move sees it, so one set of rules serves both sides: its own checkers are positive
 * and move DOWN from the bar (BAR = 24) to the points and off (OFF = -1). The other side is negative and moves
 * up. For the computer the board is mirrored (index i is the real index 23 - i) and the signs are swapped.
 */
interface Pos {
  readonly b: Int8Array;
  readonly bar: number;
  readonly off: number;
  /** The other side's checkers on the bar and borne off. */
  readonly obar: number;
  readonly ooff: number;
}

function posOf(state: BackgammonState, side: Side): Pos {
  const b = new Int8Array(POINTS);
  if (side === 'p') {
    for (let i = 0; i < POINTS; i++) {
      b[i] = state.points[i];
    }
    return { b, bar: state.bar[0], off: state.off[0], obar: state.bar[1], ooff: state.off[1] };
  }
  for (let i = 0; i < POINTS; i++) {
    b[i] = -state.points[POINTS - 1 - i];
  }
  return { b, bar: state.bar[1], off: state.off[1], obar: state.bar[0], ooff: state.off[0] };
}

/** The same position seen by the other side. */
function flip(pos: Pos): Pos {
  const b = new Int8Array(POINTS);
  for (let i = 0; i < POINTS; i++) {
    b[i] = -pos.b[POINTS - 1 - i];
  }
  return { b, bar: pos.obar, off: pos.ooff, obar: pos.bar, ooff: pos.off };
}

function keyOf(pos: Pos): string {
  let key = '';
  for (let i = 0; i < POINTS; i++) {
    key += String.fromCharCode(80 + pos.b[i]);
  }
  return key + String.fromCharCode(65 + pos.bar, 65 + pos.obar);
}

/**
 * Writes every legal single move of `die` as from, to pairs into `out`. `bound` only lets doubles play their
 * checkers from the highest point to the lowest (the same moves in another order are the same turn).
 */
function stepsOf(pos: Pos, die: number, bound: number, out: number[]): void {
  const b = pos.b;
  if (pos.bar > 0) {
    if (bound >= BAR) {
      const t = BAR - die;
      if (b[t] >= -1) {
        out.push(BAR, t);
      }
    }
    return;
  }
  let high = -1;
  for (let i = POINTS - 1; i >= 0; i--) {
    if (b[i] > 0) {
      high = i;
      break;
    }
  }
  const home = high <= 5;
  for (let f = Math.min(bound, POINTS - 1); f >= 0; f--) {
    if (b[f] <= 0) {
      continue;
    }
    const t = f - die;
    if (t >= 0) {
      if (b[t] >= -1) {
        out.push(f, t);
      }
    } else if (home && (t === -1 || f === high)) {
      // Bearing off: the exact die, or a bigger one from the highest occupied point.
      out.push(f, OFF);
    }
  }
}

function applyStep(pos: Pos, from: number, to: number): Pos {
  const b = pos.b.slice();
  let bar = pos.bar;
  let off = pos.off;
  let obar = pos.obar;
  if (from === BAR) {
    bar--;
  } else {
    b[from]--;
  }
  if (to === OFF) {
    off++;
  } else {
    if (b[to] === -1) {
      b[to] = 0;
      obar++;
    }
    b[to]++;
  }
  return { b, bar, off, obar, ooff: pos.ooff };
}

function without(dice: readonly number[], k: number): number[] {
  return dice.slice(0, k).concat(dice.slice(k + 1));
}

/** The most dice that can be played from here, in any order. */
function depthOf(pos: Pos, dice: readonly number[], memo: Map<string, number>): number {
  if (dice.length === 0) {
    return 0;
  }
  const key = `${keyOf(pos)}|${dice.join('')}`;
  const known = memo.get(key);
  if (known !== undefined) {
    return known;
  }
  let best = 0;
  const tried = new Set<number>();
  const steps: number[] = [];
  for (let k = 0; k < dice.length && best < dice.length; k++) {
    const die = dice[k];
    if (tried.has(die)) {
      continue;
    }
    tried.add(die);
    steps.length = 0;
    stepsOf(pos, die, BAR, steps);
    for (let s = 0; s < steps.length && best < dice.length; s += 2) {
      const v = 1 + depthOf(applyStep(pos, steps[s], steps[s + 1]), without(dice, k), memo);
      if (v > best) {
        best = v;
      }
    }
  }
  memo.set(key, best);
  return best;
}

/** The first moves that start a turn using as many dice as can be used (and the larger die if only one can). */
function firstMoves(pos: Pos, dice: readonly number[]): Move[] {
  const memo = new Map<string, number>();
  const found: { move: Move; depth: number }[] = [];
  const tried = new Set<number>();
  const steps: number[] = [];
  for (let k = 0; k < dice.length; k++) {
    const die = dice[k];
    if (tried.has(die)) {
      continue;
    }
    tried.add(die);
    steps.length = 0;
    stepsOf(pos, die, BAR, steps);
    for (let s = 0; s < steps.length; s += 2) {
      const depth = 1 + depthOf(applyStep(pos, steps[s], steps[s + 1]), without(dice, k), memo);
      found.push({ move: { from: steps[s], to: steps[s + 1], die }, depth });
    }
  }
  let most = 0;
  for (const f of found) {
    most = Math.max(most, f.depth);
  }
  if (most === 0) {
    return [];
  }
  let keep = found.filter((f) => f.depth === most);
  if (most === 1 && dice.length === 2 && dice[0] !== dice[1]) {
    const big = Math.max(dice[0], dice[1]);
    const bigMoves = new Set<number>();
    for (const f of keep) {
      if (f.move.die === big) {
        bigMoves.add(f.move.from * 100 + f.move.to + 1);
      }
    }
    if (bigMoves.size > 0) {
      keep = keep.filter((f) => bigMoves.has(f.move.from * 100 + f.move.to + 1));
    }
  }
  return keep.map((f) => f.move);
}

interface Leaf {
  readonly moves: Move[];
  readonly pos: Pos;
}

/**
 * Every different way to play the dice that uses as many of them as can be used (and the larger die when only
 * one can be), one entry per resulting position. With no move at all, one entry with no moves.
 */
function sequences(pos: Pos, dice: readonly number[]): Leaf[] {
  const leaves: Leaf[] = [];
  let most = 0;
  const seen = new Set<string>();
  const doubles = dice.length > 1 && dice.every((d) => d === dice[0]);
  const walk = (cur: Pos, left: readonly number[], moves: Move[], bound: number): void => {
    const memo = `${keyOf(cur)}|${left.join('')}|${bound}`;
    if (seen.has(memo)) {
      return;
    }
    seen.add(memo);
    let moved = false;
    const tried = new Set<number>();
    const steps: number[] = [];
    for (let k = 0; k < left.length; k++) {
      const die = left[k];
      if (tried.has(die)) {
        continue;
      }
      tried.add(die);
      steps.length = 0;
      stepsOf(cur, die, bound, steps);
      for (let s = 0; s < steps.length; s += 2) {
        moved = true;
        const from = steps[s];
        const to = steps[s + 1];
        walk(applyStep(cur, from, to), without(left, k), moves.concat({ from, to, die }), doubles ? from : BAR);
      }
    }
    if (!moved) {
      most = Math.max(most, moves.length);
      leaves.push({ moves, pos: cur });
    }
  };
  walk(pos, dice, [], BAR);

  let keep = leaves.filter((l) => l.moves.length === most);
  if (most === 1 && dice.length === 2 && dice[0] !== dice[1]) {
    const big = Math.max(dice[0], dice[1]);
    if (keep.some((l) => l.moves[0].die === big)) {
      keep = keep.filter((l) => l.moves[0].die === big);
    }
  }
  const unique = new Map<string, Leaf>();
  for (const leaf of keep) {
    const key = keyOf(leaf.pos);
    if (!unique.has(key)) {
      unique.set(key, leaf);
    }
  }
  return [...unique.values()];
}

// --- The game -------------------------------------------------------------------------------------------

/** Her 15: 2 on point 24, 5 on 13, 3 on 8, 5 on 6. The computer's mirror them: 2 on 1, 5 on 12, 3 on 17, 5 on 19. */
const START_POINTS: readonly number[] = (() => {
  const points = new Array<number>(POINTS).fill(0);
  points[23] = 2;
  points[12] = 5;
  points[7] = 3;
  points[5] = 5;
  points[0] = -2;
  points[11] = -5;
  points[16] = -3;
  points[18] = -5;
  return points;
})();

export function newBackgammon(seed: number, level: BackgammonLevel = LEVELS[0]): BackgammonState {
  return {
    game: 'backgammon',
    seed,
    level,
    points: START_POINTS,
    bar: [0, 0],
    off: [0, 0],
    turn: 'p',
    rolled: null,
    dice: [],
    rolls: 0,
    plan: [],
    last: [],
    note: 'none',
  };
}

export function isWon(state: BackgammonState): boolean {
  return state.off[0] >= CHECKERS;
}

export function isLost(state: BackgammonState): boolean {
  return state.off[1] >= CHECKERS;
}

/** Backgammon has no draws. */
export function isDraw(_state: BackgammonState): boolean {
  return false;
}

export function isOver(state: BackgammonState): boolean {
  return isWon(state) || isLost(state);
}

/** The computer won: the app shows a banner beside Undo. */
export function deadEnd(state: BackgammonState): boolean {
  return isLost(state);
}

/** Pips still to travel (the sum of every checker's distance from bearing off; the bar counts 25). */
export function pipCount(state: BackgammonState, side: Side): number {
  let pips = 0;
  if (side === 'p') {
    pips = state.bar[0] * 25;
    for (let i = 0; i < POINTS; i++) {
      if (state.points[i] > 0) {
        pips += state.points[i] * (i + 1);
      }
    }
  } else {
    pips = state.bar[1] * 25;
    for (let i = 0; i < POINTS; i++) {
      if (state.points[i] < 0) {
        pips += -state.points[i] * (POINTS - i);
      }
    }
  }
  return pips;
}

/** She may roll: her turn, the dice not rolled yet, the game not over. */
export function canRoll(state: BackgammonState): boolean {
  return state.turn === 'p' && state.rolled === null && !isOver(state);
}

/** Her single moves allowed now, with the use-as-many-dice rule: none when it is not her move. */
export function legalMoves(state: BackgammonState): Move[] {
  if (state.turn !== 'p' || state.rolled === null || state.dice.length === 0 || isOver(state)) {
    return [];
  }
  const all = firstMoves(posOf(state, 'p'), state.dice);
  // The same move by two different dice (bearing off) is one move, made with the smaller die.
  const byMove = new Map<number, Move>();
  for (const m of all) {
    const key = m.from * 100 + m.to + 1;
    const known = byMove.get(key);
    if (!known || m.die < known.die) {
      byMove.set(key, m);
    }
  }
  return [...byMove.values()].sort((a, b) => b.from - a.from || b.to - a.to);
}

/** She has rolled but cannot move (or has no move left): the computer is about to roll. */
export function isStuck(state: BackgammonState): boolean {
  return state.turn === 'p' && state.rolled !== null && !isOver(state) && legalMoves(state).length === 0;
}

/** Applies one checker's move for `side` to the board, and uses up the die. */
function applyMove(state: BackgammonState, side: Side, m: Move): BackgammonState {
  const sign = side === 'p' ? 1 : -1;
  const me = side === 'p' ? 0 : 1;
  const other = 1 - me;
  const points = state.points.slice();
  const bar: [number, number] = [state.bar[0], state.bar[1]];
  const off: [number, number] = [state.off[0], state.off[1]];
  if (m.from === BAR) {
    bar[me]--;
  } else {
    points[m.from] -= sign;
  }
  if (m.to === OFF) {
    off[me]++;
  } else {
    if (points[m.to] === -sign) {
      points[m.to] = 0;
      bar[other]++;
    }
    points[m.to] += sign;
  }
  const dice = state.dice.slice();
  const at = dice.indexOf(m.die);
  if (at >= 0) {
    dice.splice(at, 1);
  }
  return { ...state, points, bar, off, dice };
}

/** Her roll: the state after she rolls, or null when she may not. */
export function roll(state: BackgammonState): BackgammonState | null {
  if (!canRoll(state)) {
    return null;
  }
  const rolled = rollDice(state.seed, state.rolls);
  return { ...state, rolled, dice: expandDice(rolled), rolls: state.rolls + 1, last: [], note: 'none' };
}

/** Her move of one checker by one die, or null when it is not allowed. `from` may be BAR, `to` may be OFF. */
export function move(state: BackgammonState, from: number, to: number): BackgammonState | null {
  const chosen = legalMoves(state).find((m) => m.from === from && m.to === to);
  if (!chosen) {
    return null;
  }
  return applyMove(state, 'p', chosen);
}

// --- Telling the computer's moves in board coordinates --------------------------------------------------

/** A move found in a side's own point of view, in board coordinates. */
function toBoard(m: Move, side: Side): Move {
  if (side === 'p') {
    return m;
  }
  let from = m.from;
  if (from !== BAR) {
    from = POINTS - 1 - from;
  }
  let to = m.to;
  if (to !== OFF) {
    to = POINTS - 1 - to;
  }
  return { from, to, die: m.die };
}

// --- The computer ---------------------------------------------------------------------------------------

/** How good a point is to hold, by index (point number - 1). */
const POINT_VALUE: readonly number[] = [
  1, 2.5, 3.5, 5, 6, 5, // her home board: the 1 point to the 6 point
  4.5, 3, 1.5, 1.5, 1.5, 1.5, // the bar point, the 8 point, the rest of the outer board
  1.5, 1, 1, 1, 1, 1, // the midpoint and the far outer board
  3, 4.5, 4, 2, 1.5, 2, // anchors in the other side's home board
];

/** How many of the 36 rolls hit a blot on point index `i` (the other side's checkers behind it). */
function shots(pos: Pos, i: number, deep: boolean): number {
  const b = pos.b;
  const sources: number[] = [];
  if (pos.obar > 0) {
    sources.push(-1);
  } else {
    for (let j = 0; j < i; j++) {
      if (b[j] < 0) {
        sources.push(j);
      }
    }
  }
  if (sources.length === 0) {
    return 0;
  }
  let hits = 0;
  for (let x = 1; x <= 6; x++) {
    for (let y = x; y <= 6; y++) {
      let hit = false;
      for (const j of sources) {
        const dist = i - j;
        if (dist === x || dist === y) {
          hit = true;
        } else if (deep) {
          if (x === y) {
            for (let k = 2; k <= 4 && !hit; k++) {
              if (dist === k * x) {
                let open = true;
                for (let m = 1; m < k; m++) {
                  if (b[j + m * x] >= 2) {
                    open = false;
                  }
                }
                hit = open;
              }
            }
          } else if (dist === x + y) {
            hit = b[j + x] < 2 || b[j + y] < 2;
          }
        }
        if (hit) {
          break;
        }
      }
      if (hit) {
        hits += x === y ? 1 : 2;
      }
    }
  }
  return hits;
}

/** How good the position is for the side whose view it is (bigger is better). `deep` looks harder at shots and primes. */
function evaluate(pos: Pos, deep: boolean): number {
  if (pos.off >= CHECKERS) {
    return 100000;
  }
  if (pos.ooff >= CHECKERS) {
    return -100000;
  }
  const b = pos.b;
  let ownPip = pos.bar * 25;
  let oppPip = pos.obar * 25;
  let lowOpp = pos.obar > 0 ? -1 : 99;
  let highOwn = pos.bar > 0 ? BAR : -1;
  for (let i = 0; i < POINTS; i++) {
    const v = b[i];
    if (v > 0) {
      ownPip += v * (i + 1);
      if (i > highOwn) {
        highOwn = i;
      }
    } else if (v < 0) {
      oppPip += -v * (POINTS - i);
      if (i < lowOpp) {
        lowOpp = i;
      }
    }
  }
  const score = oppPip - ownPip;
  if (highOwn <= lowOpp) {
    // No contact left: a pure race.
    return score;
  }

  let result = score;
  let oppHome = 0;
  for (let i = 18; i < POINTS; i++) {
    if (b[i] <= -2) {
      oppHome++;
    }
  }
  let ownHome = 0;
  for (let i = 0; i <= 5; i++) {
    if (b[i] >= 2) {
      ownHome++;
    }
  }
  result += pos.obar * (8 + 2 * ownHome);
  result -= pos.bar * (8 + 2 * oppHome);

  let run = 0;
  let runStart = 0;
  for (let i = 0; i <= POINTS; i++) {
    const v = i < POINTS ? b[i] : 0;
    if (v >= 2) {
      if (run === 0) {
        runStart = i;
      }
      run++;
      result += POINT_VALUE[i];
      if (v > 3) {
        result -= (v - 3) * 1.5;
      }
    } else {
      if (run >= 3) {
        let behind = pos.obar;
        for (let j = 0; j < runStart; j++) {
          if (b[j] < 0) {
            behind += -b[j];
          }
        }
        if (behind > 0) {
          result += (run - 2) * (run - 2) * (deep ? 3.5 : 2.5);
        }
      }
      run = 0;
    }
    if (v === 1) {
      const hit = shots(pos, i, deep);
      if (hit > 0) {
        let loss = POINTS - i + 10 + 3 * oppHome;
        if (i <= 5) {
          loss += 6;
        }
        result -= (hit / 36) * loss;
      }
    }
  }
  return result;
}

/** Hard: how good a leaf is once the other side has had its best reply over all 21 rolls. */
function afterReply(pos: Pos): number {
  const them = flip(pos);
  let total = 0;
  for (let x = 1; x <= 6; x++) {
    for (let y = x; y <= 6; y++) {
      const weight = x === y ? 1 : 2;
      const dice = x === y ? [x, x, x, x] : [x, y];
      let best = -Infinity;
      for (const reply of sequences(them, dice)) {
        const value = evaluate(reply.pos, true);
        if (value > best) {
          best = value;
        }
      }
      total += -best * weight;
    }
  }
  return total / 36;
}

const HARD_CANDIDATES = 10;

function chooseEasy(pos: Pos, leaves: readonly Leaf[], random: () => number): Leaf {
  // It always takes checkers off when it can.
  let mostOff = pos.off;
  for (const leaf of leaves) {
    mostOff = Math.max(mostOff, leaf.pos.off);
  }
  let pool = leaves;
  if (mostOff > pos.off) {
    pool = leaves.filter((l) => l.pos.off === mostOff);
  }
  if (random() < 0.5) {
    return pool[Math.floor(random() * pool.length)];
  }
  return chooseMedium(pool, random);
}

function chooseMedium(leaves: readonly Leaf[], random: () => number): Leaf {
  let best = leaves[0];
  let bestScore = -Infinity;
  for (const leaf of shuffle(leaves, random)) {
    const score = evaluate(leaf.pos, false);
    if (score > bestScore) {
      bestScore = score;
      best = leaf;
    }
  }
  return best;
}

function chooseHard(leaves: readonly Leaf[], random: () => number): Leaf {
  const scored = shuffle(leaves, random).map((leaf) => ({ leaf, score: evaluate(leaf.pos, true) }));
  scored.sort((a, b) => b.score - a.score);
  let best = scored[0].leaf;
  let bestValue = -Infinity;
  for (const entry of scored.slice(0, HARD_CANDIDATES)) {
    let value = entry.score * 0.15;
    if (entry.leaf.pos.off >= CHECKERS) {
      return entry.leaf;
    }
    value += afterReply(entry.leaf.pos);
    if (value > bestValue) {
      bestValue = value;
      best = entry.leaf;
    }
  }
  return best;
}

/**
 * The moves `side` would play with the dice still in `state.dice`, at `level`, in board coordinates. Empty when it
 * has no move. Deterministic: the same state gives the same plan.
 */
export function planFor(state: BackgammonState, side: Side, level: BackgammonLevel = state.level): Move[] {
  const pos = posOf(state, side);
  const leaves = sequences(pos, state.dice);
  if (leaves.length === 1) {
    return leaves[0].moves.map((m) => toBoard(m, side));
  }
  const random = mulberry32(state.seed + state.rolls * 31 + (side === 'p' ? 5 : 11));
  let chosen: Leaf;
  if (level === 'easy') {
    chosen = chooseEasy(pos, leaves, random);
  } else if (level === 'medium') {
    chosen = chooseMedium(leaves, random);
  } else {
    chosen = chooseHard(leaves, random);
  }
  return chosen.moves.map((m) => toBoard(m, side));
}

/**
 * The state after the next visible step of the computer's turn, or null when nothing is for the computer to do
 * (her turn and she still has a move or a roll to make, or the game is over). One call is one step:
 * 1. She has rolled and has no move left: the computer rolls and plans its whole turn.
 * 2. One checker of the plan moves.
 * 3. The plan is used up: back to her, not rolled yet.
 */
export function settle(state: BackgammonState): BackgammonState | null {
  if (isOver(state)) {
    return null;
  }
  if (state.turn === 'p') {
    if (state.rolled === null || legalMoves(state).length > 0) {
      return null;
    }
    const rolled = rollDice(state.seed, state.rolls);
    const base: BackgammonState = {
      ...state,
      turn: 'c',
      rolled,
      dice: expandDice(rolled),
      rolls: state.rolls + 1,
      plan: [],
      last: [],
      note: 'none',
    };
    return { ...base, plan: planFor(base, 'c') };
  }
  if (state.plan.length > 0) {
    const [next, ...rest] = state.plan;
    return { ...applyMove(state, 'c', next), plan: rest, last: [...state.last, next] };
  }
  let note: BackgammonNote = 'none';
  if (state.dice.length > 0) {
    note = 'computerBlocked';
  }
  return { ...state, turn: 'p', rolled: null, dice: [], plan: [], note };
}

// --- Saving ---------------------------------------------------------------------------------------------

function encodeMoves(moves: readonly Move[]): number[][] {
  return moves.map((m) => [m.from, m.to, m.die]);
}

/** The save, without `g` and `seed` (the codec adds those). */
export function encodeBackgammon(state: BackgammonState): Record<string, unknown> {
  let points = '';
  for (const v of state.points) {
    points += String.fromCharCode(63 + v);
  }
  return {
    v: state.level,
    p: points,
    a: [...state.bar],
    o: [...state.off],
    t: state.turn,
    r: state.rolled === null ? null : [...state.rolled],
    d: [...state.dice],
    n: state.rolls,
    q: encodeMoves(state.plan),
    l: encodeMoves(state.last),
    z: NOTES.indexOf(state.note),
  };
}

function wholeNumber(value: unknown, min: number, max: number, what: string): number {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < min || value > max) {
    throw new Error(`Saved Backgammon game has a bad ${what}`);
  }
  return value;
}

function decodeMoves(raw: unknown, what: string): Move[] {
  if (!Array.isArray(raw) || raw.length > 4) {
    throw new Error(`Saved Backgammon game has a bad ${what}`);
  }
  return raw.map((entry) => {
    if (!Array.isArray(entry) || entry.length !== 3) {
      throw new Error(`Saved Backgammon game has a bad ${what}`);
    }
    return {
      from: wholeNumber(entry[0], 0, BAR, what),
      to: wholeNumber(entry[1], OFF, POINTS - 1, what),
      die: wholeNumber(entry[2], 1, 6, what),
    };
  });
}

function decodePair(raw: unknown, what: string): [number, number] {
  if (!Array.isArray(raw) || raw.length !== 2) {
    throw new Error(`Saved Backgammon game has a bad ${what}`);
  }
  return [wholeNumber(raw[0], 0, CHECKERS, what), wholeNumber(raw[1], 0, CHECKERS, what)];
}

/** Rebuilds a game from its save. Throws if anything in it is damaged or doesn't fit together. */
export function decodeBackgammon(raw: Record<string, unknown>, seed: number): BackgammonState {
  const level = raw.v as BackgammonLevel;
  if (!LEVELS.includes(level)) {
    throw new Error('Saved Backgammon game has an unknown level');
  }
  const text = raw.p;
  if (typeof text !== 'string' || text.length !== POINTS) {
    throw new Error('Saved Backgammon board has the wrong length');
  }
  const points: number[] = [];
  let hers = 0;
  let theirs = 0;
  for (const ch of text) {
    const v = ch.charCodeAt(0) - 63;
    if (v < -CHECKERS || v > CHECKERS) {
      throw new Error('Saved Backgammon board has a bad point');
    }
    points.push(v);
    if (v > 0) {
      hers += v;
    } else {
      theirs -= v;
    }
  }
  const bar = decodePair(raw.a, 'bar');
  const off = decodePair(raw.o, 'borne-off count');
  if (hers + bar[0] + off[0] !== CHECKERS || theirs + bar[1] + off[1] !== CHECKERS) {
    throw new Error('Saved Backgammon board does not have 15 checkers a side');
  }
  if (off[0] === CHECKERS && off[1] === CHECKERS) {
    throw new Error('Saved Backgammon game has two winners');
  }
  if (raw.t !== 'p' && raw.t !== 'c') {
    throw new Error('Saved Backgammon game has a bad turn');
  }
  const turn: Side = raw.t;
  const rolls = wholeNumber(raw.n, 0, 100000, 'roll count');
  let rolled: [number, number] | null = null;
  if (raw.r !== null) {
    if (!Array.isArray(raw.r) || raw.r.length !== 2) {
      throw new Error('Saved Backgammon game has bad dice');
    }
    rolled = [wholeNumber(raw.r[0], 1, 6, 'die'), wholeNumber(raw.r[1], 1, 6, 'die')];
    if (rolls < 1) {
      throw new Error('Saved Backgammon game has dice but no roll');
    }
    const expected = rollDice(seed, rolls - 1);
    if (expected[0] !== rolled[0] || expected[1] !== rolled[1]) {
      throw new Error('Saved Backgammon dice do not fit the game');
    }
  }
  if (!Array.isArray(raw.d) || raw.d.length > 4) {
    throw new Error('Saved Backgammon game has bad dice left');
  }
  const dice = raw.d.map((d) => wholeNumber(d, 1, 6, 'die'));
  const plan = decodeMoves(raw.q, 'plan');
  const last = decodeMoves(raw.l, 'last moves');
  const note = NOTES[raw.z as number];
  if (note === undefined) {
    throw new Error('Saved Backgammon game has a bad note');
  }

  // The dice left must be some of the dice rolled.
  if (rolled === null) {
    if (dice.length > 0) {
      throw new Error('Saved Backgammon game has dice left but none rolled');
    }
  } else {
    const pool = expandDice(rolled);
    for (const d of dice) {
      const at = pool.indexOf(d);
      if (at < 0) {
        throw new Error('Saved Backgammon dice left do not fit the roll');
      }
      pool.splice(at, 1);
    }
  }
  if (turn === 'p') {
    if (plan.length > 0) {
      throw new Error('Saved Backgammon game has a plan on her turn');
    }
    if (rolled !== null && last.length > 0) {
      throw new Error('Saved Backgammon game has old moves after she rolled');
    }
    if (note === 'computerBlocked' && rolled !== null) {
      throw new Error('Saved Backgammon note does not fit the turn');
    }
  } else {
    if (rolled === null) {
      throw new Error('Saved Backgammon game has the computer to move without dice');
    }
    if (note !== 'none') {
      throw new Error('Saved Backgammon note does not fit the turn');
    }
    if (dice.length + last.length !== expandDice(rolled).length) {
      throw new Error('Saved Backgammon game has moves that do not match the dice');
    }
  }
  const state: BackgammonState = { game: 'backgammon', seed, level, points, bar, off, turn, rolled, dice, rolls, plan, last, note };
  if (turn === 'c') {
    // The plan has to be playable, move by move, with the dice still to use.
    let board = state;
    const steps: number[] = [];
    for (const m of plan) {
      const pos = posOf(board, 'c');
      steps.length = 0;
      stepsOf(pos, m.die, BAR, steps);
      const mine = toBoard({ from: m.from, to: m.to, die: m.die }, 'c');
      let playable = false;
      for (let s = 0; s < steps.length; s += 2) {
        if (steps[s] === mine.from && steps[s + 1] === mine.to) {
          playable = true;
        }
      }
      if (!playable || !board.dice.includes(m.die)) {
        throw new Error('Saved Backgammon plan is not playable');
      }
      board = applyMove(board, 'c', m);
    }
  }
  return state;
}
