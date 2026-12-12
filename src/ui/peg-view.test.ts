import { describe, expect, it } from 'vitest';
import { BESIDE_WIDTH, fitPeg } from './peg-view';

const SCREENS = [
  { name: 'tablet landscape', w: 1280, h: 736 },
  { name: 'tablet portrait', w: 800, h: 1216 },
  { name: 'small landscape', w: 1024, h: 680 },
  { name: 'phone portrait', w: 390, h: 780 },
  { name: 'small phone portrait', w: 360, h: 640 },
  { name: 'phone landscape', w: 844, h: 336 },
];

/** The label is one line of 22 px text; two lines on a narrow phone. */
const LABEL_HEIGHTS = [30, 60];

describe('fitPeg', () => {
  for (const screen of SCREENS) {
    for (const label of LABEL_HEIGHTS) {
      it(`fits ${screen.name} with a ${label} px label`, () => {
        const fit = fitPeg(screen.w, screen.h, label);
        const board = fit.cell * 7.8;
        let totalW = board + 16;
        let totalH = board + 16;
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
    expect(fitPeg(1280, 736, 30).cell).toBeGreaterThanOrEqual(60);
  });

  it('puts the label beside the board on a wide, short screen', () => {
    expect(fitPeg(844, 336, 30).labelBeside).toBe(true);
    expect(fitPeg(390, 780, 30).labelBeside).toBe(false);
  });
});
