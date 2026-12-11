import { describe, expect, it } from 'vitest';
import { decodeState, encodeState } from './codec';
import type { GameState } from './game';
import { draw, newKlondike, tap as tapKlondike, type KlondikeState } from './klondike';
import { deal, newSpider, spiderCard, type ColumnCount, type SpiderState, type SuitCount } from './spider';
import { newFreeCell, tap as tapFreeCell } from './freecell';
import { newGolf, tap as tapGolf } from './golf';
import { dealWithSolution, move as moveMahjong } from './mahjong';
import { newPyramid, tap as tapPyramid } from './pyramid';
import { newTriPeaks, tap as tapTriPeaks } from './tripeaks';
import { newYukon } from './yukon';

/** A mid-game Klondike: a few draws and every tap that happens to be legal. */
function midGameKlondike(): KlondikeState {
  let state = newKlondike(5, 3);
  for (let i = 0; i < 4; i++) {
    state = draw(state)!;
  }
  for (let round = 0; round < 3; round++) {
    for (let col = 0; col < 7; col++) {
      const pile = state.tableau[col];
      if (pile.length > 0) {
        const next = tapKlondike(state, { kind: 'tableau', index: col }, pile.length - 1);
        if (next) {
          state = next;
        }
      }
    }
    const next = tapKlondike(state, { kind: 'waste', index: 0 }, 0);
    if (next) {
      state = next;
    }
  }
  return state;
}

/** A Spider position with one finished King-to-Ace run in `done`, built from a fresh deal. */
function spiderWithDoneRun(suits: SuitCount, columns: ColumnCount): SpiderState {
  const fresh = newSpider(4, suits, columns);
  const doneRun = Array.from({ length: 13 }, (_, i) => spiderCard(12 - i, suits, true));
  return {
    ...fresh,
    stock: fresh.stock.filter((card) => card.id >= 13),
    tableau: fresh.tableau.map((pile) => pile.filter((card) => card.id >= 13)),
    done: [doneRun],
  };
}

function roundTrip(state: GameState): GameState {
  return decodeState(JSON.parse(JSON.stringify(encodeState(state))));
}

interface LooseEncoded {
  g: string;
  s: number[];
  t: number[][];
  [key: string]: unknown;
}

function encoded(state: GameState): LooseEncoded {
  return JSON.parse(JSON.stringify(encodeState(state))) as LooseEncoded;
}

describe('encodeState / decodeState round trips', () => {
  it('round-trips a fresh Klondike', () => {
    const state = newKlondike(99, 1);
    expect(roundTrip(state)).toEqual(state);
  });

  it('round-trips a fresh draw-3 Klondike and keeps the draw count', () => {
    const state = newKlondike(99, 3);
    const back = roundTrip(state) as KlondikeState;
    expect(back).toEqual(state);
    expect(back.drawCount).toBe(3);
  });

  it('round-trips a mid-game Klondike including waste, foundations and face-up flags', () => {
    const state = midGameKlondike();
    expect(state.waste.length + state.stock.length).toBeLessThan(24 + 1);
    expect(roundTrip(state)).toEqual(state);
  });

  it('round-trips a fresh Spider with 1, 2 and 4 suits', () => {
    for (const suits of [1, 2, 4] as const) {
      const state = newSpider(21, suits, 8);
      expect(roundTrip(state)).toEqual(state);
    }
  });

  it('round-trips a dealt 10-column Spider', () => {
    const state = deal(newSpider(21, 2, 10))!;
    expect(roundTrip(state)).toEqual(state);
  });

  it('round-trips Spider games with finished runs in done (2 and 4 suits, 10 columns)', () => {
    for (const suits of [2, 4] as const) {
      const state = spiderWithDoneRun(suits, 10);
      expect(state.done).toHaveLength(1);
      const back = roundTrip(state) as SpiderState;
      expect(back).toEqual(state);
      expect(back.done[0].every((card) => card.up)).toBe(true);
      expect(back.suits).toBe(suits);
      expect(back.columns).toBe(10);
    }
  });

  it('writes a card as id * 2 plus one when face up', () => {
    const state = newKlondike(3, 1);
    const data = encoded(state);
    const lastColumn = state.tableau[6];
    const topCard = lastColumn[lastColumn.length - 1];
    expect(data.t[6][lastColumn.length - 1]).toBe(topCard.id * 2 + 1);
    expect(data.t[6][0]).toBe(lastColumn[0].id * 2);
  });
});

