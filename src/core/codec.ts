// Compact save format. A card is stored as one number, id * 2 + (face up ? 1 : 0), so a Spider
// position takes about 500 characters and hundreds of undo steps fit easily in localStorage.

import { decodeBackgammon, encodeBackgammon } from './backgammon';
import { decodeBales, encodeBales } from './bales';
import { CARDS_IN_DECK, standardCard, type Card, type Pile } from './cards';
import { decodeDominoes, encodeDominoes } from './dominoes';
import { decodeDots, encodeDots } from './dots';
import { decodeFourRow, encodeFourRow } from './fourrow';
import type { FreeCellState } from './freecell';
import type { GameState } from './game';
import type { GolfState } from './golf';
import { klondikeCard, type DrawCount, type KlondikeState } from './klondike';
import { CELLS, GAPS, type MazeState } from './maze';
import { TILES, tileCard, type MahjongShape, type MahjongState } from './mahjong';
import { COVERED, DUG, FLAGGED, LEVEL_SIZE, MOLE, fieldFor, type MinesLevel, type MinesState } from './mines';
import { decodeMorris, encodeMorris } from './morris';
import { decodeNonogram, encodeNonogram } from './nonogram';
import { decodeNoughts, encodeNoughts } from './noughts';
import { decodePairs, encodePairs } from './pairs';
import { decodePaths, encodePaths } from './paths';
import { decodePeg, encodePeg } from './peg';
import type { PyramidState } from './pyramid';
import { decodeReversi, encodeReversi } from './reversi';
import { decodeCorn, encodeCorn } from './corn';
import { decodeJigsaw, encodeJigsaw } from './jigsaw';
import { decodeSpot, encodeSpot } from './spot';
import { decodeSheepdog, encodeSheepdog } from './sheepdog';
import { decodeSudoku, encodeSudoku } from './sudoku';
import { spiderCard, CARDS_IN_SPIDER, type ColumnCount, type SpiderState, type SuitCount } from './spider';
import { decodeTractor, encodeTractor } from './tractor';
import type { TriPeaksState } from './tripeaks';
import { decodeVeg, encodeVeg } from './veg';
import { decodeWordSearch, encodeWordSearch } from './wordsearch';
import type { YukonState } from './yukon';

interface EncodedKlondike {
  g: 'k';
  seed: number;
  d: DrawCount;
  s: number[];
  w: number[];
  f: number[][];
  t: number[][];
}

interface EncodedSpider {
  g: 's';
  seed: number;
  n: SuitCount;
  c: ColumnCount;
  s: number[];
  t: number[][];
  x: number[][];
}

/** FreeCell: cells, foundations, columns. */
interface EncodedFreeCell {
  g: 'f';
  seed: number;
  c: number[][];
  f: number[][];
  t: number[][];
}

/** Yukon: foundations, columns. */
interface EncodedYukon {
  g: 'y';
  seed: number;
  f: number[][];
  t: number[][];
}

/** Pyramid: stock, waste, the 28 positions, removed cards. */
interface EncodedPyramid {
  g: 'p';
  seed: number;
  s: number[];
  w: number[];
  t: number[][];
  x: number[];
}

/** TriPeaks and Golf: stock, waste, positions or columns. */
interface EncodedTriPeaks {
  g: 't';
  seed: number;
  s: number[];
  w: number[];
  t: number[][];
}

interface EncodedGolf {
  g: 'o';
  seed: number;
  s: number[];
  w: number[];
  t: number[][];
}

/** Maze: the 54 cells in order, each a card (id * 2 + 1) or -1 for an empty space. */
interface EncodedMaze {
  g: 'z';
  seed: number;
  c: number[];
}

/** Mahjong: the shape (saves from before there were two have none: wide), the 72 positions and the matched tiles. */
interface EncodedMahjong {
  g: 'm';
  seed: number;
  l?: 'w' | 't';
  t: number[][];
  x: number[];
}

/** Mole Hunt: the level, the field's rows and columns, the field (empty before the first dig), the marks and the square hit. */
interface EncodedMines {
  g: 'n';
  seed: number;
  v: MinesLevel;
  r: number;
  c: number;
  f: string;
  k: string;
  h: number;
}

