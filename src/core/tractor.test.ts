import { describe, expect, it } from 'vitest';
import {
  KIND_LENGTH,
  LEVELS,
  SIZE,
  WIN_COL,
  decodeTractor,
  encodeTractor,
  hint,
  isWon,
  newTractor,
  occupancy,
  slide,
  slideRange,
  solve,
  type TractorLevel,
  type TractorPiece,
  type TractorState,
} from './tractor';

function piece(kind: number, row: number, col: number, across: boolean): TractorPiece {
  return { kind, row, col, length: KIND_LENGTH[kind], across };
}

function stateOf(pieces: TractorPiece[], moves = 0, par = 1): TractorState {
  return { game: 'tractor', seed: 1, level: 'easy', pieces, moves, par };
}

/** A small board: the tractor at the left of row 2 with a pickup standing in its way at column 3. */
function small(): TractorState {
  return stateOf([piece(0, 2, 0, true), piece(1, 1, 3, false), piece(6, 3, 5, false)]);
}

describe('Tractor Jam rules', () => {
  it('maps the squares each vehicle covers', () => {
    const grid = occupancy(small());
    expect(grid[2 * SIZE + 0]).toBe(0);
    expect(grid[2 * SIZE + 1]).toBe(0);
    expect(grid[1 * SIZE + 3]).toBe(1);
    expect(grid[2 * SIZE + 3]).toBe(1);
    expect(grid[3 * SIZE + 5]).toBe(2);
    expect(grid[5 * SIZE + 5]).toBe(2);
    expect(grid.filter((c) => c === -1)).toHaveLength(36 - 2 - 2 - 3);
  });

  it('knows how far each vehicle can slide', () => {
    const state = small();
    expect(slideRange(state, 0)).toEqual({ min: 0, max: 1 });
    expect(slideRange(state, 1)).toEqual({ min: 0, max: 4 });
    expect(slideRange(state, 2)).toEqual({ min: 0, max: 3 });
  });

  it('slides any distance as one move, only along its own line', () => {
    const state = small();
    const moved = slide(state, 1, 4, 3);
    expect(moved).not.toBeNull();
    expect(moved?.pieces[1].row).toBe(4);
    expect(moved?.moves).toBe(1);
    expect(state.moves).toBe(0);
    expect(state.pieces[1].row).toBe(1);
  });

  it('refuses slides that are blocked, sideways, too far, or not slides at all', () => {
    const state = small();
    expect(slide(state, 0, 2, 3)).toBeNull();
    expect(slide(state, 1, 1, 2)).toBeNull();
    expect(slide(state, 1, 5, 3)).toBeNull();
    expect(slide(state, 1, 1, 3)).toBeNull();
    expect(slide(state, 0, 3, 1)).toBeNull();
    expect(slide(state, 9, 0, 0)).toBeNull();
    expect(slide(state, 1, 1.5, 3)).toBeNull();
  });

  it('wins when the tractor is in the last two columns', () => {
    const state = small();
    expect(isWon(state)).toBe(false);
    const cleared = slide(state, 1, 4, 3) as TractorState;
    const out = slide(cleared, 0, 2, WIN_COL) as TractorState;
    expect(out).not.toBeNull();
    expect(isWon(out)).toBe(true);
  });

  it('solves in the fewest slides and hints the first of them', () => {
    const state = small();
    const path = solve(state);
    expect(path).toHaveLength(2);
    let walk: TractorState | null = state;
    for (const s of path as NonNullable<typeof path>) {
      walk = slide(walk as TractorState, s.piece, s.row, s.col);
      expect(walk).not.toBeNull();
    }
    expect(isWon(walk as TractorState)).toBe(true);
    expect(hint(state)).toEqual((path as NonNullable<typeof path>)[0]);
    expect(solve(walk as TractorState)).toEqual([]);
    expect(hint(walk as TractorState)).toBeNull();
  });

  it('says so when a position cannot be solved', () => {
    // A tall vehicle in column 2 is wedged between two full rows, so nothing can move at all.
    const stuck = stateOf([
      piece(0, 2, 0, true),
      piece(6, 1, 2, false),
      piece(7, 0, 0, true),
      piece(8, 0, 3, true),
      piece(6, 4, 0, true),
      piece(7, 4, 3, true),
    ]);
    expect(solve(stuck)).toBeNull();
    expect(hint(stuck)).toBeNull();
    expect(slideRange(stuck, 0)).toEqual({ min: 0, max: 0 });
  });
});

