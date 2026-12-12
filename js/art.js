'use strict';
/* SPDX-License-Identifier: GPL-3.0-or-later (code); generated artwork is CC BY-SA 4.0 — see LICENSES.md */

/* ============================================================
   Art
   ============================================================ */
function mimoEars(family, f) {
  switch (family) {
    case 'sun': return `
      <circle cx="27" cy="42" r="13" fill="${f.c2}"/>
      <circle cx="93" cy="42" r="13" fill="${f.c2}"/>
      <circle cx="27" cy="42" r="7.5" fill="#FFE9A8"/>
      <circle cx="93" cy="42" r="7.5" fill="#FFE9A8"/>`;
    case 'moon': return `
      <path d="M32 46 L22 14 L54 32 Z" fill="${f.c2}"/>
      <path d="M88 46 L98 14 L66 32 Z" fill="${f.c2}"/>
      <path d="M33 39 L27 22 L46 31 Z" fill="#FFD3E8"/>
      <path d="M87 39 L93 22 L74 31 Z" fill="#FFD3E8"/>`;
    case 'fossil': return `
      <path d="M36 38 Q22 10 46 14 Q48 28 44 36 Z" fill="${f.c2}"/>
      <path d="M84 38 Q98 10 74 14 Q72 28 76 36 Z" fill="${f.c2}"/>`;
    case 'shell': return `
      <path d="M28 48 Q6 36 14 20 Q34 24 36 42 Z" fill="${f.c2}"/>
      <path d="M92 48 Q114 36 106 20 Q86 24 84 42 Z" fill="${f.c2}"/>`;
    case 'leaf': return `
      <path d="M33 40 Q12 30 24 10 Q44 20 41 37 Z" fill="${f.c2}"/>
      <path d="M87 40 Q108 30 96 10 Q76 20 79 37 Z" fill="${f.c2}"/>
      <path d="M31 33 Q22 24 25 17" stroke="${f.c1}" stroke-width="3" fill="none" stroke-linecap="round"/>
      <path d="M89 33 Q98 24 95 17" stroke="${f.c1}" stroke-width="3" fill="none" stroke-linecap="round"/>`;
  }
  return '';
}

function familyMark(family) {
  switch (family) {
    case 'sun': return `
      <g opacity=".9">
        <circle cx="60" cy="47" r="4.5" fill="#FFF6C9"/>
        <g stroke="#FFF6C9" stroke-width="2.2" stroke-linecap="round">
          <path d="M60 39v-3"/><path d="M60 55v3"/>
          <path d="M52 47h-3"/><path d="M68 47h3"/>
          <path d="M54.5 41.5l-2.2-2.2"/><path d="M65.5 41.5l2.2-2.2"/>
          <path d="M54.5 52.5l-2.2 2.2"/><path d="M65.5 52.5l2.2 2.2"/>
        </g>
      </g>`;
    case 'moon': return `
      <path fill-rule="evenodd" fill="#FFF0C2" opacity=".95"
        d="M60 38 a9 9 0 1 0 .01 0 Z M53 41 a8 8 0 1 0 .01 0 Z"/>`;
    case 'fossil': return `
      <g fill="#FFEAD2" opacity=".95">
        <circle cx="54" cy="43.5" r="3.2"/><circle cx="54" cy="50.5" r="3.2"/>
        <circle cx="66" cy="43.5" r="3.2"/><circle cx="66" cy="50.5" r="3.2"/>
        <rect x="53" y="44.5" width="14" height="5" rx="2.5"/>
      </g>`;
    case 'shell': return `
      <g fill="none" stroke="#FFE3F1" stroke-width="2.2" stroke-linecap="round">
        <path d="M53 49 a7 7 0 0 1 14 0"/>
        <path d="M56 50 a4 4 0 0 1 8 0"/>
        <circle cx="60" cy="50" r="1.2" fill="#FFE3F1" stroke="none"/>
      </g>`;
    case 'leaf': return `
      <g opacity=".95">
        <path d="M60 40 Q70 46 60 53 Q50 46 60 40 Z" fill="#D8FFE9"/>
        <path d="M60 42 v9" stroke="#7BD3A6" stroke-width="1.5" stroke-linecap="round"/>
      </g>`;
  }
  return '';
}

