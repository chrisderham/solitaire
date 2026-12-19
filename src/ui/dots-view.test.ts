import { describe, expect, it } from 'vitest';
import { BESIDE_WIDTH, fitDots, spanOf } from './dots-view';

const SCREENS = [
  { name: 'tablet landscape', w: 1280, h: 736 },
  { name: 'tablet portrait', w: 800, h: 1216 },
  { name: 'small landscape', w: 1024, h: 680 },
  { name: 'phone portrait', w: 390, h: 780 },
  { name: 'small phone portrait', w: 360, h: 640 },
  { name: 'phone landscape', w: 844, h: 336 },
];

/** The status is two lines (score and turn); more on a narrow phone. */
const STATUS_HEIGHTS = [56, 90];

describe('fitDots', () => {
  for (const boxes of [3, 4, 5]) {
    for (const screen of SCREENS) {
      for (const status of STATUS_HEIGHTS) {
        it(`fits ${boxes} x ${boxes} pens on ${screen.name} with a ${status} px status`, () => {
          const fit = fitDots(screen.w, screen.h, boxes, status);
          const field = fit.step * spanOf(boxes);
          let totalW = field + 16;
          let totalH = field + 16;
          if (fit.statusBeside) {
            totalW += BESIDE_WIDTH + 10;
          } else {
            totalH += status + 10;
          }
          expect(totalW).toBeLessThanOrEqual(screen.w);
          expect(totalH).toBeLessThanOrEqual(screen.h);
          // A rail's tap area is a diamond a full step across: keep it a decent size.
          expect(fit.step).toBeGreaterThanOrEqual(36);
        });
      }
    }
  }

  it('gives big rail tap areas to the biggest field on the tablet', () => {
    expect(fitDots(1280, 736, 5, 56).step).toBeGreaterThanOrEqual(80);
    expect(fitDots(800, 1216, 5, 56).step).toBeGreaterThanOrEqual(80);
  });

  it('never makes the posts huge on a small field', () => {
    expect(fitDots(1280, 736, 3, 56).step).toBeLessThanOrEqual(170);
  });

  it('puts the status beside the field on a wide, short screen', () => {
    expect(fitDots(844, 336, 5, 56).statusBeside).toBe(true);
    expect(fitDots(390, 780, 5, 56).statusBeside).toBe(false);
  });
});
