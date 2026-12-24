// What counts as a tap, for every game. Fingers that hurt or shake, and a stylus, slide a little on the glass, so a
// tap may slide too: it counts if the finger went no further than TAP_PX, or is still over the thing it pressed.

/** Where a finger went down. */
export interface PressPoint {
  readonly x: number;
  readonly y: number;
}

interface Point {
  readonly clientX: number;
  readonly clientY: number;
}

/** A thing that can be dragged starts to follow the finger once it has slid this far, in CSS pixels. */
export const DRAG_PX = 14;
/** A slide no longer than this is still a tap: about 5 mm on a tablet. */
export const TAP_PX = 28;

/** How far the finger is from where it went down. */
export function slid(press: PressPoint, e: Point): number {
  return Math.hypot(e.clientX - press.x, e.clientY - press.y);
}

/** Whether a finger here can still be tapping `el`, or whatever it pressed when there is no `el`. */
export function stillTap(press: PressPoint, e: Point, el?: Element | null): boolean {
  if (slid(press, e) <= TAP_PX) {
    return true;
  }
  if (!el) {
    return false;
  }
  const box = el.getBoundingClientRect();
  return e.clientX >= box.left && e.clientX <= box.right && e.clientY >= box.top && e.clientY <= box.bottom;
}

/** The things that answer to a click. The other games' boards listen to the finger themselves. */
const CLICKABLE = 'button, a[href], .sudoku-grid [data-cell], #win';
/** A browser's own click follows the finger up at once. After this long there won't be one. */
const CLICK_WAIT_MS = 80;
/** A browser's click that comes even later, on a slow tablet, would be a second one. */
const LATE_CLICK_MS = 150;

interface Touched extends PressPoint {
  id: number;
  el: HTMLElement;
  /** The very thing under the finger, inside `el`. */
  target: Element;
  clicked: boolean;
}

/**
 * Buttons: a browser gives no click for a touch that slid more than a few pixels, so this gives one. Not when the
 * page scrolled under the finger, or a second finger came down.
 */
export function clickOnSlidingTaps(root: Document): void {
  let touch: Touched | null = null;
  /** A touch that has ended and may yet get the browser's own click. */
  let pending: Touched | null = null;
  let made: { el: HTMLElement; at: number } | null = null;

  root.addEventListener(
    'touchstart',
    (e) => {
      touch = null;
      const finger = e.changedTouches[0];
      const target = e.target as Element;
      const el = target.closest<HTMLElement>(CLICKABLE);
      if (e.touches.length === 1 && el) {
        touch = { id: finger.identifier, el, target, x: finger.clientX, y: finger.clientY, clicked: false };
      }
    },
    { capture: true, passive: true },
  );
  root.addEventListener(
    'touchcancel',
    () => {
      touch = null;
    },
    { capture: true, passive: true },
  );
  root.addEventListener(
    'scroll',
    () => {
      touch = null;
    },
    { capture: true, passive: true },
  );
  root.addEventListener(
    'touchend',
    (e) => {
      const tapped = touch;
      const finger = [...e.changedTouches].find((other) => other.identifier === tapped?.id);
      touch = null;
      if (!tapped || !finger || !stillTap(tapped, finger, tapped.el)) {
        return;
      }
      pending = tapped;
      window.setTimeout(() => {
        if (pending === tapped) {
          pending = null;
        }
        if (tapped.clicked || !tapped.el.isConnected || tapped.el.matches(':disabled')) {
          return;
        }
        made = { el: tapped.el, at: performance.now() };
        const at = { clientX: tapped.x, clientY: tapped.y };
        // `detail` is 1, as for any click with a finger: 0 would mean a key press to the games.
        tapped.target.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, detail: 1, ...at }));
      }, CLICK_WAIT_MS);
    },
    { capture: true, passive: true },
  );

  root.addEventListener(
    'click',
    (e) => {
      if (!e.isTrusted) {
        return;
      }
      if (pending) {
        pending.clicked = true;
      }
      const target = e.target as Node;
      if (made && made.el.contains(target) && performance.now() - made.at < LATE_CLICK_MS) {
        e.stopPropagation();
        e.preventDefault();
      }
    },
    { capture: true },
  );
}
