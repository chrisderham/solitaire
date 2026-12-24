// Veg Patch: draws the vegetable patch and the score, turns a tap-then-tap or a slide onto a
// neighbour into a swap, and animates what follows: the swap, lines popping, explosions, the
// vegetables dropping and new ones falling in from the top. The rules are in src/core/veg.ts; the
// clearing and falling are the game's automatic steps, so each one arrives here as its own state.
//
// Every vegetable keeps an id from one step to the next, so each picture on the patch follows its
// own vegetable: when a step moves it, CSS slides it to the new square.

import { SIZE, TARGET, adjacent, canSwap, possibleMove, swap, type VegState } from '../core/veg';
import { currentLanguage, wordsOf } from './i18n';
import { playSound } from './sound';
import { VEG_ART } from './veg-art';
import { isUpright, type GameView, type ViewHost } from './views';
import { VEG_WORDS } from './words/veg';
import { TAP_PX } from './tap';
import './veg.css';

/** Space kept round everything (.veg padding in veg.css). */
const PAD = 8;
/** The wooden frame round the patch (.veg-bed padding). */
const FRAME = 8;
/** Sideways, the score sits beside the patch in a column this wide (with the gap to it). */
const SIDE_W = 186;
/** Upright, the score sits above the patch in a row this tall (with the gap to it). */
const TOP_H = 78;
/** Vegetables never get bigger than this, so the patch on a big tablet isn't huge. */
const MAX_CELL = 76;
/** A slide this far (in squares) from where the finger went down swaps with that neighbour. */
const SLIDE = 0.4;
/** How long a swap that makes no line takes to go there and come back. */
const BOUNCE_MS = 170;
/** After this long with nothing touched, a swap that works gives a wiggle. */
const HINT_MS = 6000;
/** How long the pop, the explosion, the points and the shuffle note stay (veg.css animations). */
const POP_MS = 300;
const BLAST_MS = 520;
const GAIN_MS = 950;
const NOTE_MS = 2400;

/** The vegetable size that fits the patch, with the score above it (upright) or beside it. */
export function fitVeg(width: number, height: number, sideways: boolean): number {
  const innerW = width - 2 * PAD - 2 * FRAME;
  const innerH = height - 2 * PAD - 2 * FRAME;
  let side: number;
  if (sideways) {
    side = Math.min(innerW - SIDE_W, innerH);
  } else {
    side = Math.min(innerW, innerH - TOP_H);
  }
  return Math.max(24, Math.min(MAX_CELL, Math.floor(side / SIZE)));
}

/** The symbols every vegetable on the patch points to, made once. */
function symbols(): string {
  const parts = VEG_ART.map((art, kind) => `<symbol id="veg-${kind}" viewBox="0 0 40 40">${art}</symbol>`);
  return `<svg class="veg-symbols" aria-hidden="true" width="0" height="0">${parts.join('')}</svg>`;
}

interface Press {
  pointerId: number;
  square: number;
  x: number;
  y: number;
  /** The slide already made a swap (or tried to): lifting the finger does nothing more. */
  used: boolean;
}

export class VegView implements GameView<VegState> {
  private readonly el: HTMLElement;
  private readonly bedEl: HTMLElement;
  private readonly fieldEl: HTMLElement;
  private readonly scoreLabelEl: HTMLElement;
  private readonly scoreEl: HTMLElement;
  private readonly fillEl: HTMLElement;
  private readonly movesEl: HTMLElement;
  /** The picture of every vegetable on the patch, by its id. */
  private pieces = new Map<number, HTMLElement>();
  private state: VegState | null = null;
  private cell = 0;
  private selected: number | null = null;
  private press: Press | null = null;
  /** A swap that makes no line is going there and back: touches wait for it. */
  private bouncing = false;
  private hintTimer = 0;
  private hinted: HTMLElement[] = [];

