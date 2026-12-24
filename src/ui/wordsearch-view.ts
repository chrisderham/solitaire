// Word Search: draws the square of letters, a coloured band over every word found, and the list of
// words to find, and turns a drag along a word (or a tap on its first letter, then its last) into a
// move. The rules and the hidden words are in src/core/wordsearch.ts.

import { cellsOf, find, isFound, lineBetween, type WordSearchState } from '../core/wordsearch';
import { wordsOf } from './i18n';
import type { GameView, ViewHost } from './views';
import { WORD_SEARCH_WORDS } from './words/wordsearch';
import './wordsearch.css';

/** Space kept round everything (.wsearch padding in wordsearch.css). */
const PAD = 8;
/** Sideways, the list sits beside the letters in a column this wide (with the gap to it). */
export const LIST_BESIDE = 236;
/** Letters never get bigger than this, so an easy square on a big tablet isn't huge. */
const MAX_CELL = 64;

/** One colour per word, in list order: soft enough that the letters show through. */
const BAND_COLOURS = ['#f4a261', '#7fb3d5', '#9ccc65', '#f2c14e', '#ce93d8', '#ef8a80', '#4db6ac', '#ffab91', '#9fa8da', '#d4a373'];

/** The letter size that fits a square of `size` letters, with the list below or beside it. */
export function fitWordSearch(size: number, width: number, height: number, sideways: boolean, listBelow: number): number {
  const innerW = width - 2 * PAD;
  const innerH = height - 2 * PAD;
  let side: number;
  if (sideways) {
    side = Math.min(innerW - LIST_BESIDE, innerH);
  } else {
    side = Math.min(innerW, innerH - listBelow);
  }
  return Math.max(16, Math.min(MAX_CELL, Math.floor(side / size)));
}

/**
 * The square a finger at (`row`, `col`) points to, read along the nearest of the eight directions
 * from `start`, so a slightly wobbly drag still follows a straight line. Stays inside the grid.
 */
export function snapEnd(size: number, start: number, row: number, col: number): number {
  const startRow = Math.floor(start / size);
  const startCol = start % size;
  const dRow = row - startRow;
  const dCol = col - startCol;
  if (dRow === 0 && dCol === 0) {
    return start;
  }
  const angle = Math.round(Math.atan2(dRow, dCol) / (Math.PI / 4));
  const stepRow = Math.round(Math.sin((angle * Math.PI) / 4));
  const stepCol = Math.round(Math.cos((angle * Math.PI) / 4));
  let steps = Math.max(Math.abs(dRow), Math.abs(dCol));
  if (stepRow !== 0 && stepCol !== 0) {
    steps = Math.round((Math.abs(dRow) + Math.abs(dCol)) / 2);
  }
  // Shorten the line until it ends inside the grid.
  while (steps > 0) {
    const endRow = startRow + stepRow * steps;
    const endCol = startCol + stepCol * steps;
    if (endRow >= 0 && endRow < size && endCol >= 0 && endCol < size) {
      return endRow * size + endCol;
    }
    steps--;
  }
  return start;
}

interface Drag {
  pointerId: number;
  start: number;
  end: number;
}

export class WordSearchView implements GameView<WordSearchState> {
  private readonly el: HTMLElement;
  private readonly gridEl: HTMLElement;
  private readonly bandsEl: SVGSVGElement;
  private readonly titleEl: HTMLElement;
  private readonly listEl: HTMLElement;
  private readonly countEl: HTMLElement;
  private cellEls: HTMLElement[] = [];
  private state: WordSearchState | null = null;
  /** What the letters on the table were built from: a new deal rebuilds them. */
  private dealt = '';
  private drag: Drag | null = null;
  /** A letter tapped on its own: the next tap on another letter makes the line between them. */
  private tapped: number | null = null;

