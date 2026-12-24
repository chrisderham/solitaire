// The games that draw themselves (no cards): how to deal one, its levels, how it turns with the
// screen, and its view. The app looks games up here instead of knowing each one.

import {
  LEVELS as BACKGAMMON_LEVELS,
  newBackgammon,
  type BackgammonLevel,
  type BackgammonState,
} from '../core/backgammon';
import { LEVELS as BALES_LEVELS, newBales, type BalesLevel, type BalesState } from '../core/bales';
import { LEVELS as DOMINOES_LEVELS, newDominoes, type DominoesLevel, type DominoesState } from '../core/dominoes';
import { LEVELS as DOTS_LEVELS, newDots, type DotsLevel, type DotsState } from '../core/dots';
import { LEVELS as FOUR_ROW_LEVELS, newFourRow, type FourRowLevel, type FourRowState } from '../core/fourrow';
import { isDraw, type GameId, type GameState } from '../core/game';
import { LEVELS as MINES_LEVELS, newMines, turned as turnedMines, type MinesLevel, type MinesState } from '../core/mines';
import { LEVELS as MORRIS_LEVELS, newMorris, type MorrisLevel, type MorrisState } from '../core/morris';
import { LEVELS as NONOGRAM_LEVELS, newNonogram, type NonogramLevel, type NonogramState } from '../core/nonogram';
import { LEVELS as NOUGHTS_LEVELS, newNoughts, type NoughtsLevel, type NoughtsState } from '../core/noughts';
import { LEVELS as PAIRS_LEVELS, newPairs, type PairsLevel, type PairsState } from '../core/pairs';
import { LEVELS as PATHS_LEVELS, newPaths, turned as turnedPaths, type PathsLevel, type PathsState } from '../core/paths';
import { LEVELS as PEG_LEVELS, newPeg, type PegLevel, type PegState } from '../core/peg';
import { LEVELS as REVERSI_LEVELS, newReversi, type ReversiLevel, type ReversiState } from '../core/reversi';
import { LEVELS as CORN_LEVELS, isWon as cornWon, newCorn, type CornLevel, type CornState } from '../core/corn';
import { LEVELS as JIGSAW_LEVELS, newJigsaw, type JigsawLevel, type JigsawState } from '../core/jigsaw';
import { LEVELS as SPOT_LEVELS, newSpot, type SpotLevel, type SpotState } from '../core/spot';
import { LEVELS as SHEEPDOG_LEVELS, newSheepdog, type SheepdogLevel, type SheepdogState } from '../core/sheepdog';
import { LEVELS as SUDOKU_LEVELS, newSudoku, type SudokuLevel, type SudokuState } from '../core/sudoku';
import { LEVELS as TRACTOR_LEVELS, newTractor, type TractorLevel, type TractorState } from '../core/tractor';
import { LEVELS as VEG_LEVELS, newVeg, type VegLevel, type VegState } from '../core/veg';
import { LEVELS as WORD_SEARCH_LEVELS, dealtFrom, newWordSearch, type WordSearchLevel, type WordSearchState } from '../core/wordsearch';
import { WORD_BANKS } from '../core/wordsearch-words';
import { BackgammonView } from './backgammon-view';
import { BalesView } from './bales-view';
import { DominoesView } from './dominoes-view';
import { DotsView } from './dots-view';
import { FourRowView } from './fourrow-view';
import { WORD_BOOKS, currentLanguage, t, wordsOf, type BookGame, type Language } from './i18n';
import { asChosen, dealPicture, dealScene } from './jigsaw-picture';
import { JigsawView } from './jigsaw-view';
import { MinesView } from './mines-view';
import { NoughtsView } from './noughts-view';
import { MorrisView } from './morris-view';
import { NonogramView } from './nonogram-view';
import { PairsView } from './pairs-view';
import { PathsView } from './paths-view';
import { PegView } from './peg-view';
import { ReversiView } from './reversi-view';
import { SheepdogView } from './sheepdog-view';
import { CornView } from './corn-view';
import { SpotView } from './spot-view';
import { SudokuView } from './sudoku-view';
import { TractorView } from './tractor-view';
import { VegView } from './veg-view';
import type { GameView, ViewHost } from './views';
import { WordSearchView } from './wordsearch-view';
import type { GameWords } from './words/types';

