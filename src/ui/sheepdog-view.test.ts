import { describe, expect, it } from 'vitest';
import { FRAME, GAP, HEAD_H, PAD, PAD_ROW_H, SIDE_W, fitSheepdog } from './sheepdog-view';

const FIELD = 15;

const SCREENS = [
  { name: 'tablet landscape', w: 1280, h: 736 },
  { name: 'tablet portrait', w: 800, h: 1216 },
  { name: 'small landscape', w: 1024, h: 680 },
  { name: 'phone portrait', w: 390, h: 780 },
  { name: 'small phone portrait', w: 360, h: 640 },
  { name: 'phone landscape', w: 844, h: 336 },
];

describe('fitSheepdog', () => {
  for (const screen of SCREENS) {
    const sideways = screen.w >= screen.h;
    it(`fits ${screen.name}`, () => {
      const cell = fitSheepdog(screen.w, screen.h, sideways);
      const field = cell * FIELD + FRAME;
      let totalW = field + 2 * PAD;
      let totalH = field + 2 * PAD;
      if (sideways) {
        // The score and Pause sit in the column beside the field, so they cost no height.
        totalW += 2 * SIDE_W + 2 * GAP;
      } else {
        totalH += HEAD_H + PAD_ROW_H + 2 * GAP;
      }
      expect(totalW).toBeLessThanOrEqual(screen.w);
      expect(totalH).toBeLessThanOrEqual(screen.h);
      // Squares stay readable on a phone and big on a tablet.
      expect(cell).toBeGreaterThanOrEqual(18);
    });
  }

  it('gives big squares on the tablet', () => {
    expect(fitSheepdog(1280, 736, true)).toBeGreaterThanOrEqual(36);
    expect(fitSheepdog(800, 1216, false)).toBeGreaterThanOrEqual(36);
  });

  it('never gets absurdly large or vanishingly small', () => {
    expect(fitSheepdog(4000, 4000, false)).toBeLessThanOrEqual(44);
    expect(fitSheepdog(100, 100, true)).toBeGreaterThanOrEqual(8);
  });
});
