// Draws the Dominoes table and turns taps into her moves. The table sits on the card table in place of the cards;
// the app owns the game, the computer's turn (see `settle` in core/dominoes.ts), the undo history and saving.
// From the top: the computer's tiles face down and the boneyard, the line of tiles, the status with the Draw a tile
// button, and her own tiles along the bottom.

import {
  draw,
  endsFor,
  isBlocked,
  isLost,
  isOver,
  isWon,
  mustDraw,
  play,
  playable,
  pipsIn,
  TILES,
  type DominoesState,
  type End,
  type LineTile,
} from '../core/dominoes';
import { wordsOf } from './i18n';
import { DOMINOES_WORDS } from './words/dominoes';
import type { GameView, ViewHost } from './views';
import { stillTap } from './tap';
import './dominoes.css';

/** The padding round the table (.dom-view in dominoes.css) and the gap between its sections. */
const PAD = 8;
const SECTION_GAP = 6;
/** The gap between her tiles, and between the tiles of the line. */
const HAND_GAP = 6;
const LINE_GAP = 4;
/** The status row: a line or two of text beside the Draw a tile button. */
export const STATUS_HEIGHT = 56;
/** Her tiles are never bigger than this wide (and twice as tall), and are not worth squeezing below this. */
const MAX_HAND_TILE = 64;
const COMFORTABLE_HAND_TILE = 36;
const MIN_HAND_TILE = 20;
/** The tiles of the line (this tall, twice as wide) are never bigger than this, nor smaller than the minimum. */
const MAX_LINE_TILE = 56;
const MIN_LINE_TILE = 12;
/** The line should have room for four rows of tiles this tall when the screen allows. */
const WANTED_LINE_TILE = 26;
/** How long a tile takes to slide into place, in step with dominoes.css. */
const SLIDE_MS = 220;

export interface DominoesFit {
  /** The width of one of her tiles in px (they are twice as tall). */
  hw: number;
  /** The width of one of the computer's face-down tiles. */
  cw: number;
  /** How many rows her tiles take. */
  handRows: number;
  /** The height of the computer's row, and of her tiles. */
  topH: number;
  handH: number;
  /** The room left for the line. */
  lineW: number;
  lineH: number;
}

/**
 * The biggest tiles for her hand that leave room for the line, the status and the computer's row. She keeps to one
 * row of tiles while they stay a comfortable size, then uses more.
 */
export function fitDominoes(width: number, height: number, handCount = 7): DominoesFit {
  const w = width - 2 * PAD;
  const h = height - 2 * PAD;
  const count = Math.max(1, handCount);
  const wanted = 4 * (WANTED_LINE_TILE + LINE_GAP);
  const build = (hw: number): DominoesFit => {
    const perRow = Math.max(1, Math.floor((w + HAND_GAP) / (hw + HAND_GAP)));
    const handRows = Math.ceil(count / perRow);
    const handH = handRows * 2 * hw + (handRows - 1) * HAND_GAP;
    const cw = Math.max(12, Math.round(hw / 2));
    const topH = Math.max(2 * cw + 4, 40);
    return { hw, cw, handRows, topH, handH, lineW: w, lineH: h - topH - STATUS_HEIGHT - handH - 3 * SECTION_GAP };
  };
  for (let rows = 1; rows <= 6; rows++) {
    const perRow = Math.ceil(count / rows);
    const widest = Math.min(MAX_HAND_TILE, Math.floor((w + HAND_GAP) / perRow) - HAND_GAP);
    for (let hw = widest; hw >= COMFORTABLE_HAND_TILE; hw--) {
      const fit = build(hw);
      if (fit.handRows <= rows && fit.lineH >= wanted) {
        return fit;
      }
    }
  }
  for (let hw = MAX_HAND_TILE; hw >= MIN_HAND_TILE; hw--) {
    const fit = build(hw);
    if (fit.lineH >= wanted) {
      return fit;
    }
  }
  return build(MIN_HAND_TILE);
}

