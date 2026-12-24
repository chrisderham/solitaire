// Draws the Four in a Row rack and turns taps and drags into dropped counters. The rack sits on the
// card table in place of the cards; the app owns the game, the undo history and saving, and plays the
// computer's replies (`settle`) as automatic steps while `host.busy()` is true.

import {
  COLUMNS,
  COMPUTER,
  EMPTY,
  PLAYER,
  ROWS,
  deadEnd,
  drop,
  isDraw,
  isLost,
  isWon,
  landing,
  winningLine,
  type FourRowState,
} from '../core/fourrow';
import { wordsOf } from './i18n';
import { FOUR_ROW_WORDS } from './words/fourrow';
import type { GameView, ViewHost } from './views';
import { TAP_PX, slid } from './tap';
import './fourrow.css';

/** The padding round the table (.fourrow-view in fourrow.css). */
const PAD = 8;
/** The gap between the rack and the status line (.fourrow-view gap in fourrow.css). */
const GAP = 10;
/** The oak frame round the holes, in cells (.fourrow-board padding is the same fraction). */
const FRAME = 0.3;
/** The row of arrows above the rack, in cells (.fourrow-arrows height is the same fraction). */
const ARROWS = 0.7;
/** The rack is this many cells across and high, frame and arrows included. */
const SPAN_W = COLUMNS + 2 * FRAME;
const SPAN_H = ROWS + 2 * FRAME + ARROWS;
/** The status line's width when it sits beside the rack (.fourrow-view.beside .fourrow-status in fourrow.css). */
export const BESIDE_WIDTH = 190;
/** A space never needs to be bigger than this. */
const MAX_CELL = 110;
/** How long a counter takes to drop, in step with fourrow.css. */
const DROP_MS = 320;

export interface FourRowFit {
  /** The side of one space in px. */
  cell: number;
  /** True when the status line goes beside the rack instead of above it. */
  labelBeside: boolean;
}

/** The biggest space that lets the rack and its status line fit the table, with the line above or beside. */
export function fitFourRow(width: number, height: number, label: number): FourRowFit {
  const innerW = width - 2 * PAD;
  const innerH = height - 2 * PAD;
  const above = Math.min(innerW / SPAN_W, (innerH - label - GAP) / SPAN_H);
  const beside = Math.min((innerW - BESIDE_WIDTH - GAP) / SPAN_W, innerH / SPAN_H);
  const labelBeside = beside > above;
  const best = Math.max(above, beside);
  return { cell: Math.max(8, Math.min(MAX_CELL, Math.floor(best))), labelBeside };
}

interface Press {
  pointerId: number;
  x: number;
  y: number;
  /** The column the finger went down on. */
  col: number;
  dragging: boolean;
}

export class FourRowView implements GameView<FourRowState> {
  private readonly el: HTMLElement;
  private readonly statusEl: HTMLElement;
  private readonly rackEl: HTMLElement;
  private readonly arrowsEl: HTMLElement;
  private readonly gridEl: HTMLElement;
  private readonly glowEl: HTMLElement;
  private cells: HTMLElement[] = [];
  private arrows: HTMLButtonElement[] = [];
  private state: FourRowState | null = null;
  private press: Press | null = null;
  /** The column under her finger or the mouse, or -1. */
  private hot = -1;
  private cell = 0;
  private timers: number[] = [];

  constructor(
    table: HTMLElement,
    private readonly host: ViewHost,
  ) {
    this.el = document.createElement('div');
    this.el.className = 'fourrow-view';
    this.el.hidden = true;
    this.el.innerHTML = `
      <div class="fourrow-status" aria-live="polite"></div>
      <div class="fourrow-rack">
        <div class="fourrow-arrows"></div>
        <div class="fourrow-board"><div class="fourrow-grid" role="group"><div class="fourrow-glow"></div></div></div>
      </div>`;
    table.appendChild(this.el);
    this.statusEl = this.el.querySelector('.fourrow-status') as HTMLElement;
    this.rackEl = this.el.querySelector('.fourrow-rack') as HTMLElement;
    this.arrowsEl = this.el.querySelector('.fourrow-arrows') as HTMLElement;
    this.gridEl = this.el.querySelector('.fourrow-grid') as HTMLElement;
    this.glowEl = this.el.querySelector('.fourrow-glow') as HTMLElement;

    // The card table listens for drags too; nothing here should reach it.
    for (const type of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel', 'click'] as const) {
      this.el.addEventListener(type, (e) => e.stopPropagation());
    }
    this.rackEl.addEventListener('pointerdown', (e) => this.onDown(e));
    this.rackEl.addEventListener('pointermove', (e) => this.onMove(e));
    this.rackEl.addEventListener('pointerup', (e) => this.onUp(e));
    this.rackEl.addEventListener('pointercancel', () => this.cancelPress());
    this.rackEl.addEventListener('pointerleave', () => this.onLeave());
    this.rackEl.addEventListener('contextmenu', (e) => e.preventDefault());
    this.build();
  }

