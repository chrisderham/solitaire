import { describe, expect, it } from 'vitest';
import { shuffledDeck, standardCard, type Card, type PileRef, type Suit } from './cards';
import { CELLS, GAPS, allCards, canPickUp, fits, follows, isWon, move, newMaze, pileOf, settle, tap, type MazeState } from './maze';

const SUIT_INDEX: Record<Suit, number> = { S: 0, H: 1, D: 2, C: 3 };

/** A card by rank and suit, face up. */
function c(rank: number, suit: Suit): Card {
  return standardCard(SUIT_INDEX[suit] * 13 + rank - 1, true);
}

/** A hand-made position: every cell empty unless the layout names a card for it. */
function build(layout: Record<number, Card> = {}): MazeState {
  const cells: (Card | null)[] = Array.from({ length: CELLS }, (_, i) => layout[i] ?? null);
  return { game: 'maze', seed: 1, cells };
}

const T = (index: number): PileRef => ({ kind: 'tableau', index });

function ids(cards: readonly (Card | null)[]): (number | null)[] {
  return cards.map((card) => (card ? card.id : null));
}

describe('newMaze', () => {
  const state = newMaze(123);

  it('lays out 54 cells holding 48 distinct cards and 6 spaces', () => {
    expect(state.cells).toHaveLength(54);
    expect(state.cells.filter((cell) => cell === null)).toHaveLength(GAPS);
    const cards = allCards(state);
    expect(cards).toHaveLength(48);
    expect(new Set(cards.map((card) => card.id)).size).toBe(48);
  });

  it('has no Kings and every other card exactly once', () => {
    const cards = allCards(state);
    expect(cards.some((card) => card.rank === 13)).toBe(false);
    for (let id = 0; id < 52; id++) {
      const isKing = id % 13 === 12;
      expect(cards.some((card) => card.id === id), `id ${id}`).toBe(!isKing);
    }
  });

  it('deals every card face up with its standard id', () => {
    for (const card of allCards(state)) {
      expect(card.up).toBe(true);
      expect(card).toEqual(standardCard(card.id, true));
    }
  });

  it('gives the same deal for the same seed and a different one for another seed', () => {
    expect(newMaze(123)).toEqual(state);
    expect(ids(newMaze(124).cells)).not.toEqual(ids(state.cells));
  });

  it('records game and seed', () => {
    expect(state.game).toBe('maze');
    expect(state.seed).toBe(123);
  });

  it('deals row by row with the first two rows a card short, then takes the Kings out', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const deck = shuffledDeck(seed);
      const dealt = newMaze(seed);
      expect(dealt.cells[8], `seed ${seed}`).toBeNull();
      expect(dealt.cells[17], `seed ${seed}`).toBeNull();
      let next = 0;
      for (let i = 0; i < CELLS; i++) {
        if (i === 8 || i === 17) {
          continue;
        }
        const card = deck[next];
        next++;
        if (card.rank === 13) {
          expect(dealt.cells[i], `seed ${seed} cell ${i}`).toBeNull();
        } else {
          expect(dealt.cells[i]?.id, `seed ${seed} cell ${i}`).toBe(card.id);
        }
      }
    }
  });

  it('puts the four Kings\' spaces in different places for different seeds', () => {
    const places = new Set<string>();
    for (let seed = 1; seed <= 10; seed++) {
      places.add(
        newMaze(seed)
          .cells.map((cell, i) => (cell === null ? i : -1))
          .filter((i) => i >= 0)
          .join(','),
      );
    }
    expect(places.size).toBeGreaterThan(5);
  });
});

