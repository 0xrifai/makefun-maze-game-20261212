// Grows a chart: a perfect maze carved by a wandering pen, a few loops
// knocked through for route choices, then the exit, keys, locked brass
// doors, star shards, oil wells and wisp patrols placed with intent.
import { createSeededRandom } from './seeded-random.js';
import { findPathBetweenCells, floodDistancesFrom } from './pathfinding.js';

export const DIRECTIONS = [
  { name: 'north', dx: 0, dy: -1, opposite: 'south' },
  { name: 'east', dx: 1, dy: 0, opposite: 'west' },
  { name: 'south', dx: 0, dy: 1, opposite: 'north' },
  { name: 'west', dx: -1, dy: 0, opposite: 'east' },
];

export function cellKey(x, y) {
  return `${x},${y}`;
}

export function edgeKeyBetween(a, b) {
  const first = cellKey(a.x, a.y);
  const second = cellKey(b.x, b.y);
  return first < second ? `${first}|${second}` : `${second}|${first}`;
}

function blankCells(columns, rows) {
  const cells = [];
  for (let y = 0; y < rows; y += 1) {
    for (let x = 0; x < columns; x += 1) {
      cells.push({ x, y, walls: { north: true, east: true, south: true, west: true } });
    }
  }
  return cells;
}

export function cellAt(maze, x, y) {
  if (x < 0 || y < 0 || x >= maze.columns || y >= maze.rows) return null;
  return maze.cells[y * maze.columns + x];
}

function carvePerfectMaze(maze, random) {
  const visited = new Set([cellKey(0, 0)]);
  const penStack = [cellAt(maze, 0, 0)];
  while (penStack.length > 0) {
    const current = penStack[penStack.length - 1];
    const unvisitedNeighbours = DIRECTIONS
      .map((direction) => ({ direction, cell: cellAt(maze, current.x + direction.dx, current.y + direction.dy) }))
      .filter(({ cell }) => cell && !visited.has(cellKey(cell.x, cell.y)));
    if (unvisitedNeighbours.length === 0) {
      penStack.pop();
      continue;
    }
    const { direction, cell: next } = random.pick(unvisitedNeighbours);
    current.walls[direction.name] = false;
    next.walls[direction.opposite] = false;
    visited.add(cellKey(next.x, next.y));
    penStack.push(next);
  }
}

// Loops give route choices, but never a way around a locked door: a knock
// that would let the start reach the exit past a door is put back.
function knockThroughLoops(maze, random, loopCount, doors, start, exit) {
  let knocked = 0;
  let attempts = 0;
  while (knocked < loopCount && attempts < loopCount * 60) {
    attempts += 1;
    const cell = random.pick(maze.cells);
    const direction = random.pick(DIRECTIONS);
    const neighbour = cellAt(maze, cell.x + direction.dx, cell.y + direction.dy);
    if (!neighbour || !cell.walls[direction.name]) continue;
    cell.walls[direction.name] = false;
    neighbour.walls[direction.opposite] = false;
    const doorBypassed = doors.some((door) => (
      floodDistancesFrom(maze, start, new Set([door.edge])).has(cellKey(exit.x, exit.y))
    ));
    if (doorBypassed) {
      cell.walls[direction.name] = true;
      neighbour.walls[direction.opposite] = true;
      continue;
    }
    knocked += 1;
  }
}

function farthestCellFrom(maze, origin, blockedEdges = new Set()) {
  const distances = floodDistancesFrom(maze, origin, blockedEdges);
  let best = origin;
  let bestDistance = -1;
  for (const cell of maze.cells) {
    const distance = distances.get(cellKey(cell.x, cell.y)) ?? -1;
    if (distance > bestDistance) {
      best = cell;
      bestDistance = distance;
    }
  }
  return { cell: best, distance: bestDistance, distances };
}

function deadEndCells(maze, reserved) {
  return maze.cells.filter((cell) => {
    const openWays = DIRECTIONS.filter((direction) => !cell.walls[direction.name]).length;
    return openWays === 1 && !reserved.has(cellKey(cell.x, cell.y));
  });
}

