// Draws the Nine Men's Morris board and turns taps and drags into placing, moving and taking. The
// board sits on the card table in place of the cards; the app owns the game, the computer's replies
// (see `settle` in core/morris.ts), the undo history and saving.

import {
  COMPUTER,
  EMPTY,
  MILLS,
  PIECES,
  PLAYER,
  POINTS,
  POINT_XY,
  canFly,
  inMill,
  moveFrom,
  movesFor,
  outcome,
  placeAt,
  take,
  takeable,
  type MorrisState,
} from '../core/morris';
import { wordsOf } from './i18n';
import { MORRIS_WORDS, type MorrisWords } from './words/morris';
import type { GameView, ViewHost } from './views';
import { DRAG_PX, stillTap } from './tap';
import './morris.css';

/** The padding round the table (.morris-view in morris.css). */
const PAD = 8;
/** The gap between the status line, the trays and the board. */
const GAP = 10;
/** The wooden frame round the points, in units (one unit is the gap between neighbouring points). */
const FRAME = 0.7;
/** The board is this many units across, frame included. */
const SPAN = 6 + 2 * FRAME;
/** A point never needs to be further from its neighbours than this. */
const MAX_U = 100;
/** Padding inside a tray, the gap between its counters, the caption's height and its gap below. */
const TRAY_PAD = 6;
const SLOT_GAP = 4;
const CAP_H = 22;
const CAP_H_SIDE = 40;
const CAP_GAP = 2;
/** The biggest and the sideways size of a counter waiting in a tray. */
const MAX_T = 44;
const SIDE_T = 40;
/** How long a slide or a fade takes, in step with morris.css. */
const SLIDE_MS = 250;

export interface MorrisFit {
  /** The distance between neighbouring points in px. */
  u: number;
  /** The size of a counter in a tray in px. */
  t: number;
  /** True when the two trays go to the sides of the board instead of above and below it. */
  sideways: boolean;
  /** The size of everything laid out, padding included, in px. */
  width: number;
  height: number;
}

/** The biggest board that lets it, the status line and the two trays fit the table. */
export function fitMorris(width: number, height: number, statusH: number): MorrisFit {
  const innerW = width - 2 * PAD;
  const innerH = height - 2 * PAD;

  // Trays above and below: nine counters in a row.
  const rowT = Math.max(18, Math.min(MAX_T, Math.floor((innerW - 2 * TRAY_PAD - 8 * SLOT_GAP) / 9)));
  const rowW = 9 * rowT + 8 * SLOT_GAP + 2 * TRAY_PAD;
  const rowH = rowT + CAP_H + CAP_GAP + 2 * TRAY_PAD;
  const upU = Math.min(MAX_U, innerW / SPAN, (innerH - statusH - 3 * GAP - 2 * rowH) / SPAN);

  // Trays beside the board: three counters across, three down.
  const colW = 3 * SIDE_T + 2 * SLOT_GAP + 2 * TRAY_PAD;
  const colH = 3 * SIDE_T + 2 * SLOT_GAP + CAP_H_SIDE + CAP_GAP + 2 * TRAY_PAD;
  let sideU = Math.min(MAX_U, (innerW - 2 * colW - 2 * GAP) / SPAN, (innerH - statusH - GAP) / SPAN);
  if (colH > innerH - statusH - GAP) {
    sideU = 0;
  }

  if (sideU > upU) {
    const u = Math.max(8, Math.floor(sideU));
    const board = SPAN * u;
    return {
      u,
      t: SIDE_T,
      sideways: true,
      width: 2 * colW + 2 * GAP + board + 2 * PAD,
      height: statusH + GAP + Math.max(board, colH) + 2 * PAD,
    };
  }
  const u = Math.max(8, Math.floor(upU));
  const board = SPAN * u;
  return {
    u,
    t: rowT,
    sideways: false,
    width: Math.max(board, rowW) + 2 * PAD,
    height: statusH + 3 * GAP + 2 * rowH + board + 2 * PAD,
  };
}

