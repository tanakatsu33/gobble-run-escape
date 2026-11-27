// The farm itself: shared dimensions, the seeded RNG, the parallax scenery
// (sky, sun, clouds, barn and windmill silhouettes, hills, fence line, ground),
// mud patches, and the spawner that lays obstacles and pickups ahead of the turkey.

import {
  VIEW_W, VIEW_H, GROUND_Y, PX_PER_M, GOAL_M, TURKEY_X, PALETTE,
  makeRng, hash01, clamp, lerp,
} from './constants.js';
import { makeThing } from './obstacles.js';

// ------------------------------------------------------------- world state

export function createWorld(seed) {
  return {
    rng: makeRng(seed),
    things: [],
    mud: [],
    nextX: TURKEY_X + 900,
    goalPlaced: false,
    goalX: GOAL_M * PX_PER_M + TURKEY_X,
  };
}

/** Weighted pattern choice; harder patterns unlock as the run goes on. */
function choosePattern(rng, d) {
  const table = [
    ['oven', 3],
    ['block', 2.5],
    ['bale', 2],
    ['fence', 1.6],
    ['cornrow', 1.4],
    ['mud', 1.3],
    ['pie', d > 0.05 ? 1 : 0],
    ['swoop', d > 0.06 ? 2.2 + d * 2 : 0],
    ['combo', d > 0.3 ? 1.2 + d * 2 : 0],
    ['knifepair', d > 0.55 ? 1.5 : 0],
  ];
  let total = 0;
  for (const [, w] of table) total += w;
  let r = rng() * total;
  for (const [name, w] of table) {
    r -= w;
    if (r <= 0) return name;
  }
  return 'oven';
}

function cornArc(world, x, count, spacing, baseY, lift) {
  for (let i = 0; i < count; i++) {
    const t = count === 1 ? 0.5 : i / (count - 1);
    const y = baseY - Math.sin(t * Math.PI) * lift;
    world.things.push(makeThing('corn', x + i * spacing, { y }));
  }
}

/** Lay one pattern at world x; returns the extra length it occupies. */
function spawnPattern(world, name, x, d) {
  const rng = world.rng;
  const add = (kind, px, extra) => world.things.push(makeThing(kind, px, extra));
  switch (name) {
    case 'oven':
      add('oven', x);
      if (rng() < 0.55) cornArc(world, x - 40, 4, 48, GROUND_Y - 110, 70);
      return 70;
    case 'block':
      add('block', x);
      return 60;
    case 'bale':
      add('bale', x);
      if (rng() < 0.5) cornArc(world, x - 30, 3, 50, GROUND_Y - 100, 60);
      return 64;
    case 'fence':
      add('fence', x);
      return 84;
    case 'swoop':
      add('swoop', x, { phase: rng() * Math.PI * 2 });
      if (rng() < 0.6) cornArc(world, x + 260, 3, 46, GROUND_Y - 28, 0);
      return 60;
    case 'cornrow': {
      const low = rng() < 0.5;
      cornArc(world, x, 5, 52, low ? GROUND_Y - 30 : GROUND_Y - 70, low ? 0 : 50);
      return 260;
    }
    case 'mud': {
      const w = Math.round(rng.range(170, 260));
      world.mud.push({ x, w });
      add('corn', x + w + 70, { y: GROUND_Y - 30 });
      return w + 80;
    }
    case 'pie':
      cornArc(world, x - 200, 3, 48, GROUND_Y - 30, 0);
      add('pie', x);
      return 60;
    case 'combo': {
      // Two hazards close together: one long double-jump or two quick hops.
      const gap = 150 + rng() * 60 * (1 - d);
      add(rng() < 0.5 ? 'bale' : 'oven', x);
      add('block', x + gap);
      return gap + 60;
    }
    case 'knifepair':
      add('swoop', x, { phase: 0 });
      add('block', x + 360);
      return 420;
    default:
      return 0;
  }
}

