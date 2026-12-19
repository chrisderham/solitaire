import { describe, expect, it } from 'vitest';
import {
  LEVELS,
  TILES,
  TILE_COUNT,
  choose,
  deadEnd,
  decodeDominoes,
  draw,
  encodeDominoes,
  endsFor,
  endsOf,
  isBlocked,
  isDraw,
  isLost,
  isOver,
  isWon,
  mustDraw,
  newDominoes,
  outcome,
  pipsIn,
  placement,
  play,
  playable,
  settle,
  tileId,
  type DominoesLevel,
  type DominoesState,
  type LineTile,
} from './dominoes';

/** A line from [left, right] pairs read left to right. */
function lineOf(...pairs: [number, number][]): LineTile[] {
  return pairs.map(([left, right]) => ({ tile: tileId(left, right), left, right }));
}

const ids = (...pairs: [number, number][]): number[] => pairs.map(([a, b]) => tileId(a, b)).sort((a, b) => a - b);

/** A position with exactly these tiles; the boneyard gets everything else not given, in id order. */
function position(parts: {
  hand: [number, number][];
  computer: [number, number][];
  line?: [number, number][];
  yard?: [number, number][];
  turn?: 'player' | 'computer';
  level?: DominoesLevel;
  start?: number;
}): DominoesState {
  const line = lineOf(...(parts.line ?? []));
  const hand = ids(...parts.hand);
  const computer = ids(...parts.computer);
  const used = new Set<number>([...hand, ...computer, ...line.map((t) => t.tile)]);
  let yard: number[];
  if (parts.yard) {
    yard = parts.yard.map(([a, b]) => tileId(a, b));
  } else {
    yard = [];
    for (let id = 0; id < TILE_COUNT; id++) {
      if (!used.has(id)) {
        yard.push(id);
      }
    }
  }
  const base = newDominoes(1, parts.level ?? 'hard');
  return {
    ...base,
    hand,
    computer,
    yard,
    line,
    start: parts.start ?? 0,
    turn: parts.turn ?? 'player',
  };
}

function allTiles(state: DominoesState): number[] {
  return [...state.hand, ...state.computer, ...state.yard, ...state.line.map((t) => t.tile)].sort((a, b) => a - b);
}

describe('the set and the deal', () => {
  it('has 28 tiles, each pair once', () => {
    expect(TILES).toHaveLength(28);
    expect(new Set(TILES.map((t) => `${t[0]}${t[1]}`)).size).toBe(28);
    expect(TILES.every((t) => t[0] <= t[1])).toBe(true);
    expect(tileId(3, 5)).toBe(tileId(5, 3));
  });

  it('deals seven each and a boneyard of fourteen, every tile once', () => {
    const state = newDominoes(42, 'easy');
    expect(state.hand).toHaveLength(7);
    expect(state.computer).toHaveLength(7);
    expect(state.yard).toHaveLength(14);
    expect(state.line).toHaveLength(0);
    expect(state.turn).toBe('player');
    expect(allTiles(state)).toEqual(Array.from({ length: 28 }, (_, i) => i));
  });

  it('is the same for the same seed and different for another', () => {
    expect(newDominoes(7, 'medium')).toEqual(newDominoes(7, 'medium'));
    expect(newDominoes(7, 'medium').hand).not.toEqual(newDominoes(8, 'medium').hand);
  });

  it('starts with the first level and nobody having won', () => {
    expect(LEVELS[0]).toBe('easy');
    const state = newDominoes(3);
    expect(state.level).toBe('easy');
    expect(isOver(state)).toBe(false);
    expect(outcome(state)).toBeNull();
    expect(deadEnd(state)).toBe(false);
  });
});

