// Fixed simulation states, not separate mockup drawings. Shot mode freezes time.
import { GROUND_Y, PX_PER_M } from './constants.js';
import { makeThing } from './obstacles.js';
export function stageShot(g, name) {
  if (!['start', 'play', 'end', 'escaped'].includes(name)) return false;
  g.clock = 2.4;
  if (name === 'start') { g.state = 'title'; return true; }
  g.distance = name === 'escaped' ? 1200 : 430;
  g.scroll = g.distance * PX_PER_M;
  g.corn = name === 'escaped' ? 46 : 17;
  g.score = name === 'escaped' ? 6020 : 1280;
  g.elapsed = name === 'escaped' ? 102 : 43;
  g.state = name === 'play' ? 'playing' : name === 'escaped' ? 'escaped' : 'caught';
  g.lives = name === 'end' ? 0 : name === 'play' ? 2 : 3;
  g.farmer.meter = g.farmer.shown = .65; g.farmer.phase = 1.2;
  g.turkey.phase = 1.05;
  const at = x => g.scroll + x;
  g.world.things = [makeThing('oven', at(445)), makeThing('swoop', at(825), { phase: .8 }), makeThing('bale', at(30)), ...[0, 1, 2, 3].map(i => makeThing('corn', at(565 + i * 52), { y: GROUND_Y - 110 - Math.sin(i / 3 * Math.PI) * 50 }))];
  g.world.mud = [{ x: at(760), w: 150 }];
  if (name === 'play') g.floats.push({ text: 'CORN +50', x: 300, y: 295, color: '#ffc94a', life: 1 });
  return true;
}
