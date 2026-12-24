import { describe, expect, it } from 'vitest';
import { decodeState, encodeState } from './codec';
import type { GameState } from './game';
import { draw, newKlondike, tap as tapKlondike, type KlondikeState } from './klondike';
import { deal, newSpider, spiderCard, type ColumnCount, type SpiderState, type SuitCount } from './spider';
import { newFreeCell, tap as tapFreeCell } from './freecell';
import { newGolf, tap as tapGolf } from './golf';
import { dealWithSolution, move as moveMahjong } from './mahjong';
import { CELLS, newMaze, tap as tapMaze, type MazeState } from './maze';
import { newPyramid, tap as tapPyramid } from './pyramid';
import { newTriPeaks, tap as tapTriPeaks } from './tripeaks';
import { newYukon } from './yukon';
import { drop, land, newBales, shift } from './bales';
import { cellsOf, find, newWordSearch } from './wordsearch';
import { WORD_BANKS } from './wordsearch-words';
import { DUG, FLAGGED, MOLE, dig as digMines, fieldFor, newMines, toggleFlag as flagMines, type MinesState } from './mines';
import { hint, newTractor, slide } from './tractor';
import { newSheepdog, step as stepSheepdog, turn as turnSheepdog } from './sheepdog';
import { drop as dropFourRow, newFourRow, settle as settleFourRow } from './fourrow';
import { legalMoves, newReversi, place, settle as settleReversi } from './reversi';
import { addRail, newDots, settle as settleDots } from './dots';
import {
  draw as drawDominoes,
  endsFor as endsForDominoes,
  mustDraw as mustDrawDominoes,
  newDominoes,
  play as playDominoes,
  playable as playableDominoes,
  settle as settleDominoes,
} from './dominoes';
import { newMorris, placeAt, settle as settleMorris } from './morris';
import { newNoughts, place as placeNoughts, settle as settleNoughts } from './noughts';
import {
  legalMoves as legalBackgammon,
  move as moveBackgammon,
  newBackgammon,
  roll as rollBackgammon,
  settle as settleBackgammon,
} from './backgammon';
import { carryOn as carryOnCorn, newCorn, step as stepCorn } from './corn';
import { lay as layPiece, newJigsaw } from './jigsaw';
import { find as findDifference, newSpot } from './spot';
import { newVeg, possibleMove, settle as settleVeg, swap as swapVeg } from './veg';

/** A mid-game Klondike: a few draws and every tap that happens to be legal. */
function midGameKlondike(): KlondikeState {
  let state = newKlondike(5, 3);
  for (let i = 0; i < 4; i++) {
    state = draw(state)!;
  }
  for (let round = 0; round < 3; round++) {
    for (let col = 0; col < 7; col++) {
      const pile = state.tableau[col];
      if (pile.length > 0) {
        const next = tapKlondike(state, { kind: 'tableau', index: col }, pile.length - 1);
        if (next) {
          state = next;
        }
      }
    }
    const next = tapKlondike(state, { kind: 'waste', index: 0 }, 0);
    if (next) {
      state = next;
    }
  }
  return state;
}

/** A Spider position with one finished King-to-Ace run in `done`, built from a fresh deal. */
function spiderWithDoneRun(suits: SuitCount, columns: ColumnCount): SpiderState {
  const fresh = newSpider(4, suits, columns);
  const doneRun = Array.from({ length: 13 }, (_, i) => spiderCard(12 - i, suits, true));
  return {
    ...fresh,
    stock: fresh.stock.filter((card) => card.id >= 13),
    tableau: fresh.tableau.map((pile) => pile.filter((card) => card.id >= 13)),
    done: [doneRun],
  };
}

function roundTrip(state: GameState): GameState {
  return decodeState(JSON.parse(JSON.stringify(encodeState(state))));
}

interface LooseEncoded {
  g: string;
  s: number[];
  t: number[][];
  [key: string]: unknown;
}

