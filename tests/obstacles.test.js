import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createHazard, updateHazard, checkCollision, checkNearMiss,
  isHazardDangerousNow, HAZARD_TYPES,
} from '../game/src/obstacles.js';
import { createTurkey } from '../game/src/turkey.js';
import { PX_PER_M } from '../game/src/config.js';

function turkeyAt(xM, extra = {}) {
  const t = createTurkey();
  t.x = xM * PX_PER_M;
  t.y = 600;
  t.grounded = true;
  Object.assign(t, extra);
  return t;
}

test('collision: overlapping turkey and fence reports a hit', () => {
  const h = createHazard('fence', 10);
  const t = turkeyAt(10);
  assert.equal(checkCollision(t, h), true);
});

test('collision: turkey clearly past the hazard reports no hit', () => {
  const h = createHazard('fence', 10);
  const t = turkeyAt(12);
  assert.equal(checkCollision(t, h), false);
});

test('collision: turkey jumping cleanly over a fence reports no hit', () => {
  const h = createHazard('fence', 10);
  const t = turkeyAt(10, { grounded: false, y: 420 });
  assert.equal(checkCollision(t, h), false);
});

test('collision: boundary touch counts as overlap (AABB edge)', () => {
  const h = createHazard('fence', 10);
  const t = turkeyAt(10);
  t.x = h.xPx - t.width + 1;
  assert.equal(checkCollision(t, h), true);
  t.x = h.xPx - t.width - 1;
  assert.equal(checkCollision(t, h), false);
});

test('oven: closed door is safe to jump over, open door + touch is a hit', () => {
  const h = createHazard('oven', 20);
  // Force the door cycle: doorClosed state is explicit on the hazard.
  h.doorOpen = false;
  const t = turkeyAt(20);
  assert.equal(checkCollision(t, h), false, 'closed oven door must be safe');
  h.doorOpen = true;
  assert.equal(checkCollision(t, h), true, 'open oven door + touch must hit');
});

test('oven: door cycle actually opens and closes over time', () => {
  const h = createHazard('oven', 20);
  const seen = new Set();
  for (let now = 0; now < 5000; now += 100) {
    updateHazard(h, 0.1, now);
    seen.add(h.doorOpen);
  }
  assert.ok(seen.has(true) && seen.has(false), 'oven door must cycle open and closed');
});

test('knife: telegraph precedes damage by at least 300ms', () => {
  const h = createHazard('knife', 20);
  const t = turkeyAt(20);
  // At cycle start the knife is telegraphing (glint), not yet swinging.
  h.phase = 'telegraph';
  h.phaseUntil = 5000;
  assert.equal(isHazardDangerousNow(h, 4600), false, 'telegraph must not damage');
  assert.equal(checkCollision(t, h), false, 'touching during telegraph must not hit');
  h.phase = 'swing';
  h.phaseUntil = 5400;
  assert.equal(isHazardDangerousNow(h, 5000), true, 'swing must damage');
  assert.equal(checkCollision(t, h), true, 'touching during swing must hit');
});

test('knife: full cycle visits telegraph, swing, then up', () => {
  const h = createHazard('knife', 20);
  const phases = [];
  for (let now = 0; now < 6000; now += 50) {
    updateHazard(h, 0.05, now);
    if (phases[phases.length - 1] !== h.phase) phases.push(h.phase);
  }
  assert.ok(phases.includes('telegraph'), 'knife must telegraph');
  assert.ok(phases.includes('swing'), 'knife must swing');
  assert.ok(phases.includes('up'), 'knife must return up');
});

test('near-miss fires only within the margin and only once per hazard', () => {
  const h = createHazard('fence', 10);
  const t = turkeyAt(10, { grounded: false, y: 480 });
  // Turkey passes the fence while airborne just above it.
  t.x = h.xPx + h.width + 5;
  assert.equal(checkNearMiss(t, h), true);
  assert.equal(checkNearMiss(t, h), false, 'second call must not re-fire');
});

test('near-miss does not fire when the turkey walks past on the ground far below the top', () => {
  const h = createHazard('fence', 10);
  const t = turkeyAt(10, { grounded: true, y: 600 });
  t.x = h.xPx + h.width + 5;
  assert.equal(checkNearMiss(t, h), false);
});

test('mud puddle slows but never damages', () => {
  const h = createHazard('mud', 10);
  const t = turkeyAt(10);
  assert.equal(checkCollision(t, h), false);
  assert.equal(h.slow, true);
});

test('lantern swings: its danger window opens and closes over time', () => {
  const h = createHazard('lantern', 15);
  const dangerous = new Set();
  for (let now = 0; now < 4000; now += 100) {
    updateHazard(h, 0.1, now);
    dangerous.add(isHazardDangerousNow(h, now));
  }
  assert.ok(dangerous.has(true) && dangerous.has(false), 'lantern must have timed windows');
});

test('every hazard type in the table can be created and has positive size', () => {
  for (const type of Object.keys(HAZARD_TYPES)) {
    const h = createHazard(type, 5);
    assert.ok(h.width > 0 && h.height > 0, `${type} needs positive size`);
    assert.equal(h.type, type);
  }
});

test('unknown hazard type throws a clear error instead of silently breaking', () => {
  assert.throws(() => createHazard('laser-shark', 5), /unknown hazard/i);
});

test('hazard x position converts metres to pixels with the config factor', () => {
  const h = createHazard('fence', 10);
  assert.equal(h.xPx, 10 * PX_PER_M);
  assert.equal(h.xM, 10);
});
