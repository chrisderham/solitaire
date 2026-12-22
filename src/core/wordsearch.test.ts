import { describe, expect, it } from 'vitest';
import {
  DIRECTIONS,
  LEVELS,
  LEVEL_DIRECTIONS,
  SIZE,
  WORD_COUNT,
  cellsOf,
  dealtFrom,
  decodeWordSearch,
  encodeWordSearch,
  find,
  isFound,
  isWon,
  lineBetween,
  newWordSearch,
  type WordSearchLevel,
  type WordSearchState,
} from './wordsearch';
import { WORD_BANKS, type WordLanguage } from './wordsearch-words';

const LANGUAGES = Object.keys(WORD_BANKS) as WordLanguage[];
const EN = WORD_BANKS.en;

/** How many distinct lines in the grid read this word, in any of the 8 directions. */
function countReadings(state: WordSearchState, word: string): number {
  const { size, grid } = state;
  const lines = new Set<string>();
  for (let start = 0; start < size * size; start++) {
    for (const [stepRow, stepCol] of DIRECTIONS) {
      let text = '';
      let end = start;
      for (let i = 0; i < word.length; i++) {
        const row = Math.floor(start / size) + stepRow * i;
        const col = (start % size) + stepCol * i;
        if (row < 0 || row >= size || col < 0 || col >= size) {
          text = '';
          break;
        }
        end = row * size + col;
        text += grid[end];
      }
      if (text === word) {
        lines.add(`${Math.min(start, end)}:${Math.max(start, end)}`);
      }
    }
  }
  return lines.size;
}

function solve(state: WordSearchState): WordSearchState {
  let current = state;
  for (const place of state.words) {
    const cells = cellsOf(state.size, place);
    const next = find(current, cells[0], cells[cells.length - 1]);
    if (!next) {
      throw new Error(`could not find ${place.word}`);
    }
    current = next;
  }
  return current;
}

describe('newWordSearch', () => {
  it('is the same for the same seed and different for another', () => {
    expect(newWordSearch(5, 'hard', EN)).toEqual(newWordSearch(5, 'hard', EN));
    expect(newWordSearch(5, 'hard', EN).grid).not.toBe(newWordSearch(6, 'hard', EN).grid);
  });

  it.each(LEVELS)('makes a %s grid of the right size with the right number of words', (level) => {
    const state = newWordSearch(3, level, EN);
    expect(state.size).toBe(SIZE[level]);
    expect(state.grid).toMatch(/^[A-Z]+$/);
    expect(state.grid.length).toBe(SIZE[level] ** 2);
    expect(state.words.length).toBe(WORD_COUNT[level]);
    expect(state.found).toBe('0'.repeat(WORD_COUNT[level]));
    expect(EN.themes.map((theme) => theme.title)).toContain(state.title);
    expect(isWon(state)).toBe(false);
  });

  it.each(LEVELS)('hides each %s word in the grid once, in an allowed direction', (level) => {
    for (let seed = 1; seed <= 10; seed++) {
      const state = newWordSearch(seed, level, EN);
      for (const place of state.words) {
        expect(LEVEL_DIRECTIONS[level]).toContain(place.dir);
        const cells = cellsOf(state.size, place);
        expect(cells.map((cell) => state.grid[cell]).join('')).toBe(place.word);
        expect(countReadings(state, place.word)).toBe(1);
      }
    }
  });

  it('lists the words alphabetically and never hides one inside another', () => {
    for (const level of LEVELS) {
      for (let seed = 1; seed <= 10; seed++) {
        const names = newWordSearch(seed, level, EN).words.map((place) => place.word);
        expect(names).toEqual([...names].sort());
        for (const a of names) {
          for (const b of names) {
            if (a !== b) {
              expect(a.includes(b)).toBe(false);
              expect(a.includes(b.split('').reverse().join(''))).toBe(false);
            }
          }
        }
      }
    }
  });
});

