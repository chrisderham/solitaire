// Mahjong Solitaire rules as pure functions: state in, new state out (or null when a move is not allowed).

import { makeCard, mulberry32, replaceAt, sameRef, shuffle, type Card, type Pile, type PileRef } from './cards';

export const KINDS = 18;
export const TILES = 72;

export interface TilePosition {
  readonly x: number;
  readonly y: number;
  readonly layer: number;
}

/**
 * The shape of the stack: wide (12 tiles across, 5 down) suits a screen held sideways, tall
 * (6 across, 9 down) one held upright. A game keeps its shape until the next deal.
 */
export type MahjongShape = 'wide' | 'tall';
export const SHAPES: readonly MahjongShape[] = ['wide', 'tall'];

export interface MahjongState {
  readonly game: 'mahjong';
  readonly seed: number;
  readonly shape: MahjongShape;
  /** One pile per position of the shape's layout, holding 0 or 1 tile (always face up). */
  readonly tableau: readonly Pile[];
  /** Matched tiles, in the order they were removed. */
  readonly done: Pile;
}

/** Tile `id` (0–71) is kind floor(id / 4). Stored as a face-up Card whose rank is kind + 1. */
export function tileCard(id: number): Card {
  return makeCard(id, 'S', Math.floor(id / 4) + 1, true);
}

export function kindOf(card: Card): number {
  return card.rank - 1;
}

/** Adds a block of `cols` × `rows` positions, two half tiles apart, starting at (x0, y0). */
function block(out: TilePosition[], cols: number, rows: number, x0: number, y0: number, layer: number): void {
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      out.push({ x: x0 + col * 2, y: y0 + row * 2, layer });
    }
  }
}

/** Wide: an 8 × 5 floor with two-tile wings either side of the middle row, then 6 × 3, 4 × 2 and 2 on top. */
function buildWide(): TilePosition[] {
  const out: TilePosition[] = [];
  block(out, 8, 5, 0, 0, 0);
  for (const x of [-4, -2, 16, 18]) {
    out.push({ x, y: 4, layer: 0 });
  }
  block(out, 6, 3, 2, 2, 1);
  block(out, 4, 2, 4, 3, 2);
  block(out, 2, 1, 6, 4, 3);
  return out;
}

/** Tall: a 6 × 7 floor with one tile above and one below the middle, then 4 × 5, 2 × 3 and 2 on top. */
function buildTall(): TilePosition[] {
  const out: TilePosition[] = [];
  block(out, 6, 7, 0, 0, 0);
  out.push({ x: 5, y: -2, layer: 0 }, { x: 5, y: 14, layer: 0 });
  block(out, 4, 5, 2, 2, 1);
  block(out, 2, 3, 4, 4, 2);
  block(out, 1, 2, 5, 5, 3);
  return out;
}

/** Positions in half-tile units; a tile covers [x, x+2) × [y, y+2) on its layer. */
export const LAYOUTS: Record<MahjongShape, readonly TilePosition[]> = { wide: buildWide(), tall: buildTall() };

/** For each position: the positions on the layer above that cover it, and those blocking its left and right. */
interface Neighbours {
  readonly covers: readonly number[][];
  readonly left: readonly number[][];
  readonly right: readonly number[][];
}

function neighbours(layout: readonly TilePosition[]): Neighbours {
  const matching = (test: (p: TilePosition, q: TilePosition) => boolean) =>
    layout.map((p, i) => layout.map((_, j) => j).filter((j) => j !== i && test(p, layout[j])));
  return {
    covers: matching((p, q) => q.layer === p.layer + 1 && Math.abs(q.x - p.x) < 2 && Math.abs(q.y - p.y) < 2),
    left: matching((p, q) => q.layer === p.layer && q.x === p.x - 2 && Math.abs(q.y - p.y) < 2),
    right: matching((p, q) => q.layer === p.layer && q.x === p.x + 2 && Math.abs(q.y - p.y) < 2),
  };
}

const NEIGHBOURS: Record<MahjongShape, Neighbours> = { wide: neighbours(LAYOUTS.wide), tall: neighbours(LAYOUTS.tall) };

