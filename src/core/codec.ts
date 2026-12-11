// Compact save format. A card is stored as one number, id * 2 + (face up ? 1 : 0), so a Spider
// position takes about 500 characters and hundreds of undo steps fit easily in localStorage.

import type { Card, Pile } from './cards';
import { klondikeCard, type DrawCount, type KlondikeState } from './klondike';
import { spiderCard, CARDS_IN_SPIDER, type ColumnCount, type SpiderState, type SuitCount } from './spider';
import type { GameState } from './game';

interface EncodedKlondike {
  g: 'k';
  seed: number;
  d: DrawCount;
  s: number[];
  w: number[];
  f: number[][];
  t: number[][];
}

interface EncodedSpider {
  g: 's';
  seed: number;
  n: SuitCount;
  c: ColumnCount;
  s: number[];
  t: number[][];
  x: number[][];
}

export type EncodedState = EncodedKlondike | EncodedSpider;

function packPile(pile: Pile): number[] {
  return pile.map((card) => card.id * 2 + (card.up ? 1 : 0));
}

function unpackPile(codes: unknown, make: (id: number, up: boolean) => Card): Card[] {
  if (!Array.isArray(codes)) {
    throw new Error('Saved pile is not a list');
  }
  return codes.map((code) => {
    if (typeof code !== 'number' || !Number.isInteger(code) || code < 0) {
      throw new Error('Saved card is not valid');
    }
    return make(Math.floor(code / 2), code % 2 === 1);
  });
}

function unpackPiles(list: unknown, count: number, make: (id: number, up: boolean) => Card): Card[][] {
  if (!Array.isArray(list) || list.length !== count) {
    throw new Error('Saved piles have the wrong shape');
  }
  return list.map((codes) => unpackPile(codes, make));
}

/** Throws unless every card id from 0 to total - 1 appears exactly once. */
function checkComplete(cards: Card[], total: number): void {
  if (cards.length !== total) {
    throw new Error('Saved game has the wrong number of cards');
  }
  const seen = new Set<number>();
  for (const card of cards) {
    if (card.id < 0 || card.id >= total || seen.has(card.id)) {
      throw new Error('Saved game has a lost or repeated card');
    }
    seen.add(card.id);
  }
}

export function encodeState(state: GameState): EncodedState {
  if (state.game === 'klondike') {
    return {
      g: 'k',
      seed: state.seed,
      d: state.drawCount,
      s: packPile(state.stock),
      w: packPile(state.waste),
      f: state.foundations.map(packPile),
      t: state.tableau.map(packPile),
    };
  }
  return {
    g: 's',
    seed: state.seed,
    n: state.suits,
    c: state.columns,
    s: packPile(state.stock),
    t: state.tableau.map(packPile),
    x: state.done.map(packPile),
  };
}

/** Rebuilds a game from its saved form. Throws if the save is damaged in any way. */
export function decodeState(data: unknown): GameState {
  if (typeof data !== 'object' || data === null) {
    throw new Error('Saved game is missing');
  }
  const raw = data as Record<string, unknown>;
  const seed = Number(raw.seed) >>> 0;

  if (raw.g === 'k') {
    const drawCount: DrawCount = raw.d === 3 ? 3 : 1;
    const make = (id: number, up: boolean) => klondikeCard(id, up);
    const state: KlondikeState = {
      game: 'klondike',
      seed,
      drawCount,
      stock: unpackPile(raw.s, make),
      waste: unpackPile(raw.w, make),
      foundations: unpackPiles(raw.f, 4, make),
      tableau: unpackPiles(raw.t, 7, make),
    };
    checkComplete([state.stock, state.waste, ...state.foundations, ...state.tableau].flat(), 52);
    return state;
  }

  if (raw.g === 's') {
    let suits: SuitCount = 1;
    if (raw.n === 2 || raw.n === 4) {
      suits = raw.n;
    }
    let columns: ColumnCount = 8;
    if (raw.c === 10) {
      columns = 10;
    }
    const make = (id: number, up: boolean) => spiderCard(id, suits, up);
    if (!Array.isArray(raw.x) || raw.x.length > 8) {
      throw new Error('Saved completed runs are not valid');
    }
    const state: SpiderState = {
      game: 'spider',
      seed,
      suits,
      columns,
      stock: unpackPile(raw.s, make),
      tableau: unpackPiles(raw.t, columns, make),
      done: unpackPiles(raw.x, raw.x.length, make),
    };
    checkComplete([state.stock, ...state.tableau, ...state.done].flat(), CARDS_IN_SPIDER);
    return state;
  }

  throw new Error('Saved game is of an unknown kind');
}
