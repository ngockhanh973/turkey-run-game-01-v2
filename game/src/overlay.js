// Second Helping — every overlay the player reads.
// One job: the HUD bar, the minimap, the roster, the event log, the title
// screen, the story modal and the end screens. The numbers on the panels
// must match the fiction in the scene behind them.

import {
  STAGE_W, STAGE_H, BAR_H, SPOTS, BONES, STAGE_NAMES, OVEN, TOOLS, WINDOW_AT,
} from './tune.js';
import { clamp } from './dice.js';
import { farmerPhrase } from './farmer.js';
import { bakeLine } from './baking.js';
import { ROUND2_TITLE, roundTwoSummary } from './round2.js';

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

// A labelled bar: dark shell, a filled slice, and centred text on top.
function meter(ctx, x, y, w, h, frac, fill, label, labelColor) {
  ctx.fillStyle = "rgba(0,0,0,0.5)";
  rr(ctx, x, y, w, h, 5); ctx.fill();
  ctx.fillStyle = fill;
  const shown = clamp(frac, 0, 1);
  if (shown > 0) { rr(ctx, x + 2, y + 2, (w - 4) * shown, h - 4, 4); ctx.fill(); }
  if (label) text(ctx, label, x + w / 2, y + h / 2 + 1, 11, labelColor || "#fff", "center");
}

// Seconds left as M:SS, never negative, always two digits on the seconds.
function clockText(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  const mins = Math.floor(s / 60);
  const secs = String(s % 60).padStart(2, "0");
  return `${mins}:${secs}`;
}

export function drawBar(ctx, s) {
  ctx.fillStyle = '#2a1a08';
  ctx.fillRect(0, 0, STAGE_W, BAR_H);
  ctx.fillStyle = '#c96a1e';
  ctx.fillRect(0, BAR_H - 4, STAGE_W, 4);

  // Game name, stage and goal. The goal line must stay short: the
  // ingredients column starts at x 330, so a long goal would run under it.
  text(ctx, 'OVEN BREAK', 16, 20, 20, '#ffe9a8');
  text(ctx, `STAGE ${s.stage + 1} — ${STAGE_NAMES[s.stage]}${s.round === 2 ? '  •  ROUND 2' : ''}`, 16, 46, 14, '#f7c873');
  text(ctx, s.stageGoal, 16, 70, 12, '#e8e0c8', 'left', 'normal');

  // Ingredients 0/6, plus wishbones.
  text(ctx, `INGREDIENTS ${s.collected.size}/6`, 330, 20, 14, '#fff');
  for (let i = 0; i < SPOTS.length; i++) {
    ctx.font = '18px sans-serif';
    ctx.globalAlpha = s.collected.has(SPOTS[i].id) ? 1 : 0.3;
    ctx.fillText(SPOTS[i].mark, 330 + i * 30, 48);
    ctx.globalAlpha = 1;
  }
  text(ctx, `🦴 ${s.bones}/3`, 330, 70, 13, '#ffe9a8');

  // Oven temperature with its green band (stage 2 is where it matters).
  const tempFrac = clamp((s.bake.temp - 60) / 260, 0, 1);
  const greenX = 540 + (OVEN.goodLo - 60) / 260 * 180;
  const greenW = (OVEN.goodHi - OVEN.goodLo) / 260 * 180;
  text(ctx, 'OVEN', 540, 20, 12, '#ffe9a8');
  ctx.fillStyle = 'rgba(255,255,255,0.25)';
  rr(ctx, greenX, 30, greenW, 16, 4); ctx.fill();
  meter(ctx, 540, 30, 180, 16, tempFrac, s.bake.state === 'good' ? '#7fae4c' : s.bake.state === 'scorched' ? '#d9381e' : '#e8a13c');
  text(ctx, `${Math.round(s.bake.temp)}°C  ${s.bake.done ? 'BAKED!' : Math.round(s.bake.progress) + '%'}`, 540, 58, 12, '#fff');
  text(ctx, bakeLine(s.bake), 540, 76, 11, '#e8e0c8', 'left', 'normal');

  // Dinner Meter: 100% while the farmer wants turkey, draining once the
  // decoy is served — 65% means the loaf has been on the table a while.
  const dinner = s.decoyPlaced ? Math.max(0, 100 - s.servedTimer * 5) : 100;
  text(ctx, 'DINNER METER', 760, 20, 12, '#ffe9a8');
  meter(ctx, 760, 30, 130, 16, dinner / 100, dinner > 50 ? '#d9381e' : '#7fae4c', `${Math.round(dinner)}%`);

  // Dinner clock, lives, score, distance.
  const lowTime = s.timeLeft < 60;
  text(ctx, `⏰ ${clockText(s.timeLeft)}`, 920, 20, 18, lowTime ? '#ff6a4a' : '#fff');
  text(ctx, 'LIVES ' + '🪶'.repeat(Math.max(0, s.lives)) + '·'.repeat(Math.max(0, 3 - s.lives)), 920, 46, 14, '#fff');
  text(ctx, `SCORE ${s.score}`, 920, 70, 14, '#ffe9a8');

  // Noise meter and gadgets.
  text(ctx, `NOISE ${Math.round(s.noise.level)}`, 1090, 20, 12, s.noise.level > 62 ? '#ff6a4a' : '#fff');
  meter(ctx, 1090, 30, 170, 12, s.noise.level / 100, s.noise.level > 62 ? '#d9381e' : '#7fae4c');
  text(ctx, `${TOOLS.corn.name} [Q] ×${s.cornLeft} (−50)`, 1090, 56, 12, '#fff');
  text(ctx, `${TOOLS.cloak.name} [F] ×${s.cloakLeft}`, 1090, 74, 12, '#fff');

  // SPOTTED strip: the number must match the farmer behind it.
  if (s.farmer.spotted > 1) {
    const pct = Math.round(s.farmer.spotted);
    const msg = pct >= 100 ? '🚨 SPOTTED! RUN!' : `SPOTTED ${pct}% — break line of sight!`;
    ctx.font = `bold 18px ${FONT}`;
    const w = ctx.measureText(msg).width + 36;
    ctx.fillStyle = 'rgba(20,10,0,0.72)';
    rr(ctx, STAGE_W / 2 - w / 2, BAR_H + 8, w, 34, 8); ctx.fill();
    text(ctx, msg, STAGE_W / 2, BAR_H + 26, 18, pct >= 100 ? '#ff3b1e' : '#ffb13c', 'center');
  }

  // Round 2 banner, pinned under the bar so it cannot be missed.
  if (s.round === 2) {
    ctx.font = `bold 15px ${FONT}`;
    const w = ctx.measureText(ROUND2_TITLE).width + 32;
    ctx.fillStyle = 'rgba(217,56,30,0.9)';
    rr(ctx, STAGE_W / 2 - w / 2, BAR_H + 48, w, 26, 8); ctx.fill();
    text(ctx, ROUND2_TITLE, STAGE_W / 2, BAR_H + 62, 15, '#fff', 'center');
  }
}

