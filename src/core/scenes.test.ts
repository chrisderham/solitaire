import { describe, expect, it } from 'vitest';
import { mulberry32 } from './cards';
import { KINDS, SCENES, SCENE_H, SCENE_IDS, SCENE_W, areaOf, boxOf, changed, changesFor, itemsIn, pickScene, type Box, type Difference, type SceneId } from './scenes';

/** Every single change that could be made to a scene. */
function everyChange(scene: SceneId): Difference[] {
  const all: Difference[] = [];
  SCENES[scene].forEach((thing, item) => {
    for (const change of changesFor(thing)) {
      let ways = 1;
      if (change === 'swapped') {
        ways = thing.swap?.length ?? 0;
      }
      for (let to = 0; to < ways; to++) {
        all.push({ item, change, to, side: 1 });
      }
    }
  });
  return all;
}

/** How much of a box is covered by another. */
function covered(box: Box, over: Box): number {
  const w = Math.min(box.x + box.w, over.x + over.w) - Math.max(box.x, over.x);
  const h = Math.min(box.y + box.h, over.y + over.h) - Math.max(box.y, over.y);
  if (w <= 0 || h <= 0) {
    return 0;
  }
  return (w * h) / (box.w * box.h);
}

describe('the farm scenes', () => {
  for (const scene of SCENE_IDS) {
    describe(scene, () => {
      it('has plenty of things that can change', () => {
        expect(SCENES[scene].filter((thing) => changesFor(thing).length > 1).length).toBeGreaterThanOrEqual(16);
      });

      it('keeps everything on the picture, changed or not', () => {
        for (const difference of everyChange(scene)) {
          const thing = SCENES[scene][difference.item];
          for (const one of [thing, changed(thing, difference)]) {
            if (!one) {
              continue;
            }
            const box = boxOf(one);
            const name = `${thing.kind} ${difference.change}`;
            // A little may run off the edge, never so much that it is hard to see.
            expect(box.x, name).toBeGreaterThan(-box.w * 0.2);
            expect(box.x + box.w, name).toBeLessThan(SCENE_W + box.w * 0.2);
            expect(box.y, name).toBeGreaterThan(-box.h * 0.2);
            expect(box.y + box.h, name).toBeLessThan(SCENE_H + 4);
          }
        }
      });

      it('never hides a changed thing behind something nearer', () => {
        for (const difference of everyChange(scene)) {
          const thing = SCENES[scene][difference.item];
          const boxes = [boxOf(thing)];
          const now = changed(thing, difference);
          if (now) {
            boxes.push(boxOf(now));
          }
          for (const box of boxes) {
            for (const nearer of SCENES[scene].slice(difference.item + 1)) {
              let front = boxOf(nearer);
              if (nearer.kind === 'cottage' || nearer.kind === 'snowcottage') {
                // Its roof starts a little way down its box: a chimney shows above it.
                front = { ...front, y: front.y + front.h * 0.13 };
              }
              expect(covered(box, front), `${thing.kind} ${difference.change} behind ${nearer.kind}`).toBeLessThan(0.5);
            }
          }
        }
      });

      it('only swaps a thing for a different one, and only moves it far enough to see', () => {
        for (const thing of SCENES[scene]) {
          expect(thing.swap ?? []).not.toContain(thing.kind);
          if (thing.move) {
            const box = boxOf(thing);
            expect(Math.hypot(...thing.move), thing.kind).toBeGreaterThan(Math.min(box.w, box.h) * 0.45);
          }
        }
      });
    });
  }

  it('draws one picture as the scene is, but for its own differences', () => {
    const differences: Difference[] = [
      { item: 0, change: 'gone', to: 0, side: 0 },
      { item: 3, change: 'swapped', to: 0, side: 1 },
    ];
    const left = itemsIn('yard', differences, 0);
    const right = itemsIn('yard', differences, 1);
    expect(left).toHaveLength(SCENES.yard.length - 1);
    expect(left).toEqual(SCENES.yard.slice(1));
    expect(right).toHaveLength(SCENES.yard.length);
    expect(right[3].kind).toBe('butterfly');
    expect(right.filter((thing, i) => thing !== SCENES.yard[i])).toHaveLength(1);
  });

  it('keeps hanging things hanging when they shrink or are swapped', () => {
    const shirt = SCENES.garden.findIndex((thing) => thing.kind === 'shirt');
    const top = boxOf(SCENES.garden[shirt]).y;
    for (const change of ['small', 'swapped'] as const) {
      const now = changed(SCENES.garden[shirt], { item: shirt, change, to: 0, side: 0 });
      expect(boxOf(now!).y).toBeCloseTo(top);
    }
  });

  it('covers a moved thing in both its places', () => {
    const item = SCENES.yard.findIndex((thing) => thing.move);
    const difference: Difference = { item, change: 'moved', to: 0, side: 0 };
    const area = areaOf('yard', difference);
    for (const box of [boxOf(SCENES.yard[item]), boxOf(changed(SCENES.yard[item], difference)!)]) {
      expect(covered(box, area)).toBeCloseTo(1);
    }
  });

  it('gives every thing a size', () => {
    for (const [w, h] of Object.values(KINDS)) {
      expect(w).toBeGreaterThan(0);
      expect(h).toBeGreaterThan(0);
    }
  });

  it('never picks the same scene twice running, and gets round to them all', () => {
    const seen = new Set<SceneId>();
    let last: SceneId | null = null;
    const random = mulberry32(5);
    for (let i = 0; i < 60; i++) {
      const next: SceneId = pickScene(Math.floor(random() * 2 ** 31), last);
      expect(next).not.toBe(last);
      seen.add(next);
      last = next;
    }
    expect(seen.size).toBe(SCENE_IDS.length);
  });
});
