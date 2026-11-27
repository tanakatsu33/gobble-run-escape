// The turkey: run/jump/double-jump/duck physics, its animation state, and its drawing.
// Coordinates: the turkey stands at screen x = TURKEY_X; `y` is the screen y of its feet.

import { GROUND_Y, TURKEY_X, clamp } from './constants.js';

const GRAVITY = 2600;
const JUMP_V = 920;
const DOUBLE_JUMP_V = 820;
const SHORT_HOP_GRAVITY = 1.55; // extra gravity while rising with the jump key released
const FAST_FALL_GRAVITY = 2.4; // holding duck in the air
const COYOTE_TIME = 0.08; // grace after running off a ledge (or a landing jitter)
const JUMP_BUFFER = 0.12; // a jump pressed just before landing still counts
const MAX_FALL = 1500;

export function createTurkey() {
  return {
    y: GROUND_Y,
    vy: 0,
    onGround: true,
    jumps: 0,
    ducking: false,
    phase: 0, // run cycle angle
    flap: 0, // wing flap timer (double jump)
    squash: 0, // >0 squashed (landing), <0 stretched (take-off)
    invuln: 0,
    hurt: 0,
    coyote: 0,
    buffer: 0,
    stepAcc: 0,
  };
}

/**
 * Advance the turkey one fixed step.
 * ctl: { jumpPressed, jumpHeld, duckHeld }; speed in px/s drives the leg cycle.
 * Returns a list of event names ('jump', 'djump', 'land', 'step') for sound and effects.
 */
export function updateTurkey(tk, dt, ctl, speed) {
  const events = [];
  if (ctl.jumpPressed) tk.buffer = JUMP_BUFFER;
  else tk.buffer = Math.max(0, tk.buffer - dt);
  tk.coyote = tk.onGround ? COYOTE_TIME : Math.max(0, tk.coyote - dt);

  if (tk.buffer > 0) {
    if (tk.onGround || tk.coyote > 0) {
      tk.vy = -JUMP_V;
      tk.onGround = false;
      tk.coyote = 0;
      tk.jumps = 1;
      tk.squash = -0.6;
      tk.buffer = 0;
      events.push('jump');
    } else if (tk.jumps < 2 && ctl.jumpPressed) {
      tk.vy = -DOUBLE_JUMP_V;
      tk.jumps = 2;
      tk.flap = 0.4;
      tk.squash = -0.4;
      tk.buffer = 0;
      events.push('djump');
    }
  }

  if (!tk.onGround) {
    let g = GRAVITY;
    if (tk.vy < 0 && !ctl.jumpHeld) g *= SHORT_HOP_GRAVITY;
    if (ctl.duckHeld) g *= FAST_FALL_GRAVITY;
    tk.vy = Math.min(MAX_FALL, tk.vy + g * dt);
    tk.y += tk.vy * dt;
    if (tk.y >= GROUND_Y) {
      tk.y = GROUND_Y;
      tk.squash = clamp(tk.vy / 1100, 0.25, 0.9);
      tk.vy = 0;
      tk.onGround = true;
      tk.jumps = 0;
      events.push('land');
    }
  }

  // Resolve duck after landing, before callers query the collision box.
  // A held slide must protect the player on the very first grounded tick.
  tk.ducking = tk.onGround && ctl.duckHeld;

  // Leg cycle and footstep cadence follow ground speed.
  const cycle = speed / 34;
  tk.phase += cycle * dt;
  if (tk.onGround) {
    tk.stepAcc += cycle * dt;
    if (tk.stepAcc > Math.PI) {
      tk.stepAcc -= Math.PI;
      events.push('step');
    }
  }

  tk.squash += (0 - tk.squash) * Math.min(1, dt * 9);
  tk.flap = Math.max(0, tk.flap - dt);
  tk.invuln = Math.max(0, tk.invuln - dt);
  tk.hurt = Math.max(0, tk.hurt - dt);
  return events;
}

/** Collision box in screen space: a little smaller than the drawing, so near misses feel fair. */
export function turkeyHitbox(tk) {
  if (tk.ducking) return { x: TURKEY_X - 30, y: tk.y - 38, w: 66, h: 34 };
  return { x: TURKEY_X - 22, y: tk.y - 64, w: 50, h: 58 };
}

/** Pickup box: generous, covering the whole bird. */
export function turkeyGrabBox(tk) {
  if (tk.ducking) return { x: TURKEY_X - 40, y: tk.y - 44, w: 84, h: 44 };
  return { x: TURKEY_X - 34, y: tk.y - 80, w: 74, h: 80 };
}

export function hurtTurkey(tk) {
  tk.invuln = 1.6;
  tk.hurt = 0.45;
  tk.squash = 0.7;
}

