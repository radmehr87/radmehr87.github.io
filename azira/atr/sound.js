// All sound is synthesised, off until the visitor turns it on.
let ctx, out, on = false;
function start() {
  ctx = new (window.AudioContext || window.webkitAudioContext)(); out = ctx.createGain(); out.gain.value = 0; out.connect(ctx.destination);
  const low = ctx.createBiquadFilter(); low.type = 'lowpass'; low.frequency.value = 170; low.connect(out);
  [[43.65, 0.20], [43.95, 0.20], [65.4, 0.10], [87.6, 0.05]].forEach(([f, g]) => { const o = ctx.createOscillator(), v = ctx.createGain(); o.type = 'sawtooth'; o.frequency.value = f; v.gain.value = g; o.connect(v).connect(low); o.start(); });
  const slow = ctx.createOscillator(), amt = ctx.createGain(); slow.frequency.value = 0.06; amt.gain.value = 70; slow.connect(amt).connect(low.frequency); slow.start();
}
function noise(sec) { const b = ctx.createBuffer(1, ctx.sampleRate * sec, ctx.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; const s = ctx.createBufferSource(); s.buffer = b; return s; }
function hiss(sec, f, gain, type = 'bandpass') { const s = noise(sec), q = ctx.createBiquadFilter(), v = ctx.createGain(), t = ctx.currentTime; q.type = type; q.frequency.value = f; v.gain.setValueAtTime(0, t); v.gain.linearRampToValueAtTime(gain, t + 0.02); v.gain.exponentialRampToValueAtTime(0.0001, t + sec); s.connect(q).connect(v).connect(out); s.start(); }
export function toggle() { if (!ctx) start(); on = !on; ctx.resume(); out.gain.setTargetAtTime(on ? 0.5 : 0, ctx.currentTime, 0.4); return on; }
export function thud() {
  if (!on) return; const t = ctx.currentTime, o = ctx.createOscillator(), v = ctx.createGain(); o.frequency.setValueAtTime(110, t); o.frequency.exponentialRampToValueAtTime(32, t + 0.5); v.gain.setValueAtTime(0.9, t); v.gain.exponentialRampToValueAtTime(0.0001, t + 1.1); o.connect(v).connect(out); o.start(); o.stop(t + 1.2); hiss(0.5, 240, 0.25, 'lowpass');
}
export const mist = () => on && hiss(0.55, 5200, 0.35);
export const stone = () => on && hiss(2.4, 110, 1.1, 'lowpass');
document.addEventListener('visibilitychange', () => { if (ctx) (document.hidden ? ctx.suspend() : on && ctx.resume()); });
