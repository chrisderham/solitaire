// Works out where every card and pile goes for a given screen size. No DOM here.
//
// Column games (Klondike, Spider, FreeCell, Yukon, Golf) have two arrangements:
// - classic: the stock and foundations in a row along the top, the columns underneath;
// - side strips: on a wide, short screen (a phone held sideways) the top-row piles move into
//   narrow strips either side, so the columns get the full height and the cards come out bigger.
// Whichever gives the bigger cards wins.

import { DEFAULT_PLAY, type Pile, type PileRef, type PlayOptions } from '../core/cards';
import type { FreeCellState } from '../core/freecell';
import type { GameState } from '../core/game';
import type { GolfState } from '../core/golf';
import type { KlondikeState } from '../core/klondike';
import { LAYOUTS as MAHJONG_LAYOUTS, isFree as mahjongFree, type MahjongShape, type MahjongState } from '../core/mahjong';
import { CELLS, ROW_LENGTH as MAZE_ROW_LENGTH, type MazeState } from '../core/maze';
import { ROWS as PYRAMID_ROWS, isFree, rowOf as pyramidRowOf, type PyramidState } from '../core/pyramid';
import { RUNS_TO_WIN, dealsLeft, type SpiderState } from '../core/spider';
import { rowOf as peaksRowOf, type TriPeaksState } from '../core/tripeaks';
import type { YukonState } from '../core/yukon';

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
  /** Mahjong: the tile is covered or hemmed in, so it can't be picked up yet. */
  blocked?: boolean;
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
  /** Badge over the bottom left corner of the Spider stock saying how many deals are left. */
  badge: { x: number; y: number; text: string } | null;
  /** Where the cards fly in from when a new game is dealt. */
  dealFrom: { x: number; y: number };
}

const ASPECT = 1.4;
/**
 * Height of the columns we plan for, in card heights, before long columns start to squeeze.
 * Smaller means bigger cards. Spider, FreeCell and Yukon columns run longer than Klondike ones.
 */
const KLONDIKE_DEPTH = 2.7;
const SPIDER_DEPTH = 3.0;
const FREECELL_DEPTH = 3.0;
const YUKON_DEPTH = 3.0;
const GOLF_DEPTH = 2.2;
/** Space between the top row and the columns, in card heights. */
const ROW_GAP = 0.14;
/** Smallest space between columns, in card widths. */
const MIN_GAP = 0.1;
/** Side strips: space between cards in a strip, and between a strip and the columns (card widths). */
const STRIP_GAP = 0.1;
const STRIP_SEP = 0.3;
/** Side strips: space between the two rows of a strip, in card heights. */
const STRIP_ROW_GAP = 0.12;
/** Only leave the classic arrangement when the other one makes the cards clearly bigger. */
const SWITCH_GAIN = 1.08;
/** Pyramid and TriPeaks: space between neighbouring cards (card widths) and the drop per row (card heights). */
const NEIGHBOUR_GAP = 0.06;
const ROW_STEP = 0.5;

function padFor(width: number, height: number): number {
  return Math.max(8, Math.round(Math.min(width, height) * 0.015));
}

function cardBox(x: number, y: number, cw: number, ch: number): Box {
  return { x, y, w: cw, h: ch };
}

function grow(box: Box, by: number): Box {
  return { x: box.x - by, y: box.y - by, w: box.w + 2 * by, h: box.h + 2 * by };
}

function emptyLayout(cw: number, ch: number, dealFrom: { x: number; y: number }): Layout {
  return { cardW: cw, cardH: ch, cards: new Map(), piles: [], badge: null, dealFrom };
}

// ---- Column games ---------------------------------------------------------------------------

interface Frame {
  side: boolean;
  pad: number;
  cw: number;
  ch: number;
  gap: number;
  columnX: number[];
  tableauY: number;
  /** The lowest a card's bottom edge may reach. */
  bottom: number;
  /** Boxes for the piles that sit at the left / right end of the top row (or in the side strips). */
  left: Box[];
  right: Box[];
}

/** Side strips are two cards tall, so a strip of n piles is this many cards wide. */
function stripColumns(count: number): number {
  return Math.ceil(count / 2);
}

