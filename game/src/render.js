// All screens and layout: title, the duelling table (both hands face-up, three
// lanes, life/ember/combo panels, battle log), draft, win, loss, help, pause.
// The renderer records clickable hit regions as it draws; input.js + main.js
// turn those into actions. Logical size is fixed at 1280x720 and scaled.

import { KEYWORDS, LANES, OPPONENTS, PLAYER_HERO, SUITS, SUIT_KEYS, VIEW_H, VIEW_W } from './config.js';
import { drawCard, drawPortrait, drawSkyBackdrop, drawSuitGlyph, drawTableBackdrop, roundRectPath } from './art.js';
import { effectiveAttack, kindredBonus } from './state.js';
import { incomingThreat } from './ai.js';
import { previewCard } from './state.js';

export const LANE_X = [430, 640, 850];
export const LANE_NAMES = ['WEST', 'CENTRE', 'EAST'];
const SERIF = 'Georgia, "Times New Roman", serif';
const SANS = 'system-ui, "Segoe UI", sans-serif';

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  let hits = [];

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    canvas.width = Math.round(window.innerWidth * ratio);
    canvas.height = Math.round(window.innerHeight * ratio);
    view.scale = Math.min(canvas.width / VIEW_W, canvas.height / VIEW_H);
    view.x = (canvas.width - VIEW_W * view.scale) / 2;
    view.y = (canvas.height - VIEW_H * view.scale) / 2;
  }
  resize();
  window.addEventListener('resize', resize);

  function toLogical(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    const px = (clientX - rect.left) * (canvas.width / rect.width);
    const py = (clientY - rect.top) * (canvas.height / rect.height);
    return { x: (px - view.x) / view.scale, y: (py - view.y) / view.scale };
  }

  function hit(x, y, w, h, action, data) {
    hits.push({ x, y, w, h, action, data });
  }

  function text(str, x, y, size, color, align, weight, family) {
    ctx.font = `${weight || 600} ${size}px ${family || SANS}`;
    ctx.fillStyle = color;
    ctx.textAlign = align || 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(str, x, y);
  }

  function panel(x, y, w, h, fill) {
    ctx.fillStyle = fill || 'rgba(22,13,32,0.88)';
    roundRectPath(ctx, x, y, w, h, 14);
    ctx.fill();
    ctx.lineWidth = 1.6;
    ctx.strokeStyle = 'rgba(255,185,46,0.35)';
    ctx.stroke();
  }

  function button(x, y, w, h, label, action, data, style, hover) {
    const hot = hover && hover.x >= x && hover.x <= x + w && hover.y >= y && hover.y <= y + h;
    const grad = ctx.createLinearGradient(x, y, x, y + h);
    if (style === 'primary') {
      grad.addColorStop(0, hot ? '#ffc94d' : '#ffb52e');
      grad.addColorStop(1, hot ? '#ff8a2e' : '#e06a12');
    } else if (style === 'danger') {
      grad.addColorStop(0, hot ? '#ff7a5c' : '#e04a3a');
      grad.addColorStop(1, '#8a1f16');
    } else {
      grad.addColorStop(0, hot ? '#4a3260' : '#38244a');
      grad.addColorStop(1, '#241430');
    }
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.55)';
    ctx.shadowBlur = hot ? 16 : 8;
    ctx.shadowOffsetY = 3;
    ctx.fillStyle = grad;
    roundRectPath(ctx, x, y, w, h, h / 2.6);
    ctx.fill();
    ctx.restore();
    ctx.lineWidth = 2;
    ctx.strokeStyle = style === 'primary' ? '#ffe9a8' : 'rgba(255,217,77,0.55)';
    roundRectPath(ctx, x, y, w, h, h / 2.6);
    ctx.stroke();
    text(label, x + w / 2, y + h / 2 + 1, Math.min(21, h * 0.42), style === 'primary' ? '#3a1c02' : '#fff0d0', 'center', 900, SERIF);
    hit(x, y, w, h, action, data);
  }

  function lifeBar(x, y, w, life, maxLife, shield) {
    const frac = Math.max(0, Math.min(1, life / maxLife));
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    roundRectPath(ctx, x, y, w, 16, 8);
    ctx.fill();
    const grad = ctx.createLinearGradient(x, y, x + w, y);
    grad.addColorStop(0, frac > 0.35 ? '#ff5a4d' : '#ff2e2e');
    grad.addColorStop(1, '#ffb52e');
    ctx.fillStyle = grad;
    if (frac > 0) {
      roundRectPath(ctx, x + 2, y + 2, Math.max(12, (w - 4) * frac), 12, 6);
      ctx.fill();
    }
    text(`♥ ${Math.max(0, life)} / ${maxLife}`, x + w / 2, y + 8.5, 13, '#fff', 'center', 900);
    if (shield > 0) text(`⛨ ${shield}`, x + w + 6, y + 8.5, 14, '#57c7ff', 'left', 900);
  }

  function emberPips(x, y, ember, maxEmber) {
    for (let i = 0; i < 10; i++) {
      const px = x + i * 17;
      const lit = i < ember;
      const available = i < maxEmber;
      ctx.beginPath();
      ctx.arc(px, y, 7, 0, Math.PI * 2);
      if (lit) {
        const g = ctx.createRadialGradient(px - 2, y - 2, 1, px, y, 8);
        g.addColorStop(0, '#ffe9a8');
        g.addColorStop(1, '#ff7a1e');
        ctx.fillStyle = g;
        ctx.shadowColor = '#ff9a3c';
        ctx.shadowBlur = 8;
      } else {
        ctx.fillStyle = available ? 'rgba(120,80,50,0.55)' : 'rgba(70,55,85,0.4)';
        ctx.shadowBlur = 0;
      }
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.lineWidth = 1.2;
      ctx.strokeStyle = 'rgba(255,233,168,0.6)';
      ctx.stroke();
    }
  }

  // ---------------- Title ----------------
  function drawTitle(v) {
    drawSkyBackdrop(ctx, v.time, false);
    const fanIds = ['frost-serpent', 'pyre-dancer', 'sky-sovereign', 'elder-treant', 'tempest-djinn'];
    // fanned hero cards behind the menu
    fanIds.forEach((id, i) => {
      const t = i - 2;
      const card = previewCard(id);
      const w = 140, h = 196;
      const x = VIEW_W / 2 + t * 98 - w / 2;
      const y = 322 + Math.abs(t) * 16;
      drawCard(ctx, card, x, y, w, h, { rotation: t * 0.09 });
    });
    // title block
    ctx.save();
    ctx.textAlign = 'center';
    ctx.shadowColor = 'rgba(0,0,0,0.65)';
    ctx.shadowBlur = 18;
    ctx.shadowOffsetY = 5;
    const titleGrad = ctx.createLinearGradient(0, 46, 0, 150);
    titleGrad.addColorStop(0, '#fff3c4');
    titleGrad.addColorStop(0.55, '#ffb52e');
    titleGrad.addColorStop(1, '#ff6a2e');
    ctx.font = `900 92px ${SERIF}`;
    ctx.fillStyle = titleGrad;
    ctx.fillText('EMBERFALL DUEL', VIEW_W / 2, 108);
    ctx.shadowBlur = 8;
    ctx.font = `italic 600 25px ${SERIF}`;
    ctx.fillStyle = '#ffe9c9';
    ctx.fillText('A three-lane card battler beneath the falling sky', VIEW_W / 2, 162);
    ctx.restore();
    // suit chips
    SUIT_KEYS.forEach((suit, i) => {
      const cx = VIEW_W / 2 + (i - 1.5) * 168;
      panel(cx - 76, 190, 152, 36, 'rgba(18,10,28,0.72)');
      drawSuitGlyph(ctx, suit, cx - 52, 208, 11, SUITS[suit].color);
      text(SUITS[suit].name.toUpperCase(), cx + 8, 209, 16, SUITS[suit].pale, 'center', 900);
    });
    // menu
    button(VIEW_W / 2 - 170, 566, 340, 58, '⚔  BEGIN CAMPAIGN', 'start', null, 'primary', v.hover);
    button(VIEW_W / 2 - 170, 636, 164, 44, 'HOW TO PLAY', 'howto', null, 'ghost', v.hover);
    button(VIEW_W / 2 + 6, 636, 164, 44, v.muted ? 'SOUND: OFF' : 'SOUND: ON', 'mute', null, 'ghost', v.hover);
    // opponent trio
    OPPONENTS.forEach((opp, i) => {
      const x = 128;
      const y = 262 + i * 112;
      drawPortrait(ctx, x, y, 44, opp.hue, opp.horns, opp.suit);
      text(`DUEL ${i + 1}`, x + 58, y - 22, 12, '#ffb52e', 'left', 900);
      text(opp.name, x + 58, y - 2, 17, '#fff0d0', 'left', 800, SERIF);
      text(opp.title, x + 58, y + 18, 11, 'rgba(255,240,208,0.75)', 'left', 600);
      text(`HP ${opp.life}`, x + 58, y + 38, 13, '#ff8a7a', 'left', 900);
    });
    // feature list right
    const features = ['3 lanes · 4 suits · 36 cards', 'Foe hand face-up: read it', 'Suit combos refund ember', 'Kindred neighbours +1 atk', 'Draft after every duel'];
    panel(1006, 232, 252, 196, 'rgba(18,10,28,0.72)');
    text('THE DUEL', 1132, 258, 15, '#ffb52e', 'center', 900, SERIF);
    features.forEach((line, i) => {
      drawSuitGlyph(ctx, SUIT_KEYS[i % 4], 1032, 292 + i * 27, 7, SUITS[SUIT_KEYS[i % 4]].color);
      text(line, 1048, 293 + i * 27, 14.5, '#ffe9c9', 'left', 600);
    });
    text('Mouse or keyboard: 1–7 select · Q W E lanes · Space end turn · H help · M mute', VIEW_W / 2, 702, 14, 'rgba(255,240,208,0.85)', 'center', 600);
  }

  // ---------------- Battle table ----------------
  function heroPanel(x, y, w, hero, side, isFoe, duel) {
    panel(x, y, w, 208);
    drawPortrait(ctx, x + w / 2, y + 62, 50, hero.hue, hero.horns, isFoe ? duel.opponent.suit : 'ember');
    text(hero.name, x + w / 2, y + 128, 16.5, '#fff0d0', 'center', 800, SERIF);
    text(hero.title, x + w / 2, y + 148, 11.5, 'rgba(255,240,208,0.7)', 'center', 600);
    lifeBar(x + 16, y + 162, w - 58, side.life, side.maxLife, side.shield);
    text(`Deck ${side.deck.length} · Hand ${side.hand.length}`, x + w / 2, y + 194, 12.5, 'rgba(255,240,208,0.8)', 'center', 700);
  }

  function drawLaneSlot(x, y, w, h, lane, active, valid, hover) {
    const hot = hover && hover.x >= x && hover.x <= x + w && hover.y >= y && hover.y <= y + h;
    ctx.fillStyle = valid ? (hot ? 'rgba(90,220,120,0.28)' : 'rgba(90,220,120,0.14)') : 'rgba(16,9,26,0.55)';
    roundRectPath(ctx, x, y, w, h, 14);
    ctx.fill();
    ctx.lineWidth = valid ? 3 : 1.6;
    ctx.setLineDash(valid ? [] : [7, 6]);
    ctx.strokeStyle = valid ? '#7eff96' : 'rgba(255,217,77,0.35)';
    roundRectPath(ctx, x, y, w, h, 14);
    ctx.stroke();
    ctx.setLineDash([]);
    if (!active) {
      text(LANE_NAMES[lane], x + w / 2, y + h / 2 - 12, 15, 'rgba(255,240,208,0.5)', 'center', 900, SERIF);
      text(valid ? 'PLAY HERE' : `LANE ${lane + 1}`, x + w / 2, y + h / 2 + 12, 12, valid ? '#7eff96' : 'rgba(255,240,208,0.4)', 'center', 800);
    }
  }

  function drawBattle(v) {
    const { campaign, duel } = v;
    drawTableBackdrop(ctx, v.time);
    const player = duel.player;
    const foe = duel.foe;
    const selectedCard = v.selected >= 0 ? player.hand[v.selected] : null;

    // side panels
    heroPanel(14, 14, 196, duel.opponent, foe, true, duel);
    heroPanel(14, 498, 196, PLAYER_HERO, player, false, duel);
    // campaign progress
    panel(14, 234, 196, 252);
    text('CAMPAIGN', 112, 258, 15, '#ffb52e', 'center', 900, SERIF);
    OPPONENTS.forEach((opp, i) => {
      const y = 292 + i * 44;
      const done = i < campaign.opponentIndex || (duel.over === 'win' && i === campaign.opponentIndex);
      const current = i === campaign.opponentIndex && !done;
      drawPortrait(ctx, 48, y, 19, opp.hue, opp.horns, opp.suit);
      text(opp.name, 76, y - 8, 13.5, done ? '#7eff96' : current ? '#fff0d0' : 'rgba(255,240,208,0.55)', 'left', 800);
      text(done ? '✓ defeated' : current ? '⚔ duelling now' : 'awaiting', 76, y + 10, 11.5, 'rgba(255,240,208,0.65)', 'left', 600);
    });
    text(`SCORE  ${campaign.score}`, 112, 436, 19, '#ffd94d', 'center', 900, SERIF);
    text(`Best combo x${Math.max(1, campaign.bestCombo)}`, 112, 460, 12.5, 'rgba(255,240,208,0.8)', 'center', 700);

    // foe hand (face-up: Ember Sight)
    text(`FOE HAND — revealed by Ember Sight`, 640, 22, 13, 'rgba(255,240,208,0.85)', 'center', 900);
    const foeW = 92, foeH = 128;
    foe.hand.forEach((card, i) => {
      const total = foe.hand.length * (foeW + 8) - 8;
      const x = 640 - total / 2 + i * (foeW + 8);
      drawCard(ctx, card, x, 34, foeW, foeH, { dimmed: card.cost > foe.ember && duel.phase === 'player' });
    });

    // lanes
    const laneW = 122, laneH = 162;
    for (let lane = 0; lane < LANES; lane++) {
      const x = LANE_X[lane] - laneW / 2;
      // foe lane (spell target)
      const spellTarget = selectedCard && selectedCard.kind === 'spell';
      drawLaneSlot(x, 172, laneW, laneH, lane, !!foe.lanes[lane], !!spellTarget, v.hover);
      if (foe.lanes[lane]) {
        const c = foe.lanes[lane];
        const slam = Math.max(0, 1 - (v.time - (c.slamAt || -9)) * 3);
        const w2 = laneW * (1 + slam * 0.12);
        drawCard(ctx, c, LANE_X[lane] - w2 / 2, 172 - (w2 - laneW) * 0.66, w2, laneH * (w2 / laneW), { attackBonus: kindredBonus(foe, lane) });
      }
      hit(x, 172, laneW, laneH, 'lane', { lane, who: 'foe' });
      // player lane
      const creatureTarget = selectedCard && selectedCard.kind === 'creature' && !player.lanes[lane];
      const buffTarget = selectedCard && selectedCard.effect === 'buffLane' && !!player.lanes[lane];
      drawLaneSlot(x, 372, laneW, laneH, lane, !!player.lanes[lane], !!(creatureTarget || buffTarget), v.hover);
      if (player.lanes[lane]) {
        const c = player.lanes[lane];
        const slam = Math.max(0, 1 - (v.time - (c.slamAt || -9)) * 3);
        const w2 = laneW * (1 + slam * 0.12);
        drawCard(ctx, c, LANE_X[lane] - w2 / 2, 372 - (w2 - laneW) * 0.66, w2, laneH * (w2 / laneW), { attackBonus: kindredBonus(player, lane) });
      }
      hit(x, 372, laneW, laneH, 'lane', { lane, who: 'player' });
      // clash marker between lanes
      const pAtk = effectiveAttack(player, lane);
      const fAtk = effectiveAttack(foe, lane);
      ctx.fillStyle = 'rgba(16,9,26,0.8)';
      ctx.beginPath();
      ctx.arc(LANE_X[lane], 353, 17, 0, Math.PI * 2);
      ctx.fill();
      ctx.lineWidth = 1.6;
      ctx.strokeStyle = 'rgba(255,185,46,0.6)';
      ctx.stroke();
      text('⚔', LANE_X[lane], 354, 15, '#ffd94d', 'center', 900);
      if (foe.lanes[lane] && !player.lanes[lane]) text(`-${fAtk} ♥`, LANE_X[lane] + 30, 353, 13, '#ff8a7a', 'left', 900);
      if (player.lanes[lane] && !foe.lanes[lane]) text(`-${pAtk} ♥`, LANE_X[lane] - 30, 353, 13, '#7eff96', 'right', 900);
    }
    text('— the clash line —', 640, 353, 12, 'rgba(255,240,208,0.45)', 'center', 700, SERIF);

    // player hand
    const handW = 128, handH = 178;
    const n = player.hand.length;
    player.hand.forEach((card, i) => {
      const spacing = Math.min(136, 760 / Math.max(1, n));
      const total = spacing * (n - 1) + handW;
      const x = 640 - total / 2 + i * spacing;
      const isSel = i === v.selected;
      const hovered = v.hover && v.hover.x >= x && v.hover.x <= x + handW && v.hover.y >= 528 && v.hover.y <= 706;
      const lift = isSel ? 27 : hovered ? 20 : 0;
      const scale = isSel ? 1.1 : hovered ? 1.06 : 1;
      const w2 = handW * scale, h2 = handH * scale;
      drawCard(ctx, card, x + (handW - w2) / 2, 706 - h2 - lift, w2, h2, {
        selected: isSel,
        playable: duel.phase === 'player' && !duel.busy && card.cost <= player.ember,
        dimmed: card.cost > player.ember,
        rotation: (i - (n - 1) / 2) * 0.022,
      });
      hit(x, 528 - lift, handW, 178, 'handCard', { index: i });
      text(String(i + 1), x + handW / 2, 714, 11, 'rgba(255,240,208,0.6)', 'center', 800);
    });
    if (selectedCard) {
      const hint = selectedCard.kind === 'creature'
        ? `Playing ${selectedCard.name} — click a glowing lane (Q/W/E)`
        : `Casting ${selectedCard.name} — click a lane to aim it`;
      panel(370, 497, 540, 29, 'rgba(18,10,28,0.88)');
      text(hint, 640, 512, 15, '#ffd94d', 'center', 800);
    }

    // right rail: turn, ember, combo, threat, log, buttons
    panel(1070, 14, 196, 196);
    text(`TURN ${duel.turn}`, 1168, 38, 21, '#fff0d0', 'center', 900, SERIF);
    text(duel.phase === 'player' ? 'YOUR MOVE' : `${duel.opponent.name.split(',')[0].toUpperCase()} MOVES…`, 1168, 64, 13,
      duel.phase === 'player' ? '#7eff96' : '#ff8a7a', 'center', 900);
    text('EMBER', 1088, 92, 12, '#ffb52e', 'left', 900);
    text(`${player.ember} / ${player.maxEmber}`, 1248, 92, 15, '#ffd94d', 'right', 900);
    emberPips(1092, 114, player.ember, player.maxEmber);
    text('FOE EMBER', 1088, 140, 12, 'rgba(255,240,208,0.7)', 'left', 900);
    text(`${foe.ember} / ${foe.maxEmber}`, 1248, 140, 14, 'rgba(255,240,208,0.9)', 'right', 900);
    emberPips(1092, 160, foe.ember, foe.maxEmber);
    const threat = incomingThreat(duel);
    if (threat > 0) text(`⚠ Incoming: ${threat} face damage`, 1168, 190, 13, '#ff8a7a', 'center', 900);
    else text('No face damage incoming', 1168, 190, 12.5, 'rgba(126,255,150,0.85)', 'center', 700);

    if (player.combo > 0 || player.lastSuit) {
      panel(1070, 220, 196, 52, 'rgba(58,28,10,0.9)');
      drawSuitGlyph(ctx, player.lastSuit || 'ember', 1096, 246, 12, SUITS[player.lastSuit || 'ember'].color);
      text(`COMBO x${player.combo + 1}`, 1168, 238, 17, '#ffd94d', 'center', 900, SERIF);
      text('chain the same suit: +1 ember', 1168, 258, 11, 'rgba(255,240,208,0.8)', 'center', 600);
    }

    panel(1070, 282, 196, 252);
    text('BATTLE LOG', 1168, 302, 13, '#ffb52e', 'center', 900, SERIF);
    const rows = [];
    for (const line of duel.log) {
      const words = line.split(' ');
      let row = '';
      for (const word of words) {
        if ((row + ' ' + word).length > 27 && row) { rows.push(row); row = word; }
        else row = row ? `${row} ${word}` : word;
      }
      if (row) rows.push(row);
    }
    const visible = rows.slice(-12);
    visible.forEach((row, i) => {
      text(row, 1084, 330 + i * 16.5, 11, i === visible.length - 1 ? '#fff0d0' : 'rgba(255,240,208,0.68)', 'left', 600);
    });
    ctx.restore();

    const canEnd = duel.phase === 'player' && !duel.busy && !duel.over;
    button(1070, 546, 196, 56, canEnd ? 'END TURN  ⏎' : '…', 'endTurn', null, canEnd ? 'primary' : 'ghost', v.hover);
    button(1070, 612, 60, 42, 'HELP', 'howto', null, 'ghost', v.hover);
    button(1138, 612, 60, 42, v.paused ? '▶' : '❚❚', 'pause', null, 'ghost', v.hover);
    button(1206, 612, 60, 42, v.muted ? 'MUTE' : '♪ ON', 'mute', null, 'ghost', v.hover);
    button(1070, 662, 196, 40, 'RESTART DUEL', 'restart', null, 'ghost', v.hover);
  }

  // ---------------- Draft ----------------
  function drawDraft(v) {
    drawSkyBackdrop(ctx, v.time, false);
    ctx.fillStyle = 'rgba(14,7,22,0.55)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    text('VICTORY SPOILS', VIEW_W / 2, 84, 46, '#ffd94d', 'center', 900, SERIF);
    text('Choose one card to add to your deck — you also recover 8 life for the next duel.', VIEW_W / 2, 128, 19, '#ffe9c9', 'center', 600, SERIF);
    v.draftIds.forEach((id, i) => {
      const card = previewCard(id);
      const w = 196, h = 274;
      const x = VIEW_W / 2 + (i - 1) * 248 - w / 2;
      const hovered = v.hover && v.hover.x >= x && v.hover.x <= x + w && v.hover.y >= 180 && v.hover.y <= 180 + h;
      drawCard(ctx, card, x, 180 - (hovered ? 18 : 0), w, h, { selected: hovered });
      hit(x, 162, w, h + 18, 'draftCard', { index: i });
      text(`Press ${i + 1}`, x + w / 2, 486, 14, 'rgba(255,240,208,0.8)', 'center', 700);
    });
    const next = OPPONENTS[v.campaign.opponentIndex + 1];
    if (next) {
      drawPortrait(ctx, VIEW_W / 2 - 330, 586, 40, next.hue, next.horns, next.suit);
      text(`Next: ${next.name}, ${next.title}  ·  HP ${next.life}`, VIEW_W / 2 + 30, 586, 19, '#fff0d0', 'center', 800, SERIF);
    }
    text(`Score ${v.campaign.score} · Deck will grow to ${31 + v.campaign.drafted.length} cards`, VIEW_W / 2, 656, 15, 'rgba(255,240,208,0.85)', 'center', 700);
  }

  // ---------------- Win / Loss ----------------
  function statRows(v) {
    const { campaign, duel } = v;
    return [
      ['Final score', String(campaign.score)],
      ['Life remaining', `${Math.max(0, duel.player.life)} / ${duel.player.maxLife}`],
      ['Damage dealt', String(campaign.totalDamage)],
      ['Best suit combo', `x${Math.max(1, campaign.bestCombo)}`],
      ['Cards played', String(campaign.cardsPlayed)],
      ['Duels won', `${campaign.wins} / 3`],
      ['Turns taken', String(duel.turn)],
    ];
  }

  function drawEnd(v, won) {
    drawSkyBackdrop(ctx, v.time, false);
    ctx.fillStyle = won ? 'rgba(20,12,8,0.35)' : 'rgba(24,4,20,0.58)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    const { campaign, duel } = v;
    const champion = won && campaign.opponentIndex >= 2;
    if (won) {
      // sunburst rays
      ctx.save();
      ctx.translate(VIEW_W / 2, 252);
      ctx.rotate(v.time * 0.05);
      ctx.fillStyle = 'rgba(255,205,90,0.13)';
      for (let i = 0; i < 16; i++) {
        ctx.rotate(Math.PI / 8);
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(560, -34);
        ctx.lineTo(560, 34);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
      // trophy
      const tx = VIEW_W / 2, ty = 196;
      ctx.fillStyle = '#ffb52e';
      ctx.beginPath();
      ctx.moveTo(tx - 52, ty - 62);
      ctx.lineTo(tx + 52, ty - 62);
      ctx.quadraticCurveTo(tx + 48, ty + 18, tx + 14, ty + 34);
      ctx.lineTo(tx + 14, ty + 58);
      ctx.lineTo(tx + 36, ty + 58);
      ctx.lineTo(tx + 36, ty + 76);
      ctx.lineTo(tx - 36, ty + 76);
      ctx.lineTo(tx - 36, ty + 58);
      ctx.lineTo(tx - 14, ty + 58);
      ctx.lineTo(tx - 14, ty + 34);
      ctx.quadraticCurveTo(tx - 48, ty + 18, tx - 52, ty - 62);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#ffe9a8';
      ctx.lineWidth = 3;
      ctx.stroke();
      for (const dir of [-1, 1]) {
        ctx.beginPath();
        ctx.arc(tx + dir * 54, ty - 34, 22, dir > 0 ? -1.2 : Math.PI - 1.2, dir > 0 ? 1.2 : Math.PI + 1.2);
        ctx.stroke();
      }
      drawSuitGlyph(ctx, 'ember', tx, ty - 24, 22, '#7a2408');
    } else {
      // cracked shield
      const tx = VIEW_W / 2, ty = 210;
      ctx.fillStyle = '#4a2438';
      ctx.beginPath();
      ctx.moveTo(tx, ty - 84);
      ctx.lineTo(tx + 66, ty - 58);
      ctx.quadraticCurveTo(tx + 62, ty + 40, tx, ty + 92);
      ctx.quadraticCurveTo(tx - 62, ty + 40, tx - 66, ty - 58);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#8a5a70';
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.strokeStyle = '#160a18';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(tx - 8, ty - 80);
      ctx.lineTo(tx + 14, ty - 34);
      ctx.lineTo(tx - 16, ty + 4);
      ctx.lineTo(tx + 10, ty + 48);
      ctx.lineTo(tx - 4, ty + 88);
      ctx.stroke();
      drawPortrait(ctx, tx + 210, ty, 54, duel.opponent.hue, duel.opponent.horns, duel.opponent.suit);
      drawPortrait(ctx, tx - 210, ty, 54, PLAYER_HERO.hue, PLAYER_HERO.horns, 'ember');
    }
    const heading = champion ? 'CHAMPION OF THE EMBERFALL' : won ? 'VICTORY!' : 'DEFEAT';
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.7)';
    ctx.shadowBlur = 16;
    ctx.shadowOffsetY = 4;
    text(heading, VIEW_W / 2, won ? 322 : 334, champion ? 54 : 72, won ? '#ffd94d' : '#ff7a6a', 'center', 900, SERIF);
    ctx.restore();
    const sub = champion
      ? 'Vex is scattered to the wind. The sky settles, ember by ember.'
      : won
        ? `${duel.opponent.name} is defeated — ${campaign.wins} of 3 duels won.`
        : `${duel.opponent.name} prevails. “${duel.opponent.taunt}”`;
    text(sub, VIEW_W / 2, won ? 362 : 376, 20, '#ffe9c9', 'center', 600, SERIF);
    // stats panel
    const rows = statRows(v);
    panel(VIEW_W / 2 - 220, 388, 440, rows.length * 25 + 20, 'rgba(18,10,28,0.88)');
    rows.forEach(([label, value], i) => {
      const y = 412 + i * 25;
      text(label, VIEW_W / 2 - 190, y, 16, 'rgba(255,240,208,0.8)', 'left', 600);
      text(value, VIEW_W / 2 + 190, y, 17, '#ffd94d', 'right', 900);
    });
    const by = 388 + rows.length * 25 + 32;
    if (won && !champion) {
      button(VIEW_W / 2 - 170, by, 340, 56, 'CLAIM SPOILS  →', 'draft', null, 'primary', v.hover);
    } else if (won) {
      button(VIEW_W / 2 - 170, by, 340, 56, 'PLAY AGAIN', 'start', null, 'primary', v.hover);
    } else {
      button(VIEW_W / 2 - 170, by, 340, 56, 'RETRY THIS DUEL', 'retry', null, 'primary', v.hover);
    }
    button(VIEW_W / 2 - 110, by + 64, 220, 40, 'BACK TO TITLE', 'title', null, 'ghost', v.hover);
  }

  // ---------------- Overlays ----------------
  function drawHelp(v) {
    ctx.fillStyle = 'rgba(8,4,14,0.78)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    panel(190, 56, 900, 608, 'rgba(24,14,36,0.97)');
    text('HOW TO PLAY — EMBERFALL DUEL', VIEW_W / 2, 100, 32, '#ffd94d', 'center', 900, SERIF);
    const left = [
      ['Goal', 'Reduce the foe hero to 0 life across three duels. Draft a card after each win.'],
      ['Your turn', 'Ember grows by 1 each round. Click a hand card (or press 1–7), then click a glowing lane (Q/W/E). Spells aim at a lane too.'],
      ['Combat', 'Press END TURN (Space): every creature you control strikes across its lane — into the creature opposite, a Guard, or the hero. Then the foe plays and strikes back.'],
      ['Ember Sight', 'The foe hand is face-up. Read its threats, block the right lanes, save removal for its bombs.'],
      ['Combos & Kindred', 'Chain same-suit cards in one turn to refund ember. Same-suit neighbours grant +1 attack each.'],
    ];
    let y = 146;
    for (const [head, body] of left) {
      text(head, 232, y, 17, '#ffb52e', 'left', 900, SERIF);
      y += 24;
      // wrap body at ~62 chars
      const words = body.split(' ');
      let row = '';
      for (const word of words) {
        if ((row + ' ' + word).length > 64 && row) {
          text(row, 232, y, 14.5, '#ffe9c9', 'left', 500);
          y += 20;
          row = word;
        } else row = row ? `${row} ${word}` : word;
      }
      if (row) { text(row, 232, y, 14.5, '#ffe9c9', 'left', 500); y += 20; }
      y += 12;
    }
    text('KEYWORDS', 800, 146, 17, '#ffb52e', 'left', 900, SERIF);
    Object.entries(KEYWORDS).forEach(([key, desc], i) => {
      const yy = 176 + i * 44;
      drawSuitGlyph(ctx, SUIT_KEYS[i % 4], 812, yy - 6, 8, SUITS[SUIT_KEYS[i % 4]].color);
      text(key[0].toUpperCase() + key.slice(1), 830, yy - 6, 15, '#fff0d0', 'left', 900);
      const short = desc.split('—')[1].trim();
      text(short, 830, yy + 13, 12.5, 'rgba(255,240,208,0.75)', 'left', 500);
    });
    text('Keys: 1–7 select · Q W E play to lane · Space end turn · Esc/P pause · H help · M mute · R restart', VIEW_W / 2, 622, 14, 'rgba(255,240,208,0.85)', 'center', 700);
    button(VIEW_W / 2 - 110, 644 - 44, 220, 0.1, '', 'noop', null, 'ghost', null);
    hits.pop();
    button(958, 76, 96, 40, 'CLOSE ✕', 'closeHelp', null, 'ghost', v.hover);
  }

  function drawPause(v) {
    ctx.fillStyle = 'rgba(8,4,14,0.72)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    panel(VIEW_W / 2 - 210, 220, 420, 280, 'rgba(24,14,36,0.97)');
    text('PAUSED', VIEW_W / 2, 282, 44, '#ffd94d', 'center', 900, SERIF);
    text('The embers hold their breath.', VIEW_W / 2, 322, 16, '#ffe9c9', 'center', 600, SERIF);
    button(VIEW_W / 2 - 140, 352, 280, 50, 'RESUME', 'resume', null, 'primary', v.hover);
    button(VIEW_W / 2 - 140, 414, 280, 46, 'RESTART DUEL', 'restart', null, 'ghost', v.hover);
    button(VIEW_W / 2 - 140, 470 - 8, 280, 42, 'BACK TO TITLE', 'title', null, 'ghost', v.hover);
  }

  function draw(v) {
    hits = [];
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#120a18';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    const shake = v.fx ? v.fx.shakeOffset() : { x: 0, y: 0 };
    ctx.setTransform(view.scale, 0, 0, view.scale, view.x + shake.x * view.scale, view.y + shake.y * view.scale);
    if (v.screen === 'title') drawTitle(v);
    else if (v.screen === 'battle') drawBattle(v);
    else if (v.screen === 'draft') drawDraft(v);
    else if (v.screen === 'win') drawEnd(v, true);
    else if (v.screen === 'loss') drawEnd(v, false);
    if (v.fx) v.fx.draw(ctx);
    if (v.help) drawHelp(v);
    else if (v.paused && v.screen === 'battle') drawPause(v);
  }

  return {
    draw,
    toLogical,
    hitAt(x, y) {
      for (let i = hits.length - 1; i >= 0; i--) {
        const h = hits[i];
        if (x >= h.x && x <= h.x + h.w && y >= h.y && y <= h.y + h.h) return h;
      }
      return null;
    },
  };
}
