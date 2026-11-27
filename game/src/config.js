// config.js — Gobble Dash: the one source of truth for tuning.
// Every number the game uses lives here so play-testing tunes one file.
// Palette, speeds, distances, lives, stage table, farmer tuning, score values.
export const CANVAS_WIDTH = 1280;
export const CANVAS_HEIGHT = 720;
export const GROUND_Y = 600;

// World scale: 1 metre = 64 px. At ~260-340 px/s the turkey covers
// 300 m in roughly 65-75 seconds — a full run, not a sprint.
export const PX_PER_M = 64;
export const STAGE_LENGTH_M = 100;
export const TOTAL_DISTANCE_M = 300;

// Exact hazard and hide counts per run — the title's numbers depend on these.
// Hazards: 6 + 7 + 9 = 22. Hides: 4 x 3 stages = 12.
export const HAZARDS_PER_STAGE = [6, 7, 9];
export const HIDES_PER_STAGE = 4;
export const LIVES_START = 3;

export const PALETTE = {
  orange: '#C65D21',
  cranberry: '#8E2A3C',
  cornGold: '#F2B705',
  leafGreen: '#4A7C3A',
  cream: '#FFF3D6',
  woodBrown: '#7A4A2B',
  darkBrown: '#4A2E1B',
  skyTop: '#F7C873',
  skyBottom: '#E88A4A',
  kitchenFloorA: '#F5E6C8',
  kitchenFloorB: '#D9A05B',
  ink: '#2B1A12',
  white: '#FFFFFF',
  dangerRed: '#D92B2B',
};

// Title — the exact spec-sheet title, 97 characters (F1 band 85-104).
export const TITLE = 'Gobble Dash: Turkey Escape — 3 Stages, 12 Haystack Hides, 22 Obstacles, Farmer Chase to the Woods';

export const STAGE_DEFS = [
  { name: 'THE FARMYARD', speed: 260, skyTop: '#F7C873', skyBottom: '#E88A4A', ground: '#B07A3E' },
  { name: 'THE BARN', speed: 300, skyTop: '#E8B06A', skyBottom: '#C97A3A', ground: '#8A5A30' },
  { name: 'THE KITCHEN', speed: 340, skyTop: '#F5E6C8', skyBottom: '#E8C88A', ground: '#D9A05B' },
];

export const SCORE_VALUES = { corn: 10, feather: 50, nearMiss: 5, stageBonus: 100 };

export const JUMP = {
  velocity: -1150, // px/s upward at takeoff (clears the 170 px oven at stage-3 speed)
  gravity: 2400, // px/s^2
  coyoteMs: 120, // may still jump shortly after leaving the ground
  bufferMs: 120, // a press shortly before landing still jumps
  cutVelocity: -700, // releasing jump early cuts the rise short: a tap hops
  // ~100 px (clears fences and pumpkins); holding jumps the full ~275 px.
};

// Farmer Bramwell Crumb's tuning. Speeds are factors of the turkey's speed.
export const FARMER = {
  startGapM: 8,
  patrolFactor: 0.92,
  chaseFactor: 1.06, // barely faster than the turkey: a clean run holds him off
  safeGapM: 10, // chase ends once the gap grows past this
  cornerGapM: 2, // lunge only when closer than this
  lungeTelegraphMs: 500,
  tripGapBonusM: 4, // gap gained when the farmer trips on a missed lunge
  suspicionFillPerSec: 0.4,
  suspicionDecayPerSec: 0.4,
  hitGapDamageM: 1.5, // gap lost when the turkey takes a hit
  maxSpeedPxPerSec: 420, // farmer never moves faster than this
};

export const TURKEY = {
  width: 64,
  height: 56,
  runSpeedFactor: 1,
  slowFactor: 0.55, // left arrow / A: ease off a little
  fastFactor: 1.12, // right arrow / D: push a little harder
  invulnerableMs: 1200,
};

export const AUDIO_TEMPO = { PATROL: 100, SEARCH: 88, CHASE: 142, CORNER: 164 };
