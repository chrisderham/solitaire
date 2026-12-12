// Draws the Peg Solitaire board and turns taps and drags into jumps. The board sits on the card
// table in place of the cards; the app owns the game, the undo history and saving.

import { HOLES, PEG, SIZE, isHole, jump, jumpsFrom, moves, pegCount, type PegState } from '../core/peg';
import { wordsOf } from './i18n';
import { PEG_WORDS } from './words/peg';
import type { GameView, ViewHost } from './views';
import './peg.css';

/** The padding round the table (.peg in peg.css). */
const PAD = 8;
/** The gap between the board and the label (.peg gap in peg.css). */
const GAP = 10;
/** The wooden frame round the holes, in cells (.peg-board padding is the same fraction). */
const FRAME = 0.4;
/** The board is this many cells across, frame included. */
const SPAN = SIZE + 2 * FRAME;
/** The label's width when it sits beside the board (.peg.beside .peg-left in peg.css). */
export const BESIDE_WIDTH = 190;
/** A hole never needs to be bigger than this. */
const MAX_CELL = 96;
/** A finger that moves further than this is dragging, not tapping. */
const SLOP_PX = 10;
/** How long a jump takes, in step with peg.css. */
const JUMP_MS = 250;

export interface PegFit {
  /** The side of one hole in px. */
  cell: number;
  /** True when the label goes beside the board instead of under it. */
  labelBeside: boolean;
}

/** The biggest hole that lets the board and its label fit the table, with the label under or beside. */
export function fitPeg(width: number, height: number, below: number): PegFit {
  const innerW = width - 2 * PAD;
  const innerH = height - 2 * PAD;
  const under = Math.min(innerW / SPAN, (innerH - below - GAP) / SPAN);
  const beside = Math.min((innerW - BESIDE_WIDTH - GAP) / SPAN, innerH / SPAN);
  const labelBeside = beside > under;
  const best = Math.max(under, beside);
  return { cell: Math.max(8, Math.min(MAX_CELL, Math.floor(best))), labelBeside };
}

interface Press {
  pointerId: number;
  hole: number;
  x: number;
  y: number;
  dragging: boolean;
}

export class PegView implements GameView<PegState> {
  private readonly el: HTMLElement;
  private readonly gridEl: HTMLElement;
  private readonly leftEl: HTMLElement;
  private holes: HTMLElement[] = [];
  private state: PegState | null = null;
  private selected: number | null = null;
  private press: Press | null = null;
  /** The next change was a drag that already put the peg down: don't slide it again. */
  private skipSlide = false;
  private cell = 0;

  constructor(
    table: HTMLElement,
    private readonly host: ViewHost,
  ) {
    this.el = document.createElement('div');
    this.el.className = 'peg';
    this.el.hidden = true;
    this.el.innerHTML = `
      <div class="peg-board"><div class="peg-grid" role="grid"></div></div>
      <div class="peg-left" aria-live="polite"></div>`;
    table.appendChild(this.el);
    this.gridEl = this.el.querySelector('.peg-grid') as HTMLElement;
    this.leftEl = this.el.querySelector('.peg-left') as HTMLElement;

    // The card table listens for drags too; nothing here should reach it.
    for (const type of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel', 'click'] as const) {
      this.el.addEventListener(type, (e) => e.stopPropagation());
    }
    this.gridEl.addEventListener('pointerdown', (e) => this.onDown(e));
    this.gridEl.addEventListener('pointermove', (e) => this.onMove(e));
    this.gridEl.addEventListener('pointerup', (e) => this.onUp(e));
    this.gridEl.addEventListener('pointercancel', () => this.cancelPress());
    this.gridEl.addEventListener('contextmenu', (e) => e.preventDefault());
    this.build();
  }

  show(state: PegState): void {
    const before = this.state;
    this.state = state;
    this.selected = null;
    this.el.hidden = false;
    this.size();
    this.drawPegs(state);
    this.drawLeft();
    if (before && !this.skipSlide) {
      this.slide(before, state);
    }
    this.skipSlide = false;
  }

