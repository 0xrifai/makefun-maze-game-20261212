// Breadth-first route finding over the carved cells. The thread hint, the
// click-to-walk beacon, wisp patrols and door placement all walk these paths.

const STEPS = [
  { name: 'north', dx: 0, dy: -1 },
  { name: 'east', dx: 1, dy: 0 },
  { name: 'south', dx: 0, dy: 1 },
  { name: 'west', dx: -1, dy: 0 },
];

function keyOf(x, y) {
  return `${x},${y}`;
}

function edgeKeyOf(a, b) {
  const first = keyOf(a.x, a.y);
  const second = keyOf(b.x, b.y);
  return first < second ? `${first}|${second}` : `${second}|${first}`;
}

export function openNeighboursOf(maze, cell, blockedEdges = new Set()) {
  const here = maze.cells[cell.y * maze.columns + cell.x];
  const neighbours = [];
  for (const step of STEPS) {
    if (here.walls[step.name]) continue;
    const next = { x: cell.x + step.dx, y: cell.y + step.dy };
    if (next.x < 0 || next.y < 0 || next.x >= maze.columns || next.y >= maze.rows) continue;
    if (blockedEdges.has(edgeKeyOf(cell, next))) continue;
    neighbours.push(next);
  }
  return neighbours;
}

export function floodDistancesFrom(maze, origin, blockedEdges = new Set()) {
  const distances = new Map([[keyOf(origin.x, origin.y), 0]]);
  const queue = [origin];
  while (queue.length > 0) {
    const current = queue.shift();
    const distance = distances.get(keyOf(current.x, current.y));
    for (const next of openNeighboursOf(maze, current, blockedEdges)) {
      if (distances.has(keyOf(next.x, next.y))) continue;
      distances.set(keyOf(next.x, next.y), distance + 1);
      queue.push(next);
    }
  }
  return distances;
}

export function findPathBetweenCells(maze, origin, goal, blockedEdges = new Set()) {
  if (origin.x === goal.x && origin.y === goal.y) return [{ ...origin }];
  const cameFrom = new Map([[keyOf(origin.x, origin.y), null]]);
  const queue = [origin];
  while (queue.length > 0) {
    const current = queue.shift();
    for (const next of openNeighboursOf(maze, current, blockedEdges)) {
      if (cameFrom.has(keyOf(next.x, next.y))) continue;
      cameFrom.set(keyOf(next.x, next.y), current);
      if (next.x === goal.x && next.y === goal.y) {
        const route = [next];
        let stepBack = current;
        while (stepBack) {
          route.unshift(stepBack);
          stepBack = cameFrom.get(keyOf(stepBack.x, stepBack.y));
        }
        return route;
      }
      queue.push(next);
    }
  }
  return null;
}
