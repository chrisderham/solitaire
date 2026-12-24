import { describe, expect, it } from 'vitest';
import { klondikeCard, newKlondike, type KlondikeState } from '../core/klondike';
import { newSpider, spiderCard, type SpiderState } from '../core/spider';
import { standardCard, type Card } from '../core/cards';
import { newFreeCell, type FreeCellState } from '../core/freecell';
import { newGolf } from '../core/golf';
import {
  LAYOUTS as MAHJONG_LAYOUTS,
  dealWithSolution,
  isFree as isTileFree,
  move as moveMahjong,
  newMahjong,
  type MahjongShape,
  type MahjongState,
} from '../core/mahjong';
import { newMaze } from '../core/maze';
import { newPyramid } from '../core/pyramid';
import { newTriPeaks } from '../core/tripeaks';
import { newYukon, type YukonState } from '../core/yukon';
import type { GameState } from '../core/game';
import { MINES_BAR, bestMahjongShape, bestMinesUpright, fanOffsets, fitMines, layoutGame, overlap } from './layout';
import { LEVELS, LEVEL_SIZE, newMines } from '../core/mines';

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
    /** A few pairs into a game, so some tiles sit on the matched pile. */
    function partPlayed(shape: MahjongShape): MahjongState {
      const { state: dealt, solution } = dealWithSolution(2, shape);
      let state = dealt;
      for (const [a, b] of solution.slice(0, 5)) {
        state = moveMahjong(state, { kind: 'tableau', index: a }, 0, { kind: 'tableau', index: b })!;
      }
      return state;
    }
    const fresh = newMahjong(1);
    const played = partPlayed('wide');

    for (const screen of SCREENS) {
      for (const [name, state] of [
        ['fresh wide', fresh],
        ['part-played wide', played],
        ['fresh tall', newMahjong(1, 'tall')],
        ['part-played tall', partPlayed('tall')],
      ] as const) {
        it(`keeps every tile and its raised edge on screen: ${name} on ${screen.name}`, () => {
          const layout = layoutGame(state, screen.w, screen.h);
          // A wide table on a phone held upright gets the smallest tiles (it is 12 tiles across).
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
      expect(layoutGame(fresh, 1280, 736).cardW).toBeGreaterThanOrEqual(100);
    });

    it('deals the tall shape on screens held upright and the wide one on screens held sideways', () => {
      for (const screen of SCREENS) {
        let expected: MahjongShape = 'wide';
        if (screen.h > screen.w) {
          expected = 'tall';
        }
        expect(bestMahjongShape(screen.w, screen.h), screen.name).toBe(expected);
      }
    });

    it('about doubles the tile size on a phone held upright', () => {
      const wide = layoutGame(fresh, 390, 732).cardW;
      const tall = layoutGame(newMahjong(1, 'tall'), 390, 732).cardW;
      expect(wide).toBeLessThanOrEqual(31);
      expect(tall).toBeGreaterThanOrEqual(58);
    });

    it('keeps the matched pile clear of the tall stack', () => {
      const tall = partPlayed('tall');
      const layout = layoutGame(tall, 390, 732);
      const done = layout.cards.get(tall.done[0].id)!;
      for (const pile of tall.tableau) {
        if (pile.length > 0) {
          const spot = layout.cards.get(pile[0].id)!;
          const box = { x: spot.x, y: spot.y, w: layout.cardW, h: layout.cardH };
          expect(overlap(box, { x: done.x, y: done.y, w: layout.cardW, h: layout.cardH })).toBe(0);
        }
      }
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
        MAHJONG_LAYOUTS[played.shape].flatMap((spot, position) => {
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
    const foundation = layout.piles.find((p) => p.ref.kind === 'foundation')!.slot!;
    expect(column.x).toBeGreaterThan(foundation.x + foundation.w);
    // The classic arrangement would give cards about 59px wide here.
    expect(layout.cardW).toBeGreaterThanOrEqual(68);
  });

  it('puts the stock to the right of every other pile, in every game that has one, on every screen', () => {
    for (const screen of SCREENS) {
      for (const state of [newKlondike(1), newSpider(1), newSpider(1, 4, 10), newGolf(1), newPyramid(1), newTriPeaks(1)]) {
        const layout = layoutGame(state, screen.w, screen.h);
        const stock = layout.piles.find((p) => p.ref.kind === 'stock')!.slot!;
        for (const area of layout.piles) {
          if (area.slot) {
            expect(area.slot.x, screen.name).toBeLessThanOrEqual(stock.x);
          }
        }
      }
    }
  });

  it('keeps the card to play beside the Klondike stock, clear of it and of the piles marked A', () => {
    for (const screen of SCREENS) {
      for (const count of [1, 2, 3, 5]) {
        const waste = column(0, count, klondikeCard).map((card) => klondikeCard(card.id + 100, true));
        const layout = layoutGame({ ...newKlondike(4, 3), waste }, screen.w, screen.h);
        const others = layout.piles.filter((p) => p.ref.kind === 'stock' || p.ref.kind === 'foundation');
        for (const card of waste) {
          const spot = layout.cards.get(card.id)!;
          for (const area of others) {
            expect(overlap({ x: spot.x, y: spot.y, w: layout.cardW, h: layout.cardH }, area.slot!), `${screen.name} ${count}`).toBe(0);
          }
        }
      }
    }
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

describe('Mole Hunt field', () => {
  // The table around the field: .mines padding (8 each side) and the field's grass border (4 each side).
  const AROUND = 16 + 8;

  it('fits every level on every screen, bar included, the right way round', () => {
    for (const screen of SCREENS) {
      for (const level of LEVELS) {
        const size = LEVEL_SIZE[level];
        const state = newMines(1, level, bestMinesUpright(size.long, size.short, screen.w, screen.h));
        const fit = fitMines(state.rows, state.cols, screen.w, screen.h);
        const fieldW = state.cols * fit.square + AROUND;
        const fieldH = state.rows * fit.square + AROUND;
        const label = `${screen.name} ${level}`;
        if (fit.barBeside) {
          expect(fieldW + MINES_BAR.beside, label).toBeLessThanOrEqual(screen.w);
          expect(fieldH, label).toBeLessThanOrEqual(screen.h);
        } else {
          expect(fieldW, label).toBeLessThanOrEqual(screen.w);
          expect(fieldH + MINES_BAR.below, label).toBeLessThanOrEqual(screen.h);
        }
      }
    }
  });

  it('gives easy fields squares big enough for a finger, and the tablet big ones for every level', () => {
    for (const screen of SCREENS) {
      expect(fitMines(9, 9, screen.w, screen.h).square, screen.name).toBeGreaterThanOrEqual(30);
    }
    for (const level of LEVELS) {
      const size = LEVEL_SIZE[level];
      expect(fitMines(size.short, size.long, 1280, 736).square, level).toBeGreaterThanOrEqual(38);
    }
  });

  it('runs a hard field down an upright screen and across a sideways one', () => {
    for (const screen of SCREENS) {
      expect(bestMinesUpright(30, 16, screen.w, screen.h), screen.name).toBe(screen.h > screen.w);
    }
  });

  it('puts the bar beside the field on a phone held sideways, and under it otherwise', () => {
    expect(fitMines(9, 9, 844, 336).barBeside).toBe(true);
    expect(fitMines(9, 9, 390, 780).barBeside).toBe(false);
    expect(fitMines(16, 30, 1280, 736).barBeside).toBe(false);
  });

  it('draws no cards', () => {
    expect(layoutGame(newMines(1), 1280, 736).cards.size).toBe(0);
  });
});

describe('Maze', () => {
  const screens = [
    { w: 1280, h: 800 },
    { w: 800, h: 1280 },
    { w: 390, h: 700 },
    { w: 844, h: 340 },
    { w: 1024, h: 700 },
  ];

  function boxes(layout: ReturnType<typeof layoutGame>): { x: number; y: number }[] {
    const cells: { x: number; y: number }[] = [];
    for (const spot of layout.cards.values()) {
      cells.push({ x: spot.x, y: spot.y });
    }
    for (const area of layout.piles) {
      cells.push({ x: area.slot!.x, y: area.slot!.y });
    }
    return cells;
  }

  for (const screen of screens) {
    it(`keeps all 48 cards and 6 spaces inside ${screen.w}x${screen.h} without overlap`, () => {
      const layout = layoutGame(newMaze(5), screen.w, screen.h);
      expect(layout.cards.size).toBe(48);
      expect(layout.piles).toHaveLength(6);
      const cells = boxes(layout);
      for (const cell of cells) {
        expect(cell.x).toBeGreaterThanOrEqual(0);
        expect(cell.y).toBeGreaterThanOrEqual(0);
        expect(cell.x + layout.cardW).toBeLessThanOrEqual(screen.w);
        expect(cell.y + layout.cardH).toBeLessThanOrEqual(screen.h);
      }
      for (let i = 0; i < cells.length; i++) {
        for (let j = i + 1; j < cells.length; j++) {
          const apart = Math.abs(cells[i].x - cells[j].x) >= layout.cardW || Math.abs(cells[i].y - cells[j].y) >= layout.cardH;
          expect(apart).toBe(true);
        }
      }
    });
  }

  function columnsOf(w: number, h: number): number {
    const layout = layoutGame(newMaze(5), w, h);
    const xs = new Set<number>();
    for (const spot of layout.cards.values()) {
      xs.add(spot.x);
    }
    for (const area of layout.piles) {
      xs.add(area.slot!.x);
    }
    return xs.size;
  }

  it('always lays the cards out 9 across, as they are dealt', () => {
    for (const screen of screens) {
      expect(columnsOf(screen.w, screen.h), `${screen.w}x${screen.h}`).toBe(9);
    }
  });

  it('shows the short first two rows as spaces at the end of those rows', () => {
    const layout = layoutGame(newMaze(5), 1280, 800);
    const rowEnds = layout.piles.filter((area) => area.ref.index === 8 || area.ref.index === 17);
    expect(rowEnds).toHaveLength(2);
    const rightmost = Math.max(...[...layout.cards.values()].map((spot) => spot.x));
    for (const area of rowEnds) {
      expect(area.slot!.x).toBe(rightmost);
    }
  });

  it('puts card i in reading order and gives only the spaces an outline', () => {
    const state = newMaze(5);
    const layout = layoutGame(state, 1280, 800);
    state.cells.forEach((card, i) => {
      if (card) {
        expect(layout.cards.get(card.id)!.ref).toEqual({ kind: 'tableau', index: i });
      } else {
        expect(layout.piles.some((area) => area.ref.index === i)).toBe(true);
      }
    });
  });
});