describe('every word bank', () => {
  it.each(LANGUAGES)('%s has sound filler letters and eight themes', (language) => {
    const bank = WORD_BANKS[language];
    expect(bank.letters).toMatch(/^[A-Z]+$/);
    expect(bank.letters.length).toBeGreaterThanOrEqual(60);
    expect(bank.letters.length).toBeLessThanOrEqual(100);
    expect(bank.themes.length).toBe(8);
  });

  it.each(LANGUAGES)('%s themes obey the word rules', (language) => {
    for (const theme of WORD_BANKS[language].themes) {
      const label = `${language}: ${theme.title}`;
      expect(theme.title.length, label).toBeGreaterThan(0);
      expect(theme.words.length, label).toBeGreaterThanOrEqual(16);
      expect(theme.words.length, label).toBeLessThanOrEqual(20);
      expect(new Set(theme.words).size, label).toBe(theme.words.length);
      for (const word of theme.words) {
        expect(word, label).toMatch(/^[A-Z]+$/);
        expect(word.length, `${label} ${word}`).toBeGreaterThanOrEqual(3);
        expect(word.length, `${label} ${word}`).toBeLessThanOrEqual(10);
      }
      expect(theme.words.filter((word) => word.length <= 8).length, label).toBeGreaterThanOrEqual(10);
    }
  });

  it.each(LANGUAGES)('%s games are known by their theme, before and after saving', (language) => {
    for (let seed = 1; seed <= 25; seed++) {
      const state = newWordSearch(seed * 7919, 'easy', WORD_BANKS[language]);
      const saved = decodeWordSearch(encodeWordSearch(state), state.seed);
      for (const other of LANGUAGES) {
        expect(dealtFrom(state, WORD_BANKS[other]), other).toBe(other === language);
        expect(dealtFrom(saved, WORD_BANKS[other]), other).toBe(other === language);
      }
    }
  });

  it.each(LANGUAGES)('%s deals every level for many seeds, quickly', (language) => {
    const started = performance.now();
    let deals = 0;
    for (const level of LEVELS) {
      for (let seed = 1; seed <= 25; seed++) {
        const state = newWordSearch(seed * 7919, level, WORD_BANKS[language]);
        deals++;
        expect(state.words.length).toBe(WORD_COUNT[level]);
        for (const place of state.words) {
          expect(countReadings(state, place.word)).toBe(1);
        }
      }
    }
    expect((performance.now() - started) / deals).toBeLessThan(50);
  });
});

describe('lineBetween', () => {
  it('runs across, down and both diagonals, in the order given', () => {
    expect(lineBetween(5, 0, 4)).toEqual([0, 1, 2, 3, 4]);
    expect(lineBetween(5, 0, 20)).toEqual([0, 5, 10, 15, 20]);
    expect(lineBetween(5, 0, 24)).toEqual([0, 6, 12, 18, 24]);
    expect(lineBetween(5, 4, 20)).toEqual([4, 8, 12, 16, 20]);
    expect(lineBetween(5, 7, 8)).toEqual([7, 8]);
  });

  it('reads backwards when the ends are swapped', () => {
    expect(lineBetween(5, 4, 0)).toEqual([4, 3, 2, 1, 0]);
    expect(lineBetween(5, 20, 0)).toEqual([20, 15, 10, 5, 0]);
    expect(lineBetween(5, 24, 0)).toEqual([24, 18, 12, 6, 0]);
    expect(lineBetween(5, 20, 4)).toEqual([20, 16, 12, 8, 4]);
  });

  it('is null off a line, for one square, and off the grid', () => {
    expect(lineBetween(5, 0, 7)).toBeNull();
    expect(lineBetween(5, 0, 11)).toBeNull();
    expect(lineBetween(5, 6, 6)).toBeNull();
    expect(lineBetween(5, 0, 25)).toBeNull();
    expect(lineBetween(5, -1, 3)).toBeNull();
    expect(lineBetween(5, 2, 1.5)).toBeNull();
  });
});

