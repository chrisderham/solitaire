// One interface over both games, so the screen code never needs to know which rules are in play.

import type { Pile, PileRef } from './cards';
import * as klondike from './klondike';
import * as spider from './spider';
import type { KlondikeState } from './klondike';
import type { SpiderState } from './spider';

export type GameId = 'klondike' | 'spider';
export type GameState = KlondikeState | SpiderState;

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
}

function refs(kind: PileRef['kind'], count: number): PileRef[] {
  return Array.from({ length: count }, (_, index) => ({ kind, index }));
}

export const klondikeRules: Rules<KlondikeState> = {
  id: 'klondike',
  piles: () => [
    { kind: 'stock', index: 0 },
    { kind: 'waste', index: 0 },
    ...refs('foundation', klondike.FOUNDATIONS),
    ...refs('tableau', klondike.TABLEAU_COLUMNS),
  ],
  pileOf: klondike.pileOf,
  canPickUp: klondike.canPickUp,
  move: klondike.move,
  tap: klondike.tap,
  settle: klondike.settle,
  isWon: klondike.isWon,
};

export const spiderRules: Rules<SpiderState> = {
  id: 'spider',
  piles: (state) => [
    { kind: 'stock', index: 0 },
    ...refs('done', spider.RUNS_TO_WIN),
    ...refs('tableau', state.columns),
  ],
  pileOf: spider.pileOf,
  canPickUp: spider.canPickUp,
  move: spider.move,
  tap: spider.tap,
  settle: spider.settle,
  isWon: spider.isWon,
};

export function rulesFor(state: GameState): Rules<GameState> {
  if (state.game === 'klondike') {
    return klondikeRules as unknown as Rules<GameState>;
  }
  return spiderRules as unknown as Rules<GameState>;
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
