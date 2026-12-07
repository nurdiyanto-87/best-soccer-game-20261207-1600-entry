// Keyboard + mouse, in game coordinates. The game reads movement every frame and
// consumes one-shot actions (shoot, pass, confirm, pause) once each.
export const ACTION_CONFIRM = 1 << 0;
export const ACTION_SHOOT = 1 << 1;
export const ACTION_PASS = 1 << 2;
export const ACTION_PAUSE = 1 << 3;
export const ACTION_SPRINT = 1 << 4;

const MOVE_KEYS = {
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  KeyW: [0, -1],
  KeyS: [0, 1],
  KeyA: [-1, 0],
  KeyD: [1, 0],
};

export function createInput(canvas, toGameCoords) {
  const held = new Set();
  let queued = 0;
  // Aim follows the mouse when it has moved; otherwise the player shoots where they face.
  const mouse = { x: 0, y: 0, active: false };
  let sprintHeld = false;

  function keyDown(e) {
    if (e.code in MOVE_KEYS) {
      held.add(e.code);
      e.preventDefault();
    } else if (e.code === 'Space') {
      queued |= ACTION_SHOOT;
      e.preventDefault();
    } else if (e.code === 'KeyE' || e.code === 'KeyX') {
      queued |= ACTION_PASS;
    } else if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
      sprintHeld = true;
    } else if (e.code === 'Enter' || e.code === 'KeyP' || e.code === 'Escape') {
      if (e.code === 'Enter') queued |= ACTION_CONFIRM;
      if (e.code === 'KeyP' || e.code === 'Escape') queued |= ACTION_PAUSE;
    }
  }

  function keyUp(e) {
    held.delete(e.code);
    if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') sprintHeld = false;
  }

  function pointerMove(e) {
    const p = toGameCoords(e.clientX, e.clientY);
    mouse.x = p.x;
    mouse.y = p.y;
    mouse.active = true;
  }

  function pointerDown(e) {
    const p = toGameCoords(e.clientX, e.clientY);
    mouse.x = p.x;
    mouse.y = p.y;
    mouse.active = true;
    // A click is a pass when the ball is far from goal, a shot when close: the world decides.
    queued |= ACTION_PASS;
    queued |= ACTION_CONFIRM;
    e.preventDefault();
  }

  window.addEventListener('keydown', keyDown);
  window.addEventListener('keyup', keyUp);
  canvas.addEventListener('pointermove', pointerMove);
  canvas.addEventListener('pointerdown', pointerDown);

  return {
    /** Normalised movement vector from the held keys, or {x:0,y:0}. */
    direction() {
      let x = 0;
      let y = 0;
      for (const code of held) {
        const d = MOVE_KEYS[code];
        if (d) {
          x += d[0];
          y += d[1];
        }
      }
      const len = Math.hypot(x, y);
      return len > 0 ? { x: x / len, y: y / len } : { x: 0, y: 0 };
    },
    /** One-shot actions since the last call; sprint is a held state, read separately. */
    takeActions() {
      const actions = queued;
      queued = 0;
      if (sprintHeld) return actions | ACTION_SPRINT;
      return actions;
    },
    sprinting() {
      return sprintHeld;
    },
    mouse() {
      return mouse;
    },
  };
}
