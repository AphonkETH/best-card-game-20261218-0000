// The card pool: 36 original Emberfall cards across four suits. Creatures carry
// cost / attack / health; spells carry an effect the rules engine resolves.
// Every name, creature and spell here is invented for this game.

import { shuffle } from './random.js';

function creature(id, name, suit, cost, attack, health, rarity, keywords, text) {
  return { id, name, suit, cost, attack, health, rarity, keywords, text, kind: 'creature' };
}
function spell(id, name, suit, cost, rarity, effect, amount, text) {
  return { id, name, suit, cost, attack: 0, health: 0, rarity, keywords: [], effect, amount, text, kind: 'spell' };
}

export const CARD_POOL = [
  // ---- Ember: aggression, burn, swift strikes ----
  creature('cinder-imp', 'Cinder Imp', 'ember', 1, 2, 1, 'common', ['swift'], 'It laughs in sparks.'),
  creature('ash-hound', 'Ash Hound', 'ember', 2, 3, 2, 'common', ['burn'], 'Its bite keeps smouldering.'),
  creature('coal-knight', 'Coal Knight', 'ember', 3, 3, 4, 'rare', ['guard'], 'Sworn to the last warm hearth.'),
  creature('magma-brute', 'Magma Brute', 'ember', 4, 5, 5, 'rare', [], 'Slow. Certain. Molten.'),
  creature('pyre-dancer', 'Pyre Dancer', 'ember', 5, 6, 4, 'epic', ['swift', 'burn'], 'Every step is a small fire.'),
  creature('phoenix-herald', 'Phoenix Herald', 'ember', 7, 7, 6, 'legendary', ['burn', 'drain'], 'It announces the dawn by burning.'),
  spell('ember-lance', 'Ember Lance', 'ember', 2, 'common', 'damageLane', 3, 'Deal 3 to a lane (or the hero behind it).'),
  spell('wildfire', 'Wildfire', 'ember', 5, 'epic', 'damageAllBurn', 2, 'Deal 2 to every enemy lane and set them burning.'),

  // ---- Tide: freeze, aegis shields, healing ----
  creature('mist-sprite', 'Mist Sprite', 'tide', 1, 1, 3, 'common', ['freeze'], 'Cold fingers, colder grin.'),
  creature('shell-warden', 'Shell Warden', 'tide', 2, 1, 5, 'common', ['guard', 'shield'], 'The reef remembers every blow.'),
  creature('tidecaller', 'Tidecaller', 'tide', 3, 2, 5, 'rare', ['shield', 'drain'], 'She bargains with the undertow.'),
  creature('frost-serpent', 'Frost Serpent', 'tide', 4, 4, 4, 'rare', ['freeze'], 'Winter, given a spine.'),
  creature('abyss-choir', 'Abyss Choir', 'tide', 6, 5, 7, 'epic', ['guard', 'drain'], 'Their hymn pulls ships down.'),
  creature('leviathan-pup', 'Leviathan Pup', 'tide', 7, 8, 8, 'legendary', ['shield'], 'Only a pup. Allegedly.'),
  spell('frost-snare', 'Frost Snare', 'tide', 2, 'common', 'freezeLane', 2, 'Deal 2 to a lane and freeze it.'),
  spell('healing-rain', 'Healing Rain', 'tide', 3, 'rare', 'healDraw', 6, 'Restore 6 life. Draw a card.'),

  // ---- Thorn: thorns, guards, growth ----
  creature('sproutling', 'Sproutling', 'thorn', 1, 1, 2, 'common', ['thorns'], 'Small, green, and pointy.'),
  creature('bramble-bear', 'Bramble Bear', 'thorn', 3, 3, 5, 'common', ['thorns', 'guard'], 'Hugs are not advised.'),
  creature('thorn-archer', 'Thorn Archer', 'thorn', 3, 4, 2, 'rare', ['swift'], 'One arrow, grown overnight.'),
  creature('moss-golem', 'Moss Golem', 'thorn', 5, 4, 8, 'rare', ['guard', 'shield'], 'A hill that decided to walk.'),
  creature('briar-witch', 'Briar Witch', 'thorn', 5, 5, 5, 'epic', ['thorns', 'drain'], 'She trades in roots and secrets.'),
  creature('elder-treant', 'Elder Treant', 'thorn', 7, 6, 11, 'legendary', ['guard', 'thorns'], 'Older than the falling sky.'),
  spell('thorn-volley', 'Thorn Volley', 'thorn', 3, 'common', 'damageAll', 2, 'Deal 2 to every enemy lane.'),
  spell('wild-growth', 'Wild Growth', 'thorn', 2, 'rare', 'buffLane', 2, 'Give your creature in a lane +2/+3.'),

  // ---- Storm: chain lightning, tempo, card draw ----
  creature('spark-runner', 'Spark Runner', 'storm', 2, 3, 1, 'common', ['swift'], 'Arrives before the thunder.'),
  creature('gale-fox', 'Gale Fox', 'storm', 3, 3, 3, 'common', ['swift'], 'Nine tails, all weather.'),
  creature('storm-roc', 'Storm Roc', 'storm', 5, 5, 4, 'rare', ['chain'], 'Its shadow is a forecast.'),
  creature('volt-revenant', 'Volt Revenant', 'storm', 4, 4, 3, 'rare', ['drain'], 'It died once. It got over it.'),
  creature('tempest-djinn', 'Tempest Djinn', 'storm', 6, 6, 6, 'epic', ['chain', 'swift'], 'Wishes, granted at gale force.'),
  creature('sky-sovereign', 'Sky Sovereign', 'storm', 8, 9, 7, 'legendary', ['chain', 'guard'], 'The storm wears a crown now.'),
  spell('chain-lightning', 'Chain Lightning', 'storm', 3, 'rare', 'damageAll', 2, 'Deal 2 to every enemy lane.'),
  spell('second-wind', 'Second Wind', 'storm', 1, 'common', 'drawEmber', 2, 'Draw 2 cards. Gain 1 ember.'),

  // ---- Neutral relics of the Emberfall ----
  creature('ember-golem', 'Ember Golem', 'ember', 6, 6, 8, 'epic', ['guard', 'shield'], 'Forged from a fallen star.'),
  creature('glass-owl', 'Glass Owl', 'tide', 2, 2, 2, 'rare', ['swift'], 'It sees through every plan.'),
  spell('aegis-flare', 'Aegis Flare', 'storm', 2, 'common', 'heroShield', 6, 'Gain 6 shield. Draw a card.'),
  spell('starfall', 'Starfall', 'ember', 6, 'legendary', 'damageLane', 7, 'Deal 7 to a lane. The sky agrees.'),
];

