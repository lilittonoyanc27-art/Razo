// Unified input: keyboard (WASD / arrows), mouse camera drag, touch joystick & buttons.
export const keys = new Set<string>();
export const touch = { x: 0, y: 0, jump: false, action: false, boost: false, brake: false, shoot: false };
export const mouse = { dx: 0, dy: 0, down: false };
const pressedOnce = new Set<string>();

/** Layout-independent key name: uses the physical key (e.code), so W/A/S/D/E work with Russian or Armenian keyboard layouts too. */
export function keyName(e: KeyboardEvent) {
  const c = e.code || '';
  if (c.startsWith('Key')) return c.slice(3).toLowerCase();
  if (c.startsWith('Digit')) return c.slice(5);
  if (c === 'Space') return ' ';
  if (c === 'ShiftLeft' || c === 'ShiftRight') return 'Shift';
  if (c === 'Enter' || c === 'NumpadEnter') return 'Enter';
  if (c.startsWith('Arrow') || c === 'Escape') return c;
  const k = e.key || '';
  return k.length === 1 ? k.toLowerCase() : k;
}

if (typeof window !== 'undefined') {
  window.addEventListener('keydown', (e) => {
    const k = keyName(e);
    const target = e.target as HTMLElement;
    if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')) return;
    if (!keys.has(k)) pressedOnce.add(k);
    keys.add(k);
    if ([' ', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)) e.preventDefault();
  });
  window.addEventListener('keyup', (e) => keys.delete(keyName(e)));
  window.addEventListener('blur', () => keys.clear());
  window.addEventListener('mousemove', (e) => {
    if (mouse.down || document.pointerLockElement) {
      mouse.dx += e.movementX;
      mouse.dy += e.movementY;
    }
  });
  window.addEventListener('mousedown', (e) => {
    if ((e.target as HTMLElement)?.tagName === 'CANVAS') mouse.down = true;
  });
  window.addEventListener('mouseup', () => (mouse.down = false));
}

export const input = {
  get x() {
    let v = touch.x;
    if (keys.has('a') || keys.has('ArrowLeft')) v -= 1;
    if (keys.has('d') || keys.has('ArrowRight')) v += 1;
    return Math.max(-1, Math.min(1, v));
  },
  get y() {
    let v = touch.y;
    if (keys.has('w') || keys.has('ArrowUp')) v += 1;
    if (keys.has('s') || keys.has('ArrowDown')) v -= 1;
    return Math.max(-1, Math.min(1, v));
  },
  get jump() {
    return keys.has(' ') || touch.jump;
  },
  get boost() {
    return keys.has('Shift') || keys.has('n') || touch.boost;
  },
  get brake() {
    return keys.has(' ') || touch.brake;
  },
  get shoot() {
    return keys.has('f') || keys.has('Enter') || touch.shoot;
  },
  get action() {
    return keys.has('e') || touch.action;
  },
};

/** True once per physical key press (edge-triggered). */
export function pressed(k: string) {
  if (pressedOnce.has(k)) {
    pressedOnce.delete(k);
    return true;
  }
  return false;
}

let touchEdge = { jump: false, action: false, shoot: false };
export function touchPressed(name: 'jump' | 'action' | 'shoot') {
  if (touch[name] && !touchEdge[name]) {
    touchEdge[name] = true;
    return true;
  }
  if (!touch[name]) touchEdge[name] = false;
  return false;
}

export function consumeMouse() {
  const d = { dx: mouse.dx, dy: mouse.dy };
  mouse.dx = 0;
  mouse.dy = 0;
  return d;
}

export function clearPressed() {
  pressedOnce.clear();
}

export const isTouchDevice = () => typeof window !== 'undefined' && ('ontouchstart' in window || navigator.maxTouchPoints > 0);
