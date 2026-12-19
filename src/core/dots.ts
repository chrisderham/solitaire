// Dots and Boxes against the computer. The dots are fence posts, the lines are fence rails and every
// closed box is a pen. Players take turns adding one rail between two neighbouring posts; whoever adds
// the fourth side of a pen claims it and goes again. When every rail is placed, more pens wins.
// She always goes first. The level sets both the field (3 x 3, 4 x 4 or 5 x 5 pens) and the computer.

import { mulberry32 } from './cards';

export type DotsLevel = 'easy' | 'medium' | 'hard';
export const LEVELS: readonly DotsLevel[] = ['easy', 'medium', 'hard'];

/** Pens along each side of the field, by level. The field has one more post than that each way. */
export function boardSize(level: DotsLevel): number {
  if (level === 'easy') {
    return 3;
  }
  if (level === 'medium') {
    return 4;
  }
  return 5;
}

/** One character per rail slot and per pen: empty, hers, or the computer's. */
export const EMPTY = '.';
export const PLAYER = 'p';
export const COMPUTER = 'c';

export type DotsTurn = 'player' | 'computer';

export interface DotsState {
  readonly game: 'dots';
  readonly seed: number;
  readonly level: DotsLevel;
  /**
   * One character per rail slot (EMPTY, PLAYER or COMPUTER; who drew it only matters for showing the
   * newest). Numbering, with n pens across: the n * (n + 1) rails that run ACROSS come first, row of
   * posts by row of posts, left to right (rail row * n + column); then the n * (n + 1) rails that run
   * UP AND DOWN, row of pens by row of pens (n * n + row * (n + 1) + column, the column counting posts).
   */
  readonly rails: string;
  /** One character per pen, reading order (row * n + column): EMPTY, PLAYER or COMPUTER. */
  readonly boxes: string;
  readonly turn: DotsTurn;
  /** The most recent rail, or -1 before the first. */
  readonly last: number;
}

// ---------------------------------------------------------------------------------------------
// Geometry

interface Geometry {
  readonly n: number;
  /** How many rails run across; the up-and-down rails are numbered from here. */
  readonly across: number;
  readonly total: number;
  /** The four rails round each pen: top, bottom, left, right. */
  readonly sides: readonly (readonly number[])[];
  /** The one or two pens each rail belongs to. */
  readonly boxesOf: readonly (readonly number[])[];
}

const geometries = new Map<number, Geometry>();

function geometry(n: number): Geometry {
  let geo = geometries.get(n);
  if (!geo) {
    const across = n * (n + 1);
    const total = 2 * across;
    const sides: number[][] = [];
    const boxesOf: number[][] = Array.from({ length: total }, () => []);
    for (let row = 0; row < n; row++) {
      for (let col = 0; col < n; col++) {
        const top = row * n + col;
        const bottom = (row + 1) * n + col;
        const left = across + row * (n + 1) + col;
        const right = left + 1;
        const box = row * n + col;
        sides.push([top, bottom, left, right]);
        for (const rail of [top, bottom, left, right]) {
          boxesOf[rail].push(box);
        }
      }
    }
    geo = { n, across, total, sides, boxesOf };
    geometries.set(n, geo);
  }
  return geo;
}

/** The rail across, between post (postRow, col) and post (postRow, col + 1). */
export function acrossRail(n: number, postRow: number, col: number): number {
  return postRow * n + col;
}

/** The rail up and down, between post (row, postCol) and post (row + 1, postCol). */
export function downRail(n: number, row: number, postCol: number): number {
  return n * (n + 1) + row * (n + 1) + postCol;
}

export interface RailPlace {
  /** True for a rail that runs across, false for one that runs up and down. */
  readonly horizontal: boolean;
  /** The post row and post column of the rail's first (left or upper) post. */
  readonly row: number;
  readonly col: number;
}

