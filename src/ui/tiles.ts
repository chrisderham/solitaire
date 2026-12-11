// Mahjong tile pictures: eighteen farm things, drawn as SVG on a 100 × 100 grid so they look the
// same on every device. Each one has its own shape and colour so pairs are easy to spot.
// The order matches the tile kinds in core/mahjong.ts and the names in i18n.ts.

/** `count` copies of `make(angle)`, turned evenly around the centre of the picture. */
function around(count: number, make: (angle: number) => string): string {
  return Array.from({ length: count }, (_, i) => make((360 / count) * i)).join('');
}

/** An ear of wheat: a stalk with grains either side, leaning by `angle` degrees. */
function ear(angle: number): string {
  const grains = [16, 24, 32, 40]
    .map(
      (y) =>
        `<ellipse cx="45" cy="${y}" rx="4.5" ry="8" transform="rotate(-28 45 ${y})"/>` +
        `<ellipse cx="55" cy="${y}" rx="4.5" ry="8" transform="rotate(28 55 ${y})"/>`,
    )
    .join('');
  return (
    `<g transform="rotate(${angle} 50 92)">` +
    '<path d="M50 92V22" stroke="#b8862a" stroke-width="3.5" fill="none"/>' +
    `<g fill="#e3b33b" stroke="#b8862a" stroke-width="1.5">${grains}<ellipse cx="50" cy="10" rx="4.5" ry="8"/></g>` +
    '</g>'
  );
}

/** Woolly outline: each puff drawn twice, outlined then plain, so only the outside edge shows. */
function fleece(puffs: [number, number, number][]): string {
  const circles = puffs.map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}"/>`).join('');
  return `<g fill="#fff" stroke="#8d8d8d" stroke-width="5">${circles}</g><g fill="#fff">${circles}</g>`;
}