// --- The line ---------------------------------------------------------------------------------------------

export interface LineCell {
  col: number;
  row: number;
  /** The tile reads right to left here (odd rows), so its numbers are drawn the other way round. */
  reversed: boolean;
}

/**
 * Where each tile of a line of `n` goes, in tile cells: the first tile played (index `start`) sits in the middle of
 * the middle row; the line grows both ways along that row and turns back like a snake at the edges: the right arm
 * turns down and comes back along the row below, the left arm turns up and comes back along the row above.
 */
export function layoutLine(n: number, start: number, cols: number): LineCell[] {
  const cells: LineCell[] = [];
  if (n === 0) {
    return cells;
  }
  const middle = Math.floor((cols - 1) / 2);
  cells[start] = { col: middle, row: 0, reversed: false };
  const rightRoom = cols - 1 - middle;
  for (let i = start + 1; i < n; i++) {
    const k = i - start - 1;
    if (k < rightRoom) {
      cells[i] = { col: middle + 1 + k, row: 0, reversed: false };
    } else {
      const k2 = k - rightRoom;
      const row = 1 + Math.floor(k2 / cols);
      const within = k2 % cols;
      let col = within;
      if (row % 2 === 1) {
        col = cols - 1 - within;
      }
      cells[i] = { col, row, reversed: row % 2 === 1 };
    }
  }
  for (let i = start - 1; i >= 0; i--) {
    const k = start - 1 - i;
    if (k < middle) {
      cells[i] = { col: middle - 1 - k, row: 0, reversed: false };
    } else {
      const k2 = k - middle;
      const up = Math.floor(k2 / cols);
      const within = k2 % cols;
      let col = within;
      if (up % 2 === 1) {
        col = cols - 1 - within;
      }
      cells[i] = { col, row: -(1 + up), reversed: up % 2 === 0 };
    }
  }
  return cells;
}

export interface LineFit {
  /** The height of one tile of the line in px (they are twice as wide). */
  th: number;
  /** How many tiles fit across. */
  cols: number;
  /** The first and last row used, counting the places one more tile could go at either end. */
  rowMin: number;
  rowMax: number;
}

function rowsOf(cells: readonly LineCell[], into: { min: number; max: number }): void {
  for (const cell of cells) {
    into.min = Math.min(into.min, cell.row);
    into.max = Math.max(into.max, cell.row);
  }
}

/** The biggest tiles that let `n` tiles, and room for one more at either end, fit an area of this size. */
export function fitLine(areaW: number, areaH: number, n: number, start: number): LineFit {
  const more = Math.min(n + 1, 28);
  const grown = more > n ? 1 : 0;
  for (let th = MAX_LINE_TILE; th >= MIN_LINE_TILE; th--) {
    const cols = Math.floor((areaW + LINE_GAP) / (2 * th + LINE_GAP));
    if (cols < 3) {
      continue;
    }
    const rows = { min: 0, max: 0 };
    rowsOf(layoutLine(n, start, cols), rows);
    rowsOf(layoutLine(more, start, cols), rows);
    rowsOf(layoutLine(more, start + grown, cols), rows);
    if ((rows.max - rows.min + 1) * (th + LINE_GAP) - LINE_GAP <= areaH) {
      return { th, cols, rowMin: rows.min, rowMax: rows.max };
    }
  }
  const cols = Math.max(3, Math.floor((areaW + LINE_GAP) / (2 * MIN_LINE_TILE + LINE_GAP)));
  const rows = { min: 0, max: 0 };
  rowsOf(layoutLine(n, start, cols), rows);
  rowsOf(layoutLine(Math.min(n + 1, 28), start, cols), rows);
  rowsOf(layoutLine(Math.min(n + 1, 28), start + 1, cols), rows);
  return { th: MIN_LINE_TILE, cols, rowMin: rows.min, rowMax: rows.max };
}

