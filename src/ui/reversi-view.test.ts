import { describe, expect, it } from 'vitest';
import { BESIDE_WIDTH, fitReversi } from './reversi-view';

const SCREENS = [
  { name: 'tablet landscape', w: 1280, h: 736 },
  { name: 'tablet portrait', w: 800, h: 1216 },
  { name: 'small landscape', w: 1024, h: 680 },
  { name: 'phone portrait', w: 390, h: 780 },
  { name: 'small phone portrait', w: 360, h: 640 },
  { name: 'phone landscape', w: 844, h: 336 },
];

/** The score and status are two lines of text; three on a narrow phone. */
const INFO_HEIGHTS = [56, 84];

describe('fitReversi', () => {
  for (const screen of SCREENS) {
    for (const info of INFO_HEIGHTS) {
      it(`fits ${screen.name} with a ${info} px score`, () => {
        const fit = fitReversi(screen.w, screen.h, info);
        const board = fit.cell * 8.6;
        let totalW = board + 16;
        let totalH = board + 16;
        if (fit.infoBeside) {
          totalW += BESIDE_WIDTH + 10;
        } else {
          totalH += info + 10;
        }
        expect(totalW).toBeLessThanOrEqual(screen.w);
        expect(totalH).toBeLessThanOrEqual(screen.h);
        expect(fit.cell).toBeGreaterThanOrEqual(30);
      });
    }
  }

  it('gives a big touch target on the tablet', () => {
    expect(fitReversi(1280, 736, 56).cell).toBeGreaterThanOrEqual(60);
  });

  it('puts the score beside the board on a wide, short screen', () => {
    expect(fitReversi(844, 336, 56).infoBeside).toBe(true);
    expect(fitReversi(390, 780, 56).infoBeside).toBe(false);
  });
});
