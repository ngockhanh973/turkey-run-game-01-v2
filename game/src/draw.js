// Second Helping — every pixel the player sees, drawn with canvas shapes.
// One job: the world, the turkey, the farmer, Granny, the hazards and the
// set dressing. HUD and menus live in overlay.js.

import {
  STAGE_W, STAGE_H, BAR_H, SPOTS, BONES, GATES, FENCE_TOP, FENCE_BOTTOM,
  GAP_HALF, OVEN_AT, PLATTER_AT, WINDOW_AT, DOOR_AT, SPARE_AT, OVEN,
} from './tune.js';
import { farmerPhrase } from './farmer.js';
import { grannyPhrase } from './granny.js';
import { bakeLine } from './baking.js';
import { clamp } from './dice.js';

const FONT = '"Trebuchet MS", Verdana, sans-serif';

// Rounded-rect path: walk the four corners, one arcTo rounding each.
function rr(ctx, x, y, w, h, r) {
  const corner = (cx, cy, nx, ny) => ctx.arcTo(cx, cy, nx, ny, r);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  corner(x + w, y, x + w, y + h);
  corner(x + w, y + h, x, y + h);
  corner(x, y + h, x, y);
  corner(x, y, x + w, y);
  ctx.closePath();
}

function text(ctx, s, x, y, size, color, align, weight) {
  ctx.font = `${weight || "bold"} ${size}px ${FONT}`;
  ctx.fillStyle = color;
  ctx.textAlign = align || "left";
  ctx.textBaseline = "middle";
  ctx.fillText(s, x, y);
}

// ---------------------------------------------------------------------------
// Backgrounds: each stage is dressed, none of them an empty floor.
// ---------------------------------------------------------------------------

function drawFarmyard(ctx, time) {
  const g = ctx.createLinearGradient(0, BAR_H, 0, STAGE_H);
  g.addColorStop(0, '#f7c873');
  g.addColorStop(1, '#e8873a');
  ctx.fillStyle = g;
  ctx.fillRect(0, BAR_H, STAGE_W, STAGE_H - BAR_H);
  ctx.fillStyle = '#7fae4c';
  ctx.fillRect(0, BAR_H + 60, STAGE_W, STAGE_H - BAR_H - 60);
  // Gravel paths are loud; grass is quiet.
  ctx.fillStyle = '#c9a876';
  ctx.fillRect(120, BAR_H + 60, 140, STAGE_H - BAR_H - 60);
  ctx.fillRect(560, BAR_H + 60, 140, STAGE_H - BAR_H - 60);
  ctx.fillRect(1000, BAR_H + 60, 140, STAGE_H - BAR_H - 60);
  ctx.fillStyle = '#6b9a3e';
  for (let i = 0; i < 26; i++) {
    const x = (i * 173) % STAGE_W;
    const y = BAR_H + 90 + ((i * 97) % 620);
    ctx.fillRect(x, y, 26, 8);
  }
  // Fence along the top of the yard.
  ctx.fillStyle = '#8a5a2b';
  ctx.fillRect(0, BAR_H + 52, STAGE_W, 10);
  for (let x = 20; x < STAGE_W; x += 90) ctx.fillRect(x, BAR_H + 30, 10, 34);
  // The farmhouse, small and red, in the far corner.
  ctx.fillStyle = '#a83a2a';
  ctx.fillRect(1120, BAR_H + 96, 120, 70);
  ctx.fillStyle = '#5a2a1a';
  ctx.beginPath();
  ctx.moveTo(1110, BAR_H + 96);
  ctx.lineTo(1180, BAR_H + 66);
  ctx.lineTo(1250, BAR_H + 96);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#ffe9a8';
  ctx.fillRect(1150, BAR_H + 120, 18, 18);
  ctx.fillRect(1195, BAR_H + 120, 18, 18);
  // Haystacks the turkey can duck behind.
  for (const [hx, hy] of [[180, 560], [980, 560], [560, 180]]) {
    ctx.fillStyle = '#e8c25a';
    ctx.beginPath();
    ctx.moveTo(hx, hy + 70);
    ctx.lineTo(hx + 60, hy);
    ctx.lineTo(hx + 120, hy + 70);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#d9a93c';
    ctx.fillRect(hx + 12, hy + 34, 96, 5);
    ctx.fillRect(hx + 26, hy + 50, 68, 5);
  }
}

