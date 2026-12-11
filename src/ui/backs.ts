// Farm card backs: flat, bold SVG pictures that still read at card size. The white rounded border
// comes from the card itself (see .back in styles.css), so each picture just fills a 5:7 box.

export type BackId = 'barn' | 'tractor' | 'sheep' | 'cow' | 'hen' | 'gingham' | 'photo';

export interface BackDesign {
  id: Exclude<BackId, 'photo'>;
  name: string;
  svg: string;
}

const W = 200;
const H = 280;

function svg(body: string): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid slice">${body}</svg>`;
}

const cloud = (x: number, y: number, s: number) =>
  `<g fill="#fff" transform="translate(${x} ${y}) scale(${s})"><circle cx="0" cy="8" r="13"/><circle cx="18" cy="0" r="17"/><circle cx="36" cy="8" r="12"/><rect x="0" y="8" width="36" height="13"/></g>`;

const BARN = svg(`
  <rect width="200" height="280" fill="#7cc6ec"/>
  <circle cx="160" cy="50" r="24" fill="#ffd23f"/>
  ${cloud(28, 40, 1)}
  <path d="M0 170C40 138 85 150 115 160S175 146 200 136V280H0Z" fill="#7cc35a"/>
  <rect x="158" y="128" width="26" height="100" fill="#cfd8dc"/>
  <path d="M158 128a13 13 0 0 1 26 0z" fill="#90a4ae"/>
  <path d="M158 150h26M158 175h26M158 200h26" stroke="#90a4ae" stroke-width="3"/>
  <path d="M46 232V150L65 115 100 98 135 115 154 150V232Z" fill="#c8102e"/>
  <path d="M40 154 63 112 100 93 137 112 160 154" fill="none" stroke="#fff" stroke-width="7" stroke-linejoin="round" stroke-linecap="round"/>
  <rect x="86" y="122" width="28" height="28" fill="#fff"/>
  <rect x="91" y="127" width="18" height="18" fill="#4a0d16"/>
  <rect x="91" y="137" width="18" height="8" fill="#f2c14e"/>
  <rect x="68" y="170" width="64" height="62" fill="#9e0b22" stroke="#fff" stroke-width="5"/>
  <path d="M68 170 132 232M132 170 68 232M100 170V232" stroke="#fff" stroke-width="5"/>
  <path d="M0 226C55 214 140 214 200 228V280H0Z" fill="#3f9a3a"/>
  <path d="M0 252C70 240 130 244 200 256V280H0Z" fill="#2f7f2e"/>
`);

const TRACTOR = svg(`
  <rect width="200" height="280" fill="#8fd3f4"/>
  ${cloud(120, 30, 1)}
  ${cloud(20, 62, 0.7)}
  <path d="M0 178C60 160 140 162 200 174V280H0Z" fill="#6cb74f"/>
  <rect y="208" width="200" height="72" fill="#8d5a2b"/>
  <path d="M0 218H200M0 234H200M0 254H200" stroke="#6b4220" stroke-width="6"/>
  <rect x="36" y="96" width="72" height="10" rx="3" fill="#8e1414"/>
  <rect x="42" y="104" width="58" height="76" fill="#d32f2f"/>
  <rect x="50" y="112" width="42" height="40" fill="#cdefff"/>
  <rect x="96" y="158" width="82" height="36" rx="7" fill="#d32f2f"/>
  <path d="M170 162v28" stroke="#8e1414" stroke-width="5"/>
  <rect x="134" y="124" width="8" height="36" fill="#333"/>
  <circle cx="68" cy="200" r="42" fill="#222"/>
  <circle cx="68" cy="200" r="42" fill="none" stroke="#111" stroke-width="8" stroke-dasharray="9 7"/>
  <circle cx="68" cy="200" r="19" fill="#cfd8dc"/>
  <circle cx="68" cy="200" r="7" fill="#555"/>
  <path d="M22 196a46 46 0 0 1 92 0" fill="none" stroke="#a31515" stroke-width="10"/>
  <circle cx="156" cy="214" r="24" fill="#222"/>
  <circle cx="156" cy="214" r="10" fill="#cfd8dc"/>
  <circle cx="156" cy="214" r="4" fill="#555"/>
`);

