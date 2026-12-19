// Draw dominoes against the computer, one round. A double-six set (28 tiles): seven each, the other fourteen are
// the boneyard, in an order fixed by the seed. She always plays first and may start the line with any tile. After
// that a tile has to match a number at one of the two open ends of the line (a double fits like any other tile:
// no spinners, no branching). When nothing fits, the player draws from the boneyard until something does; with
// the boneyard empty and nothing that fits, the player passes. The first to play their last tile wins; if the game
// is blocked (nobody can play and the boneyard is empty) the fewer dots left in hand wins, and equal dots is a draw.
//
// A computer turn is up to two visible steps (see `settle`): it draws (until a tile fits, or the boneyard is empty)
// and then it plays its tile or passes. The computer plays fair: it decides from its own hand, the line, how many
// tiles she holds, the boneyard count and what she has shown (the numbers she could not follow when she drew or
// passed). It never looks at her tiles or at the boneyard's order.

import { mulberry32, shuffle } from './cards';

export type DominoesLevel = 'easy' | 'medium' | 'hard';
export const LEVELS: readonly DominoesLevel[] = ['easy', 'medium', 'hard'];

export type Side = 'player' | 'computer';
/** The two ends of the line, left and right as the player sees it. */
export type End = 'left' | 'right';

/** What the player should be told about the turn that has just gone by (besides how many tiles it drew). */
export type DominoesNote = 'none' | 'youPassed' | 'computerPassed';
const NOTES: readonly DominoesNote[] = ['none', 'youPassed', 'computerPassed'];

export const TILE_COUNT = 28;
export const HAND_SIZE = 7;

/** Tile ids 0..27 in order: 0-0, 0-1, ... 0-6, 1-1, 1-2, ... 6-6. Each tile is [low, high]. */
export const TILES: readonly (readonly [number, number])[] = (() => {
  const tiles: [number, number][] = [];
  for (let a = 0; a <= 6; a++) {
    for (let b = a; b <= 6; b++) {
      tiles.push([a, b]);
    }
  }
  return tiles;
})();

/** The id of the tile with these two numbers, in either order. */
export function tileId(a: number, b: number): number {
  const low = Math.min(a, b);
  const high = Math.max(a, b);
  const id = TILES.findIndex((t) => t[0] === low && t[1] === high);
  if (id < 0) {
    throw new Error(`No domino ${a}-${b}`);
  }
  return id;
}

export function pipsOf(id: number): number {
  return TILES[id][0] + TILES[id][1];
}

export function isDouble(id: number): boolean {
  return TILES[id][0] === TILES[id][1];
}

/** Total dots in a hand. */
export function pipsIn(hand: readonly number[]): number {
  let total = 0;
  for (const id of hand) {
    total += pipsOf(id);
  }
  return total;
}

/** A tile in the line: which tile, and which of its numbers faces left and which right as the line is read. */
export interface LineTile {
  readonly tile: number;
  readonly left: number;
  readonly right: number;
}

export interface DominoesState {
  readonly game: 'dominoes';
  readonly seed: number;
  readonly level: DominoesLevel;
  /** Her tiles, by id. */
  readonly hand: readonly number[];
  /** The computer's tiles, by id. */
  readonly computer: readonly number[];
  /** The boneyard: the next tile drawn is the first one. */
  readonly yard: readonly number[];
  /** The line, left to right. Empty until she plays the first tile. */
  readonly line: readonly LineTile[];
  /** Where the first tile played sits in the line (so the view can lay the line out from the middle). */
  readonly start: number;
  readonly turn: Side;
  /** The tile the computer played last, until she plays. */
  readonly last: number | null;
  /** How many tiles the computer drew in its latest turn. */
  readonly drew: number;
  readonly note: DominoesNote;
  /**
   * What each side has shown it lacks, as a set of numbers (bit n = number n): [hers, the computer's]. Set when
   * that side drew or passed with the line's ends showing those numbers.
   */
  readonly lack: readonly [number, number];
}

