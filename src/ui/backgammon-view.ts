// Draws the Backgammon board and turns taps into her moves. The board sits on the card table in place of the
// cards; the app owns the game, the computer's turn (see `settle` in core/backgammon.ts), the undo history and
// saving. On a table that is taller than wide the whole board is turned a quarter turn so the checkers can be big.

import {
  BAR,
  OFF,
  POINTS,
  canRoll,
  isOver,
  isWon,
  legalMoves,
  move,
  roll,
  type BackgammonState,
  type Move,
} from '../core/backgammon';
import { wordsOf } from './i18n';
import { BACKGAMMON_WORDS } from './words/backgammon';
import type { GameView, ViewHost } from './views';
import { stillTap } from './tap';
import './backgammon.css';

/** The padding round the table (.bg-view in backgammon.css) and the gap between the board and the status. */
const PAD = 8;
const GAP = 10;
/** The board in units (one unit is the width of a point), frame included, before any turn. */
const BOARD_W = 14.9;
const BOARD_H = 11.2;
/** The status column's width when it sits beside the board (.bg-view.beside .bg-info in backgammon.css). */
export const BESIDE_WIDTH = 210;
/** A unit never needs to be bigger than this. */
const MAX_U = 80;
/** How long a checker takes to settle, in step with backgammon.css. */
const DROP_MS = 220;

/** The spots a tap can land on besides the points 0..23: the bar, the tray and the dice. */
const TRAY = OFF;
const DICE = -2;

export interface BackgammonFit {
  /** The width of one point in px. */
  u: number;
  /** True when the board is turned a quarter turn (points run across the screen as rows). */
  turned: boolean;
  /** True when the status goes beside the board instead of above it. */
  infoBeside: boolean;
}

/** The biggest board that lets it and the status fit the table, turned or not, status above or beside. */
export function fitBackgammon(width: number, height: number, above: number): BackgammonFit {
  const innerW = width - 2 * PAD;
  const innerH = height - 2 * PAD;
  const options: BackgammonFit[] = [];
  for (const turned of [false, true]) {
    const w = turned ? BOARD_H : BOARD_W;
    const h = turned ? BOARD_W : BOARD_H;
    options.push({ u: Math.min((innerW - BESIDE_WIDTH - GAP) / w, innerH / h), turned, infoBeside: true });
    options.push({ u: Math.min(innerW / w, (innerH - above - GAP) / h), turned, infoBeside: false });
  }
  let best = options[0];
  for (const option of options) {
    if (option.u > best.u + 0.01) {
      best = option;
    }
  }
  return { u: Math.max(8, Math.min(MAX_U, Math.floor(best.u))), turned: best.turned, infoBeside: best.infoBeside };
}

/** Where the checkers of a stack of `n` sit along its point: spaced out, squeezed together past five. */
function offsets(n: number, room: number): number[] {
  const out: number[] = [];
  let step = 0.9;
  if (n > 5) {
    step = (room - 0.88) / (n - 1);
  }
  for (let k = 0; k < n; k++) {
    out.push(k * step);
  }
  return out;
}

const PIPS: readonly (readonly number[])[] = [
  [],
  [4],
  [0, 8],
  [0, 4, 8],
  [0, 2, 6, 8],
  [0, 2, 4, 6, 8],
  [0, 2, 3, 5, 6, 8],
];

interface Press {
  pointerId: number;
  spot: number | null;
  x: number;
  y: number;
}

export class BackgammonView implements GameView<BackgammonState> {
  private readonly el: HTMLElement;
  private readonly stageEl: HTMLElement;
  private readonly boardEl: HTMLElement;
  private readonly infoEl: HTMLElement;
  private readonly youHomeEl: HTMLElement;
  private readonly computerHomeEl: HTMLElement;
  private readonly statusEl: HTMLElement;
  private readonly noteEl: HTMLElement;
  private readonly rollBtn: HTMLButtonElement;
  private readonly diceMine: HTMLButtonElement;
  private readonly diceTheirs: HTMLElement;
  private readonly barBtn: HTMLButtonElement;
  private readonly barMine: HTMLElement;
  private readonly barTheirs: HTMLElement;
  private readonly trayBtn: HTMLButtonElement;
  private readonly trayMine: HTMLElement;
  private readonly trayTheirs: HTMLElement;
  private points: HTMLButtonElement[] = [];
  private stacks: HTMLElement[] = [];
  private signatures = new Map<HTMLElement, string>();
  private counts = new Map<HTMLElement, number>();
  private state: BackgammonState | null = null;
  private selected: number | null = null;
  private press: Press | null = null;

