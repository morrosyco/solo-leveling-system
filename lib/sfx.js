let ctx = null;

export function initAudio() {
  try {
    if (!ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) ctx = new AudioCtx();
    }
    if (ctx && ctx.state === "suspended") ctx.resume();
  } catch {}
}

function tone(freq, start, dur, type = "square", vol = 0.05) {
  if (!ctx) return;
  const t = ctx.currentTime + start;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  gain.gain.setValueAtTime(vol, t);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(t);
  osc.stop(t + dur + 0.02);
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
  } catch {}
}
