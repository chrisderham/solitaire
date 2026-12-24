// The six farm scenes that Spot the Difference and the Jigsaw share. Here is only what goes where: every
// scene is a backdrop with separate things standing on it, so Spot the Difference can change them. The
// drawings themselves are in src/ui/scene-art.ts.

/** Every scene is drawn on this grid. */
export const SCENE_W = 400;
export const SCENE_H = 300;

/**
 * Each thing's own size on the grid (width, height), and whether it looks different turned round. The
 * drawings fill these boxes.
 */
export const KINDS = {
  sun: [48, 48, false],
  moon: [34, 38, true],
  star: [18, 18, false],
  cloud: [70, 32, false],
  bird: [28, 16, false],
  balloon: [40, 58, false],
  kite: [34, 60, false],
  barn: [96, 92, false],
  snowbarn: [96, 92, false],
  cottage: [120, 104, false],
  snowcottage: [120, 104, false],
  vane: [24, 26, true],
  chimney: [16, 24, false],
  smoke: [24, 30, true],
  silo: [32, 84, false],
  windmill: [60, 92, false],
  henhouse: [50, 48, true],
  kennel: [42, 34, true],
  tree: [58, 74, false],
  appletree: [62, 76, false],
  snowpine: [48, 80, false],
  bush: [44, 26, false],
  sunflower: [22, 56, false],
  tulips: [28, 28, false],
  daisies: [30, 22, false],
  pumpkin: [32, 26, false],
  cabbage: [26, 18, false],
  mushroom: [24, 24, false],
  reeds: [26, 48, true],
  wheat: [24, 34, false],
  lily: [30, 14, false],
  bale: [38, 34, false],
  haystack: [52, 42, false],
  tractor: [78, 58, true],
  barrow: [54, 32, true],
  churn: [20, 32, false],
  bucket: [20, 20, false],
  basket: [32, 24, false],
  scarecrow: [54, 78, false],
  beehive: [30, 36, false],
  signpost: [32, 42, true],
  can: [36, 26, true],
  boat: [68, 40, true],
  ladder: [22, 66, false],
  pot: [22, 32, false],
  lantern: [16, 28, false],
  snowman: [46, 66, true],
  sledge: [52, 24, true],
  present: [26, 26, false],
  wreath: [22, 24, false],
  cow: [66, 48, true],
  horse: [66, 60, true],
  sheep: [46, 36, true],
  pig: [48, 32, true],
  hen: [30, 30, true],
  chick: [14, 14, false],
  duck: [30, 24, true],
  dog: [42, 36, true],
  cat: [30, 36, true],
  rabbit: [24, 30, true],
  fox: [48, 32, true],
  frog: [26, 18, false],
  butterfly: [22, 18, false],
  dragonfly: [28, 18, true],
  robin: [22, 20, true],
  crow: [28, 22, true],
  owl: [22, 28, false],
  snail: [26, 18, true],
  hedgehog: [30, 18, true],
  shirt: [32, 30, false],
  trousers: [24, 36, false],
  dress: [32, 38, false],
  towel: [26, 32, false],
  sock: [16, 24, true],
  clock: [38, 38, false],
  picture: [46, 36, true],
  lamp: [44, 40, false],
  jug: [26, 32, true],
  teapot: [44, 30, true],
  cup: [24, 18, true],
  cake: [46, 38, false],
  loaf: [40, 22, false],
  cheese: [34, 22, true],
  jar: [18, 24, false],
  plate: [30, 30, false],
  apples: [44, 28, false],
  vase: [34, 56, false],
  candle: [14, 30, false],
  chair: [42, 72, true],
  pan: [24, 44, false],
} as const satisfies Record<string, readonly [number, number, boolean]>;

export type Kind = keyof typeof KINDS;

/** Things that hang (from a line, a hook or the ceiling): made smaller or swapped, they keep their top where it was. */
const HUNG: ReadonlySet<Kind> = new Set(['shirt', 'trousers', 'dress', 'towel', 'sock', 'lamp', 'pan', 'clock', 'picture', 'wreath']);

export interface SceneItem {
  readonly kind: Kind;
  /** The middle of its foot. */
  readonly x: number;
  readonly y: number;
  /** Its size: 1 is the size in KINDS. */
  readonly s: number;
  /** Drawn facing the other way. */
  readonly flip?: boolean;
  /** Part of the setting: never changed. */
  readonly still?: boolean;
  /** Things of much the same size that could stand here instead. */
  readonly swap?: readonly Kind[];
  /** How far it can move and still be in plain sight, across and down. */
  readonly move?: readonly [number, number];
}

export interface Box {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
}

