import { BED, SHELF, Y, board, climb } from './parts.js';

// Track 5: one long lap through every part of the room.
export default {
  id: 'grand-room-tour',
  name: 'Grand Room Tour',
  difficulty: 'final',
  laps: 2,
  width: 6,
  fallDepth: 3,
  look: { tint: '#f6ead0', edge: '#e4572e' },
  // Where headlights are needed: the space under the bed.
  dark: { min: [25, -5], max: [50, 38], under: 6 },
  bakes: ['desk', 'window', 'bed', 'shelf', 'floor'],

  points: [
    // Desk
    [-6, -33, Y], [-18, -33.4, Y], [-32, -33.4, Y], [-41, -30.4, Y], [-45, -22, Y], [-45, -8, Y], [-45, 10, Y], [-43.8, 19, Y], [-39.4, 25.2, Y], [-33, 26.8, Y],
    // Down the long ruler to the floor
    [-26, 25, 14.8], [-12, 19.8, 9.6], [2, 14.6, 4.4], [13, 10.4, 0.4], [20, 6.4, 0],
    // Under the bed
    [29, 0.8, 0], [38, 1.2, 0], [44.6, 5, 0], [46.4, 12, 0], [46.8, 23, 0], [47, 31, 0], [43.6, 35.4, 0], [36.4, 35.6, 0], [29.8, 31.5, 0], [24.8, 26, 0],
    // Across the floor and up to the bed
    [17, 24.4, 0], [9, 28, 0], [1, 31.2, 0], [-6.5, 31.6, 0], [-12, 28.4, 0], [-12.4, 23.8, 0.2], [-8, 21.3, 0.3], [6, 21.3, 5.1], [20, 21.3, 9.8], [31, 21.3, BED], [39, 23.6, BED], [44.6, 22.2, BED], [46.3, 17.5, BED + 0.4],
    // Up to the bookshelf and back to the desk with one huge jump
    [46.3, 7, 16], [46.3, -10, 21.2], [46.3, -20, 24.9], [46.1, -26.5, SHELF], [43.6, -30.4, SHELF], [38, -31.2, SHELF], [31, -29.8, SHELF], [24, -28.9, SHELF + 0.5], [14, -30, 23], [5, -32, 17],
  ],
  gaps: [],
  jumps: [[[23.2, SHELF + 0.6, -28.9], [2, 16, -32.4]]],
  barriers: [{ from: 34, to: 52, side: 'R' }],
  items: [
    ...climb, board,
    // Shoe boxes in the dark. The gap between them is the hidden shortcut.
    { type: 'box', name: 'shoe-box', pos: [36, 1.8, 11.4], size: [10, 3.6, 10.4], color: '#c98f5a', surface: 'paper' },
    { type: 'box', name: 'shoe-box', pos: [35.6, 1.8, 25], size: [9.6, 3.6, 8.4], color: '#8fa3b8', surface: 'paper' },
    { type: 'ramp', name: 'ruler', from: [-26.6, Y, 25.2], to: [13.4, 0.1, 10.4], width: 6.4, color: '#f2c14e', surface: 'plastic' },
    { type: 'ramp', name: 'ruler', from: [-8.6, 0, 21.3], to: [24.6, BED + 0.05, 21.3], width: 6.4, color: '#e58f6a', surface: 'plastic' },
    { type: 'ramp', name: 'ruler', from: [27.4, SHELF, -29.3], to: [23.2, SHELF + 0.7, -28.9], width: 5.8, thickness: 0.25, color: '#f2c14e', surface: 'plastic' },
  ],
  pickups: [30, 140, 260, 400],
  patches: [],
  danger: { type: 'ball', from: [3, 0, 36], to: [3, 0, 26], radius: 1.1, seconds: 5, color: '#8a4fc4' },
};
