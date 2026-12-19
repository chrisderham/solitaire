// Draws the Dots and Boxes field: posts, fence rails and pens, in one SVG laid over the card table in
// place of the cards. A tap between two posts puts a rail down; the computer's replies come through
// the app (it calls `settle` and shows each rail), so this view only draws and takes her touches.

import {
  COMPUTER,
  EMPTY,
  PLAYER,
  addRail,
  boardSize,
  counts,
  isDraw,
  isLost,
  isOver,
  isWon,
  railCount,
  railPlace,
  type DotsState,
} from '../core/dots';
import { wordsOf } from './i18n';
import { DOTS_WORDS } from './words/dots';
import type { GameView, ViewHost } from './views';
import './dots.css';

/** The padding round the table (.dots-view in dots.css). */
const PAD = 8;
/** The gap between the field and the status (.dots-view gap in dots.css). */
const GAP = 10;
/** The status's width when it sits beside the field (.dots-view.beside .dots-status in dots.css). */
export const BESIDE_WIDTH = 190;
/** Half a step of grass all round the outer posts, so the outer rails' tap areas fit inside the field. */
const MARGIN = 0.5;
/** A step (post to post) never needs to be bigger than this. */
const MAX_STEP = 170;
/** A finger that moves further than this is not tapping. */
const SLOP_PX = 14;
const POP_MS = 320;

const SVG_NS = 'http://www.w3.org/2000/svg';

export interface DotsFit {
  /** The distance from one post to the next in px. */
  step: number;
  /** True when the status goes beside the field instead of above it. */
  statusBeside: boolean;
}

/** The field is `boxes` pens across, plus the grass margin: this many steps wide and high. */
export function spanOf(boxes: number): number {
  return boxes + 2 * MARGIN;
}

/**
 * The biggest step that lets the field and its status fit the table, with the status above or beside.
 * Each rail's tap area is a diamond a full step wide and high, so a step is also the size of the target.
 */
export function fitDots(width: number, height: number, boxes: number, status: number): DotsFit {
  const span = spanOf(boxes);
  const innerW = width - 2 * PAD;
  const innerH = height - 2 * PAD;
  const under = Math.min(innerW / span, (innerH - status - GAP) / span);
  const beside = Math.min((innerW - BESIDE_WIDTH - GAP) / span, innerH / span);
  const statusBeside = beside > under;
  const best = Math.max(under, beside);
  return { step: Math.max(8, Math.min(MAX_STEP, Math.floor(best))), statusBeside };
}

/** A white sheep facing right, drawn about the origin in a box roughly 72 units across. */
const SHEEP = `
  <g transform="translate(-5 0)">
    <rect x="-17" y="16" width="5.5" height="15" rx="2.5" fill="#3a2a22"/>
    <rect x="9" y="16" width="5.5" height="15" rx="2.5" fill="#3a2a22"/>
    <circle cx="-14" cy="1" r="14" fill="#fffdf6"/>
    <circle cx="0" cy="-8" r="15" fill="#fffdf6"/>
    <circle cx="14" cy="1" r="14" fill="#fffdf6"/>
    <circle cx="0" cy="9" r="15" fill="#fffdf6"/>
    <ellipse cx="29" cy="-4" rx="9" ry="11" fill="#3a2a22"/>
    <ellipse cx="22" cy="-14" rx="3.5" ry="6" fill="#3a2a22" transform="rotate(-25 22 -14)"/>
    <circle cx="31" cy="-7" r="1.6" fill="#fffdf6"/>
  </g>`;

/** A brown hen facing left, drawn about the origin in a box roughly 72 units across. */
const HEN = `
  <g transform="translate(4 0)">
    <path d="M18 2 Q40 -10 36 -28 Q24 -16 12 -6 Z" fill="#5c3416"/>
    <ellipse cx="0" cy="6" rx="24" ry="17" fill="#7a4a21"/>
    <ellipse cx="3" cy="7" rx="13" ry="8.5" fill="#9a6431"/>
    <circle cx="-18" cy="-14" r="10" fill="#7a4a21"/>
    <circle cx="-17" cy="-25" r="3.6" fill="#c0392b"/>
    <circle cx="-22" cy="-24" r="3" fill="#c0392b"/>
    <polygon points="-27,-15 -38,-11 -27,-8" fill="#e09a2d"/>
    <circle cx="-21" cy="-17" r="1.9" fill="#fffdf6"/>
    <path d="M-7 22v11M7 22v11" stroke="#e09a2d" stroke-width="3.4" stroke-linecap="round"/>
  </g>`;

interface Press {
  pointerId: number;
  rail: number;
  x: number;
  y: number;
}

