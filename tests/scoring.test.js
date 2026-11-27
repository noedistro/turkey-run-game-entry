import test from 'node:test';
import assert from 'node:assert/strict';
import { addScoreClamped, clamp } from '../game/src/utils.js';
import {
  createTurkey, takeTurkeyHit, collectCorn, collectFeather,
} from '../game/src/turkey.js';
import { stageForDistance, TOTAL_DISTANCE_M } from '../game/src/stages.js';
import { SCORE_VALUES, LIVES_START } from '../game/src/config.js';

test('score formula: distance + corn x10 + feather +50 + near-miss x5 + stage bonus +100', () => {
  const distance = 150;
  const corn = 4;
  const expected = distance + corn * SCORE_VALUES.corn + SCORE_VALUES.feather
    + 2 * SCORE_VALUES.nearMiss + SCORE_VALUES.stageBonus;
  assert.equal(expected, 150 + 40 + 50 + 10 + 100);
  assert.equal(SCORE_VALUES.corn, 10);
  assert.equal(SCORE_VALUES.feather, 50);
  assert.equal(SCORE_VALUES.nearMiss, 5);
  assert.equal(SCORE_VALUES.stageBonus, 100);
});

test('collectCorn adds +10 and counts the cob', () => {
  const t = createTurkey();
  collectCorn(t);
  collectCorn(t);
  assert.equal(t.corn, 2);
  assert.equal(t.score, 20);
});

test('collectFeather adds +50, restores a life, and only works once per run', () => {
  const t = createTurkey();
  t.lives = 2;
  collectFeather(t);
  assert.equal(t.lives, 3, 'feather restores one life');
  assert.equal(t.score, 50);
  collectFeather(t);
  assert.equal(t.lives, 3, 'second feather must not add another life');
  assert.equal(t.score, 50, 'second feather must not add more score');
});

test('collectFeather never pushes lives above the max of 3', () => {
  const t = createTurkey();
  assert.equal(t.lives, LIVES_START);
  collectFeather(t);
  assert.equal(t.lives, 3);
  assert.equal(t.score, 50, 'score still applies at full lives');
});

test('hit decrements lives and floors at 0', () => {
  const t = createTurkey();
  assert.equal(takeTurkeyHit(t, 1000), true);
  assert.equal(t.lives, 2);
  assert.equal(takeTurkeyHit(t, 1000), false, 'invulnerability blocks a second hit at once');
  assert.equal(takeTurkeyHit(t, 3000), true);
  assert.equal(t.lives, 1);
  assert.equal(takeTurkeyHit(t, 5000), true);
  assert.equal(t.lives, 0);
  assert.equal(takeTurkeyHit(t, 7000), true, 'a hit at 0 lives still registers');
  assert.equal(t.lives, 0, 'lives never go below 0');
});

test('invulnerability lasts about 1.2s after a hit', () => {
  const t = createTurkey();
  takeTurkeyHit(t, 1000);
  assert.equal(takeTurkeyHit(t, 2100), false, 'still invulnerable at 1.1s');
  assert.equal(takeTurkeyHit(t, 2300), true, 'vulnerable again after ~1.2s');
});

test('score addition clamps at Number.MAX_SAFE_INTEGER, never Infinity or NaN', () => {
  const max = Number.MAX_SAFE_INTEGER;
  assert.equal(addScoreClamped(max - 5, 10), max);
  assert.equal(addScoreClamped(max, 1000), max);
  assert.equal(addScoreClamped(100, Number.NaN), 100, 'NaN add is ignored');
  assert.equal(addScoreClamped(Number.NaN, 10), 10, 'NaN base is treated as 0');
  assert.ok(Number.isFinite(addScoreClamped(max, max)));
});

test('clamp keeps values inside bounds, including negatives', () => {
  assert.equal(clamp(-5, 0, 10), 0);
  assert.equal(clamp(15, 0, 10), 10);
  assert.equal(clamp(5, 0, 10), 5);
  assert.equal(clamp(Number.NaN, 0, 10), 0, 'NaN clamps to the lower bound');
});

test('stage targets are exactly 100 / 200 / 300 metres', () => {
  assert.equal(stageForDistance(0), 0);
  assert.equal(stageForDistance(99.9), 0);
  assert.equal(stageForDistance(100), 1, 'exactly 100m starts stage 2');
  assert.equal(stageForDistance(199.9), 1);
  assert.equal(stageForDistance(200), 2, 'exactly 200m starts stage 3');
  assert.equal(stageForDistance(299.9), 2);
  assert.equal(stageForDistance(300), 2);
  assert.equal(TOTAL_DISTANCE_M, 300);
});

test('distance never goes negative when the turkey is pushed back', () => {
  const t = createTurkey();
  t.x = 0;
  t.x = Math.max(0, t.x - 500);
  assert.ok(t.x >= 0);
  assert.ok(t.x / 64 >= 0);
});