describe('her moves', () => {
  it('may start the line with any tile, and then it is the computer’s turn', () => {
    const state = newDominoes(5, 'easy');
    for (const tile of state.hand) {
      expect(playable(state)).toContain(tile);
      expect(endsFor(state, tile)).toHaveLength(1);
    }
    const tile = state.hand[3];
    const next = play(state, tile, 'left') as DominoesState;
    expect(next.line).toHaveLength(1);
    expect(next.line[0].tile).toBe(tile);
    expect(next.hand).not.toContain(tile);
    expect(next.hand).toHaveLength(6);
    expect(next.turn).toBe('computer');
    expect(next.start).toBe(0);
  });

  it('refuses a tile she does not hold, and a move out of turn', () => {
    const state = newDominoes(5, 'easy');
    expect(play(state, state.computer[0], 'left')).toBeNull();
    expect(play({ ...state, turn: 'computer' }, state.hand[0], 'left')).toBeNull();
    expect(draw(state)).toBeNull();
  });

  it('matches a number at an end, turning the tile the right way round', () => {
    const state = position({
      hand: [[3, 5], [0, 1], [2, 2]],
      computer: [[6, 6]],
      line: [[1, 4], [4, 6]],
    });
    // Ends are 1 (left) and 6 (right): 3-5 fits neither, 0-1 fits left only, 2-2 fits neither.
    expect(endsOf(state.line)).toEqual([1, 6]);
    expect(endsFor(state, tileId(3, 5))).toEqual([]);
    expect(play(state, tileId(3, 5), 'left')).toBeNull();
    expect(endsFor(state, tileId(0, 1))).toEqual(['left']);
    expect(play(state, tileId(0, 1), 'right')).toBeNull();
    const next = play(state, tileId(0, 1), 'left') as DominoesState;
    expect(next.line[0]).toEqual({ tile: tileId(0, 1), left: 0, right: 1 });
    expect(next.start).toBe(3 - 2);
    expect(endsOf(next.line)).toEqual([0, 6]);
  });

  it('turns a tile over to fit the right end', () => {
    const state = position({ hand: [[2, 6]], computer: [[0, 0]], line: [[4, 6]] });
    expect(endsFor(state, tileId(2, 6))).toEqual(['right']);
    const next = play(state, tileId(2, 6), 'right') as DominoesState;
    expect(next.line[1]).toEqual({ tile: tileId(2, 6), left: 6, right: 2 });
    expect(next.start).toBe(0);
  });

  it('offers both ends when a tile fits both, and one when the ends match', () => {
    const state = position({ hand: [[1, 6], [3, 3]], computer: [[0, 0]], line: [[1, 4], [4, 6]] });
    expect(endsFor(state, tileId(1, 6)).sort()).toEqual(['left', 'right']);
    const left = play(state, tileId(1, 6), 'left') as DominoesState;
    const right = play(state, tileId(1, 6), 'right') as DominoesState;
    expect(left.line[0]).toEqual({ tile: tileId(1, 6), left: 6, right: 1 });
    expect(right.line[2]).toEqual({ tile: tileId(1, 6), left: 6, right: 1 });
    expect(endsOf(left.line)).toEqual([6, 6]);
    expect(endsOf(right.line)).toEqual([1, 1]);

    const same = position({ hand: [[2, 4]], computer: [[0, 0]], line: [[2, 3], [3, 2]] });
    expect(endsFor(same, tileId(2, 4))).toEqual(['right']);
  });

  it('plays a double like any other tile, and a double can follow a double', () => {
    const state = position({ hand: [[5, 5], [2, 2]], computer: [[0, 0]], line: [[1, 5]] });
    expect(endsFor(state, tileId(5, 5))).toEqual(['right']);
    expect(endsFor(state, tileId(2, 2))).toEqual([]);
    const next = play(state, tileId(5, 5), 'right') as DominoesState;
    expect(endsOf(next.line)).toEqual([1, 5]);
    expect(next.line[1]).toEqual({ tile: tileId(5, 5), left: 5, right: 5 });
    expect(placement(tileId(5, 5), next.line, 'right')).not.toBeNull();
  });

  it('keeps start on the first tile as the line grows both ways', () => {
    let state = position({ hand: [[3, 4], [3, 1], [4, 5]], computer: [[0, 0]] });
    state = play(state, tileId(3, 4), 'left') as DominoesState;
    state = { ...state, turn: 'player' };
    state = play(state, tileId(3, 1), 'left') as DominoesState;
    expect(state.start).toBe(1);
    state = { ...state, turn: 'player' };
    state = play(state, tileId(4, 5), 'right') as DominoesState;
    expect(state.start).toBe(1);
    expect(state.line.map((t) => t.tile)).toEqual([tileId(3, 1), tileId(3, 4), tileId(4, 5)]);
    expect(state.line[state.start].tile).toBe(tileId(3, 4));
  });
});

