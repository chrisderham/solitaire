// Draws the cards and turns touches into taps and drags. Card elements are keyed by card id and
// moved with CSS transforms, so every change of position animates.

import { DEFAULT_PLAY, rankLabel, sameRef, type Card, type PileRef, type PlayOptions } from '../core/cards';
import { rulesFor, type GameState } from '../core/game';
import { cardLabel, currentLanguage, t } from './i18n';
import { layoutGame, overlap, type Box, type Layout } from './layout';
import { suitIcon } from './suits';
import { tileIcon } from './tiles';
import { DRAG_PX, TAP_PX, stillTap } from './tap';

export interface BoardHost {
  /** True while an animation that must not be interrupted is running. */
  busy(): boolean;
  /** A card was tapped. Return true if anything happened; false makes the card shake. */
  tap(ref: PileRef, index: number): boolean;
  /** An empty pile outline was tapped (e.g. the empty stock, to turn the waste over). */
  tapSlot(ref: PileRef): void;
  /** Cards were dragged and let go over `targets` (closest first). Return true if they moved. */
  drop(from: PileRef, index: number, targets: PileRef[]): boolean;
}

export interface ShowOptions {
  /** Jump straight to the new positions (first draw, screen resize). */
  instant?: boolean;
  /** Deal every card out from the stock, one after another (new game). */
  deal?: boolean;
  /** Delay between cards that start moving in this update, in ms (e.g. a Spider deal). */
  stagger?: number;
}

export const MOVE_MS = 260;
const FLIP_MS = 220;

interface Gesture {
  pointerId: number;
  startX: number;
  startY: number;
  ref: PileRef | null;
  index: number;
  cardUp: boolean;
  slotRef: PileRef | null;
  /** The card or the empty space under the finger. */
  el: HTMLElement;
  /** The furthest the finger has been from where it went down, even if it came back. */
  furthest: number;
  dragging: boolean;
  dragIds: number[];
  origins: { x: number; y: number }[];
}

interface Placed {
  x: number;
  y: number;
  up: boolean;
}

/** However many cards a deal or turn-over moves, the last one sets off no later than this. */
const STAGGER_SPAN_MS = 480;

/**
 * Start delays for a staggered update, such as a Spider deal or a tap on the stock. Only cards
 * that change pile take turns, in table order (a Spider deal goes left to right at a steady pace).
 * Cards that just shift within their own pile to make room, such as a long column closing up, move
 * at once rather than queueing card by card.
 */
export function staggerDelays(cards: readonly Card[], previous: Layout | null, next: Layout, stagger: number): Map<number, number> {
  const delays = new Map<number, number>();
  if (!stagger || !previous) {
    return delays;
  }
  const changing = cards.filter((card) => {
    const was = previous.cards.get(card.id)?.ref;
    const now = next.cards.get(card.id)?.ref;
    return !!was && !!now && !sameRef(was, now);
  });
  let step = stagger;
  if (changing.length > 1) {
    step = Math.min(stagger, STAGGER_SPAN_MS / (changing.length - 1));
  }
  changing.forEach((card, i) => delays.set(card.id, Math.round(i * step)));
  return delays;
}

export class Board {
  private readonly cardEls = new Map<number, HTMLElement>();
  private readonly placed = new Map<number, Placed>();
  private readonly timers = new Map<number, number[]>();
  private readonly slotEls = new Map<string, HTMLElement>();
  private readonly badgeEl: HTMLElement;
  private layout: Layout | null = null;
  private state: GameState | null = null;
  private gesture: Gesture | null = null;
  private selectedId: number | null = null;
  /** Choices that change the table, such as the empty-column label in Klondike. */
  playOptions: PlayOptions = DEFAULT_PLAY;

