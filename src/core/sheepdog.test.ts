import { describe, expect, it } from 'vitest';
import {
  LEVELS,
  SIZE,
  SQUARES,
  decodeSheepdog,
  encodeSheepdog,
  isWon,
  newSheepdog,
  placeSheep,
  step,
  stepMs,
  turn,
  type SheepdogState,
} from './sheepdog';

const sq = (row: number, col: number): number => row * SIZE + col;

/** A state with the given line, direction and loose sheep. */
function made(level: 'easy' | 'medium' | 'hard', line: number[], dir: SheepdogState['dir'], sheep: number): SheepdogState {
  return { ...newSheepdog(1, level), line, dir, sheep, gathered: line.length - 1, steps: line.length };
}

describe('a new game', () => {
  it('has the dog alone near the middle facing right, and a sheep away from its row and column', () => {
    for (const level of LEVELS) {
      for (let seed = 0; seed < 60; seed++) {
        const state = newSheepdog(seed, level);
        expect(state.line).toEqual([sq(7, 5)]);
        expect(state.dir).toBe('right');
        expect([state.gathered, state.steps, state.over]).toEqual([0, 0, false]);
        const row = Math.floor(state.sheep / SIZE);
        const col = state.sheep % SIZE;
        expect(row).not.toBe(7);
        expect(col).not.toBe(5);
        expect(Math.abs(row - 7) + Math.abs(col - 5)).toBeGreaterThanOrEqual(4);
      }
    }
  });

  it('is the same every time for a seed, and not for every seed', () => {
    expect(newSheepdog(5, 'easy')).toEqual(newSheepdog(5, 'easy'));
    const sheep = new Set(Array.from({ length: 40 }, (_, seed) => newSheepdog(seed, 'easy').sheep));
    expect(sheep.size).toBeGreaterThan(5);
  });

  it('never wins', () => {
    expect(isWon(newSheepdog(1, 'easy'))).toBe(false);
  });
});

