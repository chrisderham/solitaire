// The "Well done!" picture: a farm-show first-prize rosette over a farmyard, with bunting.

function bunting(): string {
  const colours = ['#c8102e', '#ffd23f', '#2f7fc1', '#ffffff', '#3f9a3a'];
  let flags = '';
  for (let i = 0; i < 13; i++) {
    const x = 6 + i * 30;
    const y = 10 + Math.sin((i / 12) * Math.PI) * 14;
    flags += `<path d="M${x} ${y} h26 l-13 24z" fill="${colours[i % colours.length]}" stroke="#7a5230" stroke-width="1"/>`;
  }
  return `<path d="M0 8 Q200 40 400 8" fill="none" stroke="#7a5230" stroke-width="2"/>${flags}`;
}

function rosette(cx: number, cy: number): string {
  let petals = '';
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * Math.PI * 2;
    petals += `<circle cx="${(cx + Math.cos(a) * 52).toFixed(1)}" cy="${(cy + Math.sin(a) * 52).toFixed(1)}" r="14"/>`;
  }
  return `
    <path d="M${cx - 10} ${cy + 20} L${cx - 40} ${cy + 118} L${cx - 26} ${cy + 108} L${cx - 18} ${cy + 124} L${cx + 6} ${cy + 26}Z" fill="#b0001e"/>
    <path d="M${cx + 10} ${cy + 20} L${cx + 40} ${cy + 118} L${cx + 26} ${cy + 108} L${cx + 18} ${cy + 124} L${cx - 6} ${cy + 26}Z" fill="#d0102e"/>
    <g fill="#a3001c">${petals}</g>
    <circle cx="${cx}" cy="${cy}" r="54" fill="#d0102e"/>
    <circle cx="${cx}" cy="${cy}" r="40" fill="#fff" />
    <circle cx="${cx}" cy="${cy}" r="34" fill="#f6c945"/>
    <text x="${cx}" y="${cy + 11}" text-anchor="middle" font-family="Georgia, 'Times New Roman', serif" font-weight="700" font-size="30" fill="#8a0018">1st</text>`;
}

export const WIN_SCENE = `
<svg viewBox="0 0 400 230" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="A first prize rosette over a farmyard">
  <rect width="400" height="230" rx="18" fill="#8fd3f4"/>
  <g class="sun">
    <circle cx="340" cy="62" r="24" fill="#ffd23f"/>
    <g stroke="#ffd23f" stroke-width="5" stroke-linecap="round">
      <path d="M340 26v-12M340 98v12M304 62h-12M376 62h12M315 37l-8-8M365 87l8 8M365 37l8-8M315 87l-8 8"/>
    </g>
  </g>
  <path d="M0 160C80 128 160 140 230 152S340 130 400 124V230H0Z" fill="#7cc35a"/>
  <g transform="translate(28 96) scale(0.62)">
    <path d="M46 132V50L65 15 100 -2 135 15 154 50V132Z" fill="#c8102e"/>
    <path d="M40 54 63 12 100 -7 137 12 160 54" fill="none" stroke="#fff" stroke-width="7" stroke-linejoin="round" stroke-linecap="round"/>
    <rect x="68" y="70" width="64" height="62" fill="#9e0b22" stroke="#fff" stroke-width="5"/>
    <path d="M68 70 132 132M132 70 68 132" stroke="#fff" stroke-width="5"/>
  </g>
  <g transform="translate(300 150) scale(0.5)">
    <path d="M58 70 16 -4 48 16 42 -22 70 20 76 -12 88 36Z" fill="#6d3510"/>
    <ellipse cx="102" cy="68" rx="60" ry="48" fill="#b5651d"/>
    <circle cx="146" cy="4" r="26" fill="#b5651d"/>
    <path d="M120 40C126 18 130 4 142 -4L160 16C156 34 146 46 136 56Z" fill="#b5651d"/>
    <g fill="#e53935"><circle cx="133" cy="-20" r="9"/><circle cx="146" cy="-25" r="10"/><circle cx="159" cy="-19" r="9"/></g>
    <path d="M168 0 190 8 168 16Z" fill="#f59f00"/>
    <circle cx="152" cy="-2" r="5" fill="#1b1b1b"/>
    <path d="M92 110v22M116 110v22" stroke="#f08c00" stroke-width="7" stroke-linecap="round"/>
  </g>
  <path d="M0 196C90 184 300 186 400 198V230H0Z" fill="#3f9a3a"/>
  ${bunting()}
  ${rosette(200, 92)}
</svg>`;
