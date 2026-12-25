import { DESK_Y } from '../room/room.js';

// Pieces shared by several tracks.
export const BED = 11.25; // Top of the blanket.
export const CHEST = 12.6; // Top of the toy chest at the foot of the bed.
export const SHELF = 26.9; // Third shelf, where the drawing board lies.

export const chest = { type: 'box', name: 'toy-chest', pos: [37, CHEST / 2, -13.2], size: [25, CHEST, 12.4], color: '#5f9ea0', surface: 'wood' };

// Two long rulers that climb from the bed along the wall to the bookshelf.
export const climb = [
  { type: 'ramp', name: 'ruler', from: [46.3, BED + 0.05, 18.8], to: [46.3, 16, 7], width: 5.8, color: '#f2c14e', surface: 'plastic' },
  { type: 'ramp', name: 'ruler', from: [46.3, 16, 7], to: [46.3, SHELF, -25.8], width: 5.8, color: '#7fc4c9', surface: 'plastic' },
  { type: 'box', name: 'block-tower', pos: [46.3, 13.6, 6.4], size: [2.4, 4, 2.4], color: '#e4572e', surface: 'plastic' },
  { type: 'box', name: 'block-tower', pos: [46.3, 15.9, -10], size: [2.6, 9.6, 2.6], color: '#4f7fb5', surface: 'plastic' },
];

// A drawing board that sticks out of the shelf, wide enough to turn on.
export const board = { type: 'box', name: 'drawing-board', pos: [36.2, SHELF - 0.25, -30.6], size: [25.8, 0.5, 9.4], color: '#d9b98a', surface: 'wood' };

export const Y = DESK_Y;