/** The scenes, in the order the Jigsaw lists them. */
export const SCENE_IDS = ['yard', 'pond', 'garden', 'harvest', 'kitchen', 'snow'] as const;
export type SceneId = (typeof SCENE_IDS)[number];

/** A scene for a new game: any but the one just played. */
export function pickScene(seed: number, last: SceneId | null): SceneId {
  const others = SCENE_IDS.filter((id) => id !== last);
  return others[Math.abs(Math.floor(seed)) % others.length];
}

function it(kind: Kind, x: number, y: number, s = 1, extra: Partial<SceneItem> = {}): SceneItem {
  return { kind, x, y, s, ...extra };
}

/** What stands in each scene, from the back to the front. */
export const SCENES: Readonly<Record<SceneId, readonly SceneItem[]>> = {
  yard: [
    it('sun', 40, 62, 1, { move: [38, 0] }),
    it('cloud', 200, 44, 1, { move: [0, 22] }),
    it('cloud', 352, 58, 0.85, { move: [-34, -14] }),
    it('bird', 270, 34, 0.9, { swap: ['butterfly'], move: [22, 12] }),
    it('windmill', 262, 146, 0.8, { swap: ['silo'] }),
    it('tree', 372, 168, 1.05, { swap: ['appletree'] }),
    it('barn', 112, 178, 1.2, { still: true }),
    it('vane', 112, 72, 1),
    it('silo', 190, 176, 1),
    it('henhouse', 322, 178, 0.95),
    it('bale', 232, 196, 0.95, { swap: ['pumpkin'] }),
    it('signpost', 24, 202, 1),
    it('tractor', 288, 238, 1.05),
    it('cow', 62, 246, 1.05, { swap: ['horse'] }),
    it('churn', 172, 214, 1, { swap: ['bucket'], move: [-26, 2] }),
    it('pig', 178, 256, 1.05, { swap: ['sheep'], move: [-12, 14] }),
    it('dog', 366, 270, 1.05, { swap: ['cat'] }),
    it('hen', 232, 286, 1, { move: [-28, 0] }),
    it('chick', 264, 288, 1.3, { move: [16, 2] }),
    it('chick', 306, 286, 1.3),
    it('sunflower', 14, 292, 1),
    it('sunflower', 36, 295, 0.95),
    it('tulips', 122, 294, 1, { swap: ['mushroom'] }),
  ],
  pond: [
    it('cloud', 70, 46, 1, { move: [0, 20] }),
    it('sun', 210, 58, 0.95, { move: [-36, 4] }),
    it('balloon', 310, 84, 1.05, { swap: ['kite'], move: [34, -6] }),
    it('bird', 140, 34, 0.9, { move: [18, 20] }),
    it('windmill', 44, 140, 0.95),
    it('tree', 356, 148, 1.15, { swap: ['appletree'] }),
    it('horse', 268, 138, 0.75, { swap: ['cow'] }),
    it('sheep', 112, 142, 0.8, { swap: ['pig'] }),
    it('sheep', 160, 134, 0.7, { move: [30, 2] }),
    it('henhouse', 218, 134, 0.75, { swap: ['kennel'] }),
    it('reeds', 92, 194, 1),
    it('reeds', 322, 182, 1),
    it('duck', 152, 196, 1, { move: [-16, 12] }),
    it('boat', 240, 206, 1.05),
    it('duck', 170, 232, 1.1, { swap: ['frog'] }),
    it('lily', 296, 214, 1),
    it('dragonfly', 124, 172, 1, { swap: ['butterfly'] }),
    it('frog', 252, 244, 1, { swap: ['lily'] }),
    it('signpost', 28, 214, 1),
    it('dog', 46, 278, 1.1, { swap: ['cat', 'fox'] }),
    it('bucket', 88, 280, 1, { swap: ['basket'], move: [18, 4] }),
    it('daisies', 150, 292, 1, { swap: ['mushroom'] }),
    it('rabbit', 344, 264, 1.1),
    it('tulips', 382, 286, 1),
    it('snail', 302, 290, 1, { swap: ['hedgehog'], move: [-34, 0] }),
  ],
  garden: [
    it('sun', 40, 58, 0.95, { swap: ['cloud'] }),
    it('cloud', 144, 48, 0.95, { move: [-24, 10] }),
    it('bird', 206, 34, 0.9, { move: [-8, 20] }),
    it('smoke', 344, 47, 1),
    it('chimney', 338, 70, 1),
    it('cottage', 318, 168, 1.15, { still: true }),
    it('appletree', 34, 168, 1.1, { swap: ['tree'] }),
    it('shirt', 98, 142, 1, { swap: ['dress'] }),
    it('trousers', 134, 148, 1, { swap: ['towel'] }),
    it('sock', 162, 136, 1),
    it('sock', 180, 136, 1),
    it('dress', 214, 150, 1, { swap: ['shirt'] }),
    it('beehive', 40, 218, 1.05, { swap: ['churn'] }),
    it('butterfly', 78, 188, 1, { move: [22, 6] }),
    it('barrow', 140, 214, 1.05),
    it('basket', 200, 212, 1, { swap: ['bucket', 'pumpkin'], move: [18, 2] }),
    it('pot', 268, 188, 1, { move: [12, 6] }),
    it('cat', 368, 204, 1.05, { swap: ['rabbit'] }),
    it('tulips', 246, 246, 1.1, { swap: ['daisies'] }),
    it('can', 312, 250, 1.05),
    it('hen', 80, 262, 1.05, { swap: ['duck'] }),
    it('snail', 142, 268, 1, { move: [26, 6] }),
    it('sunflower', 386, 292, 1),
    it('daisies', 206, 290, 1),
    it('mushroom', 26, 288, 1, { swap: ['cabbage'] }),
    it('hedgehog', 336, 290, 1.05),
  ],
  harvest: [
    it('cloud', 56, 44, 0.95, { move: [22, 16] }),
    it('kite', 134, 74, 0.95, { swap: ['balloon'] }),
    it('sun', 236, 56, 0.95, { move: [32, 2] }),
    it('bird', 318, 36, 0.9, { move: [-22, 10] }),
    it('windmill', 196, 138, 0.8, { swap: ['silo'] }),
    it('appletree', 356, 176, 1.4),
    it('ladder', 312, 182, 1),
    it('haystack', 262, 172, 1.05, { swap: ['bale'] }),
    it('tractor', 62, 168, 0.95),
    it('scarecrow', 150, 206, 1.15),
    it('crow', 118, 128, 1, { swap: ['robin'], move: [-28, 6] }),
    it('wheat', 208, 206, 1.05),
    it('wheat', 234, 212, 1.05),
    it('barrow', 294, 226, 1.15),
    it('basket', 366, 210, 1.05, { swap: ['bucket'] }),
    it('fox', 40, 220, 1, { swap: ['dog'] }),
    it('pumpkin', 100, 250, 1.1, { swap: ['cabbage'], move: [-22, 4] }),
    it('cabbage', 156, 246, 1.05, { move: [14, 6] }),
    it('cabbage', 206, 252, 1.05, { swap: ['mushroom'] }),
    it('crow', 252, 254, 1),
    it('rabbit', 354, 268, 1.1),
    it('sunflower', 16, 292, 1),
    it('hedgehog', 72, 290, 1.05),
    it('pumpkin', 146, 292, 1.05),
    it('bale', 214, 296, 0.95),
    it('mushroom', 284, 290, 1, { swap: ['tulips'], move: [20, 2] }),
  ],
  kitchen: [
    it('clock', 38, 62, 1.05, { swap: ['plate'] }),
    it('picture', 96, 60, 1),
    it('lamp', 200, 48, 1.05),
    it('pan', 272, 58, 1, { swap: ['towel'] }),
    it('pan', 302, 58, 1),
    it('pan', 332, 58, 1),
    it('pot', 164, 132, 0.95, { swap: ['jug'], move: [20, 0] }),
    it('robin', 222, 132, 1, { swap: ['butterfly'] }),
    it('plate', 30, 118, 1),
    it('jar', 64, 118, 1),
    it('jar', 88, 118, 1, { swap: ['candle'] }),
    it('jug', 34, 166, 1),
    it('cup', 80, 166, 1.15, { move: [-14, 0] }),
    it('vase', 300, 138, 1, { swap: ['candle'] }),
    it('owl', 336, 138, 1, { swap: ['jar'] }),
    it('basket', 370, 138, 1, { swap: ['loaf'] }),
    it('teapot', 142, 206, 1.1),
    it('cup', 184, 206, 1),
    it('cake', 226, 206, 1.05, { swap: ['loaf'] }),
    it('candle', 262, 206, 1, { swap: ['jar'] }),
    it('cheese', 292, 206, 1),
    it('apples', 336, 206, 1),
    it('chair', 52, 268, 1.1),
    it('cat', 176, 286, 1.15, { swap: ['dog'] }),
    it('churn', 238, 284, 1, { swap: ['bucket'], move: [24, 0] }),
    it('basket', 306, 288, 1.1, { swap: ['pumpkin'] }),
  ],
  snow: [
    it('star', 34, 36, 1.15, { move: [16, 22] }),
    it('star', 150, 32, 1.15),
    it('star', 232, 44, 1.05, { move: [-24, 6] }),
    it('moon', 318, 60, 1.1),
    it('star', 376, 38, 1.15),
    it('snowpine', 30, 156, 1.05),
    it('snowpine', 200, 140, 0.8),
    it('snowpine', 372, 158, 1.1),
    it('snowbarn', 112, 168, 1.15, { still: true }),
    it('smoke', 262, 86, 1),
    it('chimney', 258, 108, 1, { still: true }),
    it('snowcottage', 280, 176, 0.82, { still: true }),
    it('wreath', 112, 134, 0.95),
    it('owl', 200, 172, 1, { swap: ['crow'] }),
    it('lantern', 176, 208, 1.05),
    it('horse', 36, 226, 0.95, { swap: ['cow'] }),
    it('snowman', 226, 248, 1.1),
    it('sledge', 326, 232, 1.05),
    it('robin', 376, 208, 1, { swap: ['bird'] }),
    it('present', 122, 224, 1, { swap: ['basket'], move: [22, 4] }),
    it('rabbit', 296, 278, 1.05, { swap: ['cat'] }),
    it('fox', 82, 272, 1.05, { swap: ['dog'] }),
    it('lantern', 160, 286, 1.1, { swap: ['bucket'] }),
    it('present', 366, 286, 1.05),
    it('robin', 24, 284, 1.05, { move: [14, -10] }),
  ],
};