  constructor(
    private readonly root: HTMLElement,
    private readonly host: BoardHost,
  ) {
    this.badgeEl = document.createElement('div');
    this.badgeEl.className = 'badge';
    this.badgeEl.hidden = true;
    root.appendChild(this.badgeEl);

    root.addEventListener('pointerdown', (e) => this.onDown(e));
    root.addEventListener('pointermove', (e) => this.onMove(e));
    root.addEventListener('pointerup', (e) => this.onUp(e));
    root.addEventListener('pointercancel', (e) => this.onCancel(e));
    root.addEventListener('lostpointercapture', (e) => this.onCancel(e));
    root.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  get current(): GameState | null {
    return this.state;
  }

  /** Draws `state`, animating every card from wherever it is now. */
  show(state: GameState, options: ShowOptions = {}): void {
    const width = this.root.clientWidth;
    const height = this.root.clientHeight;
    const layout = layoutGame(state, width, height, this.playOptions);
    const previous = this.layout;
    this.state = state;
    this.layout = layout;
    this.root.style.setProperty('--cw', `${layout.cardW}px`);
    this.root.style.setProperty('--ch', `${layout.cardH}px`);

    if (options.instant) {
      this.root.classList.add('instant');
    }

    this.drawSlots(layout);
    this.drawBadge(layout);

    // Remove cards that are no longer in play (e.g. after switching games).
    for (const [id, el] of this.cardEls) {
      if (!layout.cards.has(id)) {
        el.remove();
        this.cardEls.delete(id);
        this.placed.delete(id);
        this.clearTimers(id);
      }
    }

    const all = this.allCards(state);
    for (const card of all) {
      this.ensureCard(card);
    }

    if (options.deal) {
      this.dealIn(layout, all);
    } else {
      const delays = staggerDelays(all, previous, layout, options.stagger ?? 0);
      for (const card of all) {
        const spot = layout.cards.get(card.id);
        if (!spot) {
          continue;
        }
        const before = this.placed.get(card.id);
        const moving = !options.instant && (!before || before.x !== spot.x || before.y !== spot.y);
        let delay = 0;
        if (moving) {
          delay = delays.get(card.id) ?? 0;
        }
        this.place(card.id, spot.x, spot.y, spot.z, spot.up, moving, delay, !!options.instant);
      }
    }

    // Mahjong: tiles that can't be picked up yet are dark grey.
    for (const card of all) {
      this.cardEls.get(card.id)?.classList.toggle('blocked', !!layout.cards.get(card.id)?.blocked);
    }

    if (options.instant) {
      // Let the browser apply the jump before transitions come back on.
      void this.root.offsetWidth;
      requestAnimationFrame(() => this.root.classList.remove('instant'));
    }
  }

  /** Redraws at the current screen size without animating (after a resize or rotation). */
  relayout(): void {
    if (this.state && !this.gesture?.dragging) {
      this.show(this.state, { instant: true });
    }
  }

  /** Sets the picture used on the back of every face-down card. */
  setBackImage(url: string): void {
    this.root.style.setProperty('--back-image', `url("${url}")`);
  }

  /** Lifts and outlines one card (Pyramid's "picked up, now tap its partner"), or none. */
  setSelected(id: number | null): void {
    if (this.selectedId !== null) {
      this.cardEls.get(this.selectedId)?.classList.remove('selected');
    }
    this.selectedId = id;
    if (id !== null) {
      this.cardEls.get(id)?.classList.add('selected');
    }
  }

  /** A small side-to-side shake: "that card can't go anywhere". */
  shake(ids: number[]): void {
    for (const id of ids) {
      const inner = this.cardEls.get(id)?.querySelector('.inner');
      if (inner) {
        inner.classList.remove('shake');
        void (inner as HTMLElement).offsetWidth;
        inner.classList.add('shake');
        window.setTimeout(() => inner.classList.remove('shake'), 450);
      }
    }
  }

  private allCards(state: GameState): Card[] {
    const rules = rulesFor(state);
    return rules.piles(state).flatMap((ref) => [...rules.pileOf(state, ref)]);
  }

  private ensureCard(card: Card): HTMLElement {
    let el = this.cardEls.get(card.id);
    if (!el) {
      el = document.createElement('div');
      el.className = 'card';
      el.dataset.id = String(card.id);
      el.innerHTML = '<div class="inner"><div class="face"></div><div class="back"></div></div>';
      this.root.appendChild(el);
      this.cardEls.set(card.id, el);
    }
    const isTile = this.state?.game === 'mahjong';
    el.classList.toggle('tile', isTile);
    if (isTile) {
      const kind = card.rank - 1;
      const tileKey = `tile${kind}${currentLanguage()}`;
      if (el.dataset.face !== tileKey) {
        el.dataset.face = tileKey;
        const face = el.querySelector('.face') as HTMLElement;
        face.className = 'face';
        face.innerHTML = tileIcon(kind);
        el.dataset.label = t().tiles[kind];
      }
      return el;
    }
    // Spider decks change suits between games, so refresh the face when the card (or language) changes.
    const faceKey = `${card.suit}${card.rank}${currentLanguage()}`;
    if (el.dataset.face !== faceKey) {
      el.dataset.face = faceKey;
      const face = el.querySelector('.face') as HTMLElement;
      let colour = 'black';
      if (card.suit === 'H' || card.suit === 'D') {
        colour = 'red';
      }
      face.className = `face ${colour}`;
      face.innerHTML =
        `<span class="rank">${rankLabel(card.rank)}</span>` +
        suitIcon(card.suit, 'pip-small') +
        suitIcon(card.suit, 'pip-big');
      el.dataset.label = cardLabel(card.rank, card.suit);
    }
    return el;
  }

  private place(id: number, x: number, y: number, z: number, up: boolean, moving: boolean, delay: number, instant: boolean): void {
    const el = this.cardEls.get(id);
    if (!el) {
      return;
    }
    this.clearTimers(id);
    const before = this.placed.get(id);
    this.placed.set(id, { x, y, up });

    el.style.transitionDelay = delay ? `${delay}ms` : '';
    el.style.transform = `translate(${x}px, ${y}px)`;
    let label = t().faceDown;
    if (up) {
      label = el.dataset.label ?? label;
    }
    el.setAttribute('aria-label', label);

    if (moving) {
      // Fly above everything, then settle into the right stacking order once landed.
      el.style.zIndex = String(1000 + z);
      this.later(id, delay + MOVE_MS + 20, () => {
        el.style.zIndex = String(z);
        el.style.transitionDelay = '';
      });
    } else {
      el.style.zIndex = String(z);
    }

    const wasUp = el.classList.contains('up');
    if (up !== wasUp) {
      if (instant || !before) {
        el.classList.toggle('up', up);
      } else {
        // Turn the card over half way through its flight (or straight away if it isn't moving).
        let flipAt = delay;
        if (moving) {
          flipAt = delay + MOVE_MS / 3;
        }
        this.later(id, flipAt, () => {
          const inner = el.querySelector('.inner');
          inner?.classList.add('flip');
          this.later(id, FLIP_MS / 2, () => el.classList.toggle('up', up));
          this.later(id, FLIP_MS, () => inner?.classList.remove('flip'));
        });
      }
    }
  }

  /** New game: every card starts on the stock (or in the corner) and is dealt out in turn. */
  private dealIn(layout: Layout, cards: Card[]): void {
    const stock = layout.dealFrom;
    // Mahjong tiles have no back, so they fly in picture side up.
    const tiles = this.state?.game === 'mahjong';
    this.root.classList.add('instant');
    for (const card of cards) {
      const el = this.cardEls.get(card.id) as HTMLElement;
      this.clearTimers(card.id);
      el.classList.toggle('up', tiles);
      el.style.transitionDelay = '';
      el.style.transform = `translate(${stock.x}px, ${stock.y}px)`;
      el.style.zIndex = '1';
      this.placed.set(card.id, { x: stock.x, y: stock.y, up: tiles });
    }
    void this.root.offsetWidth;
    this.root.classList.remove('instant');

    // Deal in the order a person would: row by row across the columns (or down a pyramid).
    // Mahjong tiles go down a layer at a time, which is the order of their stacking.
    const dealt = cards
      .map((card) => ({ card, spot: layout.cards.get(card.id) }))
      .filter((item) => item.spot && item.spot.ref.kind !== 'stock')
      .sort((a, b) => {
        if (tiles) {
          return a.spot!.z - b.spot!.z;
        }
        return a.spot!.index - b.spot!.index || a.spot!.y - b.spot!.y || a.spot!.x - b.spot!.x;
      });
    const stockCards = cards.filter((card) => layout.cards.get(card.id)?.ref.kind === 'stock');
    for (const card of stockCards) {
      const spot = layout.cards.get(card.id)!;
      this.place(card.id, spot.x, spot.y, spot.z, spot.up, false, 0, true);
    }
    dealt.forEach((item, i) => {
      const spot = item.spot!;
      this.place(item.card.id, spot.x, spot.y, spot.z, spot.up, true, i * DEAL_STAGGER, false);
    });
  }

  private drawSlots(layout: Layout): void {
    const seen = new Set<string>();
    for (const pile of layout.piles) {
      if (!pile.slot) {
        continue;
      }
      const key = `${pile.ref.kind}-${pile.ref.index}`;
      seen.add(key);
      let el = this.slotEls.get(key);
      if (!el) {
        el = document.createElement('div');
        el.className = `slot slot-${pile.ref.kind}`;
        el.dataset.kind = pile.ref.kind;
        el.dataset.index = String(pile.ref.index);
        this.root.prepend(el);
        this.slotEls.set(key, el);
      }
      el.style.transform = `translate(${pile.slot.x}px, ${pile.slot.y}px)`;
      el.textContent = pile.label;
      el.classList.toggle('recycle', pile.label === '↻');
    }
    for (const [key, el] of this.slotEls) {
      if (!seen.has(key)) {
        el.remove();
        this.slotEls.delete(key);
      }
    }
  }

  private drawBadge(layout: Layout): void {
    const badge = layout.badge;
    this.badgeEl.hidden = !badge;
    if (badge) {
      this.badgeEl.textContent = badge.text;
      this.badgeEl.style.transform = `translate(${badge.x}px, ${badge.y}px) translate(-30%, -70%)`;
    }
  }

  private later(id: number, ms: number, fn: () => void): void {
    const handle = window.setTimeout(fn, ms);
    const list = this.timers.get(id);
    if (list) {
      list.push(handle);
    } else {
      this.timers.set(id, [handle]);
    }
  }

  private clearTimers(id: number): void {
    const list = this.timers.get(id);
    if (list) {
      list.forEach((handle) => window.clearTimeout(handle));
      this.timers.delete(id);
    }
  }

  // ---- Touch handling ---------------------------------------------------------------------

  private onDown(e: PointerEvent): void {
    if (this.gesture || !e.isPrimary || !this.state || !this.layout) {
      return;
    }
    if (e.pointerType === 'mouse' && e.button !== 0) {
      return;
    }
    if (this.host.busy()) {
      return;
    }
    const target = e.target as Element;
    const cardEl = target.closest('.card') as HTMLElement | null;
    const slotEl = target.closest('.slot') as HTMLElement | null;
    const el = cardEl ?? slotEl;
    if (!el) {
      return; // Empty table: nothing happens.
    }
    const gesture: Gesture = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      ref: null,
      index: -1,
      cardUp: false,
      slotRef: null,
      el,
      furthest: 0,
      dragging: false,
      dragIds: [],
      origins: [],
    };
    if (cardEl) {
      const spot = this.layout.cards.get(Number(cardEl.dataset.id));
      if (!spot) {
        return;
      }
      gesture.ref = spot.ref;
      gesture.index = spot.index;
      gesture.cardUp = spot.up;
      // Only the top card of the waste or a foundation can be played, whichever one was touched.
      if (spot.ref.kind === 'waste' || spot.ref.kind === 'foundation') {
        gesture.index = rulesFor(this.state).pileOf(this.state, spot.ref).length - 1;
      }
    } else if (slotEl) {
      gesture.slotRef = { kind: slotEl.dataset.kind as PileRef['kind'], index: Number(slotEl.dataset.index) };
    }
    this.gesture = gesture;
    try {
      this.root.setPointerCapture(e.pointerId);
    } catch {
      // Capture is a nicety; the gesture still works without it.
    }
  }

