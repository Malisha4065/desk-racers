// The whole bedroom as simple blocks. Every track shares this room.
// Units are metres at 20 times real size. +Y is up and the floor is y = 0.
// X runs from -50 to 50 and Z from -40 (window wall) to 40.
//
// Each entry becomes a visible block and a collision shape:
//   box: pos = centre, size = [x, y, z], rot = [x, y, z] in degrees
//   cyl: pos = centre, r = radius, h = height
//   solid: false means it is only visible
//   shadow: false means it does not cast a shadow

export const DESK_Y = 15;

const C = {
  wall: '#d9c7a8', skirting: '#f3e9d6', floor: '#b27a45', floorDark: '#a06b3a',
  desk: '#c98d52', deskDark: '#8f5f35', shelf: '#a8703f', bedWood: '#8a5a3a',
  mattress: '#f4ead8', blanket: '#4f7fb5', blanketDark: '#3f6a9b', pillow: '#fbf6ea',
  rug: '#c4574d', rugLight: '#e6b98c', pot: '#c96f4a', leaf: '#5f9a4c', white: '#f5f1e8',
};
const BOOKS = ['#b5483c', '#3f7f7a', '#d9a13b', '#5b5a8c', '#7da35a', '#c8745a', '#40608f'];
const TOYS = ['#e4572e', '#f2b134', '#3fa7a0', '#4f7fb5', '#8dbf5a'];

const box = (name, pos, size, color, surface = 'wood', extra = {}) => ({ type: 'box', name, pos, size, color, surface, ...extra });
const cyl = (name, pos, r, h, color, surface = 'plastic', extra = {}) => ({ type: 'cyl', name, pos, r, h, color, surface, ...extra });

function shell() {
  const H = 50, T = 2;
  const out = [box('floor', [0, -1, 0], [100, 2, 80], C.floor, 'boards')];
  for (let i = 0; i < 10; i += 2) {
    out.push(box('floorboard', [0, 0.01, -36 + i * 8], [100, 0.02, 7.9], C.floorDark, 'boards', { solid: false, shadow: false }));
  }
  // Window wall, with an opening from x -40 to 12 and y 20 to 44.
  out.push(
    box('wall-window-low', [-14, 10, -41], [52, 20, T], C.wall),
    box('wall-window-high', [-14, 47, -41], [52, 6, T], C.wall),
    box('wall-window-left', [-45, H / 2, -41], [10, H, T], C.wall),
    box('wall-window-right', [31, H / 2, -41], [38, H, T], C.wall),
    box('window-post', [-14, 32, -41], [1, 24, 0.8], C.white),
    box('window-bar', [-14, 33, -41], [52, 0.8, 0.8], C.white),
    box('windowsill', [-14, 19.6, -39.6], [54, 0.8, 5.2], C.white),
    box('wall-left', [-51, H / 2, 0], [T, H, 84], C.wall),
    box('wall-right', [51, H / 2, 0], [T, H, 84], C.wall, 'wood', { shadow: false }),
    box('wall-front', [0, H / 2, 41], [104, H, T], C.wall, 'wood', { shadow: false }),
    box('skirting-left', [-49.8, 1.5, 0], [0.4, 3, 80], C.skirting),
    box('skirting-right', [49.8, 1.5, 0], [0.4, 3, 80], C.skirting),
    box('skirting-front', [0, 1.5, 39.8], [100, 3, 0.4], C.skirting),
    box('door', [-4, 20, 39.7], [18, 40, 0.6], C.white),
    cyl('door-knob', [3, 19, 39], 0.7, 1.2, '#d9a13b'),
  );
  return out;
}