describe('follows', () => {
  it('lets the next rank of the same suit follow', () => {
    expect(follows(c(5, 'S'), c(6, 'S'))).toBe(true);
    expect(follows(c(1, 'H'), c(2, 'H'))).toBe(true);
    expect(follows(c(11, 'C'), c(12, 'C'))).toBe(true);
  });

  it('rejects another suit, the same rank, the rank below and a gap of two', () => {
    expect(follows(c(5, 'S'), c(6, 'H'))).toBe(false);
    expect(follows(c(5, 'S'), c(5, 'S'))).toBe(false);
    expect(follows(c(6, 'S'), c(5, 'S'))).toBe(false);
    expect(follows(c(5, 'S'), c(7, 'S'))).toBe(false);
  });

  it('lets any Ace follow a Queen, whatever the suits', () => {
    expect(follows(c(12, 'S'), c(1, 'S'))).toBe(true);
    expect(follows(c(12, 'S'), c(1, 'H'))).toBe(true);
    expect(follows(c(12, 'D'), c(1, 'C'))).toBe(true);
  });

  it('does not let a Queen be followed by a 2, or a Jack by an Ace', () => {
    expect(follows(c(12, 'S'), c(2, 'S'))).toBe(false);
    expect(follows(c(12, 'S'), c(2, 'H'))).toBe(false);
    expect(follows(c(11, 'S'), c(1, 'S'))).toBe(false);
    expect(follows(c(11, 'S'), c(1, 'H'))).toBe(false);
  });

  it('does not let an Ace precede a Queen', () => {
    expect(follows(c(1, 'S'), c(12, 'S'))).toBe(false);
  });
});

describe('fits', () => {
  it('fits after the card it follows', () => {
    const s = build({ 9: c(5, 'S') });
    expect(fits(s, c(6, 'S'), 10)).toBe(true);
    expect(fits(s, c(6, 'H'), 10)).toBe(false);
    expect(fits(s, c(7, 'S'), 10)).toBe(false);
  });

  it('fits before the card that follows it', () => {
    const s = build({ 11: c(7, 'S') });
    expect(fits(s, c(6, 'S'), 10)).toBe(true);
    expect(fits(s, c(8, 'S'), 10)).toBe(false);
  });

  it('wraps at the start: a space in cell 0 has cell 53 as its left neighbour', () => {
    const s = build({ 53: c(5, 'S') });
    expect(fits(s, c(6, 'S'), 0)).toBe(true);
    expect(fits(s, c(4, 'S'), 0)).toBe(false);
  });

  it('wraps at the end: a space in cell 53 has cell 0 as its right neighbour', () => {
    const s = build({ 0: c(7, 'S') });
    expect(fits(s, c(6, 'S'), 53)).toBe(true);
    expect(fits(s, c(8, 'S'), 53)).toBe(false);
  });

  it('does not use cell 1 as the right neighbour of cell 53, or cell 52 as the left of cell 0', () => {
    expect(fits(build({ 1: c(7, 'S') }), c(6, 'S'), 53)).toBe(false);
    expect(fits(build({ 52: c(5, 'S') }), c(6, 'S'), 0)).toBe(false);
  });

  it('does not skip over a space: a space whose left neighbour is another space only looks right', () => {
    const s = build({ 18: c(5, 'S'), 22: c(9, 'S') });
    // Cells 19, 20 and 21 are all empty. Cell 20 has spaces on both sides.
    expect(fits(s, c(6, 'S'), 19)).toBe(true);
    expect(fits(s, c(6, 'S'), 20)).toBe(false);
    expect(fits(s, c(8, 'S'), 21)).toBe(true);
    expect(fits(s, c(6, 'S'), 21)).toBe(false);
  });

  it('lets an Ace go after a Queen and before a 2 of its own suit', () => {
    expect(fits(build({ 9: c(12, 'D') }), c(1, 'C'), 10)).toBe(true);
    expect(fits(build({ 11: c(2, 'H') }), c(1, 'H'), 10)).toBe(true);
    expect(fits(build({ 11: c(2, 'H') }), c(1, 'S'), 10)).toBe(false);
  });

  it('fills a space just before an Ace only from its left: nothing comes before an Ace', () => {
    expect(fits(build({ 11: c(1, 'D') }), c(12, 'S'), 10)).toBe(false);
    expect(fits(build({ 11: c(1, 'D') }), c(12, 'D'), 10)).toBe(false);
    expect(fits(build({ 9: c(11, 'S'), 11: c(1, 'D') }), c(12, 'S'), 10)).toBe(true);
    expect(fits(build({ 9: c(4, 'H'), 11: c(1, 'D') }), c(5, 'H'), 10)).toBe(true);
  });

  it('lets any Ace go in the top left, whatever is next to it', () => {
    expect(fits(build(), c(1, 'S'), 0)).toBe(true);
    expect(fits(build({ 53: c(5, 'H'), 1: c(9, 'C') }), c(1, 'D'), 0)).toBe(true);
    expect(fits(build({ 53: c(5, 'H') }), c(6, 'H'), 0)).toBe(true);
    expect(fits(build({ 53: c(5, 'H') }), c(7, 'H'), 0)).toBe(false);
    expect(fits(build(), c(2, 'S'), 0)).toBe(false);
  });

  it('only lets an Ace into the top left, not into other spaces with nothing to fit', () => {
    expect(fits(build(), c(1, 'S'), 1)).toBe(false);
    expect(fits(build(), c(1, 'S'), 9)).toBe(false);
    expect(fits(build(), c(1, 'S'), 53)).toBe(false);
  });

  it('never fits into an occupied cell', () => {
    const s = build({ 9: c(5, 'S'), 10: c(9, 'H') });
    expect(fits(s, c(6, 'S'), 10)).toBe(false);
  });

  it('rejects cells outside the line', () => {
    const s = build({ 9: c(5, 'S') });
    expect(fits(s, c(6, 'S'), -1)).toBe(false);
    expect(fits(s, c(6, 'S'), 54)).toBe(false);
  });
});

