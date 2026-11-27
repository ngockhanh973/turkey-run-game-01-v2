// Second Helping — the three named places and what lives in each.
// One job: per-stage layout, the locked gates, the exits, and the rules
// for moving between stages.

import {
  SPOTS, BONES, GATES, FENCE_TOP, FENCE_BOTTOM, GAP_HALF,
  OVEN_AT, PLATTER_AT, WINDOW_AT, DOOR_AT, SPARE_AT,
} from './tune.js';
import { gap } from './dice.js';

export const PLACE_INFO = [
  {
    name: 'FARMYARD',
    goal: 'Gather 6 ingredients, open 2 gates.',
    floor: 'grass',
    exitLabel: 'BARN DOOR →',
  },
  {
    name: 'HAY BARN',
    goal: 'Bake the decoy: hold the oven green.',
    floor: 'barn',
    exitLabel: 'KITCHEN DOOR →',
  },
  {
    name: 'KITCHEN',
    goal: 'Plate the decoy, then out the window.',
    floor: 'kitchen',
    exitLabel: 'WINDOW →',
  },
];

export function placeStart(stage) {
  if (stage === 0) return { x: 120, y: 430 };
  if (stage === 1) return { x: 120, y: 430 };
  return { x: 120, y: 650 };
}

export function placeExit(stage) {
  if (stage === 0) return { x: DOOR_AT.x, y: DOOR_AT.y, r: 46 };
  if (stage === 1) return { x: DOOR_AT.x, y: DOOR_AT.y, r: 46 };
  return { x: WINDOW_AT.x, y: WINDOW_AT.y, r: 50 };
}

export function canLeave(state) {
  if (state.stage === 0) return state.collected.size >= SPOTS.length;
  if (state.stage === 1) return state.bake.done;
  return state.decoyPlaced;
}

export function exitHint(state, grannyBlocks) {
  if (state.stage === 0) {
    const n = SPOTS.length - state.collected.size;
    if (n > 0) return `${n} ingredient${n === 1 ? '' : 's'} left — the barn door stays shut.`;
    return 'All 6 gathered! Slip through the barn door →';
  }
  if (state.stage === 1) {
    return state.bake.done
      ? 'Decoy baked! Through the kitchen door →'
      : 'Bake the decoy first — the kitchen door stays shut.';
  }
  if (grannyBlocks) return 'Granny is guarding the window! Quiet down or wait her out.';
  return state.decoyPlaced
    ? 'Decoy on the platter! Out the window →'
    : 'Plate the bread turkey first (walk to the platter).';
}

// --- The farmyard gates -------------------------------------------------
// A gate is a gap in a fence line. Closed, the gap is a wall; open, the
// turkey slips through. A tossed cob landing near the lever opens it, and
// so does the farmer wandering far from his post.

export function freshGates() {
  return GATES.map((g) => ({ ...g, open: false }));
}

export function gateAt(x) {
  return GATES.find((g) => Math.abs(g.x - x) < 4) || null;
}

export function gateOpen(gates, x) {
  const g = gates.find((gate) => gate.x === x);
  return g ? g.open : true;
}

// Would a step from (px, py) to (nx, ny) cross a shut fence line?
// Returns the fence x it would hit, or 0 when the way is clear.
export function fenceHit(gates, px, py, nx, ny) {
  for (const g of gates) {
    if ((px - g.x) * (nx - g.x) >= 0) continue; // never crossed this line
    if (ny < FENCE_TOP || ny > FENCE_BOTTOM) continue;
    const inGap = ny > g.gapY - GAP_HALF && ny < g.gapY + GAP_HALF;
    if (inGap && g.open) continue; // open gate: walk through
    return g.x;
  }
  return 0;
}

// A cob landing near a lever throws the bolt. Returns the gate it opened.
export function tryLever(gates, lx, ly) {
  for (const g of gates) {
    if (!g.open && gap(lx, ly, g.leverX, g.leverY) < 120) {
      g.open = true;
      return g;
    }
  }
  return null;
}

// The farmer has wandered off: a gate whose post he has abandoned swings
// open on its own when the turkey rattles it.
export function tryAbandonedGate(gates, farmer, px, py) {
  for (const g of gates) {
    if (!g.open && gap(px, py, g.x, g.gapY) < 60
      && gap(farmer.x, farmer.y, g.x, g.gapY) > 420) {
      g.open = true;
      return g;
    }
  }
  return null;
}

export function ovenSpot() { return { ...OVEN_AT }; }
export function platterSpot() { return { ...PLATTER_AT }; }
export function windowSpot() { return { ...WINDOW_AT }; }
export function spareSpot() { return { ...SPARE_AT }; }
export function boneSpots() { return BONES.map((b) => ({ ...b })); }
