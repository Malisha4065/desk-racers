import { BED, CHEST, SHELF, board, chest, climb } from './parts.js';

// Track 4: up the long rulers to the bookshelf, along its edge, then a huge
// jump back down to the bed. The hidden shortcut: after landing, skip the ruler
// bridge and bounce straight over the hill to the foot of the climb.
export default {
  id: 'shelf-drop',
  name: 'Shelf Drop',
  difficulty: 'hard',
  laps: 4,
  width: 5.4,
  fallDepth: 3,
  look: { road: 'cloth', tint: '#3f9fa5', edge: '#fbeed3', noTape: true },
  bakes: ['bed', 'shelf', 'floor'],

  points: [
    [31.2, 9, BED + 1.2], [32.4, 16, BED + 1], [35, 21.6, BED], [40, 24.6, BED], [44.8, 22.8, BED], [46.3, 17.5, BED + 0.4],
    [46.3, 7, 16], [46.3, -10, 21.2], [46.3, -20, 24.9], [46.1, -26.5, SHELF], [43.4, -30.8, SHELF], [38, -31.6, SHELF],
    [33, -31, SHELF], [30.4, -28.2, SHELF], [30.2, -25.4, SHELF + 0.5], [30.2, -20, SHELF - 1.5], [30.2, -12, 17], [30.4, -4, BED + 1], [30.8, 3, BED + 1.6],
  ],
  // Where computer cars slow down: the first corner, and lining up for the jump.
  careful: [{ from: 120, to: 139, speed: 10 }, { from: 0, to: 22, speed: 10 }, { from: 84, to: 97, speed: 7 }],
  gaps: [],
  jumps: [[[30.2, SHELF + 0.5, -25.6], [30.2, 15, -8]]],
  // The first corner comes right after a downhill, so its outside edge is closed.
  barriers: [{ from: 2, to: 22, side: 'R' },
    // Rails that point cars straight at the big jump.
    { from: 97, to: 100, side: 'L' }, { from: 97, to: 100, side: 'R' },
    { from: 33, to: 72, side: 'L' }, { from: 33, to: 72, side: 'R' }],
  items: [chest, ...climb, board,
    // Two rulers make a low bridge over the second hill, so cars stay on the
    // ground before the sharp corner.
    { type: 'ramp', name: 'ruler', from: [30.6, BED + 0.55, 4.6], to: [31.6, BED + 1.75, 12.2], width: 5.8, thickness: 0.25, color: '#e58f6a', surface: 'plastic' },
    { type: 'ramp', name: 'ruler', from: [31.6, BED + 1.75, 12.2], to: [33.4, BED + 0.02, 21], width: 5.8, thickness: 0.25, color: '#e58f6a', surface: 'plastic' },
    { type: 'ramp', name: 'ruler', from: [30.2, SHELF, -29], to: [30.2, SHELF + 0.6, -25.6], width: 5.4, thickness: 0.25, color: '#f2c14e', surface: 'plastic' },
  ],
  pickups: [28, 86],
  patches: [],
  danger: { type: 'book', from: [37.6, SHELF, -35], to: [37.6, SHELF, -31.4], radius: 0.9, seconds: 4.6, color: '#b5483c' },
};