// Doors sit on the true route to the exit; each brass key hides in a dead
// end reachable before its door, so the detour is forced but always fair.
function placeDoorsAndKeys(maze, random, doorCount, start, exit) {
  const doors = [];
  const keys = [];
  const usedEdges = new Set();
  for (let index = 0; index < doorCount; index += 1) {
    // Earlier doors will be unlocked by then, so the route ignores them;
    // this door alone must genuinely bar the way (no loop sneaks past it),
    // and its key must hide in a dead end reachable before it.
    const route = findPathBetweenCells(maze, start, exit);
    if (!route || route.length < 8) break;
    const idealAt = Math.floor(route.length * (0.42 + index * 0.24));
    const reserved = new Set([cellKey(start.x, start.y), cellKey(exit.x, exit.y), ...keys.map((key) => cellKey(key.x, key.y))]);
    let placed = false;
    for (let offset = 0; offset < route.length && !placed; offset += 1) {
      for (const at of [idealAt + offset, idealAt - offset]) {
        if (at < 2 || at >= route.length - 2) continue;
        const edge = edgeKeyBetween(route[at], route[at + 1]);
        if (usedEdges.has(edge)) continue;
        const reachable = floodDistancesFrom(maze, start, new Set([edge]));
        if (reachable.has(cellKey(exit.x, exit.y))) continue;
        const hidingPlaces = deadEndCells(maze, reserved)
          .filter((cell) => reachable.has(cellKey(cell.x, cell.y)))
          .sort((a, b) => (reachable.get(cellKey(b.x, b.y)) ?? 0) - (reachable.get(cellKey(a.x, a.y)) ?? 0));
        if (hidingPlaces.length === 0) continue;
        const keyCell = hidingPlaces[random.nextInt(Math.min(3, hidingPlaces.length))];
        doors.push({ edge, from: route[at], to: route[at + 1], unlocked: false });
        keys.push({ x: keyCell.x, y: keyCell.y, taken: false });
        usedEdges.add(edge);
        placed = true;
        break;
      }
    }
    if (!placed) break;
  }
  return { doors, keys };
}

function scatterIntoDeadEnds(maze, random, count, reserved) {
  const spots = random.shuffled(deadEndCells(maze, reserved));
  const placed = [];
  for (const cell of spots) {
    if (placed.length >= count) break;
    placed.push({ x: cell.x, y: cell.y });
    reserved.add(cellKey(cell.x, cell.y));
  }
  while (placed.length < count) {
    const cell = random.pick(maze.cells);
    if (reserved.has(cellKey(cell.x, cell.y))) continue;
    placed.push({ x: cell.x, y: cell.y });
    reserved.add(cellKey(cell.x, cell.y));
  }
  return placed;
}

// A wisp patrols the corridor between two far-apart cells, so crossing its
// beat is a timing problem the player can read and plan around.
function planWispPatrols(maze, random, wispCount, start) {
  const patrols = [];
  for (let index = 0; index < wispCount; index += 1) {
    const anchor = random.pick(maze.cells.filter((cell) => Math.abs(cell.x - start.x) + Math.abs(cell.y - start.y) > 6));
    if (!anchor) break;
    const { cell: farEnd } = farthestCellFrom(maze, anchor);
    const route = findPathBetweenCells(maze, anchor, farEnd);
    if (route && route.length > 3) patrols.push(route.slice(0, Math.min(route.length, 14)));
  }
  return patrols;
}

export function generateChart({ columns, rows, loops, doors: doorCount, shards, wells, wispCount, seed }) {
  const random = createSeededRandom(seed);
  const maze = { columns, rows, cells: blankCells(columns, rows) };
  carvePerfectMaze(maze, random);

  const start = { x: 0, y: rows - 1 };
  const { cell: exitCell, distance: solutionLength } = farthestCellFrom(maze, start);
  const exit = { x: exitCell.x, y: exitCell.y };

  const { doors, keys } = placeDoorsAndKeys(maze, random, doorCount, start, exit);
  knockThroughLoops(maze, random, loops, doors, start, exit);
  const reserved = new Set([
    cellKey(start.x, start.y),
    cellKey(exit.x, exit.y),
    ...keys.map((key) => cellKey(key.x, key.y)),
  ]);
  const shardCells = scatterIntoDeadEnds(maze, random, shards, reserved)
    .map((cell) => ({ ...cell, taken: false }));
  const wellCells = scatterIntoDeadEnds(maze, random, wells, reserved)
    .map((cell) => ({ ...cell, used: false }));
  const wispPatrols = planWispPatrols(maze, random, wispCount, start);

  return { maze, start, exit, doors, keys, shards: shardCells, wells: wellCells, wispPatrols, solutionLength, seed };
}
