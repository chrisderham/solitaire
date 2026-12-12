import { describe, expect, it } from 'vitest';
import { mulberry32 } from './cards';
import {
  COVERED,
  DUG,
  FLAGGED,
  LEVELS,
  LEVEL_SIZE,
  MOLE,
  dig,
  digAround,
  fieldFor,
  hideMoles,
  isLost,
  isWon,
  molesIn,
  molesLeft,
  neighbours,
  newMines,
  squares,
  started,
  tapSquare,
  toggleFlag,
  turned,
  type MinesLevel,
  type MinesState,
} from './mines';

/** A state with the moles at `moles`, some squares dug and some flagged, built by hand. */
function built(
  base: MinesState,
  moles: number[],
  dugCells: number[] = [],
  flagCells: number[] = [],
): MinesState {
  const marks = base.marks.split('');
  for (const cell of dugCells) {
    marks[cell] = DUG;
  }
  for (const cell of flagCells) {
    marks[cell] = FLAGGED;
  }
  return { ...base, field: fieldFor(base, new Set(moles)), marks: marks.join('') };
}

function countOf(text: string, char: string): number {
  return [...text].filter((c) => c === char).length;
}

describe('newMines', () => {
  it('makes a 9 by 9 easy field with 10 moles', () => {
    const state = newMines(1, 'easy');
    expect(state.rows).toBe(9);
    expect(state.cols).toBe(9);
    expect(molesIn(state)).toBe(10);
  });

  it('makes a 16 by 16 medium field with 40 moles', () => {
    const state = newMines(1, 'medium');
    expect(state.rows).toBe(16);
    expect(state.cols).toBe(16);
    expect(molesIn(state)).toBe(40);
  });

  it('makes a hard field 16 rows by 30 columns sideways', () => {
    const state = newMines(1, 'hard');
    expect(state.rows).toBe(16);
    expect(state.cols).toBe(30);
    expect(molesIn(state)).toBe(LEVEL_SIZE.hard.moles);
  });

  it('makes a hard field 30 rows by 16 columns when upright', () => {
    const state = newMines(1, 'hard', true);
    expect(state.rows).toBe(30);
    expect(state.cols).toBe(16);
  });

  it('keeps square levels square even when upright is asked for', () => {
    const state = newMines(1, 'easy', true);
    expect(state.rows).toBe(9);
    expect(state.cols).toBe(9);
  });

  it('starts with every square covered, no field, no hit and not started', () => {
    for (const level of LEVELS) {
      for (const upright of [false, true]) {
        const state = newMines(7, level, upright);
        expect(state.game).toBe('mines');
        expect(state.seed).toBe(7);
        expect(state.level).toBe(level);
        expect(state.marks).toBe(COVERED.repeat(squares(state)));
        expect(state.marks).toHaveLength(state.rows * state.cols);
        expect(state.field).toBe('');
        expect(state.hit).toBe(-1);
        expect(started(state)).toBe(false);
        expect(isLost(state)).toBe(false);
        expect(isWon(state)).toBe(false);
      }
    }
  });
});

