// Sheepdog: draws the field, the dog and the sheep, runs the clock that makes the dog run, and turns the
// arrow buttons, the keys and a swipe into turns. The rules are in src/core/sheepdog.ts. Every step goes
// through ViewHost.step, so the game is saved without filling the undo history. While the dog runs, the
// dog and the sheep glide from square to square over the time a step lasts, rather than jumping.

import {
  SIZE,
  neighbour,
  step,
  stepMs,
  turn,
  type Dir,
  type SheepdogState,
} from '../core/sheepdog';
import { wordsOf } from './i18n';
import { playSound } from './sound';
import { loadBest, saveBest } from './storage';
import type { GameView, ViewHost } from './views';
import { SHEEPDOG_WORDS } from './words/sheepdog';
import './sheepdog.css';

/** A swipe on the field turns the dog once it has moved this far. */
const SWIPE_PX = 24;
/** Turns kept between two steps, so a quick "up then left" both count. */
const QUEUE_MAX = 2;

/** Space kept round everything (.sheepdog padding in sheepdog.css), and the gap between its parts. */
export const PAD = 8;
export const GAP = 10;
/** The wooden frame round the field (5 px each side). */
export const FRAME = 10;
/** Upright: room for the score line above the field. */
export const HEAD_H = 44;
/** Upright: room for the row of buttons under the field. */
export const PAD_ROW_H = 86;
/** Sideways: room for each column of two buttons beside the field. */
export const SIDE_W = 176;
/** Squares never get bigger than this, so a big tablet doesn't get a giant field. */
const MAX_CELL = 44;

type Cover = 'none' | 'start' | 'paused' | 'over';

/** The square size that fits the field, its score line and its buttons on a table this size. */
export function fitSheepdog(width: number, height: number, sideways: boolean): number {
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

const ANGLE: Record<Dir, number> = { right: 0, down: 90, left: 180, up: 270 };

/** One step each way, in squares across and down. */
const STEP: Record<Dir, readonly [number, number]> = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };

/** How a sprite of the line moves during the step being drawn: from square (x, y), (dx, dy) squares by the end. */
interface Glide {
  readonly x: number;
  readonly y: number;
  readonly dx: number;
  readonly dy: number;
}

/** A sprite standing still on `square`. */
function still(square: number): Glide {
  return { x: square % SIZE, y: Math.floor(square / SIZE), dx: 0, dy: 0 };
}

/**
 * Keeps a gliding position on the field. On Easy the dog runs through the hedge: past half a square off
 * one edge, it is drawn coming in at the other (the field clips whatever hangs over its edges).
 */
function onField(at: number): number {
  if (at > SIZE - 0.5) {
    return at - SIZE;
  }
  if (at < -0.5) {
    return at + SIZE;
  }
  return at;
}

/** The collie seen from above, its head to the right (the sprite is turned by CSS). */
const DOG_SVG =
  '<svg viewBox="-14 -9 28 18" aria-hidden="true">' +
  '<path d="M-9 0Q-13 -3-12.5 -6" fill="none" stroke="#1d2a20" stroke-width="2.4" stroke-linecap="round"/>' +
  '<ellipse cx="-2" rx="8.5" ry="5.4" fill="#fffdf6" stroke="#1d2a20"/>' +
  '<ellipse cx="-4" rx="5" ry="5.2" fill="#1d2a20"/>' +
  '<circle cx="7" r="4.6" fill="#1d2a20"/>' +
  '<path d="M7 -2 12.5 0 7 2Z" fill="#fffdf6"/>' +
  '<ellipse cx="5.4" cy="-5" rx="2.3" ry="1.5" fill="#3d3d3a"/>' +
  '<ellipse cx="5.4" cy="5" rx="2.3" ry="1.5" fill="#3d3d3a"/>' +
  '<circle cx="12.6" r="1" fill="#1d2a20"/></svg>';

