// One interface over every game, so the screen code never needs to know which rules are in play.

import { DEFAULT_PLAY, type Pile, type PileRef, type PlayOptions } from './cards';
import * as backgammon from './backgammon';
import type { BackgammonState } from './backgammon';
import type { BalesState } from './bales';
import * as dominoes from './dominoes';
import * as dots from './dots';
import * as fourrow from './fourrow';
import * as freecell from './freecell';
import * as golf from './golf';
import * as klondike from './klondike';
import * as mahjong from './mahjong';
import * as maze from './maze';
import * as mines from './mines';
import * as morris from './morris';
import * as nonogram from './nonogram';
import * as noughts from './noughts';
import * as pairs from './pairs';
import * as paths from './paths';
import * as peg from './peg';
import * as pyramid from './pyramid';
import * as reversi from './reversi';
import * as spider from './spider';
import * as sudoku from './sudoku';
import * as tractor from './tractor';
import * as tripeaks from './tripeaks';
import * as corn from './corn';
import * as jigsaw from './jigsaw';
import * as spot from './spot';
import * as veg from './veg';
import * as wordsearch from './wordsearch';
import * as yukon from './yukon';
import type { CornState } from './corn';
import type { JigsawState } from './jigsaw';
import type { SpotState } from './spot';
import type { DominoesState } from './dominoes';
import type { DotsState } from './dots';
import type { FourRowState } from './fourrow';
import type { FreeCellState } from './freecell';
import type { GolfState } from './golf';
import type { KlondikeState } from './klondike';
import type { MahjongState } from './mahjong';
import type { MazeState } from './maze';
import type { MinesState } from './mines';
import type { MorrisState } from './morris';
import type { NonogramState } from './nonogram';
import type { NoughtsState } from './noughts';
import type { PairsState } from './pairs';
import type { PathsState } from './paths';
import type { PegState } from './peg';
import type { PyramidState } from './pyramid';
import type { ReversiState } from './reversi';
import type { SheepdogState } from './sheepdog';
import type { SpiderState } from './spider';
import type { SudokuState } from './sudoku';
import type { TractorState } from './tractor';
import type { TriPeaksState } from './tripeaks';
import type { VegState } from './veg';
import type { WordSearchState } from './wordsearch';
import type { YukonState } from './yukon';

/** In the order they are listed in the game picker. */
export const GAME_IDS = [
  'klondike',
  'spider',
  'freecell',
  'yukon',
  'pyramid',
  'tripeaks',
  'golf',
  'maze',
  'mahjong',
  'paths',
  'pairs',
  'sudoku',
  'nonogram',
  'wordsearch',
  'mines',
  'peg',
  'tractor',
  'bales',
  'sheepdog',
  'fourrow',
  'reversi',
  'dots',
  'morris',
  'backgammon',
  'noughts',
  'dominoes',
  'veg',
  'corn',
  'jigsaw',
  'spot',
] as const;
export type GameId = (typeof GAME_IDS)[number];
export type GameState =
  | KlondikeState
  | SpiderState
  | FreeCellState
  | PyramidState
  | TriPeaksState
  | GolfState
  | MazeState
  | YukonState
  | MahjongState
  | MinesState
  | PathsState
  | PairsState
  | SudokuState
  | NonogramState
  | PegState
  | WordSearchState
  | BalesState
  | TractorState
  | SheepdogState
  | FourRowState
  | ReversiState
  | DotsState
  | MorrisState
  | BackgammonState
  | NoughtsState
  | DominoesState
  | VegState
  | CornState
  | JigsawState
  | SpotState;

/** The kinds of game, in the order of the picker's tabs. Every game is in exactly one. */
export type GameGroup = 'cards' | 'tiles' | 'puzzles' | 'board';
export const GAME_GROUPS: Record<GameGroup, readonly GameId[]> = {
  cards: ['klondike', 'spider', 'freecell', 'yukon', 'pyramid', 'tripeaks', 'golf', 'maze'],
  tiles: ['mahjong', 'paths', 'pairs', 'veg'],
  puzzles: ['jigsaw', 'spot', 'sudoku', 'nonogram', 'wordsearch', 'mines', 'peg', 'tractor', 'bales', 'sheepdog', 'corn'],
  board: ['fourrow', 'reversi', 'dots', 'morris', 'backgammon', 'noughts', 'dominoes'],
};

export function groupOf(id: GameId): GameGroup {
  for (const group of Object.keys(GAME_GROUPS) as GameGroup[]) {
    if (GAME_GROUPS[group].includes(id)) {
      return group;
    }
  }
  return 'cards';
}

export type SettleSound = 'place' | 'flip' | 'pop' | 'burst';

