// Emberfall Duel — boot, screen flow and the turn sequencer.
// Screens: title -> battle (x3 duels, draft between) -> win / loss.
// The sequencer staggers combat and AI plays so every card lands with a beat:
// slam, burst, floating numbers, sound. Rules live in state.js, the foe's
// brain in ai.js, drawing in render.js/art.js, sound in audio.js.

import { START_LIFE } from './config.js';
import { draftChoices } from './cards.js';
import { applyDraft, beginTurn, canPlay, createCampaign, drawCards, logLine, playCard, resolveCombat, startDuel } from './state.js';
import { chooseAiPlay } from './ai.js';
import { createRenderer, LANE_X } from './render.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { createFx } from './fx.js';
import { makeRng } from './random.js';
import { stageShot } from './shots.js';

const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const renderer = createRenderer(canvas);
const audio = createAudio();
const fx = createFx(makeRng(seed ^ 0x9e3779b9));

const game = {
  screen: 'title',
  campaign: createCampaign(seed),
  duel: null,
  selected: -1,
  hover: null,
  help: false,
  paused: false,
  draftIds: [],
  time: 0,
  carryLife: null,
};
game.duel = startDuel(game.campaign);

// ---- tiny scheduler: game-time based, so pause/help freeze the sequence ----
const queue = [];
function schedule(delaySeconds, fn) {
  queue.push({ at: game.time + delaySeconds, fn });
}
function runQueue() {
  for (let i = queue.length - 1; i >= 0; i--) {
    if (queue[i].at <= game.time) {
      const job = queue.splice(i, 1)[0];
      job.fn();
    }
  }
}

function announce(message) {
  status.textContent = message;
}

// ---- turning rules events into juice ----
function lanePoint(who, lane) {
  return { x: LANE_X[lane], y: who === 'foe' ? 253 : 453 };
}
function heroPoint(who) {
  return who === 'foe' ? { x: 112, y: 84 } : { x: 112, y: 568 };
}

function presentEvents(events, stagger) {
  events.forEach((event, i) => {
    schedule((stagger || 0) * i, () => presentEvent(event));
  });
}

function presentEvent(event) {
  const duel = game.duel;
  switch (event.type) {
    case 'play': {
      event.card.slamAt = game.time;
      const p = lanePoint(event.who, event.lane);
      fx.burst(p.x, p.y + 60, event.card.suit, 20, 170);
      if (event.card.kind === 'spell') audio.spell(event.card.suit);
      else audio.playCard(event.card.suit);
      break;
    }
    case 'spell': {
      const p = lanePoint(event.who === 'player' ? 'foe' : 'player', event.lane);
      fx.burst(p.x, p.y, event.card.suit, 26, 230);
      break;
    }
    case 'strike': {
      const from = lanePoint(event.who, event.lane);
      const to = lanePoint(event.who === 'player' ? 'foe' : 'player', event.lane);
      fx.burst(to.x, to.y, null, 12, 150);
      fx.floater((from.x + to.x) / 2, 353, '⚔', '#ffd94d', 26);
      audio.hit();
      break;
    }
    case 'damage': {
      const p = lanePoint(event.who, event.lane);
      fx.floater(p.x, p.y - 40, `-${event.amount}`, '#ff8a7a', 32);
      break;
    }
    case 'heroDamage': {
      const p = heroPoint(event.who);
      fx.floater(p.x, p.y - 56, `-${event.amount} ♥`, '#ff5a4d', 36);
      fx.burst(p.x, p.y, 'ember', 22, 200);
      fx.addShake(event.who === 'player' ? 9 : 6);
      audio.heroHit();
      break;
    }
    case 'death': {
      const p = lanePoint(event.who, event.lane);
      fx.burst(p.x, p.y, event.suit, 34, 240);
      fx.floater(p.x, p.y - 70, `${event.name} falls`, '#ffe9c9', 20);
      audio.death();
      break;
    }
    case 'heal': {
      const p = heroPoint(event.who);
      fx.floater(p.x, p.y - 56, `+${event.amount} ♥`, '#7eff96', 30);
      audio.heal();
      break;
    }
    case 'combo':
      fx.floater(640, 330, `COMBO x${event.combo}!`, '#ffd94d', 40);
      fx.burst(640, 330, event.suit, 26, 220);
      audio.combo(event.combo);
      break;
    case 'shield': {
      const p = heroPoint(event.who);
      fx.floater(p.x, p.y - 56, `⛨ +${event.amount}`, '#57c7ff', 28);
      audio.shield();
      break;
    }
    case 'buff': {
      const p = lanePoint(event.who, event.lane);
      fx.floater(p.x, p.y - 50, '+2/+3', '#7eff96', 30);
      fx.burst(p.x, p.y, 'thorn', 18, 160);
      break;
    }
    case 'frozenSkip': {
      const p = lanePoint(event.who, event.lane);
      fx.floater(p.x, p.y - 50, 'FROZEN', '#57c7ff', 24);
      break;
    }
    case 'draw':
      if (event.who === 'player') audio.draw();
      break;
    default:
      break;
  }
  if (duel && duel.over && game.screen === 'battle') scheduleEndScreen();
}

