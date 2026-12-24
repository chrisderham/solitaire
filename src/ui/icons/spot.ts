// Spot the Difference's picture in the game picker: two little farm pictures, one without its sun, and a ring.

function scene(x: number, sun: string): string {
  return (
    `<g transform="translate(${x} 15)"><rect width="25" height="34" rx="3" fill="#fffdf6"/><rect x="2" y="2" width="21" height="30" rx="1.5" fill="#8fd3f4"/>` +
    `<path d="M2 21Q10 15 23 19V30.5q0 1.5-1.5 1.5h-18Q2 32 2 30.5z" fill="#6cb74f"/>` +
    `<path d="M5 27V18.5l5-4 5 4V27z" fill="#c0261f"/><path d="M8.2 27v-5h3.6v5z" fill="#fff"/>${sun}</g>`
  );
}

export function spotArt(): string {
  return (
    scene(5, '<circle cx="17.5" cy="8.5" r="3.4" fill="#ffd23f"/>') +
    scene(34, '') +
    '<circle cx="51.5" cy="23.5" r="7.5" fill="none" stroke="#fff" stroke-width="4.4"/><circle cx="51.5" cy="23.5" r="7.5" fill="none" stroke="#d8124f" stroke-width="2.6"/>'
  );
}
