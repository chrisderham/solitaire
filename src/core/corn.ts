// Corn Maze, the farm maze-chase: a hen walks a hedge maze pecking up corn while foxes prowl. A chilli makes
// her red-hot: for a while the foxes are scared, and a fox she meets is chased home to its den. A fox that
// meets her when she is not red-hot catches her. Pure and immutable; the app owns the clock and calls `step`
// for each moment something moves, and `steer` when she is pointed another way.

import { mulberry32 } from './cards';

export type CornLevel = 'easy' | 'medium' | 'hard';
export const LEVELS: readonly CornLevel[] = ['easy', 'medium', 'hard'];

export type Dir = 'up' | 'down' | 'left' | 'right';
export const DIRS: readonly Dir[] = ['up', 'down', 'left', 'right'];

export const SIZE = 15;
export const SQUARES = SIZE * SIZE;

/** Milliseconds in one tick of the game's clock. */
export const TICK_MS = 50;

/** The maze, row by row: '#' hedge, '.' corn, 'o' chilli, ' ' path with nothing on it, 'H' where the hen starts (no corn), '-' the den's door, 'D' the den. */
export const MAZE: readonly string[] = [
  'o......#......o',
  '.##.##.#.##.##.',
  '...............',
  '.##.#.###.#.##.',
  '....#.###.#....',
  '###.#.. ..#.###',
  '....#.#-#.#....',
  '.##.#.#D#.#.##.',
  '....#.###.#....',
  '###.#..H..#.###',
  '......###......',
  '.##.#######.##.',
  '...............',
  '.##.##.#.##.##.',
  'o.............o',
];

function squaresOf(mark: string): number[] {
  const found: number[] = [];
  for (let square = 0; square < SQUARES; square++) {
    if (MAZE[Math.floor(square / SIZE)][square % SIZE] === mark) {
      found.push(square);
    }
  }
  return found;
}

/** Where the hen starts. */
export const HEN_START = squaresOf('H')[0];
/** The den, and its door (the square above it). */
export const DEN = squaresOf('D')[0];
export const DOOR = squaresOf('-')[0];
/** The square just outside the door, where a fox first walks the maze. */
export const EXIT = DOOR - SIZE;
/** Every square that starts with corn, ascending. */
export const CORN_SQUARES: readonly number[] = squaresOf('.');
/** Every square that starts with a chilli, ascending. */
export const CHILLI_SQUARES: readonly number[] = squaresOf('o');

/** Ticks per square for the hen. */
export const HEN_EVERY: Readonly<Record<CornLevel, number>> = { easy: 6, medium: 5, hard: 5 };
/** Ticks per square for a fox. */
export const FOX_EVERY: Readonly<Record<CornLevel, number>> = { easy: 11, medium: 7, hard: 6 };
/** How many foxes prowl. */
export const FOXES: Readonly<Record<CornLevel, number>> = { easy: 2, medium: 3, hard: 4 };
/** The chance a fox heads the clever way (towards the hen, or away when scared) at each move. */
export const CHASE: Readonly<Record<CornLevel, number>> = { easy: 0.5, medium: 0.7, hard: 0.85 };
/** How long the hen stays red-hot after a chilli, in ticks. */
export const FIERCE_TICKS: Readonly<Record<CornLevel, number>> = { easy: 200, medium: 160, hard: 120 };

/** Ticks per square for a scared fox, on every level. */
export const SCARED_EVERY = 12;
export const LIVES = 3;
/** Fox i leaves the den this many ticks times i after a start. */
export const RELEASE_GAP = 60;
/** How long a fox chased home waits in the den. */
export const HOME_TICKS = 60;
export const CORN_POINTS = 10;
export const CHILLI_POINTS = 50;
export const FOX_POINTS = 100;

