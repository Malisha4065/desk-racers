// F3: frame rate and triangle count. Triangles include the shadow pass.
export function createStats(renderer) {
  const el = document.createElement('div');
  el.id = 'stats';
  el.className = 'debug';
  el.hidden = true;
  document.body.append(el);
  let frames = 0, since = 0, worst = 0;
  return {
    toggle() { el.hidden = !el.hidden; },
    frame(dt, extra) {
      frames++; since += dt; worst = Math.max(worst, dt);
      if (since < 0.5) return;
      if (!el.hidden) {
        const r = renderer.info.render;
        el.textContent = `fps        ${(frames / since).toFixed(0)}\nworst      ${(worst * 1000).toFixed(1)} ms\ntriangles  ${r.triangles.toLocaleString('en')}\ndraw calls ${r.calls}\n${extra()}`;
      }
      frames = 0; since = 0; worst = 0;
    },
  };
}
