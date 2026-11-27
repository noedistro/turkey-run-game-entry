// art.js — ALL drawing. No game logic, only drawing from passed-in state.
// Every sprite is hand-drawn vector (canvas paths), chunky flat colours with
// thick outlines, one autumn palette from config.js. Zero image files.
import { CANVAS_WIDTH, CANVAS_HEIGHT, GROUND_Y, PALETTE, PX_PER_M, STAGE_DEFS } from './config.js';

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function ellipse(ctx, x, y, rx, ry) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
}

export function outlineText(ctx, text, x, y, font, fill, strokeWidth) {
  ctx.font = font;
  ctx.lineWidth = strokeWidth || 6;
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineJoin = 'round';
  ctx.strokeText(text, x, y);
  ctx.fillStyle = fill;
  ctx.fillText(text, x, y);
}

// Parallax background for a stage: sky gradient, sun, far silhouettes, mid
// shapes, ground. cameraX scrolls the mid/ground layers.
export function drawFarmyardBackground(ctx, cameraX, timeMs) {
  drawSky(ctx, STAGE_DEFS[0], timeMs);
  drawHills(ctx, cameraX * 0.2, '#D9A05B', 420);
  drawBarnSilhouette(ctx, cameraX * 0.45, 900, 300);
  drawFenceLine(ctx, cameraX * 0.7, 540);
  drawGround(ctx, STAGE_DEFS[0].ground, cameraX);
  drawPumpkinPatch(ctx, cameraX, 1500);
}

export function drawBarnBackground(ctx, cameraX, timeMs) {
  drawSky(ctx, STAGE_DEFS[1], timeMs);
  drawBarnInterior(ctx, cameraX);
  drawGround(ctx, STAGE_DEFS[1].ground, cameraX);
  drawHayBales(ctx, cameraX, 1200);
}

export function drawKitchenBackground(ctx, cameraX, timeMs) {
  drawSky(ctx, STAGE_DEFS[2], timeMs);
  drawKitchenWall(ctx, cameraX);
  drawCheckeredFloor(ctx, cameraX);
  drawWindowLight(ctx, cameraX, timeMs);
}

export function drawBackground(ctx, stageIndex, cameraX, timeMs) {
  if (stageIndex === 1) drawBarnBackground(ctx, cameraX, timeMs);
  else if (stageIndex === 2) drawKitchenBackground(ctx, cameraX, timeMs);
  else drawFarmyardBackground(ctx, cameraX, timeMs);
}

function drawSky(ctx, stage, timeMs) {
  const g = ctx.createLinearGradient(0, 0, 0, CANVAS_HEIGHT);
  g.addColorStop(0, stage.skyTop);
  g.addColorStop(1, stage.skyBottom);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
  // Low dawn sun, gently bobbing.
  const sunY = 120 + Math.sin(timeMs / 2400) * 6;
  ctx.fillStyle = PALETTE.cornGold;
  ellipse(ctx, 1080, sunY, 58, 58);
  ctx.fillStyle = PALETTE.cream;
  ellipse(ctx, 1080, sunY, 44, 44);
  // A few flat clouds.
  ctx.fillStyle = 'rgba(255, 243, 214, 0.85)';
  for (const [cx, cy, s] of [[220, 90, 1], [520, 150, 0.7], [820, 70, 0.85]]) {
    ellipse(ctx, cx, cy, 70 * s, 20 * s);
    ellipse(ctx, cx + 40 * s, cy + 6, 50 * s, 16 * s);
  }
}

function drawHills(ctx, offset, color, baseY) {
  ctx.fillStyle = color;
  for (let i = 0; i < 5; i++) {
    const x = ((i * 420 - offset) % 2100 + 2100) % 2100 - 200;
    ellipse(ctx, x, baseY + 130, 320, 130);
  }
}

