// Second Helping — the game itself: state machine, rules and wiring.
// One job: own the run (title → story → 3 stages → escaped/caught, then
// Round 2) and call the specialist modules for AI, hazards, baking and art.

import {
  STAGE_W, STAGE_H, BAR_H, SUPPER_SECONDS, HEARTS, SPOTS, BONES, TOOLS,
  OVEN_AT, PLATTER_AT, WINDOW_AT, SPARE_AT, POINTS, WALK_SPEED, SPRINT_SPEED,
  BODY_R, FARMER, FARMER_ROUTES, STAGE_NAMES,
} from './tune.js';
import { makeDice, clamp, gap } from './dice.js';
import { makeKeys, insideButton } from './keys.js';
import { makeAudio } from './audio.js';
import { makeFarmer, tickFarmer } from './farmer.js';
import { makeGranny, tickGranny, windowBlocked } from './granny.js';
import { makeDangers, armBursts, tickDangers } from './dangers.js';
import { makeBake, tickBake, bakeLine } from './baking.js';
import {
  PLACE_INFO, placeStart, placeExit, canLeave, exitHint,
  freshGates, fenceHit, tryLever, tryAbandonedGate,
} from './places.js';
import { award, clockDrain, servedDrain, roundTwoUnlocked } from './round2.js';
import {
  drawWorld, drawGate, drawTurkey, drawTurkeyTray, drawFarmer, drawGranny,
  drawSpot, drawBone, drawSpare, drawOven, drawKnife, drawFork, drawBurst,
  drawDoor, drawDecoy,
} from './draw.js';
import {
  drawBar, drawMinimap, drawRoster, drawLog, drawTitle, drawStory, drawEnd,
} from './overlay.js';
import { readShotParams, applyShot } from './frames.js';

