import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { LEVELS, LEVEL_SIZE, colClues, newNonogram, rowClues } from '../core/nonogram';
import { LANGUAGES, setLanguage } from './i18n';
import { NONOGRAM_BAR, fitNonogram } from './nonogram-view';
import { NONOGRAM_WORDS } from './words/nonogram';

const SCREENS = [
  { name: 'tablet landscape', w: 1280, h: 736 },
  { name: 'tablet portrait', w: 800, h: 1216 },
  { name: 'small landscape', w: 1024, h: 680 },
  { name: 'phone portrait', w: 390, h: 780 },
  { name: 'small phone portrait', w: 360, h: 640 },
  { name: 'phone landscape', w: 844, h: 336 },
];

/** The most numbers a clue has and the most digits a number has, over every dealt picture of a level. */
function clueShape(level: (typeof LEVELS)[number]): { runs: number; digits: number } {
  const size = LEVEL_SIZE[level];
  let runs = 1;
  let digits = 1;
  for (let seed = 1; seed <= 80; seed++) {
    const state = newNonogram(seed, level);
    for (const clue of [...rowClues(state.solution, size), ...colClues(state.solution, size)]) {
      runs = Math.max(runs, clue.length);
      for (const value of clue) {
        digits = Math.max(digits, String(value).length);
      }
    }
  }
  return { runs, digits };
}

describe('fitNonogram', () => {
  for (const level of LEVELS) {
    const size = LEVEL_SIZE[level];
    // The worst a clue could ever be (alternating squares), and the worst the library really has.
    const shapes = [
      { label: 'worst case', runs: Math.ceil(size / 2), digits: 1 },
      { label: 'library', ...clueShape(level) },
    ];
    for (const shape of shapes) {
      for (const screen of SCREENS) {
        it(`${level} (${shape.label}) fits ${screen.name} with nothing cut off`, () => {
          const fit = fitNonogram(size, shape.runs, shape.runs, shape.digits, screen.w, screen.h);
          const label = `${level} ${screen.name}`;
          expect(fit.cell, label).toBeGreaterThanOrEqual(8);
          if (fit.barBeside) {
            expect(fit.boardW + NONOGRAM_BAR.beside, label).toBeLessThanOrEqual(screen.w);
            expect(fit.boardH, label).toBeLessThanOrEqual(screen.h);
          } else {
            expect(fit.boardW, label).toBeLessThanOrEqual(screen.w);
            expect(fit.boardH + NONOGRAM_BAR.below, label).toBeLessThanOrEqual(screen.h);
          }
        });
      }
    }
  }

  it('gives big squares on the tablet', () => {
    const small = clueShape('small');
    const large = clueShape('large');
    expect(fitNonogram(5, small.runs, small.runs, small.digits, 1280, 736).cell).toBeGreaterThanOrEqual(80);
    expect(fitNonogram(15, large.runs, large.runs, large.digits, 1280, 736).cell).toBeGreaterThanOrEqual(30);
  });

  it('is bigger on a bigger table and never above the cap', () => {
    const tight = fitNonogram(10, 4, 4, 1, 360, 640).cell;
    const roomy = fitNonogram(10, 4, 4, 1, 800, 1216).cell;
    expect(roomy).toBeGreaterThan(tight);
    expect(fitNonogram(5, 3, 3, 1, 4000, 4000).cell).toBeLessThanOrEqual(96);
  });
});

describe('Nonograms words', () => {
  beforeAll(() => {
    vi.stubGlobal('document', { documentElement: { lang: '' }, title: '' });
  });
  afterAll(() => {
    vi.unstubAllGlobals();
  });

  it('has five to seven rules, the same number in every language, and the right level labels', () => {
    for (const language of LANGUAGES) {
      setLanguage(language);
      const words = NONOGRAM_WORDS[language];
      expect(words.rules.length, language).toBeGreaterThanOrEqual(5);
      expect(words.rules.length, language).toBeLessThanOrEqual(7);
      expect(words.rules.length, language).toBe(NONOGRAM_WORDS.en.rules.length);
      for (const level of LEVELS) {
        expect(words.levels[level], `${language} ${level}`).toBeTruthy();
      }
      const text = words.rules.join(' ');
      expect(text, language).toContain(words.fill);
      expect(text, language).toContain(words.cross);
    }
  });
});
