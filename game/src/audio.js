// Lastlight Vale — tiny WebAudio bleeps. No audio files, no network:
// every sound is a few oscillators shaped in code.
let ctx = null;
let muted = false;

export function ensureAudio() {
  if (!ctx) {
    try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { ctx = null; }
  }
  if (ctx && ctx.state === 'suspended') ctx.resume();
}

export function setMuted(m) { muted = m; }

function blip(freq, dur, type, vol, slideTo) {
  if (!ctx || muted) return;
  const t0 = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  gain.gain.setValueAtTime(vol, t0);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(gain); gain.connect(ctx.destination);
  osc.start(t0); osc.stop(t0 + dur + 0.02);
}

export const sfx = {
  chop() { blip(190, 0.09, 'square', 0.12, 90); },
  pickup() { blip(660, 0.12, 'sine', 0.14, 990); },
  build() { blip(220, 0.16, 'triangle', 0.16, 330); blip(440, 0.2, 'sine', 0.1, 660); },
  cook() { blip(520, 0.1, 'sine', 0.1, 780); },
  eat() { blip(300, 0.1, 'sine', 0.12, 420); },
  hurt() { blip(140, 0.22, 'sawtooth', 0.16, 60); },
  swing() { blip(500, 0.08, 'sine', 0.08, 240); },
  wolfDie() { blip(320, 0.3, 'sawtooth', 0.12, 70); },
  night() { blip(196, 0.5, 'sine', 0.1, 98); blip(147, 0.6, 'sine', 0.08, 73); },
  dawn() { blip(262, 0.4, 'sine', 0.1, 392); blip(392, 0.5, 'sine', 0.08, 523); },
};
