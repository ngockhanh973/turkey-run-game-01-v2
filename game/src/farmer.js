// Second Helping — Jedediah Pluck, the farmer.
// One job: patrol, prick up his ears, give chase, search the last place he
// saw feathers, and (stage 3) saw away at the bread turkey, fooled.

import { FARMER, FARMER_ROUTES, SIGHT_BLOCKS, ROUND2 } from './tune.js';
import { clamp, gap, heading, swing } from './dice.js';

export function makeFarmer(stage, round) {
  const route = FARMER_ROUTES[stage];
  return {
    x: route[0].x,
    y: route[0].y,
    angle: 0,
    state: 'patrol', // patrol | probe | chase | hunt | carving
    waypoint: 0,
    spotted: 0, // 0–100, the SPOTTED % the HUD and his head-bar show
    targetX: route[0].x,
    targetY: route[0].y,
    lostTimer: 0,
    huntTimer: 0,
    carveTimer: 0,
    speed: FARMER.patrol,
    seenX: 0,
    seenY: 0,
    stage,
    round,
  };
}

// A bale or the long table between two points blocks the farmer's eyes.
function sightBlocked(x1, y1, x2, y2, stage) {
  for (const b of SIGHT_BLOCKS[stage]) {
    for (let t = 0.25; t < 1; t += 0.25) {
      const px = x1 + (x2 - x1) * t;
      const py = y1 + (y2 - y1) * t;
      if (px > b.x && px < b.x + b.w && py > b.y && py < b.y + b.h) return true;
    }
  }
  return false;
}

export function farmerSees(farmer, px, py, cloaked) {
  if (cloaked) return false;
  const d = gap(farmer.x, farmer.y, px, py);
  if (d > FARMER.sight) return false;
  const want = heading(farmer.x, farmer.y, px, py);
  if (Math.abs(swing(farmer.angle, want)) > FARMER.halfCone) return false;
  if (sightBlocked(farmer.x, farmer.y, px, py, farmer.stage)) return false;
  return true;
}

function walkTo(farmer, tx, ty, speed, dt) {
  const d = gap(farmer.x, farmer.y, tx, ty);
  if (d < 4) return true;
  const want = heading(farmer.x, farmer.y, tx, ty);
  farmer.angle += clamp(swing(farmer.angle, want), -3.2 * dt, 3.2 * dt);
  const step = Math.min(d, speed * dt);
  farmer.x += Math.cos(farmer.angle) * step;
  farmer.y += Math.sin(farmer.angle) * step;
  return d <= speed * dt + 2;
}

// Patrol pace grows 5% per ingredient already gathered in the farmyard,
// and everything is faster again in Round 2.
export function patrolPace(farmer, gathered) {
  let pace = FARMER.patrol * (1 + FARMER.rampPerPick * gathered);
  if (farmer.round === 2) pace *= ROUND2.farmerMul;
  return pace;
}

export function chasePace(farmer) {
  // Round 2 the farmer runs harder — but never faster than the turkey's
  // sprint (345): a chase you cannot outrun at all is not a fair chase.
  let pace = FARMER.chase;
  if (farmer.round === 2) pace *= 1.15;
  return pace;
}

export function tickFarmer(farmer, dt, player, noise, gathered, events) {
  const sees = farmerSees(farmer, player.x, player.y, player.cloakTimer > 0);

  if (farmer.state === 'carving') {
    // The comic beat of stage 3: he saws the bread turkey and never looks up.
    farmer.carveTimer += dt;
    farmer.angle = -Math.PI / 2 + Math.sin(farmer.carveTimer * 6) * 0.25;
    farmer.spotted = Math.max(0, farmer.spotted - FARMER.noticeDown * dt);
    return;
  }

  if (sees) {
    farmer.spotted = clamp(farmer.spotted + FARMER.noticeUp * dt, 0, 100);
    farmer.seenX = player.x;
    farmer.seenY = player.y;
    farmer.lostTimer = 0;
  } else {
    farmer.spotted = clamp(farmer.spotted - FARMER.noticeDown * dt, 0, 100);
  }

  if (farmer.spotted >= 100 && farmer.state !== 'chase') {
    farmer.state = 'chase';
    events.onSpotted();
  }

  // Ears: a loud turkey, or a thrown cob, pulls him over to listen.
  if (farmer.state === 'patrol' || farmer.state === 'hunt') {
    if (noise.level > 62 && gap(farmer.x, farmer.y, player.x, player.y) < FARMER.earshot) {
      farmer.state = 'probe';
      farmer.targetX = player.x;
      farmer.targetY = player.y;
      events.onHeard('footsteps');
    }
    if (noise.lure) {
      farmer.state = 'probe';
      farmer.targetX = noise.lure.x;
      farmer.targetY = noise.lure.y;
      events.onHeard('corn');
      noise.lure = null;
    }
  }

  if (farmer.state === 'patrol') {
    farmer.speed = patrolPace(farmer, gathered);
    const wp = FARMER_ROUTES[farmer.stage][farmer.waypoint];
    if (walkTo(farmer, wp.x, wp.y, farmer.speed, dt)) {
      farmer.waypoint = (farmer.waypoint + 1) % FARMER_ROUTES[farmer.stage].length;
    }
  } else if (farmer.state === 'probe') {
    farmer.speed = FARMER.probe * (farmer.round === 2 ? ROUND2.farmerMul : 1);
    if (walkTo(farmer, farmer.targetX, farmer.targetY, farmer.speed, dt)) {
      farmer.state = 'hunt';
      farmer.huntTimer = 2.2;
    }
  } else if (farmer.state === 'chase') {
    // Cornering: he runs harder when the turkey is pinned near a wall.
    const pinned = player.x < 150 || player.x > 1130 || player.y < 200 || player.y > 700;
    farmer.speed = chasePace(farmer) * (pinned ? 1.12 : 1);
    walkTo(farmer, player.x, player.y, farmer.speed, dt);
    if (!sees) {
      farmer.lostTimer += dt;
      if (farmer.lostTimer > 2.5) {
        farmer.state = 'hunt';
        farmer.huntTimer = 2.5;
        farmer.targetX = farmer.seenX;
        farmer.targetY = farmer.seenY;
      }
    }
    if (gap(farmer.x, farmer.y, player.x, player.y) < FARMER.grab) {
      events.onCaught();
    }
  } else if (farmer.state === 'hunt') {
    farmer.speed = FARMER.hunt;
    farmer.huntTimer -= dt;
    walkTo(farmer, farmer.targetX, farmer.targetY, farmer.speed, dt);
    farmer.angle += dt * 1.4; // looks around while hunting
    if (farmer.huntTimer <= 0) farmer.state = 'patrol';
  }
}

export function farmerPhrase(farmer) {
  if (farmer.state === 'carving') return 'CARVING THE BREAD';
  if (farmer.state === 'chase') return 'CHASING!';
  if (farmer.state === 'probe') return 'HEARD SOMETHING…';
  if (farmer.state === 'hunt') return 'SEARCHING…';
  return 'PATROLLING';
}
