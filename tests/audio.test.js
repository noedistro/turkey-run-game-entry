import test from 'node:test';
import assert from 'node:assert/strict';
import { createAudio, musicTempoFor } from '../game/src/audio.js';

test('with no AudioContext every play call is a safe no-op', () => {
  const audio = createAudio();
  assert.equal(audio.available, false, 'Node has no AudioContext');
  assert.doesNotThrow(() => {
    audio.playJump();
    audio.playCorn();
    audio.playSpotted();
    audio.playHit();
    audio.playOven();
    audio.playKnife();
    audio.playEscape();
    audio.playCaught();
    audio.playClick();
    audio.playStageClear();
    audio.playNearMiss();
    audio.playLand();
  });
});

test('mute toggle flips state and silences', () => {
  const audio = createAudio();
  assert.equal(audio.muted, false);
  audio.setMuted(true);
  assert.equal(audio.muted, true);
  audio.setMuted(false);
  assert.equal(audio.muted, false);
  assert.doesNotThrow(() => audio.setMuted(true));
  audio.playJump(); // muted + unavailable: still no throw
});

test('music tempo follows farmer state: chase is faster than patrol', () => {
  assert.ok(musicTempoFor('CHASE') > musicTempoFor('PATROL'));
  assert.ok(musicTempoFor('CORNER') >= musicTempoFor('CHASE'));
  assert.ok(musicTempoFor('SEARCH') <= musicTempoFor('PATROL'));
  assert.ok(Number.isFinite(musicTempoFor('PATROL')));
});

test('music tempo for an unknown state falls back to patrol tempo', () => {
  assert.equal(musicTempoFor('BOGUS'), musicTempoFor('PATROL'));
  assert.equal(musicTempoFor(undefined), musicTempoFor('PATROL'));
});

test('setMuted before any context exists never throws', () => {
  const audio = createAudio();
  assert.doesNotThrow(() => audio.setMuted(true));
  assert.doesNotThrow(() => audio.setMuted(false));
  assert.doesNotThrow(() => audio.resume());
});