  constructor(
    private readonly table: HTMLElement,
    private readonly host: ViewHost,
  ) {
    this.el = document.createElement('div');
    this.el.className = 'veg';
    this.el.hidden = true;
    this.el.innerHTML =
      symbols() +
      '<div class="veg-side"><div class="veg-score-box"><div class="veg-score-label"></div><div class="veg-score" aria-live="polite"></div></div>' +
      '<div class="veg-bar" aria-hidden="true"><div class="veg-fill"></div></div><div class="veg-moves"></div></div>' +
      '<div class="veg-bed"><div class="veg-field" role="group"></div></div>';
    table.appendChild(this.el);
    this.bedEl = this.el.querySelector('.veg-bed') as HTMLElement;
    this.fieldEl = this.el.querySelector('.veg-field') as HTMLElement;
    this.scoreLabelEl = this.el.querySelector('.veg-score-label') as HTMLElement;
    this.scoreEl = this.el.querySelector('.veg-score') as HTMLElement;
    this.fillEl = this.el.querySelector('.veg-fill') as HTMLElement;
    this.movesEl = this.el.querySelector('.veg-moves') as HTMLElement;

    // The card table listens for drags too; nothing here should reach it.
    for (const type of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel', 'click'] as const) {
      this.el.addEventListener(type, (e) => e.stopPropagation());
    }
    this.fieldEl.addEventListener('pointerdown', (e) => this.onDown(e));
    this.fieldEl.addEventListener('pointermove', (e) => this.onMove(e));
    this.fieldEl.addEventListener('pointerup', (e) => this.onUp(e));
    this.fieldEl.addEventListener('pointercancel', () => {
      this.press = null;
    });
    this.fieldEl.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  show(state: VegState): void {
    this.el.hidden = false;
    const before = this.state;
    this.state = state;
    this.size();
    if (before === state) {
      return;
    }
    if (before !== null && this.follows(before, state)) {
      this.step(before, state);
    } else {
      this.build(state);
    }
    if (state.phase !== 'ready') {
      this.select(null);
    }
    this.drawScore(state);
    this.restartHint();
  }

  hide(): void {
    this.select(null);
    this.el.hidden = true;
    this.state = null;
    this.press = null;
    this.stopHint();
  }

  reset(): void {
    this.press = null;
    this.select(null);
    this.stopHint();
  }

  relayout(): void {
    if (this.state) {
      this.size();
      this.drawScore(this.state);
    }
  }

  // ---- Drawing ----------------------------------------------------------------------------

  /** Lays the patch out for the table, and puts every vegetable back on its square at the new size. */
  private size(): void {
    const sideways = !isUpright(this.table);
    this.el.classList.toggle('sideways', sideways);
    const cell = fitVeg(this.table.clientWidth, this.table.clientHeight, sideways);
    if (cell === this.cell) {
      return;
    }
    this.cell = cell;
    this.el.style.setProperty('--cell', `${cell}px`);
    if (this.state) {
      const state = this.state;
      this.withoutSliding(() => {
        state.ids.forEach((id, square) => {
          const piece = this.pieces.get(id);
          if (piece) {
            this.place(piece, square);
          }
        });
      });
    }
  }

  /**
   * True when `next` comes straight after `before` in play (a swap, or an automatic step), so the
   * change can be animated. Undo, a new game and a reload are drawn as they are.
   */
  private follows(before: VegState, next: VegState): boolean {
    if (before.seed !== next.seed || before.level !== next.level) {
      return false;
    }
    if (before.phase === 'ready') {
      return next.phase === 'clear' && next.movesLeft === before.movesLeft - 1;
    }
    return next.movesLeft === before.movesLeft && next.spawned >= before.spawned && next.score >= before.score;
  }

  /** Draws `state` from scratch, with nothing moving. */
  private build(state: VegState): void {
    this.fieldEl.replaceChildren();
    this.pieces.clear();
    this.select(null);
    this.fieldEl.setAttribute('aria-label', wordsOf(VEG_WORDS).bed);
    state.ids.forEach((id, square) => {
      if (id >= 0) {
        const piece = this.makePiece(id, state.board[square]);
        this.place(piece, square);
        this.fieldEl.appendChild(piece);
      }
    });
  }

  /** Animates one step of play: vegetables slide to their new squares, popped ones burst, new ones fall in. */
  private step(before: VegState, next: VegState): void {
    const now = new Set<number>();
    for (const id of next.ids) {
      if (id >= 0) {
        now.add(id);
      }
    }
    // Gone: popped by this step.
    for (const [id, piece] of this.pieces) {
      if (!now.has(id)) {
        this.pieces.delete(id);
        piece.classList.add('popping');
        window.setTimeout(() => piece.remove(), POP_MS);
      }
    }
    // New: each column's new vegetables start just above the patch, stacked in the same order, and fall in.
    const newInColumn = new Array<number>(SIZE).fill(0);
    next.ids.forEach((id, square) => {
      if (id >= 0 && !this.pieces.has(id)) {
        newInColumn[square % SIZE]++;
      }
    });
    this.withoutSliding(() => {
      next.ids.forEach((id, square) => {
        if (id >= 0 && !this.pieces.has(id)) {
          const piece = this.makePiece(id, next.board[square]);
          const row = Math.floor(square / SIZE) - newInColumn[square % SIZE];
          this.placeAt(piece, row, square % SIZE);
          this.fieldEl.appendChild(piece);
        }
      });
    });
    // Everything slides (or falls) to where it is now; the further it goes, the longer it takes.
    const at = new Map<number, number>();
    before.ids.forEach((id, square) => at.set(id, square));
    next.ids.forEach((id, square) => {
      const piece = this.pieces.get(id);
      if (!piece) {
        return;
      }
      let rows = 1;
      const from = at.get(id);
      if (from !== undefined) {
        rows = Math.abs(Math.floor(square / SIZE) - Math.floor(from / SIZE));
      } else {
        rows = newInColumn[square % SIZE];
      }
      piece.style.transitionDuration = `${Math.min(320, 150 + 45 * Math.max(0, rows - 1))}ms`;
      this.place(piece, square);
    });
    // A line picked: the points it made, and a bang for each line long enough to explode.
    if (next.cleared.length > 0) {
      this.showGain(next);
    }
    for (const blast of next.blasts) {
      this.showBlast(blast.at, blast.radius);
    }
    if (before.phase === 'shuffle') {
      this.showNote(wordsOf(VEG_WORDS).shuffled);
    }
  }

  private makePiece(id: number, kind: number): HTMLElement {
    const piece = document.createElement('div');
    piece.className = 'veg-piece';
    piece.dataset.id = String(id);
    piece.setAttribute('role', 'img');
    piece.setAttribute('aria-label', wordsOf(VEG_WORDS).kinds[kind] ?? '');
    piece.innerHTML = `<svg viewBox="0 0 40 40"><use href="#veg-${kind}"/></svg>`;
    this.pieces.set(id, piece);
    return piece;
  }

  private place(piece: HTMLElement, square: number): void {
    this.placeAt(piece, Math.floor(square / SIZE), square % SIZE);
  }

  private placeAt(piece: HTMLElement, row: number, col: number): void {
    piece.style.transform = `translate(${col * this.cell}px, ${row * this.cell}px)`;
  }

  /** Moves vegetables in `change` straight to their squares, with no sliding. */
  private withoutSliding(change: () => void): void {
    this.fieldEl.classList.add('still');
    change();
    // Let the browser take the new places in before sliding is allowed again.
    void this.fieldEl.offsetHeight;
    this.fieldEl.classList.remove('still');
  }

  private drawScore(state: VegState): void {
    const words = wordsOf(VEG_WORDS);
    const locale = currentLanguage();
    const target = TARGET[state.level];
    this.scoreLabelEl.textContent = words.score;
    this.scoreEl.textContent = words.of(state.score.toLocaleString(locale), target.toLocaleString(locale));
    this.fillEl.style.width = `${Math.min(100, (100 * state.score) / target)}%`;
    this.fillEl.classList.toggle('full', state.score >= target);
    this.movesEl.textContent = words.moves(state.movesLeft);
    this.movesEl.classList.toggle('low', state.movesLeft <= 3 && state.score < target);
  }

  /** "+180" rising from the middle of what was just picked. */
  private showGain(state: VegState): void {
    let rows = 0;
    let cols = 0;
    for (const square of state.cleared) {
      rows += Math.floor(square / SIZE) + 0.5;
      cols += (square % SIZE) + 0.5;
    }
    const gain = document.createElement('div');
    gain.className = 'veg-gain';
    gain.textContent = `+${state.gained.toLocaleString(currentLanguage())}`;
    gain.style.left = `${(cols / state.cleared.length) * this.cell}px`;
    gain.style.top = `${(rows / state.cleared.length) * this.cell}px`;
    this.fieldEl.appendChild(gain);
    window.setTimeout(() => gain.remove(), GAIN_MS);
  }

  /** A flash of light over the squares an explosion took, and a little shake of the patch. */
  private showBlast(at: number, radius: number): void {
    const blast = document.createElement('div');
    blast.className = 'veg-blast';
    blast.style.setProperty('--blast', `${(2 * radius + 1.6) * this.cell}px`);
    blast.style.left = `${((at % SIZE) + 0.5) * this.cell}px`;
    blast.style.top = `${(Math.floor(at / SIZE) + 0.5) * this.cell}px`;
    this.fieldEl.appendChild(blast);
    window.setTimeout(() => blast.remove(), BLAST_MS);
    this.bedEl.classList.remove('quake');
    void this.bedEl.offsetWidth;
    this.bedEl.classList.add('quake');
  }

  private showNote(text: string): void {
    const note = document.createElement('div');
    note.className = 'veg-note';
    note.textContent = text;
    this.bedEl.appendChild(note);
    window.setTimeout(() => note.remove(), NOTE_MS);
  }

  // ---- Touch ------------------------------------------------------------------------------

  /** The square under the pointer, or -1 off the patch. */
  private squareAt(e: PointerEvent): number {
    const rect = this.fieldEl.getBoundingClientRect();
    const col = Math.floor((e.clientX - rect.left) / this.cell);
    const row = Math.floor((e.clientY - rect.top) / this.cell);
    if (col < 0 || col >= SIZE || row < 0 || row >= SIZE) {
      return -1;
    }
    return row * SIZE + col;
  }

  /** True when a touch can start a swap now. */
  private canTouch(): boolean {
    const state = this.state;
    return state !== null && state.phase === 'ready' && state.movesLeft > 0 && !this.bouncing && !this.host.busy();
  }

  private onDown(e: PointerEvent): void {
    this.stopHint();
    if (this.press || !this.canTouch()) {
      return;
    }
    const square = this.squareAt(e);
    if (square < 0) {
      return;
    }
    e.preventDefault();
    this.fieldEl.setPointerCapture(e.pointerId);
    this.press = { pointerId: e.pointerId, square, x: e.clientX, y: e.clientY, used: false };
  }

  private onMove(e: PointerEvent): void {
    const press = this.press;
    if (!press || press.used || e.pointerId !== press.pointerId) {
      return;
    }
    const dx = e.clientX - press.x;
    const dy = e.clientY - press.y;
    // On a phone the squares are small, so a slide has to cover more of one before it is not a tap.
    const reach = Math.max(SLIDE * this.cell, Math.min(TAP_PX, 0.65 * this.cell));
    if (Math.max(Math.abs(dx), Math.abs(dy)) < reach) {
      return;
    }
    press.used = true;
    const row = Math.floor(press.square / SIZE);
    const col = press.square % SIZE;
    let target = -1;
    if (Math.abs(dx) > Math.abs(dy)) {
      if (dx > 0 && col < SIZE - 1) {
        target = press.square + 1;
      } else if (dx < 0 && col > 0) {
        target = press.square - 1;
      }
    } else if (dy > 0 && row < SIZE - 1) {
      target = press.square + SIZE;
    } else if (dy < 0 && row > 0) {
      target = press.square - SIZE;
    }
    if (target >= 0) {
      this.select(null);
      this.trySwap(press.square, target);
    }
  }

  private onUp(e: PointerEvent): void {
    const press = this.press;
    if (!press || e.pointerId !== press.pointerId) {
      return;
    }
    this.press = null;
    if (press.used || !this.canTouch()) {
      this.restartHint();
      return;
    }
    this.tap(press.square);
    this.restartHint();
  }

  /** Tap one vegetable, then a neighbour, to swap them. Tapping another vegetable picks that one instead. */
  private tap(square: number): void {
    const selected = this.selected;
    if (selected === null) {
      this.select(square);
    } else if (selected === square) {
      this.select(null);
    } else if (adjacent(selected, square)) {
      this.select(null);
      this.trySwap(selected, square);
    } else {
      this.select(square);
    }
  }

  private trySwap(a: number, b: number): void {
    const state = this.state;
    if (!state) {
      return;
    }
    if (canSwap(state, a, b)) {
      this.host.play<VegState>('veg', (now) => swap(now, a, b));
      return;
    }
    this.bounce(state, a, b);
  }

  /** A swap that makes no line: the two go to each other's squares and straight back. */
  private bounce(state: VegState, a: number, b: number): void {
    const pieceA = this.pieces.get(state.ids[a]);
    const pieceB = this.pieces.get(state.ids[b]);
    if (!pieceA || !pieceB) {
      return;
    }
    this.bouncing = true;
    playSound('nope');
    pieceA.style.transitionDuration = `${BOUNCE_MS}ms`;
    pieceB.style.transitionDuration = `${BOUNCE_MS}ms`;
    this.place(pieceA, b);
    this.place(pieceB, a);
    window.setTimeout(() => {
      if (this.state === state) {
        this.place(pieceA, a);
        this.place(pieceB, b);
      }
      window.setTimeout(() => {
        this.bouncing = false;
      }, BOUNCE_MS);
    }, BOUNCE_MS);
  }

  private select(square: number | null): void {
    if (this.selected !== null && this.state) {
      this.pieces.get(this.state.ids[this.selected])?.classList.remove('selected');
    }
    this.selected = square;
    if (square !== null && this.state) {
      this.pieces.get(this.state.ids[square])?.classList.add('selected');
    }
  }

  // ---- Hint -------------------------------------------------------------------------------

  /** Starts the wait for a hint again, if a swap can be made now. */
  private restartHint(): void {
    this.stopHint();
    const state = this.state;
    if (!state || state.phase !== 'ready' || state.movesLeft === 0 || state.score >= TARGET[state.level]) {
      return;
    }
    this.hintTimer = window.setTimeout(() => this.showHint(), HINT_MS);
  }

  private showHint(): void {
    const state = this.state;
    if (!state || this.el.hidden || !this.canTouch()) {
      this.restartHint();
      return;
    }
    const move = possibleMove(state);
    if (!move) {
      return;
    }
    this.hinted = [];
    for (const square of move) {
      const piece = this.pieces.get(state.ids[square]);
      if (piece) {
        piece.classList.add('hint');
        this.hinted.push(piece);
      }
    }
  }

  private stopHint(): void {
    window.clearTimeout(this.hintTimer);
    for (const piece of this.hinted) {
      piece.classList.remove('hint');
    }
    this.hinted = [];
  }
}
