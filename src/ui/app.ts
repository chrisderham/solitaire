// The game controller: holds both games, applies moves, keeps undo history and saves after every
// change. Every action here is either undoable or explicitly confirmed (New game).

import { randomSeed, type PileRef } from '../core/cards';
import { rulesFor, type GameId, type GameState } from '../core/game';
import { newKlondike } from '../core/klondike';
import { newSpider } from '../core/spider';
import { BACK_DESIGNS, backUrl, photoToBack, svgUrl, type BackId } from './backs';
import { Board, MOVE_MS, type ShowOptions } from './board';
import { loadGame, loadPhoto, loadSettings, saveGame, savePhoto, saveSettings, type SavedGame, type Settings } from './storage';
import { WIN_SCENE } from './win';

/** A second tap on a card this soon after a tap-move is treated as part of a double tap and ignored. */
const DOUBLE_TAP_GUARD_MS = 320;
const STOCK_TAP_GUARD_MS = 150;
/** Buttons on a sheet ignore touches this soon after it opens, so a double tap can't press them. */
const SHEET_GUARD_MS = 450;
/** The win screen ignores taps for this long, so taps meant for the last cards don't deal a new game. */
const WIN_GUARD_MS = 1500;

function byId<T extends HTMLElement>(id: string): T {
  return document.getElementById(id) as T;
}

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

export class App {
  private settings: Settings = loadSettings();
  private photo: string | null = loadPhoto();
  private readonly games: Record<GameId, SavedGame | null> = { klondike: null, spider: null };
  private game: GameId = this.settings.lastGame;
  private readonly board: Board;
  private animating = false;
  private lastTapMoveAt = 0;
  private openSheet: HTMLElement | null = null;
  private sheetOpenedAt = 0;
  private winShownAt = 0;

  private readonly undoBtn = byId<HTMLButtonElement>('undo-btn');
  private readonly newSheet = byId<HTMLElement>('new-sheet');
  private readonly settingsSheet = byId<HTMLElement>('settings-sheet');
  private readonly winEl = byId<HTMLElement>('win');

  constructor() {
    this.board = new Board(byId('board'), {
      busy: () => this.animating || this.openSheet !== null || !this.winEl.hidden,
      tap: (ref, index) => this.onTap(ref, index),
      tapSlot: (ref) => this.onTapSlot(ref),
      drop: (from, index, targets) => this.onDrop(from, index, targets),
    });
  }

