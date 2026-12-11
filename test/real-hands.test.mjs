// Landmarks recorded from MediaPipe Hand Landmarker on real hand photos
// and on an illustration of two L-shaped hands.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { metrics } from '../js/gestures.js';
import { CONFIG } from '../js/config.js';

const data = JSON.parse(fs.readFileSync(new URL('./fixtures/landmarks.json', import.meta.url), 'utf8'));

function verdicts(src) {
  const r = data[src];
  assert.ok(r.hands > 0, `the model found a hand in ${src}`);
  return r.landmarks.map((lm) => metrics(lm, CONFIG.gestures));
}

// Two hands in the L shape: both pass the L rule and not the palm rule.
const frame = verdicts('fixtures/two-hands-l.jpg');
assert.equal(frame.length, 2, 'two hands found');
for (const m of frame) {
  assert.equal(m.l, true, 'L shape passes');
  assert.equal(m.palm, false, 'L shape is not a palm');
}

// An open palm: palm rule passes.
const palm = verdicts('fixtures/palm1.jpg')[0];
assert.equal(palm.palm, true, 'open palm passes');
assert.equal(palm.l, false, 'open palm is not an L');

console.log('real-hand regression passed');
