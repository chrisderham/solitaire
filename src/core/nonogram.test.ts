import { describe, expect, it } from 'vitest';
import {
  CROSSED,
  EMPTY,
  FILLED,
  LEVELS,
  LEVEL_SIZE,
  cluesOf,
  colClues,
  decodeNonogram,
  encodeNonogram,
  isWon,
  lineSatisfied,
  newNonogram,
  paint,
  rowClues,
  solveByLines,
  solveLine,
  solvableByLines,
  type NonogramLevel,
  type NonogramState,
} from './nonogram';
import { LARGE_PICTURES, MEDIUM_PICTURES, SMALL_PICTURES, type Picture } from './nonogram-pictures';

const LIBRARY: Record<NonogramLevel, readonly Picture[]> = {
  small: SMALL_PICTURES,
  medium: MEDIUM_PICTURES,
  large: LARGE_PICTURES,
};

describe('the picture library', () => {
  it('has enough pictures at each size', () => {
    expect(SMALL_PICTURES.length).toBeGreaterThanOrEqual(10);
    expect(MEDIUM_PICTURES.length).toBeGreaterThanOrEqual(12);
    expect(LARGE_PICTURES.length).toBeGreaterThanOrEqual(6);
  });

  for (const level of LEVELS) {
    const size = LEVEL_SIZE[level];
    describe(level, () => {
      it('has square pictures of only # and .', () => {
        for (const picture of LIBRARY[level]) {
          expect(picture.rows.length, picture.name).toBe(size);
          for (const row of picture.rows) {
            expect(row, picture.name).toMatch(new RegExp(`^[#.]{${size}}$`));
          }
          expect(picture.color, picture.name).toMatch(/^#[0-9a-f]{6}$/);
        }
      });

      it('has no repeated picture', () => {
        const seen = new Set<string>();
        for (const picture of LIBRARY[level]) {
          const solution = picture.rows.join('');
          expect(seen.has(solution), picture.name).toBe(false);
          seen.add(solution);
        }
      });

      it('is fully solved by line logic alone, with no guessing', () => {
        const failures: string[] = [];
        for (const picture of LIBRARY[level]) {
          const solution = picture.rows.join('');
          if (!solvableByLines(solution, size)) {
            const got = solveByLines(rowClues(solution, size), colClues(solution, size));
            failures.push(`${picture.name} (${[...got].filter((c) => c === '?').length} unknown)`);
          }
        }
        expect(failures).toEqual([]);
      });
    });
  }
});

describe('the line solver', () => {
  it('finds what overlaps in every placement', () => {
    // A run of 4 in 5 squares: the middle three are certain.
    expect(solveLine([4], [-1, -1, -1, -1, -1])).toEqual([-1, 1, 1, 1, -1]);
  });

  it('uses what is already known', () => {
    expect(solveLine([2, 1], [1, -1, -1, -1, -1])).toEqual([1, 1, 0, -1, -1]);
    expect(solveLine([1, 1], [-1, -1, 0, -1, -1])).toEqual([-1, -1, 0, -1, -1]);
  });

  it('fills everything for a clue that exactly fits, and empties for no clue', () => {
    expect(solveLine([2, 1], [-1, -1, -1, -1])).toEqual([1, 1, 0, 1]);
    expect(solveLine([0], [-1, -1, -1])).toEqual([0, 0, 0]);
  });

  it('reports a contradiction', () => {
    expect(solveLine([3], [-1, 0, -1, -1])).toBeNull();
  });

  it('leaves an ambiguous picture unsolved', () => {
    // Two diagonals: both fit the same clues.
    expect(solvableByLines('#.' + '.#', 2)).toBe(false);
  });
});

describe('clues', () => {
  it('lists the runs of a line', () => {
    expect(cluesOf('##.#.')).toEqual([2, 1]);
    expect(cluesOf('.....')).toEqual([0]);
    expect(cluesOf('#####')).toEqual([5]);
  });

  it('knows when a line is satisfied', () => {
    expect(lineSatisfied('##x#.', [2, 1])).toBe(true);
    expect(lineSatisfied('####.', [2, 1])).toBe(false);
    expect(lineSatisfied('.....', [0])).toBe(true);
  });
});

describe('newNonogram', () => {
  it('is the same game for the same seed and level', () => {
    for (const level of LEVELS) {
      expect(newNonogram(42, level)).toEqual(newNonogram(42, level));
    }
  });

  it('makes a blank board the right size from a library picture', () => {
    for (const level of LEVELS) {
      const size = LEVEL_SIZE[level];
      const state = newNonogram(7, level);
      expect(state.solution.length).toBe(size * size);
      expect(state.marks).toBe(EMPTY.repeat(size * size));
      expect(isWon(state)).toBe(false);
    }
  });

  it('picks different pictures for different seeds', () => {
    const names = new Set<string>();
    for (let seed = 1; seed <= 60; seed++) {
      names.add(newNonogram(seed, 'small').solution);
    }
    expect(names.size).toBeGreaterThan(5);
  });

  it('only deals pictures that line logic can solve, mirrored or not', () => {
    for (const level of LEVELS) {
      for (let seed = 1; seed <= 12; seed++) {
        const state = newNonogram(seed, level);
        expect(solvableByLines(state.solution, LEVEL_SIZE[level]), `${level} ${seed}`).toBe(true);
      }
    }
  });
});

describe('paint', () => {
  const start = newNonogram(3, 'small');

  it('sets a set of squares as one move', () => {
    const next = paint(start, [0, 1, 2], FILLED) as NonogramState;
    expect(next.marks.slice(0, 5)).toBe('###..');
    expect(start.marks).toBe(EMPTY.repeat(25));
  });

  it('crosses and clears squares', () => {
    const crossed = paint(start, [3, 4], CROSSED) as NonogramState;
    expect(crossed.marks.slice(0, 5)).toBe('...xx');
    const cleared = paint(crossed, [4], EMPTY) as NonogramState;
    expect(cleared.marks.slice(0, 5)).toBe('...x.');
  });

  it('returns null when nothing changes', () => {
    expect(paint(start, [0, 1], EMPTY)).toBeNull();
    expect(paint(start, [], FILLED)).toBeNull();
    const filled = paint(start, [0], FILLED) as NonogramState;
    expect(paint(filled, [0], FILLED)).toBeNull();
  });

  it('ignores squares off the board', () => {
    expect(paint(start, [-1, 25], FILLED)).toBeNull();
  });
});

describe('isWon', () => {
  it('is won when the filled squares match, whatever the crosses', () => {
    const state = newNonogram(5, 'small');
    let marks = '';
    for (const ch of state.solution) {
      if (ch === FILLED) {
        marks += FILLED;
      } else {
        marks += CROSSED;
      }
    }
    expect(isWon({ ...state, marks })).toBe(true);
    expect(isWon({ ...state, marks: state.solution })).toBe(true);
  });

  it('is not won with a square too many or too few', () => {
    const state = newNonogram(5, 'small');
    const cells = [...state.solution];
    const first = cells.indexOf(FILLED);
    const missing = state.solution.slice(0, first) + EMPTY + state.solution.slice(first + 1);
    expect(isWon({ ...state, marks: missing })).toBe(false);
    const extra = state.solution.indexOf(EMPTY);
    const over = state.solution.slice(0, extra) + FILLED + state.solution.slice(extra + 1);
    expect(isWon({ ...state, marks: over })).toBe(false);
  });
});

describe('saving', () => {
  it('round trips every level, with marks', () => {
    for (const level of LEVELS) {
      let state = newNonogram(99, level);
      state = paint(state, [0, 1, 2], FILLED) as NonogramState;
      state = paint(state, [3], CROSSED) as NonogramState;
      const raw = JSON.parse(JSON.stringify(encodeNonogram(state)));
      expect(decodeNonogram(raw, 99)).toEqual(state);
    }
  });

  const good = encodeNonogram(newNonogram(1, 'small'));

  it('rejects damaged saves', () => {
    const bad: Record<string, unknown>[] = [
      { ...good, v: 'huge' },
      { ...good, s: 'abc' },
      { ...good, s: 'zzzzzxx' },
      { ...good, s: 123 },
      { ...good, s: '0000000' },
      { ...good, c: 'red' },
      { ...good, c: undefined },
      { ...good, k: '.'.repeat(24) },
      { ...good, k: 'q'.repeat(25) },
      { ...good, k: undefined },
    ];
    for (const raw of bad) {
      expect(() => decodeNonogram(raw, 1), JSON.stringify(raw)).toThrow(Error);
    }
  });

  it('rejects stray padding squares in the picture', () => {
    // 25 squares are 7 hex digits (28 bits): the last three bits must be zero.
    const s = String(good.s);
    const damaged = s.slice(0, 6) + 'f';
    expect(() => decodeNonogram({ ...good, s: damaged }, 1)).toThrow(Error);
  });
});