describe('neighbours', () => {
  it('gives a corner 3 neighbours, an edge 5 and the middle 8', () => {
    const state = newMines(1, 'easy');
    expect(neighbours(state, 0)).toHaveLength(3);
    expect(neighbours(state, 8)).toHaveLength(3);
    expect(neighbours(state, 72)).toHaveLength(3);
    expect(neighbours(state, 80)).toHaveLength(3);
    expect(neighbours(state, 4)).toHaveLength(5);
    expect(neighbours(state, 36)).toHaveLength(5);
    expect(neighbours(state, 44)).toHaveLength(5);
    expect(neighbours(state, 76)).toHaveLength(5);
    expect(neighbours(state, 40)).toHaveLength(8);
  });

  it('never includes the square itself or repeats a square', () => {
    for (const level of LEVELS) {
      const state = newMines(1, level);
      for (let cell = 0; cell < squares(state); cell++) {
        const around = neighbours(state, cell);
        expect(around).not.toContain(cell);
        expect(new Set(around).size).toBe(around.length);
      }
    }
  });

  it('is correct on a sideways non-square field', () => {
    const state = newMines(1, 'hard');
    expect(state.rows).toBe(16);
    expect(state.cols).toBe(30);
    const last = squares(state) - 1;
    expect(neighbours(state, 0).sort((a, b) => a - b)).toEqual([1, 30, 31]);
    expect(neighbours(state, 29).sort((a, b) => a - b)).toEqual([28, 58, 59]);
    expect(neighbours(state, last)).toHaveLength(3);
    expect(neighbours(state, 1)).toHaveLength(5);
    expect(neighbours(state, 30)).toHaveLength(5);
    expect(neighbours(state, 59)).toHaveLength(5);
    expect(neighbours(state, 30 * 8 + 15)).toHaveLength(8);
    // Row 1, column 0 is next to column 29 of row 0 only by wrapping round; it must not count.
    expect(neighbours(state, 29)).not.toContain(30);
  });

  it('is correct on an upright non-square field', () => {
    const state = newMines(1, 'hard', true);
    expect(state.rows).toBe(30);
    expect(state.cols).toBe(16);
    const last = squares(state) - 1;
    expect(neighbours(state, 0).sort((a, b) => a - b)).toEqual([1, 16, 17]);
    expect(neighbours(state, 15).sort((a, b) => a - b)).toEqual([14, 30, 31]);
    expect(neighbours(state, last)).toHaveLength(3);
    expect(neighbours(state, 1)).toHaveLength(5);
    expect(neighbours(state, 16)).toHaveLength(5);
    expect(neighbours(state, 31)).toHaveLength(5);
    expect(neighbours(state, 16 * 15 + 8)).toHaveLength(8);
    expect(neighbours(state, 15)).not.toContain(16);
  });

  it('is symmetric: if a is next to b then b is next to a', () => {
    const state = newMines(1, 'hard', true);
    for (let cell = 0; cell < squares(state); cell++) {
      for (const other of neighbours(state, cell)) {
        expect(neighbours(state, other)).toContain(cell);
      }
    }
  });
});

describe('hideMoles and the first dig', () => {
  const firsts = (state: MinesState): number[] => {
    const count = squares(state);
    return [0, state.cols - 1, count - state.cols, count - 1, Math.floor(count / 2), 1, state.cols + 3];
  };

  it('hides the right number of moles', () => {
    for (const level of LEVELS) {
      for (let seed = 1; seed <= 10; seed++) {
        const state = newMines(seed, level);
        const field = hideMoles(state, 5);
        expect(field).toHaveLength(squares(state));
        expect(countOf(field, MOLE)).toBe(molesIn(state));
      }
    }
  });

  it('never puts a mole on the first square or any square around it', () => {
    for (const level of LEVELS) {
      for (const upright of [false, true]) {
        const base = newMines(1, level, upright);
        for (const first of firsts(base)) {
          for (let seed = 1; seed <= 25; seed++) {
            const state = { ...base, seed };
            const field = hideMoles(state, first);
            expect(field[first]).not.toBe(MOLE);
            for (const near of neighbours(state, first)) {
              expect(field[near]).not.toBe(MOLE);
            }
            expect(countOf(field, MOLE)).toBe(molesIn(state));
          }
        }
      }
    }
  });

  it('gives the same field for the same seed and first square', () => {
    for (const level of LEVELS) {
      const a = newMines(42, level);
      const b = newMines(42, level);
      expect(hideMoles(a, 10)).toBe(hideMoles(b, 10));
      expect(dig(a, 10)).toEqual(dig(b, 10));
    }
  });

  it('usually gives different fields for different seeds', () => {
    for (const level of LEVELS) {
      const fields = new Set<string>();
      for (let seed = 1; seed <= 10; seed++) {
        fields.add(hideMoles(newMines(seed, level), 20));
      }
      expect(fields.size).toBeGreaterThan(5);
    }
  });

  it('gives a different field for a different first square', () => {
    const state = newMines(3, 'medium');
    expect(hideMoles(state, 0)).not.toBe(hideMoles(state, 255));
  });

  it('has every number equal to the count of neighbouring moles', () => {
    for (const level of LEVELS) {
      for (const upright of [false, true]) {
        const base = newMines(9, level, upright);
        for (let seed = 1; seed <= 5; seed++) {
          const state = { ...base, seed };
          const field = hideMoles(state, Math.floor(squares(state) / 3));
          for (let cell = 0; cell < squares(state); cell++) {
            if (field[cell] !== MOLE) {
              const near = neighbours(state, cell).filter((n) => field[n] === MOLE).length;
              expect(field[cell]).toBe(String(near));
            }
          }
        }
      }
    }
  });

  it('fills in the field on the first dig and keeps the original state untouched', () => {
    const before = newMines(5, 'easy');
    const after = dig(before, 40)!;
    expect(started(after)).toBe(true);
    expect(after.field).toHaveLength(81);
    expect(started(before)).toBe(false);
    expect(before.marks).toBe(COVERED.repeat(81));
  });
});

