// turkey.js — Giblet, the player. Owns player state only: position, physics,
// lives, hiding, pickups. No drawing here (art.js draws) and no DOM.
import { GROUND_Y, JUMP, LIVES_START, PX_PER_M, SCORE_VALUES, TURKEY } from './config.js';
import { addScoreClamped, clamp } from './utils.js';

export function createTurkey() {
  return {
    x: 0, // world x in px; distance in metres is x / PX_PER_M
    y: GROUND_Y,
    vy: 0,
    grounded: true,
    width: TURKEY.width,
    height: TURKEY.height,
    lives: LIVES_START,
    hidden: false,
    invulnerableUntil: 0,
    slowedUntil: 0,
    jumpBufferUntil: 0,
    coyoteUntil: 0,
    prevJumpHeld: false, // edge detector for the variable-height jump cut
    squash: 1, // 1 = normal; <1 squashed on land, >1 stretched on takeoff
    score: 0,
    corn: 0,
    featherUsed: false,
    distanceM: 0,
  };
}

export function distanceOf(turkey) {
  return Math.max(0, turkey.x / PX_PER_M);
}

// One physics step. `input` is { left, right, jump, hide, inHideSpot, speed, now }.
// `now` may also arrive as the 4th argument. dt is clamped so a tab-switch
// spike can never teleport the turkey.
export function updateTurkey(turkey, dt, input, nowArg) {
  const now = nowArg !== undefined ? nowArg : (input.now || 0);
  const step = clamp(dt, 0, 0.05);
  if (!Number.isFinite(step) || step === 0) return turkey;

  // Hiding: only inside a hide spot, and only while the key is held.
  if (input.hide && input.inHideSpot) {
    turkey.hidden = true;
    turkey.vy = 0;
    turkey.y = GROUND_Y;
    turkey.grounded = true;
    turkey.distanceM = distanceOf(turkey);
    return turkey;
  }
  turkey.hidden = false;

  // Horizontal: auto-run at the stage speed; arrows ease off or push a little.
  const baseSpeed = input.speed || 260;
  let factor = 1;
  if (input.left) factor = 0.55;
  if (input.right) factor = 1.12;
  turkey.x = Math.max(0, turkey.x + baseSpeed * factor * step);

  // Jump buffering: a press is remembered for 120 ms so a slightly-early
  // press still jumps the moment the turkey lands.
  if (input.jump) turkey.jumpBufferUntil = now + JUMP.bufferMs;
  if (turkey.grounded) turkey.coyoteUntil = now + JUMP.coyoteMs;
  const canJump = turkey.grounded || now <= turkey.coyoteUntil;
  if (canJump && now <= turkey.jumpBufferUntil) {
    turkey.vy = JUMP.velocity;
    turkey.grounded = false;
    turkey.jumpBufferUntil = 0;
    turkey.coyoteUntil = 0;
    turkey.squash = 1.18; // stretch on takeoff
  }

  // Gravity and landing. Releasing jump early cuts the rise short — but
  // only once, on the release edge (a per-frame cut would kill every tap).
  turkey.vy += JUMP.gravity * step;
  if (turkey.prevJumpHeld === true && input.jumpHeld === false && turkey.vy < JUMP.cutVelocity) {
    turkey.vy = JUMP.cutVelocity;
  }
  if (input.jumpHeld === true) turkey.prevJumpHeld = true;
  else if (input.jumpHeld === false) turkey.prevJumpHeld = false;
  turkey.y += turkey.vy * step;
  if (turkey.y >= GROUND_Y) {
    if (!turkey.grounded && turkey.vy > 300) turkey.squash = 0.82; // squash on a hard landing
    turkey.y = GROUND_Y;
    turkey.vy = 0;
    turkey.grounded = true;
  }
  // Squash relaxes back to normal over a few frames.
  turkey.squash += (1 - turkey.squash) * Math.min(1, step * 10);
  turkey.distanceM = distanceOf(turkey);
  return turkey;
}

// A hazard hit: lose one life, gain 1.2 s of blinking invulnerability.
// Returns false when the hit is ignored (still invulnerable).
export function takeTurkeyHit(turkey, now) {
  if (now < turkey.invulnerableUntil) return false;
  turkey.lives = Math.max(0, turkey.lives - 1);
  turkey.invulnerableUntil = now + 1200;
  turkey.slowedUntil = now + 800;
  return true;
}

export function isTurkeyInvulnerable(turkey, now) {
  return now < turkey.invulnerableUntil;
}

export function isTurkeySlowed(turkey, now) {
  return now < turkey.slowedUntil;
}

export function collectCorn(turkey) {
  turkey.corn += 1;
  turkey.score = addScoreClamped(turkey.score, SCORE_VALUES.corn);
  return turkey.score;
}

// The golden feather: +50 score, +1 life up to the max of 3, once per run.
export function collectFeather(turkey) {
  if (turkey.featherUsed) return false;
  turkey.featherUsed = true;
  turkey.score = addScoreClamped(turkey.score, SCORE_VALUES.feather);
  if (turkey.lives < LIVES_START) turkey.lives += 1;
  return true;
}

export function addNearMissBonus(turkey) {
  turkey.score = addScoreClamped(turkey.score, SCORE_VALUES.nearMiss);
  return turkey.score;
}
