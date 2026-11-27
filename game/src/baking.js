// Second Helping — the Hay Barn bake: keep the oven in the green band.
// One job: temperature, progress, and the burnt / raw / just-right states.
// Hold the heat too long and the loaf scorches black: one ingredient is
// lost to the fire (a spare sack appears in the barn) and the bake restarts.

import { OVEN } from './tune.js';
import { clamp } from './dice.js';

export function makeBake() {
  return {
    temp: OVEN.start,
    progress: 0,
    done: false,
    state: 'cold', // cold | good | hot | scorched
    scorchTime: 0, // seconds held at scorching heat
    smoke: 0, // 0–1, how much smoke the oven is giving off
  };
}

export function tickBake(bake, dt, stoking, nearOven, events) {
  if (bake.done) return;
  if (stoking && nearOven) {
    bake.temp += OVEN.stoke * dt;
  } else {
    bake.temp -= OVEN.cool * dt;
  }
  // The oven always drifts a little toward room temperature.
  bake.temp += (140 - bake.temp) * OVEN.drift * 0.001 * dt * 60;
  bake.temp = clamp(bake.temp, 60, 320);

  if (bake.temp >= OVEN.scorch) {
    bake.state = 'scorched';
    bake.progress = clamp(bake.progress - OVEN.scorchLeak * dt, 0, 100);
    bake.scorchTime += dt;
    bake.smoke = clamp(bake.smoke + dt * 1.4, 0, 1);
    if (bake.scorchTime >= OVEN.burnHold && bake.progress > 0) {
      bake.scorchTime = 0;
      bake.progress = 25; // the loaf is ruined: start the bake over
      bake.temp = 200;
      events.onBurnt();
    }
  } else if (bake.temp >= OVEN.goodLo && bake.temp <= OVEN.goodHi) {
    bake.state = 'good';
    bake.progress = clamp(bake.progress + OVEN.gain * dt, 0, 100);
    bake.scorchTime = 0;
    bake.smoke = clamp(bake.smoke - dt * 0.5, 0, 1);
  } else if (bake.temp > OVEN.goodHi) {
    bake.state = 'hot';
    bake.progress = clamp(bake.progress - OVEN.leak * dt, 0, 100);
    bake.scorchTime = 0;
    bake.smoke = clamp(bake.smoke + dt * 0.4, 0, 1);
  } else {
    bake.state = 'cold';
    bake.progress = clamp(bake.progress - OVEN.leak * 0.6 * dt, 0, 100);
    bake.scorchTime = 0;
    bake.smoke = clamp(bake.smoke - dt * 0.6, 0, 1);
  }

  if (bake.progress >= 100) {
    bake.done = true;
    bake.state = 'good';
    bake.smoke = 0;
  }
}

export function bakeLine(bake) {
  if (bake.done) return 'Decoy baked! Golden brown. To the kitchen!';
  if (bake.state === 'scorched') return 'SCORCHED! Let it cool — the crust is black.';
  if (bake.state === 'hot') return 'Too hot! Ease off the stoking.';
  if (bake.state === 'good') return 'Just right — hold it in the green!';
  return 'Too cold — stoke the oven (hold SPACE near it).';
}
