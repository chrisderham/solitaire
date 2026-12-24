// The drawings for the six farm scenes (src/core/scenes.ts): a backdrop for each, and every thing that
// stands in one, drawn to fill its own box from KINDS with its foot at the bottom. Things that can face
// two ways face left here.
//
// The backdrops are kept busy on purpose (clouds, hedges, furrows, tufts of grass): the Jigsaw cuts these
// pictures up, and a piece of plain sky could go anywhere.

import { KINDS, SCENES, SCENE_H, SCENE_W, type Kind, type SceneId, type SceneItem } from '../core/scenes';

const INK = '#2b2b2b';
const WOOD = '#8a5a2b';
const DARK_WOOD = '#6b4220';

// ---- Pens -----------------------------------------------------------------------------------

function c(cx: number, cy: number, r: number, fill: string, more = ''): string {
  return `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${fill}"${more}/>`;
}

function e(cx: number, cy: number, rx: number, ry: number, fill: string, turn = 0): string {
  let turned = '';
  if (turn !== 0) {
    turned = ` transform="rotate(${turn} ${cx} ${cy})"`;
  }
  return `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="${fill}"${turned}/>`;
}

function r(x: number, y: number, w: number, h: number, fill: string, round = 0): string {
  return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${round}" fill="${fill}"/>`;
}

function p(d: string, fill: string): string {
  return `<path d="${d}" fill="${fill}"/>`;
}

function l(d: string, stroke: string, width: number): string {
  return `<path d="${d}" fill="none" stroke="${stroke}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"/>`;
}

function around(count: number, make: (angle: number) => string): string {
  return Array.from({ length: count }, (_, i) => make((360 / count) * i)).join('');
}

/** One flower head: petals round a middle. */
function flower(x: number, y: number, size: number, petal: string, middle: string): string {
  const petals = around(6, (a) => `<ellipse cx="${x}" cy="${y - size * 0.62}" rx="${size * 0.3}" ry="${size * 0.42}" transform="rotate(${a} ${x} ${y})"/>`);
  return `<g fill="${petal}">${petals}</g>${c(x, y, size * 0.34, middle)}`;
}

function woolly(puffs: readonly (readonly [number, number, number])[], fill: string, edge: string): string {
  const circles = puffs.map(([x, y, size]) => `<circle cx="${x}" cy="${y}" r="${size}"/>`).join('');
  return `<g fill="${fill}" stroke="${edge}" stroke-width="2">${circles}</g><g fill="${fill}">${circles}</g>`;
}

// ---- Things -----------------------------------------------------------------------------------

function barn(snow: boolean): string {
  let roof = l('M4 46 16 22 48 4 80 22 92 46', '#fff', 5);
  if (snow) {
    roof = p('M0 48 13 19 48 0 83 19 96 48 87 49 77 27 48 11 19 27 9 49z', '#f7fbff') + l('M9 49 19 27 48 11 77 27 87 49', '#c9dcea', 2);
  }
  return (
    p('M9 92V45L19 24 48 7 77 24 87 45V92Z', '#c0261f') +
    l('M20 50V91M32 32V46M64 32V46M76 50V91', '#a01c17', 1.5) +
    roof +
    r(38, 22, 20, 20, '#fff') +
    r(41, 25, 14, 14, '#4a0d16') +
    r(41, 33, 14, 6, '#f2c14e') +
    r(28, 52, 40, 40, '#fff') +
    r(31, 55, 15.5, 37, '#96170f') +
    r(49.5, 55, 15.5, 37, '#96170f') +
    l('M32 56 46 91M46 56 32 91M50.5 56 64 91M64 56 50.5 91', '#fff', 2.4)
  );
}

function cottage(snow: boolean): string {
  let roof =
    p('M0 56 20 14H100L120 56Z', '#a5562f') +
    l('M8 46H112M13 36H107M18 26H102', '#8a4423', 2) +
    l('M30 16 24 26M52 16V26M74 16 76 26M94 16 98 26M20 28 14 36M42 28 39 36M64 28 65 36M86 28 90 36M30 38 26 46M54 38 53 46M78 38 80 46M102 38 106 46', '#8a4423', 1.5);
  let glass = '#bfe4f5';
  if (snow) {
    roof =
      p('M0 56 20 14H100L120 56Z', '#f7fbff') +
      p('M0 56 3 50 117 50 120 56C114 62 108 56 102 57S90 63 84 57 70 62 62 57 48 63 40 57 26 62 18 57 6 62 0 56z', '#d5e6f2');
    glass = '#ffd766';
  }
  const pane = (x: number) =>
    r(x - 2, 64, 24, 22, '#fff', 1) + r(x, 66, 20, 18, glass) + l(`M${x + 10} 66v18M${x} 75h20`, '#fff', 2) + r(x - 3, 86, 26, 5, DARK_WOOD, 1);
  const boxes = (x: number) =>
    [0, 7, 14, 21].map((dx, i) => c(x - 1 + dx, 85, 2.8, ['#e5432e', '#ffd23f', '#e5432e', '#f59ac0'][i])).join('');
  let trim = pane(18) + pane(82);
  if (snow) {
    trim += l('M16 86h24M80 86h24', '#fff', 3);
  } else {
    trim += boxes(19) + boxes(83);
  }
  return (
    r(9, 50, 102, 54, '#f6ead0') +
    p('M9 104V96H111V104Z', '#c9b48c') +
    roof +
    trim +
    p('M50 104V74a10 10 0 0 1 20 0V104Z', '#2f6f8f') +
    c(66, 88, 1.6, '#ffd23f') +
    r(55, 74, 10, 10, glass, 2)
  );
}

function tree(apples: boolean, w: number, h: number): string {
  const x = w / 2;
  let fruit = '';
  if (apples) {
    fruit = [
      [-17, 30],
      [-8, 16],
      [8, 12],
      [18, 26],
      [2, 30],
      [-10, 44],
      [13, 43],
      [-22, 40],
      [23, 38],
    ]
      .map(([dx, y]) => c(x + dx, y, 3.4, '#d9342b') + c(x + dx - 1, y - 1, 1, '#ffb3a8'))
      .join('');
  }
  let dark = '#2f7f33';
  let light = '#45a049';
  if (apples) {
    dark = '#4d8a2a';
    light = '#6cae3c';
  }
  return (
    p(`M${x - 5} ${h}V${h - 28}h10V${h}q4-1 6 0H${x - 11}q3-1 6 0z`, WOOD) +
    l(`M${x} ${h - 22}l-9-9M${x + 1} ${h - 26}l9-8`, WOOD, 3.5) +
    c(x - 15, 36, 14, dark) +
    c(x + 15, 36, 14, dark) +
    c(x, 46, 12, dark) +
    c(x - 8, 24, 14, light) +
    c(x + 9, 22, 14, light) +
    c(x, 14, 13.5, light) +
    c(x + 2, 36, 12, light) +
    l(`M${x - 14} 22q4-6 9-6M${x + 4} 12q5-2 8 2M${x - 4} 36q4-3 8 0M${x + 12} 30q4-1 6 3`, '#ffffff66', 2) +
    fruit
  );
}

/** An ear of wheat on its stalk, leaning. */
function ear(x: number, lean: number): string {
  const grains = [4, 8, 12, 16]
    .map((y) => e(-2.2, y, 2, 3.4, '#c98a1c', -28) + e(2.2, y, 2, 3.4, '#a86f14', 28))
    .join('');
  return `<g transform="translate(${x} 0) rotate(${lean} 0 34)">${l('M0 34V6', '#8f5f14', 1.8)}${grains}${e(0, 2.6, 1.8, 2.6, '#c98a1c')}</g>`;
}

const COW =
  l('M64 16q4 8 0 17', INK, 2) +
  c(64, 34, 2.4, INK) +
  l('M23 34V46M31 35V46M51 35V46M58 33V46', '#e9e4da', 5) +
  l('M23 46.5h1M31 46.5h1M51 46.5h1M58 46.5h1', INK, 3.5) +
  r(17, 11, 48, 26, '#fff', 11) +
  p('M27 11h13q5 8-2 13-9 4-13-3-2-6 2-10zM50 13q12-2 14 7 1 12-7 12-9-1-9-9 0-7 2-10z', INK) +
  e(44, 37, 6, 3.6, '#f3a9b6') +
  p('M4 9Q4 3 12 3t11 6l2 12q-2 5-6 6H9q-6-2-6-7z', '#fff') +
  p('M13 3q9 0 10 7-2 6-8 4-4-4-2-11z', INK) +
  e(9, 23, 7.5, 5.2, '#f3a9b6') +
  c(6.5, 23, 1.2, '#8a4a4a') +
  c(11, 23, 1.2, '#8a4a4a') +
  c(8, 12, 1.6, INK) +
  l('M7 4 5 .8M19 4 21 .8', '#d8c08a', 2.4) +
  e(25, 7, 5, 2.6, INK, 20);