let endScheduled = false;
function scheduleEndScreen() {
  if (endScheduled) return;
  endScheduled = true;
  schedule(1.15, () => {
    endScheduled = false;
    if (!game.duel.over) return;
    game.screen = game.duel.over === 'win' ? 'win' : 'loss';
    game.selected = -1;
    if (game.duel.over === 'win') {
      audio.win();
      for (let i = 0; i < 5; i++) {
        schedule(i * 0.16, () => fx.burst(340 + i * 150, 240 + (i % 2) * 70, ['ember', 'tide', 'thorn', 'storm'][i % 4], 30, 260));
      }
      announce(`Victory over ${game.duel.opponent.name}. Score ${game.campaign.score}.`);
    } else {
      audio.lose();
      announce(`Defeat. ${game.duel.opponent.name} prevails.`);
    }
  });
}

// ---- campaign flow ----
function newCampaign() {
  game.campaign = createCampaign(Math.floor(Math.random() * 4294967296));
  game.carryLife = null;
  beginDuel();
}

function beginDuel() {
  game.duel = startDuel(game.campaign);
  if (game.carryLife !== null) {
    game.duel.player.life = Math.min(START_LIFE, game.carryLife);
    game.carryLife = null;
  }
  game.screen = 'battle';
  game.selected = -1;
  game.paused = false;
  endScheduled = false;
  announce(`Duel ${game.campaign.opponentIndex + 1}: ${game.duel.opponent.name}. Your move.`);
}

function retryDuel() {
  // Re-fight the same opponent; score from earlier duels stands.
  game.duel = startDuel(game.campaign);
  game.screen = 'battle';
  game.selected = -1;
  game.paused = false;
  endScheduled = false;
  announce(`Rematch: ${game.duel.opponent.name}. Your move.`);
}

function openDraft() {
  game.draftIds = draftChoices(game.campaign.rng);
  game.screen = 'draft';
  announce('Choose one card to add to your deck.');
}

function pickDraft(index) {
  const id = game.draftIds[index];
  if (!id) return;
  applyDraft(game.campaign, id);
  game.carryLife = game.duel.player.life + 8;
  game.campaign.opponentIndex += 1;
  audio.heal();
  beginDuel();
}

// ---- player actions ----
function selectCard(index) {
  const duel = game.duel;
  if (game.screen !== 'battle' || duel.phase !== 'player' || duel.busy || duel.over) return;
  const card = duel.player.hand[index];
  if (!card) return;
  if (card.cost > duel.player.ember) {
    fx.floater(640, 500, `Need ${card.cost} ember`, '#ff8a7a', 24);
    audio.click();
    return;
  }
  game.selected = game.selected === index ? -1 : index;
  audio.select();
}

