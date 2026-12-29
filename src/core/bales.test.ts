import { describe, expect, it } from 'vitest';
import {
  BOX,
  COLS,
  KINDS,
  LEVELS,
  ROWS,
  SHAPES,
  clearRows,
  decodeBales,
  drop,
  encodeBales,
  fall,
  fits,
  fullRows,
  kindOf,
  land,
  landingRow,
  newBales,
  nextKind,
  pieceSquares,
  place,
  shift,
  spawn,
  speed,
  stage,
  turn,
  type BalesState,
  type Piece,
} from './bales';

/** The state with a different falling piece. */
function withPiece(state: BalesState, piece: Piece | null): BalesState {
  return { ...state, piece };
}

/** The state with the given [row, col, kind] squares set on the board. */
function withBales(state: BalesState, cells: [number, number, string][]): BalesState {
  const board = state.board.split('');
  for (const [row, col, kind] of cells) {
    board[row * COLS + col] = kind;
  }
  return { ...state, board: board.join('') };
}

/** The state with whole rows filled, except for the given columns. */
function withFullRows(state: BalesState, rows: number[], gaps: number[] = []): BalesState {
  const cells: [number, number, string][] = [];
  for (const row of rows) {
    for (let col = 0; col < COLS; col++) {
      if (!gaps.includes(col)) {
        cells.push([row, col, '3']);
      }
    }
  }
  return withBales(state, cells);
}

function at(state: BalesState, row: number, col: number): string {
  return state.board[row * COLS + col];
}

/** The pair of bales, lying flat with its left one at (row, col). */
const pair = (row: number, col: number): Piece => ({ kind: 1, turn: 0, row, col });

describe('shapes', () => {
  it('has two, three or five squares in every turn, never four, inside the box', () => {
    expect(SHAPES).toHaveLength(KINDS);
    for (let kind = 0; kind < KINDS; kind++) {
      expect(SHAPES[kind]).toHaveLength(4);
      for (const squares of SHAPES[kind]) {
        expect([2, 3, 5]).toContain(squares.length);
        for (const [row, col] of squares) {
          expect(row).toBeGreaterThanOrEqual(0);
          expect(col).toBeGreaterThanOrEqual(0);
          expect(row).toBeLessThan(BOX[kind]);
          expect(col).toBeLessThan(BOX[kind]);
        }
      }
    }
  });

  it('comes back to turn 0 after a fourth quarter turn', () => {
    for (let kind = 0; kind < KINDS; kind++) {
      const n = BOX[kind];
      const again = SHAPES[kind][3]
        .map(([r, c]) => [c, n - 1 - r])
        .sort((a, b) => a[0] - b[0] || a[1] - b[1]);
      expect(again).toEqual(SHAPES[kind][0].map(([r, c]) => [r, c]));
    }
  });

  it('turns the row of three from flat to upright', () => {
    expect(SHAPES[0][0]).toEqual([[1, 0], [1, 1], [1, 2]]);
    expect(SHAPES[0][1]).toEqual([[0, 1], [1, 1], [2, 1]]);
  });
});

describe('the sequence of shapes', () => {
  it('holds each kind once in every bag of six', () => {
    for (const seed of [0, 1, 42, 123456789]) {
      for (let bag = 0; bag < 20; bag++) {
        const kinds: number[] = [];
        for (let i = 0; i < KINDS; i++) {
          kinds.push(kindOf(seed, bag * KINDS + i));
        }
        expect(kinds.sort()).toEqual([0, 1, 2, 3, 4, 5]);
      }
    }
  });

  it('is the same every time for a seed, and differs between seeds', () => {
    const run = (seed: number) => Array.from({ length: 50 }, (_, n) => kindOf(seed, n)).join('');
    expect(run(7)).toBe(run(7));
    expect(run(7)).not.toBe(run(8));
  });

  it('says which shape comes next', () => {
    const state = newBales(99, 'easy');
    expect(nextKind(state)).toBe(kindOf(99, 1));
    expect(nextKind(spawn(state))).toBe(kindOf(99, 2));
  });
});

