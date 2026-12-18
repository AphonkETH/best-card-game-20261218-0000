// Emberfall Duel rules engine — pure state, no drawing, no browser.
// A duel: three lanes, one creature per lane per side. On your turn you spend
// ember (which grows by 1 each round) to play creatures and spells; ending the
// turn makes every creature you control strike across its lane. Chain cards of
// the same suit in one turn to build a combo that refunds ember, and park
// same-suit neighbours side by side for the Kindred attack bonus. The foe's
// hand is face-up ("Ember Sight"), so every AI threat can be read and countered.

import { HAND_LIMIT, LANES, MAX_EMBER, OPPONENTS, START_HAND, START_LIFE } from './config.js';
import { buildDeck, makeInstance } from './cards.js';
import { makeRng } from './random.js';

export function createCampaign(seed) {
  return {
    rng: makeRng(seed),
    opponentIndex: 0,
    drafted: [],
    score: 0,
    wins: 0,
    duel: null,
    bestCombo: 0,
    totalDamage: 0,
    cardsPlayed: 0,
  };
}

function makeSide(life, deck) {
  return {
    life, maxLife: life, shield: 0,
    deck, hand: [], lanes: [null, null, null],
    ember: 0, maxEmber: 0, fatigue: 0,
    lastSuit: null, combo: 0,
  };
}

export function startDuel(campaign) {
  const opponent = OPPONENTS[campaign.opponentIndex];
  const player = makeSide(START_LIFE, buildDeck(campaign.rng, ['ember', 'tide', 'thorn', 'storm', 'ember', 'storm'], campaign.drafted));
  const foe = makeSide(opponent.life, buildDeck(campaign.rng, opponent.deckBias, null));
  const duel = {
    opponent, player, foe, turn: 1, phase: 'player', over: null,
    log: [], selected: -1, busy: false,
  };
  campaign.duel = duel;
  drawCards(duel, 'player', START_HAND);
  drawCards(duel, 'foe', START_HAND);
  beginTurn(duel, 'player');
  logLine(duel, `Duel ${campaign.opponentIndex + 1}: ${opponent.name} — “${opponent.taunt}”`);
  return duel;
}

export function logLine(duel, text) {
  duel.log.push(text);
  if (duel.log.length > 40) duel.log.shift();
}

export function sideOf(duel, who) { return who === 'player' ? duel.player : duel.foe; }
export function otherOf(who) { return who === 'player' ? 'foe' : 'player'; }

export function drawCards(duel, who, count) {
  const side = sideOf(duel, who);
  const events = [];
  for (let i = 0; i < count; i++) {
    if (!side.deck.length) {
      side.fatigue += 1;
      damageHero(duel, who, side.fatigue, events, 'fatigue');
      logLine(duel, `${who === 'player' ? 'You' : duel.opponent.name} draw from an empty deck — fatigue ${side.fatigue}!`);
      continue;
    }
    const card = side.deck.pop();
    if (side.hand.length >= HAND_LIMIT) {
      logLine(duel, `${card.name} burns away — hand full.`);
      events.push({ type: 'burnCard', who, name: card.name });
    } else {
      side.hand.push(card);
      events.push({ type: 'draw', who });
    }
  }
  return events;
}

export function beginTurn(duel, who) {
  const side = sideOf(duel, who);
  side.maxEmber = Math.min(MAX_EMBER, (who === 'foe' ? 1 : 2) + duel.turn); // the warden's ember kindles first
  side.ember = side.maxEmber;
  side.lastSuit = null;
  side.combo = 0;
  const events = [];
  // Burning creatures smoulder at the start of their controller's turn.
  for (let lane = 0; lane < LANES; lane++) {
    const creature = side.lanes[lane];
    if (creature && creature.burning) {
      logLine(duel, `${creature.name} smoulders for 2.`);
      damageCreature(duel, who, lane, 2, events);
    }
  }
  return events;
}

export function kindredBonus(side, lane) {
  const creature = side.lanes[lane];
  if (!creature) return 0;
  let bonus = 0;
  for (const near of [lane - 1, lane + 1]) {
    const neighbour = side.lanes[near];
    if (neighbour && neighbour.suit === creature.suit) bonus += 1;
  }
  return bonus;
}

export function effectiveAttack(side, lane) {
  const creature = side.lanes[lane];
  return creature ? creature.attack + kindredBonus(side, lane) : 0;
}

