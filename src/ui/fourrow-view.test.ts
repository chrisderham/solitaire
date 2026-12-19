import { describe, expect, it } from 'vitest';
import { BESIDE_WIDTH, fitFourRow } from './fourrow-view';

const SCREENS = [
  { name: 'tablet landscape', w: 1280, h: 736 },
  { name: 'tablet portrait', w: 800, h: 1216 },
  { name: 'small landscape', w: 1024, h: 680 },
  { name: 'phone portrait', w: 390, h: 780 },
  { name: 'small phone portrait', w: 360, h: 640 },
  { name: 'phone landscape', w: 844, h: 336 },
];

/** The status line is one line of 22 px text; two lines on a narrow phone. */
const LABEL_HEIGHTS = [30, 60];

describe('fitFourRow', () => {
  for (const screen of SCREENS) {
    for (const label of LABEL_HEIGHTS) {
      it(`fits ${screen.name} with a ${label} px status line`, () => {
        const fit = fitFourRow(screen.w, screen.h, label);
        // Seven columns plus the frame across; six rows, the frame and the row of arrows high.
        let totalW = fit.cell * 7.6 + 16;
        let totalH = fit.cell * 7.3 + 16;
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
    expect(fitFourRow(1280, 736, 30).cell).toBeGreaterThanOrEqual(60);
    expect(fitFourRow(800, 1216, 30).cell).toBeGreaterThanOrEqual(60);
  });

  it('puts the status line beside the rack on a wide, short screen and above it on an upright one', () => {
    expect(fitFourRow(844, 336, 30).labelBeside).toBe(true);
    expect(fitFourRow(1280, 736, 30).labelBeside).toBe(true);
    expect(fitFourRow(390, 780, 30).labelBeside).toBe(false);
    expect(fitFourRow(800, 1216, 30).labelBeside).toBe(false);
  });
});
