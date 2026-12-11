// Works out where every card and pile goes for a given screen size. No DOM here.

import type { Pile, PileRef } from '../core/cards';
import type { GameState } from '../core/game';
import { RUNS_TO_WIN, dealsLeft, type SpiderState } from '../core/spider';
import type { KlondikeState } from '../core/klondike';

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface CardSpot {
  x: number;
  y: number;
  z: number;
  up: boolean;
  ref: PileRef;
  index: number;
}

export interface PileArea {
  ref: PileRef;
  /** Where the pile's outline is drawn. Null for piles with no outline. */
  slot: Box | null;
  /** Generous area that counts as "dropped here". Null if nothing can be dropped on it. */
  drop: Box | null;
  /** Small text shown on the empty slot, e.g. "A" on a foundation. */
  label: string;
}

export interface Layout {
  cardW: number;
  cardH: number;
  cards: Map<number, CardSpot>;
  piles: PileArea[];
  /** Badge over the Spider stock saying how many deals are left. */
  badge: { x: number; y: number; text: string } | null;
}

const ASPECT = 1.4;
/**
 * Height of the tableau we plan for, in card heights, before long columns start to squeeze.
 * Smaller means bigger cards. Spider columns run longer than Klondike ones, so plan for more.
 */
const KLONDIKE_DEPTH = 2.7;
const SPIDER_DEPTH = 3.0;
const ROW_GAP = 0.14;

interface Grid {
  pad: number;
  cw: number;
  ch: number;
  gap: number;
  x0: number;
  topY: number;
  tableauY: number;
}

function grid(width: number, height: number, columns: number, depth: number): Grid {
  const pad = Math.max(8, Math.round(Math.min(width, height) * 0.015));
  const minGap = 0.1;
  const byWidth = (width - 2 * pad) / (columns + (columns - 1) * minGap);
  const byHeight = (height - 2 * pad) / (1 + ROW_GAP + depth) / ASPECT;
  const cw = Math.max(30, Math.floor(Math.min(byWidth, byHeight)));
  const ch = Math.round(cw * ASPECT);
  // When height limits the card size, spread the columns out a little to use the width.
  const spare = (width - 2 * pad - columns * cw) / (columns - 1);
  const gap = Math.floor(Math.max(cw * minGap, Math.min(spare, cw * 0.3)));
  const total = columns * cw + (columns - 1) * gap;
  const x0 = Math.round((width - total) / 2);
  const topY = pad;
  const tableauY = topY + ch + Math.round(ch * ROW_GAP);
  return { pad, cw, ch, gap, x0, topY, tableauY };
}

function colX(g: Grid, col: number): number {
  return g.x0 + col * (g.cw + g.gap);
}

/**
 * Offsets of each card from the top of its column. Face-down cards overlap more than face-up ones,
 * and a long column squeezes (face-down gaps first) so it never runs off the bottom of the screen.
 */
export function fanOffsets(pile: Pile, ch: number, room: number): number[] {
  let down = ch * 0.1;
  let up = ch * 0.25;
  const minDown = ch * 0.04;
  const minUp = ch * 0.14;
  let nDown = 0;
  let nUp = 0;
  for (let i = 0; i < pile.length - 1; i++) {
    if (pile[i].up) {
      nUp++;
    } else {
      nDown++;
    }
  }
  const avail = Math.max(0, room - ch);
  const need = () => nDown * down + nUp * up;
  if (need() > avail && nDown > 0) {
    down = Math.max(minDown, (avail - nUp * up) / nDown);
  }
  if (need() > avail && nUp > 0) {
    up = Math.max(minUp, (avail - nDown * down) / nUp);
  }
  if (need() > avail) {
    const k = avail / need();
    down *= k;
    up *= k;
  }
  const offsets: number[] = [];
  let y = 0;
  for (let i = 0; i < pile.length; i++) {
    offsets.push(Math.round(y));
    if (pile[i].up) {
      y += up;
    } else {
      y += down;
    }
  }
  return offsets;
}

function placeColumn(layout: Layout, g: Grid, pile: Pile, ref: PileRef, x: number, height: number): void {
  const offsets = fanOffsets(pile, g.ch, height - g.pad - g.tableauY);
  pile.forEach((card, index) => {
    layout.cards.set(card.id, { x, y: g.tableauY + offsets[index], z: 10 + index, up: card.up, ref, index });
  });
}

function placeStack(layout: Layout, pile: Pile, ref: PileRef, x: number, y: number, zBase: number): void {
  pile.forEach((card, index) => {
    layout.cards.set(card.id, { x, y, z: zBase + index, up: card.up, ref, index });
  });
}

function tableauArea(g: Grid, col: number, height: number): Box {
  return { x: colX(g, col) - g.gap / 2, y: g.tableauY - g.ch * 0.1, w: g.cw + g.gap, h: height - g.tableauY + g.ch * 0.1 };
}

function slotBox(g: Grid, x: number, y: number): Box {
  return { x, y, w: g.cw, h: g.ch };
}