function encoded(state: GameState): LooseEncoded {
  return JSON.parse(JSON.stringify(encodeState(state))) as LooseEncoded;
}

describe('encodeState / decodeState round trips', () => {
  it('round-trips a fresh Klondike', () => {
    const state = newKlondike(99, 1);
    expect(roundTrip(state)).toEqual(state);
  });

  it('round-trips a fresh draw-3 Klondike and keeps the draw count', () => {
    const state = newKlondike(99, 3);
    const back = roundTrip(state) as KlondikeState;
    expect(back).toEqual(state);
    expect(back.drawCount).toBe(3);
  });

  it('round-trips a mid-game Klondike including waste, foundations and face-up flags', () => {
    const state = midGameKlondike();
    expect(state.waste.length + state.stock.length).toBeLessThan(24 + 1);
    expect(roundTrip(state)).toEqual(state);
  });

  it('round-trips a fresh Spider with 1, 2 and 4 suits', () => {
    for (const suits of [1, 2, 4] as const) {
      const state = newSpider(21, suits, 8);
      expect(roundTrip(state)).toEqual(state);
    }
  });

  it('round-trips a dealt 10-column Spider', () => {
    const state = deal(newSpider(21, 2, 10))!;
    expect(roundTrip(state)).toEqual(state);
  });

  it('round-trips Spider games with finished runs in done (2 and 4 suits, 10 columns)', () => {
    for (const suits of [2, 4] as const) {
      const state = spiderWithDoneRun(suits, 10);
      expect(state.done).toHaveLength(1);
      const back = roundTrip(state) as SpiderState;
      expect(back).toEqual(state);
      expect(back.done[0].every((card) => card.up)).toBe(true);
      expect(back.suits).toBe(suits);
      expect(back.columns).toBe(10);
    }
  });

  it('writes a card as id * 2 plus one when face up', () => {
    const state = newKlondike(3, 1);
    const data = encoded(state);
    const lastColumn = state.tableau[6];
    const topCard = lastColumn[lastColumn.length - 1];
    expect(data.t[6][lastColumn.length - 1]).toBe(topCard.id * 2 + 1);
    expect(data.t[6][0]).toBe(lastColumn[0].id * 2);
  });
});

describe('decodeState rejects damaged data', () => {
  it('throws on null and on non-objects', () => {
    expect(() => decodeState(null)).toThrow();
    expect(() => decodeState(undefined)).toThrow();
    expect(() => decodeState('klondike')).toThrow();
    expect(() => decodeState(42)).toThrow();
  });

  it('throws on an unknown kind', () => {
    const data = encoded(newKlondike(1));
    data.g = 'x';
    expect(() => decodeState(data)).toThrow();
    expect(() => decodeState({})).toThrow();
  });

  it('throws when a card is missing', () => {
    const klondike = encoded(newKlondike(1));
    klondike.s.pop();
    expect(() => decodeState(klondike)).toThrow();

    const spider = encoded(newSpider(1, 1, 8));
    spider.s.pop();
    expect(() => decodeState(spider)).toThrow();
  });

  it('throws when a card is duplicated', () => {
    const klondike = encoded(newKlondike(1));
    klondike.s[0] = klondike.s[1];
    expect(() => decodeState(klondike)).toThrow();

    const spider = encoded(newSpider(1, 2, 8));
    spider.s[0] = spider.s[1];
    expect(() => decodeState(spider)).toThrow();
  });

  it('throws when a card code is not an integer', () => {
    const klondike = encoded(newKlondike(1));
    klondike.s[0] = 1.5;
    expect(() => decodeState(klondike)).toThrow();

    const text = encoded(newKlondike(1));
    (text.s as unknown[])[0] = 'abc';
    expect(() => decodeState(text)).toThrow();

    const negative = encoded(newKlondike(1));
    negative.s[0] = -2;
    expect(() => decodeState(negative)).toThrow();
  });

  it('throws on a card id outside the deck', () => {
    const klondike = encoded(newKlondike(1));
    klondike.s[0] = 52 * 2;
    expect(() => decodeState(klondike)).toThrow();
  });

  it('throws on the wrong number of columns', () => {
    const klondike = encoded(newKlondike(1));
    klondike.t.pop();
    expect(() => decodeState(klondike)).toThrow();

    const spider = encoded(newSpider(1, 1, 8));
    spider.t.pop();
    expect(() => decodeState(spider)).toThrow();

    const tenColumns = encoded(newSpider(1, 1, 10));
    tenColumns.c = 8;
    expect(() => decodeState(tenColumns)).toThrow();
  });

  it('throws when a pile is not a list', () => {
    const data = encoded(newKlondike(1));
    (data as Record<string, unknown>).s = 'nope';
    expect(() => decodeState(data)).toThrow();
  });

  it('throws when done holds more than eight runs', () => {
    const data = encoded(newSpider(1, 1, 8));
    data.x = Array.from({ length: 9 }, () => []);
    expect(() => decodeState(data)).toThrow();
  });
});

