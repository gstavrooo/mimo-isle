'use strict';

/* ============================================================
   State
   ============================================================ */
M.state = {
  screen: 'start',      // start | game
  mode: 'ai',           // ai | local
  players: [],
  piles: [[], []],
  turn: 0,
  phase: 'idle',        // idle | choosePile | chooseSide | gameover
  pending: null,
  rulesOpen: false,
  coach: null,          // one-time visual onboarding: 'pile' | 'side' | null
  startChoice: false,   // local mode: youngest player starts
  tieChoice: false,     // official tie-break: youngest player wins
  final: null,
  steal: null,
  sound: true,
};

M.aiTimer = null;
M.aiJob = null;      // delayed bot move, kept while the rules popup is open
M.confettiCanvas = null;
M.confettiRaf = 0;
M.flyingCards = new Set();

/* ============================================================
   Small helpers
   ============================================================ */
M.shuffle = function (a) {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

M.buildDeck = function buildDeck () {
  const sides = [];
  for (const fam of M.FAMILY_KEYS) {
    for (let i = 0; i < 12; i++) sides.push({ kind: 'mimo', family: fam, legendary: false });
    sides.push({ kind: 'mimo', family: fam, legendary: true });
  }
  for (let i = 0; i < 7; i++) sides.push({ kind: 'spider' });

  let cards;
  do {
    M.shuffle(sides);
    cards = [];
    for (let i = 0; i < sides.length; i += 2) {
      cards.push({ id: cards.length, sides: [sides[i], sides[i + 1]] });
    }
  } while (cards.some(c => {
    const [a, b] = c.sides;
    if (a.kind === 'spider' && b.kind === 'spider') return true;
    return a.kind === 'mimo' && b.kind === 'mimo' &&
      a.family === b.family && a.legendary === b.legendary;
  }));
  return M.shuffle(cards);
};

M.countCollection = function (coll) {
  const families = Object.fromEntries(M.FAMILY_KEYS.map(f => [f, 0]));
  let spiders = 0;
  for (const s of coll) {
    if (s.kind === 'spider') spiders++;
    else families[s.family] += s.legendary ? 2 : 1;
  }
  return { families, spiders };
};

M.clearAI = function () {
  clearTimeout(M.aiTimer);
  M.aiTimer = null;
  M.aiJob = null;
};

M.scheduleAI = function (fn, ms) {
  M.clearAI();
  M.aiJob = { fn, ms };
  M.aiTimer = setTimeout(M.runAI, ms);
};

M.runAI = function () {
  M.aiTimer = null;
  const job = M.aiJob;
  M.aiJob = null;
  if (!job) return;
  /* The rules popup may have opened after the timer was queued: keep the job. */
  if (M.state.rulesOpen) { M.aiJob = job; return; }
  job.fn();
};

/* Keep the bot from moving while the rules popup covers the board. */
M.pauseAI = function () {
  clearTimeout(M.aiTimer);
  M.aiTimer = null;
};

M.resumeAI = function () {
  if (M.aiJob && !M.aiTimer && !M.state.rulesOpen) {
    const job = M.aiJob;
    M.aiJob = null;
    M.scheduleAI(job.fn, job.ms);
  }
};

M.syncPlayerNames = function () {
  for (const p of M.state.players) {
    p.name = M.L.names[p.key];
    p.short = M.L.short[p.key];
  }
};

M.loadPrefs = function () {
  try {
    const raw = localStorage.getItem('mimo.prefs');
    return raw ? JSON.parse(raw) : {};
  } catch (e) {
    return {};
  }
};

M.savePrefs = function () {
  try {
    localStorage.setItem('mimo.prefs', JSON.stringify({ lang: M.lang, sound: M.state.sound }));
  } catch (e) {
    /* Storage may be blocked (e.g. private mode); the game still works. */
  }
};

/* One-time onboarding: show the big finger only on the very first game. */
M.coachSeen = function () {
  try { return localStorage.getItem('mimo.coachSeen') === '1'; } catch (e) { return true; }
};
M.markCoachSeen = function () {
  try { localStorage.setItem('mimo.coachSeen', '1'); } catch (e) { /* ignore */ }
};

M.setLang = function (next) {
  M.lang = next;
  M.L = M.LOCALES[next];
  document.documentElement.lang = next;
  document.title = M.L.docTitle;
  M.syncPlayerNames();
  M.savePrefs();
  M.render();
};

M.cardAria = function (side) {
  return side.kind === 'spider'
    ? M.L.spiderLabel
    : M.L.cardLabel(M.familyName(side.family), !!side.legendary);
};

/* ============================================================
   Sound (tiny WebAudio synth)
   ============================================================ */
let actx = null;
M.ensureAudio = function () {
  if (!actx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (AC) actx = new AC();
  }
  if (actx && actx.state === 'suspended') actx.resume();
};
M.tone = function (freq, start, dur, type = 'sine', vol = 0.06) {
  if (!M.state.sound || !actx) return;
  const o = actx.createOscillator();
  const g = actx.createGain();
  o.type = type;
  o.frequency.value = freq;
  o.connect(g);
  g.connect(actx.destination);
  const t = actx.currentTime + start;
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(vol, t + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.start(t);
  o.stop(t + dur + 0.02);
};
M.playSound = function (name) {
  if (!M.state.sound) return;
  M.ensureAudio();
  switch (name) {
    case 'draw':
      M.tone(520, 0, .08, 'triangle', .05);
      M.tone(660, .06, .08, 'triangle', .04);
      break;
    case 'mimo':
      M.tone(523, 0, .1, 'sine', .06);
      M.tone(659, .09, .12, 'sine', .06);
      break;
    case 'turn':
      M.tone(659, 0, .1, 'sine', .04);
      M.tone(880, .08, .14, 'sine', .04);
      break;
    case 'legendary':
      [784, 988, 1175, 1568].forEach((f, i) => M.tone(f, i * .08, .18, 'triangle', .05));
      break;
    case 'spider':
      M.tone(220, 0, .18, 'sawtooth', .035);
      M.tone(180, .12, .22, 'sawtooth', .035);
      break;
    case 'trophy':
      [523, 659, 784, 1047].forEach((f, i) => M.tone(f, i * .1, .25, 'sine', .05));
      break;
    case 'win':
      [523, 659, 784, 1047, 1319].forEach((f, i) => M.tone(f, i * .12, .3, 'triangle', .06));
      break;
    case 'lose':
      M.tone(392, 0, .2, 'sine', .05);
      M.tone(330, .15, .3, 'sine', .05);
      break;
  }
};

/* ============================================================
   Screen rendering
   ============================================================ */
M.app = document.getElementById('app');

M.render = function () {
  let html = '';
  if (M.state.screen === 'start') {
    html = M.startScreenHTML();
  } else {
    html = M.gameScreenHTML();
    html += M.choiceModalHTML();
    html += M.stealModalHTML();
    html += M.endScreenHTML();
    html += M.tieChoiceHTML();
    html += M.startChoiceHTML();
  }
  html += M.rulesModalHTML();
  const view = M.captureViewState();
  M.app.innerHTML = html;
  M.focusTopOverlay();
  M.restoreViewState(view);
  M.syncScrollCues();
};

/* Show the bouncing ↓ only while the dialog still has content below the fold. */
M.syncScrollCues = function () {
  document.querySelectorAll('.overlay').forEach(o => {
    const cue = o.querySelector('.scroll-cue');
    if (!cue) return;
    const more = o.scrollHeight - o.scrollTop - o.clientHeight > 12;
    cue.classList.toggle('show', more);
  });
};

document.addEventListener('scroll', () => M.syncScrollCues(), true);
window.addEventListener('resize', () => M.syncScrollCues());

/* A full re-render replaces the DOM, so remember open <details> and scroll positions. */
M.captureViewState = function () {
  return {
    details: Array.from(document.querySelectorAll('details')).map(d => d.open),
    overlays: Array.from(document.querySelectorAll('.overlay')).map(o => {
      const m = o.querySelector('.modal');
      return {
        key: m ? (m.getAttribute('aria-labelledby') || '') : '',
        top: o.scrollTop,
        modalTop: m ? m.scrollTop : 0,
      };
    }),
  };
};

M.restoreViewState = function (view) {
  if (!view) return;
  document.querySelectorAll('details').forEach((d, i) => {
    if (i < view.details.length) d.open = view.details[i];
  });
  document.querySelectorAll('.overlay').forEach((o, i) => {
    const saved = view.overlays[i];
    if (!saved) return;
    const m = o.querySelector('.modal');
    const key = m ? (m.getAttribute('aria-labelledby') || '') : '';
    if (key !== saved.key) return;
    o.scrollTop = saved.top;
    if (m) m.scrollTop = saved.modalTop;
  });
};

M.focusTopOverlay = function () {
  const overlays = Array.from(document.querySelectorAll('.overlay'));
  if (!overlays.length) return;
  const modal = overlays[overlays.length - 1].querySelector('.modal');
  if (!modal || modal.contains(document.activeElement)) return;
  const focusable = modal.querySelectorAll('button:not([disabled]), summary, a[href], [tabindex]:not([tabindex="-1"])');
  if (focusable.length) focusable[0].focus();
};

/* Most valuable first, so the biggest Mimo is also the best trophy. */
M.familiesByValue = function () {
  return [...M.FAMILY_ORDER];
};

M.startScreenHTML = function () {
  return `<div class="screen start-screen">
    <div class="corner-actions">
      <button class="icon-btn lang-btn" data-action="lang" title="${M.langTitle()}" aria-label="${M.langTitle()}"><span aria-hidden="true">🌐</span> ${M.lang.toUpperCase()}</button>
      <button class="icon-btn" data-action="sound" title="${M.L.soundTitle}" aria-label="${M.L.soundTitle}" aria-pressed="${M.state.sound}">${M.state.sound ? '🔊' : '🔇'}</button>
    </div>
    <div class="start-hero" aria-hidden="true">
      ${M.familiesByValue().map(k => `<div class="hero-mimo" style="--v:${(M.FAMILIES[k].star - 2) / 2}">${M.mimoSVG(k, false)}</div>`).join('')}
    </div>
    <h1 class="start-title">${M.L.startTitle}</h1>
    <p class="start-sub">${M.L.startSub}</p>
    <div class="start-buttons">
      <button class="btn big" data-action="start" data-mode="ai">${M.L.startAI}</button>
      <button class="btn secondary big" data-action="start" data-mode="local">${M.L.startLocal}</button>
      <button class="btn ghost" data-action="rules">${M.L.startRules}</button>
    </div>
    <p class="start-foot">${M.L.startFoot}</p>
    <p class="start-credit">${M.L.startCredit}</p>
  </div>`;
};

M.langTitle = function () {
  return M.L.langTitle(M.nextLang());
};

M.trophyShelfHTML = function () {
  return `<div class="shelf">${M.familiesByValue().map(k => {
    const f = M.FAMILIES[k];
    const name = M.familyName(k);
    return `<button class="trophy" data-action="family" data-family="${k}"
        title="${M.L.trophyTitle(name)}" aria-label="${name} ★${f.star}">
      <span aria-hidden="true">${f.icon}</span><span class="t-name" aria-hidden="true">${name}</span><span class="t-stars" aria-hidden="true">${'★'.repeat(f.star)}</span>
    </button>`;
  }).join('')}</div>`;
};

M.playerPanelHTML = function (idx) {
  const p = M.state.players[idx];
  const top = p.collection[p.collection.length - 1];
  const active = M.state.phase !== 'gameover' && M.state.turn === idx;
  return `<section class="player-panel ${active ? 'active' : ''}" data-player="${idx}" aria-current="${active ? 'true' : 'false'}">
    <div class="p-avatar" aria-hidden="true"><span class="p-emoji">${p.avatar}</span></div>
    <div class="p-meta">
      <div class="p-name">${p.name}</div>
    </div>
    <div class="collection">
      ${top
        ? `<div class="stack">${M.cardFaceHTML(top, { mini: true })}<span class="stack-count">${p.collection.length}</span></div>`
        : `<div class="stack empty" role="img" aria-label="${M.L.empty}"><span aria-hidden="true">🌴</span></div>`}
    </div>
  </section>`;
};

M.pileHTML = function (i) {
  const n = M.state.piles[i].length;
  const humanTurn = M.state.players.length && M.state.phase === 'choosePile' && !M.state.players[M.state.turn].isAI;
  const disabled = !humanTurn || n === 0;
  const top = n ? M.state.piles[i][n - 1] : null;
  const label = top ? `${M.L.pileAria(i)}. ${M.cardAria(top.sides[0])}` : M.L.pileAria(i);
  return `<button class="draw-pile ${humanTurn && n > 0 ? 'invite' : ''}" data-action="draw" data-pile="${i}"
      ${disabled ? 'disabled' : ''} aria-label="${label}. ${M.L.cardCount(n)}">
    <div class="draw-stack ${n ? '' : 'empty'}" style="--n:${n}">${top ? M.cardFaceHTML(top.sides[0], { ariaHide: true }) : '<span aria-hidden="true">🌴</span>'}</div>
    <span class="pile-count" aria-hidden="true">${n}</span>
  </button>`;
};

M.turnBannerHTML = function () {
  const p = M.state.players[M.state.turn];
  /* One voice: this banner is the only place that tells the player what to do. */
  if (M.state.phase === 'gameover') {
    return `<div class="turn-banner"><div class="tb-main" aria-live="polite">🏆</div></div>`;
  }
  const main = !p ? ''
    : M.state.phase === 'chooseSide'
      ? (p.isAI ? M.L.choiceThinking(p.name) : M.L.chooseSideBanner)
      : (p.isAI ? M.L.thinking(p.name) : M.L.pickPile);
  return `<div class="turn-banner">
    <div class="tb-main" aria-live="polite">${main}</div>
  </div>`;
};

M.gameScreenHTML = function () {
  const picking = M.state.phase === 'choosePile';
  return `<div class="screen game-screen ${M.state.coach ? 'onboard' : ''}">
    <header class="topbar">
      <div class="logo">${M.L.logo}</div>
      <div class="top-actions">
        <button class="icon-btn" data-action="sound" title="${M.L.soundTitle}" aria-label="${M.L.soundTitle}" aria-pressed="${M.state.sound}">${M.state.sound ? '🔊' : '🔇'}</button>
        <button class="icon-btn lang-btn" data-action="lang" title="${M.langTitle()}" aria-label="${M.langTitle()}"><span aria-hidden="true">🌐</span> ${M.lang.toUpperCase()}</button>
        <button class="icon-btn" data-action="rules" title="${M.L.rulesTitle}" aria-label="${M.L.rulesTitle}">📖</button>
        <button class="icon-btn" data-action="home" title="${M.L.menuTitle}" aria-label="${M.L.menuTitle}">🏠</button>
      </div>
    </header>
    ${M.trophyShelfHTML()}
    <main class="board">
      ${M.playerPanelHTML(1)}
      <section class="table">
        ${M.turnBannerHTML()}
        <div class="pile-row">
          ${M.pileHTML(0)}
          ${picking ? '<span class="picker-finger" aria-hidden="true">👆</span>' : ''}
          ${M.pileHTML(1)}
        </div>
      </section>
      ${M.playerPanelHTML(0)}
    </main>
  </div>`;
};

M.choiceModalHTML = function () {
  if (M.state.phase !== 'chooseSide' || !M.state.pending) return '';
  const { card } = M.state.pending;
  const actor = M.state.players[M.state.turn];
  const thinking = actor.isAI;
  const sides = card.sides.map((side, i) => {
    const isSpider = side.kind === 'spider';
    const targetIdx = isSpider ? 1 - M.state.turn : M.state.turn;
    const target = M.state.players[targetIdx];
    return `<div class="choice">
      <button class="choice-card ${isSpider ? 'is-spider' : ''} ${thinking ? '' : 'invite'}" data-action="choose-side" data-side="${i}"
          ${thinking ? 'disabled' : ''} aria-label="${M.cardAria(side)}. ${M.L.destTo(target.name)}">
        ${M.cardFaceHTML(side, { large: true, ariaHide: true })}
      </button>
      <div class="dest who-p${targetIdx}" aria-hidden="true">
        <span class="dest-arrow">➜</span>
        <span class="dest-avatar">${target.avatar}</span>
      </div>
    </div>`;
  });
  return `<div class="overlay">
    <div class="modal choice-modal ${M.state.coach === 'side' ? 'onboard' : ''}" role="dialog" aria-modal="true" aria-labelledby="choice-title">
      <h2 id="choice-title">${thinking ? M.L.choiceThinking(actor.name) : M.L.choiceTitle}</h2>
      <div class="choice-row ${thinking ? 'thinking' : ''}">${sides[0]}<span class="picker-finger" aria-hidden="true">👆</span>${sides[1]}</div>
    </div>
  </div>`;
};

M.stealModalHTML = function () {
  if (!M.state.steal || !M.state.final) return '';
  const p = M.state.players[M.state.steal.player];
  const trophies = M.state.final.trophies.filter(t => t.winner === M.state.steal.player && !t.stolen);
  return `<div class="overlay">
    <div class="modal steal-modal" role="dialog" aria-modal="true" aria-labelledby="steal-title">
      <div class="steal-spider">${M.spiderSVG()}</div>
      <h2 id="steal-title">${M.L.stealTitle}</h2>
      <p class="modal-sub">${M.L.stealSub(p.name)}</p>
      <div class="steal-options">
        ${trophies.map(t => {
          const f = M.FAMILIES[t.family];
          const name = M.familyName(t.family);
          return `<button class="steal-trophy" data-action="steal" data-family="${t.family}"
              style="--c1:${f.c1};--c2:${f.c2};--soft:${f.soft}">
            <span class="st-icon" aria-hidden="true">${f.icon}</span>
            <span class="st-name">${name}</span>
            <span class="st-stars">★${f.star}</span>
          </button>`;
        }).join('')}
      </div>
    </div>
  </div>`;
};

M.endScreenHTML = function () {
  if (!M.state.final || !M.state.final.done) return '';
  const fin = M.state.final;
  const ordered = [...fin.trophies].sort((a, b) =>
    M.FAMILY_ORDER.indexOf(a.family) - M.FAMILY_ORDER.indexOf(b.family));
  const rows = ordered.map((t, ri) => {
    const f = M.FAMILIES[t.family];
    const name = M.familyName(t.family);
    const total = t.a + t.b;
    const side = i => `<div class="cmp-side p${i} ${t.winner === i ? 'win' : ''}">
      <span class="cmp-av" aria-hidden="true">${M.state.players[i].avatar}</span>
      <span class="cmp-n">${i === 0 ? t.a : t.b}</span>
      ${t.winner === i ? '<span class="cmp-cup" aria-hidden="true">🏆</span>' : ''}
    </div>`;
    return `<div class="cmp-row ${t.stolen ? 'stolen' : ''}" style="--c1:${f.c1};--c2:${f.c2};--i:${ri}">
      <div class="cmp-head">
        <span class="cmp-fam"><span aria-hidden="true">${f.icon}</span> ${name}</span>
        ${t.winner === null
          ? `<span class="cmp-badge none">${M.L.tieBadge}</span>`
          : `<span class="cmp-badge">★${f.star}</span>`}
      </div>
      <div class="cmp-duel" role="img" aria-label="${M.L.barLabel(name, M.state.players[0].short, t.a, M.state.players[1].short, t.b)}">
        ${side(0)}
        <span class="cmp-track" aria-hidden="true">
          ${total ? `<span class="cmp-seg seg-p0" style="flex:${t.a}"></span><span class="cmp-seg seg-p1" style="flex:${t.b}"></span>` : ''}
        </span>
        ${side(1)}
      </div>
      ${t.stolen ? `<span class="stolen-tag">${M.L.stolenTag}</span>` : ''}
    </div>`;
  }).join('');

  let spiderLine = M.L.spiderCounts(M.state.players[0].short, fin.counts[0].spiders, M.state.players[1].short, fin.counts[1].spiders);
  if (fin.thief === null) spiderLine += `<span>${M.L.spiderNobody}</span>`;
  else if (fin.stolen) spiderLine += `<span>${M.L.spiderGaveBack(M.state.players[fin.thief].short, M.FAMILIES[fin.stolen.family].icon, M.familyName(fin.stolen.family))}</span>`;
  else spiderLine += `<span>${M.L.spiderNoTrophy(M.state.players[fin.thief].short)}</span>`;

  const tie = fin.winner === null && M.state.tieChoice;
  const hero = [0, 1].map(i => `<div class="fh-player ${fin.winner === i ? 'win' : ''} ${tie ? 'tie' : ''}">
    <span class="fh-av-wrap">
      ${fin.winner === i ? '<span class="fh-crown" aria-hidden="true">🏆</span>' : ''}
      <span class="fh-av" aria-hidden="true">${M.state.players[i].avatar}</span>
    </span>
    <span class="fh-name">${M.state.players[i].name}</span>
    <span class="fh-stars">★ ${fin.stars[i]}</span>
  </div>`).join('');

  const winLine = fin.winner === null
    ? M.L.winTie
    : (M.state.mode === 'ai' && fin.winner === 0)
      ? M.L.winYou
      : M.L.winOther(M.state.players[fin.winner].name);

  return `<div class="overlay end-overlay">
    <div class="modal end-modal" role="dialog" aria-modal="true" aria-labelledby="end-title">
      <button class="modal-x" data-action="home" aria-label="${M.L.menuTitle}">✕</button>
      <h2 id="end-title">${M.L.endTitle}</h2>
      <div class="final-hero">${hero}</div>
      <div class="win-line">${winLine}</div>
      <p class="modal-sub">${M.L.endSub}</p>
      <div class="cmp-list">${rows}</div>
      <div class="spider-line">${spiderLine}</div>
      <div class="end-actions">
        <button class="btn" data-action="play-again">${M.L.playAgain}</button>
        <button class="btn ghost" data-action="home">${M.L.menu}</button>
      </div>
      <p class="scroll-cue" aria-hidden="true"><span>↓</span></p>
    </div>
  </div>`;
};

M.playerChoiceModal = function (title, sub, action, actionLabel) {
  return `<div class="overlay">
    <div class="modal steal-modal" role="dialog" aria-modal="true" aria-labelledby="picker-title">
      <h2 id="picker-title">${title}</h2>
      <p class="modal-sub">${sub}</p>
      <div class="player-choices">
        ${M.state.players.map((p, i) => `<button class="player-choice" data-action="${action}" data-player="${i}">
          <span class="pc-avatar" aria-hidden="true">${p.avatar}</span>
          <span class="pc-name">${p.name}</span>
          <span class="pc-action">${actionLabel}</span>
        </button>`).join('')}
      </div>
    </div>
  </div>`;
};

M.startChoiceHTML = function () {
  if (!M.state.startChoice) return '';
  return M.playerChoiceModal(M.L.startChoiceTitle, M.L.startChoiceSub, 'start-player', M.L.startsLabel);
};

M.tieChoiceHTML = function () {
  if (!M.state.tieChoice) return '';
  return M.playerChoiceModal(M.L.tieChoiceTitle, M.L.tieChoiceSub, 'tie-player', M.L.winsLabel);
};

M.rulesModalHTML = function () {
  if (!M.state.rulesOpen) return '';
  return `<div class="overlay" data-action="close-rules">
    <div class="modal rules-modal" role="dialog" aria-modal="true" aria-labelledby="rules-title" data-action="stop">
      <button class="modal-x" data-action="close-rules" aria-label="${M.L.close}">✕</button>
      <h2 id="rules-title">${M.L.rulesH2}</h2>
      <div class="rules-steps">
        ${M.L.steps.map((s, i) => `<div class="step">
          <div class="step-art">${M.rulesArt(i)}</div>
          <div class="step-num" aria-hidden="true">${i + 1}</div>
          <div class="step-title">${s.title}</div>
          <div class="step-text">${s.text}</div>
        </div>`).join('')}
      </div>
      <details class="rules-more">
        <summary>${M.L.rulesMore}</summary>
        <ul class="rules-list">
          ${M.L.rules.map(([title, text], i) => `<li><span class="rule-num">${i + 1}</span><span><b>${title}.</b> ${text}</span></li>`).join('')}
        </ul>
        <p class="rules-note">${M.L.rulesNote}</p>
      </details>
      <button class="btn ghost rules-close" data-action="close-rules">${M.L.gotIt}</button>
      <p class="rules-credit">${M.L.startCredit}</p>
      <p class="scroll-cue" aria-hidden="true"><span>↓</span></p>
    </div>
  </div>`;
};

/* ============================================================
   Game flow
   ============================================================ */
M.newGame = function (mode) {
  M.clearAI();
  M.clearConfetti();
  M.clearFlyers();
  const cards = M.buildDeck();
  M.state.screen = 'game';
  M.state.mode = mode;
  M.state.players = mode === 'ai'
    ? [
        { key: 'you', avatar: '🦊', isAI: false, collection: [] },
        { key: 'bot', avatar: '🤖', isAI: true, collection: [] },
      ]
    : [
        { key: 'p1', avatar: '🦊', isAI: false, collection: [] },
        { key: 'p2', avatar: '🐼', isAI: false, collection: [] },
      ];
  M.syncPlayerNames();
  M.state.piles = [cards.slice(0, 18), cards.slice(18)];
  M.state.turn = 0;
  M.state.phase = 'choosePile';
  M.state.pending = null;
  M.state.final = null;
  M.state.steal = null;
  M.state.rulesOpen = false;
  M.state.startChoice = mode === 'local';
  M.state.tieChoice = false;
  M.state.coach = M.coachSeen() ? null : 'pile';
  M.playSound('mimo');
  M.render();
};

/* ---------- card movement ---------- */
M.reducedMotion = function () {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
};

M.flyCard = function (fromRect, toRect, side, duration = 460) {
  if (!fromRect || !toRect || M.reducedMotion()) return;
  const flyer = document.createElement('div');
  flyer.className = 'flying-card';
  flyer.setAttribute('aria-hidden', 'true');
  flyer.style.left = `${fromRect.left}px`;
  flyer.style.top = `${fromRect.top}px`;
  flyer.style.width = `${fromRect.width}px`;
  flyer.style.height = `${fromRect.height}px`;
  if (side) flyer.innerHTML = M.cardFaceHTML(side, { ariaHide: true });
  document.body.appendChild(flyer);
  const dx = toRect.left + toRect.width / 2 - (fromRect.left + fromRect.width / 2);
  const dy = toRect.top + toRect.height / 2 - (fromRect.top + fromRect.height / 2);
  const scale = Math.max(.2, Math.min(1.4, toRect.width / fromRect.width));
  const anim = flyer.animate([
    { transform: 'translate(0, 0) scale(1)', opacity: 1 },
    { transform: `translate(${dx}px, ${dy}px) scale(${scale})`, opacity: 0 },
  ], { duration, easing: 'cubic-bezier(.25,.8,.3,1)' });
  const entry = { el: flyer, anim };
  M.flyingCards.add(entry);
  const done = () => {
    M.flyingCards.delete(entry);
    flyer.remove();
  };
  anim.onfinish = done;
  anim.oncancel = done;
};

/* Drop any cards still in flight (new game, back to menu, …). */
M.clearFlyers = function () {
  for (const entry of Array.from(M.flyingCards)) {
    try { entry.anim.cancel(); } catch (e) { /* already finished */ }
    entry.el.remove();
  }
  M.flyingCards.clear();
};

M.drawFromPile = function (i) {
  if (M.state.phase !== 'choosePile') return;
  const pile = M.state.piles[i];
  if (!pile || !pile.length) return;
  const fromRect = document.querySelector(`.draw-pile[data-pile="${i}"] .draw-stack`)?.getBoundingClientRect();
  const card = pile.pop();
  M.state.pending = { card, pileIdx: i };
  M.state.phase = 'chooseSide';
  if (M.state.coach === 'pile') M.state.coach = 'side';
  M.playSound('draw');
  M.render();
  M.flyCard(fromRect, document.querySelector('.choice .mcard')?.getBoundingClientRect(), card.sides[0]);

  if (M.state.players[M.state.turn].isAI) {
    const cardId = card.id;
    M.scheduleAI(() => {
      if (M.state.phase === 'chooseSide' && M.state.pending && M.state.pending.card.id === cardId) {
        const pick = M.aiChooseSide(card, M.state.turn);
        const btn = document.querySelector(`[data-action="choose-side"][data-side="${pick}"]`);
        if (btn) btn.classList.add('chosen');
        /* Let the child see what the bot picked before the card flies. */
        M.scheduleAI(() => M.chooseSide(pick), 420);
      }
    }, 1000);
  }
};

M.chooseSide = function (sideIdx) {
  if (M.state.phase !== 'chooseSide' || !M.state.pending) return;
  M.clearAI();
  if (M.state.coach) { M.state.coach = null; M.markCoachSeen(); }
  const actor = M.state.turn;
  const side = M.state.pending.card.sides[sideIdx];
  const target = side.kind === 'spider' ? 1 - actor : actor;
  const fromRect = document.querySelector(`[data-action="choose-side"][data-side="${sideIdx}"]`)
    ?.closest('.choice')?.querySelector('.mcard')?.getBoundingClientRect();

  M.state.players[target].collection.push(side);

  if (side.kind === 'spider') {
    M.playSound('spider');
  } else if (side.legendary) {
    M.playSound('legendary');
  } else {
    M.playSound('mimo');
  }
  M.state.pending = null;

  if (M.state.piles.some(p => p.length === 0)) {
    M.state.phase = 'gameover';
    M.finishGame();
  } else {
    M.state.turn = 1 - M.state.turn;
    M.state.phase = 'choosePile';
    M.render();
    M.maybeAITurn();
  }
  const panel = document.querySelector(`.player-panel[data-player="${target}"]`);
  const toRect = panel?.querySelector('.stack')?.getBoundingClientRect();
  M.flyCard(fromRect, toRect, side, 650);
  M.landCard(target, side.kind === 'spider');
  /* Hand the turn marker over only once the card has landed. */
  M.handoffTurn(panel, 700);
  M.focusGame();
};

M.handoffTurn = function (receiver, ms) {
  const active = document.querySelector('.player-panel.active');
  if (!receiver || !active || active === receiver) return;
  active.classList.remove('active');
  active.setAttribute('aria-current', 'false');
  receiver.classList.add('active');
  receiver.setAttribute('aria-current', 'true');
  setTimeout(() => {
    receiver.classList.remove('active');
    receiver.setAttribute('aria-current', 'false');
    if (active.isConnected) {
      active.classList.add('active');
      active.setAttribute('aria-current', 'true');
      const next = M.state.players[Number(active.dataset.player)];
      if (next && !next.isAI) M.playSound('turn');
    }
  }, ms);
};

/* A little thump when the card lands: the pile pops, or shakes for a spider. */
M.landCard = function (targetIdx, isSpider) {
  if (M.reducedMotion()) return;
  const panel = document.querySelector(`.player-panel[data-player="${targetIdx}"]`);
  const stack = panel?.querySelector('.stack');
  if (!stack || !stack.animate) return;
  if (isSpider) {
    const burst = document.createElement('span');
    burst.className = 'spider-burst';
    burst.textContent = '🕷️';
    burst.setAttribute('aria-hidden', 'true');
    panel.appendChild(burst);
    const anim = burst.animate([
      { transform: 'translate(-50%,-50%) scale(.4)', opacity: 0 },
      { transform: 'translate(-50%,-50%) scale(1.25)', opacity: 1, offset: .45 },
      { transform: 'translate(-50%,-50%) scale(1.7)', opacity: 0 },
    ], { duration: 900, delay: 620, easing: 'ease-out', fill: 'backwards' });
    anim.onfinish = () => burst.remove();
    anim.oncancel = () => burst.remove();
    stack.animate([
      { transform: 'translateX(0) rotate(0)' },
      { transform: 'translateX(-5px) rotate(-3deg)' },
      { transform: 'translateX(5px) rotate(3deg)' },
      { transform: 'translateX(0) rotate(0)' },
    ], { duration: 420, delay: 620, easing: 'ease-in-out' });
  } else {
    stack.animate([
      { transform: 'scale(1)' },
      { transform: 'scale(1.18)' },
      { transform: 'scale(1)' },
    ], { duration: 420, delay: 620, easing: 'ease-out' });
  }
};

M.maybeAITurn = function () {
  if (M.state.screen !== 'game' || M.state.phase !== 'choosePile') return;
  const p = M.state.players[M.state.turn];
  if (!p || !p.isAI) return;
  M.scheduleAI(() => {
    if (M.state.phase !== 'choosePile' || !M.state.players[M.state.turn].isAI) return;
    const options = [0, 1].filter(i => M.state.piles[i].length > 0);
    if (!options.length) return;
    M.drawFromPile(options[Math.floor(Math.random() * options.length)]);
  }, 750);
};

/* ---------- AI ---------- */
M.aiChooseSide = function (card, meIdx) {
  const oppIdx = 1 - meIdx;
  const mine = M.countCollection(M.state.players[meIdx].collection);
  const theirs = M.countCollection(M.state.players[oppIdx].collection);

  const SPIDER_BASE = 0.8;
  const SPIDER_LEAD_BONUS = 1.6;
  const SPIDER_TRAIL_PENALTY = 0.8;
  const SPIDER_LATE_GAME_BONUS = 0.8;
  const SPIDER_RANDOM = 1.4;
  const FAMILY_BASE = 0.7;
  const FAMILY_LEAD_BONUS = 0.9;
  const FAMILY_TIE_BONUS = 0.6;
  const AI_RANDOM = 1.6;

  const scores = card.sides.map(side => {
    if (side.kind === 'spider') {
      let v = SPIDER_BASE;
      if (theirs.spiders >= mine.spiders) v += SPIDER_LEAD_BONUS;
      if (mine.spiders > theirs.spiders) v -= SPIDER_TRAIL_PENALTY;
      if (M.state.players[oppIdx].collection.length >= 10) v += SPIDER_LATE_GAME_BONUS;
      return v + Math.random() * SPIDER_RANDOM;
    }
    const f = M.FAMILIES[side.family];
    const weight = side.legendary ? 2 : 1;
    let v = f.star * FAMILY_BASE * weight;
    const my = mine.families[side.family];
    const opp = theirs.families[side.family];
    if (my + weight > opp) v += f.star * FAMILY_LEAD_BONUS;
    if (my >= opp) v += FAMILY_TIE_BONUS;
    return v + Math.random() * AI_RANDOM;
  });
  return scores[0] >= scores[1] ? 0 : 1;
};

/* ---------- end of game ---------- */
M.finishGame = function () {
  const counts = M.state.players.map(p => M.countCollection(p.collection));
  const trophies = M.FAMILY_KEYS.map(fam => {
    const a = counts[0].families[fam];
    const b = counts[1].families[fam];
    return { family: fam, winner: a > b ? 0 : b > a ? 1 : null, a, b };
  });
  let thief = null;
  if (counts[0].spiders > counts[1].spiders) thief = 0;
  else if (counts[1].spiders > counts[0].spiders) thief = 1;

  M.state.final = { counts, trophies, thief, stolen: null, done: false };

  if (thief !== null) {
    const owned = trophies.filter(t => t.winner === thief);
    if (owned.length) {
      M.state.steal = { player: thief };
      if (!M.state.players[thief].isAI) {
        M.playSound('spider');
        M.render();
        return;
      }
      const worst = owned.reduce((m, t) => M.FAMILIES[t.family].star < M.FAMILIES[m.family].star ? t : m, owned[0]);
      M.applySteal(worst.family);
      return;
    }
  }
  M.completeFinal();
};

M.applySteal = function (family) {
  const fin = M.state.final;
  const steal = M.state.steal;
  if (!fin || !steal || fin.stolen) return;
  if (steal.player !== fin.thief) return;
  const t = fin.trophies.find(x => x.family === family);
  if (!t || t.winner !== steal.player || t.stolen) return;
  t.stolen = true;
  fin.stolen = { family, from: steal.player };
  M.state.steal = null;
  M.completeFinal();
};

M.completeFinal = function () {
  const fin = M.state.final;
  const stars = [0, 0];
  fin.trophies.forEach(t => {
    if (t.winner !== null && !t.stolen) stars[t.winner] += M.FAMILIES[t.family].star;
  });
  fin.stars = stars;
  fin.winner = stars[0] === stars[1] ? null : stars[0] > stars[1] ? 0 : 1;
  fin.done = true;
  if (fin.winner === null) {
    /* Official rule: in a tie, the youngest player wins. Against the bot
       there is no age, so the AI loses ties and the child wins. */
    if (M.state.mode === 'ai') {
      fin.winner = 0;
    } else {
      M.state.tieChoice = true;
      M.playSound('mimo');
      M.render();
      return;
    }
  }
  M.playSound(fin.winner === 1 && M.state.mode === 'ai' ? 'lose' : 'win');
  M.render();
  if (!M.reducedMotion()) {
    M.launchConfetti(fin.winner);
  }
};

/* ---------- confetti ---------- */
M.clearConfetti = function () {
  if (M.confettiRaf) cancelAnimationFrame(M.confettiRaf);
  M.confettiRaf = 0;
  if (M.confettiCanvas) {
    M.confettiCanvas.remove();
    M.confettiCanvas = null;
  }
};

M.launchConfetti = function (winnerIdx = 0) {
  M.clearConfetti();
  const canvas = document.createElement('canvas');
  canvas.className = 'confetti-canvas';
  document.body.appendChild(canvas);
  M.confettiCanvas = canvas;
  const ctx = canvas.getContext('2d');
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const W = canvas.width = window.innerWidth * dpr;
  const H = canvas.height = window.innerHeight * dpr;
  canvas.style.width = window.innerWidth + 'px';
  canvas.style.height = window.innerHeight + 'px';

  /* Colour the shower with the winner's own trophies and scatter their avatar. */
  const wonColors = [];
  if (M.state.final) {
    M.state.final.trophies.forEach(t => {
      if (t.winner === winnerIdx && !t.stolen) {
        const f = M.FAMILIES[t.family];
        wonColors.push(f.c1, f.c2);
      }
    });
  }
  const fallback = winnerIdx === 1
    ? ['#9D8DF1', '#6C5CE7', '#FF8FC7', '#7FE0EF']
    : ['#FFC93C', '#FFA76B', '#6BD3A0', '#7FE0EF'];
  const colors = wonColors.length ? wonColors : fallback;
  const winner = M.state.players[winnerIdx] || M.state.players[0];
  const symbols = [winner.avatar, '★', '🏆'];

  const parts = Array.from({ length: 160 }, (_, i) => ({
    x: Math.random() * W,
    y: -20 * dpr - Math.random() * H * 0.3,
    vx: (Math.random() - .5) * 2 * dpr,
    vy: (2 + Math.random() * 3) * dpr,
    size: (5 + Math.random() * 7) * dpr,
    rot: Math.random() * Math.PI,
    vr: (Math.random() - .5) * .2,
    color: colors[Math.floor(Math.random() * colors.length)],
    shape: i < 24 ? 'symbol' : (Math.random() < .3 ? 'circle' : 'rect'),
    symbol: symbols[Math.floor(Math.random() * symbols.length)],
  }));
  const start = performance.now();
  function frame(now) {
    /* A newer shower may have replaced this canvas: stop quietly. */
    if (canvas !== M.confettiCanvas) return;
    ctx.clearRect(0, 0, W, H);
    for (const p of parts) {
      p.x += p.vx; p.y += p.vy; p.vy += .04 * dpr; p.rot += p.vr;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      if (p.shape === 'symbol') {
        ctx.font = `${p.size * 1.8}px sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(p.symbol, 0, 0);
      } else {
        ctx.fillStyle = p.color;
        if (p.shape === 'circle') {
          ctx.beginPath();
          ctx.arc(0, 0, p.size / 2, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * .6);
        }
      }
      ctx.restore();
    }
    if (now - start < 5000) M.confettiRaf = requestAnimationFrame(frame);
    else M.clearConfetti();
  }
  M.confettiRaf = requestAnimationFrame(frame);
};

/* ============================================================
   Events
   ============================================================ */
document.addEventListener('click', (e) => {
  const el = e.target.closest('[data-action]');
  if (!el) return;
  M.ensureAudio();
  switch (el.dataset.action) {
    case 'start':
      M.newGame(el.dataset.mode);
      M.focusGame();
      break;
    case 'start-player':
      M.state.turn = Number(el.dataset.player);
      M.state.startChoice = false;
      M.render();
      M.focusGame();
      break;
    case 'tie-player':
      if (M.state.final) {
        M.state.final.winner = Number(el.dataset.player);
        M.state.tieChoice = false;
        M.playSound(M.state.mode === 'ai' && M.state.final.winner === 1 ? 'lose' : 'win');
        M.render();
        if (!M.reducedMotion()) M.launchConfetti(M.state.final.winner);
      }
      break;
    case 'draw':
      M.drawFromPile(Number(el.dataset.pile));
      break;
    case 'choose-side':
      M.chooseSide(Number(el.dataset.side));
      break;
    case 'rules':
      M.rulesReturnFocus = '[data-action="rules"]';
      M.state.rulesOpen = true;
      M.pauseAI();
      M.render();
      M.app.querySelector('.modal-x')?.focus();
      break;
    case 'close-rules':
      M.state.rulesOpen = false;
      M.resumeAI();
      M.render();
      M.focusBack();
      break;
    case 'stop':
      break;
    case 'sound':
      M.state.sound = !M.state.sound;
      M.savePrefs();
      if (M.state.sound) M.playSound('draw');
      M.render();
      break;
    case 'lang':
      M.setLang(M.nextLang());
      break;
    case 'home':
      M.goHome();
      M.focusFirst('.start-buttons .btn');
      break;
    case 'steal':
      M.applySteal(el.dataset.family);
      break;
    case 'family':
      /* Small screens hide family names: a tap shows one for a moment. */
      el.classList.add('show-name');
      clearTimeout(el._hideName);
      el._hideName = setTimeout(() => el.classList.remove('show-name'), 1600);
      break;
    case 'play-again':
      M.newGame(M.state.mode);
      M.focusGame();
      break;
  }
});

document.addEventListener('keydown', (e) => {
  const overlays = Array.from(document.querySelectorAll('.overlay'));
  if (overlays.length && e.key === 'Tab') {
    const modal = overlays[overlays.length - 1].querySelector('.modal');
    const focusable = modal
      ? Array.from(modal.querySelectorAll('button:not([disabled]), summary, a[href], [tabindex]:not([tabindex="-1"])'))
      : [];
    if (focusable.length) {
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    }
  }
  if (e.key === 'Escape' && M.state.rulesOpen) {
    M.state.rulesOpen = false;
    M.resumeAI();
    M.render();
    M.focusBack();
  }
});

/* Focus helpers: never leave keyboard users on the document body. */
M.rulesReturnFocus = null;
M.focusFirst = function (selector) {
  const el = document.querySelector(selector);
  if (el) el.focus();
  return el;
};
M.focusBack = function () {
  const selector = M.rulesReturnFocus;
  M.rulesReturnFocus = null;
  const back = selector && document.querySelector(selector);
  if (back) back.focus();
};
M.focusGame = function () {
  if (document.querySelector('.overlay')) return; // a dialog owns the focus
  if (!M.focusFirst('.draw-pile:not(:disabled)')) M.focusFirst('.top-actions [data-action="rules"]');
};

M.goHome = function () {
  M.clearAI();
  M.clearConfetti();
  M.clearFlyers();
  M.state.screen = 'start';
  M.state.phase = 'idle';
  M.state.pending = null;
  M.state.final = null;
  M.state.steal = null;
  M.state.rulesOpen = false;
  M.state.startChoice = false;
  M.state.tieChoice = false;
  M.state.coach = null;
  M.render();
};

/* ============================================================
   Go!
   ============================================================ */
const savedPrefs = M.loadPrefs();
if (typeof savedPrefs.sound === 'boolean') M.state.sound = savedPrefs.sound;
M.setLang(M.LOCALES[savedPrefs.lang] ? savedPrefs.lang : 'en');

/* Backwards-compatible flat globals for the node --test harness. */
const state = M.state,
  FAMILIES = M.FAMILIES,
  FAMILY_KEYS = M.FAMILY_KEYS,
  LOCALES = M.LOCALES,
  buildDeck = M.buildDeck,
  countCollection = M.countCollection,
  shuffle = M.shuffle,
  finishGame = M.finishGame,
  completeFinal = M.completeFinal,
  applySteal = M.applySteal,
  newGame = M.newGame,
  drawFromPile = M.drawFromPile,
  chooseSide = M.chooseSide,
  goHome = M.goHome,
  setLang = M.setLang,
  nextLang = M.nextLang,
  render = M.render,
  reducedMotion = M.reducedMotion,
  flyCard = M.flyCard,
  clearFlyers = M.clearFlyers,
  flyingCards = M.flyingCards,
  clearConfetti = M.clearConfetti,
  launchConfetti = M.launchConfetti,
  captureViewState = M.captureViewState,
  restoreViewState = M.restoreViewState,
  lang = M.lang,
  L = M.L;

window.__mimoBooted = true;