function svgEl<K extends keyof SVGElementTagNameMap>(tag: K, className: string): SVGElementTagNameMap[K] {
  const el = document.createElementNS(SVG_NS, tag);
  el.setAttribute('class', className);
  return el;
}

export class DotsView implements GameView<DotsState> {
  private readonly el: HTMLElement;
  private readonly svg: SVGSVGElement;
  private readonly scoreEl: HTMLElement;
  private readonly stateEl: HTMLElement;
  private state: DotsState | null = null;
  private press: Press | null = null;
  /** Pens across the field now built, and the step the elements are laid out for. */
  private boxes = 0;
  private laidOut = 0;
  private rails: SVGLineElement[] = [];
  private shine: SVGLineElement[] = [];
  private hits: SVGPolygonElement[] = [];
  private posts: SVGCircleElement[] = [];
  private pens: SVGGElement[] = [];
  private penBack: SVGRectElement[] = [];
  private penFront: SVGRectElement[] = [];
  private animals: SVGGElement[] = [];
  /** Which animal each pen's picture holds right now. */
  private pictures: string[] = [];

  constructor(
    table: HTMLElement,
    private readonly host: ViewHost,
  ) {
    this.el = document.createElement('div');
    this.el.className = 'dots-view';
    this.el.hidden = true;
    this.el.innerHTML = `
      <div class="dots-field"><svg class="dots-svg" role="group"></svg></div>
      <div class="dots-status" aria-live="polite">
        <div class="dots-score"></div>
        <div class="dots-turn"></div>
      </div>`;
    table.appendChild(this.el);
    this.svg = this.el.querySelector('.dots-svg') as unknown as SVGSVGElement;
    this.scoreEl = this.el.querySelector('.dots-score') as HTMLElement;
    this.stateEl = this.el.querySelector('.dots-turn') as HTMLElement;

    // The card table listens for drags too; nothing here should reach it.
    for (const type of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel', 'click'] as const) {
      this.el.addEventListener(type, (e) => e.stopPropagation());
    }
    this.svg.addEventListener('pointerdown', (e) => this.onDown(e));
    this.svg.addEventListener('pointermove', (e) => this.onMove(e));
    this.svg.addEventListener('pointerup', (e) => this.onUp(e));
    this.svg.addEventListener('pointercancel', () => this.cancelPress());
    this.svg.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  show(state: DotsState): void {
    const before = this.state;
    this.state = state;
    this.el.hidden = false;
    const boxes = boardSize(state.level);
    if (boxes !== this.boxes) {
      this.build(boxes);
    }
    this.size();
    this.draw(state, before);
  }

  hide(): void {
    this.cancelPress();
    this.el.hidden = true;
    this.state = null;
  }

  /** A new game: nothing half done, no glow left over. */
  reset(): void {
    this.cancelPress();
    for (const line of this.rails) {
      line.classList.remove('fresh');
    }
    for (const pen of this.pens) {
      pen.classList.remove('pop');
    }
  }

  /** Resizes to the table after a rotation or resize, and picks up a change of language. */
  relayout(): void {
    if (this.state) {
      this.size();
      this.drawStatus(this.state);
    }
  }

  /** Makes every element of a field `boxes` pens across: pens at the back, rails, posts, tap areas on top. */
  private build(boxes: number): void {
    this.boxes = boxes;
    this.laidOut = 0;
    const rails = railCount(boxes);
    const pensLayer = svgEl('g', 'dots-pens');
    const railLayer = svgEl('g', 'dots-rails');
    const postLayer = svgEl('g', 'dots-posts');
    const hitLayer = svgEl('g', 'dots-hits');

    this.pens = [];
    this.penBack = [];
    this.penFront = [];
    this.animals = [];
    this.pictures = [];
    for (let box = 0; box < boxes * boxes; box++) {
      const pen = svgEl('g', 'dots-pen');
      const back = svgEl('rect', 'dots-pen-back');
      const front = svgEl('rect', 'dots-pen-front');
      const animal = svgEl('g', 'dots-animal');
      pen.append(back, front, animal);
      pensLayer.appendChild(pen);
      this.pens.push(pen);
      this.penBack.push(back);
      this.penFront.push(front);
      this.animals.push(animal);
      this.pictures.push('');
    }

    this.rails = [];
    this.shine = [];
    this.hits = [];
    for (let rail = 0; rail < rails; rail++) {
      const line = svgEl('line', 'dots-rail');
      const shine = svgEl('line', 'dots-shine');
      railLayer.append(line, shine);
      this.rails.push(line);
      this.shine.push(shine);
      const hit = svgEl('polygon', 'dots-hit');
      hit.dataset.rail = String(rail);
      hitLayer.appendChild(hit);
      this.hits.push(hit);
    }

    this.posts = [];
    for (let i = 0; i < (boxes + 1) * (boxes + 1); i++) {
      const post = svgEl('circle', 'dots-post');
      postLayer.appendChild(post);
      this.posts.push(post);
    }

    this.svg.replaceChildren(pensLayer, railLayer, postLayer, hitLayer);
  }

  private size(): void {
    const table = this.el.parentElement;
    if (!table || this.boxes === 0) {
      return;
    }
    // Measure the status laid out above the field: it is taller when it wraps (narrow screen, long words).
    this.el.classList.remove('beside');
    if (this.state) {
      this.drawStatus(this.state);
    }
    const fit = fitDots(table.clientWidth, table.clientHeight, this.boxes, this.scoreEl.parentElement?.offsetHeight ?? 0);
    this.el.classList.toggle('beside', fit.statusBeside);
    this.el.style.setProperty('--step', `${fit.step}px`);
    if (fit.step !== this.laidOut) {
      this.layout(fit.step);
    }
  }

  /** Puts every element where it belongs for a step of `step` px. */
  private layout(step: number): void {
    const n = this.boxes;
    this.laidOut = step;
    const margin = step * MARGIN;
    const side = spanOf(n) * step;
    this.svg.setAttribute('width', String(side));
    this.svg.setAttribute('height', String(side));
    this.svg.setAttribute('viewBox', `0 0 ${side} ${side}`);

    const px = (col: number): number => margin + col * step;
    const half = step / 2;

    for (let row = 0; row <= n; row++) {
      for (let col = 0; col <= n; col++) {
        const post = this.posts[row * (n + 1) + col];
        post.setAttribute('cx', String(px(col)));
        post.setAttribute('cy', String(px(row)));
        post.setAttribute('r', String(step * 0.1));
      }
    }

    for (let rail = 0; rail < this.rails.length; rail++) {
      const place = railPlace(n, rail);
      const x = px(place.col);
      const y = px(place.row);
      let x2 = x;
      let y2 = y;
      let diamond: string;
      if (place.horizontal) {
        x2 = x + step;
        diamond = `${x},${y} ${x + half},${y - half} ${x2},${y} ${x + half},${y + half}`;
      } else {
        y2 = y + step;
        diamond = `${x},${y} ${x + half},${y + half} ${x},${y2} ${x - half},${y + half}`;
      }
      for (const line of [this.rails[rail], this.shine[rail]]) {
        line.setAttribute('x1', String(x));
        line.setAttribute('y1', String(y));
        line.setAttribute('x2', String(x2));
        line.setAttribute('y2', String(y2));
      }
      this.hits[rail].setAttribute('points', diamond);
    }

    const inset = step * 0.07;
    const inner = step * 0.2;
    for (let box = 0; box < n * n; box++) {
      const x = px(box % n);
      const y = px(Math.floor(box / n));
      const back = this.penBack[box];
      back.setAttribute('x', String(x + inset));
      back.setAttribute('y', String(y + inset));
      back.setAttribute('width', String(step - 2 * inset));
      back.setAttribute('height', String(step - 2 * inset));
      back.setAttribute('rx', String(step * 0.08));
      const front = this.penFront[box];
      front.setAttribute('x', String(x + inner));
      front.setAttribute('y', String(y + inner));
      front.setAttribute('width', String(step - 2 * inner));
      front.setAttribute('height', String(step - 2 * inner));
      front.setAttribute('rx', String(step * 0.06));
      this.animals[box].setAttribute('transform', `translate(${x + half} ${y + half}) scale(${step / 130})`);
    }
  }

  /** Brings the rails, pens and status up to date with `state`; what changed since `before` pops or flashes. */
  private draw(state: DotsState, before: DotsState | null): void {
    const sameGame = before !== null && before.level === state.level;
    for (let rail = 0; rail < this.rails.length; rail++) {
      const mark = state.rails[rail];
      const line = this.rails[rail];
      const drawn = mark !== EMPTY;
      const newest = rail === state.last;
      line.classList.toggle('drawn', drawn);
      line.classList.toggle('last', newest);
      this.shine[rail].classList.toggle('drawn', drawn);
      this.shine[rail].classList.toggle('last', newest);
      const fresh = sameGame && newest && mark === COMPUTER && before.rails[rail] === EMPTY;
      line.classList.toggle('fresh', fresh);
    }

    const n = this.boxes;
    for (let box = 0; box < n * n; box++) {
      const owner = state.boxes[box];
      const pen = this.pens[box];
      let picture = '';
      if (owner === PLAYER) {
        picture = 'mine';
      } else if (owner === COMPUTER) {
        picture = 'theirs';
      }
      pen.classList.toggle('mine', picture === 'mine');
      pen.classList.toggle('theirs', picture === 'theirs');
      if (picture !== this.pictures[box]) {
        if (picture === 'mine') {
          this.animals[box].innerHTML = SHEEP;
        } else if (picture === 'theirs') {
          this.animals[box].innerHTML = HEN;
        } else {
          this.animals[box].replaceChildren();
        }
        this.pictures[box] = picture;
      }
      const popped = sameGame && picture !== '' && before.boxes[box] === EMPTY;
      pen.classList.remove('pop');
      if (popped) {
        // Force a restart of the animation when two pens close in a row.
        void (pen as unknown as HTMLElement).getBoundingClientRect();
        pen.classList.add('pop');
        window.setTimeout(() => pen.classList.remove('pop'), POP_MS + 30);
      }
    }
    this.drawStatus(state);
  }

  /** The score and whose turn it is. */
  private drawStatus(state: DotsState): void {
    const words = wordsOf(DOTS_WORDS);
    this.svg.setAttribute('aria-label', words.board);
    const score = counts(state);
    const youPart = document.createElement('span');
    youPart.className = 'dots-part';
    youPart.textContent = `${words.you} ${score.player}`;
    const sep = document.createElement('span');
    sep.className = 'dots-sep';
    sep.textContent = ' · ';
    const computerPart = document.createElement('span');
    computerPart.className = 'dots-part';
    computerPart.textContent = `${words.computer} ${score.computer}`;
    this.scoreEl.replaceChildren(youPart, sep, computerPart);
    let line: string;
    if (isOver(state)) {
      if (isWon(state)) {
        line = words.youWon;
      } else if (isLost(state)) {
        line = words.computerWon;
      } else if (isDraw(state)) {
        line = words.drawStatus;
      } else {
        line = '';
      }
    } else if (state.turn === 'computer') {
      line = words.thinking;
    } else if (state.last >= 0 && state.rails[state.last] === PLAYER) {
      // Her last rail closed a pen, so she goes again.
      line = words.yourTurnAgain;
    } else {
      line = words.yourTurn;
    }
    this.stateEl.textContent = line;
  }

  private railOf(target: EventTarget | null): number {
    if (target instanceof Element) {
      const hit = target.closest<SVGElement>('[data-rail]');
      if (hit && hit.dataset.rail !== undefined) {
        return Number(hit.dataset.rail);
      }
    }
    return -1;
  }

  private onDown(e: PointerEvent): void {
    if (!e.isPrimary || this.press || !this.state || this.host.busy()) {
      return;
    }
    const rail = this.railOf(e.target);
    if (rail < 0) {
      return;
    }
    this.press = { pointerId: e.pointerId, rail, x: e.clientX, y: e.clientY };
    if (this.state.rails[rail] === EMPTY && this.state.turn === 'player') {
      this.rails[rail].classList.add('pressed');
    }
  }

  private onMove(e: PointerEvent): void {
    const press = this.press;
    if (!press || e.pointerId !== press.pointerId) {
      return;
    }
    if (Math.hypot(e.clientX - press.x, e.clientY - press.y) > SLOP_PX) {
      this.cancelPress();
    }
  }

  private onUp(e: PointerEvent): void {
    const press = this.press;
    if (!press || e.pointerId !== press.pointerId) {
      return;
    }
    this.cancelPress();
    if (Math.hypot(e.clientX - press.x, e.clientY - press.y) > SLOP_PX) {
      return;
    }
    this.tap(press.rail);
  }

  private cancelPress(): void {
    const press = this.press;
    if (press) {
      this.rails[press.rail]?.classList.remove('pressed');
      this.press = null;
    }
  }

  /** A tap on a rail slot: put the rail down. A rail already there, or the computer's turn: nothing. */
  private tap(rail: number): void {
    const state = this.state;
    if (!state || this.host.busy() || state.turn !== 'player' || state.rails[rail] !== EMPTY) {
      return;
    }
    if (!this.host.play<DotsState>('dots', (current) => addRail(current, rail))) {
      this.nope(rail);
    }
  }

  /** A little shake for a rail that could not go down. */
  private nope(rail: number): void {
    const line = this.rails[rail];
    if (!line) {
      return;
    }
    line.classList.remove('nope');
    void line.getBoundingClientRect();
    line.classList.add('nope');
    window.setTimeout(() => line.classList.remove('nope'), 330);
  }
}
