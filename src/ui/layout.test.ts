import { describe, expect, it } from 'vitest';
import { klondikeCard, newKlondike, type KlondikeState } from '../core/klondike';
import { newSpider, spiderCard, type SpiderState } from '../core/spider';
import { standardCard, type Card } from '../core/cards';
import { newFreeCell, type FreeCellState } from '../core/freecell';
import { newGolf } from '../core/golf';
import {
  LAYOUT as MAHJONG_LAYOUT,
  dealWithSolution,
  isFree as isTileFree,
  move as moveMahjong,
  newMahjong,
  type MahjongState,
} from '../core/mahjong';
import { newPyramid } from '../core/pyramid';
import { newTriPeaks } from '../core/tripeaks';
import { newYukon, type YukonState } from '../core/yukon';
import type { GameState } from '../core/game';
import { fanOffsets, layoutGame } from './layout';

const SCREENS = [
  { name: 'tablet landscape', w: 1280, h: 736 },
  { name: 'tablet portrait', w: 800, h: 1216 },
  { name: 'small landscape', w: 1024, h: 680 },
  { name: 'phone portrait', w: 390, h: 780 },
  { name: 'small phone portrait', w: 360, h: 640 },
  { name: 'phone landscape', w: 844, h: 336 },
];

function column(down: number, up: number, make: (id: number, up: boolean) => Card): Card[] {
  const cards: Card[] = [];
  for (let i = 0; i < down; i++) {
    cards.push(make(i, false));
  }
  for (let i = 0; i < up; i++) {
    cards.push(make(down + i, true));
  }
  return cards;
}

describe('fanOffsets', () => {
  it('uses the full spacing when there is room', () => {
    const pile = column(2, 3, klondikeCard);
    const offsets = fanOffsets(pile, 100, 2000);
    expect(offsets).toEqual([0, 10, 20, 45, 70]);
  });

  it('squeezes a long column so its last card still fits', () => {
    const pile = column(6, 13, klondikeCard);
    const room = 450;
    const offsets = fanOffsets(pile, 100, room);
    expect(offsets[offsets.length - 1] + 100).toBeLessThanOrEqual(room + 1);
  });

  it('squeezes face-down cards before face-up ones', () => {
    const pile = column(6, 4, klondikeCard);
    // 105px of spacing to share: 3 face-up gaps keep 25 each, 6 face-down gaps drop from 10 to 5.
    const offsets = fanOffsets(pile, 100, 205);
    const downGap = offsets[1] - offsets[0];
    const upGap = offsets[8] - offsets[7];
    expect(downGap).toBeLessThan(10);
    expect(upGap).toBe(25);
  });
});

