# Mimo Isle 🏝️

A fan-made browser card game for kids (ages 4+). This is a fan-made adaptation
of Mooki Island by Florian Sirieix. Entry point: [`index.html`](index.html).

Play online: <https://gstavrooo.github.io/mimo-isle/>

## Play

Open `index.html` in a modern browser – double-click it from disk, serve the
folder, or use GitHub Pages; there is no build step. The scripts are classic
scripts, so mainstream desktop browsers load the local `js/` and `css/` files
from `file://` (tested with Chromium). Some browsers, especially on mobile,
block local files anyway; the game then shows a "Game files could not load"
screen. In that case run `python3 -m http.server` in this folder and open
`http://localhost:8000/`.

- 2 players · ages 4+ · about 10 minutes
- **Play vs Mimo Bot** – against the computer
- **2 Players** – two people on the same device
- Works on desktop and mobile (responsive layout, touch-friendly buttons)
- Switch language with the **🌐** button (it shows the current language): a
  menu lists **English · Deutsch · Français** to pick directly. Toggle sound
  next to it; the choice is remembered on your device.
- Open the picture-first rules with 📖 and close them with **Got it!** or
  **Esc**. The bot pauses while the rules are open.
- Keyboard: `1`/`2` draw from a pile, `←`/`→` focus a side card (then
  Enter/Space), `Esc` closes menus/rules
- In 2-player mode the younger player starts. If the final star count is tied,
  the game asks **who is younger** – the younger player wins (official rule).
  Against the bot, the bot loses ties.

## Features

- 36 double-sided cards dealt into two draw piles of 18
- 5 Mimo families – Sun, Moon, Seashell, Leaf and Fossil – each with a family trophy
- **Legendary** Mimos that count as 2
- A sneaky **spider** that can cost you a trophy
- Trophy ceremony with star scoring at the end – animated winner's crown,
  and each player's actual mini Mimos (legendaries crowned) under every family
- **English, German and French** – switch languages anytime; the game state is
  kept while switching
- Picture-first rules (3 steps with cards and trophies)
- A clear active-turn marker: the current player's panel is highlighted with an
  arrow chip, the other panel is dimmed
- Tap the card itself to pick a side – no text button; a destination chip
  (arrow + avatar) shows where it will go, revealed on hover on desktop
- Cards animate from the pile to the choice and on to the player's collection
  (disabled automatically when the system asks for reduced motion)
- End-screen comparison bars per family, with the trophy winner highlighted
- Sound effects (toggle on/off), with the setting remembered; on supported
  devices a short vibration marks a spider, a legendary Mimo and the win
  (off when sound is off)
- The bot judges the visible top card of each draw pile when choosing a pile
  (simple games stay simple: close calls are a coin flip)
- Screen-reader announcements for choice outcomes and the winner, via a
  persistent live region
- Larger text (16px minimum instructional text on mobile, 18px on desktop),
  higher contrast and tap targets aimed at pre-readers; keyboard focus is
  visible, and dialogs move focus inside and keep Tab within them

## How to play

1. **Draw a card** – on your turn, take the top card from either draw pile.
2. **Pick a side** – every card has two sides. A **Mimo** side goes on your
   island; a **Spider** side goes to the other player.
3. **Collect families** – a family trophy is won by whoever has more Mimos in
   that family (ties win nothing). Legendary Mimos count as 2.
4. **Beware the spider** – when the game ends, the player with the most spiders
   must give back one trophy.
5. **Count your stars** – the game ends after the last card of either draw
   pile has been played (the player who drew it still picks a side first).
   Each trophy is worth its family's stars; the most stars wins. If the stars
   are equal, the younger player wins – against the bot, the bot loses ties.

| Family | Icon | Stars |
| ------ | ---- | ----- |
| Sun    | ☀️   | 4     |
| Moon   | 🌙   | 4     |
| Fossil | 🦴   | 3     |
| Seashell | 🐚 | 2     |
| Leaf   | 🍃   | 2     |

Family names in the localised versions:

- German: Sonne, Mond, Muschel, Blatt, Fossil
- French: Soleil, Lune, Coquillage, Feuille, Fossile

## Project structure

```
mimo-isle/
├── index.html          # markup and script includes
├── css/styles.css      # all styles
├── js/data.js          # families, locales, language cycle/menu names
├── js/art.js           # inline SVG character/card art and card markup (memoised)
├── js/audio.js         # Web Audio sound effects
├── js/ai.js            # bot scheduling and pile/side choices
├── js/fx.js            # card flight/landing, confetti, vibration, announcements
├── js/game.js          # state, rendering, rules and events
├── .github/workflows/  # CI: node --test on Node 20/22/24
├── CONTRIBUTING.md     # invariants (no build/deps/modules) and how to test
├── assets/favicon.svg
├── tests/               # node --test suite (game rules, branding)
├── LICENSE              # GPL-3.0 full text (code)
├── LICENSES.md          # license split for code, art and text
├── package.json
└── README.md
```

Run the test suite with `node --test tests/*.test.js` (or `npm test`).

The scripts are plain classic scripts (no modules or build step), so the game
runs both from `file://` and when hosted as a static site – see Play for the
browsers that block local files.

## Publish to GitHub Pages

1. Create a GitHub repository and push the contents of this folder to it.
2. In **Settings → Pages**, choose **Deploy from a branch**, select `main`
   (or `master`) and the `/ (root)` folder, then save.
3. The site will be available at `https://<user>.github.io/<repo>/`.

No build command or dependencies are needed. All paths are relative, so it also
works in a project subfolder.

## Tech notes

- Plain HTML, CSS and JavaScript; all artwork is inline SVG generated in `js/art.js`
- No external libraries or fonts; the game makes no external network requests
- Sound is generated with the Web Audio API
- No tracking, no ads; works offline once the files are available
- Intentionally zero-infra: no build step, dependencies, service worker or
  PWA manifest. Classic scripts (loaded in the order above) are what keeps
  double-clicking `index.html` (`file://`) working

## Credits

- Game concept inspired by the card game by **Florian Sirieix**
- This is a fan-made adaptation; it is not affiliated with or endorsed by the
  original author or publisher. The rules text is paraphrased, not copied from
  the original rulebook, and all artwork is original.

## License

- **Code** – the JavaScript logic in `js/`, `tests/`, `index.html` and
  `css/styles.css`: GPL-3.0-or-later. Full text: [`LICENSE`](LICENSE).
- **Artwork and game text** – `assets/favicon.svg`, the SVG art generated in
  `js/art.js`, and the UI/rules text and translations in `js/data.js`:
  CC BY-SA 4.0. Details: [`LICENSES.md`](LICENSES.md) · deed:
  <https://creativecommons.org/licenses/by-sa/4.0/>.
