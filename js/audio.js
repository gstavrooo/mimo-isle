'use strict';
/* SPDX-License-Identifier: GPL-3.0-or-later */

/* Sound (tiny WebAudio synth). Loaded after data.js/art.js, before ai.js/fx.js/game.js. */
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
