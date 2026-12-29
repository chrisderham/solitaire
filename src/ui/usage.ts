// Anonymous counting: how often the app is opened, which games are started and how they end, and errors. The
// counts go to GoatCounter (goatcounter.com), which works out the kind of device and the country, and
// keeps no IP address, cookie or name. Nothing here identifies a player: no scores, photos or saved
// games are sent, and no number that would tell one tablet from another.
//
// It can be switched off in Settings, and nothing at all is sent if COUNTER is empty. Only
// the published app counts, so trying things out at localhost doesn't. Counts made offline are lost.

import { isDraw, type GameState, type Rules } from '../core/game';
import { SHARE_URL } from './share';

/**
 * GoatCounter's address for this app: 'https://CODE.goatcounter.com/count', where CODE is the one
 * chosen when making the GoatCounter account. While it is empty, counting is off, and the app says
 * so: Settings has no switch for it, and About says nothing leaves the tablet.
 */
export const COUNTER: string = 'https://farmhousegames.goatcounter.com/count';

/** Where "Report a problem" on the About page goes. The version is added to it, so a report says which one it was. */
const REPORT_URL = 'https://github.com/chrisderham/solitaire/issues/new';

/** Coming back to the app after this long away counts as opening it again. */
const REOPEN_MS = 30 * 60 * 1000;
/** The most errors one run of the app sends, so that one repeating fault can't flood the counts. */
const MAX_ERRORS = 5;
const MAX_ERROR_LENGTH = 160;

/** Whether this copy of the app has anywhere to send counts. */
export const CAN_COUNT = COUNTER !== '';

let enabled = false;
const errorsSent = new Set<string>();
/** What has been counted for each deal, so that Undo and playing on count nothing twice. */
const gamesSent = new Set<string>();

export function setUsageOn(on: boolean): void {
  enabled = on;
}

/** The address to fetch to count something: a page view, or an event, which is counted every time it happens. */
export function countUrl(counter: string, name: string, event: boolean): string {
  const params = new URLSearchParams({ p: name, rnd: Math.random().toString(36).slice(2, 8) });
  if (event) {
    params.set('e', 'true');
    params.set('ns', 'true');
  }
  return `${counter}?${params}`;
}

function send(name: string, event: boolean): void {
  if (!enabled || !CAN_COUNT || location.hostname !== new URL(SHARE_URL).hostname) {
    return;
  }
  // Offline or blocked: the count is lost, and the game must never notice.
  fetch(countUrl(COUNTER, name, event), {
    mode: 'no-cors',
    credentials: 'omit',
    referrerPolicy: 'no-referrer',
    keepalive: true,
  }).catch(() => undefined);
}

/** Counts the app being opened, apart for the home-screen app and a browser tab, and again when it is next used after a while. */
export function countOpenings(): void {
  function opened(): void {
    if (window.matchMedia('(display-mode: browser)').matches) {
      send('/browser', false);
    } else {
      send('/installed', false);
    }
  }

  let awaySince = 0;
  opened();
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      awaySince = Date.now();
    } else if (Date.now() - awaySince >= REOPEN_MS) {
      opened();
    }
  });
  window.addEventListener('appinstalled', () => send('install', true));
}

/** How a game ended. 'over' is for the games that only ever stop: there is no winning them. */
export type Ending = 'win' | 'loss' | 'draw' | 'over';
export type GameMoment = 'start' | `end-${Ending}`;

/** How a game has ended, or null while it can go on. Card games with no moves left are not noticed. */
export function endingOf(state: GameState, rules: Rules<GameState>): Ending | null {
  if (rules.isWon(state)) {
    return 'win';
  }
  if ((state.game === 'bales' || state.game === 'sheepdog') && state.over) {
    return 'over';
  }
  if (state.game === 'corn' && state.over) {
    return 'loss';
  }
  if (!rules.deadEnd?.(state)) {
    return null;
  }
  if (isDraw(state)) {
    return 'draw';
  }
  return 'loss';
}

/** The name a game is counted under, the game first so that its counts can be listed together: "sudoku-easy-start", "golf-end-win". */
export function gameEvent(moment: GameMoment, state: GameState): string {
  const level = (state as { level?: unknown }).level;
  if (typeof level === 'string') {
    return `${state.game}-${level}-${moment}`;
  }
  return `${state.game}-${moment}`;
}

export function countGame(moment: GameMoment, state: GameState): void {
  const name = gameEvent(moment, state);
  const once = `${name} ${state.seed}`;
  if (gamesSent.has(once)) {
    return;
  }
  gamesSent.add(once);
  send(name, true);
}

/** An error in one short line, with the place in the code and the version. Pictures and web addresses are left out. */
export function errorEvent(error: unknown, place: string): string {
  let what = String(error);
  if (error instanceof Error) {
    what = `${error.name}: ${error.message}`;
  }
  const safe = what.replace(/\b(?:data|blob|https?):\S+/g, '(address)').replace(/\s+/g, ' ');
  return `error-${__APP_VERSION__} ${place} ${safe}`.slice(0, MAX_ERROR_LENGTH);
}

/** The first place in the app's own code that an error's stack names, as "index-abc123.js:1:2345". */
export function placeOf(error: unknown): string {
  if (error instanceof Error) {
    const found = /([\w.-]+\.[jt]s)(?:\?[^:\s]*)?:(\d+):(\d+)/.exec(error.stack ?? '');
    if (found) {
      return `${found[1]}:${found[2]}:${found[3]}`;
    }
  }
  return 'unknown';
}

function countError(error: unknown): void {
  const name = errorEvent(error, placeOf(error));
  if (errorsSent.has(name) || errorsSent.size >= MAX_ERRORS) {
    return;
  }
  errorsSent.add(name);
  send(name, true);
}

/** Counts errors nothing else caught. */
export function watchErrors(): void {
  window.addEventListener('error', (e) => {
    // Without an error object it is another site's script (a browser extension), or a harmless resize notice.
    if (e.error) {
      countError(e.error);
    }
  });
  window.addEventListener('unhandledrejection', (e) => countError(e.reason));
}

export function reportUrl(): string {
  const params = new URLSearchParams({ body: `\n\nVersion ${__APP_VERSION__}` });
  return `${REPORT_URL}?${params}`;
}