function desk() {
  const y = DESK_Y;
  const out = [
    box('desk-main', [-15, y - 0.6, -27], [70, 1.2, 26], C.desk),
    box('desk-wing', [-38, y - 0.6, 11], [24, 1.2, 50], C.desk),
    box('desk-drawers', [-43, 6.9, 13], [13, 13.8, 40], C.deskDark),
  ];
  for (const [x, z] of [[18, -38.5], [18, -15.5], [-27.5, 34.5], [-27.5, -15.5], [-48.5, -38.5]]) {
    out.push(box('desk-leg', [x, 6.9, z], [2, 13.8, 2], C.deskDark));
  }
  // Homework and clutter in the middle of the desk.
  out.push(
    box('notebook', [0, y + 0.2, -26.4], [9, 0.4, 6.4], C.white, 'paper', { rot: [0, 8, 0] }),
    box('eraser', [8, y + 0.6, -26], [3, 1.2, 1.6], '#e79aa8', 'plastic', { rot: [0, -25, 0] }),
    box('pouch', [17.2, y + 0.7, -37.2], [4.2, 1.4, 2], '#4a8f86', 'fabric', { rot: [0, -12, 0] }),
    box('crayon', [4.6, y + 0.28, -22.9], [0.56, 0.56, 2.4], '#d63a26', 'plastic', { rot: [0, 62, 0] }),
    cyl('pencil-cup', [-13.5, y + 2.5, -17.4], 2, 5, '#3fa7a0'),
    box('cup-pencil', [-14, y + 5, -17.7], [0.4, 7, 0.4], '#f2b134', 'wood', { rot: [8, 0, 9] }),
    box('cup-pencil', [-12.8, y + 5, -17], [0.4, 7, 0.4], '#e4572e', 'wood', { rot: [-9, 0, -7] }),
    cyl('lamp-base', [-36, y + 0.4, -26], 2.6, 0.8, '#e4572e'),
    cyl('lamp-pole', [-36, y + 7, -26], 0.35, 13, '#e4572e'),
    box('lamp-arm', [-33.6, y + 14.6, -26], [6, 0.6, 0.6], '#e4572e', 'plastic', { rot: [0, 0, 22] }),
    cyl('lamp-head', [-30.4, y + 14.6, -26], 2.3, 2.6, '#f2b134'),
  );
  return out;
}

function chair() {
  return [
    box('chair-seat', [-6, 9, -4], [11, 1, 10], C.blanketDark, 'fabric'),
    box('chair-back', [-6, 16, 1.4], [11, 10, 0.9], C.shelf),
    ...[[-10.5, -8], [-1.5, -8], [-10.5, 0.5], [-1.5, 0.5]].map(([x, z]) => box('chair-leg', [x, 4.25, z], [0.9, 8.5, 0.9], C.shelf)),
  ];
}

function bed() {
  // Open underneath, from y 0 to 6, for the "Under the Bed" track.
  const out = [
    box('bed-frame', [37, 6.6, 17], [26, 1.2, 46], C.bedWood),
    box('mattress', [37, 9, 17], [25, 3.6, 45], C.mattress, 'mattress'),
    box('headboard', [37, 11, 39.4], [26, 22, 1.2], C.bedWood),
    box('footboard', [37, 7, -6.4], [26, 11, 1], C.bedWood),
    box('blanket', [37, 11, 9], [25.6, 0.5, 28], C.blanket, 'mattress'),
    box('blanket-side', [24.1, 9, 9], [0.4, 4.4, 28], C.blanket, 'fabric'),
    box('pillow', [31, 12.2, 33], [10, 2.8, 7], C.pillow, 'mattress', { rot: [-12, 6, 0] }),
    box('pillow', [43, 12.2, 33], [10, 2.8, 7], C.pillow, 'mattress', { rot: [-12, -8, 0] }),
  ];
  for (const [x, z] of [[25, -5.5], [49, -5.5], [25, 38], [49, 38]]) out.push(box('bed-leg', [x, 3, z], [1.6, 6, 1.6], C.bedWood));
  // Blanket hills: pairs of slopes that meet at a ridge.
  for (const [z, h] of [[2, 1.2], [12, 1.7]]) {
    const run = 5, len = Math.hypot(run, h), a = Math.atan2(h, run) * 180 / Math.PI;
    out.push(
      box('blanket-hill', [37, 11.25 + h / 2 - 0.2, z - run / 2], [22, 0.4, len], C.blanketDark, 'mattress', { rot: [-a, 0, 0] }),
      box('blanket-hill', [37, 11.25 + h / 2 - 0.2, z + run / 2], [22, 0.4, len], C.blanketDark, 'mattress', { rot: [a, 0, 0] }),
    );
  }
  // The folded edge of the blanket: gentle slopes, so cars roll over it.
  for (const [z0, y0, z1, y1] of [[21.4, 11.25, 23.2, 11.5], [23.2, 11.5, 25.6, 10.8]]) {
    const len = Math.hypot(z1 - z0, y1 - y0), a = Math.atan2(y1 - y0, z1 - z0) * 180 / Math.PI;
    out.push(box('blanket-fold', [37, (y0 + y1) / 2 - 0.1, (z0 + z1) / 2], [25, 0.2, len], C.blanket, 'fabric', { rot: [-a, 0, 0] }));
  }
  // Lost socks under the bed.
  for (const [x, z, r, c] of [[31, 4, 30, '#e4572e'], [42, 13, -50, '#8dbf5a'], [33, 24, 70, '#f2b134'], [44, 31, 10, '#4f7fb5']]) {
    out.push(box('sock', [x, 0.6, z], [4.5, 1.2, 1.8], c, 'fabric', { rot: [0, r, 0] }));
  }
  return out;
}

