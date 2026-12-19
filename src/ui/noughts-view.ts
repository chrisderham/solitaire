// Draws the Noughts and Crosses board and turns taps into crosses. The board sits on the card table in
// place of the cards; the app owns the game, the undo history and saving, and plays the computer's
// replies (`settle`) as automatic steps while `host.busy()` is true.

import {
  CELLS,
  COMPUTER,
  EMPTY,
  PLAYER,
  SIDE,
  deadEnd,
  isDraw,
  isLost,
  isWon,
  place,
  winningLine,
  type NoughtsState,
} from '../core/noughts';
import { wordsOf } from './i18n';
import { NOUGHTS_WORDS } from './words/noughts';
import type { GameView, ViewHost } from './views';
import './noughts.css';

/** The padding round the table (.noughts-view in noughts.css). */
const PAD = 8;
/** The gap between the board and the status line (.noughts-view gap in noughts.css). */
const GAP = 10;
/** The wooden frame round the squares, in cells (.noughts-board padding is the same fraction). */
const FRAME = 0.25;
/** The burnt-in line between squares, in cells (.noughts-grid gap is the same fraction). */
const LINE = 0.06;
/** The board is this many cells across and high, frame and lines included. */
const SPAN = SIDE + (SIDE - 1) * LINE + 2 * FRAME;
/** The status line's width when it sits beside the board (.noughts-view.beside .noughts-status in noughts.css). */
export const BESIDE_WIDTH = 190;
/** A square never needs to be bigger than this. */
const MAX_CELL = 220;
/** How long a new mark takes to pop in, in step with noughts.css. */
const POP_MS = 260;

export interface NoughtsFit {
  /** The side of one square in px. */
  cell: number;
  /** True when the status line goes beside the board instead of above it. */
  labelBeside: boolean;
}

/** The biggest square that lets the board and its status line fit the table, with the line above or beside. */
export function fitNoughts(width: number, height: number, label: number): NoughtsFit {
  const innerW = width - 2 * PAD;
  const innerH = height - 2 * PAD;
  const above = Math.min(innerW / SPAN, (innerH - label - GAP) / SPAN);
  const beside = Math.min((innerW - BESIDE_WIDTH - GAP) / SPAN, innerH / SPAN);
  const labelBeside = beside > above;
  const best = Math.max(above, beside);
  return { cell: Math.max(8, Math.min(MAX_CELL, Math.floor(best))), labelBeside };
}

/** Her cross: two bold barn-red strokes with a darker edge. */
const CROSS_SVG = `<svg viewBox="0 0 100 100" aria-hidden="true">
  <path d="M24 24L76 76M76 24L24 76" stroke="#6e2418" stroke-width="20" stroke-linecap="round" fill="none"/>
  <path d="M24 24L76 76M76 24L24 76" stroke="#b8412f" stroke-width="14" stroke-linecap="round" fill="none"/>
  <path d="M24 24L76 76M76 24L24 76" stroke="#d9705a" stroke-width="3" stroke-linecap="round" fill="none" opacity="0.7" transform="translate(-1.5 -1.5)"/>
</svg>`;

/** The computer's nought: a cream ring with a brown edge. */
const NOUGHT_SVG = `<svg viewBox="0 0 100 100" aria-hidden="true">
  <circle cx="50" cy="50" r="27" fill="none" stroke="#7a5528" stroke-width="20"/>
  <circle cx="50" cy="50" r="27" fill="none" stroke="#f3ead2" stroke-width="14"/>
</svg>`;

export class NoughtsView implements GameView<NoughtsState> {
  private readonly el: HTMLElement;
  private readonly statusEl: HTMLElement;
  private readonly gridEl: HTMLElement;
  private squares: HTMLButtonElement[] = [];
  private state: NoughtsState | null = null;
  private timers: number[] = [];

  constructor(
    table: HTMLElement,
    private readonly host: ViewHost,
  ) {
    this.el = document.createElement('div');
    this.el.className = 'noughts-view';
    this.el.hidden = true;
    this.el.innerHTML = `
      <div class="noughts-status" aria-live="polite"></div>
      <div class="noughts-board"><div class="noughts-grid" role="group"></div></div>`;
    table.appendChild(this.el);
    this.statusEl = this.el.querySelector('.noughts-status') as HTMLElement;
    this.gridEl = this.el.querySelector('.noughts-grid') as HTMLElement;

    // The card table listens for drags too; nothing here should reach it.
    for (const type of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel', 'click'] as const) {
      this.el.addEventListener(type, (e) => e.stopPropagation());
    }
    this.el.addEventListener('contextmenu', (e) => e.preventDefault());
    this.build();
  }

