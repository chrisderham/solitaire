# Farmhouse Games

Eight card patience games, four tile games, eleven puzzles and seven board games against the computer for one particular player: no adverts, no pop-ups she can get stuck in,
no logins, and nothing an accidental press can lose. It is an installable web app (PWA): it
installs from Chrome on the tablet, opens full screen, works offline and updates itself.
It speaks English, Brazilian Portuguese, Italian, Romanian and French, and plays gentle sounds (which can be
switched off).

Live at <https://chrisderham.github.io/solitaire/>. Every push to `main` is tested, built and published
by `.github/workflows/deploy.yml`.

| Klondike | Spider |
| --- | --- |
| ![Klondike, landscape](docs/screenshots/klondike-landscape.jpg) | ![Spider, landscape](docs/screenshots/spider-landscape.jpg) |

![The six farm card backs at real card size](docs/screenshots/card-backs.png)

More in [docs/screenshots](docs/screenshots): portrait, settings, the new-game sheet, the win screen,
and a Klondike game using a photo as the card back.

## What's in it

The **game button** at the top left opens the game picker: a whole page with the games in tabs. **Recent** comes first,
with the games played lately: one tried on a single day drops off after a week, one played on more days a month after the
last time (`src/ui/recent.ts`). An unfinished game can drop off too; it is still marked on its own tab. Then come Cards,
Tiles, Puzzles and Board. Each game has its own picture and an "In progress" mark while it is started and not finished.
(Until two games have been played, the picker opens on the current game's own tab.) Tapping one shows its details on the
right: a big **Play** (or **Continue**) button, its levels, and its rules. On a phone the list and the details take
turns, with an **All games** button (and the Back button) to go back.
The **Rules** button beside the game button explains the current game in a few short lines
(`src/ui/rules.ts`).

- **Klondike**: turn 1 (default) or turn 3, unlimited passes through the deck, any card back down from
  a foundation, and an automatic, animated finish once every card is face up. At the end of the deck, a tap on the
  empty pile turns the cards back over, ready to draw again (Pyramid works the same way). The deck is on the right, here
  and in every other game that has one, so a right hand doesn't cover the cards it turns over. A tap on the turned-over card sends it down to a
  column if one takes it, and up to the piles marked A only if none does; a tap on a card in a column tries up first.
- **Spider**: 8 columns (default) or 10, with 1 (default), 2 or 4 suits. Completed King-to-Ace runs fly off by
  themselves. Dealing is allowed even with an empty column.
- **FreeCell**: four free cells; moves of several cards are allowed when there's room to make them one at a time.
- **Pyramid**: tap a card to pick it up (it lifts and glows), then tap a card that adds up to 13 with it.
  Kings go on their own. Unlimited passes through the stock.
- **TriPeaks** and **Golf**: play cards one higher or lower than the waste card, with King and Ace counting as
  next to each other. One pass through the stock.
- **Yukon**: like Klondike with no stock, and any face-up card can be moved along with the cards on top of it.
- **Maze**: all 52 cards are dealt into six rows of nine with the first two rows one card short, then the Kings
  are taken out, leaving six spaces. Put each suit in order, Ace to Queen, reading along the rows like a book; the
  suits can come in any order and the first Ace can be anywhere. A card can go into a space when it is one higher
  (same suit) than the card before the space or one lower than the card after it. Any Ace can go after any
  Queen, and into the top left space at any time, so the finished layout can start there. Nothing comes before an Ace, so a space just before one can only be filled from its left. The rows join up
  (the bottom right leads back to the top left). Finding the card is the game, so tapping a space does nothing; tap
  the card you found to move it into a space where it fits, or drag it. There is always a move. The layout is always
  9 across, as dealt, on every screen.
- **Mahjong**: 72 farm tiles (18 pictures) stacked four layers high. Tap a free tile, then another free tile with the
  same picture. Free means nothing on top and an open left or right side; tiles that aren't free are dark grey.
  Every deal can be cleared, and if she gets stuck a **Shuffle** button rearranges what's left so it can still be
  cleared (Undo takes it back). The tiles keep their places if those can still be cleared; if not (say the last two
  sit one on top of the other) they move to places that can. A screen held sideways gets a wide stack (12 tiles across, 5 down) and one held
  upright a tall stack (6 across, 9 down), so the tiles stay big either way. A game keeps its shape once the first
  pair is made; turning the screen before that re-deals in the other shape.
- **Mole Hunt**: the classic mine-finding game with a farm look: moles hide under some squares of a grassy field.
  Tap a square to dig it; a number says how many moles are in the eight squares around it. Flag a mole with the
  Flag button under the field, by pressing and holding the square, or with a right click. Tapping a number whose
  moles are all flagged digs the rest of the squares around it. The first dig is always safe and opens up some of
  the field. Digging up a mole stops the game with an Undo offer. Easy (9 × 9, 10 moles, the default), Medium
  (16 × 16, 40) or Hard (16 × 30, 99) in Settings. Hard runs down a screen held upright and across one held
  sideways; its squares are small on a phone (16–20 px), so it is best on the tablet.
- **Tile Paths**: 72 farm tiles laid flat, 12 × 6 (6 × 12 on a screen held upright). Join two tiles with the same
  picture by a line of at most three straight pieces that passes only through empty squares, round the outside of
  the board if need be; the line shows for a moment as they go. Every deal can be cleared, and **Shuffle** helps
  when no pair can be joined.
- **Pairs**: the memory game, with the farm pictures on the faces and the chosen card back on the backs. Two cards
  that don't match turn back after a moment; a pair that matches glows, then leaves the table, so it is clear at the end. Easy (8 pairs, the default), Medium (12) or Hard (18).
- **Veg Patch**: a farm match-3. Swap two neighbouring vegetables on an 8 × 8 patch (tap one, then the other, or
  slide one onto its neighbour) to make a line of three or more of the same; a swap that makes no line slides back.
  Lines are picked and everything above drops, with new vegetables falling in from the top. A line of four bursts
  the squares all round it, and five or more make a bigger bang (two squares out). Lines made by the falling
  vegetables count double, then triple, and so on. Reach 2,500 points within the moves: Easy (5 vegetables, 25
  moves, the default), Medium (6, 25) or Hard (7, 30), chosen from thousands of simulated games so that Easy is
  nearly always won. After six seconds without a touch a swap that works gives a wiggle; with no swap left the patch
  shuffles itself; out of moves, a banner offers Undo or New game. The clearing and falling are the rules' automatic
  steps (`Rules.settle`), so each is seen in turn and Undo takes back the swap with all that followed.
- **Sudoku**: Easy (about 40 numbers given, the default), Medium (about 32) or Hard (about 27). Easy and Medium
  never need more than the simplest reasoning. A number pad with Erase and Notes (pencil marks); tapping a square
  lights its row, column, box and every square with the same number, clashes show in red, a number disappears from
  notes nearby when it is placed, and a number fades on the pad once all nine are on the board.
- **Nonograms**: picture puzzles of farm pixel art, Small (5 × 5, the default), Medium (10 × 10) or Large
  (15 × 15). Fill and Cross modes, drag along a row or column to mark several squares at once (one Undo step), and a
  clue fades when its line is right. Every puzzle can be solved by reasoning alone. The finished picture shows in
  colour.
- **Peg Solitaire**: the English 33-hole board. Tap a peg (its landing holes light up), then a lit hole, or drag it
  there. One peg left wins, and in the middle is the perfect finish. When no jumps are left a banner offers Undo.
- **Word Search**: farm-themed words hidden in a square of letters, in the language in use when the game is dealt
  (eight themes in each of the five languages, words that need no accents). Drag along a word, or tap its first
  letter and then its last; a found word gets a coloured band and is crossed off the list. Easy (8 × 8, 6 words,
  across and down, the default), Medium (10 × 10, 8 words, adds diagonals) or Hard (12 × 12, 10 words, any
  direction, backwards too). Every word appears exactly once.
- **Hay Bales**: a falling-block game with a farm look. Shapes of two, three or five bales drop into a wooden loft, 9 wide and 15 high; Left, Right,
  Turn and Down buttons (big, at the thumbs when sideways, in a row underneath when upright; arrow keys and Space on
  a computer). A full row flashes and is carted away. Every 10 rows the bales fall a little faster; the loft filling
  up ends the game, with the best score kept for each level. It starts paused (Play), and pauses itself whenever a
  sheet opens or the app is put away. Easy (slow, the default), Medium or Hard (fast). No Undo, and no win: it goes
  on until the loft is full. The falling steps are saved without going into the undo history (`ViewHost.step`).
- **Tractor Jam**: a sliding puzzle in a 6 × 6 farmyard. Farm vehicles (2 or 3 squares long) slide only the way they
  face; get the red tractor out through the gate on the right. Drag a vehicle, or tap it (the squares it can reach
  show dots) and then tap where it should go. One slide is one move, whatever the distance. Below the yard: the moves
  made and the fewest possible, and a **Hint** button that lights the next vehicle to move and shows which way (it
  doesn't move it). Every puzzle is made fresh and checked by a solver: Easy needs 5–9 moves, Medium 10–16, Hard 17
  or more (Hard picks the longest puzzle on the board it makes, so some need 30+).
- **Sheepdog**: steer a collie round a 15 × 15 field with the four arrow buttons (at the thumbs when sideways,
  underneath when upright), the arrow keys, or a swipe on the field. Each sheep the dog reaches joins the line behind
  it, and a new one appears. Running into the line, or into the fence on Medium and Hard, ends the game. On Easy the
  field has no fence: off one side, back on the other. Every 5 sheep it goes a little faster. Like Hay Bales: it starts
  paused, pauses itself whenever she isn't looking, keeps the best score for each level, and has no Undo and no win.
- **Corn Maze**: a farm maze-chase on a 15 × 15 hedge maze of its own design (checked by its tests: every path
  joined up, no dead ends, the two halves mirrored). The hen keeps walking; the same arrow buttons, keys or a swipe
  turn her, and a turn asked for early is taken at the next gap in the hedge. She pecks up the 137 kernels of corn
  (10 points each) while foxes come out of the den in the middle one at a time and hunt her, partly cleverly and
  partly at random. A fox that meets her catches her: a cover says so, and Carry on puts her back at the start with
  the foxes back in the den. Three hens a game. A chilli in each corner (50) makes her red-hot for a while: red
  feathers and a glow, a shrinking bar by the score, the foxes pale and running, and any fox she meets chased home
  (100). Pecking the last kernel wins. Easy: 2 slow foxes (the default); Medium: 3; Hard: 4 quick ones. Each animal
  glides at its own speed on the game's own clock (`TICK_MS`); like Sheepdog it starts paused, pauses itself,
  keeps the best score for each level and has no Undo.
- **Jigsaw**: a picture cut into 12, 24 or 48 pieces: one of six farm scenes (a different one each time, or one she
  picks) or **her own photo**, which is cropped to 4:3 (or 3:4 if it is tall), kept on the tablet and never sent anywhere.
  Every piece is in sight in a tray beside or under the board, the right way up. Tap a piece and then tap where
  it goes, or drag it there; a shaky tap that slides a little still picks the piece up. Near its own place it clicks in and stays; anywhere else it just lies there. **Show picture** shows the finished
  picture faintly on the board; **Choose picture** opens Settings. The knobs are cut from the deal's seed
  (`src/ui/jigsaw-cut.ts`), so no two jigsaws have the same pieces. The finished picture stays in view for a moment before
  the win screen.
- **Spot the Difference**: one of the six farm scenes drawn twice, with 5, 7 or 10 things changed in one picture or the
  other: gone, moved or swapped, on Medium also smaller, and on Hard also turned round. Never only a colour. Tap a
  difference in either picture and a ring marks it in both. A wrong tap costs nothing, and **Hint** makes a part of both
  pictures glow with a difference somewhere in it. The app makes the changes itself from the seed: `src/core/scenes.ts`
  says what stands where in each scene and what may happen to it, and `src/ui/scene-art.ts` draws it.
- **Board games against the computer**: Four in a Row, Reversi, Dots and Boxes, Nine Men's Morris, Backgammon, Noughts
  and Crosses and Dominoes. She always goes
  first. The computer's reply comes after a short pause (it is the rules' automatic step, `Rules.settle`, so she
  watches it happen and can't tap meanwhile), and its last move is marked. **Undo takes back her move and the
  computer's reply together.** A win shows the win screen; a loss or a draw shows a banner with Undo and New game.
  Easy, Medium or Hard set how well the computer plays: Easy takes a win when it sees one but otherwise makes
  human-looking mistakes, Hard searches several moves ahead. Its replies are worked out from the position alone, so
  the same position always gets the same reply.
  - **Four in a Row**: an oak rack of 7 columns and 6 rows. Tap a column (or drag a counter over it) and her red
    counter drops in. Four in a line across, up and down or diagonally wins; a full rack is a draw.
  - **Reversi**: 8 × 8 on a field-green board; she plays dark. Dots show where she can play. Discs trapped in a straight
    line between the new disc and another of hers turn over. A side with no move is skipped (a note says so). Most discs
    at the end wins.
  - **Dots and Boxes**: fence posts and rails. Tap between two posts to add a rail; whoever adds the fourth side of a
    pen claims it (a sheep for her, a hen for the computer) and goes again. Easy is 3 × 3 pens, Medium 4 × 4 (a draw is
    possible), Hard 5 × 5 with a computer that knows the endgame trick of handing over the last two pens of a chain.
  - **Nine Men's Morris**: nine pieces each on the three-square board. Place them in turn, then move them along the
    lines; three in a line is a mill, which takes one of the computer's pieces (not one in a mill, unless all are). With
    three pieces left a side may jump anywhere. Fewer than three pieces, or no move, loses; 50 moves with nothing taken
    is a draw.
  - **Backgammon**: 15 checkers each; hers are red and travel round to her home at the bottom right, then off. She taps
    Roll, then a checker, and the points it may go to glow; doubles move four times. A lone checker that is hit goes to
    the bar and must come back in first. The game allows only legal moves (including using as many dice as possible)
    and says when a roll can't be used. The dice come from the deal, so undoing a roll and rolling again gives the same
    dice. Each checker she moves is one Undo step; after the computer's turn, Undo takes back its whole turn with her
    last move. No doubling cube and no gammons: the first to bear off all 15 wins. On a tall screen the board turns a
    quarter turn so the checkers stay big.
  - **Noughts and Crosses**: she plays crosses on a 3 × 3 board; three in a row wins and a full board is a draw. Easy
    often misses her two in a row, Medium always blocks but can be caught by a fork, and Hard plays perfectly, so on
    Hard a draw is the best result.
  - **Dominoes**: a double-six set, 7 tiles each and the rest face down in the boneyard. She taps a tile that matches a
    number at either end of the line (if it fits both ends, both glow and she taps one). When nothing fits she draws
    from the boneyard until something does, or passes when it is empty. The first to play every tile wins; if nobody can
    go, the fewer pips in hand wins. The computer only knows its own tiles and what it has seen, and the boneyard order
    comes from the deal, so undoing a draw gives the same tile.
- **Levels** (Mole Hunt, Pairs, Veg Patch, Sudoku, Nonograms, Word Search, Tractor Jam, Hay Bales, Sheepdog, Corn Maze, Jigsaw, Spot the Difference and the board games): chosen in the game picker or in Settings. A new level starts
  with the next new game, or at once if the game hasn't been touched yet.
- **Sounds**: a soft tock for a move, a swish for dealing, undoing and turning cards over, a low bump for a move
  that isn't allowed, and a little tune for a win. Made in code (`src/ui/sound.ts`), so there are no sound files.
  On by default; Settings switches them off.
- **Empty columns** (Klondike and Yukon): Kings only (the usual rule), or any card, in Settings.
- **Language**: chosen from the tablet's language the first time (Portuguese → Brazilian Portuguese, Italian,
  Romanian and French as themselves, anything else → English), and changeable in Settings. Card faces keep A, J, Q, K in every language.
  A word search not yet started is dealt again in the new language; one under way keeps its words until the next new game.
- **Settings, Share and About** are one page with three tabs, opened from the toolbar or from the game picker (closing it
  goes back to whichever it was). Settings shows one game's own options (the game on the table, or the one chosen in the
  picker) beside the ones for every game.
