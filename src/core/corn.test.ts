import { describe, expect, it } from 'vitest';
import {
  CHILLI_SQUARES,
  CHASE,
  CORN_SQUARES,
  DEN,
  DIRS,
  DOOR,
  FIERCE_TICKS,
  EXIT,
  FOXES,
  FOX_EVERY,
  HEN_EVERY,
  HEN_START,
  HOME_TICKS,
  LEVELS,
  LIVES,
  MAZE,
  RELEASE_GAP,
  SCARED_EVERY,
  SIZE,
  SQUARES,
  carryOn,
  decodeCorn,
  isFierce,
  encodeCorn,
  isDen,
  isPath,
  isWon,
  neighbour,
  newCorn,
  nextTick,
  opposite,
  steer,
  step,
  type CornState,
  type Dir,
  type Fox,
} from './corn';

const sq = (row: number, col: number): number => row * SIZE + col;

/** A medium game with the given parts changed. */
function made(parts: Partial<CornState>, seed = 1): CornState {
  return { ...newCorn(seed, 'medium'), ...parts };
}

/** A fox, due at `due`. */
function fox(at: number, dir: Dir, due = 0): Fox {
  return { at, dir, due };
}

/** Plays `count` steps as the app would, carrying on after each catch. */
function play(state: CornState, count: number): CornState {
  let now = state;
  for (let i = 0; i < count; i++) {
    now = step(now);
    now = carryOn(now) ?? now;
  }
  return now;
}

describe('the maze', () => {
  it('is 15 by 15 and every row is the same left to right as right to left', () => {
    expect(MAZE.length).toBe(SIZE);
    for (const row of MAZE) {
      expect(row.length).toBe(SIZE);
      expect([...row].reverse().join('')).toBe(row);
    }
  });

  it('has the squares where the hen, den, door and exit are', () => {
    expect(HEN_START).toBe(142);
    expect(DEN).toBe(112);
    expect(DOOR).toBe(97);
    expect(EXIT).toBe(82);
    expect(isPath(EXIT)).toBe(true);
    expect(isPath(HEN_START)).toBe(true);
    expect(isPath(DEN)).toBe(false);
    expect(isPath(DOOR)).toBe(false);
    expect(isDen(DEN)).toBe(true);
    expect(isDen(DOOR)).toBe(true);
    expect(isDen(EXIT)).toBe(false);
  });

  it('has 137 corn and 4 chillies, in ascending order, and none on the hen square', () => {
    expect(CORN_SQUARES.length).toBe(137);
    expect(CHILLI_SQUARES).toEqual([0, 14, 210, 224]);
    expect([...CORN_SQUARES]).toEqual([...CORN_SQUARES].sort((a, b) => a - b));
    expect(CORN_SQUARES).not.toContain(HEN_START);
    for (const square of CORN_SQUARES) {
      expect(isPath(square)).toBe(true);
    }
  });

  it('has no dead ends: every path square has at least two path neighbours', () => {
    for (let square = 0; square < SQUARES; square++) {
      if (isPath(square)) {
        const open = DIRS.filter((d) => isPath(neighbour(square, d))).length;
        expect(open).toBeGreaterThanOrEqual(2);
      }
    }
  });

  it('joins all the path squares into one', () => {
    const seen = new Set<number>([HEN_START]);
    const queue = [HEN_START];
    for (let head = 0; head < queue.length; head++) {
      for (const d of DIRS) {
        const next = neighbour(queue[head], d);
        if (isPath(next) && !seen.has(next)) {
          seen.add(next);
          queue.push(next);
        }
      }
    }
    let paths = 0;
    for (let square = 0; square < SQUARES; square++) {
      if (isPath(square)) {
        paths++;
      }
    }
    expect(seen.size).toBe(paths);
  });

  it('has neighbours that stop at the edge and opposites that pair up', () => {
    expect(neighbour(0, 'up')).toBe(-1);
    expect(neighbour(0, 'left')).toBe(-1);
    expect(neighbour(14, 'right')).toBe(-1);
    expect(neighbour(224, 'down')).toBe(-1);
    expect(neighbour(sq(3, 3), 'right')).toBe(sq(3, 4));
    expect(isPath(-1)).toBe(false);
    for (const d of DIRS) {
      expect(opposite(opposite(d))).toBe(d);
    }
  });
});