const PICTURES: readonly string[] = [
  // 0 Apple
  '<path d="M50 30c-8-6-31-9-35 14-4 21 10 45 25 47 4 1 7-2 10-2s6 3 10 2c15-2 29-26 25-47-4-23-27-20-35-14z" fill="#d9342b"/>' +
    '<path d="M50 31c0-8 2-15 7-19" stroke="#6b3e1e" stroke-width="5" fill="none" stroke-linecap="round"/>' +
    '<path d="M57 21c6-9 19-9 24-4-6 9-18 9-24 4z" fill="#4c9a2a"/>' +
    '<ellipse cx="32" cy="48" rx="5" ry="10" fill="#fff" opacity=".35"/>',
  // 1 Pear
  '<path d="M50 22c-9 0-11 9-11 17 0 9-17 15-17 33 0 15 13 22 28 22s28-7 28-22c0-18-17-24-17-33 0-8-2-17-11-17z" fill="#b5c43a"/>' +
    '<path d="M50 23c0-6 1-11 4-15" stroke="#6b3e1e" stroke-width="4" fill="none" stroke-linecap="round"/>' +
    '<path d="M53 15c5-7 16-7 20-3-5 7-15 7-20 3z" fill="#4c9a2a"/>' +
    '<ellipse cx="36" cy="70" rx="5" ry="10" fill="#fff" opacity=".3"/>',
  // 2 Carrot
  '<path d="M64 21c9-3 18 6 15 15L35 87c-6 6-17-4-11-11z" fill="#ef7d1a"/>' +
    '<path d="M47 47l8 6M37 60l8 6M57 34l7 5" stroke="#b85510" stroke-width="3" stroke-linecap="round"/>' +
    '<path d="M72 27 70 6M74 29 91 14M76 31l20-1" stroke="#3f8f2a" stroke-width="6" stroke-linecap="round"/>',
  // 3 Corn
  '<path d="M50 10c10 0 15 14 15 34s-5 36-15 36-15-16-15-36 5-34 15-34z" fill="#f4c430"/>' +
    '<path d="M37 26h26M35 38h30M35 50h30M37 62h26M44 12v66M56 12v66" stroke="#d29a12" stroke-width="2.5"/>' +
    '<path d="M50 94C29 90 20 62 28 36c5 20 11 36 22 44z" fill="#5aa832"/>' +
    '<path d="M50 94c21-4 30-32 22-58-5 20-11 36-22 44z" fill="#3f8f2a"/>',
  // 4 Pumpkin
  '<path d="M46 32c0-8 3-15 9-19l5 5c-4 4-7 8-7 14z" fill="#5b7a2a"/>' +
    '<ellipse cx="50" cy="60" rx="40" ry="29" fill="#ee8418"/>' +
    '<ellipse cx="50" cy="60" rx="19" ry="29" fill="#f6a03a"/>' +
    '<path d="M50 31v58M28 36c-9 12-9 36 0 48M72 36c9 12 9 36 0 48" stroke="#c4600c" stroke-width="3" fill="none"/>',
  // 5 Sunflower
  `<g fill="#f7c21b" stroke="#d9a10c" stroke-width="1.5">${around(14, (a) => `<ellipse cx="50" cy="19" rx="8" ry="17" transform="rotate(${a} 50 50)"/>`)}</g>` +
    '<circle cx="50" cy="50" r="18" fill="#6b3e1e"/>' +
    `<g fill="#4a2a12">${around(8, (a) => `<circle cx="50" cy="40" r="2.6" transform="rotate(${a} 50 50)"/>`)}<circle cx="50" cy="50" r="3"/></g>`,
  // 6 Eggs in a nest
  '<ellipse cx="37" cy="52" rx="17" ry="23" fill="#d8955a"/>' +
    '<ellipse cx="63" cy="55" rx="17" ry="23" fill="#f6ead2" stroke="#c9a77a" stroke-width="2"/>' +
    '<ellipse cx="31" cy="44" rx="4" ry="8" fill="#fff" opacity=".35"/>' +
    '<path d="M10 66c8 26 72 26 80 0-14 8-66 8-80 0z" fill="#9c6630"/>' +
    '<path d="M16 72c16 8 52 8 68 0M22 80c14 5 42 5 56 0" stroke="#7a4a1e" stroke-width="2.5" fill="none"/>',
  // 7 Chick
  '<path d="M42 86v8M60 86v8M38 94h8M56 94h8" stroke="#f08a1c" stroke-width="4" stroke-linecap="round"/>' +
    '<ellipse cx="54" cy="62" rx="29" ry="25" fill="#ffd93b"/>' +
    '<circle cx="38" cy="36" r="17" fill="#ffd93b"/>' +
    '<path d="M22 34 8 39l14 5z" fill="#f08a1c"/>' +
    '<circle cx="34" cy="31" r="3.5" fill="#222"/>' +
    '<path d="M58 56c10-1 19 5 21 13-10 1-17-4-21-13z" fill="#f0b81a"/>' +
    '<path d="M38 19c-2-6 2-10 6-9" stroke="#f0b81a" stroke-width="3.5" fill="none" stroke-linecap="round"/>',
  // 8 Cow
  '<path d="M32 24c-5-6-6-13-2-18M68 24c5-6 6-13 2-18" stroke="#d8c08a" stroke-width="6" fill="none" stroke-linecap="round"/>' +
    '<path d="M24 32C14 28 6 32 4 40c9 3 17 1 22-4z" fill="#fff" stroke="#333" stroke-width="2.5"/>' +
    '<path d="M76 32c10-4 18 0 20 8-9 3-17 1-22-4z" fill="#fff" stroke="#333" stroke-width="2.5"/>' +
    '<rect x="23" y="18" width="54" height="70" rx="25" fill="#fff" stroke="#333" stroke-width="2.5"/>' +
    '<path d="M52 19c13 0 24 5 25 18-9 6-21 3-24-6-1-4-1-9-1-12z" fill="#333"/>' +
    '<ellipse cx="50" cy="74" rx="23" ry="14" fill="#f4b6b6" stroke="#333" stroke-width="2"/>' +
    '<ellipse cx="42" cy="74" rx="3.5" ry="4.5" fill="#8a4a4a"/><ellipse cx="58" cy="74" rx="3.5" ry="4.5" fill="#8a4a4a"/>' +
    '<circle cx="38" cy="46" r="4.5" fill="#222"/><circle cx="62" cy="46" r="4.5" fill="#fff"/><circle cx="62" cy="46" r="4" fill="#222"/>',
  // 9 Pig
  '<path d="M25 30 17 7l24 13z" fill="#ee93a9"/><path d="M75 30l8-23-24 13z" fill="#ee93a9"/>' +
    '<circle cx="50" cy="53" r="35" fill="#f7b3c2"/>' +
    '<ellipse cx="50" cy="64" rx="17" ry="12" fill="#ee8fa6" stroke="#d46b86" stroke-width="2"/>' +
    '<ellipse cx="44" cy="64" rx="3.2" ry="5" fill="#a4475c"/><ellipse cx="56" cy="64" rx="3.2" ry="5" fill="#a4475c"/>' +
    '<circle cx="37" cy="43" r="4.5" fill="#222"/><circle cx="63" cy="43" r="4.5" fill="#222"/>' +
    '<ellipse cx="27" cy="58" rx="6" ry="4" fill="#f28da5" opacity=".7"/><ellipse cx="73" cy="58" rx="6" ry="4" fill="#f28da5" opacity=".7"/>',
  // 10 Sheep
  '<path d="M40 72v20M62 72v20" stroke="#333" stroke-width="7" stroke-linecap="round"/>' +
    fleece([
      [36, 44, 15],
      [54, 36, 16],
      [72, 44, 14],
      [80, 58, 12],
      [66, 68, 14],
      [46, 70, 14],
      [32, 62, 13],
      [56, 54, 18],
    ]) +
    '<ellipse cx="22" cy="48" rx="12" ry="15" fill="#3a3a3a"/>' +
    '<path d="M12 40c-6-2-10 0-11 4 4 2 8 2 12-1z" fill="#3a3a3a"/>' +
    '<circle cx="18" cy="45" r="2.8" fill="#fff"/><circle cx="26" cy="45" r="2.8" fill="#fff"/>',
  // 11 Grapes
  '<path d="M50 28V10" stroke="#6b3e1e" stroke-width="4.5" stroke-linecap="round"/>' +
    '<path d="M52 16c8-10 26-8 32 0-10 10-24 10-32 0z" fill="#4c9a2a"/>' +
    '<g fill="#7b3fa0" stroke="#5a2a7a" stroke-width="2">' +
    '<circle cx="32" cy="38" r="11"/><circle cx="50" cy="36" r="11"/><circle cx="68" cy="38" r="11"/>' +
    '<circle cx="41" cy="55" r="11"/><circle cx="59" cy="55" r="11"/>' +
    '<circle cx="50" cy="72" r="11"/><circle cx="50" cy="88" r="9"/></g>' +
    '<g fill="#fff" opacity=".35"><circle cx="28" cy="34" r="3"/><circle cx="46" cy="32" r="3"/><circle cx="64" cy="34" r="3"/>' +
    '<circle cx="37" cy="51" r="3"/><circle cx="55" cy="51" r="3"/><circle cx="46" cy="68" r="3"/></g>',
  // 12 Tree
  '<path d="M44 92V58h12v34z" fill="#8a5a2b"/>' +
    '<path d="M44 70 32 60M56 66l12-9" stroke="#8a5a2b" stroke-width="5" stroke-linecap="round"/>' +
    '<circle cx="30" cy="48" r="20" fill="#2f8a33"/><circle cx="70" cy="48" r="20" fill="#2f8a33"/>' +
    '<circle cx="50" cy="32" r="25" fill="#3fa043"/>' +
    '<circle cx="50" cy="54" r="19" fill="#3fa043"/>' +
    '<circle cx="40" cy="26" r="7" fill="#fff" opacity=".2"/>',
  // 13 Tractor
  '<path d="M66 40V22" stroke="#444" stroke-width="5" stroke-linecap="round"/>' +
    '<path d="M18 22h28v26" stroke="#2f7a2c" stroke-width="5" fill="none" stroke-linejoin="round"/>' +
    '<rect x="20" y="26" width="24" height="18" fill="#bfe3f2"/>' +
    '<path d="M14 46h76v16c0 3-2 5-5 5H14z" fill="#3f9a3a"/>' +
    '<rect x="46" y="38" width="40" height="10" rx="3" fill="#3f9a3a"/>' +
    '<circle cx="32" cy="70" r="21" fill="#2b2b2b"/><circle cx="32" cy="70" r="9" fill="#f4c430"/>' +
    '<circle cx="78" cy="78" r="13" fill="#2b2b2b"/><circle cx="78" cy="78" r="5.5" fill="#f4c430"/>',
  // 14 Milk churn
  '<path d="M38 28h24v8l9 10v40c0 4-4 7-8 7H37c-4 0-8-3-8-7V46l9-10z" fill="#c3ced6" stroke="#6f7f8a" stroke-width="2.5"/>' +
    '<rect x="34" y="16" width="32" height="12" rx="4" fill="#8e9ea8" stroke="#6f7f8a" stroke-width="2"/>' +
    '<path d="M29 52h42M29 80h42" stroke="#6f7f8a" stroke-width="3"/>' +
    '<path d="M29 48c-11-1-13 14-2 16M71 48c11-1 13 14 2 16" stroke="#6f7f8a" stroke-width="4.5" fill="none" stroke-linecap="round"/>' +
    '<path d="M50 58c4 6 7 10 7 13a7 7 0 0 1-14 0c0-3 3-7 7-13z" fill="#3a83c8"/>',
  // 15 Wheat
  ear(-20) + ear(20) + ear(0) + '<path d="M40 76h20" stroke="#8a5a2b" stroke-width="6" stroke-linecap="round"/>',
  // 16 Watering can
  '<path d="M64 56 86 30" stroke="#3a83c8" stroke-width="8" stroke-linecap="round"/>' +
    '<path d="M80 22l14-6 3 16z" fill="#2f6aa3"/>' +
    '<path d="M32 44c0-17 28-17 28 0" stroke="#2f6aa3" stroke-width="6" fill="none"/>' +
    '<path d="M22 44h46v40c0 4-3 7-7 7H29c-4 0-7-3-7-7z" fill="#3a83c8"/>' +
    '<path d="M22 54h46" stroke="#2f6aa3" stroke-width="3"/>' +
    '<g fill="#7fb8e8"><circle cx="93" cy="42" r="2.8"/><circle cx="87" cy="48" r="2.8"/><circle cx="95" cy="52" r="2.8"/></g>',
  // 17 Barn
  '<path d="M12 46 50 17l38 29v44H12z" fill="#c8312b"/>' +
    '<path d="M8 48 50 15l42 33" stroke="#fff" stroke-width="5" fill="none" stroke-linejoin="round" stroke-linecap="round"/>' +
    '<rect x="35" y="56" width="30" height="34" fill="#fff"/>' +
    '<rect x="39" y="60" width="22" height="30" fill="#a82722"/>' +
    '<path d="M39 60l22 30M61 60 39 90" stroke="#fff" stroke-width="3.5"/>' +
    '<rect x="43" y="32" width="14" height="12" fill="#fff"/><rect x="46" y="35" width="8" height="6" fill="#7a1f1b"/>',
];

export const TILE_PICTURES = PICTURES.length;

/** One hidden <svg> with a <symbol> per tile picture, referenced by every tile. */
export function tileSymbolsSvg(): string {
  const symbols = PICTURES.map((art, kind) => `<symbol id="tile-${kind}" viewBox="0 0 100 100">${art}</symbol>`).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="0" height="0" style="position:absolute" aria-hidden="true">${symbols}</svg>`;
}

export function tileIcon(kind: number): string {
  return `<svg class="tile-pic" viewBox="0 0 100 100" aria-hidden="true"><use href="#tile-${kind}"/></svg>`;
}