export function canPlay(duel, who, handIndex, lane) {
  const side = sideOf(duel, who);
  const card = side.hand[handIndex];
  if (!card || duel.over) return false;
  if (card.cost > side.ember) return false;
  if (card.kind === 'creature' && side.lanes[lane]) return false;
  if (card.effect === 'buffLane' && !side.lanes[lane]) return false;
  return true;
}

// Play hand[handIndex] into `lane` (spells aim at that lane too). Returns the
// animation/log events the presentation layer should show.
export function playCard(campaign, duel, who, handIndex, lane) {
  const side = sideOf(duel, who);
  const foeSide = sideOf(duel, otherOf(who));
  const card = side.hand[handIndex];
  const events = [];
  if (!card || !canPlay(duel, who, handIndex, lane)) return events;
  side.hand.splice(handIndex, 1);
  side.ember -= card.cost;
  if (who === 'player') campaign.cardsPlayed += 1;

  // Suit combo: chaining the same suit refunds ember and feeds the score.
  if (side.lastSuit === card.suit) {
    side.combo += 1;
    side.ember = Math.min(MAX_EMBER, side.ember + 1);
    if (who === 'player') {
      campaign.bestCombo = Math.max(campaign.bestCombo, side.combo + 1);
      campaign.score += 15 * side.combo;
    }
    logLine(duel, `Combo x${side.combo + 1}! ${card.suit} chain refunds 1 ember.`);
    events.push({ type: 'combo', who, combo: side.combo + 1, suit: card.suit });
  } else {
    side.combo = 0;
  }
  side.lastSuit = card.suit;

  const actor = who === 'player' ? 'You play' : `${duel.opponent.name.split(',')[0]} plays`;
  logLine(duel, `${actor} ${card.name} (${card.cost} ember).`);
  events.push({ type: 'play', who, lane, card });

  if (card.kind === 'creature') {
    card.bornTurn = duel.turn;
    card.justPlayed = 1;
    side.lanes[lane] = card;
    if (card.keywords.includes('chain')) {
      for (let l = 0; l < LANES; l++) {
        if (foeSide.lanes[l]) damageCreature(duel, otherOf(who), l, 1, events);
      }
      logLine(duel, `${card.name} arcs lightning across every lane!`);
    }
    if (card.keywords.includes('swift')) {
      strikeLane(campaign, duel, who, lane, events);
    }
  } else {
    resolveSpell(campaign, duel, who, card, lane, events);
  }
  checkDuelEnd(campaign, duel);
  return events;
}

function resolveSpell(campaign, duel, who, card, lane, events) {
  const side = sideOf(duel, who);
  const foeWho = otherOf(who);
  const foeSide = sideOf(duel, foeWho);
  events.push({ type: 'spell', who, lane, card });
  switch (card.effect) {
    case 'damageLane':
    case 'freezeLane': {
      if (foeSide.lanes[lane]) {
        if (card.effect === 'freezeLane') foeSide.lanes[lane].frozen = true;
        damageCreature(duel, foeWho, lane, card.amount, events);
      } else {
        damageHero(duel, foeWho, card.amount, events, card.name);
        if (who === 'player') campaign.totalDamage += card.amount;
      }
      break;
    }
    case 'damageAll':
    case 'damageAllBurn': {
      let hit = 0;
      for (let l = 0; l < LANES; l++) {
        if (foeSide.lanes[l]) {
          hit += 1;
          if (card.effect === 'damageAllBurn') foeSide.lanes[l].burning = true;
          damageCreature(duel, foeWho, l, card.amount, events);
        }
      }
      if (!hit) { damageHero(duel, foeWho, 2, events, card.name); }
      break;
    }
    case 'healDraw':
      side.life = Math.min(side.maxLife, side.life + card.amount);
      events.push({ type: 'heal', who, amount: card.amount });
      drawCards(duel, who, 1);
      break;
    case 'buffLane': {
      const target = side.lanes[lane];
      if (target) {
        target.attack += 2; target.health += 3; target.maxHealth += 3;
        events.push({ type: 'buff', who, lane });
        logLine(duel, `${target.name} surges to ${target.attack}/${target.health}.`);
      }
      break;
    }
    case 'drawEmber':
      drawCards(duel, who, card.amount);
      side.ember = Math.min(MAX_EMBER, side.ember + 1);
      break;
    case 'heroShield':
      side.shield += card.amount;
      events.push({ type: 'shield', who, amount: card.amount });
      drawCards(duel, who, 1);
      break;
    default:
      break;
  }
}