describe('find', () => {
  const state = newWordSearch(12, 'hard', EN);
  const first = state.words[0];
  const cells = cellsOf(state.size, first);
  const head = cells[0];
  const tail = cells[cells.length - 1];

  it('marks a word drawn from its first letter or from its last', () => {
    const forwards = find(state, head, tail);
    expect(forwards?.found[0]).toBe('1');
    expect(forwards ? isFound(forwards, 0) : false).toBe(true);
    expect(forwards?.found.indexOf('1')).toBe(forwards?.found.lastIndexOf('1'));
    const backwards = find(state, tail, head);
    expect(backwards).toEqual(forwards);
  });

  it('refuses a wrong line, a partial line and a single square', () => {
    expect(find(state, head, head)).toBeNull();
    expect(find(state, head, cells[cells.length - 2])).toBeNull();
    expect(find(state, cells[1], tail)).toBeNull();
    expect(find(state, head, -1)).toBeNull();
    const wrong = [tail + 1, tail + state.size, head + 1].find((to) => lineBetween(state.size, head, to) && to !== tail);
    expect(find(state, head, wrong as number)).toBeNull();
  });

  it('refuses a word that is already found', () => {
    const once = find(state, head, tail) as WordSearchState;
    expect(find(once, head, tail)).toBeNull();
    expect(find(once, tail, head)).toBeNull();
  });

  it('does not change the state it was given', () => {
    const copy = JSON.stringify(state);
    find(state, head, tail);
    expect(JSON.stringify(state)).toBe(copy);
  });

  it('is won once every word is found, and never earlier', () => {
    expect(isWon(state)).toBe(false);
    const one = find(state, head, tail) as WordSearchState;
    expect(isWon(one)).toBe(false);
    const done = solve(state);
    expect(isWon(done)).toBe(true);
    expect(done.found).toBe('1'.repeat(state.words.length));
  });
});

describe('save and load', () => {
  it.each(LEVELS)('round-trips a %s game, new, part-way and won', (level: WordSearchLevel) => {
    const fresh = newWordSearch(21, level, WORD_BANKS.fr);
    const cells = cellsOf(fresh.size, fresh.words[2]);
    const mid = find(fresh, cells[0], cells[cells.length - 1]) as WordSearchState;
    const won = solve(fresh);
    for (const game of [fresh, mid, won]) {
      const raw = JSON.parse(JSON.stringify(encodeWordSearch(game)));
      expect(decodeWordSearch(raw, 21)).toEqual(game);
    }
  });

  const good = (): Record<string, unknown> => ({ ...encodeWordSearch(newWordSearch(1, 'easy', EN)) });

  it('rejects damaged saves', () => {
    const fresh = newWordSearch(1, 'easy', EN);
    const grid = good().l as string;
    const entries = (good().w as string).split(',');
    const place = fresh.words[0];
    const cells = cellsOf(fresh.size, place);
    const wrongLetter = grid.split('');
    wrongLetter[cells[0]] = grid[cells[0]] === 'Z' ? 'Y' : 'Z';
    const offGrid = [`${place.word}:63:0`, ...entries.slice(1)].join(',');
    const badDir = [`${place.word}:${place.start}:7`, ...entries.slice(1)].join(',');
    const bad: Record<string, unknown>[] = [
      { ...good(), v: 'huge' },
      { ...good(), v: undefined },
      { ...good(), l: grid.slice(1) },
      { ...good(), l: grid.toLowerCase() },
      { ...good(), l: undefined },
      { ...good(), l: 5 },
      { ...good(), t: 5 },
      { ...good(), t: undefined },
      { ...good(), w: '' },
      { ...good(), w: undefined },
      { ...good(), w: entries.slice(1).join(',') },
      { ...good(), w: [...entries, entries[0]].join(',') },
      { ...good(), w: [entries[0], ...entries.slice(1).map(() => 'JUNK')].join(',') },
      { ...good(), w: offGrid },
      { ...good(), w: badDir },
      { ...good(), w: [`${place.word}:${place.start}:9`, ...entries.slice(1)].join(',') },
      { ...good(), w: [`${place.word}:x:0`, ...entries.slice(1)].join(',') },
      { ...good(), l: wrongLetter.join('') },
      { ...good(), f: '0' },
      { ...good(), f: '2'.repeat(6) },
      { ...good(), f: 0 },
      { ...good(), f: undefined },
    ];
    for (const raw of bad) {
      expect(() => decodeWordSearch(raw, 1)).toThrow(Error);
    }
  });

  it('rejects a word that runs off the edge even when the letters agree', () => {
    const fresh = newWordSearch(1, 'easy', EN);
    const word = fresh.words.find((place) => place.dir === 0) ?? fresh.words[0];
    const edge = word.dir === 0 ? fresh.size - 1 : fresh.size * (fresh.size - 1);
    const raw = good();
    raw.w = (raw.w as string).replace(`${word.word}:${word.start}:${word.dir}`, `${word.word}:${edge}:${word.dir}`);
    expect(() => decodeWordSearch(raw, 1)).toThrow(Error);
  });
});
