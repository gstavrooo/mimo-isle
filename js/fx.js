'use strict';
/* SPDX-License-Identifier: GPL-3.0-or-later */

/* Card flight/landing animation, confetti, vibration, live-region announcements. Loaded after ai.js, before game.js. */
M.confettiCanvas = null;
M.confettiRaf = 0;
M.flyingCards = new Set();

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

/* Tactile feedback for pre-readers: a tap for a spider sting, a double-tap for
   legendary. Silent when sound is off or the device has no vibration. */
M.vibrate = function (pattern) {
  if (!M.state.sound || !pattern || (Array.isArray(pattern) && !pattern.length)) return false;
  if (typeof navigator === 'undefined' || !navigator.vibrate) return false;
  try { return navigator.vibrate(pattern) !== false; } catch (e) { return false; }
};

/* Persistent aria-live region (#sr-live lives outside #app in index.html, so it
   survives full re-renders); announce outcome-changing events here. */
M.announce = function (text) {
  const el = document.getElementById('sr-live');
  if (el) el.textContent = text;
};

M.handoffTurn = function (receiver, ms) {
  if (M.reducedMotion()) return;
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