describe('a new game', () => {
  it('has an empty loft and the first shape centred on the top row', () => {
    for (const level of LEVELS) {
      for (let seed = 0; seed < 30; seed++) {
        const state = newBales(seed, level);
        const piece = state.piece as Piece;
        expect(state.board).toBe('.'.repeat(ROWS * COLS));
        expect(piece.kind).toBe(kindOf(seed, 0));
        expect(piece.turn).toBe(0);
        expect(piece.col).toBe(Math.floor((COLS - BOX[piece.kind]) / 2));
        expect(Math.min(...pieceSquares(piece).map(([row]) => row))).toBe(0);
        expect([state.count, state.rows, state.score, state.over]).toEqual([0, 0, 0, false]);
        expect(fits(state.board, piece)).toBe(true);
      }
    }
  });

  it('puts the row of three a row above its box and the pair in the middle', () => {
    const rowOfThree = Array.from({ length: 100 }, (_, seed) => newBales(seed, 'easy')).find((s) => s.piece?.kind === 0);
    expect(rowOfThree?.piece?.row).toBe(-1);
    expect(rowOfThree?.piece?.col).toBe(3);
    const pairOne = Array.from({ length: 100 }, (_, seed) => newBales(seed, 'easy')).find((s) => s.piece?.kind === 1);
    expect(pairOne?.piece?.row).toBe(0);
    expect(pairOne?.piece?.col).toBe(3);
  });
});

describe('moving', () => {
  const base = newBales(1, 'easy');

  it('shifts left and right', () => {
    const state = withPiece(base, pair(5, 4));
    expect(shift(state, -1)?.piece).toEqual(pair(5, 3));
    expect(shift(state, 1)?.piece).toEqual(pair(5, 5));
  });

  it('is stopped by the walls', () => {
    expect(shift(withPiece(base, pair(5, 0)), -1)).toBeNull();
    expect(shift(withPiece(base, pair(5, COLS - 2)), 1)).toBeNull();
  });

  it('is stopped by other bales', () => {
    const state = withBales(withPiece(base, pair(5, 4)), [[5, 6, '2'], [5, 3, '2']]);
    expect(shift(state, 1)).toBeNull();
    expect(shift(state, -1)).toBeNull();
  });

  it('does nothing without a piece', () => {
    const state = withPiece(base, null);
    expect(shift(state, 1)).toBeNull();
    expect(turn(state)).toBeNull();
    expect(fall(state)).toBeNull();
  });

  it('does not change the state it was given', () => {
    const state = withPiece(base, pair(5, 4));
    shift(state, 1);
    fall(state);
    expect(state.piece).toEqual(pair(5, 4));
  });
});

