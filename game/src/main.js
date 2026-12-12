// Boots The Inkbound Labyrinth: wires input, audio and the render loop to
// the game state, and routes button clicks and corridor clicks alike.
import { createLanternAudio } from './audio.js';
import {
  createRun,
  dropChalkMark,
  setRouteBeacon,
  startLevel,
  startRun,
  unfurlThreadHint,
  updateParticles,
  updatePlaying,
} from './game-state.js';
import { createInput } from './input.js';
import { buttonRegionsFor, canvasPointToCell, drawGame } from './renderer.js';
import { applyScreenshotMode } from './screenshot-modes.js';

const canvas = document.getElementById('labyrinth-canvas');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(window.location.search);
const screenshotMode = params.get('shot');
const seedBase = params.get('seed') ?? (screenshotMode ? `inkbound-${screenshotMode}` : `inkbound-${Date.now()}`);

const state = createRun(seedBase);
const audio = createLanternAudio();
let screenBeforeHelp = 'playing';
const frozenNow = 12.34;

if (screenshotMode && applyScreenshotMode(state, screenshotMode, frozenNow)) {
  // Posed for a screenshot: state is set, the loop only draws it.
} else {
  // A charted depth behind the title, so the first screen already shows a maze.
  startLevel(state, 1, 0);
  state.banner = null;
  state.screen = 'title';
}

function nowSeconds() {
  return screenshotMode ? frozenNow : performance.now() / 1000;
}

function handleAction(action) {
  audio.unlock();
  const now = nowSeconds();
  if (action === 'mute') {
    audio.toggleMuted();
  } else if (action === 'chalk') {
    dropChalkMark(state, now);
  } else if (action === 'thread') {
    unfurlThreadHint(state, now);
  } else if (action === 'pause') {
    if (state.screen === 'playing') state.screen = 'paused';
    else if (state.screen === 'paused') state.screen = 'playing';
    else if (state.screen === 'help') state.screen = screenBeforeHelp;
  } else if (action === 'help') {
    if (state.screen === 'help') state.screen = screenBeforeHelp;
    else if (state.screen === 'playing' || state.screen === 'paused') {
      screenBeforeHelp = state.screen;
      state.screen = 'help';
    }
  } else if (action === 'restart') {
    if (['playing', 'paused', 'gameOver', 'help'].includes(state.screen)) {
      startLevel(state, state.levelIndex, now);
    }
  } else if (action === 'confirm') {
    if (state.screen === 'title') startRun(state, state.difficultyKey, now);
    else if (state.screen === 'levelComplete') startLevel(state, state.levelIndex + 1, now);
    else if (state.screen === 'victory') startRun(state, state.difficultyKey, now);
    else if (state.screen === 'gameOver') startLevel(state, state.levelIndex, now);
    else if (state.screen === 'paused') state.screen = 'playing';
  }
}

function handleButton(buttonId) {
  audio.unlock();
  const now = nowSeconds();
  if (buttonId.startsWith('difficulty:')) {
    state.difficultyKey = buttonId.slice('difficulty:'.length);
  } else if (buttonId === 'start' || buttonId === 'again') {
    startRun(state, state.difficultyKey, now);
  } else if (buttonId === 'next') {
    startLevel(state, state.levelIndex + 1, now);
  } else if (buttonId === 'retry' || buttonId === 'restart') {
    startLevel(state, state.levelIndex, now);
  } else if (buttonId === 'resume') {
    state.screen = 'playing';
  } else if (buttonId === 'pause') {
    handleAction('pause');
  } else if (buttonId === 'help') {
    handleAction('help');
  } else if (buttonId === 'close-help') {
    state.screen = screenBeforeHelp;
  } else if (buttonId === 'mute') {
    audio.toggleMuted();
  } else if (buttonId === 'thread') {
    unfurlThreadHint(state, now);
  } else if (buttonId === 'chalk') {
    dropChalkMark(state, now);
  } else if (buttonId === 'title') {
    startLevel(state, 1, now);
    state.banner = null;
    state.screen = 'title';
  }
}

const input = createInput(canvas, {
  onAction: handleAction,
  onCanvasClick(x, y) {
    const button = buttonRegionsFor(state, audio.isMuted())
      .find((region) => region.enabled && x >= region.x && x <= region.x + region.width && y >= region.y && y <= region.y + region.height);
    if (button) {
      handleButton(button.id);
      return;
    }
    if (state.screen === 'playing') {
      const cell = canvasPointToCell(state, x, y);
      if (cell) {
        audio.unlock();
        setRouteBeacon(state, cell, nowSeconds());
      }
    }
  },
});

let previousFrameAt = performance.now();
function frame(frameAt) {
  const deltaSeconds = Math.min(0.05, (frameAt - previousFrameAt) / 1000);
  previousFrameAt = frameAt;
  const now = nowSeconds();
  if (!screenshotMode) {
    updatePlaying(state, deltaSeconds, input.heldDirection(), now);
    if (state.screen !== 'playing') updateParticles(state, deltaSeconds);
  }
  while (state.soundQueue.length > 0) {
    const sound = state.soundQueue.shift();
    if (typeof audio[sound] === 'function') audio[sound]();
  }
  drawGame(ctx, state, now, audio.isMuted());
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