- **Share** shows a QR code of the app's address for another phone or tablet to scan, a short address to read out
  (tinyurl.com/farmhousegames, which forwards to the real one) and, where the device has a share menu, a button to send
  the link. The code is kept ready-made in `src/ui/share.ts`, so it works offline and doesn't rely on TinyURL.
- **Phones**: on a phone held sideways, the stock and foundations move to strips at the sides so the cards are
  bigger.
- **Shaky fingers**: every game can be played by tapping alone, and a tap may slide. It counts if the finger slid no
  further than about 5 mm (28 px), or is still over the thing it pressed; sliding right off changes your mind. Buttons too,
  though a browser gives them no click for such a tap. The rule is in `src/ui/tap.ts`; where a slide also means something
  (Veg Patch, Nonograms, Four in a Row), small squares on a phone allow a little less.
- **Harmless presses**: tapping a card moves it to the best place, and a short shake means it has nowhere to go.
  A card follows the finger after 14 px, but a short drag that lands nowhere is still a tap. Taps on the empty table do
  nothing.
  A double tap can't move two cards. Undo (the big yellow button) is unlimited. Every move is saved at once, so
  Home, Back or a flat battery loses nothing. The Back button closes a sheet rather than leaving the app.
  **New game** is the only way to lose a game, and it asks first: tapping outside the question means "keep playing".