function drawBarnSilhouette(ctx, offset, bx, by) {
  const x = bx - (offset % 1600);
  ctx.fillStyle = PALETTE.cranberry;
  ctx.fillRect(x, by, 260, 180);
  ctx.beginPath();
  ctx.moveTo(x - 20, by);
  ctx.lineTo(x + 130, by - 110);
  ctx.lineTo(x + 280, by);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = PALETTE.cream;
  ctx.fillRect(x + 100, by + 90, 60, 90);
  ctx.fillStyle = PALETTE.ink;
  ctx.font = 'bold 22px "Trebuchet MS", Verdana, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('MENU', x + 130, by + 40);
  ctx.textAlign = 'left';
}

function drawFenceLine(ctx, offset, y) {
  ctx.strokeStyle = PALETTE.woodBrown;
  ctx.lineWidth = 8;
  for (let i = 0; i < 10; i++) {
    const x = ((i * 160 - offset) % 1600 + 1600) % 1600 - 80;
    ctx.beginPath();
    ctx.moveTo(x, y - 46);
    ctx.lineTo(x, y + 14);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(0, y - 34);
  ctx.lineTo(CANVAS_WIDTH, y - 34);
  ctx.moveTo(0, y - 12);
  ctx.lineTo(CANVAS_WIDTH, y - 12);
  ctx.stroke();
}

function drawGround(ctx, color, cameraX) {
  ctx.fillStyle = color;
  ctx.fillRect(0, GROUND_Y, CANVAS_WIDTH, CANVAS_HEIGHT - GROUND_Y);
  ctx.fillStyle = 'rgba(0,0,0,0.12)';
  for (let i = 0; i < 24; i++) {
    const x = ((i * 97 - cameraX) % 1400 + 1400) % 1400 - 60;
    ellipse(ctx, x, GROUND_Y + 34 + (i % 3) * 34, 26, 7);
  }
}

function drawPumpkinPatch(ctx, cameraX, baseX) {
  for (let i = 0; i < 3; i++) {
    const x = baseX + i * 130 - (cameraX % 1400);
    ctx.fillStyle = PALETTE.orange;
    ellipse(ctx, x, GROUND_Y - 18, 34, 26);
    ctx.fillStyle = PALETTE.leafGreen;
    ctx.fillRect(x - 3, GROUND_Y - 52, 6, 14);
  }
}

function drawBarnInterior(ctx, cameraX) {
  ctx.fillStyle = '#6B4226';
  ctx.fillRect(0, 0, CANVAS_WIDTH, GROUND_Y);
  ctx.fillStyle = '#7A4A2B';
  for (let x = -((cameraX * 0.4) % 180); x < CANVAS_WIDTH; x += 180) {
    ctx.fillRect(x, 0, 26, GROUND_Y);
  }
  // Hanging lanterns, swaying gently.
  for (let i = 0; i < 4; i++) {
    const x = ((i * 340 - cameraX * 0.5) % 1400 + 1400) % 1400 - 60;
    ctx.strokeStyle = PALETTE.ink;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 90);
    ctx.stroke();
    ctx.fillStyle = PALETTE.cornGold;
    ellipse(ctx, x, 112, 22, 28);
    ctx.fillStyle = '#FFE9A8';
    ellipse(ctx, x, 112, 12, 18);
  }
}

