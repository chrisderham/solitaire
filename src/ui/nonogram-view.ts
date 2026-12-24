// Draws a Nonograms puzzle and turns touches and drags into moves. The puzzle sits on the card
// table in place of the cards; the app owns the game, the undo history and saving.

import {
  CROSSED,
  EMPTY,
  FILLED,
  clueText,
  colClues,
  colOf,
  isWon,
  lineSatisfied,
  paint,
  rowClues,
  rowOf,
  sizeOf,
  type Mark,
  type NonogramState,
} from '../core/nonogram';
import { wordsOf } from './i18n';
import { NONOGRAM_WORDS } from './words/nonogram';
import type { GameView, ViewHost } from './views';
import { TAP_PX, slid } from './tap';
import './nonogram.css';

/** The gap between the puzzle and the bar under it (.nonogram gap in nonogram.css). */
const BAR_GAP = 10;
/** The room the Fill / Cross bar needs under the puzzle, or beside it when that fits bigger cells. */
export const NONOGRAM_BAR = { below: 72 + BAR_GAP, beside: 150 + 16 };
const PAD = 8;
/** The paper's frame, left and right or top and bottom together. */
const FRAME = 12;
const MIN_CELL = 8;
const MAX_CELL = 96;

export interface NonogramFit {
  /** The side of one square, in px. */
  cell: number;
  /** The clue numbers' font size, and the room one number takes along its line. */
  font: number;
  slotW: number;
  lineH: number;
  /** The room the clues take left of the rows and above the columns. */
  clueW: number;
  clueH: number;
  /** The whole paper, clues and frame included. */
  boardW: number;
  boardH: number;
  barBeside: boolean;
}

/** The paper's size for squares of `cell` px: clues take `rowRuns` numbers across and `colRuns` down. */
function boardFor(size: number, rowRuns: number, colRuns: number, digits: number, cell: number): Omit<NonogramFit, 'barBeside'> {
  const font = Math.max(9, Math.floor(cell * 0.55));
  const slotW = Math.ceil(font * (0.6 * digits + 0.5));
  const lineH = Math.ceil(font * 1.2);
  const clueW = rowRuns * slotW + 10;
  const clueH = colRuns * lineH + 8;
  return { cell, font, slotW, lineH, clueW, clueH, boardW: clueW + size * cell + FRAME, boardH: clueH + size * cell + FRAME };
}

/**
 * The biggest squares that fit the table with the paper and the Fill / Cross bar, with the bar
 * wherever it leaves them biggest. `rowRuns` and `colRuns` are the most numbers any row or column
 * clue has, and `digits` the most digits any one number has.
 */
export function fitNonogram(
  size: number,
  rowRuns: number,
  colRuns: number,
  digits: number,
  width: number,
  height: number,
  bar: { below: number; beside: number } = NONOGRAM_BAR,
): NonogramFit {
  const availW = width - 2 * PAD;
  const availH = height - 2 * PAD;
  let best: NonogramFit | null = null;
  for (const barBeside of [false, true]) {
    for (let cell = MAX_CELL; cell >= MIN_CELL; cell--) {
      const board = boardFor(size, rowRuns, colRuns, digits, cell);
      let fits = false;
      if (barBeside) {
        fits = board.boardW + bar.beside <= availW && board.boardH <= availH;
      } else {
        fits = board.boardW <= availW && board.boardH + bar.below <= availH;
      }
      if (fits || cell === MIN_CELL) {
        if (!best || cell > best.cell) {
          best = { ...board, barBeside };
        }
        break;
      }
    }
  }
  return best as NonogramFit;
}

interface Stroke {
  pointerId: number;
  /** Where the finger went down. */
  x: number;
  y: number;
  start: number;
  /** The square under the finger now. */
  current: number;
  /** Fixed by the first move to another square: along a row ('h') or down a column ('v'). */
  dir: 'h' | 'v' | null;
  /** What the stroke puts on its squares: the mode's mark, or empty when the first square already had it. */
  mark: Mark;
}

const FILL_ICON = `<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="3.5" width="17" height="17" rx="3" fill="currentColor"/></svg>`;
const CROSS_ICON = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5 19 19M19 5 5 19" stroke="currentColor" stroke-width="3.4" stroke-linecap="round"/></svg>`;

export class NonogramView implements GameView<NonogramState> {
  private readonly el: HTMLElement;
  private readonly colsEl: HTMLElement;
  private readonly rowsEl: HTMLElement;
  private readonly cellsEl: HTMLElement;
  private readonly hlRow: HTMLElement;
  private readonly hlCol: HTMLElement;
  private readonly modeButtons: HTMLButtonElement[];
  private cells: HTMLElement[] = [];
  private colEls: HTMLElement[] = [];
  private rowEls: HTMLElement[] = [];
  private rowClueList: number[][] = [];
  private colClueList: number[][] = [];
  private builtFor = '';
  private state: NonogramState | null = null;
  private stroke: Stroke | null = null;
  /** The squares the stroke in progress would change, shown before the finger lifts. */
  private preview = new Map<number, Mark>();
  /** The mark a touch puts down: filled, or crossed. */
  mode: Mark = FILLED;

