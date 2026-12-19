// Corn Maze: draws the hedge maze, the corn, the chillies, the hen and the foxes, runs the clock
// that moves them, and turns the arrow buttons, the keys and a swipe into turns. The rules are in
// src/core/corn.ts. Every step goes through ViewHost.step, so the game is saved without filling the undo
// history. Each animal glides from square to square over the time its own step lasts, so the hen and the
// foxes move smoothly at their own speeds.

import {
  DEN,
  FIERCE_TICKS,
  HEN_EVERY,
  MAZE,
  SIZE,
  TICK_MS,
  carryOn,
  isFierce,
  isDen,
  isWon,
  nextTick,
  steer,
  step,
  type CornState,
  type Dir,
} from '../core/corn';
import { CHILLI_ART, FOX_ART, HEN_ART } from './corn-art';
import { wordsOf } from './i18n';
import { playSound } from './sound';
import { loadBest, saveBest } from './storage';
import type { GameView, ViewHost } from './views';
import { CORN_WORDS } from './words/corn';
import './corn.css';

/** A swipe on the maze turns the hen once it has moved this far. */
const SWIPE_PX = 24;

/** Space kept round everything (.corn-view padding in corn.css), and the gap between its parts. */
export const PAD = 8;
export const GAP = 10;
/** The hedge frame round the maze (5 px each side). */
export const FRAME = 10;
/** Upright: room for the score line above the maze. */
export const HEAD_H = 44;
/** Upright: room for the row of buttons under the maze. */
export const PAD_ROW_H = 86;
/** Sideways: room for each column of two buttons beside the maze. */
export const SIDE_W = 176;
/** Squares never get bigger than this, so a big tablet doesn't get a giant maze. */
const MAX_CELL = 44;
/** The foxes waiting in the den stand side by side, this far apart (in squares). */
const DEN_SPREAD = 0.3;
/** The hen and the foxes flash for the last this many ticks before she cools down. */
const ENDING_TICKS = 40;

type Cover = 'none' | 'start' | 'paused' | 'caught' | 'over';

/** The square size that fits the maze, its score line and its buttons on a table this size. */
export function fitCorn(width: number, height: number, sideways: boolean): number {
  const innerW = width - 2 * PAD;
  const innerH = height - 2 * PAD;
  let cell: number;
  if (sideways) {
    cell = Math.min((innerW - 2 * SIDE_W - 2 * GAP - FRAME) / SIZE, (innerH - FRAME) / SIZE);
  } else {
    cell = Math.min((innerW - FRAME) / SIZE, (innerH - HEAD_H - PAD_ROW_H - 2 * GAP - FRAME) / SIZE);
  }
  return Math.max(8, Math.min(MAX_CELL, Math.floor(cell)));
}

const ICONS: Record<Dir, string> = {
  up: '<path d="M12 20V5"/><path d="m6 11 6-6 6 6"/>',
  down: '<path d="M12 4v15"/><path d="m6 13 6 6 6-6"/>',
  left: '<path d="M20 12H5"/><path d="m11 6-6 6 6 6"/>',
  right: '<path d="M4 12h15"/><path d="m13 6 6 6-6 6"/>',
};

function controlButton(dir: Dir): string {
  return (
    `<button type="button" class="corn-btn" data-dir="${dir}">` +
    `<svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true">${ICONS[dir]}</svg>` +
    `<span data-word="${dir}"></span></button>`
  );
}

/** How a sprite moves: from (fx, fy) to (tx, ty), in squares, starting at `start` (ms) and taking `ms`. */
interface Glide {
  readonly fx: number;
  readonly fy: number;
  readonly tx: number;
  readonly ty: number;
  readonly start: number;
  readonly ms: number;
}

interface Sprite {
  readonly el: HTMLElement;
  glide: Glide;
  /** The square it is on or heading for; -1 before it is first placed. */
  square: number;
}

function standing(x: number, y: number): Glide {
  return { fx: x, fy: y, tx: x, ty: y, start: 0, ms: 0 };
}

function colOf(square: number): number {
  return square % SIZE;
}

function rowOf(square: number): number {
  return Math.floor(square / SIZE);
}

/** True when `a` and `b` are side by side (one step apart). */
function besides(a: number, b: number): boolean {
  return Math.abs(colOf(a) - colOf(b)) + Math.abs(rowOf(a) - rowOf(b)) === 1;
}