/** True for the squares the hen may walk (and foxes too, once out of the den); false off the field. */
export function isPath(square: number): boolean {
  if (square < 0 || square >= SQUARES) {
    return false;
  }
  const mark = MAZE[Math.floor(square / SIZE)][square % SIZE];
  return mark === '.' || mark === 'o' || mark === ' ' || mark === 'H';
}

/** True for the den and its door. */
export function isDen(square: number): boolean {
  return square === DEN || square === DOOR;
}

/** The square one step from `square` in `dir`, or -1 off the field (there is no wrapping round). */
export function neighbour(square: number, dir: Dir): number {
  if (square < 0 || square >= SQUARES) {
    return -1;
  }
  let row = Math.floor(square / SIZE);
  let col = square % SIZE;
  if (dir === 'up') {
    row -= 1;
  } else if (dir === 'down') {
    row += 1;
  } else if (dir === 'left') {
    col -= 1;
  } else {
    col += 1;
  }
  if (row < 0 || row >= SIZE || col < 0 || col >= SIZE) {
    return -1;
  }
  return row * SIZE + col;
}

export function opposite(dir: Dir): Dir {
  if (dir === 'up') {
    return 'down';
  }
  if (dir === 'down') {
    return 'up';
  }
  if (dir === 'left') {
    return 'right';
  }
  return 'left';
}

export interface Fox {
  /** Square it is on (or heading to: the view glides it there). */
  readonly at: number;
  /** The way it last moved (or faces in the den). */
  readonly dir: Dir;
  /** The tick of its next move. */
  readonly due: number;
}

export interface CornState {
  readonly game: 'corn';
  readonly seed: number;
  readonly level: CornLevel;
  /** The tick last played (ticks since the game began; never goes back). */
  readonly tick: number;
  readonly hen: number;
  readonly dir: Dir;
  /** A turn asked for that the hen will take at the first square where she can; null for none. */
  readonly want: Dir | null;
  /** The tick of the hen's next move. */
  readonly henDue: number;
  readonly foxes: readonly Fox[];
  /** Squares that still have corn, ascending. */
  readonly corn: readonly number[];
  /** Squares that still have a chilli, ascending. */
  readonly chillies: readonly number[];
  /** The hen is red-hot (the foxes are scared) while tick < fierceUntil; 0 when she never has been. */
  readonly fierceUntil: number;
  readonly score: number;
  /** Hens left, counting the one playing. */
  readonly lives: number;
  /** A fox has just caught the hen: everything stands still until `carryOn`. */
  readonly caught: boolean;
  /** No hens left. */
  readonly over: boolean;
}

/** The foxes all back in the den, fox i due `i * RELEASE_GAP` ticks after `from`. */
function foxesInDen(level: CornLevel, from: number): Fox[] {
  const foxes: Fox[] = [];
  for (let i = 0; i < FOXES[level]; i++) {
    foxes.push({ at: DEN, dir: 'up', due: from + i * RELEASE_GAP });
  }
  return foxes;
}

/** A new game: the hen at her start facing left, the foxes in the den, every bit of corn and every chilli in place. */
export function newCorn(seed: number, level: CornLevel): CornState {
  return {
    game: 'corn',
    seed,
    level,
    tick: 0,
    hen: HEN_START,
    dir: 'left',
    want: null,
    henDue: 0,
    foxes: foxesInDen(level, 0),
    corn: CORN_SQUARES,
    chillies: CHILLI_SQUARES,
    fierceUntil: 0,
    score: 0,
    lives: LIVES,
    caught: false,
    over: false,
  };
}

/** Won when every bit of corn is pecked. */
export function isWon(state: CornState): boolean {
  return state.corn.length === 0;
}

/** True while the hen is red-hot and the foxes are scared. */
export function isFierce(state: CornState): boolean {
  return state.tick < state.fierceUntil;
}

/** The tick when something next moves (never before the tick last played). */
export function nextTick(state: CornState): number {
  let soonest = state.henDue;
  for (const fox of state.foxes) {
    if (fox.due < soonest) {
      soonest = fox.due;
    }
  }
  return soonest;
}

