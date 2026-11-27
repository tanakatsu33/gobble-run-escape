// Readouts and short-lived feedback, kept separate from simulation.
import { FONT, GOAL_M, PALETTE, clamp } from './constants.js';
import { DANGER_METER } from './farmer.js';
export function floatText(g, text, x = 300, y = 310, color = PALETTE.gold) {
  g.floats.push({ text, x, y, color, life: 1.3 });
}
export function updateFloats(g, dt) {
  for (const f of g.floats) { f.life -= dt; f.y -= 35 * dt; }
  g.floats = g.floats.filter(f => f.life > 0);
}
export function panel(ctx, x, y, w, h, color = 'rgba(48,25,29,.88)') {
  ctx.fillStyle = color; ctx.beginPath(); ctx.roundRect(x, y, w, h, 14); ctx.fill();
  ctx.strokeStyle = 'rgba(255,220,160,.35)'; ctx.lineWidth = 1; ctx.stroke();
}
export function text(ctx, value, x, y, size = 18, color = PALETTE.cream, align = 'left') {
  ctx.fillStyle = color; ctx.font = `bold ${size}px ${FONT}`; ctx.textAlign = align; ctx.fillText(value, x, y);
}
export function drawHud(ctx, g, muted) {
  panel(ctx, 20, 18, 920, 90);
  text(ctx, 'SCORE', 42, 42, 12, '#e7b17c'); text(ctx, String(g.score).padStart(6, '0'), 42, 78, 29);
  text(ctx, 'DISTANCE / SANCTUARY', 230, 42, 12, '#e7b17c');
  text(ctx, `${Math.floor(g.distance)} / ${GOAL_M} m`, 230, 68, 21);
  ctx.fillStyle = '#634638'; ctx.fillRect(230, 82, 360, 6);
  ctx.fillStyle = '#ffc94a'; ctx.fillRect(230, 82, 360 * clamp(g.distance / GOAL_M, 0, 1), 6);
  text(ctx, 'LIVES', 637, 42, 12, '#e7b17c');
  for (let i = 0; i < 3; i++) {
    ctx.save(); ctx.translate(650 + i * 28, 68); ctx.rotate(.4);
    ctx.fillStyle = i < g.lives ? '#f5aa4b' : '#67504b'; ctx.beginPath(); ctx.ellipse(0, 0, 7, 16, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#fff4dc'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(0, -9); ctx.lineTo(0, 18); ctx.stroke(); ctx.restore();
  }
  text(ctx, `CORN  ${g.corn}`, 768, 57, 19, '#ffc94a'); text(ctx, muted ? 'M · MUTED' : 'M · SOUND', 768, 82, 11, '#e7b17c');
  panel(ctx, 20, 482, 920, 42);
  text(ctx, 'FARMER', 39, 508, 12); ctx.fillStyle = '#695047'; ctx.fillRect(130, 498, 270, 10);
  ctx.fillStyle = g.farmer.meter >= DANGER_METER ? '#ff7354' : '#e6a958'; ctx.fillRect(130, 498, 270 * g.farmer.shown, 10);
  if (g.farmer.meter >= DANGER_METER) {
    panel(ctx, 307, 121, 346, 35, 'rgba(105,36,31,.95)');
    text(ctx, 'NET TOO CLOSE! GRAB CORN!', 480, 144, 15, '#ffdf9a', 'center');
  }
  text(ctx, 'SPACE / CLICK · JUMP ×2     ↓ / S · DUCK     P · PAUSE', 920, 508, 12, '#f2d3af', 'right');
  for (const f of g.floats) { ctx.save(); ctx.globalAlpha = Math.min(1, f.life * 2); text(ctx, f.text, f.x, f.y, 20, f.color, 'center'); ctx.restore(); }
}
