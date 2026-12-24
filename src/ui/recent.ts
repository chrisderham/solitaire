// Which games the picker's Recent tab lists. A game tried on one day and left alone drops off after a week; one
// played on more days than that stays for a month after the last time. It is only the list that forgets: a game
// left unfinished is still there, marked "In progress", on its own tab.

import { GAME_IDS, type GameId } from '../core/game';

export interface RecentGame {
  readonly id: GameId;
  /** The day it was last played, from `dayNumber`. */
  readonly last: number;
  /** On how many different days it has been played, since it last dropped off the list. */
  readonly days: number;
}

/** Days a game stays listed after the only day it was played, and after the last of several. */
export const TRIED_FOR = 7;
export const PLAYED_FOR = 30;

/** The calendar day where the tablet is, counted from 1970. It changes at midnight, also when the clocks change. */
export function dayNumber(date: Date): number {
  return Math.floor(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86_400_000);
}

export function isRecent(game: RecentGame, day: number): boolean {
  let kept = TRIED_FOR;
  if (game.days > 1) {
    kept = PLAYED_FOR;
  }
  return day - game.last <= kept;
}

/** The list after a move in a game: that game comes first. The same list if nothing changes. */
export function played(list: readonly RecentGame[], id: GameId, day: number): readonly RecentGame[] {
  const before = list.find((game) => game.id === id);
  if (before && before === list[0] && before.last === day) {
    return list;
  }
  let days = 1;
  if (before && before.last === day) {
    days = before.days;
  } else if (before && isRecent(before, day)) {
    days = before.days + 1;
  }
  return [{ id, last: day, days }, ...list.filter((game) => game.id !== id)];
}

/**
 * Gives an unfinished game nothing is known about (it is from an older version) a place at the end, as if tried
 * today. Also mends days that lie ahead, from a tablet whose clock was wrong. The same list if nothing changes.
 */
export function adopt(list: readonly RecentGame[], started: Iterable<GameId>, day: number): readonly RecentGame[] {
  const known = new Set(list.map((game) => game.id));
  const unknown = [...started].filter((id) => !known.has(id));
  if (unknown.length === 0 && list.every((game) => game.last <= day)) {
    return list;
  }
  return [
    ...list.map((game) => ({ ...game, last: Math.min(game.last, day) })),
    ...unknown.map((id) => ({ id, last: day, days: 1 })),
  ];
}

/** The list from the settings, without repeats or anything damaged. Version 1.9 kept only the games' names. */
export function readRecent(value: unknown, day: number): RecentGame[] {
  if (!Array.isArray(value)) {
    return [];
  }
  const list: RecentGame[] = [];
  for (const item of value as unknown[]) {
    let game: Partial<RecentGame> | null = null;
    if (typeof item === 'string') {
      game = { id: item as GameId, last: day, days: 1 };
    } else if (typeof item === 'object') {
      game = item;
    }
    if (!game || !GAME_IDS.includes(game.id as GameId) || list.some((other) => other.id === game.id)) {
      continue;
    }
    if (Number.isInteger(game.last) && Number.isInteger(game.days) && (game.days as number) > 0) {
      list.push({ id: game.id as GameId, last: game.last as number, days: game.days as number });
    }
  }
  return list;
}