/**
 * Points the hen another way. Turning right round is at once; any other turn is taken at once if she is
 * standing still, otherwise it waits for the first square where she can take it. Null when nothing changes.
 */
export function steer(state: CornState, dir: Dir): CornState | null {
  if (state.over || state.caught || isWon(state)) {
    return null;
  }
  if (dir === opposite(state.dir)) {
    return { ...state, dir, want: null };
  }
  if (dir === state.dir) {
    if (state.want === null) {
      return null;
    }
    return { ...state, want: null };
  }
  const standing = !isPath(neighbour(state.hen, state.dir));
  if (standing && isPath(neighbour(state.hen, dir))) {
    return { ...state, dir, want: null };
  }
  if (state.want === dir) {
    return null;
  }
  return { ...state, want: dir };
}

/** Breadth-first distances over the path squares from `from`; squares it cannot reach are SQUARES. */
function distancesFrom(from: number): number[] {
  const dist: number[] = new Array<number>(SQUARES).fill(SQUARES);
  dist[from] = 0;
  const queue: number[] = [from];
  for (let head = 0; head < queue.length; head++) {
    const square = queue[head];
    for (const dir of DIRS) {
      const next = neighbour(square, dir);
      if (isPath(next) && dist[next] === SQUARES) {
        dist[next] = dist[square] + 1;
        queue.push(next);
      }
    }
  }
  return dist;
}

/** Where a fox outside the den goes next, and the way it faces. */
function foxMove(
  state: CornState,
  fox: Fox,
  index: number,
  t: number,
  scared: boolean,
  dist: readonly number[],
): { at: number; dir: Dir } {
  const back = opposite(fox.dir);
  let options = DIRS.filter((d) => isPath(neighbour(fox.at, d)) && d !== back);
  if (options.length === 0) {
    options = [back];
  }
  const mixed = (state.seed ^ Math.imul(t + 1, 0x9e3779b1) ^ Math.imul(index + 1, 0x85ebca6b)) >>> 0;
  const random = mulberry32(mixed);
  const r1 = random();
  const r2 = random();
  let chosen = options[0];
  if (r1 < CHASE[state.level]) {
    let best = dist[neighbour(fox.at, chosen)];
    for (const d of options) {
      const value = dist[neighbour(fox.at, d)];
      let better = value < best;
      if (scared) {
        better = value > best;
      }
      if (better) {
        best = value;
        chosen = d;
      }
    }
  } else {
    chosen = options[Math.floor(r2 * options.length)];
  }
  const to = neighbour(fox.at, chosen);
  if (!isPath(to)) {
    return { at: fox.at, dir: chosen };
  }
  return { at: to, dir: chosen };
}

/**
 * Plays the next moment something moves: the hen's step (pecking corn, eating a chilli), then each fox that
 * is due, then any meetings between the hen and the foxes. Returns the same state when it is over, caught or won.
 */