function drawHayBales(ctx, cameraX, baseX) {
  for (let i = 0; i < 3; i++) {
    const x = baseX + i * 220 - (cameraX % 1500);
    ctx.fillStyle = PALETTE.cornGold;
    ellipse(ctx, x, GROUND_Y - 26, 66, 40);
    ctx.strokeStyle = '#B8860B';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(x, GROUND_Y - 26, 44, 26, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function drawKitchenWall(ctx, cameraX) {
  ctx.fillStyle = '#EFD9A7';
  ctx.fillRect(0, 0, CANVAS_WIDTH, GROUND_Y);
  ctx.fillStyle = 'rgba(217,160,91,0.5)';
  for (let x = -((cameraX * 0.3) % 200); x < CANVAS_WIDTH; x += 200) {
    ctx.fillRect(x, 0, 4, GROUND_Y);
  }
  // Hanging pots and pans, on cords from the ceiling.
  for (let i = 0; i < 4; i++) {
    const x = ((i * 300 - cameraX * 0.35) % 1300 + 1300) % 1300 - 40;
    ctx.strokeStyle = PALETTE.ink;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 78);
    ctx.stroke();
    ctx.fillStyle = '#4A4A4A';
    ellipse(ctx, x, 104, 28, 15);
    ctx.fillStyle = '#2B2B2B';
    ellipse(ctx, x, 100, 16, 7);
    ctx.strokeStyle = '#2B2B2B';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(x, 92, 12, Math.PI, 0);
    ctx.stroke();
  }
}

function drawCheckeredFloor(ctx, cameraX) {
  const size = 80;
  for (let row = 0; row < 2; row++) {
    for (let col = -1; col < 18; col++) {
      const x = col * size - (cameraX % size);
      const y = GROUND_Y + row * size;
      ctx.fillStyle = (row + col) % 2 === 0 ? PALETTE.kitchenFloorA : PALETTE.kitchenFloorB;
      ctx.fillRect(x, y, size, size);
    }
  }
}

function drawWindowLight(ctx, cameraX, timeMs) {
  // The kitchen window: the literal light at the end of Stage 3 (300 m).
  // It sits at a fixed world position, so it only appears as the run nears it.
  const x = 300 * PX_PER_M - cameraX;
  if (x < -160 || x > CANVAS_WIDTH + 40) return;
  const glow = 0.5 + Math.sin(timeMs / 900) * 0.12;
  ctx.fillStyle = `rgba(255, 243, 214, ${glow})`;
  ctx.fillRect(x, 60, 130, 180);
  ctx.strokeStyle = PALETTE.woodBrown;
  ctx.lineWidth = 10;
  ctx.strokeRect(x, 60, 130, 180);
  ctx.beginPath();
  ctx.moveTo(x + 65, 60);
  ctx.lineTo(x + 65, 240);
  ctx.moveTo(x, 150);
  ctx.lineTo(x + 130, 150);
  ctx.stroke();
  ctx.fillStyle = PALETTE.leafGreen;
  ctx.beginPath();
  ctx.moveTo(x + 10, 240);
  ctx.lineTo(x + 65, 150);
  ctx.lineTo(x + 120, 240);
  ctx.closePath();
  ctx.fill();
}

// Giblet the turkey: round body, fanned tail, red wattle, scrawny legs.
// `squash` stretches on takeoff and squashes on landing (comic timing).
export function drawTurkeySprite(ctx, turkey, screenX, timeMs, hidden) {
  const feetY = turkey.y;
  const bodyY = feetY - 30 * turkey.squash;
  const legSwing = turkey.grounded ? Math.sin(timeMs / 90) * 10 : 0;
  ctx.save();
  ctx.translate(screenX, 0);
  if (hidden) {
    // Tucked in a haystack: only the tail feathers show. Comic.
    ctx.fillStyle = PALETTE.orange;
    for (let i = -2; i <= 2; i++) {
      ctx.save();
      ctx.translate(-14 + i * 14, feetY - 26);
      ctx.rotate(i * 0.32);
      ellipse(ctx, 0, -16, 9, 22);
      ctx.restore();
    }
    ctx.restore();
    return;
  }
  // Legs, mid-stride.
  ctx.strokeStyle = PALETTE.cornGold;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(-8, bodyY + 18);
  ctx.lineTo(-8 + legSwing, feetY);
  ctx.moveTo(8, bodyY + 18);
  ctx.lineTo(8 - legSwing, feetY);
  ctx.stroke();
  // Fanned tail: seven feathers, alternating orange and cranberry.
  for (let i = -3; i <= 3; i++) {
    ctx.fillStyle = i % 2 === 0 ? PALETTE.orange : PALETTE.cranberry;
    ctx.save();
    ctx.translate(-16, bodyY - 6);
    ctx.rotate(i * 0.28 - 0.5);
    ellipse(ctx, 0, -30, 10, 30);
    ctx.restore();
  }
  // Body.
  ctx.fillStyle = '#8A5A30';
  ellipse(ctx, 0, bodyY, 34, 28 * turkey.squash);
  ctx.fillStyle = '#A9713F';
  ellipse(ctx, 6, bodyY + 4, 24, 18 * turkey.squash);
  // Wing.
  ctx.fillStyle = '#6B4226';
  ellipse(ctx, -4, bodyY + 2, 16, 12);
  // Head + beak + wattle.
  ctx.fillStyle = '#8A5A30';
  ellipse(ctx, 26, bodyY - 26, 14, 13);
  ctx.fillStyle = PALETTE.cornGold;
  ctx.beginPath();
  ctx.moveTo(38, bodyY - 28);
  ctx.lineTo(52, bodyY - 23);
  ctx.lineTo(38, bodyY - 19);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = PALETTE.cranberry;
  ellipse(ctx, 34, bodyY - 14, 5, 9);
  // Determined eye.
  ctx.fillStyle = PALETTE.white;
  ellipse(ctx, 30, bodyY - 30, 4, 4);
  ctx.fillStyle = PALETTE.ink;
  ellipse(ctx, 31, bodyY - 30, 2, 2);
  ctx.restore();
}

// Farmer Bramwell Crumb: tall, flat cap, apron, boots, pitchfork — and a
// carving knife in his hand when he is chasing. His hat flies off when he trips.
export function drawFarmerSprite(ctx, farmer, screenX, timeMs) {
  const feetY = GROUND_Y;
  const bob = farmer.state === 'CHASE' || farmer.state === 'CORNER'
    ? Math.abs(Math.sin(timeMs / 110)) * 6 : Math.sin(timeMs / 400) * 2;
  const tripped = timeMs < farmer.trippedUntil;
  ctx.save();
  ctx.translate(screenX, -bob);
  if (tripped) ctx.rotate(-0.25);
  const legSwing = farmer.state === 'PATROL' ? Math.sin(timeMs / 220) * 12 : Math.sin(timeMs / 90) * 16;
  // Boots and legs.
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.moveTo(-8, feetY - 70);
  ctx.lineTo(-8 + legSwing, feetY);
  ctx.moveTo(8, feetY - 70);
  ctx.lineTo(8 - legSwing, feetY);
  ctx.stroke();
  // Body + apron.
  ctx.fillStyle = '#3E6B8A';
  ctx.fillRect(-22, feetY - 128, 44, 62);
  ctx.fillStyle = PALETTE.cream;
  ctx.fillRect(-16, feetY - 120, 32, 54);
  ctx.fillStyle = PALETTE.cranberry;
  ctx.fillRect(-16, feetY - 120, 32, 8);
  // Arms: one holds the pitchfork, the other the knife when chasing.
  ctx.strokeStyle = '#3E6B8A';
  ctx.lineWidth = 9;
  ctx.beginPath();
  ctx.moveTo(-20, feetY - 116);
  ctx.lineTo(-38, feetY - 78);
  ctx.stroke();
  // Pitchfork.
  ctx.strokeStyle = '#8A8A8A';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(-38, feetY - 150);
  ctx.lineTo(-38, feetY - 70);
  ctx.stroke();
  for (const dx of [-8, 0, 8]) {
    ctx.beginPath();
    ctx.moveTo(-38 + dx, feetY - 150);
    ctx.lineTo(-38 + dx, feetY - 168);
    ctx.stroke();
  }
  if (farmer.state === 'CHASE' || farmer.state === 'CORNER') {
    ctx.beginPath();
    ctx.moveTo(20, feetY - 116);
    ctx.lineTo(44, feetY - 92);
    ctx.stroke();
    // Carving knife, glinting.
    ctx.fillStyle = '#D9D9D9';
    ctx.save();
    ctx.translate(46, feetY - 96);
    ctx.rotate(0.7);
    ctx.fillRect(-4, -34, 8, 44);
    ctx.restore();
    ctx.fillStyle = PALETTE.white;
    ellipse(ctx, 52, feetY - 128, 6, 6);
  }
  // Head.
  ctx.fillStyle = '#E8B88A';
  ellipse(ctx, 0, feetY - 146, 17, 18);
  // Moustache and angry brows.
  ctx.fillStyle = PALETTE.ink;
  ctx.fillRect(-12, feetY - 142, 24, 4);
  ctx.fillRect(-12, feetY - 158, 10, 4);
  ctx.fillRect(2, feetY - 158, 10, 4);
  // Flat cap — unless he tripped, when it flies off above him.
  ctx.fillStyle = PALETTE.leafGreen;
  if (tripped) {
    ellipse(ctx, -30, feetY - 210, 18, 7);
  } else {
    ellipse(ctx, 0, feetY - 160, 20, 8);
    ctx.fillRect(-20, feetY - 166, 40, 7);
  }
  ctx.restore();
}

// One hazard, drawn at its screen x. `now` drives the timed cycles.
export function drawHazard(ctx, hazard, screenX, now) {
  const top = GROUND_Y - hazard.height;
  ctx.save();
  if (hazard.type === 'oven') { drawOven(ctx, screenX, top, hazard); ctx.restore(); return; }
  if (hazard.type === 'knife') { drawCarvingKnife(ctx, screenX, top, hazard); ctx.restore(); return; }
  if (hazard.type === 'fence') {
    ctx.fillStyle = PALETTE.woodBrown;
    for (const dx of [6, 34]) ctx.fillRect(screenX + dx, top, 10, hazard.height);
    ctx.fillRect(screenX, top + 14, hazard.width, 10);
    ctx.fillRect(screenX, top + 48, hazard.width, 10);
  } else if (hazard.type === 'haybale') {
    ctx.fillStyle = PALETTE.cornGold;
    ellipse(ctx, screenX + 45, GROUND_Y - 30, 48, 34);
    ctx.strokeStyle = '#B8860B';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(screenX + 45, GROUND_Y - 30, 32, 22, 0, 0, Math.PI * 2);
    ctx.stroke();
  } else if (hazard.type === 'pumpkin') {
    ctx.fillStyle = PALETTE.orange;
    ellipse(ctx, screenX + 40, GROUND_Y - 20, 42, 28);
    ctx.fillStyle = PALETTE.leafGreen;
    ctx.fillRect(screenX + 37, top - 6, 6, 14);
  } else if (hazard.type === 'mud') {
    ctx.fillStyle = '#6B4A2F';
    ellipse(ctx, screenX + 60, GROUND_Y - 6, 60, 12);
    ctx.fillStyle = '#8A6A4A';
    ellipse(ctx, screenX + 40, GROUND_Y - 8, 22, 6);
  } else if (hazard.type === 'feedsack') {
    ctx.fillStyle = '#C8A06A';
    roundRect(ctx, screenX + 6, top, hazard.width - 12, hazard.height, 12);
    ctx.fill();
    ctx.strokeStyle = PALETTE.ink;
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = PALETTE.cranberry;
    ctx.font = 'bold 20px "Trebuchet MS", Verdana, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('FEED', screenX + 40, top + 60);
    ctx.textAlign = 'left';
  } else if (hazard.type === 'lantern') {
    ctx.save();
    ctx.translate(screenX + 30, 0);
    ctx.rotate(hazard.swingAngle * 0.5);
    ctx.strokeStyle = PALETTE.ink;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(0, top - 60);
    ctx.lineTo(0, top + 10);
    ctx.stroke();
    ctx.fillStyle = PALETTE.cornGold;
    ellipse(ctx, 0, top + 34, 24, 30);
    ctx.fillStyle = '#FFE9A8';
    ellipse(ctx, 0, top + 34, 13, 19);
    ctx.restore();
  } else if (hazard.type === 'cat') {
    ctx.fillStyle = '#4A4A4A';
    if (hazard.phase === 'pounce') {
      ellipse(ctx, screenX + 45, GROUND_Y - 26, 46, 24);
      ctx.beginPath();
      ctx.moveTo(screenX + 80, GROUND_Y - 30);
      ctx.lineTo(screenX + 96, GROUND_Y - 44);
      ctx.lineTo(screenX + 92, GROUND_Y - 18);
      ctx.closePath();
      ctx.fill();
    } else {
      ellipse(ctx, screenX + 45, GROUND_Y - 16, 46, 18);
      ctx.beginPath();
      ctx.moveTo(screenX + 8, GROUND_Y - 26);
      ctx.lineTo(screenX + 14, GROUND_Y - 44);
      ctx.lineTo(screenX + 20, GROUND_Y - 26);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(screenX + 70, GROUND_Y - 26);
      ctx.lineTo(screenX + 76, GROUND_Y - 44);
      ctx.lineTo(screenX + 82, GROUND_Y - 26);
      ctx.closePath();
      ctx.fill();
    }
    if (hazard.phase === 'telegraph') {
      ctx.fillStyle = PALETTE.ink;
      ctx.font = 'bold 18px "Trebuchet MS", Verdana, sans-serif';
      ctx.fillText('mrrp!', screenX + 20, GROUND_Y - 70);
    }
  } else if (hazard.type === 'rollingpin') {
    ctx.fillStyle = '#D9B98A';
    ctx.save();
    ctx.translate(screenX + 45, GROUND_Y - 18);
    ctx.rotate(now / 300);
    roundRect(ctx, -45, -12, 90, 24, 12);
    ctx.fill();
    ctx.restore();
  } else if (hazard.type === 'pot') {
    ctx.fillStyle = '#3A3A3A';
    roundRect(ctx, screenX + 10, top, hazard.width - 20, hazard.height, 10);
    ctx.fill();
    if (hazard.phase === 'burst') {
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      for (let i = 0; i < 3; i++) {
        ellipse(ctx, screenX + 30 + i * 25, top - 18 - i * 8, 14, 18);
      }
    }
  }
  ctx.restore();
}

// The glowing oven: big, orange, its door opening and closing on a rhythm.
// Touching the hot open door burns; a closed door is cool and safe.
export function drawOven(ctx, screenX, top, hazard) {
  ctx.fillStyle = '#5A5A5A';
  roundRect(ctx, screenX, top, 170, 150, 12);
  ctx.fill();
  ctx.fillStyle = '#3A3A3A';
  ctx.fillRect(screenX + 20, top + 18, 130, 26);
  if (hazard.doorOpen) {
    ctx.fillStyle = '#FF7A1A';
    roundRect(ctx, screenX + 25, top + 56, 120, 80, 8);
    ctx.fill();
    ctx.fillStyle = '#FFD23E';
    roundRect(ctx, screenX + 40, top + 70, 90, 52, 6);
    ctx.fill();
    // Heat shimmer lines.
    ctx.strokeStyle = 'rgba(255,122,26,0.8)';
    ctx.lineWidth = 3;
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.moveTo(screenX + 45 + i * 35, top + 44);
      ctx.quadraticCurveTo(screenX + 55 + i * 35, top + 28, screenX + 45 + i * 35, top + 12);
      ctx.stroke();
    }
  } else {
    ctx.fillStyle = '#2B2B2B';
    roundRect(ctx, screenX + 25, top + 56, 120, 80, 8);
    ctx.fill();
    ctx.fillStyle = PALETTE.cream;
    ctx.font = 'bold 16px "Trebuchet MS", Verdana, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('OVEN — COOL', screenX + 85, top + 100);
    ctx.textAlign = 'left';
  }
}

// The carving knife: hangs above the path, glints before it swings down.
export function drawCarvingKnife(ctx, screenX, top, hazard) {
  const pivotX = screenX + 20;
  const angle = hazard.phase === 'swing' ? 1.1 : hazard.phase === 'telegraph' ? -0.25 : -0.9;
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(pivotX, 0);
  ctx.lineTo(pivotX, top + 40);
  ctx.stroke();
  ctx.save();
  ctx.translate(pivotX, top + 40);
  ctx.rotate(angle);
  ctx.fillStyle = '#E8E8E8';
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-10, 0);
  ctx.lineTo(10, 0);
  ctx.lineTo(4, 150);
  ctx.lineTo(-4, 150);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#7A4A2B';
  ctx.fillRect(-11, -26, 22, 28);
  ctx.restore();
  if (hazard.phase === 'telegraph') {
    // The glint star: the fair warning before the swing.
    const gx = pivotX + 40;
    const gy = top + 60;
    ctx.fillStyle = PALETTE.cornGold;
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      const r = i % 2 === 0 ? 24 : 9;
      ctx.lineTo(gx + Math.cos(a) * r, gy + Math.sin(a) * r);
    }
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = PALETTE.white;
    ellipse(ctx, gx, gy, 7, 7);
  }
}