// --- The line ---------------------------------------------------------------------------------------------

/** The two open numbers, left and right, or null while the line is empty. */
export function endsOf(line: readonly LineTile[]): readonly [number, number] | null {
  if (line.length === 0) {
    return null;
  }
  return [line[0].left, line[line.length - 1].right];
}

function bit(n: number): number {
  return 1 << n;
}

/** Where tile `id` goes at `end`, turned the way it must lie; null if it does not fit there. */
export function placement(id: number, line: readonly LineTile[], end: End): LineTile | null {
  const [a, b] = TILES[id];
  if (line.length === 0) {
    return { tile: id, left: a, right: b };
  }
  if (end === 'left') {
    const open = line[0].left;
    if (a === open) {
      return { tile: id, left: b, right: a };
    }
    if (b === open) {
      return { tile: id, left: a, right: b };
    }
    return null;
  }
  const open = line[line.length - 1].right;
  if (a === open) {
    return { tile: id, left: a, right: b };
  }
  if (b === open) {
    return { tile: id, left: b, right: a };
  }
  return null;
}

/**
 * The ends where tile `id` fits: none, one, or both. With the line empty any tile goes (one entry). When both
 * ends show the same number it is the same move either way, so only 'right' is returned.
 */
export function endsForTile(id: number, line: readonly LineTile[]): End[] {
  if (line.length === 0) {
    return ['left'];
  }
  const ends = endsOf(line) as readonly [number, number];
  const left = placement(id, line, 'left') !== null;
  const right = placement(id, line, 'right') !== null;
  if (left && right && ends[0] === ends[1]) {
    return ['right'];
  }
  const out: End[] = [];
  if (left) {
    out.push('left');
  }
  if (right) {
    out.push('right');
  }
  return out;
}

function fitting(hand: readonly number[], line: readonly LineTile[]): number[] {
  return hand.filter((id) => endsForTile(id, line).length > 0);
}

function withTile(line: readonly LineTile[], placed: LineTile, end: End): LineTile[] {
  if (end === 'left' && line.length > 0) {
    return [placed, ...line];
  }
  return [...line, placed];
}

function sorted(ids: readonly number[]): number[] {
  return ids.slice().sort((a, b) => a - b);
}

// --- The game ---------------------------------------------------------------------------------------------

export function newDominoes(seed: number, level: DominoesLevel = LEVELS[0]): DominoesState {
  const ids: number[] = [];
  for (let id = 0; id < TILE_COUNT; id++) {
    ids.push(id);
  }
  const order = shuffle(ids, mulberry32(seed));
  return {
    game: 'dominoes',
    seed,
    level,
    hand: sorted(order.slice(0, HAND_SIZE)),
    computer: sorted(order.slice(HAND_SIZE, 2 * HAND_SIZE)),
    yard: order.slice(2 * HAND_SIZE),
    line: [],
    start: 0,
    turn: 'player',
    last: null,
    drew: 0,
    note: 'none',
    lack: [0, 0],
  };
}

/** Nobody can play and the boneyard is empty. */
export function isBlocked(state: DominoesState): boolean {
  if (state.yard.length > 0 || state.line.length === 0) {
    return false;
  }
  return fitting(state.hand, state.line).length === 0 && fitting(state.computer, state.line).length === 0;
}

export type Outcome = 'won' | 'lost' | 'draw';

/** How the game ended, or null while it is still going. */
export function outcome(state: DominoesState): Outcome | null {
  if (state.hand.length === 0) {
    return 'won';
  }
  if (state.computer.length === 0) {
    return 'lost';
  }
  if (isBlocked(state)) {
    const hers = pipsIn(state.hand);
    const theirs = pipsIn(state.computer);
    if (hers < theirs) {
      return 'won';
    }
    if (hers > theirs) {
      return 'lost';
    }
    return 'draw';
  }
  return null;
}

export function isWon(state: DominoesState): boolean {
  return outcome(state) === 'won';
}

export function isLost(state: DominoesState): boolean {
  return outcome(state) === 'lost';
}

