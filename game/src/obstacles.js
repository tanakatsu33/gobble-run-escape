// Hazard geometry, pickup collection and the little roadside machines.
import { GROUND_Y, VIEW_W, overlaps } from './constants.js';
import { turkeyHitbox, turkeyGrabBox } from './turkey.js';

const SIZES = { oven: [76, 76], block: [58, 84], bale: [68, 58], fence: [80, 68], swoop: [100, 20], corn: [26, 36], pie: [48, 48], goal: [130, 170] };
export function makeThing(kind, x, extra = {}) {
  const [w, h] = SIZES[kind];
  return { kind, x, w, h, y: GROUND_Y - h, phase: 0, used: false, ...extra };
}
export function thingBox(o, scroll, clock) {
  const bob = o.kind === 'swoop' ? Math.sin(clock * 3 + o.phase) * 5 : 0;
  if (o.kind === 'swoop') return { x: o.x - scroll + 8, y: GROUND_Y - 70 + bob, w: o.w - 16, h: 16 };
  return { x: o.x - scroll + 5, y: o.y + 4, w: o.w - 10, h: o.h - 6 };
}
// Mark each contact once: invincibility must not let a hazard hit again later.
export function contacts(world, tk, scroll, clock) {
  const events = [];
  for (const o of world.things) {
    if (o.used || o.kind === 'goal') continue;
    const pickup = o.kind === 'corn' || o.kind === 'pie';
    if (overlaps(pickup ? turkeyGrabBox(tk) : turkeyHitbox(tk), thingBox(o, scroll, clock))) {
      o.used = true;
      if (pickup || tk.invuln <= 0) events.push({ kind: pickup ? o.kind : 'hit', x: o.x - scroll, y: o.y });
    }
  }
  return events;
}
function box(ctx, x, y, w, h, color, radius = 5) {
  ctx.fillStyle = color; ctx.strokeStyle = '#3a1d17'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, radius); ctx.fill(); ctx.stroke();
}
function knife(ctx, x, y, horizontal = false) {
  ctx.save(); ctx.translate(x, y); if (horizontal) ctx.rotate(-Math.PI / 2);
  box(ctx, -6, -38, 12, 32, '#713b2b', 3);
  ctx.fillStyle = '#dce8e5'; ctx.strokeStyle = '#3a1d17'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(-7, -6); ctx.lineTo(14, -6); ctx.lineTo(12, 31); ctx.lineTo(-7, 48); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.strokeStyle = '#fff9dc'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(7, 1); ctx.lineTo(5, 27); ctx.stroke(); ctx.restore();
}
export function drawThings(ctx, world, scroll, clock) {
  for (const o of world.things) {
    if (o.used && (o.kind === 'corn' || o.kind === 'pie')) continue;
    const x = o.x - scroll, y = o.y;
    if (x > VIEW_W + 140 || x + o.w < -140) continue;
    ctx.save();
    switch (o.kind) {
      case 'oven': {
        box(ctx, x, y, o.w, o.h, '#45414a');
        box(ctx, x + 8, y + 25, 60, 42, '#281b22');
        ctx.fillStyle = '#ffac42'; ctx.fillRect(x + 13, y + 55, 50, 5);
        ctx.fillStyle = '#f1cf9a'; ctx.fillRect(x + 19, y + 29, 38, 5);
        for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.arc(x + 15 + i * 23, y + 12, 4, 0, Math.PI * 2); ctx.fill(); }
        ctx.strokeStyle = 'rgba(255,244,220,.55)'; ctx.lineWidth = 3;
        for (let i = 0; i < 3; i++) { const drift = Math.sin(clock * 3 + i) * 6; ctx.beginPath(); ctx.moveTo(x + 15 + i * 22, y - 5); ctx.quadraticCurveTo(x + 5 + i * 22 + drift, y - 20, x + 20 + i * 22, y - 36); ctx.stroke(); }
        break;
      }
      case 'block':
        box(ctx, x, GROUND_Y - 35, o.w, 35, '#b47b43');
        ctx.strokeStyle = '#724226'; ctx.beginPath(); ctx.ellipse(x + 29, GROUND_Y - 32, 22, 5, 0, 0, Math.PI * 2); ctx.stroke();
        knife(ctx, x + 25, GROUND_Y - 65); break;
      case 'swoop': {
        const sy = GROUND_Y - 60 + Math.sin(clock * 3 + o.phase) * 5;
        ctx.strokeStyle = 'rgba(255,244,220,.5)'; ctx.lineWidth = 2;
        for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(x + 90, sy - 12 + i * 9); ctx.lineTo(x + 135 + i * 7, sy - 12 + i * 9); ctx.stroke(); }
        knife(ctx, x + 45, sy, true);
        ctx.fillStyle = '#fff4dc'; ctx.font = 'bold 12px sans-serif'; ctx.fillText('DUCK ↓', x + 12, sy - 29); break;
      }
      case 'bale':
        box(ctx, x, y, o.w, o.h, '#e7b34e', 12);
        ctx.strokeStyle = '#a96d2b'; ctx.lineWidth = 2;
        for (let i = 1; i < 7; i++) { ctx.beginPath(); ctx.moveTo(x + 6, y + i * 7); ctx.lineTo(x + o.w - 6, y + i * 7 - 2); ctx.stroke(); }
        ctx.fillStyle = '#6b4b2a'; ctx.fillRect(x + 16, y, 5, o.h); ctx.fillRect(x + 49, y, 5, o.h); break;
      case 'fence':
        for (let i = 0; i < 3; i++) box(ctx, x + i * 32, y, 13, o.h, '#e2bd7f', 2);
        box(ctx, x - 3, y + 14, 86, 10, '#d09b5c', 1); box(ctx, x - 3, y + 42, 86, 10, '#d09b5c', 1); break;
      case 'corn': {
        const cy = y + 18 + Math.sin(clock * 4 + o.x) * 4;
        ctx.translate(x + 13, cy); ctx.rotate(.28);
        ctx.fillStyle = '#6e913c'; ctx.beginPath(); ctx.ellipse(-7, 7, 6, 17, -.5, 0, Math.PI * 2); ctx.ellipse(7, 7, 6, 17, .5, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#ffce47'; ctx.strokeStyle = '#975523'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.ellipse(0, -2, 8, 17, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#fff1a3'; for (let i = 0; i < 5; i++) ctx.fillRect(-4, -14 + i * 6, 3, 3);
        ctx.fillStyle = '#fff4dc'; ctx.fillRect(17, -19, 3, 11); ctx.fillRect(13, -15, 11, 3); break;
      }
      case 'pie':
        ctx.fillStyle = '#75452c'; ctx.fillRect(x + 20, GROUND_Y - 24, 8, 24);
        box(ctx, x, y + 12, 48, 15, '#d99842'); ctx.fillStyle = '#ee7233'; ctx.beginPath(); ctx.ellipse(x + 24, y + 10, 22, 8, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#fff4dc'; ctx.font = 'bold 11px sans-serif'; ctx.fillText('+100 / SLOW', x - 14, y - 8); break;
      case 'goal':
        box(ctx, x, y, 14, 170, '#fff0c0'); box(ctx, x + 116, y, 14, 170, '#fff0c0');
        box(ctx, x - 28, y + 6, 186, 44, '#557c4a'); ctx.fillStyle = '#fff4dc'; ctx.font = 'bold 16px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('SANCTUARY', x + 65, y + 34); break;
    }
    ctx.restore();
  }
}
