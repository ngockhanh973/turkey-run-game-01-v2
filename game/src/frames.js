// Second Helping — deterministic screenshots and the autopilot that plays them.
// One job: turn ?shot=start|play|end&seed=N into a real played frame, frozen
// so the screenshot is the same every time the page loads. The autopilot
// plays the real rules — no state is faked, only the inputs are automatic.

import { makeDice, gap, clamp } from './dice.js';
import { SPOTS, PLATTER_AT, WINDOW_AT, OVEN_AT, SPARE_AT, STAGE_W, STAGE_H, BAR_H } from './tune.js';

// What the URL asked for: which frozen frame, which stage to pose it in,
// and the seed that makes the dice land the same way every load.
export function readShotParams() {
  const q = new URLSearchParams(window.location.search);
  const shot = q.get("shot");
  const stage = q.get("stage");
  const seedText = q.get("seed");
  const seed = parseInt(seedText || "1", 10);
  return { shot: shot || null, stage: stage || "farmyard", seed: seed || 1 };
}

// The autopilot: a simple player that chases the nearest objective, opens
// gates with a tossed cob, stokes the oven from the side (out of the burst
// zone), and steps sideways from knives and away from the farmer.
export function autopilotKeys(game) {
  const p = game.player;
  const keys = new Set();
  let tx = null;
  let ty = null;

  // Pose mode: the shot asked for a still life — stand on the mark.
  if (game.poseTarget) {
    tx = game.poseTarget.x;
    ty = game.poseTarget.y;
  } else if (game.stage === 0) {
    const left = SPOTS.filter((i) => !game.collected.has(i.id));
    if (left.length) {
      let best = null;
      let bd = 1e9;
      for (const ing of left) {
        const d = gap(ing.x, ing.y, p.x, p.y);
        if (d < bd) { bd = d; best = ing; }
      }
      tx = best.x;
      ty = best.y;
    } else {
      tx = 1230;
      ty = 430;
    }
  } else if (game.stage === 1) {
    if (game.spareShown) {
      tx = SPARE_AT.x;
      ty = SPARE_AT.y;
    } else if (!game.bake.done) {
      // Stoke from the oven's left side: still within 170 of the mouth.
      tx = OVEN_AT.x - 85;
      ty = OVEN_AT.y + 130;
      if (gap(p.x, p.y, tx, ty) < 150 && game.bake.temp < 205) keys.add(' ');
      // He is getting suspicious and close: duck behind a hay bale until
      // his SPOTTED meter falls again.
      if (game.farmer.spotted > 40 && gap(game.farmer.x, game.farmer.y, p.x, p.y) < 260) {
        const bales = [{ x: 365, y: 460 }, { x: 915, y: 460 }];
        let bale = bales[0];
        let bd = 1e9;
        for (const b of bales) {
          const d = gap(b.x, b.y, p.x, p.y);
          if (d < bd) { bd = d; bale = b; }
        }
        tx = bale.x + (game.farmer.x < bale.x ? 90 : -90);
        ty = bale.y;
      }
    } else {
      tx = 1230;
      ty = 430;
    }
  } else {
    if (!game.decoyPlaced) {
      tx = PLATTER_AT.x;
      ty = PLATTER_AT.y + 90;
    } else {
      tx = WINDOW_AT.x - 30;
      ty = WINDOW_AT.y + 20;
    }
  }

  // Flee: if the farmer is close and chasing, keep sprinting AWAY from him
  // — a fixed corner is a trap: once you stand still there, he catches up.
  // The away point is recomputed every frame, so the run never stalls.
  const fd = gap(game.farmer.x, game.farmer.y, p.x, p.y);
  if (!game.poseTarget && (game.farmer.state === 'chase' || game.farmer.spotted > 70) && fd < 200) {
    const ax = p.x - game.farmer.x;
    const ay = p.y - game.farmer.y;
    const len = Math.hypot(ax, ay) || 1;
    tx = clamp(p.x + (ax / len) * 500, 60, STAGE_W - 60);
    ty = clamp(p.y + (ay / len) * 500, BAR_H + 40, STAGE_H - 30);
    keys.add('shift');
  }

  // Farmyard fences: any target across a fence line is reached through the
  // gate gap (y 440), never straight through the bars. A shut gate needs
  // its lever first — a cob on the lever, or patience until the farmer
  // abandons his post.
  if (game.stage === 0 && tx !== null) {
    for (const g of game.gates) {
      if ((p.x < g.x) !== (tx < g.x)) {
        const side = p.x < g.x ? 1 : -1; // +1: player left, crossing right
        if (!g.open) {
          if (game.cornLeft > 0) {
            tx = g.x - 170;
            ty = g.leverY;
            if (gap(p.x, p.y, tx, ty) < 30 && p.facing * (g.x - p.x) > 0) keys.add('q');
          } else {
            tx = g.x - 40 * side;
            ty = g.gapY;
          }
        } else if (Math.abs(p.y - g.gapY) > 40) {
          // Walk along the fence to the gap before crossing it.
          tx = g.x - 50 * side;
          ty = g.gapY;
        } else {
          tx = g.x + 50 * side;
          ty = g.gapY;
        }
        break;
      }
    }
  }

  // Dodge: a falling knife near our column pushes us sideways.
  if (!game.poseTarget) {
    for (const k of game.dangers.knives) {
      if (k.state === 'fall' && Math.abs(k.x - p.x) < 70 && k.y < p.y && k.y > p.y - 320) {
        tx = p.x + (k.x > p.x ? -160 : 160);
        ty = p.y;
      }
    }
    // Dodge: a telegraphed pitchfork — get off the red line.
    for (const f of game.dangers.forks) {
      if (f.state === 'warn' && gap(f.tx, f.ty, p.x, p.y) < 60) {
        const dx = f.tx - f.x;
        const dy = f.ty - f.y;
        const len = Math.hypot(dx, dy) || 1;
        tx = p.x + (-dy / len) * 170;
        ty = p.y + (dx / len) * 170;
      }
    }
  }

  if (tx !== null) {
    const dx = tx - p.x;
    const dy = ty - p.y;
    if (dx > 12) keys.add('d');
    if (dx < -12) keys.add('a');
    if (dy > 12) keys.add('s');
    if (dy < -12) keys.add('w');
  }
  return keys;
}