const HORSE =
  p('M61 22q6 6 4 24-6-6-7-18z', '#4a2a16') +
  l('M22 40V57M29 41V57M50 41V57M57 38V57', '#8d5529', 5.4) +
  l('M22 58.2h.5M29 58.2h.5M50 58.2h.5M57 58.2h.5', INK, 3.6) +
  r(16, 22, 47, 23, '#a5662f', 11) +
  p('M17 34 14 12 21 3 32 13 33 32z', '#a5662f') +
  p('M21 3 25 1 25 6 34 16 36 28 29 24 26 14 18 6z', '#4a2a16') +
  p('M20 4 5 14q-4 4-1 8t8 0l13-6z', '#a5662f') +
  p('M4 14q-4 4-1 8 3 3 7 1z', '#7d4a22') +
  c(15, 10.5, 1.6, INK) +
  p('M19 5 18 0 23 3z', '#a5662f') +
  l('M12 9 14 18', '#d9342b', 1.8) +
  l('M13 18 24 19', '#d9342b', 1.8);

const SHEEP =
  l('M17 27V35M24 28V35M33 28V35M39 26V35', INK, 3.6) +
  woolly(
    [
      [15, 16, 7.5],
      [23, 10.5, 7.5],
      [32, 10.5, 7.5],
      [38.5, 16, 6.5],
      [38, 23, 6],
      [30, 25, 7],
      [21, 25, 7],
      [27, 17, 9],
    ],
    '#fdfcf5',
    '#a9a79b',
  ) +
  e(8, 15, 6.2, 8.2, '#3a3a3a') +
  e(3.4, 9.5, 3.6, 1.8, '#3a3a3a', -25) +
  c(8, 7.5, 3.6, '#fdfcf5') +
  c(12, 9, 2.6, '#fdfcf5') +
  c(6, 13.5, 1.5, '#fff') +
  c(10.5, 13.5, 1.5, '#fff') +
  c(5.7, 13.8, 0.7, INK) +
  c(10.2, 13.8, 0.7, INK);

const PIG =
  l('M46 14q-1-5-3-3t2 4', '#e0809a', 2) +
  l('M16 25V30.5M22 26V30.5M34 26V30.5M40 24V30.5', '#e895ab', 5) +
  e(27, 17, 18.5, 12, '#f7b3c2') +
  c(11.5, 14, 10, '#f7b3c2') +
  p('M8 6 9-.5 15 5zM15 5 21 0 20 8z', '#ee93a9') +
  e(5, 17, 4.6, 5, '#ee8fa6') +
  c(3.8, 16, 1, '#a4475c') +
  c(3.8, 19, 1, '#a4475c') +
  c(10, 11, 1.5, INK) +
  l('M8 21q3 2 6 0', '#c9657f', 1.3) +
  e(33, 13, 5, 3.6, '#e895ab', 15);

const HEN =
  l('M14 24V29M19 24V29M11.5 29H15M16.5 29H20', '#f08c00', 1.8) +
  p('M21 15 29 4 27 12 30 13 25 23z', '#6d3510') +
  p('M8 14q0-7 4-9l4 6q9-1 11 3-1 12-11 12-9 0-8-12z', '#b5651d') +
  c(10, 7, 4.8, '#b5651d') +
  c(7.5, 2.3, 1.9, '#e53935') +
  c(10.5, 1.7, 2, '#e53935') +
  c(13.2, 3, 1.8, '#e53935') +
  p('M5.7 6 1 8 5.7 9.5z', '#f59f00') +
  e(6.5, 11, 1.4, 2.2, '#e53935') +
  c(8.5, 6.3, 1.1, INK) +
  p('M14 15q7-2 9 2-3 5-9 3z', '#8a4a14');

const CHICK =
  l('M6 11.5V13.5M9 11.5V13.5', '#f08a1c', 1.2) +
  e(8, 8.5, 5, 4.2, '#ffd93b') +
  c(4.8, 4.5, 3.3, '#ffd93b') +
  p('M1.7 4 0 5.2 1.9 5.9z', '#f08a1c') +
  c(4, 3.8, 0.8, INK) +
  p('M8 8q3.5-1 4.5 1-2 2.5-4.5.5z', '#f0b81a');

const DUCK =
  p('M6 13q12 4 22-2-1 12-12 12T6 13z', '#fdfcf5') +
  l('M28 11q-1 12-12 12-8 0-10-8', '#b9b7ab', 1.2) +
  c(8, 7, 5.6, '#2f7d4f') +
  p('M3 9q5 3 10 1l1 4H6z', '#2f7d4f') +
  l('M5 14.2q4 1.8 9 .4', '#fff', 1.6) +
  p('M3.5 6-1 8.8 4 10z', '#f0a01c') +
  c(6.5, 5.8, 1.1, '#fff') +
  c(6.3, 5.9, 0.6, INK) +
  p('M14 15q8-3 11 0-4 6-10 4z', '#a98a5b');

const DOG =
  l('M37 20q5-3 4-9', '#c98a45', 3.6) +
  l('M15 25V34.5M21 26V34.5M32 26V34.5M37 24V34.5', '#c98a45', 4) +
  r(12, 14, 28, 14, '#c98a45', 7) +
  p('M27 14h9q4 2 3 8-7 2-10-1-3-4-2-7z', '#fff') +
  c(12, 11, 8.5, '#c98a45') +
  e(5, 14, 5, 3.8, '#f0d9b5') +
  c(1.5, 12.5, 1.7, INK) +
  p('M12 4q8-3 9 3 1 8-3 10-5-3-6-13z', '#7a4a1e') +
  c(8.5, 9.5, 1.3, INK) +
  l('M10 20q4 2 8-1', '#c0261f', 2.6) +
  c(13, 22, 1.6, '#ffd23f');

const CAT =
  l('M23 31q8-2 5-13', '#e08a2c', 3.6) +
  p('M8 35Q4 20 13 16q10-1 13 10 0 6-2 9z', '#e08a2c') +
  p('M10 35q0-9 3-14 4 6 3 14z', '#fff') +
  p('M4 9 4 1 10 4.5h4L20 1 20 10q-1 8-8 8t-8-9z', '#e08a2c') +
  l('M12 5v3M9 5.5l.5 2.5M15 5.5l-.5 2.5M22 21l3-1M23 25l3-.5M23 29l3 .5', '#b4610f', 1.3) +
  c(8.7, 10.5, 1.3, INK) +
  c(15.3, 10.5, 1.3, INK) +
  p('M11 13h2l-1 1.5z', '#d4536a') +
  l('M7 14 1 13M7 15.5l-5 1.5M17 14l6-1M17 15.5l5 1.5', '#fff', 0.8);

const RABBIT =
  c(21, 23, 3.2, '#fff') +
  p('M9 29.5Q6 17 14 15q8 1 8 10 0 3-2 4.5z', '#a08262') +
  e(6, 5.5, 2.2, 6, '#a08262', -12) +
  e(11, 5.5, 2.2, 6, '#8d7050', 10) +
  e(6, 6, 1, 4, '#f0b3b8', -12) +
  c(8, 14, 6, '#a08262') +
  c(6, 13, 1.2, INK) +
  p('M1.3 15.3l2.3-.3-.8 1.5z', '#d4536a') +
  e(5, 28.5, 4, 1.6, '#8d7050') +
  e(16, 28.5, 5, 1.8, '#8d7050');

const FOX =
  p('M32 18q14-6 15 3 0 8-14 6z', '#e06a1f') +
  p('M43 15q5 1 4 7-2 4-6 3 1-6 2-10z', '#fff') +
  l('M16 24V30.5M21 25V30.5M31 25V30.5M35 24V30.5', '#7a3410', 3) +
  r(12, 12, 26, 14, '#e06a1f', 7) +
  p('M4 3 9 6h6l5-3v8q-2 8-8 10L1 17q2-3 3-7z', '#e06a1f') +
  p('M1 17q2-3 5-2l7 5-1 1z', '#fff') +
  c(1.2, 16.8, 1.3, INK) +
  c(8, 11.5, 1.3, INK) +
  p('M5 4.5 8.5 7 6 8.5zM18.5 4.5 15 7l2.5 1.5z', '#7a3410');