describe('Tractor Jam games', () => {
  const RANGE: Record<TractorLevel, [number, number]> = {
    easy: [5, 9],
    medium: [10, 16],
    hard: [14, 999],
  };

  for (const level of LEVELS) {
    it(`makes 20 good ${level} games, quickly`, () => {
      let spent = 0;
      const pars: number[] = [];
      for (let seed = 1; seed <= 20; seed++) {
        const started = Date.now();
        const state = newTractor(seed * 7919, level);
        spent += Date.now() - started;
        expect(state.level).toBe(level);
        expect(state.moves).toBe(0);
        expect(state.par).toBeGreaterThanOrEqual(RANGE[level][0]);
        expect(state.par).toBeLessThanOrEqual(RANGE[level][1]);
        expect(isWon(state)).toBe(false);
        expect(state.pieces[0].kind).toBe(0);
        expect(state.pieces[0].row).toBe(2);
        for (const p of state.pieces.slice(1)) {
          expect(p.across && p.row === 2).toBe(false);
        }
        expect(state.pieces.length).toBeGreaterThanOrEqual(2);
        const path = solve(state);
        expect(path).not.toBeNull();
        expect((path as NonNullable<typeof path>).length).toBe(state.par);
        pars.push(state.par);
      }
      const average = spent / 20;
      console.log(`${level}: ${average.toFixed(0)} ms a game, pars ${pars.join(' ')}`);
      // The aim is about 300 ms; the test allows twice that so a slow machine doesn't fail it.
      expect(average).toBeLessThan(600);
    }, 120000);
  }

  it('makes the same game from the same seed', () => {
    expect(newTractor(42, 'medium')).toEqual(newTractor(42, 'medium'));
    expect(newTractor(42, 'medium')).not.toEqual(newTractor(43, 'medium'));
  });

  it('defaults to easy', () => {
    expect(newTractor(5).level).toBe('easy');
    expect(LEVELS[0]).toBe('easy');
  });
});

describe('Tractor Jam save', () => {
  it('round trips, including after a slide', () => {
    const state = newTractor(11, 'easy');
    const raw = JSON.parse(JSON.stringify(encodeTractor(state)));
    expect(decodeTractor(raw, 11)).toEqual(state);
    const first = hint(state);
    expect(first).not.toBeNull();
    const next = slide(state, (first as NonNullable<typeof first>).piece, (first as NonNullable<typeof first>).row, (first as NonNullable<typeof first>).col) as TractorState;
    expect(next.moves).toBe(1);
    expect(decodeTractor(JSON.parse(JSON.stringify(encodeTractor(next))), 11)).toEqual(next);
  });

  it('rejects damaged saves', () => {
    const good = encodeTractor(stateOf([piece(0, 2, 0, true), piece(1, 1, 3, false)], 3, 2));
    const bad = (patch: Record<string, unknown>): void => {
      expect(() => decodeTractor({ ...good, ...patch }, 1)).toThrow(Error);
    };
    expect(() => decodeTractor(good, 1)).not.toThrow();
    bad({ v: 'insane' });
    bad({ p: undefined });
    bad({ p: 42 });
    bad({ p: '02a20' }); // only the tractor
    bad({ p: '02a2011d' }); // wrong length
    bad({ p: '12a2002d13' }); // no tractor first
    bad({ p: '02a2002a20' }); // a second kind 0
    bad({ p: '02a2012a20' }); // a kind 1 across in the gate row
    bad({ p: '02d2012d13' }); // the tractor standing up
    bad({ p: '02a1012d13' }); // the tractor out of the gate row
    bad({ p: '02a2012d53' }); // sticks out of the yard
    bad({ p: '03a2012d13' }); // wrong length for the kind
    bad({ p: '02a2092d13' }); // an unknown kind
    bad({ p: '02a2012d1x' }); // a bad column
    bad({ p: '02a2012x13' }); // a bad direction
    bad({ m: -1 });
    bad({ m: 1.5 });
    bad({ m: '3' });
    bad({ r: 0 });
    bad({ r: undefined });
  });

  it('rejects vehicles that overlap', () => {
    expect(() => decodeTractor({ v: 'easy', p: '02a2012d12'.slice(0, 5) + '12d21', m: 0, r: 1 }, 1)).toThrow(Error);
  });
});
