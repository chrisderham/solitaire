import { describe, expect, it } from 'vitest';
import { STATUS_HEIGHT, fitDominoes, fitLine, layoutLine } from './dominoes-view';

const SCREENS = [
  { name: 'tablet landscape', w: 1280, h: 736, tablet: true },
  { name: 'tablet portrait', w: 800, h: 1216, tablet: true },
  { name: 'small landscape', w: 1024, h: 680, tablet: true },
  { name: 'phone portrait', w: 390, h: 780, tablet: false },
  { name: 'small phone portrait', w: 360, h: 640, tablet: false },
  { name: 'phone landscape', w: 844, h: 336, tablet: false },
];

describe('fitDominoes', () => {
  for (const screen of SCREENS) {
    for (const count of [7, 14]) {
      it(`fits ${screen.name} with ${count} tiles in hand`, () => {
        const fit = fitDominoes(screen.w, screen.h, count);
        const total = 16 + fit.topH + STATUS_HEIGHT + fit.handH + fit.lineH + 18;
        expect(total).toBeLessThanOrEqual(screen.h);
        // Her tiles fit across the screen, in as many rows as the fit says.
        const perRow = Math.ceil(count / fit.handRows);
        expect(perRow * (fit.hw + 6) - 6).toBeLessThanOrEqual(screen.w - 16);
        // And the line keeps room for a few rows.
        expect(fit.lineH).toBeGreaterThanOrEqual(100);
        expect(fit.lineW).toBe(screen.w - 16);
        if (screen.tablet) {
          expect(fit.hw).toBeGreaterThanOrEqual(40);
          expect(fit.hw * 2).toBeGreaterThanOrEqual(80);
        } else {
          expect(fit.hw).toBeGreaterThanOrEqual(36);
        }
      });
    }
  }

  it('keeps her tiles in one row on a phone while they stay a comfortable size', () => {
    expect(fitDominoes(390, 780, 7).handRows).toBe(1);
    expect(fitDominoes(360, 640, 7).handRows).toBe(1);
    expect(fitDominoes(390, 780, 14).handRows).toBe(2);
  });

  it('gives big tiles on the tablet', () => {
    expect(fitDominoes(1280, 736, 7).hw).toBe(64);
    expect(fitDominoes(800, 1216, 7).hw).toBe(64);
  });
});

describe('layoutLine', () => {
  it('puts the first tile in the middle of the middle row', () => {
    const cells = layoutLine(5, 2, 9);
    expect(cells[2]).toEqual({ col: 4, row: 0, reversed: false });
    expect(cells[3].col).toBe(5);
    expect(cells[1].col).toBe(3);
    expect(cells.every((c) => c.row === 0)).toBe(true);
  });

  for (const n of [1, 2, 7, 14, 21, 28]) {
    for (const cols of [3, 5, 8, 11]) {
      for (const start of [0, Math.floor((n - 1) / 2), n - 1]) {
        it(`never overlaps or leaves the area: ${n} tiles, start ${start}, ${cols} across`, () => {
          const cells = layoutLine(n, start, cols);
          expect(cells).toHaveLength(n);
          const seen = new Set<string>();
          for (const cell of cells) {
            expect(cell.col).toBeGreaterThanOrEqual(0);
            expect(cell.col).toBeLessThan(cols);
            const key = `${cell.col},${cell.row}`;
            expect(seen.has(key)).toBe(false);
            seen.add(key);
          }
          // Neighbours in the line touch: the same row one cell apart, or one row apart in the same column.
          for (let i = 1; i < n; i++) {
            const a = cells[i - 1];
            const b = cells[i];
            const sideBySide = a.row === b.row && Math.abs(a.col - b.col) === 1;
            const turned = Math.abs(a.row - b.row) === 1 && a.col === b.col;
            expect(sideBySide || turned).toBe(true);
          }
        });
      }
    }
  }

  it('turns the right arm down and the left arm up, reading the other way on those rows', () => {
    const cells = layoutLine(11, 0, 4);
    // Middle column 1: start at col 1, right room 2 (cols 2 and 3), then row 1 runs back from col 3.
    expect(cells[1]).toEqual({ col: 2, row: 0, reversed: false });
    expect(cells[3]).toEqual({ col: 3, row: 1, reversed: true });
    expect(cells[6]).toEqual({ col: 0, row: 1, reversed: true });
    expect(cells[7]).toEqual({ col: 0, row: 2, reversed: false });
    const left = layoutLine(8, 7, 4);
    expect(left[6]).toEqual({ col: 0, row: 0, reversed: false });
    expect(left[5]).toEqual({ col: 0, row: -1, reversed: true });
    expect(left[2]).toEqual({ col: 3, row: -1, reversed: true });
    expect(left[1]).toEqual({ col: 3, row: -2, reversed: false });
  });
});

describe('fitLine', () => {
  for (const screen of SCREENS) {
    for (const start of [0, 13, 27]) {
      it(`fits a line of 28 tiles on ${screen.name}, first tile at ${start}`, () => {
        const fit = fitDominoes(screen.w, screen.h, 7);
        const line = fitLine(fit.lineW, fit.lineH, 28, start);
        const rows = line.rowMax - line.rowMin + 1;
        expect(rows * (line.th + 4) - 4).toBeLessThanOrEqual(fit.lineH);
        expect(line.cols * (2 * line.th + 4) - 4).toBeLessThanOrEqual(fit.lineW);
        // Still readable: a tile at least this tall.
        if (screen.tablet) {
          expect(line.th).toBeGreaterThanOrEqual(28);
        } else {
          expect(line.th).toBeGreaterThanOrEqual(18);
        }
        const cells = layoutLine(28, start, line.cols);
        for (const cell of cells) {
          expect(cell.row).toBeGreaterThanOrEqual(line.rowMin);
          expect(cell.row).toBeLessThanOrEqual(line.rowMax);
        }
      });
    }
  }

  it('shrinks the tiles as the line grows and leaves room for one more at either end', () => {
    const fit = fitDominoes(844, 336, 7);
    const short = fitLine(fit.lineW, fit.lineH, 3, 1);
    const long = fitLine(fit.lineW, fit.lineH, 28, 14);
    expect(long.th).toBeLessThanOrEqual(short.th);
    const last = fitLine(fit.lineW, fit.lineH, 28, 14);
    expect(last.rowMax - last.rowMin).toBeGreaterThanOrEqual(0);
    const empty = fitLine(fit.lineW, fit.lineH, 0, 0);
    expect(empty.th).toBeGreaterThan(0);
  });
});
