# Contributing to Mimo Isle

Mimo Isle is a no-build, zero-dependency browser card game. Please read the
invariants below before changing anything — most of them are deliberate, and
the test suite and CI enforce parts of them.

## Running the tests and checks

No install step is needed (there are no dependencies to install); you only
need Node.js >= 18 (see `engines` in `package.json`).

```sh
npm test    # node --test tests/*.test.js
npm run check    # node --check on every js/ file, in load order
```

`npm test` loads the browser scripts into a Node VM with a minimal DOM stub
(`tests/helpers.js`), so tests exercise the real game code without a browser.
The individual scripts are plain classic scripts, not modules: get everything
from `window.Mimo` (the test handle `t` in `tests/helpers.js` is a copy of it,
with live `lang`/`L` getters). Tests you add should follow the same rule —
never rely on flat globals.

CI (`.github/workflows/test.yml`) runs `npm test` on every push and pull
request, on Node 20, 22 and 24.

## Hard invariants

These are not style preferences; breaking any of them breaks how the game is
played or shipped.

- **No build step.** The game is shipped as plain HTML/CSS/JS. There is no
  bundler, transpiler or minifier, and opening `index.html` must keep working.
- **No dependencies.** No npm packages, libraries, frameworks or
  `node_modules` in the shipped code (`package.json` declares none).
- **No ES modules.** `index.html` must work from `file://` — i.e. from
  double-clicking it, with no server and no module/CORS restrictions. Use
  classic scripts only, loaded in exactly this order:
  `js/data.js`, `js/art.js`, `js/audio.js`, `js/ai.js`, `js/fx.js`,
  `js/game.js`. Shared code lives on `window.Mimo`; do not reintroduce
  flat-global aliases.
- **No external requests.** No external fonts, images, scripts, analytics or
  tracking of any kind, and no network calls at runtime. Everything
  (including the SVG art and the WebAudio sound synthesis) is generated
  locally. The game works offline from local files.
- **Zero infrastructure.** No PWA manifest, no service worker, no backend,
  no accounts — nothing to deploy beyond static files (GitHub Pages serves
  the folder as-is).

## i18n rules

The game ships in English, German and French (`M.LOCALES` in `js/data.js`).

- **Every new or changed string goes into all three locales** (en, de, fr).
  The test suite checks that the locales expose exactly the same keys; a key
  added to only one language fails CI.
- **Never string-match display names to decide behaviour.** Player names are
  localised and change with the language, so language-sensitive logic must
  never compare rendered text (e.g. `name === 'Du'`). Pass the player index
  or an explicit `isYou` boolean through instead — see how `destTo`,
  `spiderGaveBack` and `spiderNoTrophy` take an `isYou` parameter.
- **`familyName` is display-only.** Canonical family data in `M.FAMILIES`
  keeps its English `name` forever; switching language must never mutate it.
  Localised names are resolved through `M.familyName(key)` at render time,
  and an unknown key returns the key itself rather than throwing.

## UX patterns (preserve)

- **Keyboard shortcuts** live in the `keydown` handler in `js/game.js`:
  `1`/`2` draw a pile (human turn only, no modifiers, suppressed while rules
  or the language menu are open), `ArrowLeft`/`ArrowRight` focus a choice
  card. Guards matter — shortcuts must never act on the bot's turn.
- **Coach marks are per mode** (`mimo.coachSeen.ai` / `.local`, with the
  legacy single key counting as seen for both). `newGame(mode)` decides from
  `coachSeen()` after setting `state.mode`.
- **Landscape trophy strip**: `.shelf-mini` (five icon+star pills) is always
  in the topbar DOM; CSS hides it except at `max-height:520px`, where `.shelf`
  is hidden instead. Keep both in sync (same order/values source).
- **Bot thinking bubble** (`.thinking-bubble` in the bot's avatar) shows only
  on the bot's turn in `choosePile`/`chooseSide` phases.
- **Confetti**: never when the bot wins in AI mode (`completeFinal` gates on
  `mode==='ai' && winner===1`); two-player winners always celebrate.
- **Destination arrows** point toward the receiving panel: `dest-arrow up`
  for player 1 (top), `down` for player 0 (bottom).
- The end modal deliberately has no ✕ button — the labelled Play again /
  Menu buttons are the only exits (no accidental duplicate home action).
- **Trophy (end) screen**: win headlines carry no emoji; only the winner's
  big hero crown bobs forever after its entrance (`crownBob`) — the small
  per-family cups just pop in (`cupIn`) and stay still (a stolen cup also
  turns greyscale). `.cmp-minis` strips render the
  *physical* collected Mimo per player/family (legendary = one crowned
  figure, class `legend`) — the adjacent numbers/bars stay the weighted
  trophy score, so the two can differ by design. Rows deliberately show no
  per-family numbers or colour scale: the minis already say how many cards
  each side has (the duel's `aria-label` keeps both totals for screen
  readers). Pre-reader visuals are decorative (`aria-hidden`): the hero shows
  one star per earned star (no empty/grey scale cells) and the family cups
  won (stolen ones greyed with a spider), rows mark winner/loser and add `=`
  for ties, and a spider summary shows owned-spider pips plus the
  thief/steal or no-thief event; the readable `.spider-line` stays present.
  The picker finger animates via an inner `.pf-hand` box so browsers keep the
  swing even though the outer element carries a drop-shadow filter.

## Bot difficulty

There is no difficulty setting and none should be added. `aiChooseSide` and
`aiPileScores` share the deterministic `aiSideValue` in `js/ai.js`: Mimo
sides use the tuned family weights, and a spider side is valued by the real
star swing from the end-of-game thief rule (who would give back which
currently won trophy). Only `aiChooseSide` adds a small random component;
pile choice uses only the visible top side (`sides[0]`) of each pile and
coin-flips when the scores are within 1 point of each other.

## Local files that are never committed

`AGENTS.md` (and `agents.md`) are local-only agent instruction files. They
are listed in `.gitignore`, exist only on a developer's machine, and must
never be committed or uploaded.

## Licensing

Code (including tests) is GPL-3.0-or-later; artwork and game text are
CC BY-SA 4.0 — see `LICENSE` and `LICENSES.md`. New test files carry the
usual header: `// SPDX-License-Identifier: GPL-3.0-or-later`.