export interface Rules<S extends GameState> {
  readonly id: GameId;
  /** Every pile in the game, in drawing order. */
  piles(state: S): PileRef[];
  pileOf(state: S, ref: PileRef): Pile;
  canPickUp(state: S, ref: PileRef, index: number): boolean;
  move(state: S, from: PileRef, index: number, to: PileRef): S | null;
  /** Tap-to-move (or draw / deal for the stock). Null means nothing legal: shake the card. */
  tap(state: S, ref: PileRef, index: number): S | null;
  /** The next automatic step (auto-finish, removing a completed run), or null. */
  settle(state: S): S | null;
  isWon(state: S): boolean;
  /**
   * Pyramid: a tap that does nothing on its own picks the card up, and tapping a second card
   * tries `move` from the first to the second (pairing them).
   */
  readonly selectToPair?: boolean;
  /** Pause before the first automatic step, and between steps, in ms. */
  readonly settlePace?: { first: number; between: number };
  /** Mahjong: no pairs left to make, so the player is offered a shuffle. */
  stuck?(state: S): boolean;
  /** Mahjong: rearranges what is left so that it can still be cleared. */
  shuffle?(state: S, seed: number): S;
  /**
   * The sound of each automatic step: a card put down (the default), cards turning over (Pairs), or,
   * worked out from the step itself, a pop or a bang (Veg Patch's lines and explosions; null is silent).
   */
  settleSound?: SettleSound | ((state: S) => SettleSound | null);
  /** Mole Hunt and Peg Solitaire: the game can't go on (a mole dug up, no jumps left), so offer Undo. */
  deadEnd?(state: S): boolean;
}

function refs(kind: PileRef['kind'], count: number): PileRef[] {
  return Array.from({ length: count }, (_, index) => ({ kind, index }));
}

const STOCK: PileRef = { kind: 'stock', index: 0 };
const WASTE: PileRef = { kind: 'waste', index: 0 };

function klondikeRules(options: PlayOptions): Rules<KlondikeState> {
  return {
    id: 'klondike',
    piles: () => [STOCK, WASTE, ...refs('foundation', klondike.FOUNDATIONS), ...refs('tableau', klondike.TABLEAU_COLUMNS)],
    pileOf: klondike.pileOf,
    canPickUp: klondike.canPickUp,
    move: (state, from, index, to) => klondike.move(state, from, index, to, options),
    tap: (state, ref, index) => klondike.tap(state, ref, index, options),
    settle: klondike.settle,
    isWon: klondike.isWon,
  };
}

const spiderRules: Rules<SpiderState> = {
  id: 'spider',
  piles: (state) => [STOCK, ...refs('done', spider.RUNS_TO_WIN), ...refs('tableau', state.columns)],
  pileOf: spider.pileOf,
  canPickUp: spider.canPickUp,
  move: spider.move,
  tap: spider.tap,
  settle: spider.settle,
  isWon: spider.isWon,
  settlePace: { first: 420, between: 450 },
};

const freecellRules: Rules<FreeCellState> = {
  id: 'freecell',
  piles: () => [...refs('cell', freecell.CELLS), ...refs('foundation', freecell.FOUNDATIONS), ...refs('tableau', freecell.TABLEAU_COLUMNS)],
  pileOf: freecell.pileOf,
  canPickUp: freecell.canPickUp,
  move: freecell.move,
  tap: freecell.tap,
  settle: freecell.settle,
  isWon: freecell.isWon,
};

function yukonRules(options: PlayOptions): Rules<YukonState> {
  return {
    id: 'yukon',
    piles: () => [...refs('foundation', yukon.FOUNDATIONS), ...refs('tableau', yukon.TABLEAU_COLUMNS)],
    pileOf: yukon.pileOf,
    canPickUp: yukon.canPickUp,
    move: (state, from, index, to) => yukon.move(state, from, index, to, options),
    tap: (state, ref, index) => yukon.tap(state, ref, index, options),
    settle: yukon.settle,
    isWon: yukon.isWon,
  };
}

const pyramidRules: Rules<PyramidState> = {
  id: 'pyramid',
  piles: () => [STOCK, WASTE, { kind: 'done', index: 0 }, ...refs('tableau', pyramid.POSITIONS)],
  pileOf: pyramid.pileOf,
  canPickUp: pyramid.canPickUp,
  move: pyramid.move,
  tap: pyramid.tap,
  settle: pyramid.settle,
  isWon: pyramid.isWon,
  selectToPair: true,
};

const tripeaksRules: Rules<TriPeaksState> = {
  id: 'tripeaks',
  piles: () => [STOCK, WASTE, ...refs('tableau', tripeaks.POSITIONS)],
  pileOf: tripeaks.pileOf,
  canPickUp: tripeaks.canPickUp,
  move: tripeaks.move,
  tap: tripeaks.tap,
  settle: tripeaks.settle,
  isWon: tripeaks.isWon,
};

