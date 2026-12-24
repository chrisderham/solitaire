// Draws Spot the Difference: the two pictures, side by side or one above the other, with a ring round each
// difference found. The rules are in src/core/spot.ts and the pictures in scene-art.ts.

import { SCENE_H, SCENE_W, areaOf, itemsIn } from '../core/scenes';
import { differenceAt, find, foundCount, isFound, type SpotState } from '../core/spot';
import { svgUrl } from './backs';
import { wordsOf } from './i18n';
import { sceneShown } from './jigsaw-picture';
import { sceneSvg } from './scene-art';
import { playSound } from './sound';
import type { GameView, ViewHost } from './views';
import { SPOT_WORDS } from './words/spot';
import './spot.css';

/** Space kept round everything, between the pictures, and for the row under them. */
export const SPOT_PAD = 8;
export const SPOT_GAP = 12;
export const SPOT_BAR = 54;

/** A finger that moves further than this is not a tap. */
const SLOP_PX = 14;
/** How long the cross for a wrong tap, and the glow of a hint, stay. */
const CROSS_MS = 800;
const GLOW_MS = 3200;
/** The glow is this big (on the 400 by 300 picture) and up to this far off centre, so there is still something to find. */
const GLOW_SIZE = 58;
const GLOW_OFF = 24;

export interface SpotFit {
  /** Each picture's size in px. */
  readonly w: number;
  readonly h: number;
  /** One above the other, not side by side. */
  readonly stacked: boolean;
}

/** The biggest two pictures that fit, whichever way round leaves them biggest. */
export function fitSpot(width: number, height: number): SpotFit {
  const innerW = width - 2 * SPOT_PAD;
  const innerH = height - 2 * SPOT_PAD - SPOT_GAP - SPOT_BAR;
  const ratio = SCENE_W / SCENE_H;
  const beside = Math.min((innerW - SPOT_GAP) / 2, innerH * ratio);
  const stacked = Math.min(innerW, ((innerH - SPOT_GAP) / 2) * ratio);
  const w = Math.max(40, Math.floor(Math.max(beside, stacked)));
  return { w, h: Math.floor(w / ratio), stacked: stacked > beside };
}

export class SpotView implements GameView<SpotState> {
  private readonly el: HTMLElement;
  private readonly picEls: HTMLElement[];
  private readonly foundEl: HTMLElement;
  private readonly hintBtn: HTMLButtonElement;
  private state: SpotState | null = null;
  /** What the pictures were drawn from. */
  private dealt = '';
  private press: { pointerId: number; pic: number; x: number; y: number } | null = null;
  private glowTimer = 0;

  constructor(
    table: HTMLElement,
    private readonly host: ViewHost,
  ) {
    const pic = (side: number) =>
      `<div class="spot-pic" data-side="${side}"><img alt="" draggable="false" /><svg viewBox="0 0 ${SCENE_W} ${SCENE_H}" aria-hidden="true"><g class="spot-glow"></g><g class="spot-rings"></g><g class="spot-crosses"></g></svg></div>`;
    this.el = document.createElement('div');
    this.el.className = 'spot';
    this.el.hidden = true;
    this.el.innerHTML = `<div class="spot-pics">${pic(0)}${pic(1)}</div><div class="spot-bar"><div class="spot-found" aria-live="polite"></div><button type="button" class="spot-hint"></button></div>`;
    table.appendChild(this.el);
    this.picEls = [...this.el.querySelectorAll<HTMLElement>('.spot-pic')];
    this.foundEl = this.el.querySelector('.spot-found') as HTMLElement;
    this.hintBtn = this.el.querySelector('.spot-hint') as HTMLButtonElement;

    // The card table listens for drags too; nothing here should reach it.
    for (const type of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel', 'click'] as const) {
      this.el.addEventListener(type, (e) => e.stopPropagation());
    }
    const pics = this.el.querySelector('.spot-pics') as HTMLElement;
    pics.addEventListener('pointerdown', (e) => this.onDown(e));
    pics.addEventListener('pointerup', (e) => this.onUp(e));
    pics.addEventListener('pointercancel', () => {
      this.press = null;
    });
    pics.addEventListener('contextmenu', (e) => e.preventDefault());
    this.hintBtn.addEventListener('click', () => this.hint());
  }

  show(state: SpotState): void {
    this.el.hidden = false;
    const before = this.state;
    const deal = `${state.scene}:${JSON.stringify(state.differences)}`;
    const fresh = deal !== this.dealt;
    if (fresh) {
      this.dealt = deal;
      this.press = null;
      this.clearMarks();
      sceneShown('spot', state.scene);
      this.picEls.forEach((el, side) => {
        let half: 0 | 1 = 0;
        if (side === 1) {
          half = 1;
        }
        (el.querySelector('img') as HTMLImageElement).src = svgUrl(sceneSvg(state.scene, itemsIn(state.scene, state.differences, half)));
      });
    }
    this.state = state;
    // Only a ring for something just found draws itself; those of a game picked up again are simply there.
    this.el.classList.toggle('spot-still', fresh || !before);
    if (!fresh && before && foundCount(state) > foundCount(before)) {
      this.dropGlow();
      playSound('pop');
    }
    this.drawRings(state);
    this.label();
    this.size();
  }

  hide(): void {
    this.press = null;
    this.clearMarks();
    this.el.hidden = true;
    this.state = null;
  }

  reset(): void {
    this.press = null;
    this.clearMarks();
  }

