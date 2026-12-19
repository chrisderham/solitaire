// Noughts and Crosses' picture for the game picker: a small wooden grid with red crosses and cream noughts
// and a glowing line of three crosses. 64 x 64, transparent background.

const RED = '#b8412f';
const CREAM = '#f3ead2';
const BROWN = '#5a3410';
const GOLD = '#ffd23f';

/** The marks by square, row by row: x her cross, o the computer's nought. The crosses win down the diagonal. */
const MARKS = 'xo.' + 'oxo' + '.ox';

export function noughtsArt(): string {
  const parts: string[] = [];
  parts.push('<rect x="6" y="6" width="52" height="52" rx="6" fill="#b97a38"/>');
  parts.push('<rect x="6" y="6" width="52" height="52" rx="6" fill="none" stroke="#7a4a1c" stroke-width="2"/>');
  // The grid lines, burnt into the wood.
  for (const at of [23, 41]) {
    parts.push(`<line x1="${at}" y1="11" x2="${at}" y2="53" stroke="${BROWN}" stroke-width="3" stroke-linecap="round"/>`);
    parts.push(`<line x1="11" y1="${at}" x2="53" y2="${at}" stroke="${BROWN}" stroke-width="3" stroke-linecap="round"/>`);
  }
  // The glowing line, under the marks.
  parts.push(`<line x1="14" y1="14" x2="50" y2="50" stroke="${GOLD}" stroke-width="7" stroke-linecap="round" opacity="0.85"/>`);
  for (let i = 0; i < 9; i++) {
    const cx = 14 + (i % 3) * 18;
    const cy = 14 + Math.floor(i / 3) * 18;
    const mark = MARKS[i];
    if (mark === 'x') {
      parts.push(
        `<path d="M${cx - 5} ${cy - 5}L${cx + 5} ${cy + 5}M${cx + 5} ${cy - 5}L${cx - 5} ${cy + 5}" stroke="${RED}" stroke-width="4.5" stroke-linecap="round" fill="none"/>`,
      );
    } else if (mark === 'o') {
      parts.push(`<circle cx="${cx}" cy="${cy}" r="5.5" fill="none" stroke="${BROWN}" stroke-width="5.5"/>`);
      parts.push(`<circle cx="${cx}" cy="${cy}" r="5.5" fill="none" stroke="${CREAM}" stroke-width="3.5"/>`);
    }
  }
  return parts.join('');
}
