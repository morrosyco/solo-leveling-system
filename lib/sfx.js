// Tiny "System" sound effects generated in the browser. No audio files needed.
let ctx = null;

export function initAudio() {
  try {
    if (!ctx) {
      const A = window.AudioContext || window.webkitAudioContext;
      if (A) ctx = new A();
    }
    if (ctx && ctx.state === "suspended") ctx.resume();
  } catch (e) {}
}

function tone(freq, start, dur, type = "square", vol = 0.05) {
  if (!ctx) return;
  const t = ctx.currentTime + start;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g);
  g.connect(ctx.destination);
  o.start(t);
  o.stop(t + dur + 0.02);
}

export function sfx(kind) {
  try {
    initAudio();
    if (!ctx) return;
    if (kind === "notify") {
      tone(880, 0, 0.08);
      tone(1320, 0.09, 0.12);
    } else if (kind === "level") {
      [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.09, 0.16, "triangle", 0.07));
    } else if (kind === "rank") {
      [392, 523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, i * 0.11, 0.3, "sawtooth", 0.05));
    } else if (kind === "warn") {
      tone(220, 0, 0.18, "sawtooth", 0.06);
      tone(196, 0.2, 0.25, "sawtooth", 0.06);
    }
  } catch (e) {}
}