  constructor(
    table: HTMLElement,
    private readonly host: ViewHost,
  ) {
    this.el = document.createElement('div');
    this.el.className = 'bg-view';
    this.el.hidden = true;
    this.el.innerHTML = `
      <div class="bg-stage">
        <div class="bg-board" role="group">
          <div class="bg-field">
            <div class="bg-half left"></div>
            <div class="bg-half right"></div>
            <button type="button" class="bg-bar"><span class="bg-barstack c"></span><span class="bg-barstack p"></span></button>
            <button type="button" class="bg-tray"><span class="bg-trayside c"></span><span class="bg-trayside p"></span></button>
            <div class="bg-dice theirs"></div>
            <button type="button" class="bg-dice mine"></button>
          </div>
        </div>
      </div>
      <div class="bg-info">
        <div class="bg-score">
          <span class="bg-part"><span class="bg-pip p"></span><span class="bg-home-you"></span></span>
          <span class="bg-sep">·</span>
          <span class="bg-part"><span class="bg-pip c"></span><span class="bg-home-computer"></span></span>
        </div>
        <div class="bg-status" aria-live="polite"></div>
        <div class="bg-note"></div>
        <button type="button" class="bg-roll"></button>
      </div>`;
    table.appendChild(this.el);
    this.stageEl = this.el.querySelector('.bg-stage') as HTMLElement;
    this.boardEl = this.el.querySelector('.bg-board') as HTMLElement;
    this.infoEl = this.el.querySelector('.bg-info') as HTMLElement;
    this.youHomeEl = this.el.querySelector('.bg-home-you') as HTMLElement;
    this.computerHomeEl = this.el.querySelector('.bg-home-computer') as HTMLElement;
    this.statusEl = this.el.querySelector('.bg-status') as HTMLElement;
    this.noteEl = this.el.querySelector('.bg-note') as HTMLElement;
    this.rollBtn = this.el.querySelector('.bg-roll') as HTMLButtonElement;
    this.diceMine = this.el.querySelector('.bg-dice.mine') as HTMLButtonElement;
    this.diceTheirs = this.el.querySelector('.bg-dice.theirs') as HTMLElement;
    this.barBtn = this.el.querySelector('.bg-bar') as HTMLButtonElement;
    this.barMine = this.barBtn.querySelector('.bg-barstack.p') as HTMLElement;
    this.barTheirs = this.barBtn.querySelector('.bg-barstack.c') as HTMLElement;
    this.trayBtn = this.el.querySelector('.bg-tray') as HTMLButtonElement;
    this.trayMine = this.trayBtn.querySelector('.bg-trayside.p') as HTMLElement;
    this.trayTheirs = this.trayBtn.querySelector('.bg-trayside.c') as HTMLElement;

    // The card table listens for drags too; nothing here should reach it.
    for (const type of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel', 'click'] as const) {
      this.el.addEventListener(type, (e) => e.stopPropagation());
    }
    this.boardEl.addEventListener('pointerdown', (e) => this.onDown(e));
    this.boardEl.addEventListener('pointermove', (e) => this.onMove(e));
    this.boardEl.addEventListener('pointerup', (e) => this.onUp(e));
    this.boardEl.addEventListener('pointercancel', () => {
      this.press = null;
    });
    this.boardEl.addEventListener('pointerleave', () => {
      this.press = null;
    });
    this.boardEl.addEventListener('contextmenu', (e) => e.preventDefault());
    // A key press on a focused spot arrives as a click with no position.
    this.boardEl.addEventListener('click', (e) => {
      if (e.detail === 0) {
        this.tap(this.spotOf(e.target as HTMLElement | null));
      }
    });
    this.rollBtn.addEventListener('click', () => this.doRoll());
    this.build();
  }

  show(state: BackgammonState): void {
    this.state = state;
    this.press = null;
    this.selected = null;
    if (state.turn === 'p' && state.rolled !== null && state.bar[0] > 0 && legalMoves(state).some((m) => m.from === BAR)) {
      // A checker on the bar has to come in first: pick it up for her.
      this.selected = BAR;
    }
    this.el.hidden = false;
    this.size();
    this.draw(state);
  }

  hide(): void {
    this.press = null;
    this.el.hidden = true;
    this.state = null;
    this.selected = null;
  }