export function damageCreature(duel, who, lane, amount, events) {
  const side = sideOf(duel, who);
  const creature = side.lanes[lane];
  if (!creature || amount <= 0) return;
  let left = amount;
  if (creature.shield > 0) {
    const absorbed = Math.min(creature.shield, left);
    creature.shield -= absorbed;
    left -= absorbed;
  }
  creature.health -= left;
  events.push({ type: 'damage', who, lane, amount, name: creature.name });
  if (creature.health <= 0) {
    side.lanes[lane] = null;
    logLine(duel, `${creature.name} falls in lane ${lane + 1}.`);
    events.push({ type: 'death', who, lane, name: creature.name, suit: creature.suit });
  }
}

export function damageHero(duel, who, amount, events, source) {
  const side = sideOf(duel, who);
  let left = amount;
  if (side.shield > 0) {
    const absorbed = Math.min(side.shield, left);
    side.shield -= absorbed;
    left -= absorbed;
    if (absorbed) logLine(duel, `Aegis absorbs ${absorbed}.`);
  }
  side.life -= left;
  events.push({ type: 'heroDamage', who, amount, source });
}

// One creature strikes across its lane: into the opposing creature, into a
// Guard that intercepts, or straight at the hero.
export function strikeLane(campaign, duel, who, lane, events) {
  const side = sideOf(duel, who);
  const foeWho = otherOf(who);
  const foeSide = sideOf(duel, foeWho);
  const attacker = side.lanes[lane];
  if (!attacker || duel.over) return;
  if (attacker.frozen) {
    attacker.frozen = false;
    logLine(duel, `${attacker.name} is frozen solid and cannot strike.`);
    events.push({ type: 'frozenSkip', who, lane });
    return;
  }
  const power = effectiveAttack(side, lane);
  if (power <= 0) return;
  events.push({ type: 'strike', who, lane, power });
  let targetLane = foeSide.lanes[lane] ? lane : -1;
  if (targetLane === -1) {
    // A Guard anywhere intercepts face damage.
    for (let l = 0; l < LANES; l++) {
      const guard = foeSide.lanes[l];
      if (guard && guard.keywords.includes('guard')) { targetLane = l; break; }
    }
    if (targetLane !== -1) logLine(duel, `${foeSide.lanes[targetLane].name} guards the hero!`);
  }
  if (targetLane !== -1) {
    const defender = foeSide.lanes[targetLane];
    if (attacker.keywords.includes('burn')) defender.burning = true;
    if (attacker.keywords.includes('freeze')) defender.frozen = true;
    damageCreature(duel, foeWho, targetLane, power, events);
    if (defender.keywords.includes('thorns') && side.lanes[lane] === attacker) {
      logLine(duel, `Thorns bite ${attacker.name} for 2.`);
      damageCreature(duel, who, lane, 2, events);
    }
  } else {
    damageHero(duel, foeWho, power, events, attacker.name);
    logLine(duel, `${attacker.name} hits ${foeWho === 'player' ? 'you' : duel.opponent.name.split(',')[0]} for ${power}!`);
    if (who === 'player') { campaign.totalDamage += power; campaign.score += power * 10; }
  }
  if (attacker.keywords.includes('drain') && side.lanes[lane] === attacker) {
    side.life = Math.min(side.maxLife, side.life + power);
    events.push({ type: 'heal', who, amount: power });
  }
  checkDuelEnd(campaign, duel);
}

// End-of-turn combat: every creature of `who` strikes, lane by lane.
export function resolveCombat(campaign, duel, who) {
  const events = [];
  for (let lane = 0; lane < LANES && !duel.over; lane++) {
    strikeLane(campaign, duel, who, lane, events);
  }
  return events;
}

export function checkDuelEnd(campaign, duel) {
  if (duel.over) return duel.over;
  if (duel.foe.life <= 0) {
    duel.over = 'win';
    campaign.wins += 1;
    campaign.score += 500 + Math.max(0, duel.player.life) * 20;
    logLine(duel, `${duel.opponent.name} is defeated!`);
  } else if (duel.player.life <= 0) {
    duel.over = 'loss';
    logLine(duel, 'The Ember Warden falls…');
  }
  return duel.over;
}

// After a won duel: draft the chosen card into the deck and heal a little.
export function applyDraft(campaign, cardId) {
  campaign.drafted.push(cardId);
  campaign.score += 100;
}

export function previewCard(cardId) {
  return makeInstance(cardId);
}
