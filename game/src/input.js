// Keyboard and mouse state, mapped to game actions.
// Held actions are read with isDown(); one-shot presses with wasPressed().
// Presses stay latched until clearPresses() runs after a simulation step,
// so a quick tap is never lost between fixed steps.

const KEY_ACTIONS = {
  Space: ['jump', 'confirm'],
  ArrowUp: ['jump'],
  KeyW: ['jump'],
  ArrowDown: ['duck'],
  KeyS: ['duck'],
  Enter: ['confirm'],
  NumpadEnter: ['confirm'],
  KeyP: ['pause'],
  Escape: ['pause'],
  KeyR: ['restart'],
  KeyM: ['mute'],
};

const held = new Set();
const pressed = new Set();
const listeners = [];
let pointerDownCount = 0;

function press(action) {
  if (!held.has(action)) pressed.add(action);
  held.add(action);
}

function release(action) {
  held.delete(action);
}

function notifyAny() {
  for (const fn of listeners) fn();
}

/** Wire up listeners on the window and the game canvas. */
export function initInput(canvas) {
  window.addEventListener('keydown', (e) => {
    const actions = KEY_ACTIONS[e.code];
    if (!actions) return;
    e.preventDefault();
    if (e.repeat) return;
    for (const a of actions) press(a);
    notifyAny();
  });
  window.addEventListener('keyup', (e) => {
    const actions = KEY_ACTIONS[e.code];
    if (!actions) return;
    for (const a of actions) release(a);
  });
  canvas.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    pointerDownCount++;
    press('jump');
    press('confirm');
    press('click');
    notifyAny();
  });
  const pointerUp = () => {
    if (pointerDownCount === 0) return;
    pointerDownCount = 0;
    release('jump');
    release('confirm');
    release('click');
  };
  window.addEventListener('pointerup', pointerUp);
  window.addEventListener('pointercancel', pointerUp);
  // Losing focus drops every held key so the turkey never ducks forever.
  window.addEventListener('blur', () => {
    held.clear();
    pointerDownCount = 0;
  });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
}

/** Register a callback for the first user gesture (used to unlock audio). */
export function onAnyInput(fn) {
  listeners.push(fn);
}

export function isDown(action) {
  return held.has(action);
}

export function wasPressed(action) {
  return pressed.has(action);
}

/** Forget one latched press (so one click cannot both start a run and jump). */
export function consume(action) {
  pressed.delete(action);
}

export function clearPresses() {
  pressed.clear();
}