export const CARD_BY_ID = Object.fromEntries(CARD_POOL.map((c) => [c.id, c]));

let uidCounter = 1;
// A live card instance: the printed card plus mutable duel state.
export function makeInstance(cardId) {
  const base = CARD_BY_ID[cardId];
  return {
    uid: uidCounter++,
    cardId,
    name: base.name, suit: base.suit, cost: base.cost, kind: base.kind,
    rarity: base.rarity, keywords: base.keywords.slice(), text: base.text,
    effect: base.effect || null, amount: base.amount || 0,
    attack: base.attack, health: base.health, maxHealth: base.health,
    shield: base.keywords.includes('shield') ? 2 : 0,
    burning: false, frozen: false, bornTurn: 0, justPlayed: 0,
  };
}

// A 30-card deck. `biasSuits` tilts the mix (opponents lean into their suit);
// the player's deck is a balanced spread of all four suits.
export function buildDeck(rng, biasSuits, draftedIds) {
  const ids = [];
  const bySuit = { ember: [], tide: [], thorn: [], storm: [] };
  for (const card of CARD_POOL) bySuit[card.suit].push(card.id);
  const curve = [1, 1, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 5, 5, 6, 7];
  const suits = biasSuits && biasSuits.length ? biasSuits : ['ember', 'tide', 'thorn', 'storm'];
  for (let i = 0; i < 30; i++) {
    const suit = suits[i % suits.length];
    const wantCost = curve[i % curve.length];
    const options = bySuit[suit].filter((id) => Math.abs(CARD_BY_ID[id].cost - wantCost) <= 1);
    const pool = options.length ? options : bySuit[suit];
    ids.push(pool[Math.floor(rng() * pool.length)]);
  }
  if (draftedIds) for (const id of draftedIds) ids.push(id);
  return shuffle(rng, ids).map(makeInstance);
}

// Three distinct draft choices, weighted toward the exciting end of the pool.
export function draftChoices(rng) {
  const exciting = CARD_POOL.filter((c) => c.rarity !== 'common' || c.cost >= 3);
  const shuffled = shuffle(rng, exciting);
  const out = [];
  const seenSuits = new Set();
  for (const card of shuffled) {
    if (out.length >= 3) break;
    if (seenSuits.has(card.suit) && out.length < 2) continue;
    seenSuits.add(card.suit);
    out.push(card.id);
  }
  while (out.length < 3) out.push(shuffled[out.length].id);
  return out;
}
