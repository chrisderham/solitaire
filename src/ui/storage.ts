// Everything is kept in localStorage on the tablet. Nothing is ever sent anywhere.

import { decodeState, encodeState, type EncodedState } from '../core/codec';
import { GAME_IDS, type GameId, type GameState } from '../core/game';
import { PICTURES, type JigsawPicture } from '../core/jigsaw';
import type { DrawCount } from '../core/klondike';
import type { ColumnCount, SuitCount } from '../core/spider';
import type { BackId } from './backs';
import { LANGUAGES, guessLanguage, type Language } from './i18n';

const PREFIX = 'farmhouse-solitaire:';
const SETTINGS_KEY = `${PREFIX}settings`;
const PHOTO_KEY = `${PREFIX}photo`;

/** Undo steps kept across restarts, per game. Undo is unlimited while the app stays open. */
export const SAVED_HISTORY = 400;

export type PictureChoice = JigsawPicture | 'any';
export const PICTURE_CHOICES: readonly PictureChoice[] = ['any', ...PICTURES];

export interface Settings {
  back: BackId;
  klondikeDraw: DrawCount;
  spiderSuits: SuitCount;
  spiderColumns: ColumnCount;
  /** Klondike and Yukon: any card (not only a King) can go into an empty column. */
  anyCardToEmpty: boolean;
  /** Gentle sounds for moves, deals and wins. */
  sound: boolean;
  /** The level chosen for each game that has levels (Mole Hunt, Sudoku…). The app checks each one. */
  levels: Partial<Record<GameId, string>>;
  language: Language;
  lastGame: GameId;
  /** The games played lately, the latest first, for the picker's first tab. */
  recent: readonly GameId[];
  /** The picture for new jigsaws: a different farm scene each time, one of them, or the player's own photo. */
  jigsawPicture: PictureChoice;
}

/** How many games the picker remembers as played lately. */
export const RECENT_GAMES = 8;

export function defaultSettings(): Settings {
  return {
    back: 'barn',
    klondikeDraw: 1,
    spiderSuits: 1,
    spiderColumns: 8,
    anyCardToEmpty: false,
    sound: true,
    levels: {},
    language: guessLanguage(),
    lastGame: 'klondike',
    recent: [],
    jigsawPicture: 'any',
  };
}

export interface SavedGame {
  state: GameState;
  history: GameState[];
}

interface StoredGame {
  v: 1;
  state: EncodedState;
  history: EncodedState[];
}