  /** A new game: nothing picked up. */
  reset(): void {
    this.press = null;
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
    const field = this.el.querySelector('.bg-field') as HTMLElement;
    const points: HTMLButtonElement[] = [];
    const stacks: HTMLElement[] = [];
    for (let i = 0; i < POINTS; i++) {
      const top = i >= 12;
      const col = top ? i - 12 : 11 - i;
      const x = col + (col >= 6 ? 0.9 : 0);
      const point = document.createElement('button');
      point.type = 'button';
      point.className = `bg-pt ${top ? 'top' : 'bot'} ${i % 2 === 0 ? 'dark' : 'light'}`;
      point.style.left = `calc(var(--u) * ${x})`;
      point.style.top = `calc(var(--u) * ${top ? 0 : 5.6})`;
      point.innerHTML = '<span class="bg-tri"></span>';
      const stack = document.createElement('span');
      stack.className = 'bg-stack';
      point.appendChild(stack);
      points.push(point);
      stacks.push(stack);
    }
    field.append(...points);
    this.points = points;
    this.stacks = stacks;
  }

  private size(): void {
    const table = this.el.parentElement;
    if (!table) {
      return;
    }
    // Measure the status laid out above the board: it is taller when the text wraps on a narrow screen.
    this.el.classList.remove('beside');
    this.drawInfo();
    const fit = fitBackgammon(table.clientWidth, table.clientHeight, this.infoEl.offsetHeight);
    this.el.classList.toggle('beside', fit.infoBeside);
    this.el.classList.toggle('turned', fit.turned);
    this.el.style.setProperty('--u', `${fit.u}px`);
    let w = BOARD_W;
    let h = BOARD_H;
    if (fit.turned) {
      w = BOARD_H;
      h = BOARD_W;
    }
    this.stageEl.style.width = `${w * fit.u}px`;
    this.stageEl.style.height = `${h * fit.u}px`;
  }

  private reducedMotion(): boolean {
    return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
  }

  // --- Drawing ---------------------------------------------------------------------------------------

  private statusText(state: BackgammonState): string {
    const words = wordsOf(BACKGAMMON_WORDS);
    if (isOver(state)) {
      if (isWon(state)) {
        return words.youWon;
      }
      return words.computerWon;
    }
    if (state.turn === 'c') {
      return words.thinking;
    }
    if (state.rolled === null) {
      return words.tapRoll;
    }
    const rolled = state.rolled[0] === state.rolled[1] ? [state.rolled[0]] : [...state.rolled];
    if (legalMoves(state).length === 0) {
      if (state.dice.length >= (state.rolled[0] === state.rolled[1] ? 4 : 2)) {
        return words.noMove(rolled.length === 1 ? [rolled[0], rolled[0]] : rolled);
      }
      return words.noMoreMoves;
    }
    return words.yourTurn(state.dice);
  }

  /** The score, the status line, the note and the Roll button. */
  private drawInfo(): void {
    const state = this.state;
    if (!state) {
      return;
    }
    const words = wordsOf(BACKGAMMON_WORDS);
    this.youHomeEl.textContent = words.homeYou(state.off[0]);
    this.computerHomeEl.textContent = words.homeComputer(state.off[1]);
    this.statusEl.textContent = this.statusText(state);
    this.statusEl.classList.toggle('over', isOver(state));
    let note = '';
    if (!isOver(state) && state.turn === 'p' && state.note === 'computerBlocked') {
      note = words.computerBlocked;
    } else if (state.turn === 'p' && state.rolled !== null && state.bar[0] > 0 && legalMoves(state).length > 0) {
      note = words.mustEnter;
    }
    this.noteEl.textContent = note;
    this.rollBtn.textContent = words.roll;
    this.rollBtn.classList.toggle('off', !canRoll(state));
    this.rollBtn.disabled = !canRoll(state);
    this.boardEl.setAttribute('aria-label', words.board);
  }

