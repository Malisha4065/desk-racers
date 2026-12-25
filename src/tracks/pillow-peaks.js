import { BED, CHEST, chest } from './parts.js';

// Track 3: a short, bouncy lap over the blanket hills and across the pillows.
const TOP = 13.5;

export default {
  id: 'pillow-peaks',
  name: 'Pillow Peaks',
  difficulty: 'medium',
  laps: 5,
  width: 6,
  fallDepth: 2.6,
  look: { road: 'cloth', tint: '#e07a8b', edge: '#fbeed3', noTape: true },
  bakes: ['bed', 'floor'],

  points: [
    [30.6, -10.5, CHEST], [30.4, -4, BED + 0.6], [30.4, 4, BED + 0.7], [30.4, 12, BED + 1.6], [30.6, 19, BED], [30.8, 26, TOP - 0.6],
    [32.8, 30.8, TOP + 0.4], [37, 32.8, TOP + 0.4], [41.2, 30.8, TOP + 0.4], [43.4, 26, TOP - 0.6], [43.6, 19, BED], [43.6, 12, BED + 1.6],
    [43.6, 4, BED + 0.7], [43.6, -4, BED + 0.6], [43.4, -10.5, CHEST], [41, -15, CHEST], [37, -16.4, CHEST], [33, -15, CHEST],
  ],
  gaps: [],
  barriers: [
    { from: 8, to: 34, side: 'R' },
    { from: 64, to: 88, side: 'R' },
    { from: 96, to: 115, side: 'R' },
  ],
  careful: [{ from: 22, to: 52, speed: 11.5 }, { from: 84, to: 100, speed: 12 }],
  items: [
    chest,
    // A wall of standing books around the pillow corner.
    { type: 'box', name: 'track-book', pos: [37, 13.4, 37.2], size: [23, 4.8, 2], color: '#4f7fb5', surface: 'paper' },
    { type: 'box', name: 'track-book', pos: [26.3, 13.2, 31.8], size: [0.9, 4.4, 11.4], color: '#8dbf5a', surface: 'paper' },
    { type: 'box', name: 'track-book', pos: [47.8, 13.2, 31.8], size: [0.9, 4.4, 11.4], color: '#e4572e', surface: 'paper' },
    // Up onto the toy chest, and gently down again on the other side.
    { type: 'ramp', name: 'ruler', from: [43.6, BED + 0.02, 0.4], to: [43.5, CHEST + 0.02, -7.4], width: 9, thickness: 0.25, color: '#e58f6a', surface: 'plastic' },
    { type: 'ramp', name: 'ruler', from: [30.4, BED + 0.02, 0.4], to: [30.5, CHEST + 0.02, -7.4], width: 9, thickness: 0.25, color: '#e58f6a', surface: 'plastic' },
    // A breakfast tray resting on the pillows.
    { type: 'box', name: 'breakfast-tray', pos: [37, TOP + 0.1, 32.4], size: [21.6, 0.4, 7.8], color: '#c98f5a', surface: 'wood' },
    { type: 'ramp', name: 'ruler', from: [30.7, BED, 18.8], to: [30.9, TOP + 0.31, 28.7], width: 8.6, color: '#f2c14e', surface: 'plastic' },
    { type: 'ramp', name: 'ruler', from: [43.5, BED, 18.8], to: [43.3, TOP + 0.31, 28.7], width: 8.6, color: '#7fc4c9', surface: 'plastic' },
  ],
  pickups: [30, 78],
  patches: [],
  // A ball of wool that rolls to and fro between the hills.
  danger: { type: 'wool', from: [27.4, BED, 18.4], to: [34, BED, 18.4], radius: 1, seconds: 4.4, color: '#c94f7c' },
  // Cutting straight across the bed is not allowed. The hidden shortcut is: drop
  // off the ramp and squeeze past the front of the toy chest.
  ahead: 15,
  shortcuts: [{ from: 78, to: 104, ahead: 42 }],
};