/** A sheep seen from above: a cream fleece and a dark face to the right. */
const SHEEP_SVG =
  '<svg viewBox="-9 -9 18 18" aria-hidden="true">' +
  '<circle cx="-2.5" cy="-3.5" r="4.6" fill="#fffaf0" stroke="#c9bb97" stroke-width=".8"/>' +
  '<circle cx="-2.5" cy="3.5" r="4.6" fill="#fffaf0" stroke="#c9bb97" stroke-width=".8"/>' +
  '<circle r="5.6" fill="#fffaf0" stroke="#c9bb97" stroke-width=".8"/>' +
  '<circle cx="-4" r="4" fill="#fffaf0"/>' +
  '<ellipse cx="5.8" rx="3.4" ry="2.9" fill="#2f2a26"/>' +
  '<ellipse cx="4.6" cy="-3.2" rx="1.6" ry="1" fill="#2f2a26"/>' +
  '<ellipse cx="4.6" cy="3.2" rx="1.6" ry="1" fill="#2f2a26"/></svg>';

function controlButton(dir: Dir): string {
  return (
    `<button type="button" class="sheepdog-btn" data-dir="${dir}">` +
    `<svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true">${ICONS[dir]}</svg>` +
    `<span data-word="${dir}"></span></button>`
  );
}

/** The way from square `from` to the neighbouring square `to`, allowing for the edges of an easy field. */
function dirBetween(from: number, to: number): Dir {
  let dRow = Math.floor(to / SIZE) - Math.floor(from / SIZE);
  let dCol = (to % SIZE) - (from % SIZE);
  if (dRow > 1) {
    dRow = -1;
  } else if (dRow < -1) {
    dRow = 1;
  }
  if (dCol > 1) {
    dCol = -1;
  } else if (dCol < -1) {
    dCol = 1;
  }
  if (dRow < 0) {
    return 'up';
  }
  if (dRow > 0) {
    return 'down';
  }
  if (dCol < 0) {
    return 'left';
  }
  return 'right';
}

export class SheepdogView implements GameView<SheepdogState> {
  private readonly el: HTMLElement;
  private readonly wrapEl: HTMLElement;
  private readonly fieldEl: HTMLElement;
  private readonly coverEl: HTMLElement;
  private readonly scoreEl: HTMLElement;
  private readonly pauseBtn: HTMLButtonElement;
  /** The dog and the sheep that follow it, in the order of the line. */
  private readonly sprites: HTMLElement[] = [];
  /** The loose sheep, drawn apart from the line so it never slides across the field. */
  private readonly looseEl: HTMLElement;
  /** How each sprite of the line moves during the step being drawn. */
  private glides: Glide[] = [];
  /** When that step began (performance.now()) and how long it lasts; 0 when everything stands still. */
  private glideStart = 0;
  private glideMs = 0;
  private frame = 0;
  /** The line last drawn, to tell one step on from a redraw. */
  private drawnLine: readonly number[] = [];
  private drawnSteps = -1;
  /** The square the loose sheep is drawn on, and the one it moves to once the dog has reached it. */
  private looseShown = -1;
  private looseTarget = -1;
  /** The size of a square in pixels, as size() last set it. */
  private cellPx = 0;
  private state: SheepdogState | null = null;
  private running = false;
  private cover: Cover = 'start';
  private newBest = false;
  private timer = 0;
  /** Turns waiting for the next steps. */
  private queue: Dir[] = [];
  /** The finger that is swiping on the field, and where its last turn (or touch) began. */
  private swipe: { id: number; x: number; y: number } | null = null;
  /** The best score at the level being played, read once rather than on every step. */
  private bestFor: { level: string; score: number } | null = null;

