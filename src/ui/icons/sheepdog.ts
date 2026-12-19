// Sheepdog's picture for the game picker: the collie on the grass, leading a curved line of three sheep,
// with a loose sheep ahead. 64 × 64, transparent outside the grass.

/** A sheep centred on (x, y), its face pointing `angle` degrees clockwise from right. */
function sheep(x: number, y: number, angle: number): string {
  return (
    `<g transform="translate(${x} ${y}) rotate(${angle})">` +
    `<circle cx="-2.5" cy="-3.5" r="4.6" fill="#fffaf0" stroke="#c9bb97" stroke-width="1"/>` +
    `<circle cx="-2.5" cy="3.5" r="4.6" fill="#fffaf0" stroke="#c9bb97" stroke-width="1"/>` +
    `<circle cx="0" cy="0" r="5.6" fill="#fffaf0" stroke="#c9bb97" stroke-width="1"/>` +
    `<circle cx="-4" cy="0" r="4" fill="#fffaf0"/>` +
    `<ellipse cx="5.8" cy="0" rx="3.4" ry="2.9" fill="#2f2a26"/>` +
    `<ellipse cx="4.6" cy="-3.2" rx="1.6" ry="1" fill="#2f2a26"/>` +
    `<ellipse cx="4.6" cy="3.2" rx="1.6" ry="1" fill="#2f2a26"/>` +
    `</g>`
  );
}

/** The collie from above, centred on (x, y), its head pointing `angle` degrees clockwise from right. */
function collie(x: number, y: number, angle: number): string {
  return (
    `<g transform="translate(${x} ${y}) rotate(${angle}) scale(1.15)">` +
    `<path d="M-9 0 Q-13 -3 -12 -6" fill="none" stroke="#1d2a20" stroke-width="2.6" stroke-linecap="round"/>` +
    `<ellipse cx="-2" cy="0" rx="8.5" ry="5.4" fill="#fffdf6" stroke="#1d2a20" stroke-width="1"/>` +
    `<ellipse cx="-4" cy="0" rx="5" ry="5.2" fill="#1d2a20"/>` +
    `<circle cx="7" cy="0" r="4.6" fill="#1d2a20"/>` +
    `<path d="M7 -2 L12.5 0 L7 2 Z" fill="#fffdf6"/>` +
    `<ellipse cx="5.4" cy="-5" rx="2.3" ry="1.5" fill="#3d3d3a"/>` +
    `<ellipse cx="5.4" cy="5" rx="2.3" ry="1.5" fill="#3d3d3a"/>` +
    `<circle cx="12.6" cy="0" r="1" fill="#1d2a20"/>` +
    `</g>`
  );
}

export function sheepdogArt(): string {
  let out = `<rect x="5" y="5" width="54" height="54" rx="6" fill="#7ea54d"/>`;
  // Mown stripes.
  out += `<rect x="5" y="5" width="54" height="13.5" fill="#6f973f" opacity="0.7"/>`;
  out += `<rect x="5" y="32" width="54" height="13.5" fill="#6f973f" opacity="0.7"/>`;
  // The line, tail first, then the dog in front of it.
  out += sheep(14, 28, 80);
  out += sheep(19, 42, 40);
  out += sheep(31, 49, 10);
  out += collie(46, 46, -20);
  // The loose sheep ahead.
  out += sheep(46, 17, 90);
  return out;
}