/**
 * The games that save themselves (each module's encodeX / decodeX): Tile Paths 'h', Pairs 'r',
 * Sudoku 'u', Nonograms 'g', Peg Solitaire 'e', Word Search 'w', Hay Bales 'b', Tractor Jam 'j',
 * Sheepdog 'd', Four in a Row 'c', Reversi 'v', Dots and Boxes 'x', Nine Men's Morris 'l', Veg Patch 'q',
 * Backgammon 'i', Corn Maze 'a'. With every single letter taken, newer games have two: Noughts and Crosses 'nc',
 * Dominoes 'do'.
 */
interface EncodedOwn {
  g: 'h' | 'r' | 'u' | 'g' | 'e' | 'w' | 'b' | 'j' | 'd' | 'c' | 'v' | 'x' | 'l' | 'q' | 'i' | 'a' | 'nc' | 'do' | 'ji' | 'sp';
  seed: number;
  [key: string]: unknown;
}

export type EncodedState =
  | EncodedOwn
  | EncodedMines
  | EncodedMahjong
  | EncodedKlondike
  | EncodedSpider
  | EncodedFreeCell
  | EncodedYukon
  | EncodedPyramid
  | EncodedTriPeaks
  | EncodedGolf
  | EncodedMaze;

function packPile(pile: Pile): number[] {
  return pile.map((card) => card.id * 2 + (card.up ? 1 : 0));
}

function unpackPile(codes: unknown, make: (id: number, up: boolean) => Card): Card[] {
  if (!Array.isArray(codes)) {
    throw new Error('Saved pile is not a list');
  }
  return codes.map((code) => {
    if (typeof code !== 'number' || !Number.isInteger(code) || code < 0) {
      throw new Error('Saved card is not valid');
    }
    return make(Math.floor(code / 2), code % 2 === 1);
  });
}

function unpackPiles(list: unknown, count: number, make: (id: number, up: boolean) => Card): Card[][] {
  if (!Array.isArray(list) || list.length !== count) {
    throw new Error('Saved piles have the wrong shape');
  }
  return list.map((codes) => unpackPile(codes, make));
}

function packCell(cell: Card | null): number {
  if (cell === null) {
    return -1;
  }
  return cell.id * 2 + (cell.up ? 1 : 0);
}

/** Rebuilds a Maze layout: 54 cells, six of them empty, the other 48 the deck without its Kings. */
function decodeMaze(raw: Record<string, unknown>, seed: number): MazeState {
  if (!Array.isArray(raw.c) || raw.c.length !== CELLS) {
    throw new Error('Saved Maze has the wrong number of cells');
  }
  const cells: (Card | null)[] = [];
  const seen = new Set<number>();
  for (const code of raw.c) {
    if (code === -1) {
      cells.push(null);
    } else {
      if (typeof code !== 'number' || !Number.isInteger(code) || code < 0) {
        throw new Error('Saved Maze card is not valid');
      }
      const id = Math.floor(code / 2);
      if (id >= CARDS_IN_DECK || id % 13 === 12 || seen.has(id)) {
        throw new Error('Saved Maze has an unknown or repeated card');
      }
      seen.add(id);
      cells.push(standardCard(id, true));
    }
  }
  if (cells.filter((cell) => cell === null).length !== GAPS) {
    throw new Error('Saved Maze has the wrong number of spaces');
  }
  return { game: 'maze', seed, cells };
}

/** Throws unless every card id from 0 to total - 1 appears exactly once. */
function checkComplete(cards: Card[], total: number): void {
  if (cards.length !== total) {
    throw new Error('Saved game has the wrong number of cards');
  }
  const seen = new Set<number>();
  for (const card of cards) {
    if (card.id < 0 || card.id >= total || seen.has(card.id)) {
      throw new Error('Saved game has a lost or repeated card');
    }
    seen.add(card.id);
  }
}