/** Where a rail sits: its first post, and which way it runs. */
export function railPlace(n: number, rail: number): RailPlace {
  const across = n * (n + 1);
  if (rail < across) {
    return { horizontal: true, row: Math.floor(rail / n), col: rail % n };
  }
  const index = rail - across;
  return { horizontal: false, row: Math.floor(index / (n + 1)), col: index % (n + 1) };
}

/** Number of rail slots on a field n pens across. */
export function railCount(n: number): number {
  return 2 * n * (n + 1);
}

/** The four rails round a pen: top, bottom, left, right. */
export function boxSides(n: number, box: number): readonly number[] {
  return geometry(n).sides[box];
}

/** The one or two pens a rail is a side of. */
export function boxesOfRail(n: number, rail: number): readonly number[] {
  return geometry(n).boxesOf[rail];
}

// ---------------------------------------------------------------------------------------------
// The game

export function newDots(seed: number, level: DotsLevel = LEVELS[0]): DotsState {
  const n = boardSize(level);
  return {
    game: 'dots',
    seed,
    level,
    rails: EMPTY.repeat(railCount(n)),
    boxes: EMPTY.repeat(n * n),
    turn: 'player',
    last: -1,
  };
}

/** How many rails are down. */
export function railsDrawn(state: DotsState): number {
  let count = 0;
  for (const ch of state.rails) {
    if (ch !== EMPTY) {
      count++;
    }
  }
  return count;
}

/** True when every rail is placed. */
export function isOver(state: DotsState): boolean {
  return !state.rails.includes(EMPTY);
}

/** The pens each side holds. */
export function counts(state: DotsState): { player: number; computer: number } {
  let player = 0;
  let computer = 0;
  for (const ch of state.boxes) {
    if (ch === PLAYER) {
      player++;
    } else if (ch === COMPUTER) {
      computer++;
    }
  }
  return { player, computer };
}

export function isWon(state: DotsState): boolean {
  if (!isOver(state)) {
    return false;
  }
  const score = counts(state);
  return score.player > score.computer;
}

export function isDraw(state: DotsState): boolean {
  if (!isOver(state)) {
    return false;
  }
  const score = counts(state);
  return score.player === score.computer;
}

export function isLost(state: DotsState): boolean {
  if (!isOver(state)) {
    return false;
  }
  const score = counts(state);
  return score.computer > score.player;
}

/** The banner beside Undo: the computer won, or it was a draw. */
export function deadEnd(state: DotsState): boolean {
  return isLost(state) || isDraw(state);
}

/** Puts a rail down for `who`: claims any pen it closes, and keeps the turn if it did. */
function drawRail(state: DotsState, rail: number, who: DotsTurn): DotsState {
  const n = boardSize(state.level);
  const geo = geometry(n);
  const mark = who === 'player' ? PLAYER : COMPUTER;
  const rails = state.rails.slice(0, rail) + mark + state.rails.slice(rail + 1);
  const boxes = state.boxes.split('');
  let closed = 0;
  for (const box of geo.boxesOf[rail]) {
    if (boxes[box] === EMPTY && geo.sides[box].every((side) => rails[side] !== EMPTY)) {
      boxes[box] = mark;
      closed++;
    }
  }
  let turn: DotsTurn = who;
  if (closed === 0) {
    if (who === 'player') {
      turn = 'computer';
    } else {
      turn = 'player';
    }
  }
  return { ...state, rails, boxes: boxes.join(''), turn, last: rail };
}

/** Her rail: null when the slot is taken, it is not her turn or the game is over. */
export function addRail(state: DotsState, rail: number): DotsState | null {
  if (!Number.isInteger(rail) || rail < 0 || rail >= state.rails.length) {
    return null;
  }
  if (state.turn !== 'player' || state.rails[rail] !== EMPTY || isOver(state)) {
    return null;
  }
  return drawRail(state, rail, 'player');
}

