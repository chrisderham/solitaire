// A small picture for each game, for the game picker. Drawn as SVG so they stay sharp at any size;
// the farm pictures on the tile games come from the tile symbols already in the page (tiles.ts).

import { groupOf, type GameGroup, type GameId } from '../core/game';
import { backgammonArt } from './icons/backgammon';
import { dominoesArt } from './icons/dominoes';
import { dotsArt } from './icons/dots';
import { fourRowArt } from './icons/fourrow';
import { morrisArt } from './icons/morris';
import { noughtsArt } from './icons/noughts';
import { reversiArt } from './icons/reversi';
import { sheepdogArt } from './icons/sheepdog';
import { tractorArt } from './icons/tractor';
import { vegArt } from './icons/veg';
import { cornArt } from './icons/corn';
import { jigsawArt } from './icons/jigsaw';
import { spotArt } from './icons/spot';

const INK = '#1d2a20';
const PAPER = '#fffdf6';

/** One colour per kind of game, so they are easy to tell apart. */
const GROUP_COLOURS: Record<GameGroup, string> = {
  cards: '#2e7d4f',
  tiles: '#b5652e',
  puzzles: '#3a74a8',
  board: '#7b5aa6',
};

type Suit = 'heart' | 'spade' | 'diamond';

const SUIT_PATHS: Record<Suit, string> = {
  heart: 'M5 9.2C2.2 7 .6 5.4.6 3.5.6 2 1.8.8 3.2.8c.8 0 1.4.4 1.8 1 .4-.6 1-1 1.8-1C8.2.8 9.4 2 9.4 3.5c0 1.9-1.6 3.5-4.4 5.7z',
  spade: 'M5 .6C3 2.8.7 4.4.7 6.3c0 1.3 1 2.2 2.2 2.2.6 0 1.1-.2 1.5-.6L3.8 9.6h2.4l-.6-1.7c.4.4.9.6 1.5.6 1.2 0 2.2-.9 2.2-2.2C9.3 4.4 7 2.8 5 .6z',
  diamond: 'M5 .5 8.8 5 5 9.5 1.2 5z',
};

function suit(kind: Suit, cx: number, cy: number, size: number): string {
  const colour = kind === 'spade' ? INK : '#c4001d';
  const scale = size / 10;
  return `<path d="${SUIT_PATHS[kind]}" fill="${colour}" transform="translate(${cx - size / 2} ${cy - size / 2}) scale(${scale})"/>`;
}

function turn(rotate: number, x: number, y: number, w: number, h: number): string {
  if (!rotate) {
    return '';
  }
  return ` transform="rotate(${rotate} ${x + w / 2} ${y + h / 2})"`;
}

/** A face-up card, with a suit in the middle (or `inner`, drawn on top). */
function card(x: number, y: number, w: number, h: number, mark: Suit | null, rotate = 0, inner = ''): string {
  let face = '';
  if (mark) {
    face = suit(mark, x + w / 2, y + h / 2, Math.min(w, h) * 0.5);
  }
  return `<g${turn(rotate, x, y, w, h)}><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="2.5" fill="${PAPER}" stroke="${INK}" stroke-width="1.2"/>${face}${inner}</g>`;
}

/** A face-down card, with a red back. */
function back(x: number, y: number, w: number, h: number, rotate = 0): string {
  return `<g${turn(rotate, x, y, w, h)}><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="2.5" fill="#b03a2e" stroke="${PAPER}" stroke-width="1.4"/><rect x="${x + 2.5}" y="${y + 2.5}" width="${w - 5}" height="${h - 5}" rx="1.5" fill="none" stroke="#f3c1b5" stroke-width="0.9"/></g>`;
}

/** A tile like the Mahjong tiles: ivory with a raised edge and a farm picture. */
function tile(x: number, y: number, w: number, h: number, kind: number): string {
  return `<rect x="${x + 2}" y="${y + 2.5}" width="${w}" height="${h}" rx="3.5" fill="#a68b5b"/><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="3.5" fill="#fbf6e6" stroke="#8a7650" stroke-width="1"/><use href="#tile-${kind}" x="${x + w * 0.1}" y="${y + h * 0.12}" width="${w * 0.8}" height="${h * 0.76}"/>`;
}

const SPIDER = `<g stroke="${INK}" stroke-width="1.8" fill="none" stroke-linecap="round" stroke-linejoin="round">
<path d="M29.5 26 23 21 21.5 15.5M29.5 28 22.5 25.5 19.5 22.5M29.5 31 22.5 33 19.5 36.5M29.5 33 24 38.5 22.5 43"/>
<path d="M34.5 26 41 21 42.5 15.5M34.5 28 41.5 25.5 44.5 22.5M34.5 31 41.5 33 44.5 36.5M34.5 33 40 38.5 41.5 43"/></g>
<ellipse cx="32" cy="31.5" rx="4.6" ry="5.6" fill="${INK}"/><circle cx="32" cy="24.5" r="3.1" fill="${INK}"/>`;