export function drawHaystack(ctx, screenX) {
  ctx.fillStyle = PALETTE.cornGold;
  ctx.beginPath();
  ctx.moveTo(screenX - 10, GROUND_Y);
  ctx.quadraticCurveTo(screenX + 45, GROUND_Y - 130, screenX + 100, GROUND_Y);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#B8860B';
  ctx.lineWidth = 3;
  for (let i = 0; i < 4; i++) {
    ctx.beginPath();
    ctx.moveTo(screenX + 10 + i * 20, GROUND_Y - 20 - i * 8);
    ctx.lineTo(screenX + 20 + i * 20, GROUND_Y - 70 - i * 6);
    ctx.stroke();
  }
}

export function drawCorn(ctx, screenX, y, taken) {
  if (taken) return;
  ctx.fillStyle = PALETTE.cornGold;
  ellipse(ctx, screenX, y, 12, 20);
  ctx.fillStyle = PALETTE.leafGreen;
  ctx.beginPath();
  ctx.moveTo(screenX - 10, y + 8);
  ctx.lineTo(screenX, y + 26);
  ctx.lineTo(screenX + 10, y + 8);
  ctx.closePath();
  ctx.fill();
}

export function drawGoldenFeather(ctx, screenX, y, taken, timeMs) {
  if (taken) return;
  const bob = Math.sin(timeMs / 300) * 5;
  ctx.fillStyle = PALETTE.cornGold;
  ctx.save();
  ctx.translate(screenX, y + bob);
  ctx.rotate(0.5);
  ellipse(ctx, 0, 0, 8, 22);
  ctx.restore();
  ctx.fillStyle = PALETTE.white;
  ellipse(ctx, screenX, y + bob - 4, 4, 10);
}

export function drawSpeechBubble(ctx, x, y, text) {
  ctx.font = 'bold 26px "Trebuchet MS", Verdana, sans-serif';
  const w = ctx.measureText(text).width + 28;
  ctx.fillStyle = PALETTE.cream;
  roundRect(ctx, x - w / 2, y - 44, w, 40, 12);
  ctx.fill();
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x - 8, y - 4);
  ctx.lineTo(x + 8, y - 4);
  ctx.lineTo(x, y + 12);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = PALETTE.ink;
  ctx.textAlign = 'center';
  ctx.fillText(text, x, y - 16);
  ctx.textAlign = 'left';
}

export function drawRedVignette(ctx, alpha) {
  if (alpha <= 0) return;
  const g = ctx.createRadialGradient(640, 360, 240, 640, 360, 720);
  g.addColorStop(0, 'rgba(217,43,43,0)');
  g.addColorStop(1, `rgba(217,43,43,${alpha})`);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
}