- **Each game has its own save**, so switching between games never loses any of them.
- **Card backs**: a red barn, a tractor, a sheep, a Friesian cow, a hen and a gingham cloth, or a photo
  ("Choose a photo…" in Settings; it is cropped to the card's shape and kept on the tablet).
- **Version**: the About page shows the version and the day it was built, e.g. "Version 1.10.0 · 29 Dec 2026",
  so you can tell whether a device has picked up the latest update. The version comes from `package.json`:
  bump it when you publish a change.
- **Shuffling**: a Fisher–Yates shuffle driven by a seeded generator (mulberry32), with a fresh random seed for
  every new game. It was measured against a perfect shuffle (100,000 Spider games) and matched it, and a test in
  `src/core/cards.test.ts` checks every card lands in every place equally often. Repeated ranks in a Spider deal are
  normal: one-suit Spider has eight of each rank, so 4 in 5 ten-card deals have at least two ranks repeated.

## Developing

```powershell
npm install
npm run dev        # http://localhost:5173
npm test           # Vitest: rules, save format and layout
npm run build      # type-check, then build to dist/ with the service worker
npm run preview    # serve dist/ at http://localhost:4173
npm run icons      # regenerate the PNG icons from public/barn-icon.svg
```

The rules are pure functions in `src/core` (state in, new state out) with seeded deals for tests.
`src/core/game.ts` gives every game the same `Rules` shape, so the app treats them all alike.
Everything on screen lives in `src/ui`: translations in `i18n.ts`, Mahjong tile pictures in `tiles.ts`.
The games without cards (Mole Hunt, Tile Paths, Pairs, Veg Patch, Sudoku, Nonograms, Peg Solitaire, Word Search, Tractor Jam,
Hay Bales, Sheepdog, Corn Maze, Jigsaw, Spot the Difference, Four in a Row, Reversi, Dots and Boxes, Nine Men's Morris, Backgammon, Noughts and Crosses,
Dominoes) each draw themselves with
their own view (`src/ui/<game>-view.ts`, contract in `src/ui/views.ts`) in place of the cards, and keep their own
words in `src/ui/words/<game>.ts`; `src/ui/own-games.ts` lists them. Undo, saving, New game, the banners and the
win screen are shared with the card games. The game picker's pictures are drawn in `src/ui/game-icons.ts` (the
newer games' in `src/ui/icons/<game>.ts`). The board games' computer players live in their rules modules
(`settle`), so they are tested like any other rule.

## Hosting

The build is a folder of static files (`dist/`, about 300 KB), so any free static host works. It
uses relative paths, so it works at a site's root or under a sub-path. A service worker needs HTTPS,
and both options below provide it.

| | GitHub Pages | Cloudflare Pages |
| --- | --- | --- |
| Cost | Free | Free |
| Address | `https://<user>.github.io/solitaire/` | `https://<project>.pages.dev/` |
| Repository | Must be **public** on a free plan | Can stay private, or no repo at all |
| Deploying | A GitHub Actions workflow builds and publishes on every push | Connect the repo (builds on push), or upload `dist/` with `npx wrangler pages deploy dist` |
| Limits | Soft limits of 1 GB per site and 100 GB a month: far beyond this app | Unlimited bandwidth for static files, 500 builds a month |
| Account | Your GitHub account | A Cloudflare account |

Either is fine for this app. GitHub Pages is simplest if you already use GitHub and don't mind the code
being public. Cloudflare Pages suits a private repository, a shorter address, or uploading
straight from this PC without git.

## Installing it on her tablet

1. On the tablet, open the site's address in **Chrome**. The first visit has to be online.
2. Tap Chrome's **⋮** menu, then **Add to Home screen**, then **Install**. (Samsung Internet: **≡** menu, then
   **Add page to**, then **Home screen**.)