describe('turning', () => {
  const base = newBales(1, 'easy');

  it('turns a quarter clockwise where there is room', () => {
    const state = withPiece(base, { kind: 2, turn: 0, row: 5, col: 4 });
    const turned = turn(state);
    expect(turned?.piece).toEqual({ kind: 2, turn: 1, row: 5, col: 4 });
    expect(turn(turn(turn(turned as BalesState) as BalesState) as BalesState)?.piece?.turn).toBe(0);
  });

  it('kicks sideways off a wall', () => {
    // Upright at the left wall (its squares are in column 0); flat it would hang out one column.
    const state = withPiece(base, { kind: 0, turn: 1, row: 5, col: -1 });
    expect(fits(state.board, state.piece as Piece)).toBe(true);
    expect(turn(state)?.piece).toEqual({ kind: 0, turn: 2, row: 5, col: 0 });
  });

  it('kicks off another bale', () => {
    // Turning in place would land on the bale at (6, 4); a column to the side is clear.
    const state = withBales(withPiece(base, { kind: 3, turn: 0, row: 4, col: 3 }), [[6, 4, '5']]);
    // Turned, its squares are (4,4)(4,5)(5,4)(5,5)(6,4).
    const turned = turn(state);
    expect(turned?.piece?.turn).toBe(1);
    expect(turned?.piece?.col).not.toBe(3);
    expect(fits(state.board, turned?.piece as Piece)).toBe(true);
  });

  it('tries one row higher when sideways does not help', () => {
    // An upright row of three in a one-wide well cannot go flat anywhere on its row, but can a row up.
    let state = withPiece(base, { kind: 0, turn: 1, row: 4, col: 2 });
    const cells: [number, number, string][] = [];
    // Block the flat position on row 5 (it lies on the middle row of its box) at every nudge.
    for (let col = 0; col < COLS; col++) {
      if (col !== 3) {
        cells.push([5, col, '4']);
      }
    }
    state = withBales(state, cells);
    expect(fits(state.board, state.piece as Piece)).toBe(true);
    const turned = turn(state);
    expect(turned?.piece).toEqual({ kind: 0, turn: 2, row: 3, col: 2 });
  });

  it('gives up when boxed in', () => {
    const piece: Piece = { kind: 2, turn: 0, row: 5, col: 3 };
    let state = withPiece(base, piece);
    const cells: [number, number, string][] = [];
    const mine = pieceSquares(piece).map(([row, col]) => `${row},${col}`);
    for (let row = 0; row < ROWS; row++) {
      for (let col = 0; col < COLS; col++) {
        if (!mine.includes(`${row},${col}`)) {
          cells.push([row, col, '5']);
        }
      }
    }
    state = withBales(state, cells);
    expect(fits(state.board, piece)).toBe(true);
    expect(turn(state)).toBeNull();
  });
});

describe('falling and dropping', () => {
  const base = newBales(1, 'easy');

  it('falls a row at a time', () => {
    expect(fall(withPiece(base, pair(5, 4)))?.piece).toEqual(pair(6, 4));
  });

  it('stops on the floor', () => {
    const state = withPiece(base, pair(ROWS - 1, 4));
    expect(fall(state)).toBeNull();
    expect(landingRow(state)).toBe(ROWS - 1);
  });

  it('stops on a bale', () => {
    const state = withBales(withPiece(base, pair(2, 4)), [[9, 5, '0']]);
    expect(fall(withPiece(state, pair(8, 4)))).toBeNull();
    expect(landingRow(state)).toBe(8);
    expect(drop(state).piece).toEqual(pair(8, 4));
  });

  it('drops to the floor on an empty loft, and a dropped piece cannot fall further', () => {
    const state = withPiece(base, pair(0, 4));
    expect(landingRow(state)).toBe(ROWS - 1);
    const dropped = drop(state);
    expect(dropped.piece?.row).toBe(ROWS - 1);
    expect(fall(dropped)).toBeNull();
    expect(dropped.board).toBe(state.board);
  });

  it('may fall while partly above the top', () => {
    const state = withPiece(base, { kind: 0, turn: 1, row: -3, col: 3 });
    expect(fits(state.board, state.piece as Piece)).toBe(true);
    expect(fall(state)?.piece?.row).toBe(-2);
  });
});

describe('placing', () => {
  const base = newBales(1, 'easy');

  it('writes the kind of the shape into the loft', () => {
    const placed = place(withPiece(base, { kind: 4, turn: 0, row: 13, col: 3 }));
    expect(placed.piece).toBeNull();
    expect(placed.over).toBe(false);
    // Kind 4, the trough: (0,0)(0,2)(1,0)(1,1)(1,2) in its box.
    expect([at(placed, 13, 3), at(placed, 13, 4), at(placed, 13, 5)]).toEqual(['4', '.', '4']);
    expect([at(placed, 14, 3), at(placed, 14, 4), at(placed, 14, 5)]).toEqual(['4', '4', '4']);
    expect(placed.board.replace(/\./g, '')).toBe('44444');
  });

  it('ends the game when part of the shape is above the top', () => {
    // Upright: one bale on the top row and one above it.
    const placed = place(withPiece(base, { kind: 1, turn: 1, row: -1, col: 4 }));
    expect(placed.over).toBe(true);
    expect(placed.piece).toBeNull();
    expect(placed.board.replace(/\./g, '')).toBe('1');
  });
});