const FROG =
  e(13, 12, 10.5, 6, '#5cab3b') +
  e(4, 14.5, 4, 3, '#4a9130') +
  e(22, 14.5, 4, 3, '#4a9130') +
  c(8, 5, 4, '#5cab3b') +
  c(18, 5, 4, '#5cab3b') +
  c(8, 4.5, 2.3, '#fff') +
  c(18, 4.5, 2.3, '#fff') +
  c(8, 4.7, 1.2, INK) +
  c(18, 4.7, 1.2, INK) +
  l('M7 11q6 4 12 0', '#2f6b1c', 1.3);

const ROBIN =
  l('M10 15.5V19.5M13 15.5V19.5', INK, 1.1) +
  p('M14 8 22 5 20 12 13 14z', '#6b5138') +
  e(11, 10.5, 7, 6, '#7d6043') +
  c(8, 6, 5, '#7d6043') +
  p('M4 4q4-1 5 3 3 7-1 9-5-2-5-7z', '#e5502a') +
  p('M3.5 5.5.5 6.5l3 1z', '#4a3a2a') +
  c(7.3, 4.5, 1, INK);

const CROW =
  l('M12 17V21.5M16 17V21.5', INK, 1.3) +
  p('M6 8q8-2 14 3l8 7-8-1q-8 3-12-1-3-4-2-8z', '#2c2f3a') +
  c(7.5, 6, 4.8, '#2c2f3a') +
  p('M3.5 4.5-.5 7.5 4 8.5z', '#7a7f8c') +
  c(6.5, 5, 1.1, '#fff') +
  l('M12 11q5-1 9 4', '#4a5064', 1.6);

// ---- The rest, by name