describe('a new game', () => {
  it('has the hen at her start facing left, the corn and chillies in place, and the foxes in the den', () => {
    for (const level of LEVELS) {
      const state = newCorn(7, level);
      expect([state.tick, state.hen, state.dir, state.want, state.henDue]).toEqual([0, HEN_START, 'left', null, 0]);
      expect(state.corn).toEqual(CORN_SQUARES);
      expect(state.chillies).toEqual(CHILLI_SQUARES);
      expect([state.fierceUntil, state.score, state.lives, state.caught, state.over]).toEqual([0, 0, LIVES, false, false]);
      expect(state.foxes.length).toBe(FOXES[level]);
      state.foxes.forEach((f, i) => {
        expect(f).toEqual({ at: DEN, dir: 'up', due: i * RELEASE_GAP });
      });
      expect(isWon(state)).toBe(false);
      expect(isFierce(state)).toBe(false);
    }
  });

  it('gets harder with the level', () => {
    expect(HEN_EVERY.easy).toBeGreaterThanOrEqual(HEN_EVERY.hard);
    expect(FOX_EVERY.easy).toBeGreaterThan(FOX_EVERY.medium);
    expect(FOX_EVERY.medium).toBeGreaterThan(FOX_EVERY.hard);
    expect(FOXES).toEqual({ easy: 2, medium: 3, hard: 4 });
    expect(CHASE).toEqual({ easy: 0.5, medium: 0.7, hard: 0.85 });
    expect(FIERCE_TICKS).toEqual({ easy: 200, medium: 160, hard: 120 });
  });

  it('has the next move at the start', () => {
    expect(nextTick(newCorn(1, 'hard'))).toBe(0);
  });
});

describe('steering', () => {
  it('turns her right round at once, dropping a queued turn', () => {
    const state = made({ hen: HEN_START, dir: 'left', want: 'up' });
    expect(steer(state, 'right')).toMatchObject({ dir: 'right', want: null });
  });

  it('does nothing for the way she already goes, or cancels a queued turn', () => {
    expect(steer(made({ want: null }), 'left')).toBeNull();
    expect(steer(made({ want: 'up' }), 'left')).toMatchObject({ dir: 'left', want: null });
  });

  it('turns at once when she is standing still and the way is open', () => {
    // Against the hedge at the left of row 9.
    const state = made({ hen: sq(9, 5), dir: 'left' });
    expect(steer(state, 'up')).toMatchObject({ dir: 'up', want: null });
    expect(steer(state, 'down')).toMatchObject({ dir: 'down', want: null });
  });

  it('queues a turn when she is moving, or when the way is shut', () => {
    expect(steer(made({ hen: sq(2, 1), dir: 'left' }), 'up')).toMatchObject({ dir: 'left', want: 'up' });
    // Standing still at the top edge with a hedge to the right: the turn waits.
    const stuck = made({ hen: 6, dir: 'up' });
    expect(steer(stuck, 'right')).toMatchObject({ dir: 'up', want: 'right' });
  });

  it('says nothing changed when the same turn is already queued', () => {
    const stuck = made({ hen: 6, dir: 'up', want: 'right' });
    expect(steer(stuck, 'right')).toBeNull();
  });

  it('does nothing once it is over, caught or won', () => {
    expect(steer(made({ over: true, caught: true, lives: 0 }), 'up')).toBeNull();
    expect(steer(made({ caught: true, lives: 2 }), 'right')).toBeNull();
    expect(steer(made({ corn: [] }), 'right')).toBeNull();
  });
});

