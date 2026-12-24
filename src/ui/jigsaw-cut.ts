// How a jigsaw is cut, and how big its board and tray are. Pure sums, so they can be tested without a screen.

import { mulberry32 } from '../core/cards';

/** A piece's knobs reach this far past its square, as a share of its shorter side. */
export const KNOB = 0.27;

type Point = readonly [number, number];
/** Three curves, each two handles and an end, from the start of an edge (along it, and out from it). */
type Edge = readonly Point[];

export interface Cut {
  readonly cols: number;
  readonly rows: number;
  /** The edges under each row but the last, left to right. */
  readonly across: readonly (readonly Edge[])[];
  /** The edges to the right of each piece but the last of a row, top to bottom. */
  readonly down: readonly (readonly Edge[])[];
}

/** Half the width of a knob's neck, as a share of the piece's shorter side. */
const NECK = 0.092;
/** How far each knob may wander from the plain one, so no two pieces are quite alike. */
const WANDER = 0.022;

/** One edge with a knob, for a side `length` long (in shorter sides). The first point is always 0, 0. */
function knob(random: () => number, length: number): Edge {
  const some = () => (random() * 2 - 1) * WANDER;
  let way = 1;
  if (random() < 0.5) {
    way = -1;
  }
  const [a, b, c, d, e] = [some(), some() * 2.5, some(), some(), some()];
  const middle = length / 2 + b;
  const points: Point[] = [
    [length * 0.2, a],
    [middle + d, -NECK + c],
    [middle - NECK, NECK + c],
    [middle - 2 * NECK - d, 3 * NECK + c],
    [middle + 2 * NECK - d, 3 * NECK + c],
    [middle + NECK, NECK + c],
    [middle + d, -NECK + c],
    [length * 0.8, e],
    [length, 0],
  ];
  return points.map(([x, y]): Point => [x, y * way]);
}

/** Cuts a picture into `cols` by `rows` pieces, each `cellW` by `cellH` (any unit: only their proportion matters). */
export function cutPieces(seed: number, cols: number, rows: number, cellW: number, cellH: number): Cut {
  const random = mulberry32(seed ^ 0x51f15e);
  const short = Math.min(cellW, cellH);
  const edges = (outer: number, inner: number, length: number) =>
    Array.from({ length: outer }, () => Array.from({ length: inner }, () => knob(random, length / short)));
  return { cols, rows, across: edges(rows - 1, cols, cellW), down: edges(rows, cols - 1, cellH) };
}

/** The same edge walked from its other end. */
function backwards(edge: Edge): Edge {
  const all: Point[] = [[0, 0], ...edge];
  return all.reverse().slice(1);
}

/**
 * The outline of one piece as an SVG path, with the corner of its square at `KNOB` shorter sides from the
 * left and top, so the whole piece fits in a box that much bigger all round.
 */
export function piecePath(cut: Cut, piece: number, cellW: number, cellH: number): string {
  const col = piece % cut.cols;
  const row = Math.floor(piece / cut.cols);
  const short = Math.min(cellW, cellH);
  const left = KNOB * short;
  const top = KNOB * short;
  const n = (value: number) => Math.round(value * 100) / 100;
  // Edges run left to right or top to bottom from the corner given; `turned` ones go down the page.
  const side = (edge: Edge | undefined, x: number, y: number, turned: boolean, back: boolean, endX: number, endY: number) => {
    if (!edge) {
      return `L${n(endX)} ${n(endY)}`;
    }
    let points = edge;
    if (back) {
      points = backwards(edge);
    }
    let d = '';
    points.forEach(([along, out], i) => {
      let px = x + along * short;
      let py = y + out * short;
      if (turned) {
        px = x + out * short;
        py = y + along * short;
      }
      if (i % 3 === 0) {
        d += 'C';
      } else {
        d += ' ';
      }
      d += `${n(px)} ${n(py)}`;
    });
    return d;
  };
  const right = left + cellW;
  const bottom = top + cellH;
  return (
    `M${n(left)} ${n(top)}` +
    side(cut.across[row - 1]?.[col], left, top, false, false, right, top) +
    side(cut.down[row]?.[col], right, top, true, false, right, bottom) +
    side(cut.across[row]?.[col], left, bottom, false, true, left, bottom) +
    side(cut.down[row]?.[col - 1], left, top, true, true, left, top) +
    'Z'
  );
}