export function step(state: CornState): CornState {
  if (state.over || state.caught || isWon(state)) {
    return state;
  }
  const t = nextTick(state);
  const level = state.level;
  let hen = state.hen;
  let dir = state.dir;
  let want = state.want;
  let henDue = state.henDue;
  let corn = state.corn;
  let chillies = state.chillies;
  let score = state.score;
  let fierceUntil = state.fierceUntil;
  let foxes: Fox[] = state.foxes.map((fox) => fox);
  const henFrom = state.hen;
  let henMoved = false;

  if (henDue === t) {
    if (want !== null && isPath(neighbour(hen, want))) {
      dir = want;
      want = null;
    }
    const ahead = neighbour(hen, dir);
    if (isPath(ahead)) {
      hen = ahead;
      henMoved = true;
    }
    henDue += HEN_EVERY[level];
    if (corn.includes(hen)) {
      corn = corn.filter((square) => square !== hen);
      score += CORN_POINTS;
    }
    if (chillies.includes(hen)) {
      chillies = chillies.filter((square) => square !== hen);
      score += CHILLI_POINTS;
      fierceUntil = t + FIERCE_TICKS[level];
      foxes = foxes.map((fox) => {
        if (isDen(fox.at)) {
          return fox;
        }
        return { ...fox, dir: opposite(fox.dir) };
      });
    }
    if (corn.length === 0) {
      return { ...state, tick: t, hen, dir, want, henDue, corn, chillies, score, fierceUntil, foxes };
    }
  }

  const scared = t < fierceUntil;
  const moved: boolean[] = foxes.map(() => false);
  const from: number[] = foxes.map((fox) => fox.at);
  let dist: number[] | null = null;
  for (let i = 0; i < foxes.length; i++) {
    const fox = foxes[i];
    if (fox.due !== t) {
      continue;
    }
    let due = t + FOX_EVERY[level];
    if (scared) {
      due = t + SCARED_EVERY;
    }
    if (isDen(fox.at)) {
      foxes[i] = { at: fox.at - SIZE, dir: 'up', due };
      moved[i] = true;
    } else {
      if (dist === null) {
        dist = distancesFrom(hen);
      }
      const go = foxMove(state, fox, i, t, scared, dist);
      foxes[i] = { at: go.at, dir: go.dir, due };
      moved[i] = go.at !== fox.at;
    }
  }

  let lives = state.lives;
  let caught = false;
  let over = false;
  for (let i = 0; i < foxes.length; i++) {
    const fox = foxes[i];
    if (isDen(fox.at)) {
      continue;
    }
    let meets = fox.at === hen;
    if (henMoved && moved[i] && fox.at === henFrom && from[i] === hen) {
      meets = true;
    }
    if (!meets) {
      continue;
    }
    if (scared) {
      foxes[i] = { at: DEN, dir: 'up', due: t + HOME_TICKS };
      score += FOX_POINTS;
    } else {
      lives -= 1;
      caught = true;
      over = lives === 0;
      break;
    }
  }

  return { ...state, tick: t, hen, dir, want, henDue, foxes, corn, chillies, fierceUntil, score, lives, caught, over };
}

/** After a catch with hens to spare: the hen back at her start, the foxes back in the den, the heat gone. Null otherwise. */
export function carryOn(state: CornState): CornState | null {
  if (!state.caught || state.over) {
    return null;
  }
  return {
    ...state,
    hen: HEN_START,
    dir: 'left',
    want: null,
    henDue: state.tick,
    foxes: foxesInDen(state.level, state.tick),
    fierceUntil: 0,
    caught: false,
  };
}

const DIR_CODE: Readonly<Record<Dir, string>> = { up: 'u', down: 'd', left: 'l', right: 'r' };

function marks(squares: readonly number[], left: readonly number[]): string {
  const have = new Set(left);
  return squares.map((square) => {
    if (have.has(square)) {
      return '1';
    }
    return '0';
  }).join('');
}

/** The save, without `g` and `seed` (the codec adds those). */
export function encodeCorn(state: CornState): Record<string, unknown> {
  let want = '';
  if (state.want !== null) {
    want = DIR_CODE[state.want];
  }
  let caught = 0;
  if (state.caught) {
    caught = 1;
  }
  let over = 0;
  if (state.over) {
    over = 1;
  }
  return {
    v: state.level,
    k: state.tick,
    h: state.hen,
    d: DIR_CODE[state.dir],
    w: want,
    e: state.henDue,
    f: state.foxes.map((fox) => `${fox.at}.${DIR_CODE[fox.dir]}.${fox.due}`).join(','),
    c: marks(CORN_SQUARES, state.corn),
    b: marks(CHILLI_SQUARES, state.chillies),
    x: state.fierceUntil,
    s: state.score,
    l: state.lives,
    a: caught,
    o: over,
  };
}

