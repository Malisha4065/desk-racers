import { load, save } from './storage.js';
import { TRACKS } from '../tracks/index.js';

// What the player has unlocked and achieved. Survives blocked or damaged saves.
const read = (name) => { const v = load(name, null); return v && typeof v === 'object' && !Array.isArray(v) ? v : {}; };

export const places = () => read('places');
export const bestLaps = () => read('best-laps');

// A track is open when it is the first, or the one before it was finished in
// the top 3.
export function isOpen(index) {
  return index === 0 || places()[TRACKS[index - 1].id] <= 3;
}

// Saves a race result. Returns the track that this result unlocked, if any.
export function recordRace(id, place) {
  const i = TRACKS.findIndex((t) => t.id === id), next = i + 1;
  const had = next < TRACKS.length && isOpen(next);
  const all = places();
  if (!(all[id] <= place)) save('places', { ...all, [id]: place });
  return next < TRACKS.length && !had && isOpen(next) ? TRACKS[next] : null;
}

export function recordLap(id, time) {
  const all = bestLaps();
  if (!(all[id] <= time)) save('best-laps', { ...all, [id]: Math.round(time * 1000) / 1000 });
}