describe('clearing rows', () => {
  const base = newBales(1, 'easy');

  it('finds the full rows', () => {
    expect(fullRows(base)).toEqual([]);
    expect(fullRows(withFullRows(base, [3, 14]))).toEqual([3, 14]);
    expect(fullRows(withFullRows(base, [5], [2]))).toEqual([]);
  });

  it('clears one row and moves the rows above down', () => {
    const state = withBales(withFullRows(base, [14]), [[13, 0, '2'], [12, 8, '5']]);
    const cleared = clearRows(state);
    expect(fullRows(cleared)).toEqual([]);
    expect(cleared.rows).toBe(1);
    expect(cleared.score).toBe(10);
    expect(at(cleared, 14, 0)).toBe('2');
    expect(at(cleared, 13, 8)).toBe('5');
    expect(cleared.board.replace(/\./g, '')).toBe('52');
  });

  it('clears three rows for 90', () => {
    const state = withBales(withFullRows(base, [12, 13, 14]), [[11, 3, '4']]);
    const cleared = clearRows(state);
    expect(cleared.rows).toBe(3);
    expect(cleared.score).toBe(90);
    expect(at(cleared, 14, 3)).toBe('4');
    expect(cleared.board.replace(/\./g, '')).toBe('4');
  });

  it('clears rows that are not next to each other', () => {
    const state = withBales(withFullRows(base, [12, 14]), [[13, 3, '2'], [11, 2, '5']]);
    const cleared = clearRows(state);
    expect(cleared.rows).toBe(2);
    expect(cleared.score).toBe(40);
    expect(at(cleared, 14, 3)).toBe('2');
    expect(at(cleared, 13, 2)).toBe('5');
    expect(cleared.board.replace(/\./g, '')).toBe('52');
  });

  it('multiplies the score by the stage', () => {
    const state = { ...withFullRows(base, [13, 14]), rows: 20 };
    expect(stage(state)).toBe(3);
    const cleared = clearRows(state);
    expect(cleared.score).toBe(120);
    expect(cleared.rows).toBe(22);
  });

  it('leaves the state alone when nothing is full', () => {
    expect(clearRows(base)).toBe(base);
  });
});

describe('spawning and landing', () => {
  const base = newBales(5, 'medium');

  it('brings the next shape in at the top', () => {
    const next = spawn(withPiece(base, null));
    const piece = next.piece as Piece;
    expect(next.count).toBe(1);
    expect(piece.kind).toBe(kindOf(5, 1));
    expect(piece.turn).toBe(0);
    expect(piece.col).toBe(Math.floor((COLS - BOX[piece.kind]) / 2));
    expect(Math.min(...pieceSquares(piece).map(([row]) => row))).toBe(0);
  });

  it('ends the game when the top is blocked', () => {
    const blocked = withFullRows(withPiece(base, null), [0, 1], []);
    const next = spawn(blocked);
    expect(next.over).toBe(true);
    expect(next.piece).toBeNull();
  });

  it('does nothing once the game is over', () => {
    const over = { ...withPiece(base, null), over: true };
    expect(spawn(over)).toBe(over);
  });

  it('lands: places, clears and spawns', () => {
    // A pair dropped into the last two columns completes the row.
    let state = withFullRows(base, [14], [7, 8]);
    state = withPiece(state, { kind: 1, turn: 0, row: 0, col: 7 });
    state = drop(state);
    const landed = land(state);
    expect(landed.rows).toBe(1);
    expect(landed.score).toBe(10);
    expect(landed.board).toBe('.'.repeat(ROWS * COLS));
    expect(landed.count).toBe(1);
    expect(landed.piece?.kind).toBe(kindOf(5, 1));
    expect(landed.over).toBe(false);
  });

  it('ends the game when a shape lands above the top', () => {
    const landed = land(withPiece(base, pair(-1, 4)));
    expect(landed.over).toBe(true);
    expect(landed.piece).toBeNull();
    expect(landed.count).toBe(0);
  });
});

