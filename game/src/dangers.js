// Second Helping — the things that take feathers.
// One job: spawn, telegraph and move every hazard, and report hits.
// Knives fall ONLY in the kitchen. In the farmyard the farmer throws his
// pitchfork instead: a red streak and a whistle 0.8s before it flies.

import { inRange } from './dice.js';
import { ROUND2 } from './tune.js';

export function makeDangers(dice, stage, round) {
  return {
    dice,
    stage,
    round,
    knives: [], // {x, y, vy, state: 'warn'|'fall', warnTimer}
    forks: [], // {x, y, tx, ty, vx, vy, state: 'warn'|'fly', warnTimer}
    bursts: [], // {x, y, w, timer, period, active}
    knifeTimer: stage === 2 ? 2.2 : 0,
    forkTimer: 3.0,
  };
}

export function armBursts(dangers, spots) {
  // spots: [{x, y, w}] oven mouths that burst flame on a rhythm.
  dangers.bursts = spots.map((s, i) => ({
    x: s.x, y: s.y, w: s.w,
    timer: 1.2 + i * 1.1, period: 3.4, active: 0,
  }));
}

function dropKnife(d) {
  const x = inRange(d.dice, 90, 1190);
  d.knives.push({ x, y: -30, vy: 0, state: 'warn', warnTimer: 0.55 });
}

function hurlFork(d, fx, fy, tx, ty) {
  // The fork is aimed at where the turkey stood when the throw was called,
  // not where it is now: sidestep and it misses.
  const dist = Math.hypot(tx - fx, ty - fy) || 1;
  const speed = 520;
  d.forks.push({
    x: fx, y: fy, tx, ty,
    vx: (tx - fx) / dist * speed, vy: (ty - fy) / dist * speed,
    state: 'warn', warnTimer: 0.8,
  });
}

export function tickDangers(d, dt, player, farmer, events) {
  const round2 = d.round === 2;

  // --- Carving knives: kitchen only, denser in Round 2. ---
  if (d.stage === 2) {
    d.knifeTimer -= dt;
    const gap = 2.6 * (round2 ? ROUND2.knifeGapMul : 1);
    if (d.knifeTimer <= 0) {
      dropKnife(d);
      d.knifeTimer = gap * inRange(d.dice, 0.75, 1.25);
    }
  }

  // --- The farmer's pitchfork: farmyard only, telegraphed 0.8s. ---
  if (d.stage === 0 && farmer && farmer.spotted > 60) {
    d.forkTimer -= dt;
    const gap = 3.5 * (round2 ? ROUND2.forkGapMul : 1);
    if (d.forkTimer <= 0
      && Math.hypot(farmer.x - player.x, farmer.y - player.y) < 430) {
      hurlFork(d, farmer.x, farmer.y, player.x, player.y);
      events.onThrow();
      d.forkTimer = gap;
    }
  } else if (d.stage === 0) {
    d.forkTimer = Math.max(0.6, d.forkTimer - dt * 0.5);
  }

  for (const k of d.knives) {
    if (k.state === 'warn') {
      k.warnTimer -= dt;
      k.x += Math.sin(k.warnTimer * 30) * 0.6; // wobble telegraph
      if (k.warnTimer <= 0) { k.state = 'fall'; k.vy = 60; }
    } else {
      k.vy = Math.min(720, k.vy + 1500 * dt);
      k.y += k.vy * dt;
    }
  }
  d.knives = d.knives.filter((k) => k.y < 860);

  for (const f of d.forks) {
    if (f.state === 'warn') {
      f.warnTimer -= dt;
      if (f.warnTimer <= 0) f.state = 'fly';
    } else {
      f.x += f.vx * dt;
      f.y += f.vy * dt;
    }
  }
  d.forks = d.forks.filter((f) => f.x > -40 && f.x < 1320 && f.y > 60 && f.y < 840);

  for (const b of d.bursts) {
    b.timer -= dt;
    if (b.active > 0) {
      b.active -= dt;
    } else if (b.timer <= 0) {
      b.active = 0.7;
      b.timer = b.period;
      events.onBurst(b.x);
    }
  }

  if (player.invuln > 0) return;

  // A hopping turkey ducks a falling knife; a fork flies low and cannot
  // be hopped over — sidestep it instead.
  for (const k of d.knives) {
    if (k.state === 'fall' && Math.abs(k.x - player.x) < 34
      && k.y > player.y - 26 && k.y < player.y + 26 && player.hop <= 0) {
      events.onHit('knife');
      d.knives = d.knives.filter((o) => o !== k);
      return;
    }
  }
  for (const f of d.forks) {
    if (f.state === 'fly' && Math.hypot(f.x - player.x, f.y - player.y) < 26) {
      events.onHit('fork');
      d.forks = d.forks.filter((o) => o !== f);
      return;
    }
  }
  for (const b of d.bursts) {
    if (b.active > 0 && player.x > b.x - b.w / 2 && player.x < b.x + b.w / 2
      && player.y > b.y - 30 && player.y < b.y + 120) {
      events.onHit('flame');
      return;
    }
  }
}
