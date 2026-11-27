// main.js — the game shell: state machine (TITLE / PLAYING / PAUSED /
// CAUGHT / ESCAPED / HOWTO), the game loop, and the glue between modules.
// Owns requestAnimationFrame, delta-time clamping, and state transitions.
// Nothing else imports main.js. Importing it in Node is safe: the browser
// boot only runs when `document` exists.
import { CANVAS_WIDTH, CANVAS_HEIGHT, FARMER, GROUND_Y, PX_PER_M, SCORE_VALUES, STAGE_DEFS, TOTAL_DISTANCE_M } from './config.js';
import { clamp } from './utils.js';
import { createInputState, attachInput, isHeld, consumeClick } from './input.js';
import { createAudio, musicTempoFor } from './audio.js';
import { createTurkey, updateTurkey, takeTurkeyHit, collectCorn, collectFeather, addNearMissBonus, isTurkeySlowed, isTurkeyInvulnerable } from './turkey.js';
import { createFarmer, updateFarmer, gapM, farmerClosesIn, farmerFallsBack } from './farmer.js';
import { updateHazard, checkCollision, checkNearMiss } from './obstacles.js';
import { buildRunLayouts, stageForDistance, stageName, kitchenWindowReached, hideSpotAt } from './stages.js';
import { drawBackground, drawTurkeySprite, drawFarmerSprite, drawHazard, drawHaystack, drawCorn, drawGoldenFeather, drawSpeechBubble, drawRedVignette } from './art.js';
import { drawHud, hudHitButton } from './hud.js';
import { drawTitleScreen, drawPauseMenu, drawEndScreen, drawHowToPlay, menuHitButton } from './menus.js';
import { applyShotState } from './screenshot-states.js';

export function createGameState() {
  return {
    screen: 'TITLE',
    run: null,
    best: { distanceM: 0, score: 0 },
    input: createInputState(),
    audio: createAudio(),
    muted: false,
    timeMs: 0,
    shotMode: null,
    spawnLog: [],
  };
}

export function startRun(state, seed, nowMs) {
  const layouts = buildRunLayouts(seed);
  // Hazards are laid out in stage-local metres; convert them to global world
  // px once, here, so collision and rendering share one coordinate system.
  for (const layout of layouts) {
    const offsetPx = layout.stageIndex * 100 * PX_PER_M;
    for (const hazard of [...layout.hazards, ...layout.slows]) hazard.xPx += offsetPx;
  }
  const turkey = createTurkey();
  const farmer = createFarmer();
  state.run = {
    seed,
    turkey,
    farmer,
    layouts,
    stage: 0,
    distanceM: 0,
    banner: { text: 'STAGE 1 — THE FARMYARD', until: (nowMs || 0) + 2200 },
    pop: null,
    musicAccum: 0,
    musicStep: 0,
    shakeUntil: 0,
    vignetteUntil: 0,
    vignetteAlpha: 0,
    spottedAt: 0,
  };
  state.screen = 'PLAYING';
  state.spawnLog = layouts.map((l) => ({ stage: l.stageIndex, hazards: l.hazards.length, hides: l.hides.length }));
  return state.run;
}

export function restartRun(state) {
  const nextSeed = (state.run ? state.run.seed : 1) + 1;
  return startRun(state, nextSeed, state.timeMs);
}

export function quitToTitle(state) {
  state.screen = 'TITLE';
  state.run = null;
  state.shotMode = null;
  return state;
}

function setPop(run, text, now, x, y) {
  run.pop = { text, until: now + 1400, x: x || 320, y: y || 420 };
}

function endRun(state, won) {
  const run = state.run;
  if (!run) return;
  if (run.distanceM > state.best.distanceM) state.best.distanceM = run.distanceM;
  if (run.turkey.score > state.best.score) state.best.score = run.turkey.score;
  state.screen = won ? 'ESCAPED' : 'CAUGHT';
  if (won) state.audio.playEscape();
  else state.audio.playCaught();
}

