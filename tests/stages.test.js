import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildStageLayout, buildRunLayouts, stageForDistance, validateLayout,
  kitchenWindowReached, HAZARDS_PER_STAGE, HIDES_PER_STAGE,
} from '../game/src/stages.js';

test('hazard counts per run are exactly 6 + 7 + 9 = 22', () => {
  assert.deepEqual(HAZARDS_PER_STAGE, [6, 7, 9]);
  for (const seed of [1, 7, 42, 123, 2026]) {
    const layouts = buildRunLayouts(seed);
    assert.equal(layouts.length, 3);
    assert.equal(layouts[0].hazards.length, 6, `seed ${seed} stage 1`);
    assert.equal(layouts[1].hazards.length, 7, `seed ${seed} stage 2`);
    assert.equal(layouts[2].hazards.length, 9, `seed ${seed} stage 3`);
    const total = layouts.reduce((n, l) => n + l.hazards.length, 0);
    assert.equal(total, 22, `seed ${seed} total hazards must be 22, got ${total}`);
  }
});

test('hide spots are exactly 4 per stage = 12 per run', () => {
  assert.equal(HIDES_PER_STAGE, 4);
  for (const seed of [1, 42, 999]) {
    const layouts = buildRunLayouts(seed);
    const total = layouts.reduce((n, l) => n + l.hides.length, 0);
    assert.equal(total, 12, `seed ${seed} total hides must be 12, got ${total}`);
  }
});

test('same seed gives the same layout every time (deterministic screenshots)', () => {
  const a = buildStageLayout(42, 1);
  const b = buildStageLayout(42, 1);
  assert.deepEqual(a, b);
  const c = buildStageLayout(43, 1);
  assert.notDeepEqual(a, c, 'different seeds must differ');
});

test('a hide spot appears at least once per 25 metres in every stage', () => {
  for (const seed of [1, 2, 3, 42, 777]) {
    for (let s = 0; s < 3; s++) {
      const layout = buildStageLayout(seed, s);
      const xs = layout.hides.map((h) => h.xM).sort((x, y) => x - y);
      let prev = 0;
      for (const x of xs) {
        assert.ok(x - prev <= 25 + 0.001, `seed ${seed} stage ${s}: hide gap ${x - prev}m`);
        prev = x;
      }
      assert.ok(100 - prev <= 25 + 0.001, 'last hide must be within 25m of the stage end');
    }
  }
});

test('fairness rules hold for 200 random seeds', () => {
  for (let seed = 1; seed <= 200; seed++) {
    const layouts = buildRunLayouts(seed);
    for (const layout of layouts) {
      const result = validateLayout(layout);
      assert.equal(result.ok, true, `seed ${seed} stage ${layout.stageIndex}: ${result.reasons.join('; ')}`);
    }
  }
});

test('oven and knife appear in Stage 3 only, never overlapping one jump window', () => {
  for (const seed of [1, 5, 42, 100, 2026]) {
    const layouts = buildRunLayouts(seed);
    const s1Types = layouts[0].hazards.map((h) => h.type);
    const s2Types = layouts[1].hazards.map((h) => h.type);
    assert.ok(!s1Types.includes('oven') && !s1Types.includes('knife'), 'stage 1 must not have oven/knife');
    assert.ok(!s2Types.includes('oven') && !s2Types.includes('knife'), 'stage 2 must not have oven/knife');
    const s3 = layouts[2].hazards;
    assert.ok(s3.some((h) => h.type === 'oven'), `seed ${seed}: stage 3 must have the oven`);
    assert.ok(s3.some((h) => h.type === 'knife'), `seed ${seed}: stage 3 must have the knife`);
    const oven = s3.find((h) => h.type === 'oven');
    const knife = s3.find((h) => h.type === 'knife');
    assert.ok(Math.abs(oven.xM - knife.xM) >= 5, 'oven and knife must not share a jump window');
  }
});

test('hazards stay inside their stage and never overlap each other', () => {
  for (const seed of [3, 42, 500]) {
    for (let s = 0; s < 3; s++) {
      const layout = buildStageLayout(seed, s);
      const xs = layout.hazards.map((h) => h.xM).sort((x, y) => x - y);
      assert.ok(xs[0] >= 2, 'first hazard must leave room to start running');
      assert.ok(xs[xs.length - 1] <= 98, 'last hazard must leave room before the stage end');
      for (let i = 1; i < xs.length; i++) {
        assert.ok(xs[i] - xs[i - 1] >= 3, `hazards too close: ${xs[i] - xs[i - 1]}m apart`);
      }
    }
  }
});

test('stageForDistance maps metres to stages at 100m boundaries', () => {
  assert.equal(stageForDistance(0), 0);
  assert.equal(stageForDistance(99), 0);
  assert.equal(stageForDistance(100), 1);
  assert.equal(stageForDistance(199), 1);
  assert.equal(stageForDistance(200), 2);
  assert.equal(stageForDistance(300), 2);
});

test('kitchen window win triggers at exactly 300 metres', () => {
  assert.equal(kitchenWindowReached(299.9), false);
  assert.equal(kitchenWindowReached(300), true);
  assert.equal(kitchenWindowReached(350), true);
});

test('a golden feather spawns at most once per run', () => {
  for (const seed of [1, 42, 777, 2026]) {
    const layouts = buildRunLayouts(seed);
    const feathers = layouts.flatMap((l) => l.feather ? [l.feather] : []);
    assert.ok(feathers.length <= 1, `seed ${seed}: ${feathers.length} feathers`);
  }
});

test('non-numeric seed falls back to a default instead of throwing', () => {
  assert.doesNotThrow(() => buildStageLayout('not-a-number', 0));
  assert.doesNotThrow(() => buildStageLayout(undefined, 0));
  assert.doesNotThrow(() => buildStageLayout(Number.NaN, 0));
});