describe('the hen', () => {
  it('pecks corn as she moves and scores for it', () => {
    const state = made({ foxes: [] });
    const next = step(state);
    expect(next.hen).toBe(sq(9, 6));
    expect(next.corn).not.toContain(sq(9, 6));
    expect(next.corn.length).toBe(136);
    expect(next.score).toBe(10);
    expect(next.henDue).toBe(HEN_EVERY.medium);
  });

  it('gets no corn from her own start square', () => {
    const state = made({ foxes: [], dir: 'right', hen: sq(9, 8) });
    const next = step(state);
    expect(next.hen).toBe(sq(9, 9));
  });

  it('stops at a hedge, and keeps her place in the clock', () => {
    const state = made({ foxes: [], hen: sq(9, 5), dir: 'left', corn: [sq(9, 6), 0] });
    const next = step(state);
    expect(next.hen).toBe(sq(9, 5));
    expect(next.henDue).toBe(HEN_EVERY.medium);
    expect(next.tick).toBe(0);
  });

  it('takes a queued turn at the first square where she can', () => {
    let state = made({ foxes: [], dir: 'left', want: 'up' });
    state = step(state);
    expect([state.hen, state.dir, state.want]).toEqual([sq(9, 6), 'left', 'up']);
    state = step(state);
    expect([state.hen, state.dir, state.want]).toEqual([sq(9, 5), 'left', 'up']);
    state = step(state);
    expect([state.hen, state.dir, state.want]).toEqual([sq(8, 5), 'up', null]);
    expect(state.tick).toBe(2 * HEN_EVERY.medium);
  });

  it('moves again only when she is due', () => {
    const state = made({ hen: sq(9, 5), dir: 'up', foxes: [fox(sq(2, 0), 'right', 3)] });
    expect(nextTick(state)).toBe(0);
    const first = step(state);
    expect(first.tick).toBe(0);
    const second = step(first);
    expect(second.tick).toBe(3);
    expect(second.hen).toBe(first.hen);
  });

  it('wins when she pecks the last corn, before the foxes move', () => {
    const state = made({ corn: [sq(9, 6)] });
    const next = step(state);
    expect(isWon(next)).toBe(true);
    expect(next.score).toBe(10);
    expect(next.foxes).toEqual(state.foxes);
    expect(step(next)).toBe(next);
  });
});

describe('chillies and the red-hot hen', () => {
  const nearChilli = (): CornState => made({ hen: 1, dir: 'left', foxes: [fox(sq(2, 2), 'right', 100), fox(DEN, 'up', 100)] });

  it('scores for a chilli, makes her red-hot and turns the foxes outside round', () => {
    const next = step(nearChilli());
    expect(next.hen).toBe(0);
    expect(next.score).toBe(50);
    expect(next.chillies).not.toContain(0);
    expect(next.fierceUntil).toBe(FIERCE_TICKS.medium);
    expect(isFierce(next)).toBe(true);
    expect(next.foxes[0].dir).toBe('left');
    expect(next.foxes[1].dir).toBe('up');
  });

  it('cools her down when the time is up', () => {
    const next = step(nearChilli());
    expect(isFierce({ ...next, tick: FIERCE_TICKS.medium - 1 })).toBe(true);
    expect(isFierce({ ...next, tick: FIERCE_TICKS.medium })).toBe(false);
  });

  it('makes foxes slower when they are scared', () => {
    const state = made({ hen: 1, dir: 'left', foxes: [fox(sq(2, 2), 'right', 0)] });
    const next = step(state);
    expect(next.foxes[0].due).toBe(SCARED_EVERY);
    const calm = step(made({ hen: sq(9, 5), dir: 'up', foxes: [fox(sq(2, 2), 'right', 0)] }));
    expect(calm.foxes[0].due).toBe(FOX_EVERY.medium);
  });
});

