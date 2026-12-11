import { describe, expect, it } from 'vitest';
import { klondikeCard, newKlondike, type KlondikeState } from '../core/klondike';
import { newSpider, spiderCard, type SpiderState } from '../core/spider';
import type { Card } from '../core/cards';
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

  for (const screen of SCREENS) {
    for (const [name, state] of [
      ['fresh Klondike', newKlondike(1)],
      ['fresh draw-3 Klondike', newKlondike(1, 3)],
      ['deep Klondike', deepKlondike],
      ['fresh Spider (8)', newSpider(1)],
      ['fresh Spider (10)', newSpider(1, 4, 10)],
      ['deep Spider', deepSpider],
    ] as const) {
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

  it('gives the cards a big enough size on a 1280×800 tablet', () => {
    const klondike = layoutGame(newKlondike(1), 1280, 736);
    const spider = layoutGame(newSpider(1), 1280, 736);
    expect(klondike.cardW).toBeGreaterThanOrEqual(120);
    expect(spider.cardW).toBeGreaterThanOrEqual(110);
  });
});