  show(state: NoughtsState): void {
    const before = this.state;
    this.state = state;
    this.el.hidden = false;
    this.size();
    this.drawMarks(before, state);
    this.drawStatus();
  }

  hide(): void {
    this.clearTimers();
    this.el.hidden = true;
    this.state = null;
  }

  /** A new game: nothing half done. */
  reset(): void {
    this.clearTimers();
  }

  /** Resizes to the table after a rotation or resize, and picks up a change of language. */
  relayout(): void {
    if (this.state) {
      this.size();
      this.drawStatus();
      this.labelSquares();
    }
  }

  private build(): void {
    const squares: HTMLButtonElement[] = [];
    for (let index = 0; index < CELLS; index++) {
      const square = document.createElement('button');
      square.type = 'button';
      square.className = 'noughts-square';
      square.dataset.cell = String(index);
      // A tap arrives as a click; a key press does too.
      square.addEventListener('click', () => this.playSquare(index, square));
      squares.push(square);
    }
    this.gridEl.append(...squares);
    this.squares = squares;
    this.labelSquares();
  }

  private labelSquares(): void {
    const words = wordsOf(NOUGHTS_WORDS);
    this.gridEl.setAttribute('aria-label', words.board);
    for (let i = 0; i < CELLS; i++) {
      const ch = this.state ? this.state.board[i] : EMPTY;
      let label = words.empty(i + 1);
      if (ch === PLAYER) {
        label = words.cross(i + 1);
      } else if (ch === COMPUTER) {
        label = words.nought(i + 1);
      }
      this.squares[i].setAttribute('aria-label', label);
    }
  }

  private size(): void {
    const table = this.el.parentElement;
    if (!table) {
      return;
    }
    // Measure the status line laid out above the board: it is taller when it wraps (narrow screen, long words).
    this.el.classList.remove('beside');
    this.drawStatus();
    const fit = fitNoughts(table.clientWidth, table.clientHeight, this.statusEl.offsetHeight);
    this.el.classList.toggle('beside', fit.labelBeside);
    this.el.style.setProperty('--cell', `${fit.cell}px`);
  }

  private drawStatus(): void {
    const state = this.state;
    if (!state) {
      return;
    }
    const words = wordsOf(NOUGHTS_WORDS);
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

  /** Puts a mark on every square that has one, pops the new one, rings the computer's last and lights the winning three. */
  private drawMarks(before: NoughtsState | null, state: NoughtsState): void {
    const winning = winningLine(state);
    for (let i = 0; i < CELLS; i++) {
      const ch = state.board[i];
      const square = this.squares[i];
      let mark = square.querySelector<HTMLElement>(':scope > .noughts-mark');
      const wasThere = mark !== null;
      if (ch === EMPTY) {
        mark?.remove();
      } else {
        const kind = ch === PLAYER ? 'cross' : 'nought';
        if (mark && !mark.classList.contains(kind)) {
          mark.remove();
          mark = null;
        }
        if (!mark) {
          mark = document.createElement('span');
          mark.innerHTML = ch === PLAYER ? CROSS_SVG : NOUGHT_SVG;
          square.appendChild(mark);
        }
        mark.className = `noughts-mark ${kind}`;
        if (!wasThere && before && before.seed === state.seed && before.board[i] === EMPTY) {
          this.pop(mark);
        }
      }
      square.classList.toggle('last', ch === COMPUTER && i === state.last && !winning);
      square.classList.toggle('winning', winning !== null && winning.includes(i));
      square.classList.toggle('taken', ch !== EMPTY);
    }
    this.labelSquares();
  }

  /** A short pop for the mark that just arrived. */
  private pop(mark: HTMLElement): void {
    mark.classList.add('pop');
    this.later(() => mark.classList.remove('pop'), POP_MS + 40);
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

  private playSquare(index: number, square: HTMLElement): void {
    const state = this.state;
    if (this.host.busy() || !state) {
      return;
    }
    // The computer's turn or a finished game: a tap does nothing, and needs no shake.
    if (state.turn !== 'player' || deadEnd(state) || isWon(state)) {
      return;
    }
    if (!this.host.play<NoughtsState>('noughts', (s) => place(s, index))) {
      this.nope(square);
    }
  }

  /** A little shake for a square that is already taken. */
  private nope(square: HTMLElement): void {
    square.classList.remove('nope');
    void square.offsetWidth;
    square.classList.add('nope');
  }
}
