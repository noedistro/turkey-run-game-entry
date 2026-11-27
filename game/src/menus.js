// menus.js — menus ONLY, drawn on the canvas (so they appear in screenshots
// and need no CSS layout): title, pause, end screens, how-to-play.
// Buttons are data (id + rect + label) so hit-testing is pure and testable.
import { CANVAS_WIDTH, CANVAS_HEIGHT, GROUND_Y, PALETTE, TITLE } from './config.js';
import { drawTurkeySprite, drawFarmerSprite, drawOven, drawSpeechBubble, outlineText } from './art.js';
import { hitButton } from './input.js';

export function titleButtons() {
  return [
    { id: 'start', x: 490, y: 452, w: 300, h: 64, label: 'START — RUN!' },
    { id: 'howto', x: 490, y: 532, w: 300, h: 56, label: 'HOW TO PLAY' },
  ];
}

export function pauseButtons() {
  return [
    { id: 'resume', x: 490, y: 260, w: 300, h: 56, label: 'RESUME' },
    { id: 'restart', x: 490, y: 330, w: 300, h: 56, label: 'RESTART' },
    { id: 'mute', x: 490, y: 400, w: 300, h: 56, label: 'MUTE / UNMUTE' },
    { id: 'quit', x: 490, y: 470, w: 300, h: 56, label: 'QUIT TO TITLE' },
  ];
}

export function endButtons() {
  return [
    { id: 'restart', x: 440, y: 512, w: 400, h: 64, label: 'RESTART — RUN AGAIN (R)' },
    { id: 'quit', x: 490, y: 592, w: 300, h: 52, label: 'QUIT TO TITLE' },
  ];
}

export function howToButtons() {
  return [{ id: 'back', x: 490, y: 596, w: 300, h: 56, label: 'BACK' }];
}

export function menuHitButton(screen, x, y) {
  if (screen === 'TITLE') return hitButton(titleButtons(), x, y);
  if (screen === 'PAUSED') return hitButton(pauseButtons(), x, y);
  if (screen === 'CAUGHT' || screen === 'ESCAPED') return hitButton(endButtons(), x, y);
  if (screen === 'HOWTO') return hitButton(howToButtons(), x, y);
  return null;
}

function drawButton(ctx, button, hover) {
  ctx.fillStyle = hover ? PALETTE.cornGold : PALETTE.orange;
  ctx.fillRect(button.x, button.y, button.w, button.h);
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 4;
  ctx.strokeRect(button.x, button.y, button.w, button.h);
  ctx.fillStyle = PALETTE.ink;
  ctx.font = 'bold 24px "Trebuchet MS", Verdana, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(button.label, button.x + button.w / 2, button.y + 40);
  ctx.textAlign = 'left';
}

function drawButtons(ctx, buttons, mouseX, mouseY) {
  for (const b of buttons) {
    const hover = mouseX >= b.x && mouseX <= b.x + b.w && mouseY >= b.y && mouseY <= b.y + b.h;
    drawButton(ctx, b, hover);
  }
}

function dimBackground(ctx) {
  ctx.fillStyle = 'rgba(43,26,18,0.55)';
  ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
}

export function drawTitleScreen(ctx, state, timeMs) {
  // Dawn farm backdrop, Giblet centre-frame, Bramwell behind him, the oven
  // glowing at the right edge: the whole premise in one frame.
  const g = ctx.createLinearGradient(0, 0, 0, CANVAS_HEIGHT);
  g.addColorStop(0, '#F7C873');
  g.addColorStop(1, '#E88A4A');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
  ctx.fillStyle = '#B07A3E';
  ctx.fillRect(0, GROUND_Y, CANVAS_WIDTH, CANVAS_HEIGHT - GROUND_Y);
  drawOven(ctx, 1060, GROUND_Y - 150, { doorOpen: true });
  const turkey = { y: GROUND_Y, squash: 1, grounded: true };
  drawTurkeySprite(ctx, turkey, 330, timeMs, false);
  const farmer = { state: 'CHASE', trippedUntil: 0 };
  drawFarmerSprite(ctx, farmer, 180, timeMs);
  ctx.textAlign = 'center';
  outlineText(ctx, 'GOBBLE DASH', 640, 120, 'bold 92px "Trebuchet MS", Verdana, sans-serif', PALETTE.cornGold, 10);
  outlineText(ctx, 'TURKEY ESCAPE', 640, 175, 'bold 44px "Trebuchet MS", Verdana, sans-serif', PALETTE.cream, 8);
  ctx.font = 'bold 24px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillStyle = PALETTE.cream;
  ctx.fillText('Thanksgiving Eve. The menu has your name on it. RUN, Giblet, RUN.', 640, 225);
  ctx.font = '20px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillText('Arrows / WASD move  ·  Space jump  ·  S hold to hide  ·  P pause  ·  M mute', 640, 262);
  ctx.textAlign = 'left';
  if (state.best.distanceM > 0) {
    ctx.textAlign = 'center';
    ctx.font = 'bold 20px "Trebuchet MS", Verdana, sans-serif';
    ctx.fillStyle = PALETTE.cornGold;
    ctx.fillText(`BEST: ${Math.floor(state.best.distanceM)} m  ·  SCORE ${Math.floor(state.best.score)}`, 640, 300);
    ctx.textAlign = 'left';
  }
  drawButtons(ctx, titleButtons(), state.input.mouseX, state.input.mouseY);
  ctx.textAlign = 'center';
  ctx.font = '18px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillStyle = PALETTE.cream;
  ctx.fillText('Cranberry Hollow Farm — 3 stages to Freedom Woods', 640, 640);
  ctx.textAlign = 'left';
}

