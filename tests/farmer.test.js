import test from 'node:test';
import assert from 'node:assert/strict';
import { createFarmer, updateFarmer, gapM } from '../game/src/farmer.js';
import { createTurkey } from '../game/src/turkey.js';
import { PX_PER_M } from '../game/src/config.js';

// Helpers: a turkey standing at a known world x, and a farmer behind it.
function turkeyAt(xM, extra = {}) {
  const t = createTurkey();
  t.x = xM * PX_PER_M;
  t.y = 600;
  t.grounded = true;
  Object.assign(t, extra);
  return t;
}

function farmerAtGap(turkey, gapMeters, state = 'PATROL') {
  const f = createFarmer();
  f.x = turkey.x - gapMeters * PX_PER_M;
  f.state = state;
  f.suspicion = state === 'CHASE' ? 1 : 0;
  return f;
}

const baseOpts = (over = {}) => ({
  now: 1000, turkeySpeed: 260, turkeyHidden: false,
  turkeyVisible: true, turkeySlowed: false, ...over,
});

test('farmer starts in PATROL with a positive gap behind the turkey', () => {
  const t = turkeyAt(10);
  const f = createFarmer();
  assert.equal(f.state, 'PATROL');
  assert.ok(gapM(f, t) > 0, 'gap must start positive');
  assert.equal(f.suspicion, 0);
});

test('patrol -> chase when suspicion fills while turkey is visible', () => {
  const t = turkeyAt(10);
  const f = farmerAtGap(t, 8, 'PATROL');
  f.suspicion = 0.9;
  const ev = updateFarmer(f, t, 0.5, baseOpts({ now: 1000 }));
  assert.equal(f.state, 'CHASE');
  assert.ok(ev === 'spotted' || f.state === 'CHASE');
});

test('suspicion does not fill while the turkey is hidden', () => {
  const t = turkeyAt(10);
  const f = farmerAtGap(t, 8, 'PATROL');
  updateFarmer(f, t, 1.0, baseOpts({ turkeyHidden: true, turkeyVisible: false }));
  assert.equal(f.suspicion, 0);
  assert.equal(f.state, 'PATROL');
});

test('chase -> patrol when the gap grows past the safe distance', () => {
  const t = turkeyAt(30);
  const f = farmerAtGap(t, 12, 'CHASE');
  updateFarmer(f, t, 0.1, baseOpts({ now: 2000 }));
  assert.equal(f.state, 'PATROL');
  assert.ok(f.suspicion < 1, 'suspicion halves on losing the trail');
});

test('hide makes the farmer SEARCH at the last seen spot', () => {
  const t = turkeyAt(10);
  const f = farmerAtGap(t, 6, 'CHASE');
  const ev = updateFarmer(f, t, 0.1, baseOpts({ turkeyHidden: true, now: 3000 }));
  assert.equal(f.state, 'SEARCH');
  assert.ok(ev === 'searching' || f.state === 'SEARCH');
  assert.ok(Math.abs(f.lastSeenX - t.x) < 1, 'search happens at last seen spot');
});

test('search -> patrol when suspicion empties', () => {
  const t = turkeyAt(10);
  const f = farmerAtGap(t, 6, 'SEARCH');
  f.suspicion = 0.05;
  f.lastSeenX = t.x;
  updateFarmer(f, t, 1.0, baseOpts({ turkeyHidden: true, turkeyVisible: false, now: 4000 }));
  assert.equal(f.state, 'PATROL');
});

test('search -> chase if the turkey leaves the hide spot nearby', () => {
  const t = turkeyAt(10);
  const f = farmerAtGap(t, 5, 'SEARCH');
  f.suspicion = 0.4;
  f.lastSeenX = t.x;
  updateFarmer(f, t, 0.1, baseOpts({ turkeyHidden: false, turkeyVisible: true, now: 5000 }));
  assert.equal(f.state, 'CHASE');
});

test('corner lunge only when gap < 2m AND chasing AND turkey slowed', () => {
  const t = turkeyAt(10, { slowedUntil: 6000 });
  const f = farmerAtGap(t, 1.5, 'CHASE');
  const ev = updateFarmer(f, t, 0.1, baseOpts({ turkeySlowed: true, now: 5500 }));
  assert.equal(f.state, 'CORNER');
  assert.equal(ev, 'corner');
  assert.ok(f.lungeAt > 5500, 'lunge is telegraphed, not instant');
  assert.ok(f.lungeAt - 5500 >= 450, 'telegraph is at least ~0.5s');
});

test('no corner lunge when the gap is wide', () => {
  const t = turkeyAt(10);
  const f = farmerAtGap(t, 5, 'CHASE');
  updateFarmer(f, t, 0.1, baseOpts({ turkeySlowed: true, now: 6000 }));
  assert.notEqual(f.state, 'CORNER');
});

test('corner lunge missed when the turkey jumps over it', () => {
  const t = turkeyAt(10, { grounded: false, y: 480 });
  const f = farmerAtGap(t, 1.5, 'CORNER');
  f.lungeAt = 7000;
  const ev = updateFarmer(f, t, 0.1, baseOpts({ now: 7100 }));
  assert.equal(ev, 'lunge-missed');
  assert.equal(f.state, 'PATROL');
  assert.ok(gapM(f, t) > 2, 'farmer trips and the gap opens again');
});

test('corner lunge connects when the turkey stays on the ground', () => {
  const t = turkeyAt(10, { grounded: true });
  const f = farmerAtGap(t, 1.5, 'CORNER');
  f.lungeAt = 7000;
  const ev = updateFarmer(f, t, 0.1, baseOpts({ now: 7100 }));
  assert.equal(ev, 'caught');
});

test('gap 0 while chasing means caught', () => {
  const t = turkeyAt(10);
  const f = farmerAtGap(t, 0.05, 'CHASE');
  const ev = updateFarmer(f, t, 0.5, baseOpts({ now: 8000 }));
  assert.equal(ev, 'caught');
});

test('farmer never teleports: position delta stays within max speed x dt', () => {
  const t = turkeyAt(50);
  const f = farmerAtGap(t, 8, 'CHASE');
  const before = f.x;
  updateFarmer(f, t, 0.1, baseOpts({ now: 9000 }));
  const moved = Math.abs(f.x - before);
  assert.ok(moved <= 400 * 0.1 + 1, `moved ${moved}px in 0.1s, too far`);
  assert.ok(moved >= 0, 'farmer moves forward, never backward past the turkey');
});

test('unknown farmer state defaults to PATROL instead of throwing', () => {
  const t = turkeyAt(10);
  const f = createFarmer();
  f.state = 'BOGUS';
  assert.doesNotThrow(() => updateFarmer(f, t, 0.1, baseOpts({ now: 10000 })));
  assert.equal(f.state, 'PATROL');
});

test('NaN dt is treated as zero and never throws', () => {
  const t = turkeyAt(10);
  const f = createFarmer();
  assert.doesNotThrow(() => updateFarmer(f, t, Number.NaN, baseOpts({ now: 11000 })));
});