export function makeGame(canvas, ctx) {
  const keys = makeKeys(canvas);
  const audio = makeAudio();

  // One object, grouped by what the field is for: where the run is, who is
  // in it, what has been gathered, and how the escape is going.
  const game = {
    screen: "title", stage: 0, round: 1, time: 0,
    dice: makeDice(1),
    player: { x: 560, y: 480, facing: 1, moving: false, cloakTimer: 0, invuln: 0, hop: 0 },
    farmer: null, granny: makeGranny(), dangers: null, bake: makeBake(),
    gates: freshGates(),
    collected: new Set(), bones: new Set(),
    spare: null, // {id} — the ingredient a scorched loaf ate, waiting in the barn
    spareShown: false,
    score: 0, bestEscape: 0, lives: HEARTS, timeLeft: SUPPER_SECONDS,
    distance: 0, noise: { level: 0, lure: null },
    cornLeft: TOOLS.corn.uses, cloakLeft: TOOLS.cloak.uses,
    decoyPlaced: false, servedTimer: 0,
    climbTimer: 0, // seconds spent squeezing out the window (1.2 to escape)
    escaped: false, endReason: "",
    log: [], banner: "", bannerTimer: 0,
    shotFrozen: false, autoMode: false,
    stageGoal: PLACE_INFO[0].goal, buttons: [],
  };

  // The title-screen tableau: turkey mid-run, farmer closing in.
  // The farmer stands bright at the RIGHT of the panel (x 1030), the
  // turkey with its tray at the LEFT (x 250) — neither hides behind it.
  game.farmer = makeFarmer(0, 1);
  game.dangers = makeDangers(game.dice, 0, 1);
  game.farmer.x = 1030; game.farmer.y = 560; game.farmer.angle = Math.PI;
  game.farmer.state = 'chase'; game.farmer.spotted = 64;
  game.collected.add('flour'); game.collected.add('yeast');
  game.score = 200; game.timeLeft = 262;

  function say(msg) {
    game.log.push(msg);
    if (game.log.length > 8) game.log.shift();
  }

  function resetStageActors() {
    const start = placeStart(game.stage);
    game.player.x = start.x;
    game.player.y = start.y;
    game.player.cloakTimer = 0;
    game.player.invuln = 1;
    game.farmer = makeFarmer(game.stage, game.round);
    game.dangers = makeDangers(game.dice, game.stage, game.round);
    game.granny = makeGranny();
    if (game.stage === 2) {
      game.granny.active = game.round === 2;
      // Oven bursts live ONLY in the kitchen: the barn's challenge is the
      // bake itself plus the farmer's patrol, and a flame on the stoking
      // spot would make the minigame unfair.
      armBursts(game.dangers, [
        { x: 1080, y: 640, w: 120 },
        { x: 300, y: 640, w: 120 },
      ]);
    }
    game.banner = `STAGE ${game.stage + 1} — ${STAGE_NAMES[game.stage]}${game.round === 2 ? '  •  ROUND 2' : ''}`;
    game.bannerTimer = 2.6;
    game.stageGoal = PLACE_INFO[game.stage].goal;
  }
  game.resetStageActors = resetStageActors;

  function startRun(seed, round) {
    game.screen = 'play';
    game.stage = 0;
    game.round = round || 1;
    game.dice = makeDice(seed || 1);
    game.bake = makeBake();
    game.gates = freshGates();
    game.collected = new Set();
    game.bones = new Set();
    game.spare = null;
    game.spareShown = false;
    game.score = 0;
    game.lives = HEARTS;
    game.timeLeft = SUPPER_SECONDS;
    game.distance = 0;
    game.noise = { level: 0, lure: null };
    game.cornLeft = TOOLS.corn.uses;
    game.cloakLeft = TOOLS.cloak.uses;
    game.decoyPlaced = false;
    game.servedTimer = 0;
    game.climbTimer = 0;
    game.escaped = false;
    game.endReason = '';
    game.log = [];
    game.shotFrozen = false;
    resetStageActors();
    say('Dinner is at 5:00. Gather 6 ingredients — quietly.');
    if (game.round === 2) say('ROUND 2 — THE FARMER KNOWS YOUR FACE.');
    audio.unlock();
    audio.startLoop();
  }
  game.startRun = startRun;

  function endRun(escaped, reason) {
    game.screen = 'end';
    game.escaped = escaped;
    game.endReason = reason;
    if (escaped) {
      game.score += award(POINTS.escaped, game.round) + Math.round(game.timeLeft) * 2;
      game.bestEscape = Math.max(game.bestEscape, game.score);
      audio.chime();
      say('Out the window! The farmer is carving bread.');
    } else {
      audio.thud();
      say('Caught. Dinner is served.');
    }
    audio.stopLoop();
  }

  function loseLife(cause) {
    if (game.player.invuln > 0 || game.screen !== 'play') return;
    game.lives -= 1;
    game.player.invuln = 3;
    audio.thud();
    if (cause === 'knife') say('A carving knife nicked a feather! (−1 life)');
    else if (cause === 'fork') say('The pitchfork grazed your tail! (−1 life)');
    else if (cause === 'flame') say('The oven burst singed your tail! (−1 life)');
    else if (cause === 'swat') say('Granny’s rolling pin found you! (−1 life)');
    else say('The farmer grabbed you — you wriggled free! (−1 life)');
    if (game.lives <= 0) {
      endRun(false, cause === 'caught' ? 'The farmer finally got his hands on you.' : 'Three feathers lost — too hurt to run.');
      return;
    }
    const start = placeStart(game.stage);
    game.player.x = start.x;
    game.player.y = start.y;
    // Fair respawn: the farmer restarts from the patrol waypoint FARTHEST
    // from the turkey, so he cannot insta-catch a bird that just got up.
    game.farmer = makeFarmer(game.stage, game.round);
    game.farmer.spotted = 0;
    const route = FARMER_ROUTES[game.stage];
    let far = 0;
    let farD = -1;
    route.forEach((wp, i) => {
      const d = gap(wp.x, wp.y, game.player.x, game.player.y);
      if (d > farD) { farD = d; far = i; }
    });
    game.farmer.x = route[far].x;
    game.farmer.y = route[far].y;
    game.farmer.waypoint = far;
  }

  function dangerEvents() {
    return {
      onSpotted: () => { audio.alarm(); say('🚨 SPOTTED! Break line of sight — run!'); },
      onHeard: (what) => say(what === 'corn' ? 'The farmer heard the corn — he is going to look.' : 'He heard your footsteps!'),
      onCaught: () => loseLife('caught'),
      onHit: (kind) => loseLife(kind),
      onBurst: () => audio.sizzle(),
      onThrow: () => { audio.whoosh(); say('The farmer hurls his pitchfork — sidestep!'); },
      onSwat: () => loseLife('swat'),
    };
  }

  function onGravel(x) {
    return (x > 120 && x < 260) || (x > 560 && x < 700) || (x > 1000 && x < 1140);
  }

  function step(dt, heldKeys, tappedKeys) {
    if (game.screen !== 'play' || game.shotFrozen) return;
    const taps = tappedKeys || heldKeys; // one-shot actions read edge taps
    game.time += dt;
    game.timeLeft -= clockDrain(dt, game.round);
    if (game.timeLeft <= 0) {
      game.timeLeft = 0;
      endRun(false, 'The dinner bell rang at 5:00 — too slow.');
      return;
    }

    const p = game.player;
    if (p.cloakTimer > 0) p.cloakTimer -= dt;
    if (p.invuln > 0) p.invuln -= dt;
    if (p.hop > 0) p.hop -= dt;

    // Movement: walk, or Shift to sprint (fast, but loud).
    const steer = { x: 0, y: 0 };
    if (heldKeys.has('a') || heldKeys.has('arrowleft')) steer.x -= 1;
    if (heldKeys.has('d') || heldKeys.has('arrowright')) steer.x += 1;
    if (heldKeys.has('w') || heldKeys.has('arrowup')) steer.y -= 1;
    if (heldKeys.has('s') || heldKeys.has('arrowdown')) steer.y += 1;
    const sprinting = heldKeys.has('shift');
    const speed = sprinting ? SPRINT_SPEED : WALK_SPEED;
    if (steer.x !== 0 && steer.y !== 0) { steer.x *= Math.SQRT1_2; steer.y *= Math.SQRT1_2; }
    p.moving = steer.x !== 0 || steer.y !== 0;
    if (p.moving) {
      if (steer.x !== 0) p.facing = steer.x > 0 ? 1 : -1;
      const hopBoost = p.hop > 0 ? 1.45 : 1;
      let nx = clamp(p.x + steer.x * speed * hopBoost * dt, 30, STAGE_W - 30);
      let ny = clamp(p.y + steer.y * speed * hopBoost * dt, BAR_H + 30, STAGE_H - 30);
      // The farmyard fences: a shut gate is a wall, an open one a doorway.
      if (game.stage === 0) {
        const hitX = fenceHit(game.gates, p.x, p.y, nx, ny);
        if (hitX) nx = p.x < hitX ? hitX - BODY_R - 2 : hitX + BODY_R + 2;
      }
      game.distance += gap(p.x, p.y, nx, ny);
      p.x = nx; p.y = ny;
      const loud = onGravel(p.x) ? (sprinting ? 55 : 30) : (sprinting ? 26 : 8);
      game.noise.level = clamp(game.noise.level + loud * dt, 0, 100);
      if (game.time % 0.34 < dt) audio.footstep();
    } else {
      game.noise.level = clamp(game.noise.level - 42 * dt, 0, 100);
    }

    // Hop: SPACE jumps — a falling knife passes under a hopping turkey.
    // (In the barn SPACE stokes the oven instead.)
    if (taps.has(' ') && p.hop <= 0 && game.stage !== 1) {
      p.hop = 0.32;
      audio.footstep();
    }

    // Grab: E collects a nearby ingredient from a little farther away.
    if (taps.has('e') && game.stage === 0) {
      for (const ing of SPOTS) {
        if (!game.collected.has(ing.id) && gap(p.x, p.y, ing.x, ing.y) < 78) {
          collectIngredient(ing);
        }
      }
    }

    // Corn toss: Q throws a cob ahead; the clatter draws the farmer — and
    // a cob landing near a gate lever throws the bolt open.
    if (taps.has('q') && game.cornLeft > 0) {
      game.cornLeft -= 1;
      game.score = Math.max(0, game.score - POINTS.corn);
      const lx = clamp(p.x + p.facing * 170, 60, STAGE_W - 60);
      game.noise.lure = { x: lx, y: p.y };
      const opened = tryLever(game.gates, lx, p.y);
      audio.clatter();
      if (opened) {
        audio.creak();
        say(`The cob hit the lever — gate ${opened.x === 430 ? 'ONE' : 'TWO'} creaks open!`);
      } else {
        say('Toss it: the clatter draws the farmer. (−50 score)');
      }
    }

    // Feather cloak: F vanishes for 3 seconds.
    if (taps.has('f') && game.cloakLeft > 0 && p.cloakTimer <= 0) {
      game.cloakLeft -= 1;
      p.cloakTimer = 3;
      say('Feather Cloak — invisible for 3 seconds!');
    }

    // Rattle a gate the farmer has abandoned: he wandered off, it opens.
    if (game.stage === 0) {
      const opened = tryAbandonedGate(game.gates, game.farmer, p.x, p.y);
      if (opened) {
        audio.creak();
        say(`The farmer left his post — gate ${opened.x === 430 ? 'ONE' : 'TWO'} swings open!`);
      }
    }

    // Collect ingredients on touch, wishbones on touch, the spare sack too.
    if (game.stage === 0) {
      for (const ing of SPOTS) {
        if (!game.collected.has(ing.id) && gap(p.x, p.y, ing.x, ing.y) < 36) {
          collectIngredient(ing);
        }
      }
    }
    for (const bone of BONES) {
      if (bone.stage === game.stage && !game.bones.has(bone.stage)
        && gap(p.x, p.y, bone.x, bone.y) < 36) {
        game.bones.add(bone.stage);
        game.score += award(POINTS.bone, game.round);
        audio.gobble();
        if (game.bones.size === 3) {
          game.score += award(POINTS.boneSet, game.round);
          say(`🦴 GOLDEN WISHBONE ${game.bones.size}/3 — ALL THREE! +${award(POINTS.boneSet, game.round)} — make a wish!`);
        } else {
          say(`🦴 Golden Wishbone found ${bone.hint}! (${game.bones.size}/3) +${award(POINTS.bone, game.round)}`);
        }
      }
    }
    if (game.spareShown && game.spare && gap(p.x, p.y, SPARE_AT.x, SPARE_AT.y) < 40) {
      game.collected.add(game.spare.id);
      say(`Spare sack grabbed — ${game.spare.label} is back in the basket.`);
      game.spare = null;
      game.spareShown = false;
      audio.gobble();
    }

    // Bake: hold SPACE near the oven to stoke it.
    const nearOven = gap(p.x, p.y, OVEN_AT.x, OVEN_AT.y) < 170;
    if (game.stage === 1) {
      const wasDone = game.bake.done;
      tickBake(game.bake, dt, heldKeys.has(' '), nearOven, {
        onBurnt: () => {
          // The loaf is ruined: one ingredient is lost to the fire.
          const held = [...game.collected];
          if (held.length) {
            const lostId = held[Math.floor(game.dice() * held.length)];
            game.collected.delete(lostId);
            const lost = SPOTS.find((s) => s.id === lostId);
            game.spare = lost;
            game.spareShown = true;
            game.score = Math.max(0, game.score - POINTS.pick);
            say(`🔥 BURNT! The ${lost.label} went up in smoke — grab the spare sack! (−${POINTS.pick})`);
          } else {
            say('🔥 BURNT! The loaf is black — bake it again.');
          }
        },
      });
      if (game.bake.done && !wasDone) {
        game.score += award(POINTS.baked, game.round);
        audio.chime();
        say(`Decoy baked — golden brown! (+${award(POINTS.baked, game.round)}) To the kitchen!`);
      }
    }

    // Plate the decoy: walk it to the platter.
    if (game.stage === 2 && game.bake.done && !game.decoyPlaced
      && gap(p.x, p.y, PLATTER_AT.x, PLATTER_AT.y) < 78) {
      game.decoyPlaced = true;
      game.score += award(POINTS.plated, game.round);
      game.farmer.state = 'carving';
      game.farmer.x = PLATTER_AT.x - 40;
      game.farmer.y = PLATTER_AT.y + 160;
      audio.chime();
      say(`Decoy on the platter! (+${award(POINTS.plated, game.round)}) He is carving the bread — RUN!`);
    }
    if (game.decoyPlaced) {
      game.servedTimer += servedDrain(dt, game.round);
      if (game.servedTimer > 20 && game.farmer.state === 'carving') {
        game.farmer.state = 'chase';
        game.farmer.spotted = 100;
        say('He noticed the crumbs! RUN FOR THE WINDOW!');
      }
    }

    tickFarmer(game.farmer, dt, p, game.noise, game.collected.size, dangerEvents());
    if (game.stage === 2) tickGranny(game.granny, dt, p, game.noise, dangerEvents());
    tickDangers(game.dangers, dt, p, game.farmer, dangerEvents());

    // Exits.
    const exit = placeExit(game.stage);
    if (gap(p.x, p.y, exit.x, exit.y) < exit.r) {
      if (canLeave(game)) {
        if (game.stage === 2) {
          if (windowBlocked(game.granny)) {
            // Granny is at the window: the climb is off, wait her out.
            game.climbTimer = 0;
            if (game.time % 1 < dt) say(exitHint(game, true));
          } else {
            // Squeezing out takes a moment: 1.2s at the window, and Granny
            // can still arrive and stop you mid-climb.
            game.climbTimer += dt;
            if (game.climbTimer >= 1.2) {
              endRun(true, 'You slipped out the window while he sawed the loaf.');
            }
          }
        } else {
          game.stage += 1;
          resetStageActors();
          say(game.stage === 1 ? 'Into the Hay Barn — the oven is waiting.' : 'Into the Kitchen — plate the decoy!');
        }
      } else if (game.time % 1 < dt) {
        say(exitHint(game, false));
      }
    } else {
      // Stepped away from the exit: the climb starts over.
      game.climbTimer = 0;
    }

    if (game.bannerTimer > 0) game.bannerTimer -= dt;
  }
  game.step = step;

  function collectIngredient(ing) {
    game.collected.add(ing.id);
    game.score += award(POINTS.pick, game.round);
    audio.gobble();
    say(`Picked up ${ing.label} (+${award(POINTS.pick, game.round)}) — ${game.collected.size}/6`);
  }

  function render() {
    ctx.clearRect(0, 0, STAGE_W, STAGE_H);
    const t = game.time;

    if (game.screen === 'title') {
      drawWorld(ctx, 0, t, game.bake);
      for (const g of game.gates) drawGate(ctx, g, t);
      for (const ing of SPOTS) drawSpot(ctx, ing, game.collected.has(ing.id), t);
      drawTurkeyTray(ctx, 250, 600, t);
      drawFarmer(ctx, game.farmer, t, FARMER.sight);
      game.buttons = [
        { id: 'start', label: '▶  START THE ESCAPE', x: 490, y: 500, w: 300, h: 56 },
        { id: 'how', label: 'HOW TO PLAY', x: 540, y: 572, w: 200, h: 44 },
      ];
      drawTitle(ctx, t, game.buttons);
      return;
    }

    if (game.screen === 'story') {
      drawWorld(ctx, 0, t, game.bake);
      game.buttons = [{ id: 'begin', label: 'BEGIN THE BAKE', x: 490, y: 500, w: 300, h: 52 }];
      drawStory(ctx, game.buttons);
      return;
    }

    if (game.screen === 'end') {
      drawWorld(ctx, game.stage, t, game.bake);
      const roundTwo = roundTwoUnlocked(game.round, game.escaped);
      game.buttons = roundTwo
        ? [
          { id: 'round2', label: '▶  PLAY ROUND 2', x: 440, y: 492, w: 400, h: 52, hot: true },
          { id: 'again', label: '↻  RUN AGAIN', x: 490, y: 556, w: 300, h: 44 },
          { id: 'title', label: 'BACK TO TITLE', x: 540, y: 612, w: 200, h: 36 },
        ]
        : [
          { id: 'again', label: '↻  RUN AGAIN', x: 440, y: 492, w: 400, h: 56 },
          { id: 'title', label: 'BACK TO TITLE', x: 490, y: 564, w: 300, h: 44 },
        ];
      drawEnd(ctx, {
        escaped: game.escaped,
        endReason: game.endReason,
        score: game.score,
        distance: game.distance,
        timeLeft: game.timeLeft,
        collected: game.collected,
        bones: game.bones.size,
        lives: game.lives,
        roundTwo,
      }, game.buttons);
      return;
    }

    // Play screen.
    drawWorld(ctx, game.stage, t, game.bake);
    drawDoor(ctx, game.stage, canLeave(game), t);
    // Climbing out: a progress ring on the window while the turkey squeezes.
    if (game.stage === 2 && game.climbTimer > 0) {
      const frac = Math.min(1, game.climbTimer / 1.2);
      ctx.fillStyle = 'rgba(0,0,0,0.55)';
      ctx.beginPath();
      ctx.roundRect(WINDOW_AT.x - 62, WINDOW_AT.y - 78, 124, 22, 8);
      ctx.fill();
      ctx.fillStyle = '#7fae4c';
      ctx.beginPath();
      ctx.roundRect(WINDOW_AT.x - 60, WINDOW_AT.y - 76, 120 * frac, 18, 6);
      ctx.fill();
      ctx.font = 'bold 12px "Trebuchet MS", Verdana, sans-serif';
      ctx.fillStyle = '#fff';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('CLIMBING OUT…', WINDOW_AT.x, WINDOW_AT.y - 67);
    }
    if (game.stage === 0) {
      for (const g of game.gates) drawGate(ctx, g, t);
    }
    if (game.stage === 1) drawOven(ctx, game.bake, t);
    if (game.stage === 2) drawDecoy(ctx, game.decoyPlaced, game.farmer.state === 'carving');
    if (game.stage === 0) {
      for (const ing of SPOTS) drawSpot(ctx, ing, game.collected.has(ing.id), t);
    }
    for (const bone of BONES) {
      if (bone.stage === game.stage) drawBone(ctx, bone, game.bones.has(bone.stage), t);
    }
    drawSpare(ctx, SPARE_AT.x, SPARE_AT.y, t, game.spareShown);
    // Corn lure marker.
    if (game.noise.lure) {
      ctx.font = '26px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('🌽', game.noise.lure.x, game.noise.lure.y);
    }
    for (const f of game.dangers.forks) drawFork(ctx, f);
    for (const k of game.dangers.knives) drawKnife(ctx, k);
    for (const b of game.dangers.bursts) drawBurst(ctx, b, t);
    drawGranny(ctx, game.granny, t);
    drawFarmer(ctx, game.farmer, t, FARMER.sight);
    drawTurkey(ctx, game.player, t);
    drawBar(ctx, {
      stage: game.stage,
      round: game.round,
      stageGoal: game.stageGoal,
      collected: game.collected,
      bones: game.bones.size,
      bake: game.bake,
      decoyPlaced: game.decoyPlaced,
      servedTimer: game.servedTimer,
      timeLeft: game.timeLeft,
      lives: game.lives,
      score: game.score,
      noise: game.noise,
      cornLeft: game.cornLeft,
      cloakLeft: game.cloakLeft,
      farmer: game.farmer,
    });
    drawMinimap(ctx, {
      stage: game.stage,
      player: game.player,
      farmer: game.farmer,
      granny: game.granny,
      collected: game.collected,
    });
    drawRoster(ctx, { farmer: game.farmer, granny: game.granny });
    drawLog(ctx, game.log);
    // Mute button, bottom-right of the play field: the roster panel owns
    // the top-right, and the oven bursts own the bottom-right flames — the
    // corner itself stays clear of both.
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.beginPath(); ctx.arc(STAGE_W - 28, STAGE_H - 28, 20, 0, Math.PI * 2); ctx.fill();
    ctx.font = '18px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(audio.muted ? '🔇' : '🔊', STAGE_W - 28, STAGE_H - 27);
    game.buttons = [{ id: 'mute', label: '', x: STAGE_W - 48, y: STAGE_H - 48, w: 40, h: 40 }];

    if (game.bannerTimer > 0) {
      ctx.font = `bold 26px ${'"Trebuchet MS", Verdana, sans-serif'}`;
      const w = ctx.measureText(game.banner).width + 60;
      ctx.fillStyle = 'rgba(42,26,8,0.85)';
      ctx.beginPath();
      ctx.roundRect(STAGE_W / 2 - w / 2, BAR_H + 84, w, 52, 10);
      ctx.fill();
      ctx.font = `bold 26px ${'"Trebuchet MS", Verdana, sans-serif'}`;
      ctx.fillStyle = '#ffe9a8';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(game.banner, STAGE_W / 2, BAR_H + 111);
    }
  }

  function handleClicks() {
    if (!keys.pointer.clicked) return;
    for (const b of game.buttons) {
      if (insideButton(keys.pointer, b)) {
        audio.unlock();
        if (b.id === 'start' || b.id === 'how') game.screen = 'story';
        else if (b.id === 'begin') startRun(1, 1);
        else if (b.id === 'again') startRun(1, game.round);
        else if (b.id === 'round2') startRun(1, 2);
        else if (b.id === 'title') { game.screen = 'title'; audio.stopLoop(); }
        else if (b.id === 'mute') audio.toggleMute();
        return;
      }
    }
  }

  function frame() {
    const dt = 1 / 60;
    if (!game.shotFrozen) {
      if (game.screen === 'play' && !game.autoMode) {
        step(dt, keys.held, keys.tapped);
      }
      if (keys.hit('m')) audio.toggleMute();
      if (game.screen === 'end' && keys.hit('r')) startRun(1, game.round);
      if (game.screen === 'title' && keys.hit('enter', ' ')) game.screen = 'story';
      if (game.screen === 'story' && keys.hit('enter', ' ')) startRun(1, 1);
      handleClicks();
      if (game.screen !== 'play') game.time += dt;
    }
    render();
    keys.endTurn();
    requestAnimationFrame(frame);
  }

  // Shot mode: build a real played frame, then freeze it.
  const params = readShotParams();
  if (params.shot) {
    applyShot(game, params);
  }

  requestAnimationFrame(frame);
  return game;
}

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
// Exposed for play-testing and debugging only; the game never reads it.
window.__ovenBreak = makeGame(canvas, ctx);
