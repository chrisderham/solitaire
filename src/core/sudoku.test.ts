import { describe, expect, it } from 'vitest';
import {
  CELLS,
  LEVELS,
  TARGET_GIVENS,
  clashes,
  countSolutions,
  decodeSudoku,
  digitCounts,
  encodeSudoku,
  enter,
  erase,
  givensCount,
  hasNote,
  isWon,
  newSudoku,
  solvesWithSingles,
  toggleNote,
  valueAt,
  type SudokuLevel,
  type SudokuState,
} from './sudoku';

function digits(text: string): number[] {
  return text.split('').map(Number);
}

/** A cell that is blank in the puzzle. */
function blank(state: SudokuState, from = 0): number {
  for (let cell = from; cell < CELLS; cell++) {
    if (state.givens[cell] === '0') {
      return cell;
    }
  }
  throw new Error('no blank square');
}

/** The first blank square with at least one blank peer in its row. */
function twoBlanksInARow(state: SudokuState): [number, number] {
  for (let cell = 0; cell < CELLS; cell++) {
    const next = cell + 1;
    if (state.givens[cell] === '0' && next % 9 !== 0 && state.givens[next] === '0') {
      return [cell, next];
    }
  }
  throw new Error('none');
}

function fillAll(state: SudokuState): SudokuState {
  let entries = '';
  for (let cell = 0; cell < CELLS; cell++) {
    if (state.givens[cell] === '0') {
      entries += state.solution[cell];
    } else {
      entries += '0';
    }
  }
  return { ...state, entries, notes: new Array<number>(CELLS).fill(0) };
}

describe('dealing', () => {
  it('is deterministic from the seed and level', () => {
    for (const level of LEVELS) {
      expect(newSudoku(7, level)).toEqual(newSudoku(7, level));
    }
    expect(newSudoku(7, 'easy').solution).not.toBe(newSudoku(8, 'easy').solution);
  });

  it('keeps the givens inside the solution and starts with nothing entered', () => {
    const state = newSudoku(3, 'medium');
    expect(state.game).toBe('sudoku');
    expect(state.entries).toBe('0'.repeat(CELLS));
    expect(state.notes.every((mask) => mask === 0)).toBe(true);
    for (let cell = 0; cell < CELLS; cell++) {
      if (state.givens[cell] !== '0') {
        expect(state.givens[cell]).toBe(state.solution[cell]);
      }
    }
    expect(isWon(state)).toBe(false);
  });

  for (const level of LEVELS) {
    it(`makes ${level} puzzles that are unique, near the target and fast (20 seeds)`, () => {
      const [low, high] = TARGET_GIVENS[level];
      let slowest = 0;
      for (let seed = 1; seed <= 20; seed++) {
        const started = performance.now();
        const state = newSudoku(seed, level);
        slowest = Math.max(slowest, performance.now() - started);
        const puzzle = digits(state.givens);
        expect(countSolutions(puzzle, 2), `seed ${seed}`).toBe(1);
        // The only solution is the stored one.
        const filled = digits(state.solution);
        for (let cell = 0; cell < CELLS; cell++) {
          if (puzzle[cell] !== 0) {
            expect(puzzle[cell]).toBe(filled[cell]);
          }
        }
        const count = givensCount(state);
        expect(count, `seed ${seed} givens`).toBeGreaterThanOrEqual(low);
        expect(count, `seed ${seed} givens`).toBeLessThanOrEqual(high);
        if (level !== 'hard') {
          expect(solvesWithSingles(puzzle), `seed ${seed} singles`).toBe(true);
        }
      }
      expect(slowest).toBeLessThan(150);
    });
  }

  it('hits the givens target exactly on most seeds', () => {
    for (const level of LEVELS) {
      const [low, high] = TARGET_GIVENS[level];
      let onTarget = 0;
      for (let seed = 100; seed < 110; seed++) {
        const count = givensCount(newSudoku(seed, level));
        if (count >= low && count <= high) {
          onTarget++;
        }
      }
      expect(onTarget, level).toBeGreaterThanOrEqual(6);
    }
  });

  it('the singles solver refuses a puzzle that is not finished by singles, and counts clashes', () => {
    expect(solvesWithSingles(new Array<number>(CELLS).fill(0))).toBe(false);
    expect(countSolutions(new Array<number>(CELLS).fill(0), 2)).toBe(2);
  });
});