function read(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function write(key: string, value: string): boolean {
  try {
    localStorage.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}

function pick<T>(value: unknown, allowed: readonly T[], fallback: T): T {
  if (allowed.includes(value as T)) {
    return value as T;
  }
  return fallback;
}

export function loadSettings(): Settings {
  const defaults = defaultSettings();
  const raw = read(SETTINGS_KEY);
  if (!raw) {
    return defaults;
  }
  try {
    const data = JSON.parse(raw) as Partial<Settings>;
    return {
      back: pick<BackId>(data.back, ['barn', 'tractor', 'sheep', 'cow', 'hen', 'gingham', 'photo'], defaults.back),
      klondikeDraw: pick<DrawCount>(data.klondikeDraw, [1, 3], defaults.klondikeDraw),
      spiderSuits: pick<SuitCount>(data.spiderSuits, [1, 2, 4], defaults.spiderSuits),
      spiderColumns: pick<ColumnCount>(data.spiderColumns, [8, 10], defaults.spiderColumns),
      anyCardToEmpty: pick<boolean>(data.anyCardToEmpty, [true, false], defaults.anyCardToEmpty),
      sound: pick<boolean>(data.sound, [true, false], defaults.sound),
      levels: readLevels(data),
      language: pick<Language>(data.language, LANGUAGES, defaults.language),
      lastGame: pick<GameId>(data.lastGame, GAME_IDS, defaults.lastGame),
      recent: readRecent(data.recent),
      jigsawPicture: pick<PictureChoice>(data.jigsawPicture, PICTURE_CHOICES, defaults.jigsawPicture),
    };
  } catch {
    return defaults;
  }
}

/** The games played lately, without repeats or games this version doesn't know. */
function readRecent(value: unknown): GameId[] {
  if (!Array.isArray(value)) {
    return [];
  }
  const known = value.filter((id): id is GameId => (GAME_IDS as readonly unknown[]).includes(id));
  return [...new Set(known)].slice(0, RECENT_GAMES);
}

/** Levels by game. Saves from before there was more than one game with levels have only `minesLevel`. */
function readLevels(data: Partial<Settings> & { minesLevel?: unknown }): Partial<Record<GameId, string>> {
  const levels: Partial<Record<GameId, string>> = {};
  if (typeof data.minesLevel === 'string') {
    levels.mines = data.minesLevel;
  }
  if (typeof data.levels === 'object' && data.levels !== null) {
    for (const [id, level] of Object.entries(data.levels)) {
      if ((GAME_IDS as readonly string[]).includes(id) && typeof level === 'string') {
        levels[id as GameId] = level;
      }
    }
  }
  return levels;
}

export function saveSettings(settings: Settings): void {
  write(SETTINGS_KEY, JSON.stringify(settings));
}

const BEST_KEY = `${PREFIX}best`;

/** The best score kept for a game and level (Hay Bales), or 0. */
export function loadBest(id: GameId, level: string): number {
  try {
    const all: unknown = JSON.parse(read(BEST_KEY) ?? '{}');
    const best = (all as Record<string, unknown>)[`${id}:${level}`];
    if (typeof best === 'number' && Number.isFinite(best) && best > 0) {
      return best;
    }
  } catch {
    // A damaged record is the same as none.
  }
  return 0;
}

export function saveBest(id: GameId, level: string, score: number): void {
  let all: Record<string, unknown> = {};
  try {
    const stored: unknown = JSON.parse(read(BEST_KEY) ?? '{}');
    if (typeof stored === 'object' && stored !== null && !Array.isArray(stored)) {
      all = stored as Record<string, unknown>;
    }
  } catch {
    // Start again from nothing.
  }
  all[`${id}:${level}`] = score;
  write(BEST_KEY, JSON.stringify(all));
}

function gameKey(id: GameId): string {
  return `${PREFIX}game:${id}`;
}

/** The saved game for `id`, or null if there is none or it is damaged. */
export function loadGame(id: GameId): SavedGame | null {
  const raw = read(gameKey(id));
  if (!raw) {
    return null;
  }
  let stored: StoredGame;
  let state: GameState;
  try {
    stored = JSON.parse(raw) as StoredGame;
    state = decodeState(stored.state);
  } catch {
    return null;
  }
  if (state.game !== id) {
    return null;
  }
  // A damaged undo step only costs the steps before it, never the game itself.
  const history: GameState[] = [];
  if (Array.isArray(stored.history)) {
    for (const item of stored.history) {
      try {
        const step = decodeState(item);
        if (step.game === id) {
          history.push(step);
        }
      } catch {
        history.length = 0;
      }
    }
  }
  return { state, history };
}

/**
 * The saved game's current position, without its undo history, and whether any move has been
 * made in it. For the game picker's "in progress" marks: much cheaper than loadGame.
 */
export function peekGame(id: GameId): { state: GameState; moved: boolean } | null {
  const raw = read(gameKey(id));
  if (!raw) {
    return null;
  }
  try {
    const stored = JSON.parse(raw) as StoredGame;
    const state = decodeState(stored.state);
    if (state.game !== id) {
      return null;
    }
    return { state, moved: Array.isArray(stored.history) && stored.history.length > 0 };
  } catch {
    return null;
  }
}

/**
 * Saves the game with as much recent undo history as fits. If storage is full, it keeps
 * halving the history until the save succeeds, so the game itself is always kept.
 */
export function saveGame(id: GameId, game: SavedGame): boolean {
  const state = encodeState(game.state);
  let keep = Math.min(SAVED_HISTORY, game.history.length);
  for (;;) {
    const history = game.history.slice(game.history.length - keep).map(encodeState);
    const stored: StoredGame = { v: 1, state, history };
    if (write(gameKey(id), JSON.stringify(stored))) {
      return true;
    }
    if (keep === 0) {
      return false;
    }
    keep = Math.floor(keep / 2);
  }
}

export function loadPhoto(): string | null {
  const photo = read(PHOTO_KEY);
  if (photo && photo.startsWith('data:image/')) {
    return photo;
  }
  return null;
}

export function savePhoto(dataUrl: string): boolean {
  return write(PHOTO_KEY, dataUrl);
}

/** The player's own photo for the Jigsaw, cropped to 4:3, or 3:4 when it is taller than it is wide. */
export interface JigsawPhoto {
  readonly url: string;
  readonly tall: boolean;
}

/** The photo chosen for new jigsaws, and the one the jigsaw on the table was cut from (so choosing another doesn't change it). */
export type PhotoUse = 'chosen' | 'table';
const JIGSAW_PHOTO_KEYS: Record<PhotoUse, string> = {
  chosen: `${PREFIX}jigsaw-photo`,
  table: `${PREFIX}jigsaw-photo-table`,
};

export function loadJigsawPhoto(use: PhotoUse): JigsawPhoto | null {
  const saved = read(JIGSAW_PHOTO_KEYS[use]);
  const parts = /^(tall|wide):(data:image\/.+)$/s.exec(saved ?? '');
  if (!parts) {
    return null;
  }
  return { tall: parts[1] === 'tall', url: parts[2] };
}

/** False when there is no room for it. */
export function saveJigsawPhoto(use: PhotoUse, photo: JigsawPhoto): boolean {
  let shape = 'wide';
  if (photo.tall) {
    shape = 'tall';
  }
  return write(JIGSAW_PHOTO_KEYS[use], `${shape}:${photo.url}`);
}

const JIGSAW_GUIDE_KEY = `${PREFIX}jigsaw-guide`;

/** Whether the Jigsaw shows its picture faintly on the board. It does until it is switched off. */
export function loadJigsawGuide(): boolean {
  return read(JIGSAW_GUIDE_KEY) !== 'off';
}

export function saveJigsawGuide(shown: boolean): void {
  let value = 'off';
  if (shown) {
    value = 'on';
  }
  write(JIGSAW_GUIDE_KEY, value);
}
