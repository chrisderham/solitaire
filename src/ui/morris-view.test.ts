import { describe, expect, it } from 'vitest';
import { fitMorris } from './morris-view';

const SCREENS = [
  { name: 'tablet landscape', w: 1280, h: 736 },
  { name: 'tablet portrait', w: 800, h: 1216 },
  { name: 'small landscape', w: 1024, h: 680 },
  { name: 'phone portrait', w: 390, h: 780 },
  { name: 'small phone portrait', w: 360, h: 640 },
  { name: 'phone landscape', w: 844, h: 336 },
];

/** The status line is one line of 22 px text; 18 px on a narrow phone. */
const STATUS_HEIGHTS = [30];

describe('fitMorris', () => {
  for (const screen of SCREENS) {
    for (const status of STATUS_HEIGHTS) {
      it(`fits ${screen.name} with a ${status} px status line`, () => {
        const fit = fitMorris(screen.w, screen.h, status);
        expect(fit.width).toBeLessThanOrEqual(screen.w);
        expect(fit.height).toBeLessThanOrEqual(screen.h);
        expect(fit.u).toBeGreaterThanOrEqual(30);
        expect(fit.t).toBeGreaterThanOrEqual(18);
      });
    }
  }

  it('gives big targets on the tablet', () => {
    expect(fitMorris(1280, 736, 30).u).toBeGreaterThanOrEqual(60);
    expect(fitMorris(800, 1216, 30).u).toBeGreaterThanOrEqual(60);
  });

  it('puts the trays beside the board on a wide screen and above and below on an upright one', () => {
    expect(fitMorris(1280, 736, 30).sideways).toBe(true);
    expect(fitMorris(844, 336, 30).sideways).toBe(true);
    expect(fitMorris(800, 1216, 30).sideways).toBe(false);
    expect(fitMorris(390, 780, 30).sideways).toBe(false);
    expect(fitMorris(360, 640, 30).sideways).toBe(false);
  });

  it('never makes the board bigger than it needs to be', () => {
    expect(fitMorris(3000, 3000, 30).u).toBeLessThanOrEqual(100);
  });
});
