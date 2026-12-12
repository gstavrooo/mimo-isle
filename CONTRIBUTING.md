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

## Bot difficulty

Bot difficulty is **intentionally unchanged**: there is no difficulty setting
and none should be added. The bot's scoring weights in `js/ai.js` (including
its small random component, and the pile choice based only on the visible
side of each pile's top card) are tuned as-is; changing them is a design
decision, not a drive-by fix.

## Local files that are never committed

`AGENTS.md` (and `agents.md`) are local-only agent instruction files. They
are listed in `.gitignore`, exist only on a developer's machine, and must
never be committed or uploaded.

## Licensing

Code (including tests) is GPL-3.0-or-later; artwork and game text are
CC BY-SA 4.0 — see `LICENSE` and `LICENSES.md`. New test files carry the
usual header: `// SPDX-License-Identifier: GPL-3.0-or-later`.
