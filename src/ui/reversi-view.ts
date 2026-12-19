// Draws the Reversi board and turns taps into her moves. The board sits on the card table in place of the
// cards; the app owns the game, the computer's replies, the undo history and saving.

import {
  DARK,
  EMPTY,
  LIGHT,
  SIZE,
  counts,
  isDraw,
  isLost,
  isOver,
  isWon,
  legalMoves,
  place,
  type ReversiState,
} from '../core/reversi';
import { wordsOf } from './i18n';
import { REVERSI_WORDS } from './words/reversi';
import type { GameView, ViewHost } from './views';
import './reversi.css';

/** The padding round the table (.reversi-view in reversi.css). */
const PAD = 8;
/** The gap between the board and the score (.reversi-view gap in reversi.css). */
const GAP = 10;
/** The wooden frame round the squares, in cells (.reversi-board padding is the same fraction). */
const FRAME = 0.3;
/** The board is this many cells across, frame included. */
const SPAN = SIZE + 2 * FRAME;
/** The score's width when it sits beside the board (.reversi-view.beside .reversi-info in reversi.css). */
export const BESIDE_WIDTH = 200;
/** A square never needs to be bigger than this. */
const MAX_CELL = 96;
/** A finger that moves further than this is not tapping. */
const SLOP_PX = 14;
/** How long a disc takes to turn over, in step with reversi.css, and the pause between neighbours. */
const FLIP_MS = 250;
const STAGGER_MS = 45;

export interface ReversiFit {
  /** The side of one square in px. */
  cell: number;
  /** True when the score goes beside the board instead of above it. */
  infoBeside: boolean;
}

/** The biggest square that lets the board and its score fit the table, with the score above or beside. */
export function fitReversi(width: number, height: number, above: number): ReversiFit {
  const innerW = width - 2 * PAD;
  const innerH = height - 2 * PAD;
  const stacked = Math.min(innerW / SPAN, (innerH - above - GAP) / SPAN);
  const beside = Math.min((innerW - BESIDE_WIDTH - GAP) / SPAN, innerH / SPAN);
  const infoBeside = beside > stacked;
  const best = Math.max(stacked, beside);
  return { cell: Math.max(8, Math.min(MAX_CELL, Math.floor(best))), infoBeside };
}

interface Press {
  pointerId: number;
  square: number;
  x: number;
  y: number;
}

export class ReversiView implements GameView<ReversiState> {
  private readonly el: HTMLElement;
  private readonly gridEl: HTMLElement;
  private readonly infoEl: HTMLElement;
  private readonly youEl: HTMLElement;
  private readonly computerEl: HTMLElement;
  private readonly statusEl: HTMLElement;
  private squares: HTMLElement[] = [];
  private state: ReversiState | null = null;
  private press: Press | null = null;
  private timers: number[] = [];

  constructor(
    table: HTMLElement,
    private readonly host: ViewHost,
  ) {
    this.el = document.createElement('div');
    this.el.className = 'reversi-view';
    this.el.hidden = true;
    this.el.innerHTML = `
      <div class="reversi-board"><div class="reversi-grid" role="grid"></div></div>
      <div class="reversi-info">
        <div class="reversi-score">
          <span class="reversi-part"><span class="reversi-pip dark"></span><span class="reversi-you"></span></span>
          <span class="reversi-sep">·</span>
          <span class="reversi-part"><span class="reversi-pip light"></span><span class="reversi-computer"></span></span>
        </div>
        <div class="reversi-status" aria-live="polite"></div>
      </div>`;
    table.appendChild(this.el);
    this.gridEl = this.el.querySelector('.reversi-grid') as HTMLElement;
    this.infoEl = this.el.querySelector('.reversi-info') as HTMLElement;
    this.youEl = this.el.querySelector('.reversi-you') as HTMLElement;
    this.computerEl = this.el.querySelector('.reversi-computer') as HTMLElement;
    this.statusEl = this.el.querySelector('.reversi-status') as HTMLElement;

    // The card table listens for drags too; nothing here should reach it.
    for (const type of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel', 'click'] as const) {
      this.el.addEventListener(type, (e) => e.stopPropagation());
    }
    this.gridEl.addEventListener('pointerdown', (e) => this.onDown(e));
    this.gridEl.addEventListener('pointermove', (e) => this.onMove(e));
    this.gridEl.addEventListener('pointerup', (e) => this.onUp(e));
    this.gridEl.addEventListener('pointercancel', () => {
      this.press = null;
    });
    this.gridEl.addEventListener('contextmenu', (e) => e.preventDefault());
    this.build();
  }