export function encodeState(state: GameState): EncodedState {
  switch (state.game) {
    case 'klondike':
      return {
        g: 'k',
        seed: state.seed,
        d: state.drawCount,
        s: packPile(state.stock),
        w: packPile(state.waste),
        f: state.foundations.map(packPile),
        t: state.tableau.map(packPile),
      };
    case 'spider':
      return {
        g: 's',
        seed: state.seed,
        n: state.suits,
        c: state.columns,
        s: packPile(state.stock),
        t: state.tableau.map(packPile),
        x: state.done.map(packPile),
      };
    case 'freecell':
      return {
        g: 'f',
        seed: state.seed,
        c: state.cells.map(packPile),
        f: state.foundations.map(packPile),
        t: state.tableau.map(packPile),
      };
    case 'yukon':
      return { g: 'y', seed: state.seed, f: state.foundations.map(packPile), t: state.tableau.map(packPile) };
    case 'pyramid':
      return {
        g: 'p',
        seed: state.seed,
        s: packPile(state.stock),
        w: packPile(state.waste),
        t: state.tableau.map(packPile),
        x: packPile(state.done),
      };
    case 'tripeaks':
      return { g: 't', seed: state.seed, s: packPile(state.stock), w: packPile(state.waste), t: state.tableau.map(packPile) };
    case 'golf':
      return { g: 'o', seed: state.seed, s: packPile(state.stock), w: packPile(state.waste), t: state.tableau.map(packPile) };
    case 'maze':
      return { g: 'z', seed: state.seed, c: state.cells.map(packCell) };
    case 'mahjong': {
      let shape: 'w' | 't' = 'w';
      if (state.shape === 'tall') {
        shape = 't';
      }
      return { g: 'm', seed: state.seed, l: shape, t: state.tableau.map(packPile), x: packPile(state.done) };
    }
    case 'mines':
      return {
        g: 'n',
        seed: state.seed,
        v: state.level,
        r: state.rows,
        c: state.cols,
        f: state.field,
        k: state.marks,
        h: state.hit,
      };
    case 'paths':
      return { ...encodePaths(state), g: 'h', seed: state.seed };
    case 'pairs':
      return { ...encodePairs(state), g: 'r', seed: state.seed };
    case 'sudoku':
      return { ...encodeSudoku(state), g: 'u', seed: state.seed };
    case 'nonogram':
      return { ...encodeNonogram(state), g: 'g', seed: state.seed };
    case 'peg':
      return { ...encodePeg(state), g: 'e', seed: state.seed };
    case 'wordsearch':
      return { ...encodeWordSearch(state), g: 'w', seed: state.seed };
    case 'bales':
      return { ...encodeBales(state), g: 'b', seed: state.seed };
    case 'tractor':
      return { ...encodeTractor(state), g: 'j', seed: state.seed };
    case 'sheepdog':
      return { ...encodeSheepdog(state), g: 'd', seed: state.seed };
    case 'fourrow':
      return { ...encodeFourRow(state), g: 'c', seed: state.seed };
    case 'reversi':
      return { ...encodeReversi(state), g: 'v', seed: state.seed };
    case 'dots':
      return { ...encodeDots(state), g: 'x', seed: state.seed };
    case 'morris':
      return { ...encodeMorris(state), g: 'l', seed: state.seed };
    case 'veg':
      return { ...encodeVeg(state), g: 'q', seed: state.seed };
    case 'backgammon':
      return { ...encodeBackgammon(state), g: 'i', seed: state.seed };
    case 'noughts':
      return { ...encodeNoughts(state), g: 'nc', seed: state.seed };
    case 'dominoes':
      return { ...encodeDominoes(state), g: 'do', seed: state.seed };
    case 'corn':
      return { ...encodeCorn(state), g: 'a', seed: state.seed };
    case 'jigsaw':
      return { ...encodeJigsaw(state), g: 'ji', seed: state.seed };
    case 'spot':
      return { ...encodeSpot(state), g: 'sp', seed: state.seed };
  }
}