// One logic step (no drawing). `dtMs` is real elapsed milliseconds.
export function stepGame(state, dtMs) {
  if (state.screen !== 'PLAYING' || !state.run) return state;
  const dt = clamp(dtMs / 1000, 0, 0.05);
  const now = state.timeMs + dtMs;
  state.timeMs = now;
  const run = state.run;
  const turkey = run.turkey;
  const farmer = run.farmer;
  const stageSpeed = STAGE_DEFS[run.stage].speed;
  const layout = run.layouts[run.stage];
  const localM = Math.max(0, turkey.x / PX_PER_M - run.stage * 100);

  // Jump queue: consume it into one buffered press for this frame.
  const jumpPressed = state.input.jumpQueuedAt > 0 && now - state.input.jumpQueuedAt < 250;
  if (jumpPressed) state.input.jumpQueuedAt = 0;

  // Mud slows the turkey while he wades through it.
  let speed = stageSpeed;
  for (const slow of layout.slows) {
    if (Math.abs(turkey.x - slow.xPx) < slow.width) { speed = stageSpeed * 0.6; break; }
  }
  const wasGrounded = turkey.grounded;
  updateTurkey(turkey, dt, {
    left: isHeld(state.input, 'left'),
    right: isHeld(state.input, 'right'),
    jump: jumpPressed,
    jumpHeld: isHeld(state.input, 'jump'),
    hide: isHeld(state.input, 'hide'),
    inHideSpot: !!hideSpotAt(layout, localM),
    speed,
    now,
  }, now);
  if (wasGrounded && !turkey.grounded) state.audio.playJump();
  if (!wasGrounded && turkey.grounded) state.audio.playLand();
  run.distanceM = turkey.x / PX_PER_M;

  // Farmer AI.
  const event = updateFarmer(farmer, turkey, dt, {
    now,
    turkeySpeed: stageSpeed,
    turkeyHidden: turkey.hidden,
    turkeyVisible: !turkey.hidden,
    turkeySlowed: isTurkeySlowed(turkey, now),
  });
  if (event === 'spotted') {
    state.audio.playSpotted();
    setPop(run, 'SPOTTED!', now, 420, 300);
  } else if (event === 'corner') {
    state.audio.playSpotted();
    setPop(run, 'GOTCHA!', now, 420, 300);
  } else if (event === 'lunge-missed') {
    setPop(run, 'CLOSE! +5', now, 420, 300);
    addNearMissBonus(turkey);
    state.audio.playNearMiss();
  } else if (event === 'caught') {
    endRun(state, false);
    return state;
  }

  // Hazards: cycle, collide, near-miss.
  for (const hazard of layout.hazards) {
    updateHazard(hazard, dt, now);
    if (hazard.type === 'knife' && hazard.phase === 'swing' && !hazard.swishPlayed) {
      state.audio.playKnife();
      hazard.swishPlayed = true;
    }
    if (hazard.phase !== 'swing') hazard.swishPlayed = false;
    if (hazard.type === 'oven' && hazard.doorOpen && !hazard.rumblePlayed) {
      state.audio.playOven();
      hazard.rumblePlayed = true;
    }
    if (!hazard.doorOpen) hazard.rumblePlayed = false;
    const inRange = Math.abs(turkey.x - hazard.xPx) < 400;
    if (!inRange) continue;
    const wasPassed = hazard.passed;
    if (!isTurkeyInvulnerable(turkey, now) && checkCollision(turkey, hazard)) {
      if (takeTurkeyHit(turkey, now)) {
        farmerClosesIn(farmer, FARMER.hitGapDamageM);
        state.audio.playHit();
        run.shakeUntil = now + 350;
        run.vignetteUntil = now + 900;
        run.vignetteAlpha = 0.55;
        setPop(run, 'OUCH! -1 LIFE', now, 420, 300);
        if (turkey.lives <= 0) {
          endRun(state, false);
          return state;
        }
      }
    } else if (checkNearMiss(turkey, hazard)) {
      addNearMissBonus(turkey);
      setPop(run, 'CLOSE! +5', now, 420, 300);
      state.audio.playNearMiss();
    }
    // Clean clear: jumping a hazard without touching it pushes the farmer
    // back a little — skilful play, not just hiding, opens the gap.
    if (!wasPassed && hazard.passed && !turkey.grounded) {
      farmerFallsBack(farmer, 0.4);
    }
  }

  // Pickups: corn and the golden feather.
  for (const cob of layout.corn) {
    if (!cob.taken && Math.abs(localM - cob.xM) < 0.8) {
      cob.taken = true;
      collectCorn(turkey);
      farmerFallsBack(farmer, 0.5);
      state.audio.playCorn();
      setPop(run, '+10', now, 420, 380);
    }
  }
  if (layout.feather && !layout.feather.taken && Math.abs(localM - layout.feather.xM) < 0.8) {
    layout.feather.taken = true;
    collectFeather(turkey);
    state.audio.playStageClear();
    setPop(run, 'GOLDEN FEATHER! +50', now, 420, 300);
  }

  // Stage transitions and the win.
  const newStage = stageForDistance(run.distanceM);
  if (newStage > run.stage) {
    run.stage = newStage;
    turkey.score += SCORE_VALUES.stageBonus;
    run.banner = { text: `STAGE ${newStage + 1} — ${stageName(newStage)}`, until: now + 2200 };
    state.audio.playStageClear();
  }
  if (kitchenWindowReached(run.distanceM)) {
    endRun(state, true);
    return state;
  }

  // Music: one note per beat, tempo follows the farmer's state.
  run.musicAccum += dtMs;
  const beatMs = 60000 / musicTempoFor(farmer.state);
  if (run.musicAccum >= beatMs) {
    run.musicAccum -= beatMs;
    state.audio.playMusicNote(farmer.state, run.musicStep++);
  }
  if (now > run.vignetteUntil) run.vignetteAlpha = 0;
  return state;
}