  constructor(
    table: HTMLElement,
    private readonly host: ViewHost,
  ) {
    this.el = document.createElement('div');
    this.el.className = 'nonogram';
    this.el.hidden = true;
    this.el.innerHTML = `
      <div class="ng-board">
        <div class="ng-corner"></div>
        <div class="ng-cols" aria-hidden="true"></div>
        <div class="ng-rows" aria-hidden="true"></div>
        <div class="ng-cells" role="grid">
          <div class="ng-hl ng-hl-row"></div>
          <div class="ng-hl ng-hl-col"></div>
        </div>
      </div>
      <div class="ng-bar">
        <div class="ng-mode" role="group">
          <button type="button" data-mode="#">${FILL_ICON}<span class="ng-fill"></span></button>
          <button type="button" data-mode="x">${CROSS_ICON}<span class="ng-cross"></span></button>
        </div>
      </div>`;
    table.appendChild(this.el);
    this.colsEl = this.el.querySelector('.ng-cols') as HTMLElement;
    this.rowsEl = this.el.querySelector('.ng-rows') as HTMLElement;
    this.cellsEl = this.el.querySelector('.ng-cells') as HTMLElement;
    this.hlRow = this.el.querySelector('.ng-hl-row') as HTMLElement;
    this.hlCol = this.el.querySelector('.ng-hl-col') as HTMLElement;
    this.modeButtons = [...this.el.querySelectorAll<HTMLButtonElement>('[data-mode]')];

    // The card table listens for drags too; nothing here should reach it.
    for (const type of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel', 'click'] as const) {
      this.el.addEventListener(type, (e) => e.stopPropagation());
    }
    this.cellsEl.addEventListener('pointerdown', (e) => this.onDown(e));
    this.cellsEl.addEventListener('pointermove', (e) => this.onMove(e));
    this.cellsEl.addEventListener('pointerup', (e) => this.onUp(e));
    this.cellsEl.addEventListener('pointercancel', () => this.cancelStroke());
    this.cellsEl.addEventListener('pointerleave', () => {
      if (!this.stroke) {
        this.drawHighlight(-1);
      }
    });
    this.cellsEl.addEventListener('contextmenu', (e) => e.preventDefault());
    for (const button of this.modeButtons) {
      button.addEventListener('click', () => {
        this.mode = button.dataset.mode === CROSSED ? CROSSED : FILLED;
        this.drawBar();
      });
    }
  }

  show(state: NonogramState): void {
    this.state = state;
    this.el.hidden = false;
    const key = `${state.level}:${state.solution}`;
    if (key !== this.builtFor || this.cells.length === 0) {
      this.cancelStroke();
      this.build(state);
      this.builtFor = key;
    }
    this.size();
    this.draw();
    this.drawBar();
  }

  hide(): void {
    this.cancelStroke();
    this.el.hidden = true;
    this.state = null;
  }

  /** Back to filling in, for a new game. */
  reset(): void {
    this.mode = FILLED;
    this.cancelStroke();
    this.drawBar();
  }

  /** Resizes to the table after a rotation or resize, and picks up a change of language. */
  relayout(): void {
    if (this.state) {
      this.size();
      this.drawBar();
    }
  }

  private build(state: NonogramState): void {
    const n = sizeOf(state);
    this.rowClueList = rowClues(state.solution, n);
    this.colClueList = colClues(state.solution, n);
    this.el.style.setProperty('--n', String(n));
    this.el.style.setProperty('--pic', state.color);

    const cells: HTMLElement[] = [];
    for (let cell = 0; cell < n * n; cell++) {
      const square = document.createElement('div');
      let classes = 'ng-c';
      if (cell % n % 5 === 4 && cell % n !== n - 1) {
        classes += ' tr';
      }
      if (Math.floor(cell / n) % 5 === 4 && Math.floor(cell / n) !== n - 1) {
        classes += ' tb';
      }
      square.className = classes;
      cells.push(square);
    }
    this.cellsEl.replaceChildren(this.hlRow, this.hlCol, ...cells);
    this.cells = cells;

    this.colEls = this.colClueList.map((clue, c) => this.clueLine(clue, c, n));
    this.rowEls = this.rowClueList.map((clue, r) => this.clueLine(clue, r, n));
    this.colsEl.replaceChildren(...this.colEls);
    this.rowsEl.replaceChildren(...this.rowEls);
  }

