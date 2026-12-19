import { describe, expect, it } from 'vitest';
import { BESIDE_WIDTH, fitTractor } from './tractor-view';

const SCREENS = [
  { name: 'tablet landscape', w: 1280, h: 736 },
  { name: 'tablet portrait', w: 800, h: 1216 },
  { name: 'small landscape', w: 1024, h: 680 },
  { name: 'phone portrait', w: 390, h: 780 },
  { name: 'small phone portrait', w: 360, h: 640 },
  { name: 'phone landscape', w: 844, h: 336 },
];

/** The label and Hint button: one row of 52 px; two rows on a narrow phone. */
const LABEL_HEIGHTS = [52, 110];

/** The yard is 6 squares and a fence of 0.45 a side. */
const SPAN = 6.9;

describe('fitTractor', () => {
  for (const screen of SCREENS) {
    for (const label of LABEL_HEIGHTS) {
      it(`fits ${screen.name} with a ${label} px label`, () => {
        const fit = fitTractor(screen.w, screen.h, label);
        const yard = fit.cell * SPAN;
        let totalW = yard + 16;
        let totalH = yard + 16;
        if (fit.labelBeside) {
          totalW += BESIDE_WIDTH + 10;
        } else {
          totalH += label + 10;
        }
        expect(totalW).toBeLessThanOrEqual(screen.w);
        expect(totalH).toBeLessThanOrEqual(screen.h);
        expect(fit.cell).toBeGreaterThanOrEqual(30);
      });
    }
  }

  it('gives a big touch target on the tablet', () => {
    expect(fitTractor(1280, 736, 52).cell).toBeGreaterThanOrEqual(60);
    expect(fitTractor(800, 1216, 52).cell).toBeGreaterThanOrEqual(60);
  });

  it('puts the label beside the yard on a wide, short screen', () => {
    expect(fitTractor(844, 336, 52).labelBeside).toBe(true);
    expect(fitTractor(390, 780, 52).labelBeside).toBe(false);
  });
});
