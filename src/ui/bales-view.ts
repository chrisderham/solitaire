// Hay Bales: draws the loft, the next shape and the score, runs the clock that makes shapes fall,
// and turns the buttons (and the arrow keys) into moves. The rules are in src/core/bales.ts. Every
// step goes through ViewHost.step, so the game is saved without filling the undo history.

import {
  COLS,
  ROWS,
  SHAPES,
  fall,
  fullRows,
  land,
  landingRow,
  nextKind,
  pieceSquares,
  place,
  shift,
  speed,
  turn,
  type BalesState,
} from '../core/bales';
import { wordsOf } from './i18n';
import { playSound } from './sound';
import { loadBest, saveBest } from './storage';
import type { GameView, ViewHost } from './views';
import { BALES_WORDS } from './words/bales';
import './bales.css';

/** How long a shape resting on something can still be moved before it settles. */
const SETTLE_MS = 450;
/** The same while Down is held: the player wants it down. */
const FAST_SETTLE_MS = 150;
/** One row this often while Down is held. */
const FAST_FALL_MS = 45;
/** Holding Left or Right: the first repeat waits this long, then they come this often. */
const REPEAT_DELAY_MS = 260;
const REPEAT_MS = 85;
/** Full rows flash this long before they are carted away. */
const CLEAR_MS = 320;

/** Space kept round everything (.bales padding in bales.css). */
const PAD = 8;
/** Room for the score column beside the loft, and the gap to it. */
const INFO_W = 112;
/** Upright: room for the row of buttons under the loft, and the gap to it. */
const PAD_ROW_H = 86;
/** Sideways: room for each column of two buttons beside the loft, and the gap to it. */
const SIDE_W = 176;
/** Squares never get bigger than this, so a big tablet doesn't get a giant loft. */
const MAX_CELL = 44;

type Control = 'left' | 'right' | 'turn' | 'down';
type Cover = 'none' | 'start' | 'paused' | 'over';

/** The square size that fits the loft, its score column and its buttons on a table this size. */
export function fitBales(width: number, height: number, sideways: boolean): number {
  const innerW = width - 2 * PAD;
  const innerH = height - 2 * PAD;
  let cell: number;
  if (sideways) {
    cell = Math.min((innerW - 2 * SIDE_W) / COLS, innerH / ROWS);
  } else {
    cell = Math.min((innerW - INFO_W) / COLS, (innerH - PAD_ROW_H) / ROWS);
  }
  return Math.max(8, Math.min(MAX_CELL, Math.floor(cell)));
}

const ICONS: Record<Control, string> = {
  left: '<path d="M15 5 8 12l7 7"/>',
  right: '<path d="m9 5 7 7-7 7"/>',
  turn: '<path d="M19 12a7 7 0 1 1-2.1-5"/><path d="M19 4v4h-4"/>',
  down: '<path d="M12 4v15"/><path d="m6 13 6 6 6-6"/>',
};

function controlButton(control: Control): string {
  return (
    `<button type="button" class="bales-btn" data-control="${control}">` +
    `<svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true">${ICONS[control]}</svg>` +
    `<span data-word="${control}"></span></button>`
  );
}

export class BalesView implements GameView<BalesState> {
  private readonly el: HTMLElement;
  private readonly loftEl: HTMLElement;
  private readonly coverEl: HTMLElement;
  private readonly nextEl: HTMLElement;
  private readonly pauseBtn: HTMLButtonElement;
  private readonly cellEls: HTMLElement[] = [];
  /** What each square shows now: '.' empty, 'g' where the falling shape will land, or a kind. */
  private shown: string[] = [];
  private state: BalesState | null = null;
  private running = false;
  private cover: Cover = 'start';
  /** The falling shape is resting on something: the next tick settles it. */
  private resting = false;
  /** Full rows flashing before they go, drawn over the game (the game itself doesn't change until they have gone). */
  private clearing: { board: string; rows: number[] } | null = null;
  private newBest = false;
  private fallTimer = 0;
  private clearTimer = 0;
  /** Buttons held down, by pointer, with the timer that repeats Left and Right. */
  private readonly held = new Map<number, { control: Control; button: HTMLElement; timer: number }>();
  private downKey = false;
  /** The best score at the level being played, read once rather than on every tick. */
  private bestFor: { level: string; score: number } | null = null;

