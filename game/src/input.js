import { HEIGHT, WIDTH } from './config.js';

const commands = {
  ShiftLeft: 'nova', ShiftRight: 'nova', KeyP: 'pause', Escape: 'pause',
  KeyR: 'restart', KeyM: 'mute', Space: 'confirm', Enter: 'confirm',
};
const moveKeys = ['KeyA', 'KeyD', 'KeyW', 'KeyS', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'];

export function bindInput(canvas, onCommand, onGesture) {
  const keys = new Set();
  let pointerFire = false;
  let tapFire = false;
  let nova = false;
  let pointer = null;
  let hasPointer = false;

  function updateAim(event) {
    pointer = { x: event.clientX, y: event.clientY };
    hasPointer = true;
  }

  function aim() {
    if (!pointer) return { x: WIDTH * 0.76, y: HEIGHT * 0.55, hasPointer: false };
    const rect = canvas.getBoundingClientRect();
    return {
      x: (pointer.x - rect.left) * WIDTH / rect.width,
      y: (pointer.y - rect.top) * HEIGHT / rect.height,
      hasPointer,
    };
  }

  function dispatch(action) {
    if (action === 'nova') nova = true;
    else onCommand(action);
  }

  window.addEventListener('keydown', event => {
    if (event.altKey || event.metaKey || event.ctrlKey) return;
    const { code } = event;
    if (!moveKeys.includes(code) && !commands[code]) return;
    event.preventDefault();
    if (event.repeat) return;
    onGesture();
    if (commands[code]) dispatch(commands[code]);
    keys.add(code);
    if (code === 'Space') tapFire = true;
  });
  window.addEventListener('keyup', event => keys.delete(event.code));

  canvas.addEventListener('pointermove', updateAim);
  canvas.addEventListener('pointerenter', updateAim);
  canvas.addEventListener('pointerleave', () => { hasPointer = false; });
  canvas.addEventListener('mousedown', event => {
    if (event.button !== 0 && event.button !== 2) return;
    event.preventDefault();
    updateAim(event);
    onGesture();
    if (event.button === 0) {
      dispatch('confirm');
      pointerFire = tapFire = true;
    } else dispatch('nova');
  });
  window.addEventListener('mouseup', event => {
    if (event.button === 0) pointerFire = false;
  });
  canvas.addEventListener('contextmenu', event => event.preventDefault());

  function clear() {
    keys.clear();
    pointerFire = tapFire = nova = false;
  }

  window.addEventListener('blur', clear);
  return {
    clear,
    aim,
    sample() {
      const x = Number(keys.has('KeyD') || keys.has('ArrowRight')) -
        Number(keys.has('KeyA') || keys.has('ArrowLeft'));
      const y = Number(keys.has('KeyS') || keys.has('ArrowDown')) -
        Number(keys.has('KeyW') || keys.has('ArrowUp'));
      const magnitude = Math.hypot(x, y) || 1;
      const { x: aimX, y: aimY } = aim();
      const input = { x: x / magnitude, y: y / magnitude, aimX, aimY, fire: pointerFire || tapFire || keys.has('Space'), nova };
      tapFire = nova = false;
      return input;
    },
  };
}