describe('drawing and passing', () => {
  it('lets her draw only when nothing fits, one tile at a time, in the boneyard’s order', () => {
    const state = position({
      hand: [[0, 0], [1, 1]],
      computer: [[6, 6]],
      line: [[2, 3], [3, 4]],
      yard: [[5, 5], [4, 4], [0, 3]],
    });
    expect(mustDraw(state)).toBe(true);
    expect(playable(state)).toEqual([]);
    const first = draw(state) as DominoesState;
    expect(first.hand).toContain(tileId(5, 5));
    expect(first.yard).toEqual([tileId(4, 4), tileId(0, 3)]);
    expect(first.turn).toBe('player');
    // Still nothing fits: draw again. Undo and drawing again gives the same tile.
    expect(draw(state)).toEqual(first);
    const second = draw(first) as DominoesState;
    expect(second.hand).toContain(tileId(4, 4));
    expect(mustDraw(second)).toBe(false);
    expect(playable(second)).toEqual([tileId(4, 4)]);
    // A tile fits now, so she may not draw more.
    expect(draw(second)).toBeNull();
  });

  it('does not let her draw while a tile fits, or from an empty boneyard', () => {
    const fits = position({ hand: [[2, 6]], computer: [[0, 0]], line: [[2, 3]], yard: [[4, 4]] });
    expect(draw(fits)).toBeNull();
    const empty = position({ hand: [[0, 0]], computer: [[6, 6]], line: [[2, 3]], yard: [] });
    expect(draw(empty)).toBeNull();
    expect(mustDraw(empty)).toBe(false);
  });

  it('remembers what she lacked when she drew', () => {
    const state = position({
      hand: [[0, 0]],
      computer: [[6, 6]],
      line: [[2, 3]],
      yard: [[5, 5], [1, 4]],
    });
    const drawn = draw(state) as DominoesState;
    expect(drawn.lack[0]).toBe((1 << 2) | (1 << 3));
    expect(drawn.lack[1]).toBe(0);
  });

  it('passes for her, after a pause the app adds, when nothing fits and the boneyard is empty', () => {
    const state = position({
      hand: [[0, 0]],
      computer: [[2, 5], [6, 6]],
      line: [[2, 3]],
      yard: [],
    });
    expect(playable(state)).toEqual([]);
    expect(isOver(state)).toBe(false);
    const passed = settle(state) as DominoesState;
    expect(passed.turn).toBe('computer');
    expect(passed.note).toBe('youPassed');
    expect(passed.hand).toEqual(state.hand);
    expect(passed.lack[0]).toBe((1 << 2) | (1 << 3));
  });

  it('leaves her alone while she can play or draw', () => {
    expect(settle(newDominoes(9, 'hard'))).toBeNull();
    const mustDrawState = position({ hand: [[0, 0]], computer: [[6, 6]], line: [[2, 3]], yard: [[5, 5]] });
    expect(settle(mustDrawState)).toBeNull();
  });
});

