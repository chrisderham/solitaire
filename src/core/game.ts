// One interface over every game, so the screen code never needs to know which rules are in play.

import { DEFAULT_PLAY, type Pile, type PileRef, type PlayOptions } from './cards';
import * as freecell from './freecell';
import * as golf from './golf';
import * as klondike from './klondike';
import * as mahjong from './mahjong';
import * as mines from './mines';
import * as pyramid from './pyramid';
import * as spider from './spider';
import * as tripeaks from './tripeaks';
import * as yukon from './yukon';
import type { FreeCellState } from './freecell';
import type { GolfState } from './golf';
import type { KlondikeState } from './klondike';
import type { MahjongState } from './mahjong';
import type { MinesState } from './mines';
import type { PyramidState } from './pyramid';
import type { SpiderState } from './spider';
import type { TriPeaksState } from './tripeaks';
import type { YukonState } from './yukon';

/** In the order they are listed in the game picker. */
export const GAME_IDS = ['klondike', 'spider', 'freecell', 'pyramid', 'tripeaks', 'golf', 'yukon', 'mahjong', 'mines'] as const;
export type GameId = (typeof GAME_IDS)[number];
export type GameState =
  | KlondikeState
  | SpiderState
  | FreeCellState
  | PyramidState
  | TriPeaksState
  | GolfState
  | YukonState
  | MahjongState
  | MinesState;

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
 * Mole Hunt has no cards: its squares are drawn and tapped by its own view (src/ui/mines-view.ts),
 * which sends moves straight to src/core/mines.ts. Only winning goes through here.
 */
const minesRules: Rules<MinesState> = {
  id: 'mines',
  piles: () => [],
  pileOf: () => [],
  canPickUp: () => false,
  move: () => null,
  tap: () => null,
  settle: () => null,
  isWon: mines.isWon,
};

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
    case 'mahjong':
      rules = mahjongRules;
      break;
    case 'mines':
      rules = minesRules;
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
