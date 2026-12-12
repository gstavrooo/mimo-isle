'use strict';
/* SPDX-License-Identifier: GPL-3.0-or-later */

/* Bot scheduling, pile/side choice. Loaded after audio.js, before fx.js/game.js. */
M.aiTimer = null;
M.aiJob = null;      // delayed bot move, kept while the rules popup is open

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

M.maybeAITurn = function () {
  if (M.state.screen !== 'game' || M.state.phase !== 'choosePile') return;
  const p = M.state.players[M.state.turn];
  if (!p || !p.isAI) return;
  M.scheduleAI(() => {
    if (M.state.phase !== 'choosePile' || !M.state.players[M.state.turn].isAI) return;
    const pick = M.aiChoosePile();
    if (pick < 0) return;
    M.drawFromPile(pick);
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

/* Pile choice uses the same information a human gets: the visible top side of
   each pile (sides[0]). Scoring mirrors aiChooseSide's Mimo values (no random
   noise term); aiChoosePile only coin-flips when the piles score within 1
   point of each other. Bot difficulty is otherwise unchanged. */
M.aiPileScores = function () {
  const meIdx = M.state.turn;
  const oppIdx = 1 - meIdx;
  const mine = M.countCollection(M.state.players[meIdx].collection);
  const theirs = M.countCollection(M.state.players[oppIdx].collection);
  return M.state.piles.map(pile => {
    if (!pile.length) return -Infinity;
    const side = pile[pile.length - 1].sides[0];
    if (side.kind === 'spider') {
      let v = 0.8;
      if (theirs.spiders >= mine.spiders) v += 1.6;
      if (mine.spiders > theirs.spiders) v -= 0.8;
      if (M.state.players[oppIdx].collection.length >= 10) v += 0.8;
      return v;
    }
    const f = M.FAMILIES[side.family];
    const weight = side.legendary ? 2 : 1;
    let v = f.star * 0.7 * weight;
    const my = mine.families[side.family];
    const opp = theirs.families[side.family];
    if (my + weight > opp) v += f.star * 0.9;
    if (my >= opp) v += 0.6;
    return v;
  });
};

M.aiChoosePile = function () {
  const scores = M.aiPileScores();
  if (!isFinite(scores[0]) && !isFinite(scores[1])) return -1;
  if (!isFinite(scores[0])) return 1;
  if (!isFinite(scores[1])) return 0;
  if (Math.abs(scores[0] - scores[1]) < 1) return Math.random() < .5 ? 0 : 1;
  return scores[0] >= scores[1] ? 0 : 1;
};
