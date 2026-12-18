// SPDX-License-Identifier: GPL-3.0-or-later
/* UX contract tests: startLocal emoji, per-mode coach marks, thinking
   bubble, destination arrows, end-screen/confetti gating, shelf-mini,
   and keyboard shortcuts. Targets the merged UX contract; on a tree
   without those JS changes the affected tests are expected to fail. */
const test = require('node:test');
const assert = require('node:assert');
const { makeEnv } = require('./helpers');

const mimo = (family, legendary = false) => ({ kind: 'mimo', family, legendary });
const spider = () => ({ kind: 'spider' });

function appHTML(env) {
  return env.document.getElementById('app').innerHTML;
}

function countOccurrences(haystack, needle) {
  return haystack.split(needle).length - 1;
}

function dispatchKeydown(env, props) {
  const entries = env.listeners.filter(l => l.type === 'keydown' && typeof l.fn === 'function');
  assert.ok(entries.length, 'expected a captured document keydown listener (env.listeners)');
  let prevented = false;
  const event = {
    key: '',
    shiftKey: false,
    ctrlKey: false,
    metaKey: false,
    altKey: false,
    repeat: false,
    target: { closest: () => null, matches: () => false, tagName: 'BODY' },
    preventDefault: () => { prevented = true; },
    ...props,
  };
  // Fire every captured keydown listener, as a real key event would.
  for (const entry of entries) entry.fn(event);
  return prevented;
}

/* --- helpers: listener capture --- */

test('helpers capture document listeners as env.listeners', () => {
  const env = makeEnv();
  assert.ok(Array.isArray(env.listeners));
  assert.ok(env.listeners.some(l => l.type === 'keydown' && typeof l.fn === 'function'));
  assert.ok(env.listeners.some(l => l.type === 'click' && typeof l.fn === 'function'));
});

/* --- startLocal emoji --- */

test('startLocal starts with the two-players emoji in all locales', () => {
  const { t } = makeEnv();
  for (const lang of ['en', 'de', 'fr']) {
    assert.ok(t.LOCALES[lang].startLocal.startsWith('👥'),
      `${lang} startLocal should start with 👥, got: ${t.LOCALES[lang].startLocal}`);
  }
});

/* --- coachSeen / markCoachSeen (per mode, legacy fallback) --- */

test('coachSeen respects the legacy key for both modes', () => {
  const env = makeEnv();
  const { t } = env;
  env.storage.set('mimo.coachSeen', '1');
  assert.equal(t.coachSeen('ai'), true);
  assert.equal(t.coachSeen('local'), true);
  t.state.mode = 'ai';
  assert.equal(t.coachSeen(), true);
  t.state.mode = 'local';
  assert.equal(t.coachSeen(), true);
});

test('markCoachSeen is per-mode and defaults to state.mode', () => {
  const env = makeEnv();
  const { t } = env;

  env.storage.clear();
  assert.equal(t.coachSeen('ai'), false);
  assert.equal(t.coachSeen('local'), false);
  t.markCoachSeen('ai');
  assert.ok(env.storage.has('mimo.coachSeen.ai'), 'expected mimo.coachSeen.ai storage key');
  assert.equal(t.coachSeen('ai'), true);
  assert.equal(t.coachSeen('local'), false);
  t.state.mode = 'ai';
  assert.equal(t.coachSeen(), true);
  t.state.mode = 'local';
  assert.equal(t.coachSeen(), false);

  env.storage.clear();
  t.state.mode = 'local';
  t.markCoachSeen();
  assert.ok(env.storage.has('mimo.coachSeen.local'), 'expected mimo.coachSeen.local storage key');
  assert.equal(t.coachSeen('local'), true);
  assert.equal(t.coachSeen('ai'), false);
  assert.equal(t.coachSeen(), true);
});

