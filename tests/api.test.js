// SPDX-License-Identifier: GPL-3.0-or-later
/* Contract tests for the post-split Mimo API (window.Mimo only, no flat
   globals): explicit isYou locale helpers, escapeHtml, familyName fallback,
   bot pile choice, vibrate, announce, prefs storage and AI job semantics.
   Functions under test are reached via t (a copy of window.Mimo built by
   tests/helpers.js) or, for mutable primitive fields such as aiJob/aiTimer,
   via env.window.Mimo directly. */
const test = require('node:test');
const assert = require('node:assert');
const { makeEnv } = require('./helpers');

/* --- locale helpers: destTo(name, isYou) --- */

test('destTo uses isYou, never string-matches the display name', () => {
  const { t } = makeEnv();
  const en = t.LOCALES.en;
  assert.equal(en.destTo('Alex', true), 'To you');
  assert.equal(en.destTo('Alex', false), 'To Alex');
  assert.equal(en.destTo('You', false), 'To You');

  const de = t.LOCALES.de;
  assert.equal(de.destTo('Alex', true), 'Zu dir');
  assert.equal(de.destTo('Alex', false), 'Zu Alex');
  assert.equal(de.destTo('Du', false), 'Zu Du');

  const fr = t.LOCALES.fr;
  assert.equal(fr.destTo('Alex', true), 'Chez toi');
  assert.equal(fr.destTo('Alex', false), 'Chez Alex');
  assert.equal(fr.destTo('Toi', false), 'Chez Toi');
});

/* --- locale helpers: spiderGaveBack(name, icon, fam, isYou) --- */

test('spiderGaveBack verb follows isYou in de/fr, en unchanged', () => {
  const { t } = makeEnv();
  const en = t.LOCALES.en;
  assert.equal(en.spiderGaveBack('Alex', '☀️', 'Sun', true), ' – Alex put back ☀️ Sun');
  assert.equal(en.spiderGaveBack('Alex', '☀️', 'Sun', false), ' – Alex put back ☀️ Sun');

  const de = t.LOCALES.de;
  assert.equal(de.spiderGaveBack('Alex', '☀️', 'Sonne', true), ' – Alex gabst ☀️ Sonne zurück');
  assert.equal(de.spiderGaveBack('Alex', '☀️', 'Sonne', false), ' – Alex gab ☀️ Sonne zurück');
  assert.equal(de.spiderGaveBack('Du', '☀️', 'Sonne', false), ' – Du gab ☀️ Sonne zurück');

  const fr = t.LOCALES.fr;
  assert.equal(fr.spiderGaveBack('Alex', '☀️', 'Soleil', true), ' – Alex as remis ☀️ Soleil dans la boîte');
  assert.equal(fr.spiderGaveBack('Alex', '☀️', 'Soleil', false), ' – Alex a remis ☀️ Soleil dans la boîte');
  assert.equal(fr.spiderGaveBack('Toi', '☀️', 'Soleil', false), ' – Toi a remis ☀️ Soleil dans la boîte');
});

/* --- locale helpers: spiderNoTrophy(name, isYou) --- */

test('spiderNoTrophy verb follows isYou in de/fr, en unchanged', () => {
  const { t } = makeEnv();
  const en = t.LOCALES.en;
  assert.equal(en.spiderNoTrophy('Alex', true), ' – Alex had no trophy to lose');
  assert.equal(en.spiderNoTrophy('Alex', false), ' – Alex had no trophy to lose');

  const de = t.LOCALES.de;
  assert.equal(de.spiderNoTrophy('Alex', true), ' – Alex hattest keine Trophäe zu verlieren');
  assert.equal(de.spiderNoTrophy('Alex', false), ' – Alex hatte keine Trophäe zu verlieren');
  assert.equal(de.spiderNoTrophy('Du', false), ' – Du hatte keine Trophäe zu verlieren');

  const fr = t.LOCALES.fr;
  assert.equal(fr.spiderNoTrophy('Alex', true), ' – Alex n’avais aucun Trophée à perdre');
  assert.equal(fr.spiderNoTrophy('Alex', false), ' – Alex n’avait aucun Trophée à perdre');
  assert.equal(fr.spiderNoTrophy('Toi', false), ' – Toi n’avait aucun Trophée à perdre');
});

/* --- new locale key / endonyms --- */