// --- Drawing ----------------------------------------------------------------------------------------------

/** Which of the nine places in a half show a dot, for each number. */
const PIPS: readonly (readonly number[])[] = [
  [],
  [4],
  [0, 8],
  [0, 4, 8],
  [0, 2, 6, 8],
  [0, 2, 4, 6, 8],
  [0, 2, 3, 5, 6, 8],
];

/** What a tap landed on: one of her tiles ('t' and its id), an end of the line ('e' and the end), or the boneyard. */
type Spot = string;

interface Press {
  pointerId: number;
  spot: Spot | null;
  x: number;
  y: number;
}

export class DominoesView implements GameView<DominoesState> {
  private readonly el: HTMLElement;
  private readonly topEl: HTMLElement;
  private readonly stripEl: HTMLElement;
  private readonly yardBtn: HTMLButtonElement;
  private readonly yardCount: HTMLElement;
  private readonly lineEl: HTMLElement;
  private readonly leftMark: HTMLButtonElement;
  private readonly rightMark: HTMLButtonElement;
  private readonly statusRow: HTMLElement;
  private readonly statusEl: HTMLElement;
  private readonly countsEl: HTMLElement;
  private readonly drawBtn: HTMLButtonElement;
  private readonly handEl: HTMLElement;
  private handTiles = new Map<number, HTMLButtonElement>();
  private lineTiles = new Map<number, HTMLElement>();
  private signatures = new Map<HTMLElement, string>();
  private state: DominoesState | null = null;
  private fit: DominoesFit = fitDominoes(1280, 736);
  private selected: number | null = null;
  private press: Press | null = null;
  private slideTimer = 0;

  constructor(
    table: HTMLElement,
    private readonly host: ViewHost,
  ) {
    this.el = document.createElement('div');
    this.el.className = 'dom-view';
    this.el.hidden = true;
    this.el.innerHTML = `
      <div class="dom-top" role="group">
        <div class="dom-strip"></div>
        <button type="button" class="dom-yard"><span class="dom-pile"><span class="dom-yard-count"></span></span></button>
      </div>
      <div class="dom-line" role="group">
        <button type="button" class="dom-endmark left" hidden></button>
        <button type="button" class="dom-endmark right" hidden></button>
      </div>
      <div class="dom-statusrow">
        <div class="dom-statustext">
          <div class="dom-status" aria-live="polite"></div>
          <div class="dom-counts"></div>
        </div>
        <button type="button" class="dom-drawbtn"></button>
      </div>
      <div class="dom-hand" role="group"></div>`;
    table.appendChild(this.el);
    this.topEl = this.el.querySelector('.dom-top') as HTMLElement;
    this.stripEl = this.el.querySelector('.dom-strip') as HTMLElement;
    this.yardBtn = this.el.querySelector('.dom-yard') as HTMLButtonElement;
    this.yardCount = this.el.querySelector('.dom-yard-count') as HTMLElement;
    this.lineEl = this.el.querySelector('.dom-line') as HTMLElement;
    this.leftMark = this.el.querySelector('.dom-endmark.left') as HTMLButtonElement;
    this.rightMark = this.el.querySelector('.dom-endmark.right') as HTMLButtonElement;
    this.statusRow = this.el.querySelector('.dom-statusrow') as HTMLElement;
    this.statusEl = this.el.querySelector('.dom-status') as HTMLElement;
    this.countsEl = this.el.querySelector('.dom-counts') as HTMLElement;
    this.drawBtn = this.el.querySelector('.dom-drawbtn') as HTMLButtonElement;
    this.handEl = this.el.querySelector('.dom-hand') as HTMLElement;

    // The card table listens for drags too; nothing here should reach it.
    for (const type of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel', 'click'] as const) {
      this.el.addEventListener(type, (e) => e.stopPropagation());
    }
    this.el.addEventListener('pointerdown', (e) => this.onDown(e));
    this.el.addEventListener('pointermove', (e) => this.onMove(e));
    this.el.addEventListener('pointerup', (e) => this.onUp(e));
    this.el.addEventListener('pointercancel', () => {
      this.press = null;
    });
    this.el.addEventListener('pointerleave', () => {
      this.press = null;
    });
    this.el.addEventListener('contextmenu', (e) => e.preventDefault());
    // A key press on a focused tile arrives as a click with no position.
    this.el.addEventListener('click', (e) => {
      if (e.detail === 0) {
        this.tap(this.spotOf(e.target as HTMLElement | null));
      }
    });
    this.drawBtn.addEventListener('click', () => this.doDraw());
  }

