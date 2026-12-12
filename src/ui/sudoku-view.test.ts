import { describe, expect, it } from 'vitest';
import { LANGUAGES } from './i18n';
import { fitSudoku } from './sudoku-view';
import { SUDOKU_WORDS } from './words/sudoku';

const TABLES: readonly [number, number][] = [
  [1280, 736],
  [800, 1216],
  [1024, 680],
  [390, 780],
  [360, 640],
  [844, 336],
];

describe('fitSudoku', () => {
  for (const [w, h] of TABLES) {
    it(`fits grid and pad inside a ${w} × ${h} table`, () => {
      const fit = fitSudoku(w, h);
      expect(fit.width).toBeLessThanOrEqual(w);
      expect(fit.height).toBeLessThanOrEqual(h);
      expect(fit.grid).toBe(9 * fit.cell + 6);
      expect(fit.cell).toBeGreaterThanOrEqual(30);
      expect(fit.btn).toBeGreaterThanOrEqual(44);
      expect(fit.tool).toBeGreaterThanOrEqual(44);
      expect(fit.padWidth).toBeLessThanOrEqual(w - 16);
      expect(fit.padHeight).toBeLessThanOrEqual(h - 16);
    });
  }

  it('puts the pad beside the grid on a sideways table and below it on an upright one', () => {
    expect(fitSudoku(1280, 736).beside).toBe(true);
    expect(fitSudoku(844, 336).beside).toBe(true);
    expect(fitSudoku(800, 1216).beside).toBe(false);
    expect(fitSudoku(360, 640).beside).toBe(false);
  });

  it('makes the grid big on the tablet', () => {
    expect(fitSudoku(1280, 736).cell).toBeGreaterThanOrEqual(70);
    expect(fitSudoku(1280, 736).btn).toBeGreaterThanOrEqual(60);
  });

  it('uses two rows of five number buttons when nine would be too small', () => {
    expect(fitSudoku(360, 640).cols).toBe(5);
    expect(fitSudoku(800, 1216).cols).toBe(9);
  });
});

describe('Sudoku words', () => {
  for (const language of LANGUAGES) {
    it(`${language} is complete`, () => {
      const words = SUDOKU_WORDS[language];
      expect(words.name).toBe('Sudoku');
      expect(words.rules.length).toBe(SUDOKU_WORDS.en.rules.length);
      expect(words.rules.length).toBeGreaterThanOrEqual(5);
      expect(words.rules.length).toBeLessThanOrEqual(7);
      for (const line of words.rules) {
        expect(line.trim().length).toBeGreaterThan(10);
      }
      for (const level of ['easy', 'medium', 'hard']) {
        expect(words.levels[level]).toBeTruthy();
      }
      const text = words.rules.join(' ');
      expect(text).toContain(words.erase);
      expect(text).toContain(words.notes);
      for (const field of [words.about, words.erase, words.notes, words.on, words.off, words.grid, words.pad]) {
        expect(field.trim().length).toBeGreaterThan(0);
      }
    });
  }
});