test('langMenu key exists in all three locales', () => {
  const { t } = makeEnv();
  assert.equal(t.LOCALES.en.langMenu, 'Language');
  assert.equal(t.LOCALES.de.langMenu, 'Sprache');
  assert.equal(t.LOCALES.fr.langMenu, 'Langue');
});

test('LANG_ENDONYMS holds the endonym of each language', () => {
  const { t } = makeEnv();
  assert.deepEqual(t.LANG_ENDONYMS, { en: 'English', de: 'Deutsch', fr: 'Français' });
});

/* --- live lang / L on the test handle --- */

test('t.lang and t.L track setLang (live getters, not snapshots)', () => {
  const { t } = makeEnv();
  t.setLang('en');
  assert.equal(t.lang, 'en');
  assert.equal(t.L, t.LOCALES.en);
  t.setLang('de');
  assert.equal(t.lang, 'de');
  assert.equal(t.L, t.LOCALES.de);
  t.setLang('fr');
  assert.equal(t.lang, 'fr');
  assert.equal(t.L, t.LOCALES.fr);
});

/* --- escapeHtml --- */

test('escapeHtml escapes & < > " and \'', () => {
  const { t } = makeEnv();
  assert.equal(typeof t.escapeHtml, 'function');
  const out = t.escapeHtml(`<a href="x" title='y'>&`);
  assert.ok(!/[<>"']/.test(out), `raw markup characters survive in: ${out}`);
  assert.match(out, /&lt;/);
  assert.match(out, /&gt;/);
  assert.match(out, /&quot;/);
  assert.match(out, /&(#39|#x27|apos);/);
  assert.match(out, /&amp;/);
  // & is escaped (first), so pre-escaped-looking text is not passed through.
  assert.equal(t.escapeHtml('&lt;'), '&amp;lt;');
  assert.equal(t.escapeHtml('Mimo Isle 123'), 'Mimo Isle 123');
});

/* --- familyName --- */

test('familyName returns the key itself for unknown keys, never throws', () => {
  const { t } = makeEnv();
  t.setLang('en');
  assert.equal(t.familyName('sun'), 'Sun');
  assert.equal(t.familyName('does-not-exist'), 'does-not-exist');

  t.setLang('de');
  assert.equal(t.familyName('sun'), 'Sonne');
  assert.equal(t.familyName('does-not-exist'), 'does-not-exist');
  // Canonical English names are never mutated by a language switch.
  assert.equal(t.FAMILIES.sun.name, 'Sun');

  t.setLang('fr');
  assert.equal(t.familyName('sun'), 'Soleil');
  assert.equal(t.familyName('does-not-exist'), 'does-not-exist');
  assert.equal(t.FAMILIES.sun.name, 'Sun');
});

/* --- bot pile choice --- */

function setupBotTurn(t, piles) {
  t.state.screen = 'game';
  t.state.mode = 'ai';
  t.state.phase = 'choosePile';
  t.state.turn = 1;
  t.state.players = [
    { key: 'you', name: 'You', short: 'You', avatar: '🦊', isAI: false, collection: [] },
    { key: 'bot', name: 'Mimo Bot', short: 'Bot', avatar: '🤖', isAI: true, collection: [] },
  ];
  t.state.piles = piles;
}

test('aiChoosePile/aiPileScores use only the visible side (sides[0])', () => {
  const { t } = makeEnv();
  // Visible: legendary Sun (pile 0) vs spider (pile 1). Hidden sides are the
  // opposite, so scoring hidden/best sides would flip the result.
  setupBotTurn(t, [
    [{ id: 0, sides: [{ kind: 'mimo', family: 'sun', legendary: true }, { kind: 'spider' }] }],
    [{ id: 1, sides: [{ kind: 'spider' }, { kind: 'mimo', family: 'leaf', legendary: false }] }],
  ]);
  const scores = t.aiPileScores();
  assert.equal(scores.length, 2);
  assert.ok(scores[0] > scores[1], `expected pile 0 to score higher, got ${scores}`);
  assert.equal(t.aiChoosePile(), 0);
  // Deterministic argmax (score gap >= 1), and piles are not consumed.
  for (let i = 0; i < 10; i++) assert.equal(t.aiChoosePile(), 0);
  assert.equal(t.state.piles[0].length, 1);
  assert.equal(t.state.piles[1].length, 1);
});

test('aiChoosePile is not hard-coded to pile 0 (swapped piles)', () => {
  const { t } = makeEnv();
  setupBotTurn(t, [
    [{ id: 1, sides: [{ kind: 'spider' }, { kind: 'mimo', family: 'leaf', legendary: false }] }],
    [{ id: 0, sides: [{ kind: 'mimo', family: 'sun', legendary: true }, { kind: 'spider' }] }],
  ]);
  const scores = t.aiPileScores();
  assert.ok(scores[1] > scores[0], `expected pile 1 to score higher, got ${scores}`);
  assert.equal(t.aiChoosePile(), 1);
});

test('empty pile scores -Infinity and is never chosen over a non-empty pile', () => {
  const { t } = makeEnv();
  const top = { id: 0, sides: [{ kind: 'mimo', family: 'sun', legendary: true }, { kind: 'spider' }] };

  setupBotTurn(t, [[top], []]);
  let scores = t.aiPileScores();
  assert.equal(scores[1], -Infinity);
  assert.ok(scores[0] > scores[1]);
  assert.equal(t.aiChoosePile(), 0);

  setupBotTurn(t, [[], [top]]);
  scores = t.aiPileScores();
  assert.equal(scores[0], -Infinity);
  assert.ok(scores[1] > scores[0]);
  assert.equal(t.aiChoosePile(), 1);

  setupBotTurn(t, [[], []]);
  assert.deepEqual([t.aiPileScores()[0], t.aiPileScores()[1]], [-Infinity, -Infinity]);
});

const mimoSide = (family, legendary = false) => ({ kind: 'mimo', family, legendary });
const spiderSide = () => ({ kind: 'spider' });

test('aiSpiderValue values the real thief-rule star swing, not just spider counts', () => {
  const { t } = makeEnv();
  const empty = t.countCollection([]);

  // Bot is ahead 1-0 in spiders (would be thief): giving the opponent a
  // spider ties the count and avoids losing the bot's Sun trophy.
  const botTrophy = t.countCollection([mimoSide('sun'), spiderSide()]);
  const oppTrophy = t.countCollection([mimoSide('shell')]);
  const tiedNoTrophies = t.aiSpiderValue(empty, empty);
  const saveOwnTrophy = t.aiSpiderValue(botTrophy, oppTrophy);
  assert.ok(saveOwnTrophy > tiedNoTrophies,
    'breaking a spider tie to save a trophy must be worth more than a spider with no trophy at stake');
  assert.ok(saveOwnTrophy > 3);

  // Tied 0-0 spiders: handing over a spider makes the opponent the thief.
  const tieWithOppTrophy = t.aiSpiderValue(t.countCollection([mimoSide('sun')]), oppTrophy);
  assert.ok(tieWithOppTrophy > tiedNoTrophies);
  assert.ok(tieWithOppTrophy < saveOwnTrophy,
    'saving the bot\'s own 4-star trophy is worth more than stealing the opponent\'s 2-star one');

  // If the opponent is already the thief, another spider is only a small cushion.
  const botFamilies = t.countCollection([mimoSide('leaf'), mimoSide('sun')]);
  const oppShellTrophy = t.countCollection([mimoSide('shell')]);
  const alreadyOppThief = t.countCollection([mimoSide('shell'), spiderSide()]);
  const cushion = t.aiSpiderValue(botFamilies, alreadyOppThief);
  assert.ok(cushion > tiedNoTrophies);
  assert.ok(cushion < t.aiSpiderValue(botFamilies, oppShellTrophy));
});

test('aiChooseSide dumps a spider when it avoids a trophy loss; aiPileScores shares the value', () => {
  const { t } = makeEnv();
  setupBotTurn(t, [
    [{ id: 0, sides: [spiderSide(), mimoSide('leaf')] }],
    [{ id: 1, sides: [mimoSide('leaf'), spiderSide()] }],
  ]);
  // Bot (player 1) has a Sun trophy and one spider; opponent has a huge Leaf
  // lead (so the Leaf side is nearly worthless) and no spiders.
  t.state.players[1].collection = [mimoSide('sun'), spiderSide()];
  t.state.players[0].collection = Array.from({ length: 5 }, () => mimoSide('leaf'));

  const mine = t.countCollection(t.state.players[1].collection);
  const theirs = t.countCollection(t.state.players[0].collection);
  const spiderValue = t.aiSpiderValue(mine, theirs);
  const leafValue = t.aiSideValue(mimoSide('leaf'), mine, theirs);
  assert.ok(spiderValue - leafValue > 1.6 + 1.4,
    `expected a decisive spider preference, got spider=${spiderValue} leaf=${leafValue}`);

  const scores = t.aiPileScores();
  assert.equal(scores[0], spiderValue);
  assert.equal(scores[1], leafValue);
  assert.equal(t.aiChoosePile(), 0);

  // Same card in hand: even with worst-case noise the bot picks the spider.
  for (let i = 0; i < 20; i++) {
    assert.equal(t.aiChooseSide({ id: 0, sides: [mimoSide('leaf'), spiderSide()] }, 1), 1);
    assert.equal(t.aiChooseSide({ id: 0, sides: [spiderSide(), mimoSide('leaf')] }, 1), 0);
  }
});

/* --- vibrate --- */

test('vibrate forwards the pattern and returns true when sound is on', () => {
  const calls = [];
  const env = makeEnv({ vibrate: (pattern) => { calls.push(pattern); return true; } });
  const { t } = env;
  t.state.sound = true;
  assert.equal(t.vibrate(120), true);
  assert.deepEqual(calls, [120]);
  assert.equal(t.vibrate([80, 40, 80]), true);
  assert.deepEqual(calls, [120, [80, 40, 80]]);
});

test('vibrate returns false and stays silent when sound is off', () => {
  const calls = [];
  const env = makeEnv({ vibrate: (pattern) => { calls.push(pattern); return true; } });
  const { t } = env;
  t.state.sound = false;
  assert.equal(t.vibrate(120), false);
  assert.equal(t.vibrate([80, 40, 80]), false);
  assert.deepEqual(calls, []);
});

test('vibrate returns false when navigator.vibrate is unavailable', () => {
  for (const vibrate of [undefined, null]) {
    const env = makeEnv({ vibrate });
    const { t } = env;
    assert.equal(typeof env.navigator.vibrate, 'undefined');
    t.state.sound = true;
    assert.equal(t.vibrate(120), false);
  }
});

/* --- announce --- */

test('announce sets the text of the persistent #sr-live element', () => {
  const env = makeEnv();
  const { t } = env;
  const el = env.document.getElementById('sr-live');
  t.announce('Mimo Bot is thinking');
  assert.equal(el.textContent, 'Mimo Bot is thinking');
  assert.equal(env.document.getElementById('sr-live'), el);
  t.announce('Your turn');
  assert.equal(el.textContent, 'Your turn');
});

test('announce is guarded when #sr-live is absent', () => {
  const env = makeEnv();
  const { t } = env;
  env.document.getElementById = () => null;
  assert.doesNotThrow(() => t.announce('Your turn'));
});

/* --- prefs / storage --- */

test('loadPrefs returns {} for missing or corrupted JSON', () => {
  const env = makeEnv();
  const { t } = env;
  env.storage.delete('mimo.prefs');
  assert.deepEqual(t.loadPrefs(), {});

  env.storage.set('mimo.prefs', '{not valid json');
  assert.deepEqual(t.loadPrefs(), {});

  env.storage.set('mimo.prefs', JSON.stringify({ lang: 'de', sound: false }));
  assert.deepEqual(t.loadPrefs(), { lang: 'de', sound: false });
});

test('savePrefs/loadPrefs round-trip through env.storage', () => {
  const env = makeEnv();
  const { t } = env;
  t.setLang('fr');
  t.state.sound = false;
  t.savePrefs();
  const raw = env.storage.get('mimo.prefs');
  assert.equal(typeof raw, 'string');
  assert.deepEqual(JSON.parse(raw), { lang: 'fr', sound: false });
  assert.deepEqual(t.loadPrefs(), { lang: 'fr', sound: false });
});

/* --- AI job semantics (stubbed on the live Mimo object) --- */

test('pauseAI keeps aiJob but clears aiTimer', () => {
  const env = makeEnv();
  const { t } = env;
  const M = env.window.Mimo;
  let ran = 0;
  const job = { fn: () => { ran++; }, ms: 123 };
  M.aiJob = job;
  M.aiTimer = 456;
  t.pauseAI();
  assert.equal(M.aiJob, job);
  assert.equal(M.aiTimer, null);
  assert.equal(ran, 0);
});

test('clearAI clears both aiJob and aiTimer', () => {
  const env = makeEnv();
  const { t } = env;
  const M = env.window.Mimo;
  const job = { fn: () => {}, ms: 123 };
  M.aiJob = job;
  M.aiTimer = 456;
  t.clearAI();
  assert.equal(M.aiJob, null);
  assert.equal(M.aiTimer, null);
});
