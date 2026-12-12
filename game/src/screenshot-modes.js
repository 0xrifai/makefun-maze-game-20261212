// Deterministic poses for the hand-in screenshots (?shot=cover and friends).
// Each one drives the real game state — a seeded chart, a partly filled map,
// a counted run — so the pictures are honest renders of the game's own code.
import { cellKey } from './maze-generator.js';
import { findPathBetweenCells } from './pathfinding.js';
import { revealAroundPoint, startLevel, startRun } from './game-state.js';

function revealAlongRoute(state, route, fraction, radius = 1.55) {
  const upto = Math.max(1, Math.floor(route.length * fraction));
  for (let index = 0; index < upto; index += 1) {
    revealAroundPoint(state, route[index].x + 0.5, route[index].y + 0.5, radius);
  }
}

function poseMidRun(state, now, pose) {
  startRun(state, pose.difficulty, now);
  startLevel(state, pose.levelIndex, now);
  const route = findPathBetweenCells(state.chart.maze, state.chart.start, state.chart.exit);
  revealAlongRoute(state, route, pose.progress, pose.revealRadius ?? 1.55);
  // A few wrong branches charted too, as a real survey would leave behind.
  for (const shard of state.chart.shards.slice(0, 2)) {
    revealAroundPoint(state, shard.x + 0.5, shard.y + 0.5, 1.3);
  }
  revealAroundPoint(state, state.chart.exit.x + 0.5, state.chart.exit.y + 0.5, 1.5);

  const playerCell = route[Math.floor(route.length * pose.progress)];
  state.player.x = playerCell.x + 0.5;
  state.player.y = playerCell.y + 0.5;
  state.player.facingX = 1;
  state.player.facingY = 0;
  state.lastCellKey = cellKey(playerCell.x, playerCell.y);
  revealAroundPoint(state, state.player.x, state.player.y);

  state.elapsedSeconds = pose.elapsedSeconds;
  state.levelElapsedSeconds = pose.elapsedSeconds;
  state.stepsTaken = pose.stepsTaken;
  state.wrongTurns = pose.wrongTurns;
  state.oil = pose.oil;
  state.keysHeld = pose.keysHeld;
  state.score = pose.score;
  state.shardsCollected = pose.shardsCollected;
  if (state.chart.shards[0]) state.chart.shards[0].taken = true;
  state.chalkMarks = new Set(
    [0.18, 0.34, 0.47].map((at) => {
      const cell = route[Math.floor(route.length * at)];
      return cellKey(cell.x, cell.y);
    }),
  );
  state.chalkLeft = Math.max(0, state.chalkLeft - state.chalkMarks.size);
  state.threadPath = findPathBetweenCells(state.chart.maze, playerCell, state.chart.exit);
  state.threadVisibleUntil = now + 60;
  state.threadCharges = Math.max(0, state.threadCharges - 1);
  state.beacon = { x: state.chart.exit.x, y: state.chart.exit.y, path: [] };
  state.banner = { text: pose.banner, until: now + 60 };
  state.screen = 'playing';
  return route;
}

export function applyScreenshotMode(state, mode, now) {
  if (mode === 'title') {
    startRun(state, 'cartographer', now);
    startLevel(state, 1, now);
    const route = findPathBetweenCells(state.chart.maze, state.chart.start, state.chart.exit);
    revealAlongRoute(state, route, 0.55);
    revealAroundPoint(state, state.chart.exit.x + 0.5, state.chart.exit.y + 0.5, 1.8);
    state.elapsedSeconds = 0;
    state.stepsTaken = 0;
    state.score = 0;
    state.banner = null;
    state.screen = 'title';
    return true;
  }
  if (mode === 'cover') {
    state.seedBase = 'inkbound-cover-13';
    poseMidRun(state, now, {
      difficulty: 'cartographer',
      levelIndex: 1,
      progress: 0.38,
      revealRadius: 1.25,
      elapsedSeconds: 83,
      stepsTaken: 87,
      wrongTurns: 3,
      oil: 68,
      keysHeld: 1,
      score: 1450,
      shardsCollected: 2,
      banner: 'The thread glows toward the golden gate. −150 score.',
    });
    return true;
  }
  if (mode === 'depth') {
    poseMidRun(state, now, {
      difficulty: 'nightmare',
      levelIndex: 3,
      progress: 0.46,
      elapsedSeconds: 214,
      stepsTaken: 163,
      wrongTurns: 6,
      oil: 34,
      keysHeld: 1,
      score: 3920,
      shardsCollected: 5,
      banner: 'Wisp Hollow — oil low, wisps on patrol, gate due south.',
    });
    return true;
  }
  if (mode === 'victory') {
    const route = poseMidRun(state, now, {
      difficulty: 'cartographer',
      levelIndex: 4,
      progress: 0.96,
      elapsedSeconds: 487,
      stepsTaken: 412,
      wrongTurns: 9,
      oil: 41,
      keysHeld: 0,
      score: 9840,
      shardsCollected: 17,
      banner: 'The final gate opens.',
    });
    revealAlongRoute(state, route, 1, 3.4);
    // An atlas nearly complete: only a few stubborn pockets stay ink.
    state.exploredCells = new Set(
      state.chart.maze.cells
        .filter((cell) => (cell.x * 7 + cell.y * 13) % 9 !== 0)
        .map((cell) => cellKey(cell.x, cell.y)),
    );
    state.player.x = state.chart.exit.x + 0.5;
    state.player.y = state.chart.exit.y + 0.5;
    state.threadPath = null;
    state.beacon = null;
    state.banner = null;
    state.levelsCompleted = 5;
    state.lastLevelSummary = {
      depth: 5,
      name: 'The Sealed Folio',
      timeSeconds: 132,
      steps: state.stepsTaken,
      wrongTurns: state.wrongTurns,
      oilLeft: 41,
      shards: state.shardsCollected,
      levelScore: 2210,
      totalScore: state.score,
    };
    state.screen = 'victory';
    return true;
  }
  return false;
}
