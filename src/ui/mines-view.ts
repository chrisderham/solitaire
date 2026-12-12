// Draws a Mole Hunt field and turns taps into moves. The field sits on the card table in place of
// the cards; the app owns the game, the undo history and saving, exactly as for the card games.

import { COVERED, DUG, FLAGGED, MOLE, isLost, isWon, molesLeft, type MinesState } from '../core/mines';
import { t } from './i18n';
import { MINES_BAR, fitMines } from './layout';

/** The gap between the field and the bar under it (.mines gap in styles.css). */
const BAR_GAP = 10;
/** Press and hold a square this long to flag it. */
const HOLD_MS = 420;
/** A finger that moves further than this is not a tap. */
const SLOP_PX = 12;

export interface MinesHost {
  /** True while a sheet or the win screen is up: squares ignore touches. */
  busy(): boolean;
  /** A tap on a square, digging or (with `flagging`) flagging. False when nothing happened. */
  tap(cell: number, flagging: boolean): boolean;
  /** Press and hold, or a right click: puts down or picks up a flag. False when nothing happened. */
  flag(cell: number): boolean;
}

interface Press {
  pointerId: number;
  cell: number;
  x: number;
  y: number;
  timer: number;
  /** The hold already flagged the square, so letting go does nothing more. */
  held: boolean;
}

const SHOVEL_ICON = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9.5 14.5 18 6" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/><path d="M15.5 3.5l5 5" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/><path d="M4.4 12.6 6.2 10.8l7 7-1.8 1.8a3.2 3.2 0 0 1-4.5 0l-2.5-2.5a3.2 3.2 0 0 1 0-4.5z" fill="currentColor"/></svg>`;
const FLAG_ICON = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3v18" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/><path d="M7 4h11.5l-3.2 4.2 3.2 4.3H7z" fill="currentColor"/></svg>`;

export class MinesView {
  private readonly el: HTMLElement;
  private readonly fieldEl: HTMLElement;
  private readonly leftEl: HTMLElement;
  private readonly modeButtons: HTMLButtonElement[];
  private squares: HTMLElement[] = [];
  private state: MinesState | null = null;
  private press: Press | null = null;
  /** The last pointer was a mouse, so a right click (not a long touch) is asking for a flag. */
  private mouse = false;
  flagging = false;

  constructor(
    table: HTMLElement,
    private readonly host: MinesHost,
  ) {
    this.el = document.createElement('div');
    this.el.className = 'mines';
    this.el.hidden = true;
    this.el.innerHTML = `
      <div class="mines-field" role="grid"></div>
      <div class="mines-bar">
        <div class="mines-mode" role="group">
          <button type="button" data-mode="dig">${SHOVEL_ICON}<span class="mines-dig"></span></button>
          <button type="button" data-mode="flag">${FLAG_ICON}<span class="mines-flag"></span></button>
        </div>
        <div class="mines-left" aria-live="polite"></div>
      </div>`;
    table.appendChild(this.el);
    this.fieldEl = this.el.querySelector('.mines-field') as HTMLElement;
    this.leftEl = this.el.querySelector('.mines-left') as HTMLElement;
    this.modeButtons = [...this.el.querySelectorAll<HTMLButtonElement>('[data-mode]')];

    // The card table listens for drags too; nothing here should reach it.
    for (const type of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel', 'click'] as const) {
      this.el.addEventListener(type, (e) => e.stopPropagation());
    }
    this.fieldEl.addEventListener('pointerdown', (e) => this.onDown(e));
    this.fieldEl.addEventListener('pointermove', (e) => this.onMove(e));
    this.fieldEl.addEventListener('pointerup', (e) => this.onUp(e));
    this.fieldEl.addEventListener('pointercancel', () => this.cancelPress());
    this.fieldEl.addEventListener('contextmenu', (e) => this.onContextMenu(e));
    for (const button of this.modeButtons) {
      button.addEventListener('click', () => {
        this.flagging = button.dataset.mode === 'flag';
        this.drawBar();
      });
    }
  }

  /** Draws `state`, or hides the field when another game is on the table. */
  show(state: MinesState): void {
    const resized = !this.state || this.state.rows !== state.rows || this.state.cols !== state.cols;
    this.state = state;
    this.el.hidden = false;
    if (resized || this.squares.length !== state.rows * state.cols) {
      this.build(state);
    }
    this.size();
    this.drawSquares(state);
    this.drawBar();
  }

  hide(): void {
    this.cancelPress();
    this.el.hidden = true;
    this.state = null;
  }

  /** Back to digging, for a new game. */
  resetMode(): void {
    this.flagging = false;
    this.drawBar();
  }

  /** Resizes to the table after a rotation or resize, and picks up a change of language. */
  relayout(): void {
    if (this.state) {
      this.fieldEl.setAttribute('aria-label', t().field);
      this.size();
      this.drawBar();
    }
  }

  private build(state: MinesState): void {
    this.fieldEl.setAttribute('aria-label', t().field);
    const squares: HTMLElement[] = [];
    for (let cell = 0; cell < state.rows * state.cols; cell++) {
      const square = document.createElement('div');
      square.dataset.cell = String(cell);
      squares.push(square);
    }
    this.fieldEl.replaceChildren(...squares);
    this.squares = squares;
  }