describe('moves', () => {
  const state = newSudoku(11, 'easy');

  it('enter puts a digit on a blank square and clears it when entered again', () => {
    const cell = blank(state);
    const one = enter(state, cell, 5) as SudokuState;
    expect(valueAt(one, cell)).toBe(5);
    const back = enter(one, cell, 5) as SudokuState;
    expect(valueAt(back, cell)).toBe(0);
    const swapped = enter(one, cell, 6) as SudokuState;
    expect(valueAt(swapped, cell)).toBe(6);
  });

  it('enter does nothing on a given square or with a bad digit', () => {
    const given = state.givens.search(/[1-9]/);
    expect(enter(state, given, 1)).toBeNull();
    expect(enter(state, blank(state), 0)).toBeNull();
    expect(enter(state, blank(state), 10)).toBeNull();
    expect(enter(state, 81, 1)).toBeNull();
  });

  it('enter wipes the square\'s notes and the digit from the notes of its row, column and box', () => {
    const [a, b] = twoBlanksInARow(state);
    let s = toggleNote(state, a, 4) as SudokuState;
    s = toggleNote(s, a, 7) as SudokuState;
    s = toggleNote(s, b, 4) as SudokuState;
    s = toggleNote(s, b, 8) as SudokuState;
    const after = enter(s, a, 4) as SudokuState;
    expect(after.notes[a]).toBe(0);
    expect(hasNote(after, b, 4)).toBe(false);
    expect(hasNote(after, b, 8)).toBe(true);
  });

  it('erase clears an entry and notes, and does nothing on an empty or given square', () => {
    const cell = blank(state);
    expect(erase(state, cell)).toBeNull();
    expect(erase(state, state.givens.search(/[1-9]/))).toBeNull();
    const filled = enter(state, cell, 3) as SudokuState;
    expect(valueAt(erase(filled, cell) as SudokuState, cell)).toBe(0);
    const noted = toggleNote(state, cell, 3) as SudokuState;
    const cleared = erase(noted, cell) as SudokuState;
    expect(cleared.notes[cell]).toBe(0);
  });

  it('toggleNote switches a note on and off, only on an empty non-given square', () => {
    const cell = blank(state);
    const on = toggleNote(state, cell, 9) as SudokuState;
    expect(hasNote(on, cell, 9)).toBe(true);
    const off = toggleNote(on, cell, 9) as SudokuState;
    expect(hasNote(off, cell, 9)).toBe(false);
    expect(toggleNote(state, state.givens.search(/[1-9]/), 2)).toBeNull();
    expect(toggleNote(enter(state, cell, 2) as SudokuState, cell, 3)).toBeNull();
  });

  it('never changes the state it was given', () => {
    const before = JSON.stringify(state);
    enter(state, blank(state), 5);
    toggleNote(state, blank(state), 5);
    erase(state, blank(state));
    expect(JSON.stringify(state)).toBe(before);
  });

  it('shows clashes for a repeat in a row, column or box only', () => {
    const [a, b] = twoBlanksInARow(state);
    // The solution's digit can never clash with a given.
    const digit = Number(state.solution[a]);
    let s = enter(state, a, digit) as SudokuState;
    expect(clashes(s)[a]).toBe(false);
    // Put the same digit beside it, the same row.
    s = enter(s, b, digit) as SudokuState;
    expect(clashes(s)[a]).toBe(true);
    expect(clashes(s)[b]).toBe(true);
    // Taking it off again removes the clash.
    s = enter(s, b, digit) as SudokuState;
    expect(clashes(s)[a]).toBe(false);
  });

  it('counts digits on the board', () => {
    const counts = digitCounts(fillAll(state));
    for (let d = 1; d <= 9; d++) {
      expect(counts[d]).toBe(9);
    }
    expect(digitCounts(state).slice(1).reduce((a, b) => a + b, 0)).toBe(givensCount(state));
  });

  it('is won when every square matches the solution, and not before', () => {
    const full = fillAll(state);
    expect(isWon(full)).toBe(true);
    const cell = blank(state);
    expect(isWon(erase(full, cell) as SudokuState)).toBe(false);
    const wrong = enter(erase(full, cell) as SudokuState, cell, (Number(state.solution[cell]) % 9) + 1) as SudokuState;
    expect(isWon(wrong)).toBe(false);
  });
});