function wholeNumber(value: unknown, what: string): number {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < 0 || value > 100000000) {
    throw new Error(`Saved Corn Maze game has a bad ${what}`);
  }
  return value;
}

function dirFrom(code: unknown, what: string): Dir {
  const dir = DIRS.find((d) => DIR_CODE[d] === code);
  if (!dir) {
    throw new Error(`Saved Corn Maze game has a bad ${what}`);
  }
  return dir;
}

function squaresFrom(raw: unknown, squares: readonly number[], what: string): number[] {
  if (typeof raw !== 'string' || raw.length !== squares.length || !/^[01]*$/.test(raw)) {
    throw new Error(`Saved Corn Maze game has a bad ${what}`);
  }
  return squares.filter((_, i) => raw[i] === '1');
}

/** Rebuilds a game from its save. Throws if anything in it is damaged or doesn't fit together. */
export function decodeCorn(raw: Record<string, unknown>, seed: number): CornState {
  const level = raw.v as CornLevel;
  if (!LEVELS.includes(level)) {
    throw new Error('Saved Corn Maze game has an unknown level');
  }
  const tick = wholeNumber(raw.k, 'tick');
  const hen = raw.h;
  if (typeof hen !== 'number' || !Number.isInteger(hen) || !isPath(hen)) {
    throw new Error('Saved Corn Maze game has a bad hen square');
  }
  const dir = dirFrom(raw.d, 'direction');
  let want: Dir | null = null;
  if (raw.w !== '') {
    want = dirFrom(raw.w, 'turn asked for');
  }
  const henDue = wholeNumber(raw.e, 'hen move time');
  if (henDue < tick) {
    throw new Error('Saved Corn Maze game has a hen move time in the past');
  }
  if (typeof raw.f !== 'string') {
    throw new Error('Saved Corn Maze game has bad foxes');
  }
  const parts = raw.f.split(',');
  if (parts.length !== FOXES[level]) {
    throw new Error('Saved Corn Maze game has the wrong number of foxes');
  }
  const foxes: Fox[] = parts.map((part) => {
    if (!/^\d+\.[udlr]\.\d+$/.test(part)) {
      throw new Error('Saved Corn Maze game has bad foxes');
    }
    const [at, code, due] = part.split('.');
    const square = Number(at);
    if (!isPath(square) && !isDen(square)) {
      throw new Error('Saved Corn Maze game has a fox off the paths');
    }
    const foxDue = wholeNumber(Number(due), 'fox move time');
    if (foxDue < tick) {
      throw new Error('Saved Corn Maze game has a fox move time in the past');
    }
    return { at: square, dir: dirFrom(code, 'fox direction'), due: foxDue };
  });
  const corn = squaresFrom(raw.c, CORN_SQUARES, 'corn');
  const chillies = squaresFrom(raw.b, CHILLI_SQUARES, 'chillies');
  const fierceUntil = wholeNumber(raw.x, 'red-hot time');
  const score = wholeNumber(raw.s, 'score');
  const lives = raw.l;
  if (typeof lives !== 'number' || !Number.isInteger(lives) || lives < 0 || lives > LIVES) {
    throw new Error('Saved Corn Maze game has a bad count of lives');
  }
  if (raw.a !== 0 && raw.a !== 1) {
    throw new Error('Saved Corn Maze game has a bad caught mark');
  }
  if (raw.o !== 0 && raw.o !== 1) {
    throw new Error('Saved Corn Maze game has a bad game-over mark');
  }
  const caught = raw.a === 1;
  const over = raw.o === 1;
  if (over && !caught) {
    throw new Error('Saved Corn Maze game is over without a catch');
  }
  if (over !== (lives === 0)) {
    throw new Error('Saved Corn Maze game has lives that do not match the game being over');
  }
  return {
    game: 'corn',
    seed,
    level,
    tick,
    hen,
    dir,
    want,
    henDue,
    foxes,
    corn,
    chillies,
    fierceUntil,
    score,
    lives,
    caught,
    over,
  };
}
