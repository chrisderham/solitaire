// Draws a Sudoku grid with its number pad and turns taps into moves. The grid sits on the card
// table in place of the cards; the app owns the game, the undo history and saving.

import { CELLS, PEERS, clashes, digitCounts, enter, erase, isGiven, toggleNote, valueAt, type SudokuState } from '../core/sudoku';
import { wordsOf } from './i18n';
import type { GameView, ViewHost } from './views';
import { SUDOKU_WORDS } from './words/sudoku';
import './sudoku.css';

/** Space round everything (.sudoku padding in sudoku.css). */
const PAD = 8;
/** Space between the grid and the pad. */
const GAP = 12;
/** Space between pad buttons. */
const BTN_GAP = 6;
/** The thick dark frame round the grid, all sides together. */
const FRAME = 6;
/** The Erase and Notes buttons' height. */
const TOOL = 56;
const BTN_MAX = 84;
const BTN_MIN = 44;
const CELL_MAX = 84;

export interface SudokuFit {
  /** True when the pad stands beside the grid, false when it sits below it. */
  beside: boolean;
  /** Side of one square, in CSS px. */
  cell: number;
  /** Side of a number button. */
  btn: number;
  /** Number buttons in a row of the pad. */
  cols: number;
  /** Height of the Erase and Notes buttons. */
  tool: number;
  /** The grid's side, frame included. */
  grid: number;
  /** The pad's width and height. */
  padWidth: number;
  padHeight: number;
  /** Everything together, padding included; never more than the table. */
  width: number;
  height: number;
}

function cellFor(side: number): number {
  return Math.max(12, Math.min(CELL_MAX, Math.floor((side - FRAME) / 9)));
}

/**
 * The biggest grid that fits a table of `width` × `height` with its number pad, with the pad
 * wherever it leaves the grid biggest: below it (one row of nine buttons, or two rows of five
 * when the table is narrow) or beside it (a 3 × 3 block with the tools underneath).
 */
export function fitSudoku(width: number, height: number): SudokuFit {
  const availW = width - 2 * PAD;
  const availH = height - 2 * PAD;

  // Pad below the grid.
  let cols = 9;
  if (Math.floor((availW - 8 * BTN_GAP) / 9) < BTN_MIN) {
    cols = 5;
  }
  const rows = Math.ceil(9 / cols);
  const belowBtn = Math.min(BTN_MAX, Math.floor((availW - (cols - 1) * BTN_GAP) / cols));
  const belowPadW = cols * belowBtn + (cols - 1) * BTN_GAP;
  const belowPadH = rows * belowBtn + (rows - 1) * BTN_GAP + BTN_GAP + TOOL;
  const belowCell = cellFor(Math.min(availW, availH - belowPadH - GAP));
  const belowGrid = 9 * belowCell + FRAME;
  const below: SudokuFit = {
    beside: false,
    cell: belowCell,
    btn: belowBtn,
    cols,
    tool: TOOL,
    grid: belowGrid,
    padWidth: belowPadW,
    padHeight: belowPadH,
    width: Math.max(belowGrid, belowPadW) + 2 * PAD,
    height: belowGrid + GAP + belowPadH + 2 * PAD,
  };

  // Pad beside the grid: the 3 × 3 block of numbers, then Erase and Notes stacked under it.
  const sideBtn = Math.max(BTN_MIN, Math.min(BTN_MAX, Math.floor((availH - 4 * BTN_GAP - 2 * TOOL) / 3)));
  const sidePadW = 3 * sideBtn + 2 * BTN_GAP;
  const sidePadH = 3 * sideBtn + 4 * BTN_GAP + 2 * TOOL;
  const sideCell = cellFor(Math.min(availH, availW - sidePadW - GAP));
  const sideGrid = 9 * sideCell + FRAME;
  const side: SudokuFit = {
    beside: true,
    cell: sideCell,
    btn: sideBtn,
    cols: 3,
    tool: TOOL,
    grid: sideGrid,
    padWidth: sidePadW,
    padHeight: sidePadH,
    width: sideGrid + GAP + sidePadW + 2 * PAD,
    height: Math.max(sideGrid, sidePadH) + 2 * PAD,
  };

  if (side.cell > below.cell) {
    return side;
  }
  if (side.cell < below.cell) {
    return below;
  }
  if (width > height) {
    return side;
  }
  return below;
}