  constructor(
    table: HTMLElement,
    private readonly host: ViewHost,
  ) {
    this.el = document.createElement('div');
    this.el.className = 'sheepdog-view';
    this.el.hidden = true;
    this.el.innerHTML =
      '<div class="sheepdog-head"><span class="sheepdog-score"></span>' +
      '<button type="button" class="sheepdog-pause"></button></div>' +
      '<div class="sheepdog-wrap"><div class="sheepdog-field" role="img"></div>' +
      '<div class="sheepdog-cover" hidden><p class="sheepdog-cover-title"></p><p class="sheepdog-cover-score"></p>' +
      '<p class="sheepdog-cover-best"></p><button type="button" class="sheepdog-play"></button></div></div>' +
      `<div class="sheepdog-pad"><div class="sheepdog-move">${controlButton('left')}${controlButton('right')}</div>` +
      `<div class="sheepdog-act">${controlButton('up')}${controlButton('down')}</div></div>`;
    table.appendChild(this.el);
    this.wrapEl = this.el.querySelector('.sheepdog-wrap') as HTMLElement;
    this.fieldEl = this.el.querySelector('.sheepdog-field') as HTMLElement;
    this.coverEl = this.el.querySelector('.sheepdog-cover') as HTMLElement;
    this.scoreEl = this.el.querySelector('.sheepdog-score') as HTMLElement;
    this.pauseBtn = this.el.querySelector('.sheepdog-pause') as HTMLButtonElement;
    this.looseEl = document.createElement('div');
    this.looseEl.className = 'sheepdog-sprite';
    this.looseEl.dataset.kind = 'loose';
    this.looseEl.innerHTML = SHEEP_SVG;
    this.looseEl.hidden = true;
    this.turnTo(this.looseEl, 'down');
    this.fieldEl.appendChild(this.looseEl);

    // The card table listens for drags too; nothing here should reach it.
    for (const type of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel', 'click'] as const) {
      this.el.addEventListener(type, (e) => e.stopPropagation());
    }
    this.el.addEventListener('contextmenu', (e) => e.preventDefault());
    this.el.querySelectorAll<HTMLElement>('.sheepdog-btn').forEach((button) => {
      const dir = button.dataset.dir as Dir;
      button.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        if (e.pointerType === 'mouse' && e.button !== 0) {
          return;
        }
        button.setPointerCapture?.(e.pointerId);
        button.classList.add('pressed');
        this.enqueue(dir);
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
    this.el.querySelector('.sheepdog-play')!.addEventListener('click', () => this.onPlay());
    this.pauseBtn.addEventListener('click', () => {
      if (this.running) {
        this.pause();
      } else {
        this.onPlay();
      }
    });
    document.addEventListener('keydown', (e) => this.onKey(e));
    // Put away (home button, another app, screen off): stop the dog running.
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        this.pause();
      }
    });
  }

  show(state: SheepdogState): void {
    const appearing = this.el.hidden;
    this.el.hidden = false;
    this.state = state;
    if (appearing) {
      this.stop();
      this.cover = 'paused';
      if (state.steps === 0) {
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
    window.cancelAnimationFrame(this.frame);
    this.frame = 0;
    this.el.hidden = true;
    this.state = null;
  }

  /** A new game: back to "ready" over a fresh field. */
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
    this.cover = 'none';
    this.queue = [];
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
    this.host.step<SheepdogState>('sheepdog', (state) => state, true);
  }

  /** Stops the clock, without changing what the cover says. */
  private stop(): void {
    this.running = false;
    window.clearTimeout(this.timer);
    this.queue = [];
    this.swipe = null;
  }

  private schedule(): void {
    window.clearTimeout(this.timer);
    if (!this.running || !this.state) {
      return;
    }
    // While the line glides, the next step comes when this glide ends.
    let wait = stepMs(this.state);
    if (this.glideMs > 0) {
      wait = Math.max(0, this.glideStart + this.glideMs - performance.now());
    }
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
    let ready = before;
    const wanted = this.queue.shift();
    if (wanted) {
      ready = turn(before, wanted) ?? before;
    }
    const next = step(ready);
    // Saved when a sheep joins the line and when the game ends, not on every step.
    const save = next.over || next.gathered !== before.gathered;
    const moved = this.host.step<SheepdogState>('sheepdog', (now) => (now === before ? next : null), save);
    if (!moved) {
      this.pause();
      return;
    }
    if (next.gathered !== before.gathered) {
      playSound('place');
    }
    if (next.over) {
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
    this.newBest = state.gathered > 0 && state.gathered > this.best(state.level);
    if (this.newBest) {
      saveBest('sheepdog', state.level, state.gathered);
      this.bestFor = { level: state.level, score: state.gathered };
    }
    this.cover = 'over';
    this.draw();
    if (this.newBest) {
      playSound('win');
    } else {
      playSound('flip');
    }
  }

  // ---- Steering -----------------------------------------------------------------------------

  /** Keeps a turn for the next step; ignores one the dog is already making or can't make. */
  private enqueue(dir: Dir): void {
    if (!this.running || this.host.busy() || !this.state || this.queue.length >= QUEUE_MAX) {
      return;
    }
    let last: SheepdogState = this.state;
    for (const queued of this.queue) {
      last = turn(last, queued) ?? last;
    }
    if (turn(last, dir)) {
      this.queue.push(dir);
    }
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
      this.enqueue(dx < 0 ? 'left' : 'right');
    } else {
      this.enqueue(dy < 0 ? 'up' : 'down');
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
      this.enqueue(dir);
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
      this.bestFor = { level, score: loadBest('sheepdog', level) };
    }
    return this.bestFor.score;
  }

  private labels(): void {
    const words = wordsOf(SHEEPDOG_WORDS);
    this.el.querySelectorAll<HTMLElement>('[data-word]').forEach((el) => {
      el.textContent = words[el.dataset.word as Dir];
    });
    this.el.querySelectorAll<HTMLElement>('.sheepdog-btn').forEach((button) => {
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
    this.cellPx = fitSheepdog(table.clientWidth, table.clientHeight, sideways);
    this.el.style.setProperty('--cell', `${this.cellPx}px`);
  }

  private draw(): void {
    const state = this.state;
    if (!state) {
      return;
    }
    const words = wordsOf(SHEEPDOG_WORDS);
    const best = Math.max(this.best(state.level), state.gathered);
    this.wrapEl.classList.toggle('fence', state.level !== 'easy');
    this.wrapEl.classList.toggle('hedge', state.level === 'easy');
    const sheepPart = document.createElement('span');
    sheepPart.className = 'sheepdog-part';
    sheepPart.textContent = `${words.sheep}: ${state.gathered}`;
    const sep = document.createElement('span');
    sep.className = 'sheepdog-sep';
    sep.textContent = ' · ';
    const bestPart = document.createElement('span');
    bestPart.className = 'sheepdog-part';
    bestPart.textContent = `${words.best}: ${best}`;
    this.scoreEl.replaceChildren(sheepPart, sep, bestPart);
    this.pauseBtn.textContent = words.pause;
    this.pauseBtn.hidden = !this.running;
    this.drawField(state);
    this.drawCover(state);
  }

  /**
   * One sprite per square of the line. When the state is one step on from the last one drawn and the dog
   * is running, each sprite glides from its old square to its new one over the time the step lasts, so the
   * line flows instead of jumping a square at a time. Otherwise (start, pause, game over) everything stands
   * still where the state says.
   */
  private drawField(state: SheepdogState): void {
    const line = state.line;
    // The same state again while the dog runs (a redraw for some other reason): let the glide carry on.
    if (this.running && line === this.drawnLine) {
      this.paint(performance.now());
      return;
    }
    while (this.sprites.length < line.length) {
      const sprite = document.createElement('div');
      sprite.className = 'sheepdog-sprite';
      if (this.sprites.length === 0) {
        sprite.dataset.kind = 'dog';
        sprite.innerHTML = DOG_SVG;
      } else {
        sprite.dataset.kind = 'sheep';
        sprite.innerHTML = SHEEP_SVG;
      }
      this.fieldEl.appendChild(sprite);
      this.sprites.push(sprite);
    }
    while (this.sprites.length > line.length) {
      this.sprites.pop()!.remove();
    }
    const before = this.drawnLine;
    const oneStep = this.running && state.steps === this.drawnSteps + 1;
    const wrap = state.level === 'easy';
    this.glides = line.map((square, i) => {
      let facing: Dir = state.dir;
      if (i > 0) {
        facing = dirBetween(square, line[i - 1]);
      }
      let glide = still(square);
      if (oneStep && i < before.length) {
        const way = dirBetween(before[i], square);
        if (neighbour(before[i], way, wrap) === square) {
          const [dx, dy] = STEP[way];
          glide = { ...still(before[i]), dx, dy };
          // A sheep faces the way it is going; it turns at the corner as it sets off along the next side.
          if (i > 0) {
            facing = way;
          }
        }
      }
      this.turnTo(this.sprites[i], facing);
      return glide;
    });
    this.drawnLine = line;
    this.drawnSteps = state.steps;
    // The last glide is over, so the dog has reached any sheep it was going for. The next step's clock fires
    // the moment that glide ends and usually beats its last frame, so show the next sheep here rather than
    // leaving it to that frame: otherwise the eaten sheep can stay on the field for several more steps.
    this.showLoose();
    this.looseTarget = state.sheep;
    window.cancelAnimationFrame(this.frame);
    this.frame = 0;
    const now = performance.now();
    // A step's clock rarely fires exactly on time. Begin this glide where the last one ended, not now, so
    // the line doesn't pause for a moment on every square.
    const due = this.glideStart + this.glideMs;
    let glideMs = 0;
    if (oneStep) {
      glideMs = stepMs(state);
    }
    this.glideStart = now;
    if (glideMs > 0 && this.glideMs > 0 && now >= due && now - due < glideMs / 2) {
      this.glideStart = due;
    }
    this.glideMs = glideMs;
    this.paint(now);
    if (this.glideMs > 0) {
      const run = (now: number): void => {
        this.paint(now);
        this.frame = 0;
        if (now - this.glideStart < this.glideMs) {
          this.frame = window.requestAnimationFrame(run);
        }
      };
      this.frame = window.requestAnimationFrame(run);
    }
    this.sprites[0].classList.toggle('crashed', state.over);
  }

  /** Draws every sprite where it is at `now` along its glide. The loose sheep moves once the dog has reached it. */
  private paint(now: number): void {
    let t = 1;
    if (this.glideMs > 0) {
      t = Math.min(1, Math.max(0, (now - this.glideStart) / this.glideMs));
    }
    this.glides.forEach((glide, i) => {
      this.put(this.sprites[i], onField(glide.x + glide.dx * t), onField(glide.y + glide.dy * t));
    });
    if (t >= 1) {
      this.showLoose();
    }
    if (this.looseShown >= 0) {
      this.put(this.looseEl, this.looseShown % SIZE, Math.floor(this.looseShown / SIZE));
    }
  }

  /** Moves the loose sheep to where the game says it is now, if it isn't there yet. */
  private showLoose(): void {
    if (this.looseShown === this.looseTarget) {
      return;
    }
    this.looseShown = this.looseTarget;
    this.looseEl.hidden = this.looseShown < 0;
    // While the dog runs, a new sheep grows in on its square. The picture inside is scaled, not the
    // sprite: the sprite is placed by a transform, and scaling it would draw the sheep in from the
    // field's top left corner.
    const picture = this.looseEl.firstElementChild as SVGElement | null;
    const calm = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (this.looseShown >= 0 && this.running && !calm) {
      picture?.animate?.(
        [
          { scale: '0.2', opacity: 0 },
          { scale: '1', opacity: 1 },
        ],
        { duration: 260, easing: 'ease-out' },
      );
    }
  }

  /** Puts a sprite at column `x`, row `y` (in squares, not always whole ones). */
  private put(sprite: HTMLElement, x: number, y: number): void {
    sprite.style.transform = `translate(${(x * this.cellPx).toFixed(2)}px, ${(y * this.cellPx).toFixed(2)}px)`;
  }

  /** Turns a sprite to face `dir` the short way round, so CSS can ease the turn. */
  private turnTo(sprite: HTMLElement, dir: Dir): void {
    const svg = sprite.firstElementChild as SVGElement | null;
    if (!svg) {
      return;
    }
    let angle = ANGLE[dir];
    const was = sprite.dataset.angle;
    if (was !== undefined) {
      const current = Number(was);
      angle = current + ((((ANGLE[dir] - current) % 360) + 540) % 360) - 180;
    }
    if (String(angle) !== was) {
      sprite.dataset.angle = String(angle);
      svg.style.transform = `rotate(${angle}deg)`;
    }
  }

  private drawCover(state: SheepdogState): void {
    const words = wordsOf(SHEEPDOG_WORDS);
    this.coverEl.hidden = this.cover === 'none';
    const title = this.coverEl.querySelector('.sheepdog-cover-title') as HTMLElement;
    const score = this.coverEl.querySelector('.sheepdog-cover-score') as HTMLElement;
    const best = this.coverEl.querySelector('.sheepdog-cover-best') as HTMLElement;
    const play = this.coverEl.querySelector('.sheepdog-play') as HTMLElement;
    score.textContent = `${words.sheep}: ${state.gathered}`;
    score.hidden = this.cover === 'start';
    best.textContent = words.newBest;
    best.hidden = !(this.cover === 'over' && this.newBest);
    play.textContent = words.play;
    if (this.cover === 'start') {
      title.textContent = words.start;
    } else if (this.cover === 'paused') {
      title.textContent = words.paused;
    } else {
      // The dog stopped at the edge facing out: it ran into the fence (there is none on Easy).
      title.textContent = words.over;
      if (neighbour(state.line[0], state.dir, state.level === 'easy') < 0) {
        title.textContent = words.fence;
      }
      play.textContent = words.playAgain;
    }
  }
}