3. A barn icon called **Farm Games** appears on the home screen. It opens full screen with no address bar,
   and works offline from then on.
4. Put the icon where her old game used to be, and uninstall or hide the old app so she doesn't open
   it by habit.

**Updates:** deploy a new build and the tablet picks it up by itself, with an internet connection. Android keeps
an installed app waiting in the background, so tapping the icon often just brings back the same page and the browser
never looks for a new version; `src/ui/updates.ts` looks each time the app comes back to the screen (at most once a
minute) and hourly while it stays open. A new version downloads in a second or two. If she hasn't touched anything
since opening the app, it reloads straight away (a quick blink); otherwise it waits until she next puts the app away.
Either way her game carries on where it was, and a page such as Settings that was open opens again.

**The name:** it was called Farmhouse Solitaire (icon "Solitaire") until it grew board games and puzzles. The web
address, the repository and the saves' storage names (`farmhouse-solitaire:…`) keep the old name on purpose:
changing them would lose the installed app or her games. When a renamed version reaches the tablet, Chrome may ask
once whether to accept the app's new name.

**Hay Bales and Tetris:** the owners of Tetris protect how it looks, so Hay Bales keeps its own shapes (none of four
squares), loft size and points, and shows no shadow where a shape will land. Keep it that way. Its best scores start
again from version 1.10, when this changed.