export class SudokuView implements GameView<SudokuState> {
  private readonly el: HTMLElement;
  private readonly gridEl: HTMLElement;
  private readonly padEl: HTMLElement;
  private readonly cellEls: HTMLElement[] = [];
  private readonly valueEls: HTMLElement[] = [];
  private readonly noteEls: HTMLElement[][] = [];
  private readonly digitButtons: HTMLButtonElement[] = [];
  private readonly eraseButton: HTMLButtonElement;
  private readonly notesButton: HTMLButtonElement;
  /** What each square last showed, so a redraw only touches squares that changed. */
  private readonly shown: string[] = [];
  private state: SudokuState | null = null;
  private selected = -1;
  private notesOn = false;

  constructor(
    table: HTMLElement,
    private readonly host: ViewHost,
  ) {
    this.el = document.createElement('div');
    this.el.className = 'sudoku';
    this.el.hidden = true;

    this.gridEl = document.createElement('div');
    this.gridEl.className = 'sudoku-grid';
    this.gridEl.setAttribute('role', 'grid');
    for (let cell = 0; cell < CELLS; cell++) {
      const row = Math.floor(cell / 9);
      const col = cell % 9;
      const el = document.createElement('div');
      let classes = 'sd-cell';
      if (col % 3 === 2) {
        classes += ' br';
      }
      if (row % 3 === 2) {
        classes += ' bb';
      }
      el.className = classes;
      el.dataset.cell = String(cell);
      const value = document.createElement('span');
      value.className = 'sd-v';
      const notes = document.createElement('span');
      notes.className = 'sd-n';
      const marks: HTMLElement[] = [];
      for (let d = 1; d <= 9; d++) {
        const mark = document.createElement('span');
        marks.push(mark);
        notes.appendChild(mark);
      }
      el.append(value, notes);
      this.gridEl.appendChild(el);
      this.cellEls.push(el);
      this.valueEls.push(value);
      this.noteEls.push(marks);
      this.shown.push('');
    }

    this.padEl = document.createElement('div');
    this.padEl.className = 'sudoku-pad';
    const digits = document.createElement('div');
    digits.className = 'sudoku-digits';
    for (let d = 1; d <= 9; d++) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'sd-digit';
      button.textContent = String(d);
      button.dataset.digit = String(d);
      digits.appendChild(button);
      this.digitButtons.push(button);
    }
    const tools = document.createElement('div');
    tools.className = 'sudoku-tools';
    this.eraseButton = document.createElement('button');
    this.eraseButton.type = 'button';
    this.eraseButton.className = 'sd-tool';
    this.notesButton = document.createElement('button');
    this.notesButton.type = 'button';
    this.notesButton.className = 'sd-tool';
    tools.append(this.eraseButton, this.notesButton);
    this.padEl.append(digits, tools);

    this.el.append(this.gridEl, this.padEl);
    table.appendChild(this.el);