function sprite(kind: string, art: string): Sprite {
  const el = document.createElement('div');
  el.className = 'corn-sprite';
  el.dataset.kind = kind;
  el.innerHTML = `<svg viewBox="-10 -10 20 20" aria-hidden="true"><g class="corn-face">${art}</g></svg>`;
  return { el, glide: standing(0, 0), square: -1 };
}

/** Points a sprite left or right. Up and down keep the way it last faced. */
function face(target: Sprite, dir: Dir): void {
  if (dir === 'left' || dir === 'right') {
    target.el.classList.toggle('left', dir === 'left');
  }
}

/** The way from `from` to the square beside it, `to`. */
function wayTo(from: number, to: number): Dir {
  if (to === from - SIZE) {
    return 'up';
  }
  if (to === from + SIZE) {
    return 'down';
  }
  if (to === from - 1) {
    return 'left';
  }
  return 'right';
}

/** The hedges: a rounded block on every hedge square, joined to its neighbours, `inset` in from the edges. */
function hedgeRects(inset: number, fill: string): string {
  const hedge = (row: number, col: number): boolean => row >= 0 && row < SIZE && col >= 0 && col < SIZE && MAZE[row][col] === '#';
  const side = 1 - 2 * inset;
  const out: string[] = [];
  for (let row = 0; row < SIZE; row++) {
    for (let col = 0; col < SIZE; col++) {
      if (!hedge(row, col)) {
        continue;
      }
      out.push(`<rect x="${col + inset}" y="${row + inset}" width="${side}" height="${side}" rx=".24"/>`);
      if (hedge(row, col + 1)) {
        out.push(`<rect x="${col + 0.5}" y="${row + inset}" width="1" height="${side}"/>`);
      }
      if (hedge(row + 1, col)) {
        out.push(`<rect x="${col + inset}" y="${row + 0.5}" width="${side}" height="1"/>`);
      }
      if (hedge(row, col + 1) && hedge(row + 1, col) && hedge(row + 1, col + 1)) {
        out.push(`<rect x="${col + 0.5}" y="${row + 0.5}" width="1" height="1"/>`);
      }
    }
  }
  return `<g fill="${fill}">${out.join('')}</g>`;
}

/** The maze that never changes (hedges, the den and its gate), and the corn and chillies to peck. */
function mazeSvg(): string {
  const items: string[] = [];
  for (let row = 0; row < SIZE; row++) {
    for (let col = 0; col < SIZE; col++) {
      const square = row * SIZE + col;
      const mark = MAZE[row][col];
      if (mark === '.') {
        items.push(
          `<ellipse class="corn-kernel" data-square="${square}" cx="${col + 0.5}" cy="${row + 0.5}" rx=".12" ry=".16"/>`,
        );
      } else if (mark === 'o') {
        items.push(
          `<svg class="corn-chilli" data-square="${square}" x="${col + 0.08}" y="${row + 0.06}" width=".84" height=".84" viewBox="0 0 20 20"><g>${CHILLI_ART}</g></svg>`,
        );
      }
    }
  }
  const den = DEN;
  const denX = colOf(den) + 0.5;
  const denY = rowOf(den) + 0.5;
  const gateY = rowOf(den) - 1 + 0.5;
  return (
    '<svg class="corn-maze" viewBox="0 0 15 15" preserveAspectRatio="none" aria-hidden="true">' +
    '<defs><pattern id="corn-leaves" width=".5" height=".5" patternUnits="userSpaceOnUse">' +
    '<circle cx=".12" cy=".14" r=".09" fill="#6aa84e"/><circle cx=".37" cy=".38" r=".08" fill="#2f6322"/>' +
    '<circle cx=".38" cy=".1" r=".05" fill="#7fbf5e"/></pattern></defs>' +
    hedgeRects(0.04, '#2c5a20') +
    hedgeRects(0.13, '#4e8a35') +
    hedgeRects(0.13, 'url(#corn-leaves)') +
    `<ellipse cx="${denX}" cy="${denY + 0.1}" rx=".46" ry=".36" fill="#8a6a43"/>` +
    `<ellipse cx="${denX}" cy="${denY + 0.14}" rx=".31" ry=".23" fill="#2e2015"/>` +
    `<rect x="${denX - 0.44}" y="${gateY - 0.07}" width=".88" height=".14" rx=".03" fill="#b07a3e" stroke="#6b4521" stroke-width=".03"/>` +
    `<g class="corn-food">${items.join('')}</g></svg>`
  );
}