describe('the newer games', () => {
  /** A few moves into each game, so stock, waste and removed piles all hold cards. */
  function played(): GameState[] {
    let freecell = newFreeCell(11);
    freecell = tapFreeCell(freecell, { kind: 'tableau', index: 0 }, freecell.tableau[0].length - 1) ?? freecell;
    let pyramid = newPyramid(12);
    for (let i = 0; i < 5; i++) {
      pyramid = tapPyramid(pyramid, { kind: 'stock', index: 0 }, 0) ?? pyramid;
    }
    let tripeaks = newTriPeaks(13);
    tripeaks = tapTriPeaks(tripeaks, { kind: 'stock', index: 0 }, 0) ?? tripeaks;
    let golf = newGolf(14);
    golf = tapGolf(golf, { kind: 'stock', index: 0 }, 0) ?? golf;
    const { state: dealt, solution } = dealWithSolution(16);
    let mahjong = dealt;
    for (const [a, b] of solution.slice(0, 3)) {
      mahjong = moveMahjong(mahjong, { kind: 'tableau', index: a }, 0, { kind: 'tableau', index: b })!;
    }
    return [freecell, newYukon(15), pyramid, tripeaks, golf, mahjong];
  }

  for (const state of played()) {
    it(`round-trips ${state.game}`, () => {
      expect(decodeState(JSON.parse(JSON.stringify(encodeState(state))))).toEqual(state);
    });

    it(`rejects a ${state.game} save with a card repeated`, () => {
      const data = JSON.parse(JSON.stringify(encodeState(state))) as Record<string, unknown>;
      const t = data.t as number[][];
      const firstFull = t.findIndex((pile) => pile.length > 0);
      const lastFull = t.length - 1 - [...t].reverse().findIndex((pile) => pile.length > 0);
      t[lastFull] = [t[firstFull][0]];
      expect(() => decodeState(data)).toThrow();
    });
  }

  it('round-trips a tall Mahjong', () => {
    const tall = dealWithSolution(5, 'tall').state;
    expect(decodeState(JSON.parse(JSON.stringify(encodeState(tall))))).toEqual(tall);
  });

  it('reads a Mahjong save from before the tall shape as wide', () => {
    const wide = dealWithSolution(6).state;
    const data = JSON.parse(JSON.stringify(encodeState(wide))) as Record<string, unknown>;
    delete data.l;
    expect(decodeState(data)).toEqual(wide);
  });

  it('rejects a Mahjong save with an unknown shape', () => {
    const data = JSON.parse(JSON.stringify(encodeState(dealWithSolution(6).state))) as Record<string, unknown>;
    data.l = 'round';
    expect(() => decodeState(data)).toThrow();
  });

  it('rejects a Mahjong save with a tile missing', () => {
    const data = JSON.parse(JSON.stringify(encodeState(dealWithSolution(4).state))) as { t: number[][] };
    data.t[0] = [];
    expect(() => decodeState(data)).toThrow();
  });

  it('rejects a Pyramid position holding two cards', () => {
    const data = JSON.parse(JSON.stringify(encodeState(newPyramid(3)))) as { t: number[][]; s: number[] };
    data.t[0] = [...data.t[0], data.s.pop() as number];
    expect(() => decodeState(data)).toThrow();
  });
});