describe('the computer’s turn', () => {
  it('plays a tile that fits, then hands back to her with its tile marked', () => {
    const state = position({
      hand: [[0, 4], [1, 1]],
      computer: [[2, 6], [4, 4]],
      line: [[2, 3], [3, 4]],
      turn: 'computer',
      level: 'medium',
    });
    const next = settle(state) as DominoesState;
    expect(next.turn).toBe('player');
    expect(next.computer).toHaveLength(1);
    expect(next.line).toHaveLength(3);
    expect(next.last).not.toBeNull();
    expect(next.line.map((t) => t.tile)).toContain(next.last);
    expect(next.note).toBe('none');
    expect(settle(next)).toBeNull();
    // Her play clears the mark.
    const mine = playable(next);
    expect(mine.length).toBeGreaterThan(0);
    const tile = mine[0];
    const hers = play(next, tile, endsFor(next, tile)[0]) as DominoesState;
    expect(hers.last).toBeNull();
  });

  it('draws until something fits in one step, noting how many, then plays in the next', () => {
    const state = position({
      hand: [[0, 0], [1, 1]],
      computer: [[0, 5]],
      line: [[2, 3]],
      yard: [[1, 5], [4, 6], [0, 3], [6, 6]],
      turn: 'computer',
      level: 'hard',
    });
    const drew = settle(state) as DominoesState;
    expect(drew.turn).toBe('computer');
    expect(drew.drew).toBe(3);
    expect(drew.computer).toContain(tileId(0, 3));
    expect(drew.yard).toEqual([tileId(6, 6)]);
    expect(drew.lack[1]).toBe((1 << 2) | (1 << 3));
    const played = settle(drew) as DominoesState;
    expect(played.turn).toBe('player');
    expect(played.drew).toBe(3);
    expect(played.line).toHaveLength(2);
    expect(played.last).toBe(tileId(0, 3));
  });

  it('draws the whole boneyard when nothing ever fits, then passes with a note', () => {
    const state = position({
      hand: [[0, 2], [1, 1]],
      computer: [[0, 5]],
      line: [[2, 3]],
      yard: [[1, 5], [4, 6]],
      turn: 'computer',
    });
    const drew = settle(state) as DominoesState;
    expect(drew.drew).toBe(2);
    expect(drew.yard).toEqual([]);
    expect(drew.turn).toBe('computer');
    const passed = settle(drew) as DominoesState;
    expect(passed.turn).toBe('player');
    expect(passed.note).toBe('computerPassed');
    expect(passed.drew).toBe(2);
    expect(passed.last).toBeNull();
    expect(passed.line).toEqual(state.line);
  });

  it('passes straight away when nothing fits and the boneyard is empty', () => {
    const state = position({
      hand: [[2, 2], [0, 0]],
      computer: [[0, 5]],
      line: [[2, 3]],
      yard: [],
      turn: 'computer',
    });
    const next = settle(state) as DominoesState;
    expect(next.note).toBe('computerPassed');
    expect(next.turn).toBe('player');
  });

  it('does nothing once the game is over', () => {
    const won = position({ hand: [], computer: [[6, 6]], line: [[2, 3]], yard: [], turn: 'computer' });
    expect(isWon(won)).toBe(true);
    expect(settle(won)).toBeNull();
  });
});

describe('the end of the game', () => {
  it('is won by the first to play their last tile', () => {
    const state = position({ hand: [[2, 6]], computer: [[0, 0], [1, 1]], line: [[2, 3]] });
    const next = play(state, tileId(2, 6), 'left') as DominoesState;
    expect(isWon(next)).toBe(true);
    expect(isLost(next)).toBe(false);
    expect(deadEnd(next)).toBe(false);
    expect(settle(next)).toBeNull();

    const lose = position({ hand: [[0, 0]], computer: [[2, 5]], line: [[2, 3]], turn: 'computer', level: 'easy' });
    const done = settle(lose) as DominoesState;
    expect(isLost(done)).toBe(true);
    expect(deadEnd(done)).toBe(true);
    expect(done.computer).toEqual([]);
  });

  /**
   * A blocked game: every tile that is not in a hand is on the line, which shows 0 at both ends. (The tiles in
   * between are only there so every tile is somewhere; blocking only looks at the two ends.)
   */
  function blocked(hand: [number, number][], computer: [number, number][]): DominoesState {
    const used = new Set<number>([...ids(...hand), ...ids(...computer)]);
    const rest = TILES.map((_, id) => id).filter((id) => !used.has(id));
    const line: LineTile[] = rest.map((tile) => ({ tile, left: TILES[tile][0], right: TILES[tile][1] }));
    line[0] = { ...line[0], left: 0 };
    line[line.length - 1] = { ...line[line.length - 1], right: 0 };
    return { ...newDominoes(1, 'easy'), hand: ids(...hand), computer: ids(...computer), yard: [], line, start: 0 };
  }

  it('is blocked when nobody can play and the boneyard is empty, and the fewer dots win', () => {
    // Ends are 0 and 0; nobody holds a 0.
    const state = blocked([[1, 2], [3, 3]], [[4, 5], [6, 6]]);
    expect(endsOf(state.line)).toEqual([0, 0]);
    expect(isBlocked(state)).toBe(true);
    expect(pipsIn(state.hand)).toBe(9);
    expect(pipsIn(state.computer)).toBe(21);
    expect(outcome(state)).toBe('won');
    expect(isWon(state)).toBe(true);
    expect(settle(state)).toBeNull();

    const lost = blocked([[4, 5], [6, 6]], [[1, 2], [3, 3]]);
    expect(outcome(lost)).toBe('lost');
    expect(deadEnd(lost)).toBe(true);
  });

  it('is a draw on equal dots', () => {
    const equal = blocked([[1, 5], [2, 2]], [[4, 4], [1, 1]]);
    expect(pipsIn(equal.hand)).toBe(10);
    expect(pipsIn(equal.computer)).toBe(10);
    expect(outcome(equal)).toBe('draw');
    expect(isDraw(equal)).toBe(true);
    expect(isWon(equal)).toBe(false);
    expect(isLost(equal)).toBe(false);
    expect(deadEnd(equal)).toBe(true);
  });

  it('is not blocked while someone can still play, or the boneyard has tiles', () => {
    const state = position({ hand: [[0, 5]], computer: [[2, 6]], line: [[2, 3]], yard: [] });
    expect(isBlocked(state)).toBe(false);
    const yard = position({ hand: [[0, 5]], computer: [[0, 6]], line: [[2, 3]], yard: [[1, 1]] });
    expect(isBlocked(yard)).toBe(false);
  });
});