describe('the foxes', () => {
  it('leave the den straight up through the door, one by one', () => {
    let state = newCorn(3, 'medium');
    state = step(state);
    expect(state.foxes[0]).toMatchObject({ at: DOOR, dir: 'up' });
    expect(state.foxes[1].at).toBe(DEN);
    while (state.foxes[0].at !== EXIT) {
      state = step(state);
      expect(state.caught).toBe(false);
    }
    expect(state.foxes[0].dir).toBe('up');
    expect(state.tick).toBe(FOX_EVERY.medium);
    expect(state.foxes[1].at).toBe(DEN);
  });

  it('never walk back into the den, and only reverse when they must', () => {
    for (const level of LEVELS) {
      for (let seed = 0; seed < 8; seed++) {
        // The hen is shut in the den where no fox can reach her, so only the foxes move.
        let state: CornState = {
          ...newCorn(seed, level),
          hen: DEN,
          henDue: 100000000,
          foxes: [fox(EXIT, 'up', 0), fox(sq(2, 7), 'left', 1)],
        };
        for (let i = 0; i < 400; i++) {
          const before = state;
          state = step(state);
          state.foxes.forEach((f, index) => {
            expect(isPath(f.at)).toBe(true);
            expect(isDen(f.at)).toBe(false);
            const old = before.foxes[index];
            if (f.at !== old.at) {
              const forced = DIRS.every((d) => d === opposite(old.dir) || !isPath(neighbour(old.at, d)));
              if (!forced) {
                expect(f.dir).not.toBe(opposite(old.dir));
              }
            }
          });
        }
      }
    }
  });

  it('head for the hen mostly, and away from her when scared', () => {
    // The hen is at the left of row 2; the fox is at the top of a side turn to the right.
    let towards = 0;
    let away = 0;
    for (let seed = 0; seed < 200; seed++) {
      const base = { ...newCorn(seed, 'hard'), hen: sq(2, 1), henDue: 100000000 };
      const calm = step({ ...base, foxes: [fox(sq(2, 6), 'left', 0)] });
      if (calm.foxes[0].at === sq(2, 5)) {
        towards++;
      }
      const scared = step({ ...base, fierceUntil: 1000, foxes: [fox(sq(2, 6), 'left', 0)] });
      if (scared.foxes[0].at === sq(1, 6)) {
        away++;
      }
    }
    expect(towards).toBeGreaterThan(150);
    expect(away).toBeGreaterThan(150);
  });

  it('play the same way for the same seed, and differently for another', () => {
    const a = play(newCorn(5, 'hard'), 600);
    const b = play(newCorn(5, 'hard'), 600);
    expect(a).toEqual(b);
    // With the hen out of reach the foxes roam freely, and the seed decides where.
    const roam = (seed: number): readonly Fox[] =>
      play({ ...newCorn(seed, 'hard'), hen: DEN, henDue: 100000000 }, 300).foxes;
    expect(roam(6)).toEqual(roam(6));
    expect(roam(6)).not.toEqual(roam(7));
  });

  it('keep the clock moving forward and never move before they are due', () => {
    let state = newCorn(9, 'medium');
    for (let i = 0; i < 500; i++) {
      const next = step(state);
      if (next !== state) {
        expect(next.tick).toBeGreaterThanOrEqual(state.tick);
        expect(nextTick(next)).toBeGreaterThanOrEqual(next.tick);
      }
      state = carryOn(next) ?? next;
    }
  });
});

describe('meetings', () => {
  // The fox at square 34 can only go right, onto the hen's square 35.
  const hunted = (parts: Partial<CornState>): CornState =>
    made({ hen: sq(2, 5), dir: 'left', henDue: 1000, foxes: [fox(sq(2, 4), 'right', 0)], ...parts });

  it('costs a life when a fox reaches her, and everything stands still', () => {
    const next = step(hunted({}));
    expect([next.lives, next.caught, next.over]).toEqual([2, true, false]);
    expect(next.hen).toBe(sq(2, 5));
    expect(next.foxes[0].at).toBe(sq(2, 5));
    expect(step(next)).toBe(next);
    expect(steer(next, 'up')).toBeNull();
  });

  it('carries on from a catch with the hen and foxes back at the start', () => {
    const caught = step(hunted({ fierceUntil: 0 }));
    const next = carryOn(caught)!;
    expect(next.caught).toBe(false);
    expect(next.hen).toBe(HEN_START);
    expect([next.dir, next.want, next.henDue, next.fierceUntil]).toEqual(['left', null, caught.tick, 0]);
    next.foxes.forEach((f, i) => {
      expect(f).toEqual({ at: DEN, dir: 'up', due: caught.tick + i * RELEASE_GAP });
    });
    expect([next.score, next.lives, next.corn, next.chillies, next.tick]).toEqual([
      caught.score,
      2,
      caught.corn,
      caught.chillies,
      caught.tick,
    ]);
    expect(carryOn(next)).toBeNull();
    expect(step(next).tick).toBeGreaterThanOrEqual(next.tick);
  });

  it('ends the game on the last life', () => {
    const next = step(hunted({ lives: 1 }));
    expect([next.lives, next.caught, next.over]).toEqual([0, true, true]);
    expect(carryOn(next)).toBeNull();
    expect(step(next)).toBe(next);
  });

  it('sends a scared fox home for points instead', () => {
    const next = step(hunted({ fierceUntil: 1000 }));
    expect([next.lives, next.caught, next.score]).toEqual([3, false, 100]);
    expect(next.foxes[0]).toEqual({ at: DEN, dir: 'up', due: HOME_TICKS });
  });

  it('counts two foxes chased home in one tick', () => {
    const next = step(hunted({ fierceUntil: 1000, foxes: [fox(sq(2, 4), 'right', 0), fox(sq(2, 4), 'right', 0)] }));
    expect(next.score).toBe(200);
    expect(next.foxes.every((f) => f.at === DEN)).toBe(true);
  });

  it('counts passing straight through each other as a meeting', () => {
    // She steps left onto 34 as the fox steps right onto 35.
    const next = step(hunted({ henDue: 0 }));
    expect(next.hen).toBe(sq(2, 4));
    expect(next.foxes[0].at).toBe(sq(2, 5));
    expect([next.lives, next.caught]).toEqual([2, true]);
  });

  it('does not count a fox in the den', () => {
    const next = step(made({ hen: HEN_START, henDue: 1000, foxes: [fox(DEN, 'up', 0)] }));
    expect(next.caught).toBe(false);
    expect(next.foxes[0].at).toBe(DOOR);
  });
});

