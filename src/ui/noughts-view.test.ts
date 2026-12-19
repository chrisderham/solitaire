import { describe, expect, it } from 'vitest';
import { BESIDE_WIDTH, fitNoughts } from './noughts-view';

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

describe('fitNoughts', () => {
  for (const screen of SCREENS) {
    for (const label of LABEL_HEIGHTS) {
      it(`fits ${screen.name} with a ${label} px status line`, () => {
        const fit = fitNoughts(screen.w, screen.h, label);
        // Three squares, two burnt-in lines and the frame, across and high.
        const board = fit.cell * 3.62;
        let totalW = board + 16;
        let totalH = board + 16;
        if (fit.labelBeside) {
          totalW += BESIDE_WIDTH + 10;
        } else {
          totalH += label + 10;
        }
        expect(totalW).toBeLessThanOrEqual(screen.w);
        expect(totalH).toBeLessThanOrEqual(screen.h);
        expect(fit.cell).toBeGreaterThanOrEqual(44);
      });
    }
  }

  it('gives big squares on the tablet', () => {
    expect(fitNoughts(1280, 736, 30).cell).toBeGreaterThanOrEqual(150);
    expect(fitNoughts(800, 1216, 30).cell).toBeGreaterThanOrEqual(150);
  });

  it('puts the status line beside the board on a wide, short screen and above it on an upright one', () => {
    expect(fitNoughts(844, 336, 30).labelBeside).toBe(true);
    expect(fitNoughts(1280, 736, 30).labelBeside).toBe(true);
    expect(fitNoughts(390, 780, 30).labelBeside).toBe(false);
    expect(fitNoughts(800, 1216, 30).labelBeside).toBe(false);
  });
});