function grow(box: Box, by: number): Box {
  return { x: box.x - by, y: box.y - by, w: box.w + 2 * by, h: box.h + 2 * by };
}

function layoutKlondike(state: KlondikeState, width: number, height: number): Layout {
  const g = grid(width, height, 7, KLONDIKE_DEPTH);
  const layout: Layout = { cardW: g.cw, cardH: g.ch, cards: new Map(), piles: [], badge: null };

  // Stock: a slight step every few cards so it looks like a pile with some depth.
  const stockX = colX(g, 0);
  state.stock.forEach((card, index) => {
    const step = Math.floor(index / 6);
    layout.cards.set(card.id, {
      x: stockX - step,
      y: g.topY - step,
      z: 1 + index,
      up: false,
      ref: { kind: 'stock', index: 0 },
      index,
    });
  });
  let stockLabel = '';
  if (state.stock.length === 0 && state.waste.length > 0) {
    stockLabel = '↻';
  }
  layout.piles.push({ ref: { kind: 'stock', index: 0 }, slot: slotBox(g, stockX, g.topY), drop: null, label: stockLabel });

  // Waste: with draw 3 the top three cards fan out to the right.
  const wasteX = colX(g, 1);
  let fanCount = 1;
  if (state.drawCount === 3) {
    fanCount = 3;
  }
  const firstFanned = Math.max(0, state.waste.length - fanCount);
  const fanStep = Math.round(g.cw * 0.3);
  state.waste.forEach((card, index) => {
    let x = wasteX;
    if (index >= firstFanned) {
      x = wasteX + (index - firstFanned) * fanStep;
    }
    layout.cards.set(card.id, { x, y: g.topY, z: 1 + index, up: true, ref: { kind: 'waste', index: 0 }, index });
  });
  layout.piles.push({ ref: { kind: 'waste', index: 0 }, slot: null, drop: null, label: '' });

  state.foundations.forEach((pile, i) => {
    const x = colX(g, 3 + i);
    const ref: PileRef = { kind: 'foundation', index: i };
    placeStack(layout, pile, ref, x, g.topY, 1);
    const slot = slotBox(g, x, g.topY);
    layout.piles.push({ ref, slot, drop: grow(slot, g.gap / 2), label: 'A' });
  });

  state.tableau.forEach((pile, i) => {
    const ref: PileRef = { kind: 'tableau', index: i };
    const x = colX(g, i);
    placeColumn(layout, g, pile, ref, x, height);
    layout.piles.push({ ref, slot: slotBox(g, x, g.tableauY), drop: tableauArea(g, i, height), label: 'K' });
  });

  return layout;
}

function layoutSpider(state: SpiderState, width: number, height: number): Layout {
  const g = grid(width, height, state.columns, SPIDER_DEPTH);
  const layout: Layout = { cardW: g.cw, cardH: g.ch, cards: new Map(), piles: [], badge: null };

  // Stock: one slightly offset stack per deal left, so she can see how many deals remain.
  const stockX = colX(g, 0);
  const groupStep = Math.round(g.cw * 0.1);
  state.stock.forEach((card, index) => {
    const group = Math.floor(index / state.columns);
    layout.cards.set(card.id, {
      x: stockX + group * groupStep,
      y: g.topY,
      z: 1 + index,
      up: false,
      ref: { kind: 'stock', index: 0 },
      index,
    });
  });
  layout.piles.push({ ref: { kind: 'stock', index: 0 }, slot: slotBox(g, stockX, g.topY), drop: null, label: '' });
  const deals = dealsLeft(state);
  if (deals > 0) {
    const lastGroup = deals - 1;
    layout.badge = { x: stockX + lastGroup * groupStep + g.cw, y: g.topY + g.ch, text: String(deals) };
  }

  // Completed runs sit along the top row, King showing.
  const firstX = colX(g, 2);
  const lastX = colX(g, state.columns - 1);
  const step = (lastX - firstX) / (RUNS_TO_WIN - 1);
  state.done.forEach((run, i) => {
    const ref: PileRef = { kind: 'done', index: i };
    const x = Math.round(firstX + i * step);
    run.forEach((card, index) => {
      layout.cards.set(card.id, { x, y: g.topY, z: 100 + i * 20 + (run.length - index), up: true, ref, index });
    });
  });

  state.tableau.forEach((pile, i) => {
    const ref: PileRef = { kind: 'tableau', index: i };
    const x = colX(g, i);
    placeColumn(layout, g, pile, ref, x, height);
    layout.piles.push({ ref, slot: slotBox(g, x, g.tableauY), drop: tableauArea(g, i, height), label: '' });
  });

  return layout;
}

export function layoutGame(state: GameState, width: number, height: number): Layout {
  if (state.game === 'klondike') {
    return layoutKlondike(state, width, height);
  }
  return layoutSpider(state, width, height);
}

export function overlap(a: Box, b: Box): number {
  const w = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
  const h = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
  if (w <= 0 || h <= 0) {
    return 0;
  }
  return w * h;
}
