// Keyboard and mouse, translated into plain intentions for the game state:
// a held direction, one-shot actions, and clicks in canvas coordinates.

const DIRECTION_KEYS = {
  ArrowUp: { dx: 0, dy: -1 }, KeyW: { dx: 0, dy: -1 },
  ArrowDown: { dx: 0, dy: 1 }, KeyS: { dx: 0, dy: 1 },
  ArrowLeft: { dx: -1, dy: 0 }, KeyA: { dx: -1, dy: 0 },
  ArrowRight: { dx: 1, dy: 0 }, KeyD: { dx: 1, dy: 0 },
};

const ACTION_KEYS = {
  Space: 'chalk',
  KeyC: 'chalk',
  KeyT: 'thread',
  KeyP: 'pause',
  Escape: 'pause',
  KeyH: 'help',
  KeyM: 'mute',
  KeyR: 'restart',
  Enter: 'confirm',
};

export function createInput(canvas, { onAction, onCanvasClick }) {
  const heldDirections = new Set();

  window.addEventListener('keydown', (event) => {
    if (DIRECTION_KEYS[event.code]) {
      heldDirections.add(event.code);
      event.preventDefault();
      return;
    }
    const action = ACTION_KEYS[event.code];
    if (action && !event.repeat) {
      onAction(action);
      event.preventDefault();
    }
  });

  window.addEventListener('keyup', (event) => {
    heldDirections.delete(event.code);
  });

  window.addEventListener('blur', () => heldDirections.clear());

  canvas.addEventListener('pointerdown', (event) => {
    const bounds = canvas.getBoundingClientRect();
    const x = ((event.clientX - bounds.left) / bounds.width) * canvas.width;
    const y = ((event.clientY - bounds.top) / bounds.height) * canvas.height;
    onCanvasClick(x, y);
  });

  return {
    heldDirection() {
      let dx = 0;
      let dy = 0;
      for (const code of heldDirections) {
        dx += DIRECTION_KEYS[code].dx;
        dy += DIRECTION_KEYS[code].dy;
      }
      const length = Math.hypot(dx, dy);
      return length === 0 ? { dx: 0, dy: 0 } : { dx: dx / length, dy: dy / length };
    },
    anyDirectionHeld() {
      return heldDirections.size > 0;
    },
  };
}