function columnFrame(width: number, height: number, columns: number, depth: number, nLeft: number, nRight: number): Frame {
  const pad = padFor(width, height);
  const innerW = width - 2 * pad;
  const innerH = height - 2 * pad;

  const classicByWidth = innerW / (columns + (columns - 1) * MIN_GAP);
  const classicByHeight = innerH / (1 + ROW_GAP + depth) / ASPECT;
  const classicCw = Math.min(classicByWidth, classicByHeight);

  const lc = stripColumns(nLeft);
  const rc = stripColumns(nRight);
  let units = lc + rc + columns + (columns - 1) * MIN_GAP;
  units += (Math.max(0, lc - 1) + Math.max(0, rc - 1)) * STRIP_GAP;
  if (lc > 0) {
    units += STRIP_SEP;
  }
  if (rc > 0) {
    units += STRIP_SEP;
  }
  const sideCw = Math.min(innerW / units, innerH / depth / ASPECT);
  const side = sideCw > classicCw * SWITCH_GAIN;
  let best = classicCw;
  if (side) {
    best = sideCw;
  }
  const cw = Math.max(30, Math.floor(best));
  const ch = Math.round(cw * ASPECT);

  if (!side) {
    const spare = (innerW - columns * cw) / (columns - 1);
    const gap = Math.floor(Math.max(cw * MIN_GAP, Math.min(spare, cw * 0.3)));
    const total = columns * cw + (columns - 1) * gap;
    const x0 = Math.round((width - total) / 2);
    const columnX = Array.from({ length: columns }, (_, i) => x0 + i * (cw + gap));
    return {
      side,
      pad,
      cw,
      ch,
      gap,
      columnX,
      tableauY: pad + ch + Math.round(ch * ROW_GAP),
      bottom: height - pad,
      left: Array.from({ length: nLeft }, (_, i) => cardBox(columnX[i], pad, cw, ch)),
      right: Array.from({ length: nRight }, (_, i) => cardBox(columnX[columns - nRight + i], pad, cw, ch)),
    };
  }

  const stripGap = Math.round(cw * STRIP_GAP);
  const sep = Math.round(cw * STRIP_SEP);
  const stripWidth = (count: number): number => {
    if (count === 0) {
      return 0;
    }
    return count * cw + (count - 1) * stripGap + sep;
  };
  const leftW = stripWidth(lc);
  const rightW = stripWidth(rc);
  const spare = (innerW - leftW - rightW - columns * cw) / (columns - 1);
  const gap = Math.floor(Math.max(cw * MIN_GAP, Math.min(spare, cw * 0.3)));
  const total = leftW + columns * cw + (columns - 1) * gap + rightW;
  const xStart = Math.round((width - total) / 2);
  const columnsX = xStart + leftW;
  const columnX = Array.from({ length: columns }, (_, i) => columnsX + i * (cw + gap));
  const rightX = columnX[columns - 1] + cw + sep;
  const rowGap = Math.round(ch * STRIP_ROW_GAP);
  const stripBox = (x0: number, i: number): Box => {
    const col = Math.floor(i / 2);
    const row = i % 2;
    return cardBox(x0 + col * (cw + stripGap), pad + row * (ch + rowGap), cw, ch);
  };
  return {
    side,
    pad,
    cw,
    ch,
    gap,
    columnX,
    tableauY: pad,
    bottom: height - pad,
    left: Array.from({ length: nLeft }, (_, i) => stripBox(xStart, i)),
    right: Array.from({ length: nRight }, (_, i) => stripBox(rightX, i)),
  };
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

function placeColumn(layout: Layout, f: Frame, pile: Pile, ref: PileRef, x: number): void {
  const offsets = fanOffsets(pile, f.ch, f.bottom - f.tableauY);
  pile.forEach((card, index) => {
    layout.cards.set(card.id, { x, y: f.tableauY + offsets[index], z: 10 + index, up: card.up, ref, index });
  });
}

function placeStack(layout: Layout, pile: Pile, ref: PileRef, x: number, y: number, zBase: number): void {
  pile.forEach((card, index) => {
    layout.cards.set(card.id, { x, y, z: zBase + index, up: card.up, ref, index });
  });
}

/** A face-down stock with a slight step every few cards, so it looks like a pile with some depth. */
function placeStock(layout: Layout, pile: Pile, box: Box): void {
  const ref: PileRef = { kind: 'stock', index: 0 };
  pile.forEach((card, index) => {
    const step = Math.floor(index / 6);
    layout.cards.set(card.id, { x: box.x - step, y: box.y - step, z: 1 + index, up: false, ref, index });
  });
}

function columnArea(f: Frame, col: number): Box {
  const x = f.columnX[col];
  return { x: x - f.gap / 2, y: f.tableauY - f.ch * 0.1, w: f.cw + f.gap, h: f.bottom - f.tableauY + f.ch * 0.1 + f.pad };
}

function placeColumns(layout: Layout, f: Frame, tableau: readonly Pile[], label: string, droppable: boolean): void {
  tableau.forEach((pile, i) => {
    const ref: PileRef = { kind: 'tableau', index: i };
    placeColumn(layout, f, pile, ref, f.columnX[i]);
    let drop: Box | null = null;
    if (droppable) {
      drop = columnArea(f, i);
    }
    layout.piles.push({ ref, slot: cardBox(f.columnX[i], f.tableauY, f.cw, f.ch), drop, label });
  });
}

function placeFoundations(layout: Layout, f: Frame, foundations: readonly Pile[], boxes: Box[]): void {
  foundations.forEach((pile, i) => {
    const ref: PileRef = { kind: 'foundation', index: i };
    const slot = boxes[i];
    placeStack(layout, pile, ref, slot.x, slot.y, 1);
    layout.piles.push({ ref, slot, drop: grow(slot, f.gap / 2), label: 'A' });
  });
}

function emptyColumnLabel(options: PlayOptions): string {
  if (options.anyCardToEmpty) {
    return '';
  }
  return 'K';
}

/** Shows the turn-over mark when tapping the empty stock would turn the waste back over. */
function stockLabel(stock: Pile, waste: Pile, turnsOver: boolean): string {
  if (turnsOver && stock.length === 0 && waste.length > 0) {
    return '↻';
  }
  return '';
}

function layoutKlondike(state: KlondikeState, width: number, height: number, options: PlayOptions): Layout {
  // The stock is on the right so that a right-handed player's hand doesn't cover the cards it turns
  // over. In a side strip it goes on top, which leaves room for the waste to fan out below it.
  const f = columnFrame(width, height, 7, KLONDIKE_DEPTH, 4, 2);
  let [waste, stock] = f.right;
  if (f.side) {
    [stock, waste] = f.right;
  }
  const layout = emptyLayout(f.cw, f.ch, stock);

  placeStock(layout, state.stock, stock);
  layout.piles.push({ ref: { kind: 'stock', index: 0 }, slot: stock, drop: null, label: stockLabel(state.stock, state.waste, true) });

  // Waste: with draw 3 the top three cards fan out. Along the top row the card to play is always
  // right beside the stock with the others showing to its left; in a side strip they run downwards.
  let fanCount = 1;
  if (state.drawCount === 3) {
    fanCount = 3;
  }
  const firstFanned = Math.max(0, state.waste.length - fanCount);
  let stepX = Math.round(f.cw * 0.3);
  let stepY = 0;
  if (f.side) {
    stepX = 0;
    stepY = Math.round(f.ch * 0.18);
  }
  const wasteRef: PileRef = { kind: 'waste', index: 0 };
  const fanX = waste.x - Math.max(0, state.waste.length - 1 - firstFanned) * stepX;
  state.waste.forEach((card, index) => {
    const fanned = Math.max(0, index - firstFanned);
    layout.cards.set(card.id, { x: fanX + fanned * stepX, y: waste.y + fanned * stepY, z: 1 + index, up: true, ref: wasteRef, index });
  });
  layout.piles.push({ ref: wasteRef, slot: null, drop: null, label: '' });

  placeFoundations(layout, f, state.foundations, f.left);
  placeColumns(layout, f, state.tableau, emptyColumnLabel(options), true);
  return layout;
}

function layoutYukon(state: YukonState, width: number, height: number, options: PlayOptions): Layout {
  const f = columnFrame(width, height, 7, YUKON_DEPTH, 0, 4);
  const layout = emptyLayout(f.cw, f.ch, { x: f.columnX[0], y: f.pad });
  placeFoundations(layout, f, state.foundations, f.right);
  placeColumns(layout, f, state.tableau, emptyColumnLabel(options), true);
  return layout;
}

function layoutFreeCell(state: FreeCellState, width: number, height: number): Layout {
  const f = columnFrame(width, height, 8, FREECELL_DEPTH, 4, 4);
  const layout = emptyLayout(f.cw, f.ch, f.left[0]);
  state.cells.forEach((pile, i) => {
    const ref: PileRef = { kind: 'cell', index: i };
    const slot = f.left[i];
    placeStack(layout, pile, ref, slot.x, slot.y, 1);
    layout.piles.push({ ref, slot, drop: grow(slot, f.gap / 2), label: '' });
  });
  placeFoundations(layout, f, state.foundations, f.right);
  placeColumns(layout, f, state.tableau, '', true);
  return layout;
}

function layoutGolf(state: GolfState, width: number, height: number): Layout {
  const f = columnFrame(width, height, 7, GOLF_DEPTH, 0, 2);
  // On the right, and on top in a side strip, as in Klondike.
  let [waste, stock] = f.right;
  if (f.side) {
    [stock, waste] = f.right;
  }
  const layout = emptyLayout(f.cw, f.ch, stock);
  placeStock(layout, state.stock, stock);
  layout.piles.push({ ref: { kind: 'stock', index: 0 }, slot: stock, drop: null, label: '' });
  const wasteRef: PileRef = { kind: 'waste', index: 0 };
  placeStack(layout, state.waste, wasteRef, waste.x, waste.y, 1);
  layout.piles.push({ ref: wasteRef, slot: waste, drop: grow(waste, f.gap), label: '' });
  placeColumns(layout, f, state.tableau, '', false);
  return layout;
}

/** Maze: space between cells, in card widths. */
const MAZE_GAP = 0.08;

function mazeCardWidth(cols: number, innerW: number, innerH: number): number {
  const rows = CELLS / cols;
  const byWidth = innerW / (cols + (cols - 1) * MAZE_GAP);
  const byHeight = innerH / ((rows + (rows - 1) * MAZE_GAP) * ASPECT);
  return Math.max(24, Math.floor(Math.min(byWidth, byHeight)));
}

function layoutMaze(state: MazeState, width: number, height: number): Layout {
  const pad = padFor(width, height);
  const innerW = width - 2 * pad;
  const innerH = height - 2 * pad;

  // Always 9 across, as the game is dealt: the rows join up, so this is only how it looks, but it is the look she knows.
  const cols = MAZE_ROW_LENGTH;
  const cw = mazeCardWidth(cols, innerW, innerH);

  const rows = CELLS / cols;
  const ch = Math.round(cw * ASPECT);
  const gap = Math.round(cw * MAZE_GAP);
  const gridW = cols * cw + (cols - 1) * gap;
  const gridH = rows * ch + (rows - 1) * gap;
  const left = Math.round((width - gridW) / 2);
  const topY = Math.round((height - gridH) / 2);

  const layout = emptyLayout(cw, ch, { x: left, y: topY });
  state.cells.forEach((card, i) => {
    const x = left + (i % cols) * (cw + gap);
    const y = topY + Math.floor(i / cols) * (ch + gap);
    const ref: PileRef = { kind: 'tableau', index: i };
    if (card) {
      layout.cards.set(card.id, { x, y, z: 1, up: true, ref, index: 0 });
    } else {
      const slot = cardBox(x, y, cw, ch);
      layout.piles.push({ ref, slot, drop: grow(slot, gap / 2), label: '' });
    }
  });
  return layout;
}

function layoutSpider(state: SpiderState, width: number, height: number): Layout {
  const f = columnFrame(width, height, state.columns, SPIDER_DEPTH, 1, 1);
  const stock = f.right[0];
  const layout = emptyLayout(f.cw, f.ch, stock);

  // Stock, on the right as in Klondike: one stack per deal left, each a little further left than the
  // one below it (or further down, in a side strip), so she can see how many deals remain.
  let groupX = Math.round(f.cw * 0.1);
  let groupY = 0;
  if (f.side) {
    groupX = 0;
    groupY = Math.round(f.ch * 0.1);
  }
  const stockRef: PileRef = { kind: 'stock', index: 0 };
  state.stock.forEach((card, index) => {
    const group = Math.floor(index / state.columns);
    layout.cards.set(card.id, { x: stock.x - group * groupX, y: stock.y + group * groupY, z: 1 + index, up: false, ref: stockRef, index });
  });
  layout.piles.push({ ref: stockRef, slot: stock, drop: null, label: '' });
  const deals = dealsLeft(state);
  if (deals > 0) {
    const last = deals - 1;
    layout.badge = { x: stock.x - last * groupX, y: stock.y + last * groupY + f.ch, text: String(deals) };
  }

  // Completed runs, King showing: along the top row, or down the left-hand strip.
  state.done.forEach((run, i) => {
    let x: number;
    let y: number;
    if (f.side) {
      const stepY = Math.min(Math.round(f.ch * 0.3), (f.bottom - f.ch - f.pad) / (RUNS_TO_WIN - 1));
      x = f.left[0].x;
      y = Math.round(f.pad + i * stepY);
    } else {
      const firstX = f.columnX[0];
      const lastX = f.columnX[state.columns - 3];
      x = Math.round(firstX + (i * (lastX - firstX)) / (RUNS_TO_WIN - 1));
      y = f.pad;
    }
    const ref: PileRef = { kind: 'done', index: i };
    run.forEach((card, index) => {
      layout.cards.set(card.id, { x, y, z: 100 + i * 20 + (run.length - index), up: true, ref, index });
    });
  });

  placeColumns(layout, f, state.tableau, '', true);
  return layout;
}

// ---- Pyramid and TriPeaks -------------------------------------------------------------------

/** Card size for a table `unitsW` card widths wide and `unitsH` card heights tall. */
function fitCard(innerW: number, innerH: number, unitsW: number, unitsH: number): number {
  return Math.min(innerW / unitsW, innerH / unitsH / ASPECT);
}

/** The stock, waste and (Pyramid) done piles shared by the two pairing-up games. */
/** `turnsOver`: the empty stock turns the waste back over (Pyramid). TriPeaks never does, so it shows no mark. */
function placeSidePiles(
  layout: Layout,
  stock: Pile,
  waste: Pile,
  boxes: { stock: Box; waste: Box },
  grab: number,
  turnsOver: boolean,
): void {
  placeStock(layout, stock, boxes.stock);
  layout.piles.push({ ref: { kind: 'stock', index: 0 }, slot: boxes.stock, drop: null, label: stockLabel(stock, waste, turnsOver) });
  const wasteRef: PileRef = { kind: 'waste', index: 0 };
  placeStack(layout, waste, wasteRef, boxes.waste.x, boxes.waste.y, 1);
  layout.piles.push({ ref: wasteRef, slot: boxes.waste, drop: grow(boxes.waste, grab), label: '' });
}

function layoutPyramid(state: PyramidState, width: number, height: number): Layout {
  const pad = padFor(width, height);
  const innerW = width - 2 * pad;
  const innerH = height - 2 * pad;
  const pyramidUnitsW = PYRAMID_ROWS + (PYRAMID_ROWS - 1) * NEIGHBOUR_GAP;
  const pyramidUnitsH = (PYRAMID_ROWS - 1) * ROW_STEP + 1;
  // Beside: the done pile on the left, stock and waste in a strip on the right (as in Klondike).
  const besideCw = fitCard(innerW, innerH, pyramidUnitsW + 2 * (1 + 0.4), pyramidUnitsH);
  // Below: done, waste and stock in a row under the pyramid.
  const belowCw = fitCard(innerW, innerH, pyramidUnitsW, pyramidUnitsH + 0.3 + 1);
  const beside = besideCw >= belowCw;
  const cw = Math.max(30, Math.floor(Math.max(besideCw, belowCw)));
  const ch = Math.round(cw * ASPECT);
  const step = Math.round(cw * (1 + NEIGHBOUR_GAP));
  const rowDy = Math.round(ch * ROW_STEP);
  const pyramidW = (PYRAMID_ROWS - 1) * step + cw;
  const pyramidH = (PYRAMID_ROWS - 1) * rowDy + ch;

  let left: number;
  let stockBox: Box;
  let wasteBox: Box;
  let doneBox: Box;
  if (beside) {
    const sep = Math.round(cw * 0.4);
    const total = cw + sep + pyramidW + sep + cw;
    const x0 = Math.round((width - total) / 2);
    left = x0 + cw + sep;
    const stripX = x0 + total - cw;
    stockBox = cardBox(stripX, pad, cw, ch);
    wasteBox = cardBox(stripX, pad + ch + Math.round(ch * STRIP_ROW_GAP), cw, ch);
    doneBox = cardBox(x0, pad, cw, ch);
  } else {
    left = Math.round((width - pyramidW) / 2);
    const gap = Math.round(cw * 0.3);
    const x0 = Math.round((width - (3 * cw + 2 * gap)) / 2);
    const y = pad + pyramidH + Math.round(ch * 0.3);
    doneBox = cardBox(x0, y, cw, ch);
    wasteBox = cardBox(x0 + cw + gap, y, cw, ch);
    stockBox = cardBox(x0 + 2 * (cw + gap), y, cw, ch);
  }
  const layout = emptyLayout(cw, ch, stockBox);

  state.tableau.forEach((pile, position) => {
    const card = pile[0];
    if (!card) {
      return;
    }
    const { row, k } = pyramidRowOf(position);
    const x = left + Math.round((k + (PYRAMID_ROWS - 1 - row) / 2) * step);
    const y = pad + row * rowDy;
    const ref: PileRef = { kind: 'tableau', index: position };
    layout.cards.set(card.id, { x, y, z: 10 + row, up: card.up, ref, index: 0 });
    if (isFree(state, position)) {
      layout.piles.push({ ref, slot: null, drop: cardBox(x, y, cw, ch), label: '' });
    }
  });

  const grab = Math.round(cw * 0.1);
  placeSidePiles(layout, state.stock, state.waste, { stock: stockBox, waste: wasteBox }, grab, true);
  const doneRef: PileRef = { kind: 'done', index: 0 };
  placeStack(layout, state.done, doneRef, doneBox.x, doneBox.y, 1);
  layout.piles.push({ ref: doneRef, slot: doneBox, drop: grow(doneBox, grab), label: '' });
  return layout;
}

/** Horizontal position of a TriPeaks card, in steps of one card (plus its gap) from the left. */
function peaksColumn(row: number, k: number): number {
  if (row === 3) {
    return k;
  }
  if (row === 2) {
    return k + 0.5;
  }
  if (row === 1) {
    return 3 * Math.floor(k / 2) + (k % 2) + 1;
  }
  return 3 * k + 1.5;
}

function layoutTriPeaks(state: TriPeaksState, width: number, height: number): Layout {
  const pad = padFor(width, height);
  const innerW = width - 2 * pad;
  const innerH = height - 2 * pad;
  const peaksUnitsW = 10 + 9 * NEIGHBOUR_GAP;
  const peaksUnitsH = 3 * ROW_STEP + 1;
  // Below: waste and stock side by side under the peaks. Beside: stacked in a strip on the right.
  const belowCw = fitCard(innerW, innerH, peaksUnitsW, peaksUnitsH + 0.3 + 1);
  const besideCw = fitCard(innerW, innerH, peaksUnitsW + 1 + 0.4, peaksUnitsH);
  const beside = besideCw > belowCw * SWITCH_GAIN;
  let best = belowCw;
  if (beside) {
    best = besideCw;
  }
  const cw = Math.max(30, Math.floor(best));
  const ch = Math.round(cw * ASPECT);
  const step = Math.round(cw * (1 + NEIGHBOUR_GAP));
  const rowDy = Math.round(ch * ROW_STEP);
  const peaksW = 9 * step + cw;

  let left: number;
  let stockBox: Box;
  let wasteBox: Box;
  if (beside) {
    const sep = Math.round(cw * 0.4);
    left = Math.round((width - (peaksW + sep + cw)) / 2);
    const stripX = left + peaksW + sep;
    stockBox = cardBox(stripX, pad, cw, ch);
    wasteBox = cardBox(stripX, pad + ch + Math.round(ch * STRIP_ROW_GAP), cw, ch);
  } else {
    left = Math.round((width - peaksW) / 2);
    const y = pad + 3 * rowDy + ch + Math.round(ch * 0.3);
    const middle = Math.round(width / 2);
    const gap = Math.round(cw * 0.15);
    wasteBox = cardBox(middle - gap - cw, y, cw, ch);
    stockBox = cardBox(middle + gap, y, cw, ch);
  }
  const layout = emptyLayout(cw, ch, stockBox);

  state.tableau.forEach((pile, position) => {
    const card = pile[0];
    if (!card) {
      return;
    }
    const { row, k } = peaksRowOf(position);
    const x = left + Math.round(peaksColumn(row, k) * step);
    const y = pad + row * rowDy;
    layout.cards.set(card.id, { x, y, z: 10 + row, up: card.up, ref: { kind: 'tableau', index: position }, index: 0 });
  });

  placeSidePiles(layout, state.stock, state.waste, { stock: stockBox, waste: wasteBox }, Math.round(cw * 0.15), false);
  return layout;
}

// ---- Mahjong --------------------------------------------------------------------------------

/** Mahjong tiles are squarer than cards, which leaves more room for the picture. */
const TILE_ASPECT = 1.2;
/** Each layer is drawn this far up and to the left (in tile widths), so the stack looks raised. */
const LAYER_SHIFT = 0.08;
/**
 * Where matched tiles pile up, in half tiles: wide, in the empty corner beside the right wing;
 * tall, in the top-right corner, half a tile clear of the stack so it doesn't look like part of it.
 */
const DONE_SPOT: Record<MahjongShape, { x: number; y: number }> = { wide: { x: 17, y: 1 }, tall: { x: 10, y: -3 } };

/** The table's extent in half tiles (matched pile included), and the tile width that fits the screen. */
interface TableFit {
  minX: number;
  minY: number;
  tilesW: number;
  tilesH: number;
  pad: number;
  cw: number;
}

function fitTable(shape: MahjongShape, width: number, height: number): TableFit {
  const xs = [...MAHJONG_LAYOUTS[shape].map((p) => p.x), DONE_SPOT[shape].x];
  const ys = [...MAHJONG_LAYOUTS[shape].map((p) => p.y), DONE_SPOT[shape].y];
  const minX = Math.min(...xs);
  const minY = Math.min(...ys);
  const tilesW = (Math.max(...xs) + 2 - minX) / 2;
  const tilesH = (Math.max(...ys) + 2 - minY) / 2;
  const pad = padFor(width, height);
  // Room for the raised edge of the bottom layer along the right and bottom.
  const unitsW = tilesW + LAYER_SHIFT;
  const unitsH = tilesH * TILE_ASPECT + LAYER_SHIFT;
  const cw = Math.max(20, Math.floor(Math.min((width - 2 * pad) / unitsW, (height - 2 * pad) / unitsH)));
  return { minX, minY, tilesW, tilesH, pad, cw };
}

/** The shape that gives the biggest tiles on this screen: tall when held upright, wide when held sideways. */
export function bestMahjongShape(width: number, height: number): MahjongShape {
  if (fitTable('tall', width, height).cw > fitTable('wide', width, height).cw) {
    return 'tall';
  }
  return 'wide';
}

function layoutMahjong(state: MahjongState, width: number, height: number): Layout {
  const fit = fitTable(state.shape, width, height);
  const cw = fit.cw;
  const ch = Math.round(cw * TILE_ASPECT);
  const shift = Math.round(cw * LAYER_SHIFT);
  const tableW = Math.round(fit.tilesW * cw) + shift;
  const tableH = Math.round(fit.tilesH * ch) + shift;
  const left = Math.round((width - tableW) / 2);
  const top = fit.pad + Math.max(0, Math.round((height - 2 * fit.pad - tableH) / 2));
  const x = (half: number, layer: number) => left + Math.round(((half - fit.minX) / 2) * cw) - layer * shift;
  const y = (half: number, layer: number) => top + Math.round(((half - fit.minY) / 2) * ch) - layer * shift;

  // New tiles rise in from the bottom middle of the screen.
  const layout = emptyLayout(cw, ch, { x: Math.round((width - cw) / 2), y: height });

  state.tableau.forEach((pile, position) => {
    const tile = pile[0];
    if (!tile) {
      return;
    }
    const spot = MAHJONG_LAYOUTS[state.shape][position];
    const tx = x(spot.x, spot.layer);
    const ty = y(spot.y, spot.layer);
    // Later rows, columns and layers are drawn on top, which hides each tile's raised edge
    // wherever a neighbour sits against it. Both shapes fit within 500 per layer.
    const z = 10 + spot.layer * 500 + (spot.y - fit.minY) * 24 + (spot.x - fit.minX);
    const ref: PileRef = { kind: 'tableau', index: position };
    const free = mahjongFree(state, position);
    layout.cards.set(tile.id, { x: tx, y: ty, z, up: true, ref, index: 0, blocked: !free });
    if (free) {
      layout.piles.push({ ref, slot: null, drop: cardBox(tx, ty, cw, ch), label: '' });
    }
  });

  const doneRef: PileRef = { kind: 'done', index: 0 };
  const doneX = x(DONE_SPOT[state.shape].x, 0);
  const doneY = y(DONE_SPOT[state.shape].y, 0);
  state.done.forEach((tile, i) => {
    layout.cards.set(tile.id, { x: doneX, y: doneY, z: 2100 + i, up: true, ref: doneRef, index: i });
  });
  return layout;
}

export function layoutGame(state: GameState, width: number, height: number, options: PlayOptions = DEFAULT_PLAY): Layout {
  switch (state.game) {
    case 'klondike':
      return layoutKlondike(state, width, height, options);
    case 'spider':
      return layoutSpider(state, width, height);
    case 'freecell':
      return layoutFreeCell(state, width, height);
    case 'yukon':
      return layoutYukon(state, width, height, options);
    case 'golf':
      return layoutGolf(state, width, height);
    case 'maze':
      return layoutMaze(state, width, height);
    case 'pyramid':
      return layoutPyramid(state, width, height);
    case 'tripeaks':
      return layoutTriPeaks(state, width, height);
    case 'mahjong':
      return layoutMahjong(state, width, height);
    case 'mines':
    case 'paths':
    case 'pairs':
    case 'sudoku':
    case 'nonogram':
    case 'wordsearch':
    case 'peg':
    case 'bales':
    case 'tractor':
    case 'veg':
    case 'sheepdog':
    case 'fourrow':
    case 'reversi':
    case 'dots':
    case 'morris':
    case 'backgammon':
    case 'noughts':
    case 'dominoes':
    case 'corn':
    case 'jigsaw':
    case 'spot':
      // No cards: these games are drawn by their own views (src/ui/views.ts).
      return emptyLayout(0, 0, { x: 0, y: 0 });
  }
}

// ---- Mole Hunt ------------------------------------------------------------------------------

/**
 * Room the Dig / Flag bar takes under the field (with the gap above it), or beside it on a short,
 * wide screen. The view measures the real height under the field, which grows if the bar wraps.
 */
export const MINES_BAR = { below: 72, beside: 166 };
/** The padding round the whole field area (.mines). */
const MINES_PAD = 8;
/** The field's own border of grass (.mines-field padding), both sides together. */
const MINES_FRAME = 8;
/** Squares stop growing here, so a small field on a big tablet doesn't look like a toy. */
const MINES_MAX_SQUARE = 68;

export interface MinesFit {
  /** Width and height of one square, in px. */
  square: number;
  /** True when the bar goes beside the field rather than under it. */
  barBeside: boolean;
}

/** The biggest squares that fit a field of `rows` × `cols` on the table, with the bar wherever it leaves them biggest. */
export function fitMines(
  rows: number,
  cols: number,
  width: number,
  height: number,
  bar: { below: number; beside: number } = MINES_BAR,
): MinesFit {
  const innerW = width - 2 * MINES_PAD - MINES_FRAME;
  const innerH = height - 2 * MINES_PAD - MINES_FRAME;
  const below = Math.floor(Math.min(innerW / cols, (innerH - bar.below) / rows));
  const beside = Math.floor(Math.min((innerW - bar.beside) / cols, innerH / rows));
  if (beside > below) {
    return { square: Math.max(12, Math.min(beside, MINES_MAX_SQUARE)), barBeside: true };
  }
  return { square: Math.max(12, Math.min(below, MINES_MAX_SQUARE)), barBeside: false };
}

/** True when a long field gets bigger squares with its long side running down the screen. */
export function bestMinesUpright(long: number, short: number, width: number, height: number): boolean {
  return fitMines(long, short, width, height).square > fitMines(short, long, width, height).square;
}

export function overlap(a: Box, b: Box): number {
  const w = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
  const h = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
  if (w <= 0 || h <= 0) {
    return 0;
  }
  return w * h;
}