  relayout(): void {
    if (this.state) {
      this.label();
      this.size();
    }
  }

  private label(): void {
    const state = this.state;
    if (!state) {
      return;
    }
    const words = wordsOf(SPOT_WORDS);
    this.foundEl.textContent = words.found(foundCount(state), state.differences.length);
    this.hintBtn.textContent = words.hint;
    this.picEls.forEach((el, side) => {
      el.setAttribute('role', 'img');
      el.setAttribute('aria-label', `${words.picture} ${side + 1}`);
    });
  }

  private size(): void {
    const table = this.el.parentElement;
    if (!table || table.clientWidth === 0) {
      return;
    }
    const fit = fitSpot(table.clientWidth, table.clientHeight);
    this.el.classList.toggle('stacked', fit.stacked);
    this.el.style.setProperty('--pic-w', `${fit.w}px`);
    this.el.style.setProperty('--pic-h', `${fit.h}px`);
  }

  /** A ring round each difference found, in both pictures. Rings already there stay as they are. */
  private drawRings(state: SpotState): void {
    for (const el of this.picEls) {
      const rings = el.querySelector('.spot-rings') as SVGGElement;
      state.differences.forEach((difference, index) => {
        const old = rings.querySelector(`[data-ring="${index}"]`);
        if (!isFound(state, index)) {
          old?.remove();
          return;
        }
        if (old) {
          return;
        }
        const area = areaOf(state.scene, difference);
        const rx = Math.max(16, area.w * 0.62 + 4);
        const ry = Math.max(16, area.h * 0.62 + 4);
        // Kept inside the picture, for things at its edge.
        const cx = Math.max(12, Math.min(SCENE_W - 12, area.x + area.w / 2));
        const cy = Math.max(12, Math.min(SCENE_H - 12, area.y + area.h / 2));
        const shape = `cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" pathLength="1"`;
        rings.insertAdjacentHTML('beforeend', `<g data-ring="${index}"><ellipse class="spot-ring-edge" ${shape}/><ellipse class="spot-ring" ${shape}/></g>`);
      });
    }
  }

  private onDown(e: PointerEvent): void {
    if (!e.isPrimary || this.host.busy() || (e.pointerType === 'mouse' && e.button !== 0)) {
      return;
    }
    const el = (e.target as Element).closest<HTMLElement>('.spot-pic');
    if (el) {
      this.press = { pointerId: e.pointerId, pic: Number(el.dataset.side), x: e.clientX, y: e.clientY };
    }
  }

  private onUp(e: PointerEvent): void {
    const press = this.press;
    const state = this.state;
    if (!press || !state || e.pointerId !== press.pointerId) {
      return;
    }
    this.press = null;
    if (this.host.busy() || Math.hypot(e.clientX - press.x, e.clientY - press.y) > SLOP_PX) {
      return;
    }
    const box = this.picEls[press.pic].getBoundingClientRect();
    const x = ((press.x - box.left) / box.width) * SCENE_W;
    const y = ((press.y - box.top) / box.height) * SCENE_H;
    const index = differenceAt(state, x, y);
    if (index < 0) {
      this.cross(press.pic, x, y);
      return;
    }
    this.host.play<SpotState>('spot', (now) => find(now, index));
  }

  /** A small cross where there is nothing to find. It fades away, and nothing is counted. */
  private cross(pic: number, x: number, y: number): void {
    const crosses = this.picEls[pic].querySelector('.spot-crosses') as SVGGElement;
    crosses.insertAdjacentHTML('beforeend', `<path class="spot-cross" d="M${x - 8} ${y - 8}L${x + 8} ${y + 8}M${x + 8} ${y - 8}L${x - 8} ${y + 8}"/>`);
    const mark = crosses.lastElementChild;
    window.setTimeout(() => mark?.remove(), CROSS_MS);
    playSound('nope');
  }

  /** Makes a round part of both pictures glow, with a difference not yet found somewhere in it. */
  private hint(): void {
    const state = this.state;
    if (!state || this.host.busy()) {
      return;
    }
    const index = [...state.found].indexOf('0');
    if (index < 0) {
      return;
    }
    const area = areaOf(state.scene, state.differences[index]);
    // The same way off centre every time, so tapping Hint again doesn't narrow it down.
    const turn = (state.seed % 360) + index * 77;
    const x = area.x + area.w / 2 + Math.cos(turn) * GLOW_OFF;
    const y = area.y + area.h / 2 + Math.sin(turn) * GLOW_OFF;
    const size = Math.max(GLOW_SIZE, Math.max(area.w, area.h) / 2 + GLOW_OFF + 6);
    this.dropGlow();
    for (const el of this.picEls) {
      (el.querySelector('.spot-glow') as SVGGElement).innerHTML = `<circle cx="${x}" cy="${y}" r="${size}"/>`;
    }
    this.glowTimer = window.setTimeout(() => this.dropGlow(), GLOW_MS);
    playSound('flip');
  }

  private dropGlow(): void {
    window.clearTimeout(this.glowTimer);
    for (const el of this.picEls) {
      (el.querySelector('.spot-glow') as SVGGElement).replaceChildren();
    }
  }

  private clearMarks(): void {
    this.dropGlow();
    for (const el of this.picEls) {
      (el.querySelector('.spot-crosses') as SVGGElement).replaceChildren();
      (el.querySelector('.spot-rings') as SVGGElement).replaceChildren();
    }
  }
}
