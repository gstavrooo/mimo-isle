# Mimo Isle 🏝️

A fan-made browser card game for kids (ages 4+), inspired by the card game by
Florian Sirieix. Entry point: [`index.html`](index.html).

Play online: <https://gstavrooo.github.io/mimo-isle/>

## Play

Open `index.html` in any modern browser. From a local server or GitHub Pages it
uses the structured files with no build step. If you double-click it from disk,
it automatically redirects to `standalone.html`, because some browsers block
local `js/` and `css/` files. You can also open `standalone.html` directly, or
run `python3 -m http.server` in this folder and visit `http://localhost:8000/`
to use the structured version locally.

- 2 players · ages 4+ · about 10 minutes
- **Play vs Mimo Bot** – against the computer
- **2 Players** – two people on the same device
- Works on desktop and mobile (responsive layout, touch-friendly buttons)
- Switch language with the **🌐 EN/DE/FR** button (it shows the current
  language) and toggle sound next to it; the choice is remembered on your device.
- Open the picture-first rules with 📖 and close them with **Got it!** or
  **Esc**. The bot pauses while the rules are open.
- In 2-player mode the younger player is asked to start; the same question
  settles a tie at the end (official rule).

## Features

- 36 double-sided cards dealt into two draw piles of 18
- 5 Mimo families – Sun, Moon, Shell, Leaf and Fossil – each with a family trophy
- **Legendary** Mimos that count as 2
- A sneaky **spider** that can cost you a trophy
- Trophy ceremony with star scoring at the end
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
- Sound effects (toggle on/off), with the setting remembered
- Larger text (16px minimum instructional text on mobile, 18px on desktop),
  higher contrast and tap targets aimed at pre-readers; keyboard focus is
  visible and dialogs keep focus inside them

## How to play

1. **Draw a card** – on your turn, take the top card from either draw pile.
2. **Pick a side** – every card has two sides. A **Mimo** side goes on your
   island; a **Spider** side goes to the other player.
3. **Collect families** – a family trophy is won by whoever has more Mimos in
   that family (ties win nothing). Legendary Mimos count as 2.
4. **Beware the spider** – when the game ends, the player with the most spiders
   must give back one trophy.
5. **Count your stars** – the game ends when one draw pile is empty. Each
   trophy is worth its family's stars; the most stars wins.

| Family | Icon | Stars |
| ------ | ---- | ----- |
| Sun    | ☀️   | 4     |
| Moon   | 🌙   | 4     |
| Fossil | 🦴   | 3     |
| Shell  | 🐚   | 2     |
| Leaf   | 🍃   | 2     |

Family names in the localised versions:

- German: Sonne, Mond, Muschel, Blatt, Fossil
- French: Soleil, Lune, Coquillage, Feuille, Fossile

## Project structure

```
mimo-isle/
├── index.html          # markup and script includes
├── css/styles.css      # all styles
├── js/data.js          # families, locales, language cycle
├── js/art.js           # inline SVG character/card art and card markup
├── js/game.js          # state, rendering, rules and events
├── assets/favicon.svg
├── standalone.html      # generated, fully self-contained fallback
├── tools/build-standalone.js
├── tests/               # node --test suite (game rules, build script)
├── package.json
└── README.md
```

After changing CSS or JS, regenerate the fallback with `node tools/build-standalone.js`
(or `npm run build`). Run the test suite with `node --test tests/*.test.js`
(or `npm test`).

The scripts are plain classic scripts (no modules or build step), so the game
works both from `file://` and when hosted as a static site.

## Publish to GitHub Pages

1. Create a GitHub repository and push the contents of this folder to it.
2. In **Settings → Pages**, choose **Deploy from a branch**, select `main`
   (or `master`) and the `/ (root)` folder, then save.
3. The site will be available at `https://<user>.github.io/<repo>/`.

No build command or dependencies are needed. All paths are relative, so it also
works in a project subfolder.

## Tech notes

- Plain HTML, CSS and JavaScript; all artwork is inline SVG generated in `js/art.js`
- No external libraries, fonts or network requests
- Sound is generated with the Web Audio API
- No tracking, no ads, works fully offline

## Credits

- Game concept inspired by the card game by **Florian Sirieix**
- This is a fan-made adaptation; it is not affiliated with or endorsed by the
  original author or publisher. The rules text is paraphrased, not copied from
  the original rulebook, and all artwork is original.

## License

- **Code** (`js/`, `tools/`, `tests/`, markup and styles): GPL-3.0-or-later
- **Artwork and game text** (SVG art, card and UI text): CC BY-SA 4.0

See [`LICENSES.md`](LICENSES.md) for details.
