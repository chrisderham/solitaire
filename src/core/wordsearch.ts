// Word search: hidden words in a square grid of letters, found by drawing a line over each one.
// Pure and immutable; every deal is fully decided by its seed (see `newWordSearch`).

import { mulberry32, shuffle } from './cards';

export type WordSearchLevel = 'easy' | 'medium' | 'hard';
export const LEVELS: readonly WordSearchLevel[] = ['easy', 'medium', 'hard'];

/** Letters across (and down): the grid is square. */
export const SIZE: Readonly<Record<WordSearchLevel, number>> = { easy: 8, medium: 10, hard: 12 };

/** Words hidden at each level. */
export const WORD_COUNT: Readonly<Record<WordSearchLevel, number>> = { easy: 6, medium: 8, hard: 10 };

/** [row step, column step] for directions 0 to 7: right, down-right, down, down-left, left, up-left, up, up-right. */
export const DIRECTIONS: readonly (readonly [number, number])[] = [
  [0, 1],
  [1, 1],
  [1, 0],
  [1, -1],
  [0, -1],
  [-1, -1],
  [-1, 0],
  [-1, 1],
];

/** Easy: across and down. Medium: adds the two forward diagonals (down-right, up-right). Hard: every direction, backwards too. */
export const LEVEL_DIRECTIONS: Readonly<Record<WordSearchLevel, readonly number[]>> = {
  easy: [0, 2],
  medium: [0, 1, 2, 7],
  hard: [0, 1, 2, 3, 4, 5, 6, 7],
};

export interface WordTheme {
  readonly title: string;
  readonly words: readonly string[];
}

/** One language's words: `letters` fills the empty squares (repeat a letter to make it commoner). */
export interface WordBank {
  readonly letters: string;
  readonly themes: readonly WordTheme[];
}

export interface PlacedWord {
  readonly word: string;
  readonly start: number;
  readonly dir: number;
}

export interface WordSearchState {
  readonly game: 'wordsearch';
  readonly seed: number;
  readonly level: WordSearchLevel;
  readonly size: number;
  /** The theme's title, shown above the list (in the language the game was dealt in). */
  readonly title: string;
  /** size × size capital letters A to Z, row by row from the top left. */
  readonly grid: string;
  /** The hidden words, in alphabetical order (the order the list shows them). */
  readonly words: readonly PlacedWord[];
  /** One '1' per word found so far, else '0', in the same order as `words`. */
  readonly found: string;
}

const MIN_WORD = 3;
const PLACE_TRIES = 300;
const ATTEMPTS = 60;
const REPAIR_PASSES = 300;

/** True when neither word is inside the other, forwards or reversed (CAT and CATTLE, or CAT and TAC). */
function apart(a: string, b: string): boolean {
  const reversedB = b.split('').reverse().join('');
  return !a.includes(b) && !b.includes(a) && !a.includes(reversedB) && !reversedB.includes(a);
}

function apartFromAll(word: string, others: readonly string[]): boolean {
  for (const other of others) {
    if (!apart(word, other)) {
      return false;
    }
  }
  return true;
}

/** The squares a word covers, from its first letter to its last. */
export function cellsOf(size: number, word: PlacedWord): number[] {
  const [stepRow, stepCol] = DIRECTIONS[word.dir];
  const row = Math.floor(word.start / size);
  const col = word.start % size;
  const cells: number[] = [];
  for (let i = 0; i < word.word.length; i++) {
    cells.push((row + stepRow * i) * size + col + stepCol * i);
  }
  return cells;
}

/**
 * The squares on the straight line (across, down or exactly diagonal) from `from` to `to`, both included, in that order.
 * Null when from === to, either is off the grid, or they are not on such a line.
 */
export function lineBetween(size: number, from: number, to: number): number[] | null {
  const total = size * size;
  if (!Number.isInteger(from) || !Number.isInteger(to) || from < 0 || to < 0 || from >= total || to >= total || from === to) {
    return null;
  }
  const rows = Math.floor(to / size) - Math.floor(from / size);
  const cols = (to % size) - (from % size);
  if (rows !== 0 && cols !== 0 && Math.abs(rows) !== Math.abs(cols)) {
    return null;
  }
  const steps = Math.max(Math.abs(rows), Math.abs(cols));
  const stepRow = Math.sign(rows);
  const stepCol = Math.sign(cols);
  const row = Math.floor(from / size);
  const col = from % size;
  const cells: number[] = [];
  for (let i = 0; i <= steps; i++) {
    cells.push((row + stepRow * i) * size + col + stepCol * i);
  }
  return cells;
}

/** A line is fixed by its two ends, whichever way round it is read. */
function lineKey(cells: readonly number[]): string {
  const first = cells[0];
  const last = cells[cells.length - 1];
  return `${Math.min(first, last)}:${Math.max(first, last)}`;
}

