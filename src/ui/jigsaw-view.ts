// Draws the Jigsaw: the board, a tray that shows every piece at once, and the pieces, each on a canvas of its
// own. A piece can be dragged, or tapped and then put down with a second tap. The rules are in
// src/core/jigsaw.ts; how the pieces are cut and how big everything is, in jigsaw-cut.ts.

import { homeCount, lay, pieceCount, placeOf, putBack, sizeOf, traySlots, type JigsawState } from '../core/jigsaw';
import { SCENE_H, SCENE_W } from '../core/scenes';
import { wordsOf } from './i18n';
import { KNOB, cutPieces, fitJigsaw, overTray, piecePath, type JigsawFit } from './jigsaw-cut';
import { cover, pictureUrl, sceneShown } from './jigsaw-picture';
import { playSound } from './sound';
import { loadJigsawGuide, saveJigsawGuide } from './storage';
import type { GameView, ViewHost } from './views';
import { JIGSAW_WORDS } from './words/jigsaw';
import { DRAG_PX } from './tap';
import './jigsaw.css';

/** A piece under a finger is held this much above it (in pieces), so it can be seen. */
const LIFT = 0.42;
const MOST_LIFT_PX = 44;
/** Sharper than this is wasted, and slow to draw. */
const MOST_SHARPNESS = 2;
/** How strongly the picture shows on the empty board. */
const GUIDE_STRENGTH = 0.3;

const EYE =
  '<svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"/><circle cx="12" cy="12" r="3" fill="currentColor"/></svg>';
const FRAME =
  '<svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><rect x="3" y="4.5" width="18" height="15" rx="2" fill="none" stroke="currentColor" stroke-width="2.2"/><path d="M4 17l5.5-6 4 4 2.5-2.5 4 4.5" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"/><circle cx="16" cy="9" r="1.6" fill="currentColor"/></svg>';

interface Press {
  pointerId: number;
  /** The piece under the finger, or -1. */
  piece: number;
  startX: number;
  startY: number;
  /** From the finger to the middle of the piece. */
  offX: number;
  offY: number;
  dragging: boolean;
  /** Where the middle of the dragged piece is now. */
  x: number;
  y: number;
}

export class JigsawView implements GameView<JigsawState> {
  private readonly el: HTMLElement;
  private readonly boardEl: HTMLCanvasElement;
  private readonly trayEl: HTMLElement;
  private readonly piecesEl: HTMLElement;
  private readonly barEl: HTMLElement;
  private readonly countEl: HTMLElement;
  private readonly guideBtn: HTMLButtonElement;
  private readonly pictureBtn: HTMLButtonElement;
  private pieceEls: HTMLCanvasElement[] = [];
  private slots: number[] = [];
  private state: JigsawState | null = null;
  /** The jigsaw the pieces were made for. */
  private dealt = '';
  private image: HTMLImageElement | null = null;
  private fit: JigsawFit | null = null;
  /** The size and picture the pieces were last drawn at. */
  private painted = '';
  private press: Press | null = null;
  /** The piece tapped, waiting for a tap on where it goes, or -1. */
  private chosen = -1;
  private guide = loadJigsawGuide();
  /** The next piece to move lies on top of the others. */
  private top = 10;

  constructor(
    table: HTMLElement,
    private readonly host: ViewHost,
  ) {
    this.el = document.createElement('div');
    this.el.className = 'jigsaw';
    this.el.hidden = true;
    this.el.innerHTML = `<canvas class="jig-board" role="img"></canvas><div class="jig-tray"></div><div class="jig-pieces"></div>
      <div class="jig-bar"><button type="button" class="jig-btn" data-jig="guide">${EYE}<span></span></button><button type="button" class="jig-btn" data-jig="picture">${FRAME}<span></span></button><div class="jig-count" aria-live="polite"></div></div>`;
    table.appendChild(this.el);
    this.boardEl = this.el.querySelector('.jig-board') as HTMLCanvasElement;
    this.trayEl = this.el.querySelector('.jig-tray') as HTMLElement;
    this.piecesEl = this.el.querySelector('.jig-pieces') as HTMLElement;
    this.barEl = this.el.querySelector('.jig-bar') as HTMLElement;
    this.countEl = this.el.querySelector('.jig-count') as HTMLElement;
    this.guideBtn = this.el.querySelector('[data-jig=guide]') as HTMLButtonElement;
    this.pictureBtn = this.el.querySelector('[data-jig=picture]') as HTMLButtonElement;

    // The card table listens for drags too; nothing here should reach it.
    for (const type of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel', 'click'] as const) {
      this.el.addEventListener(type, (e) => e.stopPropagation());
    }
    this.el.addEventListener('pointerdown', (e) => this.onDown(e));
    this.el.addEventListener('pointermove', (e) => this.onMove(e));
    this.el.addEventListener('pointerup', (e) => this.onUp(e));
    this.el.addEventListener('pointercancel', () => this.cancelPress());
    this.el.addEventListener('contextmenu', (e) => e.preventDefault());
    this.guideBtn.addEventListener('click', () => {
      this.guide = !this.guide;
      saveJigsawGuide(this.guide);
      this.label();
      this.paintBoard();
    });
    this.pictureBtn.addEventListener('click', () => {
      if (!this.host.busy()) {
        this.host.openSettings();
      }
    });
  }