/** Free-ness of a position given which positions are occupied. */
function freeIn(shape: MahjongShape, occupied: readonly boolean[], position: number): boolean {
  if (!occupied[position]) {
    return false;
  }
  const near = NEIGHBOURS[shape];
  if (near.covers[position].some((j) => occupied[j])) {
    return false;
  }
  const leftOpen = !near.left[position].some((j) => occupied[j]);
  const rightOpen = !near.right[position].some((j) => occupied[j]);
  return leftOpen || rightOpen;
}

function occupiedOf(state: MahjongState): boolean[] {
  return LAYOUTS[state.shape].map((_, i) => (state.tableau[i]?.length ?? 0) > 0);
}

/** A position that has a tile, nothing on top, and an open left or right side. */
export function isFree(state: MahjongState, position: number): boolean {
  if (position < 0 || position >= TILES) {
    return false;
  }
  return freeIn(state.shape, occupiedOf(state), position);
}

export function freePositions(state: MahjongState): number[] {
  const occupied = occupiedOf(state);
  const out: number[] = [];
  for (let i = 0; i < TILES; i++) {
    if (freeIn(state.shape, occupied, i)) {
      out.push(i);
    }
  }
  return out;
}

interface Generated {
  /** Tile id per position index, or -1 for an empty position. */
  readonly tiles: readonly number[];
  /** Position pairs in a valid removal order (empty when the plain random fallback was used). */
  readonly solution: [number, number][];
}

const MAX_ATTEMPTS = 100;

/**
 * Places tile pairs onto `positions` so that the placement order, read as a removal order, clears
 * every one of them. Falls back to plain random placement if no attempt works out.
 */
function generate(
  shape: MahjongShape,
  positions: readonly number[],
  pairs: readonly (readonly [number, number])[],
  random: () => number,
): Generated {
  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
    const occupied: boolean[] = new Array<boolean>(TILES).fill(false);
    for (const p of positions) {
      occupied[p] = true;
    }
    const tiles: number[] = new Array<number>(TILES).fill(-1);
    const solution: [number, number][] = [];
    let ok = true;
    for (const pair of shuffle(pairs, random)) {
      const free = positions.filter((p) => freeIn(shape, occupied, p));
      if (free.length < 2) {
        ok = false;
        break;
      }
      const a = free.splice(Math.floor(random() * free.length), 1)[0];
      const b = free.splice(Math.floor(random() * free.length), 1)[0];
      tiles[a] = pair[0];
      tiles[b] = pair[1];
      occupied[a] = false;
      occupied[b] = false;
      solution.push([a, b]);
    }
    if (ok) {
      return { tiles, solution };
    }
  }
  const ids = shuffle(pairs.flat(), random);
  const tiles: number[] = new Array<number>(TILES).fill(-1);
  positions.forEach((p, k) => {
    tiles[p] = ids[k];
  });
  return { tiles, solution: [] };
}

function stateFrom(seed: number, shape: MahjongShape, tiles: readonly number[], done: Pile): MahjongState {
  return {
    game: 'mahjong',
    seed,
    shape,
    tableau: tiles.map((id) => {
      if (id < 0) {
        return [];
      }
      return [tileCard(id)];
    }),
    done,
  };
}

/** A new deal plus the position pairs that clear it, in removal order. */
export function dealWithSolution(
  seed: number,
  shape: MahjongShape = 'wide',
): { state: MahjongState; solution: [number, number][] } {
  const pairs: [number, number][] = [];
  for (let k = 0; k < KINDS; k++) {
    pairs.push([4 * k, 4 * k + 1], [4 * k + 2, 4 * k + 3]);
  }
  const everywhere = Array.from({ length: TILES }, (_, i) => i);
  const { tiles, solution } = generate(shape, everywhere, pairs, mulberry32(seed));
  return { state: stateFrom(seed, shape, tiles, []), solution };
}

export function newMahjong(seed: number, shape: MahjongShape = 'wide'): MahjongState {
  return dealWithSolution(seed, shape).state;
}

/**
 * Places that `count` tiles can sit on and still all be cleared, and the order that clears them: the
 * last `count / 2` pairs taken in a full clearing of the stack. While those are the only tiles left,
 * each pair is free at its turn exactly as it was in the full clearing.
 */
