// The game picker's picture for Nine Men's Morris: three squares joined across the middles, burnt into
// wood, with three red counters in a row and a few cream ones. 64 x 64, no background.

export function morrisArt(): string {
  const ink = '#3b230f';
  const red = '#b8412f';
  const redRim = '#e08a76';
  const cream = '#f3ead2';
  const creamRim = '#8a6a3d';
  const counter = (x: number, y: number, fill: string, rim: string): string =>
    `<circle cx="${x}" cy="${y}" r="5.2" fill="${fill}" stroke="${rim}" stroke-width="1.6"/>`;
  return `
    <rect x="5" y="5" width="54" height="54" rx="5" fill="#c99556"/>
    <path d="M5 21h54M5 37h54M5 49h54" stroke="#a9763a" stroke-width="1" opacity="0.6"/>
    <g fill="none" stroke="${ink}" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round">
      <rect x="9" y="9" width="46" height="46"/>
      <rect x="17" y="17" width="30" height="30"/>
      <rect x="25" y="25" width="14" height="14"/>
      <path d="M32 9v16M32 39v16M9 32h16M39 32h16"/>
    </g>
    <g fill="${ink}">
      <circle cx="9" cy="9" r="1.6"/><circle cx="55" cy="55" r="1.6"/><circle cx="9" cy="55" r="1.6"/>
      <circle cx="17" cy="47" r="1.6"/><circle cx="47" cy="47" r="1.6"/><circle cx="25" cy="39" r="1.6"/>
      <circle cx="39" cy="39" r="1.6"/><circle cx="25" cy="25" r="1.6"/><circle cx="39" cy="25" r="1.6"/>
    </g>
    ${counter(9, 32, red, redRim)}
    ${counter(9, 9, red, redRim)}
    ${counter(9, 55, red, redRim)}
    ${counter(32, 9, cream, creamRim)}
    ${counter(55, 9, cream, creamRim)}
    ${counter(32, 17, cream, creamRim)}
    ${counter(47, 47, cream, creamRim)}
    ${counter(32, 55, red, redRim)}
  `;
}
