// The game controller: holds every game, applies moves, keeps undo history and saves after every
// change. Every action here is either undoable or explicitly confirmed (New game).

import { randomSeed, type PileRef, type PlayOptions } from '../core/cards';
import { newFreeCell } from '../core/freecell';
import { GAME_GROUPS, GAME_IDS, groupOf, rulesFor, type GameGroup, type GameId, type GameState, type Rules } from '../core/game';
import { newGolf } from '../core/golf';
import { newKlondike } from '../core/klondike';
import { newMahjong } from '../core/mahjong';
import { newMaze } from '../core/maze';
import { newPyramid } from '../core/pyramid';
import { newSpider } from '../core/spider';
import { newTriPeaks } from '../core/tripeaks';
import { newYukon } from '../core/yukon';
import { BACK_DESIGNS, backUrl, photoToBack, svgUrl, type BackId } from './backs';
import { Board, MOVE_MS, type ShowOptions } from './board';
import { gameIcon, pickerTabIcon, type PickerTab } from './game-icons';
import { bestMahjongShape } from './layout';
import { PHOTO_SIZES, choosePhoto, jigsawPhoto, photoToJigsaw, setPictureChoice } from './jigsaw-picture';
import { OWN_GAMES, deadEndText, inLanguage, isAsChosen, isOwnGame, levelLabel, playedOn, type OwnGameId } from './own-games';
import { isUpright, type GameView } from './views';
import { LANGUAGES, currentLanguage, setLanguage, t, translatePage, wordsOf, type Language } from './i18n';
import { adopt, dayNumber, isRecent, played, type RecentGame } from './recent';
import { rulesText } from './rules';
import { sceneSvg } from './scene-art';
import { SHARE_ADDRESS, SHARE_URL, qrSvg } from './share';
import { playSound, setSoundOn, type SoundName } from './sound';
import {
  PICTURE_CHOICES,
  loadGame,
  loadPhoto,
  loadSettings,
  peekGame,
  saveGame,
  savePhoto,
  saveSettings,
  type PictureChoice,
  type SavedGame,
  type Settings,
} from './storage';
import { CAN_COUNT, countGame, endingOf, reportUrl, setUsageOn } from './usage';
import { WIN_SCENE } from './win';
import { JIGSAW_WORDS } from './words/jigsaw';

/** A second tap on a card this soon after a tap-move is treated as part of a double tap and ignored. */
const DOUBLE_TAP_GUARD_MS = 320;
const STOCK_TAP_GUARD_MS = 150;
/** Buttons on a sheet ignore touches this soon after it opens, so a double tap can't press them. */
const SHEET_GUARD_MS = 450;
/** The win screen ignores taps for this long, so taps meant for the last cards don't deal a new game. */
const WIN_GUARD_MS = 1500;
/** The win screen comes this long after the last move. The Jigsaw waits longer, so the finished picture can be seen. */
const WIN_WAIT_MS = 500;
const JIGSAW_WIN_WAIT_MS = 2600;
/** Default pace of automatic steps (Klondike, FreeCell and Yukon finishing by themselves). */
const SETTLE_PACE = { first: MOVE_MS, between: 110 };

/** The sound of an automatic step: the game's own choice for that step (none at all is allowed), or a card put down. */
function settleSoundOf(rules: Rules<GameState>, step: GameState): SoundName | null {
  const sound = rules.settleSound;
  if (typeof sound === 'function') {
    return sound(step);
  }
  return sound ?? 'place';
}
/** Below this width the game picker shows its list and a game's details one at a time. */
const NARROW_PICKER = '(max-width: 720px)';

/** The picker's tabs: the games played lately, then each kind of game. */
const PICKER_TABS: readonly PickerTab[] = ['recent', ...(Object.keys(GAME_GROUPS) as GameGroup[])];
/** The most games on the picker's Recent tab, counting older ones that were started and not finished. */
const RECENT_LISTED = 10;

/** The three tabs of the page that Settings opens. */
const TABS = ['settings', 'share', 'about'] as const;
type Tab = (typeof TABS)[number];

/** What an open sheet leaves in the browser's history, so Back closes it and a refresh opens it again. */
interface SheetEntry {
  sheet: string;
  /** The picker on a phone, showing a game's details in place of the list. */
  details?: boolean;
  /** The game chosen in the picker, and the tab its list is on. */
  game?: GameId;
  list?: PickerTab;
  /** The Settings page's tab, and whether it was opened over the picker rather than the table. */
  tab?: Tab;
  over?: boolean;
}