test('newGame only shows the coach when unseen for that mode', () => {
  const env = makeEnv();
  const { t } = env;

  // Seen for ai only: ai game gets no coach, local game still does.
  env.storage.clear();
  env.storage.set('mimo.coachSeen.ai', '1');
  t.newGame('ai');
  assert.equal(t.state.coach, null);
  t.state.startChoice = false;

  env.storage.clear();
  env.storage.set('mimo.coachSeen.ai', '1');
  t.newGame('local');
  assert.equal(t.state.coach, 'pile');
  t.state.startChoice = false;

  // Seen for local only: local game gets no coach.
  env.storage.clear();
  env.storage.set('mimo.coachSeen.local', '1');
  t.newGame('local');
  assert.equal(t.state.coach, null);
  t.state.startChoice = false;

  // Legacy key counts as seen for both modes.
  env.storage.clear();
  env.storage.set('mimo.coachSeen', '1');
  t.newGame('ai');
  assert.equal(t.state.coach, null);
  t.newGame('local');
  assert.equal(t.state.coach, null);
  t.state.startChoice = false;

  // Nothing seen: coach shows.
  env.storage.clear();
  t.newGame('ai');
  assert.equal(t.state.coach, 'pile');
});

/* --- thinking bubble --- */

test('thinking bubble shows only on the bot turn in ai mode', () => {
  const env = makeEnv();
  const { t } = env;
  t.newGame('ai');
  t.state.startChoice = false;

  const bubble = '<span class="thinking-bubble" aria-hidden="true">💭</span>';

  t.state.turn = 1;
  t.state.phase = 'choosePile';
  t.render();
  assert.ok(appHTML(env).includes(bubble), 'expected thinking bubble on bot choosePile turn');

  t.state.phase = 'chooseSide';
  t.render();
  assert.ok(appHTML(env).includes(bubble), 'expected thinking bubble on bot chooseSide turn');

  t.state.turn = 0;
  t.state.phase = 'choosePile';
  t.render();
  assert.ok(!appHTML(env).includes('thinking-bubble'), 'no thinking bubble on the human turn');
});

/* --- destination arrows --- */

test('destination arrows point down to player 0 and up to player 1', () => {
  const env = makeEnv();
  const { t } = env;
  t.newGame('local');
  t.state.startChoice = false;
  t.state.screen = 'game';
  t.state.turn = 0;
  t.state.phase = 'chooseSide';
  t.state.rulesOpen = false;
  t.state.langMenuOpen = false;
  t.state.pending = { card: { id: 0, sides: [mimo('sun'), spider()] } };
  t.render();
  const html = appHTML(env);
  // Mimo side goes to self (idx 0, bottom panel); spider side goes to idx 1 (top panel).
  assert.ok(html.includes('dest-arrow down'), `expected dest-arrow down in: ${html.slice(0, 500)}`);
  assert.ok(html.includes('dest-arrow up'), `expected dest-arrow up in: ${html.slice(0, 500)}`);
});

/* --- end screen --- */

test('end screen has no modal-x home button but keeps play-again', () => {
  const env = makeEnv();
  const { t } = env;
  t.newGame('local');
  t.state.startChoice = false;
  t.state.players[0].collection = [mimo('sun', true), mimo('sun')];
  t.state.players[1].collection = [mimo('sun')];
  t.finishGame();
  assert.equal(t.state.final.done, true);
  const html = appHTML(env);
  assert.ok(!html.includes('modal-x'), 'end screen must not contain a modal-x button');
  assert.ok(html.includes('play-again'));
});

/* --- confetti gating --- */

function aiFinishConfettiCalls(winnerIdx) {
  const env = makeEnv({ reducedMotion: false });
  const { t } = env;
  t.newGame('ai');
  t.state.startChoice = false;
  // No spiders, so finishGame goes straight to completeFinal deterministically.
  if (winnerIdx === 0) {
    t.state.players[0].collection = [mimo('sun', true), mimo('sun')];
    t.state.players[1].collection = [mimo('sun')];
  } else {
    t.state.players[0].collection = [mimo('sun')];
    t.state.players[1].collection = [mimo('sun', true), mimo('sun')];
  }
  const original = env.window.Mimo.launchConfetti;
  const calls = [];
  env.window.Mimo.launchConfetti = (...args) => { calls.push(args); };
  try {
    t.finishGame();
  } finally {
    env.window.Mimo.launchConfetti = original;
  }
  assert.equal(t.state.final.done, true);
  assert.equal(t.state.final.winner, winnerIdx);
  return calls;
}

