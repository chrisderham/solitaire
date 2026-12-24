// Draws the Tractor Jam yard and turns drags and taps into slides. The yard sits on the card table in
// place of the cards; the app owns the game, the undo history and saving.

import {
  SIZE,
  hint,
  isWon,
  occupancy,
  slide,
  slideRange,
  type TractorPiece,
  type TractorState,
} from '../core/tractor';
import { wordsOf } from './i18n';
import { TRACTOR_WORDS } from './words/tractor';
import type { GameView, ViewHost } from './views';
import { DRAG_PX } from './tap';
import './tractor.css';

/** The padding round the table (.tractor-view in tractor.css). */
const PAD = 8;
/** The gap between the yard and the label (.tractor-view gap in tractor.css). */
const GAP = 10;
/** The wooden fence round the yard, in squares (.tractor-yard padding is the same fraction). */
const FRAME = 0.45;
/** The yard is this many squares across, fence included. */
const SPAN = SIZE + 2 * FRAME;
/** The label's width when it sits beside the yard (.tractor-view.beside .tractor-left in tractor.css). */
export const BESIDE_WIDTH = 190;
/** A square never needs to be bigger than this. */
const MAX_CELL = 96;
/** How long the Hint glow and arrow stay. */
const HINT_MS = 2000;

export interface TractorFit {
  /** The side of one square in px. */
  cell: number;
  /** True when the label and Hint button go beside the yard instead of under it. */
  labelBeside: boolean;
}

/** The biggest square that lets the yard and its label fit the table, with the label under or beside. */
export function fitTractor(width: number, height: number, below: number): TractorFit {
  const innerW = width - 2 * PAD;
  const innerH = height - 2 * PAD;
  const under = Math.min(innerW / SPAN, (innerH - below - GAP) / SPAN);
  const beside = Math.min((innerW - BESIDE_WIDTH - GAP) / SPAN, innerH / SPAN);
  const labelBeside = beside > under;
  const best = Math.max(under, beside);
  return { cell: Math.max(8, Math.min(MAX_CELL, Math.floor(best))), labelBeside };
}

// ---------------------------------------------------------------------------------------------
// The vehicles. Each is drawn from above, lying across with its front on the right, in a box 100 high
// and 100 per square long; up-and-down vehicles are the same drawing turned a quarter.

const DARK = '#1d1d1d';
const GLASS = '#bfe3f2';

function wheel(x: number, y: number, w: number, h: number): string {
  return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${Math.min(w, h) / 2.5}" fill="${DARK}"/>`;
}

function lights(x: number): string {
  return `<rect x="${x}" y="20" width="6" height="12" rx="3" fill="#ffe27a"/><rect x="${x}" y="68" width="6" height="12" rx="3" fill="#ffe27a"/>`;
}

