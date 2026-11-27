// screenshot-states.js — DETERMINISTIC screenshot states for capture only.
// Reads ?shot=title|farm|kitchen|escaped (&seed=) and sets up that exact game
// state through the game's OWN state machine (startRun / stepGame), then
// freezes it (main.js never steps logic or advances the clock while a shot
// is staged). Any key or click exits the staged state back to TITLE, so it
// can never trap normal play; an unknown ?shot= falls back to TITLE.
// Normal play (no query string) never touches this module.
import { PX_PER_M } from './config.js';
import { updateHazard } from './obstacles.js';

const DEFAULT_SEED = 42;

function parseSeed(raw) {
  const n = Number(raw);
  return Number.isFinite(n) && n !== 0 ? Math.floor(Math.abs(n)) : DEFAULT_SEED;
}

// Set up a staged state. `fns` carries the state-machine entry points so
// this module never duplicates game logic. Returns true when a shot was
// staged, false when the value is unknown (caller falls back to TITLE).
export function applyShotState(state, shot, seedRaw, fns) {
  const seed = parseSeed(seedRaw);
  if (shot === 'title') {
    state.timeMs = 6000;
    return true;
  }
  if (shot === 'farm') {
    // Stage 1 mid-run: turkey at 25 m, farmer chasing 4 m behind.
    state.timeMs = 8000;
    fns.startRun(state, seed, state.timeMs);
    const run = state.run;
    run.turkey.x = 25 * PX_PER_M;
    run.turkey.y = 600;
    run.turkey.grounded = true;
    run.distanceM = 25;
    run.banner = null; // keep the frame clean for the screenshot
    // Run every hazard's real timed cycle once at the frozen clock, so the
    // oven door, knife phase, lantern swing and cat state all read true.
    for (const layout of run.layouts) {
      for (const hazard of layout.hazards) updateHazard(hazard, 0, state.timeMs);
    }
    run.farmer.x = run.turkey.x - 4 * PX_PER_M;
    run.farmer.state = 'CHASE';
    run.farmer.suspicion = 1;
    run.pop = { text: 'SPOTTED!', until: state.timeMs + 100000, x: 420, y: 300 };
    return true;
  }
  if (shot === 'kitchen') {
    // Stage 3 mid-run: Giblet leaps over the glowing oven (seed 42 puts it
    // at 228.5 m) while the carving knife swings 10 m ahead — both in frame.
    state.timeMs = 8000;
    fns.startRun(state, seed, state.timeMs);
    const run = state.run;
    run.stage = 2;
    run.turkey.x = 229.5 * PX_PER_M;
    run.turkey.y = 470; // mid-jump over the oven
    run.turkey.grounded = false;
    run.turkey.lives = 2;
    run.turkey.score = 320;
    run.distanceM = 229.5;
    run.farmer.x = run.turkey.x - 1.5 * PX_PER_M;
    run.farmer.state = 'CORNER';
    run.farmer.suspicion = 1;
    run.farmer.lungeAt = state.timeMs + 400;
    run.banner = null;
    // Run every hazard's real timed cycle once at the frozen clock, so the
    // oven door, knife phase, lantern swing and cat state all read true.
    for (const layout of run.layouts) {
      for (const hazard of layout.hazards) updateHazard(hazard, 0, state.timeMs);
    }
    // Pick the most readable moment of the real cycles for the shutter:
    // the oven glowing with its door open, the knife glinting before it
    // swings. Both are states the game produces every cycle on its own.
    const oven = run.layouts[2].hazards.find((h) => h.type === 'oven');
    if (oven) oven.doorOpen = true;
    const knife = run.layouts[2].hazards.find((h) => h.type === 'knife');
    if (knife) { knife.phase = 'telegraph'; knife.phaseUntil = state.timeMs + 400; }
    run.pop = { text: 'CLOSE!', until: state.timeMs + 100000, x: 420, y: 300 };
    return true;
  }
  if (shot === 'escaped') {
    // The real win path: run to the kitchen window through stepGame.
    state.timeMs = 8000;
    fns.startRun(state, seed, state.timeMs);
    const run = state.run;
    run.turkey.x = 299.99 * PX_PER_M;
    run.turkey.score = 420;
    run.turkey.corn = 18;
    run.farmer.x = run.turkey.x - 6 * PX_PER_M;
    fns.stepGame(state, 16);
    return state.screen === 'ESCAPED';
  }
  return false;
}
