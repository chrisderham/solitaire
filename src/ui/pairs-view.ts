// Draws the Pairs cards and turns taps into moves. The cards sit on the table in place of the card
// games' piles; the app owns the game, the undo history, saving and the pause before two cards
// that don't match turn back over (see pairsRules in src/core/game.ts).

import { flip, isMatched, kindAt, rowsOf, type PairsState } from '../core/pairs';
import { wordsOf } from './i18n';
import { tileIcon } from './tiles';
import type { GameView, ViewHost } from './views';
import { PAIRS_WORDS } from './words/pairs';
import { stillTap } from './tap';
import './pairs.css';

/** Space kept round the cards (.pairs padding in pairs.css). */
export const PAIRS_PAD = 8;
/** A card is this much taller than it is wide. */
export const CARD_RATIO = 1.2;
/** Never bigger than this, so an easy game on a big tablet is not a wall of giant cards. */
export const MAX_CARD_WIDTH = 150;
/** The label's room when it sits under the cards (its height plus the gap) or beside them (its width plus the gap). */
export const PAIRS_LABEL = { below: 44, beside: 150 };


export interface PairsFit {
  /** Card width and height in px. */
  cardW: number;
  cardH: number;
  /** The gap between cards. */
  gap: number;
  /** The "Tries" label sits beside the cards, not under them. */
  labelBeside: boolean;
}

function fitIn(cols: number, rows: number, width: number, height: number): { cardW: number; gap: number } {
  const rough = Math.min(width / cols, height / (rows * CARD_RATIO));
  const gap = Math.max(4, Math.min(12, Math.round(rough * 0.1)));
  const cardW = Math.floor(Math.min((width - (cols - 1) * gap) / cols, (height - (rows - 1) * gap) / (rows * CARD_RATIO)));
  return { cardW: Math.max(12, Math.min(cardW, MAX_CARD_WIDTH)), gap };
}

/** The biggest cards that fit `cols` × `rows` on a table of this size, with the label wherever it leaves them biggest. */
export function fitPairs(
  cols: number,
  rows: number,
  width: number,
  height: number,
  label: { below: number; beside: number } = PAIRS_LABEL,
): PairsFit {
  const innerW = width - 2 * PAIRS_PAD;
  const innerH = height - 2 * PAIRS_PAD;
  const below = fitIn(cols, rows, innerW, innerH - label.below);
  const beside = fitIn(cols, rows, innerW - label.beside, innerH);
  let best = below;
  let labelBeside = false;
  if (beside.cardW > below.cardW) {
    best = beside;
    labelBeside = true;
  }
  return { cardW: best.cardW, cardH: Math.floor(best.cardW * CARD_RATIO), gap: best.gap, labelBeside };
}

interface Press {
  pointerId: number;
  card: number;
  x: number;
  y: number;
}

export class PairsView implements GameView<PairsState> {
  private readonly el: HTMLElement;
  private readonly gridEl: HTMLElement;
  private readonly triesEl: HTMLElement;
  private cardEls: HTMLElement[] = [];
  private state: PairsState | null = null;
  /** What the cards on the table were built from: a new deal rebuilds them, so no old picture shows. */
  private dealt = '';
  private press: Press | null = null;