const ART: Readonly<Record<Kind, string>> = {
  sun:
    `<g stroke="#ffc21a" stroke-width="3.4" stroke-linecap="round">${around(12, (a) => `<path d="M24 2.5V8" transform="rotate(${a} 24 24)"/>`)}</g>` +
    c(24, 24, 13.5, '#ffd23f') +
    c(24, 24, 9.5, '#ffe07a'),
  moon: p('M21 1A18.5 18.5 0 1 0 33 30 16 16 0 0 1 21 1z', '#fff1b8') + c(10, 18, 2, '#ead898') + c(14, 28, 2.6, '#ead898') + c(13, 11, 1.3, '#ead898'),
  star: p('M9 0 11.4 6.3 18 6.7 12.9 11 14.6 17.5 9 13.8 3.4 17.5 5.1 11 0 6.7 6.6 6.3z', '#ffe58a'),
  cloud:
    `<g fill="#dcebf3">${c(14, 20, 11, '#dcebf3')}${c(56, 20, 11, '#dcebf3')}${r(12, 18, 46, 13, '#dcebf3', 6)}</g>` +
    `${c(14, 18, 11, '#fff')}${c(30, 13, 13, '#fff')}${c(46, 13, 11, '#fff')}${c(58, 19, 10, '#fff')}${r(12, 15, 46, 13, '#fff', 6)}`,
  bird:
    p('M14 7Q8-1 0 3q6 1 9 7zM14 7q6-8 14-4-6 1-9 7z', '#2f5f9a') + e(14, 9.5, 3.4, 6, '#3f78bd') + c(14, 4.5, 2.8, '#3f78bd') + p('M13 2.5h2L14 0z', '#f0a01c') + e(14, 11, 2, 3.5, '#fff'),
  balloon:
    l('M13 40 15 48M27 40 25 48', DARK_WOOD, 1.3) +
    p('M20 0C32 0 40 9 40 20 40 30 31 36 27 42H13C9 36 0 30 0 20 0 9 8 0 20 0z', '#e5432e') +
    p('M20 0C26 0 29 9 29 20 29 30 25 36 23.5 42h-7C15 36 11 30 11 20 11 9 14 0 20 0z', '#ffd23f') +
    p('M20 0C22.5 0 23.5 9 23.5 20 23.5 30 22 36 21.5 42h-3C18 36 16.5 30 16.5 20 16.5 9 17.5 0 20 0z', '#e5432e') +
    r(13.5, 48, 13, 10, '#a8733a', 2) +
    l('M14 52h12', '#7a4f22', 1.3),
  kite:
    l('M17 40q8 4 1 9t2 10', '#5b6470', 1.3) +
    p('M17 0 34 19 17 42 0 19z', '#3f78bd') +
    p('M17 0 34 19H17zM17 19V42L0 19z', '#ffd23f') +
    p('M13 46 19 49 13 52zM25 46 19 49 25 52zM14 55 20 58 14 60zM26 55 20 58 26 60z', '#e5432e'),
  barn: barn(false),
  snowbarn: barn(true),
  cottage: cottage(false),
  snowcottage: cottage(true),
  vane:
    l('M12 26V11M6 21h12', '#4a5560', 1.8) + l('M2 14H22', '#4a5560', 1.8) + p('M0 14 5 10.5V17.5zM20 10.5h4v7h-4l-2-3.5z', '#4a5560') +
    p('M7 11Q6 7 8 5L6 4l2.5-1.5Q9 .5 11 1.5q1.5 3 4 3.5l4-4q1.5 6-2 10z', '#d9342b'),
  chimney: r(2, 4, 12, 20, '#b5543a') + l('M2 10h12M2 16h12M2 22h12M8 5v5M5 10v6M11 10v6M8 16v6', '#8a3a24', 1) + r(0, 0, 16, 5, '#8a3a24', 1),
  smoke: `<g opacity=".85">${c(5, 26, 4, '#f3f3f0')}${c(9, 18, 5.5, '#e9e9e6')}${c(16, 13, 6, '#f3f3f0')}${c(15, 5.5, 4.6, '#e9e9e6')}${c(21, 7, 3, '#f3f3f0')}</g>`,
  silo:
    r(2, 16, 28, 68, '#cfd8dc') + r(22, 16, 8, 68, '#b4c0c6') + p('M1 18a15 17 0 0 1 30 0z', '#8fa3ad') + l('M2 30H30M2 44H30M2 58H30M2 72H30', '#90a4ae', 2) + r(11, 60, 10, 24, '#7b8f99', 1) +
    l('M7 20V84', '#7b8f99', 1.5),
  windmill:
    p('M19 92 23 34H37L41 92z', '#f3ead6') + p('M34 34h3l4 58h-6z', '#d8cbb0') + p('M21 35Q30 20 39 35z', '#8a4423') + r(26, 76, 8, 16, DARK_WOOD, 2) + r(27, 54, 6, 8, '#7fb6d3') + r(27.5, 42, 5, 6, '#7fb6d3') +
    around(4, (a) => `<g transform="rotate(${a + 20} 30 30)">${l('M30 30V2', DARK_WOOD, 2)}<path d="M31 4h7v20h-7z" fill="#fffdf6" stroke="${DARK_WOOD}" stroke-width="1"/><path d="M31 9h7M31 14h7M31 19h7M34.5 4v20" stroke="${DARK_WOOD}" stroke-width=".7"/></g>`) +
    c(30, 30, 3, INK),
  henhouse:
    l('M14 38V47M42 38V47', DARK_WOOD, 3) + p('M14 40 1 47M16 40 5 47.5', 'none') + l('M15 39 2 47', '#c99a5b', 4) + r(10, 16, 36, 24, '#d8a24a', 1) + l('M11 24h34M11 32h34', '#b07f30', 1.2) +
    p('M4 19 28 1 50 19 47 21H7z', '#7d3b2a') + p('M13 39V29a5.5 5.5 0 0 1 11 0V39z', '#3a2412') + r(31, 24, 10, 9, '#fff') + r(32.5, 25.5, 7, 6, '#7fb6d3'),
  kennel:
    r(6, 13, 32, 21, '#5d94c0', 1) + l('M6 20h32M6 27h32', '#447aa6', 1.2) + p('M0 16 21 0 42 16 39 18H3z', '#b03a2e') + p('M9 34V25a7 7 0 0 1 14 0V34z', '#23313d') + r(27, 20, 8, 5, '#fffdf6', 1) + l('M29 22.5h4', '#8a5a2b', 1.4),
  tree: tree(false, 58, 74),
  appletree: tree(true, 62, 76),
  snowpine:
    r(20, 68, 8, 12, DARK_WOOD) + p('M24 26 46 70H2z', '#2c6b4a') + p('M24 12 41 48H7z', '#34805a') + p('M24 0 35 26H13z', '#3f9468') +
    p('M24 0 35 26 30 23 26 27 21 23 13 26zM41 48 34 44 29 49 23 44 17 49 7 48 12 38 24 34 36 38zM46 70 39 65 32 71 24 65 16 71 9 66 2 70 7 60 24 55 41 60z', '#f7fbff'),
  bush: c(10, 17, 9, '#2f7f33') + c(34, 17, 9, '#2f7f33') + c(16, 12, 9, '#45a049') + c(27, 10, 10, '#45a049') + r(5, 16, 34, 10, '#3a8f3e', 5) + c(14, 12, 1.6, '#f7c6d8') + c(24, 7, 1.6, '#f7c6d8') + c(31, 15, 1.6, '#f7c6d8') + c(20, 19, 1.6, '#f7c6d8'),
  sunflower:
    l('M11 18V56', '#3f8f2a', 2.6) + e(5, 38, 6, 2.8, '#4fa032', 25) + e(17, 44, 6, 2.8, '#4fa032', -25) +
    `<g fill="#f7c21b">${around(12, (a) => `<ellipse cx="11" cy="3.5" rx="2.5" ry="4.5" transform="rotate(${a} 11 11)"/>`)}</g>` + c(11, 11, 5.5, '#6b3e1e') + c(11, 11, 2.6, '#4a2a12'),
  tulips:
    l('M6 28V12M14 28V8M22 28V13', '#3f8f2a', 1.8) + e(10, 23, 5, 1.8, '#4fa032', -40) + e(19, 23, 5, 1.8, '#4fa032', 40) +
    [
      [6, 5, '#e5432e'],
      [14, 1, '#ffd23f'],
      [22, 6, '#d85a9c'],
    ]
      .map(([x, y, colour]) => p(`M${Number(x) - 4} ${y}l2.5 2.5 1.5-3 1.5 3 2.5-2.5v6q-1 4-4 4t-4-4z`, String(colour)))
      .join(''),
  daisies: l('M6 22V9M15 22V6M24 22V10', '#3f8f2a', 1.6) + flower(6, 7, 7.5, '#fff', '#ffc21a') + flower(15, 5.5, 7.5, '#fff', '#ffc21a') + flower(24, 8.5, 7.5, '#fff', '#ffc21a'),
  pumpkin:
    p('M14 7Q14 2 18 0L20.5 2Q18 4 18 7z', '#5b7a2a') + e(8, 16, 8, 9, '#e07a12') + e(24, 16, 8, 9, '#e07a12') + e(16, 16, 9, 10, '#f39a2c') + e(16, 16, 3.8, 10, '#f7ae4c'),
  cabbage: e(13, 10, 12.5, 8, '#5c9a3e') + e(6, 11, 6, 6, '#7ab552') + e(20, 11, 6, 6, '#7ab552') + c(13, 9, 7.5, '#a5d172') + l('M13 3v12M13 8l-4-3M13 8l4-3M13 12l-4-3M13 12l4-3', '#e2f2c6', 1),
  mushroom: p('M9 12h6l2 10q-5 3-10 0z', '#f3e6cc') + p('M0 13Q1 0 12 0t12 13q-12 3-24 0z', '#d9342b') + c(7, 7, 2, '#fff') + c(14, 4, 2.2, '#fff') + c(18, 10, 1.8, '#fff') + c(11, 11, 1.4, '#fff'),
  reeds:
    l('M5 48Q5 26 2 12M12 48V6M19 48Q19 30 23 18M8 48Q9 30 16 24M16 48q0-12 9-16', '#5b8f3a', 2) + r(0, 4, 5, 13, '#7a4a1e', 2.5) + r(9.5, 0, 5, 14, '#7a4a1e', 2.5) + r(20.5, 12, 5, 12, '#7a4a1e', 2.5),
  wheat: ear(12, -20) + ear(12, 20) + ear(12, 0),
  lily: p('M15 9 27 3Q32 8 27 12 15 17 3 12-2 7 4 4 15 1 23 3z', '#4f9e3a') + l('M15 9 5 6M15 9l8 4M15 9l-6 4', '#3a7d2a', 1) + flower(12, 5, 7, '#f9c8da', '#ffd23f'),
  bale: c(19, 17, 17, '#d9ab3c') + c(19, 17, 13, '#e8c25a') + l('M19 17a2.5 2.5 0 0 1 5 0 5 5 0 0 1-10 0 7.5 7.5 0 0 1 15 0 10 10 0 0 1-20 0 12.5 12.5 0 0 1 25 0', '#b8862a', 1.5) + l('M3 25 1 28M9 33 7 34M30 32l2 2', '#b8862a', 1.6),
  haystack:
    p('M2 42Q0 26 12 14 26-6 40 14 53 26 50 42z', '#b8862a') + p('M4 40Q3 26 13 15 26-3 38 14 49 25 47 40z', '#f3cc62') + l('M10 24q4-4 8-4M22 10q4 4 10 4M8 36q8-6 14-2M28 30q8-4 14 2M20 24q6 4 12 0M30 40q6-4 14-1M14 40q4-2 8 0', '#b8862a', 1.8) + l('M26 2 24-1M30 4 33 1', '#e3b545', 2),
  tractor:
    l('M22 20V7', '#444', 3) + p('M36 6H68v3H36z', '#8e1414') + l('M40 9V28M64 9V30', '#8e1414', 3) + r(43, 10, 18, 16, '#cdeefb') + r(10, 20, 36, 18, '#d32f2f', 4) + r(36, 26, 36, 16, '#d32f2f', 3) + l('M16 25v8M21 25v8M26 25v8', '#8e1414', 2) + c(11, 27, 2.4, '#ffd23f') +
    c(56, 40, 18, INK) + `<circle cx="56" cy="40" r="16" fill="none" stroke="#555" stroke-width="3" stroke-dasharray="4 4"/>` + c(56, 40, 8, '#f4c430') + c(56, 40, 2.6, '#8a6a10') + c(17, 47, 11, INK) + c(17, 47, 5, '#f4c430') + c(17, 47, 1.7, '#8a6a10'),
  barrow:
    l('M12 24 52 9M40 16V30', DARK_WOOD, 2.6) + p('M10 7H44L37 22H17z', '#3f8f6a') + l('M10 7H44', '#2c6b4e', 2.6) + c(9, 24, 7.5, INK) + c(9, 24, 3.5, '#cfd8dc') + c(18, 5, 4.5, '#e07a12') + c(27, 4, 4, '#a5d172') + c(35, 5, 4, '#e5432e'),
  churn: r(5, 0, 10, 4, '#8e9ea8', 1.5) + p('M6 4h8v5l5 6v14q0 3-3 3H4q-3 0-3-3V15l5-6z', '#c3ced6') + l('M1.5 17h17M1.5 26h17', '#8e9ea8', 1.5) + p('M13 9l5 6v14q0 3-3 3h-2z', '#a9b8c2'),
  bucket: l('M2 7Q10-7 18 7', '#6f7f8a', 1.5) + p('M1 7H19L16 20H4z', '#5d94c0') + e(10, 7, 9, 2.6, '#d7ecf8') + l('M3 13h14', '#447aa6', 1.5),
  basket:
    l('M4 12Q16-10 28 12', '#8a5a2b', 2.5) + c(9, 10, 4, '#f6ead2') + c(16, 9, 4.3, '#d8955a') + c(23, 10, 4, '#f6ead2') + p('M1 11H31L27 24H5z', '#c08a45') + l('M3 15h26M4 19.5h24M10 12l1 11M16 12v11M22 12l-1 11', '#8a5a2b', 1.3),
  scarecrow:
    l('M27 78V24M4 34H50', DARK_WOOD, 3.6) + p('M14 28H40L38 34 42 58H12L16 34z', '#3f78bd') + p('M3 29H16V38H3zM38 29H51V38H38z', '#3f78bd') + l('M3 34-1 31M3 34-1 36M51 34l4-3M51 34l4 2', '#e3b545', 1.8) + r(15, 44, 9, 9, '#d9342b') + l('M14 57l-2 6M20 58l-1 6M27 58v7M34 58l1 6M40 57l2 6', '#e3b545', 2) +
    c(27, 18, 9.5, '#f0d49a') + p('M12 12H42L36 9 33 0H21L18 9z', '#8a5a2b') + l('M18 9H36', '#d9342b', 2.6) + c(23.5, 17, 1.3, INK) + c(30.5, 17, 1.3, INK) + p('M27 19 29 22H25z', '#e07a12') + l('M22 23q5 3 10 0', INK, 1.2),
  beehive:
    r(3, 32, 24, 4, DARK_WOOD, 1) + r(2, 23, 26, 9, '#e8bb4a', 4.5) + r(3, 15.5, 24, 8.5, '#dca838', 4.2) + r(5, 8, 20, 8.5, '#e8bb4a', 4.2) + r(9, 1, 12, 8, '#dca838', 4) + p('M11.5 32V28a3.5 3.5 0 0 1 7 0v4z', '#3a2412') + c(1.8, 14, 1.5, INK) + c(28, 6, 1.5, INK) + c(24, 28, 1.5, INK),
  signpost: l('M19 42V3', DARK_WOOD, 4) + p('M30 5H7L0 11.5 7 18H30z', '#fffdf6') + l('M30 5H7L0 11.5 7 18H30z', WOOD, 1.5) + l('M9 11.5H25', WOOD, 2) + p('M12 21H31V30H12z', '#e8d3a8') + l('M15 25.5h13', WOOD, 1.5),
  can: l('M27 8Q37 8 34 18', '#2f7d6a', 2.6) + l('M13 18 3 7', '#3a9a82', 4) + p('M-1 7 5 2 7 5 2 10z', '#2f7d6a') + p('M12 9H30V26H12z', '#3a9a82') + l('M14 8Q21-4 28 8', '#2f7d6a', 2.6) + l('M12 14h18M12 21h18', '#2f7d6a', 1.5),
  boat:
    l('M55 22V1', DARK_WOOD, 2) + p('M54 1 38 6 54 12z', '#e5432e') + p('M0 19H68Q64 38 52 39H16Q5 36 0 19z', '#b5652e') + p('M0 19H68L67 24H2z', '#fffdf6') + l('M6 30H62', '#8a4a1e', 1.5) + l('M34 22 14 39', '#d8a24a', 2.6) + p('M16 34 8 42 13 42 19 37z', '#d8a24a') + r(28, 14, 14, 6, '#8a4a1e', 1),
  ladder: l('M6 1 2 65M16 1 20 65', '#c99a5b', 3) + l('M5.5 10h11M5 20h12M4.5 30h13M4 40h14M3.5 50h15M3 59h16', '#a8733a', 2.5),
  pot: l('M11 20V8M11 14 6 9M11 13l5-5', '#3f8f2a', 1.8) + c(5.5, 7, 3.5, '#e5432e') + c(11, 4, 4, '#f0603f') + c(17, 6.5, 3.5, '#e5432e') + e(6, 15, 4, 2, '#4fa032', 30) + e(16, 15, 4, 2, '#4fa032', -30) + r(1, 17, 20, 5, '#b8562f', 1) + p('M3 22H19L17 32H5z', '#cf6a3d'),
  lantern: l('M4 6Q8-3 12 6', '#444', 1.6) + r(2, 6, 12, 3, '#444', 1) + r(3, 9, 10, 15, '#ffe58a') + l('M3 9v15M13 9v15M8 9v15', '#444', 1.3) + p('M8 12q4 5 0 10-4-5 0-10z', '#f08c1c') + r(1, 24, 14, 4, '#444', 1),
  snowman:
    l('M9 66 6 24', DARK_WOOD, 2) + p('M1 26Q6 12 11 25z', '#d8a24a') + c(26, 48, 18, '#f7fbff') + c(26, 25, 12.5, '#f7fbff') + l('M41 56a18 18 0 0 1-15 10', '#c9dcea', 2) + l('M15 36 7 31M37 36 45 28M45 28l1-4M45 28l-4-2', DARK_WOOD, 2) + p('M17 33Q26 38 36 33L36 38 40 48 35 49 31 39Q24 41 17 38z', '#d9342b') +
    r(17, 0, 18, 13, '#2c2f3a', 1) + r(12, 12, 28, 3.5, '#2c2f3a', 1) + r(17, 8, 18, 3.5, '#d9342b') + c(21, 22, 1.5, INK) + c(29, 22, 1.5, INK) + p('M25 25 12 28 25 28.5z', '#f08c1c') + c(26, 44, 1.6, INK) + c(26, 51, 1.6, INK) + c(26, 58, 1.6, INK),
  sledge: l('M4 22H46Q52 22 50 16', '#8a5a2b', 2.6) + l('M4 22Q-1 18 3 10', '#8a5a2b', 2.6) + l('M14 12V21M38 12V21', '#8a5a2b', 2.6) + r(6, 7, 42, 5.5, '#d9342b', 2) + l('M8 9.5H46', '#f29a86', 1.2) + l('M4 9Q-1 4 6 1', '#c99a5b', 1.5),
  present: r(2, 9, 22, 17, '#3f8f5a', 1) + r(0, 7, 26, 5, '#2f7446', 1) + r(10.5, 7, 5, 19, '#ffd23f') + p('M13 7Q4 6 5 2T13 7zM13 7q9-1 8-5T13 7z', '#ffd23f') + c(13, 6.5, 1.9, '#e0b020'),
  wreath: `<circle cx="11" cy="11" r="8" fill="none" stroke="#2c6b4a" stroke-width="5.5"/>` + `<circle cx="11" cy="11" r="8" fill="none" stroke="#45a06a" stroke-width="2" stroke-dasharray="2 3"/>` + c(5, 6, 1.5, '#e5432e') + c(17, 6, 1.5, '#e5432e') + c(3.5, 13, 1.5, '#e5432e') + c(18.5, 13, 1.5, '#e5432e') + p('M11 19 5 16V23zM11 19l6-3v7z', '#d9342b') + c(11, 19, 1.7, '#a01c17'),
  cow: COW,
  horse: HORSE,
  sheep: SHEEP,
  pig: PIG,
  hen: HEN,
  chick: CHICK,
  duck: DUCK,
  dog: DOG,
  cat: CAT,
  rabbit: RABBIT,
  fox: FOX,
  frog: FROG,
  butterfly:
    e(6, 5.5, 5.5, 5, '#e8762c', 25) + e(16, 5.5, 5.5, 5, '#e8762c', -25) + e(7, 13, 4, 4, '#f7b32b', -20) + e(15, 13, 4, 4, '#f7b32b', 20) + c(5, 5, 1.8, '#fff') + c(17, 5, 1.8, '#fff') + r(10, 4, 2, 12, INK, 1) + l('M11 4 8 .5M11 4 14 .5', INK, 0.9),
  dragonfly: e(12, 4, 3, 5, '#bfe9f2', 25) + e(17, 4, 3, 5, '#d5f1f7', -20) + e(12, 13.5, 3, 4.5, '#bfe9f2', -25) + e(17, 13.5, 3, 4.5, '#d5f1f7', 20) + l('M6 9H27', '#2f6fb0', 2.6) + c(5, 9, 3, '#1f8a8a') + c(3.5, 8, 1, '#fff'),
  robin: ROBIN,
  crow: CROW,
  owl:
    e(11, 16, 10, 11.5, '#8a6238') + p('M2 7 2 0 8 4h6L20 0V7z', '#8a6238') + c(7, 9.5, 4.6, '#f6ead2') + c(15, 9.5, 4.6, '#f6ead2') + c(7, 9.5, 2.2, INK) + c(15, 9.5, 2.2, INK) + p('M9.5 12h3L11 15z', '#f0a01c') + e(11, 20, 5.5, 6, '#d9b98a') + l('M8 18l1.5 1.5L11 18l1.5 1.5L14 18M8 22l1.5 1.5L11 22l1.5 1.5L14 22', '#8a6238', 1) + l('M8 27h1M13 27h1', '#f0a01c', 1.6),
  snail: p('M0 17Q2 13 4 13L4 8h4v5h16q2 2 2 4z', '#d8b98a') + l('M4.5 8 2.5 4M7.5 8 8.5 4', '#d8b98a', 1.3) + c(2.3, 3.7, 1.1, INK) + c(8.6, 3.7, 1.1, INK) + c(16, 8, 7.8, '#b5543a') + l('M16 8q2-1 2.5 1t-3 2.5-4-3 4-4.5 5 5-6 5', '#f3cdb0', 1.4),
  hedgehog:
    p('M8 6 7 2 11 4 12 0 16 3 18 0 21 3 25 1 26 5 30 6 28 10 30 14 27 17H9z', '#6b4a2c') + l('M13 7l2 3M18 5l1 4M23 7l1 3M16 12l1 3M21 11l1 3', '#a98a63', 1.3) + p('M10 7Q2 9 0 14q3 4 12 3 3-6-2-10z', '#d8b98a') + c(0.9, 13.6, 1.4, INK) + c(6.5, 11, 1.2, INK) + l('M9 17h3M20 17h3', '#d8b98a', 2),
  shirt: p('M10 1Q16 6 22 1L32 7 28 14 24 12V30H8V12L4 14 0 7z', '#f0f4f8') + l('M8 17H24M8 23H24M10 11H22', '#3f78bd', 2.2) + r(7, 0, 2.5, 5, '#d8a24a', 1) + r(22.5, 0, 2.5, 5, '#d8a24a', 1),
  trousers: p('M2 1H22L24 36H14L12 14 10 36H0z', '#4a6fa5') + l('M2 5H22M12 5V14', '#34527d', 1.4) + r(15, 20, 6, 6, '#e8762c') + r(3, -1, 2.5, 5, '#d8a24a', 1) + r(18.5, -1, 2.5, 5, '#d8a24a', 1),
  dress: p('M9 1Q16 7 23 1L25 14 32 38H0L7 14z', '#e06a8f') + p('M7 14H25L26 18H6z', '#a83a60') + c(8, 26, 1.8, '#fff') + c(16, 24, 1.8, '#fff') + c(24, 26, 1.8, '#fff') + c(12, 32, 1.8, '#fff') + c(20, 32, 1.8, '#fff') + r(8, 0, 2.5, 5, '#d8a24a', 1) + r(21.5, 0, 2.5, 5, '#d8a24a', 1),
  towel: r(1, 1, 24, 31, '#fbe9b0', 1) + l('M2 8H24M2 24H24', '#e5432e', 3) + l('M2 13H24M2 19H24', '#3f8f6a', 1.5) + r(3, -1, 2.5, 5, '#d8a24a', 1) + r(20.5, -1, 2.5, 5, '#d8a24a', 1),
  sock: p('M5 1H15V15Q15 23 7 23 0 23 0 18T5 13z', '#e5432e') + r(4.5, 1, 11, 4, '#fff') + p('M0 18q1-4 4-4 2 5 0 9-4-1-4-5zM15 9v5H5.2V9z', '#fff') + r(8.8, -1, 2.5, 5, '#d8a24a', 1),
  clock:
    c(19, 19, 19, '#8a4a1e') + c(19, 19, 15.5, '#fffdf6') + around(12, (a) => `<path d="M19 5.5v3" stroke="${INK}" stroke-width="1.6" transform="rotate(${a} 19 19)"/>`) + l('M19 19V9.5M19 19l6 4', INK, 2.2) + c(19, 19, 1.8, '#d9342b'),
  picture:
    r(0, 0, 46, 36, '#b98a3a', 1) + r(4, 4, 38, 28, '#a9d8ee') + p('M4 22Q14 14 24 21T42 18V32H4z', '#7cc35a') + p('M4 28q18-6 38 0v4H4z', '#4f9e3a') + r(10.5, 16, 2.5, 9, DARK_WOOD) + c(11.7, 13, 5.5, '#2f7f33') + p('M28 25V18l5-4 5 4v7z', '#c0261f') + c(35, 9, 2.6, '#ffd23f'),
  lamp: l('M22 0V12', '#444', 2.5) + p('M10 12H34L44 32H0z', '#3f8f6a') + p('M10 12H34L36.5 17H7.5z', '#2c6b4e') + e(22, 32, 22, 3.5, '#2c6b4e') + c(22, 34, 5.5, '#ffe58a'),
  jug: l('M19 10Q29 8 25 20 23 25 19 24', '#3f78bd', 3) + p('M4 1 0 5 5 8Q0 16 2 25 4 32 11 32T21 25Q22 15 18 8L19 1z', '#eef4f8') + p('M2 17Q11 21 21 17L21 23Q11 27 2 23z', '#3f78bd') + l('M5 8q7 2 13 0', '#c3d3df', 1.5),
  teapot:
    l('M34 11Q46 9 42 19 39 25 32 24', '#c0463a', 3.4) + p('M12 16Q6 16 5 10L0 8 1 5 9 7Q11 12 14 12z', '#d9584a') + e(23, 18, 14, 11.5, '#d9584a') + e(23, 7.5, 8, 2.6, '#c0463a') + c(23, 3.2, 2.6, '#c0463a') + c(18, 17, 2.6, '#fff') + c(26, 15, 2.6, '#fff') + c(23, 22.5, 2.6, '#fff') + c(31, 21, 2, '#fff') + r(15, 28, 16, 2, '#c0463a', 1),
  cup: l('M7 6Q-1 4 1 9t7 3', '#d9584a', 2.3) + p('M6 2H22Q22 15 17 15H11Q6 15 6 2z', '#fffdf6') + l('M6.5 6.5H21.5', '#d9584a', 2) + e(14, 16.3, 10, 1.7, '#e9dcc4') + e(14, 2.5, 8, 1.5, '#7a4a1e'),
  cake:
    l('M23 28V33', '#c3ced6', 5) + e(23, 35.5, 13, 2.5, '#c3ced6') + e(23, 28, 23, 3.5, '#dfe7ec') + r(6, 10, 34, 17, '#e8c78a', 2) + r(6, 17, 34, 3.5, '#d9342b') + p('M5 11Q5 6 10 6H36Q41 6 41 11 41 16 37 14T30 15 23 14 16 15 9 14 5 11z', '#fff7ef') + c(12, 5, 3, '#d9342b') + c(20, 4, 3, '#d9342b') + c(28, 4, 3, '#d9342b') + c(35, 5, 3, '#d9342b'),
  loaf: p('M2 12Q-1 1 10 2H30Q41 1 38 12L37 22H3z', '#c9843a') + p('M4 11Q3 4 11 4.5H29Q37 4 36 11 20 8 4 11z', '#e3a75a') + l('M11 6l4 6M19 5.5l4 6M27 6l4 6', '#a8621e', 2),
  cheese: p('M0 12 30 0Q34 5 34 12z', '#ffe08a') + r(0, 12, 34, 10, '#f7c63a') + c(8, 17, 2.6, '#d99f1c') + c(18, 15.5, 1.9, '#d99f1c') + c(26, 18, 2.6, '#d99f1c') + c(24, 7.5, 1.9, '#e8bb4a'),
  jar: r(2, 0, 14, 5, '#d9342b', 1.5) + r(1, 5, 16, 19, '#c84a63', 3) + r(1, 5, 5, 19, '#e27a8e', 3) + r(3.5, 11, 11, 8, '#fffdf6', 1) + l('M6 15h6', '#7a4a1e', 1.3),
  plate: c(15, 15, 15, '#eef4f8') + `<circle cx="15" cy="15" r="12.5" fill="none" stroke="#3f78bd" stroke-width="2" stroke-dasharray="3 2.5"/>` + c(15, 15, 8.5, '#fff') + flower(15, 15, 7, '#3f78bd', '#ffd23f'),
  apples: c(13, 9, 6.5, '#d9342b') + c(31, 9, 6.5, '#6fae35') + c(22, 7, 7, '#e5532e') + l('M22 1 24-1.5M13 3l1-2.5M31 3l-1-2.5', DARK_WOOD, 1.5) + p('M0 11H44Q42 27 30 28H14Q2 27 0 11z', '#4a90b8') + l('M4 17Q22 23 40 17', '#fff', 2),
  vase: '<g transform="translate(3 8)">' + l('M14 30V10M14 28 6 14M14 28l9-14', '#3f8f2a', 1.8) + flower(6, 12, 11, '#e5432e', '#ffd23f') + flower(23, 12, 11, '#8d5ac0', '#ffd23f') + flower(14, 6, 12, '#ffd23f', '#8a4a1e') + p('M8 24H20L18 30Q26 36 22 48H6Q2 36 10 30z', '#4a90b8') + l('M5.5 40Q14 44 22.5 40', '#fff', 2) + '</g>',
  candle: r(4, 9, 6, 17, '#fff7e0', 1) + l('M7 9V6', INK, 1.2) + p('M7 0q4 5 0 8-4-3 0-8z', '#f79a1c') + e(7, 27, 7, 2.8, '#c99a3a') + l('M4 12v5', '#e8d8a8', 1.3),
  chair:
    l('M37 2V71M33 46V70M6 46V71M10 46V68', DARK_WOOD, 3) + l('M30 4V44', DARK_WOOD, 3) + r(29, 6, 10, 6, WOOD, 2) + r(29, 18, 10, 5, WOOD, 2) + r(29, 29, 10, 5, WOOD, 2) + r(2, 42, 37, 6, WOOD, 2) + r(4, 38, 30, 5, '#d9584a', 2.5) + l('M7 59H35', DARK_WOOD, 2.4),
  pan: l('M12 1V20', '#444', 4) + `<circle cx="12" cy="3" r="2.5" fill="none" stroke="#444" stroke-width="1.5"/>` + c(12, 32, 12, '#c2693a') + c(12, 32, 9, '#dd8a55') + l('M7 28q2-4 6-3.5', '#f3c4a0', 1.6),
};