test('confetti launches when the human wins in ai mode', () => {
  const calls = aiFinishConfettiCalls(0);
  assert.equal(calls.length, 1);
});

test('confetti does not launch when the bot wins in ai mode', () => {
  const calls = aiFinishConfettiCalls(1);
  assert.equal(calls.length, 0);
});

/* --- shelf-mini --- */

test('topbar shelf-mini always renders exactly five mini trophies', () => {
  const env = makeEnv();
  const { t } = env;
  t.newGame('local');
  const html = appHTML(env);
  assert.ok(html.includes('<div class="shelf-mini" aria-hidden="true">'),
    'expected shelf-mini div in the topbar markup');
  assert.equal(countOccurrences(html, 'mini-trophy'), 5);
});

/* --- keyboard shortcuts --- */

test("keyboard '1' draws pile 0 for a human in choosePile", () => {
  const env = makeEnv();
  const { t } = env;
  t.newGame('local');
  t.state.startChoice = false;
  t.state.turn = 0;
  t.state.phase = 'choosePile';
  t.state.pending = null;
  t.state.rulesOpen = false;
  t.state.langMenuOpen = false;
  const pileLength = t.state.piles[0].length;
  dispatchKeydown(env, { key: '1' });
  assert.equal(t.state.phase, 'chooseSide');
  assert.ok(t.state.pending, 'expected a pending card after drawing');
  assert.equal(t.state.pending.pileIdx, 0);
  assert.equal(t.state.piles[0].length, pileLength - 1);
});

test("keyboard '1' is a no-op on the AI turn", () => {
  const env = makeEnv();
  const { t } = env;
  t.newGame('ai');
  t.state.startChoice = false;
  t.state.turn = 1;
  t.state.phase = 'choosePile';
  t.state.pending = null;
  t.state.rulesOpen = false;
  t.state.langMenuOpen = false;
  const pileLength = t.state.piles[0].length;
  dispatchKeydown(env, { key: '1' });
  assert.equal(t.state.phase, 'choosePile');
  assert.equal(t.state.pending, null);
  assert.equal(t.state.piles[0].length, pileLength);
});

test('keyboard ArrowRight/ArrowLeft focus the choose-side buttons', () => {
  const env = makeEnv();
  const { t } = env;
  t.newGame('local');
  t.state.startChoice = false;
  t.state.turn = 0;
  t.state.phase = 'chooseSide';
  t.state.rulesOpen = false;
  t.state.langMenuOpen = false;
  t.state.pending = { card: { id: 0, sides: [mimo('sun'), spider()] }, pileIdx: 0 };

  const focused = [];
  const buttons = {
    0: { dataset: { action: 'choose-side', side: '0' }, focus: () => focused.push(0) },
    1: { dataset: { action: 'choose-side', side: '1' }, focus: () => focused.push(1) },
  };
  const fakeQuerySelector = (selector) => {
    if (typeof selector !== 'string') return null;
    if (selector.includes('data-side="1"')) return buttons[1];
    if (selector.includes('data-side="0"')) return buttons[0];
    return null;
  };
  env.document.querySelector = fakeQuerySelector;
  env.document.getElementById('app').querySelector = fakeQuerySelector;
  env.document.querySelectorAll = (selector) => {
    if (typeof selector !== 'string' || !selector.includes('choose-side')) return [];
    if (selector.includes('data-side="1"')) return [buttons[1]];
    if (selector.includes('data-side="0"')) return [buttons[0]];
    return [buttons[0], buttons[1]];
  };

  const preventedRight = dispatchKeydown(env, { key: 'ArrowRight' });
  assert.deepEqual(focused, [1]);
  assert.equal(preventedRight, true);

  focused.length = 0;
  const preventedLeft = dispatchKeydown(env, { key: 'ArrowLeft' });
  assert.deepEqual(focused, [0]);
  assert.equal(preventedLeft, true);
});

/* --- trophy (end) screen: mini mimos, win headline, trophy animation --- */

