import { describe, expect, it } from 'vitest';
import {
  BAR,
  LEVELS,
  OFF,
  canRoll,
  deadEnd,
  decodeBackgammon,
  encodeBackgammon,
  expandDice,
  isDraw,
  isLost,
  isOver,
  isStuck,
  isWon,
  legalMoves,
  move,
  newBackgammon,
  pipCount,
  planFor,
  roll,
  rollDice,
  settle,
  type BackgammonLevel,
  type BackgammonState,
  type Move,
} from './backgammon';

/** A position from a few points (index 0 = point 1; positive hers, negative the computer's). */
function position(
  pts: Record<number, number>,
  dice: number[],
  extra: Partial<BackgammonState> = {},
): BackgammonState {
  const points = new Array<number>(24).fill(0);
  for (const [at, n] of Object.entries(pts)) {
    points[Number(at)] = n;
  }
  const base = newBackgammon(1, 'hard');
  const rolled: [number, number] = [dice[0], dice[dice.length - 1]];
  return { ...base, points, rolled, dice, rolls: 1, ...extra };
}

const tos = (state: BackgammonState, from: number): number[] =>
  legalMoves(state)
    .filter((m) => m.from === from)
    .map((m) => m.to)
    .sort((a, b) => a - b);

function total(state: BackgammonState, side: 'p' | 'c'): number {
  let n = 0;
  for (const v of state.points) {
    if (side === 'p' && v > 0) {
      n += v;
    } else if (side === 'c' && v < 0) {
      n -= v;
    }
  }
  const i = side === 'p' ? 0 : 1;
  return n + state.bar[i] + state.off[i];
}

/** One whole turn of hers, played by the computer's brain at `level`, then the computer's reply. */
function playRound(state: BackgammonState, level: BackgammonLevel): BackgammonState {
  let s = roll(state) as BackgammonState;
  const plan = planFor(s, 'p', level);
  let step = 0;
  while (legalMoves(s).length > 0) {
    let m: Move = legalMoves(s)[0];
    if (step < plan.length && move(s, plan[step].from, plan[step].to) !== null) {
      m = plan[step];
    }
    step++;
    s = move(s, m.from, m.to) as BackgammonState;
    if (isOver(s)) {
      return s;
    }
  }
  for (let next = settle(s); next; next = settle(s)) {
    s = next;
  }
  return s;
}

/** Plays a whole game: she plays at `hers`, the computer at the state's level. Returns who won and the rounds taken. */
function playGame(seed: number, hers: BackgammonLevel, computer: BackgammonLevel): { won: boolean; rounds: number } {
  let state = newBackgammon(seed, computer);
  let rounds = 0;
  while (!isOver(state) && rounds < 400) {
    rounds++;
    state = playRound(state, hers);
  }
  expect(isOver(state)).toBe(true);
  return { won: isWon(state), rounds };
}