/** Every distinct place a word can be read in the grid, in any of the 8 directions (a palindrome counts once). */
function occurrences(letters: readonly string[], size: number, word: string): number[][] {
  const found = new Map<string, number[]>();
  const last = word.length - 1;
  for (let start = 0; start < size * size; start++) {
    if (letters[start] !== word[0]) {
      continue;
    }
    const row = Math.floor(start / size);
    const col = start % size;
    for (const [stepRow, stepCol] of DIRECTIONS) {
      const endRow = row + stepRow * last;
      const endCol = col + stepCol * last;
      if (endRow < 0 || endRow >= size || endCol < 0 || endCol >= size) {
        continue;
      }
      const cells: number[] = [];
      let match = true;
      for (let i = 0; i <= last; i++) {
        const cell = (row + stepRow * i) * size + col + stepCol * i;
        if (letters[cell] !== word[i]) {
          match = false;
          break;
        }
        cells.push(cell);
      }
      if (match) {
        found.set(lineKey(cells), cells);
      }
    }
  }
  return [...found.values()];
}

/** Writes the word somewhere it fits (crossing others only where letters agree), or returns null. */
function tryPlace(
  letters: string[],
  size: number,
  word: string,
  dirs: readonly number[],
  random: () => number,
): PlacedWord | null {
  const length = word.length;
  for (let attempt = 0; attempt < PLACE_TRIES; attempt++) {
    const dir = dirs[Math.floor(random() * dirs.length)];
    const [stepRow, stepCol] = DIRECTIONS[dir];
    let rowLow = 0;
    let rowHigh = size - 1;
    if (stepRow > 0) {
      rowHigh = size - length;
    } else if (stepRow < 0) {
      rowLow = length - 1;
    }
    let colLow = 0;
    let colHigh = size - 1;
    if (stepCol > 0) {
      colHigh = size - length;
    } else if (stepCol < 0) {
      colLow = length - 1;
    }
    const row = rowLow + Math.floor(random() * (rowHigh - rowLow + 1));
    const col = colLow + Math.floor(random() * (colHigh - colLow + 1));
    let fits = true;
    for (let i = 0; i < length; i++) {
      const here = letters[(row + stepRow * i) * size + col + stepCol * i];
      if (here !== '' && here !== word[i]) {
        fits = false;
        break;
      }
    }
    if (fits) {
      for (let i = 0; i < length; i++) {
        letters[(row + stepRow * i) * size + col + stepCol * i] = word[i];
      }
      return { word, start: row * size + col, dir };
    }
  }
  return null;
}

/** One go at a deal. Null when it can't be made to work, and the next attempt tries again from a new random stream. */
function attempt(seed: number, number: number, level: WordSearchLevel, bank: WordBank): WordSearchState | null {
  const random = mulberry32((seed + Math.imul(number, 0x9e3779b1)) >>> 0);
  const size = SIZE[level];
  const count = WORD_COUNT[level];

  const eligible = (theme: WordTheme): string[] =>
    theme.words.filter((word) => /^[A-Z]+$/.test(word) && word.length >= MIN_WORD && word.length <= size);
  const usable = bank.themes.filter((theme) => eligible(theme).length >= count);
  if (usable.length === 0) {
    throw new Error('No theme has enough words for this level');
  }
  const theme = usable[Math.floor(random() * usable.length)];

  // Choose the words: never two where one hides inside the other.
  const pool = shuffle(eligible(theme), random);
  const picked: string[] = [];
  let spares: string[] = [];
  for (const word of pool) {
    if (picked.length < count && apartFromAll(word, picked)) {
      picked.push(word);
    } else {
      spares.push(word);
    }
  }
  if (picked.length < count) {
    return null;
  }

  // Place the longest first; a word that won't go is swapped for a spare.
  const letters: string[] = new Array<string>(size * size).fill('');
  const inPlay = picked.slice();
  const placed: PlacedWord[] = [];
  const todo = picked.slice().sort((a, b) => b.length - a.length);
  for (const word of todo) {
    let result = tryPlace(letters, size, word, LEVEL_DIRECTIONS[level], random);
    if (!result) {
      inPlay.splice(inPlay.indexOf(word), 1);
      for (const spare of spares) {
        if (apartFromAll(spare, inPlay)) {
          result = tryPlace(letters, size, spare, LEVEL_DIRECTIONS[level], random);
          if (result) {
            inPlay.push(spare);
            spares = spares.filter((other) => other !== spare);
            break;
          }
        }
      }
    }
    if (!result) {
      return null;
    }
    placed.push(result);
  }

  // Fill the rest.
  const fixed = letters.map((letter) => letter !== '');
  const filler = bank.letters;
  const pickLetter = (): string => filler[Math.floor(random() * filler.length)];
  for (let cell = 0; cell < letters.length; cell++) {
    if (!fixed[cell]) {
      letters[cell] = pickLetter();
    }
  }

  // Every word must read exactly once: re-roll filler squares of any stray copy until none are left.
  let clean = false;
  for (let pass = 0; pass < REPAIR_PASSES && !clean; pass++) {
    clean = true;
    for (const place of placed) {
      const own = lineKey(cellsOf(size, place));
      for (const cells of occurrences(letters, size, place.word)) {
        if (lineKey(cells) === own) {
          continue;
        }
        const free = cells.filter((cell) => !fixed[cell]);
        if (free.length === 0) {
          return null;
        }
        letters[free[Math.floor(random() * free.length)]] = pickLetter();
        clean = false;
      }
    }
  }
  if (!clean) {
    return null;
  }

  const words = placed.slice().sort((a, b) => {
    if (a.word < b.word) {
      return -1;
    }
    if (a.word > b.word) {
      return 1;
    }
    return 0;
  });
  return {
    game: 'wordsearch',
    seed,
    level,
    size,
    title: theme.title,
    grid: letters.join(''),
    words,
    found: '0'.repeat(words.length),
  };
}