function playSelectedToLane(lane) {
  const duel = game.duel;
  if (game.screen !== 'battle' || game.selected < 0 || duel.busy || duel.over) return false;
  const card = duel.player.hand[game.selected];
  if (!card) return false;
  if (!canPlay(duel, 'player', game.selected, lane)) {
    fx.floater(LANE_X[lane], 430, card.kind === 'creature' ? 'Lane occupied' : 'No target there', '#ff8a7a', 22);
    audio.click();
    return false;
  }
  const events = playCard(game.campaign, duel, 'player', game.selected, lane);
  game.selected = -1;
  presentEvents(events, 0.05);
  if (duel.over) scheduleEndScreen();
  return true;
}

function endTurn() {
  const duel = game.duel;
  if (game.screen !== 'battle' || duel.phase !== 'player' || duel.busy || duel.over) return;
  duel.busy = true;
  game.selected = -1;
  duel.phase = 'combat';
  logLine(duel, '— Your lanes strike! —');
  audio.click();
  const events = resolveCombat(game.campaign, duel, 'player');
  presentEvents(events, 0.28);
  const combatTime = 0.35 + events.length * 0.28;
  schedule(combatTime, () => {
    if (duel.over) { duel.busy = false; scheduleEndScreen(); return; }
    foeTurn();
  });
}

function foeTurn() {
  const duel = game.duel;
  duel.phase = 'foe';
  presentEvents(beginTurn(duel, 'foe'), 0.1);
  presentEvents(drawCards(duel, 'foe', 1), 0);
  logLine(duel, `— ${duel.opponent.name.split(',')[0]} moves —`);
  const stepAi = () => {
    if (duel.over) { duel.busy = false; scheduleEndScreen(); return; }
    const choice = chooseAiPlay(game.campaign, duel);
    if (!choice) {
      schedule(0.45, foeCombat);
      return;
    }
    const events = playCard(game.campaign, duel, 'foe', choice.handIndex, choice.lane);
    presentEvents(events, 0.06);
    schedule(0.85, stepAi);
  };
  schedule(0.7, stepAi);
}

function foeCombat() {
  const duel = game.duel;
  logLine(duel, '— Enemy lanes strike! —');
  const events = resolveCombat(game.campaign, duel, 'foe');
  presentEvents(events, 0.28);
  schedule(0.4 + events.length * 0.28, () => {
    duel.busy = false;
    if (duel.over) { scheduleEndScreen(); return; }
    duel.turn += 1;
    duel.phase = 'player';
    presentEvents(beginTurn(duel, 'player'), 0.1);
    presentEvents(drawCards(duel, 'player', 1), 0);
    logLine(duel, `Turn ${duel.turn} — ${duel.player.maxEmber} ember. Your move.`);
    announce(`Turn ${duel.turn}. ${duel.player.life} life, ${duel.player.ember} ember.`);
  });
}

// ---- input routing ----
function handleAction(hit) {
  if (!hit) return;
  audio.unlock();
  audio.startDrone();
  switch (hit.action) {
    case 'start': audio.click(); newCampaign(); break;
    case 'howto': game.help = true; audio.click(); break;
    case 'closeHelp': game.help = false; audio.click(); break;
    case 'mute': audio.toggleMute(); break;
    case 'pause': if (game.screen === 'battle') game.paused = !game.paused; break;
    case 'resume': game.paused = false; break;
    case 'restart': if (game.screen === 'battle') retryDuel(); break;
    case 'retry': retryDuel(); break;
    case 'title': game.screen = 'title'; game.paused = false; game.help = false; break;
    case 'endTurn': endTurn(); break;
    case 'draft': openDraft(); break;
    case 'draftCard': pickDraft(hit.data.index); break;
    case 'handCard': selectCard(hit.data.index); break;
    case 'lane': playSelectedToLane(hit.data.lane); break;
    default: break;
  }
}