interface Press {
  pointerId: number;
  point: number;
  x: number;
  y: number;
  dragging: boolean;
}

export class MorrisView implements GameView<MorrisState> {
  private readonly el: HTMLElement;
  private readonly statusEl: HTMLElement;
  private readonly boardEl: HTMLElement;
  private readonly computerTray: HTMLElement;
  private readonly playerTray: HTMLElement;
  private readonly computerCaption: HTMLElement;
  private readonly playerCaption: HTMLElement;
  private readonly computerSlots: HTMLElement[] = [];
  private readonly playerSlots: HTMLElement[] = [];
  private points: HTMLElement[] = [];
  private state: MorrisState | null = null;
  private selected: number | null = null;
  private press: Press | null = null;
  /** The next change was a drag that already put the piece down: don't slide it again. */
  private skipSlide = false;
  private u = 0;

  constructor(
    table: HTMLElement,
    private readonly host: ViewHost,
  ) {
    this.el = document.createElement('div');
    this.el.className = 'morris-view';
    this.el.hidden = true;
    this.el.innerHTML = `
      <div class="morris-status" aria-live="polite"></div>
      <div class="morris-play">
        <div class="morris-tray computer"><div class="morris-caption"></div><div class="morris-slots"></div></div>
        <div class="morris-board" role="group"></div>
        <div class="morris-tray player"><div class="morris-caption"></div><div class="morris-slots"></div></div>
      </div>`;
    table.appendChild(this.el);
    this.statusEl = this.el.querySelector('.morris-status') as HTMLElement;
    this.boardEl = this.el.querySelector('.morris-board') as HTMLElement;
    this.computerTray = this.el.querySelector('.morris-tray.computer') as HTMLElement;
    this.playerTray = this.el.querySelector('.morris-tray.player') as HTMLElement;
    this.computerCaption = this.computerTray.querySelector('.morris-caption') as HTMLElement;
    this.playerCaption = this.playerTray.querySelector('.morris-caption') as HTMLElement;

    // The card table listens for drags too; nothing here should reach it.
    for (const type of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel', 'click'] as const) {
      this.el.addEventListener(type, (e) => e.stopPropagation());
    }
    this.boardEl.addEventListener('pointerdown', (e) => this.onDown(e));
    this.boardEl.addEventListener('pointermove', (e) => this.onMove(e));
    this.boardEl.addEventListener('pointerup', (e) => this.onUp(e));
    this.boardEl.addEventListener('pointercancel', () => this.cancelPress());
    this.boardEl.addEventListener('contextmenu', (e) => e.preventDefault());
    // A tap on a point arrives as a pointer press; a key press on a focused point arrives as a click
    // with no position.
    this.boardEl.addEventListener('click', (e) => {
      if (e.detail !== 0) {
        return;
      }
      const index = this.points.indexOf((e.target as HTMLElement).closest('.morris-pt') as HTMLElement);
      if (index >= 0 && this.state && !this.host.busy()) {
        this.tap(this.state, index);
      }
    });
    this.build();
  }

  show(state: MorrisState): void {
    const before = this.state;
    this.state = state;
    this.selected = null;
    this.el.hidden = false;
    this.size();
    this.draw(state);
    if (before) {
      this.animate(before, state);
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
      this.draw(this.state);
    }
  }

  /** Resizes to the table after a rotation or resize, and picks up a change of language. */
  relayout(): void {
    if (this.state) {
      this.size();
      this.draw(this.state);
    }
  }