export function isDraw(state: DominoesState): boolean {
  return outcome(state) === 'draw';
}

export function isOver(state: DominoesState): boolean {
  return outcome(state) !== null;
}

/** The computer won, or the game was blocked with equal dots: the app shows a banner beside Undo. */
export function deadEnd(state: DominoesState): boolean {
  return isLost(state) || isDraw(state);
}

/** Her tiles that fit the line now (all of them to start the line), or none when it is not her move. */
export function playable(state: DominoesState): number[] {
  if (state.turn !== 'player' || isOver(state)) {
    return [];
  }
  return fitting(state.hand, state.line);
}

/** The ends where one of her tiles may go now. */
export function endsFor(state: DominoesState, tile: number): End[] {
  if (state.turn !== 'player' || isOver(state) || !state.hand.includes(tile)) {
    return [];
  }
  return endsForTile(tile, state.line);
}

/** Nothing fits and the boneyard has tiles: she has to draw. */
export function mustDraw(state: DominoesState): boolean {
  return state.turn === 'player' && !isOver(state) && state.yard.length > 0 && playable(state).length === 0;
}

/** Her move: a tile of her hand at an end of the line, or null when it is not allowed. */
export function play(state: DominoesState, tile: number, end: End): DominoesState | null {
  if (!endsFor(state, tile).includes(end)) {
    return null;
  }
  const placed = placement(tile, state.line, end) as LineTile;
  let start = state.start;
  if (state.line.length > 0 && end === 'left') {
    start = state.start + 1;
  }
  return {
    ...state,
    hand: state.hand.filter((id) => id !== tile),
    line: withTile(state.line, placed, end),
    start,
    turn: 'computer',
    last: null,
    drew: 0,
    note: 'none',
  };
}

/** The numbers showing at the ends, as a set of numbers (what a draw or a pass shows she lacks). */
function endBits(line: readonly LineTile[]): number {
  const ends = endsOf(line);
  if (ends === null) {
    return 0;
  }
  return bit(ends[0]) | bit(ends[1]);
}

/** Her draw: the next tile of the boneyard, or null when nothing may be drawn (a tile fits, or it is empty). */
export function draw(state: DominoesState): DominoesState | null {
  if (!mustDraw(state)) {
    return null;
  }
  return {
    ...state,
    hand: sorted([...state.hand, state.yard[0]]),
    yard: state.yard.slice(1),
    lack: [endBits(state.line), state.lack[1]],
  };
}

// --- The computer -----------------------------------------------------------------------------------------

export interface Option {
  readonly tile: number;
  readonly end: End;
}

function optionsFor(hand: readonly number[], line: readonly LineTile[]): Option[] {
  const out: Option[] = [];
  for (const tile of hand) {
    for (const end of endsForTile(tile, line)) {
      out.push({ tile, end });
    }
  }
  return out;
}

function countContaining(ids: readonly number[], n: number): number {
  let count = 0;
  for (const id of ids) {
    if (TILES[id][0] === n || TILES[id][1] === n) {
      count++;
    }
  }
  return count;
}

function distinctNumbers(ids: readonly number[]): number {
  let seen = 0;
  for (const id of ids) {
    seen |= bit(TILES[id][0]) | bit(TILES[id][1]);
  }
  let count = 0;
  for (let n = 0; n <= 6; n++) {
    if ((seen & bit(n)) !== 0) {
      count++;
    }
  }
  return count;
}

/** The only things a side may look at: its own tiles, the line, the boneyard count, the other hand's size. */
interface Knowledge {
  readonly hand: readonly number[];
  readonly line: readonly LineTile[];
  readonly otherCount: number;
  readonly yardCount: number;
  /** What the other side has shown it lacks. */
  readonly otherLacks: number;
}

function knowledgeOf(state: DominoesState, side: Side): Knowledge {
  if (side === 'player') {
    return {
      hand: state.hand,
      line: state.line,
      otherCount: state.computer.length,
      yardCount: state.yard.length,
      otherLacks: state.lack[1],
    };
  }
  return {
    hand: state.computer,
    line: state.line,
    otherCount: state.hand.length,
    yardCount: state.yard.length,
    otherLacks: state.lack[0],
  };
}

