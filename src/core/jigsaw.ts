// Jigsaw: a picture cut into 12, 24 or 48 pieces. Every piece is in the tray, lying somewhere on the board,
// or home in its right place, where it stays. Pure and immutable; the app keeps the undo history. How the
// pieces are cut and drawn is in src/ui/jigsaw-cut.ts.

import { mulberry32, shuffle } from './cards';
import { SCENE_IDS, type SceneId } from './scenes';

export type JigsawLevel = 'easy' | 'medium' | 'hard';
export const LEVELS: readonly JigsawLevel[] = ['easy', 'medium', 'hard'];

/** Pieces across and down a picture wider than it is tall (4:3). A tall picture has them the other way round. */
export const PIECES: Readonly<Record<JigsawLevel, readonly [number, number]>> = {
  easy: [4, 3],
  medium: [6, 4],
  hard: [8, 6],
};

/** One of the farm scenes, or the player's own photo. */
export type JigsawPicture = SceneId | 'photo';
export const PICTURES: readonly JigsawPicture[] = [...SCENE_IDS, 'photo'];

export interface JigsawState {
  readonly game: 'jigsaw';
  readonly seed: number;
  readonly level: JigsawLevel;
  readonly picture: JigsawPicture;
  /** The picture is taller than it is wide (only a photo can be). */
  readonly tall: boolean;
  /**
   * Where each piece is, two characters a piece, counting along the rows: ".." in the tray, "##" home, or how
   * far across and down it lies on the board, in eighths of a piece.
   */
  readonly at: string;
}

export type Place = { readonly in: 'tray' | 'home' } | { readonly in: 'board'; readonly x: number; readonly y: number };

const TRAY = '..';
const HOME = '##';
const STEPS = 8;
const DIGITS = '0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ';
/** A piece let go this near its own place (in pieces, across and down) drops into it. */
export const SNAP = 0.34;

export function sizeOf(state: Pick<JigsawState, 'level' | 'tall'>): { cols: number; rows: number } {
  const [long, short] = PIECES[state.level];
  if (state.tall) {
    return { cols: short, rows: long };
  }
  return { cols: long, rows: short };
}

export function pieceCount(state: JigsawState): number {
  return state.at.length / 2;
}

export function newJigsaw(seed: number, level: JigsawLevel = LEVELS[0], picture: JigsawPicture = SCENE_IDS[0], tall = false): JigsawState {
  const [long, short] = PIECES[level];
  return { game: 'jigsaw', seed, level, picture, tall, at: TRAY.repeat(long * short) };
}

export function placeOf(state: JigsawState, piece: number): Place {
  const code = state.at.slice(piece * 2, piece * 2 + 2);
  if (code === TRAY) {
    return { in: 'tray' };
  }
  if (code === HOME) {
    return { in: 'home' };
  }
  return { in: 'board', x: DIGITS.indexOf(code[0]) / STEPS, y: DIGITS.indexOf(code[1]) / STEPS };
}

export function homeCount(state: JigsawState): number {
  let home = 0;
  for (let piece = 0; piece < pieceCount(state); piece++) {
    if (placeOf(state, piece).in === 'home') {
      home++;
    }
  }
  return home;
}

export function isWon(state: JigsawState): boolean {
  return homeCount(state) === pieceCount(state);
}

function put(state: JigsawState, piece: number, code: string): JigsawState | null {
  if (state.at.slice(piece * 2, piece * 2 + 2) === code) {
    return null;
  }
  return { ...state, at: state.at.slice(0, piece * 2) + code + state.at.slice(piece * 2 + 2) };
}

function canMove(state: JigsawState, piece: number): boolean {
  return Number.isInteger(piece) && piece >= 0 && piece < pieceCount(state) && placeOf(state, piece).in !== 'home';
}

/**
 * Lays a piece on the board with its corner `x` pieces across and `y` down. Near enough to its own place it
 * drops in; anywhere else it stays where it was put. Null for a piece already home, or one that hasn't moved.
 */
export function lay(state: JigsawState, piece: number, x: number, y: number): JigsawState | null {
  if (!canMove(state, piece) || !Number.isFinite(x) || !Number.isFinite(y)) {
    return null;
  }
  const { cols, rows } = sizeOf(state);
  if (Math.abs(x - (piece % cols)) <= SNAP && Math.abs(y - Math.floor(piece / cols)) <= SNAP) {
    return put(state, piece, HOME);
  }
  const across = Math.round(Math.max(0, Math.min(cols - 1, x)) * STEPS);
  const down = Math.round(Math.max(0, Math.min(rows - 1, y)) * STEPS);
  return put(state, piece, DIGITS[across] + DIGITS[down]);
}

/** Puts a piece from the board back in the tray. Null for one already there, or home. */
export function putBack(state: JigsawState, piece: number): JigsawState | null {
  if (!canMove(state, piece)) {
    return null;
  }
  return put(state, piece, TRAY);
}

/** Which place in the tray each piece has: `slots[piece]`. It keeps it for the whole game. */
export function traySlots(state: JigsawState): number[] {
  const count = pieceCount(state);
  const order = shuffle(Array.from({ length: count }, (_, piece) => piece), mulberry32(state.seed));
  const slots = Array.from({ length: count }, () => 0);
  order.forEach((piece, slot) => {
    slots[piece] = slot;
  });
  return slots;
}

/** The save, without `g` and `seed` (the codec adds those). */
export function encodeJigsaw(state: JigsawState): Record<string, unknown> {
  let tall = 0;
  if (state.tall) {
    tall = 1;
  }
  return { v: state.level, p: state.picture, t: tall, a: state.at };
}

/** Rebuilds a game from its save. Throws if anything in it is damaged or doesn't fit together. */
export function decodeJigsaw(raw: Record<string, unknown>, seed: number): JigsawState {
  const level = raw.v as JigsawLevel;
  if (!LEVELS.includes(level)) {
    throw new Error('Saved Jigsaw has an unknown level');
  }
  const picture = raw.p as JigsawPicture;
  if (!PICTURES.includes(picture)) {
    throw new Error('Saved Jigsaw has an unknown picture');
  }
  if (raw.t !== 0 && raw.t !== 1) {
    throw new Error('Saved Jigsaw has a bad shape');
  }
  const tall = raw.t === 1;
  if (tall && picture !== 'photo') {
    throw new Error('Saved Jigsaw has a farm picture on its side');
  }
  const { cols, rows } = sizeOf({ level, tall });
  const at = raw.a;
  if (typeof at !== 'string' || at.length !== cols * rows * 2) {
    throw new Error('Saved Jigsaw has the wrong number of pieces');
  }
  for (let i = 0; i < at.length; i += 2) {
    const code = at.slice(i, i + 2);
    if (code === TRAY || code === HOME) {
      continue;
    }
    const x = DIGITS.indexOf(code[0]);
    const y = DIGITS.indexOf(code[1]);
    if (x < 0 || y < 0 || x > (cols - 1) * STEPS || y > (rows - 1) * STEPS) {
      throw new Error('Saved Jigsaw has a piece off the board');
    }
  }
  return { game: 'jigsaw', seed, level, picture, tall, at };
}
