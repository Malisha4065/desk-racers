// Picture quality levels.
// pixels: sharpest screen scale. shadow: shadow picture size. near: distance in
// which cars use the detailed model. rivalShadows: how far away cars still cast
// real shadows. dust: how many specks. beams: light shafts from the window.
export const QUALITY = {
  low: { label: 'Low', about: 'For older computers.', pixels: 0.8, shadow: 1024, near: 0, rivalShadows: 5, dust: 0, beams: false, soft: false },
  medium: { label: 'Medium', about: 'Good picture, a bit softer.', pixels: 1, shadow: 1536, near: 9, rivalShadows: 16, dust: 350, beams: true, soft: true },
  high: { label: 'High', about: 'Everything on.', pixels: 1.5, shadow: 2048, near: 15, rivalShadows: 40, dust: 700, beams: true, soft: true },
};

// Watches the frame rate and suggests a lower level when it stays under 50.
export class AutoQuality {
  constructor(level = 'high') { this.level = level; this.reset(); }

  reset() { this.time = 0; this.frames = 0; this.skip = 1.5; }

  // Returns the new level when it changes.
  frame(dt) {
    if (dt >= 0.1) { this.reset(); return null; } // The page was hidden or loading.
    if (this.skip > 0) { this.skip -= dt; return null; }
    this.time += dt;
    this.frames++;
    if (this.time < 3) return null;
    const fps = this.frames / this.time;
    this.time = this.frames = 0;
    if (fps >= 50 || this.level === 'low') return null;
    this.level = this.level === 'high' ? 'medium' : 'low';
    this.skip = 1.5;
    return this.level;
  }
}