// ---------------------------------------------------------------------------------------------
// The computer
//
// The positions are small, so the computer works on a plain array of "sides drawn" per pen.
//
// Chain analysis (used by the careful and crafty computers). Once every rail left would hand over a
// pen, the board is a set of CHAINS and LOOPS: runs of pens that each have two sides drawn, joined
// through their missing rails. Whoever has to open one gives all of it away, and the other player
// takes it a pen at a time (every pen taken has just been given its third side by the previous one).
// The player who is forced to open the first long chain tends to open them all, so the crafty
// computer fights for control: when it is taking a chain and other long chains remain, it takes all
// but the last two pens and then draws the rail at the far end of the last pair. That leaves both
// pens for the opponent to take with a single rail (the "double-cross"), but the opponent must then
// open the next long chain. The loop version leaves four: take all but four, then draw the rail in
// the middle of the last four, handing over two pairs. It costs two (or four) pens and wins the rest.
// If no long chain remains, or a safe rail is still left, it just takes every pen it can.

interface Work {
  readonly geo: Geometry;
  readonly drawn: Uint8Array;
  readonly count: Uint8Array;
}

function workOf(state: DotsState): Work {
  const geo = geometry(boardSize(state.level));
  const drawn = new Uint8Array(geo.total);
  const count = new Uint8Array(geo.n * geo.n);
  for (let rail = 0; rail < geo.total; rail++) {
    if (state.rails[rail] !== EMPTY) {
      drawn[rail] = 1;
      for (const box of geo.boxesOf[rail]) {
        count[box]++;
      }
    }
  }
  return { geo, drawn, count };
}

function cloneWork(work: Work): Work {
  return { geo: work.geo, drawn: work.drawn.slice(), count: work.count.slice() };
}

/** Draws a rail on the working copy; returns how many pens it closed. */
function drawWork(work: Work, rail: number): number {
  work.drawn[rail] = 1;
  let closed = 0;
  for (const box of work.geo.boxesOf[rail]) {
    work.count[box]++;
    if (work.count[box] === 4) {
      closed++;
    }
  }
  return closed;
}

/** The one rail a pen with three sides is missing. */
function missingRail(work: Work, box: number): number {
  for (const side of work.geo.sides[box]) {
    if (!work.drawn[side]) {
      return side;
    }
  }
  return -1;
}

function readyBoxes(work: Work): number[] {
  const ready: number[] = [];
  for (let box = 0; box < work.count.length; box++) {
    if (work.count[box] === 3) {
      ready.push(box);
    }
  }
  return ready;
}

function emptyRails(work: Work): number[] {
  const empties: number[] = [];
  for (let rail = 0; rail < work.drawn.length; rail++) {
    if (!work.drawn[rail]) {
      empties.push(rail);
    }
  }
  return empties;
}

/** Takes every pen that is ready, and any that taking them makes ready. Returns how many. */
function captureAll(work: Work): number {
  let taken = 0;
  for (;;) {
    const ready = readyBoxes(work);
    if (ready.length === 0) {
      return taken;
    }
    for (const box of ready) {
      // An earlier capture in this pass may already have closed it (two ready pens sharing a rail).
      if (work.count[box] === 3) {
        taken += drawWork(work, missingRail(work, box));
      }
    }
  }
}

/** A rail that gives no pen a third side. */
function isSafe(work: Work, rail: number): boolean {
  for (const box of work.geo.boxesOf[rail]) {
    if (work.count[box] >= 2) {
      return false;
    }
  }
  return true;
}

function safeRails(work: Work): number[] {
  return emptyRails(work).filter((rail) => isSafe(work, rail));
}

function pick<T>(items: readonly T[], random: () => number): T {
  return items[Math.floor(random() * items.length)];
}

