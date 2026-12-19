import { describe, expect, it } from 'vitest';
import { BESIDE_WIDTH, fitBackgammon } from './backgammon-view';

const SCREENS = [
  { name: 'tablet landscape', w: 1280, h: 736, tablet: true },
  { name: 'tablet portrait', w: 800, h: 1216, tablet: true },
  { name: 'small landscape', w: 1024, h: 680, tablet: true },
  { name: 'phone portrait', w: 390, h: 780, tablet: false },
  { name: 'small phone portrait', w: 360, h: 640, tablet: false },
  { name: 'phone landscape', w: 844, h: 336, tablet: false },
];

/** The status above the board: score, status line, note and the Roll button; a bit more on a narrow phone. */
const INFO_HEIGHTS = [120, 150];

describe('fitBackgammon', () => {
  for (const screen of SCREENS) {
    for (const info of INFO_HEIGHTS) {
      it(`fits ${screen.name} with a ${info} px status`, () => {
        const fit = fitBackgammon(screen.w, screen.h, info);
        let boardW = 14.9 * fit.u;
        let boardH = 11.2 * fit.u;
        if (fit.turned) {
          boardW = 11.2 * fit.u;
          boardH = 14.9 * fit.u;
        }
        let totalW = boardW + 16;
        let totalH = boardH + 16;
        if (fit.infoBeside) {
          totalW += BESIDE_WIDTH + 10;
        } else {
          totalH += info + 10;
        }
        expect(totalW).toBeLessThanOrEqual(screen.w);
        expect(totalH).toBeLessThanOrEqual(screen.h);
        // A checker is 0.88 of a unit across.
        if (screen.tablet) {
          expect(fit.u * 0.88).toBeGreaterThanOrEqual(36);
        } else {
          expect(fit.u * 0.88).toBeGreaterThanOrEqual(20);
        }
      });
    }
  }

  it('turns the board on a table that is taller than wide, and not on a wide one', () => {
    expect(fitBackgammon(800, 1216, 120).turned).toBe(true);
    expect(fitBackgammon(390, 780, 120).turned).toBe(true);
    expect(fitBackgammon(1280, 736, 120).turned).toBe(false);
    expect(fitBackgammon(844, 336, 120).turned).toBe(false);
  });

  it('puts the status beside a wide board and above a turned one', () => {
    expect(fitBackgammon(1280, 736, 120).infoBeside).toBe(true);
    expect(fitBackgammon(844, 336, 120).infoBeside).toBe(true);
    expect(fitBackgammon(390, 780, 120).infoBeside).toBe(false);
  });

  it('gives big checkers on the tablet', () => {
    expect(fitBackgammon(1280, 736, 120).u).toBeGreaterThanOrEqual(55);
    expect(fitBackgammon(800, 1216, 120).u).toBeGreaterThanOrEqual(60);
  });
});