  show(state: DominoesState): void {
    this.state = state;
    this.press = null;
    this.selected = null;
    this.el.hidden = false;
    this.size();
    this.drawAll(state);
  }

  hide(): void {
    this.press = null;
    this.el.hidden = true;
    this.state = null;
    this.selected = null;
  }

  /** A new game: nothing chosen. */
  reset(): void {
    this.press = null;
    this.selected = null;
    if (this.state) {
      this.drawAll(this.state);
    }
  }

  /** Resizes to the table after a rotation or resize, and picks up a change of language. */
  relayout(): void {
    if (this.state) {
      this.size();
      this.drawAll(this.state);
    }
  }

  private size(): void {
    const table = this.el.parentElement;
    const state = this.state;
    if (!table || !state) {
      return;
    }
    this.fit = fitDominoes(table.clientWidth, table.clientHeight, state.hand.length);
    this.el.style.setProperty('--cw', `${this.fit.cw}px`);
    this.topEl.style.height = `${this.fit.topH}px`;
    this.statusRow.style.height = `${STATUS_HEIGHT}px`;
    this.handEl.style.height = `${this.fit.handH}px`;
  }

  private reducedMotion(): boolean {
    return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
  }

  // --- Drawing ---------------------------------------------------------------------------------------

  private statusText(state: DominoesState): string {
    const words = wordsOf(DOMINOES_WORDS);
    if (isOver(state)) {
      if (isWon(state)) {
        return words.youWon;
      }
      if (isLost(state)) {
        return words.computerWon;
      }
      return words.draw ?? '';
    }
    if (state.turn === 'computer') {
      if (state.note === 'youPassed') {
        return words.youPassed;
      }
      if (state.drew > 0) {
        return words.computerDrew(state.drew);
      }
      return words.thinking;
    }
    if (mustDraw(state)) {
      return words.mustDraw;
    }
    if (playable(state).length === 0) {
      return words.youPassed;
    }
    if (state.note === 'computerPassed') {
      if (state.drew > 0) {
        return `${words.computerDrew(state.drew)}. ${words.computerPassed}`;
      }
      return words.computerPassed;
    }
    if (state.drew > 0) {
      return words.computerDrew(state.drew);
    }
    return words.yourTurn;
  }

  private drawAll(state: DominoesState): void {
    const words = wordsOf(DOMINOES_WORDS);
    const over = isOver(state);
    const mine = state.turn === 'player' && !over;

    this.statusEl.textContent = this.statusText(state);
    this.statusEl.classList.toggle('over', over);
    if (over && isBlocked(state) && state.hand.length > 0 && state.computer.length > 0) {
      this.countsEl.textContent = words.blocked(pipsIn(state.hand), pipsIn(state.computer));
    } else {
      this.countsEl.textContent = `${words.boneyard(state.yard.length)} · ${words.computerTiles(state.computer.length)}`;
    }
    this.el.setAttribute('aria-label', words.board);
    this.topEl.setAttribute('aria-label', words.computersTiles);
    this.lineEl.setAttribute('aria-label', words.line);
    this.handEl.setAttribute('aria-label', words.yourTiles);

    const drawing = mine && mustDraw(state);
    this.drawBtn.textContent = words.drawTile;
    this.drawBtn.classList.toggle('off', !drawing);
    this.drawBtn.disabled = !drawing;
    this.yardBtn.classList.toggle('ready', drawing);
    this.yardCount.textContent = String(state.yard.length);
    this.yardBtn.setAttribute('aria-label', words.boneyardLabel(state.yard.length));
    this.yardBtn.classList.toggle('empty', state.yard.length === 0);

    this.drawHand(state, mine);
    this.drawLine(state);
    this.drawStrip(state, over);
  }