  constructor(
    table: HTMLElement,
    private readonly host: ViewHost,
  ) {
    this.el = document.createElement('div');
    this.el.className = 'wsearch';
    this.el.hidden = true;
    this.el.innerHTML =
      '<div class="ws-board"><svg class="ws-bands" aria-hidden="true"></svg><div class="ws-grid" role="img"></div></div>' +
      '<div class="ws-side"><div class="ws-title"></div><ul class="ws-list"></ul><div class="ws-count" aria-live="polite"></div></div>';
    table.appendChild(this.el);
    this.gridEl = this.el.querySelector('.ws-grid') as HTMLElement;
    this.bandsEl = this.el.querySelector('.ws-bands') as SVGSVGElement;
    this.titleEl = this.el.querySelector('.ws-title') as HTMLElement;
    this.listEl = this.el.querySelector('.ws-list') as HTMLElement;
    this.countEl = this.el.querySelector('.ws-count') as HTMLElement;

    // The card table listens for drags too; nothing here should reach it.
    for (const type of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel', 'click'] as const) {
      this.el.addEventListener(type, (e) => e.stopPropagation());
    }
    this.gridEl.addEventListener('pointerdown', (e) => this.onDown(e));
    this.gridEl.addEventListener('pointermove', (e) => this.onMove(e));
    this.gridEl.addEventListener('pointerup', (e) => this.onUp(e));
    this.gridEl.addEventListener('pointercancel', () => this.cancel());
    this.gridEl.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  show(state: WordSearchState): void {
    this.el.hidden = false;
    const deal = `${state.seed}:${state.grid}`;
    if (deal !== this.dealt) {
      this.cancel();
      this.build(state);
      this.dealt = deal;
    }
    this.state = state;
    this.drawList(state);
    this.drawBands();
    this.size();
  }

  hide(): void {
    this.cancel();
    this.el.hidden = true;
    this.state = null;
  }

  reset(): void {
    this.cancel();
    this.dealt = '';
  }

  relayout(): void {
    if (this.state) {
      this.drawList(this.state);
      this.size();
    }
  }

  private build(state: WordSearchState): void {
    const cells: HTMLElement[] = [];
    for (let i = 0; i < state.grid.length; i++) {
      const cell = document.createElement('div');
      cell.className = 'ws-cell';
      cell.textContent = state.grid[i];
      cells.push(cell);
    }
    this.gridEl.replaceChildren(...cells);
    this.cellEls = cells;
    this.el.style.setProperty('--size', String(state.size));
    this.bandsEl.setAttribute('viewBox', `0 0 ${state.size} ${state.size}`);
    this.listEl.innerHTML = state.words.map((word, i) => `<li data-i="${i}"><i style="background:${colour(i)}"></i>${word.word}</li>`).join('');
  }

  private drawList(state: WordSearchState): void {
    const words = wordsOf(WORD_SEARCH_WORDS);
    this.titleEl.textContent = state.title;
    this.gridEl.setAttribute('aria-label', words.grid);
    let found = 0;
    this.listEl.querySelectorAll<HTMLElement>('li').forEach((li) => {
      const done = isFound(state, Number(li.dataset.i));
      li.classList.toggle('found', done);
      if (done) {
        found++;
      }
    });
    this.countEl.textContent = words.found(found, state.words.length);
  }

  /** A band over every word found, and one over the line being drawn. */
  private drawBands(): void {
    const state = this.state;
    if (!state) {
      return;
    }
    let svg = '';
    state.words.forEach((word, i) => {
      if (isFound(state, i)) {
        const cells = cellsOf(state.size, word);
        svg += band(state.size, cells[0], cells[cells.length - 1], colour(i), 'ws-found');
      }
    });
    const line = this.line();
    if (line) {
      svg += band(state.size, line.start, line.end, '#3a74a8', 'ws-picking');
    }
    this.bandsEl.innerHTML = svg;
    this.cellEls.forEach((cell, i) => cell.classList.toggle('ws-tapped', i === this.tapped && !this.drag));
  }

  /** The line being drawn now: a drag, or a letter tapped and waiting for its partner. */
  private line(): { start: number; end: number } | null {
    if (this.drag) {
      return { start: this.drag.start, end: this.drag.end };
    }
    if (this.tapped !== null) {
      return { start: this.tapped, end: this.tapped };
    }
    return null;
  }

  private size(): void {
    const state = this.state;
    const table = this.el.parentElement;
    if (!state || !table) {
      return;
    }
    const sideways = table.clientWidth >= table.clientHeight;
    this.el.classList.toggle('beside', sideways);
    const listBelow = this.el.querySelector<HTMLElement>('.ws-side')!.offsetHeight + 12;
    const cell = fitWordSearch(state.size, table.clientWidth, table.clientHeight, sideways, listBelow);
    this.el.style.setProperty('--cell', `${cell}px`);
  }

  /** The letter under a finger: kept inside the square when `clamp`, else null when it is off it. */
  private cellAt(x: number, y: number, clamp: boolean): { row: number; col: number } | null {
    const state = this.state;
    if (!state) {
      return null;
    }
    const rect = this.gridEl.getBoundingClientRect();
    const cell = rect.width / state.size;
    let row = Math.floor((y - rect.top) / cell);
    let col = Math.floor((x - rect.left) / cell);
    if (clamp) {
      row = Math.max(0, Math.min(state.size - 1, row));
      col = Math.max(0, Math.min(state.size - 1, col));
    } else if (row < 0 || row >= state.size || col < 0 || col >= state.size) {
      return null;
    }
    return { row, col };
  }

  private onDown(e: PointerEvent): void {
    if (!e.isPrimary || this.drag || this.host.busy() || !this.state) {
      return;
    }
    if (e.pointerType === 'mouse' && e.button !== 0) {
      return;
    }
    const at = this.cellAt(e.clientX, e.clientY, false);
    if (!at) {
      return;
    }
    const cell = at.row * this.state.size + at.col;
    this.gridEl.setPointerCapture?.(e.pointerId);
    this.drag = { pointerId: e.pointerId, start: cell, end: cell };
    this.drawBands();
  }

  private onMove(e: PointerEvent): void {
    const drag = this.drag;
    const state = this.state;
    if (!drag || !state || e.pointerId !== drag.pointerId) {
      return;
    }
    const at = this.cellAt(e.clientX, e.clientY, true);
    if (!at) {
      return;
    }
    const end = snapEnd(state.size, drag.start, at.row, at.col);
    if (end !== drag.end) {
      drag.end = end;
      this.drawBands();
    }
  }

  private onUp(e: PointerEvent): void {
    const drag = this.drag;
    if (!drag || e.pointerId !== drag.pointerId) {
      return;
    }
    this.drag = null;
    if (this.host.busy()) {
      this.tapped = null;
      this.drawBands();
      return;
    }
    // No word has only two letters: a slide to the next one is a tap that slipped.
    const line = this.state && lineBetween(this.state.size, drag.start, drag.end);
    if (line && line.length > 2) {
      // A drag along the letters.
      this.tapped = null;
      this.tryLine(drag.start, drag.end);
      return;
    }
    // A tap: the first letter of a line, or the last one if a first is waiting.
    const first = this.tapped;
    if (first === null || !this.state) {
      this.tapped = drag.start;
    } else if (first === drag.start) {
      this.tapped = null;
    } else if (lineBetween(this.state.size, first, drag.start)) {
      this.tapped = null;
      this.tryLine(first, drag.start);
      return;
    } else {
      this.tapped = drag.start;
    }
    this.drawBands();
  }

  private tryLine(start: number, end: number): void {
    const state = this.state;
    if (!state) {
      return;
    }
    if (this.host.play<WordSearchState>('wordsearch', (now) => find(now, start, end))) {
      return;
    }
    // Not a word on the list: show the line for a moment, then let it fade.
    this.drawBands();
    const miss = band(state.size, start, end, '#c0392b', 'ws-miss');
    this.bandsEl.insertAdjacentHTML('beforeend', miss);
  }

  private cancel(): void {
    this.drag = null;
    this.tapped = null;
    if (this.state) {
      this.drawBands();
    }
  }
}

function colour(index: number): string {
  return BAND_COLOURS[index % BAND_COLOURS.length];
}

/** A rounded band from the middle of one letter to the middle of another, in letter units. */
function band(size: number, start: number, end: number, stroke: string, className: string): string {
  const x1 = (start % size) + 0.5;
  const y1 = Math.floor(start / size) + 0.5;
  const x2 = (end % size) + 0.5;
  const y2 = Math.floor(end / size) + 0.5;
  return `<line class="${className}" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${stroke}"/>`;
}