export interface OwnGame<S extends GameState> {
  /** Level ids, easiest first. The first is the default. One level means no choice in Settings. */
  readonly levels: readonly string[];
  /** A new game at `level`, laid out for a screen held upright or sideways. */
  fresh(seed: number, level: string, upright: boolean): S;
  /** The same untouched game turned for the screen, or null if it doesn't change. */
  turned?(state: S, upright: boolean): S | null;
  /** Hay Bales keeps no undo history, so it says itself whether a game is under way. */
  started?(state: S): boolean;
  /** Word Search is dealt in one language, so it says whether that is still the one in use. */
  inLanguage?(state: S): boolean;
  /** The Jigsaw is cut from one picture, so it says whether that is still the one chosen. */
  asChosen?(state: S): boolean;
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

/** The hidden words come in the language in use when the game is dealt, and stay in it. */
const wordsearch: OwnGame<WordSearchState> = {
  levels: WORD_SEARCH_LEVELS,
  fresh: (seed, level) => newWordSearch(seed, pick<WordSearchLevel>(WORD_SEARCH_LEVELS, level), WORD_BANKS[currentLanguage()]),
  inLanguage: (state) => dealtFrom(state, WORD_BANKS[currentLanguage()]),
  view: (table, host) => new WordSearchView(table, host),
};

const bales: OwnGame<BalesState> = {
  levels: BALES_LEVELS,
  fresh: (seed, level) => newBales(seed, pick<BalesLevel>(BALES_LEVELS, level)),
  started: (state) => state.count > 0 && !state.over,
  view: (table, host) => new BalesView(table, host),
};

const tractor: OwnGame<TractorState> = {
  levels: TRACTOR_LEVELS,
  fresh: (seed, level) => newTractor(seed, pick<TractorLevel>(TRACTOR_LEVELS, level)),
  view: (table, host) => new TractorView(table, host),
};

const veg: OwnGame<VegState> = {
  levels: VEG_LEVELS,
  fresh: (seed, level) => newVeg(seed, pick<VegLevel>(VEG_LEVELS, level)),
  view: (table, host) => new VegView(table, host),
};

const sheepdog: OwnGame<SheepdogState> = {
  levels: SHEEPDOG_LEVELS,
  fresh: (seed, level) => newSheepdog(seed, pick<SheepdogLevel>(SHEEPDOG_LEVELS, level)),
  started: (state) => state.steps > 0 && !state.over,
  view: (table, host) => new SheepdogView(table, host),
};

const corn: OwnGame<CornState> = {
  levels: CORN_LEVELS,
  fresh: (seed, level) => newCorn(seed, pick<CornLevel>(CORN_LEVELS, level)),
  started: (state) => state.tick > 0 && !state.over && !cornWon(state),
  view: (table, host) => new CornView(table, host),
};

const fourrow: OwnGame<FourRowState> = {
  levels: FOUR_ROW_LEVELS,
  fresh: (seed, level) => newFourRow(seed, pick<FourRowLevel>(FOUR_ROW_LEVELS, level)),
  view: (table, host) => new FourRowView(table, host),
};

const reversi: OwnGame<ReversiState> = {
  levels: REVERSI_LEVELS,
  fresh: (seed, level) => newReversi(seed, pick<ReversiLevel>(REVERSI_LEVELS, level)),
  view: (table, host) => new ReversiView(table, host),
};

const dots: OwnGame<DotsState> = {
  levels: DOTS_LEVELS,
  fresh: (seed, level) => newDots(seed, pick<DotsLevel>(DOTS_LEVELS, level)),
  view: (table, host) => new DotsView(table, host),
};

const morris: OwnGame<MorrisState> = {
  levels: MORRIS_LEVELS,
  fresh: (seed, level) => newMorris(seed, pick<MorrisLevel>(MORRIS_LEVELS, level)),
  view: (table, host) => new MorrisView(table, host),
};

const backgammon: OwnGame<BackgammonState> = {
  levels: BACKGAMMON_LEVELS,
  fresh: (seed, level) => newBackgammon(seed, pick<BackgammonLevel>(BACKGAMMON_LEVELS, level)),
  view: (table, host) => new BackgammonView(table, host),
};

const noughts: OwnGame<NoughtsState> = {
  levels: NOUGHTS_LEVELS,
  fresh: (seed, level) => newNoughts(seed, pick<NoughtsLevel>(NOUGHTS_LEVELS, level)),
  view: (table, host) => new NoughtsView(table, host),
};

const dominoes: OwnGame<DominoesState> = {
  levels: DOMINOES_LEVELS,
  fresh: (seed, level) => newDominoes(seed, pick<DominoesLevel>(DOMINOES_LEVELS, level)),
  view: (table, host) => new DominoesView(table, host),
};

const jigsaw: OwnGame<JigsawState> = {
  levels: JIGSAW_LEVELS,
  fresh: (seed, level) => {
    const { picture, tall } = dealPicture(seed);
    return newJigsaw(seed, pick<JigsawLevel>(JIGSAW_LEVELS, level), picture, tall);
  },
  asChosen,
  view: (table, host) => new JigsawView(table, host),
};

const spot: OwnGame<SpotState> = {
  levels: SPOT_LEVELS,
  fresh: (seed, level) => newSpot(seed, pick<SpotLevel>(SPOT_LEVELS, level), dealScene('spot', seed)),
  view: (table, host) => new SpotView(table, host),
};

export const OWN_GAMES = {
  mines,
  paths,
  pairs,
  veg,
  sudoku,
  nonogram,
  wordsearch,
  peg,
  tractor,
  bales,
  sheepdog,
  corn,
  jigsaw,
  spot,
  fourrow,
  reversi,
  dots,
  morris,
  backgammon,
  noughts,
  dominoes,
} as const;
export type OwnGameId = keyof typeof OWN_GAMES;

export function isOwnGame(id: GameId): id is OwnGameId {
  return id in OWN_GAMES;
}

/** True when a game that keeps no undo history (Hay Bales, Sheepdog, Corn Maze) is under way. */
export function playedOn(state: GameState): boolean {
  if (!isOwnGame(state.game)) {
    return false;
  }
  const own = OWN_GAMES[state.game] as { started?(state: GameState): boolean };
  return own.started?.(state) ?? false;
}

/** False when a game's own words are in another language than the one in use now (only Word Search has any). */
export function inLanguage(state: GameState): boolean {
  if (!isOwnGame(state.game)) {
    return true;
  }
  const own = OWN_GAMES[state.game] as { inLanguage?(state: GameState): boolean };
  return own.inLanguage?.(state) ?? true;
}

/** False when something chosen in Settings has changed since a game was dealt (only the Jigsaw's picture so far). */
export function isAsChosen(state: GameState): boolean {
  if (!isOwnGame(state.game)) {
    return true;
  }
  const own = OWN_GAMES[state.game] as { asChosen?(state: GameState): boolean };
  return own.asChosen?.(state) ?? true;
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

/** What to say in the "can't go on" banner beside Undo: no moves left, or a board game lost or drawn. */
export function deadEndText(state: GameState): string {
  const id: GameId = state.game;
  if (id === 'mines') {
    return t().moleFound;
  }
  if (id in WORD_BOOKS) {
    const words = bookWords(id as BookGame);
    if (isDraw(state) && words.draw) {
      return words.draw;
    }
    return words.deadEnd ?? '';
  }
  return '';
}

/** The words every game's own list has, in the current language. */
function bookWords(id: BookGame): GameWords {
  const book: Readonly<Record<Language, GameWords>> = WORD_BOOKS[id];
  return wordsOf(book);
}