  /** One half of a domino: nine places, the ones for `n` showing a dot. */
  private fillHalf(half: HTMLElement, n: number): void {
    if (half.childElementCount === 0) {
      for (let cell = 0; cell < 9; cell++) {
        half.appendChild(document.createElement('i'));
      }
    }
    if (this.signatures.get(half) === String(n)) {
      return;
    }
    this.signatures.set(half, String(n));
    for (let cell = 0; cell < 9; cell++) {
      half.children[cell].classList.toggle('on', PIPS[n].includes(cell));
    }
  }

  private makeTile(tag: 'button' | 'div'): HTMLElement {
    const tile = document.createElement(tag);
    if (tile instanceof HTMLButtonElement) {
      tile.type = 'button';
    }
    tile.className = 'dom-tile';
    for (let k = 0; k < 2; k++) {
      const half = document.createElement('span');
      half.className = 'dom-half';
      tile.appendChild(half);
    }
    return tile;
  }

  private showNumbers(tile: HTMLElement, first: number, second: number): void {
    this.fillHalf(tile.children[0] as HTMLElement, first);
    this.fillHalf(tile.children[1] as HTMLElement, second);
  }

  /** Her tiles along the bottom, big and face up; the ones that fit glow a little, the others fade. */
  private drawHand(state: DominoesState, mine: boolean): void {
    const words = wordsOf(DOMINOES_WORDS);
    const fits = new Set<number>(mine ? playable(state) : []);
    const signature = state.hand.join(',') + `|${this.fit.hw}`;
    if (this.signatures.get(this.handEl) !== signature) {
      this.signatures.set(this.handEl, signature);
      const made: HTMLElement[] = [];
      for (const id of state.hand) {
        let tile = this.handTiles.get(id);
        if (!tile) {
          tile = this.makeTile('button') as HTMLButtonElement;
          tile.classList.add('v', 'mine');
          this.showNumbers(tile, TILES[id][0], TILES[id][1]);
          this.handTiles.set(id, tile);
        }
        tile.style.setProperty('--s', `${this.fit.hw}px`);
        made.push(tile);
      }
      for (const id of [...this.handTiles.keys()]) {
        if (!state.hand.includes(id)) {
          this.handTiles.delete(id);
        }
      }
      this.handEl.replaceChildren(...made);
    }
    for (const id of state.hand) {
      const tile = this.handTiles.get(id) as HTMLButtonElement;
      tile.classList.toggle('fits', fits.has(id) && state.line.length > 0);
      // 'nofit', not 'stuck': the page's "no moves" banner already uses .stuck, and its centring would apply.
      tile.classList.toggle('nofit', mine && state.line.length > 0 && !fits.has(id));
      tile.classList.toggle('sel', this.selected === id);
      tile.setAttribute('aria-label', words.tileLabel(TILES[id][0], TILES[id][1]));
      tile.setAttribute('aria-pressed', String(this.selected === id));
    }
  }