// ---- Differences ----------------------------------------------------------------------------

/** Never only a colour: that would be unfair to anyone who can't tell colours apart. */
export type Change = 'gone' | 'turned' | 'small' | 'moved' | 'swapped';
export const CHANGES: readonly Change[] = ['gone', 'turned', 'small', 'moved', 'swapped'];

/** One difference: which thing in the scene, what happened to it, and which of the two pictures shows it changed. */
export interface Difference {
  readonly item: number;
  readonly change: Change;
  /** Which of the things it could be swapped for (0 unless swapped). */
  readonly to: number;
  readonly side: 0 | 1;
}

/** How small a thing goes: clearly smaller, still easy to see. */
const SMALL = 0.62;
/** Anything smaller than this can't shrink any further. */
const SMALLEST = 24;

export function boxOf(item: SceneItem): Box {
  const [w, h] = KINDS[item.kind];
  return { x: item.x - (w * item.s) / 2, y: item.y - h * item.s, w: w * item.s, h: h * item.s };
}

/** Everything that could happen to a thing. */
export function changesFor(item: SceneItem): Change[] {
  if (item.still) {
    return [];
  }
  const box = boxOf(item);
  const changes: Change[] = ['gone'];
  if (KINDS[item.kind][2]) {
    changes.push('turned');
  }
  if (Math.min(box.w, box.h) >= SMALLEST) {
    changes.push('small');
  }
  if (item.move) {
    changes.push('moved');
  }
  if (item.swap) {
    changes.push('swapped');
  }
  return changes;
}

