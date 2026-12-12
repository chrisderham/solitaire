// The games that draw themselves (no cards): how to deal one, its levels, how it turns with the
// screen, and its view. The app looks games up here instead of knowing each one.

import type { GameId, GameState } from '../core/game';
import { LEVELS as MINES_LEVELS, newMines, turned as turnedMines, type MinesLevel, type MinesState } from '../core/mines';
import { LEVELS as NONOGRAM_LEVELS, newNonogram, type NonogramLevel, type NonogramState } from '../core/nonogram';
import { LEVELS as PAIRS_LEVELS, newPairs, type PairsLevel, type PairsState } from '../core/pairs';
import { LEVELS as PATHS_LEVELS, newPaths, turned as turnedPaths, type PathsLevel, type PathsState } from '../core/paths';
import { LEVELS as PEG_LEVELS, newPeg, type PegLevel, type PegState } from '../core/peg';
import { LEVELS as SUDOKU_LEVELS, newSudoku, type SudokuLevel, type SudokuState } from '../core/sudoku';
import { WORD_BOOKS, t, wordsOf, type BookGame, type Language } from './i18n';
import { MinesView } from './mines-view';
import { NonogramView } from './nonogram-view';
import { PairsView } from './pairs-view';
import { PathsView } from './paths-view';
import { PegView } from './peg-view';
import { SudokuView } from './sudoku-view';
import type { GameView, ViewHost } from './views';
import type { GameWords } from './words/types';

export interface OwnGame<S extends GameState> {
  /** Level ids, easiest first. The first is the default. One level means no choice in Settings. */
  readonly levels: readonly string[];
  /** A new game at `level`, laid out for a screen held upright or sideways. */
  fresh(seed: number, level: string, upright: boolean): S;
  /** The same untouched game turned for the screen, or null if it doesn't change. */
  turned?(state: S, upright: boolean): S | null;
  view(table: HTMLElement, host: ViewHost): GameView<S>;
}

function pick<L extends string>(levels: readonly L[], level: string): L {
  if ((levels as readonly string[]).includes(level)) {
    return level as L;
  }
  return levels[0];
}

const mines: OwnGame<MinesState> = {
  levels: MINES_LEVELS,
  fresh: (seed, level, upright) => newMines(seed, pick<MinesLevel>(MINES_LEVELS, level), upright),
  turned: turnedMines,
  view: (table, host) => new MinesView(table, host),
};

const paths: OwnGame<PathsState> = {
  levels: PATHS_LEVELS,
  fresh: (seed, level, upright) => newPaths(seed, pick<PathsLevel>(PATHS_LEVELS, level), upright),
  turned: turnedPaths,
  view: (table, host) => new PathsView(table, host),
};

const pairs: OwnGame<PairsState> = {
  levels: PAIRS_LEVELS,
  fresh: (seed, level, upright) => newPairs(seed, pick<PairsLevel>(PAIRS_LEVELS, level), upright),
  view: (table, host) => new PairsView(table, host),
};

const sudoku: OwnGame<SudokuState> = {
  levels: SUDOKU_LEVELS,
  fresh: (seed, level, upright) => newSudoku(seed, pick<SudokuLevel>(SUDOKU_LEVELS, level), upright),
  view: (table, host) => new SudokuView(table, host),
};

const nonogram: OwnGame<NonogramState> = {
  levels: NONOGRAM_LEVELS,
  fresh: (seed, level, upright) => newNonogram(seed, pick<NonogramLevel>(NONOGRAM_LEVELS, level), upright),
  view: (table, host) => new NonogramView(table, host),
};

const peg: OwnGame<PegState> = {
  levels: PEG_LEVELS,
  fresh: (seed, level, upright) => newPeg(seed, pick<PegLevel>(PEG_LEVELS, level), upright),
  view: (table, host) => new PegView(table, host),
};

export const OWN_GAMES = { mines, paths, pairs, sudoku, nonogram, peg } as const;
export type OwnGameId = keyof typeof OWN_GAMES;

export function isOwnGame(id: GameId): id is OwnGameId {
  return id in OWN_GAMES;
}

/** A level's name in the current language. */
export function levelLabel(id: OwnGameId, level: string): string {
  if (id === 'mines') {
    const words = t();
    const names: Record<MinesLevel, string> = { easy: words.minesEasy, medium: words.minesMedium, hard: words.minesHard };
    return names[level as MinesLevel] ?? level;
  }
  return bookWords(id as BookGame).levels[level] ?? level;
}

/** What to say in the "can't go on" banner beside Undo. */
export function deadEndText(id: GameId): string {
  if (id === 'mines') {
    return t().moleFound;
  }
  if (id in WORD_BOOKS) {
    return bookWords(id as BookGame).deadEnd ?? '';
  }
  return '';
}

/** The words every game's own list has, in the current language. */
function bookWords(id: BookGame): GameWords {
  const book: Readonly<Record<Language, GameWords>> = WORD_BOOKS[id];
  return wordsOf(book);
}