  show(state: JigsawState): void {
    this.el.hidden = false;
    const before = this.state;
    const deal = `${state.seed}:${state.level}:${state.picture}:${state.tall}`;
    const fresh = deal !== this.dealt;
    if (fresh) {
      this.build(state, deal);
    }
    this.state = state;
    this.chosen = -1;
    this.label();
    this.size();
    if (fresh) {
      this.arrange(true);
      return;
    }
    if (before) {
      this.markMoved(before, state);
    }
    this.arrange(false);
  }

  hide(): void {
    this.cancelPress();
    this.el.hidden = true;
    this.state = null;
    // The pieces are big pictures: not worth keeping while another game is on the table.
    this.dealt = '';
    this.image = null;
    this.painted = '';
    this.pieceEls = [];
    this.piecesEl.replaceChildren();
  }

  reset(): void {
    this.cancelPress();
    this.chosen = -1;
  }

  relayout(): void {
    if (this.state) {
      this.cancelPress();
      this.label();
      this.size();
      this.arrange(true);
    }
  }

  /** New pieces for a new jigsaw. They stay out of sight until the picture has loaded. */
  private build(state: JigsawState, deal: string): void {
    this.cancelPress();
    this.dealt = deal;
    this.painted = '';
    this.image = null;
    this.top = 10;
    this.slots = traySlots(state);
    this.pieceEls = Array.from({ length: pieceCount(state) }, () => {
      const el = document.createElement('canvas');
      el.className = 'jig-piece';
      return el;
    });
    this.piecesEl.replaceChildren(...this.pieceEls);
    this.piecesEl.classList.add('loading');
    if (state.picture !== 'photo') {
      sceneShown('jigsaw', state.picture);
    }
    const image = new Image();
    image.src = pictureUrl(state);
    image
      .decode()
      .catch(() => undefined)
      .then(() => {
        if (this.dealt === deal) {
          this.image = image;
          this.piecesEl.classList.remove('loading');
          this.size();
        }
      });
  }

  private label(): void {
    const state = this.state;
    if (!state) {
      return;
    }
    const words = wordsOf(JIGSAW_WORDS);
    (this.guideBtn.querySelector('span') as HTMLElement).textContent = words.guide;
    this.guideBtn.setAttribute('aria-label', words.guide);
    this.guideBtn.setAttribute('aria-pressed', String(this.guide));
    (this.pictureBtn.querySelector('span') as HTMLElement).textContent = words.choose;
    this.pictureBtn.setAttribute('aria-label', words.choose);
    this.countEl.textContent = `${homeCount(state)} / ${pieceCount(state)}`;
    let name = '';
    if (state.picture !== 'photo') {
      name = words.pictures[state.picture];
    }
    this.boardEl.setAttribute('aria-label', name || words.pictures.photo);
  }

