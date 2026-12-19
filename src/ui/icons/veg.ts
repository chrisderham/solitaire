// Veg Patch's picture for the game picker: a corner of the patch, three by three, with a line of three
// tomatoes glowing as it's picked. Drawn on a 64 x 64 grid, background left clear.

import { VEG_ART } from '../veg-art';

/** The vegetable in each square, row by row; the middle row is the line of tomatoes. */
const PATCH = [1, 3, 2, 0, 0, 0, 4, 2, 1];

export function vegArt(): string {
  const pieces = PATCH.map((kind, i) => {
    const x = 5 + (i % 3) * 18;
    const y = 5 + Math.floor(i / 3) * 18;
    return `<svg x="${x}" y="${y}" width="18" height="18" viewBox="0 0 40 40">${VEG_ART[kind]}</svg>`;
  });
  return `
    <rect x="2" y="2" width="60" height="60" rx="8" fill="#a8743f"/>
    <rect x="5" y="5" width="54" height="54" rx="5" fill="#dcbd90"/>
    <rect x="4" y="22" width="56" height="20" rx="10" fill="#fff3b0" opacity=".85"/>
    ${pieces.join('')}
  `;
}