  constructor(
    table: HTMLElement,
    private readonly host: ViewHost,
  ) {
    this.el = document.createElement('div');
    this.el.className = 'bales';
    this.el.hidden = true;
    this.el.innerHTML =
      '<div class="bales-loft-wrap"><div class="bales-loft" role="img"></div>' +
      '<div class="bales-cover" hidden><p class="bales-cover-title"></p><p class="bales-cover-score"></p>' +
      '<p class="bales-cover-best"></p><button type="button" class="bales-play"></button></div></div>' +
      '<div class="bales-info"><div class="bales-next-box"><span class="bales-label" data-word="next"></span>' +
      '<div class="bales-next"></div></div>' +
      '<div class="bales-stat"><span class="bales-label" data-word="score"></span><b class="bales-score"></b></div>' +
      '<div class="bales-stat"><span class="bales-label" data-word="rows"></span><b class="bales-rows"></b></div>' +
      '<div class="bales-stat"><span class="bales-label" data-word="best"></span><b class="bales-best"></b></div>' +
      '<button type="button" class="bales-pause"></button></div>' +
      `<div class="bales-pad"><div class="bales-move">${controlButton('left')}${controlButton('right')}</div>` +
      `<div class="bales-act">${controlButton('turn')}${controlButton('down')}</div></div>`;
    table.appendChild(this.el);
    this.loftEl = this.el.querySelector('.bales-loft') as HTMLElement;
    this.coverEl = this.el.querySelector('.bales-cover') as HTMLElement;
    this.nextEl = this.el.querySelector('.bales-next') as HTMLElement;
    this.pauseBtn = this.el.querySelector('.bales-pause') as HTMLButtonElement;

    const cells: HTMLElement[] = [];
    for (let i = 0; i < ROWS * COLS; i++) {
      const cell = document.createElement('div');
      cell.className = 'bale';
      cell.dataset.k = '.';
      cells.push(cell);
    }
    this.loftEl.replaceChildren(...cells);
    this.cellEls = cells;
    this.shown = cells.map(() => '.');

    // The card table listens for drags too; nothing here should reach it.
    for (const type of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel', 'click'] as const) {
      this.el.addEventListener(type, (e) => e.stopPropagation());
    }
    this.el.addEventListener('contextmenu', (e) => e.preventDefault());
    this.el.querySelectorAll<HTMLElement>('.bales-btn').forEach((button) => {
      const control = button.dataset.control as Control;
      button.addEventListener('pointerdown', (e) => this.onDown(e, control, button));
      button.addEventListener('pointerup', (e) => this.release(e.pointerId));
      button.addEventListener('pointercancel', (e) => this.release(e.pointerId));
      button.addEventListener('lostpointercapture', (e) => this.release(e.pointerId));
    });
    this.el.querySelector('.bales-play')!.addEventListener('click', () => this.onPlay());
    this.pauseBtn.addEventListener('click', () => {
      if (this.running) {
        this.pause();
      } else {
        this.onPlay();
      }
    });
    document.addEventListener('keydown', (e) => this.onKey(e, true));
    document.addEventListener('keyup', (e) => this.onKey(e, false));
    // Put away (home button, another app, screen off): stop the bales falling.
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        this.pause();
      }
    });
  }

  show(state: BalesState): void {
    const appearing = this.el.hidden;
    this.el.hidden = false;
    this.state = state;
    if (appearing) {
      this.stop();
      this.cover = 'paused';
      if (state.count === 0) {
        this.cover = 'start';
      }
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
    this.el.hidden = true;
    this.state = null;
  }

  /** A new game: back to "ready" over an empty loft. */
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

  // ---- The clock ------------------------------------------------------------------------------

  private onPlay(): void {
    if (!this.state || this.host.busy()) {
      return;
    }
    if (this.state.over) {
      this.host.newGame();
    }
    this.start();
  }

  private start(): void {
    if (!this.state || this.state.over || this.running) {
      return;
    }
    this.running = true;
    this.resting = false;
    this.cover = 'none';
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
    this.host.step<BalesState>('bales', (state) => state, true);
  }

  /** Stops the clock and lets go of every button, without changing what the cover says. */
  private stop(): void {
    this.running = false;
    window.clearTimeout(this.fallTimer);
    window.clearTimeout(this.clearTimer);
    this.clearing = null;
    this.resting = false;
    for (const pointerId of [...this.held.keys()]) {
      this.release(pointerId);
    }
    this.downKey = false;
  }

  private get fast(): boolean {
    if (this.downKey) {
      return true;
    }
    for (const press of this.held.values()) {
      if (press.control === 'down') {
        return true;
      }
    }
    return false;
  }

  private schedule(): void {
    window.clearTimeout(this.fallTimer);
    if (!this.running || !this.state) {
      return;
    }
    let wait = speed(this.state);
    if (this.fast) {
      wait = Math.min(wait, FAST_FALL_MS);
    }
    if (this.resting) {
      wait = SETTLE_MS;
      if (this.fast) {
        wait = FAST_SETTLE_MS;
      }
    }
    this.fallTimer = window.setTimeout(() => this.tick(), wait);
  }

  private tick(): void {
    if (!this.running || this.clearing) {
      return;
    }
    // A sheet opened over the game (Rules, Settings, New game): stop until the player is back.
    if (this.host.busy() || document.hidden) {
      this.pause();
      return;
    }
    if (this.host.step<BalesState>('bales', fall, false)) {
      this.resting = false;
      this.schedule();
      return;
    }
    if (!this.resting) {
      this.resting = true;
      this.schedule();
      return;
    }
    this.settle();
  }

  /** The resting shape becomes part of the loft. Full rows flash first, then go. */
  private settle(): void {
    const state = this.state;
    if (!state) {
      return;
    }
    this.resting = false;
    const placed = place(state);
    const full = fullRows(placed);
    playSound('place');
    if (full.length === 0 || placed.over) {
      this.host.step<BalesState>('bales', land, true);
      this.afterLanding();
      return;
    }
    this.clearing = { board: placed.board, rows: full };
    this.draw();
    this.clearTimer = window.setTimeout(() => {
      this.clearing = null;
      // Only if nothing else has happened to the game in the meantime.
      const landed = this.host.step<BalesState>(
        'bales',
        (now) => {
          if (now !== state) {
            return null;
          }
          return land(now);
        },
        true,
      );
      if (!landed) {
        this.draw();
        return;
      }
      playSound('deal');
      this.afterLanding();
    }, CLEAR_MS);
  }

  private afterLanding(): void {
    if (this.state?.over) {
      this.gameOver();
      return;
    }
    this.schedule();
  }

  private gameOver(): void {
    const state = this.state;
    if (!state) {
      return;
    }
    this.stop();
    this.newBest = state.score > 0 && state.score > this.best(state.level);
    if (this.newBest) {
      saveBest('bales', state.level, state.score);
      this.bestFor = { level: state.level, score: state.score };
    }
    this.cover = 'over';
    this.draw();
    if (this.newBest) {
      playSound('win');
    } else {
      playSound('flip');
    }
  }

  // ---- The buttons --------------------------------------------------------------------------

  /** One press of a control. Moving a resting shape off an edge lets it fall again. */
  private press(control: Control): void {
    if (!this.running || this.clearing || this.host.busy()) {
      return;
    }
    if (control === 'down') {
      // Down on a shape that can't fall any further settles it after the short pause, not a whole fall later.
      this.resting = !this.host.step<BalesState>('bales', fall, false);
      this.schedule();
      return;
    }
    let moved: boolean;
    if (control === 'turn') {
      moved = this.host.step<BalesState>('bales', turn, false);
    } else {
      const dCol = control === 'left' ? -1 : 1;
      moved = this.host.step<BalesState>('bales', (state) => shift(state, dCol), false);
    }
    if (moved && this.resting && this.state && fall(this.state)) {
      this.resting = false;
      this.schedule();
    }
  }

  private onDown(e: PointerEvent, control: Control, button: HTMLElement): void {
    e.preventDefault();
    if (this.held.has(e.pointerId) || !this.running) {
      return;
    }
    if (e.pointerType === 'mouse' && e.button !== 0) {
      return;
    }
    button.setPointerCapture?.(e.pointerId);
    button.classList.add('pressed');
    let timer = 0;
    if (control === 'left' || control === 'right') {
      timer = window.setTimeout(() => this.repeat(e.pointerId), REPEAT_DELAY_MS);
    }
    this.held.set(e.pointerId, { control, button, timer });
    this.press(control);
  }

  private repeat(pointerId: number): void {
    const press = this.held.get(pointerId);
    if (!press) {
      return;
    }
    this.press(press.control);
    press.timer = window.setTimeout(() => this.repeat(pointerId), REPEAT_MS);
  }

  private release(pointerId: number): void {
    const press = this.held.get(pointerId);
    if (!press) {
      return;
    }
    window.clearTimeout(press.timer);
    press.button.classList.remove('pressed');
    this.held.delete(pointerId);
    if (press.control === 'down') {
      this.schedule();
    }
  }

  /** Arrow keys on a computer: Left, Right, Up to turn, Down held to fall faster, Space to pause. */
  private onKey(e: KeyboardEvent, down: boolean): void {
    if (this.el.hidden || this.host.busy()) {
      return;
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      const was = this.downKey;
      this.downKey = down && this.running;
      if (down) {
        this.press('down');
      } else if (was) {
        this.schedule();
      }
      return;
    }
    if (!down) {
      return;
    }
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      this.press('left');
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      this.press('right');
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      this.press('turn');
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
      this.bestFor = { level, score: loadBest('bales', level) };
    }
    return this.bestFor.score;
  }

  private labels(): void {
    const words = wordsOf(BALES_WORDS);
    this.el.querySelectorAll<HTMLElement>('[data-word]').forEach((el) => {
      const key = el.dataset.word as 'next' | 'score' | 'rows' | 'best' | Control;
      el.textContent = words[key];
    });
    this.el.querySelectorAll<HTMLElement>('.bales-btn').forEach((button) => {
      button.setAttribute('aria-label', words[button.dataset.control as Control]);
    });
    this.loftEl.setAttribute('aria-label', words.loft);
  }

  private size(): void {
    const table = this.el.parentElement;
    if (!table) {
      return;
    }
    const sideways = table.clientWidth >= table.clientHeight;
    this.el.classList.toggle('sideways', sideways);
    this.el.style.setProperty('--cell', `${fitBales(table.clientWidth, table.clientHeight, sideways)}px`);
  }

  private draw(): void {
    const state = this.state;
    if (!state) {
      return;
    }
    this.drawLoft(state);
    this.drawNext(state);
    const words = wordsOf(BALES_WORDS);
    const best = Math.max(this.best(state.level), state.score);
    (this.el.querySelector('.bales-score') as HTMLElement).textContent = state.score.toLocaleString();
    (this.el.querySelector('.bales-rows') as HTMLElement).textContent = String(state.rows);
    (this.el.querySelector('.bales-best') as HTMLElement).textContent = best.toLocaleString();
    this.pauseBtn.textContent = words.pause;
    this.pauseBtn.hidden = !this.running;
    this.drawCover(state);
  }

  private drawLoft(state: BalesState): void {
    let squares = state.board.split('');
    if (this.clearing) {
      squares = this.clearing.board.split('');
    } else if (state.piece) {
      const ghost = { ...state.piece, row: landingRow(state) };
      for (const [row, col] of pieceSquares(ghost)) {
        if (row >= 0 && squares[row * COLS + col] === '.') {
          squares[row * COLS + col] = 'g';
        }
      }
      for (const [row, col] of pieceSquares(state.piece)) {
        if (row >= 0) {
          squares[row * COLS + col] = String(state.piece.kind);
        }
      }
    }
    for (let i = 0; i < squares.length; i++) {
      if (squares[i] !== this.shown[i]) {
        this.cellEls[i].dataset.k = squares[i];
        this.shown[i] = squares[i];
      }
    }
    const flashing = new Set(this.clearing?.rows ?? []);
    for (let row = 0; row < ROWS; row++) {
      const on = flashing.has(row);
      for (let col = 0; col < COLS; col++) {
        this.cellEls[row * COLS + col].classList.toggle('going', on);
      }
    }
  }

  /** The next shape, centred in a box four squares wide and two high. */
  private drawNext(state: BalesState): void {
    if (state.over) {
      this.nextEl.dataset.kind = '';
      this.nextEl.replaceChildren();
      return;
    }
    const kind = nextKind(state);
    const squares = SHAPES[kind][0];
    const rows = squares.map(([row]) => row);
    const cols = squares.map(([, col]) => col);
    const top = Math.min(...rows);
    const left = Math.min(...cols);
    const width = Math.max(...cols) - left + 1;
    const height = Math.max(...rows) - top + 1;
    const key = `${kind}`;
    if (this.nextEl.dataset.kind === key) {
      return;
    }
    this.nextEl.dataset.kind = key;
    this.nextEl.innerHTML = squares
      .map(([row, col]) => {
        const x = col - left + (4 - width) / 2;
        const y = row - top + (2 - height) / 2;
        return `<div class="bale" data-k="${kind}" style="left:calc(var(--mini) * ${x});top:calc(var(--mini) * ${y})"></div>`;
      })
      .join('');
  }

  private drawCover(state: BalesState): void {
    const words = wordsOf(BALES_WORDS);
    this.coverEl.hidden = this.cover === 'none';
    const title = this.coverEl.querySelector('.bales-cover-title') as HTMLElement;
    const score = this.coverEl.querySelector('.bales-cover-score') as HTMLElement;
    const best = this.coverEl.querySelector('.bales-cover-best') as HTMLElement;
    const play = this.coverEl.querySelector('.bales-play') as HTMLElement;
    score.textContent = `${words.score}: ${state.score.toLocaleString()}`;
    score.hidden = this.cover === 'start';
    best.textContent = words.newBest;
    best.hidden = !(this.cover === 'over' && this.newBest);
    play.textContent = words.play;
    if (this.cover === 'start') {
      title.textContent = words.start;
    } else if (this.cover === 'paused') {
      title.textContent = words.paused;
    } else {
      title.textContent = words.over;
      play.textContent = words.playAgain;
    }
  }
}
