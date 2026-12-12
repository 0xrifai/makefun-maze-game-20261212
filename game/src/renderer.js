// All drawing: the ink-dark labyrinth under lantern light, the heads-up
// survey panel (timer, steps, oil, keys, score), tools, and every screen
// from title to victory. The exit gate is always glowing gold.
import { CANVAS_HEIGHT, CANVAS_WIDTH, DIFFICULTIES, LEVEL_PLANS, PALETTE } from './config.js';
import { cellKey } from './maze-generator.js';
import { compassBearingToExit, formatRunTime } from './game-state.js';
import { chartedPercent, drawMinimap } from './minimap.js';

export const MAZE_RECT = { x: 24, y: 84, width: 848, height: 612 };
export const PANEL_RECT = { x: 892, y: 84, width: 364, height: 612 };
export const MINIMAP_RECT = { x: 908, y: 126, width: 332, height: 238 };

export function mazeCellSize(state) {
  return Math.min(MAZE_RECT.width / state.chart.maze.columns, MAZE_RECT.height / state.chart.maze.rows);
}

export function mazeOrigin(state) {
  const size = mazeCellSize(state);
  return {
    x: MAZE_RECT.x + (MAZE_RECT.width - size * state.chart.maze.columns) / 2,
    y: MAZE_RECT.y + (MAZE_RECT.height - size * state.chart.maze.rows) / 2,
    size,
  };
}

export function canvasPointToCell(state, px, py) {
  const origin = mazeOrigin(state);
  const cell = {
    x: Math.floor((px - origin.x) / origin.size),
    y: Math.floor((py - origin.y) / origin.size),
  };
  if (cell.x < 0 || cell.y < 0 || cell.x >= state.chart.maze.columns || cell.y >= state.chart.maze.rows) return null;
  return cell;
}

// Clickable regions, shared by drawing and by the mouse handler in main.js.
export function buttonRegionsFor(state, muted) {
  const buttons = [];
  const add = (id, x, y, width, height, label, enabled = true) => buttons.push({ id, x, y, width, height, label, enabled });
  if (state.screen === 'title') {
    Object.entries(DIFFICULTIES).forEach(([key, difficulty], index) => {
      add(`difficulty:${key}`, 392, 356 + index * 62, 496, 52, `${difficulty.label} — ${difficulty.blurb}`, true);
    });
    add('start', 512, 552, 256, 56, 'Light the lantern  ▶');
  } else if (state.screen === 'playing' || state.screen === 'paused' || state.screen === 'help') {
    add('thread', 908, 452, 160, 44, `Thread hint (${state.threadCharges})`, state.threadCharges > 0);
    add('chalk', 1080, 452, 160, 44, `Chalk mark (${state.chalkLeft})`, state.chalkLeft > 0);
    add('pause', 908, 506, 104, 40, state.screen === 'paused' ? 'Resume' : 'Pause');
    add('help', 1022, 506, 104, 40, 'Help');
    add('mute', 1136, 506, 104, 40, muted ? 'Unmute' : 'Mute');
    if (state.screen === 'paused') {
      add('resume', 512, 404, 256, 52, 'Resume the survey');
      add('restart', 512, 466, 256, 52, 'Restart this depth');
      add('title', 512, 528, 256, 52, 'Abandon to title');
    }
    if (state.screen === 'help') add('close-help', 512, 586, 256, 50, 'Back to the maze');
  } else if (state.screen === 'levelComplete') {
    add('next', 512, 540, 256, 56, 'Descend to next depth  ▶');
  } else if (state.screen === 'victory') {
    add('again', 392, 560, 232, 54, 'Chart it again');
    add('title', 656, 560, 232, 54, 'Title screen');
  } else if (state.screen === 'gameOver') {
    add('retry', 392, 520, 232, 54, 'Relight & retry depth');
    add('title', 656, 520, 232, 54, 'Title screen');
  }
  return buttons;
}

function roundedRect(ctx, x, y, width, height, radius) {
  ctx.beginPath();
  ctx.roundRect(x, y, width, height, radius);
}