describe('stage and speed', () => {
  it('starts at stage 1 and rises every ten rows', () => {
    const base = newBales(1, 'easy');
    expect(stage(base)).toBe(1);
    expect(stage({ ...base, rows: 9 })).toBe(1);
    expect(stage({ ...base, rows: 10 })).toBe(2);
    expect(stage({ ...base, rows: 35 })).toBe(4);
  });

  it('starts at the pace of the level', () => {
    expect(speed(newBales(1, 'easy'))).toBe(900);
    expect(speed(newBales(1, 'medium'))).toBe(650);
    expect(speed(newBales(1, 'hard'))).toBe(420);
  });

  it('quickens each stage', () => {
    expect(speed({ ...newBales(1, 'easy'), rows: 10 })).toBe(765);
    expect(speed({ ...newBales(1, 'hard'), rows: 20 })).toBe(Math.round(420 * 0.85 * 0.85));
  });

  it('never goes below the floor of the level', () => {
    expect(speed({ ...newBales(1, 'easy'), rows: 1000 })).toBe(250);
    expect(speed({ ...newBales(1, 'medium'), rows: 1000 })).toBe(150);
    expect(speed({ ...newBales(1, 'hard'), rows: 1000 })).toBe(100);
  });
});

describe('saving', () => {
  it('round trips a game in progress', () => {
    let state = newBales(77, 'hard');
    state = land(drop(state));
    state = land(drop(shift(state, 1) ?? state));
    state = { ...state, rows: 12, score: 1500 };
    const save = JSON.parse(JSON.stringify(encodeBales(state)));
    expect(decodeBales(save, 77)).toEqual(state);
  });

  it('round trips a piece above the top and a finished game', () => {
    const start = newBales(3, 'easy');
    const high = withPiece(start, { kind: 0, turn: 1, row: -3, col: 3 });
    expect(decodeBales(encodeBales(high), 3)).toEqual(high);
    const over = { ...withFullRows(start, [0, 1]), piece: null, over: true };
    expect(decodeBales(encodeBales(over), 3)).toEqual(over);
  });

  it('throws on damaged saves', () => {
    const state = newBales(9, 'medium');
    const good = encodeBales(state);
    const damaged: Record<string, unknown>[] = [
      { ...good, v: 'impossible' },
      { ...good, b: (good.b as string).slice(1) },
      { ...good, b: 'x' + (good.b as string).slice(1) },
      { ...good, b: 5 },
      { ...good, p: '9,0,0,0' },
      { ...good, p: '1,4,0,0' },
      { ...good, p: '1,0,0' },
      { ...good, p: '1,0,0,9' },
      { ...good, p: '1,0,40,4' },
      { ...good, p: '' },
      { ...good, o: 1 },
      { ...good, o: 2 },
      { ...good, n: -1 },
      { ...good, r: 1.5 },
      { ...good, s: '10' },
      { ...good, s: -100 },
    ];
    for (const save of damaged) {
      expect(() => decodeBales(save, 9)).toThrow(Error);
    }
    // A shape sitting on bales.
    const onBale = withFullRows(state, [0, 1, 2]);
    expect(() => decodeBales(encodeBales(onBale), 9)).toThrow(Error);
    // A game saved before version 1.10, when the loft was 10 wide and 18 high.
    expect(() => decodeBales({ ...good, b: '.'.repeat(180) }, 9)).toThrow(Error);
    // Over, yet a shape is still falling.
    expect(() => decodeBales({ ...good, o: 1 }, 9)).toThrow(Error);
    expect(decodeBales(good, 9)).toEqual(state);
  });
});