const mimoCache = new Map();

/* Artwork is memoised per family/legendary. Gradient ids are deterministic per
   family (mg-<family> / glow-<family>): duplicate ids in one document all carry
   the identical definition, so url(#…) references still resolve correctly even
   when the same cached string is rendered several times. */
M.mimoSVG = function (family, legendary = false) {
  const cacheKey = family + '|' + (legendary ? 'l' : 'n');
  if (mimoCache.has(cacheKey)) return mimoCache.get(cacheKey);
  const f = M.FAMILIES[family];
  const gid = 'mg-' + family;
  const glowId = 'glow-' + family;
  const html = `<svg viewBox="0 0 120 120" class="mimo-art" aria-hidden="true">
    <defs>
      <radialGradient id="${gid}" cx="40%" cy="30%" r="75%">
        <stop offset="0%" stop-color="#fff" stop-opacity=".55"/>
        <stop offset="45%" stop-color="${f.c1}"/>
        <stop offset="100%" stop-color="${f.c2}"/>
      </radialGradient>
      <radialGradient id="${glowId}" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stop-color="#FFF3B0" stop-opacity=".9"/>
        <stop offset="60%" stop-color="#FFD54A" stop-opacity=".35"/>
        <stop offset="100%" stop-color="#FFD54A" stop-opacity="0"/>
      </radialGradient>
    </defs>
    <ellipse cx="60" cy="108" rx="30" ry="6" fill="rgba(43,35,64,.12)"/>
    ${legendary ? `<circle cx="60" cy="66" r="48" fill="url(#${glowId})"/>` : ''}
    ${mimoEars(family, f)}
    <path d="M60 26 C86 26 99 46 99 68 C99 90 83 102 60 102 C37 102 21 90 21 68 C21 46 34 26 60 26 Z"
      fill="url(#${gid})"/>
    <ellipse cx="60" cy="92" rx="20" ry="9" fill="#fff" opacity=".18"/>
    ${familyMark(family)}
    <g>
      <ellipse cx="45" cy="69" rx="7" ry="8" fill="#fff"/>
      <ellipse cx="75" cy="69" rx="7" ry="8" fill="#fff"/>
      <circle cx="46" cy="70" r="4.5" fill="#332A4A"/>
      <circle cx="74" cy="70" r="4.5" fill="#332A4A"/>
      <circle cx="47.5" cy="68.3" r="1.6" fill="#fff"/>
      <circle cx="75.5" cy="68.3" r="1.6" fill="#fff"/>
      <ellipse cx="33" cy="80" rx="6" ry="4" fill="#FF9EB8" opacity=".55"/>
      <ellipse cx="87" cy="80" rx="6" ry="4" fill="#FF9EB8" opacity=".55"/>
      <path d="M53 81 Q60 88 67 81" stroke="#4A3350" stroke-width="2.6" fill="none" stroke-linecap="round"/>
    </g>
    ${legendary ? `<g>
      <path d="M45 25 L49 14 L56 22 L60 9 L64 22 L71 14 L75 25 Z" fill="#FFD54A" stroke="#E0A100"
        stroke-width="1.5" stroke-linejoin="round"/>
      <circle cx="60" cy="25" r="2" fill="#FF8FC7"/>
      <g fill="#FFF7C2">
        <path d="M23 20 l2 5 5 2 -5 2 -2 5 -2 -5 -5 -2 5 -2 z"/>
        <path d="M98 33 l1.5 4 4 1.5 -4 1.5 -1.5 4 -1.5 -4 -4 -1.5 4 -1.5 z" opacity=".9"/>
        <path d="M91 15 l1 3 3 1 -3 1 -1 3 -1 -3 -3 -1 3 -1 z" opacity=".8"/>
      </g>
    </g>` : ''}
  </svg>`;
  mimoCache.set(cacheKey, html);
  return html;
}

let spiderCache = null;

