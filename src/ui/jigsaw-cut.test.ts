import { describe, expect, it } from 'vitest';
import { LEVELS, sizeOf } from '../core/jigsaw';
import { JIGSAW_BAR, KNOB, cutPieces, fitJigsaw, overTray, piecePath } from './jigsaw-cut';

type Point = [number, number];

/** The points of a path: corners, ends of curves and their handles. */
function pointsOf(path: string): Point[] {
  const numbers = (path.match(/-?\d+(\.\d+)?/g) ?? []).map(Number);
  const points: Point[] = [];
  for (let i = 0; i < numbers.length; i += 2) {
    points.push([numbers[i], numbers[i + 1]]);
  }
  return points;
}

/** The outline as drawn, walked in small steps. */
function walk(path: string): Point[] {
  const out: Point[] = [];
  let at: Point = [0, 0];
  for (const [, letter, rest] of path.matchAll(/([MLC])([^MLCZ]*)/g)) {
    const points = pointsOf(rest);
    if (letter !== 'C') {
      at = points[0];
      out.push(at);
      continue;
    }
    const [a, b, end] = points;
    for (let step = 1; step <= 24; step++) {
      const u = step / 24;
      const v = 1 - u;
      out.push([0, 1].map((i) => v ** 3 * at[i] + 3 * v * v * u * a[i] + 3 * v * u * u * b[i] + u ** 3 * end[i]) as Point);
    }
    at = end;
  }
  return out;
}

function area(points: Point[]): number {
  let sum = 0;
  points.forEach(([x, y], i) => {
    const [nx, ny] = points[(i + 1) % points.length];
    sum += x * ny - nx * y;
  });
  return Math.abs(sum) / 2;
}

describe('cutting a jigsaw', () => {
  const sizes: [number, number, number, number][] = [
    [4, 3, 100, 100],
    [6, 4, 80, 90],
    [6, 8, 57, 57],
    [4, 6, 90, 80],
  ];

  for (const [cols, rows, w, h] of sizes) {
    it(`fits every piece of ${cols} x ${rows} inside its box, knobs and all`, () => {
      const margin = KNOB * Math.min(w, h);
      for (const seed of [1, 22, 333, 4444, 55555]) {
        const cut = cutPieces(seed, cols, rows, w, h);
        for (let piece = 0; piece < cols * rows; piece++) {
          for (const [x, y] of walk(piecePath(cut, piece, w, h))) {
            expect(x).toBeGreaterThanOrEqual(0);
            expect(y).toBeGreaterThanOrEqual(0);
            expect(x).toBeLessThanOrEqual(w + margin * 2);
            expect(y).toBeLessThanOrEqual(h + margin * 2);
          }
        }
      }
    });

    it(`covers the whole picture with ${cols} x ${rows} pieces, no gaps and no overlaps`, () => {
      const cut = cutPieces(7, cols, rows, w, h);
      let total = 0;
      for (let piece = 0; piece < cols * rows; piece++) {
        total += area(walk(piecePath(cut, piece, w, h)));
      }
      expect(total / (cols * rows * w * h)).toBeCloseTo(1, 3);
    });
  }

  it('gives neighbours the same edge', () => {
    const [cols, rows, w, h] = [6, 4, 80, 90];
    const cut = cutPieces(5, cols, rows, w, h);
    const margin = KNOB * Math.min(w, h);
    /** The points of a piece's outline, on the whole picture. */
    const onPicture = (piece: number) =>
      new Set(pointsOf(piecePath(cut, piece, w, h)).map(([x, y]) => `${Math.round(x - margin + (piece % cols) * w)},${Math.round(y - margin + Math.floor(piece / cols) * h)}`));
    for (let piece = 0; piece < cols * rows; piece++) {
      const mine = onPicture(piece);
      for (const [other, there] of [
        [piece + 1, piece % cols < cols - 1],
        [piece + cols, piece + cols < cols * rows],
      ] as const) {
        if (there) {
          const shared = [...onPicture(other)].filter((point) => mine.has(point)).length;
          // Eight handles and ends between the two corners, give or take rounding.
          expect(shared).toBeGreaterThanOrEqual(6);
        }
      }
    }
  });
});

describe('fitJigsaw', () => {
  const TABLES: readonly [number, number][] = [
    [1280, 728],
    [800, 1208],
    [1024, 696],
    [360, 640],
    [390, 740],
    [740, 304],
    [844, 334],
  ];
  for (const level of LEVELS) {
    for (const tall of [false, true]) {
      const { cols, rows } = sizeOf({ level, tall });
      for (const [width, height] of TABLES) {
        it(`fits ${cols} x ${rows} on ${width} x ${height}`, () => {
          let ratio = 4 / 3;
          if (tall) {
            ratio = 3 / 4;
          }
          const fit = fitJigsaw(cols, rows, ratio, width, height)!;
          const boardW = fit.cellW * cols;
          const boardH = fit.cellH * rows;
          expect(boardW / boardH).toBeCloseTo(ratio);
          // On the table, and clear of one another.
          expect(fit.boardX).toBeGreaterThanOrEqual(0);
          expect(fit.boardY).toBeGreaterThanOrEqual(0);
          expect(fit.boardX + boardW).toBeLessThanOrEqual(width);
          expect(fit.boardY + boardH).toBeLessThanOrEqual(height);
          expect(fit.trayX + fit.trayW).toBeLessThanOrEqual(width);
          expect(fit.trayY + fit.trayH).toBeLessThanOrEqual(fit.barY);
          expect(fit.barY + JIGSAW_BAR).toBeLessThanOrEqual(height);
          expect(fit.trayX >= fit.boardX + boardW || fit.trayY >= fit.boardY + boardH).toBe(true);
          // Room for every piece, at a size to match the board.
          expect(fit.trayCols * fit.trayRows).toBeGreaterThanOrEqual(cols * rows);
          expect(fit.cellW * fit.scale * 1.4 * fit.trayCols).toBeLessThanOrEqual(fit.trayW);
          expect(fit.cellH * fit.scale * 1.4 * fit.trayRows).toBeLessThanOrEqual(fit.trayH);
          // A piece let go in any place in the tray is over the tray, and one let go on the board never is.
          for (let col = 0; col < fit.trayCols; col++) {
            for (let row = 0; row < fit.trayRows; row++) {
              const x = fit.trayX + ((col + 0.5) * fit.trayW) / fit.trayCols;
              const y = fit.trayY + ((row + 0.5) * fit.trayH) / fit.trayRows;
              expect(overTray(fit, x, y)).toBe(true);
            }
          }
          expect(overTray(fit, fit.trayX + 1, fit.trayY + 1)).toBe(true);
          for (let col = 0; col < cols; col++) {
            for (let row = 0; row < rows; row++) {
              expect(overTray(fit, fit.boardX + (col + 0.5) * fit.cellW, fit.boardY + (row + 0.5) * fit.cellH)).toBe(false);
            }
          }
          expect(fit.scale).toBeGreaterThan(0.5);
          expect(Math.min(fit.cellW, fit.cellH) * fit.scale).toBeGreaterThan(17);
        });
      }
    }
  }

  it('has nothing to say about a table with no room', () => {
    expect(fitJigsaw(4, 3, 4 / 3, 0, 0)).toBeNull();
  });
});