const SHEEP = svg(`
  <rect width="200" height="280" fill="#9ad7f5"/>
  <circle cx="40" cy="44" r="20" fill="#ffd23f"/>
  <path d="M0 150C50 126 120 132 200 146V280H0Z" fill="#7cc35a"/>
  <path d="M0 214C60 204 140 206 200 216V280H0Z" fill="#4f9e3a"/>
  <g transform="translate(-14 -24) scale(1.14)">
  <g fill="#222">
    <rect x="76" y="192" width="11" height="44" rx="4"/>
    <rect x="96" y="196" width="11" height="42" rx="4"/>
    <rect x="128" y="196" width="11" height="42" rx="4"/>
    <rect x="148" y="190" width="11" height="44" rx="4"/>
  </g>
  <g fill="#d8d8cf">
    <circle cx="74" cy="170" r="26"/><circle cx="96" cy="148" r="26"/><circle cx="124" cy="146" r="26"/>
    <circle cx="150" cy="160" r="26"/><circle cx="156" cy="186" r="24"/><circle cx="130" cy="202" r="24"/>
    <circle cx="100" cy="204" r="24"/><circle cx="76" cy="194" r="24"/>
  </g>
  <g fill="#fbfbf6">
    <ellipse cx="114" cy="176" rx="50" ry="34"/>
    <circle cx="74" cy="168" r="22"/><circle cx="96" cy="148" r="22"/><circle cx="124" cy="146" r="22"/>
    <circle cx="148" cy="160" r="22"/><circle cx="154" cy="184" r="20"/><circle cx="130" cy="198" r="20"/>
    <circle cx="100" cy="200" r="20"/><circle cx="78" cy="192" r="20"/>
  </g>
  <ellipse cx="38" cy="140" rx="14" ry="7" fill="#222" transform="rotate(-25 38 140)"/>
  <ellipse cx="74" cy="138" rx="14" ry="7" fill="#222" transform="rotate(25 74 138)"/>
  <ellipse cx="56" cy="162" rx="20" ry="27" fill="#222"/>
  <g fill="#fbfbf6"><circle cx="56" cy="134" r="11"/><circle cx="45" cy="139" r="8"/><circle cx="67" cy="139" r="8"/></g>
  <circle cx="48" cy="158" r="5" fill="#fff"/><circle cx="64" cy="158" r="5" fill="#fff"/>
  <circle cx="49" cy="159" r="2.5" fill="#222"/><circle cx="63" cy="159" r="2.5" fill="#222"/>
  <ellipse cx="56" cy="180" rx="6" ry="3" fill="#555"/>
  </g>
`);

const COW = svg(`
  <defs><clipPath id="cowhead"><path d="M60 72C60 38 140 38 140 72L147 150C149 176 132 190 100 190S51 176 53 150Z"/></clipPath>
  <clipPath id="cowbody"><path d="M10 280C20 222 58 204 100 204S180 222 190 280Z"/></clipPath></defs>
  <rect width="200" height="280" fill="#8ed0f2"/>
  <rect y="196" width="200" height="84" fill="#5daa45"/>
  <path d="M10 280C20 222 58 204 100 204S180 222 190 280Z" fill="#fff"/>
  <g clip-path="url(#cowbody)" fill="#1b1b1b"><ellipse cx="40" cy="250" rx="40" ry="34"/><ellipse cx="160" cy="236" rx="30" ry="22"/></g>
  <path d="M74 52C70 40 62 32 52 28M126 52C130 40 138 32 148 28" stroke="#efe0b0" stroke-width="9" stroke-linecap="round" fill="none"/>
  <ellipse cx="40" cy="86" rx="26" ry="13" fill="#1b1b1b" transform="rotate(-18 40 86)"/>
  <ellipse cx="160" cy="86" rx="26" ry="13" fill="#1b1b1b" transform="rotate(18 160 86)"/>
  <ellipse cx="38" cy="87" rx="14" ry="6" fill="#f3a2b2" transform="rotate(-18 38 87)"/>
  <ellipse cx="162" cy="87" rx="14" ry="6" fill="#f3a2b2" transform="rotate(18 162 87)"/>
  <path d="M60 72C60 38 140 38 140 72L147 150C149 176 132 190 100 190S51 176 53 150Z" fill="#fff"/>
  <g clip-path="url(#cowhead)" fill="#1b1b1b">
    <ellipse cx="74" cy="96" rx="26" ry="36"/>
    <ellipse cx="132" cy="56" rx="26" ry="16"/>
  </g>
  <circle cx="78" cy="106" r="10" fill="#fff"/><circle cx="79" cy="107" r="6" fill="#1b1b1b"/>
  <circle cx="122" cy="106" r="7" fill="#1b1b1b"/><circle cx="124" cy="104" r="2" fill="#fff"/>
  <ellipse cx="100" cy="166" rx="42" ry="27" fill="#f6a5b5"/>
  <ellipse cx="85" cy="166" rx="6" ry="9" fill="#8c3a4c"/><ellipse cx="115" cy="166" rx="6" ry="9" fill="#8c3a4c"/>
  <path d="M60 200Q100 214 140 200" stroke="#c8102e" stroke-width="8" fill="none"/>
  <path d="M90 206h20l5 22H85Z" fill="#f2b821"/><circle cx="100" cy="230" r="4" fill="#8a6500"/>
`);