  hide(): void {
    this.cancelPress();
    this.el.hidden = true;
    this.state = null;
    this.selected = null;
  }

  /** A new game: nothing picked up. */
  reset(): void {
    this.cancelPress();
    this.selected = null;
    if (this.state) {
      this.drawPegs(this.state);
    }
  }

  /** Resizes to the table after a rotation or resize, and picks up a change of language. */
  relayout(): void {
    if (this.state) {
      this.size();
      this.drawLeft();
    }
  }

  private build(): void {
    const holes: HTMLElement[] = [];
    for (let index = 0; index < SIZE * SIZE; index++) {
      const hole = document.createElement('div');
      hole.dataset.hole = String(index);
      if (isHole(index)) {
        hole.className = 'peg-hole';
      } else {
        hole.className = 'peg-off';
      }
      holes.push(hole);
    }
    this.gridEl.replaceChildren(...holes);
    this.holes = holes;
  }

  private size(): void {
    const table = this.el.parentElement;
    if (!table) {
      return;
    }
    // Measure the label laid out under the board: it is taller when it wraps (narrow screen, long words).
    this.el.classList.remove('beside');
    this.drawLeft();
    const fit = fitPeg(table.clientWidth, table.clientHeight, this.leftEl.offsetHeight);
    this.el.classList.toggle('beside', fit.labelBeside);
    this.el.style.setProperty('--cell', `${fit.cell}px`);
    this.cell = fit.cell;
  }

  private drawLeft(): void {
    const words = wordsOf(PEG_WORDS);
    this.gridEl.setAttribute('aria-label', words.board);
    if (this.state) {
      this.leftEl.textContent = words.pegsLeft(pegCount(this.state));
    }
  }

  /** Puts a peg in every hole that has one, and lights the holes the picked-up peg can reach. */
  private drawPegs(state: PegState): void {
    const landing = this.selected === null ? [] : jumpsFrom(state, this.selected);
    for (const index of HOLES) {
      const hole = this.holes[index];
      let ball = hole.querySelector<HTMLElement>(':scope > .peg-ball:not(.taken)');
      if (state.board[index] === PEG) {
        if (!ball) {
          ball = document.createElement('div');
          ball.className = 'peg-ball';
          hole.appendChild(ball);
        }
        ball.classList.toggle('selected', index === this.selected);
      } else if (ball) {
        ball.remove();
      }
      hole.classList.toggle('landing', landing.includes(index));
    }
  }