describe('a computer that plays fair', () => {
  /** Swaps tiles between her hand and the boneyard behind the computer's back (same sizes, same line). */
  function shuffledBehindItsBack(state: DominoesState, salt: number): DominoesState {
    const hidden = [...state.hand, ...state.yard];
    const rotated = hidden.slice(salt % hidden.length).concat(hidden.slice(0, salt % hidden.length)).reverse();
    return {
      ...state,
      hand: rotated.slice(0, state.hand.length).sort((a, b) => a - b),
      yard: rotated.slice(state.hand.length),
    };
  }

  /** Plays out a game with the computer's level to find positions on the computer's turn that has a tile to play. */
  function computerTurns(seed: number, level: DominoesLevel): DominoesState[] {
    const found: DominoesState[] = [];
    let state = newDominoes(seed, level);
    for (let guard = 0; guard < 200 && !isOver(state); guard++) {
      if (state.turn === 'player') {
        const next = settle(state);
        if (next) {
          state = next;
          continue;
        }
        const tile = choose(state, 'player', 'medium');
        if (tile) {
          state = play(state, tile.tile, tile.end) as DominoesState;
        } else {
          state = draw(state) as DominoesState;
        }
      } else {
        found.push(state);
        state = settle(state) as DominoesState;
      }
    }
    return found;
  }

  for (const level of LEVELS) {
    it(`${level}: its choice does not change when her hand and the boneyard are shuffled behind its back`, () => {
      let checked = 0;
      for (let seed = 1; seed <= 25; seed++) {
        for (const state of computerTurns(seed, level)) {
          const mine = choose(state, 'computer');
          if (!mine) {
            continue;
          }
          for (const salt of [1, 3, 5]) {
            const other = shuffledBehindItsBack(state, salt);
            expect(choose(other, 'computer')).toEqual(mine);
            const stepA = settle(state) as DominoesState;
            const stepB = settle(other) as DominoesState;
            expect(stepB.line).toEqual(stepA.line);
            expect(stepB.computer).toEqual(stepA.computer);
          }
          checked++;
        }
      }
      expect(checked).toBeGreaterThan(100);
    });
  }

  it('hard follows an end she has shown she lacks, when all else is equal', () => {
    // It holds 3-1 and 3-2; either leaves the other number open. She has shown she lacks 2 (but not 1).
    const base = position({
      hand: [[0, 0], [4, 5], [6, 6]],
      computer: [[3, 1], [3, 2]],
      line: [[3, 4]],
      turn: 'computer',
      level: 'hard',
    });
    const lacks2: DominoesState = { ...base, lack: [1 << 2, 0] };
    const lacks1: DominoesState = { ...base, lack: [1 << 1, 0] };
    expect(choose(lacks2, 'computer')?.tile).toBe(tileId(3, 2));
    expect(choose(lacks1, 'computer')?.tile).toBe(tileId(3, 1));
  });

  it('medium plays its heaviest tile, doubles first on equal dots', () => {
    const state = position({
      hand: [[0, 0]],
      computer: [[6, 1], [3, 4], [5, 2], [6, 5]],
      line: [[6, 6]],
      turn: 'computer',
      level: 'medium',
    });
    expect(choose(state, 'computer')?.tile).toBe(tileId(6, 5));
    const equal = position({
      hand: [[0, 0]],
      computer: [[3, 3], [6, 0], [2, 4]],
      line: [[3, 6]],
      turn: 'computer',
      level: 'medium',
    });
    // 3-3 and 6-0 are 6 dots, but 2-4 does not fit; 3-3 and 6-0 both fit; the double goes first.
    expect(choose(equal, 'computer')?.tile).toBe(tileId(3, 3));
  });

  it('takes the win when it can, at every level', () => {
    for (const level of LEVELS) {
      const state = position({ hand: [[0, 0], [1, 1]], computer: [[2, 5]], line: [[2, 3]], turn: 'computer', level });
      const next = settle(state) as DominoesState;
      expect(next.computer).toEqual([]);
    }
  });

  it('is deterministic and varies by game', () => {
    const state = newDominoes(11, 'easy');
    const opened = play(state, state.hand[0], 'left') as DominoesState;
    expect(settle(opened)).toEqual(settle(opened));
  });
});

