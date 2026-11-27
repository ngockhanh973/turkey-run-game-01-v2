// Second Helping — Round 2, "THE FARMER KNOWS YOUR FACE".
// One job: everything that changes once the turkey escapes the first time.
// The farmer is faster, knives fall closer together, the dinner clock runs
// faster, every point is worth double — and Granny joins the kitchen with
// her rolling pin.

import { ROUND2, POINTS } from './tune.js';

export const ROUND2_TITLE = 'ROUND 2 — THE FARMER KNOWS YOUR FACE';

// Points are doubled in Round 2; pass every award through here.
export function award(base, round) {
  return base * (round === 2 ? ROUND2.scoreMul : 1);
}

export function clockDrain(dt, round) {
  return dt * (round === 2 ? ROUND2.clockMul : 1);
}

export function knifeGap(seconds, round) {
  return seconds * (round === 2 ? ROUND2.knifeGapMul : 1);
}

// The served-timer (Dinner Meter) drains faster once the farmer is wise.
export function servedDrain(dt, round) {
  return dt * (round === 2 ? ROUND2.clockMul : 1);
}

// What the end screen offers after a Round 1 escape.
export function roundTwoUnlocked(round, escaped) {
  return round === 1 && escaped;
}

export function roundTwoSummary() {
  return [
    `Farmer ×${ROUND2.farmerMul} faster`,
    'Knives fall closer together',
    'Dinner clock runs faster',
    `Points ×${ROUND2.scoreMul}`,
    'Granny guards the kitchen',
  ].join('  •  ');
}