**Counting:** `src/ui/usage.ts` counts openings, games started and how they end, installs and errors with
[GoatCounter](https://www.goatcounter.com) (free, no cookies, no login for players). The counts are at
<https://farmhousegames.goatcounter.com>, set by `COUNTER` in that file; empty it to turn counting off for everyone.
Players can switch it off in Settings. The About page's wording follows the
switch. If what is sent ever changes, change `aboutCounting` in `src/ui/i18n.ts` to match, in all five languages.
Openings show as pages (`/installed`, `/browser`), the rest as events: `install`, `error-…`, and for each game
`sudoku-easy-start` and then `sudoku-easy-end-win`, `-end-loss`, `-end-draw` or `-end-over` (Hay Bales and Sheepdog,
which can't be won). The game comes first, so typing `sudoku` in the dashboard's filter lists it all together, and
`-start` compares the games. Each is counted once a deal, but a loss taken back with Undo and then won counts as both.
A card game that is stuck or given up has a start and no end. (Version 1.10.1 and before sent `start-…` and `win-…`.) Only the published site counts, and anything done offline isn't counted.

**Licences:** the app's own code, pictures, sounds and word lists were all written for it. The only third-party code
it ships is Workbox (in the service worker) and vite-plugin-pwa's small register script, both MIT; their notices are
on the About page (in `index.html`). If a library is ever bundled into the app, add its
notice there too. No fonts, images or scripts come from other sites.

## Worth tuning once she's tried it

All of these are one-line constants:

- **Card size against column length:** `KLONDIKE_DEPTH` / `SPIDER_DEPTH` in `src/ui/layout.ts`. Smaller means
  bigger cards, but long columns squeeze sooner. Fan spacing is in `fanOffsets` in the same file.
- **Touch feel:** `DRAG_PX` (14) and `TAP_PX` (28) in `src/ui/tap.ts`. The double-tap guard (320 ms), the
  new-game sheet guard (450 ms) and the win-screen guard (1.5 s) are at the top of `src/ui/app.ts`.
- **Speed:** move animation `MOVE_MS` (260 ms) in `board.ts`; auto-finish step (110 ms) and Spider run removal
  (450 ms) in `app.ts`.
- **Status bar:** `display: 'standalone'` keeps Android's clock and battery bar. `'fullscreen'` in
  `vite.config.ts` hides it.
- **Tapping a foundation card brings it back down.** It can be undone, but if it confuses her, make
  that drag-only.
- **Large system text:** Android's font-size or Chrome's text-scaling settings can enlarge the toolbar.
  Check it on her tablet.
- **Sounds:** the overall volume (0.4) is `VOLUME` at the top of `src/ui/sound.ts`, and each sound's pitch and length
  are in `playSound` in the same file.
- **Orientation:** both are supported. If she only ever uses one, `orientation` in the manifest can lock it.