/** Easy: a random tile at a random end, except that half the time it plays its lightest tile (and so hoards dots). */
function chooseEasy(options: readonly Option[], random: () => number): Option {
  if (random() < 0.5) {
    let lightest = options[0];
    for (const option of options) {
      if (pipsOf(option.tile) < pipsOf(lightest.tile)) {
        lightest = option;
      }
    }
    return lightest;
  }
  return options[Math.floor(random() * options.length)];
}

/** How many of the tiles left in hand can follow the ends the line would show after this move. */
function followers(hand: readonly number[], line: readonly LineTile[], option: Option): number {
  const placed = placement(option.tile, line, option.end) as LineTile;
  const ends = endsOf(withTile(line, placed, option.end)) as readonly [number, number];
  const rest = hand.filter((id) => id !== option.tile);
  let count = countContaining(rest, ends[0]);
  if (ends[1] !== ends[0]) {
    count += countContaining(rest, ends[1]);
  }
  return count;
}

function chooseMedium(know: Knowledge, options: readonly Option[], random: () => number): Option {
  let best: Option[] = [];
  let bestKey = -1;
  for (const option of options) {
    // The heaviest tile first, a double before another tile of the same weight, and of two ends the one that
    // leaves it most tiles to follow with.
    let key = pipsOf(option.tile) * 100;
    if (isDouble(option.tile)) {
      key += 50;
    }
    key += followers(know.hand, know.line, option);
    if (key > bestKey) {
      bestKey = key;
      best = [option];
    } else if (key === bestKey) {
      best.push(option);
    }
  }
  return best[Math.floor(random() * best.length)];
}

function chooseHard(know: Knowledge, options: readonly Option[], random: () => number): Option {
  // Tiles nobody can see: the other side's hand and the boneyard.
  const unseen: number[] = [];
  const onLine = new Set<number>(know.line.map((t) => t.tile));
  for (let id = 0; id < TILE_COUNT; id++) {
    if (!onLine.has(id) && !know.hand.includes(id)) {
      unseen.push(id);
    }
  }
  let best = options[0];
  let bestScore = -Infinity;
  for (const option of options) {
    const remaining = know.hand.filter((id) => id !== option.tile);
    if (remaining.length === 0) {
      return option;
    }
    const placed = placement(option.tile, know.line, option.end) as LineTile;
    const after = withTile(know.line, placed, option.end);
    const ends = endsOf(after) as readonly [number, number];

    // Shed dots, more eagerly as the hand runs down; doubles are the hardest tiles to place.
    let weight = 0.6;
    if (remaining.length <= 3) {
      weight = 1.4;
    } else if (remaining.length <= 5) {
      weight = 0.9;
    }
    let score = pipsOf(option.tile) * weight;
    if (isDouble(option.tile)) {
      score += 2;
    }
    score += 0.4 * distinctNumbers(remaining);

    const open = ends[0] === ends[1] ? [ends[0]] : [ends[0], ends[1]];
    for (const n of open) {
      // Leave ends my own tiles can follow.
      score += 1.2 * Math.min(countContaining(remaining, n), 2);
      // Leave ends she probably cannot follow: ones she has shown she lacks, or few unseen tiles carry.
      if ((know.otherLacks & bit(n)) !== 0) {
        score += 5;
      } else if (unseen.length > 0 && know.otherCount > 0) {
        const carrying = countContaining(unseen, n);
        const chance = Math.pow((unseen.length - carrying) / unseen.length, know.otherCount);
        score += 4 * chance;
      }
    }
    score += random() * 0.01;
    if (score > bestScore) {
      bestScore = score;
      best = option;
    }
  }
  return best;
}

/**
 * The tile and end `side` would play now at `level`, or null when nothing fits. It looks only at what that side
 * may know (see `Knowledge`) and is deterministic: the same position gives the same choice.
 */