/** The sheet the browser's history says is open now, if any. */
function sheetEntry(): SheetEntry | null {
  const saved = history.state as Partial<SheetEntry> | null;
  if (!saved || typeof saved.sheet !== 'string') {
    return null;
  }
  return saved as SheetEntry;
}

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
  /** True from opening the device's photo chooser until a photo is in use, or none was chosen. */
  private choosingPhoto = false;
  private lastTapMoveAt = 0;
  private selected: Selection | null = null;
  private openSheet: HTMLElement | null = null;
  private sheetOpenedAt = 0;
  private winShownAt = 0;
  /** The game whose details the game picker is showing. */
  private pickerChoice: GameId = this.settings.lastGame;
  private pickerTab: PickerTab = 'recent';
  /** True while Settings, Share and About lie over the game picker, so closing them goes back to it. */
  private overPicker = false;

  private readonly undoBtn = byId<HTMLButtonElement>('undo-btn');
  private readonly gamesSheet = byId<HTMLElement>('games-sheet');
  private readonly rulesSheet = byId<HTMLElement>('rules-sheet');
  private readonly newSheet = byId<HTMLElement>('new-sheet');
  private readonly settingsSheet = byId<HTMLElement>('settings-sheet');
  private readonly winEl = byId<HTMLElement>('win');
  private readonly stuckEl = byId<HTMLElement>('stuck');
  private readonly lostEl = byId<HTMLElement>('lost');
  /** The games without cards draw themselves on the same table, in place of the cards. */
  private readonly views = new Map<OwnGameId, GameView<GameState>>();

  constructor() {
    const busy = () => this.animating || this.openSheet !== null || !this.winEl.hidden;
    this.board = new Board(byId('board'), {
      busy,
      tap: (ref, index) => this.onTap(ref, index),
      tapSlot: (ref) => this.onTapSlot(ref),
      drop: (from, index, targets) => this.onDrop(from, index, targets),
    });
    const host = {
      busy,
      play: <S extends GameState>(game: S['game'], action: (state: S) => S | null) => this.play(game, action),
      step: <S extends GameState>(game: S['game'], action: (state: S) => S | null, save: boolean) => this.step(game, action, save),
      newGame: () => this.newGame(),
      openSettings: () => this.openSettings(),
    };
    for (const id of Object.keys(OWN_GAMES) as OwnGameId[]) {
      const own = OWN_GAMES[id] as unknown as { view(table: HTMLElement, host: unknown): GameView<GameState> };
      this.views.set(id, own.view(byId('board'), host));
    }
  }

  start(): void {
    byId('win-scene').innerHTML = WIN_SCENE;
    setSoundOn(this.settings.sound);
    setPictureChoice(this.settings.jigsawPicture);
    this.applyLanguage();
    this.board.playOptions = this.playOptions();
    this.wireToolbar();
    this.wireSheets();
    this.wireSettings();
    this.wireWin();
    this.applyBack();
    this.switchTo(this.settings.lastGame);
    this.restoreSheet();

    const resize = new ResizeObserver(() => {
      this.reshapeUntouched();
      this.relayout();
    });
    resize.observe(byId('board'));
    // Save whenever the app is put away, as well as after every move.
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        this.saveAll();
      }
    });
    window.addEventListener('pagehide', () => this.saveAll());
    // Every game shakes a piece that can't move with the same animation, so one listener hears them all.
    document.addEventListener('animationstart', (e) => {
      if (e.animationName === 'shake') {
        playSound('nope');
      }
    });
  }

  /**
   * True when a reload for an update would lose nothing. An open sheet is no reason to wait: a refresh opens it
   * again (restoreSheet), and waiting for it meant that looking at the version on the About page kept the old one.
   * Choosing a photo is: the device's own chooser puts the app away, and a reload would lose the choice.
   */
  isIdle(): boolean {
    return !this.animating && !this.choosingPhoto;
  }

  /** Opens the device's photo chooser. */
  private openChooser(input: HTMLInputElement): void {
    this.choosingPhoto = true;
    input.click();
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
      case 'maze':
        return newMaze(seed);
      case 'yukon':
        return newYukon(seed);
      case 'mahjong': {
        // Tall stack on a screen held upright, wide one held sideways. It stays for the whole game.
        const table = byId('board');
        return newMahjong(seed, bestMahjongShape(table.clientWidth, table.clientHeight));
      }
      case 'mines':
      case 'paths':
      case 'pairs':
      case 'sudoku':
      case 'nonogram':
      case 'wordsearch':
      case 'peg':
      case 'tractor':
      case 'bales':
      case 'sheepdog':
      case 'fourrow':
      case 'reversi':
      case 'dots':
      case 'morris':
      case 'backgammon':
      case 'noughts':
      case 'dominoes':
      case 'veg':
      case 'corn':
      case 'jigsaw':
      case 'spot':
        return OWN_GAMES[id].fresh(seed, this.levelOf(id), isUpright(byId('board')));
    }
  }

  /** The level chosen in Settings for a game that has levels, or its first (easiest). */
  private levelOf(id: OwnGameId): string {
    const levels = OWN_GAMES[id].levels;
    const chosen = this.settings.levels[id];
    if (chosen && levels.includes(chosen)) {
      return chosen;
    }
    return levels[0];
  }

  /** Draws a game: cards on the card table, or a game that draws itself. */
  private draw(state: GameState, options: ShowOptions = {}): void {
    this.board.show(state, options);
    for (const [id, view] of this.views) {
      if (id === state.game) {
        view.show(state);
      } else {
        view.hide();
      }
    }
  }

  private relayout(): void {
    this.board.relayout();
    if (isOwnGame(this.game)) {
      this.views.get(this.game)?.relayout();
    }
  }

  /** A move from a game that draws itself. False when it did nothing (the view gives a shake). */
  private play<S extends GameState>(game: S['game'], action: (state: S) => S | null): boolean {
    const state = this.current.state;
    if (this.animating || state.game !== game) {
      return false;
    }
    const next = action(state as S);
    if (!next) {
      return false;
    }
    this.commit(next);
    return true;
  }

  /** A step from a game that draws itself that is not a move to undo (Hay Bales's falling shapes). */
  private step<S extends GameState>(game: S['game'], action: (state: S) => S | null, save: boolean): boolean {
    const saved = this.current;
    if (saved.state.game !== game) {
      return false;
    }
    const next = action(saved.state as S);
    if (!next) {
      return false;
    }
    const before = saved.state;
    saved.state = next;
    this.draw(next, { instant: true });
    if (!playedOn(before) && playedOn(next)) {
      countGame('start', next);
    }
    this.countEnding(before, next);
    if (save) {
      this.markPlayed();
      this.save();
    }
    // A game that runs on its own clock (Corn Maze) can be won on one of these steps.
    if (this.rules(next).isWon(next)) {
      this.showWin();
    }
    return true;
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
    if (!saved || this.outOfDate(id, saved)) {
      saved = { state: this.freshState(id), history: [] };
      fresh = true;
    }
    this.games.set(id, saved);

    this.showGameName();
    document.body.dataset.game = id;
    this.hideWin();

    if (fresh) {
      this.draw(saved.state, { deal: true });
      playSound('deal');
    } else {
      this.draw(saved.state, { instant: true });
    }
    this.save();
    this.updateUndo();
    void this.settle();
  }

  /** An untouched game at another level, in another language or with another picture than the one chosen since: it is dealt again. */
  private outOfDate(id: GameId, saved: SavedGame): boolean {
    if (!isOwnGame(id) || saved.history.length > 0 || playedOn(saved.state)) {
      return false;
    }
    if (!inLanguage(saved.state) || !isAsChosen(saved.state)) {
      return true;
    }
    const level = (saved.state as { level?: string }).level;
    return level !== undefined && level !== this.levelOf(id);
  }

  /** Back at the table after a change of level, language or picture: a game not yet touched is dealt again to match. */
  private renewUntouched(): void {
    if (!this.animating && this.outOfDate(this.game, this.current)) {
      this.newGame();
    }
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
    for (const view of this.views.values()) {
      view.reset();
    }
    this.draw(game.state, { deal: true });
    playSound('deal');
    this.save();
    this.updateUndo();
    this.updateStuck();
  }

  /** Applies a move the player made, then any automatic steps that follow from it. */
  private commit(next: GameState, options: ShowOptions = {}, sound: SoundName = 'place'): void {
    const game = this.current;
    if (game.history.length === 0) {
      countGame('start', game.state);
    }
    this.countEnding(game.state, next);
    game.history.push(game.state);
    game.state = next;
    this.select(null);
    this.draw(next, options);
    playSound(sound);
    this.markPlayed();
    this.save();
    this.updateUndo();
    void this.settle();
  }

  /** Counts a game's end on the step that makes it, not each time a finished game is looked at again. */
  private countEnding(before: GameState, after: GameState): void {
    const ending = endingOf(after, this.rules(after));
    if (ending && !endingOf(before, this.rules(before))) {
      countGame(`end-${ending}`, after);
    }
  }

  /** Notes that the game on the table was played today, for the picker's Recent tab. */
  private markPlayed(): void {
    this.remember(played(this.settings.recent, this.game, dayNumber(new Date())));
  }

  private remember(recent: readonly RecentGame[]): void {
    if (recent !== this.settings.recent) {
      this.settings.recent = recent;
      saveSettings(this.settings);
    }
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
        this.countEnding(game.state, next);
        game.state = next;
        this.draw(next);
        const sound = settleSoundOf(rules, next);
        if (sound) {
          playSound(sound);
        }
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

  /**
   * Mahjong, Mole Hunt and Tile Paths: when the screen is turned before the first move, the game switches to
   * the shape that suits it (tall held upright, wide held sideways). Once play has started it stays.
   */
  private reshapeUntouched(): void {
    const game = this.games.get(this.game);
    if (!game || game.history.length > 0 || this.animating) {
      return;
    }
    const table = byId('board');
    let next: GameState | null = null;
    if (game.state.game === 'mahjong') {
      const shape = bestMahjongShape(table.clientWidth, table.clientHeight);
      if (shape !== game.state.shape) {
        next = newMahjong(game.state.seed, shape);
      }
    } else if (isOwnGame(game.state.game)) {
      const own = OWN_GAMES[game.state.game] as { turned?(state: GameState, upright: boolean): GameState | null };
      next = own.turned?.(game.state, isUpright(table)) ?? null;
    }
    if (!next) {
      return;
    }
    game.state = next;
    this.select(null);
    this.draw(game.state, { instant: true });
    this.save();
  }

  /**
   * The banners along the bottom: Mahjong offers a shuffle when no two free tiles match, Mole
   * Hunt offers Undo after a mole is dug up, and a board game lost or drawn against the computer
   * offers Undo or a new game straight away (the game is over, so there is nothing to lose).
   */
  private updateStuck(): void {
    const state = this.current.state;
    const stuck = this.rules(state).stuck?.(state) ?? false;
    this.stuckEl.hidden = !stuck;
    const deadEnd = this.rules(state).deadEnd?.(state) ?? false;
    if (deadEnd) {
      byId('lost-text').textContent = deadEndText(state);
    }
    this.lostEl.hidden = !deadEnd;
    const boardGameOver = deadEnd && GAME_GROUPS.board.includes(state.game);
    // Veg Patch out of moves: Undo to try the last swap another way, or start again.
    byId('lost-new-btn').hidden = !(boardGameOver || (deadEnd && state.game === 'veg'));
    this.lostEl.classList.toggle('at-top', boardGameOver);
    if (boardGameOver) {
      this.lostEl.style.top = `${byId('board').getBoundingClientRect().top + 10}px`;
    } else {
      this.lostEl.style.top = '';
    }
  }

  private shuffle(): void {
    const state = this.current.state;
    const rules = this.rules(state);
    if (this.animating || !rules.shuffle) {
      return;
    }
    this.commit(rules.shuffle(state, randomSeed()), {}, 'deal');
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
    this.draw(previous);
    playSound('flip');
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
      let sound: SoundName = 'place';
      if (ref.kind === 'stock') {
        stagger = 45;
        sound = 'flip';
      }
      this.commit(next, { stagger }, sound);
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
        this.openPicker();
      }
    });
    byId('rules-btn').addEventListener('click', () => {
      if (!this.animating) {
        this.showRules();
      }
    });
    this.undoBtn.addEventListener('click', () => this.undo());
    byId('shuffle-btn').addEventListener('click', () => this.shuffle());
    byId('lost-undo-btn').addEventListener('click', () => this.undo());
    byId('lost-new-btn').addEventListener('click', () => this.newGame());
    byId('new-btn').addEventListener('click', () => {
      if (!this.animating) {
        this.showSheet(this.newSheet);
      }
    });
    byId('settings-btn').addEventListener('click', () => {
      if (!this.animating) {
        this.openSettings();
      }
    });
  }

  /**
   * Opens the game picker on the game being played (or, after a refresh, the one chosen), with the list showing:
   * the games played lately, or that game's own kind until there are a few of those.
   */
  private openPicker(choice: GameId = this.game, push = true, tab?: PickerTab): void {
    this.pickerChoice = choice;
    this.pickerTab = tab ?? this.firstPickerTab();
    this.gamesSheet.classList.remove('show-details');
    this.refreshGames();
    this.showSheet(this.gamesSheet, push);
    byId('game-list').querySelector('.chosen')?.scrollIntoView({ block: 'nearest' });
  }

  /**
   * Each sheet adds a history entry (so Back closes it), and a refresh keeps that entry. So open the
   * same sheet again, on the same game in the picker, rather than show the table under an entry that
   * the next Back would seem to ignore.
   */
  private restoreSheet(): void {
    const saved = sheetEntry();
    if (!saved) {
      return;
    }
    let choice = this.game;
    if (saved.game && GAME_IDS.includes(saved.game)) {
      choice = saved.game;
    }
    if (saved.sheet === this.gamesSheet.id) {
      let list: PickerTab | undefined;
      if (saved.list && PICKER_TABS.includes(saved.list)) {
        list = saved.list;
      }
      this.openPicker(choice, false, list);
      if (saved.details === true) {
        this.gamesSheet.classList.add('show-details');
      }
    } else if (saved.sheet === this.rulesSheet.id) {
      this.showRules(false);
    } else if (saved.sheet === this.settingsSheet.id) {
      this.pickerChoice = choice;
      this.overPicker = saved.over === true;
      let tab: Tab = 'settings';
      if (saved.tab && TABS.includes(saved.tab)) {
        tab = saved.tab;
      }
      this.openSettings(tab, false);
    } else if (saved.sheet === this.newSheet.id) {
      this.showSheet(this.newSheet, false);
    }
  }

  /** Opens the page with Settings, Share and About on one of its tabs, over the table or over the game picker. */
  private openSettings(tab: Tab = 'settings', push = true): void {
    if (push) {
      this.overPicker = this.openSheet === this.gamesSheet;
    }
    this.refreshSettings();
    this.showTab(tab);
    this.showSheet(this.settingsSheet, push, { tab, over: this.overPicker, game: this.pickerChoice });
  }

  private showTab(tab: Tab): void {
    for (const id of TABS) {
      byId(`tab-${id}`).setAttribute('aria-selected', String(id === tab));
      byId(`page-${id}`).hidden = id !== tab;
    }
    byId('app-body').scrollTo(0, 0);
  }

  /** The game whose options Settings shows: the one chosen in the picker if opened from there, else the one on the table. */
  private settingsGame(): GameId {
    if (this.overPicker) {
      return this.pickerChoice;
    }
    return this.game;
  }

  /** Hands the app's address to the device's own share menu (messages, email…). */
  private async sendLink(): Promise<void> {
    try {
      await navigator.share({ title: t().appTitle, url: SHARE_URL });
    } catch {
      // The menu was closed without choosing anything.
    }
  }

  /** Games that have been started and not finished. */
  private gamesInProgress(): Set<GameId> {
    const started = new Set<GameId>();
    for (const id of GAME_IDS) {
      const inMemory = this.games.get(id);
      let state: GameState | null = null;
      let moved = false;
      if (inMemory) {
        state = inMemory.state;
        moved = inMemory.history.length > 0 || playedOn(inMemory.state);
      } else {
        const peek = peekGame(id);
        if (peek) {
          state = peek.state;
          moved = peek.moved || playedOn(peek.state);
        }
      }
      if (state && moved && !this.rules(state).isWon(state)) {
        started.add(id);
      }
    }
    return started;
  }

  /** The game on the table, then the others played lately, the latest first. */
  private recentGames(started: ReadonlySet<GameId>): GameId[] {
    const day = dayNumber(new Date());
    this.remember(adopt(this.settings.recent, started, day));
    const lately = this.settings.recent.filter((game) => isRecent(game, day)).map((game) => game.id);
    return [...new Set([this.game, ...lately])].slice(0, RECENT_LISTED);
  }

  private firstPickerTab(): PickerTab {
    if (this.recentGames(this.gamesInProgress()).length > 1) {
      return 'recent';
    }
    return groupOf(this.game);
  }

  /** Fills the game picker: the tabs, the games on the open one, and the chosen game's details. */
  private refreshGames(): void {
    const words = t();
    const started = this.gamesInProgress();
    byId('games-tabs').innerHTML = PICKER_TABS.map(
      (tab) =>
        `<button type="button" role="tab" data-list="${tab}" aria-controls="game-list" aria-selected="${tab === this.pickerTab}">${pickerTabIcon(tab)}<span>${words.groups[tab]}</span></button>`,
    ).join('');
    this.refreshList(started);
    this.refreshDetails(started.has(this.pickerChoice));
  }

  /** The games on the open tab. */
  private refreshList(started: ReadonlySet<GameId>): void {
    const words = t();
    let ids: readonly GameId[];
    if (this.pickerTab === 'recent') {
      ids = this.recentGames(started);
    } else {
      ids = GAME_GROUPS[this.pickerTab];
    }
    const rows = ids.map((id) => {
      const chosen = id === this.pickerChoice;
      let mark = '';
      if (started.has(id)) {
        mark = `<span class="game-row-mark">${words.inProgress}</span>`;
      }
      return `<button type="button" class="game-row${chosen ? ' chosen' : ''}" data-game="${id}" aria-pressed="${chosen}">${gameIcon(id)}<span class="game-row-text"><span class="game-row-name">${words.games[id].name}</span>${mark}</span></button>`;
    });
    const list = byId('game-list');
    list.innerHTML = `<div class="game-rows">${rows.join('')}</div>`;
    list.setAttribute('aria-label', words.groups[this.pickerTab]);
  }

  /** A tap on one of the picker's tabs. The game chosen stays chosen, and its details stay beside the list. */
  private choosePickerTab(tab: PickerTab): void {
    this.pickerTab = tab;
    for (const button of byId('games-tabs').querySelectorAll<HTMLElement>('[data-list]')) {
      button.setAttribute('aria-selected', String(button.dataset.list === tab));
    }
    this.refreshList(this.gamesInProgress());
    byId('game-list').scrollTo(0, 0);
    // So that a refresh, or closing Settings, comes back to this tab.
    history.replaceState({ ...history.state, list: tab }, '');
  }

  /** The chosen game's picture, Play button, levels and rules. */
  private refreshDetails(started: boolean): void {
    const words = t();
    const id = this.pickerChoice;
    const info = words.games[id];
    let play = words.play;
    if (started) {
      play = words.continueGame;
    }
    let levels = '';
    if (isOwnGame(id) && OWN_GAMES[id].levels.length > 1) {
      const chosen = this.levelOf(id);
      const buttons = OWN_GAMES[id].levels
        .map((level) => `<button type="button" data-level="${level}" aria-pressed="${level === chosen}">${levelLabel(id, level)}</button>`)
        .join('');
      levels = `<h4>${words.level}</h4><div class="choice">${buttons}</div><p class="note">${words.nextGameNote}</p>`;
    }
    const rules = rulesText(id)
      .map((line) => `<li>${line}</li>`)
      .join('');
    const details = byId('game-details');
    details.innerHTML = `<div class="details-head">${gameIcon(id)}<div><h3>${info.name}</h3><p>${info.about}</p></div></div>
      <button type="button" class="big primary details-play" data-action="play">${play}</button>
      ${levels}
      <h4>${words.howToPlay(info.name)}</h4><ul class="rules-list">${rules}</ul>`;
    details.scrollTo(0, 0);
  }

  /** A tap on a game in the picker's list: shows its details (on a phone, in place of the list). */
  private choosePickerGame(id: GameId): void {
    this.pickerChoice = id;
    for (const row of byId('game-list').querySelectorAll<HTMLElement>('[data-game]')) {
      const chosen = row.dataset.game === id;
      row.classList.toggle('chosen', chosen);
      row.setAttribute('aria-pressed', String(chosen));
    }
    this.refreshDetails(this.gamesInProgress().has(id));
    if (window.matchMedia(NARROW_PICKER).matches && !this.gamesSheet.classList.contains('show-details')) {
      this.gamesSheet.classList.add('show-details');
      // So that the Android Back button goes back to the list rather than closing the picker.
      history.pushState({ sheet: this.gamesSheet.id, details: true, game: id, list: this.pickerTab }, '');
    } else if (history.state?.sheet === this.gamesSheet.id) {
      // So that a refresh opens the picker on this game again.
      history.replaceState({ ...history.state, game: id }, '');
    }
  }

  /** Play (or Continue) in the picker: closes it and puts the chosen game on the table. */
  private playPickerGame(): void {
    const id = this.pickerChoice;
    this.hideSheet();
    if (id !== this.game) {
      this.switchTo(id);
    }
  }

  /** Fills the rules sheet with the current game's rules, in the current language, and opens it. */
  private showRules(push = true): void {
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
    this.showSheet(this.rulesSheet, push);
    this.rulesSheet.querySelector('.panel')?.scrollTo(0, 0);
  }

  private wireSheets(): void {
    for (const sheet of [this.rulesSheet, this.newSheet]) {
      // Tapping outside the panel means "keep playing".
      sheet.addEventListener('click', (e) => {
        if (e.target === sheet && this.sheetReady()) {
          this.hideSheet();
        }
      });
    }
    this.gamesSheet.addEventListener('click', (e) => {
      if (!this.sheetReady()) {
        return;
      }
      const target = e.target as Element;
      // Only the list's rows: <body> carries data-game too, for the game on the table.
      const choice = target.closest<HTMLElement>('.game-row[data-game]');
      if (choice) {
        this.choosePickerGame(choice.dataset.game as GameId);
        return;
      }
      const level = target.closest<HTMLElement>('[data-level]')?.dataset.level;
      if (level && isOwnGame(this.pickerChoice)) {
        this.settings.levels = { ...this.settings.levels, [this.pickerChoice]: level };
        saveSettings(this.settings);
        this.refreshDetails(this.gamesInProgress().has(this.pickerChoice));
        return;
      }
      const list = target.closest<HTMLElement>('[data-list]')?.dataset.list;
      if (list) {
        this.choosePickerTab(list as PickerTab);
        return;
      }
      const tab = target.closest<HTMLElement>('[data-open-tab]')?.dataset.openTab;
      if (tab) {
        this.openSettings(tab as Tab);
        return;
      }
      const action = target.closest<HTMLElement>('[data-action]')?.dataset.action;
      if (action === 'play') {
        this.playPickerGame();
      } else if (action === 'close') {
        this.hideSheet();
      } else if (action === 'list') {
        this.showPickerList();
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
      const entry = sheetEntry();
      // In the picker on a phone, Back goes from a game's details to the list first.
      if (this.openSheet === this.gamesSheet && entry?.sheet === this.gamesSheet.id) {
        this.gamesSheet.classList.toggle('show-details', entry.details === true);
        return;
      }
      if (this.openSheet) {
        this.openSheet.hidden = true;
        this.openSheet = null;
      }
      // From Settings, Back may lead to the picker it was opened over.
      this.restoreSheet();
      if (!this.openSheet) {
        this.renewUntouched();
      }
    });
  }

  /** The picker's "All games" button, on a phone: back from a game's details to the list. */
  private showPickerList(): void {
    if (history.state?.details) {
      // The popstate handler above takes the details away.
      history.back();
    } else {
      this.gamesSheet.classList.remove('show-details');
    }
  }

  private sheetReady(): boolean {
    return performance.now() - this.sheetOpenedAt > SHEET_GUARD_MS;
  }

  /**
   * Opens a sheet, adding a history entry for Back to close it (unless a refresh kept the entry). One at a
   * time, except that Settings can take the game picker's place until it closes.
   */
  private showSheet(sheet: HTMLElement, push = true, details: Partial<SheetEntry> = {}): void {
    if (this.openSheet) {
      if (this.openSheet !== this.gamesSheet || sheet !== this.settingsSheet) {
        return;
      }
      this.openSheet.hidden = true;
    }
    sheet.hidden = false;
    this.openSheet = sheet;
    this.sheetOpenedAt = performance.now();
    if (push) {
      history.pushState({ ...details, sheet: sheet.id }, '');
    }
  }

  private hideSheet(): void {
    if (!this.openSheet) {
      return;
    }
    // For a browser too old to say that the photo chooser was closed without a choice.
    this.choosingPhoto = false;
    if (this.openSheet === this.settingsSheet && sheetEntry()?.over) {
      // The popstate handler above brings the picker back. A second tap meanwhile must not close that too.
      this.sheetOpenedAt = performance.now();
      history.back();
      return;
    }
    this.openSheet.hidden = true;
    this.openSheet = null;
    this.gamesSheet.classList.remove('show-details');
    if (history.state?.details) {
      history.go(-2);
    } else if (history.state?.sheet) {
      history.back();
    }
  }

  private wireSettings(): void {
    const sheet = this.settingsSheet;
    const input = byId<HTMLInputElement>('photo-input');
    const jigsawInput = byId<HTMLInputElement>('jigsaw-photo-input');
    byId('share-code').innerHTML = qrSvg();
    byId('share-address').textContent = SHARE_ADDRESS;
    // Only where the device has a share menu.
    byId('share-send').hidden = !('share' in navigator);
    byId<HTMLAnchorElement>('report-link').href = reportUrl();
    byId('counting-section').hidden = !CAN_COUNT;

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
        this.openChooser(input);
        return;
      }
      if (action === 'jigsaw-photo') {
        this.openChooser(jigsawInput);
        return;
      }
      if (action === 'send') {
        void this.sendLink();
        return;
      }
      const tab = target.closest<HTMLElement>('[data-tab]')?.dataset.tab;
      if (tab) {
        this.showTab(tab as Tab);
        // So that a refresh opens the same tab. Back still closes the page, whichever tabs were looked at.
        history.replaceState({ ...history.state, tab }, '');
        return;
      }
      const backChoice = target.closest<HTMLElement>('[data-back]');
      if (backChoice) {
        const back = backChoice.dataset.back as BackId;
        if (back === 'photo' && !this.photo) {
          this.openChooser(input);
          return;
        }
        this.settings.back = back;
        saveSettings(this.settings);
        this.applyBack();
        this.refreshSettings();
        return;
      }
      const picture = target.closest<HTMLElement>('[data-picture]')?.dataset.picture;
      if (picture) {
        if (picture === 'photo' && !jigsawPhoto('chosen')) {
          this.openChooser(jigsawInput);
          return;
        }
        this.choosePicture(picture as PictureChoice);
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

    for (const chooser of [input, jigsawInput]) {
      chooser.addEventListener('cancel', () => {
        this.choosingPhoto = false;
      });
    }

    jigsawInput.addEventListener('change', async () => {
      const file = jigsawInput.files?.[0];
      jigsawInput.value = '';
      if (file) {
        await this.useJigsawPhoto(file);
      }
      this.choosingPhoto = false;
    });

    input.addEventListener('change', async () => {
      const file = input.files?.[0];
      input.value = '';
      if (!file) {
        this.choosingPhoto = false;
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
      this.choosingPhoto = false;
      this.refreshSettings();
    });
  }

  /** Stores one settings choice. Deal settings wait for the next new game; the rest apply now. */
  private applyChoice(key: string, value: string): void {
    const game = this.settingsGame();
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
      case 'level':
        if (isOwnGame(game) && OWN_GAMES[game].levels.includes(value)) {
          this.settings.levels = { ...this.settings.levels, [game]: value };
        }
        break;
      case 'sound':
        this.settings.sound = value === '1';
        setSoundOn(this.settings.sound);
        // Switching sounds on plays one, so it's clear what they sound like.
        playSound('place');
        break;
      case 'usage':
        this.settings.usage = value === '1';
        setUsageOn(this.settings.usage);
        break;
      case 'anyCardToEmpty':
        this.settings.anyCardToEmpty = value === '1';
        this.board.playOptions = this.playOptions();
        this.relayout();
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
      this.relayout();
    }
  }

  private settingValue(key: string): string {
    const game = this.settingsGame();
    switch (key) {
      case 'klondikeDraw':
        return String(this.settings.klondikeDraw);
      case 'spiderSuits':
        return String(this.settings.spiderSuits);
      case 'spiderColumns':
        return String(this.settings.spiderColumns);
      case 'level':
        if (isOwnGame(game)) {
          return this.levelOf(game);
        }
        return '';
      case 'anyCardToEmpty':
        if (this.settings.anyCardToEmpty) {
          return '1';
        }
        return '0';
      case 'sound':
        if (this.settings.sound) {
          return '1';
        }
        return '0';
      case 'usage':
        if (this.settings.usage) {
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
    byId('photo-btn').textContent = photoLabel;
    this.refreshPictures();

    // About says what is true now: with counting off, nothing leaves the tablet.
    const counting = CAN_COUNT && this.settings.usage;
    byId('about-counting').hidden = !counting;
    byId('about-private').hidden = counting;

    // One game's own options, under its name. The card is left out for a game that has none.
    const id = this.settingsGame();
    let hasOptions = false;
    this.settingsSheet.querySelectorAll<HTMLElement>('section[data-for]').forEach((section) => {
      const shown = (section.dataset.for ?? '').split(' ').includes(id);
      section.hidden = !shown;
      hasOptions ||= shown;
    });
    // Levels, for a game that has more than one.
    const levelSection = byId('level-section');
    levelSection.hidden = true;
    if (isOwnGame(id) && OWN_GAMES[id].levels.length >= 2) {
      levelSection.hidden = false;
      hasOptions = true;
      byId('level-choices').innerHTML = OWN_GAMES[id].levels
        .map((level) => `<button type="button" data-value="${level}">${levelLabel(id, level)}</button>`)
        .join('');
    }
    byId('game-settings').hidden = !hasOptions;
    byId('game-settings-head').innerHTML = `${gameIcon(id)}<h3>${words.games[id].name}</h3>`;

    // A word search that has been started keeps its words when the language changes (an untouched one is dealt again).
    const table = this.current;
    byId('language-note').hidden = inLanguage(table.state) || table.history.length === 0;

    this.settingsSheet.querySelectorAll<HTMLElement>('[data-setting]').forEach((group) => {
      const value = this.settingValue(group.dataset.setting ?? '');
      group.querySelectorAll<HTMLElement>('[data-value]').forEach((button) => {
        const on = button.dataset.value === value;
        button.classList.toggle('selected', on);
        button.setAttribute('aria-pressed', String(on));
      });
    });

    // On the About page, so you can tell whether a device has the latest version.
    const built = new Date(`${__BUILD_DATE__}T12:00:00Z`).toLocaleDateString(currentLanguage(), {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
    byId('version').textContent = `${words.version} ${__APP_VERSION__} · ${built}`;
  }

  /** The pictures a jigsaw can be made from, in Settings. */
  private refreshPictures(): void {
    const words = wordsOf(JIGSAW_WORDS);
    const photo = jigsawPhoto('chosen');
    byId('jigsaw-pictures-title').textContent = words.picture;
    byId('jigsaw-photo-stays').textContent = words.photoStays;
    if (this.settingsGame() !== 'jigsaw') {
      // Six farm scenes are a lot to draw for a page about another game.
      byId('jigsaw-pictures').replaceChildren();
      return;
    }
    byId('jigsaw-pictures').innerHTML = PICTURE_CHOICES.map((id) => {
      const selected = id === this.settings.jigsawPicture;
      let inside = '<span class="no-photo" aria-hidden="true">?</span>';
      if (id === 'photo') {
        inside = '<span class="no-photo" aria-hidden="true">+</span>';
        if (photo) {
          inside = `<img src="${photo.url}" alt="" draggable="false" />`;
        }
      } else if (id !== 'any') {
        inside = `<img src="${svgUrl(sceneSvg(id))}" alt="" draggable="false" />`;
      }
      return `<button type="button" class="back-choice${selected ? ' selected' : ''}" data-picture="${id}" aria-pressed="${selected}">
          <span class="picture-frame">${inside}</span><span class="back-name">${words.pictures[id]}</span></button>`;
    }).join('');
    let label = t().choosePhoto;
    if (photo) {
      label = t().chooseOtherPhoto;
    }
    byId('jigsaw-photo-btn').textContent = label;
  }

  private choosePicture(picture: PictureChoice): void {
    this.settings.jigsawPicture = picture;
    setPictureChoice(picture);
    saveSettings(this.settings);
    this.refreshPictures();
  }

  /** Keeps a photo for the Jigsaw: smaller if the tablet is short of room, and says so if it can't be used at all. */
  private async useJigsawPhoto(file: File): Promise<void> {
    const note = byId('jigsaw-photo-note');
    note.hidden = true;
    try {
      for (const size of PHOTO_SIZES) {
        if (choosePhoto(await photoToJigsaw(file, size))) {
          this.choosePicture('photo');
          return;
        }
      }
    } catch {
      // Not a picture this device can read.
    }
    note.textContent = t().photoError;
    note.hidden = false;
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
    let pause = WIN_WAIT_MS;
    if (this.game === 'jigsaw') {
      pause = JIGSAW_WIN_WAIT_MS;
    }
    window.setTimeout(() => {
      if (this.rules(this.current.state).isWon(this.current.state)) {
        this.winEl.hidden = false;
        this.winShownAt = performance.now();
        playSound('win');
      }
    }, pause);
  }

  private hideWin(): void {
    this.winEl.hidden = true;
  }
}
