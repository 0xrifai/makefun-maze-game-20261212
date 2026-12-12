// The cartographer's map: blank hatched ink where the lantern has never
// been, parchment corridors where it has. It fills in as the run explores.
import { PALETTE } from './config.js';
import { cellKey } from './maze-generator.js';

export function chartedPercent(state) {
  const total = state.chart.maze.columns * state.chart.maze.rows;
  return Math.round((state.exploredCells.size / total) * 100);
}

export function drawMinimap(ctx, state, rect) {
  const { columns, rows } = state.chart.maze;
  const cellSize = Math.min(rect.width / columns, rect.height / rows);
  const originX = rect.x + (rect.width - cellSize * columns) / 2;
  const originY = rect.y + (rect.height - cellSize * rows) / 2;

  ctx.save();
  ctx.fillStyle = '#0a161f';
  ctx.fillRect(rect.x, rect.y, rect.width, rect.height);
  ctx.strokeStyle = PALETTE.parchmentDim;
  ctx.lineWidth = 2;
  ctx.strokeRect(rect.x, rect.y, rect.width, rect.height);

  for (const cell of state.chart.maze.cells) {
    const px = originX + cell.x * cellSize;
    const py = originY + cell.y * cellSize;
    const explored = state.exploredCells.has(cellKey(cell.x, cell.y));
    if (explored) {
      ctx.fillStyle = '#cdbb8a';
      ctx.fillRect(px, py, cellSize, cellSize);
    } else {
      ctx.fillStyle = '#16262f';
      ctx.fillRect(px, py, cellSize, cellSize);
      ctx.strokeStyle = 'rgba(183,166,126,0.16)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(px, py + cellSize);
      ctx.lineTo(px + cellSize, py);
      ctx.stroke();
    }
  }

  // Walls only where charted, so the map visibly grows corridor by corridor.
  ctx.strokeStyle = '#17303c';
  ctx.lineWidth = Math.max(1.4, cellSize * 0.16);
  ctx.lineCap = 'round';
  for (const cell of state.chart.maze.cells) {
    if (!state.exploredCells.has(cellKey(cell.x, cell.y))) continue;
    const px = originX + cell.x * cellSize;
    const py = originY + cell.y * cellSize;
    ctx.beginPath();
    if (cell.walls.north) { ctx.moveTo(px, py); ctx.lineTo(px + cellSize, py); }
    if (cell.walls.west) { ctx.moveTo(px, py); ctx.lineTo(px, py + cellSize); }
    if (cell.walls.south) { ctx.moveTo(px, py + cellSize); ctx.lineTo(px + cellSize, py + cellSize); }
    if (cell.walls.east) { ctx.moveTo(px + cellSize, py); ctx.lineTo(px + cellSize, py + cellSize); }
    ctx.stroke();
  }

  const mark = (spot, colour, radiusScale = 0.3) => {
    if (!state.exploredCells.has(cellKey(spot.x, spot.y))) return;
    ctx.fillStyle = colour;
    ctx.beginPath();
    ctx.arc(originX + (spot.x + 0.5) * cellSize, originY + (spot.y + 0.5) * cellSize, cellSize * radiusScale, 0, Math.PI * 2);
    ctx.fill();
  };
  for (const key of state.chart.keys) if (!key.taken) mark(key, PALETTE.goldDeep, 0.34);
  for (const shard of state.chart.shards) if (!shard.taken) mark(shard, PALETTE.teal, 0.24);
  for (const well of state.chart.wells) if (!well.used) mark(well, PALETTE.ember, 0.26);
  for (const wisp of state.wisps) {
    mark({ x: Math.floor(wisp.x), y: Math.floor(wisp.y) }, PALETTE.violet, 0.3);
  }

  // The golden gate, once charted, is the brightest thing on the map.
  const exit = state.chart.exit;
  if (state.exploredCells.has(cellKey(exit.x, exit.y))) {
    const px = originX + exit.x * cellSize;
    const py = originY + exit.y * cellSize;
    ctx.fillStyle = PALETTE.gold;
    ctx.fillRect(px + 1, py + 1, cellSize - 2, cellSize - 2);
    ctx.fillStyle = '#5c3d00';
    ctx.font = `bold ${Math.max(9, cellSize * 0.62)}px Georgia, serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('E', px + cellSize / 2, py + cellSize / 2 + 1);
  }

  // The cartographer, a white-ringed teal dot.
  const playerPx = originX + state.player.x * cellSize;
  const playerPy = originY + state.player.y * cellSize;
  ctx.fillStyle = PALETTE.tealBright;
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(playerPx, playerPy, Math.max(3.5, cellSize * 0.34), 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}
