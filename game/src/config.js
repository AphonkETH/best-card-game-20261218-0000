// Emberfall Duel — shared constants: board geometry, the four elemental suits,
// rarity frames, the keyword glossary and the three campaign opponents.

export const VIEW_W = 1280;
export const VIEW_H = 720;
export const LANES = 3;
export const HAND_LIMIT = 7;
export const START_LIFE = 30;
export const START_HAND = 5;
export const MAX_EMBER = 10;

export const SUITS = {
  ember: { name: 'Ember', color: '#ff7a3c', deep: '#7a2408', pale: '#ffd9a8', glyph: 'flame' },
  tide:  { name: 'Tide',  color: '#39b6ff', deep: '#0a3d63', pale: '#c4ecff', glyph: 'drop' },
  thorn: { name: 'Thorn', color: '#5fd35f', deep: '#14532a', pale: '#d8ffc9', glyph: 'leaf' },
  storm: { name: 'Storm', color: '#c07bff', deep: '#3d1663', pale: '#ecd9ff', glyph: 'bolt' },
};
export const SUIT_KEYS = Object.keys(SUITS);

export const RARITIES = {
  common:    { name: 'Common',    frame: '#8d99ae' },
  rare:      { name: 'Rare',      frame: '#3fa9f5' },
  epic:      { name: 'Epic',      frame: '#b45cff' },
  legendary: { name: 'Legendary', frame: '#ffb52e' },
};

export const KEYWORDS = {
  swift:  'Swift — strikes the moment it lands',
  guard:  'Guard — face damage is redirected here',
  thorns: 'Thorns — attackers take 2 back',
  burn:   'Burn — victim takes 2 at turn start',
  freeze: 'Freeze — victim skips its next attack',
  drain:  'Drain — its hero heals for damage dealt',
  shield: 'Aegis — enters with a shield that absorbs damage',
  chain:  'Chain — on play, zaps every enemy lane for 1',
};

export const OPPONENTS = [
  {
    name: 'Pell the Ashling', title: 'Keeper of the Cinder Gate', suit: 'ember',
    life: 24, skill: 0.45, hue: 24, horns: 2,
    taunt: 'Mind the sparks, little duelist.',
    deckBias: ['ember', 'ember', 'storm'],
  },
  {
    name: 'Maris of the Deep', title: 'Tidecaller of the Sunken Court', suit: 'tide',
    life: 28, skill: 0.72, hue: 205, horns: 0,
    taunt: 'The tide reads your hand. So do I.',
    deckBias: ['tide', 'tide', 'thorn'],
  },
  {
    name: 'Vex, Storm Sovereign', title: 'Last voice of the Emberfall', suit: 'storm',
    life: 32, skill: 1.0, hue: 272, horns: 3,
    taunt: 'Kneel, or be scattered to the wind.',
    deckBias: ['storm', 'storm', 'ember'],
  },
];

export const PLAYER_HERO = { name: 'You — Ember Warden', title: 'Last warden of the falling sky', hue: 38, horns: 1 };
