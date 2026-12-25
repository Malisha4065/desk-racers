const HELD = {
  ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down',
  ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right',
  Space: 'drift', ShiftLeft: 'boost', ShiftRight: 'boost',
};
const PRESSED = { KeyC: 'camera', KeyR: 'restart', KeyP: 'pause', KeyE: 'powerup', KeyM: 'mute', F2: 'tuning', F3: 'stats', F4: 'freecam', Enter: 'enter' };
const PAD_PRESSED = { 3: 'camera', 8: 'restart', 9: 'pause', 2: 'powerup', 0: 'confirm', 1: 'back', 12: 'go-up', 13: 'go-down', 14: 'go-left', 15: 'go-right' };
const MENU_KEYS = { ArrowUp: 'go-up', ArrowDown: 'go-down', ArrowLeft: 'go-left', ArrowRight: 'go-right', Escape: 'escape' };
// Keys the browser would otherwise use for scrolling, searching and so on.
const BLOCK = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'F2', 'F3', 'F4']);
const DEAD = 0.15;

// Keyboard and gamepad in one place. Codes are key positions, so WASD works on
// any keyboard layout.
export class Input {
  constructor() {
    this.keys = new Set();
    this.codes = new Set();
    this.queue = [];
    this.padDown = {};
    addEventListener('keydown', (e) => {
      const typing = e.target instanceof HTMLInputElement;
      const sliding = typing && (e.code === 'ArrowLeft' || e.code === 'ArrowRight');
      if (!sliding && BLOCK.has(e.code) && !(e.target instanceof HTMLButtonElement && e.code === 'Space')) e.preventDefault();
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      this.codes.add(e.code);
      if (HELD[e.code]) this.keys.add(e.code);
      if (PRESSED[e.code] && !e.repeat) this.queue.push(PRESSED[e.code]);
      if (MENU_KEYS[e.code] && !sliding) this.queue.push(MENU_KEYS[e.code]);
    });
    addEventListener('keyup', (e) => { this.keys.delete(e.code); this.codes.delete(e.code); });
    addEventListener('blur', () => { this.keys.clear(); this.codes.clear(); });
  }

  #held(action) {
    for (const code of this.keys) if (HELD[code] === action) return true;
    return false;
  }

  // One-shot presses since the last call.
  takePresses() {
    const q = this.queue;
    this.queue = [];
    const pad = this.#pad();
    if (pad) {
      for (const [i, action] of Object.entries(PAD_PRESSED)) {
        const down = !!pad.buttons[i]?.pressed;
        if (down && !this.padDown[i]) q.push(action);
        this.padDown[i] = down;
      }
    }
    return q;
  }

  #pad() {
    try { return [...navigator.getGamepads()].find((p) => p?.connected && p.mapping === 'standard') ?? null; } catch { return null; }
  }

  readInto(out) {
    let steer = (this.#held('right') ? 1 : 0) - (this.#held('left') ? 1 : 0);
    let throttle = this.#held('up') ? 1 : 0;
    let brake = this.#held('down') ? 1 : 0;
    let drift = this.#held('drift');
    let boost = this.#held('boost');
    const pad = this.#pad();
    if (pad) {
      const x = pad.axes[0] ?? 0;
      if (Math.abs(x) > DEAD) steer = Math.sign(x) * ((Math.abs(x) - DEAD) / (1 - DEAD)) ** 1.3;
      if (pad.buttons[14]?.pressed) steer = -1;
      if (pad.buttons[15]?.pressed) steer = 1;
      throttle = Math.max(throttle, pad.buttons[7]?.value ?? 0);
      brake = Math.max(brake, pad.buttons[6]?.value ?? 0);
      drift ||= !!pad.buttons[0]?.pressed;
      boost ||= !!(pad.buttons[1]?.pressed || pad.buttons[5]?.pressed);
    }
    out.steer = Math.max(-1, Math.min(1, steer));
    out.throttle = throttle;
    out.brake = brake;
    out.drift = drift;
    out.boost = boost;
  }
}
