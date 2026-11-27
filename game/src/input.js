// input.js — keyboard + mouse state. Pure helpers are testable in Node;
// attachInput wires the DOM listeners and is only called from the browser.
// The game reads `held` each frame and `jumpQueuedAt` for buffered jumps.
export const KEYMAP = {
  ArrowLeft: 'left', KeyA: 'left',
  ArrowRight: 'right', KeyD: 'right',
  ArrowUp: 'jump', KeyW: 'jump', Space: 'jump',
  ArrowDown: 'hide', KeyS: 'hide',
  KeyP: 'pause', Escape: 'pause',
  KeyM: 'mute',
  KeyR: 'restart',
  Enter: 'confirm',
};

export function createInputState() {
  return {
    held: {},
    jumpQueuedAt: 0,
    mouseX: 0,
    mouseY: 0,
    clicked: false,
    clickX: 0,
    clickY: 0,
  };
}

// Returns the mapped action, or null for an unmapped key. A held-repeat
// keydown never re-queues a jump (the OS repeats; the player pressed once).
export function handleKeyDown(state, code, now, isRepeat) {
  const action = KEYMAP[code];
  if (!action) return null;
  state.held[action] = true;
  if (action === 'jump' && !isRepeat) state.jumpQueuedAt = now;
  return action;
}

export function handleKeyUp(state, code) {
  const action = KEYMAP[code];
  if (!action) return null;
  state.held[action] = false;
  return action;
}

export function isHeld(state, action) {
  return !!state.held[action];
}

// A canvas click is a jump in play; menus read the click position themselves.
export function handleClick(state, x, y, now) {
  state.clicked = true;
  state.clickX = x;
  state.clickY = y;
  state.mouseX = x;
  state.mouseY = y;
  state.jumpQueuedAt = now;
  return true;
}

export function consumeClick(state) {
  if (!state.clicked) return null;
  state.clicked = false;
  return { x: state.clickX, y: state.clickY };
}

export function pointInRect(x, y, rect) {
  return x >= rect.x && x <= rect.x + rect.w && y >= rect.y && y <= rect.y + rect.h;
}

export function hitButton(buttons, x, y) {
  for (const b of buttons) {
    if (pointInRect(x, y, b)) return b.id;
  }
  return null;
}

// Wire the DOM listeners. `hooks.onAction(action, now)` fires for the
// menu-level actions (pause / mute / restart / confirm); movement keys only
// update `held` and the jump queue, which the game loop reads each frame.
export function attachInput(canvas, state, hooks) {
  if (typeof document === 'undefined' || !canvas) return () => {};
  const onKeyDown = (event) => {
    const action = handleKeyDown(state, event.code, performance.now(), event.repeat);
    if (hooks && hooks.onKeyDown) hooks.onKeyDown(action, performance.now());
    if (action) {
      if (event.code === 'Space' || event.code.startsWith('Arrow')) event.preventDefault();
      if (hooks && hooks.onAction && action !== 'left' && action !== 'right'
        && action !== 'jump' && action !== 'hide') {
        hooks.onAction(action, performance.now());
      }
    }
  };
  const onKeyUp = (event) => handleKeyUp(state, event.code);
  const onClick = (event) => {
    const rect = canvas.getBoundingClientRect();
    const x = (event.clientX - rect.left) * (canvas.width / rect.width);
    const y = (event.clientY - rect.top) * (canvas.height / rect.height);
    handleClick(state, x, y, performance.now());
    if (hooks && hooks.onClick) hooks.onClick(x, y, performance.now());
  };
  const onMove = (event) => {
    const rect = canvas.getBoundingClientRect();
    state.mouseX = (event.clientX - rect.left) * (canvas.width / rect.width);
    state.mouseY = (event.clientY - rect.top) * (canvas.height / rect.height);
  };
  document.addEventListener('keydown', onKeyDown);
  document.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('click', onClick);
  canvas.addEventListener('mousemove', onMove);
  return () => {
    document.removeEventListener('keydown', onKeyDown);
    document.removeEventListener('keyup', onKeyUp);
    canvas.removeEventListener('click', onClick);
    canvas.removeEventListener('mousemove', onMove);
  };
}