describe('saving', () => {
  function roundTrip(state: SudokuState): SudokuState {
    const saved = JSON.parse(JSON.stringify(encodeSudoku(state))) as Record<string, unknown>;
    return decodeSudoku(saved, state.seed);
  }

  it('round-trips a game with entries and notes', () => {
    for (const level of LEVELS) {
      let s = newSudoku(5, level);
      const cell = blank(s);
      s = enter(s, cell, 7) as SudokuState;
      const other = blank(s, cell + 1);
      s = toggleNote(s, other, 1) as SudokuState;
      s = toggleNote(s, other, 9) as SudokuState;
      expect(roundTrip(s)).toEqual(s);
    }
  });

  const good = encodeSudoku(newSudoku(5, 'hard'));
  const rejects: Record<string, Record<string, unknown>> = {
    'unknown level': { ...good, v: 'impossible' },
    'short givens': { ...good, p: '123' },
    'givens with a letter': { ...good, p: 'x'.repeat(81) },
    'missing entries': { ...good, e: undefined },
    'short entries': { ...good, e: '0'.repeat(80) },
    'solution with a blank': { ...good, s: '0' + (good.s as string).slice(1) },
    'solution that repeats': { ...good, s: '1'.repeat(81) },
    'short notes': { ...good, n: '00' },
    'notes with bad characters': { ...good, n: 'zz'.repeat(81) },
  };
  for (const [name, raw] of Object.entries(rejects)) {
    it(`rejects ${name}`, () => {
      expect(() => decodeSudoku(raw, 5)).toThrow(Error);
    });
  }

  it('rejects contradictions', () => {
    const s = newSudoku(5, 'easy');
    const given = s.givens.search(/[1-9]/);
    const base = encodeSudoku(s);
    // A given that is not what the solution says.
    const otherDigit = String((Number(s.solution[given]) % 9) + 1);
    const badGivens = s.givens.slice(0, given) + otherDigit + s.givens.slice(given + 1);
    expect(() => decodeSudoku({ ...base, p: badGivens }, 5)).toThrow(Error);
    // An entry on a given square.
    const badEntries = '0'.repeat(given) + '5' + '0'.repeat(CELLS - given - 1);
    expect(() => decodeSudoku({ ...base, e: badEntries }, 5)).toThrow(Error);
    // Notes on a given square.
    const noted = '00'.repeat(given) + '01' + '00'.repeat(CELLS - given - 1);
    expect(() => decodeSudoku({ ...base, n: noted }, 5)).toThrow(Error);
    // A note mask beyond nine bits.
    const cell = blank(s);
    const huge = '00'.repeat(cell) + 'vv' + '00'.repeat(CELLS - cell - 1);
    expect(() => decodeSudoku({ ...base, n: huge }, 5)).toThrow(Error);
  });

  it('knows every level id', () => {
    const levels: SudokuLevel[] = ['easy', 'medium', 'hard'];
    expect([...LEVELS]).toEqual(levels);
  });
});