/** The drawing of one kind of vehicle, lying across, 100 * length wide and 100 high. */
function drawKind(kind: number): string {
  switch (kind) {
    case 0: // the red tractor: big black rear wheels, small front wheels, a cab with a window
      return `
        ${wheel(18, 4, 60, 26)}${wheel(18, 70, 60, 26)}${wheel(138, 12, 32, 16)}${wheel(138, 72, 32, 16)}
        <rect x="92" y="26" width="98" height="48" rx="13" fill="#b8412f"/>
        <rect x="104" y="46" width="76" height="8" rx="4" fill="#d4604a"/>
        <circle cx="168" cy="36" r="5" fill="${DARK}"/>
        <rect x="184" y="36" width="8" height="28" rx="3" fill="#f3ead2"/>
        <rect x="30" y="20" width="84" height="60" rx="11" fill="#8f2f21"/>
        <rect x="42" y="28" width="58" height="44" rx="8" fill="${GLASS}"/>
        <rect x="46" y="32" width="22" height="36" rx="5" fill="#e4f4fb"/>`;
    case 1: // the blue pickup
      return `
        ${wheel(24, 3, 36, 12)}${wheel(24, 85, 36, 12)}${wheel(130, 3, 36, 12)}${wheel(130, 85, 36, 12)}
        <rect x="6" y="11" width="188" height="78" rx="17" fill="#3f78c4"/>
        <rect x="16" y="22" width="84" height="56" rx="6" fill="#2a508a"/>
        <path d="M32 22 V78 M52 22 V78 M72 22 V78" stroke="#3f78c4" stroke-width="4"/>
        <rect x="106" y="18" width="64" height="64" rx="10" fill="#2f5f9f"/>
        <rect x="140" y="24" width="24" height="52" rx="6" fill="${GLASS}"/>
        <rect x="112" y="26" width="10" height="48" rx="4" fill="#9ccbe4"/>
        ${lights(186)}`;
    case 2: // the green quad bike
      return `
        ${wheel(24, 4, 42, 26)}${wheel(24, 70, 42, 26)}${wheel(122, 4, 42, 26)}${wheel(122, 70, 42, 26)}
        <rect x="22" y="38" width="30" height="24" rx="5" fill="#2f7a2d"/>
        <rect x="40" y="32" width="124" height="36" rx="14" fill="#4b9a45"/>
        <rect x="58" y="38" width="46" height="24" rx="9" fill="#26301f"/>
        <rect x="134" y="20" width="9" height="60" rx="4.5" fill="${DARK}"/>
        <circle cx="172" cy="50" r="9" fill="#ffe27a"/>`;
    case 3: // the white horsebox
      return `
        ${wheel(26, 3, 36, 12)}${wheel(26, 85, 36, 12)}${wheel(120, 3, 36, 12)}${wheel(120, 85, 36, 12)}
        <rect x="6" y="9" width="188" height="82" rx="13" fill="#f6f3ea" stroke="#9b9484" stroke-width="4"/>
        <path d="M18 30 H128 M18 50 H128 M18 70 H128" stroke="#d3cdbb" stroke-width="4"/>
        <rect x="136" y="15" width="52" height="70" rx="9" fill="#dcd6c6"/>
        <rect x="166" y="22" width="16" height="56" rx="5" fill="${GLASS}"/>
        <rect x="14" y="44" width="106" height="12" rx="6" fill="#b8412f"/>`;
    case 4: // the orange digger: tracks, a cab, an arm and a bucket
      return `
        <rect x="8" y="5" width="122" height="26" rx="13" fill="#2b2b2b"/>
        <rect x="8" y="69" width="122" height="26" rx="13" fill="#2b2b2b"/>
        <rect x="18" y="22" width="102" height="56" rx="11" fill="#f08a24"/>
        <rect x="30" y="30" width="48" height="40" rx="8" fill="#d46f10"/>
        <rect x="38" y="36" width="32" height="28" rx="6" fill="${GLASS}"/>
        <rect x="104" y="42" width="60" height="16" rx="7" fill="#d46f10"/>
        <rect x="156" y="24" width="38" height="52" rx="9" fill="#5a5a5a"/>
        <path d="M188 32 H198 M188 44 H198 M188 56 H198 M188 68 H198" stroke="#cfcfcf" stroke-width="5" stroke-linecap="round"/>`;
    case 5: // the yellow van
      return `
        ${wheel(24, 3, 36, 12)}${wheel(24, 85, 36, 12)}${wheel(128, 3, 36, 12)}${wheel(128, 85, 36, 12)}
        <rect x="6" y="10" width="188" height="80" rx="19" fill="#f2c230"/>
        <rect x="16" y="20" width="116" height="60" rx="9" fill="#d9a81c"/>
        <rect x="146" y="22" width="28" height="56" rx="7" fill="${GLASS}"/>
        <rect x="30" y="46" width="84" height="8" rx="4" fill="#b8412f"/>
        ${lights(186)}`;
    case 6: // the golden hay trailer
      return `
        ${wheel(36, 2, 56, 14)}${wheel(36, 84, 56, 14)}${wheel(120, 2, 56, 14)}${wheel(120, 84, 56, 14)}
        <rect x="278" y="44" width="20" height="12" rx="4" fill="#3a3a3a"/>
        <rect x="6" y="10" width="278" height="80" rx="9" fill="#8a5a2b"/>
        ${[0, 1, 2]
          .map(
            (i) => `
        <rect x="${14 + i * 90}" y="17" width="82" height="32" rx="7" fill="#e8b83a" stroke="#b08a1f" stroke-width="3"/>
        <rect x="${14 + i * 90}" y="51" width="82" height="32" rx="7" fill="#f0c64a" stroke="#b08a1f" stroke-width="3"/>
        <path d="M${14 + i * 90 + 27} 19 V47 M${14 + i * 90 + 55} 19 V47 M${14 + i * 90 + 27} 53 V81 M${14 + i * 90 + 55} 53 V81" stroke="#8a6a14" stroke-width="3"/>`,
          )
          .join('')}`;
    case 7: // the big green combine harvester
      return `
        ${wheel(150, 0, 58, 18)}${wheel(150, 82, 58, 18)}${wheel(36, 4, 38, 12)}${wheel(36, 84, 38, 12)}
        <rect x="10" y="13" width="262" height="74" rx="15" fill="#3b8a3a"/>
        <rect x="24" y="22" width="112" height="56" rx="10" fill="#2c6b2c" stroke="#6bbf62" stroke-width="3"/>
        <rect x="166" y="24" width="88" height="52" rx="10" fill="#2c6b2c"/>
        <rect x="226" y="30" width="22" height="40" rx="6" fill="${GLASS}"/>
        <rect x="174" y="30" width="14" height="40" rx="5" fill="#9ccbe4"/>
        <rect x="268" y="5" width="26" height="90" rx="7" fill="#f0b82c"/>
        <path d="M274 14 H288 M274 28 H288 M274 42 H288 M274 56 H288 M274 70 H288 M274 84 H288" stroke="#a67c00" stroke-width="4" stroke-linecap="round"/>`;
    default: // 8: the livestock truck: a slatted wooden box behind a grey cab
      return `
        ${wheel(24, 3, 44, 13)}${wheel(24, 84, 44, 13)}${wheel(150, 3, 44, 13)}${wheel(150, 84, 44, 13)}
        <rect x="6" y="9" width="204" height="82" rx="10" fill="#b0794a"/>
        <path d="M16 30 H200 M16 50 H200 M16 70 H200" stroke="#6d4526" stroke-width="6" stroke-linecap="round"/>
        <rect x="214" y="13" width="78" height="74" rx="15" fill="#6c7f8f"/>
        <rect x="262" y="22" width="22" height="56" rx="6" fill="${GLASS}"/>
        <rect x="224" y="22" width="14" height="56" rx="5" fill="#8aa0b0"/>
        ${lights(285)}`;
  }
}