describe('Backgammon rules', () => {
  it('starts with the usual 15 checkers a side and her to roll', () => {
    const state = newBackgammon(3, 'medium');
    expect(state.points).toHaveLength(24);
    expect(state.points[23]).toBe(2);
    expect(state.points[12]).toBe(5);
    expect(state.points[7]).toBe(3);
    expect(state.points[5]).toBe(5);
    expect(state.points[0]).toBe(-2);
    expect(state.points[11]).toBe(-5);
    expect(state.points[16]).toBe(-3);
    expect(state.points[18]).toBe(-5);
    expect(total(state, 'p')).toBe(15);
    expect(total(state, 'c')).toBe(15);
    expect(pipCount(state, 'p')).toBe(167);
    expect(pipCount(state, 'c')).toBe(167);
    expect(state.turn).toBe('p');
    expect(canRoll(state)).toBe(true);
    expect(legalMoves(state)).toEqual([]);
    expect(settle(state)).toBeNull();
    expect(LEVELS).toEqual(['easy', 'medium', 'hard']);
    expect(isOver(state)).toBe(false);
    expect(isDraw(state)).toBe(false);
  });

  it('rolls the dice for her and uses them up one move at a time', () => {
    const state = newBackgammon(7, 'easy');
    const rolled = roll(state) as BackgammonState;
    expect(rolled.rolled).toEqual(rollDice(7, 0));
    expect(rolled.dice).toEqual(expandDice(rollDice(7, 0)));
    expect(rolled.rolls).toBe(1);
    expect(roll(rolled)).toBeNull();
    expect(canRoll(rolled)).toBe(false);
    const first = legalMoves(rolled)[0];
    const next = move(rolled, first.from, first.to) as BackgammonState;
    expect(next.dice).toHaveLength(rolled.dice.length - 1);
    expect(next.dice.slice().sort()).toEqual(rolled.dice.filter((_d, i) => i !== rolled.dice.indexOf(first.die)).sort());
  });

  it('gives the same dice for the same roll number, so Undo cannot fish for a better roll', () => {
    const state = newBackgammon(11, 'easy');
    const a = roll(state) as BackgammonState;
    const b = roll(state) as BackgammonState;
    expect(a.rolled).toEqual(b.rolled);
    const seen = new Set<string>();
    for (let n = 0; n < 40; n++) {
      const dice = rollDice(11, n);
      expect(dice).toEqual(rollDice(11, n));
      for (const d of dice) {
        expect(d).toBeGreaterThanOrEqual(1);
        expect(d).toBeLessThanOrEqual(6);
      }
      seen.add(dice.join(''));
    }
    expect(seen.size).toBeGreaterThan(10);
    expect(rollDice(11, 3)).not.toEqual(rollDice(12, 3));
  });

  it('moves a checker down by the die, onto empty points, her own points, and a lone checker', () => {
    const state = position({ 12: 2, 9: 1, 8: -1, 7: 3 }, [4, 3]);
    // From point 13 (index 12): 4 -> index 8 (a blot to hit), 3 -> index 9 (hers).
    expect(tos(state, 12)).toEqual([8, 9]);
    // From index 9 (alone): 4 -> 5 (empty), 3 -> 6 (empty).
    expect(tos(state, 9)).toEqual([5, 6]);
    expect(tos(state, 7)).toEqual([3, 4]);
  });

  it('hits a lone checker and sends it to the bar', () => {
    const state = position({ 12: 2, 8: -1, 0: -2 }, [4, 2]);
    const hit = move(state, 12, 8) as BackgammonState;
    expect(hit).not.toBeNull();
    expect(hit.points[8]).toBe(1);
    expect(hit.points[12]).toBe(1);
    expect(hit.bar).toEqual([0, 1]);
    expect(hit.dice).toEqual([2]);
    expect(total(hit, 'c')).toBe(total(state, 'c'));
  });

  it('refuses a point with two or more of the computer’s checkers', () => {
    const state = position({ 12: 2, 8: -2, 10: -3 }, [4, 2]);
    expect(move(state, 12, 8)).toBeNull();
    expect(move(state, 12, 10)).toBeNull();
    expect(tos(state, 12)).toEqual([]);
  });

  it('makes a checker on the bar come back in before anything else moves', () => {
    // Her bar checker enters with die d on index 24 - d. Index 22 (die 2) is blocked.
    const state = position({ 12: 3, 22: -2, 21: -1 }, [2, 3], { bar: [1, 0] });
    expect(tos(state, 12)).toEqual([]);
    // Die 3 enters on index 21 hitting the blot; die 2 is blocked.
    expect(tos(state, BAR)).toEqual([21]);
    const entered = move(state, BAR, 21) as BackgammonState;
    expect(entered.bar).toEqual([0, 1]);
    expect(entered.points[21]).toBe(1);
    expect(entered.dice).toEqual([2]);
    // Now die 2 can be played from the board.
    expect(tos(entered, 12)).toEqual([10]);
    expect(move(entered, 12, 9)).toBeNull();
  });

  it('is stuck, and the computer rolls, when the bar is blocked', () => {
    const points: Record<number, number> = {};
    for (let i = 18; i < 24; i++) {
      points[i] = -2;
    }
    points[0] = 2;
    const state = position(points, [6, 5], { bar: [1, 0] });
    expect(legalMoves(state)).toEqual([]);
    expect(isStuck(state)).toBe(true);
    const next = settle(state) as BackgammonState;
    expect(next.turn).toBe('c');
    expect(next.rolls).toBe(2);
    expect(next.last).toEqual([]);
  });

  it('bears off with the exact die, and with a bigger die from the highest point only', () => {
    const state = position({ 5: 1, 3: 2, 1: 2 }, [4, 6]);
    // Die 4 takes the checkers off index 3 exactly. Die 6 bears off from the highest point (index 5).
    expect(tos(state, 3)).toContain(OFF);
    expect(tos(state, 5)).toEqual([OFF, 1]);
    // Index 1 has no exact die (2) and is not the highest: die 4 or 6 cannot bear it off.
    expect(tos(state, 1)).toEqual([]);
    const after = move(state, 5, OFF) as BackgammonState;
    expect(after.off).toEqual([1, 0]);
    expect(after.dice).toEqual([4]);

    const higher = position({ 2: 1, 1: 1 }, [6, 5]);
    expect(tos(higher, 2)).toEqual([OFF]);
    expect(tos(higher, 1)).toEqual([]);
    const done = move(higher, 2, OFF) as BackgammonState;
    // The 5 now bears off the next highest.
    expect(tos(done, 1)).toEqual([OFF]);
  });

  it('only lets her bear off once all 15 are in the home board', () => {
    const state = position({ 5: 3, 8: 1 }, [6, 1]);
    expect(tos(state, 5)).toEqual([4]);
    expect(tos(state, 8)).toEqual([2, 7]);
    const homeAll = position({ 5: 3, 4: 1 }, [6, 1]);
    expect(tos(homeAll, 5)).toEqual([OFF, 4].sort((a, b) => a - b));
  });

  it('plays doubles four times', () => {
    const state = position({ 12: 4 }, [3, 3, 3, 3]);
    let s = state;
    for (let i = 0; i < 4; i++) {
      expect(legalMoves(s).length).toBeGreaterThan(0);
      s = move(s, 12, 9) as BackgammonState;
      expect(s).not.toBeNull();
    }
    expect(s.points[12]).toBe(0);
    expect(s.points[9]).toBe(4);
    expect(s.dice).toEqual([]);
    expect(legalMoves(s)).toEqual([]);
    expect(expandDice([5, 5])).toEqual([5, 5, 5, 5]);
    expect(expandDice([5, 4])).toEqual([5, 4]);
  });

  it('must use both dice when it can: a first move that leaves the other die stuck is not allowed', () => {
    // One checker on index 11, dice 6 and 5, and a blocked point on index 5. Playing the 6 first would land on
    // it, so the turn must start with the 5 (11 -> 6), after which the 6 can follow (6 -> 0).
    const state = position({ 11: 1, 5: -2 }, [6, 5]);
    expect(legalMoves(state).map((m) => `${m.die}:${m.from}>${m.to}`)).toEqual(['5:11>6']);
    expect(move(state, 11, 5)).toBeNull();
    const next = move(state, 11, 6) as BackgammonState;
    expect(next.dice).toEqual([6]);
    expect(legalMoves(next).map((m) => `${m.die}:${m.from}>${m.to}`)).toEqual(['6:6>0']);
  });

  it('plays only the larger die when just one of the two can be used', () => {
    // Index 0 is blocked, and 11 - 6 - 5 = 0 either way. Both first moves are possible but only one die can be
    // used in the end, so it must be the 6.
    const state = position({ 11: 1, 0: -2 }, [6, 5]);
    expect(legalMoves(state).map((m) => `${m.die}:${m.from}>${m.to}`)).toEqual(['6:11>5']);
    expect(move(state, 11, 6)).toBeNull();
    const played = move(state, 11, 5) as BackgammonState;
    expect(played.dice).toEqual([5]);
    expect(legalMoves(played)).toEqual([]);
    expect(isStuck(played)).toBe(true);
  });

  it('lets her play either die first when both orders use both', () => {
    const state = position({ 11: 1 }, [6, 5]);
    expect(legalMoves(state).map((m) => `${m.die}:${m.from}>${m.to}`).sort()).toEqual(['5:11>6', '6:11>5']);
  });

  it('keeps the smaller die free when a move can be made with either', () => {
    // A lone checker on the 3 point (index 2): both 5 and 4 bear it off. The 4 is used, the 5 stays.
    const state = position({ 2: 1, 1: 1 }, [5, 4]);
    const first = move(state, 2, OFF) as BackgammonState;
    expect(first).not.toBeNull();
    expect(first.dice).toEqual([5]);
    const second = move(first, 1, OFF) as BackgammonState;
    expect(second.off).toEqual([2, 0]);
    expect(isWon(second)).toBe(false);
  });

  it('ends the game when she bears off her 15th checker', () => {
    const state = position({ 0: 1 }, [1, 4], { off: [14, 0] });
    const done = move(state, 0, OFF) as BackgammonState;
    expect(done.off[0]).toBe(15);
    expect(isWon(done)).toBe(true);
    expect(isLost(done)).toBe(false);
    expect(isOver(done)).toBe(true);
    expect(deadEnd(done)).toBe(false);
    expect(legalMoves(done)).toEqual([]);
    expect(settle(done)).toBeNull();
    expect(roll(done)).toBeNull();
  });

  it('refuses moves out of turn, before rolling, and off the rules', () => {
    const state = newBackgammon(2, 'easy');
    expect(move(state, 23, 20)).toBeNull();
    const rolled = roll(state) as BackgammonState;
    expect(move(rolled, 0, 3)).toBeNull();
    expect(move(rolled, 100, 3)).toBeNull();
    expect(move(rolled, 23, 99)).toBeNull();
  });
});