describe('dig', () => {
  it('always opens the first square and all its neighbours', () => {
    for (const level of LEVELS) {
      const base = newMines(1, level);
      for (const first of [0, 7, Math.floor(squares(base) / 2), squares(base) - 1]) {
        for (let seed = 1; seed <= 10; seed++) {
          const state = { ...base, seed };
          const next = dig(state, first)!;
          expect(next).not.toBeNull();
          expect(next.marks[first]).toBe(DUG);
          expect(next.field[first]).toBe('0');
          for (const near of neighbours(state, first)) {
            expect(next.marks[near]).toBe(DUG);
          }
          expect(isLost(next)).toBe(false);
        }
      }
    }
  });

  it('floods outwards across every connected square with no moles around it', () => {
    const base = newMines(1, 'easy');
    const state = built(base, [0]);
    const next = dig(state, 80)!;
    // Only the mole stays covered.
    expect(countOf(next.marks, DUG)).toBe(80);
    expect(next.marks[0]).toBe(COVERED);
    expect(isWon(next)).toBe(true);
  });

  it('stops flooding at numbers but still opens them', () => {
    const base = newMines(1, 'easy');
    // A wall of moles down column 4 splits the field in two.
    const wall = [4, 13, 22, 31, 40, 49, 58, 67, 76];
    const state = built(base, wall);
    const next = dig(state, 0)!;
    for (let row = 0; row < 9; row++) {
      for (let col = 0; col < 9; col++) {
        const cell = row * 9 + col;
        if (col <= 3) {
          expect(next.marks[cell]).toBe(DUG);
        } else {
          expect(next.marks[cell]).toBe(COVERED);
        }
      }
    }
  });

  it('never opens a flagged square while flooding', () => {
    const base = newMines(1, 'easy');
    const state = built(base, [0], [], [40, 41, 80 - 9]);
    const next = dig(state, 80)!;
    expect(next.marks[40]).toBe(FLAGGED);
    expect(next.marks[41]).toBe(FLAGGED);
    expect(next.marks[71]).toBe(FLAGGED);
    expect(next.marks[0]).toBe(COVERED);
    expect(isWon(next)).toBe(false);
  });

  it('never opens a mole while flooding', () => {
    for (const level of LEVELS) {
      for (let seed = 1; seed <= 10; seed++) {
        const next = dig(newMines(seed, level), 30)!;
        for (let cell = 0; cell < squares(next); cell++) {
          if (next.field[cell] === MOLE) {
            expect(next.marks[cell]).toBe(COVERED);
          }
        }
        expect(isLost(next)).toBe(false);
      }
    }
  });

  it('returns null when digging a dug square', () => {
    const next = dig(newMines(1, 'easy'), 40)!;
    expect(dig(next, 40)).toBeNull();
  });

  it('returns null when digging a flagged square', () => {
    const state = built(newMines(1, 'easy'), [0], [], [40]);
    expect(dig(state, 40)).toBeNull();
  });

  it('returns null when digging off the field', () => {
    const state = newMines(1, 'easy');
    expect(dig(state, -1)).toBeNull();
    expect(dig(state, 81)).toBeNull();
  });

  it('sets hit and loses when a mole is dug', () => {
    const state = built(newMines(1, 'easy'), [0, 80], [40]);
    const next = dig(state, 0)!;
    expect(next).not.toBeNull();
    expect(next.hit).toBe(0);
    expect(next.marks[0]).toBe(DUG);
    expect(isLost(next)).toBe(true);
    expect(isWon(next)).toBe(false);
  });

  it('makes every action return null after a loss', () => {
    const state = built(newMines(1, 'easy'), [0, 80], [40]);
    const lost = dig(state, 0)!;
    expect(isLost(lost)).toBe(true);
    for (const cell of [0, 1, 10, 40, 41, 80]) {
      expect(dig(lost, cell)).toBeNull();
      expect(toggleFlag(lost, cell)).toBeNull();
      expect(digAround(lost, cell)).toBeNull();
      expect(tapSquare(lost, cell, false)).toBeNull();
      expect(tapSquare(lost, cell, true)).toBeNull();
    }
  });

  it('makes every action return null after a win', () => {
    const state = built(newMines(1, 'easy'), [0]);
    const won = dig(state, 80)!;
    expect(isWon(won)).toBe(true);
    expect(dig(won, 0)).toBeNull();
    expect(toggleFlag(won, 0)).toBeNull();
    expect(digAround(won, 10)).toBeNull();
  });

  it('does not change the state it is given', () => {
    const state = built(newMines(1, 'easy'), [0]);
    const marks = state.marks;
    dig(state, 80);
    expect(state.marks).toBe(marks);
  });
});