// ---- Backdrops -------------------------------------------------------------------------------

/** A steady scatter: the same numbers every time, so a scene always looks the same. */
function scatter(count: number, start: number, make: (a: number, b: number, i: number) => string): string {
  let n = start;
  const next = () => {
    n = (n * 16807) % 2147483647;
    return n / 2147483647;
  };
  return Array.from({ length: count }, (_, i) => make(next(), next(), i)).join('');
}

function round(n: number): number {
  return Math.round(n * 10) / 10;
}

/** Tufts of grass and small flowers over a stretch of ground, larger towards the front. */
function meadow(top: number, bottom: number, count: number, start: number, blade: string, petals: readonly string[]): string {
  return scatter(count, start, (a, b, i) => {
    const x = round(a * SCENE_W);
    const y = round(top + b * (bottom - top));
    const s = 0.6 + ((y - 120) / 180) * 0.8;
    if (i % 3 === 0 && petals.length > 0) {
      const colour = petals[(i / 3) % petals.length];
      return c(x, y, round(1.7 * s), colour) + c(x + round(4 * s), round(y + 1.5 * s), round(1.3 * s), colour);
    }
    return l(`M${x} ${y}l${round(-3 * s)} ${round(-5 * s)}M${x} ${y}v${round(-6.5 * s)}M${x} ${y}l${round(3 * s)} ${round(-5 * s)}`, blade, round(1.3 * s));
  });
}