export function choose(state: DominoesState, side: Side, level: DominoesLevel = state.level): Option | null {
  const know = knowledgeOf(state, side);
  const options = optionsFor(know.hand, know.line);
  if (options.length === 0) {
    return null;
  }
  // Going out wins the game: every level takes it when it sees it.
  if (know.hand.length === 1) {
    return options[0];
  }
  const salt = know.line.length * 17 + know.hand.length * 101 + know.otherCount * 1009 + know.yardCount * 10007;
  const random = mulberry32(state.seed + salt + (side === 'player' ? 3 : 7));
  if (level === 'easy') {
    return chooseEasy(options, random);
  }
  if (level === 'medium') {
    return chooseMedium(know, options, random);
  }
  return chooseHard(know, options, random);
}

/**
 * The state after the next visible step of a turn that is not hers to act on, or null when nothing is for the
 * app to do (the game is over, or she has a move or a draw to make). One call is one step:
 * 1. Her turn, nothing fits and the boneyard is empty: she passes.
 * 2. The computer's turn, nothing fits and the boneyard has tiles: it draws until a tile fits (or it runs out).
 * 3. The computer plays a tile, or passes when nothing fits and the boneyard is empty.
 */
export function settle(state: DominoesState): DominoesState | null {
  if (isOver(state)) {
    return null;
  }
  if (state.turn === 'player') {
    if (state.yard.length > 0 || playable(state).length > 0) {
      return null;
    }
    return {
      ...state,
      turn: 'computer',
      drew: 0,
      note: 'youPassed',
      lack: [state.lack[0] | endBits(state.line), state.lack[1]],
    };
  }
  if (fitting(state.computer, state.line).length === 0) {
    if (state.yard.length > 0) {
      let hand = state.computer;
      let yard = state.yard;
      let drew = 0;
      while (yard.length > 0 && fitting(hand, state.line).length === 0) {
        hand = sorted([...hand, yard[0]]);
        yard = yard.slice(1);
        drew++;
      }
      return { ...state, computer: hand, yard, drew, lack: [state.lack[0], endBits(state.line)] };
    }
    return {
      ...state,
      turn: 'player',
      last: null,
      note: 'computerPassed',
      lack: [state.lack[0], state.lack[1] | endBits(state.line)],
    };
  }
  const chosen = choose(state, 'computer') as Option;
  const placed = placement(chosen.tile, state.line, chosen.end) as LineTile;
  let start = state.start;
  if (chosen.end === 'left') {
    start = state.start + 1;
  }
  return {
    ...state,
    computer: state.computer.filter((id) => id !== chosen.tile),
    line: withTile(state.line, placed, chosen.end),
    start,
    turn: 'player',
    last: chosen.tile,
    note: 'none',
  };
}

// --- Saving -----------------------------------------------------------------------------------------------

/** The save, without `g` and `seed` (the codec adds those). */
export function encodeDominoes(state: DominoesState): Record<string, unknown> {
  return {
    v: state.level,
    h: [...state.hand],
    c: [...state.computer],
    y: [...state.yard],
    // A line tile is its id times two, plus one when its larger number faces left.
    l: state.line.map((t) => t.tile * 2 + (t.left !== TILES[t.tile][0] ? 1 : 0)),
    s: state.start,
    t: state.turn === 'player' ? 'p' : 'c',
    k: state.last === null ? -1 : state.last,
    d: state.drew,
    z: NOTES.indexOf(state.note),
    x: [...state.lack],
  };
}

function wholeNumber(value: unknown, min: number, max: number, what: string): number {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < min || value > max) {
    throw new Error(`Saved Dominoes game has a bad ${what}`);
  }
  return value;
}

function tileList(raw: unknown, what: string, max: number): number[] {
  if (!Array.isArray(raw) || raw.length > max) {
    throw new Error(`Saved Dominoes game has a bad ${what}`);
  }
  return raw.map((id) => wholeNumber(id, 0, TILE_COUNT - 1, what));
}