function drawButton(ctx, button, highlighted) {
  ctx.save();
  roundedRect(ctx, button.x, button.y, button.width, button.height, 10);
  ctx.fillStyle = !button.enabled ? '#1a2b33' : highlighted ? PALETTE.gold : '#1d3a44';
  ctx.fill();
  ctx.strokeStyle = highlighted ? PALETTE.goldDeep : PALETTE.parchmentDim;
  ctx.lineWidth = highlighted ? 3 : 1.5;
  ctx.stroke();
  ctx.fillStyle = !button.enabled ? '#5f7268' : highlighted ? '#3a2700' : PALETTE.parchment;
  ctx.font = `bold ${button.width > 300 ? 17 : 16}px Georgia, serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(button.label, button.x + button.width / 2, button.y + button.height / 2 + 1, button.width - 14);
  ctx.restore();
}

function drawTopBar(ctx, state) {
  ctx.save();
  ctx.fillStyle = PALETTE.inkPanel;
  ctx.fillRect(0, 0, CANVAS_WIDTH, 68);
  ctx.strokeStyle = PALETTE.goldDeep;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, 68);
  ctx.lineTo(CANVAS_WIDTH, 68);
  ctx.stroke();

  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.gold;
  ctx.font = 'bold 25px Georgia, serif';
  ctx.fillText('THE INKBOUND LABYRINTH', 24, 26);
  ctx.fillStyle = PALETTE.parchmentDim;
  ctx.font = '15px Georgia, serif';
  const plan = LEVEL_PLANS[state.levelIndex];
  ctx.fillText(`Depth ${state.levelIndex + 1}/5 · ${plan.name} · ${state.difficulty.label}`, 24, 52);

  const stats = [
    ['TIME', formatRunTime(state.elapsedSeconds)],
    ['STEPS', String(state.stepsTaken)],
    ['WRONG TURNS', String(state.wrongTurns)],
    ['KEYS', `⚷ ${state.keysHeld}`],
    ['SHARDS', `◆ ${state.shardsCollected}`],
    ['SCORE', String(state.score)],
  ];
  let cursorX = 470;
  for (const [label, value] of stats) {
    ctx.fillStyle = PALETTE.parchmentDim;
    ctx.font = 'bold 11px Georgia, serif';
    ctx.fillText(label, cursorX, 18);
    ctx.fillStyle = PALETTE.parchment;
    ctx.font = 'bold 24px Georgia, serif';
    ctx.fillText(value, cursorX, 44);
    cursorX += label === 'WRONG TURNS' ? 128 : 112;
  }

  // Lantern oil, the run's heartbeat, as a labelled bar at top right.
  const oilFraction = Math.max(0, Math.min(1, state.oil / state.difficulty.startingOil));
  ctx.fillStyle = PALETTE.parchmentDim;
  ctx.font = 'bold 11px Georgia, serif';
  ctx.fillText('LANTERN OIL', 1140, 18);
  roundedRect(ctx, 1140, 30, 116, 18, 6);
  ctx.fillStyle = '#0a161f';
  ctx.fill();
  roundedRect(ctx, 1142, 32, 112 * oilFraction, 14, 5);
  ctx.fillStyle = oilFraction < 0.25 ? PALETTE.ember : PALETTE.gold;
  ctx.fill();
  ctx.fillStyle = '#3a2700';
  ctx.font = 'bold 12px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText(String(Math.ceil(state.oil)), 1198, 40);
  ctx.restore();
}

function drawMazeFloorAndWalls(ctx, state, origin) {
  const { size } = origin;
  for (const cell of state.chart.maze.cells) {
    const px = origin.x + cell.x * size;
    const py = origin.y + cell.y * size;
    const explored = state.exploredCells.has(cellKey(cell.x, cell.y));
    ctx.fillStyle = explored ? '#d9c48f' : '#13242f';
    ctx.fillRect(px, py, size, size);
    if (!explored) {
      ctx.strokeStyle = 'rgba(79,209,197,0.07)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(px, py + size);
      ctx.lineTo(px + size, py);
      ctx.stroke();
    }
  }
  ctx.lineCap = 'round';
  for (const cell of state.chart.maze.cells) {
    const px = origin.x + cell.x * size;
    const py = origin.y + cell.y * size;
    const explored = state.exploredCells.has(cellKey(cell.x, cell.y));
    ctx.strokeStyle = explored ? '#17303c' : '#33525e';
    ctx.lineWidth = explored ? Math.max(3, size * 0.14) : Math.max(1.6, size * 0.07);
    ctx.beginPath();
    if (cell.walls.north) { ctx.moveTo(px, py); ctx.lineTo(px + size, py); }
    if (cell.walls.west) { ctx.moveTo(px, py); ctx.lineTo(px, py + size); }
    if (cell.walls.south) { ctx.moveTo(px, py + size); ctx.lineTo(px + size, py + size); }
    if (cell.walls.east) { ctx.moveTo(px + size, py); ctx.lineTo(px + size, py + size); }
    ctx.stroke();
  }
  ctx.strokeStyle = PALETTE.parchmentDim;
  ctx.lineWidth = 3;
  ctx.strokeRect(origin.x, origin.y, size * state.chart.maze.columns, size * state.chart.maze.rows);
}

function cellCenter(origin, spot) {
  return { x: origin.x + (spot.x + 0.5) * origin.size, y: origin.y + (spot.y + 0.5) * origin.size };
}

function drawExitGate(ctx, state, origin, now) {
  const { x, y } = cellCenter(origin, state.chart.exit);
  const size = origin.size;
  const pulse = 0.75 + Math.sin(now * 3.2) * 0.25;
  const glow = ctx.createRadialGradient(x, y, 2, x, y, size * 1.7);
  glow.addColorStop(0, `rgba(255,201,77,${0.75 * pulse})`);
  glow.addColorStop(1, 'rgba(255,201,77,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(x - size * 1.7, y - size * 1.7, size * 3.4, size * 3.4);
  ctx.fillStyle = '#7a5200';
  roundedRect(ctx, x - size * 0.34, y - size * 0.42, size * 0.68, size * 0.84, size * 0.3);
  ctx.fill();
  ctx.fillStyle = PALETTE.gold;
  roundedRect(ctx, x - size * 0.26, y - size * 0.34, size * 0.52, size * 0.68, size * 0.24);
  ctx.fill();
  ctx.fillStyle = '#fff3c4';
  ctx.beginPath();
  ctx.arc(x, y - size * 0.05, size * 0.13, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#5c3d00';
  ctx.font = `bold ${Math.max(10, size * 0.3)}px Georgia, serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('EXIT', x, y + size * 0.24);
}