  private size(): void {
    const state = this.state;
    const table = this.el.parentElement;
    if (!state || !table) {
      return;
    }
    // Measure the bar laid out under the field: it is taller when it wraps (narrow screen, long words).
    this.el.classList.remove('beside');
    const bar = this.el.querySelector('.mines-bar') as HTMLElement;
    const below = bar.offsetHeight + BAR_GAP;
    const fit = fitMines(state.rows, state.cols, table.clientWidth, table.clientHeight, { below, beside: MINES_BAR.beside });
    this.el.classList.toggle('beside', fit.barBeside);
    this.el.style.setProperty('--sq', `${fit.square}px`);
    this.el.style.setProperty('--cols', String(state.cols));
  }

  private drawSquares(state: MinesState): void {
    const lost = isLost(state);
    const won = isWon(state);
    for (let cell = 0; cell < this.squares.length; cell++) {
      const square = this.squares[cell];
      const mark = state.marks[cell];
      const value = state.field[cell] ?? '';
      const row = Math.floor(cell / state.cols);
      const col = cell % state.cols;
      let classes = 'sq';
      if ((row + col) % 2 === 1) {
        classes += ' alt';
      }
      let text = '';
      if (mark === DUG && value === MOLE) {
        classes += ' dug mole hit';
      } else if (mark === DUG) {
        classes += ` dug n${value}`;
        if (value !== '0') {
          text = value;
        }
      } else if (mark === FLAGGED) {
        classes += ' flag';
        if (lost && value !== MOLE) {
          classes += ' wrong';
        }
      } else if (mark === COVERED && value === MOLE && lost) {
        classes += ' dug mole';
      } else if (mark === COVERED && value === MOLE && won) {
        classes += ' flag';
      }
      if (square.className !== classes) {
        square.className = classes;
      }
      if (square.textContent !== text) {
        square.textContent = text;
      }
    }
  }

  private drawBar(): void {
    const words = t();
    const state = this.state;
    (this.el.querySelector('.mines-dig') as HTMLElement).textContent = words.dig;
    (this.el.querySelector('.mines-flag') as HTMLElement).textContent = words.flag;
    for (const button of this.modeButtons) {
      const on = (button.dataset.mode === 'flag') === this.flagging;
      button.classList.toggle('selected', on);
      button.setAttribute('aria-pressed', String(on));
    }
    this.fieldEl.classList.toggle('flagging', this.flagging);
    if (state) {
      this.leftEl.textContent = words.molesLeft(molesLeft(state));
      this.el.classList.toggle('over', isLost(state) || isWon(state));
    }
  }

  private cellAt(e: Event): number {
    const square = (e.target as Element).closest<HTMLElement>('[data-cell]');
    if (!square) {
      return -1;
    }
    return Number(square.dataset.cell);
  }

  private onDown(e: PointerEvent): void {
    this.mouse = e.pointerType === 'mouse';
    if (!e.isPrimary || this.press || this.host.busy()) {
      return;
    }
    const cell = this.cellAt(e);
    if (cell < 0) {
      return;
    }
    if (this.mouse && e.button !== 0) {
      return; // A right click flags through the context menu event.
    }
    const press: Press = { pointerId: e.pointerId, cell, x: e.clientX, y: e.clientY, timer: 0, held: false };
    press.timer = window.setTimeout(() => {
      press.held = true;
      this.squares[cell]?.classList.remove('pressed');
      if (this.host.flag(cell)) {
        navigator.vibrate?.(15);
      } else {
        this.nope(cell);
      }
    }, HOLD_MS);
    this.press = press;
    this.squares[cell]?.classList.add('pressed');
  }

  private onMove(e: PointerEvent): void {
    const press = this.press;
    if (press && e.pointerId === press.pointerId && Math.hypot(e.clientX - press.x, e.clientY - press.y) > SLOP_PX) {
      this.cancelPress();
    }
  }

  private onUp(e: PointerEvent): void {
    const press = this.press;
    if (!press || e.pointerId !== press.pointerId) {
      return;
    }
    this.cancelPress();
    if (press.held || this.host.busy()) {
      return;
    }
    if (!this.host.tap(press.cell, this.flagging)) {
      this.nope(press.cell);
    }
  }

  private cancelPress(): void {
    if (this.press) {
      window.clearTimeout(this.press.timer);
      this.squares[this.press.cell]?.classList.remove('pressed');
      this.press = null;
    }
  }

  /** A long touch also raises a context menu on Android: only a mouse's right click counts. */
  private onContextMenu(e: MouseEvent): void {
    e.preventDefault();
    if (!this.mouse || this.host.busy()) {
      return;
    }
    const cell = this.cellAt(e);
    if (cell >= 0 && !this.host.flag(cell)) {
      this.nope(cell);
    }
  }

  /** A little shake for a tap that does nothing. */
  private nope(cell: number): void {
    const square = this.squares[cell];
    if (!square) {
      return;
    }
    square.classList.remove('nope');
    void square.offsetWidth;
    square.classList.add('nope');
  }
}