const MOLE =
  `<path d="M1.5 23c1.5-5 5.5-7.5 10.5-7.5S21 18 22.5 23z" fill="#8d6e63"/><ellipse cx="12" cy="13" rx="7.5" ry="7" fill="#5d4a3c"/>` +
  `<ellipse cx="12" cy="16.2" rx="4" ry="3" fill="#a1887f"/><ellipse cx="12" cy="14.6" rx="1.9" ry="1.4" fill="#f48fb1"/>` +
  `<circle cx="9" cy="11" r="1.1" fill="#111"/><circle cx="15" cy="11" r="1.1" fill="#111"/>` +
  `<ellipse cx="6" cy="19.2" rx="2.4" ry="1.6" fill="#f8bbd0"/><ellipse cx="18" cy="19.2" rx="2.4" ry="1.6" fill="#f8bbd0"/>`;

function sudokuArt(): string {
  const digits: [number, number, string, string][] = [
    [16, 16, '5', INK],
    [48, 16, '3', INK],
    [32, 32, '7', INK],
    [16, 48, '9', INK],
    [32, 48, '1', '#2f6fb0'],
  ];
  const text = digits
    .map(([x, y, d, colour]) => `<text x="${x}" y="${y + 4.5}" fill="${colour}" font-size="13" font-weight="800" text-anchor="middle" font-family="system-ui, sans-serif">${d}</text>`)
    .join('');
  return (
    `<rect x="8" y="8" width="48" height="48" rx="3" fill="${PAPER}"/>` +
    `<path d="M24 8v48M40 8v48M8 24h48M8 40h48" stroke="#9aa5a0" stroke-width="1.2"/>` +
    `<rect x="32" y="32" width="0" height="0"/><rect x="8" y="8" width="48" height="48" rx="3" fill="none" stroke="${INK}" stroke-width="2.6"/>` +
    text
  );
}

function nonogramArt(): string {
  const picture = ['.#.#.', '#####', '#####', '.###.', '..#..'];
  const size = 7.4;
  const left = 22;
  const top = 22;
  let cells = '';
  picture.forEach((row, r) => {
    [...row].forEach((mark, c) => {
      if (mark === '#') {
        cells += `<rect x="${left + c * size}" y="${top + r * size}" width="${size}" height="${size}" fill="#c0392b"/>`;
      }
    });
  });
  let lines = '';
  for (let i = 0; i <= 5; i++) {
    const at = left + i * size;
    lines += `M${at} ${top}v${5 * size}M${left} ${at}h${5 * size}`;
  }
  const clue = (x: number, y: number, text: string) =>
    `<text x="${x}" y="${y}" fill="${PAPER}" font-size="7" font-weight="700" text-anchor="middle" font-family="system-ui, sans-serif">${text}</text>`;
  const columnClues = ['2', '4', '4', '4', '2'].map((text, c) => clue(left + c * size + size / 2, 18, text)).join('');
  const rowClues = ['1 1', '5', '5', '3', '1'].map((text, r) => clue(12, top + r * size + size / 2 + 2.5, text)).join('');
  return (
    `<rect x="${left}" y="${top}" width="${5 * size}" height="${5 * size}" fill="${PAPER}"/>` +
    cells +
    `<path d="${lines}" stroke="#7d8a84" stroke-width="0.7" fill="none"/>` +
    columnClues +
    rowClues
  );
}

function pegArt(): string {
  const board =
    'M22 4H42Q44 4 44 6V20H58Q60 20 60 22V42Q60 44 58 44H44V58Q44 60 42 60H22Q20 60 20 58V44H6Q4 44 4 42V22Q4 20 6 20H20V6Q20 4 22 4Z';
  let holes = '';
  for (let r = 0; r < 7; r++) {
    for (let c = 0; c < 7; c++) {
      const inside = (r >= 2 && r <= 4) || (c >= 2 && c <= 4);
      if (!inside) {
        continue;
      }
      const x = 8 + c * 8;
      const y = 8 + r * 8;
      if (r === 3 && c === 3) {
        holes += `<circle cx="${x}" cy="${y}" r="2.4" fill="#5a3a1c"/>`;
      } else {
        holes += `<circle cx="${x}" cy="${y}" r="3" fill="#d23b2b"/><circle cx="${x - 0.9}" cy="${y - 0.9}" r="0.9" fill="#ffd9d2"/>`;
      }
    }
  }
  return `<path d="${board}" fill="#c98d4b" stroke="#8a5a2b" stroke-width="1.2"/>${holes}`;
}

