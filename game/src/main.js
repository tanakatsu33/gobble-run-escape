// Boot, fixed-step simulation, and the five-screen state machine.
import { VIEW_W, VIEW_H, GROUND_Y, TURKEY_X, PX_PER_M, GOAL_M, START_LIVES, clamp } from './constants.js';
import { initInput, onAnyInput, isDown, wasPressed, clearPresses } from './input.js';
import { createWorld, updateWorld, mudAt, drawBackdrop, drawGround, drawMud } from './world.js';
import { createTurkey, updateTurkey, hurtTurkey, drawTurkey, turkeyPose } from './turkey.js';
import { createFarmer, updateFarmer, farmerGain, farmerScreenX, drawFarmer } from './farmer.js';
import { contacts, drawThings } from './obstacles.js';
import { drawHud, floatText, updateFloats } from './hud.js';
import { drawTitle, drawEnd, drawPause } from './screens.js';
import { unlockAudio, toggleMute, isMuted, sound } from './audio.js';
import { stageShot } from './shots.js';

const canvas = document.querySelector('canvas');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') ?? 1847) >>> 0;
function newGame() {
  return { state: 'title', clock: 0, scroll: 0, distance: 0, score: 0, bonus: 0, corn: 0, lives: START_LIVES,
    elapsed: 0, speed: 420, burst: 0, slow: 0, stumble: 0, muddy: false, shake: 0,
    turkey: createTurkey(), farmer: createFarmer(), world: createWorld(seed), floats: [] };
}
let g = newGame();
let frozen = stageShot(g, params.get('shot'));
initInput(canvas); onAnyInput(unlockAudio);
function resize() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = VIEW_W * dpr; canvas.height = VIEW_H * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
window.addEventListener('resize', resize); resize();
window.addEventListener('blur', () => { if (!frozen && g.state === 'playing') g.state = 'paused'; });
function start() { g = newGame(); g.state = 'playing'; frozen = false; }
function finish(state) {
  g.state = state;
  if (state === 'escaped') { g.distance = GOAL_M; g.bonus += Math.max(0, Math.floor(240 - g.elapsed)) * 10; }
  g.score = Math.floor(g.distance) + g.bonus;
  sound(state);
}
function step(dt) {
  if (wasPressed('mute')) toggleMute();
  if (g.state === 'title') { if (wasPressed('confirm')) start(); clearPresses(); return; }
  if (g.state === 'caught' || g.state === 'escaped') {
    if (wasPressed('restart') || wasPressed('confirm')) start();
    clearPresses(); return;
  }
  if (wasPressed('restart')) { start(); clearPresses(); return; }
  if (wasPressed('pause') || (g.state === 'paused' && wasPressed('click'))) {
    g.state = g.state === 'paused' ? 'playing' : 'paused'; clearPresses(); return;
  }
  if (g.state === 'paused') { clearPresses(); return; }
  if (frozen) { clearPresses(); return; }
  g.clock += dt; g.elapsed += dt;
  g.burst = Math.max(0, g.burst - dt); g.slow = Math.max(0, g.slow - dt); g.stumble = Math.max(0, g.stumble - dt); g.shake = Math.max(0, g.shake - dt);
  const muddy = g.turkey.onGround && !!mudAt(g.world, g.scroll + TURKEY_X);
  if (muddy && !g.muddy) floatText(g, 'MUD! JUMP OUT!', TURKEY_X, 325, '#e9c7a1');
  g.muddy = muddy;
  const mul = (muddy ? .62 : 1) * (g.slow ? .72 : 1) * (g.stumble ? .65 : 1) * (g.burst ? 1.23 : 1);
  g.speed = (420 + 160 * g.distance / GOAL_M) * mul;
  for (const event of updateTurkey(g.turkey, dt, { jumpPressed: wasPressed('jump'), jumpHeld: isDown('jump'), duckHeld: isDown('duck') }, g.speed)) sound(event);
  g.scroll += g.speed * dt; g.distance = Math.min(GOAL_M, g.scroll / PX_PER_M);
  updateWorld(g.world, g.scroll, g.speed, dt);
  for (const e of contacts(g.world, g.turkey, g.scroll, g.clock)) {
    if (e.kind === 'corn') {
      g.corn++; g.bonus += 50; g.burst = 1.1; farmerGain(g.farmer, -.035); sound('corn'); floatText(g, 'CORN +50', e.x, e.y);
    } else if (e.kind === 'pie') {
      g.bonus += 100; g.slow = 1.7; sound('pie'); floatText(g, 'PIE +100 · HEAVY!', e.x, e.y, '#ffa773');
    } else if (g.turkey.invuln <= 0) {
      g.lives--; hurtTurkey(g.turkey); farmerGain(g.farmer, .18); g.stumble = .55; g.shake = .3; sound('hit'); floatText(g, 'FEATHERS!', TURKEY_X, g.turkey.y - 100, '#ff9b74');
    }
  }
  g.score = Math.floor(g.distance) + g.bonus;
  updateFloats(g, dt);
  const caught = updateFarmer(g.farmer, dt, mul);
  if (g.lives <= 0 || caught) finish('caught');
  else if (g.distance >= GOAL_M) finish('escaped');
  clearPresses();
}
function render() {
  ctx.save();
  if (g.state === 'title') drawTitle(ctx, g.clock);
  else if (g.state === 'caught' || g.state === 'escaped') drawEnd(ctx, g, g.clock);
  else {
    if (g.shake > 0) ctx.translate(Math.sin(g.clock * 97) * g.shake * 12, Math.cos(g.clock * 79) * g.shake * 8);
    drawBackdrop(ctx, g.scroll, g.clock); drawGround(ctx, g.scroll); drawMud(ctx, g.world, g.scroll, g.clock);
    drawThings(ctx, g.world, g.scroll, g.clock);
    drawFarmer(ctx, farmerScreenX(g.farmer), GROUND_Y, { phase: g.farmer.phase, mood: 'chase', clock: g.clock });
    drawTurkey(ctx, TURKEY_X, g.turkey.y, turkeyPose(g.turkey, g.clock));
    drawHud(ctx, g, isMuted()); if (g.state === 'paused') drawPause(ctx);
  }
  ctx.restore();
}
const FIXED = 1 / 120;
let previous, accumulator = 0;
function frame(now) {
  const dt = previous === undefined ? 0 : clamp((now - previous) / 1000, 0, .1); previous = now;
  accumulator += dt;
  while (accumulator >= FIXED) { step(FIXED); accumulator -= FIXED; }
  if (g.state === 'title' && !frozen) g.clock += dt;
  render(); requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