  private draw(state: BackgammonState): void {
    const words = wordsOf(BACKGAMMON_WORDS);
    this.drawInfo();
    const mine = state.turn === 'p' && state.rolled !== null && !isOver(state);
    const legal: Move[] = mine ? legalMoves(state) : [];
    const targets = new Set<number>();
    if (this.selected !== null) {
      for (const m of legal) {
        if (m.from === this.selected) {
          targets.add(m.to);
        }
      }
    }

    // The computer's last turn: where its checkers ended up, and where they came from.
    const arrived = new Map<number, number>();
    const left = new Set<number>();
    if (state.last.length > 0) {
      for (const m of state.last) {
        if (m.from !== BAR) {
          const had = arrived.get(m.from) ?? 0;
          if (had > 0) {
            arrived.set(m.from, had - 1);
          } else {
            left.add(m.from);
          }
        }
        if (m.to !== OFF) {
          arrived.set(m.to, (arrived.get(m.to) ?? 0) + 1);
        }
      }
    }

    for (let i = 0; i < POINTS; i++) {
      const point = this.points[i];
      const v = state.points[i];
      const side = v > 0 ? 'p' : 'c';
      const top = i >= 12;
      const sel = this.selected === i;
      const ring = side === 'c' ? Math.min(arrived.get(i) ?? 0, Math.abs(v)) : 0;
      this.fillStack(this.stacks[i], Math.abs(v), v === 0 ? 'p' : side, top, 4.5, sel ? 1 : 0, ring);
      point.classList.toggle('target', targets.has(i));
      point.classList.toggle('trail', left.has(i));
      if (targets.has(i)) {
        let slot = Math.max(v, 0);
        if (v === -1) {
          slot = 0;
        }
        point.style.setProperty('--land', String(offsets(Math.max(slot + 1, 1), 4.5)[slot]));
      }
      point.setAttribute('aria-label', words.pointLabel(i + 1, Math.max(v, 0), Math.max(-v, 0)));
    }

    this.fillStack(this.barMine, state.bar[0], 'p', true, 5, this.selected === BAR ? 1 : 0, 0);
    this.fillStack(this.barTheirs, state.bar[1], 'c', false, 5, 0, 0);
    this.barBtn.setAttribute('aria-label', words.barLabel(state.bar[0], state.bar[1]));
    this.trayBtn.classList.toggle('target', targets.has(OFF));
    this.trayBtn.setAttribute('aria-label', words.trayLabel(state.off[0], state.off[1]));
    this.fillTray(this.trayMine, 'p', state.off[0]);
    this.fillTray(this.trayTheirs, 'c', state.off[1]);
    this.drawDice(state);
  }

  /** Puts `n` checkers of `side` in a stack, from the board's edge (or the middle, on the bar). */
  private fillStack(stack: HTMLElement, n: number, side: string, fromTop: boolean, room: number, lifted: number, ringed: number): void {
    const signature = `${n}${side}${lifted}${ringed}`;
    if (this.signatures.get(stack) === signature) {
      return;
    }
    const grew = n > (this.counts.get(stack) ?? 0) && this.counts.has(stack);
    this.signatures.set(stack, signature);
    this.counts.set(stack, n);
    stack.classList.toggle('from-top', fromTop);
    const spots = offsets(n, room);
    const made: HTMLElement[] = [];
    for (let k = 0; k < n; k++) {
      const ch = document.createElement('span');
      ch.className = `bg-ch ${side}`;
      ch.style.setProperty('--off', String(spots[k]));
      const isTop = k === n - 1;
      if (isTop && lifted > 0) {
        ch.classList.add('sel');
      }
      if (k >= n - ringed) {
        ch.classList.add('last');
      }
      if (isTop && grew && !this.reducedMotion()) {
        ch.classList.add('drop');
        window.setTimeout(() => ch.classList.remove('drop'), DROP_MS + 30);
      }
      if (isTop && n > 5) {
        const count = document.createElement('span');
        count.className = 'bg-count';
        count.textContent = String(n);
        ch.appendChild(count);
      }
      made.push(ch);
    }
    stack.replaceChildren(...made);
  }

  /** Borne-off checkers lie flat in the tray, 15 of them in a stack. */
  private fillTray(side: HTMLElement, colour: string, n: number): void {
    const signature = `${n}`;
    if (this.signatures.get(side) === signature) {
      return;
    }
    this.signatures.set(side, signature);
    const made: HTMLElement[] = [];
    for (let k = 0; k < n; k++) {
      const flat = document.createElement('span');
      flat.className = `bg-off ${colour}`;
      flat.style.setProperty('--off', String(k * 0.3));
      made.push(flat);
    }
    side.replaceChildren(...made);
  }

  private makeDie(value: number, used: boolean): HTMLElement {
    const die = document.createElement('span');
    die.className = 'bg-die';
    die.classList.toggle('used', used);
    for (let cell = 0; cell < 9; cell++) {
      const pip = document.createElement('i');
      pip.classList.toggle('on', PIPS[value].includes(cell));
      die.appendChild(pip);
    }
    return die;
  }

  private diceFor(state: BackgammonState): number[] {
    if (state.rolled === null) {
      return [];
    }
    if (state.rolled[0] === state.rolled[1]) {
      return [state.rolled[0], state.rolled[0], state.rolled[0], state.rolled[0]];
    }
    return [state.rolled[0], state.rolled[1]];
  }