/** Space kept round everything. */
export const JIGSAW_PAD = 8;
/** The gap between the board, the tray and the buttons. */
export const JIGSAW_GAP = 10;
/** The row of buttons under the tray. */
export const JIGSAW_BAR = 50;
/** Each piece in the tray has this much room, measured in pieces, so knobs don't get in the way. */
const PITCH = 1.44;
/** Pieces in the tray should be at least this much of their size on the board; bigger boards give way to it. */
const TRAY_SCALE = 0.74;

export interface JigsawFit {
  /** The size of a piece's square on the board. */
  readonly cellW: number;
  readonly cellH: number;
  /** The board's corner. */
  readonly boardX: number;
  readonly boardY: number;
  /** The tray: its box, its places across and down, and how much smaller pieces are in it. */
  readonly trayX: number;
  readonly trayY: number;
  readonly trayW: number;
  readonly trayH: number;
  readonly trayCols: number;
  readonly trayRows: number;
  readonly scale: number;
  /** The buttons sit under the tray. */
  readonly barX: number;
  readonly barY: number;
  readonly barW: number;
  /** The tray is beside the board, not under it. */
  readonly beside: boolean;
}

/**
 * Whether a piece with its middle here was let go over the tray. One let go just inside the tray still reaches over
 * the board at full size, but it was meant for the tray, so the middle decides, not the edges.
 */
export function overTray(fit: JigsawFit, x: number, y: number): boolean {
  return x >= fit.trayX && x <= fit.trayX + fit.trayW && y >= fit.trayY && y <= fit.trayY + fit.trayH;
}

/** The biggest pieces that all fit in a tray of this size. */
function fitTray(count: number, width: number, height: number, cellW: number, cellH: number): { cols: number; rows: number; scale: number } {
  let best = { cols: count, rows: 1, scale: 0 };
  for (let cols = 1; cols <= count; cols++) {
    const rows = Math.ceil(count / cols);
    const scale = Math.min(1, width / (cols * cellW * PITCH), height / (rows * cellH * PITCH));
    if (scale > best.scale) {
      best = { cols, rows, scale };
    }
  }
  return best;
}

/**
 * The biggest board with a tray that shows every piece at a size to match, beside the board or under it.
 * `ratio` is the picture's width over its height. Null when there is no room at all.
 */
export function fitJigsaw(cols: number, rows: number, ratio: number, width: number, height: number): JigsawFit | null {
  const count = cols * rows;
  const innerW = width - 2 * JIGSAW_PAD;
  const innerH = height - 2 * JIGSAW_PAD;
  let best: JigsawFit | null = null;
  let bestScore = -1;
  for (const beside of [true, false]) {
    const most = Math.min(innerW, innerH * ratio);
    for (let boardW = Math.floor(most); boardW > most * 0.3; boardW -= 4) {
      const cellW = boardW / cols;
      const cellH = boardW / ratio / rows;
      const boardH = boardW / ratio;
      let trayW = innerW;
      let trayH = innerH - boardH - 2 * JIGSAW_GAP - JIGSAW_BAR;
      if (beside) {
        trayW = innerW - boardW - JIGSAW_GAP;
        trayH = innerH - JIGSAW_GAP - JIGSAW_BAR;
      }
      if (trayW < 60 || trayH < 40) {
        continue;
      }
      const tray = fitTray(count, trayW - 8, trayH - 8, cellW, cellH);
      const short = Math.min(cellW, cellH);
      const score = Math.min(short, (short * tray.scale) / TRAY_SCALE);
      if (score <= bestScore) {
        continue;
      }
      bestScore = score;
      let boardX = JIGSAW_PAD + (innerW - boardW) / 2;
      let boardY = JIGSAW_PAD;
      let trayX = JIGSAW_PAD;
      let trayY = JIGSAW_PAD + boardH + JIGSAW_GAP;
      if (beside) {
        boardX = JIGSAW_PAD;
        boardY = JIGSAW_PAD + (innerH - boardH) / 2;
        trayX = JIGSAW_PAD + boardW + JIGSAW_GAP;
        trayY = JIGSAW_PAD;
      }
      best = {
        cellW,
        cellH,
        boardX,
        boardY,
        trayX,
        trayY,
        trayW,
        trayH,
        trayCols: tray.cols,
        trayRows: tray.rows,
        scale: tray.scale,
        barX: trayX,
        barY: height - JIGSAW_PAD - JIGSAW_BAR,
        barW: trayW,
        beside,
      };
    }
  }
  return best;
}
