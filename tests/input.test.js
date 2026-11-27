import test from 'node:test';
import assert from 'node:assert/strict';
import {
  KEYMAP, createInputState, handleKeyDown, handleKeyUp, handleClick,
  isHeld, pointInRect, hitButton,
} from '../game/src/input.js';
import { createTurkey, updateTurkey } from '../game/src/turkey.js';
import { GROUND_Y } from '../game/src/config.js';

test('key map covers every control the game promises', () => {
  for (const code of ['ArrowLeft', 'KeyA', 'ArrowRight', 'KeyD', 'ArrowUp', 'KeyW',
    'Space', 'ArrowDown', 'KeyS', 'KeyP', 'Escape', 'KeyM', 'KeyR', 'Enter']) {
    assert.ok(KEYMAP[code], `${code} must be mapped`);
  }
  assert.equal(KEYMAP.Space, 'jump');
  assert.equal(KEYMAP.KeyP, 'pause');
  assert.equal(KEYMAP.KeyM, 'mute');
  assert.equal(KEYMAP.KeyR, 'restart');
  assert.equal(KEYMAP.Enter, 'confirm');
});

test('keydown marks the action held; keyup releases it', () => {
  const s = createInputState();
  handleKeyDown(s, 'ArrowLeft', 1000, false);
  assert.equal(isHeld(s, 'left'), true);
  handleKeyUp(s, 'ArrowLeft');
  assert.equal(isHeld(s, 'left'), false);
});

test('a held repeat keydown does not re-queue a jump', () => {
  const s = createInputState();
  handleKeyDown(s, 'Space', 1000, false);
  const first = s.jumpQueuedAt;
  handleKeyDown(s, 'Space', 1100, true);
  assert.equal(s.jumpQueuedAt, first, 'auto-repeat must not re-queue');
});

test('an unmapped key is ignored and never throws', () => {
  const s = createInputState();
  assert.doesNotThrow(() => handleKeyDown(s, 'F13', 1000, false));
  assert.equal(handleKeyDown(s, 'F13', 1000, false), null);
});

test('jump buffering: a press just before the edge still jumps on landing', () => {
  const t = createTurkey();
  t.grounded = false;
  t.y = GROUND_Y - 5;
  t.vy = 50;
  // Press jump 100ms before landing (inside the 120ms buffer window).
  const input = { left: false, right: false, jump: true, hide: false, now: 1000 };
  t.jumpBufferUntil = 1000 + 120;
  // Simulate landing first, then the buffered jump fires.
  t.grounded = true;
  t.coyoteUntil = 1000 + 120;
  updateTurkey(t, 0.016, input, 1050);
  assert.ok(t.vy < 0, 'buffered jump must fire after landing');
});

test('coyote time: a press just after running off an edge still jumps', () => {
  const t = createTurkey();
  t.grounded = false;
  t.coyoteUntil = 1120; // left the ground at 1000ms, coyote until 1120
  const input = { left: false, right: false, jump: true, hide: false, now: 1110 };
  t.jumpBufferUntil = 1110 + 120;
  updateTurkey(t, 0.016, input, 1110);
  assert.ok(t.vy < 0, 'coyote jump must fire');
});

test('a jump press long after the edge does nothing', () => {
  const t = createTurkey();
  t.grounded = false;
  t.y = 500; // airborne, well above the ground, so no landing resets vy
  t.coyoteUntil = 1000;
  t.vy = 100;
  const input = { left: false, right: false, jump: true, hide: false, now: 2000 };
  t.jumpBufferUntil = 2000 + 120;
  updateTurkey(t, 0.016, input, 2000);
  assert.ok(t.vy > 0, 'no jump outside the coyote window');
});

test('hide only works inside a hide spot', () => {
  const t = createTurkey();
  const input = { left: false, right: false, jump: false, hide: true, now: 1000 };
  updateTurkey(t, 0.016, { ...input, inHideSpot: false }, 1000);
  assert.equal(t.hidden, false, 'no hide outside a hide spot');
  updateTurkey(t, 0.016, { ...input, inHideSpot: true }, 1016);
  assert.equal(t.hidden, true, 'hide works inside a hide spot');
});

test('holding hide while hidden freezes forward motion', () => {
  const t = createTurkey();
  t.x = 1000;
  t.hidden = true;
  const input = { left: false, right: false, jump: false, hide: true, now: 1000, inHideSpot: true };
  updateTurkey(t, 0.5, input, 1000);
  assert.equal(t.x, 1000, 'hidden turkey must not advance');
});

test('canvas click queues a jump', () => {
  const s = createInputState();
  handleClick(s, 640, 360, 2000);
  assert.equal(s.jumpQueuedAt, 2000);
  assert.equal(s.clicked, true);
});

test('pointInRect and hitButton find the right button', () => {
  const buttons = [
    { id: 'start', x: 100, y: 100, w: 200, h: 60 },
    { id: 'howto', x: 100, y: 180, w: 200, h: 60 },
  ];
  assert.equal(pointInRect(150, 130, buttons[0]), true);
  assert.equal(pointInRect(50, 50, buttons[0]), false);
  assert.equal(hitButton(buttons, 150, 210), 'howto');
  assert.equal(hitButton(buttons, 500, 500), null);
});

test('double keydown of Enter is idempotent (no double start)', () => {
  const s = createInputState();
  const a = handleKeyDown(s, 'Enter', 1000, false);
  const b = handleKeyDown(s, 'Enter', 1000, false);
  assert.equal(a, 'confirm');
  assert.equal(b, 'confirm');
  assert.equal(isHeld(s, 'confirm'), true);
});
