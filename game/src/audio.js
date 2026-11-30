// audio.js — all sound is synthesized with the Web Audio API; the game
// ships no audio files and makes no network request.
let ctx = null;
let muted = false;

export function ensureAudio() {
  if (!ctx) {
    try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { ctx = null; }
  }
  if (ctx && ctx.state === 'suspended') ctx.resume();
}

export function toggleMute() {
  muted = !muted;
  return muted;
}
export function isMuted() { return muted; }

function tone(freq, dur, type = 'sine', vol = 0.08, slideTo = 0) {
  if (!ctx || muted) return;
  const t = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (slideTo > 0) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  gain.gain.setValueAtTime(vol, t);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(gain).connect(ctx.destination);
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

export const sfx = {
  pickup() { tone(660, 0.09, 'sine', 0.07, 990); },
  craft() { tone(330, 0.12, 'triangle', 0.08, 520); tone(520, 0.14, 'triangle', 0.06, 780); },
  hit() { tone(180, 0.12, 'square', 0.07, 90); },
  hurt() { tone(140, 0.25, 'sawtooth', 0.09, 70); },
  eat() { tone(520, 0.08, 'sine', 0.07, 700); },
  howl() { tone(420, 0.9, 'sine', 0.05, 640); tone(630, 0.7, 'sine', 0.03, 880); },
  fire() { tone(220, 0.2, 'triangle', 0.05, 330); },
  win() { [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => tone(f, 0.35, 'triangle', 0.07), i * 140)); },
};