function clearablePlaces(shape: MahjongShape, count: number, random: () => number): [number, number][] {
  const everywhere = Array.from({ length: TILES }, (_, i) => i);
  const anyPairs = Array.from({ length: TILES / 2 }, (): [number, number] => [0, 0]);
  for (;;) {
    const { solution } = generate(shape, everywhere, anyPairs, random);
    if (solution.length === TILES / 2) {
      return solution.slice(solution.length - count / 2);
    }
  }
}

/**
 * Re-places the tiles still on the table so the rest of the game can be cleared; also returns the
 * removal order. `done` and the tile ids are unchanged. The tiles keep their places when those can be
 * cleared; otherwise (say the last two sit one on top of the other) they move to places that can.
 */
export function reshuffleWithSolution(
  state: MahjongState,
  seed: number,
): { state: MahjongState; solution: [number, number][] } {
  const positions: number[] = [];
  const byKind: number[][] = Array.from({ length: KINDS }, () => []);
  state.tableau.forEach((pile, i) => {
    if (pile.length > 0) {
      positions.push(i);
      byKind[kindOf(pile[0])].push(pile[0].id);
    }
  });
  const pairs: [number, number][] = [];
  for (const ids of byKind) {
    ids.sort((a, b) => a - b);
    for (let k = 0; k + 1 < ids.length; k += 2) {
      pairs.push([ids[k], ids[k + 1]]);
    }
  }
  const random = mulberry32(seed);
  const inPlace = generate(state.shape, positions, pairs, random);
  if (inPlace.solution.length === pairs.length) {
    return { state: stateFrom(state.seed, state.shape, inPlace.tiles, state.done), solution: inPlace.solution };
  }
  const places = clearablePlaces(state.shape, positions.length, random);
  const tiles: number[] = new Array<number>(TILES).fill(-1);
  shuffle(pairs, random).forEach((pair, k) => {
    const [a, b] = places[k];
    tiles[a] = pair[0];
    tiles[b] = pair[1];
  });
  return { state: stateFrom(state.seed, state.shape, tiles, state.done), solution: places };
}

export function shuffleRemaining(state: MahjongState, seed: number): MahjongState {
  return reshuffleWithSolution(state, seed).state;
}

export function pileOf(state: MahjongState, ref: PileRef): Pile {
  switch (ref.kind) {
    case 'tableau':
      return state.tableau[ref.index] ?? [];
    case 'done':
      if (ref.index === 0) {
        return state.done;
      }
      return [];
    default:
      return [];
  }
}

export function canPickUp(state: MahjongState, from: PileRef, index: number): boolean {
  return from.kind === 'tableau' && index === 0 && isFree(state, from.index);
}

/**
 * Pairs the free tile at `from` with the free tile at `to` when they are the same kind, and sends
 * both to `done` (`from` first). Returns null if the move breaks the rules.
 */
export function move(state: MahjongState, from: PileRef, index: number, to: PileRef): MahjongState | null {
  if (sameRef(from, to) || !canPickUp(state, from, index) || to.kind !== 'tableau' || !isFree(state, to.index)) {
    return null;
  }
  const a = state.tableau[from.index][0];
  const b = state.tableau[to.index][0];
  if (kindOf(a) !== kindOf(b)) {
    return null;
  }
  let tableau = replaceAt(state.tableau, from.index, [] as Pile);
  tableau = replaceAt(tableau, to.index, [] as Pile);
  return { ...state, tableau, done: [...state.done, a, b] };
}

/** Pairing is done by the UI through `move`, so tapping does nothing. */
export function tap(_state: MahjongState, _ref: PileRef, _index: number): MahjongState | null {
  return null;
}

/** Mahjong has no automatic finish. */
export function settle(_state: MahjongState): MahjongState | null {
  return null;
}

export function isWon(state: MahjongState): boolean {
  return state.tableau.every((pile) => pile.length === 0);
}

/** Two free tiles of the same kind exist. */
export function hasMoves(state: MahjongState): boolean {
  const seen = new Set<number>();
  for (const p of freePositions(state)) {
    const kind = kindOf(state.tableau[p][0]);
    if (seen.has(kind)) {
      return true;
    }
    seen.add(kind);
  }
  return false;
}

/** Every tile on the table and in done. */
export function allCards(state: MahjongState): Card[] {
  return [state.done, ...state.tableau].flat();
}
