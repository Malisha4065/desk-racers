const PENCIL_COLORS = ['#f2b134', '#e4572e', '#3fa7a0', '#4f7fb5', '#8dbf5a'];
const LENGTH = 4;
const HEIGHT = 0.8;

// Lays pencils end to end along the edges listed in the track file.
export function barrierItems(track) {
  const out = [];
  let k = 0;
  for (const b of track.data.barriers) {
    const side = b.side === 'R' ? 1 : -1;
    const n = Math.max(1, Math.round((b.to - b.from) / LENGTH));
    const at = (i) => {
      const smp = track.sampleAt(b.from + (b.to - b.from) * i / n);
      return smp.pos.clone().addScaledVector(smp.right, side * (track.halfWidth + 0.45));
    };
    for (let i = 0; i < n; i++, k++) {
      const p = at(i), q = at(i + 1);
      const len = Math.hypot(q.x - p.x, q.z - p.z);
      out.push({
        type: 'box', name: 'pencil', surface: 'wood', color: PENCIL_COLORS[k % PENCIL_COLORS.length],
        pos: [(p.x + q.x) / 2, (p.y + q.y) / 2 + HEIGHT / 2, (p.z + q.z) / 2],
        size: [0.7, HEIGHT, len * 0.98],
        rot: [0, Math.atan2(q.x - p.x, q.z - p.z) * 180 / Math.PI, 0],
      });
    }
  }
  return out;
}