describe('pileOf and canPickUp', () => {
  const s = build({ 3: c(5, 'S') });

  it('returns the card in a cell, or nothing for a space', () => {
    expect(ids(pileOf(s, T(3)))).toEqual([c(5, 'S').id]);
    expect(pileOf(s, T(4))).toEqual([]);
    expect(pileOf(s, T(99))).toEqual([]);
    expect(pileOf(s, { kind: 'stock', index: 0 })).toEqual([]);
  });

  it('lets a card be picked up, but not a space', () => {
    expect(canPickUp(s, T(3), 0)).toBe(true);
    expect(canPickUp(s, T(3), 1)).toBe(false);
    expect(canPickUp(s, T(3), -1)).toBe(false);
    expect(canPickUp(s, T(4), 0)).toBe(false);
    expect(canPickUp(s, { kind: 'waste', index: 0 }, 0)).toBe(false);
  });
});

describe('move', () => {
  it('moves a card into a space where it fits and leaves its old cell empty', () => {
    const s = build({ 9: c(5, 'S'), 30: c(6, 'S') });
    const next = move(s, T(30), 0, T(10))!;
    expect(next.cells[10]).toEqual(c(6, 'S'));
    expect(next.cells[30]).toBeNull();
    expect(next.cells[9]).toEqual(c(5, 'S'));
  });

  it('moves any card anywhere in the layout, including from the other end of the line', () => {
    const s = build({ 9: c(5, 'S'), 53: c(6, 'S') });
    expect(move(s, T(53), 0, T(10))).not.toBeNull();
  });

  it('can use the cell a card has just left: a card next to a space slides into the one beyond', () => {
    // 5S, 6S, space: 6S cannot go beside 5S twice, but the 7S two cells away can step in.
    const s = build({ 9: c(5, 'S'), 10: c(6, 'S'), 12: c(7, 'S') });
    const next = move(s, T(12), 0, T(11))!;
    expect(next.cells[11]).toEqual(c(7, 'S'));
    expect(next.cells[12]).toBeNull();
  });

  it('refuses an occupied target', () => {
    const s = build({ 9: c(5, 'S'), 10: c(9, 'H'), 30: c(6, 'S') });
    expect(move(s, T(30), 0, T(10))).toBeNull();
  });

  it('refuses a space where the card does not fit', () => {
    const s = build({ 9: c(5, 'S'), 30: c(7, 'S') });
    expect(move(s, T(30), 0, T(10))).toBeNull();
  });

  it('refuses a move from a space or a bad index', () => {
    const s = build({ 9: c(5, 'S'), 30: c(6, 'S') });
    expect(move(s, T(31), 0, T(10))).toBeNull();
    expect(move(s, T(30), 1, T(10))).toBeNull();
  });

  it('refuses other kinds of target', () => {
    const s = build({ 9: c(5, 'S'), 30: c(6, 'S') });
    expect(move(s, T(30), 0, { kind: 'waste', index: 0 })).toBeNull();
    expect(move(s, T(30), 0, { kind: 'foundation', index: 10 })).toBeNull();
  });

  it('judges the fit on the position before the move', () => {
    // 6S sits right after the space; it must not count as its own right neighbour.
    const s = build({ 11: c(6, 'S') });
    expect(move(s, T(11), 0, T(10))).toBeNull();
    const t = build({ 9: c(6, 'S') });
    expect(move(t, T(9), 0, T(10))).toBeNull();
  });

  it('does not change the original state', () => {
    const s = build({ 9: c(5, 'S'), 30: c(6, 'S') });
    const snapshot = JSON.stringify(s);
    move(s, T(30), 0, T(10));
    expect(JSON.stringify(s)).toBe(snapshot);
  });

  it('keeps every card exactly once and six spaces on a real deal', () => {
    let s = newMaze(5);
    let moves = 0;
    for (let round = 0; round < 6; round++) {
      for (let i = 0; i < CELLS; i++) {
        if (s.cells[i] !== null) {
          const next = tap(s, T(i), 0);
          if (next) {
            s = next;
            moves++;
          }
        }
      }
    }
    expect(moves).toBeGreaterThan(0);
    expect(allCards(s)).toHaveLength(48);
    expect(new Set(allCards(s).map((card) => card.id)).size).toBe(48);
    expect(s.cells.filter((cell) => cell === null)).toHaveLength(GAPS);
  });
});