function drawTreasuresAndHazards(ctx, state, origin, now) {
  const size = origin.size;
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  for (const well of state.chart.wells) {
    if (well.used) continue;
    const { x, y } = cellCenter(origin, well);
    ctx.fillStyle = '#8a3b22';
    ctx.beginPath();
    ctx.ellipse(x, y + size * 0.18, size * 0.3, size * 0.16, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.ember;
    ctx.beginPath();
    ctx.moveTo(x, y - size * 0.34);
    ctx.quadraticCurveTo(x + size * 0.22, y + size * 0.05, x, y + size * 0.18);
    ctx.quadraticCurveTo(x - size * 0.22, y + size * 0.05, x, y - size * 0.34);
    ctx.fill();
  }

  for (const shard of state.chart.shards) {
    if (shard.taken) continue;
    const { x, y } = cellCenter(origin, shard);
    const bob = Math.sin(now * 2.6 + shard.x) * size * 0.05;
    ctx.fillStyle = PALETTE.tealBright;
    ctx.strokeStyle = '#0d4f4a';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(x, y - size * 0.3 + bob);
    ctx.lineTo(x + size * 0.2, y + bob);
    ctx.lineTo(x, y + size * 0.3 + bob);
    ctx.lineTo(x - size * 0.2, y + bob);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  for (const key of state.chart.keys) {
    if (key.taken) continue;
    const { x, y } = cellCenter(origin, key);
    ctx.strokeStyle = PALETTE.goldDeep;
    ctx.lineWidth = Math.max(2.4, size * 0.09);
    ctx.beginPath();
    ctx.arc(x - size * 0.14, y - size * 0.12, size * 0.17, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x - size * 0.02, y);
    ctx.lineTo(x + size * 0.3, y + size * 0.3);
    ctx.moveTo(x + size * 0.18, y + size * 0.18);
    ctx.lineTo(x + size * 0.3, y + size * 0.08);
    ctx.stroke();
  }

  for (const door of state.chart.doors) {
    const mid = {
      x: origin.x + ((door.from.x + door.to.x) / 2 + 0.5) * size,
      y: origin.y + ((door.from.y + door.to.y) / 2 + 0.5) * size,
    };
    const vertical = door.from.x !== door.to.x;
    ctx.save();
    ctx.translate(mid.x, mid.y);
    if (!vertical) ctx.rotate(Math.PI / 2);
    ctx.fillStyle = door.unlocked ? 'rgba(122,82,0,0.35)' : '#7a5200';
    ctx.fillRect(-size * 0.09, -size * 0.5, size * 0.18, size);
    if (!door.unlocked) {
      ctx.strokeStyle = PALETTE.gold;
      ctx.lineWidth = Math.max(2, size * 0.07);
      for (const offset of [-0.32, 0, 0.32]) {
        ctx.beginPath();
        ctx.moveTo(0, offset * size - size * 0.1);
        ctx.lineTo(0, offset * size + size * 0.1);
        ctx.stroke();
      }
      ctx.fillStyle = PALETTE.gold;
      ctx.beginPath();
      ctx.arc(0, 0, size * 0.14, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#5c3d00';
      ctx.font = `bold ${Math.max(9, size * 0.24)}px Georgia, serif`;
      ctx.fillText('⚷', 0, 1);
    }
    ctx.restore();
  }

  ctx.strokeStyle = PALETTE.chalk;
  ctx.lineWidth = Math.max(2, size * 0.08);
  ctx.lineCap = 'round';
  for (const mark of state.chalkMarks) {
    const [mx, my] = mark.split(',').map(Number);
    const { x, y } = cellCenter(origin, { x: mx, y: my });
    const arm = size * 0.24;
    ctx.beginPath();
    ctx.moveTo(x - arm, y - arm);
    ctx.lineTo(x + arm, y + arm);
    ctx.moveTo(x + arm, y - arm);
    ctx.lineTo(x - arm, y + arm);
    ctx.stroke();
  }
  ctx.restore();
}

function drawThreadAndBeacon(ctx, state, origin, now) {
  ctx.save();
  if (state.threadPath && now < state.threadVisibleUntil) {
    ctx.strokeStyle = PALETTE.gold;
    ctx.lineWidth = Math.max(3, origin.size * 0.12);
    ctx.setLineDash([origin.size * 0.32, origin.size * 0.2]);
    ctx.lineCap = 'round';
    ctx.beginPath();
    state.threadPath.forEach((cell, index) => {
      const { x, y } = cellCenter(origin, cell);
      if (index === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.stroke();
    ctx.setLineDash([]);
  }
  if (state.beacon) {
    const { x, y } = cellCenter(origin, state.beacon);
    ctx.strokeStyle = PALETTE.ember;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x, y + origin.size * 0.3);
    ctx.lineTo(x, y - origin.size * 0.36);
    ctx.stroke();
    ctx.fillStyle = PALETTE.ember;
    ctx.beginPath();
    ctx.moveTo(x, y - origin.size * 0.36);
    ctx.lineTo(x + origin.size * 0.34, y - origin.size * 0.24);
    ctx.lineTo(x, y - origin.size * 0.12);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

function drawWispsAndPlayer(ctx, state, origin, now) {
  const size = origin.size;
  ctx.save();
  for (const wisp of state.wisps) {
    const x = origin.x + wisp.x * size;
    const y = origin.y + wisp.y * size + Math.sin(now * 4 + wisp.routeIndex) * size * 0.05;
    const glow = ctx.createRadialGradient(x, y, 1, x, y, size * 0.85);
    glow.addColorStop(0, 'rgba(155,126,222,0.8)');
    glow.addColorStop(1, 'rgba(155,126,222,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(x - size * 0.85, y - size * 0.85, size * 1.7, size * 1.7);
    ctx.fillStyle = PALETTE.violet;
    ctx.beginPath();
    ctx.arc(x, y, size * 0.27, Math.PI, 0);
    ctx.quadraticCurveTo(x + size * 0.2, y + size * 0.34, x, y + size * 0.2);
    ctx.quadraticCurveTo(x - size * 0.2, y + size * 0.34, x - size * 0.27, y);
    ctx.fill();
    ctx.fillStyle = '#1c1033';
    ctx.beginPath();
    ctx.arc(x - size * 0.1, y - size * 0.05, size * 0.045, 0, Math.PI * 2);
    ctx.arc(x + size * 0.1, y - size * 0.05, size * 0.045, 0, Math.PI * 2);
    ctx.fill();
  }

  const playerX = origin.x + state.player.x * size;
  const playerY = origin.y + state.player.y * size;
  const lanternGlow = ctx.createRadialGradient(playerX, playerY, 4, playerX, playerY, size * 2.6);
  lanternGlow.addColorStop(0, 'rgba(255,201,77,0.42)');
  lanternGlow.addColorStop(1, 'rgba(255,201,77,0)');
  ctx.fillStyle = lanternGlow;
  ctx.fillRect(playerX - size * 2.6, playerY - size * 2.6, size * 5.2, size * 5.2);

  const blink = now < state.player.invulnerableUntil && Math.floor(now * 10) % 2 === 0;
  ctx.globalAlpha = blink ? 0.45 : 1;
  const bob = Math.sin(state.player.walkPhase) * size * 0.03;
  ctx.fillStyle = '#14555a';
  ctx.beginPath();
  ctx.arc(playerX, playerY + bob, size * 0.34, Math.PI * 0.95, Math.PI * 2.05);
  ctx.quadraticCurveTo(playerX + size * 0.36, playerY + size * 0.4 + bob, playerX, playerY + size * 0.42 + bob);
  ctx.quadraticCurveTo(playerX - size * 0.36, playerY + size * 0.4 + bob, playerX - size * 0.34, playerY + bob);
  ctx.fill();
  ctx.fillStyle = '#0e3f44';
  ctx.beginPath();
  ctx.arc(playerX, playerY - size * 0.1 + bob, size * 0.24, Math.PI, 0);
  ctx.fill();
  ctx.fillStyle = PALETTE.parchment;
  ctx.beginPath();
  ctx.arc(playerX, playerY - size * 0.04 + bob, size * 0.16, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#17303c';
  ctx.beginPath();
  ctx.arc(playerX - size * 0.06, playerY - size * 0.06 + bob, size * 0.028, 0, Math.PI * 2);
  ctx.arc(playerX + size * 0.06, playerY - size * 0.06 + bob, size * 0.028, 0, Math.PI * 2);
  ctx.fill();
  const lanternX = playerX + state.player.facingX * size * 0.42;
  const lanternY = playerY + state.player.facingY * size * 0.42 + size * 0.08;
  ctx.fillStyle = PALETTE.gold;
  ctx.strokeStyle = '#7a5200';
  ctx.lineWidth = 2;
  roundedRect(ctx, lanternX - size * 0.11, lanternY - size * 0.14, size * 0.22, size * 0.28, 3);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawParticles(ctx, state, origin) {
  ctx.save();
  for (const particle of state.particles) {
    ctx.globalAlpha = Math.max(0, 1 - particle.age / particle.life);
    ctx.fillStyle = particle.colour;
    ctx.beginPath();
    ctx.arc(origin.x + particle.x * origin.size, origin.y + particle.y * origin.size, 3.2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawSidePanel(ctx, state, buttons) {
  ctx.save();
  roundedRect(ctx, PANEL_RECT.x, PANEL_RECT.y, PANEL_RECT.width, PANEL_RECT.height, 14);
  ctx.fillStyle = PALETTE.inkPanel;
  ctx.fill();
  ctx.strokeStyle = PALETTE.parchmentDim;
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.gold;
  ctx.font = 'bold 19px Georgia, serif';
  ctx.fillText("CARTOGRAPHER'S MAP", 908, 106);
  ctx.textAlign = 'right';
  ctx.fillStyle = PALETTE.tealBright;
  ctx.font = 'bold 17px Georgia, serif';
  ctx.fillText(`${chartedPercent(state)}% charted`, 1240, 106);

  drawMinimap(ctx, state, MINIMAP_RECT);

  const bearing = compassBearingToExit(state);
  const compassNames = ['east', 'south-east', 'south', 'south-west', 'west', 'north-west', 'north', 'north-east'];
  const compassName = compassNames[Math.round(((bearing.angle * 180) / Math.PI + 360) / 45) % 8];
  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.parchment;
  ctx.font = 'bold 17px Georgia, serif';
  ctx.fillText(`Golden gate: ~${bearing.cellsAway} cells ${compassName}`, 908, 388);
  const arrowX = 1216;
  const arrowY = 388;
  ctx.strokeStyle = PALETTE.gold;
  ctx.fillStyle = PALETTE.gold;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(arrowX, arrowY, 17, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(arrowX + Math.cos(bearing.angle) * 12, arrowY + Math.sin(bearing.angle) * 12);
  ctx.lineTo(arrowX + Math.cos(bearing.angle + 2.5) * 8, arrowY + Math.sin(bearing.angle + 2.5) * 8);
  ctx.lineTo(arrowX + Math.cos(bearing.angle - 2.5) * 8, arrowY + Math.sin(bearing.angle - 2.5) * 8);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = PALETTE.parchmentDim;
  ctx.font = '15px Georgia, serif';
  ctx.fillText('Click any corridor to plant a route beacon.', 908, 420);
  ctx.fillText('WASD / arrows walk · Space chalk · T thread', 908, 572);
  ctx.fillText('Dead ends and wisps burn oil. Wells refill it.', 908, 596);
  ctx.fillText('◆ shard +score   ⚷ key opens a brass door', 908, 620);
  ctx.fillStyle = PALETTE.ember;
  ctx.fillText('● wisp patrol — do not let it touch the lantern', 908, 644);
  ctx.fillStyle = PALETTE.parchmentDim;
  ctx.fillText('P pause · H help · M mute · R restart depth', 908, 668);

  for (const button of buttons) {
    if (button.x >= PANEL_RECT.x) drawButton(ctx, button, false);
  }
  ctx.restore();
}

function drawBanner(ctx, state, now) {
  if (!state.banner || now > state.banner.until || state.screen !== 'playing') return;
  ctx.save();
  ctx.font = 'bold 19px Georgia, serif';
  const width = Math.min(820, ctx.measureText(state.banner.text).width + 44);
  roundedRect(ctx, 24 + (848 - width) / 2, 640, width, 44, 12);
  ctx.fillStyle = 'rgba(13,27,38,0.92)';
  ctx.fill();
  ctx.strokeStyle = PALETTE.gold;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = PALETTE.parchment;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(state.banner.text, 24 + 848 / 2, 663, width - 20);
  ctx.restore();
}

function dimWholeCanvas(ctx, alpha = 0.72) {
  ctx.fillStyle = `rgba(7,16,23,${alpha})`;
  ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
}

function centredPanel(ctx, x, y, width, height) {
  roundedRect(ctx, x, y, width, height, 18);
  ctx.fillStyle = 'rgba(18,38,47,0.97)';
  ctx.fill();
  ctx.strokeStyle = PALETTE.gold;
  ctx.lineWidth = 2.5;
  ctx.stroke();
}

function drawTitleScreen(ctx, state, buttons) {
  dimWholeCanvas(ctx, 0.62);
  centredPanel(ctx, 332, 64, 616, 592);
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = PALETTE.tealBright;
  ctx.font = 'bold 16px Georgia, serif';
  ctx.fillText('✦  A LANTERN-CARTOGRAPHER MAZE  ✦', 640, 104);
  ctx.fillStyle = PALETTE.gold;
  ctx.font = 'bold 52px Georgia, serif';
  ctx.fillText('The Inkbound', 640, 152);
  ctx.fillText('Labyrinth', 640, 208);
  ctx.fillStyle = PALETTE.parchment;
  ctx.font = '19px Georgia, serif';
  ctx.fillText('Chart five ink-dark depths. Your map fills as you walk;', 640, 252);
  ctx.fillText('the golden gate is always worth finding — before the oil dies.', 640, 280);
  ctx.fillStyle = PALETTE.parchmentDim;
  ctx.font = '16px Georgia, serif';
  ctx.fillText('WASD / arrows or click a corridor to walk · Space drops chalk', 640, 312);
  ctx.fillText('T unfurls a guiding thread · brass keys open locked doors', 640, 336);
  for (const button of buttons) {
    drawButton(ctx, button, button.id === `difficulty:${state.difficultyKey}` || button.id === 'start');
  }
  ctx.restore();
}

function drawStatsTable(ctx, state, topY) {
  const summary = state.lastLevelSummary;
  const rows = summary
    ? [
        ['Depth cleared', `${summary.depth} — ${summary.name}`],
        ['Time on this depth', formatRunTime(summary.timeSeconds)],
        ['Total time', formatRunTime(state.elapsedSeconds)],
        ['Steps taken', String(state.stepsTaken)],
        ['Wrong turns', String(state.wrongTurns)],
        ['Star shards', String(state.shardsCollected)],
        ['Oil remaining', String(summary.oilLeft)],
        ['Depth bonus', `+${summary.levelScore}`],
        ['TOTAL SCORE', String(state.score)],
      ]
    : [];
  ctx.save();
  ctx.textBaseline = 'middle';
  rows.forEach(([label, value], index) => {
    const y = topY + index * 34;
    const isTotal = index === rows.length - 1;
    ctx.textAlign = 'left';
    ctx.fillStyle = isTotal ? PALETTE.gold : PALETTE.parchmentDim;
    ctx.font = `${isTotal ? 'bold 21px' : '18px'} Georgia, serif`;
    ctx.fillText(label, 470, y);
    ctx.textAlign = 'right';
    ctx.fillStyle = isTotal ? PALETTE.gold : PALETTE.parchment;
    ctx.font = `bold ${isTotal ? 24 : 19}px Georgia, serif`;
    ctx.fillText(value, 810, y);
  });
  ctx.restore();
}

function drawOverlayScreens(ctx, state, buttons) {
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  if (state.screen === 'paused') {
    dimWholeCanvas(ctx, 0.66);
    centredPanel(ctx, 412, 196, 456, 412);
    ctx.fillStyle = PALETTE.gold;
    ctx.font = 'bold 42px Georgia, serif';
    ctx.fillText('Survey paused', 640, 258);
    ctx.fillStyle = PALETTE.parchment;
    ctx.font = '18px Georgia, serif';
    ctx.fillText('The lantern waits. The ink does not dry.', 640, 306);
    ctx.fillText(`Time ${formatRunTime(state.elapsedSeconds)} · Steps ${state.stepsTaken} · Score ${state.score}`, 640, 344);
  } else if (state.screen === 'help') {
    dimWholeCanvas(ctx, 0.7);
    centredPanel(ctx, 322, 84, 636, 572);
    ctx.fillStyle = PALETTE.gold;
    ctx.font = 'bold 38px Georgia, serif';
    ctx.fillText("Cartographer's handbook", 640, 132);
    ctx.fillStyle = PALETTE.parchment;
    ctx.font = '18px Georgia, serif';
    const lines = [
      'Goal: reach the glowing golden EXIT gate on all five depths.',
      'Walk with WASD or arrow keys, or click a corridor to plant',
      'a beacon and auto-walk the charted route there.',
      '',
      'Your map (right) fills in where the lantern has been.',
      'The compass always points at the gate.',
      '',
      'Lantern oil drains constantly. Dead-end wrong turns and',
      'wisp touches burn extra oil; ink-wells refill it.',
      'Brass keys hide in dead ends and open locked doors.',
      'Space drops chalk · T spends score on a guiding thread.',
      'Star shards are worth score. Faster, cleaner runs earn more.',
      '',
      'P pause · H help · M mute · R restart depth',
    ];
    lines.forEach((line, index) => ctx.fillText(line, 640, 182 + index * 29));
  } else if (state.screen === 'levelComplete') {
    dimWholeCanvas(ctx, 0.58);
    centredPanel(ctx, 372, 96, 536, 532);
    ctx.fillStyle = PALETTE.gold;
    ctx.font = 'bold 42px Georgia, serif';
    ctx.fillText('Depth charted! ✦', 640, 152);
    ctx.fillStyle = PALETTE.parchment;
    ctx.font = '18px Georgia, serif';
    ctx.fillText('The gate seals behind you. Deeper ink awaits.', 640, 192);
    drawStatsTable(ctx, state, 232);
  } else if (state.screen === 'victory') {
    dimWholeCanvas(ctx, 0.55);
    centredPanel(ctx, 372, 76, 536, 560);
    ctx.fillStyle = PALETTE.gold;
    ctx.font = 'bold 46px Georgia, serif';
    ctx.fillText('✦ Atlas complete! ✦', 640, 132);
    ctx.fillStyle = PALETTE.parchment;
    ctx.font = '19px Georgia, serif';
    ctx.fillText('All five depths charted. The labyrinth is ink no longer —', 640, 176);
    ctx.fillText('it is a map, and it is yours.', 640, 202);
    drawStatsTable(ctx, state, 242);
  } else if (state.screen === 'gameOver') {
    dimWholeCanvas(ctx, 0.78);
    centredPanel(ctx, 372, 140, 536, 470);
    ctx.fillStyle = PALETTE.ember;
    ctx.font = 'bold 44px Georgia, serif';
    ctx.fillText('The lantern dies…', 640, 206);
    ctx.fillStyle = PALETTE.parchment;
    ctx.font = '19px Georgia, serif';
    ctx.fillText('Dark ink closes over the chart.', 640, 256);
    ctx.fillText(`Depth ${state.levelIndex + 1} · Time ${formatRunTime(state.elapsedSeconds)} · Steps ${state.stepsTaken}`, 640, 308);
    ctx.fillText(`Wrong turns ${state.wrongTurns} · Shards ${state.shardsCollected} · Score ${state.score}`, 640, 342);
    ctx.fillStyle = PALETTE.parchmentDim;
    ctx.font = '17px Georgia, serif';
    ctx.fillText('Tip: wells refill oil, and the thread finds the way — at a price.', 640, 396);
    ctx.fillText('Retrying keeps your score but re-charts this depth.', 640, 426);
  }
  for (const button of buttons) {
    if (button.x < PANEL_RECT.x) drawButton(ctx, button, ['next', 'again', 'retry', 'resume', 'close-help'].includes(button.id));
  }
  ctx.restore();
}

export function drawGame(ctx, state, now, muted) {
  ctx.save();
  ctx.fillStyle = PALETTE.inkDeep;
  ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
  const origin = mazeOrigin(state);
  drawMazeFloorAndWalls(ctx, state, origin);
  drawThreadAndBeacon(ctx, state, origin, now);
  drawTreasuresAndHazards(ctx, state, origin, now);
  drawExitGate(ctx, state, origin, now);
  drawWispsAndPlayer(ctx, state, origin, now);
  drawParticles(ctx, state, origin);

  // A soft vignette so the parchment feels lamplit, not flat.
  const vignette = ctx.createRadialGradient(448, 390, 260, 448, 390, 640);
  vignette.addColorStop(0, 'rgba(0,0,0,0)');
  vignette.addColorStop(1, 'rgba(4,10,15,0.42)');
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 68, 892, CANVAS_HEIGHT - 68);

  drawTopBar(ctx, state);
  const buttons = buttonRegionsFor(state, muted);
  drawSidePanel(ctx, state, buttons);
  drawBanner(ctx, state, now);
  if (state.screen === 'title') drawTitleScreen(ctx, state, buttons);
  else if (state.screen !== 'playing') drawOverlayScreens(ctx, state, buttons);
  ctx.restore();
}
