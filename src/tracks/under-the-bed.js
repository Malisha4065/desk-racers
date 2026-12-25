// Track 2: across the floor, past the fluffy rug, under the chair and the desk,
// then into the dark under the bed.
export default {
  id: 'under-the-bed',
  name: 'Under the Bed',
  difficulty: 'medium',
  laps: 3,
  width: 6,
  fallDepth: 2.5,
  look: { tint: '#f1e3c2', edge: '#f2b134' },
  // Where headlights are needed: the space under the bed.
  dark: { min: [25, -5], max: [50, 38], under: 6 },
  bakes: ['floor', 'bed'],

  points: [
    [-22, 4, 0], [-21, -1.5, 0], [-16, -4, 0], [-6, -3.8, 0], [2, -5, 0], [6, -10.5, 0], [4.2, -19, 0], [6.5, -27, 0],
    [13, -29.6, 0], [18.6, -26.8, 0], [20.6, -19, 0], [20.6, -10, 0], [24.5, -2, 0], [31, 0.6, 0], [39, 1.2, 0],
    [44.6, 5, 0], [46.4, 12, 0], [46.8, 23, 0], [47, 31, 0], [43.6, 35.4, 0], [36.4, 35.6, 0], [29.8, 31.5, 0], [25.4, 24.6, 0], [18, 22.4, 0],
    [10.5, 25, 0], [5, 31.5, 0], [-2, 34, 0], [-8.6, 30, 0], [-13, 23, 0], [-19.4, 14, 0],
  ],
  gaps: [],
  barriers: [
    { from: 22, to: 34, side: 'L' },
    { from: 119, to: 131, side: 'L' },
  ],

  items: [
    { type: 'cyl', name: 'spool', pos: [-25.8, 0.5, 4.4], r: 0.45, h: 1, color: '#4f7fb5', surface: 'plastic' },
    { type: 'cyl', name: 'spool', pos: [-18.3, 0.5, 4.4], r: 0.45, h: 1, color: '#e4572e', surface: 'plastic' },
    // Shoe boxes in the middle of the dark. The gap between them is the hidden
    // shortcut.
    { type: 'box', name: 'shoe-box', pos: [36, 1.8, 11.4], size: [10, 3.6, 10.4], color: '#c98f5a', surface: 'paper' },
    { type: 'box', name: 'shoe-box', pos: [35.6, 1.8, 25], size: [9.6, 3.6, 8.4], color: '#8fa3b8', surface: 'paper' },
    // A ruler laid over the rug: a fast lane for those who aim well.
    { type: 'box', name: 'ruler', pos: [-7.2, 0.4, 29.6], size: [2.8, 0.2, 13], color: '#f2c14e', rot: [0, 42, 0], surface: 'plastic' },
    // A small jump out from under the desk.
    { type: 'ramp', name: 'ruler', from: [20.6, 0, -19.5], to: [20.6, 1.0, -15.4], width: 5.6, thickness: 0.25, color: '#7fc4c9', surface: 'plastic' },
  ],
  pickups: [40, 100, 188],
  patches: [
    { x: 38.5, z: 0.2, y: 0, rx: 3, rz: 1.8, surface: 'dust', color: '#8d857c' },
    { x: 44.6, z: 20, y: 0, rx: 1.6, rz: 3.2, surface: 'dust', color: '#8d857c' },
  ],
  // The cat has noticed the cars.
  danger: { type: 'paw', from: [50, 0, 15.5], to: [44.2, 0, 15.5], radius: 1.1, seconds: 4.2, color: '#e9a15b' },
};
