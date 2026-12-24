import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { GAME_IDS } from '../core/game';
import { LANGUAGES, setLanguage, t } from './i18n';
import { RULE_BOOKS, rulesText } from './rules';
import { JIGSAW_WORDS } from './words/jigsaw';
import { SPOT_WORDS } from './words/spot';

describe('how to play', () => {
  // setLanguage also sets the page's language and title; these tests run without a page.
  beforeAll(() => {
    vi.stubGlobal('document', { documentElement: { lang: '' }, title: '' });
  });
  afterAll(() => {
    vi.unstubAllGlobals();
  });

  for (const language of LANGUAGES) {
    describe(language, () => {
      const book = RULE_BOOKS[language];

      it('has the same number of lines as English for every game', () => {
        for (const game of GAME_IDS) {
          expect(book[game].length, game).toBe(RULE_BOOKS.en[game].length);
          for (const line of book[game]) {
            expect(line.trim().length, game).toBeGreaterThan(10);
          }
        }
      });

      it('names the buttons and settings exactly as the app shows them', () => {
        setLanguage(language);
        const words = t();
        const mahjong = book.mahjong.join(' ');
        expect(mahjong).toContain(words.shuffle);
        expect(mahjong).toContain(words.undo);
        for (const game of ['klondike', 'yukon'] as const) {
          const text = book[game].join(' ');
          expect(text, game).toContain(words.anyCard);
          expect(text, game).toContain(words.settings);
        }
        const mines = book.mines.join(' ');
        for (const word of [words.dig, words.flag, words.undo, words.settings, words.minesEasy, words.minesMedium, words.minesHard]) {
          expect(mines).toContain(word);
        }
        const jigsaw = book.jigsaw.join(' ');
        expect(jigsaw).toContain(JIGSAW_WORDS[language].guide);
        expect(jigsaw).toContain(JIGSAW_WORDS[language].choose);
        expect(book.spot.join(' ')).toContain(SPOT_WORDS[language].hint);
        expect(rulesText('golf')).toBe(book.golf);
      });
    });
  }
});