  /** Works out how big everything is, and draws the board and the pieces again if that has changed. */
  private size(): void {
    const state = this.state;
    const table = this.el.parentElement;
    if (!state || !table) {
      return;
    }
    const { cols, rows } = sizeOf(state);
    let ratio = SCENE_W / SCENE_H;
    if (state.tall) {
      ratio = SCENE_H / SCENE_W;
    }
    const fit = fitJigsaw(cols, rows, ratio, table.clientWidth, table.clientHeight);
    if (!fit) {
      return;
    }
    this.fit = fit;
    const place = (el: HTMLElement, x: number, y: number, w: number, h: number) => {
      el.style.left = `${x}px`;
      el.style.top = `${y}px`;
      el.style.width = `${w}px`;
      el.style.height = `${h}px`;
    };
    place(this.boardEl, fit.boardX, fit.boardY, fit.cellW * cols, fit.cellH * rows);
    place(this.trayEl, fit.trayX, fit.trayY, fit.trayW, fit.trayH);
    this.barEl.style.left = `${fit.barX}px`;
    this.barEl.style.top = `${fit.barY}px`;
    this.barEl.style.width = `${fit.barW}px`;
    // Words on the buttons only where there is room for them.
    this.barEl.classList.remove('icons');
    if (this.barEl.scrollWidth > this.barEl.clientWidth + 1) {
      this.barEl.classList.add('icons');
    }

    const now = `${this.dealt}:${this.image !== null}:${fit.cellW}:${fit.cellH}`;
    if (this.image && now !== this.painted) {
      this.painted = now;
      this.paintPieces(state, fit, this.image);
      this.paintBoard();
      this.arrange(true);
    }
  }

  private sharpness(): number {
    return Math.min(MOST_SHARPNESS, window.devicePixelRatio || 1);
  }

  /** The empty board, with the picture showing faintly if she wants it to. */
  private paintBoard(): void {
    const { state, fit, image } = this;
    if (!state || !fit || !image) {
      return;
    }
    const { cols, rows } = sizeOf(state);
    const sharp = this.sharpness();
    const w = fit.cellW * cols;
    const h = fit.cellH * rows;
    this.boardEl.width = Math.round(w * sharp);
    this.boardEl.height = Math.round(h * sharp);
    const ctx = this.boardEl.getContext('2d');
    if (!ctx) {
      return;
    }
    ctx.scale(this.boardEl.width / w, this.boardEl.height / h);
    ctx.fillStyle = '#f3ead2';
    ctx.fillRect(0, 0, w, h);
    if (this.guide) {
      ctx.globalAlpha = GUIDE_STRENGTH;
      cover(ctx, image, w, h);
    }
  }