describe('Maze saves', () => {
  /** A deal with a few legal taps made on its spaces. */
  function midPlay(): MazeState {
    let state = newMaze(31);
    for (let i = 0; i < CELLS; i++) {
      if (state.cells[i] !== null) {
        state = tapMaze(state, { kind: 'tableau', index: i }, 0) ?? state;
      }
    }
    return state;
  }

  function saved(state: MazeState): { g: string; seed: number; c: number[] } {
    return JSON.parse(JSON.stringify(encodeState(state))) as { g: string; seed: number; c: number[] };
  }

  it('round-trips a Maze after some moves', () => {
    const state = midPlay();
    expect(state.cells).not.toEqual(newMaze(31).cells);
    const data = saved(state);
    expect(data.g).toBe('z');
    expect(decodeState(data)).toEqual(state);
  });

  it('round-trips a fresh Maze', () => {
    const state = newMaze(32);
    expect(decodeState(saved(state))).toEqual(state);
  });

  it('rejects the wrong number of cells', () => {
    const data = saved(newMaze(33));
    data.c.pop();
    expect(() => decodeState(data)).toThrow();
    const longer = saved(newMaze(33));
    longer.c.push(-1);
    expect(() => decodeState(longer)).toThrow();
  });

  it('rejects the wrong number of spaces', () => {
    const data = saved(newMaze(34));
    const at = data.c.findIndex((code) => code === -1);
    data.c[at] = 0;
    expect(() => decodeState(data)).toThrow();
  });

  it('rejects a card that is repeated', () => {
    const data = saved(newMaze(35));
    const first = data.c.findIndex((code) => code !== -1);
    const second = data.c.findIndex((code, i) => i > first && code !== -1);
    data.c[second] = data.c[first];
    expect(() => decodeState(data)).toThrow();
  });

  it('rejects a King and an unknown card', () => {
    const king = saved(newMaze(36));
    const at = king.c.findIndex((code) => code !== -1);
    king.c[at] = 12 * 2 + 1;
    expect(() => decodeState(king)).toThrow();
    const unknown = saved(newMaze(36));
    unknown.c[at] = 99 * 2 + 1;
    expect(() => decodeState(unknown)).toThrow();
    const junk = saved(newMaze(36));
    junk.c[at] = -5;
    expect(() => decodeState(junk)).toThrow();
  });
});