  show(state: ReversiState): void {
    const before = this.state;
    this.state = state;
    this.press = null;
    this.clearTimers();
    this.el.hidden = false;
    this.size();
    this.drawBoard(state, before);
    this.drawInfo();
  }

  hide(): void {
    this.press = null;
    this.clearTimers();
    this.el.hidden = true;
    this.state = null;
  }

  /** A new game: nothing half done. */
  reset(): void {
    this.press = null;
    this.clearTimers();
    if (this.state) {
      this.drawBoard(this.state, null);
    }
  }

  /** Resizes to the table after a rotation or resize, and picks up a change of language. */
  relayout(): void {
    if (this.state) {
      this.size();
      this.drawInfo();
    }
  }

  private build(): void {
    const squares: HTMLElement[] = [];
    for (let index = 0; index < SIZE * SIZE; index++) {
      const square = document.createElement('div');
      square.className = 'reversi-sq';
      square.dataset.sq = String(index);
      squares.push(square);
    }
    this.gridEl.replaceChildren(...squares);
    this.squares = squares;
  }

  private clearTimers(): void {
    for (const id of this.timers) {
      window.clearTimeout(id);
    }
    this.timers = [];
  }

  private size(): void {
    const table = this.el.parentElement;
    if (!table) {
      return;
    }
    // Measure the score laid out above the board: it is taller when the status wraps on a narrow screen.
    this.el.classList.remove('beside');
    this.drawInfo();
    const fit = fitReversi(table.clientWidth, table.clientHeight, this.infoEl.offsetHeight);
    this.el.classList.toggle('beside', fit.infoBeside);
    this.el.style.setProperty('--cell', `${fit.cell}px`);
  }

  /** The score, the status line and the board's label. */
  private drawInfo(): void {
    const words = wordsOf(REVERSI_WORDS);
    const state = this.state;
    if (!state) {
      return;
    }
    const total = counts(state);
    this.youEl.textContent = `${words.you} ${total.player}`;
    this.computerEl.textContent = `${words.computer} ${total.computer}`;
    this.gridEl.setAttribute('aria-label', words.board(total.player, total.computer));
    this.statusEl.textContent = this.statusText(state);
    this.statusEl.classList.toggle('over', isOver(state));
  }

  private statusText(state: ReversiState): string {
    const words = wordsOf(REVERSI_WORDS);
    if (isOver(state)) {
      if (isWon(state)) {
        return words.youWon;
      }
      if (isLost(state)) {
        return words.computerWon;
      }
      if (isDraw(state)) {
        return words.drawn;
      }
    }
    if (state.turn === 'player') {
      if (state.note === 'computerPass') {
        return words.computerPass;
      }
      return words.yourTurn;
    }
    if (state.note === 'playerPass') {
      return words.youPass;
    }
    return words.thinking;
  }

