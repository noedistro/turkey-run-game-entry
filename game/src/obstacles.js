// obstacles.js — hazards. Owns the hazard list only: creation, timed cycles
// (oven door, knife swing, lantern, cat, pot), collision and near-miss checks.
// All hazard timing is a pure function of the clock (nowMs), so a given
// moment always looks the same — deterministic for tests and screenshots.
import { GROUND_Y, PX_PER_M } from './config.js';

// Width/height in px. `slow` marks a hazard that costs speed, never a life.
export const HAZARD_TYPES = {
  fence: { width: 70, height: 90 },
  haybale: { width: 90, height: 80 },
  pumpkin: { width: 80, height: 50 },
  mud: { width: 120, height: 20, slow: true },
  feedsack: { width: 80, height: 120 },
  lantern: { width: 60, height: 90 },
  cat: { width: 90, height: 60 },
  oven: { width: 170, height: 150 },
  knife: { width: 40, height: 200 },
  rollingpin: { width: 90, height: 40 },
  pot: { width: 110, height: 90 },
};

export function createHazard(type, xM, opts = {}) {
  const spec = HAZARD_TYPES[type];
  if (!spec) throw new Error(`unknown hazard type: ${type}`);
  return {
    type,
    xM,
    xPx: xM * PX_PER_M,
    width: spec.width,
    height: spec.height,
    slow: !!spec.slow,
    passed: false,
    nearMissGiven: false,
    doorOpen: false, // oven
    phase: 'up', // knife: telegraph | swing | up; cat: sleep | telegraph | pounce
    phaseUntil: 0,
    swingAngle: 0, // lantern
    seedOffset: opts.seedOffset || 0,
  };
}

// Advance a hazard's timed cycle. Everything derives from `now` (ms) so the
// same moment always shows the same state.
export function updateHazard(hazard, dt, now) {
  const t = now + hazard.seedOffset;
  if (hazard.type === 'oven') {
    // 2.4 s cycle: door open (hot) for the first 1.2 s, closed for the rest.
    hazard.doorOpen = (t % 2400) < 1200;
  } else if (hazard.type === 'knife') {
    // 1.6 s cycle: 400 ms glint telegraph, 300 ms swing, then back up.
    const phase = t % 1600;
    if (phase < 400) {
      hazard.phase = 'telegraph';
      hazard.phaseUntil = now + (400 - phase);
    } else if (phase < 700) {
      hazard.phase = 'swing';
      hazard.phaseUntil = now + (700 - phase);
    } else {
      hazard.phase = 'up';
      hazard.phaseUntil = now + (1600 - phase);
    }
  } else if (hazard.type === 'lantern') {
    hazard.swingAngle = Math.sin(t / 500);
  } else if (hazard.type === 'cat') {
    const phase = t % 3000;
    if (phase < 1800) hazard.phase = 'sleep';
    else if (phase < 2100) hazard.phase = 'telegraph';
    else if (phase < 2600) hazard.phase = 'pounce';
    else hazard.phase = 'sleep';
  } else if (hazard.type === 'pot') {
    // 2.6 s cycle: steam bursts for the first 0.9 s, then calm.
    hazard.phase = (t % 2600) < 900 ? 'burst' : 'calm';
  }
  return hazard;
}

// Is this hazard able to hurt the turkey right now?
export function isHazardDangerousNow(hazard, now) {
  if (hazard.type === 'mud') return false;
  if (hazard.type === 'oven') return hazard.doorOpen;
  if (hazard.type === 'knife') return hazard.phase === 'swing';
  if (hazard.type === 'cat') return hazard.phase === 'pounce';
  if (hazard.type === 'lantern') return Math.abs(hazard.swingAngle) > 0.5;
  if (hazard.type === 'pot') return hazard.phase === 'burst'; // steam burst (set by updateHazard)
  return true; // fence, haybale, pumpkin, feedsack, rolling pin: always solid
}

// Axis-aligned box overlap. The turkey's y is its feet; the hazard sits on
// the same ground line, so both boxes are measured from GROUND_Y up.
export function checkCollision(turkey, hazard) {
  if (hazard.slow) return false;
  // Timed hazards only hurt inside their danger window.
  if (hazard.type === 'oven' && !hazard.doorOpen) return false;
  if (hazard.type === 'knife' && hazard.phase !== 'swing') return false;
  if (hazard.type === 'cat' && hazard.phase !== 'pounce') return false;
  if (hazard.type === 'lantern' && Math.abs(hazard.swingAngle) <= 0.5) return false;
  if (hazard.type === 'pot' && hazard.phase !== 'burst') return false;
  const tLeft = turkey.x;
  const tRight = turkey.x + turkey.width;
  const tTop = turkey.y - turkey.height;
  const tBottom = turkey.y;
  const hLeft = hazard.xPx;
  const hRight = hazard.xPx + hazard.width;
  const hTop = GROUND_Y - hazard.height;
  const hBottom = GROUND_Y;
  return tLeft < hRight && tRight > hLeft && tTop < hBottom && tBottom > hTop;
}

// A near miss: the turkey cleared a hazard while airborne just above it,
// without touching it. Fires once per hazard, only in the moment of passing.
export function checkNearMiss(turkey, hazard) {
  if (hazard.passed || hazard.nearMissGiven || hazard.slow) return false;
  const rightEdge = hazard.xPx + hazard.width;
  if (turkey.x <= rightEdge) return false;
  if (turkey.x - rightEdge > 120) return false; // only the moment of passing
  hazard.passed = true;
  if (turkey.grounded) return false;
  const hazardTop = GROUND_Y - hazard.height;
  if (turkey.y > hazardTop + 60) return false; // sailed far above it: no thrill
  if (turkey.y > hazardTop) return false; // feet below the top: that was a hit, not a miss
  hazard.nearMissGiven = true;
  return true;
}

// Mark a hazard passed without a near miss (walked around it on the ground).
export function markHazardPassed(hazard) {
  hazard.passed = true;
}