describe('stepping', () => {
  it('runs one square the way it faces', () => {
    const next = step(made('medium', [sq(7, 5)], 'right', sq(2, 2)));
    expect(next.line).toEqual([sq(7, 6)]);
    expect(next.steps).toBe(2);
    expect(next.over).toBe(false);
  });

  it('drags the line along, the last sheep moving up to the one before', () => {
    const next = step(made('medium', [sq(7, 5), sq(7, 4), sq(7, 3)], 'right', sq(2, 2)));
    expect(next.line).toEqual([sq(7, 6), sq(7, 5), sq(7, 4)]);
  });

  it('gathers a sheep: the line grows by one and a new sheep appears on an empty square', () => {
    const state = made('medium', [sq(7, 5), sq(7, 4)], 'right', sq(7, 6));
    const next = step(state);
    expect(next.line).toEqual([sq(7, 6), sq(7, 5), sq(7, 4)]);
    expect(next.gathered).toBe(2);
    expect(next.sheep).toBe(placeSheep(state.seed, 2, next.line));
    expect(next.line).not.toContain(next.sheep);
    expect(next.over).toBe(false);
  });

  it('places the next sheep the same way every time and never on the line', () => {
    const line = [sq(0, 0), sq(0, 1), sq(0, 2)];
    expect(placeSheep(9, 3, line)).toBe(placeSheep(9, 3, line));
    for (let n = 0; n < 200; n++) {
      expect(line).not.toContain(placeSheep(9, n, line));
    }
    const full = Array.from({ length: SQUARES }, (_, i) => i);
    expect(placeSheep(9, 1, full)).toBe(-1);
  });

  it('ends the game when the dog runs into its own line', () => {
    // A hook: the dog is running left into a sheep in the middle of its own line.
    const state = made('hard', [sq(6, 5), sq(6, 6), sq(7, 6), sq(7, 5), sq(7, 4), sq(6, 4), sq(5, 4)], 'left', sq(0, 0));
    const next = step(state);
    expect(next.over).toBe(true);
    expect(next.line).toEqual(state.line);
  });

  it('lets the dog follow its own tail, which has moved on', () => {
    const state = made('medium', [sq(5, 5), sq(5, 6), sq(6, 6), sq(6, 5)], 'down', sq(0, 0));
    const next = step(state);
    expect(next.over).toBe(false);
    expect(next.line).toEqual([sq(6, 5), sq(5, 5), sq(5, 6), sq(6, 6)]);
  });

  it('ends the game at the fence on medium and hard', () => {
    for (const level of ['medium', 'hard'] as const) {
      expect(step(made(level, [sq(7, 14)], 'right', sq(0, 0))).over).toBe(true);
      expect(step(made(level, [sq(0, 3)], 'up', sq(9, 9))).over).toBe(true);
      expect(step(made(level, [sq(14, 3)], 'down', sq(9, 9))).over).toBe(true);
      expect(step(made(level, [sq(4, 0)], 'left', sq(9, 9))).over).toBe(true);
    }
  });

  it('comes back on the other side on easy', () => {
    expect(step(made('easy', [sq(7, 14)], 'right', sq(0, 0))).line).toEqual([sq(7, 0)]);
    expect(step(made('easy', [sq(0, 3)], 'up', sq(9, 9))).line).toEqual([sq(14, 3)]);
    expect(step(made('easy', [sq(14, 3)], 'down', sq(9, 9))).line).toEqual([sq(0, 3)]);
    expect(step(made('easy', [sq(4, 0)], 'left', sq(9, 9))).line).toEqual([sq(4, 14)]);
  });

  it('can gather a sheep across the edge on easy', () => {
    const next = step(made('easy', [sq(7, 14)], 'right', sq(7, 0)));
    expect(next.gathered).toBe(1);
    expect(next.line).toEqual([sq(7, 0), sq(7, 14)]);
  });

  it('does nothing once the game is over', () => {
    const over = { ...newSheepdog(1, 'easy'), over: true };
    expect(step(over)).toBe(over);
  });

  it('does not change the state it was given', () => {
    const state = made('medium', [sq(7, 5), sq(7, 4)], 'right', sq(7, 6));
    const copy = JSON.stringify(state);
    step(state);
    turn(state, 'up');
    expect(JSON.stringify(state)).toBe(copy);
  });

  it('ends the game when the last sheep fills the field', () => {
    // A snake through every square; the dog is at the end of it and the last sheep stands just ahead.
    const path: number[] = [];
    for (let row = 0; row < SIZE; row++) {
      for (let col = 0; col < SIZE; col++) {
        path.push(sq(row, row % 2 === 0 ? col : SIZE - 1 - col));
      }
    }
    const sheep = path[SQUARES - 1];
    const line = path.slice(0, SQUARES - 1).reverse();
    const next = step(made('easy', line, 'right', sheep));
    expect(next.gathered).toBe(SQUARES - 1);
    expect(next.line).toHaveLength(SQUARES);
    expect(next.sheep).toBe(-1);
    expect(next.over).toBe(true);
    expect(decodeSheepdog(encodeSheepdog(next), 1).over).toBe(true);
  });
});

describe('turning', () => {
  it('points the dog another way', () => {
    const state = made('medium', [sq(7, 5), sq(7, 4)], 'right', sq(2, 2));
    expect(turn(state, 'up')?.dir).toBe('up');
    expect(turn(state, 'down')?.dir).toBe('down');
  });

  it('ignores a turn back onto the first sheep', () => {
    const state = made('medium', [sq(7, 5), sq(7, 4)], 'right', sq(2, 2));
    expect(turn(state, 'left')).toBeNull();
    const downwards = made('medium', [sq(7, 5), sq(6, 5)], 'down', sq(2, 2));
    expect(turn(downwards, 'up')).toBeNull();
  });

  it('ignores a turn back across the edge on easy', () => {
    const state = made('easy', [sq(7, 0), sq(7, 14)], 'right', sq(2, 2));
    expect(turn(state, 'left')).toBeNull();
    expect(turn(state, 'up')?.dir).toBe('up');
  });

  it('lets a dog on its own turn round', () => {
    expect(turn(newSheepdog(1, 'easy'), 'left')?.dir).toBe('left');
  });

  it('ignores the way it is already running, and a finished game', () => {
    const state = newSheepdog(1, 'easy');
    expect(turn(state, 'right')).toBeNull();
    expect(turn({ ...state, over: true }, 'up')).toBeNull();
  });

  it('keeps the same line and sheep', () => {
    const state = made('hard', [sq(7, 5), sq(7, 4)], 'right', sq(2, 2));
    const turned = turn(state, 'up') as SheepdogState;
    expect(turned.line).toEqual(state.line);
    expect(turned.sheep).toBe(state.sheep);
  });
});

