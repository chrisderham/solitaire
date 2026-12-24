// Draws a Tile Paths board and turns taps into moves. The board sits on the card table in place of
// the cards; the app owns the game, the undo history and saving, exactly as for the card games.

import { colsOf, kindAt, path, remove, rowsOf, tilesLeft, type PathsState, type Point } from '../core/paths';
import { wordsOf } from './i18n';
import { PATHS_WORDS } from './words/paths';
import { tileIcon } from './tiles';
import type { GameView, ViewHost } from './views';
import { stillTap } from './tap';
import './paths.css';

/** Room kept round the board inside the table. */
const PAD = 6;
/** A tile is never narrower than this fraction of its height, or wider than the other. */
const MIN_RATIO = 0.72;
const MAX_RATIO = 0.95;
/** The joining line stays on screen this long. */
const LINE_MS = 350;

export interface PathsFit {
  /** Width and height of one square, margin squares included. */
  cw: number;
  ch: number;
}

/**
 * The biggest squares that fit a board of `rows` by `cols` plus a one-square margin all round inside
 * a table `width` by `height`. Squares are a little taller than wide, like Mahjong tiles, but give
 * way either side to use the room.
 */
export function fitPaths(rows: number, cols: number, width: number, height: number): PathsFit {
  const cwMax = Math.max(1, (width - 2 * PAD) / (cols + 2));
  const chMax = Math.max(1, (height - 2 * PAD) / (rows + 2));
  let cw = cwMax;
  let ch = chMax;
  if (cwMax / chMax > MAX_RATIO) {
    cw = chMax * MAX_RATIO;
  } else if (cwMax / chMax < MIN_RATIO) {
    ch = cwMax / MIN_RATIO;
  }
  return { cw: Math.max(1, Math.floor(cw)), ch: Math.max(1, Math.floor(ch)) };
}

interface Press {
  pointerId: number;
  cell: number;
  x: number;
  y: number;
}

const SVG_NS = 'http://www.w3.org/2000/svg';

export class PathsView implements GameView<PathsState> {
  private readonly el: HTMLElement;
  private readonly boardEl: HTMLElement;
  private readonly leftEl: HTMLElement;
  private readonly lineEl: SVGSVGElement;
  private tiles: HTMLElement[] = [];
  private state: PathsState | null = null;
  private selected = -1;
  private press: Press | null = null;
  private lineTimer = 0;
  private cw = 0;
  private ch = 0;

