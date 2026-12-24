// The Jigsaw's picture in the game picker: a little farm scene in four pieces, one of them still to go in.

/** One piece: a square with a knob on some sides (1 out, -1 in, 0 straight): top, right, bottom, left. */
function piece(x: number, y: number, size: number, sides: readonly [number, number, number, number]): string {
  const [top, right, bottom, left] = sides;
  const half = size / 2;
  const k = size * 0.15;
  const edge = (dx: number, dy: number, out: number) => {
    if (out === 0) {
      return `l${dx * size} ${dy * size}`;
    }
    const run = half - k;
    let sweep = 1;
    if (out < 0) {
      sweep = 0;
    }
    return `l${dx * run} ${dy * run}a${k} ${k} 0 1 ${sweep} ${dx * k * 2} ${dy * k * 2}l${dx * run} ${dy * run}`;
  };
  return `M${x} ${y}${edge(1, 0, top)}${edge(0, 1, right)}${edge(-1, 0, bottom)}${edge(0, -1, left)}Z`;
}

export function jigsawArt(): string {
  const line = 'stroke="#1d2a20" stroke-width="1.4" stroke-linejoin="round"';
  return (
    `<path d="${piece(11, 13, 20, [0, 1, -1, 0])}" fill="#8fd3f4" ${line}/>` +
    `<path d="${piece(31, 13, 20, [0, 0, 1, -1])}" fill="#ffd23f" ${line}/>` +
    `<path d="${piece(11, 33, 20, [1, -1, 0, 0])}" fill="#6cb74f" ${line}/>` +
    `<g transform="rotate(9 45 47)"><path d="${piece(35, 37, 20, [-1, 0, 0, 1])}" fill="#e5432e" ${line}/></g>`
  );
}