describe('decodeState rejects damaged data', () => {
  it('throws on null and on non-objects', () => {
    expect(() => decodeState(null)).toThrow();
    expect(() => decodeState(undefined)).toThrow();
    expect(() => decodeState('klondike')).toThrow();
    expect(() => decodeState(42)).toThrow();
  });

  it('throws on an unknown kind', () => {
    const data = encoded(newKlondike(1));
    data.g = 'x';
    expect(() => decodeState(data)).toThrow();
    expect(() => decodeState({})).toThrow();
  });

  it('throws when a card is missing', () => {
    const klondike = encoded(newKlondike(1));
    klondike.s.pop();
    expect(() => decodeState(klondike)).toThrow();

    const spider = encoded(newSpider(1, 1, 8));
    spider.s.pop();
    expect(() => decodeState(spider)).toThrow();
  });

  it('throws when a card is duplicated', () => {
    const klondike = encoded(newKlondike(1));
    klondike.s[0] = klondike.s[1];
    expect(() => decodeState(klondike)).toThrow();

    const spider = encoded(newSpider(1, 2, 8));
    spider.s[0] = spider.s[1];
    expect(() => decodeState(spider)).toThrow();
  });

  it('throws when a card code is not an integer', () => {
    const klondike = encoded(newKlondike(1));
    klondike.s[0] = 1.5;
    expect(() => decodeState(klondike)).toThrow();

    const text = encoded(newKlondike(1));
    (text.s as unknown[])[0] = 'abc';
    expect(() => decodeState(text)).toThrow();

    const negative = encoded(newKlondike(1));
    negative.s[0] = -2;
    expect(() => decodeState(negative)).toThrow();
  });

  it('throws on a card id outside the deck', () => {
    const klondike = encoded(newKlondike(1));
    klondike.s[0] = 52 * 2;
    expect(() => decodeState(klondike)).toThrow();
  });

  it('throws on the wrong number of columns', () => {
    const klondike = encoded(newKlondike(1));
    klondike.t.pop();
    expect(() => decodeState(klondike)).toThrow();

    const spider = encoded(newSpider(1, 1, 8));
    spider.t.pop();
    expect(() => decodeState(spider)).toThrow();

    const tenColumns = encoded(newSpider(1, 1, 10));
    tenColumns.c = 8;
    expect(() => decodeState(tenColumns)).toThrow();
  });

  it('throws when a pile is not a list', () => {
    const data = encoded(newKlondike(1));
    (data as Record<string, unknown>).s = 'nope';
    expect(() => decodeState(data)).toThrow();
  });

  it('throws when done holds more than eight runs', () => {
    const data = encoded(newSpider(1, 1, 8));
    data.x = Array.from({ length: 9 }, () => []);
    expect(() => decodeState(data)).toThrow();
  });
});

describe('the newer games', () => {
  /** A few moves into each game, so stock, waste and removed piles all hold cards. */
  function played(): GameState[] {
    let freecell = newFreeCell(11);
    freecell = tapFreeCell(freecell, { kind: 'tableau', index: 0 }, freecell.tableau[0].length - 1) ?? freecell;
    let pyramid = newPyramid(12);
    for (let i = 0; i < 5; i++) {
      pyramid = tapPyramid(pyramid, { kind: 'stock', index: 0 }, 0) ?? pyramid;
    }
    let tripeaks = newTriPeaks(13);
    tripeaks = tapTriPeaks(tripeaks, { kind: 'stock', index: 0 }, 0) ?? tripeaks;
    let golf = newGolf(14);
    golf = tapGolf(golf, { kind: 'stock', index: 0 }, 0) ?? golf;
    const { state: dealt, solution } = dealWithSolution(16);
    let mahjong = dealt;
    for (const [a, b] of solution.slice(0, 3)) {
      mahjong = moveMahjong(mahjong, { kind: 'tableau', index: a }, 0, { kind: 'tableau', index: b })!;
    }
    return [freecell, newYukon(15), pyramid, tripeaks, golf, mahjong];
  }

  for (const state of played()) {
    it(`round-trips ${state.game}`, () => {
      expect(decodeState(JSON.parse(JSON.stringify(encodeState(state))))).toEqual(state);
    });

    it(`rejects a ${state.game} save with a card repeated`, () => {
      const data = JSON.parse(JSON.stringify(encodeState(state))) as Record<string, unknown>;
      const t = data.t as number[][];
      const firstFull = t.findIndex((pile) => pile.length > 0);
      const lastFull = t.length - 1 - [...t].reverse().findIndex((pile) => pile.length > 0);
      t[lastFull] = [t[firstFull][0]];
      expect(() => decodeState(data)).toThrow();
    });
  }

  it('rejects a Mahjong save with a tile missing', () => {
    const data = JSON.parse(JSON.stringify(encodeState(dealWithSolution(4).state))) as { t: number[][] };
    data.t[0] = [];
    expect(() => decodeState(data)).toThrow();
  });

  it('rejects a Pyramid position holding two cards', () => {
    const data = JSON.parse(JSON.stringify(encodeState(newPyramid(3)))) as { t: number[][]; s: number[] };
    data.t[0] = [...data.t[0], data.s.pop() as number];
    expect(() => decodeState(data)).toThrow();
  });
});
