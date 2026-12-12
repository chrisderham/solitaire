import { describe, expect, it } from 'vitest';
import { colsOf, rowsOf } from '../core/paths';
import { fitPaths } from './paths-view';

const TABLES: [number, number][] = [
  [1280, 736],
  [800, 1216],
  [1024, 680],
  [390, 780],
  [360, 640],
  [844, 336],
];

describe('fitPaths', () => {
  for (const [width, height] of TABLES) {
    it(`fits the board and its margin in ${width} x ${height}`, () => {
      const upright = height > width;
      const rows = rowsOf(upright);
      const cols = colsOf(upright);
      const fit = fitPaths(rows, cols, width, height);
      expect(fit.cw).toBeGreaterThan(20);
      expect(fit.ch).toBeGreaterThan(20);
      expect((cols + 2) * fit.cw).toBeLessThanOrEqual(width);
      expect((rows + 2) * fit.ch).toBeLessThanOrEqual(height);
    });
  }

  it('keeps tiles easy to touch on a tablet', () => {
    const fit = fitPaths(6, 12, 1280, 736);
    expect(fit.cw).toBeGreaterThanOrEqual(60);
    expect(fit.ch).toBeGreaterThanOrEqual(60);
  });

  it('keeps tile proportions sensible', () => {
    for (const [width, height] of TABLES) {
      const upright = height > width;
      const fit = fitPaths(rowsOf(upright), colsOf(upright), width, height);
      const ratio = fit.cw / fit.ch;
      expect(ratio).toBeGreaterThan(0.6);
      expect(ratio).toBeLessThan(1);
    }
  });
});
