// The game controller: holds every game, applies moves, keeps undo history and saves after every
// change. Every action here is either undoable or explicitly confirmed (New game).

import { randomSeed, type PileRef, type PlayOptions } from '../core/cards';
import { newFreeCell } from '../core/freecell';
import { GAME_IDS, rulesFor, type GameId, type GameState, type Rules } from '../core/game';
import { newGolf } from '../core/golf';
import { newKlondike } from '../core/klondike';
import { newMahjong } from '../core/mahjong';
import { newPyramid } from '../core/pyramid';
import { newSpider } from '../core/spider';
import { newTriPeaks } from '../core/tripeaks';
import { newYukon } from '../core/yukon';
import { BACK_DESIGNS, backUrl, photoToBack, svgUrl, type BackId } from './backs';
import { Board, MOVE_MS, type ShowOptions } from './board';
import { LANGUAGES, setLanguage, t, translatePage, type Language } from './i18n';
import { rulesText } from './rules';
import { loadGame, loadPhoto, loadSettings, saveGame, savePhoto, saveSettings, type SavedGame, type Settings } from './storage';
import { WIN_SCENE } from './win';

/** A second tap on a card this soon after a tap-move is treated as part of a double tap and ignored. */
const DOUBLE_TAP_GUARD_MS = 320;
const STOCK_TAP_GUARD_MS = 150;
/** Buttons on a sheet ignore touches this soon after it opens, so a double tap can't press them. */
const SHEET_GUARD_MS = 450;
/** The win screen ignores taps for this long, so taps meant for the last cards don't deal a new game. */
const WIN_GUARD_MS = 1500;
/** Default pace of automatic steps (Klondike, FreeCell and Yukon finishing by themselves). */
const SETTLE_PACE = { first: MOVE_MS, between: 110 };

function byId<T extends HTMLElement>(id: string): T {
  return document.getElementById(id) as T;
}

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

/** A card picked up in Pyramid, waiting for its partner. */
interface Selection {
  ref: PileRef;
  index: number;
  id: number;
}

export class App {
  private settings: Settings = loadSettings();
  private photo: string | null = loadPhoto();
  private readonly games = new Map<GameId, SavedGame>();
  private game: GameId = this.settings.lastGame;
  private readonly board: Board;
  private animating = false;
  private lastTapMoveAt = 0;
  private selected: Selection | null = null;
  private openSheet: HTMLElement | null = null;
  private sheetOpenedAt = 0;
  private winShownAt = 0;

