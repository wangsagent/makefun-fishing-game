// All sound is synthesized with WebAudio: water, splashes, the reel's
// click, a soft plucked-string figure at dusk. No audio files ship.

let ctx = null;
let master = null;
let muted = false;

export function ensureAudio() {
  if (ctx) {
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = 0.5;
  master.connect(ctx.destination);
  startWaterLoop();
  return ctx;
}

export function toggleMute() {
  muted = !muted;
  if (master) master.gain.value = muted ? 0 : 0.5;
  return muted;
}

function noiseBuffer(seconds) {
  const buf = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * seconds), ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  return buf;
}

// Gentle lapping: filtered noise breathing on a slow LFO.
function startWaterLoop() {
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer(3);
  src.loop = true;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 420;
  const gain = ctx.createGain();
  gain.gain.value = 0.045;
  const lfo = ctx.createOscillator();
  lfo.frequency.value = 0.14;
  const lfoGain = ctx.createGain();
  lfoGain.gain.value = 0.025;
  lfo.connect(lfoGain).connect(gain.gain);
  src.connect(filter).connect(gain).connect(master);
  src.start();
  lfo.start();
}

function tone(freq, dur, type, vol, when = 0, slideTo = null) {
  if (!ctx) return;
  const t = ctx.currentTime + when;
  const osc = ctx.createOscillator();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0, t);
  gain.gain.linearRampToValueAtTime(vol, t + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(gain).connect(master);
  osc.start(t);
  osc.stop(t + dur + 0.05);
}

function splashNoise(dur, vol, cutoff) {
  if (!ctx) return;
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer(dur);
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = cutoff;
  filter.Q.value = 0.8;
  const gain = ctx.createGain();
  const t = ctx.currentTime;
  gain.gain.setValueAtTime(vol, t);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(filter).connect(gain).connect(master);
  src.start();
}

export const sfx = {
  castWhoosh() { splashNoise(0.35, 0.10, 1400); },
  plop() { tone(340, 0.16, 'sine', 0.16, 0, 120); splashNoise(0.18, 0.08, 900); },
  nibble() { tone(880, 0.07, 'sine', 0.05); },
  bite() { tone(1180, 0.1, 'triangle', 0.14); tone(1560, 0.14, 'triangle', 0.12, 0.07); splashNoise(0.25, 0.12, 1100); },
  hook() { tone(520, 0.12, 'triangle', 0.14, 0, 780); },
  reelClick() { tone(1900, 0.03, 'square', 0.018); },
  runAlarm() { tone(240, 0.22, 'sawtooth', 0.05, 0, 190); },
  snap() { tone(900, 0.2, 'sawtooth', 0.12, 0, 90); splashNoise(0.3, 0.1, 700); },
  escape() { splashNoise(0.5, 0.14, 800); tone(300, 0.4, 'sine', 0.08, 0.05, 150); },
  coin() { tone(1320, 0.09, 'triangle', 0.1); tone(1760, 0.16, 'triangle', 0.1, 0.07); },
  buy() { sfx.coin(); tone(1040, 0.14, 'triangle', 0.08, 0.14); },
  deny() { tone(180, 0.18, 'square', 0.05); },
  // A little pentatonic figure, brighter for rarer fish.
  catchFanfare(rarity) {
    const base = [523, 587, 659, 784, 880, 1047];
    const n = 3 + Math.min(3, rarity);
    for (let i = 0; i < n; i++) tone(base[i], 0.34, 'triangle', 0.11, i * 0.09);
    splashNoise(0.45, 0.16, 1000);
  },
};
