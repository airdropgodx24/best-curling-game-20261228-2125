// sound.js — every sound is synthesised: granite clicks, brush swish,
// the low harbour bell when an end is scored. No audio files, no network.

let ctx = null, master = null, sweepNodes = null;
export function wakeAudio() {
  if (ctx) { if (ctx.state === "suspended") ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = 0.5;
  master.connect(ctx.destination);
}
function tone(freq, dur, type, gain, slideTo) {
  if (!ctx) return;
  const osc = ctx.createOscillator(), g = ctx.createGain();
  osc.type = type; osc.frequency.value = freq;
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ctx.currentTime + dur);
  g.gain.setValueAtTime(gain, ctx.currentTime);
  g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + dur);
  osc.connect(g).connect(master);
  osc.start(); osc.stop(ctx.currentTime + dur + 0.02);
}
export function stoneClick(force) {
  const f = Math.min(1, force / 4);
  tone(1900 + f * 900, 0.09, "triangle", 0.12 + f * 0.3);
  tone(420 + f * 200, 0.16, "sine", 0.1 + f * 0.22, 180);
}
export function releaseWhoosh() {
  if (!ctx) return;
  const src = noiseSource(), filter = ctx.createBiquadFilter(), g = ctx.createGain();
  filter.type = "bandpass"; filter.Q.value = 0.8;
  filter.frequency.setValueAtTime(500, ctx.currentTime);
  filter.frequency.exponentialRampToValueAtTime(1600, ctx.currentTime + 0.35);
  g.gain.setValueAtTime(0.16, ctx.currentTime);
  g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.45);
  src.connect(filter).connect(g).connect(master);
  src.start(); src.stop(ctx.currentTime + 0.5);
}
function noiseSource() {
  const buffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  const src = ctx.createBufferSource();
  src.buffer = buffer; src.loop = true;
  return src;
}
// The brush: filtered noise whose loudness follows how hard you sweep.
export function setSweepSound(level) {
  if (!ctx) return;
  if (level > 0.03 && !sweepNodes) {
    const src = noiseSource(), filter = ctx.createBiquadFilter(), g = ctx.createGain();
    filter.type = "highpass"; filter.frequency.value = 2400;
    g.gain.value = 0;
    src.connect(filter).connect(g).connect(master);
    src.start();
    sweepNodes = { src, g };
  }
  if (sweepNodes) {
    sweepNodes.g.gain.setTargetAtTime(level * 0.14, ctx.currentTime, 0.05);
    if (level <= 0.03) {
      const nodes = sweepNodes; sweepNodes = null;
      setTimeout(() => { try { nodes.src.stop(); } catch (e) { /* already stopped */ } }, 250);
    }
  }
}
export function endBell(points) {
  tone(392, 1.4, "sine", 0.22);
  tone(587, 1.1, "sine", 0.12);
  if (points >= 3) setTimeout(() => tone(784, 1.2, "sine", 0.16), 180);
}
export function uiTick() { tone(880, 0.05, "sine", 0.05); }