  show(state: FourRowState): void {
    const before = this.state;
    this.state = state;
    this.el.hidden = false;
    this.size();
    this.drawCounters(before, state);
    this.drawStatus();
    this.drawHot();
  }

  hide(): void {
    this.cancelPress();
    this.clearTimers();
    this.el.hidden = true;
    this.state = null;
  }

  /** A new game: nothing half done. */
  reset(): void {
    this.cancelPress();
    this.hot = -1;
    this.drawHot();
  }

  /** Resizes to the table after a rotation or resize, and picks up a change of language. */
  relayout(): void {
    if (this.state) {
      this.size();
      this.drawStatus();
      this.labelArrows();
    }
  }

  private build(): void {
    const cells: HTMLElement[] = [];
    for (let index = 0; index < ROWS * COLUMNS; index++) {
      const cell = document.createElement('div');
      cell.className = 'fourrow-cell';
      cell.dataset.cell = String(index);
      cells.push(cell);
    }
    this.gridEl.append(...cells);
    this.cells = cells;

    const arrows: HTMLButtonElement[] = [];
    for (let col = 0; col < COLUMNS; col++) {
      const arrow = document.createElement('button');
      arrow.type = 'button';
      arrow.className = 'fourrow-arrow';
      arrow.dataset.column = String(col);
      // Touches and the mouse go through the pointer handlers; a key press arrives as a click with no position.
      arrow.addEventListener('click', (e) => {
        if (e.detail === 0) {
          this.playColumn(col);
        }
      });
      arrows.push(arrow);
    }
    this.arrowsEl.replaceChildren(...arrows);
    this.arrows = arrows;
    this.labelArrows();
  }

  private labelArrows(): void {
    const words = wordsOf(FOUR_ROW_WORDS);
    this.gridEl.setAttribute('aria-label', words.board);
    for (let col = 0; col < COLUMNS; col++) {
      const full = this.state ? landing(this.state, col) < 0 : false;
      if (full) {
        this.arrows[col].setAttribute('aria-label', words.columnFull(col + 1));
      } else {
        this.arrows[col].setAttribute('aria-label', words.column(col + 1));
      }
    }
  }

  private size(): void {
    const table = this.el.parentElement;
    if (!table) {
      return;
    }
    // Measure the status line laid out above the rack: it is taller when it wraps (narrow screen, long words).
    this.el.classList.remove('beside');
    this.drawStatus();
    const fit = fitFourRow(table.clientWidth, table.clientHeight, this.statusEl.offsetHeight);
    this.el.classList.toggle('beside', fit.labelBeside);
    this.el.style.setProperty('--cell', `${fit.cell}px`);
    this.cell = fit.cell;
  }

  private drawStatus(): void {
    const state = this.state;
    if (!state) {
      return;
    }
    const words = wordsOf(FOUR_ROW_WORDS);
    if (isWon(state)) {
      this.statusEl.textContent = words.youWon;
    } else if (isLost(state)) {
      this.statusEl.textContent = words.computerWon;
    } else if (isDraw(state)) {
      this.statusEl.textContent = words.drawn;
    } else if (state.turn === 'computer') {
      this.statusEl.textContent = words.thinking;
    } else {
      this.statusEl.textContent = words.yourTurn;
    }
  }

  /** Puts a counter in every space that has one, drops the new one, rings the computer's last and lights the winning four. */
  private drawCounters(before: FourRowState | null, state: FourRowState): void {
    const winning = winningLine(state);
    const appeared: number[] = [];
    for (let i = 0; i < state.board.length; i++) {
      const ch = state.board[i];
      const cell = this.cells[i];
      let disc = cell.querySelector<HTMLElement>(':scope > .fourrow-disc');
      if (ch === EMPTY) {
        disc?.remove();
        continue;
      }
      if (!disc) {
        disc = document.createElement('div');
        cell.appendChild(disc);
        if (before && before.seed === state.seed && before.board[i] === EMPTY) {
          appeared.push(i);
        }
      }
      disc.className = 'fourrow-disc';
      if (ch === PLAYER) {
        disc.classList.add('mine');
      } else if (ch === COMPUTER) {
        disc.classList.add('theirs');
      }
      if (ch === COMPUTER && i === state.last && !winning) {
        disc.classList.add('last');
      }
      if (winning?.includes(i)) {
        disc.classList.add('winning');
      }
    }
    this.labelArrows();
    if (appeared.length === 1) {
      this.fall(appeared[0]);
    }
  }

