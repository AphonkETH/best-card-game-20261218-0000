// Presentation effects: ember particles drifting over the table, floating
// damage numbers, impact bursts and screen shake. Purely visual — the rules
// engine in state.js never reads anything from here.

import { SUITS, VIEW_H, VIEW_W } from './config.js';

export function createFx(rng) {
  const particles = [];
  const floaters = [];
  let shake = 0;

  // Ambient embers seeded once so title/table shots look alive but stable.
  for (let i = 0; i < 70; i++) {
    particles.push({
      x: rng() * VIEW_W, y: rng() * VIEW_H,
      vx: (rng() - 0.5) * 14, vy: -12 - rng() * 26,
      r: 1 + rng() * 2.6, life: 4 + rng() * 6, maxLife: 10,
      hue: 18 + rng() * 34, ambient: true,
    });
  }

  function burst(x, y, suit, count, speed) {
    const color = suit && SUITS[suit] ? SUITS[suit].color : '#ffb52e';
    for (let i = 0; i < (count || 18); i++) {
      const angle = rng() * Math.PI * 2;
      const v = (speed || 160) * (0.3 + rng() * 0.9);
      particles.push({
        x, y, vx: Math.cos(angle) * v, vy: Math.sin(angle) * v - 40,
        r: 1.5 + rng() * 3, life: 0.5 + rng() * 0.7, maxLife: 1.2,
        color, ambient: false,
      });
    }
  }

  function floater(x, y, text, color, size) {
    floaters.push({ x, y, text, color: color || '#fff', size: size || 30, life: 1.15, maxLife: 1.15 });
  }

  function update(dt) {
    shake = Math.max(0, shake - dt * 26);
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (!p.ambient) p.vy += 190 * dt;
      if (p.life <= 0) {
        if (p.ambient) {
          p.x = rng() * VIEW_W; p.y = VIEW_H + 8; p.life = 5 + rng() * 6;
        } else particles.splice(i, 1);
      }
      if (p.y < -12 && p.ambient) { p.y = VIEW_H + 8; p.x = rng() * VIEW_W; }
    }
    for (let i = floaters.length - 1; i >= 0; i--) {
      const f = floaters[i];
      f.life -= dt;
      f.y -= 44 * dt;
      if (f.life <= 0) floaters.splice(i, 1);
    }
  }

  function draw(ctx) {
    for (const p of particles) {
      const alpha = p.ambient ? 0.35 + 0.4 * Math.min(1, p.life / 2) : Math.min(1, p.life / p.maxLife);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.color || `hsl(${p.hue} 95% 62%)`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.textAlign = 'center';
    for (const f of floaters) {
      const t = f.life / f.maxLife;
      const scale = 1 + Math.max(0, t - 0.82) * 2.2;
      ctx.globalAlpha = Math.min(1, t * 2);
      ctx.font = `900 ${Math.round(f.size * scale)}px Georgia, serif`;
      ctx.lineWidth = 5;
      ctx.strokeStyle = 'rgba(10,4,16,0.85)';
      ctx.strokeText(f.text, f.x, f.y);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, f.x, f.y);
    }
    ctx.globalAlpha = 1;
  }

  return {
    burst, floater, update, draw,
    addShake(amount) { shake = Math.min(14, shake + amount); },
    shakeOffset() {
      if (shake <= 0.1) return { x: 0, y: 0 };
      return { x: (rng() - 0.5) * shake, y: (rng() - 0.5) * shake };
    },
  };
}
