// Corn Maze's picture for the game picker: a ring of path round a block of hedge, with corn along it,
// a chilli in one corner, the hen at the bottom and a fox coming round the top. Drawn on a 64 x 64 grid.

import { CHILLI_ART, FOX_ART, HEN_ART } from '../corn-art';

/** A corn kernel centred on (x, y). */
function kernel(x: number, y: number): string {
  return `<ellipse cx="${x}" cy="${y}" rx="2.2" ry="2.8" fill="#f5c542" stroke="#b8860b" stroke-width=".8"/>`;
}

export function cornArt(): string {
  const kernels = [
    kernel(24, 15),
    kernel(32, 15),
    kernel(15, 24),
    kernel(15, 32),
    kernel(15, 40),
    kernel(49, 25),
    kernel(49, 33),
    kernel(40, 49),
  ];
  return `
    <rect x="2" y="2" width="60" height="60" rx="9" fill="#3f7a2f"/>
    <rect x="7" y="7" width="50" height="50" rx="5" fill="#dcc48e"/>
    <rect x="23" y="23" width="18" height="18" rx="5" fill="#3f7a2f"/>
    <rect x="26" y="26" width="12" height="12" rx="3" fill="#5c9a43"/>
    ${kernels.join('')}
    <svg x="42" y="41" width="14" height="14" viewBox="0 0 20 20">${CHILLI_ART}</svg>
    <g transform="translate(22 48) scale(.82)">${HEN_ART}</g>
    <g transform="translate(46 15) scale(-.82 .82)">${FOX_ART}</g>
  `;
}
