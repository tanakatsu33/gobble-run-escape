// Standard-library regression checks. Records canvas calls, never creates images.
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createTurkey, updateTurkey, turkeyHitbox, hurtTurkey } from '../game/src/turkey.js';
import { createFarmer, updateFarmer, farmerGain } from '../game/src/farmer.js';
import { createWorld, updateWorld } from '../game/src/world.js';
import { makeThing, contacts } from '../game/src/obstacles.js';
import { GROUND_Y, overlaps } from '../game/src/constants.js';

if (process.argv[2] === '--scene') {
  const scene = process.argv[3];
  const listeners = new Map(), labels = [];
  let nextFrame, now = 0, depth = 0;
  const add = (name, fn) => { const a = listeners.get(name) ?? []; a.push(fn); listeners.set(name, a); };
  const gradient = { addColorStop() {} };
  const ctx = new Proxy({}, { get(target, key) {
    if (key in target) return target[key];
    if (key === 'createLinearGradient' || key === 'createRadialGradient') return () => gradient;
    return (...args) => {
      for (const n of args) if (typeof n === 'number') assert(Number.isFinite(n), `${String(key)} nonfinite`);
      if (key === 'save') depth++;
      if (key === 'restore') { depth--; assert(depth >= 0); }
      if (key === 'fillText') labels.push(args[0]);
    };
  } });
  const canvas = { getContext: () => ctx, addEventListener: add };
  globalThis.window = { devicePixelRatio: 1, addEventListener: add };
  globalThis.document = { querySelector: () => canvas };
  globalThis.location = { search: scene === 'live' ? '?seed=1' : `?shot=${scene}&seed=1` };
  globalThis.requestAnimationFrame = fn => { nextFrame = fn; };
  await import('../game/src/main.js');
  function frames(count) {
    for (let i = 0; i < count; i++) { labels.length = 0; nextFrame(now); now += 1000 / 60; assert.equal(depth, 0); }
  }
  function key(code) {
    const e = { code, repeat: false, preventDefault() {} };
    for (const fn of listeners.get('keydown') ?? []) fn(e);
    frames(2);
    for (const fn of listeners.get('keyup') ?? []) fn(e);
  }
  frames(3);
  if (scene !== 'live') {
    const expected = { start: 'GOBBLE', play: 'DISTANCE / SANCTUARY', end: 'GOBBLES!', escaped: 'LAST!' }[scene];
    assert(labels.includes(expected), `${scene} screen missing ${expected}`);
    const first = JSON.stringify(labels); frames(120); assert.equal(JSON.stringify(labels), first, 'Shot labels must stay frozen');
    if (scene === 'start') key('Enter'); else key('KeyR');
    assert(labels.includes('DISTANCE / SANCTUARY'), 'Shot can become a live run');
  } else {
    key('Enter'); assert(labels.includes('SCORE'));
    key('KeyP'); assert(labels.includes('TAKE A BREATHER'));
    key('KeyP'); assert(!labels.includes('TAKE A BREATHER'));
    key('Space'); frames(4); key('Space'); frames(4); key('KeyM'); assert(labels.includes('M · MUTED'));
    // Unattended runs must end, not stall or throw.
    frames(60 * 140); assert(labels.includes('GOBBLES!'), 'Idle turkey is caught');
    key('KeyR'); assert(labels.includes('SCORE'), 'Caught game restarts');
    for (const fn of listeners.get('blur') ?? []) fn();
    frames(2); assert(labels.includes('TAKE A BREATHER'), 'Focus loss pauses');
  }
  console.log(`Renderer and state-machine checks: ${scene}`);
} else {
  const dt = 1 / 120, idle = { jumpPressed: false, jumpHeld: false, duckHeld: false };
  const t = createTurkey();
  assert(updateTurkey(t, dt, { ...idle, jumpPressed: true, jumpHeld: true }, 420).includes('jump'));
  assert.equal(t.jumps, 1);
  assert(updateTurkey(t, dt, { ...idle, jumpPressed: true, jumpHeld: true }, 420).includes('djump'));
  assert.equal(t.jumps, 2);
  assert(!updateTurkey(t, dt, { ...idle, jumpPressed: true }, 420).includes('djump'));
  for (let i = 0; i < 300; i++) updateTurkey(t, dt, idle, 420);
  assert.equal(t.y, GROUND_Y); assert.equal(t.jumps, 0);
  t.onGround = false; t.y = GROUND_Y - 1; t.vy = 400; t.jumps = 2;
  updateTurkey(t, dt, { ...idle, duckHeld: true }, 420);
  assert(t.onGround && t.ducking, 'Landing must immediately duck');
  const swoop = makeThing('swoop', 280);
  assert.equal(contacts({ things: [swoop] }, t, 0, 0).length, 0, 'Ducking clears the knife');
  updateTurkey(t, dt, idle, 420);
  assert.equal(contacts({ things: [swoop] }, t, 0, 0)[0].kind, 'hit');
  const oven = makeThing('oven', 280);
  hurtTurkey(t); assert.equal(contacts({ things: [oven] }, t, 0, 0).length, 0);
  assert(oven.used, 'Invulnerable contacts are consumed');
  const corn = makeThing('corn', 300, { y: GROUND_Y - 40 });
  assert.equal(contacts({ things: [corn] }, t, 0, 0)[0].kind, 'corn');
  assert.equal(contacts({ things: [corn] }, t, 0, 0).length, 0, 'Pickup only once');
  assert(overlaps(turkeyHitbox(t), { x: 280, y: 380, w: 30, h: 40 }));
  // A third press just before landing buffers the next ground jump.
  t.invuln = 0; t.onGround = false; t.coyote = 0; t.y = GROUND_Y - 1; t.vy = 300; t.jumps = 2;
  updateTurkey(t, dt, { ...idle, jumpPressed: true }, 420);
  assert(t.onGround);
  assert(updateTurkey(t, dt, idle, 420).includes('jump'));
  const f = createFarmer(), before = f.meter;
  updateFarmer(f, 1, .6); assert(f.meter > before);
  const slowed = f.meter; updateFarmer(f, 1, 1.23); assert(f.meter < slowed);
  farmerGain(f, -100); assert.equal(f.meter, .06);
  farmerGain(f, 100); assert.equal(f.meter, 1); assert(updateFarmer(f, dt, 1));
  const a = createWorld(123), b = createWorld(123);
  for (let scroll = 0; scroll <= 48000; scroll += 200) {
    updateWorld(a, scroll, 500, dt); updateWorld(b, scroll, 500, dt);
    assert.equal(JSON.stringify(a.things), JSON.stringify(b.things));
    assert(a.things.length < 100, 'Spawner culls objects');
  }
  assert(a.goalPlaced && a.things.some(o => o.kind === 'goal'));
  let sourceBytes = 0;
  function inspect(dir) {
    for (const name of readdirSync(dir)) {
      const path = `${dir}/${name}`;
      if (statSync(path).isDirectory()) inspect(path);
      else {
        sourceBytes += statSync(path).size;
        const body = readFileSync(path, 'utf8');
        assert(!/https?:\/\/|\beval\s*\(|Math\.random\s*\(|\bfetch\s*\(/.test(body), `${path}: unexpected external or nondeterministic code`);
      }
    }
  }
  inspect(fileURLToPath(new URL('../game', import.meta.url)));
  assert(sourceBytes < 160 * 1024);
  console.log(`Physics, contacts, chase, seeded world and source checks passed (${sourceBytes} game bytes).`);
  for (const scene of ['start', 'play', 'end', 'escaped', 'live']) {
    const result = spawnSync(process.execPath, [fileURLToPath(import.meta.url), '--scene', scene], { encoding: 'utf8' });
    assert.equal(result.status, 0, result.stderr); process.stdout.write(result.stdout);
  }
  // Exercise real HTTP delivery, HEAD, methods and path boundaries.
  const server = spawn(process.execPath, ['serve.ts'], { cwd: fileURLToPath(new URL('..', import.meta.url)), env: { ...process.env, PORT: '18087' }, stdio: ['ignore', 'pipe', 'pipe'] });
  try {
    await new Promise((resolve, reject) => { server.stdout.once('data', resolve); server.once('error', reject); server.once('exit', code => reject(new Error(`Server exited ${code}`))); });
    for (const path of ['/', '/style.css', '/src/main.js', '/?shot=play&seed=1']) {
      const r = await fetch(`http://127.0.0.1:18087${path}`); assert.equal(r.status, 200); assert((await r.text()).length > 0);
    }
    assert.equal((await fetch('http://127.0.0.1:18087/src/main.js', { method: 'HEAD' })).headers.get('content-type'), 'text/javascript; charset=utf-8');
    assert.equal((await fetch('http://127.0.0.1:18087/', { method: 'POST' })).status, 405);
    assert.equal((await fetch('http://127.0.0.1:18087/missing')).status, 404);
    assert.equal((await fetch('http://127.0.0.1:18087/%2e%2e%2fREADME.md')).status, 403);
    console.log('Static server checks passed. No images created.');
  } finally { server.kill(); }
}