  private build(): void {
    const lines = MILLS.map(([a, b, c]) => {
      const [ax, ay] = POINT_XY[a];
      const [bx, by] = POINT_XY[b];
      const [cx, cy] = POINT_XY[c];
      const at = (x: number, y: number): string => `${(FRAME + x) * 100} ${(FRAME + y) * 100}`;
      return `M${at(ax, ay)}L${at(bx, by)}L${at(cx, cy)}`;
    }).join('');
    const side = SPAN * 100;
    const svg = `<svg class="morris-lines" viewBox="0 0 ${side} ${side}" aria-hidden="true"><path d="${lines}"/></svg>`;
    this.boardEl.insertAdjacentHTML('afterbegin', svg);

    const points: HTMLElement[] = [];
    for (let index = 0; index < POINTS; index++) {
      const point = document.createElement('button');
      point.type = 'button';
      point.className = 'morris-pt';
      const [col, row] = POINT_XY[index];
      point.style.left = `calc(var(--u) * ${FRAME + col})`;
      point.style.top = `calc(var(--u) * ${FRAME + row})`;
      points.push(point);
    }
    this.boardEl.append(...points);
    this.points = points;

    for (let i = 0; i < PIECES; i++) {
      const mine = document.createElement('span');
      mine.className = 'morris-slot';
      const theirs = document.createElement('span');
      theirs.className = 'morris-slot';
      this.playerSlots.push(mine);
      this.computerSlots.push(theirs);
    }
    (this.playerTray.querySelector('.morris-slots') as HTMLElement).append(...this.playerSlots);
    (this.computerTray.querySelector('.morris-slots') as HTMLElement).append(...this.computerSlots);
  }

  private size(): void {
    const table = this.el.parentElement;
    if (!table) {
      return;
    }
    const fit = fitMorris(table.clientWidth, table.clientHeight, this.statusEl.offsetHeight || 30);
    this.el.classList.toggle('side', fit.sideways);
    this.el.style.setProperty('--u', `${fit.u}px`);
    this.el.style.setProperty('--t', `${fit.t}px`);
    this.u = fit.u;
  }

  private words(): MorrisWords {
    return wordsOf(MORRIS_WORDS);
  }

  private statusText(state: MorrisState, words: MorrisWords): string {
    const result = outcome(state);
    if (result === 'player') {
      return words.statusWon;
    }
    if (result === 'computer') {
      return words.statusLost;
    }
    if (result === 'draw') {
      return words.statusDraw;
    }
    if (state.turn === 'computer') {
      if (state.taking) {
        return words.statusComputerMill;
      }
      return words.statusThinking;
    }
    if (state.taking) {
      return words.statusTake;
    }
    if (state.inHand[0] > 0) {
      return words.statusPlace;
    }
    if (canFly(state, 'player')) {
      return words.statusFly;
    }
    return words.statusMove;
  }

  private pieceAt(index: number): HTMLElement | null {
    return this.points[index]?.querySelector<HTMLElement>(':scope > .morris-piece:not(.taken)') ?? null;
  }

  /** Puts every piece, light and label where the game says. */
  private draw(state: MorrisState): void {
    const words = this.words();
    const over = outcome(state) !== null;
    const hers = state.turn === 'player' && !over;
    const landing = this.selected === null ? [] : movesFor(state, this.selected);
    const takes = hers ? takeable(state) : [];
    const placing = hers && !state.taking && state.inHand[0] > 0;
    const lastByComputer = state.last !== null && state.board[state.last.to] === COMPUTER;

    this.statusEl.textContent = this.statusText(state, words);
    this.boardEl.setAttribute('aria-label', words.board);

    for (let index = 0; index < POINTS; index++) {
      const point = this.points[index];
      const ch = state.board[index];
      let piece = this.pieceAt(index);
      if (ch === EMPTY) {
        piece?.remove();
        point.setAttribute('aria-label', words.pointEmpty(index + 1));
      } else {
        if (!piece) {
          piece = document.createElement('span');
          point.appendChild(piece);
        }
        piece.className = 'morris-piece';
        piece.classList.add(ch === PLAYER ? 'p' : 'c');
        piece.classList.toggle('selected', index === this.selected);
        piece.classList.toggle('takeable', takes.includes(index));
        piece.classList.toggle('mill', inMill(state.board, index));
        piece.classList.toggle('last', lastByComputer && state.last?.to === index);
        if (ch === PLAYER) {
          point.setAttribute('aria-label', words.pointYours(index + 1));
        } else {
          point.setAttribute('aria-label', words.pointComputers(index + 1));
        }
      }
      point.classList.toggle('place', placing && ch === EMPTY);
      point.classList.toggle('target', landing.includes(index));
      point.classList.toggle('trail', lastByComputer && state.last?.from === index);
    }

    this.fillTray(this.playerSlots, 'p', state.inHand[0]);
    this.fillTray(this.computerSlots, 'c', state.inHand[1]);
    this.playerCaption.textContent = this.caption(state, 'player', words);
    this.computerCaption.textContent = this.caption(state, 'computer', words);
  }

