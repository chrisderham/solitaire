// Suit symbols drawn as SVG, so they look the same on every device (no emoji fonts).

import type { Suit } from '../core/cards';

const SHAPES: Record<Suit, string> = {
  S: '<path d="M50 4C50 4 8 38 8 62c0 16 13 26 27 24 6-1 10-4 12-8-1 9-5 15-13 20h32c-8-5-12-11-13-20 2 4 6 7 12 8 14 2 27-8 27-24C92 38 50 4 50 4z"/>',
  H: '<path d="M50 94S5 62 5 33C5 17 17 5 32 5c9 0 15 5 18 12 3-7 9-12 18-12 15 0 27 12 27 28 0 29-45 61-45 61z"/>',
  D: '<path d="M50 3 89 50 50 97 11 50z"/>',
  C:
    '<circle cx="50" cy="28" r="21"/><circle cx="27" cy="59" r="21"/><circle cx="73" cy="59" r="21"/>' +
    '<circle cx="50" cy="52" r="12"/><path d="M45 55C45 76 40 88 31 97h38c-9-9-14-21-14-42z"/>',
};

/** One hidden <svg> with a <symbol> per suit, referenced by every card. */
export function suitSymbolsSvg(): string {
  const symbols = (Object.keys(SHAPES) as Suit[])
    .map((suit) => `<symbol id="suit-${suit}" viewBox="0 0 100 100">${SHAPES[suit]}</symbol>`)
    .join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="0" height="0" style="position:absolute" aria-hidden="true">${symbols}</svg>`;
}

export function suitIcon(suit: Suit, className: string): string {
  return `<svg class="${className}" viewBox="0 0 100 100" aria-hidden="true"><use href="#suit-${suit}"/></svg>`;
}

export const SUIT_NAMES: Record<Suit, string> = {
  S: 'spades',
  H: 'hearts',
  D: 'diamonds',
  C: 'clubs',
};