/** The rail that gives the opponent the fewest pens (they take everything they are offered). */
function cheapestSacrifice(work: Work, random: () => number, handout: boolean): number {
  let best = Infinity;
  let cheapest: number[] = [];
  for (const rail of emptyRails(work)) {
    const trial = cloneWork(work);
    drawWork(trial, rail);
    const cost = captureAll(trial);
    if (cost < best) {
      best = cost;
      cheapest = [rail];
    } else if (cost === best) {
      cheapest.push(rail);
    }
  }
  if (handout && best === 2) {
    // Two pens to give: draw the rail between them, so each is ready on its own and the opponent
    // cannot decline them with the double-cross trick.
    const between = cheapest.filter((rail) => {
      const boxes = work.geo.boxesOf[rail];
      return boxes.length === 2 && work.count[boxes[0]] === 2 && work.count[boxes[1]] === 2;
    });
    if (between.length > 0) {
      cheapest = between;
    }
  }
  return pick(cheapest, random);
}

/** The pens that will fall one after another once the ready ones are taken: connected groups. */
function cascadeGroups(work: Work): number[][] {
  const seen = new Uint8Array(work.count.length);
  const groups: number[][] = [];
  for (const start of readyBoxes(work)) {
    if (seen[start]) {
      continue;
    }
    const group: number[] = [];
    const queue = [start];
    seen[start] = 1;
    while (queue.length > 0) {
      const box = queue.pop() as number;
      group.push(box);
      for (const side of work.geo.sides[box]) {
        if (work.drawn[side]) {
          continue;
        }
        for (const other of work.geo.boxesOf[side]) {
          if (other !== box && !seen[other] && work.count[other] >= 2) {
            seen[other] = 1;
            queue.push(other);
          }
        }
      }
    }
    groups.push(group);
  }
  return groups;
}

/**
 * The rail that hands over the last pens of a group in one go (the double-cross), or -1 when the group
 * is not one that can be handed over: a pair at the end of a chain (one ready pen and one with two
 * sides), or the last four pens of a loop (two ready pens at the ends and two between them).
 */
function handoverRail(work: Work, group: readonly number[]): number {
  const ready = group.filter((box) => work.count[box] === 3);
  const others = group.filter((box) => work.count[box] === 2);
  if (group.length === 2 && ready.length === 1 && others.length === 1) {
    const shared = missingRail(work, ready[0]);
    for (const side of work.geo.sides[others[0]]) {
      if (!work.drawn[side] && side !== shared) {
        return side;
      }
    }
    return -1;
  }
  if (group.length === 4 && ready.length === 2 && others.length === 2) {
    for (const side of work.geo.sides[others[0]]) {
      if (!work.drawn[side] && work.geo.boxesOf[side].includes(others[1])) {
        return side;
      }
    }
  }
  return -1;
}

/** True when some chain or loop of three or more pens (each pen with two sides) is still waiting. */
function hasLongChain(work: Work): boolean {
  const seen = new Uint8Array(work.count.length);
  for (let start = 0; start < work.count.length; start++) {
    if (seen[start] || work.count[start] !== 2) {
      continue;
    }
    let size = 0;
    const queue = [start];
    seen[start] = 1;
    while (queue.length > 0) {
      const box = queue.pop() as number;
      size++;
      for (const side of work.geo.sides[box]) {
        if (work.drawn[side]) {
          continue;
        }
        for (const other of work.geo.boxesOf[side]) {
          if (other !== box && !seen[other] && work.count[other] === 2) {
            seen[other] = 1;
            queue.push(other);
          }
        }
      }
    }
    if (size >= 3) {
      return true;
    }
  }
  return false;
}

/** The crafty computer's move when pens are ready: take them, or hand over the last two (or four). */
function craftyCapture(work: Work, ready: readonly number[], random: () => number): number {
  const groups = cascadeGroups(work);
  const handover = groups.find((group) => handoverRail(work, group) >= 0);
  if (!handover) {
    return missingRail(work, pick(ready, random));
  }
  // Take any pens outside the group first.
  const inGroup = new Set(handover);
  const elsewhere = ready.filter((box) => !inGroup.has(box));
  if (elsewhere.length > 0) {
    return missingRail(work, pick(elsewhere, random));
  }
  // Only this group is left. Hand it over when taking it would leave us forced to open a long chain.
  const after = cloneWork(work);
  captureAll(after);
  if (safeRails(after).length === 0 && hasLongChain(after)) {
    return handoverRail(work, handover);
  }
  return missingRail(work, pick(ready, random));
}

