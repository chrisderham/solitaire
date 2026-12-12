// Games without cards (Mole Hunt, Tile Paths, Pairs, Sudoku, Nonograms, Peg Solitaire) draw
// themselves with a view of their own, laid over the card table in place of the cards. The app
// still owns the game: every move goes through `ViewHost.play`, so undo, saving, the win screen
// and New game work exactly as they do for the card games.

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
