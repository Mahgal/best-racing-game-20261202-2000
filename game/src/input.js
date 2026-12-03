// Keyboard and mouse input: arrows or WASD drive, Space is the
// handbrake, Enter starts, R restarts, P pauses, M mutes. Buttons are
// hit-tested by the race screen, which owns their rectangles.

export function makeInput(canvas, onButton) {
  const keys = new Set();
  const state = { keys, mouseX: -1, mouseY: -1, clicked: false };

  window.addEventListener('keydown', (event) => {
    keys.add(event.code);
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) {
      event.preventDefault();
    }
  });
  window.addEventListener('keyup', (event) => keys.delete(event.code));
  window.addEventListener('blur', () => keys.clear());

  canvas.addEventListener('mousemove', (event) => {
    const rect = canvas.getBoundingClientRect();
    state.mouseX = (event.clientX - rect.left) * (canvas.width / rect.width);
    state.mouseY = (event.clientY - rect.top) * (canvas.height / rect.height);
  });
  canvas.addEventListener('mousedown', (event) => {
    const rect = canvas.getBoundingClientRect();
    const x = (event.clientX - rect.left) * (canvas.width / rect.width);
    const y = (event.clientY - rect.top) * (canvas.height / rect.height);
    state.mouseX = x;
    state.mouseY = y;
    state.clicked = true;
    onButton(x, y);
  });

  return state;
}

export function playerControls(input) {
  const k = input.keys;
  const steer = (k.has('ArrowRight') || k.has('KeyD') ? 1 : 0) - (k.has('ArrowLeft') || k.has('KeyA') ? 1 : 0);
  return {
    throttle: k.has('ArrowUp') || k.has('KeyW'),
    brake: k.has('ArrowDown') || k.has('KeyS'),
    steer,
    handbrake: k.has('Space'),
  };
}

export function pressedOnce(input, code) {
  if (input.keys.has(code)) {
    input.keys.delete(code);
    return true;
  }
  return false;
}