/** The SVG for one vehicle, turned a quarter when it stands up and down. */
function vehicleSvg(kind: number, length: number, across: boolean): string {
  const long = length * 100;
  if (across) {
    return `<svg viewBox="0 0 ${long} 100" aria-hidden="true">${drawKind(kind)}</svg>`;
  }
  return `<svg viewBox="0 0 100 ${long}" aria-hidden="true"><g transform="translate(100 0) rotate(90)">${drawKind(kind)}</g></svg>`;
}

const ARROW_SVG =
  '<svg viewBox="0 0 40 40" aria-hidden="true"><path d="M6 15 H22 V6 L36 20 L22 34 V25 H6 Z" fill="#ffd23f" stroke="#7a5a00" stroke-width="2.5" stroke-linejoin="round"/></svg>';

const GATE_SVG =
  '<svg viewBox="0 0 20 30" aria-hidden="true"><path d="M3 5 L13 15 L3 25" fill="none" stroke="#e8f5d0" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" opacity="0.9"/></svg>';

interface Press {
  pointerId: number;
  piece: number;
  /** The square the finger went down on. */
  square: { row: number; col: number };
  x: number;
  y: number;
  /** The piece's own row (up and down) or column (across) when the finger went down. */
  start: number;
  /** The most it can move each way, in squares from where it started. */
  below: number;
  above: number;
  dragging: boolean;
  /** Where it is now, in squares from where it started (a fraction while dragging). */
  offset: number;
}

export class TractorView implements GameView<TractorState> {
  private readonly el: HTMLElement;
  private readonly fieldEl: HTMLElement;
  private readonly labelEl: HTMLElement;
  private readonly movesEl: HTMLElement;
  private readonly fewestEl: HTMLElement;
  private readonly hintBtn: HTMLButtonElement;
  private cars: HTMLElement[] = [];
  private dots: HTMLElement[] = [];
  private arrow: HTMLElement | null = null;
  private signature = '';
  private state: TractorState | null = null;
  private selected: number | null = null;
  private press: Press | null = null;
  private hintTimer = 0;
  private hinted: number | null = null;
  private cell = 0;