const HEN = svg(`
  <rect width="200" height="280" fill="#9fd8f0"/>
  <rect y="214" width="200" height="66" fill="#f2c94c"/>
  <path d="M0 222h200M10 236l18-6M60 244l20-8M120 240l22-6M160 252l20-8M30 260l20-6" stroke="#d9a520" stroke-width="4"/>
  <ellipse cx="34" cy="246" rx="13" ry="16" fill="#fff6e8"/>
  <ellipse cx="170" cy="250" rx="13" ry="16" fill="#fff6e8"/>
  <path d="M92 210v26M116 210v26M84 238h18M108 238h18" stroke="#f08c00" stroke-width="6" stroke-linecap="round"/>
  <path d="M58 170 16 96 48 116 42 78 70 120 76 88 88 136Z" fill="#6d3510"/>
  <ellipse cx="102" cy="168" rx="60" ry="48" fill="#b5651d"/>
  <path d="M120 140C126 118 130 104 142 96L160 116C156 134 146 146 136 156Z" fill="#b5651d"/>
  <circle cx="146" cy="104" r="26" fill="#b5651d"/>
  <g fill="#e53935"><circle cx="133" cy="80" r="9"/><circle cx="146" cy="75" r="10"/><circle cx="159" cy="81" r="9"/></g>
  <path d="M168 100 190 108 168 116Z" fill="#f59f00"/>
  <ellipse cx="166" cy="126" rx="7" ry="11" fill="#e53935"/>
  <circle cx="152" cy="98" r="6" fill="#fff"/><circle cx="153" cy="98" r="3.5" fill="#1b1b1b"/>
  <ellipse cx="96" cy="166" rx="36" ry="24" fill="#d88a3e"/>
  <path d="M70 166q14 10 28 0M78 178q14 10 28 0" stroke="#a35a1c" stroke-width="4" fill="none"/>
`);

function gingham(): string {
  let stripes = '';
  for (let x = 0; x < W; x += 40) {
    stripes += `<rect x="${x + 10}" y="0" width="20" height="${H}"/>`;
  }
  for (let y = 0; y < H; y += 40) {
    stripes += `<rect x="0" y="${y + 10}" width="${W}" height="20"/>`;
  }
  return svg(`
    <rect width="200" height="280" fill="#fff"/>
    <g fill="#c8102e" fill-opacity="0.5">${stripes}</g>
    <circle cx="100" cy="140" r="44" fill="#fff8ec" stroke="#c8102e" stroke-width="6"/>
    <path d="M70 164V138L82 120 100 111 118 120 130 138V164Z" fill="#c8102e"/>
    <rect x="89" y="140" width="22" height="24" fill="#fff8ec"/>
    <path d="M89 140 111 164M111 140 89 164" stroke="#c8102e" stroke-width="3"/>
  `);
}

export const BACK_DESIGNS: readonly BackDesign[] = [
  { id: 'barn', name: 'Red barn', svg: BARN },
  { id: 'tractor', name: 'Tractor', svg: TRACTOR },
  { id: 'sheep', name: 'Sheep', svg: SHEEP },
  { id: 'cow', name: 'Friesian cow', svg: COW },
  { id: 'hen', name: 'Hen', svg: HEN },
  { id: 'gingham', name: 'Gingham', svg: gingham() },
];

export function svgUrl(markup: string): string {
  return `data:image/svg+xml,${encodeURIComponent(markup.replace(/\s+/g, ' ').trim())}`;
}

export function backUrl(id: BackId, photo: string | null): string {
  if (id === 'photo' && photo) {
    return photo;
  }
  const design = BACK_DESIGNS.find((d) => d.id === id) ?? BACK_DESIGNS[0];
  return svgUrl(design.svg);
}

/** Size the photo is cropped to: the card's 5:7 shape, enough pixels for a sharp tablet card. */
const PHOTO_W = 300;
const PHOTO_H = 420;

/**
 * Turns a chosen photo into a small JPEG data URL cropped to the card's shape (cover-fit,
 * centred), small enough to keep in localStorage.
 */
export async function photoToBack(file: File): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.decoding = 'async';
    img.src = url;
    await img.decode();
    const canvas = document.createElement('canvas');
    canvas.width = PHOTO_W;
    canvas.height = PHOTO_H;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('This device cannot draw pictures');
    }
    const scale = Math.max(PHOTO_W / img.naturalWidth, PHOTO_H / img.naturalHeight);
    const w = img.naturalWidth * scale;
    const h = img.naturalHeight * scale;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, (PHOTO_W - w) / 2, (PHOTO_H - h) / 2, w, h);
    return canvas.toDataURL('image/jpeg', 0.82);
  } finally {
    URL.revokeObjectURL(url);
  }
}