  /** Drops the counter that just arrived from the top of the rack. */
  private fall(index: number): void {
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      return;
    }
    const disc = this.cells[index].querySelector<HTMLElement>(':scope > .fourrow-disc');
    if (!disc) {
      return;
    }
    const row = Math.floor(index / COLUMNS);
    disc.style.setProperty('--fall', `${-(row + 1) * this.cell}px`);
    disc.classList.add('fall');
    this.later(() => {
      disc.classList.remove('fall');
      disc.style.removeProperty('--fall');
    }, DROP_MS + 40);
  }

  private later(action: () => void, ms: number): void {
    const id = window.setTimeout(() => {
      this.timers = this.timers.filter((t) => t !== id);
      action();
    }, ms);
    this.timers.push(id);
  }

  private clearTimers(): void {
    for (const id of this.timers) {
      window.clearTimeout(id);
    }
    this.timers = [];
  }

  /** Lights the arrow, and shows where the counter would land, for the column under her finger. */
  private drawHot(): void {
    const state = this.state;
    let column = this.hot;
    if (!state || state.turn !== 'player' || deadEnd(state) || isWon(state) || landing(state, column) < 0) {
      column = -1;
    }
    for (let col = 0; col < COLUMNS; col++) {
      this.arrows[col].classList.toggle('hot', col === column);
    }
    this.glowEl.classList.toggle('on', column >= 0);
    if (column >= 0) {
      this.glowEl.style.left = `${column * this.cell}px`;
    }
  }

  /** The column under a pointer, or -1 when it is off the rack. */
  private columnAt(e: PointerEvent): number {
    const grid = this.gridEl.getBoundingClientRect();
    const rack = this.rackEl.getBoundingClientRect();
    if (grid.width <= 0 || rack.height <= 0) {
      return -1;
    }
    if (e.clientY < rack.top || e.clientY > rack.bottom) {
      return -1;
    }
    const col = Math.floor(((e.clientX - grid.left) / grid.width) * COLUMNS);
    if (col < 0 || col >= COLUMNS) {
      return -1;
    }
    return col;
  }

  private onDown(e: PointerEvent): void {
    if (!e.isPrimary || this.press || this.host.busy() || !this.state) {
      return;
    }
    const col = this.columnAt(e);
    if (col < 0) {
      return;
    }
    this.press = { pointerId: e.pointerId, x: e.clientX, y: e.clientY, col, dragging: false };
    this.hot = col;
    this.drawHot();
    try {
      this.rackEl.setPointerCapture(e.pointerId);
    } catch {
      // Not every pointer can be captured; the drag still works while it stays over the rack.
    }
  }

  private onMove(e: PointerEvent): void {
    const press = this.press;
    if (!press) {
      // The mouse showing where a counter would go.
      if (e.pointerType === 'mouse' && !this.host.busy()) {
        const col = this.columnAt(e);
        if (col !== this.hot) {
          this.hot = col;
          this.drawHot();
        }
      }
      return;
    }
    if (e.pointerId !== press.pointerId) {
      return;
    }
    // A tap near a column's edge may slide into the next one: it stays with the first until it is clearly a drag.
    const reach = Math.min(TAP_PX, this.gridEl.getBoundingClientRect().width / COLUMNS / 2);
    if (!press.dragging && slid(press, e) <= reach) {
      return;
    }
    press.dragging = true;
    const col = this.columnAt(e);
    if (col !== this.hot) {
      this.hot = col;
      this.drawHot();
    }
  }

  private onUp(e: PointerEvent): void {
    const press = this.press;
    if (!press || e.pointerId !== press.pointerId) {
      return;
    }
    this.press = null;
    let col = press.col;
    if (press.dragging) {
      col = this.columnAt(e);
    }
    this.hot = -1;
    this.drawHot();
    if (this.host.busy() || !this.state || col < 0) {
      return;
    }
    this.playColumn(col);
  }

  private onLeave(): void {
    if (!this.press && this.hot !== -1) {
      this.hot = -1;
      this.drawHot();
    }
  }

  private cancelPress(): void {
    this.press = null;
    this.hot = -1;
    this.drawHot();
  }

  private playColumn(col: number): void {
    if (this.host.busy()) {
      return;
    }
    if (!this.host.play<FourRowState>('fourrow', (state) => drop(state, col))) {
      this.nope(col);
    }
  }

  /** A little shake for a column that cannot take a counter. */
  private nope(col: number): void {
    for (let row = 0; row < ROWS; row++) {
      const el = this.cells[row * COLUMNS + col];
      el.classList.remove('nope');
      void el.offsetWidth;
      el.classList.add('nope');
    }
  }
}