/** A patch of thin cloud streaks, so no bit of sky is quite plain. */
function sky(top: string, middle: string, low: string, streak: string, horizon: number, start: number): string {
  const a = horizon * 0.38;
  const b = horizon * 0.72;
  return (
    r(0, 0, SCENE_W, SCENE_H, top) +
    p(`M0 ${a}Q60 ${a - 14} 130 ${a}T270 ${a - 2}T400 ${a - 8}V300H0z`, middle) +
    p(`M0 ${b}Q70 ${b + 12} 150 ${b}T300 ${b + 4}T400 ${b - 4}V300H0z`, low) +
    scatter(13, start, (x, y) => {
      const px = round(x * 380);
      const py = round(6 + y * (horizon - 14));
      return l(`M${px} ${py}q8-4 16 0t16 0`, streak, 1.6);
    })
  );
}

/** A post-and-rail fence from one side to another. */
function fence(from: number, to: number, y: number, h: number, colour: string, gap = 22): string {
  let posts = '';
  for (let x = from; x <= to; x += gap) {
    posts += r(x - 2, y - h, 4, h, colour, 1);
  }
  return l(`M${from} ${y - h * 0.72}H${to}M${from} ${y - h * 0.3}H${to}`, colour, 2.4) + posts;
}

function hedge(d: string, colour: string, width: number): string {
  return `<path d="${d}" fill="none" stroke="${colour}" stroke-width="${width}" stroke-linecap="round" stroke-dasharray="0.1 ${width * 0.72}"/>`;
}