  private paintPieces(state: JigsawState, fit: JigsawFit, image: HTMLImageElement): void {
    const { cols, rows } = sizeOf(state);
    const { cellW, cellH } = fit;
    const sharp = this.sharpness();
    const margin = KNOB * Math.min(cellW, cellH);
    const boardW = cellW * cols;
    const boardH = cellH * rows;
    // The whole picture once at this size: drawing a farm scene afresh for every piece would be slow.
    const whole = document.createElement('canvas');
    whole.width = Math.round(boardW * sharp);
    whole.height = Math.round(boardH * sharp);
    const wholeCtx = whole.getContext('2d');
    if (!wholeCtx) {
      return;
    }
    wholeCtx.imageSmoothingQuality = 'high';
    cover(wholeCtx, image, whole.width, whole.height);

    const cut = cutPieces(state.seed, cols, rows, cellW, cellH);
    const w = cellW + margin * 2;
    const h = cellH + margin * 2;
    this.pieceEls.forEach((el, piece) => {
      el.width = Math.ceil(w * sharp);
      el.height = Math.ceil(h * sharp);
      el.style.width = `${w}px`;
      el.style.height = `${h}px`;
      const ctx = el.getContext('2d');
      if (!ctx) {
        return;
      }
      const path = new Path2D(piecePath(cut, piece, cellW, cellH));
      ctx.scale(sharp, sharp);
      ctx.save();
      ctx.clip(path);
      ctx.drawImage(whole, margin - (piece % cols) * cellW, margin - Math.floor(piece / cols) * cellH, boardW, boardH);
      // Light from the top left, so each piece looks cut from card.
      const edge = Math.max(1, Math.min(cellW, cellH) * 0.02);
      ctx.lineWidth = edge * 1.6;
      ctx.translate(edge * 0.8, edge * 0.8);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.5)';
      ctx.stroke(path);
      ctx.translate(-edge * 1.6, -edge * 1.6);
      ctx.strokeStyle = 'rgba(30, 20, 10, 0.32)';
      ctx.stroke(path);
      ctx.restore();
      ctx.lineWidth = 1;
      ctx.strokeStyle = 'rgba(40, 25, 10, 0.6)';
      ctx.stroke(path);
    });
  }

  /** Where the middle of a piece goes, and how big it is there. */
  private spot(piece: number): { x: number; y: number; scale: number } {
    const state = this.state as JigsawState;
    const fit = this.fit as JigsawFit;
    const place = placeOf(state, piece);
    if (place.in === 'tray') {
      const slot = this.slots[piece];
      return {
        x: fit.trayX + (((slot % fit.trayCols) + 0.5) * fit.trayW) / fit.trayCols,
        y: fit.trayY + ((Math.floor(slot / fit.trayCols) + 0.5) * fit.trayH) / fit.trayRows,
        scale: fit.scale,
      };
    }
    const { cols } = sizeOf(state);
    let x = piece % cols;
    let y = Math.floor(piece / cols);
    if (place.in === 'board') {
      x = place.x;
      y = place.y;
    }
    return { x: fit.boardX + (x + 0.5) * fit.cellW, y: fit.boardY + (y + 0.5) * fit.cellH, scale: 1 };
  }

  private move(piece: number, x: number, y: number, scale: number): void {
    const el = this.pieceEls[piece];
    const fit = this.fit as JigsawFit;
    const margin = KNOB * Math.min(fit.cellW, fit.cellH);
    const w = fit.cellW + margin * 2;
    const h = fit.cellH + margin * 2;
    el.style.transform = `translate(${x - w / 2}px, ${y - h / 2}px) scale(${scale})`;
  }

  /** Puts every piece where it belongs: at once, or sliding there. */
  private arrange(atOnce: boolean): void {
    const state = this.state;
    if (!state || !this.fit) {
      return;
    }
    if (atOnce) {
      this.piecesEl.classList.add('at-once');
    }
    this.pieceEls.forEach((el, piece) => {
      const home = placeOf(state, piece).in === 'home';
      el.classList.toggle('jig-home', home);
      el.classList.toggle('jig-chosen', piece === this.chosen);
      if (home) {
        el.style.zIndex = '1';
      } else if (el.style.zIndex === '' || el.style.zIndex === '1') {
        el.style.zIndex = '2';
      }
      const { x, y, scale } = this.spot(piece);
      this.move(piece, x, y, scale);
    });
    if (atOnce) {
      void this.piecesEl.offsetWidth;
      this.piecesEl.classList.remove('at-once');
    }
  }

  /** After a move: a piece that has just gone home shines for a moment. */
  private markMoved(before: JigsawState, after: JigsawState): void {
    if (before.at.length !== after.at.length) {
      return;
    }
    this.pieceEls.forEach((el, piece) => {
      el.classList.remove('jig-shine');
      if (placeOf(before, piece).in !== 'home' && placeOf(after, piece).in === 'home') {
        void el.offsetWidth;
        el.classList.add('jig-shine');
        playSound('pop');
      }
    });
  }

  // ---- Touch -------------------------------------------------------------------------------

  private point(e: PointerEvent): { x: number; y: number } {
    const box = this.el.getBoundingClientRect();
    return { x: e.clientX - box.left, y: e.clientY - box.top };
  }

  /** The piece at a point that can be moved: the one on top on the board, or the one in that part of the tray. */
  private pieceAt(x: number, y: number): number {
    const { state, fit } = this;
    if (!state || !fit) {
      return -1;
    }
    let best = -1;
    let highest = -1;
    for (let piece = 0; piece < this.pieceEls.length; piece++) {
      const place = placeOf(state, piece);
      if (place.in === 'home') {
        continue;
      }
      const at = this.spot(piece);
      let reachX = (fit.trayW / fit.trayCols) * 0.5;
      let reachY = (fit.trayH / fit.trayRows) * 0.5;
      if (place.in === 'board') {
        reachX = fit.cellW * 0.54;
        reachY = fit.cellH * 0.54;
      }
      if (Math.abs(x - at.x) > reachX || Math.abs(y - at.y) > reachY) {
        continue;
      }
      const height = Number(this.pieceEls[piece].style.zIndex) * 100 + piece;
      if (height > highest) {
        highest = height;
        best = piece;
      }
    }
    return best;
  }

  private onDown(e: PointerEvent): void {
    if (!e.isPrimary || this.press || !this.fit || !this.image || this.host.busy()) {
      return;
    }
    if (e.pointerType === 'mouse' && e.button !== 0) {
      return;
    }
    if ((e.target as Element).closest('.jig-bar')) {
      return;
    }
    e.preventDefault();
    const { x, y } = this.point(e);
    const piece = this.pieceAt(x, y);
    let offX = 0;
    let offY = 0;
    if (piece >= 0) {
      // It grows to full size when it leaves the tray, round the point where it was picked up.
      const at = this.spot(piece);
      offX = (at.x - x) / at.scale;
      offY = (at.y - y) / at.scale;
    }
    if (e.pointerType !== 'mouse') {
      offY -= Math.min(MOST_LIFT_PX, this.fit.cellH * LIFT);
    }
    this.press = { pointerId: e.pointerId, piece, startX: x, startY: y, offX, offY, dragging: false, x, y };
    this.el.setPointerCapture(e.pointerId);
  }

  private onMove(e: PointerEvent): void {
    const press = this.press;
    const fit = this.fit;
    if (!press || !fit || e.pointerId !== press.pointerId || press.piece < 0) {
      return;
    }
    const { x, y } = this.point(e);
    if (!press.dragging) {
      if (Math.hypot(x - press.startX, y - press.startY) <= DRAG_PX) {
        return;
      }
      press.dragging = true;
      this.choose(-1);
      const el = this.pieceEls[press.piece];
      el.classList.remove('jig-shine');
      el.classList.add('jig-held');
      this.top += 1;
      el.style.zIndex = String(this.top);
    }
    press.x = Math.max(0, Math.min(this.el.clientWidth, x + press.offX));
    press.y = Math.max(0, Math.min(this.el.clientHeight, y + press.offY));
    this.move(press.piece, press.x, press.y, 1);
  }

  private onUp(e: PointerEvent): void {
    const press = this.press;
    if (!press || e.pointerId !== press.pointerId) {
      return;
    }
    this.press = null;
    if (press.piece >= 0) {
      this.pieceEls[press.piece].classList.remove('jig-held');
    }
    if (this.host.busy()) {
      this.arrange(false);
      return;
    }
    if (press.dragging && this.neverLeft(press.piece, e)) {
      // A shaky tap, not a drag: the piece is picked up all the same.
      this.arrange(false);
      this.choose(press.piece);
    } else if (press.dragging) {
      this.drop(press);
    } else {
      this.tap(press);
    }
  }

  /** Whether a finger that slid was let go still over the place in the tray where its piece lies. */
  private neverLeft(piece: number, e: PointerEvent): boolean {
    const { x, y } = this.point(e);
    return placeOf(this.state as JigsawState, piece).in === 'tray' && this.pieceAt(x, y) === piece;
  }

  private drop(press: Press): void {
    const fit = this.fit as JigsawFit;
    const { cols, rows } = sizeOf(this.state as JigsawState);
    const x = (press.x - fit.boardX) / fit.cellW - 0.5;
    const y = (press.y - fit.boardY) / fit.cellH - 0.5;
    // Anywhere with some of the piece over the board counts as on it, unless it was let go over the tray.
    const touches = x > -0.9 && y > -0.9 && x < cols - 0.1 && y < rows - 0.1;
    const onBoard = touches && !overTray(fit, press.x, press.y);
    const done = this.host.play<JigsawState>('jigsaw', (state) => {
      if (onBoard) {
        return lay(state, press.piece, x, y);
      }
      return putBack(state, press.piece);
    });
    if (!done) {
      this.arrange(false);
    }
  }

  /** A tap picks a piece up (it glows), and the next tap puts it down in that square of the board. */
  private tap(press: Press): void {
    const state = this.state as JigsawState;
    const fit = this.fit as JigsawFit;
    const held = this.chosen;
    if (held < 0 || press.piece === held) {
      if (press.piece === held) {
        this.choose(-1);
      } else {
        this.choose(press.piece);
      }
      return;
    }
    const { cols, rows } = sizeOf(state);
    const col = Math.floor((press.startX - fit.boardX) / fit.cellW);
    const row = Math.floor((press.startY - fit.boardY) / fit.cellH);
    const onBoard = col >= 0 && row >= 0 && col < cols && row < rows;
    const itsOwn = onBoard && row * cols + col === held;
    if (press.piece >= 0 && !itsOwn) {
      this.choose(press.piece);
      return;
    }
    this.top += 1;
    this.pieceEls[held].style.zIndex = String(this.top);
    this.choose(-1);
    if (onBoard) {
      this.host.play<JigsawState>('jigsaw', (now) => lay(now, held, col, row));
    } else {
      this.host.play<JigsawState>('jigsaw', (now) => putBack(now, held));
    }
  }

  private choose(piece: number): void {
    this.chosen = piece;
    this.pieceEls.forEach((el, index) => el.classList.toggle('jig-chosen', index === piece));
  }

  private cancelPress(): void {
    const press = this.press;
    this.press = null;
    if (press && press.piece >= 0 && this.pieceEls[press.piece]) {
      this.pieceEls[press.piece].classList.remove('jig-held');
      this.arrange(false);
    }
  }
}
