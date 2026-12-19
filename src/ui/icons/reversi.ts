// The picture for Reversi in the game picker: a corner of the green board with dark and light discs, one
// of them halfway through turning over. Drawn for a 64 x 64 viewBox on a transparent background.

export function reversiArt(): string {
  return `
    <rect x="6" y="6" width="52" height="52" rx="6" fill="#8a5a2b"/>
    <rect x="10" y="10" width="44" height="44" rx="3" fill="#3f8a4a"/>
    <path d="M32 10V54M10 32H54" stroke="#2c6a38" stroke-width="1.5"/>
    <circle cx="21" cy="21" r="9" fill="#2b2b30"/>
    <circle cx="21" cy="21" r="9" fill="none" stroke="#55555c" stroke-width="1.5"/>
    <circle cx="43" cy="21" r="9" fill="#f6f0e0"/>
    <circle cx="43" cy="21" r="9" fill="none" stroke="#c9bfa4" stroke-width="1.5"/>
    <ellipse cx="21" cy="43" rx="4" ry="9" fill="#2b2b30"/>
    <ellipse cx="21" cy="43" rx="4" ry="9" fill="none" stroke="#9a9a9f" stroke-width="1.5"/>
    <circle cx="43" cy="43" r="9" fill="#2b2b30"/>
    <circle cx="43" cy="43" r="9" fill="none" stroke="#55555c" stroke-width="1.5"/>
  `;
}