describe('the computer’s turn, step by step', () => {
  /** A start-of-game state where she has rolled and played everything, so the computer is about to roll. */
  function computersTurn(seed: number, level: BackgammonLevel = 'medium'): BackgammonState {
    let s = roll(newBackgammon(seed, level)) as BackgammonState;
    while (legalMoves(s).length > 0) {
      const m = legalMoves(s)[0];
      s = move(s, m.from, m.to) as BackgammonState;
    }
    return s;
  }

  it('waits while she still has a roll or a move to make', () => {
    const fresh = newBackgammon(4, 'hard');
    expect(settle(fresh)).toBeNull();
    const rolled = roll(fresh) as BackgammonState;
    expect(legalMoves(rolled).length).toBeGreaterThan(0);
    expect(settle(rolled)).toBeNull();
  });

  it('rolls and plans in one step, moves one checker a step, then hands back to her', () => {
    const waiting = computersTurn(5);
    expect(waiting.turn).toBe('p');
    expect(waiting.dice).toEqual([]);
    const rolledStep = settle(waiting) as BackgammonState;
    expect(rolledStep.turn).toBe('c');
    expect(rolledStep.rolled).toEqual(rollDice(5, 1));
    expect(rolledStep.rolls).toBe(2);
    expect(rolledStep.last).toEqual([]);
    expect(rolledStep.plan.length).toBeGreaterThan(0);
    expect(rolledStep.dice).toEqual(expandDice(rolledStep.rolled as [number, number]));

    let s = rolledStep;
    const planned = rolledStep.plan.length;
    for (let i = 1; i <= planned; i++) {
      const before = s;
      s = settle(s) as BackgammonState;
      expect(s.turn).toBe('c');
      expect(s.plan).toHaveLength(planned - i);
      expect(s.last).toHaveLength(i);
      expect(s.dice).toHaveLength(before.dice.length - 1);
      expect(total(s, 'c')).toBe(15);
      expect(total(s, 'p')).toBe(15);
    }
    const back = settle(s) as BackgammonState;
    expect(back.turn).toBe('p');
    expect(back.rolled).toBeNull();
    expect(back.dice).toEqual([]);
    expect(back.plan).toEqual([]);
    expect(back.last).toHaveLength(planned);
    expect(back.note).toBe(s.dice.length > 0 ? 'computerBlocked' : 'none');
    expect(settle(back)).toBeNull();
    // The marks of its turn stay until she rolls.
    const again = roll(back) as BackgammonState;
    expect(again.last).toEqual([]);
  });

  it('says so when the computer cannot use all its dice', () => {
    // The computer is on the bar. Its entry points for 1 to 5 (indexes 0..4) are her made points, so only a 6
    // gets in. Use a game whose next roll has no 6: it cannot move at all.
    const pts: Record<number, number> = { 23: 2, 12: 5, 7: 3, 5: 5, 10: -14 };
    for (let i = 0; i <= 4; i++) {
      pts[i] = 2;
    }
    pts[5] = 0;
    let seed = 1;
    while (rollDice(seed, 1).includes(6)) {
      seed++;
    }
    const base = position(pts, [], { seed, turn: 'p', rolled: [1, 2], dice: [], bar: [0, 1], rolls: 1 });
    const s = settle(base) as BackgammonState;
    expect(s.turn).toBe('c');
    expect(s.plan).toEqual([]);
    expect(s.dice.length).toBeGreaterThan(0);
    const back = settle(s) as BackgammonState;
    expect(back.turn).toBe('p');
    expect(back.rolled).toBeNull();
    expect(back.last).toEqual([]);
    expect(back.note).toBe('computerBlocked');
    expect(back.bar).toEqual([0, 1]);
    expect(roll(back)).not.toBeNull();
  });

  it('is deterministic: the same position gets the same plan', () => {
    for (const level of LEVELS) {
      const waiting = computersTurn(9, level);
      expect(settle(waiting)).toEqual(settle({ ...waiting }));
    }
  });

  it('only ever makes moves she could make in its place, and never loses a checker', () => {
    for (const level of LEVELS) {
      for (let seed = 1; seed <= 4; seed++) {
        let s = newBackgammon(seed, level);
        for (let round = 0; round < 60 && !isOver(s); round++) {
          s = playRound(s, 'easy');
          expect(total(s, 'p')).toBe(15);
          expect(total(s, 'c')).toBe(15);
          for (const v of s.points) {
            expect(Math.abs(v)).toBeLessThanOrEqual(15);
          }
        }
      }
    }
  });
});