  private onMove(e: PointerEvent): void {
    const g = this.gesture;
    if (!g || e.pointerId !== g.pointerId || !this.state) {
      return;
    }
    const dx = e.clientX - g.startX;
    const dy = e.clientY - g.startY;
    const slide = Math.hypot(dx, dy);
    g.furthest = Math.max(g.furthest, slide);
    if (!g.dragging) {
      if (slide < DRAG_PX) {
        return;
      }
      if (!g.ref || this.host.busy() || !rulesFor(this.state).canPickUp(this.state, g.ref, g.index)) {
        return; // A swipe over something that can't be picked up does nothing.
      }
      this.startDrag(g);
    }
    g.dragIds.forEach((id, i) => {
      const el = this.cardEls.get(id);
      if (el) {
        el.style.transform = `translate(${g.origins[i].x + dx}px, ${g.origins[i].y + dy}px)`;
      }
    });
  }

  private startDrag(g: Gesture): void {
    const state = this.state as GameState;
    const pile = rulesFor(state).pileOf(state, g.ref as PileRef);
    g.dragging = true;
    g.dragIds = pile.slice(g.index).map((card) => card.id);
    g.origins = g.dragIds.map((id) => {
      const at = this.placed.get(id) ?? { x: 0, y: 0 };
      return { x: at.x, y: at.y };
    });
    g.dragIds.forEach((id, i) => {
      const el = this.cardEls.get(id);
      if (el) {
        this.clearTimers(id);
        el.classList.add('dragging');
        el.style.transitionDelay = '';
        el.style.zIndex = String(3000 + i);
      }
    });
  }