describe('tap on a card', () => {
  it('prefers a space that fits on both sides over one that fits on one', () => {
    // Ace of Hearts at 30. Gap 42 follows a Queen; gap 10 sits between a Queen and the 2 of Hearts.
    const s = build({ 30: c(1, 'H'), 41: c(12, 'S'), 9: c(12, 'C'), 11: c(2, 'H') });
    const next = tap(s, T(30), 0)!;
    expect(next.cells[10]).toEqual(c(1, 'H'));
    expect(next.cells[30]).toBeNull();
    expect(next.cells[42]).toBeNull();
  });

  it('breaks a tie by the smaller forward distance', () => {
    // Both gaps 35 and 42 fit once. From cell 30, 35 is 5 along and 42 is 12 along.
    const s = build({ 30: c(1, 'H'), 34: c(12, 'D'), 41: c(12, 'S') });
    const next = tap(s, T(30), 0)!;
    expect(next.cells[35]).toEqual(c(1, 'H'));
    expect(next.cells[42]).toBeNull();
  });

  it('measures the distance forwards round the end of the line', () => {
    // From cell 50: gap 5 is 9 cells forward; gap 45 is 49 cells forward (4 behind).
    // A card in the top left, so that space doesn't take the Ace.
    const s = build({ 0: c(9, 'C'), 50: c(1, 'H'), 4: c(12, 'D'), 44: c(12, 'S') });
    const next = tap(s, T(50), 0)!;
    expect(next.cells[5]).toEqual(c(1, 'H'));
    expect(next.cells[45]).toBeNull();
  });

  it('sends an Ace to the top left when that is the only space it fits', () => {
    const s0 = build({ 1: c(7, 'S'), 20: c(1, 'H'), 53: c(4, 'C') });
    const next = tap(s0, T(20), 0)!;
    expect(next.cells[0]).toEqual(c(1, 'H'));
    expect(next.cells[20]).toBeNull();
  });

  it('returns null when the card fits nowhere', () => {
    const s = build({ 30: c(6, 'S'), 9: c(9, 'H'), 20: c(2, 'D') });
    expect(tap(s, T(30), 0)).toBeNull();
  });

  it('moves a card to the space beside the card it follows', () => {
    const s = build({ 9: c(5, 'S'), 30: c(6, 'S') });
    const next = tap(s, T(30), 0)!;
    expect(next.cells[10]).toEqual(c(6, 'S'));
    expect(next.cells[30]).toBeNull();
  });

  it('does not change the original state', () => {
    const s = build({ 9: c(5, 'S'), 30: c(6, 'S') });
    const snapshot = JSON.stringify(s);
    tap(s, T(30), 0);
    expect(JSON.stringify(s)).toBe(snapshot);
  });

  it('returns null for cells outside the line and for other kinds of pile', () => {
    const s = build({ 9: c(5, 'S') });
    expect(tap(s, T(99), 0)).toBeNull();
    expect(tap(s, { kind: 'stock', index: 0 }, 0)).toBeNull();
  });
});

