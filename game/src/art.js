// Procedural card art: every creature portrait, spell burst, hero bust and
// backdrop is drawn from suit colours and a per-card hash — no image files,
// no borrowed art. Cards are built to stay legible at thumbnail size: big
// cost gem, bold attack/health badges, suit told by colour AND glyph shape.

import { RARITIES, SUITS, VIEW_H, VIEW_W } from './config.js';
import { hash01 } from './random.js';

export function roundRectPath(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function drawSuitGlyph(ctx, suit, x, y, size, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = color;
  ctx.strokeStyle = color;
  const s = size;
  ctx.beginPath();
  if (suit === 'ember') { // flame
    ctx.moveTo(0, -s);
    ctx.bezierCurveTo(s * 0.75, -s * 0.25, s * 0.62, s * 0.55, 0, s);
    ctx.bezierCurveTo(-s * 0.62, s * 0.55, -s * 0.75, -s * 0.25, 0, -s);
  } else if (suit === 'tide') { // droplet
    ctx.moveTo(0, -s);
    ctx.bezierCurveTo(s * 0.8, s * 0.1, s * 0.66, s * 0.95, 0, s);
    ctx.bezierCurveTo(-s * 0.66, s * 0.95, -s * 0.8, s * 0.1, 0, -s);
  } else if (suit === 'thorn') { // leaf
    ctx.moveTo(-s * 0.8, s * 0.85);
    ctx.bezierCurveTo(-s * 0.85, -s * 0.5, s * 0.1, -s * 0.95, s * 0.85, -s * 0.9);
    ctx.bezierCurveTo(s * 0.8, s * 0.35, s * 0.05, s * 0.9, -s * 0.8, s * 0.85);
  } else { // storm bolt
    ctx.moveTo(s * 0.35, -s);
    ctx.lineTo(-s * 0.55, s * 0.15);
    ctx.lineTo(-s * 0.02, s * 0.15);
    ctx.lineTo(-s * 0.35, s);
    ctx.lineTo(s * 0.6, -s * 0.18);
    ctx.lineTo(s * 0.05, -s * 0.18);
    ctx.closePath();
  }
  ctx.fill();
  ctx.restore();
}

function fitFont(ctx, text, maxWidth, startSize, weight, family) {
  let size = startSize;
  ctx.font = `${weight} ${size}px ${family}`;
  while (ctx.measureText(text).width > maxWidth && size > 7) {
    size -= 1;
    ctx.font = `${weight} ${size}px ${family}`;
  }
  return size;
}

function wrapLines(ctx, text, maxWidth, maxLines) {
  const words = text.split(' ');
  const lines = [];
  let line = '';
  for (const word of words) {
    const trial = line ? `${line} ${word}` : word;
    if (ctx.measureText(trial).width > maxWidth && line) {
      lines.push(line);
      line = word;
      if (lines.length >= maxLines) break;
    } else line = trial;
  }
  if (line && lines.length < maxLines) lines.push(line);
  return lines;
}

// A creature silhouette assembled from the card's hash: body, head, horns or
// ears or wings, glowing eyes — same card, same beast, every render.
function drawCreatureArt(ctx, card, x, y, w, h) {
  const suit = SUITS[card.suit];
  const seed = hash01(card.cardId);
  const seed2 = hash01(`${card.cardId}-b`);
  const cx = x + w / 2;
  const ground = y + h * 0.92;
  // sky, moon, far peaks
  const sky = ctx.createLinearGradient(x, y, x, y + h);
  sky.addColorStop(0, suit.deep);
  sky.addColorStop(1, suit.color);
  ctx.fillStyle = sky;
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = 'rgba(255,244,214,0.9)';
  ctx.beginPath();
  ctx.arc(x + w * (0.22 + seed * 0.56), y + h * 0.24, w * 0.11, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(10,6,20,0.45)';
  ctx.beginPath();
  ctx.moveTo(x, ground);
  for (let i = 0; i <= 4; i++) {
    ctx.lineTo(x + (w / 4) * i, ground - h * (0.18 + hash01(`${card.cardId}-p${i}`) * 0.3));
  }
  ctx.lineTo(x + w, ground);
  ctx.closePath();
  ctx.fill();

  const bodyW = w * (0.52 + seed2 * 0.14);
  const bodyH = h * (0.5 + seed * 0.12);
  const bodyY = ground - bodyH;
  // wings for storm/tide beasts, tail for the rest
  ctx.fillStyle = 'rgba(12,8,24,0.75)';
  if (card.suit === 'storm' || seed2 > 0.62) {
    for (const dir of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(cx + dir * bodyW * 0.3, bodyY + bodyH * 0.35);
      ctx.quadraticCurveTo(cx + dir * w * 0.52, bodyY - h * 0.16, cx + dir * w * 0.46, bodyY + bodyH * 0.5);
      ctx.quadraticCurveTo(cx + dir * w * 0.34, bodyY + bodyH * 0.42, cx + dir * bodyW * 0.3, bodyY + bodyH * 0.62);
      ctx.closePath();
      ctx.fill();
    }
  } else {
    ctx.beginPath();
    ctx.moveTo(cx + bodyW * 0.42, ground - bodyH * 0.18);
    ctx.quadraticCurveTo(cx + w * 0.55, ground - bodyH * 0.55, cx + w * 0.42, ground - bodyH * 0.95);
    ctx.quadraticCurveTo(cx + w * 0.36, ground - bodyH * 0.4, cx + bodyW * 0.3, ground - bodyH * 0.1);
    ctx.closePath();
    ctx.fill();
  }
  // body
  const bodyGrad = ctx.createLinearGradient(cx, bodyY, cx, ground);
  bodyGrad.addColorStop(0, suit.pale);
  bodyGrad.addColorStop(0.45, suit.color);
  bodyGrad.addColorStop(1, suit.deep);
  ctx.fillStyle = bodyGrad;
  ctx.beginPath();
  ctx.ellipse(cx, bodyY + bodyH / 2, bodyW / 2, bodyH / 2, 0, 0, Math.PI * 2);
  ctx.fill();
  // belly plate
  ctx.fillStyle = 'rgba(255,248,230,0.75)';
  ctx.beginPath();
  ctx.ellipse(cx, ground - bodyH * 0.3, bodyW * 0.26, bodyH * 0.28, 0, 0, Math.PI * 2);
  ctx.fill();
  // head
  const headR = bodyW * 0.34;
  const headY = bodyY + headR * 0.55;
  ctx.fillStyle = bodyGrad;
  ctx.beginPath();
  ctx.arc(cx, headY, headR, 0, Math.PI * 2);
  ctx.fill();
  // horns / ears / antlers by hash
  ctx.fillStyle = '#2a1a12';
  const hornKind = Math.floor(seed * 3);
  for (const dir of [-1, 1]) {
    ctx.beginPath();
    if (hornKind === 0) { // curved horns
      ctx.moveTo(cx + dir * headR * 0.7, headY - headR * 0.55);
      ctx.quadraticCurveTo(cx + dir * headR * 1.5, headY - headR * 1.5, cx + dir * headR * 0.95, headY - headR * 1.9);
      ctx.quadraticCurveTo(cx + dir * headR * 1.05, headY - headR * 1.0, cx + dir * headR * 0.35, headY - headR * 0.8);
    } else if (hornKind === 1) { // tall ears
      ctx.moveTo(cx + dir * headR * 0.55, headY - headR * 0.7);
      ctx.lineTo(cx + dir * headR * 0.95, headY - headR * 2.0);
      ctx.lineTo(cx + dir * headR * 0.1, headY - headR * 0.95);
    } else { // antler prongs
      ctx.moveTo(cx + dir * headR * 0.5, headY - headR * 0.75);
      ctx.lineTo(cx + dir * headR * 1.15, headY - headR * 1.85);
      ctx.lineTo(cx + dir * headR * 0.82, headY - headR * 1.05);
      ctx.lineTo(cx + dir * headR * 1.45, headY - headR * 1.35);
      ctx.lineTo(cx + dir * headR * 0.95, headY - headR * 0.8);
    }
    ctx.closePath();
    ctx.fill();
  }
  // snout + fangs
  ctx.fillStyle = 'rgba(20,10,8,0.85)';
  ctx.beginPath();
  ctx.ellipse(cx, headY + headR * 0.42, headR * 0.42, headR * 0.3, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fff6e0';
  for (const dir of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(cx + dir * headR * 0.3, headY + headR * 0.32);
    ctx.lineTo(cx + dir * headR * 0.18, headY + headR * 0.72);
    ctx.lineTo(cx + dir * headR * 0.05, headY + headR * 0.34);
    ctx.closePath();
    ctx.fill();
  }
  // glowing eyes
  ctx.fillStyle = '#fff3b0';
  ctx.shadowColor = suit.color;
  ctx.shadowBlur = 8;
  for (const dir of [-1, 1]) {
    ctx.beginPath();
    ctx.arc(cx + dir * headR * 0.38, headY - headR * 0.12, Math.max(1.6, headR * 0.13), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.shadowBlur = 0;
  // feet
  ctx.fillStyle = 'rgba(16,10,18,0.9)';
  for (const dir of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(cx + dir * bodyW * 0.28, ground - 2, bodyW * 0.17, h * 0.045, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawSpellArt(ctx, card, x, y, w, h) {
  const suit = SUITS[card.suit];
  const cx = x + w / 2;
  const cy = y + h / 2;
  const sky = ctx.createRadialGradient(cx, cy, 4, cx, cy, w * 0.75);
  sky.addColorStop(0, suit.pale);
  sky.addColorStop(0.45, suit.color);
  sky.addColorStop(1, suit.deep);
  ctx.fillStyle = sky;
  ctx.fillRect(x, y, w, h);
  // radiating rays
  ctx.save();
  ctx.translate(cx, cy);
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  for (let i = 0; i < 12; i++) {
    ctx.rotate(Math.PI / 6);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(w * 0.72, -w * 0.07);
    ctx.lineTo(w * 0.72, w * 0.07);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
  // rune ring
  ctx.strokeStyle = 'rgba(255,248,230,0.85)';
  ctx.lineWidth = Math.max(1.5, w * 0.02);
  ctx.beginPath();
  ctx.arc(cx, cy, w * 0.31, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy, w * 0.25, 0, Math.PI * 2);
  ctx.stroke();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    ctx.fillStyle = 'rgba(255,248,230,0.9)';
    ctx.beginPath();
    ctx.arc(cx + Math.cos(a) * w * 0.28, cy + Math.sin(a) * w * 0.28, Math.max(1.4, w * 0.018), 0, Math.PI * 2);
    ctx.fill();
  }
  drawSuitGlyph(ctx, card.suit, cx, cy, w * 0.17, '#fff8e6');
}

// One full card face. opts: selected, playable, dimmed, showStats (board),
// attackBonus (kindred), faceDown.
export function drawCard(ctx, card, x, y, w, h, opts) {
  const o = opts || {};
  const suit = SUITS[card.suit];
  const rarity = RARITIES[card.rarity];
  const s = w / 126;
  ctx.save();
  if (o.rotation) {
    ctx.translate(x + w / 2, y + h / 2);
    ctx.rotate(o.rotation);
    ctx.translate(-w / 2, -h / 2);
    x = 0; y = 0;
  }
  // drop shadow + rarity glow
  ctx.shadowColor = o.selected ? '#ffd94d' : rarity.frame;
  ctx.shadowBlur = o.selected ? 26 : (card.rarity === 'legendary' || card.rarity === 'epic' ? 14 : 6);
  ctx.shadowOffsetY = 4;
  const frameGrad = ctx.createLinearGradient(x, y, x, y + h);
  frameGrad.addColorStop(0, rarity.frame);
  frameGrad.addColorStop(0.5, suit.deep);
  frameGrad.addColorStop(1, rarity.frame);
  ctx.fillStyle = frameGrad;
  roundRectPath(ctx, x, y, w, h, 10 * s);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;
  // inner plate
  const plate = ctx.createLinearGradient(x, y, x, y + h);
  plate.addColorStop(0, '#2b1d33');
  plate.addColorStop(1, '#171021');
  ctx.fillStyle = plate;
  roundRectPath(ctx, x + 4 * s, y + 4 * s, w - 8 * s, h - 8 * s, 8 * s);
  ctx.fill();

  // name bar
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  roundRectPath(ctx, x + 7 * s, y + 7 * s, w - 14 * s, 24 * s, 6 * s);
  ctx.fill();
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  fitFont(ctx, card.name, w - 58 * s, 15 * s, '700', 'Georgia, serif');
  ctx.fillStyle = '#fff6e0';
  ctx.fillText(card.name, x + 34 * s, y + 20 * s);
  drawSuitGlyph(ctx, card.suit, x + w - 16 * s, y + 19 * s, 8 * s, suit.color);

  // cost gem (top-left, overlapping the frame)
  const gemR = 15 * s;
  const gemGrad = ctx.createRadialGradient(x + 12 * s, y + 12 * s, 2, x + 16 * s, y + 16 * s, gemR);
  gemGrad.addColorStop(0, '#ffe9a8');
  gemGrad.addColorStop(0.55, '#ff9a3c');
  gemGrad.addColorStop(1, '#b34a08');
  ctx.fillStyle = gemGrad;
  ctx.beginPath();
  ctx.arc(x + 16 * s, y + 16 * s, gemR, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineWidth = 2 * s;
  ctx.strokeStyle = '#fff0c4';
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.font = `900 ${19 * s}px Georgia, serif`;
  ctx.fillStyle = '#3a1502';
  ctx.fillText(String(card.cost), x + 16 * s, y + 17 * s);

  // art window
  const artX = x + 8 * s, artY = y + 35 * s, artW = w - 16 * s, artH = h * 0.38;
  ctx.save();
  roundRectPath(ctx, artX, artY, artW, artH, 6 * s);
  ctx.clip();
  if (card.kind === 'creature') drawCreatureArt(ctx, card, artX, artY, artW, artH);
  else drawSpellArt(ctx, card, artX, artY, artW, artH);
  ctx.restore();
  ctx.lineWidth = 1.6 * s;
  ctx.strokeStyle = rarity.frame;
  roundRectPath(ctx, artX, artY, artW, artH, 6 * s);
  ctx.stroke();

  // type line
  const typeY = artY + artH + 11 * s;
  ctx.textAlign = 'center';
  ctx.font = `700 ${10.5 * s}px system-ui, sans-serif`;
  ctx.fillStyle = suit.color;
  const typeText = `${suit.name.toUpperCase()} ${card.kind.toUpperCase()} · ${rarity.name.toUpperCase()}`;
  fitFont(ctx, typeText, w - 16 * s, 10.5 * s, '700', 'system-ui, sans-serif');
  ctx.fillText(typeText, x + w / 2, typeY);

  // rules text box
  const boxY = typeY + 9 * s;
  const boxH = y + h - boxY - 8 * s;
  ctx.fillStyle = 'rgba(255,246,224,0.94)';
  roundRectPath(ctx, x + 8 * s, boxY, w - 16 * s, boxH, 6 * s);
  ctx.fill();
  ctx.fillStyle = '#2b1d16';
  ctx.textAlign = 'center';
  const keywordText = card.keywords.length
    ? card.keywords.map((k) => k[0].toUpperCase() + k.slice(1)).join(' · ')
    : '';
  let textY = boxY + 12 * s;
  if (keywordText) {
    fitFont(ctx, keywordText, w - 22 * s, 11.5 * s, '800', 'system-ui, sans-serif');
    ctx.fillStyle = suit.deep;
    ctx.fillText(keywordText, x + w / 2, textY);
    textY += 14 * s;
  }
  ctx.font = `italic ${10.5 * s}px Georgia, serif`;
  ctx.fillStyle = '#4a3626';
  const maxFlavor = keywordText ? (boxH > 54 * s ? 2 : 1) : (boxH > 54 * s ? 3 : 2);
  const lines = wrapLines(ctx, card.text, w - (card.kind === 'creature' ? 56 : 24) * s, maxFlavor);
  for (const line of lines) {
    if (textY > boxY + boxH - 6 * s) break;
    ctx.fillText(line, x + w / 2, textY);
    textY += 12.5 * s;
  }

  // attack / health badges
  if (card.kind === 'creature') {
    const bonus = o.attackBonus || 0;
    drawStatBadge(ctx, x + 17 * s, y + h - 15 * s, 16 * s, String(card.attack + bonus), '#f5b52e', '#3a2402', 'sword');
    const hurt = card.health < card.maxHealth;
    drawStatBadge(ctx, x + w - 17 * s, y + h - 15 * s, 16 * s, String(card.health), hurt ? '#ff5a4d' : '#e63b4e', '#fff', 'heart');
    if (bonus > 0) {
      drawStatBadge(ctx, x + 46 * s, y + h - 15 * s, 11 * s, `+${bonus}`, '#ffd94d', '#3a2402', 'sword');
    }
    if (card.shield > 0) {
      drawStatBadge(ctx, x + w - 20 * s, artY + artH - 15 * s, 13 * s, String(card.shield), '#57c7ff', '#06283d', 'shield');
    }
    if (card.burning) drawStatusChip(ctx, x + 34 * s, y + 44 * s, 'BURN', '#ff7a3c', s);
    if (card.frozen) drawStatusChip(ctx, x + 34 * s, y + 44 * s, 'FROZEN', '#57c7ff', s);
  } else {
    ctx.textAlign = 'center';
    ctx.font = `900 ${12 * s}px Georgia, serif`;
    ctx.fillStyle = suit.deep;
    ctx.fillText('✦ SPELL ✦', x + w / 2, y + h - 14 * s);
  }

  if (o.dimmed) {
    ctx.fillStyle = 'rgba(8,4,14,0.38)';
    roundRectPath(ctx, x, y, w, h, 10 * s);
    ctx.fill();
  }
  if (o.playable) {
    ctx.lineWidth = 2.4 * s;
    ctx.strokeStyle = 'rgba(126,255,150,0.9)';
    roundRectPath(ctx, x + 1.5 * s, y + 1.5 * s, w - 3 * s, h - 3 * s, 10 * s);
    ctx.stroke();
  }
  if (o.selected) {
    ctx.lineWidth = 3.4 * s;
    ctx.strokeStyle = '#ffd94d';
    roundRectPath(ctx, x + 2 * s, y + 2 * s, w - 4 * s, h - 4 * s, 10 * s);
    ctx.stroke();
  }
  ctx.restore();
}

function drawStatBadge(ctx, cx, cy, r, text, fill, ink, icon) {
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.5)';
  ctx.shadowBlur = 5;
  ctx.fillStyle = fill;
  ctx.beginPath();
  if (icon === 'heart') {
    ctx.moveTo(cx, cy + r * 0.85);
    ctx.bezierCurveTo(cx - r * 1.25, cy, cx - r * 0.7, cy - r * 1.05, cx, cy - r * 0.35);
    ctx.bezierCurveTo(cx + r * 0.7, cy - r * 1.05, cx + r * 1.25, cy, cx, cy + r * 0.85);
  } else if (icon === 'shield') {
    ctx.moveTo(cx, cy - r);
    ctx.lineTo(cx + r * 0.85, cy - r * 0.6);
    ctx.quadraticCurveTo(cx + r * 0.8, cy + r * 0.5, cx, cy + r);
    ctx.quadraticCurveTo(cx - r * 0.8, cy + r * 0.5, cx - r * 0.85, cy - r * 0.6);
    ctx.closePath();
  } else { // sword disc
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
  }
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.lineWidth = 2;
  ctx.strokeStyle = 'rgba(255,248,230,0.9)';
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `900 ${r * 1.15}px Georgia, serif`;
  ctx.fillStyle = ink;
  ctx.fillText(text, cx, cy + 1);
  ctx.restore();
}

function drawStatusChip(ctx, x, y, text, color, s) {
  ctx.save();
  ctx.font = `800 ${9.5 * s}px system-ui, sans-serif`;
  const w = ctx.measureText(text).width + 12 * s;
  ctx.fillStyle = 'rgba(10,5,16,0.82)';
  roundRectPath(ctx, x - w / 2, y - 8 * s, w, 16 * s, 8 * s);
  ctx.fill();
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.4 * s;
  ctx.stroke();
  ctx.fillStyle = color;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x, y + 0.5 * s);
  ctx.restore();
}

// A hooded hero bust for the side panels and title trio.
export function drawPortrait(ctx, x, y, r, hue, horns, suit) {
  ctx.save();
  ctx.translate(x, y);
  const ring = ctx.createLinearGradient(0, -r, 0, r);
  ring.addColorStop(0, '#ffd94d');
  ring.addColorStop(1, '#8a5a10');
  ctx.fillStyle = ring;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.save();
  ctx.beginPath();
  ctx.arc(0, 0, r - 4, 0, Math.PI * 2);
  ctx.clip();
  const bg = ctx.createLinearGradient(0, -r, 0, r);
  bg.addColorStop(0, `hsl(${hue} 55% 30%)`);
  bg.addColorStop(1, `hsl(${hue} 65% 12%)`);
  ctx.fillStyle = bg;
  ctx.fillRect(-r, -r, r * 2, r * 2);
  // cloak shoulders
  ctx.fillStyle = `hsl(${hue} 60% 20%)`;
  ctx.beginPath();
  ctx.moveTo(-r, r);
  ctx.quadraticCurveTo(-r * 0.72, r * 0.18, 0, r * 0.3);
  ctx.quadraticCurveTo(r * 0.72, r * 0.18, r, r);
  ctx.closePath();
  ctx.fill();
  // hood
  ctx.fillStyle = `hsl(${hue} 62% 26%)`;
  ctx.beginPath();
  ctx.moveTo(-r * 0.58, r * 0.55);
  ctx.quadraticCurveTo(-r * 0.66, -r * 0.78, 0, -r * 0.82);
  ctx.quadraticCurveTo(r * 0.66, -r * 0.78, r * 0.58, r * 0.55);
  ctx.quadraticCurveTo(0, r * 0.28, -r * 0.58, r * 0.55);
  ctx.closePath();
  ctx.fill();
  // horns
  ctx.fillStyle = '#e8dcc0';
  const hornCount = horns || 0;
  for (let i = 0; i < hornCount; i++) {
    const dir = hornCount === 1 ? 0 : (i === 0 ? -1 : 1);
    const spread = hornCount === 3 ? (i - 1) * 0.42 : dir * 0.5;
    ctx.beginPath();
    ctx.moveTo(spread * r - r * 0.09, -r * 0.68);
    ctx.quadraticCurveTo(spread * r + dir * r * 0.3, -r * 1.05, spread * r + dir * r * 0.12, -r * 1.18);
    ctx.quadraticCurveTo(spread * r + r * 0.1, -r * 0.85, spread * r + r * 0.09, -r * 0.66);
    ctx.closePath();
    ctx.fill();
  }
  // face in shadow with glowing eyes
  ctx.fillStyle = `hsl(${hue} 45% 14%)`;
  ctx.beginPath();
  ctx.ellipse(0, -r * 0.12, r * 0.38, r * 0.46, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffd94d';
  ctx.shadowColor = '#ffb52e';
  ctx.shadowBlur = 10;
  for (const dir of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(dir * r * 0.16, -r * 0.2, r * 0.055, r * 0.035, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.shadowBlur = 0;
  // suit gem clasp
  if (suit) drawSuitGlyph(ctx, suit, 0, r * 0.52, r * 0.16, SUITS[suit].color);
  ctx.restore();
  ctx.restore();
}

// The duelling table: deep plum felt, a runic ring, vignette.
export function drawTableBackdrop(ctx, time) {
  const bg = ctx.createRadialGradient(VIEW_W / 2, VIEW_H / 2, 120, VIEW_W / 2, VIEW_H / 2, 820);
  bg.addColorStop(0, '#3a2340');
  bg.addColorStop(0.55, '#241430');
  bg.addColorStop(1, '#120a18');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  // felt ellipse
  ctx.save();
  ctx.translate(VIEW_W / 2, VIEW_H / 2);
  ctx.scale(1, 0.62);
  const felt = ctx.createRadialGradient(0, 0, 60, 0, 0, 560);
  felt.addColorStop(0, 'rgba(88,52,96,0.85)');
  felt.addColorStop(0.8, 'rgba(58,34,72,0.65)');
  felt.addColorStop(1, 'rgba(40,22,52,0)');
  ctx.fillStyle = felt;
  ctx.beginPath();
  ctx.arc(0, 0, 560, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  // slow-turning rune ring
  ctx.save();
  ctx.translate(VIEW_W / 2, 352);
  ctx.rotate(time * 0.02);
  ctx.strokeStyle = 'rgba(255,185,46,0.14)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, 252, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 0, 228, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,185,46,0.2)';
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    ctx.save();
    ctx.translate(Math.cos(a) * 240, Math.sin(a) * 240);
    ctx.rotate(a + Math.PI / 2);
    ctx.fillRect(-1.5, -6, 3, 12);
    ctx.restore();
  }
  ctx.restore();
}

// Title sky: dusk gradient, ember sun, layered peaks and spires.
export function drawSkyBackdrop(ctx, time, dark) {
  const sky = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  if (dark) {
    sky.addColorStop(0, '#160a1e');
    sky.addColorStop(0.55, '#2b1024');
    sky.addColorStop(1, '#3d1420');
  } else {
    sky.addColorStop(0, '#1d1033');
    sky.addColorStop(0.45, '#4a1e4d');
    sky.addColorStop(0.75, '#8a3350');
    sky.addColorStop(1, '#c95f38');
  }
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  // stars
  ctx.fillStyle = 'rgba(255,246,224,0.8)';
  for (let i = 0; i < 90; i++) {
    const sx = hash01(`star-x-${i}`) * VIEW_W;
    const sy = hash01(`star-y-${i}`) * VIEW_H * 0.45;
    const tw = 0.4 + 0.6 * Math.abs(Math.sin(time * 1.4 + i));
    ctx.globalAlpha = tw * (dark ? 0.5 : 0.9);
    ctx.fillRect(sx, sy, 2, 2);
  }
  ctx.globalAlpha = 1;
  // the falling ember sun
  const sunX = VIEW_W / 2;
  const sunY = dark ? 210 : 330;
  const sunR = dark ? 74 : 150;
  const glow = ctx.createRadialGradient(sunX, sunY, 10, sunX, sunY, sunR * 2.6);
  glow.addColorStop(0, dark ? 'rgba(255,90,60,0.5)' : 'rgba(255,170,70,0.75)');
  glow.addColorStop(1, 'rgba(255,120,50,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(sunX - sunR * 2.6, sunY - sunR * 2.6, sunR * 5.2, sunR * 5.2);
  const sun = ctx.createLinearGradient(sunX, sunY - sunR, sunX, sunY + sunR);
  sun.addColorStop(0, dark ? '#ff8a5c' : '#ffd94d');
  sun.addColorStop(1, dark ? '#a62b2b' : '#ff6a2e');
  ctx.fillStyle = sun;
  ctx.beginPath();
  ctx.arc(sunX, sunY, sunR, 0, Math.PI * 2);
  ctx.fill();
  // mountain layers
  const layers = [
    { base: 560, amp: 130, color: dark ? '#24102a' : '#4a2447', seed: 'far' },
    { base: 640, amp: 110, color: dark ? '#180a20' : '#33183a', seed: 'near' },
  ];
  for (const layer of layers) {
    ctx.fillStyle = layer.color;
    ctx.beginPath();
    ctx.moveTo(0, VIEW_H);
    ctx.lineTo(0, layer.base);
    for (let i = 0; i <= 10; i++) {
      const px = (VIEW_W / 10) * i;
      const py = layer.base - hash01(`${layer.seed}-${i}`) * layer.amp;
      ctx.lineTo(px, py);
    }
    ctx.lineTo(VIEW_W, VIEW_H);
    ctx.closePath();
    ctx.fill();
  }
  // spires on the horizon
  ctx.fillStyle = dark ? '#10060f' : '#22102c';
  for (const [sx, sh] of [[120, 150], [190, 210], [1040, 190], [1130, 140], [640, 90]]) {
    ctx.beginPath();
    ctx.moveTo(sx - 26, VIEW_H);
    ctx.lineTo(sx - 14, VIEW_H - sh);
    ctx.lineTo(sx, VIEW_H - sh - 44);
    ctx.lineTo(sx + 14, VIEW_H - sh);
    ctx.lineTo(sx + 26, VIEW_H);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(255,205,110,0.9)';
    ctx.fillRect(sx - 3, VIEW_H - sh + 26, 6, 9);
    ctx.fillStyle = dark ? '#10060f' : '#22102c';
  }
}