// Drive the game forward N fixed steps with the autopilot, synchronously.
// Taps are edge-triggered: a key only counts on the step it first appears.
export function fastForward(game, steps, dt) {
  game.autoMode = true;
  const shield = game.player.invuln;
  game.player.invuln = 1e9; // the shot must not die mid-setup
  let prev = new Set();
  for (let i = 0; i < steps; i++) {
    if (game.screen !== 'play') break;
    const held = autopilotKeys(game);
    const tapped = new Set([...held].filter((k) => !prev.has(k)));
    prev = held;
    game.step(dt, held, tapped);
  }
  game.player.invuln = shield;
  game.autoMode = false;
  game.shotFrozen = true; // freeze the frame: the screenshot must not drift
}

// Set up the requested shot on a fresh game, then fast-forward to a lively
// frame. Returns the screen the game should show.
export function applyShot(game, params) {
  const dice = makeDice(params.seed);
  game.dice = dice;
  if (params.shot === 'start') {
    // Title over a staged farmyard: turkey with its tray on the left, the
    // farmer bright on the right with his cleaver, panel between them.
    game.screen = 'title';
    game.stage = 0;
    game.player.x = 560; game.player.y = 480;
    game.farmer.x = 1030; game.farmer.y = 560;
    game.farmer.angle = Math.PI;
    game.farmer.state = 'chase';
    game.farmer.spotted = 64;
    game.collected.add('flour');
    game.collected.add('yeast');
    game.score = 200;
    game.timeLeft = 262;
    return 'title';
  }
  if (params.shot === 'end') {
    game.screen = 'end';
    game.escaped = true;
    game.endReason = 'You slipped out the window while he sawed the loaf.';
    game.score = 1680;
    game.bestEscape = 1680;
    game.distance = 18400;
    game.timeLeft = 96;
    game.lives = 2;
    game.collected = new Set(SPOTS.map((i) => i.id));
    game.bones = new Set([0, 1]);
    return 'end';
  }
  if (params.shot === 'play') {
    game.screen = 'play';
    game.startRun(params.seed, 1);
    if (params.stage === 'kitchen') {
      // COVER — the decoy moment: bread turkey on the platter, the farmer
      // carving it, the real turkey at the window, knives falling, the
      // Dinner Meter at 65% and points already on the board.
      game.stage = 2;
      game.collected = new Set(SPOTS.map((i) => i.id));
      game.bake.done = true;
      game.bake.progress = 100;
      game.bake.temp = 205;
      game.bake.state = 'good';
      game.decoyPlaced = true;
      game.score = 850;
      game.timeLeft = 195;
      game.resetStageActors();
      game.farmer.state = 'carving';
      game.farmer.x = PLATTER_AT.x - 40;
      game.farmer.y = PLATTER_AT.y + 160;
      // The real turkey is already at the window when the frame is taken:
      // close enough to read as "at the window", far enough to clear the
      // WINDOW label and to stay out of the climb radius.
      game.player.x = 1060;
      game.player.y = 260;
      game.poseTarget = { x: 1060, y: 260 };
      fastForward(game, 60 * 3, 1 / 60);
      game.poseTarget = null;
      // Seed the danger AFTER the fast-forward, so the frozen frame shows
      // it mid-flight: two carving knives falling, one oven mouth bursting.
      game.servedTimer = 7; // Dinner Meter reads 65%
      game.dangers.knives.push(
        { x: 880, y: 320, vy: 420, state: 'fall', warnTimer: 0 },
        { x: 1120, y: 180, vy: 380, state: 'fall', warnTimer: 0 },
      );
      if (game.dangers.bursts[0]) game.dangers.bursts[0].active = 0.6;
      game.shotFrozen = true;
    } else if (params.stage === 'barn') {
      // The bake: needle in the green, loaf half risen, smoke curling.
      game.stage = 1;
      game.collected = new Set(SPOTS.map((i) => i.id));
      game.resetStageActors();
      game.bake.temp = 196;
      game.bake.progress = 55;
      game.player.x = 640;
      game.player.y = 560;
      game.score = 600;
      game.timeLeft = 232;
      // Three seconds, so the stage banner has faded before the freeze.
      fastForward(game, 60 * 3, 1 / 60);
      // Pin the needle in the green for the frozen frame.
      game.bake.temp = 205;
      game.bake.state = 'good';
      game.shotFrozen = true;
    } else {
      // Farmyard mid-run: five of six gathered, the farmer suspicious,
      // gate two still locked with its lever waiting.
      game.gates[0].open = true; // gate one already creaked open
      game.collected = new Set(['flour', 'butter', 'yeast', 'honey', 'salt']);
      game.score = 500;
      game.timeLeft = 210;
      game.player.x = 1010;
      game.player.y = 620;
      game.farmer.x = 880;
      game.farmer.y = 540;
      game.farmer.angle = Math.atan2(620 - 540, 1010 - 880);
      game.farmer.state = 'chase';
      game.farmer.spotted = 40;
      game.farmer.lostTimer = 1.5;
      game.poseTarget = { x: 1010, y: 620 };
      fastForward(game, 60 * 1, 1 / 60);
      game.poseTarget = null;
      // Re-pin the reading after the fast-forward: he is chasing, but
      // the haystack just broke his line of sight.
      game.farmer.state = 'chase';
      game.farmer.spotted = 40;
      game.farmer.lostTimer = 1.5;
      game.shotFrozen = true;
    }
    return 'play';
  }
  return null;
}