/** Rebuilds a Mole Hunt field from its save, checking that every part of it fits together. */
function decodeMines(raw: Record<string, unknown>, seed: number): MinesState {
  const level = raw.v;
  if (level !== 'easy' && level !== 'medium' && level !== 'hard') {
    throw new Error('Saved Mole Hunt game has an unknown level');
  }
  const size = LEVEL_SIZE[level];
  const rows = raw.r;
  const cols = raw.c;
  const sideways = rows === size.short && cols === size.long;
  const upright = rows === size.long && cols === size.short;
  if (!sideways && !upright) {
    throw new Error('Saved Mole Hunt field is the wrong size');
  }
  const state: MinesState = {
    game: 'mines',
    seed,
    level,
    rows: rows as number,
    cols: cols as number,
    field: String(raw.f ?? ''),
    marks: String(raw.k ?? ''),
    hit: Number(raw.h ?? -1),
  };
  const count = state.rows * state.cols;

  if (state.marks.length !== count || [...state.marks].some((m) => m !== COVERED && m !== FLAGGED && m !== DUG)) {
    throw new Error('Saved Mole Hunt marks are not valid');
  }
  if (state.field === '') {
    if (state.marks.includes(DUG) || state.hit !== -1) {
      throw new Error('Saved Mole Hunt game was dug before its moles were hidden');
    }
    return state;
  }

  // The numbers must be the ones the moles give, and there must be the right number of moles.
  const moles = new Set<number>();
  for (let cell = 0; cell < state.field.length; cell++) {
    if (state.field[cell] === MOLE) {
      moles.add(cell);
    }
  }
  if (state.field.length !== count || moles.size !== size.moles || fieldFor(state, moles) !== state.field) {
    throw new Error('Saved Mole Hunt field is not valid');
  }
  // Only the losing square can be a dug mole.
  for (const cell of moles) {
    if (state.marks[cell] === DUG && cell !== state.hit) {
      throw new Error('Saved Mole Hunt game has a dug mole');
    }
  }
  if (state.hit !== -1 && (!Number.isInteger(state.hit) || !moles.has(state.hit) || state.marks[state.hit] !== DUG)) {
    throw new Error('Saved Mole Hunt hit square is not valid');
  }
  return state;
}

/** Positions in Pyramid and TriPeaks hold at most one card. */
function checkSingles(piles: readonly Pile[]): void {
  if (piles.some((pile) => pile.length > 1)) {
    throw new Error('Saved position holds more than one card');
  }
}

