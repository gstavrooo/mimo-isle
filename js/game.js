'use strict';
/* SPDX-License-Identifier: GPL-3.0-or-later */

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
  langMenuOpen: false,
};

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

/* One-time onboarding per mode: show the big finger only on the very first
   game in each mode (a shared device may have a second child/mode later).
   The legacy single key counts as seen for both modes (migration). */
M.coachSeen = function (mode) {
  const m = mode || M.state.mode;
  try {
    return localStorage.getItem('mimo.coachSeen.' + m) === '1' ||
      localStorage.getItem('mimo.coachSeen') === '1';
  } catch (e) { return true; }
};
M.markCoachSeen = function (mode) {
  const m = mode || M.state.mode;
  try { localStorage.setItem('mimo.coachSeen.' + m, '1'); } catch (e) { /* ignore */ }
};

M.setLang = function (next) {
  M.lang = next;
  M.L = M.LOCALES[next];
  if (M.state) M.state.langMenuOpen = false;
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
  const focusDesc = M._noFocusRestore ? null : M.captureFocus();
  M._noFocusRestore = false;
  const view = M.captureViewState();
  M.app.innerHTML = html;
  M.syncModalInert();
  if (document.querySelectorAll('.overlay').length) M.focusTopOverlay();
  else M.restoreFocus(focusDesc);
  M.restoreViewState(view);
  M.syncScrollCues();
};

/* Remember the invoking control across a full re-render so focus can return to
   it (or to the equivalent fresh control) instead of falling to <body>. */
M.captureFocus = function () {
  const a = document.activeElement;
  if (!a || !a.dataset || !a.dataset.action) return null;
  return {
    action: a.dataset.action,
    player: a.dataset.player || '', pile: a.dataset.pile || '',
    side: a.dataset.side || '', family: a.dataset.family || '',
    lang: a.dataset.lang || '', mode: a.dataset.mode || '',
  };
};

M.restoreFocus = function (desc) {
  if (!desc) return;
  const candidates = document.querySelectorAll(`[data-action="${desc.action}"]`);
  for (const el of candidates) {
    let match = true;
    for (const k of ['player', 'pile', 'side', 'family', 'lang', 'mode']) {
      if (desc[k] && el.dataset[k] !== desc[k]) match = false;
    }
    if (match) { el.focus(); return; }
  }
};

/* While a dialog is open, everything behind it is inert (removed from tab
   order and the accessibility tree); only the topmost overlay stays live. */