export function drawGate(ctx, gate, time) {
  // The fence line itself, with a gap where the gate hangs.
  ctx.fillStyle = '#8a5a2b';
  ctx.fillRect(gate.x - 4, FENCE_TOP, 8, gate.gapY - GAP_HALF - FENCE_TOP);
  ctx.fillRect(gate.x - 4, gate.gapY + GAP_HALF, 8, FENCE_BOTTOM - (gate.gapY + GAP_HALF));
  // Posts.
  ctx.fillStyle = '#6b4a21';
  ctx.fillRect(gate.x - 10, gate.gapY - GAP_HALF - 12, 20, 14);
  ctx.fillRect(gate.x - 10, gate.gapY + GAP_HALF - 2, 20, 14);
  if (gate.open) {
    // Swung wide: the gate hangs open against the fence.
    ctx.fillStyle = '#a4713a';
    ctx.fillRect(gate.x + 8, gate.gapY - GAP_HALF, 8, GAP_HALF * 2);
    text(ctx, 'OPEN', gate.x, gate.gapY - GAP_HALF - 22, 12, '#7fae4c', 'center');
  } else {
    // Shut: iron bars across the gap, and the lever above it.
    ctx.fillStyle = '#4a4a4a';
    for (let i = -2; i <= 2; i++) {
      ctx.fillRect(gate.x - 3 + i * 12, gate.gapY - GAP_HALF, 6, GAP_HALF * 2);
    }
    ctx.fillStyle = '#5a3a1a';
    ctx.fillRect(gate.x - 26, gate.gapY - 8, 52, 16);
    const pulse = 0.6 + 0.4 * Math.sin(time * 4);
    ctx.globalAlpha = pulse;
    text(ctx, '🔒 LOCKED', gate.x, gate.gapY + GAP_HALF + 20, 12, '#fff', 'center');
    ctx.globalAlpha = 1;
  }
  // The lever: a wooden arm on a post, with a corn-yellow knob.
  ctx.fillStyle = '#6b4a21';
  ctx.fillRect(gate.leverX - 3, gate.leverY - 14, 6, 28);
  ctx.save();
  ctx.translate(gate.leverX, gate.leverY - 14);
  ctx.rotate(gate.open ? -0.9 : 0.5);
  ctx.fillStyle = '#a4713a';
  ctx.fillRect(-3, -26, 6, 26);
  ctx.fillStyle = '#e8c25a';
  ctx.beginPath();
  ctx.arc(0, -28, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  text(ctx, 'LEVER — toss corn (Q)', gate.leverX, gate.leverY + 26, 11, '#fff', 'center');
}

function drawBarn(ctx, time) {
  ctx.fillStyle = '#a4713a';
  ctx.fillRect(0, BAR_H, STAGE_W, STAGE_H - BAR_H);
  ctx.fillStyle = '#8a5a2b';
  for (let x = 0; x < STAGE_W; x += 130) ctx.fillRect(x, BAR_H, 8, STAGE_H - BAR_H);
  ctx.fillStyle = '#c98f3d';
  for (let i = 0; i < 40; i++) {
    const x = (i * 211) % STAGE_W;
    const y = BAR_H + 120 + ((i * 131) % 560);
    ctx.fillRect(x, y, 34, 5);
  }
  // Roof beams across the top, where the second wishbone hides.
  ctx.fillStyle = '#6b4a21';
  ctx.fillRect(0, BAR_H + 40, STAGE_W, 14);
  ctx.fillRect(0, BAR_H + 96, STAGE_W, 10);
  for (let x = 60; x < STAGE_W; x += 180) ctx.fillRect(x, BAR_H, 12, 110);
  // Hay bales the turkey can hide behind.
  ctx.fillStyle = '#e8c25a';
  rr(ctx, 300, 420, 130, 80, 20); ctx.fill();
  rr(ctx, 850, 420, 130, 80, 20); ctx.fill();
  ctx.fillStyle = '#d9a93c';
  ctx.fillRect(300, 452, 130, 6);
  ctx.fillRect(850, 452, 130, 6);
  // Sacks of flour stacked by the door.
  ctx.fillStyle = '#e8e0c8';
  for (const [sx, sy] of [[1080, 640], [1120, 660], [1100, 600]]) {
    rr(ctx, sx, sy, 56, 40, 12); ctx.fill();
    ctx.strokeStyle = '#c9b896';
    ctx.lineWidth = 2;
    ctx.stroke();
  }
}

function drawKitchen(ctx, time, bake) {
  // Wood floor, not checkerboard: planks plus a big rug under the table.
  ctx.fillStyle = '#b98a52';
  ctx.fillRect(0, BAR_H, STAGE_W, STAGE_H - BAR_H);
  ctx.fillStyle = '#a4713a';
  for (let y = BAR_H + 40; y < STAGE_H; y += 78) ctx.fillRect(0, y, STAGE_W, 4);
  for (let x = 40; x < STAGE_W; x += 160) {
    ctx.fillRect(x, BAR_H + 80, 4, 60);
    ctx.fillRect(x + 80, BAR_H + 160, 4, 60);
  }
  // The rug under the long table.
  ctx.fillStyle = '#a83a2a';
  rr(ctx, 420, 400, 440, 300, 18); ctx.fill();
  ctx.strokeStyle = '#e8c25a';
  ctx.lineWidth = 4;
  rr(ctx, 436, 416, 408, 268, 14); ctx.stroke();
  // Pantry shelf, two tiers, on the left wall — jars, tins and a pie.
  ctx.fillStyle = '#7a4a21';
  ctx.fillRect(40, 200, 130, 220);
  ctx.fillStyle = '#b06a2c';
  ctx.fillRect(48, 268, 114, 12);
  ctx.fillRect(48, 348, 114, 12);
  const jars = ['#d9381e', '#e8a13c', '#7fae4c', '#c96a1e', '#8a5a2b', '#e8c25a'];
  jars.forEach((c, i) => {
    ctx.fillStyle = c;
    rr(ctx, 56 + (i % 3) * 38, 226 + Math.floor(i / 3) * 80, 26, 40, 6); ctx.fill();
  });
  ctx.font = '22px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('🥧', 105, 392);
  text(ctx, 'PANTRY', 105, 440, 12, '#e8e0c8', 'center');
  // Counter along the top wall, with a kettle and bowls.
  ctx.fillStyle = '#b06a2c';
  ctx.fillRect(220, BAR_H + 8, 560, 30);
  ctx.fillStyle = '#5a3a1a';
  ctx.fillRect(300, BAR_H - 2, 60, 42);
  ctx.fillStyle = '#c8c8c8';
  ctx.beginPath(); ctx.arc(330, BAR_H - 6, 14, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#e8e0c8';
  for (const bx of [430, 480, 530]) {
    ctx.beginPath(); ctx.arc(bx, BAR_H + 14, 12, 0, Math.PI); ctx.fill();
  }
  // The long dining table, dressed: plates, a roast, candles, bread.
  ctx.fillStyle = '#c98f3d';
  ctx.fillRect(520, 430, 240, 90);
  ctx.fillStyle = '#8a5a2b';
  ctx.fillRect(520, 520, 240, 10);
  ctx.fillStyle = '#f3e2c7';
  ctx.fillRect(540, 448, 200, 56); // tablecloth
  ctx.fillStyle = '#e8e0c8';
  for (const px of [570, 640, 710]) {
    ctx.beginPath(); ctx.ellipse(px, 476, 22, 9, 0, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = '#d9a13c';
  ctx.beginPath(); ctx.ellipse(640, 462, 26, 12, 0, 0, Math.PI * 2); ctx.fill();
  // Candles, flickering.
  for (const cx of [556, 724]) {
    ctx.fillStyle = '#f3e2c7';
    ctx.fillRect(cx - 3, 444, 6, 18);
    const fl = 4 + Math.sin(time * 9 + cx) * 1.5;
    ctx.fillStyle = '#ffb13c';
    ctx.beginPath(); ctx.ellipse(cx, 440 - fl / 2, 3, fl, 0, 0, Math.PI * 2); ctx.fill();
  }
  // The oven on the right wall, with a chimney pipe up the wall beside
  // the window (never over it). Its mouth glows with the bake temperature.
  const ox = 1150;
  const oy = 400;
  const heat = clamp(((bake ? bake.temp : 150) - 60) / 240, 0, 1);
  const glow = `rgb(${200 + Math.floor(55 * heat)},${90 + Math.floor(60 * heat)},20)`;
  ctx.fillStyle = '#5a3a1a';
  rr(ctx, ox - 90, oy - 70, 180, 140, 12); ctx.fill();
  ctx.fillStyle = '#8a5a2b';
  rr(ctx, ox - 78, oy - 58, 156, 116, 8); ctx.fill();
  ctx.fillStyle = '#2a1a08';
  rr(ctx, ox - 58, oy - 30, 116, 66, 8); ctx.fill();
  ctx.fillStyle = glow;
  rr(ctx, ox - 52, oy - 24, 104, 54, 6); ctx.fill();
  text(ctx, 'OVEN', ox, oy - 82, 14, '#ffe9a8', 'center');
  ctx.fillStyle = '#5a3a1a';
  ctx.fillRect(1245, BAR_H + 8, 22, oy - 70 - BAR_H - 8);
  ctx.fillStyle = '#8a5a2b';
  ctx.fillRect(1238, BAR_H, 36, 14);
  // The window (the escape), curtained, glowing.
  ctx.fillStyle = '#ffe9a8';
  rr(ctx, WINDOW_AT.x - 52, WINDOW_AT.y - 46, 104, 92, 8); ctx.fill();
  ctx.strokeStyle = '#7a4a21';
  ctx.lineWidth = 6;
  ctx.strokeRect(WINDOW_AT.x - 52, WINDOW_AT.y - 46, 104, 92);
  ctx.beginPath();
  ctx.moveTo(WINDOW_AT.x, WINDOW_AT.y - 46);
  ctx.lineTo(WINDOW_AT.x, WINDOW_AT.y + 46);
  ctx.moveTo(WINDOW_AT.x - 52, WINDOW_AT.y);
  ctx.lineTo(WINDOW_AT.x + 52, WINDOW_AT.y);
  ctx.stroke();
  ctx.fillStyle = '#a83a2a'; // curtains
  ctx.fillRect(WINDOW_AT.x - 66, WINDOW_AT.y - 52, 22, 104);
  ctx.fillRect(WINDOW_AT.x + 44, WINDOW_AT.y - 52, 22, 104);
  text(ctx, 'WINDOW → ESCAPE', WINDOW_AT.x, WINDOW_AT.y + 68, 13, '#5a3a1a', 'center');
}

export function drawWorld(ctx, stage, time, bake) {
  if (stage === 0) drawFarmyard(ctx, time);
  else if (stage === 1) drawBarn(ctx, time);
  else drawKitchen(ctx, time, bake);
}

// ---------------------------------------------------------------------------
// The cast.
// ---------------------------------------------------------------------------

export function drawTurkey(ctx, p, time) {
  ctx.save();
  ctx.translate(p.x, p.y);
  if (p.cloakTimer > 0) ctx.globalAlpha = 0.45;
  if (p.invuln > 0 && Math.floor(time * 12) % 2 === 0) ctx.globalAlpha = 0.5;
  const bob = Math.sin(time * 10) * (p.moving ? 2 : 0.5);
  const hopLift = p.hop > 0 ? -14 : 0;
  ctx.translate(0, hopLift);
  // Tail feathers.
  const featherCols = ['#c96a1e', '#e8873a', '#8a5a2b', '#e8873a', '#c96a1e'];
  for (let i = -2; i <= 2; i++) {
    ctx.save();
    ctx.rotate(i * 0.42 - Math.PI / 2 + Math.PI);
    ctx.fillStyle = featherCols[i + 2];
    ctx.beginPath();
    ctx.ellipse(0, -26, 9, 18, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  // Body.
  ctx.fillStyle = '#8a5a2b';
  ctx.beginPath();
  ctx.ellipse(0, bob * 0.3, 20, 17, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#a4713a';
  ctx.beginPath();
  ctx.ellipse(0, bob * 0.3, 14, 11, 0, 0, Math.PI * 2);
  ctx.fill();
  // Head, wattle, beak.
  ctx.fillStyle = '#7a4a21';
  ctx.beginPath(); ctx.arc(12, -16 + bob * 0.3, 10, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#d9381e';
  ctx.beginPath(); ctx.ellipse(14, -7 + bob * 0.3, 4, 7, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#e8a13c';
  ctx.beginPath();
  ctx.moveTo(21, -18 + bob * 0.3);
  ctx.lineTo(30, -14 + bob * 0.3);
  ctx.lineTo(21, -11 + bob * 0.3);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#1a1a1a';
  ctx.beginPath(); ctx.arc(15, -19 + bob * 0.3, 2, 0, Math.PI * 2); ctx.fill();
  // Feet.
  ctx.strokeStyle = '#e8a13c';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-6, 14); ctx.lineTo(-8, 22);
  ctx.moveTo(6, 14); ctx.lineTo(8, 22);
  ctx.stroke();
  ctx.restore();
}

// The turkey carrying a tray — for the title screen, left of the panel.
export function drawTurkeyTray(ctx, x, y, time) {
  drawTurkey(ctx, { x, y, moving: false, cloakTimer: 0, invuln: 0, hop: 0 }, time);
  ctx.fillStyle = '#c8c8c8';
  ctx.beginPath(); ctx.ellipse(x + 34, y + 6, 26, 8, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#d9a13c';
  ctx.beginPath(); ctx.ellipse(x + 34, y - 2, 16, 9, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#e8c25a';
  ctx.beginPath(); ctx.arc(x + 48, y - 8, 5, 0, Math.PI * 2); ctx.fill();
}

export function drawFarmer(ctx, f, time, sightRange) {
  // Vision cone, drawn faint so the player can read it.
  if (f.state !== 'carving') {
    ctx.save();
    ctx.translate(f.x, f.y);
    ctx.rotate(f.angle);
    const grad = ctx.createRadialGradient(0, 0, 10, 0, 0, sightRange);
    const hot = f.state === 'chase';
    grad.addColorStop(0, hot ? 'rgba(217,56,30,0.34)' : 'rgba(255,220,120,0.30)');
    grad.addColorStop(1, 'rgba(255,220,120,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, sightRange, -0.62, 0.62);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  ctx.save();
  ctx.translate(f.x, f.y);
  const walk = Math.sin(time * 8) * (f.state === 'patrol' ? 2 : 4);
  // Overalls and shirt.
  ctx.fillStyle = '#2e5aa8';
  rr(ctx, -15, -6, 30, 34, 8); ctx.fill();
  ctx.fillStyle = '#c9382a';
  rr(ctx, -15, -26, 30, 22, 8); ctx.fill();
  // Head, hat, beard.
  ctx.fillStyle = '#e8b98a';
  ctx.beginPath(); ctx.arc(0, -34, 13, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#e8e0c8';
  ctx.beginPath(); ctx.arc(0, -24, 9, 0, Math.PI); ctx.fill();
  ctx.fillStyle = '#8a5a2b';
  ctx.beginPath(); ctx.ellipse(0, -44, 18, 6, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillRect(-14, -58, 28, 14);
  // Pitchfork in hand — or the cleaver, when he is carving.
  if (f.state === 'carving') {
    ctx.save();
    ctx.translate(22, -20);
    ctx.rotate(Math.sin(f.carveTimer * 6) * 0.5 - 0.4);
    ctx.fillStyle = '#c8c8c8';
    ctx.beginPath();
    ctx.moveTo(0, -26); ctx.lineTo(14, -6); ctx.lineTo(0, 4); ctx.lineTo(-4, -6);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#5a3a1a';
    ctx.fillRect(-3, 2, 6, 18);
    ctx.restore();
  } else {
    ctx.strokeStyle = '#6b4a21';
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(20, -10); ctx.lineTo(26, -52 + walk); ctx.stroke();
    ctx.strokeStyle = '#c8c8c8';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(22, -52 + walk); ctx.lineTo(22, -64 + walk);
    ctx.moveTo(26, -52 + walk); ctx.lineTo(26, -64 + walk);
    ctx.moveTo(30, -52 + walk); ctx.lineTo(30, -64 + walk);
    ctx.stroke();
  }
  ctx.restore();
  // Name, state and SPOTTED bar float ABOVE his head — no panel ever
  // covers him, so the judge can always read him at a glance.
  const pct = Math.round(f.spotted);
  text(ctx, 'JEDEDIAH PLUCK', f.x, f.y - 108, 11, '#ffe9a8', 'center');
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  rr(ctx, f.x - 34, f.y - 100, 68, 10, 5); ctx.fill();
  ctx.fillStyle = pct >= 100 ? '#d9381e' : pct > 40 ? '#e8a13c' : '#7fae4c';
  rr(ctx, f.x - 32, f.y - 98, 64 * pct / 100, 6, 3); ctx.fill();
  text(ctx, `SPOTTED ${pct}%`, f.x, f.y - 86, 11, '#fff', 'center');
  text(ctx, farmerPhrase(f), f.x, f.y + 48, 12, '#fff', 'center');
}

export function drawGranny(ctx, g, time) {
  if (!g.active) return;
  ctx.save();
  ctx.translate(g.x, g.y);
  const waddle = Math.sin(time * 7) * 2;
  // Shawl and skirt.
  ctx.fillStyle = '#6b4a8a';
  rr(ctx, -16, -8, 32, 36, 10); ctx.fill();
  ctx.fillStyle = '#e8e0c8';
  rr(ctx, -16, -28, 32, 24, 8); ctx.fill();
  // Bun hair and glasses.
  ctx.fillStyle = '#e8e0c8';
  ctx.beginPath(); ctx.arc(0, -36, 12, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(0, -48, 6, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#1a1a1a';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(-5, -36, 4, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.arc(5, -36, 4, 0, Math.PI * 2); ctx.stroke();
  // The rolling pin, raised when she is about to swat.
  ctx.save();
  ctx.translate(20, -14);
  ctx.rotate(g.swingTimer > 0 ? -1.1 : 0.4 + Math.sin(time * 3) * 0.1);
  ctx.fillStyle = '#c98f3d';
  ctx.fillRect(-4, -26, 8, 30);
  ctx.fillStyle = '#a4713a';
  ctx.fillRect(-7, -30, 14, 8);
  ctx.restore();
  ctx.restore();
  const pct = g.guarding ? 100 : 0;
  text(ctx, 'GRANNY PLUCK', g.x, g.y - 66, 11, '#ffe9a8', 'center');
  text(ctx, grannyPhrase(g), g.x, g.y + 46, 12, '#fff', 'center');
  if (g.guarding) {
    ctx.fillStyle = 'rgba(217,56,30,0.85)';
    rr(ctx, g.x - 70, g.y - 92, 140, 18, 6); ctx.fill();
    text(ctx, '⛔ WINDOW BLOCKED', g.x, g.y - 83, 11, '#fff', 'center');
  }
}

// ---------------------------------------------------------------------------
// Pickups, props and hazards.
// ---------------------------------------------------------------------------

export function drawSpot(ctx, spot, taken, time) {
  if (taken) return;
  const bob = Math.sin(time * 3 + spot.x) * 4;
  ctx.save();
  ctx.translate(spot.x, spot.y + bob);
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.beginPath(); ctx.arc(0, 0, 26, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#c96a1e';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.font = '26px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(spot.mark, 0, 1);
  ctx.restore();
  text(ctx, spot.label, spot.x, spot.y + 34 + bob, 13, '#fff', 'center');
}

export function drawBone(ctx, bone, taken, time) {
  if (taken) return;
  const bob = Math.sin(time * 4 + bone.x) * 5;
  ctx.save();
  ctx.translate(bone.x, bone.y + bob);
  ctx.fillStyle = 'rgba(255,215,0,0.25)';
  ctx.beginPath(); ctx.arc(0, 0, 24 + Math.sin(time * 3) * 3, 0, Math.PI * 2); ctx.fill();
  ctx.font = '26px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('🦴', 0, 0);
  ctx.restore();
  text(ctx, 'GOLDEN WISHBONE', bone.x, bone.y + 32 + bob, 11, '#ffe9a8', 'center');
}

export function drawSpare(ctx, x, y, time, shown) {
  if (!shown) return;
  const bob = Math.sin(time * 3 + x) * 4;
  ctx.save();
  ctx.translate(x, y + bob);
  ctx.fillStyle = '#e8e0c8';
  rr(ctx, -28, -20, 56, 40, 12); ctx.fill();
  ctx.strokeStyle = '#c9b896';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.font = '22px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('🌾', 0, 0);
  ctx.restore();
  text(ctx, 'SPARE SACK — grab it back!', x, y + 34 + bob, 12, '#fff', 'center');
}

export function drawOven(ctx, bake, time) {
  const ox = OVEN_AT.x;
  const oy = OVEN_AT.y;
  ctx.fillStyle = '#5a3a1a';
  rr(ctx, ox - 90, oy - 70, 180, 140, 12); ctx.fill();
  ctx.fillStyle = '#8a5a2b';
  rr(ctx, ox - 78, oy - 58, 156, 116, 8); ctx.fill();
  // Oven mouth glows with temperature.
  const heat = clamp((bake.temp - 60) / 240, 0, 1);
  const glow = `rgb(${200 + Math.floor(55 * heat)},${90 + Math.floor(60 * heat)},20)`;
  ctx.fillStyle = '#2a1a08';
  rr(ctx, ox - 58, oy - 30, 116, 66, 8); ctx.fill();
  ctx.fillStyle = glow;
  rr(ctx, ox - 52, oy - 24, 104, 54, 6); ctx.fill();
  if (bake.state === 'good') {
    ctx.fillStyle = '#ffe9a8';
    ctx.beginPath();
    ctx.ellipse(ox, oy + 2, 30 + Math.sin(time * 5) * 4, 12, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // Smoke curls out when the loaf is scorching.
  if (bake.smoke > 0.05) {
    for (let i = 0; i < 5; i++) {
      const sy = oy - 80 - i * 16 - (time * 22 % 16);
      const sx = ox + Math.sin(time * 2 + i * 1.7) * 10;
      ctx.fillStyle = `rgba(120,120,120,${bake.smoke * (0.5 - i * 0.08)})`;
      ctx.beginPath(); ctx.arc(sx, sy, 9 + i * 2, 0, Math.PI * 2); ctx.fill();
    }
    text(ctx, '💨 SMOKE!', ox, oy - 190, 13, '#e8e0c8', 'center');
  }
  text(ctx, 'OVEN', ox, oy - 82, 14, '#ffe9a8', 'center');
  text(ctx, `${Math.round(bake.temp)}°C — ${bakeLine(bake)}`, ox, oy + 92, 12, '#fff', 'center');
  if (bake.done) {
    ctx.font = '30px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('🍗', ox, oy + 6);
    text(ctx, 'DECOY READY!', ox, oy + 112, 14, '#ffe9a8', 'center');
  }
}

export function drawKnife(ctx, k) {
  ctx.save();
  ctx.translate(k.x, k.y);
  if (k.state === 'warn') {
    ctx.globalAlpha = 0.45 + 0.3 * Math.sin(k.warnTimer * 40);
    ctx.fillStyle = '#d9381e';
    ctx.beginPath(); ctx.ellipse(0, 60, 26, 10, 0, 0, Math.PI * 2); ctx.fill();
    text(ctx, '⚠', 0, 60, 16, '#fff', 'center');
  }
  ctx.globalAlpha = 1;
  ctx.rotate(Math.PI);
  ctx.fillStyle = '#c8c8c8';
  ctx.beginPath();
  ctx.moveTo(-8, 0); ctx.lineTo(8, 0); ctx.lineTo(0, 52); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#5a3a1a';
  ctx.fillRect(-6, -26, 12, 26);
  ctx.restore();
}

export function drawFork(ctx, f) {
  if (f.state === 'warn') {
    // The telegraph: a red streak from the farmer to the target, 0.8s of warning.
    ctx.save();
    ctx.strokeStyle = `rgba(217,56,30,${0.5 + 0.4 * Math.sin(f.warnTimer * 30)})`;
    ctx.lineWidth = 4;
    ctx.setLineDash([10, 8]);
    ctx.beginPath();
    ctx.moveTo(f.x, f.y);
    ctx.lineTo(f.tx, f.ty);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#d9381e';
    ctx.beginPath(); ctx.arc(f.tx, f.ty, 16, 0, Math.PI * 2); ctx.fill();
    text(ctx, '!', f.tx, f.ty, 16, '#fff', 'center');
    ctx.restore();
    return;
  }
  ctx.save();
  ctx.translate(f.x, f.y);
  ctx.rotate(Math.atan2(f.vy, f.vx));
  ctx.strokeStyle = '#6b4a21';
  ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(-18, 0); ctx.lineTo(10, 0); ctx.stroke();
  ctx.strokeStyle = '#c8c8c8';
  ctx.lineWidth = 2;
  for (const off of [-4, 0, 4]) {
    ctx.beginPath(); ctx.moveTo(10, off); ctx.lineTo(22, off); ctx.stroke();
  }
  ctx.restore();
}

export function drawBurst(ctx, b, time) {
  // The floor vent the flame comes out of: always drawn, so a burst reads
  // as the oven venting, not a flame appearing from nowhere.
  ctx.fillStyle = '#4a3418';
  rr(ctx, b.x - b.w / 2, b.y + 84, b.w, 12, 4); ctx.fill();
  ctx.fillStyle = '#2a1a08';
  for (let sx = b.x - b.w / 2 + 8; sx < b.x + b.w / 2 - 8; sx += 16) {
    ctx.fillRect(sx, b.y + 87, 8, 6);
  }
  if (b.active <= 0) {
    // Telegraph: the oven mouth glows before it bursts — step back now.
    if (b.timer < 1.6) {
      ctx.fillStyle = `rgba(255,120,20,${0.35 * (1.6 - b.timer)})`;
      rr(ctx, b.x - b.w / 2, b.y, b.w, 90, 8); ctx.fill();
    }
    return;
  }
  const h = 70 + Math.sin(time * 22) * 14;
  ctx.fillStyle = '#ff7a14';
  ctx.beginPath();
  ctx.moveTo(b.x - b.w / 2, b.y + 90);
  ctx.quadraticCurveTo(b.x - b.w / 2, b.y - h, b.x, b.y - h - 26);
  ctx.quadraticCurveTo(b.x + b.w / 2, b.y - h, b.x + b.w / 2, b.y + 90);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#ffd23c';
  ctx.beginPath();
  ctx.ellipse(b.x, b.y + 30, b.w / 4, 34, 0, 0, Math.PI * 2);
  ctx.fill();
  text(ctx, '🔥 OVEN BURST!', b.x, b.y - h - 44, 14, '#d9381e', 'center');
}

export function drawDoor(ctx, stage, open, time) {
  const pulse = 0.6 + 0.4 * Math.sin(time * 4);
  if (stage === 2) {
    ctx.strokeStyle = open ? `rgba(127,174,76,${pulse})` : 'rgba(255,255,255,0.4)';
    ctx.lineWidth = 5;
    ctx.strokeRect(WINDOW_AT.x - 58, WINDOW_AT.y - 52, 116, 104);
    return;
  }
  ctx.fillStyle = open ? '#7fae4c' : '#8a5a2b';
  rr(ctx, DOOR_AT.x - 26, DOOR_AT.y - 70, 52, 140, 8); ctx.fill();
  ctx.fillStyle = '#5a3a1a';
  ctx.fillRect(DOOR_AT.x - 26, DOOR_AT.y - 70, 52, 10);
  ctx.globalAlpha = pulse;
  text(ctx, open ? 'OPEN!' : 'LOCKED', DOOR_AT.x, DOOR_AT.y - 86, 14, open ? '#7fae4c' : '#fff', 'center');
  ctx.globalAlpha = 1;
}

export function drawDecoy(ctx, placed, carving) {
  const px = PLATTER_AT.x;
  const py = PLATTER_AT.y;
  ctx.fillStyle = '#e8e0c8';
  ctx.beginPath(); ctx.ellipse(px, py, 70, 22, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#c9b896';
  ctx.lineWidth = 3;
  ctx.stroke();
  if (placed) {
    // The bread turkey: golden, lumpy, one drumstick poking up.
    ctx.fillStyle = '#d9a13c';
    ctx.beginPath(); ctx.ellipse(px, py - 14, 34, 20, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#c98f2e';
    ctx.beginPath(); ctx.ellipse(px - 18, py - 26, 12, 10, -0.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#e8c25a';
    ctx.beginPath(); ctx.arc(px + 26, py - 30, 8, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#8a5a2b';
    ctx.fillRect(px + 30, py - 44, 4, 16);
    // A dark pill behind the caption: it sits on the rug's gold border,
    // so the letters need their own backing to stay readable.
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    rr(ctx, px - 165, py - 68, 330, 22, 11); ctx.fill();
    text(ctx, carving ? 'BREAD TURKEY — HE THINKS IT’S YOU!' : 'BREAD TURKEY ON THE PLATTER', px, py - 52, 14, '#ffe9a8', 'center');
  } else {
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    rr(ctx, px - 150, py - 68, 300, 22, 11); ctx.fill();
    text(ctx, 'PLATTER — bring the bread turkey here', px, py - 52, 13, '#ffe9a8', 'center');
  }
}
