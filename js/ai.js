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
const AI_FAMILY_BASE = 0.7;
const AI_FAMILY_LEAD_BONUS = 0.9;
const AI_FAMILY_TIE_BONUS = 0.6;
const AI_RANDOM = 1.6;

const AI_SPIDER_BASE = 0.8;
const AI_SPIDER_SWING = 1.2;      // star swing when the spider changes who is thief
const AI_SPIDER_PROGRESS = 0.25;  // closing a spider deficit without tying yet
const AI_SPIDER_BUFFER = 0.15;    // extra cushion while already making the opponent thief
const AI_SPIDER_RANDOM = 1.4;

/* The trophy a player gives back if the game ended now: their least valuable
   family currently won. Zero if they currently win no trophy. */
M.aiTrophyLoss = function (counts, oppCounts) {
  let loss = 0;
  for (const fam of M.FAMILY_KEYS) {
    if (counts.families[fam] > oppCounts.families[fam]) {
      const star = M.FAMILIES[fam].star;
      if (!loss || star < loss) loss = star;
    }
  }
  return loss;
};

/* Value of handing the opponent one more spider. A spider only matters through
   the end-of-game thief rule (strictly most spiders gives back one trophy),
   so value the actual star swing it causes:
   - tying the spider count when the bot is the thief avoids losing a trophy;
   - pulling ahead when tied makes the opponent the thief;
   - when still behind/ahead, closing the gap or adding a cushion is worth less.
   Giving the opponent a spider never makes the bot worse, so this is never
   negative; only the opportunity cost (the Mimo side) competes with it. */
M.aiSpiderValue = function (mine, theirs) {
  let v = AI_SPIDER_BASE;
  const diff = mine.spiders - theirs.spiders;
  const lossMine = M.aiTrophyLoss(mine, theirs);
  const lossTheirs = M.aiTrophyLoss(theirs, mine);
  const penalty = (d) => d > 0 ? -lossMine : d < 0 ? lossTheirs : 0;
  const swing = penalty(diff - 1) - penalty(diff);
  v += swing * AI_SPIDER_SWING;
  if (diff >= 2) {
    v += lossMine * AI_SPIDER_PROGRESS / (diff - 1);
  } else if (diff <= -1) {
    v += lossTheirs * AI_SPIDER_BUFFER / (1 - diff);
  }
  return v;
};

M.aiMimoValue = function (side, mine, theirs) {
  const f = M.FAMILIES[side.family];
  const weight = side.legendary ? 2 : 1;
  let v = f.star * AI_FAMILY_BASE * weight;
  const my = mine.families[side.family];
  const opp = theirs.families[side.family];
  if (my + weight > opp) v += f.star * AI_FAMILY_LEAD_BONUS;
  if (my >= opp) v += AI_FAMILY_TIE_BONUS;
  return v;
};

M.aiSideValue = function (side, mine, theirs) {
  return side.kind === 'spider'
    ? M.aiSpiderValue(mine, theirs)
    : M.aiMimoValue(side, mine, theirs);
};

M.aiChooseSide = function (card, meIdx) {
  const oppIdx = 1 - meIdx;
  const mine = M.countCollection(M.state.players[meIdx].collection);
  const theirs = M.countCollection(M.state.players[oppIdx].collection);
  const scores = card.sides.map(side => {
    const noise = side.kind === 'spider' ? AI_SPIDER_RANDOM : AI_RANDOM;
    return M.aiSideValue(side, mine, theirs) + Math.random() * noise;
  });
  return scores[0] >= scores[1] ? 0 : 1;
};

/* Pile choice uses the same information a human gets: the visible top side of
   each pile (sides[0]). Scoring reuses the deterministic side values from
   aiChooseSide (no random noise term); aiChoosePile only coin-flips when the
   piles score within 1 point of each other. */
M.aiPileScores = function () {
  const meIdx = M.state.turn;
  const oppIdx = 1 - meIdx;
  const mine = M.countCollection(M.state.players[meIdx].collection);
  const theirs = M.countCollection(M.state.players[oppIdx].collection);
  return M.state.piles.map(pile => {
    if (!pile.length) return -Infinity;
    const side = pile[pile.length - 1].sides[0];
    return M.aiSideValue(side, mine, theirs);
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