export function drawPauseMenu(ctx, state) {
  dimBackground(ctx);
  ctx.textAlign = 'center';
  outlineText(ctx, 'PAUSED', 640, 180, 'bold 64px "Trebuchet MS", Verdana, sans-serif', PALETTE.cream, 8);
  ctx.font = '20px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillStyle = PALETTE.cream;
  ctx.fillText('Giblet is catching his breath. Bramwell is not.', 640, 220);
  ctx.textAlign = 'left';
  drawButtons(ctx, pauseButtons(), state.input.mouseX, state.input.mouseY);
}

export function drawEndScreen(ctx, state, won, timeMs) {
  const run = state.run;
  const g = ctx.createLinearGradient(0, 0, 0, CANVAS_HEIGHT);
  if (won) {
    g.addColorStop(0, '#7FB069');
    g.addColorStop(1, '#4A7C3A');
  } else {
    g.addColorStop(0, '#8E2A3C');
    g.addColorStop(1, '#5A1A26');
  }
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
  ctx.fillStyle = PALETTE.leafGreen;
  ctx.fillRect(0, GROUND_Y, CANVAS_WIDTH, CANVAS_HEIGHT - GROUND_Y);
  if (won) {
    // Giblet leaps into Freedom Woods at the right, clear of the buttons.
    const turkey = { y: 545, squash: 1 + Math.sin(timeMs / 200) * 0.06, grounded: true };
    drawTurkeySprite(ctx, turkey, 990, timeMs, false);
    // Confetti corn.
    for (let i = 0; i < 12; i++) {
      const x = 200 + ((i * 97 + timeMs / 8) % 880);
      const y = 120 + ((i * 53) % 200);
      ctx.fillStyle = PALETTE.cornGold;
      ctx.beginPath();
      ctx.ellipse(x, y, 8, 12, 0.4, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    // Bramwell stands at the right, shaking his fist — clear of the buttons.
    const farmer = { state: 'PATROL', trippedUntil: 0 };
    drawFarmerSprite(ctx, farmer, 990, timeMs);
    drawSpeechBubble(ctx, 990, GROUND_Y - 220, 'Come back!');
  }
  ctx.textAlign = 'center';
  if (won) {
    outlineText(ctx, 'GIBLET LIVES!', 640, 120, 'bold 84px "Trebuchet MS", Verdana, sans-serif', PALETTE.cornGold, 10);
    ctx.font = 'bold 26px "Trebuchet MS", Verdana, sans-serif';
    ctx.fillStyle = PALETTE.cream;
    ctx.fillText('Thanksgiving is cancelled — for one turkey.', 640, 165);
  } else {
    outlineText(ctx, 'CAUGHT!', 640, 120, 'bold 84px "Trebuchet MS", Verdana, sans-serif', PALETTE.cornGold, 10);
    ctx.font = 'bold 26px "Trebuchet MS", Verdana, sans-serif';
    ctx.fillStyle = PALETTE.cream;
    ctx.fillText('Bramwell is preheating the oven… Run again?', 640, 165);
  }
  ctx.font = 'bold 26px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillStyle = PALETTE.cream;
  const stats = `DISTANCE ${Math.floor(run.distanceM)} m   ·   SCORE ${Math.floor(run.turkey.score)}   ·   CORN ${run.turkey.corn}`;
  ctx.fillText(stats, 640, 430);
  ctx.fillText(`BEST: ${Math.floor(state.best.distanceM)} m  ·  SCORE ${Math.floor(state.best.score)}`, 640, 470);
  ctx.textAlign = 'left';
  drawButtons(ctx, endButtons(), state.input.mouseX, state.input.mouseY);
}

export function drawHowToPlay(ctx, state) {
  dimBackground(ctx);
  ctx.textAlign = 'center';
  outlineText(ctx, 'HOW TO PLAY', 640, 110, 'bold 56px "Trebuchet MS", Verdana, sans-serif', PALETTE.cream, 8);
  ctx.font = '22px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillStyle = PALETTE.cream;
  const lines = [
    'You are Giblet, a turkey on the Thanksgiving menu. Run to Freedom Woods!',
    '',
    '← → / A D — slow down / speed up      ↑ / W / Space / click — jump',
    '↓ / S (hold) — hide in a haystack, bush or pantry crate',
    'Grab corn (+10). A golden feather (+50) restores one life, once per run.',
    'Bramwell chases when he spots you. Hide and he searches, then wanders off.',
    'Under 2 m he lunges — jump over him! The oven burns when its door is open.',
    'The knife glints before it swings. 3 lives. Reach 300 m and leap the window!',
    '',
    'P pause   ·   M mute   ·   R restart   ·   Enter start',
  ];
  lines.forEach((line, i) => ctx.fillText(line, 640, 170 + i * 38));
  ctx.textAlign = 'left';
  drawButtons(ctx, howToButtons(), state.input.mouseX, state.input.mouseY);
}
