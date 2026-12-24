import { describe, expect, it } from 'vitest';
import {
  LEVELS,
  PIECES,
  SNAP,
  decodeJigsaw,
  encodeJigsaw,
  homeCount,
  isWon,
  lay,
  newJigsaw,
  pieceCount,
  placeOf,
  putBack,
  sizeOf,
  traySlots,
  type JigsawState,
} from './jigsaw';

describe('newJigsaw', () => {
  it('starts with every piece in the tray, each in a place of its own', () => {
    for (const level of LEVELS) {
      for (const tall of [false, true]) {
        const state = newJigsaw(12, level, 'photo', tall);
        const [long, short] = PIECES[level];
        expect(pieceCount(state)).toBe(long * short);
        expect(homeCount(state)).toBe(0);
        const slots = traySlots(state);
        expect([...slots].sort((a, b) => a - b)).toEqual(slots.map((_, i) => i));
        const { cols, rows } = sizeOf(state);
        expect(cols > rows).toBe(!tall);
      }
    }
  });

  it('mixes the tray up differently for each seed', () => {
    expect(traySlots(newJigsaw(1, 'medium'))).toEqual(traySlots(newJigsaw(1, 'medium')));
    expect(traySlots(newJigsaw(1, 'medium'))).not.toEqual(traySlots(newJigsaw(2, 'medium')));
  });
});

describe('moving pieces', () => {
  const start = newJigsaw(3, 'medium', 'pond');

  it('clicks a piece in when it is let go near its place', () => {
    // Piece 8 of a jigsaw 6 across belongs in column 2 of row 1.
    for (const [dx, dy] of [
      [0, 0],
      [SNAP - 0.01, 0.01 - SNAP],
      [-0.3, 0.2],
    ]) {
      expect(placeOf(lay(start, 8, 2 + dx, 1 + dy)!, 8)).toEqual({ in: 'home' });
    }
  });

  it('leaves a piece lying where it is put when that is the wrong place', () => {
    const next = lay(start, 8, 4.5, 2.25)!;
    expect(placeOf(next, 8)).toEqual({ in: 'board', x: 4.5, y: 2.25 });
    expect(homeCount(next)).toBe(0);
    const nearly = lay(start, 8, 2 + SNAP + 0.1, 1)!;
    expect(placeOf(nearly, 8).in).toBe('board');
  });

  it('keeps pieces on the board', () => {
    expect(placeOf(lay(start, 0, 9, 9)!, 0)).toEqual({ in: 'board', x: 5, y: 3 });
    expect(placeOf(lay(start, 23, -1, -0.4)!, 23)).toEqual({ in: 'board', x: 0, y: 0 });
  });

  it('puts a piece back in the tray', () => {
    const out = lay(start, 8, 5, 3)!;
    expect(putBack(out, 8)).toEqual(start);
    expect(putBack(start, 8)).toBeNull();
  });

  it('never moves a piece that is home', () => {
    const home = lay(start, 8, 2, 1)!;
    expect(lay(home, 8, 4, 2)).toBeNull();
    expect(putBack(home, 8)).toBeNull();
  });

  it('does nothing for a piece that has not moved, or is not there', () => {
    const out = lay(start, 8, 5, 3)!;
    expect(lay(out, 8, 5.01, 3)).toBeNull();
    expect(lay(start, 24, 0, 0)).toBeNull();
    expect(lay(start, -1, 0, 0)).toBeNull();
    expect(lay(start, 1, NaN, 0)).toBeNull();
  });

  it('is won when every piece is home', () => {
    for (const level of LEVELS) {
      for (const tall of [false, true]) {
        let state: JigsawState = newJigsaw(8, level, 'photo', tall);
        const { cols } = sizeOf(state);
        for (let piece = 0; piece < pieceCount(state); piece++) {
          expect(isWon(state)).toBe(false);
          state = lay(state, piece, piece % cols, Math.floor(piece / cols))!;
        }
        expect(isWon(state)).toBe(true);
      }
    }
  });
});

describe('Jigsaw saves', () => {
  const save = (state: JigsawState) => JSON.parse(JSON.stringify(encodeJigsaw(state))) as Record<string, unknown>;

  it('round-trips pieces home, loose (even at the far corner) and in the tray', () => {
    for (const level of LEVELS) {
      for (const tall of [false, true]) {
        let state = newJigsaw(31, level, 'photo', tall);
        state = lay(state, 0, 0, 0)!;
        state = lay(state, 1, 99, 99)!;
        state = lay(state, 2, 0.6, 1.2)!;
        expect(decodeJigsaw(save(state), 31)).toEqual(state);
      }
    }
  });

  it('rejects damage', () => {
    const good = save(newJigsaw(31, 'easy', 'yard'));
    const bad: Record<string, unknown>[] = [
      { v: 'silly' },
      { p: 'moon' },
      { t: 2 },
      { t: 1 },
      { a: '..' },
      { a: `zz${'..'.repeat(11)}` },
      { a: `.#${'..'.repeat(11)}` },
      { a: undefined },
    ];
    for (const change of bad) {
      expect(() => decodeJigsaw({ ...good, ...change }, 31), JSON.stringify(change)).toThrow();
    }
  });
});