  /** Puts the discs, the dots on her squares and the ring on the computer's last disc; turns over what just flipped. */
  private drawBoard(state: ReversiState, before: ReversiState | null): void {
    const forward =
      before !== null && state.last >= 0 && before.board[state.last] === EMPTY && state.board[state.last] !== EMPTY;
    const animate = forward && !this.reducedMotion();
    const turning = new Set<number>();
    if (animate) {
      for (const sq of state.flipped) {
        if (before.board[sq] !== state.board[sq] && before.board[sq] !== EMPTY) {
          turning.add(sq);
        }
      }
    }
    const dots = new Set<number>();
    if (state.turn === 'player' && !isOver(state)) {
      for (const sq of legalMoves(state)) {
        dots.add(sq);
      }
    }
    const placedRow = Math.floor(state.last / SIZE);
    const placedCol = state.last % SIZE;

    for (let index = 0; index < SIZE * SIZE; index++) {
      const square = this.squares[index];
      const ch = state.board[index];
      let disc = square.querySelector<HTMLElement>(':scope > .reversi-disc');
      if (ch === EMPTY) {
        disc?.remove();
      } else {
        const isNew = !disc;
        if (!disc) {
          disc = document.createElement('div');
          square.appendChild(disc);
        }
        // A disc that is about to turn keeps its old colour until the middle of its flip.
        if (turning.has(index) && before) {
          disc.className = `reversi-disc ${before.board[index] === DARK ? 'dark' : 'light'}`;
          this.startFlip(index, disc, Math.max(Math.abs(Math.floor(index / SIZE) - placedRow), Math.abs((index % SIZE) - placedCol)));
        } else {
          disc.className = `reversi-disc ${ch === DARK ? 'dark' : 'light'}`;
          if (isNew && animate && index === state.last) {
            disc.classList.add('drop');
          }
        }
        disc.classList.toggle('last', index === state.last && ch === LIGHT);
      }
      square.classList.toggle('legal', dots.has(index));
    }
  }

  /** Squashes the disc away and back, swapping its colour halfway, a little later the further it is from the new disc. */
  private startFlip(index: number, disc: HTMLElement, distance: number): void {
    const delay = distance * STAGGER_MS;
    disc.style.animationDelay = `${delay}ms`;
    disc.classList.add('flip');
    this.timers.push(
      window.setTimeout(
        () => {
          const state = this.state;
          if (state) {
            disc.classList.toggle('dark', state.board[index] === DARK);
            disc.classList.toggle('light', state.board[index] === LIGHT);
          }
        },
        delay + FLIP_MS / 2,
      ),
      window.setTimeout(() => {
        disc.classList.remove('flip');
        disc.style.animationDelay = '';
      }, delay + FLIP_MS + 40),
    );
  }

  private reducedMotion(): boolean {
    return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
  }

  /** The square under a pointer, or -1 when it is off the board. */
  private squareAt(e: PointerEvent): number {
    const rect = this.gridEl.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) {
      return -1;
    }
    const col = Math.floor(((e.clientX - rect.left) / rect.width) * SIZE);
    const row = Math.floor(((e.clientY - rect.top) / rect.height) * SIZE);
    if (col < 0 || col >= SIZE || row < 0 || row >= SIZE) {
      return -1;
    }
    return row * SIZE + col;
  }

  private onDown(e: PointerEvent): void {
    if (!e.isPrimary || this.press || this.host.busy() || !this.state) {
      return;
    }
    const square = this.squareAt(e);
    if (square < 0) {
      return;
    }
    this.press = { pointerId: e.pointerId, square, x: e.clientX, y: e.clientY };
    try {
      this.gridEl.setPointerCapture(e.pointerId);
    } catch {
      // Not every pointer can be captured; the tap still works while it stays over the board.
    }
  }

  private onMove(e: PointerEvent): void {
    const press = this.press;
    if (!press || e.pointerId !== press.pointerId) {
      return;
    }
    if (Math.hypot(e.clientX - press.x, e.clientY - press.y) > SLOP_PX) {
      // Dragged, not tapped: let go of it.
      this.press = null;
    }
  }

  private onUp(e: PointerEvent): void {
    const press = this.press;
    if (!press || e.pointerId !== press.pointerId) {
      return;
    }
    this.press = null;
    if (!this.state || this.host.busy() || this.squareAt(e) !== press.square) {
      return;
    }
    this.tap(press.square);
  }

  /** A tap: play the square if it is one of hers, otherwise a gentle shake. */
  private tap(square: number): void {
    if (!this.host.play<ReversiState>('reversi', (state) => place(state, square))) {
      this.nope(square);
    }
  }

  /** A little shake for a tap that does nothing. */
  private nope(square: number): void {
    const el = this.squares[square];
    if (!el) {
      return;
    }
    el.classList.remove('nope');
    void el.offsetWidth;
    el.classList.add('nope');
  }
}