/** A square of letters with two words found: HEN across, and LAMB along the bottom. */
function wordSearchArt(): string {
  const rows = ['COWS', 'HENA', 'PIGT', 'LAMB'];
  let letters = '';
  rows.forEach((row, r) => {
    [...row].forEach((letter, c) => {
      letters += `<text x="${17 + c * 10}" y="${20.5 + r * 10}">${letter}</text>`;
    });
  });
  return (
    `<rect x="9" y="9" width="46" height="46" rx="5" fill="${PAPER}"/>` +
    '<path d="M17 27H37" stroke="#f2c14e" stroke-width="8" stroke-linecap="round"/>' +
    '<path d="M17 47H47" stroke="#9ccc65" stroke-width="8" stroke-linecap="round"/>' +
    `<g font-family="system-ui, sans-serif" font-size="9.5" font-weight="800" fill="${INK}" text-anchor="middle">${letters}</g>`
  );
}

/** One square bale: its colour and two bands of twine. */
function bale(x: number, y: number, colour: string): string {
  return (
    `<rect x="${x}" y="${y}" width="9.4" height="9.4" rx="1.6" fill="${colour}"/>` +
    `<path d="M${x + 2.8} ${y}v9.4M${x + 6.6} ${y}v9.4" stroke="#5a3a1c" stroke-opacity="0.6" stroke-width="1"/>`
  );
}

/** A loft with two rows of bales and a shape coming down into the gap. */
function balesArt(): string {
  const gold = '#dcb04a';
  const red = '#b8412f';
  const green = '#7ea54d';
  const blue = '#5b84b1';
  let out = `<rect x="6" y="6" width="52" height="52" rx="4" fill="#3e2a1a"/>`;
  [7, 17, 27, 47].forEach((x, i) => {
    out += bale(x, 47, [gold, red, green, gold][i]);
  });
  [7, 17, 47].forEach((x, i) => {
    out += bale(x, 37, [blue, blue, red][i]);
  });
  // The falling shape: the big corner, three across and three down, about to fill the gap.
  out += bale(17, 17, green) + bale(27, 17, green) + bale(37, 17, green) + bale(37, 27, green) + bale(37, 37, green);
  return out;
}