/** The rail the computer draws next. Only called on its turn, with rails left. */
function chooseRail(state: DotsState): number {
  const work = workOf(state);
  const random = mulberry32(state.seed + railsDrawn(state));
  const ready = readyBoxes(work);

  if (state.level === 'easy') {
    // Takes a pen it can close about seven times in ten; otherwise any rail at all, with no thought
    // for the pens it gives away.
    const roll = random();
    if (ready.length > 0 && roll < 0.7) {
      return missingRail(work, pick(ready, random));
    }
    return pick(emptyRails(work), random);
  }

  if (ready.length > 0) {
    if (state.level === 'hard') {
      return craftyCapture(work, ready, random);
    }
    return missingRail(work, pick(ready, random));
  }
  const safe = safeRails(work);
  if (safe.length > 0) {
    return pick(safe, random);
  }
  return cheapestSacrifice(work, random, state.level === 'hard');
}

/**
 * The computer's next step: one rail. null when it is not its turn or the game is over. When the rail
 * closes a pen it is still the computer's turn, so the app calls this again.
 */
export function settle(state: DotsState): DotsState | null {
  if (state.turn !== 'computer' || isOver(state)) {
    return null;
  }
  return drawRail(state, chooseRail(state), 'computer');
}

// ---------------------------------------------------------------------------------------------
// Saves

/** The save, without `g` and `seed` (the codec adds those). */
export function encodeDots(state: DotsState): Record<string, unknown> {
  let turn = 'p';
  if (state.turn === 'computer') {
    turn = 'c';
  }
  return { v: state.level, r: state.rails, x: state.boxes, t: turn, l: state.last };
}

/** Rebuilds a game from its save. Throws if anything in it is damaged or doesn't fit together. */
export function decodeDots(raw: Record<string, unknown>, seed: number): DotsState {
  const level = raw.v as DotsLevel;
  if (!LEVELS.includes(level)) {
    throw new Error('Saved Dots and Boxes game has an unknown level');
  }
  const n = boardSize(level);
  const geo = geometry(n);
  const rails = raw.r;
  const boxes = raw.x;
  if (typeof rails !== 'string' || rails.length !== geo.total) {
    throw new Error('Saved Dots and Boxes rails have the wrong length');
  }
  if (typeof boxes !== 'string' || boxes.length !== n * n) {
    throw new Error('Saved Dots and Boxes pens have the wrong length');
  }
  for (const ch of rails) {
    if (ch !== EMPTY && ch !== PLAYER && ch !== COMPUTER) {
      throw new Error('Saved Dots and Boxes rails have a bad character');
    }
  }
  for (let box = 0; box < boxes.length; box++) {
    const ch = boxes[box];
    if (ch !== EMPTY && ch !== PLAYER && ch !== COMPUTER) {
      throw new Error('Saved Dots and Boxes pens have a bad character');
    }
    const closed = geo.sides[box].every((side) => rails[side] !== EMPTY);
    if (closed !== (ch !== EMPTY)) {
      throw new Error('Saved Dots and Boxes pens do not match the rails');
    }
  }
  let turn: DotsTurn;
  if (raw.t === 'p') {
    turn = 'player';
  } else if (raw.t === 'c') {
    turn = 'computer';
  } else {
    throw new Error('Saved Dots and Boxes game has an unknown turn');
  }
  const last = raw.l;
  if (typeof last !== 'number' || !Number.isInteger(last) || last < -1 || last >= geo.total) {
    throw new Error('Saved Dots and Boxes game has a bad last rail');
  }
  if (last >= 0 && rails[last] === EMPTY) {
    throw new Error('Saved Dots and Boxes last rail is not down');
  }
  if (last === -1 && rails.replaceAll(EMPTY, '').length > 0) {
    throw new Error('Saved Dots and Boxes game has rails but no last rail');
  }
  return { game: 'dots', seed, level, rails, boxes, turn, last };
}
