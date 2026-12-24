import { describe, expect, it } from 'vitest';
import { KINDS, SCENES, SCENE_IDS, itemsIn, type Kind } from '../core/scenes';
import { newSpot } from '../core/spot';
import { itemArt, sceneSvg } from './scene-art';
import { SPOT_BAR, SPOT_GAP, SPOT_PAD, fitSpot } from './spot-view';

describe('fitSpot', () => {
  for (const [width, height, stacked] of [
    [1280, 728, false],
    [800, 1208, true],
    [1024, 696, false],
    [360, 640, true],
    [390, 740, true],
    [740, 304, false],
    [844, 334, false],
  ] as const) {
    it(`fits two pictures on ${width} x ${height}`, () => {
      const fit = fitSpot(width, height);
      expect(fit.stacked).toBe(stacked);
      expect(fit.w / fit.h).toBeCloseTo(4 / 3, 1);
      let across = fit.w * 2 + SPOT_GAP;
      let down = fit.h;
      if (stacked) {
        across = fit.w;
        down = fit.h * 2 + SPOT_GAP;
      }
      expect(across + 2 * SPOT_PAD).toBeLessThanOrEqual(width);
      expect(down + SPOT_GAP + SPOT_BAR + 2 * SPOT_PAD).toBeLessThanOrEqual(height);
    });
  }
});

describe('the drawings', () => {
  it('has one for every kind of thing, with its tags in order', () => {
    for (const kind of Object.keys(KINDS) as Kind[]) {
      const art = itemArt({ kind, x: 100, y: 100, s: 1 });
      expect(art.length, kind).toBeGreaterThan(80);
      expect(art, kind).not.toMatch(/undefined|NaN/);
      expect((art.match(/<g/g) ?? []).length, kind).toBe((art.match(/<\/g>/g) ?? []).length);
    }
  });

  it('draws every scene whole', () => {
    for (const scene of SCENE_IDS) {
      const svg = sceneSvg(scene);
      expect(svg).toMatch(/^<svg xmlns=[^>]+>.*<\/svg>$/s);
      expect(svg).not.toMatch(/undefined|NaN/);
    }
  });

  it('draws the two pictures of a puzzle differently, but on the same background', () => {
    for (const scene of SCENE_IDS) {
      const state = newSpot(4, 'hard', scene);
      const [left, right] = ([0, 1] as const).map((side) => sceneSvg(scene, itemsIn(scene, state.differences, side)));
      expect(left).not.toBe(right);
      const start = sceneSvg(scene).indexOf(itemArt(SCENES[scene][0]));
      expect(left.slice(0, start)).toBe(right.slice(0, start));
    }
  });
});