/** The changed thing, lifted back up to where it hangs if it is one that hangs. */
function hung(before: SceneItem, after: SceneItem): SceneItem {
  if (!HUNG.has(before.kind)) {
    return after;
  }
  return { ...after, y: before.y - KINDS[before.kind][1] * before.s + KINDS[after.kind][1] * after.s };
}

/** The thing as the changed picture shows it, or null when it has gone. */
export function changed(item: SceneItem, difference: Difference): SceneItem | null {
  switch (difference.change) {
    case 'gone':
      return null;
    case 'turned':
      return { ...item, flip: !item.flip };
    case 'small':
      return hung(item, { ...item, s: item.s * SMALL });
    case 'moved': {
      const [dx, dy] = item.move ?? [0, 0];
      return { ...item, x: item.x + dx, y: item.y + dy };
    }
    case 'swapped': {
      const kind = item.swap?.[difference.to] ?? item.kind;
      return hung(item, { ...item, kind });
    }
  }
}

/** What stands in one of the two pictures. */
export function itemsIn(scene: SceneId, differences: readonly Difference[], side: 0 | 1): SceneItem[] {
  const items: SceneItem[] = [];
  SCENES[scene].forEach((item, index) => {
    const difference = differences.find((one) => one.item === index && one.side === side);
    if (!difference) {
      items.push(item);
      return;
    }
    const now = changed(item, difference);
    if (now) {
      items.push(now);
    }
  });
  return items;
}

/** The part of the picture a difference covers: the thing as it is in both pictures. */
export function areaOf(scene: SceneId, difference: Difference): Box {
  const item = SCENES[scene][difference.item];
  const before = boxOf(item);
  const now = changed(item, difference);
  if (!now) {
    return before;
  }
  const after = boxOf(now);
  const x = Math.min(before.x, after.x);
  const y = Math.min(before.y, after.y);
  return {
    x,
    y,
    w: Math.max(before.x + before.w, after.x + after.w) - x,
    h: Math.max(before.y + before.h, after.y + after.h) - y,
  };
}