// ---- Rendering (drawing only, no logic) ----

export function renderGame(ctx, state) {
  const now = state.timeMs;
  if (state.screen === 'TITLE') {
    drawTitleScreen(ctx, state, now);
    return;
  }
  if (state.screen === 'HOWTO') {
    drawHowToPlay(ctx, state);
    return;
  }
  if (state.screen === 'CAUGHT' || state.screen === 'ESCAPED') {
    drawEndScreen(ctx, state, state.screen === 'ESCAPED', now);
    return;
  }
  const run = state.run;
  if (!run) return;
  const turkey = run.turkey;
  const farmer = run.farmer;
  const layout = run.layouts[run.stage];
  let cameraX = Math.max(0, turkey.x - 300);
  let shakeX = 0;
  let shakeY = 0;
  if (now < run.shakeUntil) {
    shakeX = (Math.random() * 2 - 1) * 7;
    shakeY = (Math.random() * 2 - 1) * 5;
  }
  ctx.save();
  ctx.translate(shakeX, shakeY);
  drawBackground(ctx, run.stage, cameraX, now);
  const localM = Math.max(0, turkey.x / PX_PER_M - run.stage * 100);
  for (const hide of layout.hides) {
    const sx = hide.xM * PX_PER_M + run.stage * 100 * PX_PER_M - cameraX;
    if (sx > -160 && sx < CANVAS_WIDTH + 160) drawHaystack(ctx, sx);
  }
  for (const slow of layout.slows) {
    const sx = slow.xPx - cameraX;
    if (sx > -200 && sx < CANVAS_WIDTH + 200) drawHazard(ctx, slow, sx, now);
  }
  for (const cob of layout.corn) {
    const sx = (cob.xM + run.stage * 100) * PX_PER_M - cameraX;
    if (sx > -40 && sx < CANVAS_WIDTH + 40) drawCorn(ctx, sx, GROUND_Y - 110, cob.taken);
  }
  if (layout.feather) {
    const sx = (layout.feather.xM + run.stage * 100) * PX_PER_M - cameraX;
    if (sx > -40 && sx < CANVAS_WIDTH + 40) {
      drawGoldenFeather(ctx, sx, GROUND_Y - 150, layout.feather.taken, now);
    }
  }
  for (const hazard of layout.hazards) {
    const sx = hazard.xPx - cameraX;
    if (sx > -260 && sx < CANVAS_WIDTH + 260) drawHazard(ctx, hazard, sx, now);
  }
  // Farmer first (behind), then the turkey.
  const farmerSx = farmer.x - cameraX;
  if (farmerSx > -200 && farmerSx < CANVAS_WIDTH + 200) {
    drawFarmerSprite(ctx, farmer, farmerSx, now);
    if (farmer.state === 'CHASE') drawSpeechBubble(ctx, farmerSx + 10, GROUND_Y - 200, '!');
    if (farmer.state === 'SEARCH') drawSpeechBubble(ctx, farmerSx + 10, GROUND_Y - 200, '?');
    if (farmer.state === 'CORNER') drawSpeechBubble(ctx, farmerSx + 10, GROUND_Y - 200, 'GOTCHA!');
  }
  const turkeySx = 300;
  const blink = isTurkeyInvulnerable(turkey, now) && Math.floor(now / 120) % 2 === 0;
  if (!blink) drawTurkeySprite(ctx, turkey, turkeySx, now, turkey.hidden);
  drawHud(ctx, run, now);
  drawRedVignette(ctx, run.vignetteAlpha || 0);
  ctx.restore();
  if (state.screen === 'PAUSED') drawPauseMenu(ctx, state);
}

