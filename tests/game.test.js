const test = require('node:test');
const assert = require('node:assert');
const { makeEnv } = require('./helpers');

const mimo = (family, legendary = false) => ({ kind: 'mimo', family, legendary });
const spider = () => ({ kind: 'spider' });

test('deck has the official composition and legal pairings', () => {
  const { t } = makeEnv();
  for (let run = 0; run < 20; run++) {
    const deck = t.buildDeck();
    assert.equal(deck.length, 36);
    assert.equal(new Set(deck.map(c => c.id)).size, 36);

    let mimos = 0, legendaries = 0, spiders = 0;
    for (const card of deck) {
      assert.equal(card.sides.length, 2);
      const [a, b] = card.sides;
      assert.ok(!(a.kind === 'spider' && b.kind === 'spider'), 'no card may have two spiders');
      if (a.kind === 'mimo' && b.kind === 'mimo') {
        assert.ok(!(a.family === b.family && a.legendary === b.legendary), 'no duplicate faces on one card');
      }
      for (const side of card.sides) {
        if (side.kind === 'spider') spiders++;
        else {
          mimos++;
          if (side.legendary) legendaries++;
        }
      }
    }
    assert.equal(mimos, 65);      // 60 regular + 5 legendary
    assert.equal(legendaries, 5);   // one per family
    assert.equal(spiders, 7);
  }
});

test('legendary Mimos count as two', () => {
  const { t } = makeEnv();
  const counts = t.countCollection([mimo('sun', true), mimo('sun'), spider()]);
  assert.equal(counts.families.sun, 3);
  assert.equal(counts.spiders, 1);
});

test('family trophy goes to the player with more Mimos', () => {
  const { t } = makeEnv();
  t.state.screen = 'start';
  t.state.mode = 'local';
  t.state.players = [
    { key: 'p1', avatar: '🦊', isAI: false, collection: [mimo('sun', true), mimo('sun')] },
    { key: 'p2', avatar: '🐼', isAI: false, collection: [mimo('sun')] },
  ];
  t.finishGame();
  const sun = t.state.final.trophies.find(x => x.family === 'sun');
  assert.equal(sun.a, 3);
  assert.equal(sun.b, 1);
  assert.equal(sun.winner, 0);
  assert.equal(t.state.final.winner, 0);
  assert.equal(t.state.final.stars[0], 4);
});

test('trophy values match the official spread', () => {
  const { t } = makeEnv();
  const values = Object.fromEntries(t.FAMILY_KEYS.map(k => [k, t.FAMILIES[k].star]));
  assert.deepEqual(values, { sun: 4, moon: 4, shell: 2, leaf: 2, fossil: 3 });
});

test('the spider owner must give one trophy back', () => {
  const { t } = makeEnv();
  t.state.screen = 'start';
  t.state.mode = 'local';
  t.state.players = [
    { key: 'p1', avatar: '🦊', isAI: false, collection: [mimo('sun'), spider(), spider()] },
    { key: 'p2', avatar: '🐼', isAI: false, collection: [mimo('moon'), spider()] },
  ];
  t.finishGame();
  assert.ok(t.state.steal);
  assert.equal(t.state.steal.player, 0);
  assert.equal(t.state.final.thief, 0);

  t.applySteal('sun');
  assert.equal(t.state.steal, null);
  assert.equal(t.state.final.trophies.find(x => x.family === 'sun').stolen, true);
  assert.equal(t.state.final.stolen.from, 0);
  assert.equal(t.state.final.done, true);
  assert.equal(t.state.final.winner, 1); // 0 stars for p1, 4 for p2
});

test('applySteal ignores invalid or repeated steals', () => {
  const { t } = makeEnv();
  t.state.screen = 'start';
  t.state.tieChoice = false;
  t.state.final = {
    trophies: [
      { family: 'sun', winner: 0, a: 2, b: 1 },
      { family: 'moon', winner: 1, a: 0, b: 2 },
    ],
    thief: 0, stolen: null, done: false,
  };

  // No steal pending.
  t.state.steal = null;
  t.applySteal('sun');
  assert.equal(t.state.final.trophies[0].stolen, undefined);

  // Pending steal for a different player than the thief.
  t.state.steal = { player: 1 };
  t.applySteal('sun');
  assert.equal(t.state.final.trophies[0].stolen, undefined);

  // Trophy not owned by the thief.
  t.state.steal = { player: 0 };
  t.applySteal('moon');
  assert.equal(t.state.final.trophies[1].stolen, undefined);

  // Valid steal.
  t.applySteal('sun');
  assert.equal(t.state.final.trophies[0].stolen, true);

  // Repeating it changes nothing.
  t.state.steal = { player: 0 };
  t.applySteal('sun');
  assert.equal(t.state.final.stolen.family, 'sun');
  assert.equal(t.state.final.trophies[1].stolen, undefined);
});

