// Tiny gesture-unlocked WebAudio instrument. No assets and no network.
let ctx, master;
let muted = false;
export const isMuted = () => muted;
export function unlockAudio() {
  try {
    if (!ctx) {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      master = ctx.createGain(); master.gain.value = muted ? 0 : .22; master.connect(ctx.destination);
    }
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  } catch { /* Audio is optional; the run must still work. */ }
}
export function toggleMute() {
  muted = !muted;
  if (master) master.gain.setTargetAtTime(muted ? 0 : .22, ctx.currentTime, .02);
}
function tone(freq, duration, delay = 0, type = 'triangle', volume = .4, end = freq) {
  if (!ctx || ctx.state !== 'running' || muted) return;
  const t = ctx.currentTime + delay, osc = ctx.createOscillator(), gain = ctx.createGain();
  osc.type = type; osc.frequency.setValueAtTime(freq, t); osc.frequency.exponentialRampToValueAtTime(Math.max(20, end), t + duration);
  gain.gain.setValueAtTime(0, t); gain.gain.linearRampToValueAtTime(volume, t + .008); gain.gain.exponentialRampToValueAtTime(.001, t + duration);
  osc.connect(gain); gain.connect(master); osc.start(t); osc.stop(t + duration + .02);
  osc.onended = () => { osc.disconnect(); gain.disconnect(); };
}
export function sound(event) {
  switch (event) {
    case 'jump': case 'djump':
      for (let i = 0; i < 3; i++) tone(280 + i * 65, .075, i * .055, 'triangle', .4, 160 + i * 30); break;
    case 'hit': tone(680, .25, 0, 'sawtooth', .22, 125); tone(330, .2, .08, 'square', .1, 90); break;
    case 'corn': [660, 830, 990].forEach((f, i) => tone(f, .16, i * .065)); break;
    case 'pie': tone(300, .3, 0, 'triangle', .45, 100); break;
    case 'caught': [220, 196, 147, 73].forEach((f, i) => tone(f, .38, i * .2, 'sawtooth', .22, f * .85)); break;
    case 'escaped': [523, 659, 784, 1047, 784, 1047].forEach((f, i) => tone(f, .3, i * .14)); break;
    case 'step': tone(100, .035, 0, 'triangle', .09, 55); break;
    case 'land': tone(90, .06, 0, 'triangle', .15, 40); break;
  }
}