/** Keep the strip ahead of the camera stocked; cull what scrolled away. */
export function updateWorld(world, scroll, speed, dt) {
  const d = clamp(scroll / PX_PER_M / GOAL_M, 0, 1);
  const lastHazardX = world.goalX - 700;
  while (world.nextX < scroll + VIEW_W + 400) {
    if (world.nextX > lastHazardX) {
      if (!world.goalPlaced) {
        world.things.push(makeThing('goal', world.goalX));
        cornArc(world, world.goalX - 560, 6, 60, GROUND_Y - 40, 60);
        world.goalPlaced = true;
      }
      world.nextX = Infinity;
      break;
    }
    const name = choosePattern(world.rng, d);
    const used = spawnPattern(world, name, world.nextX, d);
    // Gap is measured in seconds of running so reaction time stays fair as speed rises.
    const seconds = lerp(1.55, 1.0, d) + world.rng() * 0.55;
    world.nextX += used + Math.max(300, speed * seconds);
  }
  const cullX = scroll - 300;
  world.things = world.things.filter((o) => o.x + (o.w || 40) > cullX || o.kind === 'goal');
  world.mud = world.mud.filter((m) => m.x + m.w > cullX);
  void dt;
}

/** The mud patch under a world x, if any. */
export function mudAt(world, worldX) {
  for (const m of world.mud) if (worldX > m.x + 10 && worldX < m.x + m.w - 10) return m;
  return null;
}

// ------------------------------------------------------------- scenery drawing

function drawSky(ctx, tint) {
  const g = ctx.createLinearGradient(0, 0, 0, GROUND_Y);
  g.addColorStop(0, tint === 'dusk' ? '#2c1838' : '#4b2f63');
  g.addColorStop(0.45, tint === 'dusk' ? '#8a3a4a' : '#d9695a');
  g.addColorStop(0.8, '#f6a35c');
  g.addColorStop(1, '#ffd98a');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW_W, GROUND_Y + 2);
}

function drawSun(ctx, x, y, r, clock) {
  const glow = ctx.createRadialGradient(x, y, r * 0.6, x, y, r * 4);
  glow.addColorStop(0, 'rgba(255,236,170,0.75)');
  glow.addColorStop(0.35, 'rgba(255,190,110,0.25)');
  glow.addColorStop(1, 'rgba(255,170,90,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(x - r * 4, y - r * 4, r * 8, r * 8);
  ctx.fillStyle = '#fff1bd';
  ctx.beginPath();
  ctx.arc(x, y, r + Math.sin(clock * 1.3) * 1.2, 0, Math.PI * 2);
  ctx.fill();
  // Flat stripes across the sun, a retro harvest touch.
  ctx.fillStyle = 'rgba(246,163,92,0.55)';
  for (let i = 0; i < 4; i++) {
    const sy = y + r * 0.2 + i * r * 0.22;
    const h = 3 + i * 1.6;
    const half = Math.sqrt(Math.max(0, r * r - (sy - y) ** 2));
    ctx.fillRect(x - half, sy, half * 2, h);
  }
}

function drawCloud(ctx, x, y, s) {
  ctx.beginPath();
  ctx.ellipse(x, y, 46 * s, 14 * s, 0, 0, Math.PI * 2);
  ctx.ellipse(x - 22 * s, y - 8 * s, 22 * s, 14 * s, 0, 0, Math.PI * 2);
  ctx.ellipse(x + 14 * s, y - 13 * s, 26 * s, 17 * s, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawClouds(ctx, scroll, clock) {
  const span = 1500;
  const off = (scroll * 0.05 + clock * 6) % span;
  ctx.fillStyle = 'rgba(255,214,170,0.55)';
  for (let i = 0; i < 6; i++) {
    const baseX = hash01(i * 7 + 1) * span;
    let x = baseX - off;
    if (x < -150) x += span;
    const y = 60 + hash01(i * 13 + 5) * 140;
    drawCloud(ctx, x, y, 0.7 + hash01(i * 3 + 2) * 0.8);
  }
}

function drawBarn(ctx, x, base, s, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x, base);
  ctx.lineTo(x, base - 50 * s);
  ctx.lineTo(x + 12 * s, base - 72 * s);
  ctx.lineTo(x + 40 * s, base - 88 * s);
  ctx.lineTo(x + 68 * s, base - 72 * s);
  ctx.lineTo(x + 80 * s, base - 50 * s);
  ctx.lineTo(x + 80 * s, base);
  ctx.closePath();
  ctx.fill();
  // Silo beside the barn.
  ctx.fillRect(x + 86 * s, base - 96 * s, 22 * s, 96 * s);
  ctx.beginPath();
  ctx.arc(x + 97 * s, base - 96 * s, 11 * s, Math.PI, 0);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,200,120,0.35)';
  ctx.fillRect(x + 32 * s, base - 62 * s, 16 * s, 12 * s);
}

function drawWindmill(ctx, x, base, s, color, clock) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x - 10 * s, base);
  ctx.lineTo(x - 4 * s, base - 110 * s);
  ctx.lineTo(x + 4 * s, base - 110 * s);
  ctx.lineTo(x + 10 * s, base);
  ctx.closePath();
  ctx.fill();
  ctx.save();
  ctx.translate(x, base - 112 * s);
  ctx.rotate(clock * 0.8);
  for (let i = 0; i < 8; i++) {
    ctx.rotate(Math.PI / 4);
    ctx.fillRect(-2 * s, 0, 4 * s, 40 * s);
    ctx.fillRect(-6 * s, 26 * s, 12 * s, 14 * s);
  }
  ctx.restore();
  ctx.beginPath();
  ctx.arc(x, base - 112 * s, 6 * s, 0, Math.PI * 2);
  ctx.fill();
}