describe('layoutGame keeps every card on the table', () => {
  // The deepest columns either game is likely to reach.
  const deepKlondike: KlondikeState = {
    ...newKlondike(3),
    tableau: [column(6, 13, klondikeCard), ...newKlondike(3).tableau.slice(1)].map((pile, i) => {
      if (i === 0) {
        return pile;
      }
      return pile.map((card) => klondikeCard(card.id + 100, card.up));
    }),
  };
  const deepSpider: SpiderState = {
    ...newSpider(3),
    tableau: newSpider(3).tableau.map((pile, i) => {
      if (i === 0) {
        return column(5, 20, (id, up) => spiderCard(id, 1, up));
      }
      return pile;
    }),
  };

  // FreeCell with all 13 spades in one column; Yukon with a column of 6 face down and 14 face up.
  const deepFreeCell: FreeCellState = {
    ...newFreeCell(3),
    tableau: [column(0, 13, standardCard), ...newFreeCell(3).tableau.slice(1).map((pile) => pile.map((card) => standardCard(card.id + 100, true)))],
  };
  const deepYukon: YukonState = {
    ...newYukon(3),
    tableau: [column(6, 14, standardCard), ...newYukon(3).tableau.slice(1).map((pile) => pile.map((card) => standardCard(card.id + 100, card.up)))],
  };
  // A draw-3 waste fanned out, which moves into the side strip on a phone held sideways.
  const fannedKlondike: KlondikeState = { ...newKlondike(4, 3), waste: column(0, 3, klondikeCard).map((card) => klondikeCard(card.id + 100, true)) };

  const cases: [string, GameState][] = [
    ['fresh Klondike', newKlondike(1)],
    ['fresh draw-3 Klondike', newKlondike(1, 3)],
    ['fanned draw-3 Klondike', fannedKlondike],
    ['deep Klondike', deepKlondike],
    ['fresh Spider (8)', newSpider(1)],
    ['fresh Spider (10)', newSpider(1, 4, 10)],
    ['deep Spider', deepSpider],
    ['fresh FreeCell', newFreeCell(1)],
    ['deep FreeCell', deepFreeCell],
    ['fresh Yukon', newYukon(1)],
    ['deep Yukon', deepYukon],
    ['fresh Golf', newGolf(1)],
    ['fresh Pyramid', newPyramid(1)],
    ['fresh TriPeaks', newTriPeaks(1)],
  ];

  for (const screen of SCREENS) {
    for (const [name, state] of cases) {
      it(`${name} on ${screen.name}`, () => {
        const layout = layoutGame(state, screen.w, screen.h);
        expect(layout.cardW).toBeGreaterThanOrEqual(30);
        for (const spot of layout.cards.values()) {
          expect(spot.x).toBeGreaterThanOrEqual(0);
          expect(spot.y).toBeGreaterThanOrEqual(0);
          expect(spot.x + layout.cardW).toBeLessThanOrEqual(screen.w);
          expect(spot.y + layout.cardH).toBeLessThanOrEqual(screen.h + 1);
        }
      });
    }
  }

  describe('Mahjong', () => {
    const fresh = newMahjong(1);
    // A few pairs into the game, so some tiles sit on the matched pile.
    const { state: dealt, solution } = dealWithSolution(2);
    let played: MahjongState = dealt;
    for (const [a, b] of solution.slice(0, 5)) {
      played = moveMahjong(played, { kind: 'tableau', index: a }, 0, { kind: 'tableau', index: b })!;
    }

    for (const screen of SCREENS) {
      for (const [name, state] of [
        ['fresh', fresh],
        ['part played', played],
      ] as const) {
        it(`keeps every tile and its raised edge on screen: ${name} on ${screen.name}`, () => {
          const layout = layoutGame(state, screen.w, screen.h);
          // Narrow phones held upright get the smallest tiles; the table is 12 tiles wide.
          expect(layout.cardW).toBeGreaterThanOrEqual(26);
          const edge = Math.round(layout.cardW * 0.08);
          expect(layout.cards.size).toBe(72);
          for (const spot of layout.cards.values()) {
            expect(spot.x).toBeGreaterThanOrEqual(0);
            expect(spot.y).toBeGreaterThanOrEqual(0);
            expect(spot.x + layout.cardW + edge).toBeLessThanOrEqual(screen.w);
            expect(spot.y + layout.cardH + edge).toBeLessThanOrEqual(screen.h);
          }
        });
      }
    }

    it('makes the tiles big on a tablet held sideways', () => {
      expect(layoutGame(fresh, 1280, 736).cardW).toBeGreaterThanOrEqual(95);
    });

    it('shades exactly the tiles that cannot be picked up, and lets only free ones be dropped on', () => {
      const layout = layoutGame(played, 1280, 736);
      played.tableau.forEach((pile, position) => {
        if (pile.length === 0) {
          return;
        }
        const spot = layout.cards.get(pile[0].id)!;
        expect(spot.blocked).toBe(!isTileFree(played, position));
        const droppable = layout.piles.some((p) => p.ref.kind === 'tableau' && p.ref.index === position && p.drop);
        expect(droppable).toBe(isTileFree(played, position));
      });
    });

    it('draws each layer above the one below, and the matched pile above everything', () => {
      const layout = layoutGame(played, 1280, 736);
      const tableZ = (layer: number) =>
        MAHJONG_LAYOUT.flatMap((spot, position) => {
          const tile = played.tableau[position][0];
          if (spot.layer !== layer || !tile) {
            return [];
          }
          return [layout.cards.get(tile.id)!.z];
        });
      for (let layer = 1; layer <= 3; layer++) {
        expect(Math.min(...tableZ(layer))).toBeGreaterThan(Math.max(...tableZ(layer - 1)));
      }
      const doneZ = played.done.map((tile) => layout.cards.get(tile.id)!.z);
      expect(Math.min(...doneZ)).toBeGreaterThan(Math.max(...tableZ(3)));
    });
  });

  it('gives the cards a big enough size on a 1280×800 tablet', () => {
    const klondike = layoutGame(newKlondike(1), 1280, 736);
    const spider = layoutGame(newSpider(1), 1280, 736);
    expect(klondike.cardW).toBeGreaterThanOrEqual(120);
    expect(spider.cardW).toBeGreaterThanOrEqual(110);
    expect(layoutGame(newFreeCell(1), 1280, 736).cardW).toBeGreaterThanOrEqual(110);
    expect(layoutGame(newPyramid(1), 1280, 736).cardW).toBeGreaterThanOrEqual(110);
    expect(layoutGame(newTriPeaks(1), 1280, 736).cardW).toBeGreaterThanOrEqual(110);
  });

  it('keeps the classic top row on a tablet', () => {
    const layout = layoutGame(newKlondike(1), 1280, 736);
    const stock = layout.piles.find((p) => p.ref.kind === 'stock')!.slot!;
    const column = layout.piles.find((p) => p.ref.kind === 'tableau')!.slot!;
    expect(column.y).toBeGreaterThan(stock.y + stock.h);
  });

  it('moves the top row to the sides on a phone held sideways, for bigger cards', () => {
    const layout = layoutGame(newKlondike(1), 844, 336);
    const stock = layout.piles.find((p) => p.ref.kind === 'stock')!.slot!;
    const column = layout.piles.find((p) => p.ref.kind === 'tableau')!.slot!;
    expect(column.y).toBe(stock.y);
    expect(column.x).toBeGreaterThan(stock.x + stock.w);
    // The classic arrangement would give cards about 59px wide here.
    expect(layout.cardW).toBeGreaterThanOrEqual(68);
  });

  it('never overlaps a card from one column with the next', () => {
    for (const screen of SCREENS) {
      for (const state of [newKlondike(1), newFreeCell(1), newYukon(1), newGolf(1), newSpider(1, 1, 10)]) {
        const layout = layoutGame(state, screen.w, screen.h);
        const xs = [...new Set(layout.piles.filter((p) => p.ref.kind === 'tableau').map((p) => p.slot!.x))].sort((a, b) => a - b);
        for (let i = 1; i < xs.length; i++) {
          expect(xs[i] - xs[i - 1]).toBeGreaterThanOrEqual(layout.cardW);
        }
      }
    }
  });
});
