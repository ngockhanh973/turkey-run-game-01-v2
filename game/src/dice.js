// Second Helping — seeded dice and small geometry helpers.
// One job: deterministic randomness (a shot seed replays the same frame)
// plus the few math bits the AI and the physics both need.

export function makeDice(seed) {
  let a = seed >>> 0;
  if (a === 0) a = 0x9e3779b9;
  return function roll() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function inRange(dice, low, high) {
  return low + dice() * (high - low);
}

export function wholeIn(dice, low, high) {
  return low + Math.floor(dice() * (high - low + 1));
}

export function clamp(v, low, high) {
  return v < low ? low : v > high ? high : v;
}

export function gap(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

export function heading(ax, ay, bx, by) {
  return Math.atan2(by - ay, bx - ax);
}

// Shortest signed turn from `from` toward `to`, in radians.
export function swing(from, to) {
  let d = to - from;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

// Fisher–Yates with our own dice, so a seed shuffles the same way twice.
export function shuffle(dice, list) {
  const out = list.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(dice() * (i + 1));
    const tmp = out[i];
    out[i] = out[j];
    out[j] = tmp;
  }
  return out;
}