/** The pose drawTurkey needs, from live state. */
export function turkeyPose(tk, clock) {
  return {
    phase: tk.phase,
    air: !tk.onGround,
    vy: tk.vy,
    flap: tk.flap,
    squash: tk.squash,
    duck: tk.ducking,
    hurt: tk.hurt > 0,
    alpha: tk.invuln > 0 && Math.floor(clock * 18) % 2 === 0 ? 0.35 : 1,
    blink: (clock % 3.2) < 0.12,
    mood: tk.hurt > 0 ? 'scared' : 'run',
    scale: 1,
  };
}

// ------------------------------------------------------------- drawing

const C = {
  body: '#7d4325',
  bodyLight: '#a35b33',
  wing: '#5e301b',
  wingTip: '#f2c46b',
  head: '#f0cfa2',
  beak: '#f39a2b',
  wattle: '#d8322a',
  leg: '#e88a2a',
  ink: '#2e1712',
  feathers: ['#c8412f', '#f08a3c', '#ffc94a', '#8a4b2a', '#f08a3c', '#c8412f', '#ffc94a'],
};

function drawLeg(ctx, hipX, hipY, angle, len, color, tucked) {
  const fx = hipX + Math.sin(angle) * len;
  const fy = hipY + Math.cos(angle) * len - (tucked ? 6 : Math.max(0, Math.sin(angle)) * 4);
  ctx.strokeStyle = color;
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(hipX, hipY);
  ctx.lineTo(fx, fy);
  ctx.stroke();
  // Three toes.
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(fx, fy);
  ctx.lineTo(fx + 8, fy + 1);
  ctx.moveTo(fx, fy);
  ctx.lineTo(fx + 5, fy + 4);
  ctx.moveTo(fx, fy);
  ctx.lineTo(fx - 5, fy + 1);
  ctx.stroke();
}