const golfRules: Rules<GolfState> = {
  id: 'golf',
  piles: () => [STOCK, WASTE, ...refs('tableau', golf.TABLEAU_COLUMNS)],
  pileOf: golf.pileOf,
  canPickUp: golf.canPickUp,
  move: golf.move,
  tap: golf.tap,
  settle: golf.settle,
  isWon: golf.isWon,
};

const mazeRules: Rules<MazeState> = {
  id: 'maze',
  piles: () => refs('tableau', maze.CELLS),
  pileOf: maze.pileOf,
  canPickUp: maze.canPickUp,
  move: maze.move,
  tap: maze.tap,
  settle: maze.settle,
  isWon: maze.isWon,
};

const mahjongRules: Rules<MahjongState> = {
  id: 'mahjong',
  piles: () => [{ kind: 'done', index: 0 }, ...refs('tableau', mahjong.TILES)],
  pileOf: mahjong.pileOf,
  canPickUp: mahjong.canPickUp,
  move: mahjong.move,
  tap: mahjong.tap,
  settle: mahjong.settle,
  isWon: mahjong.isWon,
  selectToPair: true,
  stuck: (state) => !mahjong.isWon(state) && !mahjong.hasMoves(state),
  shuffle: mahjong.shuffleRemaining,
};

/**
 * Games with no cards draw themselves and take their moves through their own views (see
 * src/ui/views.ts). Only winning, automatic steps and the banners go through here.
 */
function viewRules<S extends GameState>(id: S['game'], isWon: (state: S) => boolean, extra: Partial<Rules<S>> = {}): Rules<S> {
  return {
    id,
    piles: () => [],
    pileOf: () => [],
    canPickUp: () => false,
    move: () => null,
    tap: () => null,
    settle: () => null,
    isWon,
    ...extra,
  };
}

const minesRules = viewRules<MinesState>('mines', mines.isWon, { deadEnd: mines.isLost });

const pathsRules = viewRules<PathsState>('paths', paths.isWon, {
  stuck: (state) => !paths.isWon(state) && !paths.hasMoves(state),
  shuffle: paths.shuffleRemaining,
});

/** Two cards that don't match stay up long enough to be remembered, then turn back over. */
const pairsRules = viewRules<PairsState>('pairs', pairs.isWon, {
  settle: pairs.settle,
  settlePace: { first: 900, between: 0 },
  settleSound: 'flip',
});

const sudokuRules = viewRules<SudokuState>('sudoku', sudoku.isWon);

const nonogramRules = viewRules<NonogramState>('nonogram', nonogram.isWon);

const pegRules = viewRules<PegState>('peg', peg.isWon, {
  deadEnd: (state) => !peg.isWon(state) && !peg.hasMoves(state),
});

const wordSearchRules = viewRules<WordSearchState>('wordsearch', wordsearch.isWon);

/** Hay Bales has no winning: it goes on until the loft is full, and the view shows the score. */
const balesRules = viewRules<BalesState>('bales', () => false);

const tractorRules = viewRules<TractorState>('tractor', tractor.isWon);

/** Sheepdog, like Hay Bales, goes on until the dog runs into something. */
const sheepdogRules = viewRules<SheepdogState>('sheepdog', () => false);

/** Corn Maze is won when the last corn is pecked; a catch is not an undoable move, the view carries on from it. */
const cornRules = viewRules<CornState>('corn', corn.isWon);

const jigsawRules = viewRules<JigsawState>('jigsaw', jigsaw.isWon);
const spotRules = viewRules<SpotState>('spot', spot.isWon);

/**
 * The board games against the computer: the computer's replies are automatic steps, so each one
 * shows in turn and Undo takes back her move together with the reply. A loss or a draw shows the
 * banner beside Undo; a win shows the win screen.
 */
const COMPUTER_PACE = { first: 700, between: 500 };

const fourRowRules = viewRules<FourRowState>('fourrow', fourrow.isWon, {
  settle: fourrow.settle,
  settlePace: COMPUTER_PACE,
  deadEnd: fourrow.deadEnd,
});

const reversiRules = viewRules<ReversiState>('reversi', reversi.isWon, {
  settle: reversi.settle,
  settlePace: COMPUTER_PACE,
  deadEnd: reversi.deadEnd,
});

const dotsRules = viewRules<DotsState>('dots', dots.isWon, {
  settle: dots.settle,
  settlePace: COMPUTER_PACE,
  deadEnd: dots.deadEnd,
});

