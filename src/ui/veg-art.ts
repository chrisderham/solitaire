// Veg Patch's vegetables, drawn on a 40 x 40 grid: one picture per kind, in kind order (tomato,
// carrot, sweetcorn, cabbage, aubergine, cauliflower, potato). Each has its own colour and its own
// shape, and a dark outline so it stands out on the soil whatever its colour. Used by the game
// (veg-view.ts makes them into symbols) and by its picture in the game picker.

const LINE = 'stroke="#3a2a1c" stroke-width="1.6" stroke-linejoin="round"';
const LEAF = 'fill="#4f9a3a" stroke="#1f4d1d" stroke-width="1.1" stroke-linejoin="round"';
const SHADOW = '<ellipse cx="20" cy="36.6" rx="11" ry="2.4" fill="#000" opacity=".18"/>';

const TOMATO = `${SHADOW}
  <circle cx="20" cy="23" r="13.4" fill="#e0412f" ${LINE}/>
  <ellipse cx="14.4" cy="18.6" rx="3.6" ry="2.3" fill="#fff" opacity=".45" transform="rotate(-32 14.4 18.6)"/>
  <path d="M20 10.6 22.6 7.4 22.9 11.4 27.6 10.6 23.9 13.6 25.8 16.9 21 14.9 17.4 17.6 17.9 13.8 12.6 12.6 17.5 11.6 16.6 7.6Z" ${LEAF}/>
  <path d="M20.2 10.8 20.8 6" stroke="#3f6f2a" stroke-width="2" stroke-linecap="round"/>`;

const CARROT = `${SHADOW}
  <ellipse cx="15.6" cy="7.4" rx="2.2" ry="5" transform="rotate(-28 15.6 7.4)" ${LEAF}/>
  <ellipse cx="24.4" cy="7.4" rx="2.2" ry="5" transform="rotate(28 24.4 7.4)" ${LEAF}/>
  <ellipse cx="20" cy="6.2" rx="2.3" ry="5.4" ${LEAF}/>
  <path d="M12.6 13.4C12.6 10.6 27.4 10.6 27.4 13.4L21.6 35.2C21.1 36.9 18.9 36.9 18.4 35.2Z" fill="#f08a24" ${LINE}/>
  <path d="M15 17.6h4M21.6 21.4h3.6M16.4 25.4h3.2M20.2 29.6h2.2" stroke="#b85d10" stroke-width="1.3" stroke-linecap="round"/>`;

const CORN = `${SHADOW}
  <ellipse cx="20" cy="19.6" rx="7.4" ry="13.4" fill="#f6c935" ${LINE}/>
  <path d="M15.2 11.6h9.6M13.6 15.6h12.8M13 19.6h14M13.4 23.6h13.2M14.8 27.6h10.4M20 6.8v24.8M16.4 8.8v21.4M23.6 8.8v21.4" stroke="#cf9a12" stroke-width="1" fill="none"/>
  <path d="M20 37C10.4 34.4 8.4 24 11.4 14.6 13.2 24.4 16.4 30.2 21.6 33.4Z" fill="#7cb342" ${LINE}/>
  <path d="M20 37C29.6 34.4 31.6 24 28.6 14.6 26.8 24.4 23.6 30.2 18.4 33.4Z" fill="#8bc34a" ${LINE}/>`;

const CABBAGE = `${SHADOW}
  <path d="M6.6 22.4C6.6 12.6 13.4 7.2 20 7.2 15.6 12.6 15 26.6 20 35.2 12 35.2 6.6 30.4 6.6 22.4Z" fill="#5fa846" ${LINE}/>
  <path d="M33.4 22.4C33.4 12.6 26.6 7.2 20 7.2 24.4 12.6 25 26.6 20 35.2 28 35.2 33.4 30.4 33.4 22.4Z" fill="#5fa846" ${LINE}/>
  <ellipse cx="20" cy="21.4" rx="7.8" ry="12.4" fill="#a8dc84" ${LINE}/>
  <path d="M20 11.4v19.6M20 17.6l-4-3.4M20 17.6l4-3.4M20 23.6l-4.6-3.6M20 23.6l4.6-3.6" stroke="#4c8a3a" stroke-width="1.2" stroke-linecap="round" fill="none"/>`;

const AUBERGINE = `${SHADOW}
  <path d="M16.6 12.6C8.8 18.6 8.8 31 16.8 34.6 25 38.2 34.2 32 31.2 23.2 29.2 17.2 24.4 14.2 22 11.4Z" fill="#6d3f99" ${LINE}/>
  <path d="M14.2 22.2C13.2 26.2 14.2 29.2 16.4 31.2" stroke="#fff" opacity=".35" stroke-width="2.2" stroke-linecap="round" fill="none"/>
  <path d="M14.6 13.4C16.6 9.4 22.2 8.2 25.6 10.8L23.4 14.4 20.4 12.8 17.6 15.6Z" ${LEAF}/>
  <path d="M22.4 10 25.6 5" stroke="#3f6f2a" stroke-width="2.2" stroke-linecap="round"/>`;

const CAULIFLOWER = `${SHADOW}
  <path d="M5.6 25.4C9.6 33.8 15.6 36 20 36S30.4 33.8 34.4 25.4C30.4 27.8 25.4 28.8 20 28.8S9.6 27.8 5.6 25.4Z" fill="#5c9a4a" ${LINE}/>
  <circle cx="13.6" cy="19.6" r="6" fill="#f7f2e2" ${LINE}/>
  <circle cx="26.4" cy="19.6" r="6" fill="#f7f2e2" ${LINE}/>
  <circle cx="20" cy="14.6" r="6.6" fill="#fbf7ea" ${LINE}/>
  <circle cx="16.8" cy="24.6" r="5.6" fill="#f7f2e2" ${LINE}/>
  <circle cx="23.2" cy="24.6" r="5.6" fill="#f7f2e2" ${LINE}/>`;

const POTATO = `${SHADOW}
  <path d="M8.6 21.4C8.6 13.4 15.6 10 22 11 30.2 12.2 33.4 18.2 32.4 24.4 31.2 31.4 24.4 34.4 17.4 33.4 11.4 32.4 8.6 27.6 8.6 21.4Z" fill="#c08a52" ${LINE}/>
  <ellipse cx="15.4" cy="17.6" rx="2.6" ry="1.5" fill="#fff" opacity=".3" transform="rotate(-25 15.4 17.6)"/>
  <circle cx="22.6" cy="16.6" r="1.1" fill="#7a4e24"/>
  <circle cx="26.6" cy="24.4" r="1.2" fill="#7a4e24"/>
  <circle cx="18.4" cy="26.8" r="1.2" fill="#7a4e24"/>
  <circle cx="13.2" cy="22.6" r="1" fill="#7a4e24"/>`;

/** The inside of each vegetable's 40 x 40 picture, in kind order. */
export const VEG_ART: readonly string[] = [TOMATO, CARROT, CORN, CABBAGE, AUBERGINE, CAULIFLOWER, POTATO];