function drawTree(ctx, x, base, s, color) {
  ctx.fillStyle = color;
  ctx.fillRect(x - 3 * s, base - 30 * s, 6 * s, 30 * s);
  ctx.beginPath();
  ctx.arc(x, base - 42 * s, 20 * s, 0, Math.PI * 2);
  ctx.arc(x - 14 * s, base - 30 * s, 14 * s, 0, Math.PI * 2);
  ctx.arc(x + 14 * s, base - 30 * s, 14 * s, 0, Math.PI * 2);
  ctx.fill();
}

/** Rolling hill band: a sum of sines evaluated in world space. */
function drawHillBand(ctx, offset, baseY, amp, freq, color, seed) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, VIEW_H);
  for (let x = 0; x <= VIEW_W + 20; x += 20) {
    const wx = x + offset;
    const y = baseY
      - Math.sin(wx * freq + seed) * amp
      - Math.sin(wx * freq * 2.3 + seed * 2) * amp * 0.35;
    ctx.lineTo(x, y);
  }
  ctx.lineTo(VIEW_W, VIEW_H);
  ctx.closePath();
  ctx.fill();
}

function drawSilhouettes(ctx, scroll, clock) {
  const factor = 0.12;
  const tile = 520;
  const off = scroll * factor;
  const first = Math.floor(off / tile) - 1;
  const base = GROUND_Y - 92;
  for (let i = first; i < first + 4; i++) {
    const x = i * tile - off;
    const kind = hash01(i * 31 + 11);
    const color = '#a4475a';
    if (kind < 0.4) drawBarn(ctx, x + 60 + hash01(i) * 160, base, 0.9, color);
    else if (kind < 0.75) drawWindmill(ctx, x + 120 + hash01(i + 9) * 200, base, 0.95, color, clock + i);
    else {
      drawTree(ctx, x + 90, base, 1.1, color);
      drawTree(ctx, x + 150, base, 0.8, color);
    }
    drawTree(ctx, x + 400 + hash01(i * 5) * 80, base, 0.7, color);
  }
}

function drawHayStacks(ctx, scroll) {
  const factor = 0.35;
  const tile = 380;
  const off = scroll * factor;
  const first = Math.floor(off / tile) - 1;
  for (let i = first; i < first + 5; i++) {
    if (hash01(i * 17 + 3) < 0.45) continue;
    const x = i * tile - off + hash01(i * 23) * 200;
    const base = GROUND_Y - 44;
    ctx.fillStyle = '#c98a3a';
    ctx.beginPath();
    ctx.moveTo(x - 22, base);
    ctx.quadraticCurveTo(x - 20, base - 34, x, base - 38);
    ctx.quadraticCurveTo(x + 20, base - 34, x + 22, base);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(122,69,38,0.5)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x - 14, base - 12);
    ctx.lineTo(x + 14, base - 14);
    ctx.moveTo(x - 9, base - 24);
    ctx.lineTo(x + 9, base - 26);
    ctx.stroke();
  }
}

function drawFenceLine(ctx, scroll) {
  const factor = 0.6;
  const spacing = 64;
  const off = (scroll * factor) % spacing;
  const top = GROUND_Y - 40;
  ctx.fillStyle = '#8c4f33';
  ctx.fillRect(0, top + 8, VIEW_W, 4);
  ctx.fillRect(0, top + 22, VIEW_W, 4);
  for (let x = -off; x < VIEW_W + spacing; x += spacing) {
    ctx.fillRect(x, top, 6, 38);
  }
}