// The minimap lives in the BOTTOM-LEFT corner, small: the oven bursts at
// the bottom-right must never hide behind it.
export function drawMinimap(ctx, s) {
  const mx = 16, my = STAGE_H - 116, mw = 150, mh = 100;
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  rr(ctx, mx, my, mw, mh, 8); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.5)';
  ctx.lineWidth = 1;
  ctx.strokeRect(mx, my, mw, mh);
  text(ctx, 'MINIMAP', mx + 8, my + 11, 10, '#ffe9a8');
  const px = (x) => mx + 10 + (x / STAGE_W) * (mw - 20);
  const py = (y) => my + 20 + ((y - BAR_H) / (STAGE_H - BAR_H)) * (mh - 28);
  ctx.fillStyle = '#ffe9a8';
  ctx.beginPath(); ctx.arc(px(s.player.x), py(s.player.y), 4, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ff6a4a';
  ctx.beginPath(); ctx.arc(px(s.farmer.x), py(s.farmer.y), 5, 0, Math.PI * 2); ctx.fill();
  if (s.granny && s.granny.active) {
    ctx.fillStyle = '#b07fd4';
    ctx.beginPath(); ctx.arc(px(s.granny.x), py(s.granny.y), 4, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = '#7fae4c';
  for (const ing of SPOTS) {
    if (!s.collected.has(ing.id)) { ctx.beginPath(); ctx.arc(px(ing.x), py(ing.y), 3, 0, Math.PI * 2); ctx.fill(); }
  }
  ctx.fillStyle = '#e8a13c';
  const ex = s.stage === 2 ? WINDOW_AT.x : 1230;
  const ey = s.stage === 2 ? WINDOW_AT.y : 430;
  ctx.fillRect(px(ex) - 3, py(ey) - 3, 6, 6);
  text(ctx, 'YOU ●  FARMER ●  EXIT ■', mx + mw / 2, my + mh - 7, 9, '#e8e0c8', 'center');
}

// The roster sits top-right, under the bar — never over a sprite.
export function drawRoster(ctx, s) {
  const rx = STAGE_W - 316, ry = BAR_H + 12;
  const rows = s.granny && s.granny.active ? 2 : 1;
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  rr(ctx, rx, ry, 300, 34 + rows * 40, 8); ctx.fill();
  text(ctx, 'FARMER — Jedediah Pluck', rx + 12, ry + 16, 13, '#ffe9a8');
  text(ctx, farmerPhrase(s.farmer), rx + 12, ry + 38, 12, '#fff');
  meter(ctx, rx + 12, ry + 52, 200, 12, s.farmer.spotted / 100,
    s.farmer.spotted >= 100 ? '#d9381e' : '#e8a13c', `SPOTTED ${Math.round(s.farmer.spotted)}%`);
  text(ctx, `Speed ${Math.round(s.farmer.speed)}`, rx + 220, ry + 58, 10, '#e8e0c8', 'left', 'normal');
  if (rows === 2) {
    text(ctx, 'GRANNY — rolling pin', rx + 12, ry + 78, 12, '#e8d5ff');
    text(ctx, s.granny.guarding ? '⛔ GUARDING THE WINDOW' : 'Patrolling the table', rx + 12, ry + 98, 11, '#fff');
  }
}

// The event log queues in the bottom-left, ABOVE the minimap: at most
// three lines, the oldest fading out, never spilling past the edge.
export function drawLog(ctx, log) {
  const lines = log.slice(-3);
  let y = STAGE_H - 140 - (lines.length - 1) * 28;
  lines.forEach((line, i) => {
    const age = lines.length - 1 - i; // 0 = newest
    ctx.globalAlpha = age === 0 ? 0.95 : age === 1 ? 0.65 : 0.4;
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.font = `normal 12px ${FONT}`;
    const w = Math.min(ctx.measureText(line).width + 18, 560);
    rr(ctx, 16, y - 13, Math.max(w, 60), 24, 6); ctx.fill();
    text(ctx, line, 25, y, 12, '#ffe9a8', 'left', 'normal');
    y += 28;
  });
  ctx.globalAlpha = 1;
}

export function drawTitle(ctx, time, buttons) {
  // A smaller, clearer panel than a full-screen card: the farmer stands
  // bright at the right with his cleaver, the turkey with its tray at the
  // left — both visible, neither dimmed behind the panel.
  ctx.fillStyle = 'rgba(20,10,0,0.32)';
  ctx.fillRect(0, 0, STAGE_W, STAGE_H);
  ctx.fillStyle = 'rgba(42,26,8,0.82)';
  rr(ctx, 330, 150, 620, 500, 18); ctx.fill();
  ctx.strokeStyle = '#c96a1e';
  ctx.lineWidth = 4;
  ctx.stroke();
  text(ctx, '🦃  OVEN BREAK', STAGE_W / 2, 215, 58, '#ffe9a8', 'center');
  text(ctx, 'SECOND HELPING', STAGE_W / 2, 258, 20, '#f7c873', 'center');
  text(ctx, 'Bake a fake turkey. Dodge the farmer. Skip dinner.', STAGE_W / 2, 300, 18, '#f7c873', 'center');
  text(ctx, 'Thanksgiving, 5:00 PM. The oven is hot, the farmer has a cleaver,', STAGE_W / 2, 340, 15, '#e8e0c8', 'center', 'normal');
  text(ctx, 'and you are the main course — unless the bread turkey takes your place.', STAGE_W / 2, 362, 15, '#e8e0c8', 'center', 'normal');
  text(ctx, '1 FARMYARD — 6 ingredients, 2 locked gates   •   2 HAY BARN — bake the decoy', STAGE_W / 2, 404, 14, '#fff', 'center', 'normal');
  text(ctx, '3 KITCHEN — plate it, dodge the knives, out the window', STAGE_W / 2, 426, 14, '#fff', 'center', 'normal');
  text(ctx, 'Move WASD / Arrows  •  SPACE hop & stoke  •  E grab  •  Q corn toss  •  F cloak', STAGE_W / 2, 464, 13, '#f7c873', 'center', 'normal');
  for (const b of buttons) {
    ctx.fillStyle = '#c96a1e';
    rr(ctx, b.x, b.y, b.w, b.h, 10); ctx.fill();
    ctx.strokeStyle = '#ffe9a8';
    ctx.lineWidth = 2;
    ctx.stroke();
    text(ctx, b.label, b.x + b.w / 2, b.y + b.h / 2 + 1, 20, '#fff', 'center');
  }
  text(ctx, 'Sound: M to mute  •  Escape once to unlock Round 2 — the farmer knows your face.', STAGE_W / 2, 626, 12, '#e8e0c8', 'center', 'normal');
}

export function drawStory(ctx, buttons) {
  ctx.fillStyle = 'rgba(20,10,0,0.6)';
  ctx.fillRect(0, 0, STAGE_W, STAGE_H);
  ctx.fillStyle = 'rgba(42,26,8,0.95)';
  rr(ctx, 290, 220, 700, 360, 16); ctx.fill();
  ctx.strokeStyle = '#c96a1e';
  ctx.lineWidth = 3;
  ctx.stroke();
  text(ctx, 'THE PLAN', STAGE_W / 2, 268, 30, '#ffe9a8', 'center');
  text(ctx, 'Dinner is at 5:00. You have five minutes.', STAGE_W / 2, 322, 17, '#fff', 'center', 'normal');
  text(ctx, 'Gather flour, yeast, salt, butter, herbs and honey,', STAGE_W / 2, 356, 17, '#fff', 'center', 'normal');
  text(ctx, 'bake a turkey out of bread, and let the farmer carve THAT.', STAGE_W / 2, 384, 17, '#fff', 'center', 'normal');
  text(ctx, 'Then out the window — while he is still sawing crumbs.', STAGE_W / 2, 412, 17, '#fff', 'center', 'normal');
  text(ctx, 'Gravel is loud. Grass is quiet. Corn distracts him.', STAGE_W / 2, 452, 15, '#f7c873', 'center', 'normal');
  for (const b of buttons) {
    ctx.fillStyle = '#c96a1e';
    rr(ctx, b.x, b.y, b.w, b.h, 10); ctx.fill();
    text(ctx, b.label, b.x + b.w / 2, b.y + b.h / 2 + 1, 20, '#fff', 'center');
  }
}

export function drawEnd(ctx, s, buttons) {
  ctx.fillStyle = 'rgba(20,10,0,0.62)';
  ctx.fillRect(0, 0, STAGE_W, STAGE_H);
  // The panel grows when Round 2 is on offer, so the hint line always
  // sits below the last button instead of on top of it.
  const lastBottom = Math.max(...buttons.map((b) => b.y + b.h));
  const panelH = lastBottom + 42 - 160;
  ctx.fillStyle = 'rgba(42,26,8,0.95)';
  rr(ctx, 290, 160, 700, panelH, 16); ctx.fill();
  ctx.strokeStyle = s.escaped ? '#7fae4c' : '#d9381e';
  ctx.lineWidth = 4;
  ctx.stroke();
  text(ctx, s.escaped ? '🦃 ESCAPED!' : '🍽️ CAUGHT!', STAGE_W / 2, 228, 52, s.escaped ? '#a8d97a' : '#ff6a4a', 'center');
  text(ctx, s.escaped ? 'Too late — he carved the bread.' : 'Dinner is served.', STAGE_W / 2, 288, 22, '#ffe9a8', 'center', 'normal');
  text(ctx, s.endReason, STAGE_W / 2, 322, 16, '#e8e0c8', 'center', 'normal');
  text(ctx, `SCORE ${s.score}   •   DISTANCE ${Math.round(s.distance / 50)}m   •   TIME LEFT ${clockText(s.timeLeft)}`, STAGE_W / 2, 372, 16, '#fff', 'center');
  text(ctx, `Ingredients ${s.collected.size}/6   •   Wishbones ${s.bones}/3   •   Lives left ${Math.max(0, s.lives)}`, STAGE_W / 2, 404, 14, '#e8e0c8', 'center', 'normal');
  if (s.roundTwo) {
    text(ctx, '🏆 ROUND 2 UNLOCKED!', STAGE_W / 2, 440, 18, '#ffe9a8', 'center');
    text(ctx, roundTwoSummary(), STAGE_W / 2, 466, 12, '#e8e0c8', 'center', 'normal');
  }
  for (const b of buttons) {
    ctx.fillStyle = b.hot ? '#e8873a' : '#c96a1e';
    rr(ctx, b.x, b.y, b.w, b.h, 10); ctx.fill();
    text(ctx, b.label, b.x + b.w / 2, b.y + b.h / 2 + 1, 18, '#fff', 'center');
  }
  text(ctx, 'Press R or click to run it again — faster this time.', STAGE_W / 2, lastBottom + 24, 13, '#e8e0c8', 'center', 'normal');
}