describe('pace', () => {
  it('starts at the pace of the level', () => {
    expect(stepMs(newSheepdog(1, 'easy'))).toBe(280);
    expect(stepMs(newSheepdog(1, 'medium'))).toBe(190);
    expect(stepMs(newSheepdog(1, 'hard'))).toBe(130);
  });

  it('quickens every five sheep', () => {
    const base = newSheepdog(1, 'hard');
    expect(stepMs({ ...base, gathered: 4 })).toBe(130);
    expect(stepMs({ ...base, gathered: 5 })).toBe(Math.round(130 * 0.96));
    expect(stepMs({ ...base, gathered: 10 })).toBe(Math.round(130 * 0.96 * 0.96));
  });

  it('never goes below the floor of the level', () => {
    expect(stepMs({ ...newSheepdog(1, 'easy'), gathered: 1000 })).toBe(180);
    expect(stepMs({ ...newSheepdog(1, 'medium'), gathered: 1000 })).toBe(120);
    expect(stepMs({ ...newSheepdog(1, 'hard'), gathered: 1000 })).toBe(85);
  });
});

describe('saving', () => {
  it('round trips a game in progress, on every level', () => {
    for (const level of LEVELS) {
      let state = newSheepdog(21, level);
      for (let i = 0; i < 6; i++) {
        state = step(state);
      }
      state = made(level, [sq(7, 6), sq(7, 5), sq(7, 4)], 'up', sq(3, 3));
      const save = JSON.parse(JSON.stringify(encodeSheepdog(state)));
      expect(decodeSheepdog(save, 1)).toEqual({ ...state, seed: 1 });
    }
  });

  it('round trips a new game and a finished one', () => {
    const start = newSheepdog(3, 'medium');
    expect(decodeSheepdog(encodeSheepdog(start), 3)).toEqual(start);
    const over = { ...step({ ...start, line: [sq(7, 14)], steps: 9 }), over: true };
    expect(decodeSheepdog(encodeSheepdog(over), 3)).toEqual(over);
  });

  it('throws on damaged saves', () => {
    const state = made('medium', [sq(7, 6), sq(7, 5), sq(7, 4)], 'right', sq(3, 3));
    const good = encodeSheepdog(state);
    const damaged: Record<string, unknown>[] = [
      { ...good, v: 'impossible' },
      { ...good, d: 'x' },
      { ...good, d: 5 },
      { ...good, l: '' },
      { ...good, l: 'a,b' },
      { ...good, l: [1, 2, 3] },
      { ...good, l: `${sq(7, 6)},${sq(7, 5)}` },
      { ...good, l: `${sq(7, 6)},${sq(7, 5)},${sq(7, 6)}` },
      { ...good, l: `${sq(7, 6)},${sq(7, 5)},${sq(2, 2)}` },
      { ...good, l: `${sq(7, 6)},${sq(7, 5)},999` },
      { ...good, s: 225 },
      { ...good, s: -2 },
      { ...good, s: -1 },
      { ...good, s: sq(7, 5) },
      { ...good, s: 1.5 },
      { ...good, n: 1 },
      { ...good, n: -1 },
      { ...good, t: 1 },
      { ...good, t: 'ten' },
      { ...good, o: 2 },
    ];
    for (const save of damaged) {
      expect(() => decodeSheepdog(save, 9)).toThrow(Error);
    }
    expect(decodeSheepdog(good, 9)).toEqual({ ...state, seed: 9 });
  });

  it('knows a line across the edge only on easy', () => {
    const wrapped = made('easy', [sq(7, 0), sq(7, 14)], 'right', sq(3, 3));
    expect(decodeSheepdog(encodeSheepdog(wrapped), 1).line).toEqual(wrapped.line);
    const fenced = { ...wrapped, level: 'medium' as const };
    expect(() => decodeSheepdog(encodeSheepdog(fenced), 1)).toThrow(Error);
  });
});
