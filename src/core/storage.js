// Browser storage that never throws. itch.io pages can block it, in which case
// values are only kept until the page closes.
const memory = new Map();
const PREFIX = 'desk-racers:';

export function load(name, fallback = null) {
  try {
    const raw = localStorage.getItem(PREFIX + name);
    if (raw !== null) return JSON.parse(raw);
  } catch { /* blocked or damaged: use memory */ }
  return memory.has(name) ? memory.get(name) : fallback;
}

export function save(name, value) {
  memory.set(name, value);
  try { localStorage.setItem(PREFIX + name, JSON.stringify(value)); } catch { /* blocked */ }
}