describe('toggleFlag', () => {
  it('flags a covered square and unflags it again', () => {
    const state = newMines(1, 'easy');
    const flagged = toggleFlag(state, 5)!;
    expect(flagged.marks[5]).toBe(FLAGGED);
    expect(countOf(flagged.marks, FLAGGED)).toBe(1);
    const back = toggleFlag(flagged, 5)!;
    expect(back.marks[5]).toBe(COVERED);
    expect(back.marks).toBe(state.marks);
  });

  it('works before the first dig without hiding the moles', () => {
    const flagged = toggleFlag(newMines(1, 'easy'), 5)!;
    expect(started(flagged)).toBe(false);
  });

  it('returns null on a dug square', () => {
    const dug = dig(newMines(1, 'easy'), 40)!;
    expect(toggleFlag(dug, 40)).toBeNull();
  });

  it('returns null off the field', () => {
    const state = newMines(1, 'easy');
    expect(toggleFlag(state, -1)).toBeNull();
    expect(toggleFlag(state, 81)).toBeNull();
  });

  it('counts moles left down with each flag and never below zero', () => {
    let state = newMines(1, 'easy');
    expect(molesLeft(state)).toBe(10);
    for (let cell = 0; cell < 10; cell++) {
      state = toggleFlag(state, cell)!;
      expect(molesLeft(state)).toBe(10 - (cell + 1));
    }
    expect(molesLeft(state)).toBe(0);
    state = toggleFlag(state, 10)!;
    expect(molesLeft(state)).toBe(0);
    state = toggleFlag(state, 11)!;
    expect(molesLeft(state)).toBe(0);
    state = toggleFlag(state, 11)!;
    state = toggleFlag(state, 10)!;
    expect(molesLeft(state)).toBe(0);
    state = toggleFlag(state, 9)!;
    expect(molesLeft(state)).toBe(1);
  });
});