  constructor(
    table: HTMLElement,
    private readonly host: ViewHost,
  ) {
    this.el = document.createElement('div');
    this.el.className = 'paths';
    this.el.hidden = true;
    this.el.innerHTML = `
      <div class="paths-board" role="grid">
        <div class="paths-left" aria-live="polite"></div>
        <svg class="paths-line" aria-hidden="true"></svg>
      </div>`;
    table.appendChild(this.el);
    this.boardEl = this.el.querySelector('.paths-board') as HTMLElement;
    this.leftEl = this.el.querySelector('.paths-left') as HTMLElement;
    this.lineEl = this.el.querySelector('.paths-line') as unknown as SVGSVGElement;

    // The card table listens for drags too; nothing here should reach it.
    for (const type of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel', 'click'] as const) {
      this.el.addEventListener(type, (e) => e.stopPropagation());
    }
    this.boardEl.addEventListener('pointerdown', (e) => this.onDown(e));
    this.boardEl.addEventListener('pointermove', (e) => this.onMove(e));
    this.boardEl.addEventListener('pointerup', (e) => this.onUp(e));
    this.boardEl.addEventListener('pointercancel', () => this.cancelPress());
    this.boardEl.addEventListener('pointerleave', () => this.cancelPress());
    this.boardEl.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  /** Draws `state`. */
  show(state: PathsState): void {
    const previous = this.state;
    const reshaped = !previous || previous.upright !== state.upright;
    this.state = state;
    this.el.hidden = false;
    if (reshaped || this.tiles.length !== state.tiles.length) {
      this.build(state);
    }
    if (this.selected >= 0 && kindAt(state, this.selected) < 0) {
      this.selected = -1;
    }
    this.size();
    this.drawTiles(state);
  }

  hide(): void {
    this.cancelPress();
    this.clearLine();
    this.selected = -1;
    this.el.hidden = true;
    this.state = null;
  }

  /** A brand new game: nothing is picked up. */
  reset(): void {
    this.selected = -1;
    this.clearLine();
    if (this.state) {
      this.drawTiles(this.state);
    }
  }

  /** Resizes to the table after a rotation or resize, and picks up a change of language. */
  relayout(): void {
    if (this.state) {
      this.size();
      this.drawTiles(this.state);
    }
  }

  private build(state: PathsState): void {
    const rows = rowsOf(state.upright);
    const cols = colsOf(state.upright);
    const tiles: HTMLElement[] = [];
    for (let cell = 0; cell < rows * cols; cell++) {
      const tile = document.createElement('div');
      tile.className = 'ptile';
      tile.dataset.cell = String(cell);
      tile.style.setProperty('--r', String(Math.floor(cell / cols) + 1));
      tile.style.setProperty('--c', String((cell % cols) + 1));
      tiles.push(tile);
    }
    this.boardEl.querySelectorAll('.ptile').forEach((old) => old.remove());
    this.boardEl.prepend(...tiles);
    this.tiles = tiles;
    this.selected = -1;
    this.clearLine();
  }

  private size(): void {
    const state = this.state;
    const table = this.el.parentElement;
    if (!state || !table) {
      return;
    }
    const rows = rowsOf(state.upright);
    const cols = colsOf(state.upright);
    const fit = fitPaths(rows, cols, table.clientWidth, table.clientHeight);
    this.cw = fit.cw;
    this.ch = fit.ch;
    const style = this.boardEl.style;
    style.width = `${(cols + 2) * fit.cw}px`;
    style.height = `${(rows + 2) * fit.ch}px`;
    style.setProperty('--cw', `${fit.cw}px`);
    style.setProperty('--ch', `${fit.ch}px`);
    // Leaves room beside each tile for its raised edge.
    style.setProperty('--gap', `${Math.max(3, Math.round(fit.cw * 0.1))}px`);
  }

  private drawTiles(state: PathsState): void {
    for (let cell = 0; cell < this.tiles.length; cell++) {
      const tile = this.tiles[cell];
      const kind = kindAt(state, cell);
      if (kind < 0) {
        tile.classList.add('gone');
        tile.classList.remove('selected', 'pressed');
        tile.removeAttribute('data-kind');
        if (tile.firstChild) {
          tile.replaceChildren();
        }
        continue;
      }
      tile.classList.remove('gone');
      if (tile.dataset.kind !== String(kind)) {
        tile.dataset.kind = String(kind);
        tile.innerHTML = tileIcon(kind);
      }
      tile.classList.toggle('selected', cell === this.selected);
    }
    const words = wordsOf(PATHS_WORDS);
    this.boardEl.setAttribute('aria-label', words.board);
    this.leftEl.textContent = words.left(tilesLeft(state));
  }

  private cellAt(e: Event): number {
    const tile = (e.target as Element).closest<HTMLElement>('[data-cell]');
    if (!tile) {
      return -1;
    }
    return Number(tile.dataset.cell);
  }

  private onDown(e: PointerEvent): void {
    if (!e.isPrimary || this.press || this.host.busy()) {
      return;
    }
    if (e.pointerType === 'mouse' && e.button !== 0) {
      return;
    }
    const cell = this.cellAt(e);
    if (cell < 0 || !this.state || kindAt(this.state, cell) < 0) {
      return;
    }
    this.press = { pointerId: e.pointerId, cell, x: e.clientX, y: e.clientY };
    this.tiles[cell]?.classList.add('pressed');
  }

  private onMove(e: PointerEvent): void {
    const press = this.press;
    if (press && e.pointerId === press.pointerId && !stillTap(press, e, this.tiles[press.cell])) {
      this.cancelPress();
    }
  }

  private onUp(e: PointerEvent): void {
    const press = this.press;
    if (!press || e.pointerId !== press.pointerId) {
      return;
    }
    this.cancelPress();
    if (this.host.busy()) {
      return;
    }
    this.tap(press.cell);
  }

  private cancelPress(): void {
    if (this.press) {
      this.tiles[this.press.cell]?.classList.remove('pressed');
      this.press = null;
    }
  }

  /** Picks up, puts down, or (on a matching tile that can be reached) takes the pair away. */
  private tap(cell: number): void {
    const state = this.state;
    if (!state || kindAt(state, cell) < 0) {
      return;
    }
    const first = this.selected;
    if (first === cell) {
      this.select(-1);
      return;
    }
    if (first >= 0 && kindAt(state, first) === kindAt(state, cell)) {
      const line = path(state, first, cell);
      if (line) {
        this.drawLine(line);
        if (this.host.play<PathsState>('paths', (s) => remove(s, first, cell))) {
          this.selected = -1;
        } else {
          this.clearLine();
          this.nope(cell);
        }
        return;
      }
    }
    this.select(cell);
  }

  private select(cell: number): void {
    this.selected = cell;
    if (this.state) {
      this.drawTiles(this.state);
    }
  }

  /** Draws the joining line over the board for a moment. */
  private drawLine(points: readonly Point[]): void {
    const gap = Math.max(3, Math.round(this.cw * 0.1));
    const coords = points
      .map(([r, c]) => `${(c + 1) * this.cw + (this.cw - gap) / 2},${(r + 1) * this.ch + (this.ch - gap) / 2}`)
      .join(' ');
    this.lineEl.replaceChildren();
    for (const cls of ['outline', 'stroke']) {
      const line = document.createElementNS(SVG_NS, 'polyline');
      line.setAttribute('class', cls);
      line.setAttribute('points', coords);
      this.lineEl.appendChild(line);
    }
    window.clearTimeout(this.lineTimer);
    this.lineTimer = window.setTimeout(() => this.clearLine(), LINE_MS);
  }

  private clearLine(): void {
    window.clearTimeout(this.lineTimer);
    this.lineEl.replaceChildren();
  }

  /** A little shake for a tap that does nothing. */
  private nope(cell: number): void {
    const tile = this.tiles[cell];
    if (!tile) {
      return;
    }
    tile.classList.remove('nope');
    void tile.offsetWidth;
    tile.classList.add('nope');
  }
}
