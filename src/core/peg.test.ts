import { describe, expect, it } from 'vitest';
import {
  CENTRE,
  EMPTY,
  HOLES,
  LEVELS,
  OFF,
  PEG,
  decodePeg,
  encodePeg,
  hasMoves,
  isHole,
  isPerfect,
  isWon,
  jump,
  jumpsFrom,
  moves,
  newPeg,
  pegCount,
  type PegState,
} from './peg';

/** A board from rows of 'o', '.' and '#', written as a 7 x 7 picture. */
function boardOf(rows: string[]): PegState {
  const base = newPeg(1);
  return { ...base, board: rows.join('') };
}

describe('Peg Solitaire rules', () => {
  it('starts with 32 pegs and the centre empty', () => {
    const state = newPeg(7, 'english');
    expect(HOLES).toHaveLength(33);
    expect(pegCount(state)).toBe(32);
    expect(state.board[CENTRE]).toBe(EMPTY);
    expect(state.board[0]).toBe(OFF);
    expect(state.board[2]).toBe(PEG);
    expect(LEVELS).toEqual(['english']);
  });

  it('is the same game whatever the seed', () => {
    expect(newPeg(1).board).toBe(newPeg(99).board);
  });

  it('has four opening jumps, all into the centre', () => {
    const state = newPeg(1);
    const all = moves(state);
    expect(all).toHaveLength(4);
    expect(all.every((m) => m.to === CENTRE)).toBe(true);
    expect(jumpsFrom(state, 10)).toEqual([CENTRE]);
    expect(jumpsFrom(state, 0)).toEqual([]);
    expect(jumpsFrom(state, CENTRE)).toEqual([]);
  });

  it('jumps, taking the peg in between', () => {
    const state = newPeg(1);
    const next = jump(state, 10, CENTRE);
    expect(next).not.toBeNull();
    expect(next?.board[10]).toBe(EMPTY);
    expect(next?.board[17]).toBe(EMPTY);
    expect(next?.board[CENTRE]).toBe(PEG);
    expect(pegCount(next as PegState)).toBe(31);
    expect(state.board[10]).toBe(PEG);
  });

  it('refuses illegal jumps', () => {
    const state = newPeg(1);
    expect(jump(state, 10, 17)).toBeNull();
    expect(jump(state, 9, CENTRE)).toBeNull();
    expect(jump(state, 0, 2)).toBeNull();
    expect(jump(state, 3, 31)).toBeNull();
    expect(jump(state, CENTRE, 10)).toBeNull();
    expect(jump(state, -1, 3)).toBeNull();
  });

  it('never jumps off the board or into a corner', () => {
    const state = boardOf(['##o.o##', '##o.o##', 'ooooooo', 'ooooooo', 'ooooooo', '##ooo##', '##ooo##']);
    expect(jumpsFrom(state, 14)).toEqual([]);
    for (const m of moves(state)) {
      expect(isHole(m.to)).toBe(true);
    }
  });

  it('wins on one peg, perfect only in the centre', () => {
    const inCentre = boardOf(['##...##', '##...##', '.......', '...o...', '.......', '##...##', '##...##']);
    const elsewhere = boardOf(['##o..##', '##...##', '.......', '.......', '.......', '##...##', '##...##']);
    expect(isWon(inCentre)).toBe(true);
    expect(isPerfect(inCentre)).toBe(true);
    expect(isWon(elsewhere)).toBe(true);
    expect(isPerfect(elsewhere)).toBe(false);
    expect(isWon(newPeg(1))).toBe(false);
  });

  it('detects a dead end', () => {
    const stuck = boardOf(['##o..##', '##...##', 'o.....o', '.......', '.......', '##...##', '##..o##']);
    expect(pegCount(stuck)).toBe(4);
    expect(hasMoves(stuck)).toBe(false);
    expect(isWon(stuck)).toBe(false);
    expect(hasMoves(newPeg(1))).toBe(true);
  });

  it('can be played through a short game', () => {
    let state = newPeg(1);
    const first = jump(state, 10, CENTRE);
    expect(first).not.toBeNull();
    state = first as PegState;
    expect(moves(state).length).toBeGreaterThan(0);
  });
});

describe('Peg Solitaire save', () => {
  it('round trips', () => {
    const state = jump(newPeg(5), 10, CENTRE) as PegState;
    const raw = encodePeg(state);
    expect(decodePeg(JSON.parse(JSON.stringify(raw)), 5)).toEqual(state);
    expect(decodePeg(encodePeg(newPeg(3)), 3)).toEqual(newPeg(3));
  });

  it('rejects damaged saves', () => {
    const good = encodePeg(newPeg(1));
    const bad = (patch: Record<string, unknown>): void => {
      expect(() => decodePeg({ ...good, ...patch }, 1)).toThrow(Error);
    };
    bad({ v: 'french' });
    bad({ b: undefined });
    bad({ b: 42 });
    bad({ b: 'o'.repeat(48) });
    bad({ b: 'o'.repeat(50) });
    const board = newPeg(1).board;
    bad({ b: 'o' + board.slice(1) }); // a peg in a corner
    bad({ b: board.slice(0, 2) + 'x' + board.slice(3) }); // a bad character
    bad({ b: board.replace(/o/g, '.') }); // no pegs
    bad({ b: board.replace(/\./g, 'o') }); // no empty hole
  });
});
