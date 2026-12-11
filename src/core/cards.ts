// Cards, piles and the seeded shuffle shared by both games. Everything here is pure.

export type Suit = 'S' | 'H' | 'D' | 'C';

/** Fixed suit order. Card ids are laid out in blocks of 13 per suit in this order. */
export const SUITS: readonly Suit[] = ['S', 'H', 'D', 'C'];

export interface Card {
  /** Unique within a game. Rendering keys DOM elements by it. */
  readonly id: number;
  readonly suit: Suit;
  /** 1 = Ace … 11 = Jack, 12 = Queen, 13 = King. */
  readonly rank: number;
  readonly up: boolean;
}

export type Pile = readonly Card[];

/** `cell` is a FreeCell free cell. In Pyramid and TriPeaks each card position is its own `tableau` pile. */
export type PileKind = 'stock' | 'waste' | 'foundation' | 'tableau' | 'done' | 'cell';

/** Names one pile in a game. `index` is 0 for single piles such as the stock. */
export interface PileRef {
  readonly kind: PileKind;
  readonly index: number;
}

export const ACE = 1;
export const KING = 13;
export const CARDS_IN_DECK = 52;

/** Player choices that change what moves are allowed, applied straight away (not saved in the game). */
export interface PlayOptions {
  /** Klondike and Yukon: any card (not only a King) can go into an empty column. */
  readonly anyCardToEmpty: boolean;
}

export const DEFAULT_PLAY: PlayOptions = { anyCardToEmpty: false };

export function isRed(suit: Suit): boolean {
  return suit === 'H' || suit === 'D';
}

export function makeCard(id: number, suit: Suit, rank: number, up = false): Card {
  return { id, suit, rank, up };
}

/** The card with this id in a single 52-card deck: ids 0–12 are spades, 13–25 hearts, and so on. */
export function standardCard(id: number, up = false): Card {
  return makeCard(id, SUITS[Math.floor(id / 13)], (id % 13) + 1, up);
}

/** A full 52-card deck, face down, shuffled by `seed`. */
export function shuffledDeck(seed: number): Card[] {
  const deck: Card[] = [];
  for (let id = 0; id < CARDS_IN_DECK; id++) {
    deck.push(standardCard(id));
  }
  return shuffle(deck, mulberry32(seed));
}

/** One rank apart, with Ace and King counting as next to each other (TriPeaks and Golf). */
export function isNextRank(a: number, b: number): boolean {
  const diff = Math.abs(a - b);
  return diff === 1 || diff === KING - ACE;
}

export function turnUp(card: Card): Card {
  if (card.up) {
    return card;
  }
  return { ...card, up: true };
}

export function turnDown(card: Card): Card {
  if (!card.up) {
    return card;
  }
  return { ...card, up: false };
}

export function top(pile: Pile): Card | undefined {
  return pile[pile.length - 1];
}

/** Returns the pile with its top card turned face up, if it has one. */
export function withTopUp(pile: Pile): Pile {
  const last = top(pile);
  if (!last || last.up) {
    return pile;
  }
  return [...pile.slice(0, -1), turnUp(last)];
}

/** Replaces one element of a readonly array, returning a new array. */
export function replaceAt<T>(items: readonly T[], index: number, value: T): T[] {
  const copy = items.slice();
  copy[index] = value;
  return copy;
}

/** Fast, well-distributed 32-bit PRNG. The same seed always gives the same deal. */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Fisher–Yates shuffle into a new array. */
export function shuffle<T>(items: readonly T[], random: () => number): T[] {
  const out = items.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    const tmp = out[i];
    out[i] = out[j];
    out[j] = tmp;
  }
  return out;
}

export function randomSeed(): number {
  return Math.floor(Math.random() * 4294967296) >>> 0;
}

export function rankLabel(rank: number): string {
  switch (rank) {
    case 1:
      return 'A';
    case 11:
      return 'J';
    case 12:
      return 'Q';
    case 13:
      return 'K';
    default:
      return String(rank);
  }
}

export function sameRef(a: PileRef, b: PileRef): boolean {
  return a.kind === b.kind && a.index === b.index;
}

/**
 * Indexes of `count` piles in the order tap-to-move tries them: starting just after `from`
 * and wrapping round, so tapping the same card again tries the next place along.
 */
export function rotatedOrder(count: number, from: number): number[] {
  const order: number[] = [];
  for (let step = 1; step <= count; step++) {
    order.push((from + step) % count);
  }
  return order;
}
