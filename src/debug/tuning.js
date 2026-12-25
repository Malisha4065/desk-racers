import { load, save } from '../core/storage.js';

const RANGES = {
  topSpeed: [8, 32], acceleration: [4, 40], braking: [5, 60], steering: [1, 5], highSpeedSteering: [0.3, 1],
  grip: [1, 15], driftGrip: [0.5, 8], driftTurn: [0.5, 4], driftControl: [0.2, 3], driftHop: [0, 6],
  gravity: [6, 40], airControl: [0, 1.5], springStrength: [80, 600], springDamping: [4, 40], wallBounce: [0, 1],
  boostSpeed: [1, 2], boostPower: [1, 5], boostFillDrift: [0, 1.5], boostFillJump: [0, 1.5], boostUse: [0.1, 2],
};

// F2: live driving sliders. Changes are remembered on this computer.
export function createTuning(tuning) {
  const defaults = { ...tuning };
  const saved = load('tuning', {});
  for (const k of Object.keys(RANGES)) if (Number.isFinite(saved[k])) tuning[k] = saved[k];

  const el = document.createElement('div');
  el.id = 'tuning';
  el.className = 'debug';
  el.hidden = true;
  const rows = {};
  for (const [k, [min, max]] of Object.entries(RANGES)) {
    const label = document.createElement('label');
    const name = document.createElement('span'), value = document.createElement('span'), slider = document.createElement('input');
    name.textContent = k.replace(/[A-Z]/g, (c) => ' ' + c.toLowerCase());
    Object.assign(slider, { type: 'range', min, max, step: (max - min) / 200 });
    slider.addEventListener('input', () => { tuning[k] = Number(slider.value); show(); save('tuning', tuning); });
    label.append(name, value, slider);
    el.append(label);
    rows[k] = { value, slider };
  }
  function show() {
    for (const [k, r] of Object.entries(rows)) { r.slider.value = tuning[k]; r.value.textContent = Number(tuning[k]).toFixed(2); }
  }
  const button = (text, fn) => {
    const b = document.createElement('button');
    b.textContent = text;
    b.addEventListener('click', () => { fn(b); b.blur(); });
    el.append(b);
  };
  button('Reset', () => { Object.assign(tuning, defaults); show(); save('tuning', {}); });
  button('Copy values', async (b) => {
    const text = JSON.stringify(tuning, null, 2);
    try { await navigator.clipboard.writeText(text); b.textContent = 'Copied'; } catch { prompt('Copy these values:', text); }
    setTimeout(() => { b.textContent = 'Copy values'; }, 1200);
  });
  show();
  document.body.append(el);
  return { toggle() { el.hidden = !el.hidden; } };
}