// ---- Browser boot (only runs when `document` exists) ----

export function toggleMute(state) {
  state.muted = !state.muted;
  state.audio.setMuted(state.muted);
  return state.muted;
}

export function handleAction(state, action) {
  state.audio.resume();
  if (state.shotMode) {
    quitToTitle(state); // any key exits a staged screenshot state to TITLE
    return state;
  }
  if (action === 'confirm') {
    if (state.screen === 'TITLE') startRun(state, (Math.random() * 2147483647) | 0, state.timeMs);
    else if (state.screen === 'HOWTO') state.screen = 'TITLE';
    else if (state.screen === 'PAUSED') state.screen = 'PLAYING';
    else if (state.screen === 'CAUGHT' || state.screen === 'ESCAPED') restartRun(state);
  } else if (action === 'pause') {
    if (state.screen === 'PLAYING') state.screen = 'PAUSED';
    else if (state.screen === 'PAUSED') state.screen = 'PLAYING';
  } else if (action === 'mute') {
    toggleMute(state);
  } else if (action === 'restart') {
    if (state.screen === 'PLAYING' || state.screen === 'PAUSED'
      || state.screen === 'CAUGHT' || state.screen === 'ESCAPED') restartRun(state);
  }
  return state;
}

export function handleClickAt(state, x, y) {
  state.audio.resume();
  if (state.shotMode) {
    quitToTitle(state); // any click exits a staged screenshot state to TITLE
    return state;
  }
  if (state.screen === 'PLAYING') {
    const hudButton = hudHitButton(x, y);
    if (hudButton === 'mute') toggleMute(state);
    else if (hudButton === 'pause') state.screen = 'PAUSED';
    return state;
  }
  const hit = menuHitButton(state.screen, x, y);
  if (!hit) return state;
  if (state.screen === 'TITLE') {
    if (hit === 'start') startRun(state, (Math.random() * 2147483647) | 0, state.timeMs);
    else if (hit === 'howto') state.screen = 'HOWTO';
  } else if (state.screen === 'HOWTO') {
    if (hit === 'back') state.screen = 'TITLE';
  } else if (state.screen === 'PAUSED') {
    if (hit === 'resume') state.screen = 'PLAYING';
    else if (hit === 'restart') restartRun(state);
    else if (hit === 'mute') toggleMute(state);
    else if (hit === 'quit') quitToTitle(state);
  } else if (state.screen === 'CAUGHT' || state.screen === 'ESCAPED') {
    if (hit === 'restart') restartRun(state);
    else if (hit === 'quit') quitToTitle(state);
  }
  return state;
}

if (typeof document !== 'undefined') {
  const canvas = document.getElementById('game');
  if (canvas) {
    const ctx = canvas.getContext('2d');
    const state = createGameState();
    window.__gobble = state; // read-only handle for play-testing
    const params = new URLSearchParams(window.location.search);
    const shot = params.get('shot');
    if (shot) {
      const applied = applyShotState(state, shot, params.get('seed'), { startRun, stepGame });
      if (applied) state.shotMode = shot;
    }
    attachInput(canvas, state.input, {
      onAction: (action) => handleAction(state, action),
      onClick: (x, y) => handleClickAt(state, x, y),
      onKeyDown: () => { if (state.shotMode) quitToTitle(state); },
    });
    let last = performance.now();
    const frame = (now) => {
      const dtMs = Math.min(Math.max(now - last, 0), 100);
      last = now;
      if (state.shotMode) {
        // Frozen staged state: no logic steps, no clock advance — pixel-stable.
      } else if (state.screen === 'PLAYING') {
        stepGame(state, dtMs);
      } else {
        state.timeMs += dtMs;
      }
      renderGame(ctx, state);
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  }
}