const ART: Record<GameId, () => string> = {
  klondike: () =>
    card(5, 12, 17, 23, 'spade') +
    back(23.5, 12, 17, 23) +
    card(23.5, 19, 17, 23, 'heart') +
    back(42, 12, 17, 23) +
    back(42, 19, 17, 23) +
    card(42, 26, 17, 23, 'spade'),
  spider: () => card(17, 7, 30, 44, null, -6, SPIDER),
  freecell: () =>
    [5, 19.5, 34, 48.5]
      .map((x) => `<rect x="${x}" y="6" width="11" height="15" rx="2" fill="none" stroke="${PAPER}" stroke-width="1.2" stroke-dasharray="2.5 2"/>`)
      .join('') +
    card(5, 6, 11, 15, 'heart') +
    card(20, 25, 24, 22, null, 0, suit('spade', 25, 29.5, 5)) +
    card(20, 31, 24, 22, null, 0, suit('diamond', 25, 35.5, 5)) +
    card(20, 37, 24, 22, 'spade'),
  yukon: () =>
    `<path d="M1 54 20 20 30 35 41 15 63 54Z" fill="#cfe3d4"/><path d="M20 20 15.6 28 19.4 26.5 22 29 24.6 27.2ZM41 15 36.3 23.6 40 22 42.8 24.6 45.8 22.6Z" fill="#fff"/>` +
    card(22, 26, 20, 18, null, 0, suit('heart', 27, 30.5, 5)) +
    card(22, 32, 20, 18, null, 0, suit('spade', 27, 36.5, 5)) +
    card(22, 38, 20, 22, 'diamond'),
  pyramid: () => {
    const rows: [number, number[]][] = [
      [5, [25]],
      [17, [17.5, 32.5]],
      [29, [10, 25, 40]],
      [41, [2.5, 17.5, 32.5, 47.5]],
    ];
    const marks: Suit[] = ['heart', 'spade', 'diamond'];
    let out = '';
    let n = 0;
    for (const [y, xs] of rows) {
      for (const x of xs) {
        out += card(x, y, 14, 19, marks[n % 3]);
        n += 1;
      }
    }
    return out;
  },
  tripeaks: () =>
    [7.5, 26.5, 45.5].map((x) => back(x, 10, 11, 15)).join('') +
    [2, 13, 21, 32, 40, 51].map((x, i) => card(x, 21, 11, 15, i % 2 === 0 ? 'heart' : 'spade')).join('') +
    back(14, 42, 13, 18) +
    card(29, 42, 13, 18, 'diamond'),
  golf: () =>
    `<ellipse cx="41" cy="49" rx="20" ry="7" fill="#5fae5a"/><ellipse cx="41" cy="49" rx="4" ry="1.8" fill="${INK}"/>` +
    `<path d="M41 49V9" stroke="${PAPER}" stroke-width="2.2" stroke-linecap="round"/><path d="M42 9.5 56 14.5 42 19.5Z" fill="#d84a3a"/>` +
    card(5, 27, 16, 22, 'heart', -10) +
    card(13, 31, 16, 22, 'spade', 6),
  maze: () => {
    const marks: Suit[] = ['heart', 'spade', 'diamond'];
    const gaps = [2, 6];
    let out = '';
    for (let i = 0; i < 9; i++) {
      const x = 7.5 + (i % 3) * 18;
      const y = 5.5 + Math.floor(i / 3) * 19;
      if (gaps.includes(i)) {
        out += `<rect x="${x}" y="${y}" width="13" height="15" rx="2" fill="none" stroke="${PAPER}" stroke-opacity="0.7" stroke-width="1.2" stroke-dasharray="2.5 2"/>`;
      } else {
        out += card(x, y, 13, 15, marks[i % 3]);
      }
    }
    return out;
  },
  mahjong: () => tile(10, 6, 30, 38, 1) + tile(22, 18, 30, 38, 0),
  paths: () =>
    tile(4, 6, 21, 27, 3) +
    tile(38, 31, 21, 27, 3) +
    `<path d="M25 19.5H32V44.5H38" fill="none" stroke="${INK}" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>` +
    `<path d="M25 19.5H32V44.5H38" fill="none" stroke="#ffd23f" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/>`,
  pairs: () =>
    back(8, 12, 24, 32, -9) + card(31, 14, 24, 32, null, 8, `<use href="#tile-9" x="33" y="20" width="20" height="20"/>`),
  sudoku: sudokuArt,
  nonogram: nonogramArt,
  mines: () =>
    `<g transform="translate(6 6) scale(2.15)">${MOLE}</g>` +
    `<path d="M51 7V24" stroke="${PAPER}" stroke-width="2" stroke-linecap="round"/><path d="M52 7.5 60 11 52 14.5Z" fill="#d84a3a"/>`,
  peg: pegArt,
  wordsearch: wordSearchArt,
  bales: balesArt,
  tractor: tractorArt,
  veg: vegArt,
  sheepdog: sheepdogArt,
  corn: cornArt,
  jigsaw: jigsawArt,
  spot: spotArt,
  fourrow: fourRowArt,
  reversi: reversiArt,
  dots: dotsArt,
  morris: morrisArt,
  backgammon: backgammonArt,
  noughts: noughtsArt,
  dominoes: dominoesArt,
};

/** The picker's tabs: the games played lately, then the kinds of game. */
export type PickerTab = 'recent' | GameGroup;

/** Line drawings for the tabs, on a 24 x 24 grid. */
const TAB_ART: Record<PickerTab, string> = {
  recent: '<circle cx="12" cy="12" r="9"/><path d="M12 6.8V12l3.6 2.4"/>',
  cards: '<rect x="3.2" y="5.6" width="10.5" height="14.6" rx="2" transform="rotate(-9 8.4 13)"/><path d="M13 4.4l5.6.9a2 2 0 0 1 1.7 2.3l-1.6 10a2 2 0 0 1-2 1.7"/>',
  tiles: '<rect x="3.5" y="3.5" width="7.4" height="7.4" rx="1.6"/><rect x="13.1" y="3.5" width="7.4" height="7.4" rx="1.6"/><rect x="3.5" y="13.1" width="7.4" height="7.4" rx="1.6"/><rect x="13.1" y="13.1" width="7.4" height="7.4" rx="1.6"/>',
  puzzles:
    '<path d="M4 8.2h4.3c-1-3 .2-4.7 2-4.7s3 1.7 2 4.7H16.5v4.2c3-1 4.7.2 4.7 2s-1.7 3-4.7 2v4.2H4z"/>',
  board: '<rect x="3.5" y="3.5" width="17" height="17" rx="2"/><path d="M12 3.5v17M3.5 12h17"/><circle cx="7.7" cy="7.7" r="1.7" fill="currentColor"/><circle cx="16.3" cy="16.3" r="1.7" fill="currentColor"/>',
};

export function pickerTabIcon(tab: PickerTab): string {
  return `<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${TAB_ART[tab]}</svg>`;
}

/** The game's picture: a rounded square in its kind's colour. */
export function gameIcon(id: GameId): string {
  const colour = GROUP_COLOURS[groupOf(id)];
  return `<svg class="game-icon" viewBox="0 0 64 64" aria-hidden="true"><rect width="64" height="64" rx="14" fill="${colour}"/>${ART[id]()}</svg>`;
}