  /** Her dice sit in the right half, the computer's in the left; a used die fades. */
  private drawDice(state: BackgammonState): void {
    const shown = this.diceFor(state);
    const remaining = state.dice.slice();
    const faces = shown.map((value) => {
      const at = remaining.indexOf(value);
      if (at >= 0) {
        remaining.splice(at, 1);
        return { value, used: false };
      }
      return { value, used: true };
    });
    const forMe = state.turn === 'p';
    const ready = canRoll(state);
    this.fillDice(this.diceMine, forMe ? faces : [], ready);
    this.fillDice(this.diceTheirs, forMe ? [] : faces, false);
    this.diceMine.classList.toggle('rollable', ready);
    this.diceMine.tabIndex = ready ? 0 : -1;
    this.diceMine.setAttribute('aria-label', wordsOf(BACKGAMMON_WORDS).roll);
  }

  private fillDice(zone: HTMLElement, faces: readonly { value: number; used: boolean }[], ghosts: boolean): void {
    const signature = faces.map((f) => `${f.value}${f.used ? 'u' : ''}`).join(',') + (ghosts ? 'g' : '');
    if (this.signatures.get(zone) === signature) {
      return;
    }
    this.signatures.set(zone, signature);
    const made: HTMLElement[] = faces.map((f) => this.makeDie(f.value, f.used));
    if (ghosts) {
      for (let k = 0; k < 2; k++) {
        const ghost = this.makeDie(0, false);
        ghost.classList.add('ghost');
        made.push(ghost);
      }
    }
    zone.replaceChildren(...made);
  }

  // --- Touch -----------------------------------------------------------------------------------------

  /** The spot an element belongs to: a point 0..23, BAR, TRAY, DICE, or null. */
  private spotOf(target: Element | null): number | null {
    if (!target) {
      return null;
    }
    const point = target.closest('.bg-pt');
    if (point) {
      return this.points.indexOf(point as HTMLButtonElement);
    }
    if (target.closest('.bg-bar')) {
      return BAR;
    }
    if (target.closest('.bg-tray')) {
      return TRAY;
    }
    if (target.closest('.bg-dice.mine')) {
      return DICE;
    }
    return null;
  }

  private spotAt(e: PointerEvent): number | null {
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

  private doRoll(): void {
    if (this.host.busy()) {
      return;
    }
    this.host.play<BackgammonState>('backgammon', (state) => roll(state));
  }

  /** A tap: roll on the dice, pick up or put down a checker, move to a glowing spot, or a gentle shake. */
  private tap(spot: number | null): void {
    const state = this.state;
    if (spot === null || !state || this.host.busy()) {
      return;
    }
    if (spot === DICE) {
      if (canRoll(state)) {
        this.doRoll();
      }
      return;
    }
    if (state.turn !== 'p' || state.rolled === null || isOver(state)) {
      return;
    }
    const legal = legalMoves(state);
    const hasMoves = (from: number): boolean => legal.some((m) => m.from === from);
    const mine = (at: number): boolean => at === BAR ? state.bar[0] > 0 : at >= 0 && at < POINTS && state.points[at] > 0;

    if (this.selected !== null) {
      if (spot === this.selected) {
        this.selected = null;
        this.draw(state);
        return;
      }
      if (legal.some((m) => m.from === this.selected && m.to === spot)) {
        const from = this.selected;
        if (!this.host.play<BackgammonState>('backgammon', (s) => move(s, from, spot))) {
          this.nope(spot);
        }
        return;
      }
      if (mine(spot) && state.bar[0] === 0 && hasMoves(spot)) {
        this.selected = spot;
        this.draw(state);
        return;
      }
      if (spot >= 0 && spot < POINTS && state.points[spot] !== 0) {
        this.nope(spot);
      }
      this.selected = null;
      this.draw(state);
      return;
    }
    if (mine(spot)) {
      if (hasMoves(spot)) {
        this.selected = spot;
        this.draw(state);
      } else {
        this.nope(spot);
      }
    }
  }

  /** A little shake for a tap that does nothing. */
  private nope(spot: number): void {
    let el: HTMLElement | undefined;
    if (spot === BAR) {
      el = this.barBtn;
    } else if (spot === TRAY) {
      el = this.trayBtn;
    } else {
      el = this.points[spot];
    }
    if (!el) {
      return;
    }
    el.classList.remove('nope');
    void el.offsetWidth;
    el.classList.add('nope');
  }
}