describe('digAround', () => {
  /** One mole in the corner. Square 10 is a 1 with the mole at 0 among its neighbours. */
  const corner = (dugCells: number[], flagCells: number[]): MinesState =>
    built(newMines(1, 'easy'), [0], dugCells, flagCells);

  it('digs every covered unflagged neighbour when the flags match the number', () => {
    const state = corner([10], [0]);
    const next = digAround(state, 10)!;
    expect(next).not.toBeNull();
    for (const near of neighbours(state, 10)) {
      if (near === 0) {
        expect(next.marks[near]).toBe(FLAGGED);
      } else {
        expect(next.marks[near]).toBe(DUG);
      }
    }
    expect(isLost(next)).toBe(false);
  });

  it('floods when a dug neighbour turns out to be empty', () => {
    const state = corner([10], [0]);
    const next = digAround(state, 10)!;
    // Square 2 is a 0, so the flood goes on from it right across the field.
    expect(next.marks[80]).toBe(DUG);
    expect(isWon(next)).toBe(true);
  });

  it('returns null when there are fewer flags than the number', () => {
    expect(digAround(corner([10], []), 10)).toBeNull();
  });

  it('returns null when there are more flags than the number', () => {
    expect(digAround(corner([10], [0, 1]), 10)).toBeNull();
  });

  it('returns null on a 0', () => {
    expect(digAround(corner([40], []), 40)).toBeNull();
    expect(digAround(corner([40], [41]), 40)).toBeNull();
  });

  it('returns null when nothing is left to dig', () => {
    const state = corner([10, 1, 2, 9, 11, 18, 19, 20], [0]);
    expect(digAround(state, 10)).toBeNull();
  });

  it('returns null on a covered or flagged square', () => {
    expect(digAround(corner([], []), 10)).toBeNull();
    expect(digAround(corner([], [10]), 10)).toBeNull();
  });

  it('returns null off the field', () => {
    expect(digAround(corner([10], [0]), -1)).toBeNull();
    expect(digAround(corner([10], [0]), 81)).toBeNull();
  });

  it('digs up a mole when a flag was put in the wrong place', () => {
    const state = corner([10], [1]);
    const next = digAround(state, 10)!;
    expect(next).not.toBeNull();
    expect(next.hit).toBe(0);
    expect(isLost(next)).toBe(true);
    expect(next.marks[0]).toBe(DUG);
  });

  it('is what tapping a dug number does', () => {
    const state = corner([10], [0]);
    expect(tapSquare(state, 10, false)).toEqual(digAround(state, 10));
    expect(tapSquare(state, 10, true)).toEqual(digAround(state, 10));
    expect(tapSquare(corner([10], []), 10, false)).toBeNull();
  });
});

describe('tapSquare', () => {
  it('digs in dig mode', () => {
    const state = newMines(1, 'easy');
    expect(tapSquare(state, 40, false)).toEqual(dig(state, 40));
    expect(started(tapSquare(state, 40, false)!)).toBe(true);
  });

  it('toggles flags in flag mode', () => {
    const state = newMines(1, 'easy');
    const flagged = tapSquare(state, 3, true)!;
    expect(flagged.marks[3]).toBe(FLAGGED);
    expect(started(flagged)).toBe(false);
    const back = tapSquare(flagged, 3, true)!;
    expect(back.marks[3]).toBe(COVERED);
  });

  it('does nothing when a flag is tapped in dig mode', () => {
    const state = tapSquare(newMines(1, 'easy'), 3, true)!;
    expect(tapSquare(state, 3, false)).toBeNull();
  });
});