test('win headlines carry no celebration emoji in any locale', () => {
  const { t } = makeEnv();
  for (const lang of ['en', 'de', 'fr']) {
    assert.ok(!t.LOCALES[lang].winYou.includes('🎉'), `${lang} winYou still has emoji`);
    assert.ok(!t.LOCALES[lang].winOther('X').includes('🎉'), `${lang} winOther still has emoji`);
  }
  assert.equal(t.LOCALES.en.winYou, 'You win!');
  assert.equal(t.LOCALES.de.winYou, 'Du gewinnst!');
  assert.equal(t.LOCALES.fr.winYou, 'Tu gagnes !');
});

test('trophy screen shows one mini mimo per collected mimo per family', () => {
  const env = makeEnv();
  const { t } = env;
  t.newGame('local');
  t.state.startChoice = false;
  t.state.players[0].collection = [mimo('sun', true), mimo('sun'), mimo('moon'), spider()];
  t.state.players[1].collection = [mimo('sun'), mimo('leaf'), mimo('leaf'), spider()];
  t.finishGame();
  const html = appHTML(env);
  // 3 mimo figures for P1 (sun x2 figures + moon; spider excluded) + 3 for P2.
  // Needles avoid matching the cmp-minis / cmp-mini-side container classes.
  assert.equal(countOccurrences(html, 'cmp-mini"') + countOccurrences(html, 'cmp-mini legend'), 6);
  assert.equal(countOccurrences(html, 'cmp-mini legend'), 1);
  assert.ok(!html.includes('🎉'), 'end screen must not contain the celebration emoji');
});

test('only the big crown loops; small row trophies are not bob-animated', () => {
  const fs = require('node:fs');
  const path = require('node:path');
  const css = fs.readFileSync(path.join(__dirname, '..', 'css', 'styles.css'), 'utf8');
  assert.ok(css.includes('@keyframes crownBob'), 'crown bob keyframes missing');
  assert.ok(!css.includes('trophyBob'), 'small row trophies must not loop-animate');
  assert.ok(css.includes('.cmp-row.stolen .cmp-cup'), 'stolen trophy rule missing');
  assert.ok(css.includes('grayscale(.7)'), 'stolen trophy must be greyscale');
});

test('trophy hero marks the winner and shows readable star meter and family cups', () => {
  const env = makeEnv();
  const { t } = env;
  t.newGame('local');
  t.state.startChoice = false;
  t.state.players[0].collection = [mimo('sun', true), mimo('moon')];
  t.state.players[1].collection = [mimo('leaf')];
  t.finishGame();
  const html = appHTML(env);
  // P0 wins sun (4) + moon (4) = 8 stars, P1 wins leaf (2) = 2 stars.
  assert.ok(html.includes('class="final-hero has-winner"'));
  assert.ok(html.includes('class="fh-player p0 win'));
  assert.ok(html.includes('class="fh-player p1 lose'));
  assert.equal(countOccurrences(html, 'class="fh-meter"'), 2);
  // Only earned stars are rendered (8 + 2), never empty/grey scale cells.
  assert.equal(countOccurrences(html, 'class="fh-star"'), 10);
  assert.ok(!html.includes('fh-star on'));
  assert.equal(countOccurrences(html, 'class="fh-cup"'), 3);
  assert.equal(countOccurrences(html, 'class="fh-cup stolen"'), 0);
});

