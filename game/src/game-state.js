// The run itself: five depths, a lantern that burns oil, brass keys and
// locked doors, chalk, a costly thread of guidance, patrolling wisps, and
// the timed, counted score the whole survey is judged by.
import {
  DIFFICULTIES,
  LEVEL_PLANS,
  LANTERN_REVEAL_RADIUS_CELLS,
  PLAYER_RADIUS_CELLS,
  PLAYER_SPEED_CELLS_PER_SECOND,
  SHARD_SCORE,
  THREAD_HINT_SCORE_COST,
  WELL_OIL_REFILL,
  WISP_TOUCH_OIL_COST,
  WRONG_TURN_OIL_COST,
} from './config.js';
import { cellAt, cellKey, edgeKeyBetween, generateChart, DIRECTIONS } from './maze-generator.js';
import { findPathBetweenCells } from './pathfinding.js';

export function formatRunTime(totalSeconds) {
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = Math.floor(totalSeconds % 60);
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

export function createRun(seedBase = `inkbound-${Date.now()}`) {
  return {
    screen: 'title',
    seedBase,
    difficultyKey: 'cartographer',
    difficulty: DIFFICULTIES.cartographer,
    levelIndex: 0,
    chart: null,
    wallSegments: [],
    player: { x: 0.5, y: 0.5, facingX: 1, facingY: 0, invulnerableUntil: 0, walkPhase: 0 },
    exploredCells: new Set(),
    visitedCells: new Set(),
    chalkMarks: new Set(),
    chalkLeft: 0,
    threadCharges: 0,
    threadPath: null,
    threadVisibleUntil: 0,
    beacon: null,
    wisps: [],
    particles: [],
    banner: null,
    soundQueue: [],
    elapsedSeconds: 0,
    levelElapsedSeconds: 0,
    stepsTaken: 0,
    wrongTurns: 0,
    oil: 0,
    keysHeld: 0,
    score: 0,
    shardsCollected: 0,
    levelsCompleted: 0,
    lastLevelSummary: null,
    lockedDoorMessageAt: -10,
    footstepDistance: 0,
  };
}

function buildWallSegments(chart) {
  const segments = [];
  for (const cell of chart.maze.cells) {
    if (cell.walls.north) segments.push({ x1: cell.x, y1: cell.y, x2: cell.x + 1, y2: cell.y });
    if (cell.walls.west) segments.push({ x1: cell.x, y1: cell.y, x2: cell.x, y2: cell.y + 1 });
    if (cell.y === chart.maze.rows - 1 && cell.walls.south) {
      segments.push({ x1: cell.x, y1: cell.y + 1, x2: cell.x + 1, y2: cell.y + 1 });
    }
    if (cell.x === chart.maze.columns - 1 && cell.walls.east) {
      segments.push({ x1: cell.x + 1, y1: cell.y, x2: cell.x + 1, y2: cell.y + 1 });
    }
  }
  return segments;
}

export function lockedDoorEdges(state) {
  return new Set(state.chart.doors.filter((door) => !door.unlocked).map((door) => door.edge));
}

export function playerCell(state) {
  return { x: Math.floor(state.player.x), y: Math.floor(state.player.y) };
}

export function revealAroundPoint(state, centerX, centerY, radius = LANTERN_REVEAL_RADIUS_CELLS) {
  const { columns, rows } = state.chart.maze;
  for (let y = 0; y < rows; y += 1) {
    for (let x = 0; x < columns; x += 1) {
      if (Math.hypot(x + 0.5 - centerX, y + 0.5 - centerY) <= radius) {
        state.exploredCells.add(cellKey(x, y));
      }
    }
  }
}

function setBanner(state, text, now, seconds = 2.6) {
  state.banner = { text, until: now + seconds };
}

function burstParticles(state, x, y, colour, count = 14) {
  for (let index = 0; index < count; index += 1) {
    const angle = (index / count) * Math.PI * 2;
    state.particles.push({
      x, y,
      vx: Math.cos(angle) * (0.6 + (index % 5) * 0.22),
      vy: Math.sin(angle) * (0.6 + (index % 3) * 0.3) - 0.4,
      age: 0,
      life: 0.7 + (index % 4) * 0.12,
      colour,
    });
  }
}

export function updateParticles(state, deltaSeconds) {
  for (const particle of state.particles) {
    particle.age += deltaSeconds;
    particle.x += particle.vx * deltaSeconds;
    particle.y += particle.vy * deltaSeconds;
    particle.vy += 1.6 * deltaSeconds;
  }
  state.particles = state.particles.filter((particle) => particle.age < particle.life);
}

export function startLevel(state, levelIndex, now = 0) {
  const plan = LEVEL_PLANS[levelIndex];
  const difficulty = state.difficulty;
  state.levelIndex = levelIndex;
  state.chart = generateChart({
    columns: Math.max(9, plan.columns + difficulty.sizeBonus),
    rows: Math.max(7, plan.rows + Math.round(difficulty.sizeBonus / 2)),
    loops: plan.loops,
    doors: plan.doors,
    shards: plan.shards,
    wells: plan.wells,
    wispCount: difficulty.wispCount + Math.floor(levelIndex / 2),
    seed: `${state.seedBase}-depth-${levelIndex + 1}-${state.difficultyKey}`,
  });
  state.wallSegments = buildWallSegments(state.chart);
  state.player.x = state.chart.start.x + 0.5;
  state.player.y = state.chart.start.y + 0.5;
  state.player.invulnerableUntil = 0;
  state.exploredCells = new Set();
  state.visitedCells = new Set([cellKey(state.chart.start.x, state.chart.start.y)]);
  state.chalkMarks = new Set();
  state.chalkLeft = difficulty.chalkMarks;
  state.threadCharges = difficulty.threadCharges;
  state.threadPath = null;
  state.beacon = null;
  state.levelElapsedSeconds = 0;
  state.oil = difficulty.startingOil;
  state.keysHeld = 0;
  state.wisps = state.chart.wispPatrols.map((route, index) => ({
    route,
    routeIndex: index % route.length,
    heading: 1,
    speed: 1.05 + levelIndex * 0.14 + index * 0.08,
    x: route[index % route.length].x + 0.5,
    y: route[index % route.length].y + 0.5,
  }));
  revealAroundPoint(state, state.player.x, state.player.y);
  setBanner(state, `Depth ${levelIndex + 1} — ${plan.name}. Find the golden gate.`, now, 3.4);
  state.screen = 'playing';
}

export function startRun(state, difficultyKey, now = 0) {
  state.difficultyKey = difficultyKey;
  state.difficulty = DIFFICULTIES[difficultyKey];
  state.elapsedSeconds = 0;
  state.stepsTaken = 0;
  state.wrongTurns = 0;
  state.score = 0;
  state.shardsCollected = 0;
  state.levelsCompleted = 0;
  state.lastLevelSummary = null;
  startLevel(state, 0, now);
}

function doorMidpoint(door) {
  return { x: (door.from.x + door.to.x) / 2 + 0.5, y: (door.from.y + door.to.y) / 2 + 0.5 };
}

function blockingSegments(state) {
  const doorSegments = state.chart.doors
    .filter((door) => !door.unlocked)
    .map((door) => {
      const mid = doorMidpoint(door);
      const vertical = door.from.x !== door.to.x;
      return vertical
        ? { x1: mid.x, y1: mid.y - 0.5, x2: mid.x, y2: mid.y + 0.5 }
        : { x1: mid.x - 0.5, y1: mid.y, x2: mid.x + 0.5, y2: mid.y };
    });
  return state.wallSegments.concat(doorSegments);
}

function pushPlayerOutOfWalls(state) {
  const player = state.player;
  for (const segment of blockingSegments(state)) {
    const nearestX = Math.max(Math.min(player.x, Math.max(segment.x1, segment.x2)), Math.min(segment.x1, segment.x2));
    const nearestY = Math.max(Math.min(player.y, Math.max(segment.y1, segment.y2)), Math.min(segment.y1, segment.y2));
    const dx = player.x - nearestX;
    const dy = player.y - nearestY;
    const distance = Math.hypot(dx, dy);
    if (distance > 0 && distance < PLAYER_RADIUS_CELLS) {
      player.x = nearestX + (dx / distance) * PLAYER_RADIUS_CELLS;
      player.y = nearestY + (dy / distance) * PLAYER_RADIUS_CELLS;
    } else if (distance === 0) {
      player.y += PLAYER_RADIUS_CELLS;
    }
  }
}

function isRewardCell(state, cell) {
  const chart = state.chart;
  const spots = [...chart.keys, ...chart.shards, ...chart.wells, chart.exit, chart.start];
  return spots.some((spot) => spot.x === cell.x && spot.y === cell.y);
}

function noteCellEntered(state, cell, now) {
  const key = cellKey(cell.x, cell.y);
  if (state.visitedCells.has(key)) return;
  state.visitedCells.add(key);
  const carved = cellAt(state.chart.maze, cell.x, cell.y);
  const openWays = DIRECTIONS.filter((direction) => !carved.walls[direction.name]).length;
  if (openWays === 1 && !isRewardCell(state, cell)) {
    state.wrongTurns += 1;
    state.oil = Math.max(0, state.oil - WRONG_TURN_OIL_COST);
    setBanner(state, `A dead end. The wrong turn burns ${WRONG_TURN_OIL_COST} oil.`, now);
    state.soundQueue.push('wrongTurn');
  }
}

function collectWhatTheLanternTouches(state, now) {
  const chart = state.chart;
  const near = (spot) => Math.hypot(spot.x + 0.5 - state.player.x, spot.y + 0.5 - state.player.y) < 0.55;

  for (const key of chart.keys) {
    if (!key.taken && near(key)) {
      key.taken = true;
      state.keysHeld += 1;
      setBanner(state, 'Brass key taken. It will open one locked door.', now);
      burstParticles(state, key.x + 0.5, key.y + 0.5, '#ffc94d');
      state.soundQueue.push('keyPickup');
    }
  }
  for (const shard of chart.shards) {
    if (!shard.taken && near(shard)) {
      shard.taken = true;
      state.shardsCollected += 1;
      state.score += SHARD_SCORE * state.difficulty.scoreMultiplier;
      setBanner(state, `Star shard charted. +${SHARD_SCORE * state.difficulty.scoreMultiplier} score.`, now);
      burstParticles(state, shard.x + 0.5, shard.y + 0.5, '#4fd1c5');
      state.soundQueue.push('shardPickup');
    }
  }
  for (const well of chart.wells) {
    if (!well.used && near(well) && state.oil < state.difficulty.startingOil) {
      well.used = true;
      state.oil = Math.min(state.difficulty.startingOil, state.oil + WELL_OIL_REFILL);
      setBanner(state, `Lantern refilled at the ink-well. +${WELL_OIL_REFILL} oil.`, now);
      burstParticles(state, well.x + 0.5, well.y + 0.5, '#ff7a59');
      state.soundQueue.push('oilRefill');
    }
  }
  for (const door of chart.doors) {
    if (door.unlocked) continue;
    const mid = doorMidpoint(door);
    const distance = Math.hypot(mid.x - state.player.x, mid.y - state.player.y);
    if (distance < 0.78 && state.keysHeld > 0) {
      door.unlocked = true;
      state.keysHeld -= 1;
      setBanner(state, 'The brass key turns. The door swings open.', now);
      burstParticles(state, mid.x, mid.y, '#ffc94d', 18);
      state.soundQueue.push('doorUnlock');
    } else if (distance < 0.72 && state.keysHeld === 0 && now - state.lockedDoorMessageAt > 4) {
      state.lockedDoorMessageAt = now;
      setBanner(state, 'Locked fast. A brass key sleeps in some dead end.', now);
    }
  }
}

function completeLevel(state, now) {
  const timeBonus = Math.max(0, Math.round(900 - state.levelElapsedSeconds * 6));
  const oilBonus = Math.round(state.oil * 4);
  const levelScore = (timeBonus + oilBonus) * state.difficulty.scoreMultiplier;
  state.score += levelScore;
  state.levelsCompleted += 1;
  state.lastLevelSummary = {
    depth: state.levelIndex + 1,
    name: LEVEL_PLANS[state.levelIndex].name,
    timeSeconds: state.levelElapsedSeconds,
    steps: state.stepsTaken,
    wrongTurns: state.wrongTurns,
    oilLeft: Math.round(state.oil),
    shards: state.shardsCollected,
    levelScore,
    totalScore: state.score,
  };
  burstParticles(state, state.chart.exit.x + 0.5, state.chart.exit.y + 0.5, '#ffc94d', 42);
  state.soundQueue.push('levelComplete');
  state.screen = state.levelIndex >= LEVEL_PLANS.length - 1 ? 'victory' : 'levelComplete';
}

function moveWisps(state, deltaSeconds, now) {
  for (const wisp of state.wisps) {
    const target = wisp.route[wisp.routeIndex];
    const targetX = target.x + 0.5;
    const targetY = target.y + 0.5;
    const dx = targetX - wisp.x;
    const dy = targetY - wisp.y;
    const distance = Math.hypot(dx, dy);
    const stride = wisp.speed * deltaSeconds;
    if (distance <= stride) {
      wisp.x = targetX;
      wisp.y = targetY;
      wisp.routeIndex += wisp.heading;
      if (wisp.routeIndex >= wisp.route.length - 1 || wisp.routeIndex <= 0) {
        wisp.heading *= -1;
        wisp.routeIndex = Math.max(0, Math.min(wisp.route.length - 1, wisp.routeIndex));
      }
    } else {
      wisp.x += (dx / distance) * stride;
      wisp.y += (dy / distance) * stride;
    }
    const touchDistance = Math.hypot(wisp.x - state.player.x, wisp.y - state.player.y);
    if (touchDistance < 0.46 && now > state.player.invulnerableUntil) {
      state.player.invulnerableUntil = now + 1.6;
      state.oil = Math.max(0, state.oil - WISP_TOUCH_OIL_COST);
      setBanner(state, `A wisp brushes the lantern! −${WISP_TOUCH_OIL_COST} oil.`, now);
      burstParticles(state, state.player.x, state.player.y, '#9b7ede', 16);
      state.soundQueue.push('wispSting');
    }
  }
}

function beaconDirection(state) {
  if (!state.beacon || state.beacon.path.length === 0) return null;
  const waypoint = state.beacon.path[0];
  const targetX = waypoint.x + 0.5;
  const targetY = waypoint.y + 0.5;
  const dx = targetX - state.player.x;
  const dy = targetY - state.player.y;
  if (Math.hypot(dx, dy) < 0.12) {
    state.beacon.path.shift();
    if (state.beacon.path.length === 0) {
      state.beacon = null;
      return null;
    }
    return beaconDirection(state);
  }
  const length = Math.hypot(dx, dy);
  return { dx: dx / length, dy: dy / length };
}

export function updatePlaying(state, deltaSeconds, heldDirection, now) {
  if (state.screen !== 'playing') return;
  state.elapsedSeconds += deltaSeconds;
  state.levelElapsedSeconds += deltaSeconds;
  state.oil = Math.max(0, state.oil - state.difficulty.oilDrainPerSecond * deltaSeconds);

  let direction = heldDirection;
  if (direction.dx !== 0 || direction.dy !== 0) {
    state.beacon = null;
  } else {
    direction = beaconDirection(state) ?? { dx: 0, dy: 0 };
  }

  if (direction.dx !== 0 || direction.dy !== 0) {
    const stride = PLAYER_SPEED_CELLS_PER_SECOND * deltaSeconds;
    state.player.x += direction.dx * stride;
    state.player.y += direction.dy * stride;
    state.player.facingX = direction.dx;
    state.player.facingY = direction.dy;
    state.player.walkPhase += deltaSeconds * 11;
    state.footstepDistance += stride;
    if (state.footstepDistance > 0.55) {
      state.footstepDistance = 0;
      state.soundQueue.push('footstep');
    }
    pushPlayerOutOfWalls(state);
  }

  const cell = playerCell(state);
  const previousKey = state.lastCellKey;
  const currentKey = cellKey(cell.x, cell.y);
  if (previousKey && previousKey !== currentKey) {
    state.stepsTaken += 1;
    noteCellEntered(state, cell, now);
  }
  state.lastCellKey = currentKey;

  revealAroundPoint(state, state.player.x, state.player.y);
  collectWhatTheLanternTouches(state, now);
  moveWisps(state, deltaSeconds, now);
  updateParticles(state, deltaSeconds);

  const exitDistance = Math.hypot(
    state.chart.exit.x + 0.5 - state.player.x,
    state.chart.exit.y + 0.5 - state.player.y,
  );
  if (exitDistance < 0.48) {
    completeLevel(state, now);
    return;
  }
  if (state.oil <= 0) {
    state.screen = 'gameOver';
    state.soundQueue.push('lanternOut');
  }
}

export function dropChalkMark(state, now) {
  if (state.screen !== 'playing') return;
  const cell = playerCell(state);
  const key = cellKey(cell.x, cell.y);
  if (state.chalkMarks.has(key)) {
    state.chalkMarks.delete(key);
    state.chalkLeft += 1;
    setBanner(state, 'Chalk mark rubbed out.', now, 1.6);
    return;
  }
  if (state.chalkLeft <= 0) {
    setBanner(state, 'No chalk left in the satchel.', now);
    return;
  }
  state.chalkMarks.add(key);
  state.chalkLeft -= 1;
  state.soundQueue.push('chalkMark');
}

export function unfurlThreadHint(state, now) {
  if (state.screen !== 'playing') return;
  if (state.threadCharges <= 0) {
    setBanner(state, 'The guiding thread is spent.', now);
    return;
  }
  const blocked = state.keysHeld > 0 ? new Set() : lockedDoorEdges(state);
  let route = findPathBetweenCells(state.chart.maze, playerCell(state), state.chart.exit, blocked);
  let destination = 'the golden gate';
  if (!route) {
    const untakenKey = state.chart.keys.find((key) => !key.taken);
    if (untakenKey) {
      route = findPathBetweenCells(state.chart.maze, playerCell(state), untakenKey, lockedDoorEdges(state));
      destination = 'the brass key';
    }
  }
  if (!route) {
    setBanner(state, 'The thread tangles. No route from here.', now);
    return;
  }
  state.threadCharges -= 1;
  state.score = Math.max(0, state.score - THREAD_HINT_SCORE_COST);
  state.threadPath = route;
  state.threadVisibleUntil = now + 5;
  setBanner(state, `The thread glows toward ${destination}. −${THREAD_HINT_SCORE_COST} score.`, now, 3);
  state.soundQueue.push('threadHint');
}

export function setRouteBeacon(state, cell, now) {
  if (state.screen !== 'playing') return false;
  const blocked = state.keysHeld > 0 ? new Set() : lockedDoorEdges(state);
  const route = findPathBetweenCells(state.chart.maze, playerCell(state), cell, blocked);
  if (!route || route.length < 2) {
    setBanner(state, 'No charted route there — a locked door may bar the way.', now);
    return false;
  }
  state.beacon = { x: cell.x, y: cell.y, path: route.slice(1) };
  setBanner(state, 'Beacon planted. The lantern walks the charted route.', now, 1.8);
  return true;
}

export function compassBearingToExit(state) {
  const dx = state.chart.exit.x + 0.5 - state.player.x;
  const dy = state.chart.exit.y + 0.5 - state.player.y;
  return { angle: Math.atan2(dy, dx), cellsAway: Math.round(Math.hypot(dx, dy)) };
}

export { edgeKeyBetween };