describe('isWon', () => {
  it('is false before the first dig', () => {
    expect(isWon(newMines(1, 'easy'))).toBe(false);
    expect(isWon(toggleFlag(newMines(1, 'easy'), 0)!)).toBe(false);
  });

  it('is true when every square without a mole is dug, even if no mole is flagged', () => {
    const state = built(newMines(1, 'easy'), [0, 80]);
    const dugCells: number[] = [];
    for (let cell = 1; cell < 80; cell++) {
      dugCells.push(cell);
    }
    const won = built(newMines(1, 'easy'), [0, 80], dugCells);
    expect(isWon(state)).toBe(false);
    expect(isWon(won)).toBe(true);
    expect(countOf(won.marks, FLAGGED)).toBe(0);
  });

  it('is false while any square without a mole is still covered or flagged', () => {
    const dugCells: number[] = [];
    for (let cell = 2; cell < 80; cell++) {
      dugCells.push(cell);
    }
    expect(isWon(built(newMines(1, 'easy'), [0, 80], dugCells))).toBe(false);
    expect(isWon(built(newMines(1, 'easy'), [0, 80], dugCells, [1]))).toBe(false);
  });

  it('is false once lost', () => {
    const dugCells: number[] = [];
    for (let cell = 2; cell < 80; cell++) {
      dugCells.push(cell);
    }
    // Square 1 is still covered, so the game is not won yet; digging the mole at 0 loses it.
    const state = built(newMines(1, 'easy'), [0, 80], dugCells);
    const lost = dig(state, 0)!;
    expect(isLost(lost)).toBe(true);
    expect(isWon(lost)).toBe(false);
  });
});

describe('turned', () => {
  it('swaps a hard field to upright and back before the first dig', () => {
    const sideways = newMines(8, 'hard');
    const upright = turned(sideways, true)!;
    expect(upright.rows).toBe(30);
    expect(upright.cols).toBe(16);
    expect(upright.seed).toBe(8);
    expect(upright.marks).toBe(COVERED.repeat(480));
    expect(upright).toEqual(newMines(8, 'hard', true));
    const back = turned(upright, false)!;
    expect(back).toEqual(sideways);
  });

  it('returns null for a square level', () => {
    expect(turned(newMines(1, 'easy'), true)).toBeNull();
    expect(turned(newMines(1, 'easy'), false)).toBeNull();
    expect(turned(newMines(1, 'medium'), true)).toBeNull();
  });

  it('returns null for the same orientation', () => {
    expect(turned(newMines(1, 'hard'), false)).toBeNull();
    expect(turned(newMines(1, 'hard', true), true)).toBeNull();
  });

  it('returns null once digging has started', () => {
    const started1 = dig(newMines(1, 'hard'), 100)!;
    expect(turned(started1, true)).toBeNull();
  });
});

describe('a play-through', () => {
  function solve(level: MinesLevel, seed: number, upright: boolean): { won: boolean; lost: boolean } {
    const random = mulberry32(seed * 7919 + 13);
    let state = newMines(seed, level, upright);
    let guard = 0;
    while (!isWon(state) && !isLost(state) && guard < 10000) {
      guard++;
      const options: number[] = [];
      for (let cell = 0; cell < squares(state); cell++) {
        if (state.marks[cell] === COVERED && (!started(state) || state.field[cell] !== MOLE)) {
          options.push(cell);
        }
      }
      expect(options.length).toBeGreaterThan(0);
      const pick = options[Math.floor(random() * options.length)];
      const next = dig(state, pick);
      expect(next).not.toBeNull();
      state = next!;
    }
    return { won: isWon(state), lost: isLost(state) };
  }

  for (const level of LEVELS) {
    it(`wins ${level} on several seeds without ever losing`, () => {
      for (let seed = 1; seed <= 6; seed++) {
        const result = solve(level, seed, seed % 2 === 0);
        expect(result.lost).toBe(false);
        expect(result.won).toBe(true);
      }
    });
  }
});
