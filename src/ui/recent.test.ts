import { describe, expect, it } from 'vitest';
import { PLAYED_FOR, TRIED_FOR, adopt, dayNumber, isRecent, played, readRecent, type RecentGame } from './recent';

const DAY = 20_000;

function listed(list: readonly RecentGame[], day: number): string[] {
  return list.filter((game) => isRecent(game, day)).map((game) => game.id);
}

describe('the Recent tab', () => {
  it('lists the game played last first', () => {
    let list = played([], 'klondike', DAY);
    list = played(list, 'spot', DAY);
    list = played(list, 'jigsaw', DAY);
    list = played(list, 'klondike', DAY);
    expect(listed(list, DAY)).toEqual(['klondike', 'jigsaw', 'spot']);
  });

  it('forgets a game tried on one day after a week, however many moves it had', () => {
    let list = played([], 'spot', DAY);
    for (let move = 0; move < 50; move++) {
      list = played(list, 'spot', DAY);
    }
    expect(listed(list, DAY + TRIED_FOR)).toEqual(['spot']);
    expect(listed(list, DAY + TRIED_FOR + 1)).toEqual([]);
  });

  it('keeps a game played on more than one day for a month after the last', () => {
    const list = played(played([], 'mahjong', DAY), 'mahjong', DAY + 3);
    expect(listed(list, DAY + 3 + PLAYED_FOR)).toEqual(['mahjong']);
    expect(listed(list, DAY + 3 + PLAYED_FOR + 1)).toEqual([]);
  });

  it('counts a day once when two games are played in turn', () => {
    let list = played([], 'spot', DAY);
    list = played(list, 'jigsaw', DAY);
    list = played(list, 'spot', DAY);
    expect(list).toEqual([
      { id: 'spot', last: DAY, days: 1 },
      { id: 'jigsaw', last: DAY, days: 1 },
    ]);
  });

  it('starts again with a game that had dropped off', () => {
    const list = played(played([], 'spot', DAY), 'spot', DAY + 100);
    expect(list).toEqual([{ id: 'spot', last: DAY + 100, days: 1 }]);
  });

  it('gives back the same list when nothing changes, so it need not be saved', () => {
    const list = played([], 'spot', DAY);
    expect(played(list, 'spot', DAY)).toBe(list);
    expect(adopt(list, ['spot'], DAY + 50)).toBe(list);
  });

  it('takes in unfinished games from an older version once, and forgets them like any other', () => {
    const list = adopt(played([], 'spot', DAY), ['klondike', 'spot'], DAY);
    expect(listed(list, DAY)).toEqual(['spot', 'klondike']);
    const later = DAY + TRIED_FOR + 1;
    expect(listed(adopt(list, ['klondike', 'spot'], later), later)).toEqual([]);
  });

  it('mends days that lie ahead, from a clock that was wrong', () => {
    const list = adopt(played([], 'spot', DAY + 4000), [], DAY);
    expect(listed(list, DAY + TRIED_FOR)).toEqual(['spot']);
    expect(listed(list, DAY + TRIED_FOR + 1)).toEqual([]);
  });

  it('counts days by the calendar, not by the clock', () => {
    const late = dayNumber(new Date(2026, 11, 24, 23, 59));
    expect(dayNumber(new Date(2026, 11, 24, 0, 1))).toBe(late);
    expect(dayNumber(new Date(2026, 11, 25, 0, 1))).toBe(late + 1);
    // The nights the clocks change in Britain.
    expect(dayNumber(new Date(2026, 2, 30)) - dayNumber(new Date(2026, 2, 28))).toBe(2);
    expect(dayNumber(new Date(2026, 9, 26)) - dayNumber(new Date(2026, 9, 24))).toBe(2);
  });

  it('reads what was saved, and the bare names version 1.9 saved', () => {
    const list = played(played([], 'spot', DAY), 'jigsaw', DAY);
    expect(readRecent(JSON.parse(JSON.stringify(list)), DAY)).toEqual(list);
    expect(readRecent(['jigsaw', 'spot', 'jigsaw'], DAY)).toEqual(list);
  });

  it('skips anything damaged', () => {
    const good = { id: 'spot', last: DAY, days: 2 };
    const bad = [null, 7, 'nosuchgame', {}, { id: 'golf' }, { id: 'golf', last: 'x', days: 1 }, { id: 'golf', last: DAY, days: 0 }];
    expect(readRecent([...bad, good], DAY)).toEqual([good]);
    expect(readRecent('spot', DAY)).toEqual([]);
    expect(readRecent(undefined, DAY)).toEqual([]);
  });
});