  constructor(
    table: HTMLElement,
    private readonly host: ViewHost,
  ) {
    this.el = document.createElement('div');
    this.el.className = 'tractor-view';
    this.el.hidden = true;
    this.el.innerHTML = `
      <div class="tractor-yard">
        <div class="tractor-field" role="group"></div>
        <div class="tractor-gate" aria-hidden="true">${GATE_SVG}</div>
      </div>
      <div class="tractor-left">
        <div class="tractor-label" aria-live="polite"><span class="tractor-moves"></span><span class="tractor-sep">·</span><span class="tractor-fewest"></span></div>
        <button type="button" class="tractor-hint"></button>
      </div>`;
    table.appendChild(this.el);
    this.fieldEl = this.el.querySelector('.tractor-field') as HTMLElement;
    this.labelEl = this.el.querySelector('.tractor-left') as HTMLElement;
    this.movesEl = this.el.querySelector('.tractor-moves') as HTMLElement;
    this.fewestEl = this.el.querySelector('.tractor-fewest') as HTMLElement;
    this.hintBtn = this.el.querySelector('.tractor-hint') as HTMLButtonElement;

    // The card table listens for drags too; nothing here should reach it.
    for (const type of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel', 'click'] as const) {
      this.el.addEventListener(type, (e) => e.stopPropagation());
    }
    this.fieldEl.addEventListener('pointerdown', (e) => this.onDown(e));
    this.fieldEl.addEventListener('pointermove', (e) => this.onMove(e));
    this.fieldEl.addEventListener('pointerup', (e) => this.onUp(e));
    this.fieldEl.addEventListener('pointercancel', () => this.cancelPress());
    this.fieldEl.addEventListener('contextmenu', (e) => e.preventDefault());
    this.hintBtn.addEventListener('click', () => this.showHint());
  }

  show(state: TractorState): void {
    this.state = state;
    this.selected = null;
    this.clearHint();
    this.cancelPress();
    this.el.hidden = false;
    this.size();
    this.drawCars(state);
    this.drawDots();
    this.drawLabel();
    const out = isWon(state);
    // Once the tractor is at the gate it drives out (tractor.css); the app's win screen comes by itself.
    this.cars[0]?.classList.toggle('leaving', out);
  }

  hide(): void {
    this.cancelPress();
    this.clearHint();
    this.el.hidden = true;
    this.state = null;
    this.selected = null;
  }

  /** A new game: nothing picked up. */
  reset(): void {
    this.cancelPress();
    this.clearHint();
    this.selected = null;
    if (this.state) {
      this.drawCars(this.state);
      this.drawDots();
    }
  }

  /** Resizes to the table after a rotation or resize, and picks up a change of language. */
  relayout(): void {
    if (this.state) {
      this.size();
      this.drawLabel();
    }
  }

  private size(): void {
    const table = this.el.parentElement;
    if (!table) {
      return;
    }
    // Measure the label laid out under the yard: it is taller when it wraps (narrow screen, long words).
    this.el.classList.remove('beside');
    this.drawLabel();
    const fit = fitTractor(table.clientWidth, table.clientHeight, this.labelEl.offsetHeight);
    this.el.classList.toggle('beside', fit.labelBeside);
    this.el.style.setProperty('--cell', `${fit.cell}px`);
    this.cell = fit.cell;
  }

  private drawLabel(): void {
    const words = wordsOf(TRACTOR_WORDS);
    this.fieldEl.setAttribute('aria-label', words.board);
    this.hintBtn.textContent = words.hint;
    this.hintBtn.setAttribute('aria-label', words.hintAria);
    if (this.state) {
      this.movesEl.textContent = words.moves(this.state.moves);
      this.fewestEl.textContent = words.fewest(this.state.par);
    }
  }

  /** One element per vehicle, rebuilt only when a different yard comes (a new game), else just moved. */
  private drawCars(state: TractorState): void {
    const signature = state.pieces.map((p) => `${p.kind}${p.length}${p.across ? 'a' : 'd'}`).join('|');
    if (signature !== this.signature || this.cars.length !== state.pieces.length) {
      this.signature = signature;
      this.cars = state.pieces.map((piece) => {
        const car = document.createElement('div');
        car.className = 'tractor-car';
        car.innerHTML = vehicleSvg(piece.kind, piece.length, piece.across);
        car.style.setProperty('--w', String(piece.across ? piece.length : 1));
        car.style.setProperty('--h', String(piece.across ? 1 : piece.length));
        // A new yard appears where it belongs, without sliding in from the old one.
        car.style.transition = 'none';
        return car;
      });
      this.fieldEl.replaceChildren(...this.cars);
      this.arrow = null;
      state.pieces.forEach((piece, i) => this.place(this.cars[i], piece));
      void this.fieldEl.offsetWidth;
      for (const car of this.cars) {
        car.style.transition = '';
      }
    }
    state.pieces.forEach((piece, i) => {
      const car = this.cars[i];
      this.place(car, piece);
      car.classList.toggle('selected', i === this.selected);
      car.classList.remove('dragging', 'nope');
      car.style.transform = '';
    });
  }