const morrisRules = viewRules<MorrisState>('morris', morris.isWon, {
  settle: morris.settle,
  settlePace: COMPUTER_PACE,
  deadEnd: morris.deadEnd,
});

/**
 * Backgammon: her roll and each checker she moves are her moves; once her dice are used up (or can't be
 * used), the computer's roll and each checker it moves are the automatic steps. A little slower than the
 * other board games, so she can read "No move with 6 and 5" and follow each checker the computer moves.
 */
const backgammonRules = viewRules<BackgammonState>('backgammon', backgammon.isWon, {
  settle: backgammon.settle,
  settlePace: { first: 1000, between: 550 },
  deadEnd: backgammon.deadEnd,
});

const noughtsRules = viewRules<NoughtsState>('noughts', noughts.isWon, {
  settle: noughts.settle,
  settlePace: COMPUTER_PACE,
  deadEnd: noughts.deadEnd,
});

/**
 * Dominoes: each tile she plays or draws is her move; her pass when she can't go, and the computer's
 * drawing and its tile, are the automatic steps, a little apart so she can read "The computer drew 2 tiles".
 */
const dominoesRules = viewRules<DominoesState>('dominoes', dominoes.isWon, {
  settle: dominoes.settle,
  settlePace: { first: 700, between: 650 },
  deadEnd: dominoes.deadEnd,
});

/**
 * Veg Patch: a swap that makes a line is the move; the clearing, falling and any further lines are
 * the automatic steps that follow, each shown in turn, and Undo takes back the lot.
 */
const vegRules = viewRules<VegState>('veg', veg.isWon, {
  settle: veg.settle,
  settlePace: { first: 230, between: 300 },
  settleSound: veg.stepSound,
  deadEnd: veg.deadEnd,
});

/** True when a board game against the computer ended in a draw (the banner says so). */
export function isDraw(state: GameState): boolean {
  switch (state.game) {
    case 'fourrow':
      return fourrow.isDraw(state);
    case 'reversi':
      return reversi.isDraw(state);
    case 'dots':
      return dots.isDraw(state);
    case 'morris':
      return morris.isDraw(state);
    case 'noughts':
      return noughts.isDraw(state);
    case 'dominoes':
      return dominoes.isDraw(state);
    default:
      return false;
  }
}

export function rulesFor(state: GameState, options: PlayOptions = DEFAULT_PLAY): Rules<GameState> {
  let rules: unknown;
  switch (state.game) {
    case 'klondike':
      rules = klondikeRules(options);
      break;
    case 'spider':
      rules = spiderRules;
      break;
    case 'freecell':
      rules = freecellRules;
      break;
    case 'yukon':
      rules = yukonRules(options);
      break;
    case 'pyramid':
      rules = pyramidRules;
      break;
    case 'tripeaks':
      rules = tripeaksRules;
      break;
    case 'golf':
      rules = golfRules;
      break;
    case 'maze':
      rules = mazeRules;
      break;
    case 'mahjong':
      rules = mahjongRules;
      break;
    case 'mines':
      rules = minesRules;
      break;
    case 'paths':
      rules = pathsRules;
      break;
    case 'pairs':
      rules = pairsRules;
      break;
    case 'sudoku':
      rules = sudokuRules;
      break;
    case 'nonogram':
      rules = nonogramRules;
      break;
    case 'peg':
      rules = pegRules;
      break;
    case 'wordsearch':
      rules = wordSearchRules;
      break;
    case 'bales':
      rules = balesRules;
      break;
    case 'tractor':
      rules = tractorRules;
      break;
    case 'sheepdog':
      rules = sheepdogRules;
      break;
    case 'corn':
      rules = cornRules;
      break;
    case 'jigsaw':
      rules = jigsawRules;
      break;
    case 'spot':
      rules = spotRules;
      break;
    case 'fourrow':
      rules = fourRowRules;
      break;
    case 'reversi':
      rules = reversiRules;
      break;
    case 'dots':
      rules = dotsRules;
      break;
    case 'morris':
      rules = morrisRules;
      break;
    case 'backgammon':
      rules = backgammonRules;
      break;
    case 'noughts':
      rules = noughtsRules;
      break;
    case 'dominoes':
      rules = dominoesRules;
      break;
    case 'veg':
      rules = vegRules;
      break;
  }
  return rules as Rules<GameState>;
}

/** Finds which pile a card is in, and where. */
export function locate(state: GameState, cardId: number): { ref: PileRef; index: number } | null {
  const rules = rulesFor(state);
  for (const ref of rules.piles(state)) {
    const index = rules.pileOf(state, ref).findIndex((card) => card.id === cardId);
    if (index >= 0) {
      return { ref, index };
    }
  }
  return null;
}
