// The picture for Backgammon in the game picker: two points (one dark, one straw) with a barn-red and a cream
// checker standing on them, and two dice above. Drawn for a 64 x 64 viewBox on a transparent background.

export function backgammonArt(): string {
  return `
    <path d="M6 59L30 59L18 30Z" fill="#6a4426"/>
    <path d="M34 59L58 59L46 30Z" fill="#ecd9a6"/>
    <circle cx="18" cy="50" r="9" fill="#b8412f"/>
    <circle cx="18" cy="50" r="9" fill="none" stroke="#f0a090" stroke-width="2"/>
    <circle cx="18" cy="50" r="4" fill="none" stroke="#8f2f20" stroke-width="1.5"/>
    <circle cx="46" cy="50" r="9" fill="#f3ead2"/>
    <circle cx="46" cy="50" r="9" fill="none" stroke="#8a6a3a" stroke-width="2"/>
    <circle cx="46" cy="50" r="4" fill="none" stroke="#cdbf98" stroke-width="1.5"/>
    <rect x="8" y="7" width="22" height="22" rx="4" fill="#fffdf6" stroke="#3a2a1a" stroke-width="2"/>
    <circle cx="14.5" cy="13.5" r="2.4" fill="#1d2a20"/>
    <circle cx="23.5" cy="13.5" r="2.4" fill="#1d2a20"/>
    <circle cx="19" cy="18" r="2.4" fill="#1d2a20"/>
    <circle cx="14.5" cy="22.5" r="2.4" fill="#1d2a20"/>
    <circle cx="23.5" cy="22.5" r="2.4" fill="#1d2a20"/>
    <rect x="35" y="9" width="22" height="22" rx="4" fill="#fffdf6" stroke="#3a2a1a" stroke-width="2"/>
    <circle cx="41.5" cy="15.5" r="2.4" fill="#1d2a20"/>
    <circle cx="50.5" cy="15.5" r="2.4" fill="#1d2a20"/>
    <circle cx="41.5" cy="20" r="2.4" fill="#1d2a20"/>
    <circle cx="50.5" cy="20" r="2.4" fill="#1d2a20"/>
    <circle cx="41.5" cy="24.5" r="2.4" fill="#1d2a20"/>
    <circle cx="50.5" cy="24.5" r="2.4" fill="#1d2a20"/>
  `;
}
