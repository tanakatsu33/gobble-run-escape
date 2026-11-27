// The farmer: the chase (catch meter), where he stands on screen, and his drawing.
// The catch meter runs 0..1; at 1 his net reaches the turkey.

import { TURKEY_X, clamp, lerp } from './constants.js';

const BASE_DRIFT = 0.0045; // he slowly gains even on a clean run
const SLOW_GAIN = 0.34; // per second, scaled by how slowed the turkey is
const BURST_LOSS = 0.3; // per second, scaled by the corn speed burst
const MIN_METER = 0.06;
export const DANGER_METER = 0.72;

export function createFarmer() {
  return { meter: 0.2, shown: 0.2, phase: 0, lunge: 0 };
}

/**
 * Advance the chase. speedMul < 1 means the turkey is slowed (mud, pie, stumble),
 * > 1 means a corn burst. Returns true when the farmer has caught up.
 */
export function updateFarmer(f, dt, speedMul) {
  let rate = BASE_DRIFT;
  if (speedMul < 1) rate += (1 - speedMul) * SLOW_GAIN;
  else rate -= (speedMul - 1) * BURST_LOSS;
  f.meter = clamp(f.meter + rate * dt, MIN_METER, 1);
  f.shown += (f.meter - f.shown) * Math.min(1, dt * 3);
  f.phase += dt * 12;
  f.lunge = Math.max(0, f.lunge - dt);
  return f.meter >= 1;
}

/** Step change to the meter: positive when the turkey stumbles, negative for corn. */
export function farmerGain(f, amount) {
  f.meter = clamp(f.meter + amount, MIN_METER, 1);
  if (amount > 0) f.lunge = 0.5;
}

/** Screen x of the farmer's feet, eased toward the meter. */
export function farmerScreenX(f) {
  return lerp(-95, TURKEY_X - 100, f.shown);
}

// ------------------------------------------------------------- drawing

const C = {
  ink: '#2e1712',
  skin: '#f1b98a',
  cheek: '#e8826a',
  shirt: '#b23a2e',
  shirtLine: '#7d2219',
  overalls: '#3f5d86',
  overallsDark: '#2e4566',
  apron: '#efe2c4',
  boots: '#3b2416',
  hat: '#e8c25a',
  hatDark: '#c79a35',
  band: '#c8412f',
  mustache: '#6b3a1f',
  pole: '#8a5a2f',
};

function limb(ctx, x1, y1, x2, y2, x3, y3, width, color) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.lineTo(x3, y3);
  ctx.stroke();
}