describe('Mole Hunt saves', () => {
  /** A game with a first dig made and a couple of flags down. */
  function midPlay(level: 'easy' | 'medium' | 'hard' = 'easy', upright = false): MinesState {
    let state = digMines(newMines(21, level, upright), 40)!;
    const covered: number[] = [];
    for (let cell = 0; cell < state.marks.length && covered.length < 2; cell++) {
      if (state.marks[cell] === '-') {
        covered.push(cell);
      }
    }
    for (const cell of covered) {
      state = flagMines(state, cell)!;
    }
    return state;
  }

  function molesOf(state: MinesState): number[] {
    const out: number[] = [];
    for (let cell = 0; cell < state.field.length; cell++) {
      if (state.field[cell] === MOLE) {
        out.push(cell);
      }
    }
    return out;
  }

  function loose(state: MinesState): Record<string, unknown> {
    return JSON.parse(JSON.stringify(encodeState(state))) as Record<string, unknown>;
  }

  function setChar(text: string, index: number, char: string): string {
    return text.slice(0, index) + char + text.slice(index + 1);
  }

  it('round-trips a fresh game with no field yet', () => {
    const state = newMines(5, 'medium');
    expect(state.field).toBe('');
    expect(decodeState(loose(state))).toEqual(state);
  });

  it('round-trips a fresh game with flags but no dig', () => {
    const state = flagMines(newMines(5, 'easy'), 3)!;
    expect(decodeState(loose(state))).toEqual(state);
  });

  it('round-trips a game in the middle of play with flags', () => {
    for (const level of ['easy', 'medium', 'hard'] as const) {
      const state = midPlay(level);
      expect(state.marks).toContain(FLAGGED);
      expect(state.marks).toContain(DUG);
      expect(decodeState(loose(state))).toEqual(state);
    }
  });

  it('round-trips a lost game', () => {
    const state = midPlay();
    const mole = molesOf(state).find((cell) => state.marks[cell] === '-')!;
    const lost = digMines(state, mole)!;
    expect(lost.hit).toBe(mole);
    expect(decodeState(loose(lost))).toEqual(lost);
  });

  it('round-trips an upright hard game, fresh and mid-play', () => {
    const fresh = newMines(9, 'hard', true);
    expect(decodeState(loose(fresh))).toEqual(fresh);
    const mid = midPlay('hard', true);
    expect(mid.rows).toBe(30);
    expect(decodeState(loose(mid))).toEqual(mid);
  });

  it('writes the game kind as n', () => {
    expect(loose(newMines(1)).g).toBe('n');
  });

  it('rejects an unknown level', () => {
    const data = loose(midPlay());
    data.v = 'impossible';
    expect(() => decodeState(data)).toThrow();
    delete data.v;
    expect(() => decodeState(data)).toThrow();
  });

  it('rejects the wrong rows and columns for the level', () => {
    const wrongRows = loose(midPlay());
    wrongRows.r = 8;
    expect(() => decodeState(wrongRows)).toThrow();

    const wrongCols = loose(midPlay());
    wrongCols.c = 10;
    expect(() => decodeState(wrongCols)).toThrow();

    const mediumAsHard = loose(midPlay('medium'));
    mediumAsHard.v = 'hard';
    expect(() => decodeState(mediumAsHard)).toThrow();

    const swapped = loose(midPlay('hard'));
    swapped.r = 30;
    swapped.c = 30;
    expect(() => decodeState(swapped)).toThrow();
  });

  it('rejects marks of the wrong length', () => {
    const state = midPlay();
    const short = loose(state);
    short.k = state.marks.slice(1);
    expect(() => decodeState(short)).toThrow();

    const long = loose(state);
    long.k = state.marks + '-';
    expect(() => decodeState(long)).toThrow();
  });

  it('rejects marks with a bad character', () => {
    const state = midPlay();
    const data = loose(state);
    data.k = setChar(state.marks, 0, 'x');
    expect(() => decodeState(data)).toThrow();
  });

  it('rejects a field whose numbers do not match its moles', () => {
    const state = midPlay();
    const data = loose(state);
    const cell = [...state.field].findIndex((c) => c !== MOLE);
    let wrong = '0';
    if (state.field[cell] === '0') {
      wrong = '1';
    }
    data.f = setChar(state.field, cell, wrong);
    expect(() => decodeState(data)).toThrow();
  });

  it('rejects a field of the wrong length', () => {
    const state = midPlay();
    const data = loose(state);
    data.f = state.field.slice(1);
    expect(() => decodeState(data)).toThrow();
  });

  it('rejects the wrong number of moles even when the numbers fit', () => {
    const state = midPlay();
    const moles = molesOf(state);
    const fewer = loose(state);
    fewer.f = fieldFor(state, new Set(moles.slice(1)));
    expect(() => decodeState(fewer)).toThrow();

    const extra = moles.length;
    const more = loose(state);
    const spare = [...state.field].findIndex((c, i) => c !== MOLE && !moles.includes(i) && i !== 40);
    more.f = fieldFor(state, new Set([...moles, spare]));
    expect(extra).toBe(10);
    expect(() => decodeState(more)).toThrow();
  });

  it('rejects a dug mole that is not the hit square', () => {
    const state = midPlay();
    const mole = molesOf(state).find((cell) => state.marks[cell] === '-')!;
    const data = loose(state);
    data.k = setChar(state.marks, mole, DUG);
    expect(data.h).toBe(-1);
    expect(() => decodeState(data)).toThrow();

    // Two moles dug, only one of them the hit square.
    const lost = digMines(state, mole)!;
    const other = molesOf(state).find((cell) => cell !== mole && state.marks[cell] === '-')!;
    const both = loose(lost);
    both.k = setChar(lost.marks, other, DUG);
    expect(() => decodeState(both)).toThrow();
  });

  it('rejects a hit square that is not a mole', () => {
    const state = midPlay();
    const dugSafe = [...state.marks].findIndex((m, i) => m === DUG && state.field[i] !== MOLE);
    const data = loose(state);
    data.h = dugSafe;
    expect(() => decodeState(data)).toThrow();
  });

  it('rejects a hit square that is a mole but was not dug', () => {
    const state = midPlay();
    const mole = molesOf(state).find((cell) => state.marks[cell] === '-')!;
    const data = loose(state);
    data.h = mole;
    expect(() => decodeState(data)).toThrow();
  });

  it('rejects dug squares with an empty field', () => {
    const state = newMines(5, 'easy');
    const data = loose(state);
    data.k = setChar(state.marks, 4, DUG);
    expect(() => decodeState(data)).toThrow();
  });

  it('rejects a hit square with an empty field', () => {
    const data = loose(newMines(5, 'easy'));
    data.h = 3;
    expect(() => decodeState(data)).toThrow();
  });
});

