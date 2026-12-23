// Volcano Kart Cup — synthesised WebAudio sound: countdown beeps, pickup
// chime, boost whoosh, spin wobble, shell launch, finish fanfare and a
// little engine hum whose pitch follows the speed. No audio files.

let ctx = null;
let muted = false;
let engine = null;

export function ensureAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return ctx; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  return ctx;
}

export function toggleMute() {
  muted = !muted;
  if (engine) engine.gain.gain.value = muted ? 0 : 0.035;
  return muted;
}
export function isMuted() { return muted; }

function tone(freq, dur, type = 'square', vol = 0.12, slideTo = null, delay = 0) {
  if (!ctx || muted) return;
  const t0 = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t0 + dur);
  gain.gain.setValueAtTime(vol, t0);
  gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  osc.connect(gain).connect(ctx.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

function noiseBurst(dur, vol, filterFreq, delay = 0) {
  if (!ctx || muted) return;
  const t0 = ctx.currentTime + delay;
  const len = Math.floor(ctx.sampleRate * dur);
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = filterFreq;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(vol, t0);
  gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  src.connect(filter).connect(gain).connect(ctx.destination);
  src.start(t0);
}

export const sfx = {
  countBeep() { tone(440, 0.18, 'square', 0.14); },
  goBeep() { tone(880, 0.45, 'square', 0.16); tone(1320, 0.45, 'triangle', 0.1, null, 0.02); },
  pickup() { tone(988, 0.09, 'square', 0.1); tone(1319, 0.12, 'square', 0.1, null, 0.07); tone(1760, 0.16, 'square', 0.09, null, 0.14); },
  boost() { noiseBurst(0.55, 0.22, 900); tone(220, 0.5, 'sawtooth', 0.07, 880); },
  bananaDrop() { tone(660, 0.16, 'sine', 0.12, 330); },
  shellLaunch() { noiseBurst(0.35, 0.16, 1600); tone(520, 0.3, 'square', 0.07, 1040); },
  spin() { tone(720, 0.55, 'triangle', 0.14, 140); noiseBurst(0.4, 0.1, 500); },
  shieldUp() { tone(523, 0.14, 'sine', 0.12); tone(784, 0.2, 'sine', 0.12, null, 0.1); },
  bump() { noiseBurst(0.12, 0.18, 300); tone(120, 0.12, 'square', 0.1, 70); },
  lap() { tone(784, 0.12, 'square', 0.11); tone(1047, 0.2, 'square', 0.11, null, 0.1); },
  fanfare() {
    const notes = [523, 659, 784, 1047, 784, 1047];
    notes.forEach((f, i) => tone(f, 0.22, 'square', 0.12, null, i * 0.14));
    tone(1319, 0.6, 'square', 0.12, null, notes.length * 0.14);
  },
};

export function startEngine() {
  if (!ctx || engine) return;
  const osc = ctx.createOscillator();
  osc.type = 'sawtooth';
  osc.frequency.value = 55;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 420;
  const gain = ctx.createGain();
  gain.gain.value = muted ? 0 : 0.035;
  osc.connect(filter).connect(gain).connect(ctx.destination);
  osc.start();
  engine = { osc, gain, filter };
}

export function setEngineSpeed(ratio) {
  if (!engine || !ctx) return;
  const f = 52 + ratio * 178; // two-stroke buzz that climbs hard under boost
  engine.osc.frequency.setTargetAtTime(f, ctx.currentTime, 0.06);
  engine.filter.frequency.setTargetAtTime(380 + ratio * 900, ctx.currentTime, 0.06);
}

export function stopEngine() {
  if (!engine) return;
  try { engine.osc.stop(); } catch { /* already stopped */ }
  engine = null;
}
