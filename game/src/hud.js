// hud.js — the HUD ONLY, drawn on the canvas so it is IN the screenshots:
// score, distance, drumstick lives, stage name, progress bar, gap meter,
// suspicion eye. Plus the mute/pause buttons (top right) and their hit test.
import { CANVAS_WIDTH, GROUND_Y, PALETTE, STAGE_DEFS, TOTAL_DISTANCE_M } from './config.js';
import { farmerStateWord } from './farmer.js';
import { outlineText } from './art.js';

export const HUD_BUTTONS = [
  { id: 'mute', x: 1136, y: 14, w: 56, h: 44 },
  { id: 'pause', x: 1200, y: 14, w: 56, h: 44 },
];

export function hudHitButton(x, y) {
  for (const b of HUD_BUTTONS) {
    if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) return b.id;
  }
  return null;
}

export function drawDrumstick(ctx, x, y, filled) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-0.6);
  ctx.fillStyle = filled ? '#B06A3A' : 'rgba(255,255,255,0.35)';
  ctx.beginPath();
  ctx.ellipse(0, 0, 13, 10, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = filled ? PALETTE.cream : 'rgba(255,255,255,0.35)';
  ctx.beginPath();
  ctx.arc(12, -8, 4, 0, Math.PI * 2);
  ctx.arc(15, -2, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawBar(ctx, x, y, w, h, fraction, fillColor, label) {
  ctx.fillStyle = 'rgba(43,26,18,0.55)';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = fillColor;
  ctx.fillRect(x + 2, y + 2, Math.max(0, (w - 4) * Math.min(1, Math.max(0, fraction))), h - 4);
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 2;
  ctx.strokeRect(x, y, w, h);
  if (label) {
    ctx.font = 'bold 15px "Trebuchet MS", Verdana, sans-serif';
    ctx.fillStyle = PALETTE.cream;
    ctx.textAlign = 'left';
    ctx.fillText(label, x + 6, y + h - 6);
  }
}

export function drawHud(ctx, run, timeMs) {
  const turkey = run.turkey;
  const farmer = run.farmer;
  // Top-left panel: score + distance, big and outlined so it reads anywhere.
  ctx.fillStyle = 'rgba(43,26,18,0.55)';
  ctx.fillRect(14, 12, 330, 96);
  outlineText(ctx, `SCORE ${Math.floor(turkey.score)}`, 26, 46, 'bold 30px "Trebuchet MS", Verdana, sans-serif', PALETTE.cream);
  outlineText(ctx, `${Math.floor(run.distanceM)} m`, 26, 84, 'bold 26px "Trebuchet MS", Verdana, sans-serif', PALETTE.cornGold);
  // Drumstick lives, inside the score panel.
  for (let i = 0; i < 3; i++) {
    drawDrumstick(ctx, 252 + i * 32, 40, i < turkey.lives);
  }
  // Stage name + progress bar across the farmyard, barn, kitchen, woods.
  const stage = run.stage;
  outlineText(ctx, `STAGE ${stage + 1} — ${STAGE_DEFS[stage].name}`, 26, 140, 'bold 22px "Trebuchet MS", Verdana, sans-serif', PALETTE.white);
  drawBar(ctx, 26, 152, 320, 18, run.distanceM / TOTAL_DISTANCE_M, PALETTE.leafGreen);
  ctx.font = 'bold 13px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillStyle = PALETTE.cream;
  ctx.fillText('FARMYARD', 26, 188);
  ctx.fillText('BARN', 130, 188);
  ctx.fillText('KITCHEN', 220, 188);
  ctx.fillText('WOODS', 320, 188);
  // Gap meter: how far behind is Bramwell? Shrinks = danger.
  const gap = Math.max(0, (turkey.x - farmer.x) / 64);
  ctx.fillStyle = 'rgba(43,26,18,0.55)';
  ctx.fillRect(14, 200, 330, 56);
  outlineText(ctx, `FARMER ${gap.toFixed(1)} m`, 26, 226, 'bold 20px "Trebuchet MS", Verdana, sans-serif', gap < 2 ? PALETTE.dangerRed : PALETTE.cream);
  drawBar(ctx, 26, 232, 306, 14, Math.min(1, gap / 12), gap < 2 ? PALETTE.dangerRed : PALETTE.cornGold);
  // Suspicion eye: fills as the farmer spots Giblet.
  const eyeX = 400;
  const eyeY = 40;
  ctx.fillStyle = PALETTE.cream;
  ctx.beginPath();
  ctx.ellipse(eyeX, eyeY, 20, 12, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.ink;
  ctx.beginPath();
  ctx.arc(eyeX, eyeY, 5 + farmer.suspicion * 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.font = 'bold 13px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillStyle = PALETTE.cream;
  ctx.fillText('SPOTTED?', eyeX - 26, eyeY + 30);
  // Farmer state word, always visible.
  if (farmer.state !== 'PATROL') {
    outlineText(ctx, farmerStateWord(farmer.state), 440, 46, 'bold 26px "Trebuchet MS", Verdana, sans-serif', PALETTE.dangerRed);
  }
  // Mute / pause buttons, top right.
  for (const b of HUD_BUTTONS) {
    ctx.fillStyle = 'rgba(43,26,18,0.65)';
    ctx.fillRect(b.x, b.y, b.w, b.h);
    ctx.strokeStyle = PALETTE.cream;
    ctx.lineWidth = 2;
    ctx.strokeRect(b.x, b.y, b.w, b.h);
    ctx.fillStyle = PALETTE.cream;
    ctx.font = 'bold 22px "Trebuchet MS", Verdana, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(b.id === 'mute' ? 'M' : 'II', b.x + b.w / 2, b.y + 30);
    ctx.textAlign = 'left';
  }
  // Event pops ("CLOSE!", "+10") float above the ground line.
  if (run.pop && timeMs < run.pop.until) {
    outlineText(ctx, run.pop.text, run.pop.x, run.pop.y, 'bold 30px "Trebuchet MS", Verdana, sans-serif', PALETTE.cornGold);
  }
  // Stage banner.
  if (run.banner && timeMs < run.banner.until) {
    ctx.textAlign = 'center';
    outlineText(ctx, run.banner.text, CANVAS_WIDTH / 2, 300, 'bold 52px "Trebuchet MS", Verdana, sans-serif', PALETTE.cream, 8);
    ctx.textAlign = 'left';
  }
}