/** Rebuilds a game from its save. Throws if anything in it is damaged or doesn't fit together. */
export function decodeDominoes(raw: Record<string, unknown>, seed: number): DominoesState {
  const level = raw.v as DominoesLevel;
  if (!LEVELS.includes(level)) {
    throw new Error('Saved Dominoes game has an unknown level');
  }
  const hand = tileList(raw.h, 'hand', TILE_COUNT);
  const computer = tileList(raw.c, 'computer hand', TILE_COUNT);
  const yard = tileList(raw.y, 'boneyard', TILE_COUNT);
  if (!Array.isArray(raw.l) || raw.l.length > TILE_COUNT) {
    throw new Error('Saved Dominoes game has a bad line');
  }
  const line: LineTile[] = raw.l.map((v) => {
    const code = wholeNumber(v, 0, TILE_COUNT * 2 - 1, 'line tile');
    const tile = code >> 1;
    const [a, b] = TILES[tile];
    if ((code & 1) === 1) {
      if (a === b) {
        throw new Error('Saved Dominoes game turns a double over');
      }
      return { tile, left: b, right: a };
    }
    return { tile, left: a, right: b };
  });

  // All 28 tiles, each exactly once, somewhere.
  const seen = new Set<number>();
  for (const id of [...hand, ...computer, ...yard, ...line.map((t) => t.tile)]) {
    if (seen.has(id)) {
      throw new Error('Saved Dominoes game has a tile twice');
    }
    seen.add(id);
  }
  if (seen.size !== TILE_COUNT) {
    throw new Error('Saved Dominoes game is missing tiles');
  }
  for (let i = 1; i < line.length; i++) {
    if (line[i - 1].right !== line[i].left) {
      throw new Error('Saved Dominoes line does not match end to end');
    }
  }
  const start = wholeNumber(raw.s, 0, TILE_COUNT, 'start');
  if ((line.length === 0 && start !== 0) || (line.length > 0 && start >= line.length)) {
    throw new Error('Saved Dominoes game has a bad start tile');
  }
  if (raw.t !== 'p' && raw.t !== 'c') {
    throw new Error('Saved Dominoes game has a bad turn');
  }
  const turn: Side = raw.t === 'p' ? 'player' : 'computer';
  const lastRaw = wholeNumber(raw.k, -1, TILE_COUNT - 1, 'last tile');
  let last: number | null = null;
  if (lastRaw >= 0) {
    last = lastRaw;
    if (!line.some((t) => t.tile === lastRaw) || turn !== 'player') {
      throw new Error('Saved Dominoes game has a bad last tile');
    }
  }
  const drew = wholeNumber(raw.d, 0, yard.length + TILE_COUNT, 'draw count');
  const note = NOTES[raw.z as number];
  if (note === undefined) {
    throw new Error('Saved Dominoes game has a bad note');
  }
  if ((note === 'youPassed' && turn !== 'computer') || (note === 'computerPassed' && turn !== 'player')) {
    throw new Error('Saved Dominoes note does not fit the turn');
  }
  if (!Array.isArray(raw.x) || raw.x.length !== 2) {
    throw new Error('Saved Dominoes game has a bad record of what was shown');
  }
  const lack: [number, number] = [wholeNumber(raw.x[0], 0, 127, 'record'), wholeNumber(raw.x[1], 0, 127, 'record')];

  // The counts have to fit the game so far.
  if (line.length === 0) {
    if (turn !== 'player' || hand.length !== HAND_SIZE || computer.length !== HAND_SIZE || yard.length !== TILE_COUNT - 2 * HAND_SIZE) {
      throw new Error('Saved Dominoes game has the wrong counts before the first tile');
    }
  }
  if (hand.length === 0 && computer.length === 0) {
    throw new Error('Saved Dominoes game has two winners');
  }
  return {
    game: 'dominoes',
    seed,
    level,
    hand,
    computer,
    yard,
    line,
    start,
    turn,
    last,
    drew,
    note,
    lack,
  };
}