M.spiderSVG = function () {
  if (spiderCache) return spiderCache;
  const legs = [
    'M44 62 Q24 56 16 38', 'M42 70 Q20 70 10 56',
    'M42 78 Q20 86 12 100', 'M46 86 Q30 98 28 110',
    'M76 62 Q96 56 104 38', 'M78 70 Q100 70 110 56',
    'M78 78 Q100 86 108 100', 'M74 86 Q90 98 92 110',
  ];
  const html = `<svg viewBox="0 0 120 120" class="spider-art" aria-hidden="true">
    <g fill="none" stroke="#3A2A4D" stroke-width="7" stroke-linecap="round">
      ${legs.map(d => `<path d="${d}"/>`).join('')}
    </g>
    <g fill="none" stroke="#B79BE0" stroke-width="3.5" stroke-linecap="round">
      ${legs.map(d => `<path d="${d}"/>`).join('')}
    </g>
    <ellipse cx="60" cy="77" rx="24" ry="22" fill="#8A6BB0" stroke="#3A2A4D" stroke-width="2"/>
    <ellipse cx="60" cy="72" rx="16" ry="12" fill="#C9AFF0" opacity=".55"/>
    <circle cx="60" cy="51" r="17" fill="#A98BD6" stroke="#3A2A4D" stroke-width="2"/>
    <circle cx="53" cy="48" r="6" fill="#fff"/>
    <circle cx="67" cy="48" r="6" fill="#fff"/>
    <circle cx="54" cy="49" r="2.8" fill="#2B1F3D"/>
    <circle cx="66" cy="49" r="2.8" fill="#2B1F3D"/>
    <path d="M55 57 Q60 61 65 57" stroke="#2B1F3D" stroke-width="2" fill="none" stroke-linecap="round"/>
    <path d="M52 60 l-3 7 M68 60 l3 7" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".85"/>
  </svg>`;
  spiderCache = html;
  return html;
}

/* ============================================================
   Card rendering
   ============================================================ */
M.spiderCardHTML = function (opts = {}) {
  const a11y = opts.ariaHide ? 'aria-hidden="true"' : `role="img" aria-label="${M.L.spiderLabel}"`;
  return `<div class="mcard spider ${opts.mini ? 'mini' : ''}" ${a11y}>
    <div class="mcard-head"><span class="fam-chip">🕷️<span>${M.L.spiderChip}</span></span></div>
    <div class="mcard-art">${M.spiderSVG()}</div>
  </div>`;
};

M.cardFaceHTML = function (side, opts = {}) {
  if (side.kind === 'spider') return M.spiderCardHTML(opts);
  const f = M.FAMILIES[side.family];
  const legendary = !!side.legendary;
  const a11y = opts.ariaHide ? 'aria-hidden="true"' : `role="img" aria-label="${M.cardAria(side)}"`;
  return `<div class="mcard ${legendary ? 'legendary' : ''} ${opts.mini ? 'mini' : ''}" ${a11y}
      style="--c1:${f.c1};--c2:${f.c2};--soft:${f.soft}">
    <div class="mcard-head">
      <span class="fam-chip">${f.icon}<span>${M.familyName(side.family)}</span></span>
      ${legendary ? `<span class="leg-chip" aria-hidden="true">★★</span>` : ''}
    </div>
    <div class="mcard-art">${M.mimoSVG(side.family, legendary)}</div>
  </div>`;
};


M.rulesArt = function (i) {
  if (i === 0) return `
    <div class="mcard mini" style="--c1:#9D8DF1;--c2:#6C5CE7;--soft:#EFECFF" aria-hidden="true">
      <div class="mcard-art">${M.mimoSVG('moon')}</div>
    </div><span class="art-tap" aria-hidden="true">👆</span>`;
  if (i === 1) return `
    <div class="mcard mini" style="--c1:#FFC93C;--c2:#F7971E;--soft:#FFF6DA" aria-hidden="true">
      <div class="mcard-art">${M.mimoSVG('sun')}</div>
    </div><span class="art-vs" aria-hidden="true">↔</span>${M.spiderCardHTML({ mini: true, ariaHide: true })}`;
  return `<span class="art-trophy" aria-hidden="true">🏆</span><span class="art-stars" aria-hidden="true">★ ★ ★</span>`;
};
