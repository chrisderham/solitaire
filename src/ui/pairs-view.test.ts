import { describe, expect, it } from 'vitest';
import { LEVELS, newPairs } from '../core/pairs';
import { CARD_RATIO, MAX_CARD_WIDTH, PAIRS_LABEL, PAIRS_PAD, fitPairs } from './pairs-view';
import { PAIRS_WORDS } from './words/pairs';
import { STRINGS, type Language } from './i18n';

const TABLES: readonly [number, number][] = [
  [1280, 736],
  [800, 1216],
  [1024, 680],
  [390, 780],
  [360, 640],
  [844, 336],
];

describe('fitPairs', () => {
  for (const level of LEVELS) {
    for (const upright of [false, true]) {
      const state = newPairs(1, level, upright);
      const rows = state.cards.length / state.cols;
      for (const [width, height] of TABLES) {
        it(`fits a ${level} game (${state.cols} x ${rows}) on ${width} x ${height}`, () => {
          const fit = fitPairs(state.cols, rows, width, height);
          expect(fit.cardW).toBeGreaterThan(0);
          expect(fit.cardW).toBeLessThanOrEqual(MAX_CARD_WIDTH);
          expect(fit.cardH).toBe(Math.floor(fit.cardW * CARD_RATIO));
          const gridW = state.cols * fit.cardW + (state.cols - 1) * fit.gap;
          const gridH = rows * fit.cardH + (rows - 1) * fit.gap;
          let usedW = gridW;
          let usedH = gridH;
          if (fit.labelBeside) {
            usedW += PAIRS_LABEL.beside;
          } else {
            usedH += PAIRS_LABEL.below;
          }
          expect(usedW + 2 * PAIRS_PAD).toBeLessThanOrEqual(width);
          expect(usedH + 2 * PAIRS_PAD).toBeLessThanOrEqual(height);
        });
      }
    }
  }

  it('keeps the cards big enough to touch on a tablet', () => {
    expect(fitPairs(6, 6, 1280, 736).cardW).toBeGreaterThanOrEqual(80);
    expect(fitPairs(4, 4, 1280, 736).cardW).toBeGreaterThanOrEqual(80);
  });

  it('puts the label beside the cards on a short, wide table', () => {
    expect(fitPairs(6, 6, 844, 336).labelBeside).toBe(true);
    expect(fitPairs(4, 6, 360, 640).labelBeside).toBe(false);
  });
});

describe('Pairs words', () => {
  const languages = Object.keys(PAIRS_WORDS) as Language[];

  it('has a name, a game-picker line, a label per level and the tries counter in every language', () => {
    expect(PAIRS_WORDS.en.name).toBe('Pairs');
    expect(PAIRS_WORDS['pt-BR'].name).toBe('Jogo da Memória');
    for (const language of languages) {
      const words = PAIRS_WORDS[language];
      expect(words.name.length).toBeGreaterThan(0);
      expect(words.about.length).toBeGreaterThan(10);
      for (const level of LEVELS) {
        expect(words.levels[level].length).toBeGreaterThan(0);
      }
      expect(words.tries(7)).toContain('7');
    }
    expect(PAIRS_WORDS.en.tries(7)).toBe('Tries: 7');
  });

  it('has the same number of rules (5 to 7, each long enough) and names Undo as the app does', () => {
    const count = PAIRS_WORDS.en.rules.length;
    expect(count).toBeGreaterThanOrEqual(5);
    expect(count).toBeLessThanOrEqual(7);
    for (const language of languages) {
      const rules = PAIRS_WORDS[language].rules;
      expect(rules.length).toBe(count);
      for (const line of rules) {
        expect(line.length).toBeGreaterThan(10);
      }
      expect(rules.join(' ')).toContain(STRINGS[language].undo);
    }
  });
});