M.syncModalInert = function () {
  const app = M.app;
  if (!app || !app.children || !app.querySelectorAll) return;
  const overlays = Array.from(app.querySelectorAll('.overlay'));
  Array.from(app.children).forEach(el => {
    if (!el.classList) return;
    if (el.classList.contains('screen')) el.inert = overlays.length > 0;
    else if (el.classList.contains('overlay')) el.inert = !(overlays.length && el === overlays[overlays.length - 1]);
  });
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
      ${M.langButtonHTML()}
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

M.langButtonHTML = function () {
  const open = M.state.langMenuOpen;
  const opts = M.LANG_CYCLE.map(code => `<button type="button" class="lang-opt" role="menuitemradio" aria-checked="${code === M.lang}" data-action="lang-set" data-lang="${code}">${M.LANG_ENDONYMS[code]}${code === M.lang ? ' <span aria-hidden="true">✓</span>' : ''}</button>`).join('');
  return `<div class="lang-wrap"><button type="button" class="icon-btn lang-btn" data-action="lang-menu" aria-haspopup="menu" aria-expanded="${open}" aria-label="${M.L.langMenu}: ${M.LANG_ENDONYMS[M.lang]}"><span aria-hidden="true">🌐</span> ${M.lang.toUpperCase()}</button>${open ? `<div class="lang-menu" role="menu" aria-label="${M.L.langMenu}">${opts}</div>` : ''}</div>`;
};

M.langTitle = function () {
  return M.L.langTitle(M.nextLang());
};

M.trophyShelfHTML = function () {
  return `<div class="shelf">${M.familiesByValue().map(k => {
    const f = M.FAMILIES[k];
    const name = M.familyName(k);
    return `<span class="trophy" data-action="family" data-family="${k}"
        title="${M.escapeHtml(M.L.trophyTitle(name))}">
      <span aria-hidden="true">${f.icon}</span><span class="t-name" aria-hidden="true">${M.escapeHtml(name)}</span><span class="t-stars" aria-hidden="true">${'★'.repeat(f.star)}</span><span class="visually-hidden">${M.escapeHtml(name)} ★${f.star}</span>
    </span>`;
  }).join('')}</div>`;
};

M.playerPanelHTML = function (idx) {
  const p = M.state.players[idx];
  const top = p.collection[p.collection.length - 1];
  const active = M.state.phase !== 'gameover' && M.state.turn === idx;
  const thinking = p.isAI && M.state.turn === idx &&
    (M.state.phase === 'choosePile' || M.state.phase === 'chooseSide');
  return `<section class="player-panel ${active ? 'active' : ''}" data-player="${idx}" aria-current="${active ? 'true' : 'false'}">
    <div class="p-avatar" aria-hidden="true"><span class="p-emoji">${p.avatar}</span>${thinking ? '<span class="thinking-bubble" aria-hidden="true">💭</span>' : ''}</div>
    <div class="p-meta">
      <div class="p-name">${M.escapeHtml(p.name)}</div>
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
      ? (p.isAI ? M.L.choiceThinking(M.escapeHtml(p.name)) : M.L.chooseSideBanner)
      : (p.isAI ? M.L.thinking(M.escapeHtml(p.name)) : M.L.pickPile);
  return `<div class="turn-banner">
    <div class="tb-main" aria-live="polite">${main}</div>
  </div>`;
};

M.gameScreenHTML = function () {
  const picking = M.state.phase === 'choosePile';
  return `<div class="screen game-screen ${M.state.coach ? 'onboard' : ''}">
    <header class="topbar">
      <div class="logo">${M.L.logo}</div>
      <div class="shelf-mini" aria-hidden="true">${M.familiesByValue().map(k => `<span class="mini-trophy">${M.FAMILIES[k].icon}<span class="mini-stars">★${M.FAMILIES[k].star}</span></span>`).join('')}</div>
      <div class="top-actions">
        <button class="icon-btn" data-action="sound" title="${M.L.soundTitle}" aria-label="${M.L.soundTitle}" aria-pressed="${M.state.sound}">${M.state.sound ? '🔊' : '🔇'}</button>
        ${M.langButtonHTML()}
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
          ${thinking ? 'disabled' : ''} aria-label="${M.cardAria(side)}. ${M.L.destTo(M.escapeHtml(target.name), targetIdx === M.state.turn)}">
        ${M.cardFaceHTML(side, { large: true, ariaHide: true })}
      </button>
      <div class="dest who-p${targetIdx}" aria-hidden="true">
        <span class="dest-arrow ${targetIdx === 1 ? 'up' : 'down'}">➜</span>
        <span class="dest-avatar">${target.avatar}</span>
      </div>
    </div>`;
  });
  return `<div class="overlay">
    <div class="modal choice-modal ${M.state.coach === 'side' ? 'onboard' : ''}" role="dialog" aria-modal="true" aria-labelledby="choice-title">
      <h2 id="choice-title">${thinking ? M.L.choiceThinking(M.escapeHtml(actor.name)) : M.L.choiceTitle}</h2>
      <div class="choice-row ${thinking ? 'thinking' : ''}">${sides[0]}<span class="picker-finger" aria-hidden="true">👆</span>${sides[1]}</div>
    </div>
  </div>`;
};

M.stealModalHTML = function () {
  if (!M.state.steal || !M.state.final) return '';
  const p = M.state.players[M.state.steal.player];
  const trophies = M.state.final.trophies.filter(t => t.winner === M.state.steal.player && !t.stolen);
  return `<div class="overlay">
    <div class="modal steal-modal" role="dialog" aria-modal="true" aria-labelledby="steal-title" aria-describedby="steal-sub">
      <div class="steal-spider">${M.spiderSVG()}</div>
      <h2 id="steal-title">${M.L.stealTitle}</h2>
      <p class="modal-sub" id="steal-sub">${M.L.stealSub(M.escapeHtml(p.name))}</p>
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
  const spiderSVG = M.spiderSVG();
  const maxStars = M.FAMILY_KEYS.reduce((n, k) => n + M.FAMILIES[k].star, 0);
  /* Actual collected Mimos per player/family, shown as mini figures under each
     family's duel bar. Physical cards (a legendary is one crowned figure);
     the neighbouring number/bar remain the weighted trophy score. */
  const miniMimos = (idx, fam) => M.state.players[idx].collection
    .filter(s => s.kind === 'mimo' && s.family === fam)
    .map(s => `<span class="cmp-mini${s.legendary ? ' legend' : ''}">${M.mimoSVG(fam, !!s.legendary)}</span>`).join('');
  const spiderPips = n => Array.from({ length: n }, () =>
    `<span class="spider-pip">${spiderSVG}</span>`).join('');
  const rows = ordered.map((t, ri) => {
    const f = M.FAMILIES[t.family];
    const name = M.familyName(t.family);
    const total = t.a + t.b;
    const rowState = t.winner === 0 ? ' p0-won' : t.winner === 1 ? ' p1-won' : ' tied';
    const side = i => `<div class="cmp-side p${i} ${t.winner === i ? 'win' : ''}">
      <span class="cmp-av" aria-hidden="true">${M.state.players[i].avatar}</span>
      <span class="cmp-n">${i === 0 ? t.a : t.b}</span>
      ${t.winner === i ? '<span class="cmp-cup" aria-hidden="true">🏆</span>' : ''}
    </div>`;
    return `<div class="cmp-row${rowState}${t.stolen ? ' stolen' : ''}" style="--c1:${f.c1};--c2:${f.c2};--soft:${f.soft};--i:${ri}">
      <div class="cmp-head">
        <span class="cmp-fam"><span aria-hidden="true">${f.icon}</span> ${name}</span>
        ${t.winner === null
          ? `<span class="cmp-badge none"><span class="cmp-eq" aria-hidden="true">=</span> <span>${M.L.tieBadge}</span></span>`
          : `<span class="cmp-badge">★${f.star}</span>`}
      </div>
      <div class="cmp-duel" role="img" aria-label="${M.L.barLabel(M.escapeHtml(name), M.escapeHtml(M.state.players[0].short), t.a, M.escapeHtml(M.state.players[1].short), t.b)}">
        ${side(0)}
        <span class="cmp-track" aria-hidden="true">
          ${total ? `<span class="cmp-seg seg-p0" style="flex:${t.a}"></span><span class="cmp-seg seg-p1" style="flex:${t.b}"></span>` : ''}
        </span>
        ${side(1)}
      </div>
      <div class="cmp-minis" aria-hidden="true">
        <div class="cmp-mini-side p0">${miniMimos(0, t.family)}</div>
        <div class="cmp-mini-side p1">${miniMimos(1, t.family)}</div>
      </div>
      ${t.stolen ? `<div class="cmp-stolen">
        <span class="stolen-picture" aria-hidden="true">
          <span class="stolen-spider">${spiderSVG}</span>
          <span class="stolen-cup">${f.icon}</span>
          <span class="stolen-arrow">→</span>
          <span class="stolen-box">📦</span>
        </span>
        <span class="stolen-tag">${M.L.stolenTag}</span>
      </div>` : ''}
    </div>`;
  }).join('');

  const thiefIsYou = M.state.mode === 'ai' && fin.thief === 0;
  const thiefShort = fin.thief === null ? '' : M.escapeHtml(M.state.players[fin.thief].short);
  let spiderLine = M.L.spiderCounts(M.escapeHtml(M.state.players[0].short), fin.counts[0].spiders, M.escapeHtml(M.state.players[1].short), fin.counts[1].spiders);
  if (fin.thief === null) spiderLine += `<span>${M.L.spiderNobody}</span>`;
  else if (fin.stolen) spiderLine += `<span>${M.L.spiderGaveBack(thiefShort, M.FAMILIES[fin.stolen.family].icon, M.familyName(fin.stolen.family), thiefIsYou)}</span>`;
  else spiderLine += `<span>${M.L.spiderNoTrophy(thiefShort, thiefIsYou)}</span>`;

  /* Visual spider story for pre-readers; the text line below stays the
     accessible/readable explanation. */
  let spiderEvent;
  if (fin.thief === null) {
    spiderEvent = '<span class="spider-eq">=</span>';
  } else if (fin.stolen) {
    const sf = M.FAMILIES[fin.stolen.family];
    spiderEvent = `<span class="spider-event-spider">${spiderSVG}</span>
      <span class="spider-event-arrow">→</span>
      <span class="spider-event-cup" style="--c1:${sf.c1};--c2:${sf.c2};--soft:${sf.soft}">${sf.icon}</span>
      <span class="spider-event-arrow">→</span>
      <span class="spider-event-box">📦</span>`;
  } else {
    spiderEvent = `<span class="spider-event-spider">${spiderSVG}</span>
      <span class="spider-event-arrow">→</span>
      <span class="spider-event-empty">🏆</span>`;
  }
  const spiderSummary = `<div class="spider-summary${fin.thief === null ? ' no-thief' : ''}${fin.stolen ? ' has-stolen' : ''}" aria-hidden="true">
    <div class="spider-side p0${fin.thief === 0 ? ' thief' : ''}">
      <span class="spider-av">${M.state.players[0].avatar}</span>
      <span class="spider-pips">${spiderPips(fin.counts[0].spiders)}</span>
    </div>
    <div class="spider-event">${spiderEvent}</div>
    <div class="spider-side p1${fin.thief === 1 ? ' thief' : ''}">
      <span class="spider-pips">${spiderPips(fin.counts[1].spiders)}</span>
      <span class="spider-av">${M.state.players[1].avatar}</span>
    </div>
  </div>`;

  const tie = fin.winner === null && M.state.tieChoice;
  const hero = [0, 1].map(i => {
    const cups = ordered.filter(t => t.winner === i).map(t => {
      const f = M.FAMILIES[t.family];
      return `<span class="fh-cup${t.stolen ? ' stolen' : ''}" style="--c1:${f.c1};--c2:${f.c2};--soft:${f.soft}">${f.icon}${t.stolen ? '<span class="fh-cup-spider" aria-hidden="true">🕷</span>' : ''}</span>`;
    }).join('');
    const meter = Array.from({ length: maxStars }, (_, si) =>
      `<span class="fh-star${si < fin.stars[i] ? ' on' : ''}">★</span>`).join('');
    return `<div class="fh-player p${i} ${fin.winner === i ? 'win' : fin.winner === null ? '' : 'lose'} ${tie ? 'tie' : ''}">
      <span class="fh-av-wrap">
        ${fin.winner === i ? '<span class="fh-crown" aria-hidden="true">🏆</span>' : ''}
        <span class="fh-av" aria-hidden="true">${M.state.players[i].avatar}</span>
      </span>
      <span class="fh-name">${M.escapeHtml(M.state.players[i].name)}</span>
      <span class="fh-meter" aria-hidden="true">${meter}</span>
      <span class="fh-cups" aria-hidden="true">${cups}</span>
      <span class="fh-stars">★ ${fin.stars[i]}</span>
    </div>`;
  }).join('');

  const winLine = fin.winner === null
    ? M.L.winTie
    : (M.state.mode === 'ai' && fin.winner === 0)
      ? M.L.winYou
      : M.L.winOther(M.escapeHtml(M.state.players[fin.winner].name));

  return `<div class="overlay end-overlay">
    <div class="modal end-modal" role="dialog" aria-modal="true" aria-labelledby="end-title" aria-describedby="end-sub">
      <h2 id="end-title">${M.L.endTitle}</h2>
      <div class="final-hero${fin.winner !== null ? ' has-winner' : ''}">${hero}</div>
      <div class="win-line">${winLine}</div>
      <p class="modal-sub" id="end-sub">${M.L.endSub}</p>
      <div class="cmp-list">${rows}</div>
      ${spiderSummary}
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
    <div class="modal steal-modal" role="dialog" aria-modal="true" aria-labelledby="picker-title" aria-describedby="picker-sub">
      <h2 id="picker-title">${title}</h2>
      <div class="picker-cake" aria-hidden="true">🎂</div>
      <p class="modal-sub" id="picker-sub">${sub}</p>
      <div class="player-choices">
        ${M.state.players.map((p, i) => `<button class="player-choice" data-action="${action}" data-player="${i}">
          <span class="pc-avatar" aria-hidden="true">${p.avatar}</span>
          <span class="pc-name">${M.escapeHtml(p.name)}</span>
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
  M.state.langMenuOpen = false;
  M.playSound('mimo');
  M.render();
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
  M.announce(`${M.cardAria(side)}. ${M.L.destTo(M.escapeHtml(M.state.players[target].name), target === actor)}`);
  M.vibrate(side.kind === 'spider' ? [50] : side.legendary ? [30, 50, 30] : []);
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
      M.announce(M.L.winTie);
      M.playSound('mimo');
      M.render();
      return;
    }
  }
  M.announce(M.state.mode === 'ai' && fin.winner === 0 ? M.L.winYou : (M.state.players[fin.winner] ? M.L.winOther(M.escapeHtml(M.state.players[fin.winner].name)) : M.L.winTie));
  M.vibrate([40, 60, 40]);
  M.playSound(fin.winner === 1 && M.state.mode === 'ai' ? 'lose' : 'win');
  M.render();
  /* No confetti shower when the child loses to the bot: the crown and stars
     still show who won. Two-player winners always celebrate. */
  if (!M.reducedMotion() && !(M.state.mode === 'ai' && fin.winner === 1)) {
    M.launchConfetti(fin.winner);
  }
};

