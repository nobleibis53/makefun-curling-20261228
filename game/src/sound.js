// Aurora Curling - synthesised sound, no audio files: everything is shaped
// with the WebAudio API so the entry stays a handful of code files.
// Sounds: granite clack, release whoosh, broom hiss, end chime, button click.

let ctx = null;
let master = null;
let broom = null; // { source, gain }

function ac() {
  if (!ctx) {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain();
    master.gain.value = 0.5;
    master.connect(ctx.destination);
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function noiseBuffer(c, seconds) {
  const buf = c.createBuffer(1, c.sampleRate * seconds, c.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  return buf;
}

export function unlockAudio() { ac(); }

// Granite on granite: a short band-limited knock with a hard attack.
export function clack(intensity = 1) {
  const c = ac();
  const t = c.currentTime;
  const osc = c.createOscillator();
  const g = c.createGain();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(190 + Math.random() * 60, t);
  osc.frequency.exponentialRampToValueAtTime(90, t + 0.08);
  g.gain.setValueAtTime(Math.min(0.7, 0.25 + intensity * 0.5), t);
  g.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
  osc.connect(g).connect(master);
  osc.start(t); osc.stop(t + 0.16);
  const hiss = c.createBufferSource();
  hiss.buffer = noiseBuffer(c, 0.06);
  const hg = c.createGain();
  hg.gain.setValueAtTime(intensity * 0.2, t);
  hg.gain.exponentialRampToValueAtTime(0.001, t + 0.06);
  hiss.connect(hg).connect(master);
  hiss.start(t);
}

// Stone leaving the hack: a soft rising whoosh.
export function release() {
  const c = ac();
  const t = c.currentTime;
  const src = c.createBufferSource();
  src.buffer = noiseBuffer(c, 0.35);
  const f = c.createBiquadFilter();
  f.type = 'bandpass'; f.frequency.value = 500; f.Q.value = 1.2;
  const g = c.createGain();
  g.gain.setValueAtTime(0.001, t);
  g.gain.linearRampToValueAtTime(0.25, t + 0.08);
  g.gain.exponentialRampToValueAtTime(0.001, t + 0.3);
  src.connect(f).connect(g).connect(master);
  src.start(t);
}

// Broom hiss loop; start/stop while sweeping.
export function setBroom(on) {
  if (on) {
    if (broom) return;
    const c = ac();
    const src = c.createBufferSource();
    src.buffer = noiseBuffer(c, 1.2);
    src.loop = true;
    const f = c.createBiquadFilter();
    f.type = 'highpass'; f.frequency.value = 2200;
    const g = c.createGain();
    g.gain.value = 0.13;
    src.connect(f).connect(g).connect(master);
    src.start();
    broom = { src, gain: g };
  } else if (broom) {
    const t = ac().currentTime;
    broom.gain.gain.setTargetAtTime(0, t, 0.04);
    const b = broom; broom = null;
    setTimeout(() => { try { b.src.stop(); } catch { /* already stopped */ } }, 200);
  }
}

// End chime: two soft bells.
export function chime() {
  const c = ac();
  const t0 = c.currentTime;
  [523.25, 783.99].forEach((freq, i) => {
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = 'sine'; o.frequency.value = freq;
    const t = t0 + i * 0.18;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.22, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.8);
    o.connect(g).connect(master);
    o.start(t); o.stop(t + 0.9);
  });
}

// UI click.
export function button() {
  const c = ac();
  const t = c.currentTime;
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = 'square'; o.frequency.value = 660;
  g.gain.setValueAtTime(0.08, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + 0.07);
  o.connect(g).connect(master);
  o.start(t); o.stop(t + 0.08);
}
