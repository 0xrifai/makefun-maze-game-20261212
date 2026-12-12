// Shared numbers for The Inkbound Labyrinth: canvas size, palette, the three
// difficulties, and how each of the five charted depths is sized and stocked.

export const CANVAS_WIDTH = 1280;
export const CANVAS_HEIGHT = 720;

// Ink, parchment, teal and lantern gold. The exit gate is always the gold.
export const PALETTE = {
  inkDeep: '#0d1b26',
  inkPanel: '#12262f',
  inkWall: '#1d3a44',
  parchment: '#e8d9b0',
  parchmentDim: '#b7a67e',
  teal: '#2e8b8b',
  tealBright: '#4fd1c5',
  gold: '#ffc94d',
  goldDeep: '#d9930d',
  ember: '#ff7a59',
  violet: '#9b7ede',
  chalk: '#f4f1e4',
};

// Wanderer is a stroll, Cartographer is the intended survey, Nightmare is a
// bigger maze with a thirstier lantern and more wisps on patrol.
export const DIFFICULTIES = {
  wanderer: {
    label: 'Wanderer',
    blurb: 'Small charts, generous oil, sleepy wisps.',
    sizeBonus: -2,
    startingOil: 130,
    oilDrainPerSecond: 0.55,
    wispCount: 1,
    threadCharges: 4,
    chalkMarks: 14,
    scoreMultiplier: 1,
  },
  cartographer: {
    label: 'Cartographer',
    blurb: 'The intended survey: keys, doors and hungry dark.',
    sizeBonus: 0,
    startingOil: 100,
    oilDrainPerSecond: 0.8,
    wispCount: 2,
    threadCharges: 3,
    chalkMarks: 10,
    scoreMultiplier: 2,
  },
  nightmare: {
    label: 'Nightmare',
    blurb: 'Vast ink, a leaking lantern, wisps everywhere.',
    sizeBonus: 3,
    startingOil: 80,
    oilDrainPerSecond: 1.15,
    wispCount: 4,
    threadCharges: 2,
    chalkMarks: 7,
    scoreMultiplier: 4,
  },
};

// Five depths. Later charts are larger, loopier, and stock more trouble:
// locked brass doors from depth two, extra wells to balance the drain.
export const LEVEL_PLANS = [
  { name: 'The Shallow Margin', columns: 13, rows: 9, loops: 2, doors: 0, shards: 4, wells: 1 },
  { name: 'Brassbound Stacks', columns: 15, rows: 10, loops: 3, doors: 1, shards: 5, wells: 2 },
  { name: 'The Drowned Index', columns: 17, rows: 11, loops: 4, doors: 1, shards: 6, wells: 2 },
  { name: 'Wisp Hollow', columns: 19, rows: 12, loops: 5, doors: 2, shards: 7, wells: 3 },
  { name: 'The Sealed Folio', columns: 21, rows: 13, loops: 6, doors: 2, shards: 8, wells: 3 },
];

export const PLAYER_SPEED_CELLS_PER_SECOND = 4.6;
export const PLAYER_RADIUS_CELLS = 0.27;
export const LANTERN_REVEAL_RADIUS_CELLS = 2.35;
export const WRONG_TURN_OIL_COST = 4;
export const WISP_TOUCH_OIL_COST = 12;
export const THREAD_HINT_SCORE_COST = 150;
export const SHARD_SCORE = 250;
export const WELL_OIL_REFILL = 45;
