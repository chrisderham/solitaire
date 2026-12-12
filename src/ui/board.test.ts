import { describe, expect, it } from 'vitest';
import { turnUp, type PileRef } from '../core/cards';
import { draw, newKlondike } from '../core/klondike';
import { newSpider, tap as spiderTap, type SpiderState } from '../core/spider';
import { staggerDelays } from './board';
import { layoutGame } from './layout';

const STOCK: PileRef = { kind: 'stock', index: 0 };
const PACE = 45;

/** A Spider game with one very long column beside short ones, the case that used to look broken. */
function longFirstColumn(): SpiderState {
  const state = newSpider(3, 1, 10);
  const extra = state.stock.slice(0, 22).map(turnUp);
  return {
    ...state,
    stock: state.stock.slice(22),
    tableau: [[...state.tableau[0], ...extra], ...state.tableau.slice(1)],
  };
}

describe('staggerDelays', () => {
  it('deals one card to each column at a steady pace, left to right', () => {
    const before = longFirstColumn();
    const after = spiderTap(before, STOCK, 0)!;
    const cards = after.tableau.flat();
    const delays = staggerDelays(cards, layoutGame(before, 1280, 736), layoutGame(after, 1280, 736), PACE);
    const dealt = after.tableau.map((column) => column[column.length - 1].id);
    expect(dealt.map((id) => delays.get(id))).toEqual(dealt.map((_, i) => i * PACE));
  });

  it('lets cards already in a column close up at once instead of taking turns', () => {
    const before = longFirstColumn();
    const after = spiderTap(before, STOCK, 0)!;
    const from = layoutGame(before, 1280, 736);
    const to = layoutGame(after, 1280, 736);
    const staying = after.tableau[0].slice(0, -1);
    // On a tablet held sideways the long column closes up to make room, or this test proves nothing.
    expect(staying.some((card) => from.cards.get(card.id)!.y !== to.cards.get(card.id)!.y)).toBe(true);
    const delays = staggerDelays(after.tableau.flat(), from, to, PACE);
    for (const card of staying) {
      expect(delays.get(card.id) ?? 0).toBe(0);
    }
  });

  it('turns a whole waste over in under half a second', () => {
    let state = newKlondike(4, 1);
    while (state.stock.length > 0) {
      state = draw(state)!;
    }
    const after = draw(state)!;
    const cards = [...after.stock, ...after.waste];
    const delays = staggerDelays(cards, layoutGame(state, 1280, 736), layoutGame(after, 1280, 736), PACE);
    // 23 cards go back to the stock; the one drawn again was at the bottom of the waste and stays put.
    expect(delays.size).toBe(23);
    expect(Math.max(...delays.values())).toBeLessThanOrEqual(480);
  });

  it('does nothing without a stagger or a table to come from', () => {
    const after = spiderTap(longFirstColumn(), STOCK, 0)!;
    const to = layoutGame(after, 1280, 736);
    expect(staggerDelays(after.tableau.flat(), to, to, 0).size).toBe(0);
    expect(staggerDelays(after.tableau.flat(), null, to, PACE).size).toBe(0);
  });
});