  /** Slides the peg that just jumped across, and fades out the one it took. */
  private slide(before: PegState, after: PegState): void {
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      return;
    }
    const made = moves(before).find((m) => jump(before, m.from, m.to)?.board === after.board);
    if (!made) {
      return;
    }
    const ball = this.holes[made.to].querySelector<HTMLElement>(':scope > .peg-ball');
    if (ball) {
      const dx = ((made.from % SIZE) - (made.to % SIZE)) * this.cell;
      const dy = (Math.floor(made.from / SIZE) - Math.floor(made.to / SIZE)) * this.cell;
      ball.classList.add('flying');
      ball.style.transition = 'none';
      ball.style.transform = `translate(${dx}px, ${dy}px)`;
      void ball.offsetWidth;
      ball.style.transition = '';
      ball.style.transform = '';
      window.setTimeout(() => ball.classList.remove('flying'), JUMP_MS + 30);
    }
    const ghost = document.createElement('div');
    ghost.className = 'peg-ball taken';
    this.holes[made.over].appendChild(ghost);
    window.setTimeout(() => ghost.remove(), JUMP_MS + 30);
  }

  /** The hole under a pointer, or -1 when it is off the board or on a corner. */
  private holeAt(e: PointerEvent): number {
    const rect = this.gridEl.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) {
      return -1;
    }
    const col = Math.floor(((e.clientX - rect.left) / rect.width) * SIZE);
    const row = Math.floor(((e.clientY - rect.top) / rect.height) * SIZE);
    if (col < 0 || col >= SIZE || row < 0 || row >= SIZE) {
      return -1;
    }
    const index = row * SIZE + col;
    if (isHole(index)) {
      return index;
    }
    return -1;
  }

  private ballAt(hole: number): HTMLElement | null {
    return this.holes[hole]?.querySelector<HTMLElement>(':scope > .peg-ball:not(.taken)') ?? null;
  }

  private onDown(e: PointerEvent): void {
    if (!e.isPrimary || this.press || this.host.busy() || !this.state) {
      return;
    }
    const hole = this.holeAt(e);
    if (hole < 0) {
      return;
    }
    this.press = { pointerId: e.pointerId, hole, x: e.clientX, y: e.clientY, dragging: false };
    try {
      this.gridEl.setPointerCapture(e.pointerId);
    } catch {
      // Not every pointer can be captured; the drag still works while it stays over the board.
    }
  }

  private onMove(e: PointerEvent): void {
    const press = this.press;
    const state = this.state;
    if (!press || !state || e.pointerId !== press.pointerId) {
      return;
    }
    const dx = e.clientX - press.x;
    const dy = e.clientY - press.y;
    if (!press.dragging) {
      if (Math.hypot(dx, dy) <= SLOP_PX) {
        return;
      }
      if (state.board[press.hole] !== PEG || jumpsFrom(state, press.hole).length === 0) {
        return;
      }
      press.dragging = true;
      this.selected = press.hole;
      this.drawPegs(state);
      this.ballAt(press.hole)?.classList.add('dragging');
    }
    const ball = this.ballAt(press.hole);
    if (ball) {
      ball.style.transform = `translate(${dx}px, ${dy}px) scale(1.12)`;
    }
  }

  private onUp(e: PointerEvent): void {
    const press = this.press;
    if (!press || e.pointerId !== press.pointerId) {
      return;
    }
    this.press = null;
    const state = this.state;
    const ball = this.ballAt(press.hole);
    if (ball) {
      ball.classList.remove('dragging');
      ball.style.transform = '';
    }
    if (!state || this.host.busy()) {
      return;
    }
    if (press.dragging) {
      const target = this.holeAt(e);
      if (target >= 0 && jumpsFrom(state, press.hole).includes(target)) {
        this.skipSlide = true;
        this.doJump(press.hole, target);
        this.skipSlide = false;
      }
      return;
    }
    this.tap(state, press.hole);
  }

  private cancelPress(): void {
    const press = this.press;
    if (press) {
      const ball = this.ballAt(press.hole);
      if (ball) {
        ball.classList.remove('dragging');
        ball.style.transform = '';
      }
      this.press = null;
    }
  }

  /** A tap: pick a peg up or put it down, or jump to a lit hole. */
  private tap(state: PegState, hole: number): void {
    if (state.board[hole] === PEG) {
      if (this.selected === hole) {
        this.selected = null;
      } else if (jumpsFrom(state, hole).length > 0) {
        this.selected = hole;
      } else {
        this.nope(hole);
        return;
      }
      this.drawPegs(state);
      return;
    }
    if (this.selected !== null && jumpsFrom(state, this.selected).includes(hole)) {
      this.doJump(this.selected, hole);
    } else {
      this.nope(hole);
    }
  }

  private doJump(from: number, to: number): void {
    if (!this.host.play<PegState>('peg', (state) => jump(state, from, to))) {
      this.nope(to);
    }
  }

  /** A little shake for a tap that does nothing. */
  private nope(hole: number): void {
    const el = this.holes[hole];
    if (!el) {
      return;
    }
    el.classList.remove('nope');
    void el.offsetWidth;
    el.classList.add('nope');
  }
}