  private clueLine(clue: readonly number[], index: number, n: number): HTMLElement {
    const line = document.createElement('div');
    let classes = 'ng-clue';
    if (index % 5 === 4 && index !== n - 1) {
      classes += ' sep';
    }
    line.className = classes;
    for (const value of clue) {
      const num = document.createElement('span');
      num.textContent = String(value);
      line.appendChild(num);
    }
    line.setAttribute('aria-label', clueText(clue));
    return line;
  }

  private size(): void {
    const state = this.state;
    const table = this.el.parentElement;
    if (!state || !table) {
      return;
    }
    const n = sizeOf(state);
    const runs = (list: number[][]): number => Math.max(...list.map((clue) => clue.length));
    let digits = 1;
    for (const clue of [...this.rowClueList, ...this.colClueList]) {
      for (const value of clue) {
        digits = Math.max(digits, String(value).length);
      }
    }
    // Measure the bar laid out under the puzzle: it is taller when it wraps (narrow screen, long words).
    this.el.classList.remove('beside');
    const bar = this.el.querySelector('.ng-bar') as HTMLElement;
    const below = bar.offsetHeight + BAR_GAP;
    const fit = fitNonogram(n, runs(this.rowClueList), runs(this.colClueList), digits, table.clientWidth, table.clientHeight, {
      below,
      beside: NONOGRAM_BAR.beside,
    });
    this.el.classList.toggle('beside', fit.barBeside);
    const style = this.el.style;
    style.setProperty('--cell', `${fit.cell}px`);
    style.setProperty('--font', `${fit.font}px`);
    style.setProperty('--slot-w', `${fit.slotW}px`);
    style.setProperty('--line-h', `${fit.lineH}px`);
    style.setProperty('--clue-w', `${fit.clueW}px`);
    style.setProperty('--clue-h', `${fit.clueH}px`);
  }

  private draw(): void {
    const state = this.state;
    if (!state) {
      return;
    }
    const n = sizeOf(state);
    // Not built for this puzzle yet (show() tidies up before building a new one).
    if (this.cells.length !== n * n) {
      return;
    }
    const won = isWon(state);
    this.el.classList.toggle('won', won);
    for (let cell = 0; cell < this.cells.length; cell++) {
      const mark = this.preview.get(cell) ?? state.marks[cell];
      let classes = this.cells[cell].className.replace(/ (f|x|pv)\b/g, '');
      if (mark === FILLED) {
        classes += ' f';
      } else if (mark === CROSSED) {
        classes += ' x';
      }
      if (this.preview.has(cell)) {
        classes += ' pv';
      }
      if (this.cells[cell].className !== classes) {
        this.cells[cell].className = classes;
      }
    }
    for (let i = 0; i < n; i++) {
      this.rowEls[i].classList.toggle('satisfied', lineSatisfied(rowOf(state.marks, n, i), this.rowClueList[i]));
      this.colEls[i].classList.toggle('satisfied', lineSatisfied(colOf(state.marks, n, i), this.colClueList[i]));
    }
  }

  private drawBar(): void {
    const words = wordsOf(NONOGRAM_WORDS);
    (this.el.querySelector('.ng-fill') as HTMLElement).textContent = words.fill;
    (this.el.querySelector('.ng-cross') as HTMLElement).textContent = words.cross;
    this.cellsEl.setAttribute('aria-label', words.field);
    for (const button of this.modeButtons) {
      const on = button.dataset.mode === this.mode;
      button.classList.toggle('selected', on);
      button.setAttribute('aria-pressed', String(on));
    }
  }

  /** Lights up the row and column of `cell`, or neither for -1. */
  private drawHighlight(cell: number): void {
    const state = this.state;
    if (!state || cell < 0) {
      this.hlRow.style.display = 'none';
      this.hlCol.style.display = 'none';
      return;
    }
    const n = sizeOf(state);
    this.hlRow.style.display = 'block';
    this.hlCol.style.display = 'block';
    this.hlRow.style.top = `calc(var(--cell) * ${Math.floor(cell / n)})`;
    this.hlCol.style.left = `calc(var(--cell) * ${cell % n})`;
  }

  /** The square under a pointer, or -1 outside the grid. With `clamp`, the nearest square instead. */
  private cellAt(e: PointerEvent, clamp: boolean): number {
    const state = this.state;
    if (!state) {
      return -1;
    }
    const n = sizeOf(state);
    const rect = this.cellsEl.getBoundingClientRect();
    const side = (rect.width - 2 * this.cellsEl.clientLeft) / n;
    if (!(side > 0)) {
      return -1;
    }
    let col = Math.floor((e.clientX - rect.left - this.cellsEl.clientLeft) / side);
    let row = Math.floor((e.clientY - rect.top - this.cellsEl.clientTop) / side);
    if (clamp) {
      col = Math.min(n - 1, Math.max(0, col));
      row = Math.min(n - 1, Math.max(0, row));
    } else if (col < 0 || col >= n || row < 0 || row >= n) {
      return -1;
    }
    return row * n + col;
  }