  private onUp(e: PointerEvent): void {
    const g = this.gesture;
    if (!g || e.pointerId !== g.pointerId) {
      return;
    }
    this.gesture = null;
    if (g.dragging && this.state && this.layout) {
      // On a phone the cards are so narrow that a short slide already reaches the next column.
      if (g.furthest > Math.min(TAP_PX, this.layout.cardW / 2)) {
        const moved = this.finishDrag(g, e.clientX - g.startX, e.clientY - g.startY);
        if (moved || g.furthest > TAP_PX) {
          return;
        }
      } else {
        this.endDrag(g);
        this.show(this.state);
      }
      // The card is back in its place: this was a tap that slid a little, and took the card along.
    }
    if (this.host.busy() || !stillTap({ x: g.startX, y: g.startY }, e, g.el)) {
      return;
    }
    if (g.ref) {
      const handled = this.host.tap(g.ref, g.index);
      if (!handled && g.cardUp && g.ref.kind !== 'done' && this.state) {
        const pile = rulesFor(this.state).pileOf(this.state, g.ref);
        this.shake(pile.slice(g.index).map((card) => card.id));
      }
    } else if (g.slotRef) {
      this.host.tapSlot(g.slotRef);
    }
  }

  private onCancel(e: PointerEvent): void {
    const g = this.gesture;
    if (!g || e.pointerId !== g.pointerId) {
      return;
    }
    this.gesture = null;
    if (g.dragging) {
      this.endDrag(g);
      if (this.state) {
        this.show(this.state);
      }
    }
  }

  private endDrag(g: Gesture): void {
    for (const id of g.dragIds) {
      const el = this.cardEls.get(id);
      el?.classList.remove('dragging');
      // Forget where it was so the next draw treats it as moving (and lifts it above the rest).
      this.placed.delete(id);
    }
  }

  /** Drops the cards on whatever they mostly cover, or puts them back. Whether they moved. */
  private finishDrag(g: Gesture, dx: number, dy: number): boolean {
    const layout = this.layout as Layout;
    const from = g.ref as PileRef;
    const lead: Box = { x: g.origins[0].x + dx, y: g.origins[0].y + dy, w: layout.cardW, h: layout.cardH };
    const targets = layout.piles
      .filter((pile) => pile.drop && !sameRef(pile.ref, from))
      .map((pile) => ({ ref: pile.ref, area: overlap(lead, pile.drop as Box) }))
      .filter((t) => t.area > 0)
      .sort((a, b) => b.area - a.area)
      .map((t) => t.ref);
    this.endDrag(g);
    const moved = targets.length > 0 && this.host.drop(from, g.index, targets);
    if (!moved && this.state) {
      this.show(this.state);
    }
    return moved;
  }
}

const DEAL_STAGGER = 22;