function drawLegWithBoot(ctx, hipX, hipY, swing, color) {
  const kneeX = hipX + Math.sin(swing) * 22;
  const kneeY = hipY + Math.cos(swing) * 22;
  const bend = Math.max(0, -swing) * 1.4 + 0.15;
  const footX = kneeX + Math.sin(swing - bend) * 22;
  const footY = kneeY + Math.cos(swing - bend) * 22;
  limb(ctx, hipX, hipY, kneeX, kneeY, footX, footY, 12, color);
  ctx.fillStyle = C.boots;
  ctx.beginPath();
  ctx.ellipse(footX + 6, footY + 2, 11, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(footX - 6, footY - 8, 12, 10);
}

function drawNet(ctx, sx, sy, angle, len, clock) {
  const tipX = sx + Math.cos(angle) * len;
  const tipY = sy + Math.sin(angle) * len;
  ctx.strokeStyle = C.pole;
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(sx - Math.cos(angle) * 18, sy - Math.sin(angle) * 18);
  ctx.lineTo(tipX, tipY);
  ctx.stroke();
  // Hoop and mesh bag, hanging below the hoop.
  const hx = tipX + Math.cos(angle) * 22;
  const hy = tipY + Math.sin(angle) * 22;
  const sway = Math.sin(clock * 5) * 4;
  ctx.fillStyle = 'rgba(255,244,220,0.28)';
  ctx.strokeStyle = 'rgba(255,244,220,0.75)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(hx - 22, hy);
  ctx.quadraticCurveTo(hx - 12 + sway, hy + 50, hx + sway, hy + 52);
  ctx.quadraticCurveTo(hx + 12 + sway, hy + 50, hx + 22, hy);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  for (let i = -2; i <= 2; i++) {
    ctx.beginPath();
    ctx.moveTo(hx + i * 9, hy);
    ctx.lineTo(hx + sway + i * 3, hy + 50);
    ctx.stroke();
  }
  for (let j = 1; j <= 3; j++) {
    ctx.beginPath();
    ctx.ellipse(hx + sway * j / 4, hy + j * 12, 22 - j * 5, 4, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.strokeStyle = '#d8d0c0';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.ellipse(hx, hy, 23, 6, 0, 0, Math.PI * 2);
  ctx.stroke();
}

/**
 * Draw the farmer with his feet at (x, groundY), facing right.
 * pose: { phase, scale, mood: 'chase' | 'gloat', netAngle?, netLen?, clock }
 */
export function drawFarmer(ctx, x, groundY, pose) {
  const s = pose.scale || 1;
  const ph = pose.phase || 0;
  const chasing = pose.mood !== 'gloat';
  const bob = chasing ? Math.abs(Math.sin(ph)) * 4 : 0;
  ctx.save();
  ctx.translate(x, groundY);
  ctx.scale(s, s);

  ctx.fillStyle = 'rgba(46,23,18,0.25)';
  ctx.beginPath();
  ctx.ellipse(4, 2, 40, 7, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.translate(0, -bob);
  ctx.rotate(chasing ? 0.12 : 0);

  const hipY = -48;
  const swing = chasing ? Math.sin(ph) * 0.75 : 0.15;

  // Back arm swings opposite the front leg.
  limb(ctx, -6, -92, -6 - Math.sin(swing) * 20, -72, -2 - Math.sin(swing) * 30, -56, 10, C.shirtLine);

  drawLegWithBoot(ctx, -4, hipY, chasing ? -swing : -0.12, C.overallsDark);
  drawLegWithBoot(ctx, 6, hipY, chasing ? swing : 0.12, C.overalls);

  // Torso: plaid shirt.
  ctx.fillStyle = C.shirt;
  ctx.strokeStyle = C.ink;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.roundRect(-18, -104, 40, 58, 12);
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = C.shirtLine;
  ctx.lineWidth = 2;
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.moveTo(-14 + i * 13, -102);
    ctx.lineTo(-14 + i * 13, -50);
    ctx.moveTo(-16, -92 + i * 14);
    ctx.lineTo(20, -92 + i * 14);
    ctx.stroke();
  }
  // Overalls bib and the apron over it.
  ctx.fillStyle = C.overalls;
  ctx.fillRect(-12, -82, 28, 34);
  ctx.fillStyle = C.apron;
  ctx.strokeStyle = C.ink;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-10, -86);
  ctx.lineTo(16, -86);
  ctx.lineTo(24, -30);
  ctx.lineTo(-16, -30);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Cranberry splotch and a pocket with a wooden spoon.
  ctx.fillStyle = '#b8323f';
  ctx.beginPath();
  ctx.arc(-2, -48, 4, 0, Math.PI * 2);
  ctx.arc(3, -45, 2.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#b08a5a';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(10, -64);
  ctx.lineTo(14, -80);
  ctx.stroke();
  ctx.strokeStyle = C.ink;
  ctx.lineWidth = 1.5;
  ctx.strokeRect(4, -66, 14, 12);
  // Apron strings
  ctx.strokeStyle = C.apron;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-10, -86);
  ctx.lineTo(-4, -100);
  ctx.moveTo(16, -86);
  ctx.lineTo(10, -100);
  ctx.stroke();

  // Head
  const hx = 6;
  const hy = -118;
  ctx.fillStyle = C.skin;
  ctx.strokeStyle = C.ink;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(hx, hy, 16, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = C.cheek;
  ctx.beginPath();
  ctx.arc(hx + 9, hy + 5, 4, 0, Math.PI * 2);
  ctx.fill();
  // Big nose and mustache
  ctx.fillStyle = '#e07a5f';
  ctx.beginPath();
  ctx.arc(hx + 16, hy + 1, 5.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = C.mustache;
  ctx.beginPath();
  ctx.ellipse(hx + 11, hy + 8, 9, 4, chasing ? 0.15 : -0.15, 0, Math.PI * 2);
  ctx.fill();
  // Eye and brow
  ctx.fillStyle = C.ink;
  ctx.beginPath();
  ctx.arc(hx + 8, hy - 4, 2.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.beginPath();
  if (chasing) {
    ctx.moveTo(hx + 2, hy - 11);
    ctx.lineTo(hx + 13, hy - 7);
  } else {
    ctx.moveTo(hx + 2, hy - 9);
    ctx.quadraticCurveTo(hx + 8, hy - 14, hx + 13, hy - 10);
  }
  ctx.stroke();
  if (!chasing) {
    // Smug grin under the mustache.
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(hx + 9, hy + 10, 5, 0.2, Math.PI - 0.6);
    ctx.stroke();
  }

  // Straw hat
  ctx.fillStyle = C.hat;
  ctx.strokeStyle = C.ink;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(hx, hy - 12, 30, 6, -0.05, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(hx - 15, hy - 13);
  ctx.quadraticCurveTo(hx - 14, hy - 34, hx, hy - 34);
  ctx.quadraticCurveTo(hx + 14, hy - 34, hx + 15, hy - 13);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = C.band;
  ctx.fillRect(hx - 15, hy - 20, 30, 5);
  ctx.strokeStyle = C.hatDark;
  ctx.lineWidth = 1;
  for (let i = -2; i <= 2; i++) {
    ctx.beginPath();
    ctx.moveTo(hx + i * 5, hy - 32);
    ctx.lineTo(hx + i * 6, hy - 21);
    ctx.stroke();
  }

  // Front arm and the butterfly net.
  const netAngle = pose.netAngle ?? (-0.55 + Math.sin(ph * 0.5) * 0.12);
  const netLen = pose.netLen ?? 92;
  const handX = 22;
  const handY = -80;
  limb(ctx, 4, -94, 14, -84, handX, handY, 10, C.shirt);
  drawNet(ctx, handX, handY, netAngle, netLen, pose.clock || 0);
  ctx.fillStyle = C.skin;
  ctx.beginPath();
  ctx.arc(handX, handY, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = C.ink;
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.restore();
}

/** Where the net hoop centre lands for a given farmer position and net pose (screen space). */
export function netHoopPosition(x, groundY, netAngle, netLen, scale = 1) {
  const handX = 22;
  const handY = -80;
  const len = netLen + 22;
  return {
    x: x + (handX + Math.cos(netAngle) * len) * scale,
    y: groundY + (handY + Math.sin(netAngle) * len) * scale,
  };
}