  start(): void {
    byId('win-scene').innerHTML = WIN_SCENE;
    this.wireToolbar();
    this.wireSheets();
    this.wireSettings();
    this.wireWin();
    this.applyBack();
    this.switchTo(this.settings.lastGame);

    const resize = new ResizeObserver(() => this.board.relayout());
    resize.observe(byId('board'));
    // Save whenever the app is put away, as well as after every move.
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        this.saveAll();
      }
    });
    window.addEventListener('pagehide', () => this.saveAll());
  }

  /** True when nothing is moving and no sheet is open: a safe moment to reload for an update. */
  isIdle(): boolean {
    return !this.animating && this.openSheet === null;
  }

  // ---- Games ------------------------------------------------------------------------------

  private get current(): SavedGame {
    return this.games[this.game] as SavedGame;
  }

  private freshState(id: GameId): GameState {
    if (id === 'klondike') {
      return newKlondike(randomSeed(), this.settings.klondikeDraw);
    }
    return newSpider(randomSeed(), this.settings.spiderSuits, this.settings.spiderColumns);
  }

  private switchTo(id: GameId): void {
    if (this.animating) {
      return;
    }
    if (this.games[this.game]) {
      this.save();
    }
    this.game = id;
    this.settings.lastGame = id;
    saveSettings(this.settings);

    let saved = this.games[id] ?? loadGame(id);
    let fresh = false;
    if (!saved) {
      saved = { state: this.freshState(id), history: [] };
      fresh = true;
    }
    this.games[id] = saved;

    document.querySelectorAll<HTMLElement>('.tab').forEach((tab) => {
      const active = tab.dataset.game === id;
      tab.classList.toggle('active', active);
      tab.setAttribute('aria-pressed', String(active));
    });
    document.body.dataset.game = id;
    this.hideWin();

    if (fresh) {
      this.board.show(saved.state, { deal: true });
    } else {
      this.board.show(saved.state, { instant: true });
    }
    this.save();
    this.updateUndo();
    void this.settle();
  }

  private newGame(): void {
    if (this.animating) {
      return;
    }
    const game = this.current;
    game.state = this.freshState(this.game);
    game.history = [];
    this.hideWin();
    this.board.show(game.state, { deal: true });
    this.save();
    this.updateUndo();
  }

  /** Applies a move the player made, then any automatic steps that follow from it. */
  private commit(next: GameState, options: ShowOptions = {}): void {
    const game = this.current;
    game.history.push(game.state);
    game.state = next;
    this.board.show(next, options);
    this.save();
    this.updateUndo();
    void this.settle();
  }

  /**
   * Runs the automatic steps one at a time so each can be seen: removing a finished Spider run,
   * or sending every card up at the end of Klondike. Touches are ignored until it's done.
   */
  private async settle(): Promise<void> {
    const game = this.current;
    const rules = rulesFor(game.state);
    let next = rules.settle(game.state);
    if (next) {
      this.animating = true;
      const isSpider = game.state.game === 'spider';
      // Let the last move land before the automatic steps start.
      await wait(isSpider ? 420 : MOVE_MS);
      while (next) {
        game.state = next;
        this.board.show(next);
        this.save();
        next = rules.settle(next);
        if (next) {
          await wait(isSpider ? 450 : 110);
        }
      }
      await wait(MOVE_MS + 100);
      this.animating = false;
    }
    if (rules.isWon(game.state) && this.current === game) {
      this.showWin();
    }
  }

  private undo(): void {
    if (this.animating) {
      return;
    }
    const game = this.current;
    const previous = game.history.pop();
    if (!previous) {
      return;
    }
    game.state = previous;
    this.hideWin();
    this.board.show(previous);
    this.save();
    this.updateUndo();
  }

  private onTap(ref: PileRef, index: number): boolean {
    const now = performance.now();
    let guard = DOUBLE_TAP_GUARD_MS;
    if (ref.kind === 'stock') {
      guard = STOCK_TAP_GUARD_MS;
    }
    if (now - this.lastTapMoveAt < guard) {
      return true; // Swallow the second half of a double tap quietly.
    }
    const state = this.current.state;
    const next = rulesFor(state).tap(state, ref, index);
    if (!next) {
      return false;
    }
    this.lastTapMoveAt = now;
    let stagger: number | undefined;
    if (ref.kind === 'stock') {
      stagger = 45;
    }
    this.commit(next, { stagger });
    return true;
  }

  private onTapSlot(ref: PileRef): void {
    if (ref.kind === 'stock') {
      this.onTap(ref, 0);
    }
  }

  private onDrop(from: PileRef, index: number, targets: PileRef[]): boolean {
    const state = this.current.state;
    const rules = rulesFor(state);
    for (const to of targets) {
      // Dropping a card anywhere over the foundations finds the right one for it.
      let tries: PileRef[] = [to];
      if (to.kind === 'foundation') {
        const others = rules.piles(state).filter((p) => p.kind === 'foundation' && p.index !== to.index);
        tries = [to, ...others];
      }
      for (const target of tries) {
        const next = rules.move(state, from, index, target);
        if (next) {
          this.commit(next);
          return true;
        }
      }
    }
    return false;
  }

  private updateUndo(): void {
    this.undoBtn.disabled = this.current.history.length === 0;
  }

  private save(): void {
    saveGame(this.game, this.current);
  }

  private saveAll(): void {
    for (const id of ['klondike', 'spider'] as GameId[]) {
      const game = this.games[id];
      if (game) {
        saveGame(id, game);
      }
    }
  }

  // ---- Toolbar, sheets and the win screen ---------------------------------------------------

  private wireToolbar(): void {
    document.querySelectorAll<HTMLElement>('.tab').forEach((tab) => {
      tab.addEventListener('click', () => {
        const id = tab.dataset.game as GameId;
        if (id !== this.game && this.openSheet === null) {
          this.switchTo(id);
        }
      });
    });
    this.undoBtn.addEventListener('click', () => this.undo());
    byId('new-btn').addEventListener('click', () => {
      if (!this.animating) {
        this.showSheet(this.newSheet);
      }
    });
    byId('settings-btn').addEventListener('click', () => {
      if (!this.animating) {
        this.refreshSettings();
        this.showSheet(this.settingsSheet);
      }
    });
  }

  private wireSheets(): void {
    for (const sheet of [this.newSheet, this.settingsSheet]) {
      // Tapping outside the panel means "keep playing".
      sheet.addEventListener('click', (e) => {
        if (e.target === sheet && this.sheetReady()) {
          this.hideSheet();
        }
      });
    }
    this.newSheet.addEventListener('click', (e) => {
      const action = (e.target as Element).closest<HTMLElement>('[data-action]')?.dataset.action;
      if (!action || !this.sheetReady()) {
        return;
      }
      this.hideSheet();
      if (action === 'new') {
        this.newGame();
      }
    });
    // The Android Back button closes an open sheet instead of leaving the app.
    window.addEventListener('popstate', () => {
      if (this.openSheet) {
        this.openSheet.hidden = true;
        this.openSheet = null;
      }
    });
  }

  private sheetReady(): boolean {
    return performance.now() - this.sheetOpenedAt > SHEET_GUARD_MS;
  }

  private showSheet(sheet: HTMLElement): void {
    if (this.openSheet) {
      return;
    }
    sheet.hidden = false;
    this.openSheet = sheet;
    this.sheetOpenedAt = performance.now();
    history.pushState({ sheet: sheet.id }, '');
  }

  private hideSheet(): void {
    if (!this.openSheet) {
      return;
    }
    this.openSheet.hidden = true;
    this.openSheet = null;
    if (history.state && history.state.sheet) {
      history.back();
    }
  }

  private wireSettings(): void {
    const sheet = this.settingsSheet;
    const input = byId<HTMLInputElement>('photo-input');

    sheet.addEventListener('click', (e) => {
      const target = e.target as Element;
      if (!this.sheetReady()) {
        return;
      }
      const action = target.closest<HTMLElement>('[data-action]')?.dataset.action;
      if (action === 'close') {
        this.hideSheet();
        return;
      }
      if (action === 'photo') {
        input.click();
        return;
      }
      const backChoice = target.closest<HTMLElement>('[data-back]');
      if (backChoice) {
        const back = backChoice.dataset.back as BackId;
        if (back === 'photo' && !this.photo) {
          input.click();
          return;
        }
        this.settings.back = back;
        saveSettings(this.settings);
        this.applyBack();
        this.refreshSettings();
        return;
      }
      const choice = target.closest<HTMLElement>('[data-value]');
      const group = choice?.closest<HTMLElement>('[data-setting]');
      if (choice && group) {
        const value = Number(choice.dataset.value);
        const key = group.dataset.setting as 'klondikeDraw' | 'spiderSuits' | 'spiderColumns';
        (this.settings as unknown as Record<string, number>)[key] = value;
        saveSettings(this.settings);
        this.refreshSettings();
      }
    });

    input.addEventListener('change', async () => {
      const file = input.files?.[0];
      input.value = '';
      if (!file) {
        return;
      }
      const note = byId('photo-note');
      try {
        const dataUrl = await photoToBack(file);
        if (!savePhoto(dataUrl)) {
          throw new Error('too big');
        }
        this.photo = dataUrl;
        this.settings.back = 'photo';
        saveSettings(this.settings);
        this.applyBack();
        note.hidden = true;
      } catch {
        note.textContent = 'Sorry, that photo could not be used. Please try another one.';
        note.hidden = false;
      }
      this.refreshSettings();
    });
  }

  private refreshSettings(): void {
    const backs = byId('back-choices');
    const tiles = BACK_DESIGNS.map((design) => ({ id: design.id as BackId, name: design.name, url: svgUrl(design.svg) }));
    let photoUrl = '';
    if (this.photo) {
      photoUrl = this.photo;
    }
    tiles.push({ id: 'photo', name: 'Your photo', url: photoUrl });
    backs.innerHTML = tiles
      .map((tile) => {
        const selected = tile.id === this.settings.back;
        let picture = '<span class="no-photo" aria-hidden="true">+</span>';
        if (tile.url) {
          picture = `<img src="${tile.url}" alt="" draggable="false" />`;
        }
        return `<button type="button" class="back-choice${selected ? ' selected' : ''}" data-back="${tile.id}" aria-pressed="${selected}">
          <span class="back-frame">${picture}</span><span class="back-name">${tile.name}</span></button>`;
      })
      .join('');

    let photoLabel = 'Choose a photo…';
    if (this.photo) {
      photoLabel = 'Choose a different photo…';
    }
    byId('settings-sheet').querySelector('.photo-btn')!.textContent = photoLabel;

    this.settingsSheet.querySelectorAll<HTMLElement>('[data-setting]').forEach((group) => {
      const key = group.dataset.setting as 'klondikeDraw' | 'spiderSuits' | 'spiderColumns';
      const value = String(this.settings[key]);
      group.querySelectorAll<HTMLElement>('[data-value]').forEach((button) => {
        const on = button.dataset.value === value;
        button.classList.toggle('selected', on);
        button.setAttribute('aria-pressed', String(on));
      });
    });
  }

  private applyBack(): void {
    let back = this.settings.back;
    if (back === 'photo' && !this.photo) {
      back = 'barn';
    }
    this.board.setBackImage(backUrl(back, this.photo));
  }

  private wireWin(): void {
    this.winEl.addEventListener('click', () => {
      if (performance.now() - this.winShownAt > WIN_GUARD_MS) {
        this.newGame();
      }
    });
  }

  private showWin(): void {
    if (!this.winEl.hidden) {
      return;
    }
    window.setTimeout(() => {
      if (rulesFor(this.current.state).isWon(this.current.state)) {
        this.winEl.hidden = false;
        this.winShownAt = performance.now();
      }
    }, 500);
  }

  private hideWin(): void {
    this.winEl.hidden = true;
  }
}
