// Procedural WebAudio sound: every effect is synthesised from oscillators and
// filtered noise — no audio files. A soft two-oscillator ember drone underlies
// the duel and can be muted with M or the speaker button.

export function createAudio() {
  let ctx = null;
  let master = null;
  let drone = null;
  let muted = false;

  function ensure() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return true; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.5;
    master.connect(ctx.destination);
    return true;
  }

  function tone(freq, dur, type, gain, slideTo, delay) {
    if (!ensure()) return;
    const t0 = ctx.currentTime + (delay || 0);
    const osc = ctx.createOscillator();
    const env = ctx.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
    env.gain.setValueAtTime(0, t0);
    env.gain.linearRampToValueAtTime(gain || 0.2, t0 + 0.012);
    env.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(env).connect(master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  function noise(dur, gain, cutoff, delay) {
    if (!ensure()) return;
    const t0 = ctx.currentTime + (delay || 0);
    const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = cutoff || 900;
    const env = ctx.createGain();
    env.gain.setValueAtTime(gain || 0.25, t0);
    env.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(filter).connect(env).connect(master);
    src.start(t0);
  }

  const SUIT_PITCH = { ember: 196, tide: 262, thorn: 220, storm: 330 };

  return {
    unlock() { ensure(); },
    toggleMute() {
      muted = !muted;
      if (master) master.gain.value = muted ? 0 : 0.5;
      return muted;
    },
    isMuted() { return muted; },
    click() { tone(660, 0.07, 'triangle', 0.12); },
    select() { tone(520, 0.09, 'sine', 0.14, 780); },
    draw() { noise(0.16, 0.1, 2400); tone(440, 0.1, 'triangle', 0.06, 590); },
    playCard(suit) {
      const base = SUIT_PITCH[suit] || 220;
      noise(0.18, 0.22, 700); // the slam
      tone(base, 0.28, 'triangle', 0.22, base * 1.5);
      tone(base * 2, 0.2, 'sine', 0.1, base * 3, 0.03);
    },
    spell(suit) {
      const base = (SUIT_PITCH[suit] || 220) * 2;
      tone(base, 0.4, 'sawtooth', 0.07, base * 0.5);
      tone(base * 1.5, 0.35, 'sine', 0.12, base * 2.2, 0.05);
      noise(0.3, 0.08, 3200, 0.02);
    },
    hit() { noise(0.14, 0.3, 500); tone(120, 0.18, 'square', 0.12, 60); },
    heroHit() { noise(0.25, 0.35, 420); tone(90, 0.35, 'sawtooth', 0.16, 45); },
    death() { tone(320, 0.45, 'triangle', 0.16, 70); noise(0.35, 0.14, 600); },
    heal() { tone(523, 0.3, 'sine', 0.12); tone(784, 0.4, 'sine', 0.12, null, 0.1); },
    combo(level) { const f = 440 * Math.pow(1.122, level); tone(f, 0.16, 'triangle', 0.16); tone(f * 1.5, 0.22, 'triangle', 0.14, null, 0.06); },
    shield() { tone(880, 0.25, 'sine', 0.1, 1320); },
    win() { [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.5, 'triangle', 0.2, null, i * 0.14)); noise(0.8, 0.05, 5000, 0.2); },
    lose() { [392, 330, 262, 196].forEach((f, i) => tone(f, 0.6, 'triangle', 0.18, f * 0.94, i * 0.2)); },
    startDrone() {
      if (!ensure() || drone) return;
      const gain = ctx.createGain();
      gain.gain.value = 0.035;
      const a = ctx.createOscillator(); a.type = 'sine'; a.frequency.value = 110;
      const b = ctx.createOscillator(); b.type = 'sine'; b.frequency.value = 164.8;
      const lfo = ctx.createOscillator(); lfo.frequency.value = 0.13;
      const lfoGain = ctx.createGain(); lfoGain.gain.value = 0.015;
      lfo.connect(lfoGain).connect(gain.gain);
      a.connect(gain); b.connect(gain); gain.connect(master);
      a.start(); b.start(); lfo.start();
      drone = { a, b, lfo, gain };
    },
  };
}