  private onDown(e: PointerEvent): void {
    const state = this.state;
    if (!state || !e.isPrimary || this.stroke || this.host.busy() || isWon(state)) {
      return;
    }
    if (e.pointerType === 'mouse' && e.button !== 0) {
      return;
    }
    const start = this.cellAt(e, false);
    if (start < 0) {
      return;
    }
    // The first square decides: one that already has this mode's mark is cleared, the others are marked.
    let mark = this.mode;
    if (state.marks[start] === this.mode) {
      mark = EMPTY;
    }
    this.stroke = { pointerId: e.pointerId, x: e.clientX, y: e.clientY, start, current: start, dir: null, mark };
    try {
      this.cellsEl.setPointerCapture(e.pointerId);
    } catch {
      // A pointer that is already gone can't be captured; the stroke still works while it stays inside.
    }
    this.drawHighlight(start);
    this.drawPreview();
  }

  private onMove(e: PointerEvent): void {
    const stroke = this.stroke;
    if (!stroke) {
      if (e.pointerType === 'mouse') {
        this.drawHighlight(this.cellAt(e, false));
      }
      return;
    }
    if (e.pointerId !== stroke.pointerId) {
      return;
    }
    const state = this.state;
    const current = this.cellAt(e, true);
    if (!state || current < 0 || current === stroke.current) {
      return;
    }
    const n = sizeOf(state);
    // A tap that slides over the edge marks only its own square: it takes most of a square to start a line.
    const side = this.cellsEl.getBoundingClientRect().width / n;
    if (!stroke.dir && slid(stroke, e) <= Math.min(TAP_PX, side * 0.8)) {
      return;
    }
    if (!stroke.dir && current !== stroke.start) {
      const dRow = Math.abs(Math.floor(current / n) - Math.floor(stroke.start / n));
      const dCol = Math.abs((current % n) - (stroke.start % n));
      if (dRow > dCol) {
        stroke.dir = 'v';
      } else {
        stroke.dir = 'h';
      }
    }
    stroke.current = current;
    this.drawHighlight(this.strokeEnd(stroke));
    this.drawPreview();
  }

  private onUp(e: PointerEvent): void {
    const stroke = this.stroke;
    if (!stroke || e.pointerId !== stroke.pointerId) {
      return;
    }
    const cells = this.strokeCells(stroke);
    this.cancelStroke();
    if (this.host.busy()) {
      return;
    }
    const mark = stroke.mark;
    if (cells.length === 0 || !this.host.play<NonogramState>('nonogram', (state) => paint(state, cells, mark))) {
      this.nope(stroke.start);
    }
  }

  /** The square the stroke has reached, kept on its row or column. */
  private strokeEnd(stroke: Stroke): number {
    const state = this.state;
    if (!state) {
      return stroke.start;
    }
    const n = sizeOf(state);
    if (stroke.dir === 'h') {
      return Math.floor(stroke.start / n) * n + (stroke.current % n);
    }
    if (stroke.dir === 'v') {
      return Math.floor(stroke.current / n) * n + (stroke.start % n);
    }
    return stroke.start;
  }

  /** Every square from where the stroke began to where it has reached, that it would change. */
  private strokeCells(stroke: Stroke): number[] {
    const state = this.state;
    if (!state) {
      return [];
    }
    const n = sizeOf(state);
    const end = this.strokeEnd(stroke);
    let step = 1;
    if (stroke.dir === 'v') {
      step = n;
    }
    const from = Math.min(stroke.start, end);
    const to = Math.max(stroke.start, end);
    const cells: number[] = [];
    for (let cell = from; cell <= to; cell += step) {
      // Clearing only takes away the mode's own mark: a stroke of clears must not wipe the other kind.
      if (stroke.mark !== EMPTY || state.marks[cell] === this.mode) {
        cells.push(cell);
      }
    }
    return cells;
  }

  private drawPreview(): void {
    const stroke = this.stroke;
    this.preview.clear();
    if (stroke) {
      for (const cell of this.strokeCells(stroke)) {
        this.preview.set(cell, stroke.mark);
      }
    }
    this.draw();
  }

  private cancelStroke(): void {
    const stroke = this.stroke;
    this.stroke = null;
    if (stroke) {
      try {
        this.cellsEl.releasePointerCapture(stroke.pointerId);
      } catch {
        // Already released.
      }
    }
    this.preview.clear();
    this.drawHighlight(-1);
    this.draw();
  }

  /** A little shake for a touch that does nothing. */
  private nope(cell: number): void {
    const square = this.cells[cell];
    if (!square) {
      return;
    }
    square.classList.remove('nope');
    void square.offsetWidth;
    square.classList.add('nope');
  }
}