  private place(car: HTMLElement, piece: TractorPiece): void {
    car.style.setProperty('--r', String(piece.row));
    car.style.setProperty('--c', String(piece.col));
  }

  /** Lights the squares the picked-up vehicle can slide to. */
  private drawDots(): void {
    for (const dot of this.dots) {
      dot.remove();
    }
    this.dots = [];
    const state = this.state;
    for (const car of this.cars) {
      car.classList.remove('selected');
    }
    if (!state || this.selected === null) {
      return;
    }
    this.cars[this.selected]?.classList.add('selected');
    const piece = state.pieces[this.selected];
    const range = slideRange(state, this.selected);
    const own = piece.across ? piece.col : piece.row;
    for (let at = range.min; at < range.max + piece.length; at++) {
      if (at >= own && at < own + piece.length) {
        continue;
      }
      const dot = document.createElement('div');
      dot.className = 'tractor-dot';
      if (piece.across) {
        dot.style.setProperty('--r', String(piece.row));
        dot.style.setProperty('--c', String(at));
      } else {
        dot.style.setProperty('--r', String(at));
        dot.style.setProperty('--c', String(piece.col));
      }
      this.fieldEl.appendChild(dot);
      this.dots.push(dot);
    }
  }

  // ---------------------------------------------------------------------------------------------
  // Hint

  private showHint(): void {
    const state = this.state;
    if (!state || this.host.busy() || isWon(state) || this.press) {
      return;
    }
    const next = hint(state);
    if (!next) {
      return;
    }
    this.clearHint();
    const piece = state.pieces[next.piece];
    const car = this.cars[next.piece];
    if (!car) {
      return;
    }
    car.classList.add('hint');
    this.hinted = next.piece;
    let dir: string;
    if (piece.across) {
      dir = next.col > piece.col ? 'right' : 'left';
    } else {
      dir = next.row > piece.row ? 'down' : 'up';
    }
    const arrow = document.createElement('div');
    arrow.className = 'tractor-arrow';
    arrow.dataset.dir = dir;
    arrow.innerHTML = ARROW_SVG;
    const wide = piece.across ? piece.length : 1;
    const high = piece.across ? 1 : piece.length;
    arrow.style.setProperty('--x', String(piece.col + wide / 2));
    arrow.style.setProperty('--y', String(piece.row + high / 2));
    this.fieldEl.appendChild(arrow);
    this.arrow = arrow;
    this.hintTimer = window.setTimeout(() => this.clearHint(), HINT_MS);
  }

  private clearHint(): void {
    window.clearTimeout(this.hintTimer);
    this.hintTimer = 0;
    if (this.hinted !== null) {
      this.cars[this.hinted]?.classList.remove('hint');
      this.hinted = null;
    }
    this.arrow?.remove();
    this.arrow = null;
  }

  // ---------------------------------------------------------------------------------------------
  // Touch