describe('Word Search and Hay Bales saves', () => {
  function wordSearchPlayed() {
    const state = newWordSearch(21, 'medium', WORD_BANKS.fr);
    const cells = cellsOf(state.size, state.words[1]);
    return find(state, cells[cells.length - 1], cells[0])!;
  }

  function balesPlayed() {
    let state = newBales(22, 'hard');
    for (let i = 0; i < 6; i++) {
      state = land(drop(shift(state, -1) ?? state));
    }
    return state;
  }

  it('round-trips a word search with a word found, in its title and words', () => {
    const state = wordSearchPlayed();
    const saved = JSON.parse(JSON.stringify(encodeState(state))) as Record<string, unknown>;
    expect(saved.g).toBe('w');
    expect(decodeState(saved)).toEqual(state);
  });

  it('rejects a word search whose letters no longer spell its words', () => {
    const saved = JSON.parse(JSON.stringify(encodeState(wordSearchPlayed()))) as { l: string; w: string };
    const [word, start] = saved.w.split(',')[0].split(':');
    const at = Number(start);
    const swap = word[0] === 'Q' ? 'X' : 'Q';
    saved.l = saved.l.slice(0, at) + swap + saved.l.slice(at + 1);
    expect(() => decodeState(saved)).toThrow();
  });

  it('round-trips Hay Bales with bales in the loft', () => {
    const state = balesPlayed();
    expect(state.board).not.toBe('.'.repeat(state.board.length));
    const saved = JSON.parse(JSON.stringify(encodeState(state))) as Record<string, unknown>;
    expect(saved.g).toBe('b');
    expect(decodeState(saved)).toEqual(state);
  });

  it('rejects Hay Bales with a damaged loft', () => {
    const saved = JSON.parse(JSON.stringify(encodeState(balesPlayed()))) as { b: string };
    saved.b = saved.b.slice(1);
    expect(() => decodeState(saved)).toThrow();
  });
});