function bookshelf() {
  const out = [
    box('shelf-side', [22.4, 21, -36], [0.8, 42, 8], C.shelf),
    box('shelf-side', [49.6, 21, -36], [0.8, 42, 8], C.shelf),
    box('shelf-back', [36, 21, -39.8], [28, 42, 0.4], C.deskDark),
  ];
  const levels = [1, 9.5, 18, 26.5, 35, 41.6];
  levels.forEach((y, li) => {
    out.push(box('shelf-board', [36, y, -36], [26.4, 0.8, 8], C.shelf));
    if (li > 4) return;
    let x = 23.6;
    let k = li * 3;
    // Leave a different part of each shelf empty as a ledge to drive on.
    while (x < (li % 2 ? 47 : 37)) {
      const w = 1 + ((k * 37) % 10) / 12, h = 5 + ((k * 53) % 10) / 5;
      out.push(box('shelf-book', [x + w / 2, y + 0.4 + h / 2, -37.4], [w * 0.96, h, 4.6], BOOKS[k % BOOKS.length], 'paper'));
      x += w; k++;
    }
  });
  return out;
}

function floorThings() {
  const out = [
    // Wheels sink a little into the fluff, so these are lower than they look.
    cyl('rug', [-2, 0.08, 16], 17, 0.16, C.rug, 'rug'),
    cyl('rug-ring', [-2, 0.09, 16], 12, 0.18, C.rugLight, 'rug'),
    cyl('rug-middle', [-2, 0.1, 16], 7, 0.2, C.rug, 'rug'),
  ];
  const blocks = [[-20, 30], [-16.5, 31], [-20, 34.5], [14, -20], [14.2, -16.4], [10.4, -20.3], [17, 30], [17, 33.6]];
  blocks.forEach(([x, z], i) => out.push(box('toy-block', [x, 1.6, z], [3.2, 3.2, 3.2], TOYS[i % TOYS.length], 'plastic', { rot: [0, (i * 23) % 40 - 20, 0] })));
  out.push(box('toy-block', [-18.3, 4.8, 30.5], [3.2, 3.2, 3.2], TOYS[1], 'plastic', { rot: [0, 12, 0] }));
  out.push(box('toy-block', [14.1, 4.8, -18.2], [3.2, 3.2, 3.2], TOYS[4], 'plastic', { rot: [0, -16, 0] }));
  return out;
}

function windowsill() {
  const y = 20;
  const out = [];
  for (const [x, r, h] of [[-36, 1.7, 3.4], [-24, 1.4, 2.8], [2, 1.7, 3.4]]) {
    out.push(cyl('plant-pot', [x, y + h / 2, -39.4], r, h, C.pot));
    out.push(box('plant', [x, y + h + 1.6, -39.4], [2.4, 3.2, 2.4], C.leaf, 'fabric', { rot: [0, 40, 0] }));
  }
  out.push(
    cyl('fan-base', [-12, y + 0.4, -39.4], 1.5, 0.8, C.white),
    box('fan-post', [-12, y + 2, -39.4], [0.5, 3, 0.5], C.white),
    box('fan-head', [-12, y + 4.6, -39.4], [4, 4, 0.8], '#7fb7c9', 'plastic', { rot: [0, 0, 45] }),
  );
  return out;
}

export const ROOM = [...shell(), ...desk(), ...chair(), ...bed(), ...bookshelf(), ...floorThings(), ...windowsill()];

// Late afternoon sun direction (pointing from the sun into the room).
export const SUN_DIRECTION = [0.28, -0.62, 0.73];
