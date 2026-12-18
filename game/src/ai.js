// The opponent's brain. Because the foe's hand is face-up, its choices are
// meant to be readable: it values board presence, kills what it can, guards
// when behind, chains its own suit for combo refunds, and takes lethal when
// it sees it. `skill` (0..1) is how often it plays the best line it found
// instead of a merely decent one — Pell daydreams, Vex does not.

import { LANES } from './config.js';
import { canPlay, effectiveAttack } from './state.js';

function creatureValue(card) {
  let value = card.attack * 1.6 + card.health * 1.1 + card.shield * 0.8;
  if (card.keywords.includes('guard')) value += 2.2;
  if (card.keywords.includes('swift')) value += card.attack * 0.9;
  if (card.keywords.includes('thorns')) value += 1.6;
  if (card.keywords.includes('burn')) value += 1.4;
  if (card.keywords.includes('freeze')) value += 1.6;
  if (card.keywords.includes('drain')) value += 1.8;
  if (card.keywords.includes('chain')) value += 2.0;
  return value;
}

// Score one candidate play (hand index + lane) from the foe's seat.
function scorePlay(duel, handIndex, lane) {
  const foe = duel.foe;
  const player = duel.player;
  const card = foe.hand[handIndex];
  let score = -card.cost * 0.55;
  if (foe.lastSuit === card.suit) score += 2.4; // combo refund + chain
  const opposing = player.lanes[lane];
  if (card.kind === 'creature') {
    score += creatureValue(card);
    if (opposing) {
      // A body that trades up across the lane is worth more.
      if (card.attack >= opposing.health) score += 3 + opposing.attack;
      if (card.health > opposing.attack) score += 1.5;
      if (opposing.keywords.includes('thorns')) score -= 1.2;
    } else {
      score += card.attack * 1.3; // unblocked lane = face damage next combat
      const guardElsewhere = foe.lanes.some((c) => c && c.keywords.includes('guard'));
      if (card.keywords.includes('guard') && foe.life < 14 && !guardElsewhere) score += 3;
    }
    // Kindred: park beside a same-suit neighbour.
    for (const near of [lane - 1, lane + 1]) {
      const neighbour = foe.lanes[near];
      if (neighbour && neighbour.suit === card.suit) score += 1.6;
    }
    if (card.keywords.includes('swift') && !opposing && card.attack >= player.life + player.shield) {
      score += 100; // lethal
    }
  } else {
    switch (card.effect) {
      case 'damageLane':
      case 'freezeLane':
        if (opposing) {
          score += Math.min(card.amount, opposing.health) * 1.7;
          if (card.amount >= opposing.health) score += 3 + opposing.attack;
          if (card.effect === 'freezeLane' && opposing.attack >= 4) score += 2;
        } else {
          score += card.amount * 1.5;
          if (card.amount >= player.life + player.shield) score += 100;
        }
        break;
      case 'damageAll':
      case 'damageAllBurn': {
        let hits = 0;
        for (const target of player.lanes) {
          if (target) { hits += 1; score += Math.min(card.amount, target.health) * 1.5; if (card.amount >= target.health) score += 2.5; }
        }
        if (!hits) score -= 4;
        break;
      }
      case 'healDraw':
        score += foe.life < foe.maxLife - 4 ? 5 : 1.2;
        break;
      case 'buffLane': {
        const own = foe.lanes[lane];
        if (own) score += 4 + (player.lanes[lane] ? 1.5 : 2.5);
        break;
      }
      case 'drawEmber':
        score += 3.2;
        break;
      case 'heroShield':
        score += foe.life < 16 ? 4.5 : 2.2;
        break;
      default:
        score += 1;
    }
  }
  return score;
}

// The foe's next play, or null when it is done spending. Called repeatedly
// by the turn sequencer so each AI card lands with its own animation beat.
export function chooseAiPlay(campaign, duel) {
  const foe = duel.foe;
  const candidates = [];
  for (let handIndex = 0; handIndex < foe.hand.length; handIndex++) {
    for (let lane = 0; lane < LANES; lane++) {
      if (!canPlay(duel, 'foe', handIndex, lane)) continue;
      candidates.push({ handIndex, lane, score: scorePlay(duel, handIndex, lane) });
    }
  }
  if (!candidates.length) return null;
  candidates.sort((a, b) => b.score - a.score);
  const best = candidates[0];
  if (best.score < 0.4) return null; // holding a weak hand beats wasting it
  const skill = duel.opponent.skill;
  if (campaign.rng() > skill && candidates.length > 1) {
    const decent = candidates.filter((c) => c.score > 0.4).slice(0, 3);
    return decent[Math.floor(campaign.rng() * decent.length)];
  }
  return best;
}

// How much face damage the foe threatens next combat — shown to the player
// as the "incoming" warning so the readable hand actually informs defence.
export function incomingThreat(duel) {
  let total = 0;
  for (let lane = 0; lane < LANES; lane++) {
    if (duel.foe.lanes[lane] && !duel.player.lanes[lane]) {
      total += effectiveAttack(duel.foe, lane);
    }
  }
  return total;
}
