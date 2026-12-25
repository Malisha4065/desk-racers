import { DESK_Y } from '../room/room.js';

// Track 1: a loop around the L-shaped desk. Everything about the track lives here.
//
// points: centre line [x, z, height] in driving order. The game drops each point
//   onto the solid surface below, so heights only need to be roughly right.
// gaps: parts of the lap with no road (jumps), as [from, to] in metres.
// barriers: pencils along an edge, as { from, to, side } in metres. L is left.
const Y = DESK_Y;
const UP = Y + 3; // Top of the book stack.

export default {
  id: 'homework-dash',
  name: 'Homework Dash',
  difficulty: 'easy',
  // Parts of the room whose light is baked again with this track's props.
  bakes: ['desk', 'window'],
  laps: 3,
  rivalPace: 0.96, // The first track is for learning, so rivals take it easier.
  width: 6,
  // Falling this far below the road counts as falling off.
  fallDepth: 2.5,

  points: [
    [-1.5, -18.2, Y],
    [-6.5, -19.8, Y],
    [-13.5, -24, Y],
    [-22, -20.4, Y],
    [-28.8, -11.5, Y],
    [-30.6, -2, Y],
    [-30.6, 10, Y],
    [-31, 21, Y],
    [-33.4, 28.4, Y],
    [-38, 31, Y],
    [-42.6, 28.4, Y],
    [-45, 21, Y],
    [-45.4, 10, Y],
    [-45.4, -4, Y],
    [-45.4, -17, Y],
    [-44.4, -28, Y],
    [-38, -34, Y],
    [-30, -34.5, Y + 1.4],
    [-24, -34.5, UP],
    [-16, -34.5, UP],
    [-8.5, -34.5, UP + 0.4],
    [2, -34.3, Y],
    [9, -33, Y],
    [14.6, -26.5, Y],
    [11.5, -19.6, Y],
    [5, -18.1, Y],
  ],

  gaps: [[181.2, 191]],
  // Pencils on the hardest corners only. The other edges are open.
  barriers: [
    { from: 67, to: 95, side: 'L' },
    { from: 142, to: 155, side: 'L' },
    { from: 198, to: 219, side: 'L' },
  ],

  items: [
    // Ruler ramp up to a stack of books, with a small kicker at the end.
    { type: 'ramp', name: 'ruler', from: [-35, Y, -34.5], to: [-24, UP, -34.5], width: 6.4, color: '#f2c14e', surface: 'plastic' },
    { type: 'box', name: 'track-book', pos: [-17.4, Y + 0.7, -34.4], size: [13.2, 1.4, 7.2], color: '#3f7f7a', surface: 'paper' },
    { type: 'box', name: 'track-book', pos: [-17.4, Y + 2.2, -34.5], size: [13.2, 1.6, 6.8], color: '#b5483c', surface: 'paper' },
    { type: 'ramp', name: 'ruler', from: [-13.6, UP, -34.5], to: [-10.6, UP + 0.6, -34.5], width: 6.2, thickness: 0.25, color: '#f2c14e', surface: 'plastic' },

    // Two open books standing up like tents make the tunnel.
    ...tent(-45.4, 5.4, 6, '#5b5a8c'),
    ...tent(-45.4, -1.2, 6, '#d9a13b'),

    // A pencil that guides wide cars into the tunnel instead of its edge.
    { type: 'box', name: 'pencil', pos: [-48.85, Y + 0.4, 12], size: [0.7, 0.8, 7.4], color: '#e4572e', rot: [0, 11, 0] },

    // Books between the two lanes. The hidden shortcut is the gap behind the
    // sticky note, which cuts off the hairpin at the end of the desk.
    { type: 'box', name: 'track-book', pos: [-38, Y + 1.1, -1.5], size: [6, 2.2, 9], color: '#40608f', surface: 'paper' },
    { type: 'box', name: 'track-book', pos: [-38, Y + 0.9, 6.4], size: [5.6, 1.8, 6.4], color: '#7da35a', surface: 'paper' },
    { type: 'box', name: 'track-book', pos: [-38, Y + 2.5, 6.2], size: [5, 1.4, 6], color: '#c8745a', surface: 'paper' },
    { type: 'box', name: 'track-book', pos: [-38, Y + 1.3, 12.6], size: [5.4, 2.6, 5.6], color: '#d9a13b', surface: 'paper' },
    { type: 'box', name: 'track-book', pos: [-38, Y + 1.2, 21], size: [5.2, 2.4, 4], color: '#b5483c', surface: 'paper' },
    { type: 'box', name: 'sticky-note', pos: [-35.1, Y + 1.7, 17.3], size: [0.05, 2.2, 3.4], color: '#f7e36b', surface: 'paper', solid: false },

    // Cotton spools that hold up the start banner.
    { type: 'cyl', name: 'spool', pos: [-2.1, Y + 0.5, -14.5], r: 0.45, h: 1, color: '#4f7fb5', surface: 'plastic' },
    { type: 'cyl', name: 'spool', pos: [-0.9, Y + 0.5, -21.9], r: 0.45, h: 1, color: '#e4572e', surface: 'plastic' },

    // The cup that spilled the juice, lying on its side.
    { type: 'box', name: 'juice-cup', pos: [-21.4, Y + 1.1, -25.6], size: [3.6, 2.2, 2.2], color: '#e98a3a', surface: 'plastic', rot: [0, 14, 0] },
  ],

  // Rows of power-up boxes, in metres from the start line.
  pickups: [50, 98, 170],

  // Sticky juice across half of the front straight.
  patches: [{ x: -19.4, z: -23.4, y: Y, rx: 2.8, rz: 1.8, surface: 'juice', color: '#e07b28' }],

  // A marble that rolls back and forth across the road.
  danger: { type: 'ball', from: [-48.2, Y, -14.5], to: [-40.4, Y, -14.5], radius: 1.1, seconds: 5.2, color: '#3fa7a0' },
};

function tent(x, z, length, color) {
  const halfBase = 4.1, height = 5.2;
  const make = (side) => ({
    type: 'box', name: 'book-tunnel', color, surface: 'paper',
    pos: [x + side * halfBase / 2, Y + height / 2, z],
    size: [0.35, Math.hypot(halfBase, height), length],
    rot: [0, 0, side * Math.atan2(halfBase, height) * 180 / Math.PI],
  });
  return [make(1), make(-1)];
}