describe('Veg Patch saves', () => {
  function vegPlayed() {
    let state = newVeg(23, 'medium');
    const [a, b] = possibleMove(state)!;
    state = swapVeg(state, a, b)!;
    for (let i = 0; i < 2; i++) {
      state = settleVeg(state) ?? state;
    }
    return state;
  }

  it('round-trips a fresh game', () => {
    const state = newVeg(24, 'hard');
    const saved = JSON.parse(JSON.stringify(encodeState(state))) as Record<string, unknown>;
    expect(saved.g).toBe('q');
    expect(decodeState(saved)).toEqual(state);
  });

  it('round-trips a game after a swap and a couple of steps, in what the bed and score are', () => {
    const state = vegPlayed();
    expect(state.score).toBeGreaterThan(0);
    const saved = JSON.parse(JSON.stringify(encodeState(state))) as Record<string, unknown>;
    expect(saved.g).toBe('q');
    const back = decodeState(saved) as typeof state;
    expect(back.game).toBe('veg');
    expect(back.board).toEqual(state.board);
    expect(back.phase).toBe(state.phase);
    expect(back.score).toBe(state.score);
    expect(back.movesLeft).toBe(state.movesLeft);
    expect(back.chain).toBe(state.chain);
    expect(back.spawned).toBe(state.spawned);
    expect(encodeState(back)).toEqual(encodeState(state));
  });

  it('rejects Veg Patch with a damaged bed', () => {
    const saved = JSON.parse(JSON.stringify(encodeState(vegPlayed()))) as { b: string };
    saved.b = saved.b.slice(1);
    expect(() => decodeState(saved)).toThrow();
  });
});

describe('Corn Maze saves', () => {
  function cornPlayed() {
    let state = newCorn(25, 'medium');
    for (let i = 0; i < 400; i++) {
      state = stepCorn(state);
      state = carryOnCorn(state) ?? state;
    }
    return state;
  }

  it('round-trips a fresh game', () => {
    const state = newCorn(26, 'hard');
    const saved = JSON.parse(JSON.stringify(encodeState(state))) as Record<string, unknown>;
    expect(saved.g).toBe('a');
    expect(decodeState(saved)).toEqual(state);
  });

  it('round-trips a game after many steps, in what the corn, foxes and score are', () => {
    const state = cornPlayed();
    expect(state.score).toBeGreaterThan(0);
    const saved = JSON.parse(JSON.stringify(encodeState(state))) as Record<string, unknown>;
    expect(saved.g).toBe('a');
    const back = decodeState(saved) as typeof state;
    expect(back.game).toBe('corn');
    expect(back).toEqual(state);
    expect(encodeState(back)).toEqual(encodeState(state));
  });

  it('rejects Corn Maze with damaged corn', () => {
    const saved = JSON.parse(JSON.stringify(encodeState(cornPlayed()))) as { c: string };
    saved.c = saved.c.slice(1);
    expect(() => decodeState(saved)).toThrow();
  });
});

/** Runs the computer's automatic steps until it is her turn again, as the app does. */
function settleAll<S>(state: S, settle: (state: S) => S | null): S {
  let next = settle(state);
  let current = state;
  while (next) {
    current = next;
    next = settle(current);
  }
  return current;
}