describe('tap on a space', () => {
  it('does nothing: finding the card that belongs there is the game', () => {
    const s = build({ 9: c(5, 'S'), 11: c(7, 'S'), 40: c(6, 'S') });
    expect(tap(s, T(10), 0)).toBeNull();
    expect(tap(build({ 53: c(5, 'S'), 20: c(6, 'S') }), T(0), 0)).toBeNull();
  });
});

describe('settle and isWon', () => {
  const ORDER: Suit[] = ['S', 'H', 'D', 'C'];

  /** The 48 cards as four runs, suits in the given order. */
  function runs(order: readonly Suit[]): Card[] {
    const cards: Card[] = [];
    for (const suit of order) {
      for (let rank = 1; rank <= 12; rank++) {
        cards.push(c(rank, suit));
      }
    }
    return cards;
  }

  /** Lays a sequence into the line, starting `shift` cards in, with spaces at the given cells. */
  function lay(sequence: readonly Card[], shift: number, gaps: readonly number[]): MazeState {
    const rotated = [...sequence.slice(shift), ...sequence.slice(0, shift)];
    const cells: (Card | null)[] = [];
    let next = 0;
    for (let i = 0; i < CELLS; i++) {
      if (gaps.includes(i)) {
        cells.push(null);
      } else {
        cells.push(rotated[next]);
        next++;
      }
    }
    return { game: 'maze', seed: 1, cells };
  }

  const GAP_CELLS = [0, 7, 8, 30, 41, 53];

  it('settle never does anything', () => {
    expect(settle(newMaze(1))).toBeNull();
    expect(settle(build())).toBeNull();
  });

  it('is not won at the start', () => {
    expect(isWon(newMaze(1))).toBe(false);
  });

  it('is won by a solved layout with the spaces scattered', () => {
    expect(isWon(lay(runs(ORDER), 0, GAP_CELLS))).toBe(true);
  });

  it('is won when the runs start in the middle of the line and the suits come in any order', () => {
    expect(isWon(lay(runs(ORDER), 17, GAP_CELLS))).toBe(true);
    expect(isWon(lay(runs(['D', 'S', 'C', 'H']), 29, [3, 4, 5, 6, 7, 8]))).toBe(true);
    expect(isWon(lay(runs(ORDER), 5, [10, 11, 12, 13, 14, 15]))).toBe(true);
  });

  it('is won with a run split across the end of the line', () => {
    const state = lay(runs(ORDER), 40, [20, 21, 22, 23, 24, 25]);
    expect(state.cells[0]).not.toBeNull();
    expect(isWon(state)).toBe(true);
  });

  it('is not won after two cards swap places', () => {
    const solved = lay(runs(ORDER), 17, GAP_CELLS);
    const cells = [...solved.cells];
    const a = 3;
    const b = 20;
    [cells[a], cells[b]] = [cells[b], cells[a]];
    expect(isWon({ ...solved, cells })).toBe(false);
  });

  it('is not won when a run is out of order even though each suit is together', () => {
    const sequence = runs(ORDER);
    [sequence[4], sequence[5]] = [sequence[5], sequence[4]];
    expect(isWon(lay(sequence, 0, GAP_CELLS))).toBe(false);
  });

  it('is won by playing the last card home', () => {
    const solved = lay(runs(ORDER), 17, GAP_CELLS);
    // Take 6 of Diamonds out and put it in a space far away; tapping it sends it back home.
    const at = solved.cells.findIndex((cell) => cell !== null && cell.suit === 'D' && cell.rank === 6);
    const gapAt = solved.cells.findIndex((cell) => cell === null);
    const cells = [...solved.cells];
    cells[gapAt] = cells[at];
    cells[at] = null;
    const scrambled = { ...solved, cells };
    expect(isWon(scrambled)).toBe(false);
    const fixed = tap(scrambled, T(gapAt), 0);
    expect(fixed).not.toBeNull();
    expect(isWon(fixed!)).toBe(true);
  });
});