export class CornView implements GameView<CornState> {
  private readonly el: HTMLElement;
  private readonly fieldEl: HTMLElement;
  private readonly coverEl: HTMLElement;
  private readonly scoreEl: HTMLElement;
  private readonly hensEl: HTMLElement;
  private readonly hotEl: HTMLElement;
  private readonly hotBarEl: HTMLElement;
  private readonly pauseBtn: HTMLButtonElement;
  private readonly noteEl: HTMLElement;
  /** The corn and chillies, by square, so a pecked one can be hidden. */
  private readonly food = new Map<number, SVGElement>();
  private readonly hen: Sprite;
  private foxes: Sprite[] = [];
  private frame = 0;
  private cellPx = 0;
  private state: CornState | null = null;
  private running = false;
  private cover: Cover = 'start';
  private newBest = false;
  private timer = 0;
  private noteTimer = 0;
  /** performance.now() at tick 0 of the game's clock, so tick t is due at origin + t * TICK_MS. */
  private origin = 0;
  /** True while a step of the clock is being drawn: the animals glide rather than jump. */
  private stepping = false;
  private swipe: { id: number; x: number; y: number } | null = null;
  /** The best score at the level being played, read once rather than on every step. */
  private bestFor: { level: string; score: number } | null = null;

  constructor(
    table: HTMLElement,
    private readonly host: ViewHost,
  ) {
    this.el = document.createElement('div');
    this.el.className = 'corn-view';
    this.el.hidden = true;
    this.el.innerHTML =
      '<div class="corn-head"><span class="corn-score"></span><span class="corn-hens" role="img"></span>' +
      '<span class="corn-hot" hidden><svg viewBox="-10 -10 20 20" aria-hidden="true">' +
      HEN_ART +
      '</svg><span class="corn-hot-time"><span class="corn-hot-bar"></span></span></span>' +
      '<button type="button" class="corn-pause"></button></div>' +
      '<div class="corn-wrap"><div class="corn-field" role="img">' +
      mazeSvg() +
      '<div class="corn-note" hidden></div></div>' +
      '<div class="corn-cover" hidden><p class="corn-cover-title"></p><p class="corn-cover-score"></p>' +
      '<p class="corn-cover-best"></p><button type="button" class="corn-play"></button></div></div>' +
      `<div class="corn-pad"><div class="corn-move">${controlButton('left')}${controlButton('right')}</div>` +
      `<div class="corn-act">${controlButton('up')}${controlButton('down')}</div></div>`;
    table.appendChild(this.el);
    this.fieldEl = this.el.querySelector('.corn-field') as HTMLElement;
    this.coverEl = this.el.querySelector('.corn-cover') as HTMLElement;
    this.scoreEl = this.el.querySelector('.corn-score') as HTMLElement;
    this.hensEl = this.el.querySelector('.corn-hens') as HTMLElement;
    this.hotEl = this.el.querySelector('.corn-hot') as HTMLElement;
    this.hotBarEl = this.el.querySelector('.corn-hot-bar') as HTMLElement;
    this.pauseBtn = this.el.querySelector('.corn-pause') as HTMLButtonElement;
    this.noteEl = this.el.querySelector('.corn-note') as HTMLElement;
    this.el.querySelectorAll<SVGElement>('[data-square]').forEach((item) => {
      this.food.set(Number(item.dataset.square), item);
    });
    this.hen = sprite('hen', HEN_ART);
    this.fieldEl.append(this.hen.el);

    // The card table listens for drags too; nothing here should reach it.
    for (const type of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel', 'click'] as const) {
      this.el.addEventListener(type, (e) => e.stopPropagation());
    }
    this.el.addEventListener('contextmenu', (e) => e.preventDefault());
    this.el.querySelectorAll<HTMLElement>('.corn-btn').forEach((button) => {
      const dir = button.dataset.dir as Dir;
      button.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        if (e.pointerType === 'mouse' && e.button !== 0) {
          return;
        }
        button.setPointerCapture?.(e.pointerId);
        button.classList.add('pressed');
        this.turn(dir);
      });
      const letGo = (): void => button.classList.remove('pressed');
      button.addEventListener('pointerup', letGo);
      button.addEventListener('pointercancel', letGo);
      button.addEventListener('lostpointercapture', letGo);
    });
    this.fieldEl.addEventListener('pointerdown', (e) => this.onSwipeStart(e));
    this.fieldEl.addEventListener('pointermove', (e) => this.onSwipeMove(e));
    this.fieldEl.addEventListener('pointerup', (e) => this.onSwipeEnd(e));
    this.fieldEl.addEventListener('pointercancel', (e) => this.onSwipeEnd(e));
    this.el.querySelector('.corn-play')!.addEventListener('click', () => this.onPlay());
    this.pauseBtn.addEventListener('click', () => {
      if (this.running) {
        this.pause();
      } else {
        this.onPlay();
      }
    });
    document.addEventListener('keydown', (e) => this.onKey(e));
    // Put away (home button, another app, screen off): stop the clock.
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        this.pause();
      }
    });
  }

  show(state: CornState): void {
    const appearing = this.el.hidden;
    this.el.hidden = false;
    this.state = state;
    if (appearing) {
      this.stop();
      this.cover = this.restingCover(state);
      this.labels();
      this.size();
    }
    if (state.over) {
      this.stop();
      this.cover = 'over';
    }
    this.draw();
  }

  hide(): void {
    if (this.el.hidden) {
      return;
    }
    this.stop();
    window.cancelAnimationFrame(this.frame);
    this.frame = 0;
    window.clearTimeout(this.noteTimer);
    this.noteEl.hidden = true;
    this.el.hidden = true;
    this.state = null;
  }

  /** A new game: back to "ready" over a fresh maze. */
  reset(): void {
    this.stop();
    this.cover = 'start';
    this.newBest = false;
  }

  relayout(): void {
    if (this.state) {
      this.labels();
      this.size();
      this.draw();
    }
  }

  /** What to show over a game that is not running: ready, paused, caught or over. */
  private restingCover(state: CornState): Cover {
    if (state.over) {
      return 'over';
    }
    if (state.caught) {
      return 'caught';
    }
    if (isWon(state)) {
      return 'none';
    }
    if (state.tick === 0) {
      return 'start';
    }
    return 'paused';
  }

  // ---- The clock ------------------------------------------------------------------------------

  private onPlay(): void {
    const state = this.state;
    if (!state || this.host.busy()) {
      return;
    }
    if (state.over || isWon(state)) {
      this.host.newGame();
    } else if (state.caught) {
      this.host.step<CornState>('corn', (now) => carryOn(now), true);
    }
    this.start();
  }

  private start(): void {
    const state = this.state;
    if (!state || state.over || state.caught || isWon(state) || this.running) {
      return;
    }
    this.running = true;
    this.cover = 'none';
    this.origin = performance.now() - state.tick * TICK_MS;
    this.draw();
    this.schedule();
  }

  /** Stops the clock and shows "Paused", keeping the game where it is. */
  private pause(): void {
    if (!this.running) {
      return;
    }
    this.stop();
    this.cover = 'paused';
    this.draw();
    this.host.step<CornState>('corn', (state) => state, true);
  }

  /** Stops the clock, without changing what the cover says. */
  private stop(): void {
    this.running = false;
    window.clearTimeout(this.timer);
    this.swipe = null;
  }

  private schedule(): void {
    window.clearTimeout(this.timer);
    const state = this.state;
    if (!this.running || !state) {
      return;
    }
    const wait = Math.max(0, this.origin + nextTick(state) * TICK_MS - performance.now());
    this.timer = window.setTimeout(() => this.tick(), wait);
  }

  private tick(): void {
    const before = this.state;
    if (!this.running || !before) {
      return;
    }
    // A sheet opened over the game (Rules, Settings, New game): stop until the player is back.
    if (this.host.busy() || document.hidden) {
      this.pause();
      return;
    }
    const next = step(before);
    if (next === before) {
      this.stop();
      this.cover = this.restingCover(before);
      this.draw();
      return;
    }
    // Saved when something big happens and every ten kernels, not on every step.
    const save =
      next.caught ||
      isWon(next) ||
      next.chillies.length !== before.chillies.length ||
      Math.floor(next.corn.length / 10) !== Math.floor(before.corn.length / 10);
    this.stepping = true;
    const moved = this.host.step<CornState>('corn', (now) => (now === before ? next : null), save);
    this.stepping = false;
    if (!moved) {
      this.pause();
      return;
    }
    this.sounds(before, next);
    if (next.caught) {
      this.caught(next);
      return;
    }
    if (isWon(next)) {
      this.finished(next);
      return;
    }
    this.schedule();
  }

  /** A peck for corn, a sizzle for a chilli, a pop for a fox chased home. */
  private sounds(before: CornState, next: CornState): void {
    if (next.caught) {
      return;
    }
    if (next.chillies.length < before.chillies.length) {
      playSound('hot');
      this.showNote(wordsOf(CORN_WORDS).hot);
    } else if (next.corn.length < before.corn.length) {
      playSound('peck');
    }
    const chased = next.foxes.some((fox, i) => fox.at === DEN && !isDen(before.foxes[i].at));
    if (chased) {
      playSound('pop');
      this.showGain(next.hen, next.score - before.score);
    }
  }

  private caught(state: CornState): void {
    this.stop();
    if (state.over) {
      this.cover = 'over';
      this.keepBest(state);
      if (this.newBest) {
        playSound('win');
      } else {
        playSound('flip');
      }
    } else {
      this.cover = 'caught';
      playSound('nope');
    }
    this.draw();
  }

  /** The last corn is pecked: the app shows the win screen. */
  private finished(state: CornState): void {
    this.stop();
    this.cover = 'none';
    this.keepBest(state);
    this.draw();
  }

  private keepBest(state: CornState): void {
    this.newBest = state.score > 0 && state.score > this.best(state.level);
    if (this.newBest) {
      saveBest('corn', state.level, state.score);
      this.bestFor = { level: state.level, score: state.score };
    }
  }

  // ---- Steering -----------------------------------------------------------------------------

  private turn(dir: Dir): void {
    if (!this.running || this.host.busy() || !this.state) {
      return;
    }
    this.host.step<CornState>('corn', (state) => steer(state, dir), false);
  }

  private onSwipeStart(e: PointerEvent): void {
    if (this.swipe || !this.running) {
      return;
    }
    e.preventDefault();
    this.fieldEl.setPointerCapture?.(e.pointerId);
    this.swipe = { id: e.pointerId, x: e.clientX, y: e.clientY };
  }

  private onSwipeMove(e: PointerEvent): void {
    const swipe = this.swipe;
    if (!swipe || swipe.id !== e.pointerId) {
      return;
    }
    const dx = e.clientX - swipe.x;
    const dy = e.clientY - swipe.y;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < SWIPE_PX) {
      return;
    }
    if (Math.abs(dx) > Math.abs(dy)) {
      this.turn(dx < 0 ? 'left' : 'right');
    } else {
      this.turn(dy < 0 ? 'up' : 'down');
    }
    swipe.x = e.clientX;
    swipe.y = e.clientY;
  }

  private onSwipeEnd(e: PointerEvent): void {
    if (this.swipe?.id === e.pointerId) {
      this.swipe = null;
    }
  }

  /** Arrow keys and W A S D on a computer, Space to pause or play. */
  private onKey(e: KeyboardEvent): void {
    if (this.el.hidden || this.host.busy() || e.ctrlKey || e.metaKey || e.altKey) {
      return;
    }
    let dir: Dir | null = null;
    if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') {
      dir = 'up';
    } else if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') {
      dir = 'down';
    } else if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
      dir = 'left';
    } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
      dir = 'right';
    }
    if (dir) {
      e.preventDefault();
      this.turn(dir);
    } else if (e.key === ' ' && !e.repeat) {
      e.preventDefault();
      if (this.running) {
        this.pause();
      } else {
        this.onPlay();
      }
    }
  }

  // ---- Drawing ------------------------------------------------------------------------------

  private best(level: string): number {
    if (this.bestFor?.level !== level) {
      this.bestFor = { level, score: loadBest('corn', level) };
    }
    return this.bestFor.score;
  }

  private labels(): void {
    const words = wordsOf(CORN_WORDS);
    this.el.querySelectorAll<HTMLElement>('[data-word]').forEach((el) => {
      el.textContent = words[el.dataset.word as Dir];
    });
    this.el.querySelectorAll<HTMLElement>('.corn-btn').forEach((button) => {
      button.setAttribute('aria-label', words[button.dataset.dir as Dir]);
    });
    this.fieldEl.setAttribute('aria-label', words.field);
  }

  private size(): void {
    const table = this.el.parentElement;
    if (!table) {
      return;
    }
    const sideways = table.clientWidth >= table.clientHeight;
    this.el.classList.toggle('sideways', sideways);
    this.cellPx = fitCorn(table.clientWidth, table.clientHeight, sideways);
    this.el.style.setProperty('--cell', `${this.cellPx}px`);
  }

  private draw(): void {
    const state = this.state;
    if (!state) {
      return;
    }
    const words = wordsOf(CORN_WORDS);
    const best = Math.max(this.best(state.level), state.score);
    const scorePart = document.createElement('span');
    scorePart.className = 'corn-part';
    scorePart.textContent = `${words.score}: ${state.score.toLocaleString()}`;
    const sep = document.createElement('span');
    sep.className = 'corn-sep';
    sep.textContent = ' · ';
    const bestPart = document.createElement('span');
    bestPart.className = 'corn-part';
    bestPart.textContent = `${words.best}: ${best.toLocaleString()}`;
    this.scoreEl.replaceChildren(scorePart, sep, bestPart);
    this.drawHens(state);
    const hot = isFierce(state);
    this.hotEl.hidden = !hot;
    if (hot) {
      const left = (state.fierceUntil - state.tick) / FIERCE_TICKS[state.level];
      this.hotBarEl.style.width = `${Math.round(Math.min(1, left) * 100)}%`;
    }
    this.pauseBtn.textContent = words.pause;
    this.pauseBtn.hidden = !this.running;
    this.drawField(state);
    this.drawCover(state);
  }

  /** A little hen for every hen left, the one playing included. */
  private drawHens(state: CornState): void {
    const shown = Math.max(0, state.lives);
    if (this.hensEl.childElementCount !== shown) {
      const hens: Element[] = [];
      for (let i = 0; i < shown; i++) {
        const hen = document.createElement('span');
        hen.className = 'corn-life';
        hen.innerHTML = `<svg viewBox="-10 -10 20 20" aria-hidden="true">${HEN_ART}</svg>`;
        hens.push(hen);
      }
      this.hensEl.replaceChildren(...hens);
    }
    this.hensEl.setAttribute('aria-label', wordsOf(CORN_WORDS).hens(state.lives));
  }

  private drawField(state: CornState): void {
    const corn = new Set(state.corn);
    const chillies = new Set(state.chillies);
    for (const [square, item] of this.food) {
      const there = corn.has(square) || chillies.has(square);
      item.style.display = there ? '' : 'none';
    }
    while (this.foxes.length < state.foxes.length) {
      const fox = sprite('fox', FOX_ART);
      this.fieldEl.insertBefore(fox.el, this.hen.el);
      this.foxes.push(fox);
    }
    while (this.foxes.length > state.foxes.length) {
      this.foxes.pop()!.el.remove();
    }

    const now = performance.now();
    // When this step happened on the game's clock: every glide starts then, so a timer that fires a
    // little late doesn't make an animal stop for a moment on each square.
    const when = this.origin + state.tick * TICK_MS;
    this.place(this.hen, state.hen, state.dir, 0, 0, HEN_EVERY[state.level] * TICK_MS, when);
    this.hen.el.classList.toggle('caught', state.caught);
    // After a chilli she is red-hot, and flashes when it is nearly over.
    const hot = isFierce(state);
    const ending = hot && state.fierceUntil - state.tick <= ENDING_TICKS;
    this.hen.el.classList.toggle('fierce', hot);
    this.hen.el.classList.toggle('ending', ending);

    const inDen = state.foxes.filter((fox) => fox.at === DEN).length;
    let denIndex = 0;
    state.foxes.forEach((fox, i) => {
      let dx = 0;
      if (fox.at === DEN) {
        dx = (denIndex - (inDen - 1) / 2) * DEN_SPREAD;
        denIndex += 1;
      }
      const target = this.foxes[i];
      this.place(target, fox.at, fox.dir, dx, 0, (fox.due - state.tick) * TICK_MS, when);
      target.el.classList.toggle('scared', hot);
      target.el.classList.toggle('ending', ending);
    });

    this.paint(now);
    this.animate();
  }

  /**
   * Moves a sprite to `square` (nudged by dx, dy squares). A step of the clock to the square beside it
   * glides there over `ms`; anything else (a new game, a hen back at the start, a fox chased home)
   * puts it straight there, facing `dir`.
   */
  private place(target: Sprite, square: number, dir: Dir, dx: number, dy: number, ms: number, when: number): void {
    const x = colOf(square) + dx;
    const y = rowOf(square) + dy;
    if (square === target.square) {
      // Still on its square (or a redraw while it glides there): only a fox in the den shuffles along.
      if (x !== target.glide.tx || y !== target.glide.ty) {
        target.glide = standing(x, y);
      }
      return;
    }
    if (this.stepping && target.square >= 0 && besides(target.square, square)) {
      face(target, wayTo(target.square, square));
      target.glide = { fx: target.glide.tx, fy: target.glide.ty, tx: x, ty: y, start: when, ms };
    } else {
      face(target, dir);
      target.glide = standing(x, y);
      if (this.stepping) {
        this.popIn(target);
      }
    }
    target.square = square;
  }

  /** A quick grow-in for an animal that appears (a fox back in its den). */
  private popIn(target: Sprite): void {
    const picture = target.el.firstElementChild as SVGElement | null;
    const calm = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (!calm) {
      picture?.animate?.(
        [
          { scale: '0.2', opacity: 0 },
          { scale: '1', opacity: 1 },
        ],
        { duration: 260, easing: 'ease-out' },
      );
    }
  }

  /** Keeps drawing while anything is still gliding. */
  private animate(): void {
    if (this.frame) {
      return;
    }
    const run = (now: number): void => {
      this.frame = 0;
      if (this.el.hidden) {
        return;
      }
      if (this.paint(now)) {
        this.frame = window.requestAnimationFrame(run);
      }
    };
    this.frame = window.requestAnimationFrame(run);
  }

  /** Draws every animal where it is at `now`. True while any of them is still on its way. */
  private paint(now: number): boolean {
    let moving = false;
    for (const target of [this.hen, ...this.foxes]) {
      const glide = target.glide;
      let t = 1;
      if (glide.ms > 0) {
        t = Math.min(1, Math.max(0, (now - glide.start) / glide.ms));
      }
      if (t < 1) {
        moving = true;
      }
      const x = glide.fx + (glide.tx - glide.fx) * t;
      const y = glide.fy + (glide.ty - glide.fy) * t;
      target.el.style.transform = `translate(${(x * this.cellPx).toFixed(2)}px, ${(y * this.cellPx).toFixed(2)}px)`;
    }
    return moving;
  }

  /** A short note over the maze, such as the hen turning red-hot. */
  private showNote(text: string): void {
    window.clearTimeout(this.noteTimer);
    this.noteEl.textContent = text;
    this.noteEl.hidden = false;
    this.noteEl.classList.remove('show');
    void this.noteEl.offsetWidth;
    this.noteEl.classList.add('show');
    this.noteTimer = window.setTimeout(() => {
      this.noteEl.hidden = true;
    }, 1800);
  }

  /** "+100" rising from the square where a fox was chased home. */
  private showGain(square: number, points: number): void {
    if (points <= 0) {
      return;
    }
    const gain = document.createElement('div');
    gain.className = 'corn-gain';
    gain.textContent = `+${points}`;
    gain.style.left = `${(colOf(square) + 0.5) * this.cellPx}px`;
    gain.style.top = `${rowOf(square) * this.cellPx}px`;
    this.fieldEl.appendChild(gain);
    window.setTimeout(() => gain.remove(), 1000);
  }

  private drawCover(state: CornState): void {
    const words = wordsOf(CORN_WORDS);
    this.coverEl.hidden = this.cover === 'none';
    const title = this.coverEl.querySelector('.corn-cover-title') as HTMLElement;
    const score = this.coverEl.querySelector('.corn-cover-score') as HTMLElement;
    const best = this.coverEl.querySelector('.corn-cover-best') as HTMLElement;
    const play = this.coverEl.querySelector('.corn-play') as HTMLElement;
    score.textContent = `${words.score}: ${state.score.toLocaleString()}`;
    score.hidden = this.cover === 'start';
    best.textContent = words.newBest;
    best.hidden = !(this.cover === 'over' && this.newBest);
    play.textContent = words.play;
    if (this.cover === 'start') {
      title.textContent = words.start;
    } else if (this.cover === 'paused') {
      title.textContent = words.paused;
    } else if (this.cover === 'caught') {
      title.textContent = words.caught;
      score.textContent = words.hensLeft(state.lives);
      play.textContent = words.carryOn;
    } else {
      title.textContent = words.over;
      play.textContent = words.playAgain;
    }
  }
}
