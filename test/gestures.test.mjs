import assert from 'node:assert/strict';
import { isOpenPalm, isLShape, panelQuad, GestureEngine } from '../js/gestures.js';
import { CONFIG } from '../js/config.js';

const P = (x, y) => ({ x, y, z: 0 });
const hand = (pts) => Array.from({ length: 21 }, (_, i) => pts[i] ?? P(0.5, 0.9));

// Open right palm, fingers up and spread.
const openPalm = hand({
  0: P(0.5, 0.88),
  1: P(0.45, 0.85),
  2: P(0.41, 0.81),
  3: P(0.37, 0.77),
  4: P(0.33, 0.73),
  5: P(0.44, 0.72),
  6: P(0.41, 0.64),
  8: P(0.38, 0.56),
  9: P(0.49, 0.71),
  10: P(0.49, 0.62),
  12: P(0.49, 0.53),
  13: P(0.54, 0.72),
  14: P(0.56, 0.64),
  16: P(0.58, 0.57),
  17: P(0.59, 0.74),
  18: P(0.62, 0.67),
  20: P(0.66, 0.61),
});

// L shape: index up, thumb out, other fingers curled.
const lShape = hand({
  0: P(0.5, 0.88),
  2: P(0.43, 0.82),
  3: P(0.36, 0.82),
  4: P(0.28, 0.82),
  5: P(0.5, 0.72),
  6: P(0.5, 0.62),
  8: P(0.5, 0.52),
  9: P(0.51, 0.73),
  10: P(0.54, 0.76),
  12: P(0.57, 0.8),
  13: P(0.55, 0.74),
  14: P(0.58, 0.77),
  16: P(0.61, 0.81),
  17: P(0.59, 0.75),
  18: P(0.62, 0.78),
  20: P(0.65, 0.81),
});

// Fist: nothing straight, nothing spread.
const fist = hand({
  0: P(0.5, 0.88),
  2: P(0.44, 0.83),
  3: P(0.47, 0.87),
  4: P(0.5, 0.9),
  5: P(0.44, 0.72),
  6: P(0.46, 0.76),
  8: P(0.49, 0.8),
  9: P(0.49, 0.71),
  10: P(0.5, 0.75),
  12: P(0.51, 0.79),
  13: P(0.54, 0.72),
  14: P(0.54, 0.76),
  16: P(0.55, 0.8),
  17: P(0.59, 0.74),
  18: P(0.59, 0.78),
  20: P(0.6, 0.81),
});

const g = CONFIG.gestures;

assert.equal(isOpenPalm(openPalm, g), true, 'open palm detected');
assert.equal(isOpenPalm(lShape, g), false, 'L shape is not an open palm');
assert.equal(isOpenPalm(fist, g), false, 'fist is not an open palm');

assert.equal(isLShape(lShape, g), true, 'L shape detected');
assert.equal(isLShape(openPalm, g), false, 'open palm is not an L');
assert.equal(isLShape(fist, g), false, 'fist is not an L');

// Two L hands make a panel; corners are TL, TR, BR, BL.
const left = { label: 'Left', landmarks: lShape.map((p) => P(p.x - 0.15, p.y)) };
const right = { label: 'Right', landmarks: lShape.map((p) => P(1 - p.x + 0.15, p.y)) };
const quad = panelQuad([left, right], g);
assert.ok(quad, 'panel quad exists');
assert.ok(quad[0].x < quad[1].x, 'top-left is left of top-right');
assert.ok(quad[3].x < quad[2].x, 'bottom-left is left of bottom-right');
assert.ok(quad[0].y < quad[3].y, 'top-left is above bottom-left');

assert.equal(panelQuad([left], g), null, 'one hand gives no panel');
const tiny = [
  { label: 'Left', landmarks: lShape.map((p) => P(0.5 + (p.x - 0.5) * 0.05, p.y)) },
  { label: 'Right', landmarks: lShape.map((p) => P(0.55 + (p.x - 0.5) * 0.05, p.y)) },
];
assert.equal(panelQuad(tiny, g), null, 'a tiny frame gives no panel');

// Debounce: nothing fires before the hold time, and it sticks.
const engine = new GestureEngine(g);
let now = 0;
assert.equal(engine.update([{ label: 'Right', landmarks: openPalm }], now).mode, 'none');
now += 100;
assert.equal(engine.update([{ label: 'Right', landmarks: openPalm }], now).mode, 'none');
now += 100;
const on = engine.update([{ label: 'Right', landmarks: openPalm }], now);
assert.equal(on.mode, 'palm', 'palm after the hold time');
assert.equal(on.palms.length, 1);
now += 100;
assert.equal(engine.update([], now).mode, 'palm', 'holds through a short dropout');
now += 200;
assert.equal(engine.update([], now).mode, 'none', 'ends after the loss time');

console.log('gesture tests passed');
