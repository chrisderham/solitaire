// Dots and Boxes' picture for the game picker: a small field of fence posts, with one red pen and one
// cream pen. Drawn on a 64 x 64 view box with a transparent background.

export function dotsArt(): string {
  const posts = [12, 32, 52];
  let post = '';
  for (const y of posts) {
    for (const x of posts) {
      post += `<circle cx="${x}" cy="${y}" r="4.6" fill="#8a5a2b" stroke="#4b2e12" stroke-width="1.4"/>
      <circle cx="${x - 1.2}" cy="${y - 1.2}" r="1.6" fill="#d9b17a"/>`;
    }
  }
  return `
    <rect x="14" y="14" width="16" height="16" fill="#b8412f"/>
    <rect x="18" y="18" width="8" height="8" rx="2" fill="#d9715d"/>
    <rect x="34" y="34" width="16" height="16" fill="#f3ead2"/>
    <rect x="38" y="38" width="8" height="8" rx="2" fill="#fffdf6"/>
    <g stroke="#c28a4a" stroke-width="4.4" stroke-linecap="round" fill="none">
      <path d="M12 12H32M12 32H32M12 12V32M32 12V32"/>
      <path d="M32 32H52M32 52H52M32 32V52M52 32V52"/>
      <path d="M32 12H52M12 52H32"/>
    </g>
    <g stroke="#7a4f22" stroke-width="1.2" stroke-linecap="round" fill="none" opacity="0.7">
      <path d="M12 12H32M12 32H32M32 32H52M32 52H52"/>
    </g>
    <g stroke="#e8e0cc" stroke-width="2" stroke-linecap="round" stroke-dasharray="1 5" fill="none">
      <path d="M52 12V32M12 32V52"/>
    </g>
    ${post}`;
}
