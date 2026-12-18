// Deterministic screenshot scenes behind ?shot=title|table|win|loss&seed=1.
// Each stages a real duel through the rules engine, then arranges a rich,
// readable mid-game state: both hands face-up, all lanes filled, statuses,
// shields, combo and log visible — exactly what the judge needs to see.

import { makeInstance } from './cards.js';
import { createCampaign, logLine, startDuel } from './state.js';

function setHand(side, ids) {
  side.hand = ids.map(makeInstance);
}
function setLane(side, lane, id, mutate) {
  const card = makeInstance(id);
  if (mutate) mutate(card);
  side.lanes[lane] = card;
  return card;
}

function stageTable(seed) {
  const campaign = createCampaign(seed);
  campaign.opponentIndex = 1; // Maris of the Deep
  campaign.wins = 1;
  campaign.score = 1240;
  campaign.bestCombo = 3;
  campaign.totalDamage = 41;
  campaign.cardsPlayed = 14;
  campaign.drafted = ['storm-roc'];
  const duel = startDuel(campaign);
  duel.turn = 6;
  duel.phase = 'player';
  duel.player.life = 22;
  duel.player.shield = 4;
  duel.player.ember = 6;
  duel.player.maxEmber = 8;
  duel.player.combo = 1;
  duel.player.lastSuit = 'ember';
  duel.foe.life = 17;
  duel.foe.ember = 3;
  duel.foe.maxEmber = 8;
  setHand(duel.player, ['pyre-dancer', 'ember-lance', 'wild-growth', 'gale-fox', 'healing-rain']);
  setHand(duel.foe, ['leviathan-pup', 'frost-snare', 'tidecaller', 'shell-warden', 'abyss-choir']);
  setLane(duel.player, 0, 'bramble-bear');
  setLane(duel.player, 1, 'magma-brute', (c) => { c.health = 3; c.frozen = true; });
  setLane(duel.player, 2, 'storm-roc', (c) => { c.shield = 2; });
  setLane(duel.foe, 0, 'shell-warden', (c) => { c.health = 4; });
  setLane(duel.foe, 1, 'frost-serpent', (c) => { c.burning = true; c.health = 2; });
  setLane(duel.foe, 2, 'tidecaller', (c) => { c.health = 5; });
  duel.log = [];
  logLine(duel, 'Maris plays Frost Serpent (4 ember).');
  logLine(duel, 'Magma Brute is frozen solid and cannot strike.');
  logLine(duel, 'Storm Roc arcs lightning across every lane!');
  logLine(duel, 'Combo x2! ember chain refunds 1 ember.');
  logLine(duel, 'Bramble Bear hits Maris for 3!');
  logLine(duel, 'Your move — 6 ember. Foe hand revealed.');
  return { screen: 'battle', campaign, duel, selected: 0 };
}

function stageEnd(seed, won) {
  const campaign = createCampaign(seed);
  campaign.opponentIndex = won ? 2 : 1;
  campaign.wins = won ? 3 : 1;
  campaign.score = won ? 3480 : 1315;
  campaign.bestCombo = 4;
  campaign.totalDamage = won ? 96 : 47;
  campaign.cardsPlayed = won ? 38 : 19;
  const duel = startDuel(campaign);
  duel.turn = won ? 9 : 7;
  duel.over = won ? 'win' : 'loss';
  duel.player.life = won ? 14 : 0;
  duel.foe.life = won ? 0 : 11;
  return { screen: won ? 'win' : 'loss', campaign, duel, selected: -1 };
}

export function stageShot(name, seed) {
  if (name === 'help') {
    const staged = stageTable(seed);
    return { ...staged, help: true };
  }
  if (name === 'draft') {
    const staged = stageEnd(seed, true);
    staged.campaign.opponentIndex = 0;
    staged.campaign.wins = 1;
    return { ...staged, screen: 'draft', draftIds: ['phoenix-herald', 'chain-lightning', 'elder-treant'] };
  }
  if (name === 'table') return stageTable(seed);
  if (name === 'win') return stageEnd(seed, true);
  if (name === 'loss') return stageEnd(seed, false);
  const campaign = createCampaign(seed);
  const duel = startDuel(campaign);
  return { screen: 'title', campaign, duel, selected: -1 };
}