/** True when a game's words came from `bank`. The save doesn't name its language; no two languages share a theme's title. */
export function dealtFrom(state: WordSearchState, bank: WordBank): boolean {
  return bank.themes.some((theme) => theme.title === state.title);
}

/** Deals a game: the seed picks the theme, the words, where each goes and the filler letters. */
export function newWordSearch(seed: number, level: WordSearchLevel, bank: WordBank): WordSearchState {
  if (!/^[A-Z]+$/.test(bank.letters)) {
    throw new Error('The word bank has no filler letters');
  }
  for (let number = 0; number < ATTEMPTS; number++) {
    const state = attempt(seed, number, level, bank);
    if (state) {
      return state;
    }
  }
  throw new Error('Could not make a word search from these words');
}

/**
 * Marks the word, not yet found, whose squares are exactly the line from `from` to `to`, picked from either end.
 * Null otherwise (not a line, no such word, or already found).
 */
export function find(state: WordSearchState, from: number, to: number): WordSearchState | null {
  const line = lineBetween(state.size, from, to);
  if (!line) {
    return null;
  }
  const key = lineKey(line);
  for (let index = 0; index < state.words.length; index++) {
    if (state.found[index] === '1') {
      continue;
    }
    const cells = cellsOf(state.size, state.words[index]);
    if (cells.length === line.length && lineKey(cells) === key) {
      const marks = state.found.split('');
      marks[index] = '1';
      return { ...state, found: marks.join('') };
    }
  }
  return null;
}

export function isFound(state: WordSearchState, index: number): boolean {
  return state.found[index] === '1';
}

export function isWon(state: WordSearchState): boolean {
  return !state.found.includes('0');
}

/** The save, without `g` and `seed` (the codec adds those): v level, t title, l grid, w words as "WORD:start:dir", f found. */
export function encodeWordSearch(state: WordSearchState): Record<string, unknown> {
  return {
    v: state.level,
    t: state.title,
    l: state.grid,
    w: state.words.map((place) => `${place.word}:${place.start}:${place.dir}`).join(','),
    f: state.found,
  };
}

/** Rebuilds a game from its save. Throws if anything in it is damaged or doesn't fit together. */
export function decodeWordSearch(raw: Record<string, unknown>, seed: number): WordSearchState {
  const level = raw.v as WordSearchLevel;
  if (!LEVELS.includes(level)) {
    throw new Error('Saved Word search has an unknown level');
  }
  const size = SIZE[level];
  const grid = raw.l;
  if (typeof grid !== 'string' || grid.length !== size * size || !/^[A-Z]+$/.test(grid)) {
    throw new Error('Saved Word search has a bad grid');
  }
  const title = raw.t;
  if (typeof title !== 'string') {
    throw new Error('Saved Word search has no title');
  }
  const text = raw.w;
  if (typeof text !== 'string') {
    throw new Error('Saved Word search has no words');
  }
  const entries = text.split(',');
  if (entries.length !== WORD_COUNT[level]) {
    throw new Error('Saved Word search has the wrong number of words');
  }
  const words: PlacedWord[] = [];
  for (const entry of entries) {
    const match = /^([A-Z]{3,}):(\d{1,3}):(\d)$/.exec(entry);
    if (!match) {
      throw new Error('Saved Word search has a bad word');
    }
    const place: PlacedWord = { word: match[1], start: Number(match[2]), dir: Number(match[3]) };
    if (!LEVEL_DIRECTIONS[level].includes(place.dir) || place.start >= size * size || place.word.length > size) {
      throw new Error('Saved Word search has a word that does not fit');
    }
    const [stepRow, stepCol] = DIRECTIONS[place.dir];
    const endRow = Math.floor(place.start / size) + stepRow * (place.word.length - 1);
    const endCol = (place.start % size) + stepCol * (place.word.length - 1);
    if (endRow < 0 || endRow >= size || endCol < 0 || endCol >= size) {
      throw new Error('Saved Word search has a word running off the grid');
    }
    const cells = cellsOf(size, place);
    for (let i = 0; i < cells.length; i++) {
      if (grid[cells[i]] !== place.word[i]) {
        throw new Error('Saved Word search has a word that is not in the grid');
      }
    }
    if (words.some((other) => other.word === place.word)) {
      throw new Error('Saved Word search has a repeated word');
    }
    words.push(place);
  }
  const found = raw.f;
  if (typeof found !== 'string' || found.length !== words.length || !/^[01]+$/.test(found)) {
    throw new Error('Saved Word search has a bad record of words found');
  }
  return { game: 'wordsearch', seed, level, size, title, grid, words, found };
}