function backYard(): string {
  return (
    sky('#79c3ea', '#93d1ef', '#b4e0f4', '#ffffffb0', 130, 77) +
    p('M0 128Q60 92 130 112T270 100T400 116V300H0z', '#a9d67c') +
    l('M150 118Q190 104 214 107M170 128Q210 110 240 106M196 134Q236 116 262 105', '#8fc163', 3) +
    hedge('M0 132Q60 100 130 118T270 108T400 122', '#5f9e45', 7) +
    p('M0 150Q90 124 200 140T400 136V300H0z', '#8cc85c') +
    l('M290 150Q330 140 400 142M280 158Q330 148 400 150M272 166Q330 156 400 159', '#e0c65a', 4) +
    p('M0 176Q110 160 220 172T400 168V300H0z', '#6eb548') +
    p('M96 176H134Q150 216 232 238T300 300H88Q150 262 116 224T96 176z', '#d9bb84') +
    scatter(22, 911, (a, b) => e(round(118 + a * 40 + b * 90), round(196 + b * 98), 2.6, 1.4, '#bf9c62')) +
    fence(214, 400, 180, 18, '#fffdf6') +
    p('M0 262Q90 250 180 268T400 256V300H0z', '#4f9e3a') +
    meadow(186, 296, 74, 4021, '#3f8a30', ['#fff', '#ffd23f', '#f59ac0'])
  );
}

function backPond(): string {
  return (
    sky('#86cbee', '#a3d8f2', '#c9e9f6', '#ffffffc0', 110, 4801) +
    p('M0 108Q80 76 170 96T400 84V300H0z', '#b3da8a') +
    l('M180 108Q250 90 330 92M190 118Q260 100 340 100', '#d9c866', 4) +
    hedge('M0 112Q80 84 170 102T400 92', '#6aa64c', 7) +
    p('M0 130Q100 112 220 122T400 116V300H0z', '#8fca60') +
    fence(0, 400, 134, 14, '#a8733a', 25) +
    p('M0 156Q100 142 200 148T400 146V300H0z', '#74ba4d') +
    e(210, 206, 128, 54, '#c9b177') +
    e(210, 206, 120, 48, '#4f9fc9') +
    e(206, 200, 108, 38, '#64b2d8') +
    e(214, 194, 84, 24, '#86c8e6') +
    l('M116 208q8-3 16 0t16 0M196 180q8-3 16 0t16 0M268 192q7-3 14 0t14 0M206 244q8-3 16 0t16 0M274 236q7-3 14 0t14 0M120 226q7-3 14 0M210 222q7-3 14 0t14 0M176 174q6-3 12 0', '#ffffffb0', 1.8) +
    [
      [100, 236, 7],
      [112, 244, 5],
      [318, 238, 7],
      [306, 246, 5],
      [330, 228, 5],
      [94, 226, 4],
    ]
      .map(([x, y, s]) => e(x, y, s * 1.3, s * 0.8, '#a9a79b') + e(x - 1, y - 1, s * 0.8, s * 0.4, '#c9c7bb'))
      .join('') +
    p('M0 266Q110 250 220 268T400 258V300H0z', '#5aa83f') +
    meadow(258, 298, 46, 733, '#3f8a30', ['#fff', '#ffd23f', '#c79be0']) +
    scatter(22, 6121, (a, b) => {
      let x = round(a * 84);
      if (b > 0.5) {
        x = round(334 + a * 64);
      }
      const y = round(160 + b * 92);
      return l(`M${x} ${y}l-3-5M${x} ${y}v-7M${x} ${y}l3-5`, '#4c953a', 1.3);
    })
  );
}

function backGarden(): string {
  return (
    sky('#8fd0ee', '#acdcf2', '#cfecf7', '#ffffffc0', 120, 9133) +
    p('M0 112Q90 84 200 100T400 92V300H0z', '#a9d67c') +
    hedge('M0 116Q90 90 200 106T400 98', '#5f9e45', 8) +
    p('M0 132Q120 118 240 126T400 122V300H0z', '#86c65a') +
    // Picket fence.
    Array.from({ length: 21 }, (_, i) => p(`M${i * 12 + 2} 164V142l4-5 4 5v22z`, '#fffdf6')).join('') +
    l('M0 146H250M0 157H250', '#fffdf6', 2.4) +
    p('M0 162Q130 156 250 164T400 162V300H0z', '#72b94b') +
    // The washing line, drawn along the tops of the clothes.
    l('M74 164V106M234 164V106', WOOD, 4) +
    l('M66 109H82M226 109H242', WOOD, 3) +
    l('M74 110Q154 116 234 110', '#6b6450', 1.4) +
    // A path of flat stones from the cottage door.
    [
      [322, 176, 16],
      [310, 190, 17],
      [288, 206, 18],
      [262, 222, 19],
      [282, 240, 18],
      [262, 262, 21],
      [242, 284, 22],
      [280, 280, 18],
    ]
      .map(([x, y, s]) => e(x, y, s, s * 0.42, '#b9b1a0') + e(x - 1, y - 1.5, s * 0.86, s * 0.32, '#d6cfbf'))
      .join('') +
    // Vegetable beds.
    p('M0 230H106L122 246H0z', '#8a5f38') +
    l('M4 235H104M4 241H112', '#6b4626', 2) +
    [10, 30, 50, 70, 90].map((x) => l(`M${x} 239l-3-6M${x} 239v-8M${x} 239l3-6`, '#b6de7a', 1.7)).join('') +
    p('M0 272Q120 258 240 274T400 264V300H0z', '#549f3c') +
    meadow(170, 297, 66, 2609, '#3f8a30', ['#fff', '#f59ac0', '#ffd23f'])
  );
}