  /** The place for the tile at index `i` of a line of `n`, in px inside the line area. */
  private placeOf(cell: { col: number; row: number }, fit: LineFit): { x: number; y: number } {
    const areaW = this.lineEl.clientWidth;
    const areaH = this.lineEl.clientHeight;
    const tw = 2 * fit.th;
    const usedW = fit.cols * (tw + LINE_GAP) - LINE_GAP;
    const usedH = (fit.rowMax - fit.rowMin + 1) * (fit.th + LINE_GAP) - LINE_GAP;
    return {
      x: (areaW - usedW) / 2 + cell.col * (tw + LINE_GAP),
      y: (areaH - usedH) / 2 + (cell.row - fit.rowMin) * (fit.th + LINE_GAP),
    };
  }

  /** The line of tiles, laid out from the middle; the computer's last tile has a ring. */
  private drawLine(state: DominoesState): void {
    const words = wordsOf(DOMINOES_WORDS);
    const n = state.line.length;
    const fit = fitLine(this.lineEl.clientWidth, this.lineEl.clientHeight, n, state.start);
    const cells = layoutLine(n, state.start, fit.cols);
    const animate = !this.reducedMotion();
    const present = new Set<number>();
    const added: HTMLElement[] = [];
    for (let i = 0; i < n; i++) {
      const placed: LineTile = state.line[i];
      present.add(placed.tile);
      let tile = this.lineTiles.get(placed.tile);
      if (!tile) {
        tile = this.makeTile('div');
        tile.classList.add('h');
        if (animate && this.lineTiles.size > 0) {
          tile.classList.add('arrive');
        }
        this.lineTiles.set(placed.tile, tile);
        added.push(tile);
      }
      const cell = cells[i];
      const at = this.placeOf(cell, fit);
      tile.style.setProperty('--s', `${fit.th}px`);
      tile.style.left = `${at.x}px`;
      tile.style.top = `${at.y}px`;
      if (cell.reversed) {
        this.showNumbers(tile, placed.right, placed.left);
      } else {
        this.showNumbers(tile, placed.left, placed.right);
      }
      tile.classList.toggle('last', state.last === placed.tile);
      tile.classList.toggle('double', placed.left === placed.right);
      tile.setAttribute('aria-label', words.tileLabel(placed.left, placed.right));
    }
    for (const [id, tile] of [...this.lineTiles]) {
      if (!present.has(id)) {
        tile.remove();
        this.lineTiles.delete(id);
      }
    }
    if (added.length > 0) {
      this.lineEl.append(...added);
      window.clearTimeout(this.slideTimer);
      this.slideTimer = window.setTimeout(() => {
        for (const tile of added) {
          tile.classList.remove('arrive');
        }
      }, SLIDE_MS + 30);
    }

    // Where a chosen tile that fits both ends can go: a glowing place beside each end.
    const showMarks = this.selected !== null && n > 0;
    this.leftMark.hidden = !showMarks;
    this.rightMark.hidden = !showMarks;
    if (showMarks) {
      const more = Math.min(n + 1, 28);
      const rightCell = layoutLine(more, state.start, fit.cols)[more - 1];
      const leftCell = layoutLine(more, state.start + 1, fit.cols)[0];
      this.placeMark(this.leftMark, leftCell, fit, words.endLeft);
      this.placeMark(this.rightMark, rightCell, fit, words.endRight);
    }
  }

  private placeMark(mark: HTMLElement, cell: LineCell, fit: LineFit, label: string): void {
    const at = this.placeOf(cell, fit);
    mark.style.setProperty('--s', `${fit.th}px`);
    mark.style.left = `${at.x}px`;
    mark.style.top = `${at.y}px`;
    mark.setAttribute('aria-label', label);
  }