  constructor(
    table: HTMLElement,
    private readonly host: ViewHost,
  ) {
    this.el = document.createElement('div');
    this.el.className = 'pairs';
    this.el.hidden = true;
    this.el.innerHTML = '<div class="pairs-grid"></div><div class="pairs-tries" aria-live="polite"></div>';
    table.appendChild(this.el);
    this.gridEl = this.el.querySelector('.pairs-grid') as HTMLElement;
    this.triesEl = this.el.querySelector('.pairs-tries') as HTMLElement;

    // The card table listens for drags too; nothing here should reach it.
    for (const type of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel', 'click'] as const) {
      this.el.addEventListener(type, (e) => e.stopPropagation());
    }
    this.gridEl.addEventListener('pointerdown', (e) => this.onDown(e));
    this.gridEl.addEventListener('pointermove', (e) => this.onMove(e));
    this.gridEl.addEventListener('pointerup', (e) => this.onUp(e));
    this.gridEl.addEventListener('pointercancel', () => this.cancelPress());
    this.gridEl.addEventListener('pointerleave', () => this.cancelPress());
    this.gridEl.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  /** Draws `state`: turns cards over (the CSS animates it) and updates the tries. */
  show(state: PairsState): void {
    this.el.hidden = false;
    const deal = `${state.cols}:${state.cards}`;
    if (deal !== this.dealt || this.cardEls.length !== state.cards.length) {
      this.cancelPress();
      this.build(state);
      this.dealt = deal;
    }
    this.state = state;
    this.drawCards(state);
    this.drawTries();
    this.size();
  }

  hide(): void {
    this.cancelPress();
    this.el.hidden = true;
    this.state = null;
  }

  /** A brand new game: forget the old cards so the new ones appear face down at once. */
  reset(): void {
    this.cancelPress();
    this.dealt = '';
  }

  /** Resizes to the table after a rotation or resize, and picks up a change of language. */
  relayout(): void {
    if (this.state) {
      this.drawTries();
      this.size();
    }
  }

  private build(state: PairsState): void {
    const words = wordsOf(PAIRS_WORDS);
    const cards: HTMLElement[] = [];
    for (let card = 0; card < state.cards.length; card++) {
      const el = document.createElement('div');
      el.className = 'pcard';
      el.dataset.card = String(card);
      el.setAttribute('role', 'button');
      el.setAttribute('aria-label', words.card);
      el.innerHTML = `<div class="pcard-in"><div class="pcard-back"></div><div class="pcard-face">${tileIcon(kindAt(state, card))}</div></div>`;
      cards.push(el);
    }
    this.gridEl.replaceChildren(...cards);
    this.cardEls = cards;
    this.gridEl.style.setProperty('--cols', String(state.cols));
  }

  private drawCards(state: PairsState): void {
    for (let card = 0; card < this.cardEls.length; card++) {
      const matched = isMatched(state, card);
      const el = this.cardEls[card];
      el.classList.toggle('matched', matched);
      el.classList.toggle('show', matched || state.up.includes(card));
    }
  }

  private drawTries(): void {
    if (this.state) {
      this.triesEl.textContent = wordsOf(PAIRS_WORDS).tries(this.state.tries);
    }
  }

  private size(): void {
    const state = this.state;
    const table = this.el.parentElement;
    if (!state || !table) {
      return;
    }
    // Measure the label laid out under the cards: it is taller when it wraps (narrow screen, long words).
    this.el.classList.remove('beside');
    const below = (this.triesEl.offsetHeight || 34) + 10;
    const fit = fitPairs(state.cols, rowsOf(state), table.clientWidth, table.clientHeight, { below, beside: PAIRS_LABEL.beside });
    this.el.classList.toggle('beside', fit.labelBeside);
    this.el.style.setProperty('--cw', `${fit.cardW}px`);
    this.el.style.setProperty('--ch', `${fit.cardH}px`);
    this.el.style.setProperty('--gap', `${fit.gap}px`);
  }

  private cardAt(e: Event): number {
    const el = (e.target as Element).closest<HTMLElement>('[data-card]');
    if (!el) {
      return -1;
    }
    return Number(el.dataset.card);
  }

  private onDown(e: PointerEvent): void {
    if (!e.isPrimary || this.press || this.host.busy()) {
      return;
    }
    if (e.pointerType === 'mouse' && e.button !== 0) {
      return;
    }
    const card = this.cardAt(e);
    if (card < 0) {
      return;
    }
    this.press = { pointerId: e.pointerId, card, x: e.clientX, y: e.clientY };
    this.cardEls[card]?.classList.add('pressed');
  }

  private onMove(e: PointerEvent): void {
    const press = this.press;
    if (press && e.pointerId === press.pointerId && !stillTap(press, e, this.cardEls[press.card])) {
      this.cancelPress();
    }
  }

  private onUp(e: PointerEvent): void {
    const press = this.press;
    if (!press || e.pointerId !== press.pointerId) {
      return;
    }
    this.cancelPress();
    if (this.host.busy()) {
      return;
    }
    if (!this.host.play<PairsState>('pairs', (state) => flip(state, press.card))) {
      this.nope(press.card);
    }
  }

  private cancelPress(): void {
    if (this.press) {
      this.cardEls[this.press.card]?.classList.remove('pressed');
      this.press = null;
    }
  }

  /** A little shake for a tap that does nothing. */
  private nope(card: number): void {
    const el = this.cardEls[card];
    if (!el) {
      return;
    }
    el.classList.remove('nope');
    void el.offsetWidth;
    el.classList.add('nope');
  }
}