function drawTail(ctx, cx, cy, spread, wobble) {
  const count = C.feathers.length;
  // Outer fan.
  for (let i = 0; i < count; i++) {
    const t = i / (count - 1);
    const a = -Math.PI * (0.95 - t * spread) + wobble;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(a);
    ctx.fillStyle = C.feathers[i];
    ctx.strokeStyle = C.ink;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(30, 0, 30, 10, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Feather eye-spot.
    ctx.fillStyle = 'rgba(46,23,18,0.35)';
    ctx.beginPath();
    ctx.ellipse(48, 0, 6, 4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  // Inner fan, shorter and darker.
  for (let i = 0; i < count - 1; i++) {
    const t = (i + 0.5) / (count - 1);
    const a = -Math.PI * (0.95 - t * spread) + wobble;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(a);
    ctx.fillStyle = i % 2 ? '#9a5530' : '#b8682f';
    ctx.beginPath();
    ctx.ellipse(18, 0, 18, 7, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

function drawHead(ctx, hx, hy, pose) {
  // Head
  ctx.fillStyle = C.head;
  ctx.strokeStyle = C.ink;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(hx, hy, 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  // Beak
  ctx.fillStyle = C.beak;
  ctx.beginPath();
  ctx.moveTo(hx + 8, hy - 3);
  ctx.lineTo(hx + 20, hy + 1);
  ctx.lineTo(hx + 8, hy + 5);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  if (pose.mood === 'scared' || pose.mood === 'caught') {
    // Open beak: a squawk.
    ctx.fillStyle = '#7a1d14';
    ctx.beginPath();
    ctx.moveTo(hx + 9, hy + 2);
    ctx.lineTo(hx + 18, hy + 3);
    ctx.lineTo(hx + 9, hy + 8);
    ctx.closePath();
    ctx.fill();
  }
  // Snood draping over the beak, and the wattle under it.
  ctx.fillStyle = C.wattle;
  ctx.beginPath();
  ctx.ellipse(hx + 9, hy - 2, 3, 7, 0.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(hx + 6, hy + 11, 5, 8, -0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  // Eye
  const eyeX = hx + 3;
  const eyeY = hy - 3;
  if (pose.blink && pose.mood !== 'scared') {
    ctx.strokeStyle = C.ink;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(eyeX - 4, eyeY);
    ctx.lineTo(eyeX + 4, eyeY);
    ctx.stroke();
  } else if (pose.mood === 'happy') {
    ctx.strokeStyle = C.ink;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(eyeX, eyeY + 2, 4, Math.PI * 1.1, Math.PI * 1.9);
    ctx.stroke();
  } else {
    const r = pose.mood === 'scared' || pose.mood === 'caught' ? 5.5 : 4.5;
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(eyeX, eyeY, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = C.ink;
    ctx.beginPath();
    ctx.arc(eyeX + 1.5, eyeY, r * 0.45, 0, Math.PI * 2);
    ctx.fill();
    // Determined brow while running.
    if (pose.mood === 'run') {
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(eyeX - 5, eyeY - 7);
      ctx.lineTo(eyeX + 5, eyeY - 5);
      ctx.stroke();
    }
  }
}

/**
 * Draw a turkey with its feet at (x, feetY), facing right.
 * pose: { phase, air, vy, flap, squash, duck, hurt, alpha, blink, mood, scale }
 */
export function drawTurkey(ctx, x, feetY, pose) {
  const s = pose.scale || 1;
  const sq = pose.squash || 0;
  const duck = !!pose.duck;
  const bob = pose.air || duck ? 0 : Math.abs(Math.sin(pose.phase)) * 3;
  ctx.save();
  ctx.globalAlpha = pose.alpha ?? 1;
  ctx.translate(x, feetY);
  ctx.scale(s * (1 + sq * 0.18), s * (1 - sq * 0.18));
  ctx.translate(0, -bob);

  // Ground shadow (drawn unsquashed relative to feet).
  if (!pose.noShadow) {
    ctx.fillStyle = 'rgba(46,23,18,0.25)';
    ctx.beginPath();
    ctx.ellipse(2, bob + (pose.air ? GROUND_Y - feetY : 0) / s, 30, 6, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  const bodyY = duck ? -24 : -38;
  const bodyRy = duck ? 17 : 24;
  const bodyRx = duck ? 33 : 28;
  const lean = pose.air ? clamp(pose.vy / 3000, -0.15, 0.2) : duck ? 0.05 : 0.08;
  ctx.rotate(lean);

  // Legs: far leg behind, near leg in front of it, both behind the body.
  const legLen = duck ? 10 : 18;
  const hipY = bodyY + bodyRy - 6;
  if (pose.air) {
    drawLeg(ctx, -2, hipY, -0.9, legLen - 4, '#c06f22', true);
    drawLeg(ctx, 6, hipY, -0.6, legLen - 4, C.leg, true);
  } else {
    drawLeg(ctx, -2, hipY, Math.sin(pose.phase + Math.PI) * 0.85, legLen, '#c06f22', false);
    drawLeg(ctx, 6, hipY, Math.sin(pose.phase) * 0.85, legLen, C.leg, false);
  }

  // Tail fan behind the body; it ruffles with the stride.
  const wobble = Math.sin(pose.phase * 2) * 0.04;
  if (duck) drawTail(ctx, -20, bodyY - 4, 0.42, wobble + 0.35);
  else drawTail(ctx, -18, bodyY - 8, 0.62, wobble);

  // Body
  ctx.fillStyle = C.body;
  ctx.strokeStyle = C.ink;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.ellipse(0, bodyY, bodyRx, bodyRy, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = C.bodyLight;
  ctx.beginPath();
  ctx.ellipse(8, bodyY + 6, bodyRx * 0.6, bodyRy * 0.6, 0, 0, Math.PI * 2);
  ctx.fill();
  // Scalloped breast feathers.
  ctx.strokeStyle = 'rgba(46,23,18,0.35)';
  ctx.lineWidth = 1.5;
  for (let r = 0; r < 2; r++) {
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.arc(2 + i * 8, bodyY + 2 + r * 8, 4, 0, Math.PI);
      ctx.stroke();
    }
  }

  // Wing: folded at rest, raised and beating on a double jump.
  const flapT = pose.flap > 0 ? Math.sin((0.4 - pose.flap) * 28) : 0;
  const wingAngle = pose.flap > 0 ? -0.9 - flapT * 0.6 : pose.air ? -0.25 : Math.sin(pose.phase) * 0.06;
  ctx.save();
  ctx.translate(-2, bodyY - 8);
  ctx.rotate(wingAngle);
  ctx.fillStyle = C.wing;
  ctx.strokeStyle = C.ink;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(-6, 8, 20, 11, -0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = C.wingTip;
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.ellipse(-20 + i * 6, 14 - i, 5, 3, -0.4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Neck and head.
  const headX = duck ? 36 : 24;
  const headY = duck ? -30 : -70;
  ctx.strokeStyle = C.head;
  ctx.lineWidth = 10;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(16, bodyY - (duck ? 4 : 12));
  ctx.quadraticCurveTo(duck ? 28 : 26, duck ? -30 : -56, headX, headY);
  ctx.stroke();
  drawHead(ctx, headX, headY, pose);

  // Hurt flash: a few loose feathers.
  if (pose.hurt) {
    ctx.fillStyle = '#f08a3c';
    for (let i = 0; i < 4; i++) {
      ctx.save();
      ctx.translate(-30 + i * 14, bodyY - 30 - (i % 2) * 14);
      ctx.rotate(i * 0.9);
      ctx.beginPath();
      ctx.ellipse(0, 0, 7, 2.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }
  ctx.restore();
}