describe('saving', () => {
  it('round-trips a new game on every level', () => {
    for (const level of LEVELS) {
      const state = newCorn(11, level);
      const saved = JSON.parse(JSON.stringify(encodeCorn(state))) as Record<string, unknown>;
      expect(decodeCorn(saved, 11)).toEqual(state);
    }
  });

  it('round-trips a game after many steps, with a queued turn and a catch', () => {
    for (const level of LEVELS) {
      let state = newCorn(12, level);
      for (let i = 0; i < 500; i++) {
        state = carryOn(step(state)) ?? step(state);
      }
      const queued = steer(state, 'up') ?? state;
      for (const mid of [state, queued, step(queued)]) {
        const saved = JSON.parse(JSON.stringify(encodeCorn(mid))) as Record<string, unknown>;
        expect(decodeCorn(saved, 12)).toEqual(mid);
      }
    }
  });

  it('round-trips a caught and a lost game', () => {
    const foxes = [fox(sq(2, 4), 'right', 0), fox(DEN, 'up', 100), fox(DEN, 'up', 200)];
    const caught = step(made({ hen: sq(2, 5), henDue: 1000, foxes }));
    const lost = step(made({ hen: sq(2, 5), henDue: 1000, lives: 1, foxes }));
    for (const state of [caught, lost]) {
      const saved = JSON.parse(JSON.stringify(encodeCorn(state))) as Record<string, unknown>;
      expect(decodeCorn(saved, 1)).toEqual(state);
    }
  });

  describe('rejects a damaged save', () => {
    const good = (): Record<string, unknown> => {
      let state = newCorn(13, 'medium');
      for (let i = 0; i < 4; i++) {
        state = step(state);
      }
      return JSON.parse(JSON.stringify(encodeCorn(state))) as Record<string, unknown>;
    };

    const bad: [string, (raw: Record<string, unknown>) => void][] = [
      ['an unknown level', (raw) => (raw.v = 'huge')],
      ['a hen in the hedge', (raw) => (raw.h = 7)],
      ['a hen off the field', (raw) => (raw.h = 999)],
      ['a bad direction', (raw) => (raw.d = 'x')],
      ['a bad turn', (raw) => (raw.w = 'q')],
      ['a fractional tick', (raw) => (raw.k = 1.5)],
      ['a negative score', (raw) => (raw.s = -10)],
      ['a hen move time in the past', (raw) => (raw.e = -1)],
      ['too few foxes', (raw) => (raw.f = String(raw.f).split(',').slice(1).join(','))],
      ['a fox in the hedge', (raw) => (raw.f = '7.u.0,' + String(raw.f).split(',').slice(1).join(','))],
      ['a fox with a bad direction', (raw) => (raw.f = String(raw.f).replace(/\.[udlr]\./, '.z.'))],
      ['corn of the wrong length', (raw) => (raw.c = String(raw.c).slice(1))],
      ['corn with other characters', (raw) => (raw.c = '2' + String(raw.c).slice(1))],
      ['chillies of the wrong length', (raw) => (raw.b = '11')],
      ['too many lives', (raw) => (raw.l = 4)],
      ['no lives but not over', (raw) => (raw.l = 0)],
      ['over without a catch', (raw) => ((raw.o = 1), (raw.l = 0))],
      ['a bad caught mark', (raw) => (raw.a = 2)],
    ];

    for (const [what, damage] of bad) {
      it(what, () => {
        const raw = good();
        damage(raw);
        expect(() => decodeCorn(raw, 13)).toThrow(/Saved Corn Maze game/);
      });
    }

    it('a fox move time in the past', () => {
      const raw = good();
      raw.k = 100000;
      raw.e = 100000;
      expect(() => decodeCorn(raw, 13)).toThrow(/Saved Corn Maze game has/);
    });

    it('lives left but marked over', () => {
      const raw = good();
      raw.o = 1;
      raw.a = 1;
      expect(() => decodeCorn(raw, 13)).toThrow(/Saved Corn Maze game has/);
    });
  });
});
