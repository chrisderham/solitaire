// Four in a Row's picture for the game picker: a small oak rack with red and cream counters and four
// red in a glowing diagonal. 64 x 64, transparent background.

const RED = '#b8412f';
const CREAM = '#f3ead2';
const SKY = '#cfe8f5';

/** Counters by column, bottom first: r red, c cream. The red diagonal rises from the bottom left. */
const COLUMNS: readonly string[] = ['r', 'cr', 'rcr', 'rrcr', 'rc'];
const DIAGONAL = new Set(['0,0', '1,1', '2,2', '3,3']);

export function fourRowArt(): string {
  const parts: string[] = [];
  parts.push('<rect x="7" y="7" width="50" height="50" rx="6" fill="#b97a38"/>');
  parts.push('<rect x="7" y="7" width="50" height="50" rx="6" fill="none" stroke="#7a4a1c" stroke-width="2"/>');
  for (let col = 0; col < 5; col++) {
    for (let row = 0; row < 5; row++) {
      const cx = 14 + col * 9;
      const cy = 50 - row * 9;
      const kind = COLUMNS[col][row];
      let fill = SKY;
      if (kind === 'r') {
        fill = RED;
      } else if (kind === 'c') {
        fill = CREAM;
      }
      parts.push(`<circle cx="${cx}" cy="${cy}" r="4" fill="${fill}" stroke="#5a3410" stroke-width="1"/>`);
      if (DIAGONAL.has(`${col},${row}`)) {
        parts.push(`<circle cx="${cx}" cy="${cy}" r="5.2" fill="none" stroke="#ffd23f" stroke-width="1.8"/>`);
      }
    }
  }
  return parts.join('');
}
