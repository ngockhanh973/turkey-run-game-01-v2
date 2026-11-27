// Second Helping — Granny Pluck, Round 2's surprise.
// One job: in Round 2 she patrols the dining table in the kitchen with her
// rolling pin. When the kitchen gets loud she plants herself at the window
// and the escape route is shut until the noise dies down.

import { GRANNY, PLATTER_AT, WINDOW_AT } from './tune.js';
import { clamp, gap, heading, swing } from './dice.js';

// A loop around the long dining table.
const TABLE_LOOP = [
  { x: 470, y: 380 }, { x: 810, y: 380 }, { x: 810, y: 600 }, { x: 470, y: 600 },
];

export function makeGranny() {
  return {
    x: TABLE_LOOP[0].x,
    y: TABLE_LOOP[0].y,
    angle: 0,
    corner: 0,
    guarding: false, // standing at the window, blocking the escape
    swingTimer: 0,
    speed: GRANNY.speed,
    active: false, // only Round 2, only the kitchen
  };
}

function walkTo(g, tx, ty, dt) {
  const d = gap(g.x, g.y, tx, ty);
  if (d < 4) return true;
  const want = heading(g.x, g.y, tx, ty);
  g.angle += clamp(swing(g.angle, want), -3.4 * dt, 3.4 * dt);
  const step = Math.min(d, g.speed * dt);
  g.x += Math.cos(g.angle) * step;
  g.y += Math.sin(g.angle) * step;
  return d <= g.speed * dt + 2;
}

export function tickGranny(g, dt, player, noise, events) {
  if (!g.active) return;
  if (g.swingTimer > 0) g.swingTimer -= dt;

  const loud = noise.level > GRANNY.noiseToGuard;
  // She waddles FAST when she hears a ruckus — the window is hers to guard.
  g.speed = loud ? 260 : GRANNY.speed;
  const atWindow = gap(g.x, g.y, WINDOW_AT.x, WINDOW_AT.y) < GRANNY.guardRadius;
  g.guarding = loud && atWindow;

  if (loud) {
    // She heard the ruckus: waddle to the window and guard it. The guard
    // post sits INSIDE the guard radius, or she would never count as there.
    walkTo(g, WINDOW_AT.x - 70, WINDOW_AT.y + 50, dt);
  } else {
    // Quiet again: back to her rounds around the table.
    const corner = TABLE_LOOP[g.corner];
    if (walkTo(g, corner.x, corner.y, dt)) {
      g.corner = (g.corner + 1) % TABLE_LOOP.length;
    }
  }

  // The rolling pin: a swat when the turkey gets too close.
  if (player.invuln <= 0 && g.swingTimer <= 0
    && gap(g.x, g.y, player.x, player.y) < GRANNY.swing) {
    g.swingTimer = 1.1;
    events.onSwat();
  }
}

// Is the window usable right now? Granny standing guard shuts it.
export function windowBlocked(g) {
  return g.active && g.guarding;
}

export function grannyPhrase(g) {
  if (!g.active) return '';
  if (g.guarding) return 'GUARDING THE WINDOW!';
  if (g.swingTimer > 0) return 'SWAT!';
  return 'PATROLLING THE TABLE';
}
