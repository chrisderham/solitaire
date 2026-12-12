// Pairs, the memory game: cards lie face down, turn two over, a matching pair stays up.
// Pure and immutable; the app keeps the undo history and calls `settle` after a pause.

import { mulberry32, shuffle } from './cards';

export type PairsLevel = 'easy' | 'medium' | 'hard';
export const LEVELS: readonly PairsLevel[] = ['easy', 'medium', 'hard'];

/** How many pairs each level deals. */
export const PAIR_COUNT: Readonly<Record<PairsLevel, number>> = { easy: 8, medium: 12, hard: 18 };

/** The farm pictures (kinds 0 to 17 in src/ui/tiles.ts). */
export const PICTURES = 18;

/** The widths a level may be dealt in: medium runs 6 across sideways and 4 across upright. */
const COLUMNS: Readonly<Record<PairsLevel, readonly number[]>> = {
  easy: [4],
  medium: [6, 4],
  hard: [6],
};

export interface PairsState {
  readonly game: 'pairs';
  readonly seed: number;
  readonly level: PairsLevel;
  /** Cards across; the rows follow from the card count. */
  readonly cols: number;
  /** The picture on each card (kind 0 to 17), one base-36 character per card. */
  readonly cards: string;
  /** One '1' per card whose pair has been found, else '0'. */
  readonly matched: string;
  /** Cards face up but not matched: zero, one, or two that don't match (waiting to turn back). */
  readonly up: readonly number[];
  /** Pairs of cards turned over so far. */
  readonly tries: number;
}

export function newPairs(seed: number, level: PairsLevel = LEVELS[0], upright = false): PairsState {
  const random = mulberry32(seed);
  const count = PAIR_COUNT[level];
  // The seed picks which pictures appear, then where every card goes.
  const kinds = shuffle(Array.from({ length: PICTURES }, (_, kind) => kind), random).slice(0, count);
  const order = shuffle([...kinds, ...kinds], random);
  let cols = COLUMNS[level][0];
  if (level === 'medium' && upright) {
    cols = 4;
  }
  return {
    game: 'pairs',
    seed,
    level,
    cols,
    cards: order.map((kind) => kind.toString(36)).join(''),
    matched: '0'.repeat(count * 2),
    up: [],
    tries: 0,
  };
}

export function cardCount(state: PairsState): number {
  return state.cards.length;
}

export function rowsOf(state: PairsState): number {
  return state.cards.length / state.cols;
}

/** The picture (0 to 17) on a card. */
export function kindAt(state: PairsState, card: number): number {
  return parseInt(state.cards[card], 36);
}

export function isMatched(state: PairsState, card: number): boolean {
  return state.matched[card] === '1';
}

export function isWon(state: PairsState): boolean {
  return !state.matched.includes('0');
}

/**
 * Turns a card face up. A second card makes a try: a match is kept at once, otherwise both stay up
 * until `settle`. Null for a matched card, a card already up, or while two cards are showing.
 */
export function flip(state: PairsState, card: number): PairsState | null {
  if (!Number.isInteger(card) || card < 0 || card >= state.cards.length) {
    return null;
  }
  if (isMatched(state, card) || state.up.includes(card) || state.up.length >= 2) {
    return null;
  }
  if (state.up.length === 0) {
    return { ...state, up: [card] };
  }
  const first = state.up[0];
  if (state.cards[first] === state.cards[card]) {
    const marks = state.matched.split('');
    marks[first] = '1';
    marks[card] = '1';
    return { ...state, matched: marks.join(''), up: [], tries: state.tries + 1 };
  }
  return { ...state, up: [first, card], tries: state.tries + 1 };
}

/** The automatic step: two cards that don't match turn back face down. */
export function settle(state: PairsState): PairsState | null {
  if (state.up.length !== 2) {
    return null;
  }
  return { ...state, up: [] };
}

/** The save, without `g` and `seed` (the codec adds those). */
export function encodePairs(state: PairsState): Record<string, unknown> {
  return {
    v: state.level,
    w: state.cols,
    c: state.cards,
    m: state.matched,
    u: state.up.join(','),
    t: state.tries,
  };
}

/** Rebuilds a game from its save. Throws if anything in it is damaged or doesn't fit together. */
export function decodePairs(raw: Record<string, unknown>, seed: number): PairsState {
  const level = raw.v as PairsLevel;
  if (!LEVELS.includes(level)) {
    throw new Error('Saved Pairs game has an unknown level');
  }
  const cols = raw.w;
  if (typeof cols !== 'number' || !COLUMNS[level].includes(cols)) {
    throw new Error('Saved Pairs game has a bad width');
  }
  const cards = raw.c;
  const matched = raw.m;
  if (typeof cards !== 'string' || typeof matched !== 'string') {
    throw new Error('Saved Pairs game has no cards');
  }
  const total = PAIR_COUNT[level] * 2;
  if (cards.length !== total || matched.length !== total || !/^[01]+$/.test(matched)) {
    throw new Error('Saved Pairs game has the wrong number of cards');
  }

  // Every picture must appear exactly twice, and a pair is found together or not at all.
  const seen = new Map<string, number[]>();
  for (let card = 0; card < total; card++) {
    if (!/^[0-9a-h]$/.test(cards[card])) {
      throw new Error('Saved Pairs game has a bad card');
    }
    const spots = seen.get(cards[card]) ?? [];
    spots.push(card);
    seen.set(cards[card], spots);
  }
  if (seen.size !== PAIR_COUNT[level]) {
    throw new Error('Saved Pairs game has the wrong pictures');
  }
  let found = 0;
  for (const spots of seen.values()) {
    if (spots.length !== 2) {
      throw new Error('Saved Pairs game has an unpaired card');
    }
    if (matched[spots[0]] !== matched[spots[1]]) {
      throw new Error('Saved Pairs game has half a pair found');
    }
    if (matched[spots[0]] === '1') {
      found++;
    }
  }

  const upText = raw.u;
  if (typeof upText !== 'string' || !/^(\d+(,\d+)?)?$/.test(upText)) {
    throw new Error('Saved Pairs game has bad face-up cards');
  }
  let up: number[] = [];
  if (upText !== '') {
    up = upText.split(',').map(Number);
  }
  for (const card of up) {
    if (card >= total || matched[card] === '1') {
      throw new Error('Saved Pairs game has a bad face-up card');
    }
  }
  if (up.length === 2 && (up[0] === up[1] || cards[up[0]] === cards[up[1]])) {
    throw new Error('Saved Pairs game has two face-up cards that contradict');
  }

  const tries = raw.t;
  if (typeof tries !== 'number' || !Number.isInteger(tries) || tries < found || tries > 100000) {
    throw new Error('Saved Pairs game has a bad count of tries');
  }
  return { game: 'pairs', seed, level, cols, cards, matched, up, tries };
}