describe('Tractor Jam, Sheepdog and the board games saves', () => {
  function roundTrip(state: GameState, letter: string): void {
    const saved = JSON.parse(JSON.stringify(encodeState(state))) as Record<string, unknown>;
    expect(saved.g).toBe(letter);
    expect(decodeState(saved)).toEqual(state);
  }

  it('round-trips Tractor Jam after a slide', () => {
    let state = newTractor(31, 'easy');
    const first = hint(state)!;
    state = slide(state, first.piece, first.row, first.col)!;
    expect(state.moves).toBe(1);
    roundTrip(state, 'j');
  });

  it('round-trips Sheepdog after a turn and some steps', () => {
    let state = newSheepdog(32, 'medium');
    state = turnSheepdog(state, 'up') ?? state;
    for (let i = 0; i < 3; i++) {
      state = stepSheepdog(state);
    }
    expect(state.steps).toBe(3);
    roundTrip(state, 'd');
  });

  it('round-trips Four in a Row after a move and the computer reply', () => {
    const state = settleAll(dropFourRow(newFourRow(33, 'hard'), 3)!, settleFourRow);
    roundTrip(state, 'c');
  });

  it('round-trips Reversi after a move and the computer reply', () => {
    const start = newReversi(34, 'medium');
    const state = settleAll(place(start, legalMoves(start)[0])!, settleReversi);
    roundTrip(state, 'v');
  });

  it('round-trips Dots and Boxes after a rail and the computer reply', () => {
    const state = settleAll(addRail(newDots(35, 'medium'), 0)!, settleDots);
    roundTrip(state, 'x');
  });

  it("round-trips Nine Men's Morris after a placement and the computer reply", () => {
    const state = settleAll(placeAt(newMorris(36, 'easy'), 0)!, settleMorris);
    roundTrip(state, 'l');
  });

  it('round-trips Backgammon after her turn and the computer reply', () => {
    let state = rollBackgammon(newBackgammon(38, 'hard'))!;
    while (legalBackgammon(state).length > 0) {
      const next = legalBackgammon(state)[0];
      state = moveBackgammon(state, next.from, next.to)!;
    }
    state = settleAll(state, settleBackgammon);
    expect(state.turn).toBe('p');
    expect(state.last.length).toBeGreaterThan(0);
    roundTrip(state, 'i');
    // Her roll part-played, and the computer half way through its turn, round-trip too.
    roundTrip(rollBackgammon(state)!, 'i');
    let midTurn = rollBackgammon(newBackgammon(39, 'medium'))!;
    while (legalBackgammon(midTurn).length > 0) {
      const next = legalBackgammon(midTurn)[0];
      midTurn = moveBackgammon(midTurn, next.from, next.to)!;
    }
    midTurn = settleBackgammon(midTurn)!;
    expect(midTurn.turn).toBe('c');
    roundTrip(midTurn, 'i');
  });

  it('round-trips Noughts and Crosses, with a two-letter save code', () => {
    const start = newNoughts(40, 'hard');
    roundTrip(start, 'nc');
    const crossed = placeNoughts(start, 4)!;
    roundTrip(crossed, 'nc');
    const state = settleAll(crossed, settleNoughts);
    expect(state.turn).toBe('player');
    roundTrip(state, 'nc');
  });

  it('round-trips Dominoes through several turns, drawing included', () => {
    let state = newDominoes(41, 'hard');
    roundTrip(state, 'do');
    let drew = false;
    for (let turn = 0; turn < 6 && state.turn === 'player'; turn++) {
      while (mustDrawDominoes(state)) {
        state = drawDominoes(state)!;
        drew = true;
        roundTrip(state, 'do');
      }
      const tiles = playableDominoes(state);
      if (tiles.length === 0) {
        break;
      }
      state = playDominoes(state, tiles[0], endsForDominoes(state, tiles[0])[0])!;
      roundTrip(state, 'do');
      state = settleAll(state, settleDominoes);
      roundTrip(state, 'do');
    }
    expect(state.line.length).toBeGreaterThan(4);
    expect(drew || state.yard.length === 14).toBe(true);
  });

  it('rejects a board game save of another kind of board', () => {
    const saved = JSON.parse(JSON.stringify(encodeState(newFourRow(37, 'easy')))) as Record<string, unknown>;
    saved.g = 'v';
    expect(() => decodeState(saved)).toThrow();
  });
});

describe('Jigsaw and Spot the Difference saves', () => {
  it('round-trips a jigsaw under way', () => {
    const state = layPiece(layPiece(newJigsaw(12, 'hard', 'photo', true), 0, 0, 0)!, 5, 2.5, 3)!;
    const saved = JSON.parse(JSON.stringify(encodeState(state))) as Record<string, unknown>;
    expect(saved.g).toBe('ji');
    expect(decodeState(saved)).toEqual(state);
  });

  it('round-trips a spot the difference under way', () => {
    const state = findDifference(newSpot(12, 'medium', 'snow'), 3)!;
    const saved = JSON.parse(JSON.stringify(encodeState(state))) as Record<string, unknown>;
    expect(saved.g).toBe('sp');
    expect(decodeState(saved)).toEqual(state);
  });
});
