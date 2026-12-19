// The picture for Dominoes in the game picker: three dominoes in a line that turns a corner, the middle one a
// double lying across. Drawn for a 64 x 64 viewBox on a transparent background.

/** Pip positions on a 3 x 3 grid, by cell (0..8, row by row), for each number. */
const CELLS: readonly (readonly number[])[] = [
  [],
  [4],
  [0, 8],
  [0, 4, 8],
  [0, 2, 6, 8],
  [0, 2, 4, 6, 8],
  [0, 2, 3, 5, 6, 8],
];

/** The dots of one half of a domino, in a square of `size` whose top left is (x, y). */
function pips(x: number, y: number, size: number, n: number): string {
  let out = '';
  for (const cell of CELLS[n]) {
    const cx = x + size * (0.25 + 0.25 * (cell % 3));
    const cy = y + size * (0.25 + 0.25 * Math.floor(cell / 3));
    out += `<circle cx="${cx}" cy="${cy}" r="2.2" fill="#1d2a20"/>`;
  }
  return out;
}

export function dominoesArt(): string {
  return `
    <rect x="4" y="8" width="36" height="18" rx="4" fill="#fffdf6" stroke="#3a2a1a" stroke-width="2"/>
    <line x1="22" y1="11" x2="22" y2="23" stroke="#3a2a1a" stroke-width="1.5"/>
    ${pips(4, 8, 18, 2)}
    ${pips(22, 8, 18, 4)}
    <rect x="41" y="8" width="18" height="34" rx="4" fill="#fffdf6" stroke="#3a2a1a" stroke-width="2"/>
    <line x1="44" y1="25" x2="56" y2="25" stroke="#3a2a1a" stroke-width="1.5"/>
    ${pips(41, 8, 17, 4)}
    ${pips(41, 25, 17, 4)}
    <rect x="23" y="44" width="36" height="18" rx="4" fill="#fffdf6" stroke="#3a2a1a" stroke-width="2"/>
    <line x1="41" y1="47" x2="41" y2="59" stroke="#3a2a1a" stroke-width="1.5"/>
    ${pips(23, 44, 18, 1)}
    ${pips(41, 44, 18, 4)}
  `;
}
