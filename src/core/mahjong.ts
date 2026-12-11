// Mahjong Solitaire rules as pure functions: state in, new state out (or null when a move is not allowed).

import { makeCard, mulberry32, replaceAt, sameRef, shuffle, type Card, type Pile, type PileRef } from './cards';

export const KINDS = 18;
export const TILES = 72;

export interface TilePosition {
  readonly x: number;
  readonly y: number;
  readonly layer: number;
}

export interface MahjongState {
  readonly game: 'mahjong';
  readonly seed: number;
  /** One pile per LAYOUT position, holding 0 or 1 tile (always face up). */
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

function buildLayout(): TilePosition[] {
  const out: TilePosition[] = [];
  for (let row = 0; row < 5; row++) {
    for (let col = 0; col < 8; col++) {
      out.push({ x: col * 2, y: row * 2, layer: 0 });
    }
  }
  for (const x of [-4, -2, 16, 18]) {
    out.push({ x, y: 4, layer: 0 });
  }
  for (let row = 0; row < 3; row++) {
    for (let col = 0; col < 6; col++) {
      out.push({ x: 2 + col * 2, y: 2 + row * 2, layer: 1 });
    }
  }
  for (let row = 0; row < 2; row++) {
    for (let col = 0; col < 4; col++) {
      out.push({ x: 4 + col * 2, y: 3 + row * 2, layer: 2 });
    }
  }
  for (let col = 0; col < 2; col++) {
    out.push({ x: 6 + col * 2, y: 4, layer: 3 });
  }
  return out;
}

/** Positions in half-tile units; a tile covers [x, x+2) × [y, y+2) on its layer. */
export const LAYOUT: readonly TilePosition[] = buildLayout();

/** For each position: the positions on the layer above that cover it, and those blocking its left and right. */
const COVERS: readonly number[][] = LAYOUT.map((p, i) =>
  LAYOUT.map((_, j) => j).filter((j) => {
    const q = LAYOUT[j];
    return j !== i && q.layer === p.layer + 1 && Math.abs(q.x - p.x) < 2 && Math.abs(q.y - p.y) < 2;
  }),
);
const LEFT: readonly number[][] = LAYOUT.map((p) =>
  LAYOUT.map((_, j) => j).filter((j) => {
    const q = LAYOUT[j];
    return q.layer === p.layer && q.x === p.x - 2 && Math.abs(q.y - p.y) < 2;
  }),
);
const RIGHT: readonly number[][] = LAYOUT.map((p) =>
  LAYOUT.map((_, j) => j).filter((j) => {
    const q = LAYOUT[j];
    return q.layer === p.layer && q.x === p.x + 2 && Math.abs(q.y - p.y) < 2;
  }),
);

/** Free-ness of a position given which positions are occupied. */
function freeIn(occupied: readonly boolean[], position: number): boolean {
  if (!occupied[position]) {
    return false;
  }
  if (COVERS[position].some((j) => occupied[j])) {
    return false;
  }
  const leftOpen = !LEFT[position].some((j) => occupied[j]);
  const rightOpen = !RIGHT[position].some((j) => occupied[j]);
  return leftOpen || rightOpen;
}

function occupiedOf(state: MahjongState): boolean[] {
  return LAYOUT.map((_, i) => (state.tableau[i]?.length ?? 0) > 0);
}

/** A position that has a tile, nothing on top, and an open left or right side. */
export function isFree(state: MahjongState, position: number): boolean {
  if (position < 0 || position >= LAYOUT.length) {
    return false;
  }
  return freeIn(occupiedOf(state), position);
}

export function freePositions(state: MahjongState): number[] {
  const occupied = occupiedOf(state);
  const out: number[] = [];
  for (let i = 0; i < LAYOUT.length; i++) {
    if (freeIn(occupied, i)) {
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
function generate(positions: readonly number[], pairs: readonly (readonly [number, number])[], random: () => number): Generated {
  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
    const occupied: boolean[] = LAYOUT.map(() => false);
    for (const p of positions) {
      occupied[p] = true;
    }
    const tiles: number[] = LAYOUT.map(() => -1);
    const solution: [number, number][] = [];
    let ok = true;
    for (const pair of shuffle(pairs, random)) {
      const free = positions.filter((p) => freeIn(occupied, p));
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
  const tiles: number[] = LAYOUT.map(() => -1);
  positions.forEach((p, k) => {
    tiles[p] = ids[k];
  });
  return { tiles, solution: [] };
}

function stateFrom(seed: number, tiles: readonly number[], done: Pile): MahjongState {
  return {
    game: 'mahjong',
    seed,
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
export function dealWithSolution(seed: number): { state: MahjongState; solution: [number, number][] } {
  const pairs: [number, number][] = [];
  for (let k = 0; k < KINDS; k++) {
    pairs.push([4 * k, 4 * k + 1], [4 * k + 2, 4 * k + 3]);
  }
  const { tiles, solution } = generate(
    LAYOUT.map((_, i) => i),
    pairs,
    mulberry32(seed),
  );
  return { state: stateFrom(seed, tiles, []), solution };
}

export function newMahjong(seed: number): MahjongState {
  return dealWithSolution(seed).state;
}

/**
 * Re-places the tiles still on the table over the same occupied positions so the rest of the game
 * can be cleared; also returns the removal order. `done` and the tile ids are unchanged.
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
  const { tiles, solution } = generate(positions, pairs, mulberry32(seed));
  return { state: { ...stateFrom(state.seed, tiles, state.done) }, solution };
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