  /** The square under a pointer, or null when it is off the yard. */
  private squareAt(e: PointerEvent): { row: number; col: number } | null {
    const rect = this.fieldEl.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) {
      return null;
    }
    const col = Math.floor(((e.clientX - rect.left) / rect.width) * SIZE);
    const row = Math.floor(((e.clientY - rect.top) / rect.height) * SIZE);
    if (col < 0 || col >= SIZE || row < 0 || row >= SIZE) {
      return null;
    }
    return { row, col };
  }

  private onDown(e: PointerEvent): void {
    const state = this.state;
    if (!e.isPrimary || this.press || this.host.busy() || !state) {
      return;
    }
    const square = this.squareAt(e);
    if (!square) {
      return;
    }
    const piece = occupancy(state)[square.row * SIZE + square.col];
    const range = piece >= 0 ? slideRange(state, piece) : { min: 0, max: 0 };
    const at = piece >= 0 ? state.pieces[piece] : null;
    let start = 0;
    if (at) {
      start = at.across ? at.col : at.row;
    }
    this.press = {
      pointerId: e.pointerId,
      piece,
      square,
      x: e.clientX,
      y: e.clientY,
      start,
      below: start - range.min,
      above: range.max - start,
      dragging: false,
      offset: 0,
    };
    try {
      this.fieldEl.setPointerCapture(e.pointerId);
    } catch {
      // Not every pointer can be captured; the drag still works while it stays over the yard.
    }
  }

  private onMove(e: PointerEvent): void {
    const press = this.press;
    const state = this.state;
    if (!press || !state || e.pointerId !== press.pointerId || press.piece < 0) {
      return;
    }
    const piece = state.pieces[press.piece];
    const dx = e.clientX - press.x;
    const dy = e.clientY - press.y;
    if (!press.dragging) {
      if (Math.hypot(dx, dy) <= DRAG_PX) {
        return;
      }
      if (press.below === 0 && press.above === 0) {
        return;
      }
      press.dragging = true;
      this.selected = null;
      this.drawDots();
      this.cars[press.piece].classList.add('dragging');
    }
    const along = piece.across ? dx : dy;
    const squares = Math.max(-press.below, Math.min(press.above, along / this.cell));
    press.offset = squares;
    const shift = squares * this.cell;
    if (piece.across) {
      this.cars[press.piece].style.transform = `translate(${shift}px, 0)`;
    } else {
      this.cars[press.piece].style.transform = `translate(0, ${shift}px)`;
    }
  }

  private onUp(e: PointerEvent): void {
    const press = this.press;
    if (!press || e.pointerId !== press.pointerId) {
      return;
    }
    this.press = null;
    const state = this.state;
    const car = this.cars[press.piece];
    if (press.piece >= 0 && car) {
      car.classList.remove('dragging');
    }
    if (!state || this.host.busy()) {
      if (car) {
        car.style.transform = '';
      }
      return;
    }
    if (press.dragging) {
      const piece = state.pieces[press.piece];
      const target = press.start + Math.round(press.offset);
      if (target === press.start) {
        // It didn't get as far as the next square: a tap that slid.
        car.style.transform = '';
        this.tap(state, press.square.row, press.square.col);
        return;
      }
      if (piece.across) {
        this.doSlide(press.piece, piece.row, target);
      } else {
        this.doSlide(press.piece, target, piece.col);
      }
      return;
    }
    this.tap(state, press.square.row, press.square.col);
  }

  private cancelPress(): void {
    const press = this.press;
    if (press) {
      const car = this.cars[press.piece];
      if (car) {
        car.classList.remove('dragging');
        car.style.transform = '';
      }
      this.press = null;
    }
  }

  /** A tap: pick a vehicle up or put it down, or slide the picked-up one to an empty square. */
  private tap(state: TractorState, row: number, col: number): void {
    const hit = occupancy(state)[row * SIZE + col];
    if (hit >= 0) {
      if (this.selected === hit) {
        this.selected = null;
      } else {
        const range = slideRange(state, hit);
        if (range.min === range.max) {
          this.nope(hit);
          return;
        }
        this.selected = hit;
      }
      this.drawDots();
      return;
    }
    if (this.selected === null) {
      return;
    }
    const piece = state.pieces[this.selected];
    const range = slideRange(state, this.selected);
    // The square tapped must be in the vehicle's own line, and the slide must reach it.
    let at = row;
    let line = col;
    let own = piece.row;
    if (piece.across) {
      at = col;
      line = row;
      own = piece.col;
    }
    const inLine = piece.across ? line === piece.row : line === piece.col;
    if (!inLine) {
      this.nope(this.selected);
      return;
    }
    let target = at;
    if (at > own) {
      target = at - piece.length + 1;
    }
    if (target < range.min || target > range.max) {
      this.nope(this.selected);
      return;
    }
    if (piece.across) {
      this.doSlide(this.selected, piece.row, target);
    } else {
      this.doSlide(this.selected, target, piece.col);
    }
  }

  private doSlide(index: number, row: number, col: number): void {
    const car = this.cars[index];
    if (!this.host.play<TractorState>('tractor', (state) => slide(state, index, row, col))) {
      if (car) {
        car.style.transform = '';
      }
      this.nope(index);
    }
  }

  /** A little shake for a tap that does nothing. */
  private nope(index: number): void {
    const car = this.cars[index];
    if (!car) {
      return;
    }
    car.classList.remove('nope');
    void car.offsetWidth;
    car.classList.add('nope');
    window.setTimeout(() => car.classList.remove('nope'), 330);
  }
}