    // The card table listens for drags too; nothing here should reach it.
    for (const type of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel', 'click'] as const) {
      this.el.addEventListener(type, (e) => e.stopPropagation());
    }
    this.gridEl.addEventListener('click', (e) => this.onGridTap(e));
    digits.addEventListener('click', (e) => this.onDigitTap(e));
    this.eraseButton.addEventListener('click', () => this.onErase());
    this.notesButton.addEventListener('click', () => {
      this.notesOn = !this.notesOn;
      this.draw();
    });
  }

  show(state: SudokuState): void {
    this.state = state;
    this.el.hidden = false;
    this.size();
    this.draw();
  }

  hide(): void {
    this.el.hidden = true;
    this.state = null;
    this.selected = -1;
  }

  /** A new game starts with nothing chosen and Notes off. */
  reset(): void {
    this.selected = -1;
    this.notesOn = false;
    if (this.state) {
      this.draw();
    }
  }

  /** Resizes to the table after a rotation or resize, and picks up a change of language. */
  relayout(): void {
    if (this.state) {
      this.size();
      this.draw();
    }
  }

  private size(): void {
    const table = this.el.parentElement;
    if (!table) {
      return;
    }
    const fit = fitSudoku(table.clientWidth, table.clientHeight);
    this.el.classList.toggle('beside', fit.beside);
    this.el.style.setProperty('--cell', `${fit.cell}px`);
    this.el.style.setProperty('--btn', `${fit.btn}px`);
    this.el.style.setProperty('--cols', String(fit.cols));
    this.el.style.setProperty('--tool', `${fit.tool}px`);
    this.el.style.setProperty('--padw', `${fit.padWidth}px`);
  }

  private draw(): void {
    const state = this.state;
    if (!state) {
      return;
    }
    const words = wordsOf(SUDOKU_WORDS);
    this.gridEl.setAttribute('aria-label', words.grid);
    this.padEl.setAttribute('aria-label', words.pad);
    this.eraseButton.textContent = words.erase;
    const switched = this.notesOn ? words.on : words.off;
    this.notesButton.textContent = `${words.notes}: ${switched}`;
    this.notesButton.classList.toggle('selected', this.notesOn);
    this.notesButton.setAttribute('aria-pressed', String(this.notesOn));
    this.el.classList.toggle('noting', this.notesOn);

    const counts = digitCounts(state);
    for (let d = 1; d <= 9; d++) {
      this.digitButtons[d - 1].classList.toggle('allplaced', counts[d] >= 9);
    }

    const bad = clashes(state);
    const chosen = this.selected;
    let chosenDigit = 0;
    const peers = new Set<number>();
    if (chosen >= 0) {
      chosenDigit = valueAt(state, chosen);
      for (const peer of PEERS[chosen]) {
        peers.add(peer);
      }
    }
    for (let cell = 0; cell < CELLS; cell++) {
      const value = valueAt(state, cell);
      const mask = state.notes[cell];
      let classes = 'sd-cell';
      if (cell % 9 % 3 === 2) {
        classes += ' br';
      }
      if (Math.floor(cell / 9) % 3 === 2) {
        classes += ' bb';
      }
      if (isGiven(state, cell)) {
        classes += ' given';
      } else if (value !== 0) {
        classes += ' entry';
      }
      if (peers.has(cell)) {
        classes += ' peer';
      }
      if (chosenDigit !== 0 && value === chosenDigit) {
        classes += ' same';
      }
      if (cell === chosen) {
        classes += ' sel';
      }
      if (bad[cell]) {
        classes += ' clash';
      }
      const key = `${classes}|${value}|${mask}`;
      if (this.shown[cell] === key) {
        continue;
      }
      this.shown[cell] = key;
      const el = this.cellEls[cell];
      // Keep a shake that is playing.
      if (el.classList.contains('nope')) {
        classes += ' nope';
      }
      el.className = classes;
      let text = '';
      if (value !== 0) {
        text = String(value);
      }
      this.valueEls[cell].textContent = text;
      for (let d = 1; d <= 9; d++) {
        let mark = '';
        if (value === 0 && (mask & (1 << (d - 1))) !== 0) {
          mark = String(d);
        }
        this.noteEls[cell][d - 1].textContent = mark;
      }
    }
  }

  private onGridTap(e: Event): void {
    const target = (e.target as Element).closest<HTMLElement>('[data-cell]');
    if (!target || this.host.busy()) {
      return;
    }
    this.selected = Number(target.dataset.cell);
    this.draw();
  }

  private onDigitTap(e: Event): void {
    const button = (e.target as Element).closest<HTMLButtonElement>('[data-digit]');
    if (!button || this.host.busy()) {
      return;
    }
    const digit = Number(button.dataset.digit);
    const cell = this.selected;
    if (cell < 0) {
      this.nope(button);
      return;
    }
    const notesOn = this.notesOn;
    let moved: boolean;
    if (notesOn) {
      moved = this.host.play<SudokuState>('sudoku', (state) => toggleNote(state, cell, digit));
    } else {
      moved = this.host.play<SudokuState>('sudoku', (state) => enter(state, cell, digit));
    }
    if (!moved) {
      this.nope(this.cellEls[cell]);
    }
  }

  private onErase(): void {
    if (this.host.busy()) {
      return;
    }
    const cell = this.selected;
    if (cell < 0) {
      this.nope(this.eraseButton);
      return;
    }
    if (!this.host.play<SudokuState>('sudoku', (state) => erase(state, cell))) {
      this.nope(this.cellEls[cell]);
    }
  }

  /** A little shake for a tap that does nothing. */
  private nope(el: HTMLElement): void {
    el.classList.remove('nope');
    void el.offsetWidth;
    el.classList.add('nope');
  }
}