function backHarvest(): string {
  const rows = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => l(`M${-60 + i * 74} 300Q${70 + i * 40} 236 ${150 + i * 14} 184`, '#d29f36', 3)).join('');
  return (
    sky('#f4c987', '#f7d8a0', '#fbe8c2', '#fff6dcc0', 130, 2411) +
    p('M0 122Q70 88 160 108T400 98V300H0z', '#c4b25a') +
    l('M20 120Q60 104 96 104M40 126Q80 110 120 108M230 114Q300 100 370 104M240 124Q310 110 390 112', '#a8963f', 3) +
    hedge('M0 126Q70 96 160 114T400 106', '#a5762f', 7) +
    p('M0 142Q100 126 220 136T400 132V300H0z', '#dcae44') +
    scatter(60, 5051, (a, b) => {
      const x = round(a * 400);
      const y = round(146 + b * 34);
      return l(`M${x} ${y}v-6`, '#b8862a', 1.6);
    }) +
    p('M0 178Q120 166 240 176T400 172V300H0z', '#e6bd57') +
    rows +
    scatter(70, 8839, (a, b) => {
      const x = round(a * 400);
      const y = round(188 + b * 80);
      return l(`M${x} ${y}l-2-5M${x} ${y}l2-5`, '#c08c2a', 1.4);
    }) +
    p('M0 256Q100 244 210 262T400 250V300H0z', '#9aae45') +
    meadow(258, 298, 44, 3313, '#6f8a2c', ['#d9342b', '#fff', '#e8762c'])
  );
}

function backKitchen(): string {
  const tiles = Array.from({ length: 7 }, (_, row) =>
    Array.from({ length: 14 }, (_, col) => {
      const spread = 1 + row * 0.13;
      const w = 34 * spread;
      const x = 200 + (col - 7) * w;
      const y = 226 + row * 10 + row * row * 0.5;
      if ((row + col) % 2 === 0) {
        return p(`M${round(x)} ${round(y)}h${round(w)}l${round((col - 6) * 4.4)} ${round(11 + row)}h${round(-w * 1.13)}z`, '#d9a679');
      }
      return '';
    }).join(''),
  ).join('');
  const paper = Array.from({ length: 9 }, (_, row) =>
    Array.from({ length: 14 }, (_, col) => {
      const x = col * 30 + (row % 2) * 15;
      const y = 12 + row * 24;
      if ((row + col) % 3 === 0) {
        return flower(x, y, 6, '#e8a9a0', '#f7d58a');
      }
      return e(x - 2, y, 3.4, 1.6, '#b9cfa0', 35) + e(x + 3, y, 3.4, 1.6, '#b9cfa0', -35);
    }).join(''),
  ).join('');
  const shelf = (x: number, y: number, w: number) => r(x, y, w, 6, WOOD, 1) + r(x, y + 4, w, 2, DARK_WOOD) + l(`M${x + 10} ${y + 6}v8M${x + w - 10} ${y + 6}v8`, DARK_WOOD, 3);
  return (
    r(0, 0, SCENE_W, SCENE_H, '#faf0d8') +
    paper +
    // The window: the farm outside, curtains and a sill.
    r(128, 58, 126, 78, '#fffdf6', 2) +
    r(134, 64, 114, 68, '#a9d8ee') +
    c(158, 80, 8, '#ffd23f') +
    `<g transform="translate(196 70) scale(.5)">${c(14, 18, 11, '#fff')}${c(30, 13, 13, '#fff')}${c(48, 18, 10, '#fff')}${r(12, 15, 40, 13, '#fff', 6)}</g>` +
    p('M134 110Q164 98 194 106T248 102V132H134z', '#8cc85c') +
    p('M134 122Q180 114 248 120V132H134z', '#6eb548') +
    `<g transform="translate(196 90) scale(.28)">${barn(false)}</g>` +
    l('M191 64V132M134 98H248', '#fffdf6', 4) +
    p('M126 56H156Q152 92 128 118zM256 56H226Q230 92 254 118z', '#d9584a') +
    l('M134 58Q134 86 129 108M144 58Q142 84 134 100M248 58Q248 86 253 108M238 58Q240 84 248 100', '#b8402f', 1.6) +
    l('M120 55H262', DARK_WOOD, 4) +
    r(118, 132, 146, 6, '#fffdf6', 1) +
    r(118, 138, 146, 3, '#d8cdb4') +
    shelf(8, 118, 106) +
    shelf(8, 166, 106) +
    shelf(276, 138, 122) +
    l('M260 12H344', DARK_WOOD, 3) +
    // Boards along the bottom of the wall, and the floor.
    r(0, 186, SCENE_W, 40, '#cfe0d2') +
    Array.from({ length: 21 }, (_, i) => l(`M${i * 20} 188V224`, '#b3cab8', 1.6)).join('') +
    r(0, 184, SCENE_W, 4, '#a9c2af') +
    r(0, 224, SCENE_W, 76, '#f1d3ae') +
    tiles +
    e(238, 284, 132, 15, '#8fb0c9') +
    `<ellipse cx="238" cy="284" rx="118" ry="11" fill="none" stroke="#fffdf6" stroke-width="2.4" stroke-dasharray="7 5"/>` +
    // The table.
    r(126, 212, 9, 70, DARK_WOOD) +
    r(355, 212, 9, 70, DARK_WOOD) +
    r(118, 205, 254, 9, WOOD, 2) +
    p('M118 205H372V214Q363 224 354 214T336 214 318 214 300 214 282 214 264 214 246 214 228 214 210 214 192 214 174 214 156 214 138 214 118 214z', '#f4f1e6') +
    l('M118 208.5H372', '#d9584a', 2)
  );
}

function backSnow(): string {
  return (
    sky('#22355c', '#2f4778', '#46639a', '#ffffff30', 130, 6007) +
    scatter(46, 1213, (a, b) => c(round(a * 400), round(b * 104), round(0.7 + ((a * 7) % 1) * 0.9), '#ffffffc0')) +
    p('M0 118Q70 86 160 104T400 92V300H0z', '#8fa9cf') +
    hedge('M0 122Q70 92 160 110T400 100', '#5b7ba8', 7) +
    [
      [146, 108],
      [160, 112],
      [172, 114],
      [226, 112],
      [340, 104],
      [352, 102],
    ]
      .map(([x, y]) => p(`M${x} ${y - 16}l7 16h-14z`, '#3f6a72'))
      .join('') +
    p('M0 144Q100 126 210 138T400 132V300H0z', '#b9cfe8') +
    p('M0 172Q120 158 240 170T400 166V300H0z', '#d9e7f5') +
    fence(0, 60, 186, 16, '#7a5a3a', 18) +
    l('M0 173H60', '#fff', 3) +
    fence(330, 400, 188, 16, '#7a5a3a', 18) +
    l('M330 175H400', '#fff', 3) +
    // The lane from the cottage, and its tracks.
    p('M268 178H292Q290 214 214 246T150 300H60Q120 262 190 232T268 178z', '#c3d6ea') +
    l('M274 182Q266 216 196 244T92 298M284 184Q278 220 210 250T124 298', '#a5bdd8', 2) +
    p('M0 246Q90 232 170 254T400 240V300H0z', '#eef5fc') +
    l('M20 262q20-7 44 0M190 276q22-8 50 0M300 256q26-8 56 0M96 288q16-5 34 0M250 294q18-5 38 0M330 292q18-6 38 0', '#c3d6ea', 2.4) +
    scatter(30, 4447, (a, b) => {
      const x = round(a * 400);
      const y = round(184 + b * 112);
      return l(`M${x} ${y}h.1M${x + 6} ${y + 3}h.1`, '#a5bdd8', 2.6);
    })
  );
}

/** Snowflakes falling over the whole picture. */
function flakes(): string {
  return scatter(58, 9029, (a, b, i) => c(round(a * 400), round(b * 296), 1.1 + (i % 3) * 0.5, '#ffffffd0'));
}

const BACKDROPS: Readonly<Record<SceneId, () => string>> = {
  yard: backYard,
  pond: backPond,
  garden: backGarden,
  harvest: backHarvest,
  kitchen: backKitchen,
  snow: backSnow,
};

/** One thing, where it stands in the scene. */
export function itemArt(item: SceneItem): string {
  const [w, h] = KINDS[item.kind];
  const left = item.x - (w * item.s) / 2;
  const top = round(item.y - h * item.s);
  let place = `translate(${round(left)} ${top}) scale(${item.s})`;
  if (item.flip) {
    place = `translate(${round(left + w * item.s)} ${top}) scale(${-item.s} ${item.s})`;
  }
  return `<g transform="${place}">${ART[item.kind]}</g>`;
}

const drawn = new Map<SceneId, string>();

function backdrop(id: SceneId): string {
  let art = drawn.get(id);
  if (art === undefined) {
    art = BACKDROPS[id]();
    drawn.set(id, art);
  }
  return art;
}

/** A whole scene, as an SVG picture: as it is, or with the things given (Spot the Difference's changed ones). */
export function sceneSvg(id: SceneId, items: readonly SceneItem[] = SCENES[id]): string {
  let over = '';
  if (id === 'snow') {
    over = flakes();
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${SCENE_W * 4}" height="${SCENE_H * 4}" viewBox="0 0 ${SCENE_W} ${SCENE_H}">${backdrop(id)}${items.map(itemArt).join('')}${over}</svg>`;
}