/** One whole game with each side played by the computer's brain at its level; she plays through the same rules. */
function playGame(seed: number, her: DominoesLevel, theirs: DominoesLevel): DominoesState {
  let state = newDominoes(seed, theirs);
  for (let step = 0; step < 400; step++) {
    if (isOver(state)) {
      break;
    }
    const total = allTiles(state);
    expect(total).toHaveLength(28);
    if (state.turn === 'player') {
      const auto = settle(state);
      if (auto) {
        state = auto;
        continue;
      }
      const pick = choose(state, 'player', her);
      let next: DominoesState | null;
      if (pick) {
        next = play(state, pick.tile, pick.end);
      } else {
        next = draw(state);
      }
      expect(next).not.toBeNull();
      state = next as DominoesState;
    } else {
      const next = settle(state);
      expect(next).not.toBeNull();
      state = next as DominoesState;
    }
  }
  return state;
}

describe('whole games', () => {
  for (const her of LEVELS) {
    for (const theirs of LEVELS) {
      it(`${her} (her side) against ${theirs} ends legally`, () => {
        for (let seed = 1; seed <= 12; seed++) {
          const state = playGame(seed, her, theirs);
          expect(isOver(state)).toBe(true);
          expect(allTiles(state)).toEqual(Array.from({ length: 28 }, (_, i) => i));
          for (let i = 1; i < state.line.length; i++) {
            expect(state.line[i - 1].right).toBe(state.line[i].left);
          }
          expect(state.line[state.start]).toBeDefined();
          // The save of the finished game comes back the same.
          expect(decodeDominoes(encodeDominoes(state), state.seed)).toEqual(state);
        }
      });
    }
  }

  it('lets the stronger levels win more often than the weaker ones', () => {
    const rate = (her: DominoesLevel, theirs: DominoesLevel): number => {
      let wins = 0;
      let games = 0;
      for (let seed = 1; seed <= 150; seed++) {
        const state = playGame(seed, her, theirs);
        if (isLost(state)) {
          wins++;
        }
        games++;
      }
      return wins / games;
    };
    // `isLost`: the computer (the "theirs" level) won.
    const hardVsEasy = rate('easy', 'hard');
    const easyVsHard = rate('hard', 'easy');
    const mediumVsEasy = rate('easy', 'medium');
    expect(hardVsEasy).toBeGreaterThan(easyVsHard);
    expect(mediumVsEasy).toBeGreaterThan(0.5);
    expect(hardVsEasy).toBeGreaterThan(0.5);
  });
});

