// Keyboard and mouse, read once a frame. The ship steers with arrows or A/D, and
// follows the mouse's x while the pointer is down; Space or click confirms on menus.
import { FIELD } from './config.js';

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_MUTE = 4;

export function createInput(canvas) {
  const keys = new Set();
  let actions = 0;
  let mouseX = null;
  let mouseDown = false;

  function keyDown(event) {
    if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', ' '].includes(event.key)) event.preventDefault();
    if (event.repeat) return;
    keys.add(event.key.toLowerCase());
    if (event.key === ' ' || event.key === 'Enter') actions |= ACTION_CONFIRM;
    if (event.key === 'p' || event.key === 'P' || event.key === 'Escape') actions |= ACTION_PAUSE;
    if (event.key === 'm' || event.key === 'M') actions |= ACTION_MUTE;
  }
  function keyUp(event) {
    keys.delete(event.key.toLowerCase());
  }
  function pointerMove(event) {
    const rect = canvas.getBoundingClientRect();
    mouseX = ((event.clientX - rect.left) / rect.width) * FIELD.width;
  }
  function pointerDown(event) {
    pointerMove(event);
    mouseDown = true;
    actions |= ACTION_CONFIRM;
  }
  function pointerUp() {
    mouseDown = false;
  }

  window.addEventListener('keydown', keyDown);
  window.addEventListener('keyup', keyUp);
  canvas.addEventListener('pointermove', pointerMove);
  canvas.addEventListener('pointerdown', pointerDown);
  window.addEventListener('pointerup', pointerUp);

  return {
    /** -1, 0 or 1 from the keys; the mouse steers only while held down. */
    direction() {
      let dir = 0;
      if (keys.has('arrowleft') || keys.has('a')) dir -= 1;
      if (keys.has('arrowright') || keys.has('d')) dir += 1;
      return dir;
    },
    mouseTarget() {
      return mouseDown ? mouseX : null;
    },
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}