  private caption(state: MorrisState, side: 'player' | 'computer', words: MorrisWords): string {
    const ch = side === 'player' ? PLAYER : COMPUTER;
    const hand = side === 'player' ? state.inHand[0] : state.inHand[1];
    if (hand > 0) {
      return side === 'player' ? words.youToPlace(hand) : words.computerToPlace(hand);
    }
    let onBoard = 0;
    for (const cell of state.board) {
      if (cell === ch) {
        onBoard++;
      }
    }
    return side === 'player' ? words.youOnBoard(onBoard) : words.computerOnBoard(onBoard);
  }

  private fillTray(slots: HTMLElement[], colour: 'p' | 'c', count: number): void {
    slots.forEach((slot, i) => {
      const piece = slot.firstElementChild;
      if (i < count) {
        if (!piece) {
          const made = document.createElement('span');
          made.className = `morris-piece ${colour}`;
          slot.appendChild(made);
        }
      } else if (piece) {
        piece.remove();
      }
    });
  }

  /** Slides or drops the piece that just moved, and fades out the one that was taken. */
  private animate(before: MorrisState, after: MorrisState): void {
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      return;
    }
    const forward = after.ply >= before.ply && after.ply - before.ply <= 1;
    if (!forward) {
      return;
    }
    const moved = after.ply === before.ply + 1 ? after.last : null;
    if (moved && !this.skipSlide) {
      const piece = this.pieceAt(moved.to);
      if (piece) {
        if (moved.from < 0) {
          piece.classList.add('drop');
          window.setTimeout(() => piece.classList.remove('drop'), SLIDE_MS + 30);
        } else {
          const [fromCol, fromRow] = POINT_XY[moved.from];
          const [toCol, toRow] = POINT_XY[moved.to];
          piece.classList.add('flying');
          piece.style.transition = 'none';
          piece.style.transform = `translate(${(fromCol - toCol) * this.u}px, ${(fromRow - toRow) * this.u}px)`;
          void piece.offsetWidth;
          piece.style.transition = '';
          piece.style.transform = '';
          window.setTimeout(() => piece.classList.remove('flying'), SLIDE_MS + 30);
        }
      }
    }
    for (let index = 0; index < POINTS; index++) {
      const was = before.board[index];
      if (was === EMPTY || after.board[index] !== EMPTY) {
        continue;
      }
      if (moved && moved.from === index) {
        continue;
      }
      const ghost = document.createElement('span');
      ghost.className = `morris-piece taken ${was}`;
      this.points[index].appendChild(ghost);
      window.setTimeout(() => ghost.remove(), SLIDE_MS + 30);
    }
  }

  /** The point nearest a pointer, or -1 when it is not close to any. */
  private pointAt(e: PointerEvent): number {
    const rect = this.boardEl.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) {
      return -1;
    }
    const scale = rect.width / (SPAN * this.u);
    const unit = this.u * scale;
    const x = (e.clientX - rect.left) / unit - FRAME;
    const y = (e.clientY - rect.top) / unit - FRAME;
    let best = -1;
    let bestDistance = 0.6;
    for (let index = 0; index < POINTS; index++) {
      const [col, row] = POINT_XY[index];
      const distance = Math.hypot(col - x, row - y);
      if (distance < bestDistance) {
        bestDistance = distance;
        best = index;
      }
    }
    return best;
  }

  private onDown(e: PointerEvent): void {
    if (!e.isPrimary || this.press || this.host.busy() || !this.state) {
      return;
    }
    const point = this.pointAt(e);
    if (point < 0) {
      return;
    }
    this.press = { pointerId: e.pointerId, point, x: e.clientX, y: e.clientY, dragging: false };
    try {
      this.boardEl.setPointerCapture(e.pointerId);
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
      if (Math.hypot(dx, dy) <= DRAG_PX) {
        return;
      }
      if (movesFor(state, press.point).length === 0) {
        return;
      }
      press.dragging = true;
      this.selected = press.point;
      this.draw(state);
      this.pieceAt(press.point)?.classList.add('dragging');
    }
    const piece = this.pieceAt(press.point);
    if (piece) {
      piece.style.transform = `translate(${dx}px, ${dy}px) scale(1.12)`;
    }
  }

  private onUp(e: PointerEvent): void {
    const press = this.press;
    if (!press || e.pointerId !== press.pointerId) {
      return;
    }
    this.press = null;
    const state = this.state;
    const piece = this.pieceAt(press.point);
    if (piece) {
      piece.classList.remove('dragging');
      piece.style.transform = '';
    }
    if (!state || this.host.busy()) {
      return;
    }
    if (press.dragging) {
      const target = this.pointAt(e);
      if (target >= 0 && movesFor(state, press.point).includes(target)) {
        this.skipSlide = true;
        this.doMove(press.point, target);
        this.skipSlide = false;
      } else {
        // Let go where it was, it is picked up, as by a tap. Dropped somewhere it can't go, it is put down.
        if (target !== press.point && !stillTap(press, e)) {
          this.selected = null;
        }
        this.draw(state);
      }
      return;
    }
    this.tap(state, press.point);
  }

  private cancelPress(): void {
    const press = this.press;
    if (press) {
      const piece = this.pieceAt(press.point);
      if (piece) {
        piece.classList.remove('dragging');
        piece.style.transform = '';
      }
      this.press = null;
      if (this.state) {
        this.selected = null;
        this.draw(this.state);
      }
    }
  }

  /** A tap: place a piece, pick one up or put it down, move to a lit point, or take a lit piece. */
  private tap(state: MorrisState, point: number): void {
    if (outcome(state) !== null || state.turn !== 'player') {
      return;
    }
    const ch = state.board[point];
    if (state.taking) {
      if (takeable(state).includes(point)) {
        this.act((s) => take(s, point), point);
      } else if (ch !== EMPTY) {
        this.nope(point);
      }
      return;
    }
    if (state.inHand[0] > 0) {
      if (ch === EMPTY) {
        this.act((s) => placeAt(s, point), point);
      } else {
        this.nope(point);
      }
      return;
    }
    if (ch === PLAYER) {
      if (this.selected === point) {
        this.selected = null;
      } else if (movesFor(state, point).length > 0) {
        this.selected = point;
      } else {
        this.nope(point);
        return;
      }
      this.draw(state);
      return;
    }
    if (ch === COMPUTER) {
      this.nope(point);
      return;
    }
    if (this.selected !== null && movesFor(state, this.selected).includes(point)) {
      this.doMove(this.selected, point);
    }
  }

  private doMove(from: number, to: number): void {
    this.act((s) => moveFrom(s, from, to), to);
  }

  private act(action: (state: MorrisState) => MorrisState | null, shakeAt: number): void {
    if (!this.host.play<MorrisState>('morris', action)) {
      this.nope(shakeAt);
    }
  }

  /** A little shake for a tap that does nothing. */
  private nope(point: number): void {
    const el = this.points[point];
    if (!el) {
      return;
    }
    el.classList.remove('nope');
    void el.offsetWidth;
    el.classList.add('nope');
  }
}