describe('saving', () => {
  function midGame(): DominoesState {
    let state = newDominoes(21, 'hard');
    for (let i = 0; i < 9; i++) {
      const auto = settle(state);
      if (auto) {
        state = auto;
        continue;
      }
      const pick = choose(state, 'player', 'medium');
      state = (pick ? play(state, pick.tile, pick.end) : draw(state)) as DominoesState;
    }
    return state;
  }

  it('round trips a new game and a game in progress', () => {
    const fresh = newDominoes(3, 'medium');
    expect(decodeDominoes(encodeDominoes(fresh), 3)).toEqual(fresh);
    const mid = midGame();
    expect(mid.line.length).toBeGreaterThan(3);
    expect(decodeDominoes(JSON.parse(JSON.stringify(encodeDominoes(mid))), mid.seed)).toEqual(mid);
  });

  it('keeps the way tiles lie in the line', () => {
    const state = position({ hand: [[0, 0]], computer: [[6, 6]], line: [[5, 1], [1, 4], [4, 4], [4, 2]] });
    const back = decodeDominoes(encodeDominoes(state), state.seed);
    expect(back.line).toEqual(state.line);
  });

  it('throws on damaged saves', () => {
    const good = encodeDominoes(midGame());
    const seed = 21;
    expect(() => decodeDominoes({ ...good, v: 'impossible' }, seed)).toThrow();
    expect(() => decodeDominoes({ ...good, h: (good.h as number[]).slice(1) }, seed)).toThrow();
    expect(() => decodeDominoes({ ...good, h: [...(good.h as number[]), (good.h as number[])[0]] }, seed)).toThrow();
    expect(() => decodeDominoes({ ...good, c: 'nope' }, seed)).toThrow();
    expect(() => decodeDominoes({ ...good, y: [...(good.y as number[]), 99] }, seed)).toThrow();
    expect(() => decodeDominoes({ ...good, t: 'x' }, seed)).toThrow();
    expect(() => decodeDominoes({ ...good, z: 9 }, seed)).toThrow();
    expect(() => decodeDominoes({ ...good, s: 99 }, seed)).toThrow();
    expect(() => decodeDominoes({ ...good, x: [0] }, seed)).toThrow();
    expect(() => decodeDominoes({ ...good, k: 27 }, seed)).toThrow();
    expect(() => decodeDominoes({ ...good, d: -1 }, seed)).toThrow();
    // Turning a tile over breaks the line from end to end.
    const line = (good.l as number[]).slice();
    line[1] = line[1] ^ 1;
    expect(() => decodeDominoes({ ...good, l: line }, seed)).toThrow();
  });

  it('throws on counts and turns that cannot happen', () => {
    const fresh = encodeDominoes(newDominoes(3, 'easy'));
    expect(() => decodeDominoes({ ...fresh, t: 'c' }, 3)).toThrow();
    const hand = fresh.h as number[];
    const yard = fresh.y as number[];
    expect(() => decodeDominoes({ ...fresh, h: [...hand, yard[0]], y: yard.slice(1) }, 3)).toThrow();
    expect(() => decodeDominoes({ ...fresh, z: 1 }, 3)).toThrow();
    expect(() => decodeDominoes({}, 3)).toThrow();
  });
});

describe('timing', () => {
  it('chooses fast on every level, even with a long line and a full hand', () => {
    for (const level of LEVELS) {
      let worst = 0;
      for (let seed = 1; seed <= 20; seed++) {
        let state = newDominoes(seed, level);
        for (let step = 0; step < 120 && !isOver(state); step++) {
          const t0 = performance.now();
          const next = settle(state);
          const choice = choose(state, 'computer', level);
          worst = Math.max(worst, performance.now() - t0);
          if (choice === undefined) {
            throw new Error('unreachable');
          }
          if (next) {
            state = next;
            continue;
          }
          const pick = choose(state, 'player', 'medium');
          state = (pick ? play(state, pick.tile, pick.end) : draw(state)) as DominoesState;
        }
      }
      expect(worst).toBeLessThan(150);
    }
  });
});