/** Every layer behind the play strip. `tint` 'dusk' darkens the sky for the caught screen. */
export function drawBackdrop(ctx, scroll, clock, tint) {
  drawSky(ctx, tint);
  drawSun(ctx, 690, 300, 64, clock);
  drawClouds(ctx, scroll, clock);
  drawSilhouettes(ctx, scroll, clock);
  drawHillBand(ctx, scroll * 0.2, GROUND_Y - 70, 18, 0.004, '#b85a45', 1.3);
  drawHillBand(ctx, scroll * 0.35, GROUND_Y - 38, 14, 0.006, '#9b6a33', 4.1);
  drawHayStacks(ctx, scroll);
  drawHillBand(ctx, scroll * 0.5, GROUND_Y - 18, 6, 0.01, '#8d8a33', 2.2);
  drawFenceLine(ctx, scroll);
}

/** The running strip: grass lip, dirt track, tufts and pebbles at full scroll speed. */
export function drawGround(ctx, scroll) {
  ctx.fillStyle = PALETTE.dirt;
  ctx.fillRect(0, GROUND_Y, VIEW_W, VIEW_H - GROUND_Y);
  ctx.fillStyle = '#7a4a2b';
  ctx.fillRect(0, GROUND_Y + 40, VIEW_W, VIEW_H - GROUND_Y - 40);
  ctx.fillStyle = PALETTE.grass;
  ctx.fillRect(0, GROUND_Y - 4, VIEW_W, 12);
  ctx.fillStyle = PALETTE.grassDark;
  ctx.fillRect(0, GROUND_Y + 8, VIEW_W, 3);

  const tile = 48;
  const first = Math.floor(scroll / tile);
  for (let i = first; i < first + VIEW_W / tile + 2; i++) {
    const x = i * tile - scroll;
    const h = hash01(i * 7 + 2);
    // Grass tufts on the lip.
    if (h < 0.6) {
      ctx.fillStyle = h < 0.3 ? PALETTE.grassDark : '#c0b84a';
      const tx = x + h * 30;
      ctx.beginPath();
      ctx.moveTo(tx, GROUND_Y + 2);
      ctx.lineTo(tx + 3, GROUND_Y - 10);
      ctx.lineTo(tx + 6, GROUND_Y + 2);
      ctx.lineTo(tx + 9, GROUND_Y - 7);
      ctx.lineTo(tx + 12, GROUND_Y + 2);
      ctx.fill();
    }
    // Pebbles and dirt clods in the track.
    const p = hash01(i * 13 + 9);
    ctx.fillStyle = '#6c3f24';
    ctx.beginPath();
    ctx.ellipse(x + p * 40, GROUND_Y + 22 + p * 50, 4 + p * 6, 2 + p * 2, 0, 0, Math.PI * 2);
    ctx.fill();
    if (p > 0.6) {
      ctx.fillStyle = '#a06a40';
      ctx.fillRect(x + p * 20, GROUND_Y + 60 + p * 30, 18, 3);
    }
  }
}

/** Mud patches as glossy puddles on the track. */
export function drawMud(ctx, world, scroll, clock) {
  for (const m of world.mud) {
    const x = m.x - scroll;
    if (x > VIEW_W || x + m.w < 0) continue;
    ctx.fillStyle = '#4e2c18';
    ctx.beginPath();
    ctx.ellipse(x + m.w / 2, GROUND_Y + 6, m.w / 2, 12, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#5f3820';
    ctx.beginPath();
    ctx.ellipse(x + m.w / 2, GROUND_Y + 4, m.w / 2 - 14, 7, 0, 0, Math.PI * 2);
    ctx.fill();
    // Bubbles that pop on a loop.
    for (let i = 0; i < 3; i++) {
      const t = (clock * 0.9 + i * 0.33) % 1;
      const bx = x + m.w * (0.25 + i * 0.25);
      ctx.strokeStyle = `rgba(255,220,180,${0.5 * (1 - t)})`;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(bx, GROUND_Y + 3, 2 + t * 5, Math.PI, 0);
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(255,230,190,0.35)';
    ctx.fillRect(x + m.w * 0.3, GROUND_Y + 1, m.w * 0.2, 2);
  }
}
