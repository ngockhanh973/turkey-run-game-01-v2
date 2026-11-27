// Oven Break: Second Helping — every number the rest of the game reads.
// One file, one job: tuning, spots and stage data. Nothing here draws or moves.

export const STAGE_W = 1280;
export const STAGE_H = 800;
export const BAR_H = 92;

export const SUPPER_SECONDS = 300; // the dinner clock starts at 5:00
export const HEARTS = 3; // three lost feathers and the run is over

export const WALK_SPEED = 255;
export const SPRINT_SPEED = 345;
export const BODY_R = 19;

export const FARMER = {
  patrol: 95,
  chase: 283, // under the turkey's 345 sprint: running away is the counter
  probe: 175,
  hunt: 130,
  sight: 285,
  halfCone: 0.62,
  earshot: 210,
  grab: 30,
  noticeUp: 130,
  noticeDown: 55,
  rampPerPick: 0.05, // patrol quickens 5% per ingredient gathered (stage 1)
};

export const GRANNY = {
  speed: 118,
  swing: 46,
  guardRadius: 110, // how close she must stand to the window to block it
  noiseToGuard: 50, // she only guards the window when the kitchen is loud
};

export const OVEN = {
  start: 150,
  goodLo: 180,
  goodHi: 220,
  scorch: 285,
  stoke: 46,
  cool: 26,
  drift: 4,
  gain: 13, // progress per second inside the green band
  leak: 7, // progress lost per second too hot
  scorchLeak: 22,
  burnHold: 1.2, // seconds held at scorch before a loaf is ruined
};

export const POINTS = {
  pick: 100,
  bone: 50, // one golden wishbone
  boneSet: 500, // all three wishbones
  baked: 300,
  plated: 200,
  escaped: 500,
  corn: 50, // a tossed cob costs this much score
  spare: 0, // picking the spare sack back up scores nothing, it just repairs
};

export const ROUND2 = {
  farmerMul: 1.25,
  knifeGapMul: 0.62, // knives fall much closer together
  clockMul: 1.4, // the dinner clock runs faster
  scoreMul: 2,
  forkGapMul: 0.7,
};

// Ingredients are spread to the far corners now: two per fenced zone, so
// the turkey has to cross both locked gates to finish the list.
export const SPOTS = [
  { id: 'flour', label: 'Flour', mark: '🌾', x: 150, y: 215 },
  { id: 'butter', label: 'Butter', mark: '🧈', x: 165, y: 695 },
  { id: 'yeast', label: 'Yeast', mark: '🍞', x: 640, y: 175 },
  { id: 'honey', label: 'Honey', mark: '🍯', x: 640, y: 715 },
  { id: 'salt', label: 'Salt', mark: '🧂', x: 1140, y: 215 },
  { id: 'herbs', label: 'Herbs', mark: '🌿', x: 1125, y: 695 },
];

// One golden wishbone per stage, tucked where a hurried bird would miss it.
// Each sits clear of the HUD, the minimap and the stage banner.
export const BONES = [
  { stage: 0, x: 1040, y: 660, hint: 'behind the haystack' },
  { stage: 1, x: 900, y: 148, hint: 'up on the roof beam' },
  { stage: 2, x: 96, y: 445, hint: 'behind the pantry shelf' },
];

// Two locked gates split the farmyard into three pens. Each gate has a
// lever above it: land a tossed cob near the lever, or wait until the
// farmer has wandered far from his post, and the gate creaks open.
export const GATES = [
  { x: 430, gapY: 440, leverX: 430, leverY: 296 },
  { x: 850, gapY: 440, leverX: 850, leverY: 296 },
];
export const FENCE_TOP = 152;
export const FENCE_BOTTOM = 770;
export const GAP_HALF = 52;

export const OVEN_AT = { x: 640, y: 430 };
export const PLATTER_AT = { x: 640, y: 480 };
export const WINDOW_AT = { x: 1180, y: 180 };
export const DOOR_AT = { x: 1230, y: 430 };
export const SPARE_AT = { x: 300, y: 655 }; // where the spare sack appears in the barn

export const STAGE_NAMES = ['FARMYARD', 'HAY BARN', 'KITCHEN'];

export const FARMER_ROUTES = [
  [
    { x: 260, y: 260 }, { x: 640, y: 260 }, { x: 1040, y: 260 },
    { x: 1040, y: 640 }, { x: 640, y: 640 }, { x: 260, y: 640 },
  ],
  [
    { x: 260, y: 300 }, { x: 1020, y: 300 }, { x: 1020, y: 620 }, { x: 260, y: 620 },
  ],
  [ { x: 220, y: 700 }, { x: 1040, y: 700 } ],
];

// Hay bales and the long table the farmer cannot see through.
export const SIGHT_BLOCKS = [
  [
    { x: 180, y: 560, w: 120, h: 70 }, { x: 980, y: 560, w: 120, h: 70 },
    { x: 560, y: 180, w: 130, h: 70 },
  ],
  [
    { x: 300, y: 420, w: 130, h: 80 }, { x: 850, y: 420, w: 130, h: 80 },
  ],
  [ { x: 520, y: 430, w: 240, h: 90 } ],
];

export const TOOLS = {
  corn: { name: 'Corn Toss', key: 'Q', uses: 3, cost: 50 },
  cloak: { name: 'Feather Cloak', key: 'F', uses: 2, cost: 0 },
};
