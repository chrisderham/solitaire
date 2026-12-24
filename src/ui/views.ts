// Games without cards (Mole Hunt, Tile Paths, Pairs, Sudoku, Nonograms, Peg Solitaire, Word Search,
// Tractor Jam, Hay Bales, Sheepdog, Corn Maze, Jigsaw, Spot the Difference and the board games) draw themselves with a view of their own,
// laid over the card table in place of the cards. The app still owns the game: every move goes
// through `ViewHost.play`, so undo, saving, the win screen and New game work exactly as they do for
// the card games. Hay Bales's falling shapes and the steps of Sheepdog and Corn Maze go through
// `ViewHost.step` instead, which saves without adding to the undo history (and shows the win screen
// when a step wins). The computer's replies in the board games are the
// rules' automatic steps (`Rules.settle`), so Undo takes back her move and the reply together.

import type { GameState } from '../core/game';

export interface ViewHost {
  /** True while a sheet, the win screen or an automatic step is showing: ignore touches. */
  busy(): boolean;
  /**
   * Makes a move in the game on the table. `action` gets the current state and returns the next
   * one, or null when the move does nothing. Returns false when nothing happened (wrong game,
   * busy, or `action` returned null), so the view can give a little shake.
   */
  play<S extends GameState>(game: S['game'], action: (state: S) => S | null): boolean;
  /**
   * Hay Bales: a step that is not a move to undo, such as a shape falling one row. Replaces the
   * state and draws it, and saves when `save` is true. False when `action` returned null or the game
   * on the table is another one.
   */
  step<S extends GameState>(game: S['game'], action: (state: S) => S | null, save: boolean): boolean;
  /** Deals a new game of the game on the table straight away, without asking. */
  newGame(): void;
  /** Opens Settings, where the Jigsaw's picture is chosen. */
  openSettings(): void;
}

export interface GameView<S extends GameState> {
  /** Draws `state`. Called after every move, undo, new game and switch to this game. */
  show(state: S): void;
  /** Another game is on the table: hide, and drop anything half done (a press, a selection). */
  hide(): void;
  /** The table changed size (rotation, resize) or the language changed: lay out and relabel. */
  relayout(): void;
  /** A brand new game was dealt: put modes (Flag, Notes, a selection) back to how they start. */
  reset(): void;
}

/** True when the table is taller than it is wide. */
export function isUpright(table: HTMLElement): boolean {
  return table.clientHeight > table.clientWidth;
}
