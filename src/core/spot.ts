// Spot the Difference: a farm scene drawn twice, with a few things changed in one picture or the other. The
// changes are picked from the seed, so there is no end of them. Pure and immutable; the scenes and what can
// change in them are in scenes.ts.

import { mulberry32, shuffle } from './cards';
import {
  CHANGES,
  SCENES,
  SCENE_IDS,
  boxOf,
  changed,
  changesFor,
  type Box,
  type Change,
  type Difference,
  type SceneId,
} from './scenes';

export type SpotLevel = 'easy' | 'medium' | 'hard';
export const LEVELS: readonly SpotLevel[] = ['easy', 'medium', 'hard'];

/** How many differences each level has. */
export const DIFFERENCES: Readonly<Record<SpotLevel, number>> = { easy: 5, medium: 7, hard: 10 };

/** What can happen to a thing at each level: something smaller, or turned round, is harder to see. */
export const LEVEL_CHANGES: Readonly<Record<SpotLevel, readonly Change[]>> = {
  easy: ['gone', 'moved', 'swapped'],
  medium: ['gone', 'moved', 'swapped', 'small'],
  hard: CHANGES,
};

export interface SpotState {
  readonly game: 'spot';
  readonly seed: number;
  readonly level: SpotLevel;
  readonly scene: SceneId;
  readonly differences: readonly Difference[];
  /** One '1' for each difference found, else '0'. */
  readonly found: string;
}

/** A tap this near a changed thing (on the 400 by 300 picture) counts as finding it. */
const NEAR = 7;
/** Small things can be tapped as if they were this big. */
const TAP_SIZE = 40;

/** Where a difference can be tapped: on the thing as it is in either picture. */
export function tapAreas(scene: SceneId, difference: Difference): Box[] {
  const item = SCENES[scene][difference.item];
  const boxes = [boxOf(item)];
  const now = changed(item, difference);
  if (now) {
    boxes.push(boxOf(now));
  }
  return boxes.map((box) => {
    const w = Math.max(TAP_SIZE, box.w + NEAR * 2);
    const h = Math.max(TAP_SIZE, box.h + NEAR * 2);
    return { x: box.x + box.w / 2 - w / 2, y: box.y + box.h / 2 - h / 2, w, h };
  });
}

/** How far two boxes lie over one another, as a share of the smaller one. */
function overlap(a: Box, b: Box): number {
  const w = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
  const h = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
  if (w <= 0 || h <= 0) {
    return 0;
  }
  return (w * h) / Math.min(a.w * a.h, b.w * b.h);
}

/** Two differences this much over one another would be hard to tell apart. */
const TOO_CLOSE = 0.2;

export function newSpot(seed: number, level: SpotLevel = LEVELS[0], scene: SceneId = SCENE_IDS[0]): SpotState {
  const random = mulberry32(seed);
  const items = SCENES[scene];
  const order = shuffle(items.map((_, index) => index), random);
  const used = new Map<Change, number>();
  const differences: Difference[] = [];
  const taken: Box[][] = [];
  for (const index of order) {
    if (differences.length === DIFFERENCES[level]) {
      break;
    }
    // A mixture: whichever of the things that can happen to this one has happened least so far.
    const choices = shuffle(changesFor(items[index]).filter((change) => LEVEL_CHANGES[level].includes(change)), random);
    if (choices.length === 0) {
      continue;
    }
    const change = choices.reduce((best, next) => {
      if ((used.get(next) ?? 0) < (used.get(best) ?? 0)) {
        return next;
      }
      return best;
    });
    let to = 0;
    if (change === 'swapped') {
      to = Math.floor(random() * (items[index].swap?.length ?? 1));
    }
    let side: 0 | 1 = 0;
    if (random() < 0.5) {
      side = 1;
    }
    const difference: Difference = { item: index, change, to, side };
    const areas = tapAreas(scene, difference);
    if (taken.some((others) => others.some((other) => areas.some((area) => overlap(area, other) > TOO_CLOSE)))) {
      continue;
    }
    differences.push(difference);
    taken.push(areas);
    used.set(change, (used.get(change) ?? 0) + 1);
  }
  return { game: 'spot', seed, level, scene, differences, found: '0'.repeat(differences.length) };
}

export function isFound(state: SpotState, index: number): boolean {
  return state.found[index] === '1';
}

export function foundCount(state: SpotState): number {
  return [...state.found].filter((mark) => mark === '1').length;
}

export function isWon(state: SpotState): boolean {
  return !state.found.includes('0');
}

/** The difference at a point of the picture (400 by 300), the nearest if there are two, or -1. */
export function differenceAt(state: SpotState, x: number, y: number): number {
  let best = -1;
  let nearest = Infinity;
  state.differences.forEach((difference, index) => {
    for (const area of tapAreas(state.scene, difference)) {
      if (x < area.x || x > area.x + area.w || y < area.y || y > area.y + area.h) {
        continue;
      }
      // Measured in boxes, so a small thing beside a big one still wins a tap that lands on it.
      const away = Math.hypot((x - area.x - area.w / 2) / area.w, (y - area.y - area.h / 2) / area.h);
      if (away < nearest) {
        nearest = away;
        best = index;
      }
    }
  });
  return best;
}

/** Marks a difference as found. Null if it already is, or there is no such difference. */
export function find(state: SpotState, index: number): SpotState | null {
  if (index < 0 || index >= state.differences.length || isFound(state, index)) {
    return null;
  }
  return { ...state, found: `${state.found.slice(0, index)}1${state.found.slice(index + 1)}` };
}

/** The save, without `g` and `seed` (the codec adds those). */
export function encodeSpot(state: SpotState): Record<string, unknown> {
  return {
    v: state.level,
    p: state.scene,
    d: state.differences.map((one) => [one.item, CHANGES.indexOf(one.change), one.to, one.side].join('.')).join(','),
    f: state.found,
  };
}

/** Rebuilds a game from its save. Throws if anything in it is damaged or doesn't fit together. */
export function decodeSpot(raw: Record<string, unknown>, seed: number): SpotState {
  const level = raw.v as SpotLevel;
  if (!LEVELS.includes(level)) {
    throw new Error('Saved Spot the Difference has an unknown level');
  }
  const scene = raw.p as SceneId;
  if (!SCENE_IDS.includes(scene)) {
    throw new Error('Saved Spot the Difference has an unknown picture');
  }
  if (typeof raw.d !== 'string' || !/^\d+\.\d\.\d\.[01](,\d+\.\d\.\d\.[01])*$/.test(raw.d)) {
    throw new Error('Saved Spot the Difference has no differences');
  }
  const items = SCENES[scene];
  const seen = new Set<number>();
  const differences = raw.d.split(',').map((text): Difference => {
    const [item, code, to, side] = text.split('.').map(Number);
    const change = CHANGES[code];
    const thing = items[item];
    if (!thing || !change || seen.has(item) || !changesFor(thing).includes(change)) {
      throw new Error('Saved Spot the Difference has a difference that can not be');
    }
    if (to !== 0 && (change !== 'swapped' || to >= (thing.swap?.length ?? 0))) {
      throw new Error('Saved Spot the Difference has a bad swap');
    }
    seen.add(item);
    if (side === 1) {
      return { item, change, to, side: 1 };
    }
    return { item, change, to, side: 0 };
  });
  const found = raw.f;
  if (differences.length !== DIFFERENCES[level] || typeof found !== 'string' || found.length !== differences.length || !/^[01]+$/.test(found)) {
    throw new Error('Saved Spot the Difference has the wrong number of differences');
  }
  return { game: 'spot', seed, level, scene, differences, found };
}