describe('whole games', () => {
  it('always ends with someone bearing off all 15, in a sensible number of rounds', () => {
    for (const level of LEVELS) {
      let longest = 0;
      for (let seed = 1; seed <= 6; seed++) {
        const result = playGame(seed, level, level);
        longest = Math.max(longest, result.rounds);
        expect(result.rounds).toBeGreaterThan(20);
      }
      expect(longest).toBeLessThan(160);
    }
  });

  it('medium and hard beat easy over a dozen games', () => {
    for (const level of ['medium', 'hard'] as const) {
      let computerWins = 0;
      for (let seed = 1; seed <= 12; seed++) {
        if (!playGame(seed, 'easy', level).won) {
          computerWins++;
        }
      }
      expect(computerWins).toBeGreaterThanOrEqual(8);
    }
  });
});

describe('the computer’s speed', () => {
  /** A real mid-game position with the computer about to roll, forced to roll doubles when asked. */
  function waiting(seed: number, rounds: number, doubles: boolean): BackgammonState {
    let s = newBackgammon(seed, 'easy');
    for (let r = 0; r < rounds && !isOver(s); r++) {
      s = playRound(s, 'easy');
    }
    // Make her finish her turn so the computer is next to roll.
    let guard = 0;
    while (s.turn === 'p' && guard++ < 8) {
      if (s.rolled === null) {
        s = roll(s) as BackgammonState;
      }
      while (legalMoves(s).length > 0) {
        const m = legalMoves(s)[0];
        s = move(s, m.from, m.to) as BackgammonState;
      }
      break;
    }
    let state: BackgammonState = { ...s, level: 'hard' };
    if (doubles) {
      let n = state.rolls;
      while (rollDice(state.seed, n)[0] !== rollDice(state.seed, n)[1]) {
        n++;
      }
      state = { ...state, rolls: n };
    }
    return state;
  }

  it('plans a whole hard turn quickly, doubles included', () => {
    const positions: BackgammonState[] = [];
    for (const rounds of [0, 3, 8, 15, 25, 35]) {
      for (let seed = 1; seed <= 3; seed++) {
        const state = waiting(seed * 13 + rounds, rounds, false);
        if (!isOver(state) && state.turn === 'p' && state.rolled !== null) {
          positions.push(state);
          positions.push({ ...waiting(seed * 17 + rounds, rounds, true) });
        }
      }
    }
    expect(positions.length).toBeGreaterThan(12);
    let slowest = 0;
    for (const state of positions) {
      if (state.turn !== 'p' || state.rolled === null || isOver(state)) {
        continue;
      }
      const started = Date.now();
      const next = settle(state);
      const took = Date.now() - started;
      slowest = Math.max(slowest, took);
      expect(next).not.toBeNull();
      expect(took).toBeLessThan(600);
    }
    expect(slowest).toBeLessThan(600);
  });
});

