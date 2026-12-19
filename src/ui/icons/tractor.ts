// Tractor Jam's picture for the game picker: a little yard with a fence, the red tractor heading for the gap
// on the right, and a couple of other vehicles beside it. Drawn on a 64 x 64 grid, background left clear.

export function tractorArt(): string {
  return `
    <rect x="5" y="5" width="54" height="54" rx="5" fill="#e9d08a" stroke="#8a5a2b" stroke-width="4"/>
    <rect x="52" y="23" width="10" height="18" fill="#e9d08a"/>
    <rect x="50" y="20" width="4" height="4" rx="1" fill="#6b4220"/>
    <rect x="50" y="40" width="4" height="4" rx="1" fill="#6b4220"/>
    <rect x="9" y="10" width="30" height="12" rx="4" fill="#3f78c4"/>
    <rect x="28" y="12" width="7" height="8" rx="2" fill="#cfe8f6"/>
    <rect x="9" y="42" width="30" height="12" rx="4" fill="#f08a24"/>
    <rect x="9" y="47" width="14" height="3" fill="#7a4a12"/>
    <rect x="8" y="26" width="32" height="12" rx="4" fill="#b8412f"/>
    <rect x="9" y="22.5" width="12" height="5" rx="2" fill="#1d1d1d"/>
    <rect x="9" y="36.5" width="12" height="5" rx="2" fill="#1d1d1d"/>
    <rect x="31" y="25" width="6" height="3" rx="1.5" fill="#1d1d1d"/>
    <rect x="31" y="36" width="6" height="3" rx="1.5" fill="#1d1d1d"/>
    <rect x="16" y="28" width="11" height="8" rx="2" fill="#cfe8f6"/>
    <path d="M44 28 L52 32 L44 36 Z" fill="#ffd23f" stroke="#a67c00" stroke-width="1.5" stroke-linejoin="round"/>
    <path d="M54 28 L60 32 L54 36" fill="none" stroke="#ffd23f" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
  `;
}
