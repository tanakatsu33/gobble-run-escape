// Shared dimensions, the harvest palette, the seeded RNG and small math helpers.
// Every module imports from here; this file imports nothing, so there are no cycles.

export const VIEW_W = 960;
export const VIEW_H = 540;
export const GROUND_Y = 430;
export const PX_PER_M = 40;
export const GOAL_M = 1200;
export const TURKEY_X = 300;
export const START_LIVES = 3;

export const PALETTE = {
  ink: '#3a1d17',
  cream: '#fff4dc',
  gold: '#ffc94a',
  orange: '#f08a3c',
  red: '#c8412f',
  maroon: '#7c2f3a',
  brown: '#7a4526',
  dirt: '#8a5531',
  grass: '#a7a23b',
  grassDark: '#7f7f2c',
};

export const FONT = '"Arial Black", "Trebuchet MS", Verdana, sans-serif';

/** Small fast seeded PRNG (mulberry32). Returns floats in [0, 1). */
export function makeRng(seed) {
  let s = seed >>> 0;
  const next = () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  next.range = (a, b) => a + (b - a) * next();
  return next;
}

/** Stateless integer hash to [0, 1): scenery uses it so drawing never needs randomness. */
export function hash01(n) {
  let h = (n | 0) ^ 0x9e3779b9;
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;

/** Axis-aligned box overlap; boxes are {x, y, w, h}. */
export function overlaps(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}