describe('Backgammon save', () => {
  function inTheMiddle(seed: number, steps: number): BackgammonState {
    let s = newBackgammon(seed, 'medium');
    for (let i = 0; i < steps; i++) {
      if (s.turn === 'p') {
        if (s.rolled === null) {
          s = roll(s) as BackgammonState;
        } else if (legalMoves(s).length > 0) {
          const m = legalMoves(s)[0];
          s = move(s, m.from, m.to) as BackgammonState;
        } else {
          s = settle(s) as BackgammonState;
        }
      } else {
        s = settle(s) as BackgammonState;
      }
    }
    return s;
  }

  it('round trips at every stage of a turn', () => {
    const seen = new Set<string>();
    for (let steps = 0; steps < 70; steps++) {
      const state = inTheMiddle(6, steps);
      const copy = decodeBackgammon(JSON.parse(JSON.stringify(encodeBackgammon(state))), state.seed);
      expect(copy).toEqual(state);
      seen.add(`${state.turn}${state.rolled !== null}${state.plan.length > 0}`);
    }
    expect(seen.size).toBeGreaterThanOrEqual(4);
    const fresh = newBackgammon(9, 'hard');
    expect(decodeBackgammon(JSON.parse(JSON.stringify(encodeBackgammon(fresh))), 9)).toEqual(fresh);
  });

  it('round trips a game that is over', () => {
    const state = position({ 0: 1 }, [1, 4], { off: [14, 0] });
    const done = move(state, 0, OFF) as BackgammonState;
    // A finished game must still load: build it from a real board with 15 checkers each.
    const points = new Array<number>(24).fill(0);
    points[0] = -1;
    const over: BackgammonState = { ...done, points, off: [15, 14], bar: [0, 0], seed: 4, rolled: null, dice: [], rolls: 0 };
    expect(decodeBackgammon(JSON.parse(JSON.stringify(encodeBackgammon(over))), 4)).toEqual(over);
  });

  it('rejects damaged saves', () => {
    // Mid computer turn, with a plan, so every part of the save is in use.
    let s = inTheMiddle(6, 0);
    for (let i = 0; i < 60; i++) {
      s = inTheMiddle(6, i);
      if (s.turn === 'c' && s.plan.length > 0 && s.last.length > 0) {
        break;
      }
    }
    expect(s.turn).toBe('c');
    const good = JSON.parse(JSON.stringify(encodeBackgammon(s))) as Record<string, unknown>;
    const reload = (patch: Record<string, unknown>): void => {
      expect(() => decodeBackgammon({ ...good, ...patch }, 6)).toThrow(Error);
    };
    expect(() => decodeBackgammon({ ...good }, 6)).not.toThrow();
    const points = good.p as string;
    reload({ v: 'brutal' });
    reload({ v: undefined });
    reload({ p: undefined });
    reload({ p: 42 });
    reload({ p: points.slice(1) });
    reload({ p: points + '0' });
    reload({ p: 'z'.repeat(24) });
    // A checker too many or too few, or both colours stacked on one point is impossible by construction.
    reload({ p: points.replace(/[A-N]/, (c) => String.fromCharCode(c.charCodeAt(0) + 1)) });
    reload({ a: [3, 0] });
    reload({ a: [0] });
    reload({ a: 'x' });
    reload({ o: [15, 15] });
    reload({ o: [-1, 0] });
    reload({ t: 'x' });
    reload({ n: -1 });
    reload({ n: 1.5 });
    reload({ n: (good.n as number) + 1 });
    reload({ r: [0, 3] });
    reload({ r: [7, 3] });
    reload({ r: [1] });
    reload({ r: null });
    // Dice that are not the ones this roll number gives.
    reload({ r: [((good.r as number[])[0] % 6) + 1, (good.r as number[])[1]] });
    reload({ d: [9] });
    reload({ d: [1, 2, 3, 4, 5] });
    reload({ d: 'x' });
    reload({ q: 'x' });
    reload({ q: [[1, 2]] });
    reload({ q: [[30, 2, 3]] });
    reload({ q: [[1, 2, 9]] });
    reload({ q: [[0, 1, 1], [0, 1, 1], [0, 1, 1], [0, 1, 1], [0, 1, 1]] });
    reload({ l: [[0, 1, 0]] });
    reload({ l: 'x' });
    reload({ z: 7 });
    reload({ z: 1 });
    // A plan the position can't play.
    reload({ q: [[0, 0, 1]] });
  });

  it('rejects boards and turns that do not fit together', () => {
    const fresh = encodeBackgammon(newBackgammon(3, 'easy'));
    expect(() => decodeBackgammon({ ...fresh }, 3)).not.toThrow();
    // Dice left over with nothing rolled, a plan on her turn, the computer to move with no dice.
    expect(() => decodeBackgammon({ ...fresh, d: [3] }, 3)).toThrow(Error);
    expect(() => decodeBackgammon({ ...fresh, q: [[5, 2, 3]] }, 3)).toThrow(Error);
    expect(() => decodeBackgammon({ ...fresh, t: 'c' }, 3)).toThrow(Error);
    expect(() => decodeBackgammon({ ...fresh, z: 1, t: 'c' }, 3)).toThrow(Error);
    // Dice must be the ones the game gives for that roll.
    const rolled = encodeBackgammon(roll(newBackgammon(3, 'easy')) as BackgammonState);
    expect(() => decodeBackgammon({ ...rolled }, 3)).not.toThrow();
    expect(() => decodeBackgammon({ ...rolled }, 4)).toThrow(Error);
  });
});