test('spider summary shows pips, thief mark, stolen event and stolen row story', () => {
  const env = makeEnv();
  const { t } = env;
  t.newGame('ai');
  t.state.players[0].collection = [mimo('sun')];
  t.state.players[1].collection = [mimo('moon'), spider(), spider()];
  t.finishGame();
  const html = appHTML(env);
  // Bot (P1) has 2 spiders vs 0, is thief and loses its Moon trophy.
  assert.ok(html.includes('class="spider-summary has-stolen"'));
  assert.ok(html.includes('class="spider-side p0"'));
  assert.ok(html.includes('class="spider-side p1 thief"'));
  assert.equal(countOccurrences(html, 'class="spider-pip"'), 2);
  assert.equal(countOccurrences(html, 'class="spider-event-spider"'), 1);
  assert.equal(countOccurrences(html, 'class="spider-event-cup"'), 1);
  assert.equal(countOccurrences(html, 'class="spider-event-box"'), 1);
  assert.equal(countOccurrences(html, 'class="cmp-row p1-won stolen"'), 1);
  assert.equal(countOccurrences(html, 'class="cmp-stolen"'), 1);
  assert.equal(countOccurrences(html, 'class="stolen-spider"'), 1);
  assert.equal(countOccurrences(html, 'class="fh-cup stolen"'), 1);
  assert.equal(countOccurrences(html, 'class="fh-cup"'), 1);
  // The human keeps Sun (4); the bot's stolen Moon adds no earned stars.
  assert.equal(countOccurrences(html, 'class="fh-star"'), 4);
});

test('family rows keep the minis instead of duplicating counts or a colour scale', () => {
  const env = makeEnv();
  const { t } = env;
  t.newGame('local');
  t.state.startChoice = false;
  t.state.players[0].collection = [mimo('sun'), mimo('moon')];
  t.state.players[1].collection = [mimo('sun')];
  t.finishGame();
  const html = appHTML(env);
  assert.ok(!html.includes('cmp-track'), 'per-family colour scale must be gone');
  assert.ok(!html.includes('cmp-seg'), 'per-family scale segments must be gone');
  assert.ok(!html.includes('<span class="cmp-n">'), 'per-family numbers must be gone');
  // The accessible duel label still spells out both totals.
  assert.ok(html.includes('aria-label='), 'duel must keep its accessible label');
});

test('picker finger keeps an animated inner hand', () => {
  const env = makeEnv();
  const { t } = env;
  t.newGame('local');
  t.state.startChoice = false;
  t.state.coach = null;
  t.drawFromPile(0);
  const html = appHTML(env);
  assert.ok(html.includes('class="picker-finger"'));
  assert.ok(html.includes('class="pf-hand"'));
  const fs = require('node:fs');
  const path = require('node:path');
  const css = fs.readFileSync(path.join(__dirname, '..', 'css', 'styles.css'), 'utf8');
  assert.ok(/\.pf-hand\s*\{[^}]*animation:\s*fingerSwing/.test(css), 'hand must own the swing animation');
  assert.ok(css.includes('@keyframes fingerSwing'));
});

test('spider tie uses equals and no thief/steal visuals; no-trophy thief shows empty cup', () => {
  const env = makeEnv();
  const { t } = env;
  t.newGame('ai');
  t.state.players[0].collection = [mimo('shell'), spider()];
  t.state.players[1].collection = [mimo('leaf'), spider()];
  t.finishGame();
  let html = appHTML(env);
  assert.ok(html.includes('class="spider-summary no-thief"'));
  assert.ok(!html.includes('spider-side p0 thief'));
  assert.ok(!html.includes('spider-side p1 thief'));
  assert.equal(countOccurrences(html, 'class="spider-eq"'), 1);
  assert.ok(!html.includes('cmp-stolen'));

  const env2 = makeEnv();
  const t2 = env2.t;
  t2.newGame('ai');
  t2.state.players[0].collection = [spider(), spider()];
  t2.state.players[1].collection = [mimo('sun')];
  t2.finishGame();
  html = appHTML(env2);
  assert.ok(html.includes('class="spider-side p0 thief"'));
  assert.equal(countOccurrences(html, 'class="spider-event-empty"'), 1);
  assert.ok(!html.includes('class="cmp-stolen"'));
});

test('tied family rows show the equals glyph alongside the tie label', () => {
  const env = makeEnv();
  const { t } = env;
  t.newGame('ai');
  t.state.players[0].collection = [mimo('sun'), mimo('moon')];
  t.state.players[1].collection = [mimo('sun'), mimo('moon')];
  t.finishGame();
  const html = appHTML(env);
  assert.equal(countOccurrences(html, 'class="cmp-badge none"'), 5);
  assert.equal(countOccurrences(html, 'class="cmp-eq"'), 5);
  assert.equal(countOccurrences(html, 'class="cmp-row tied"'), 5);
});