/** Rebuilds a game from its saved form. Throws if the save is damaged in any way. */
export function decodeState(data: unknown): GameState {
  if (typeof data !== 'object' || data === null) {
    throw new Error('Saved game is missing');
  }
  const raw = data as Record<string, unknown>;
  const seed = Number(raw.seed) >>> 0;

  if (raw.g === 'k') {
    const drawCount: DrawCount = raw.d === 3 ? 3 : 1;
    const make = (id: number, up: boolean) => klondikeCard(id, up);
    const state: KlondikeState = {
      game: 'klondike',
      seed,
      drawCount,
      stock: unpackPile(raw.s, make),
      waste: unpackPile(raw.w, make),
      foundations: unpackPiles(raw.f, 4, make),
      tableau: unpackPiles(raw.t, 7, make),
    };
    checkComplete([state.stock, state.waste, ...state.foundations, ...state.tableau].flat(), 52);
    return state;
  }

  if (raw.g === 's') {
    let suits: SuitCount = 1;
    if (raw.n === 2 || raw.n === 4) {
      suits = raw.n;
    }
    let columns: ColumnCount = 8;
    if (raw.c === 10) {
      columns = 10;
    }
    const make = (id: number, up: boolean) => spiderCard(id, suits, up);
    if (!Array.isArray(raw.x) || raw.x.length > 8) {
      throw new Error('Saved completed runs are not valid');
    }
    const state: SpiderState = {
      game: 'spider',
      seed,
      suits,
      columns,
      stock: unpackPile(raw.s, make),
      tableau: unpackPiles(raw.t, columns, make),
      done: unpackPiles(raw.x, raw.x.length, make),
    };
    checkComplete([state.stock, ...state.tableau, ...state.done].flat(), CARDS_IN_SPIDER);
    return state;
  }

  const make = (id: number, up: boolean) => standardCard(id, up);

  if (raw.g === 'f') {
    const state: FreeCellState = {
      game: 'freecell',
      seed,
      cells: unpackPiles(raw.c, 4, make),
      foundations: unpackPiles(raw.f, 4, make),
      tableau: unpackPiles(raw.t, 8, make),
    };
    checkSingles(state.cells);
    checkComplete([...state.cells, ...state.foundations, ...state.tableau].flat(), CARDS_IN_DECK);
    return state;
  }

  if (raw.g === 'y') {
    const state: YukonState = {
      game: 'yukon',
      seed,
      foundations: unpackPiles(raw.f, 4, make),
      tableau: unpackPiles(raw.t, 7, make),
    };
    checkComplete([...state.foundations, ...state.tableau].flat(), CARDS_IN_DECK);
    return state;
  }

  if (raw.g === 'p') {
    const state: PyramidState = {
      game: 'pyramid',
      seed,
      stock: unpackPile(raw.s, make),
      waste: unpackPile(raw.w, make),
      tableau: unpackPiles(raw.t, 28, make),
      done: unpackPile(raw.x, make),
    };
    checkSingles(state.tableau);
    checkComplete([state.stock, state.waste, state.done, ...state.tableau].flat(), CARDS_IN_DECK);
    return state;
  }

  if (raw.g === 't') {
    const state: TriPeaksState = {
      game: 'tripeaks',
      seed,
      stock: unpackPile(raw.s, make),
      waste: unpackPile(raw.w, make),
      tableau: unpackPiles(raw.t, 28, make),
    };
    checkSingles(state.tableau);
    checkComplete([state.stock, state.waste, ...state.tableau].flat(), CARDS_IN_DECK);
    return state;
  }

  if (raw.g === 'o') {
    const state: GolfState = {
      game: 'golf',
      seed,
      stock: unpackPile(raw.s, make),
      waste: unpackPile(raw.w, make),
      tableau: unpackPiles(raw.t, 7, make),
    };
    checkComplete([state.stock, state.waste, ...state.tableau].flat(), CARDS_IN_DECK);
    return state;
  }

  if (raw.g === 'z') {
    return decodeMaze(raw, seed);
  }

  if (raw.g === 'm') {
    // Tiles are always face up.
    const makeTile = (id: number) => tileCard(id);
    let shape: MahjongShape = 'wide';
    if (raw.l === 't') {
      shape = 'tall';
    } else if (raw.l !== undefined && raw.l !== 'w') {
      throw new Error('Saved Mahjong game has an unknown shape');
    }
    const state: MahjongState = {
      game: 'mahjong',
      seed,
      shape,
      tableau: unpackPiles(raw.t, TILES, makeTile),
      done: unpackPile(raw.x, makeTile),
    };
    checkSingles(state.tableau);
    checkComplete([state.done, ...state.tableau].flat(), TILES);
    return state;
  }

  if (raw.g === 'n') {
    return decodeMines(raw, seed);
  }
  if (raw.g === 'h') {
    return decodePaths(raw, seed);
  }
  if (raw.g === 'r') {
    return decodePairs(raw, seed);
  }
  if (raw.g === 'u') {
    return decodeSudoku(raw, seed);
  }
  if (raw.g === 'g') {
    return decodeNonogram(raw, seed);
  }
  if (raw.g === 'e') {
    return decodePeg(raw, seed);
  }
  if (raw.g === 'w') {
    return decodeWordSearch(raw, seed);
  }
  if (raw.g === 'b') {
    return decodeBales(raw, seed);
  }
  if (raw.g === 'j') {
    return decodeTractor(raw, seed);
  }
  if (raw.g === 'd') {
    return decodeSheepdog(raw, seed);
  }
  if (raw.g === 'c') {
    return decodeFourRow(raw, seed);
  }
  if (raw.g === 'v') {
    return decodeReversi(raw, seed);
  }
  if (raw.g === 'x') {
    return decodeDots(raw, seed);
  }
  if (raw.g === 'l') {
    return decodeMorris(raw, seed);
  }
  if (raw.g === 'q') {
    return decodeVeg(raw, seed);
  }
  if (raw.g === 'i') {
    return decodeBackgammon(raw, seed);
  }
  if (raw.g === 'nc') {
    return decodeNoughts(raw, seed);
  }
  if (raw.g === 'do') {
    return decodeDominoes(raw, seed);
  }
  if (raw.g === 'a') {
    return decodeCorn(raw, seed);
  }
  if (raw.g === 'ji') {
    return decodeJigsaw(raw, seed);
  }
  if (raw.g === 'sp') {
    return decodeSpot(raw, seed);
  }

  throw new Error('Saved game is of an unknown kind');
}
