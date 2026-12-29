import { describe, expect, it } from 'vitest';
import { newGolf } from '../core/golf';
import { newBales } from '../core/bales';
import { newCorn } from '../core/corn';
import { rulesFor, type GameState } from '../core/game';
import { newNoughts } from '../core/noughts';
import { newSheepdog } from '../core/sheepdog';
import { countUrl, endingOf, errorEvent, gameEvent, placeOf, reportUrl } from './usage';

const COUNTER = 'https://example.goatcounter.com/count';

describe('what is counted', () => {
  it('sends a page view with nothing but its name', () => {
    const url = new URL(countUrl(COUNTER, '/installed', false));
    expect(url.origin + url.pathname).toBe(COUNTER);
    expect([...url.searchParams.keys()].sort()).toEqual(['p', 'rnd']);
    expect(url.searchParams.get('p')).toBe('/installed');
  });

  it('marks an event, and asks for every one to be counted', () => {
    const url = new URL(countUrl(COUNTER, 'golf-start', true));
    expect([...url.searchParams.keys()].sort()).toEqual(['e', 'ns', 'p', 'rnd']);
    expect(url.searchParams.get('e')).toBe('true');
    expect(url.searchParams.get('ns')).toBe('true');
  });

  it('names the game first, with its level if it has levels', () => {
    expect(gameEvent('end-win', newGolf(1))).toBe('golf-end-win');
    expect(gameEvent('start', newBales(1, 'easy'))).toBe('bales-easy-start');
  });
});

describe('how a game ended', () => {
  const ending = (state: GameState) => endingOf(state, rulesFor(state));

  it('is nothing while the game goes on', () => {
    for (const state of [newGolf(1), newBales(1, 'easy'), newCorn(1, 'easy'), newNoughts(1, 'easy')]) {
      expect(ending(state)).toBeNull();
    }
  });

  it('tells a loss, a draw and a win apart', () => {
    const won = { ...newGolf(1), tableau: newGolf(1).tableau.map(() => []) };
    expect(ending(won)).toBe('win');
    expect(ending({ ...newNoughts(1, 'easy'), board: 'cccpp.p..' })).toBe('loss');
    expect(ending({ ...newNoughts(1, 'easy'), board: 'pcppcccpp' })).toBe('draw');
    expect(ending({ ...newCorn(1, 'easy'), over: true })).toBe('loss');
  });

  it('calls a game that cannot be won over, not lost', () => {
    expect(ending({ ...newBales(1, 'easy'), piece: null, over: true })).toBe('over');
    expect(ending({ ...newSheepdog(1, 'easy'), over: true })).toBe('over');
  });
});

describe('errors', () => {
  it('gives the version, the place and the message', () => {
    expect(errorEvent(new TypeError('x is not a function'), 'index-abc.js:1:20')).toBe(
      `error-${__APP_VERSION__} index-abc.js:1:20 TypeError: x is not a function`,
    );
  });

  it('leaves out pictures and addresses, and stays short', () => {
    const name = errorEvent(new Error('Could not load data:image/png;base64,AAAA from https://a.example/me?x=1'), 'a.js:1:1');
    expect(name).toContain('Could not load (address) from (address)');
    expect(name).not.toMatch(/base64|example/);
    expect(errorEvent('y'.repeat(1000), 'unknown').length).toBeLessThanOrEqual(160);
  });

  it('finds the place in the stack, without the site address', () => {
    const error = new Error('no');
    error.stack = 'Error: no\n    at t (https://chrisderham.github.io/solitaire/assets/index-Ab_1-x.js:3:456)';
    expect(placeOf(error)).toBe('index-Ab_1-x.js:3:456');
    expect(placeOf('just words')).toBe('unknown');
  });
});

describe('reporting a problem', () => {
  it('says which version it was', () => {
    expect(new URL(reportUrl()).searchParams.get('body')).toContain(__APP_VERSION__);
  });
});