  /** The computer's tiles: face down, overlapping when there are many, and face up once the game is over. */
  private drawStrip(state: DominoesState, over: boolean): void {
    const n = state.computer.length;
    const cw = this.fit.cw;
    const room = Math.max(cw, this.stripEl.clientWidth);
    let step = cw + 4;
    if (n > 1) {
      step = Math.min(cw + 4, (room - cw) / (n - 1));
    }
    const signature = `${state.computer.join(',')}|${over}|${cw}|${Math.round(step)}`;
    if (this.signatures.get(this.stripEl) === signature) {
      return;
    }
    this.signatures.set(this.stripEl, signature);
    const made: HTMLElement[] = [];
    for (let k = 0; k < n; k++) {
      const tile = this.makeTile('div');
      tile.classList.add('v', 'theirs');
      tile.style.setProperty('--s', `${cw}px`);
      tile.style.left = `${k * step}px`;
      if (over) {
        const id = state.computer[k];
        this.showNumbers(tile, TILES[id][0], TILES[id][1]);
      } else {
        tile.classList.add('facedown');
      }
      made.push(tile);
    }
    this.stripEl.replaceChildren(...made);
  }

  // --- Touch -----------------------------------------------------------------------------------------

  private spotOf(target: Element | null): Spot | null {
    if (!target) {
      return null;
    }
    const tile = target.closest('.dom-tile.mine');
    if (tile) {
      for (const [id, el] of this.handTiles) {
        if (el === tile) {
          return `t${id}`;
        }
      }
      return null;
    }
    if (target.closest('.dom-endmark.left')) {
      return 'eleft';
    }
    if (target.closest('.dom-endmark.right')) {
      return 'eright';
    }
    if (target.closest('.dom-yard')) {
      return 'yard';
    }
    return null;
  }

  private spotAt(e: PointerEvent): Spot | null {
    return this.spotOf(document.elementFromPoint(e.clientX, e.clientY));
  }

  private onDown(e: PointerEvent): void {
    if (!e.isPrimary || this.press || this.host.busy() || !this.state) {
      return;
    }
    this.press = { pointerId: e.pointerId, spot: this.spotAt(e), x: e.clientX, y: e.clientY };
  }

  private onMove(e: PointerEvent): void {
    const press = this.press;
    if (press && e.pointerId === press.pointerId && !stillTap(press, e) && this.spotAt(e) !== press.spot) {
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
    if (this.host.busy() || !this.state) {
      return;
    }
    if (press.spot !== null && (stillTap(press, e) || this.spotAt(e) === press.spot)) {
      this.tap(press.spot);
    }
  }

  private doDraw(): void {
    if (this.host.busy() || !this.state) {
      return;
    }
    if (!this.host.play<DominoesState>('dominoes', (s) => draw(s))) {
      this.nope(this.yardBtn);
    }
  }

  private doPlay(tile: number, end: End): void {
    if (!this.host.play<DominoesState>('dominoes', (s) => play(s, tile, end))) {
      const el = this.handTiles.get(tile);
      if (el) {
        this.nope(el);
      }
    }
  }

  /** A tap: play a tile (at once when it fits one end, after choosing an end when it fits both), or draw. */
  private tap(spot: Spot | null): void {
    const state = this.state;
    if (spot === null || !state || this.host.busy()) {
      return;
    }
    if (spot === 'yard') {
      this.doDraw();
      return;
    }
    if (state.turn !== 'player' || isOver(state)) {
      return;
    }
    if (spot === 'eleft' || spot === 'eright') {
      const end: End = spot === 'eleft' ? 'left' : 'right';
      if (this.selected !== null && endsFor(state, this.selected).includes(end)) {
        this.doPlay(this.selected, end);
      }
      return;
    }
    const id = Number(spot.slice(1));
    const ends = endsFor(state, id);
    if (ends.length === 0) {
      this.nope(this.handTiles.get(id));
      return;
    }
    if (ends.length === 1) {
      this.doPlay(id, ends[0]);
      return;
    }
    if (this.selected === id) {
      this.selected = null;
    } else {
      this.selected = id;
    }
    this.drawAll(state);
  }

  /** A little shake for a tap that does nothing. */
  private nope(el: HTMLElement | undefined): void {
    if (!el) {
      return;
    }
    el.classList.remove('nope');
    void el.offsetWidth;
    el.classList.add('nope');
  }
}