/* ============================================================
   Events
   ============================================================ */
document.addEventListener('click', (e) => {
  const el = e.target.closest('[data-action]');
  const menuWasOpenOutside = M.state.langMenuOpen && !(e.target.closest && e.target.closest('.lang-wrap'));
  if (menuWasOpenOutside) M.state.langMenuOpen = false;
  if (!el) {
    if (menuWasOpenOutside) { M._noFocusRestore = true; M.render(); }
    return;
  }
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
        M.announce(M.state.mode === 'ai' && M.state.final.winner === 0 ? M.L.winYou : M.L.winOther(M.escapeHtml(M.state.players[M.state.final.winner].name)));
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
    case 'lang-menu':
      M.state.langMenuOpen = !M.state.langMenuOpen;
      M.render();
      break;
    case 'lang-set':
      M.state.langMenuOpen = false;
      M.setLang(el.dataset.lang);
      M.focusFirst('[data-action="lang-menu"]');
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
  if (menuWasOpenOutside && (el.dataset.action === 'family' || el.dataset.action === 'stop')) {
    M._noFocusRestore = true;
    M.render();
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
  } else if (e.key === 'Escape' && M.state.langMenuOpen) {
    M.state.langMenuOpen = false;
    M._noFocusRestore = true;
    M.render();
    M.focusFirst('[data-action="lang-menu"]');
  }
  /* Keyboard shortcuts: 1/2 draw a pile, ArrowLeft/ArrowRight focus a side. */
  if (e.metaKey || e.ctrlKey || e.altKey || M.state.rulesOpen || M.state.langMenuOpen) return;
  const actor = M.state.players[M.state.turn];
  if (!actor || actor.isAI) return;
  if ((e.key === '1' || e.key === '2') && M.state.screen === 'game' && M.state.phase === 'choosePile') {
    M.drawFromPile(Number(e.key) - 1);
  } else if ((e.key === 'ArrowLeft' || e.key === 'ArrowRight') &&
      M.state.phase === 'chooseSide' && M.state.pending) {
    const btn = document.querySelector(`[data-action="choose-side"][data-side="${e.key === 'ArrowRight' ? 1 : 0}"]`);
    if (btn) { e.preventDefault(); btn.focus(); }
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
  M.state.langMenuOpen = false;
  M.render();
};

/* ============================================================
   Go!
   ============================================================ */
const savedPrefs = M.loadPrefs();
if (typeof savedPrefs.sound === 'boolean') M.state.sound = savedPrefs.sound;
M.setLang(M.LOCALES[savedPrefs.lang] ? savedPrefs.lang : 'en');

/* Tests access everything via window.Mimo (see tests/helpers.js). */

window.__mimoBooted = true;
