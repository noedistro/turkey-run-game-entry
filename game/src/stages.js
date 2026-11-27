// stages.js — stage flow ONLY: which stage a distance belongs to, the seeded
// per-stage layout (hazards, hides, pickups), and the kitchen-window win.
// No drawing — backgrounds live in art.js. Layouts are deterministic per seed.
import {
  HAZARDS_PER_STAGE, HIDES_PER_STAGE, STAGE_DEFS, STAGE_LENGTH_M, TOTAL_DISTANCE_M,
} from './config.js';
import { createRng, pickFrom, randomRange } from './utils.js';
import { createHazard } from './obstacles.js';

export { HAZARDS_PER_STAGE, HIDES_PER_STAGE, TOTAL_DISTANCE_M };

const STAGE_HAZARD_TABLES = [
  ['fence', 'haybale', 'pumpkin', 'fence', 'haybale'], // farmyard
  ['feedsack', 'lantern', 'cat', 'fence', 'haybale'], // barn
  ['rollingpin', 'pot', 'feedsack', 'lantern', 'rollingpin'], // kitchen
];

export function stageForDistance(distanceM) {
  if (distanceM < STAGE_LENGTH_M) return 0;
  if (distanceM < 2 * STAGE_LENGTH_M) return 1;
  return 2;
}

export function stageName(stageIndex) {
  return STAGE_DEFS[stageIndex].name;
}

export function kitchenWindowReached(distanceM) {
  return distanceM >= TOTAL_DISTANCE_M;
}

// Build one stage's layout from a seed. Deterministic: the same seed and
// stage always produce the same layout (screenshots, fairness tests).
// Hazards: exactly HAZARDS_PER_STAGE[stage] — one per slot, so the minimum
// gap between two hazards is always jumpable. Hides: exactly 4, one per 25 m.
// Mud puddles are slow spots, not hazards: they live in `slows` and are NOT
// counted in the 22.
export function buildStageLayout(seed, stageIndex) {
  const numericSeed = (typeof seed === 'number' && Number.isFinite(seed) ? Math.floor(Math.abs(seed)) : 20261127);
  const rng = createRng(numericSeed * 31 + stageIndex * 7 + 11);
  const count = HAZARDS_PER_STAGE[stageIndex];
  const slotW = STAGE_LENGTH_M / count;
  const hazards = [];
  for (let i = 0; i < count; i++) {
    let type = pickFrom(rng, STAGE_HAZARD_TABLES[stageIndex]);
    // Stage 3 always has the oven and the carving knife, far apart.
    if (stageIndex === 2 && i === 2) type = 'oven';
    if (stageIndex === 2 && i === 3) type = 'knife';
    const xM = i * slotW + 4 + rng() * (slotW - 8);
    hazards.push(createHazard(type, xM, { seedOffset: Math.floor(rng() * 900) }));
  }

  const hides = [];
  for (let i = 0; i < HIDES_PER_STAGE; i++) {
    hides.push({ xM: (i + 0.5) * (STAGE_LENGTH_M / HIDES_PER_STAGE), widthM: 3 });
  }

  const corn = [];
  const cornCount = count + 2;
  for (let i = 0; i < cornCount; i++) {
    corn.push({ xM: (i + 0.5) * (STAGE_LENGTH_M / cornCount) + randomRange(rng, -1, 1), taken: false });
  }

  // Mud puddles (stage 1 only): slow the turkey, never damage, never counted.
  const slows = [];
  if (stageIndex === 0) {
    slows.push(createHazard('mud', 30 + rng() * 10));
    slows.push(createHazard('mud', 70 + rng() * 10));
  }

  // One golden feather per run, hidden in the barn (stage 2).
  const feather = stageIndex === 1
    ? { xM: 55 + rng() * 10, taken: false }
    : null;

  return { stageIndex, seed, hazards, hides, corn, slows, feather };
}

export function buildRunLayouts(seed) {
  return [0, 1, 2].map((stageIndex) => buildStageLayout(seed, stageIndex));
}

// Check a layout against the fairness rules: a jumpable gap is always left,
// hides are never more than 25 m apart, the oven and knife never share one
// jump window, and the counts are exactly the ones the title claims.
export function validateLayout(layout) {
  const reasons = [];
  const expected = HAZARDS_PER_STAGE[layout.stageIndex];
  if (layout.hazards.length !== expected) {
    reasons.push(`stage ${layout.stageIndex}: ${layout.hazards.length} hazards, expected ${expected}`);
  }
  if (layout.hides.length !== HIDES_PER_STAGE) {
    reasons.push(`stage ${layout.stageIndex}: ${layout.hides.length} hides, expected ${HIDES_PER_STAGE}`);
  }
  const xs = layout.hazards.map((h) => h.xM).sort((a, b) => a - b);
  if (xs.length && xs[0] < 2) reasons.push('first hazard too close to the stage start');
  if (xs.length && xs[xs.length - 1] > 98) reasons.push('last hazard too close to the stage end');
  for (let i = 1; i < xs.length; i++) {
    if (xs[i] - xs[i - 1] < 3) reasons.push(`hazards ${xs[i - 1]}m and ${xs[i]}m are too close to jump`);
  }
  const hideXs = layout.hides.map((h) => h.xM).sort((a, b) => a - b);
  let prev = 0;
  for (const x of hideXs) {
    if (x - prev > 25) reasons.push(`hide gap of ${x - prev}m is over 25m`);
    prev = x;
  }
  if (STAGE_LENGTH_M - prev > 25) reasons.push('last hide is over 25m from the stage end');
  if (layout.stageIndex === 2) {
    const oven = layout.hazards.find((h) => h.type === 'oven');
    const knife = layout.hazards.find((h) => h.type === 'knife');
    if (!oven) reasons.push('stage 3 is missing the oven');
    if (!knife) reasons.push('stage 3 is missing the carving knife');
    if (oven && knife && Math.abs(oven.xM - knife.xM) < 5) {
      reasons.push('oven and knife share one jump window');
    }
  }
  return { ok: reasons.length === 0, reasons };
}

// Is the turkey's world-x inside a hide spot of this stage's layout?
// Returns the hide spot or null.
export function hideSpotAt(layout, xM) {
  for (const hide of layout.hides) {
    if (Math.abs(xM - hide.xM) <= hide.widthM / 2 + 1) return hide;
  }
  return null;
}
