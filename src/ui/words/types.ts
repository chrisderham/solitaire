// The words every game that keeps its own word list (src/ui/words/<game>.ts) must provide, in
// each language. Games add their own extra words on top (button labels, counters).

export interface GameWords {
  /** Its name in the game picker and the toolbar. */
  name: string;
  /** One line for the game picker. */
  about: string;
  /** "How to play": five to seven short lines naming the buttons exactly as the game shows them. */
  rules: readonly string[];
  /** Labels for the game's levels in Settings, keyed by the level ids its core module exports. */
  levels: Readonly<Record<string, string>>;
  /** Shown in the banner when the game can't go on (no moves left), next to Undo. */
  deadEnd?: string;
  /** The board games against the computer: shown in the same banner when the game ends in a draw. */
  draw?: string;
}