let downHit = null;
createInput(canvas, renderer, {
  onHover(point) { game.hover = point; },
  onPointerDown(point) {
    const hit = renderer.hitAt(point.x, point.y);
    downHit = hit;
    // Hand cards select on press so a drag onto a lane also works.
    if (hit && hit.action === 'handCard' && !game.help && !game.paused) selectCard(hit.data.index);
  },
  onPointerUp(point) {
    const hit = renderer.hitAt(point.x, point.y);
    if (game.help) {
      if (hit && hit.action === 'closeHelp') handleAction(hit);
      return;
    }
    if (game.paused && game.screen === 'battle') {
      if (hit && ['resume', 'restart', 'title'].includes(hit.action)) handleAction(hit);
      return;
    }
    if (!hit) { if (game.screen === 'battle') game.selected = -1; return; }
    if (hit.action === 'handCard') return; // handled on press
    if (hit.action === 'lane') { playSelectedToLane(hit.data.lane); return; }
    if (downHit && downHit.action === hit.action) handleAction(hit);
  },
  onKey(intent) {
    audio.unlock();
    if (intent.type === 'help') { game.help = !game.help; return; }
    if (intent.type === 'mute') { audio.toggleMute(); return; }
    if (game.help) { if (intent.type === 'pause' || intent.type === 'confirm') game.help = false; return; }
    if (intent.type === 'pause') {
      if (game.screen === 'battle') game.paused = !game.paused;
      return;
    }
    if (game.paused) return;
    if (game.screen === 'title' && intent.type === 'confirm') { audio.startDrone(); newCampaign(); return; }
    if (game.screen === 'draft' && intent.type === 'select' && intent.index < 3) { pickDraft(intent.index); return; }
    if (game.screen === 'win' && intent.type === 'confirm') {
      if (game.campaign.opponentIndex >= 2) newCampaign(); else openDraft();
      return;
    }
    if (game.screen === 'loss' && intent.type === 'confirm') { retryDuel(); return; }
    if (game.screen !== 'battle') return;
    if (intent.type === 'select') selectCard(intent.index);
    else if (intent.type === 'lane') playSelectedToLane(intent.lane);
    else if (intent.type === 'confirm') endTurn();
    else if (intent.type === 'restart') retryDuel();
    else if (intent.type === 'cycle') {
      const n = game.duel.player.hand.length;
      if (n) selectCard(((game.selected + intent.dir) % n + n) % n);
    }
  },
});

document.addEventListener('visibilitychange', () => {
  if (document.hidden && game.screen === 'battle' && !game.duel.over) game.paused = true;
});

// ---- shot mode: stage a scene, paint, flag readiness ----
if (shotName) {
  const staged = stageShot(shotName, seed);
  game.screen = staged.screen;
  game.campaign = staged.campaign;
  game.duel = staged.duel;
  game.selected = staged.selected;
  game.help = !!staged.help;
  game.draftIds = staged.draftIds || [];
  game.time = 2.4;
  let painted = 0;
  const paint = () => {
    renderer.draw({
      screen: game.screen, campaign: game.campaign, duel: game.duel,
      selected: game.selected, hover: null, help: game.help, paused: false,
      muted: false, draftIds: game.draftIds, time: game.time, fx,
    });
    painted += 1;
    if (painted < 3) requestAnimationFrame(paint);
    else window.__shotReady = true;
  };
  requestAnimationFrame(paint);
} else {
  announce('Emberfall Duel. Press Enter or click Begin Campaign.');
  let last = performance.now();
  const frame = (now) => {
    requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (!game.paused && !game.help) {
      game.time += dt;
      runQueue();
      fx.update(dt);
    }
    renderer.draw({
      screen: game.screen, campaign: game.campaign, duel: game.duel,
      selected: game.selected, hover: game.hover, help: game.help,
      paused: game.paused, muted: audio.isMuted(), draftIds: game.draftIds,
      time: game.time, fx,
    });
  };
  requestAnimationFrame(frame);
}