test('a tie asks who is younger instead of promising a shared win', () => {
  const { t } = makeEnv();
  t.state.screen = 'start';
  t.state.mode = 'local';
  t.state.players = [
    { key: 'p1', avatar: '🦊', isAI: false, collection: [mimo('sun')] },
    { key: 'p2', avatar: '🐼', isAI: false, collection: [mimo('sun')] },
  ];
  t.finishGame();
  assert.equal(t.state.final.winner, null);
  assert.equal(t.state.tieChoice, true);
  assert.equal(t.LOCALES.en.winTie, 'It’s a tie! 🤝');
});

test('every locale exposes the same keys', () => {
  const { t } = makeEnv();
  const en = Object.keys(t.LOCALES.en).sort();
  for (const lang of ['de', 'fr']) {
    assert.deepEqual(Object.keys(t.LOCALES[lang]).sort(), en, `${lang} locale keys differ`);
  }
});

test('French card count uses the singular only for one', () => {
  const { t } = makeEnv();
  assert.equal(t.LOCALES.fr.cardCount(0), '0 cartes');
  assert.equal(t.LOCALES.fr.cardCount(1), '1 carte');
  assert.equal(t.LOCALES.fr.cardCount(2), '2 cartes');
});

test('language cycles EN -> DE -> FR -> EN', () => {
  const { t } = makeEnv();
  t.setLang('en');
  assert.equal(t.nextLang(), 'de');
  t.setLang('de');
  assert.equal(t.nextLang(), 'fr');
  t.setLang('fr');
  assert.equal(t.nextLang(), 'en');
});

test('random games finish cleanly in every language', () => {
  const { t } = makeEnv();
  for (const lang of ['en', 'de', 'fr']) {
    t.setLang(lang);
    for (let g = 0; g < 30; g++) {
      t.newGame('local');
      if (t.state.startChoice) { t.state.turn = Math.floor(Math.random() * 2); t.state.startChoice = false; }
      let guard = 0;
      while (t.state.phase !== 'gameover' && guard++ < 300) {
        if (t.state.phase === 'choosePile') {
          const options = [0, 1].filter(i => t.state.piles[i].length);
          t.drawFromPile(options[Math.floor(Math.random() * options.length)]);
        } else if (t.state.phase === 'chooseSide') {
          t.chooseSide(Math.random() < .5 ? 0 : 1);
        }
      }
      assert.equal(t.state.phase, 'gameover', `${lang} game did not end`);
      if (t.state.steal) {
        const owned = t.state.final.trophies.find(x => x.winner === t.state.steal.player && !x.stolen);
        t.applySteal(owned.family);
      }
      assert.ok(t.state.final && t.state.final.done);
      if (t.state.tieChoice) { t.state.tieChoice = false; t.state.final.winner = 0; }
      let stars = 0;
      t.state.final.trophies.forEach(x => { if (x.winner !== null && !x.stolen) stars += t.FAMILIES[x.family].star; });
      assert.equal(stars, t.state.final.stars[0] + t.state.final.stars[1]);
    }
  }
});

test('flying cards are tracked and cancelled', () => {
  const env = makeEnv({ reducedMotion: false });
  const { t } = env;
  t.flyCard(
    { left: 0, top: 0, width: 100, height: 120 },
    { left: 200, top: 100, width: 50, height: 60 },
    null,
    650
  );
  assert.equal(t.flyingCards.size, 1);
  const flyer = env.created.at(-1);
  assert.equal(flyer.anim.cancelled, false);

  t.clearFlyers();
  assert.equal(t.flyingCards.size, 0);
  assert.equal(flyer.anim.cancelled, true);
  assert.equal(flyer.removed, true);
});

test('a new confetti shower cancels the previous animation frame', () => {
  const env = makeEnv();
  const { t } = env;
  t.newGame('local');
  t.launchConfetti(0);
  const firstIds = Array.from(env.raf.queue.keys());
  assert.equal(firstIds.length, 1);

  t.launchConfetti(1);
  assert.ok(firstIds.every(id => env.raf.cancelled.includes(id)));
  assert.equal(env.raf.queue.size, 1);

  t.clearConfetti();
  assert.equal(env.raf.queue.size, 0);
});

test('render keeps open details and scroll positions', () => {
  const env = makeEnv();
  const { t } = env;
  const details = [{ open: false }, { open: true }];
  const modal = { scrollTop: 40, getAttribute: () => 'rules-title' };
  const overlay = { scrollTop: 120, querySelector: () => modal };
  env.document.querySelectorAll = (sel) =>
    sel === 'details' ? details : sel === '.overlay' ? [overlay] : [];

  const saved = t.captureViewState();
  assert.deepEqual(saved.details, [false, true]);
  assert.equal(saved.overlays[0].key, 'rules-title');
  assert.equal(saved.overlays[0].top, 120);
  assert.equal(saved.overlays[0].modalTop, 40);

  details[1].open = false;
  overlay.scrollTop = 0;
  modal.scrollTop = 0;
  t.restoreViewState(saved);
  assert.equal(details[1].open, true);
  assert.equal(overlay.scrollTop, 120);
  assert.equal(modal.scrollTop, 40);
});