  private readonly undoBtn = byId<HTMLButtonElement>('undo-btn');
  private readonly gamesSheet = byId<HTMLElement>('games-sheet');
  private readonly rulesSheet = byId<HTMLElement>('rules-sheet');
  private readonly newSheet = byId<HTMLElement>('new-sheet');
  private readonly settingsSheet = byId<HTMLElement>('settings-sheet');
  private readonly winEl = byId<HTMLElement>('win');
  private readonly stuckEl = byId<HTMLElement>('stuck');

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
    this.applyLanguage();
    this.board.playOptions = this.playOptions();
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
    return this.games.get(this.game) as SavedGame;
  }

  private playOptions(): PlayOptions {
    return { anyCardToEmpty: this.settings.anyCardToEmpty };
  }

  private rules(state: GameState): Rules<GameState> {
    return rulesFor(state, this.playOptions());
  }

  private freshState(id: GameId): GameState {
    const seed = randomSeed();
    switch (id) {
      case 'klondike':
        return newKlondike(seed, this.settings.klondikeDraw);
      case 'spider':
        return newSpider(seed, this.settings.spiderSuits, this.settings.spiderColumns);
      case 'freecell':
        return newFreeCell(seed);
      case 'pyramid':
        return newPyramid(seed);
      case 'tripeaks':
        return newTriPeaks(seed);
      case 'golf':
        return newGolf(seed);
      case 'yukon':
        return newYukon(seed);
      case 'mahjong':
        return newMahjong(seed);
    }
  }

  private switchTo(id: GameId): void {
    if (this.animating) {
      return;
    }
    if (this.games.has(this.game)) {
      this.save();
    }
    this.game = id;
    this.settings.lastGame = id;
    saveSettings(this.settings);
    this.select(null);

    let saved = this.games.get(id) ?? loadGame(id);
    let fresh = false;
    if (!saved) {
      saved = { state: this.freshState(id), history: [] };
      fresh = true;
    }
    this.games.set(id, saved);

    this.showGameName();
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
    this.select(null);
    this.hideWin();
    this.board.show(game.state, { deal: true });
    this.save();
    this.updateUndo();
    this.updateStuck();
  }

  /** Applies a move the player made, then any automatic steps that follow from it. */
  private commit(next: GameState, options: ShowOptions = {}): void {
    const game = this.current;
    game.history.push(game.state);
    game.state = next;
    this.select(null);
    this.board.show(next, options);
    this.save();
    this.updateUndo();
    void this.settle();
  }

  /**
   * Runs the automatic steps one at a time so each can be seen: removing a finished Spider run,
   * or sending every card up at the end of Klondike, FreeCell or Yukon. Touches are ignored until it's done.
   */
  private async settle(): Promise<void> {
    const game = this.current;
    const rules = this.rules(game.state);
    let next = rules.settle(game.state);
    if (next) {
      this.animating = true;
      const pace = rules.settlePace ?? SETTLE_PACE;
      // Let the last move land before the automatic steps start.
      await wait(pace.first);
      while (next) {
        game.state = next;
        this.board.show(next);
        this.save();
        next = rules.settle(next);
        if (next) {
          await wait(pace.between);
        }
      }
      await wait(MOVE_MS + 100);
      this.animating = false;
    }
    if (this.current !== game) {
      return;
    }
    if (rules.isWon(game.state)) {
      this.showWin();
    }
    this.updateStuck();
  }

  /** Mahjong: offers a shuffle when no two free tiles match. */
  private updateStuck(): void {
    const state = this.current.state;
    const stuck = this.rules(state).stuck?.(state) ?? false;
    this.stuckEl.hidden = !stuck;
  }

  private shuffle(): void {
    const state = this.current.state;
    const rules = this.rules(state);
    if (this.animating || !rules.shuffle) {
      return;
    }
    this.commit(rules.shuffle(state, randomSeed()));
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
    this.select(null);
    this.hideWin();
    this.board.show(previous);
    this.save();
    this.updateUndo();
    this.updateStuck();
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
    const rules = this.rules(state);
    const next = rules.tap(state, ref, index);
    if (next) {
      this.lastTapMoveAt = now;
      let stagger: number | undefined;
      if (ref.kind === 'stock') {
        stagger = 45;
      }
      this.commit(next, { stagger });
      return true;
    }
    if (rules.selectToPair) {
      return this.pickOrPair(rules, state, ref, index, now);
    }
    return false;
  }

  /**
   * Pyramid and Mahjong: the first tap picks a card or tile up (it lifts and glows); tapping its
   * partner (adding up to 13, or the same picture) removes both. Tapping the same one again puts
   * it down; tapping another picks that one up instead.
   */
  private pickOrPair(rules: Rules<GameState>, state: GameState, ref: PileRef, index: number, now: number): boolean {
    let at = index;
    if (ref.kind === 'waste') {
      at = rules.pileOf(state, ref).length - 1;
    }
    if (!rules.canPickUp(state, ref, at)) {
      return false;
    }
    const card = rules.pileOf(state, ref)[at];
    const held = this.selected;
    if (held && held.id === card.id) {
      this.select(null);
      return true;
    }
    if (held) {
      const paired = rules.move(state, held.ref, held.index, ref);
      if (paired) {
        this.lastTapMoveAt = now;
        this.commit(paired);
        return true;
      }
    }
    this.select({ ref, index: at, id: card.id });
    return true;
  }

  private select(selection: Selection | null): void {
    this.selected = selection;
    this.board.setSelected(selection?.id ?? null);
  }

  private onTapSlot(ref: PileRef): void {
    if (ref.kind === 'stock') {
      this.onTap(ref, 0);
    }
  }

  private onDrop(from: PileRef, index: number, targets: PileRef[]): boolean {
    const state = this.current.state;
    const rules = this.rules(state);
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
    for (const [id, game] of this.games) {
      saveGame(id, game);
    }
  }

  // ---- Toolbar, sheets and the win screen ---------------------------------------------------

  private showGameName(): void {
    byId('game-name').textContent = t().games[this.game].name;
  }

  private wireToolbar(): void {
    byId('game-btn').addEventListener('click', () => {
      if (!this.animating) {
        this.refreshGames();
        this.showSheet(this.gamesSheet);
      }
    });
    byId('rules-btn').addEventListener('click', () => {
      if (!this.animating) {
        this.showRules();
      }
    });
    this.undoBtn.addEventListener('click', () => this.undo());
    byId('shuffle-btn').addEventListener('click', () => this.shuffle());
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

  private refreshGames(): void {
    const words = t();
    byId('game-list').innerHTML = GAME_IDS.map((id) => {
      const current = id === this.game;
      const info = words.games[id];
      return `<button type="button" class="game-choice${current ? ' selected' : ''}" data-game="${id}" aria-pressed="${current}">
        <span class="game-choice-name">${info.name}</span><span class="game-choice-about">${info.about}</span></button>`;
    }).join('');
  }

  /** Fills the rules sheet with the current game's rules, in the current language, and opens it. */
  private showRules(): void {
    const words = t();
    byId('rules-title').textContent = words.howToPlay(words.games[this.game].name);
    const list = byId('rules-list');
    list.replaceChildren(
      ...rulesText(this.game).map((line) => {
        const item = document.createElement('li');
        item.textContent = line;
        return item;
      }),
    );
    this.showSheet(this.rulesSheet);
    this.rulesSheet.querySelector('.panel')?.scrollTo(0, 0);
  }

  private wireSheets(): void {
    for (const sheet of [this.gamesSheet, this.rulesSheet, this.newSheet, this.settingsSheet]) {
      // Tapping outside the panel means "keep playing".
      sheet.addEventListener('click', (e) => {
        if (e.target === sheet && this.sheetReady()) {
          this.hideSheet();
        }
      });
    }
    this.gamesSheet.addEventListener('click', (e) => {
      const choice = (e.target as Element).closest<HTMLElement>('[data-game]');
      if (!choice || !this.sheetReady()) {
        return;
      }
      this.hideSheet();
      const id = choice.dataset.game as GameId;
      if (id !== this.game) {
        this.switchTo(id);
      }
    });
    this.rulesSheet.addEventListener('click', (e) => {
      const action = (e.target as Element).closest<HTMLElement>('[data-action]')?.dataset.action;
      if (action === 'close' && this.sheetReady()) {
        this.hideSheet();
      }
    });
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
        this.applyChoice(group.dataset.setting ?? '', choice.dataset.value ?? '');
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
        note.textContent = t().photoError;
        note.hidden = false;
      }
      this.refreshSettings();
    });
  }

  /** Stores one settings choice. Deal settings wait for the next new game; the rest apply now. */
  private applyChoice(key: string, value: string): void {
    switch (key) {
      case 'klondikeDraw':
        if (value === '1' || value === '3') {
          this.settings.klondikeDraw = Number(value) as 1 | 3;
        }
        break;
      case 'spiderSuits':
        if (value === '1' || value === '2' || value === '4') {
          this.settings.spiderSuits = Number(value) as 1 | 2 | 4;
        }
        break;
      case 'spiderColumns':
        if (value === '8' || value === '10') {
          this.settings.spiderColumns = Number(value) as 8 | 10;
        }
        break;
      case 'anyCardToEmpty':
        this.settings.anyCardToEmpty = value === '1';
        this.board.playOptions = this.playOptions();
        this.board.relayout();
        break;
      case 'language':
        if ((LANGUAGES as readonly string[]).includes(value)) {
          this.settings.language = value as Language;
          this.applyLanguage();
        }
        break;
    }
  }

  private applyLanguage(): void {
    setLanguage(this.settings.language);
    translatePage();
    if (this.games.has(this.game)) {
      this.showGameName();
      this.board.relayout();
    }
  }

  private settingValue(key: string): string {
    switch (key) {
      case 'klondikeDraw':
        return String(this.settings.klondikeDraw);
      case 'spiderSuits':
        return String(this.settings.spiderSuits);
      case 'spiderColumns':
        return String(this.settings.spiderColumns);
      case 'anyCardToEmpty':
        if (this.settings.anyCardToEmpty) {
          return '1';
        }
        return '0';
      case 'language':
        return this.settings.language;
      default:
        return '';
    }
  }

  private refreshSettings(): void {
    const words = t();
    const backs = byId('back-choices');
    const tiles = BACK_DESIGNS.map((design) => ({ id: design.id as BackId, url: svgUrl(design.svg) }));
    let photoUrl = '';
    if (this.photo) {
      photoUrl = this.photo;
    }
    tiles.push({ id: 'photo', url: photoUrl });
    backs.innerHTML = tiles
      .map((tile) => {
        const selected = tile.id === this.settings.back;
        let picture = '<span class="no-photo" aria-hidden="true">+</span>';
        if (tile.url) {
          picture = `<img src="${tile.url}" alt="" draggable="false" />`;
        }
        return `<button type="button" class="back-choice${selected ? ' selected' : ''}" data-back="${tile.id}" aria-pressed="${selected}">
          <span class="back-frame">${picture}</span><span class="back-name">${words.backs[tile.id]}</span></button>`;
      })
      .join('');

    let photoLabel = words.choosePhoto;
    if (this.photo) {
      photoLabel = words.chooseOtherPhoto;
    }
    this.settingsSheet.querySelector('.photo-btn')!.textContent = photoLabel;

    // Only the options for the game on the table, plus the ones every game shares.
    this.settingsSheet.querySelectorAll<HTMLElement>('section[data-for]').forEach((section) => {
      const forGames = (section.dataset.for ?? '').split(' ');
      section.hidden = !forGames.includes(this.game);
    });

    this.settingsSheet.querySelectorAll<HTMLElement>('[data-setting]').forEach((group) => {
      const value = this.settingValue(group.dataset.setting ?? '');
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
      if (this.rules(this.current.state).isWon(this.current.state)) {
        this.winEl.hidden = false;
        this.winShownAt = performance.now();
      }
    }, 500);
  }

  private hideWin(): void {
    this.winEl.hidden = true;
  }
}
