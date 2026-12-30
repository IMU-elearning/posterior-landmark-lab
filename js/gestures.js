// Pure hand-geometry functions (no DOM, no camera) so they can be unit-tested on their own.
// Landmark numbering follows MediaPipe Hand Landmarker: 0 wrist, 4 thumb tip, 8 index tip, 12/16/20 other tips.

const d = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, (a.z ?? 0) - (b.z ?? 0));

/** Measurements from MediaPipe *world* landmarks (metres), so they do not change with distance to the camera. */
export function measure(w) {
  const palm = (d(w[5], w[17]) + d(w[0], w[9]) * 0.8) / 2 || 1e-6;
  const ext = (tip, pip, mcp) => d(w[tip], w[0]) / (d(w[pip], w[0]) || 1e-6) > 1.12 && d(w[tip], w[mcp]) / palm > 0.75;
  return {
    pinch: d(w[4], w[8]) / palm,                 // thumb tip to index tip, in palm widths
    indexReach: d(w[8], w[5]) / palm,            // small when the index finger is curled into a fist
    index: ext(8, 6, 5), middle: ext(12, 10, 9), ring: ext(16, 14, 13), little: ext(20, 18, 17),
  };
}

export const PINCH_ON = 0.42, PINCH_OFF = 0.58, PINCH_NEAR = 0.75;

/** Classify one frame. `was` is the previous gesture, which gives the pinch hysteresis (no flicker at the edge). */
export function classify(w, was = 'none') {
  const m = measure(w);
  // A real pinch bends the index finger. A relaxed flat hand can bring the tips close with the finger straight, so that needs a closer touch.
  const limit = was === 'pinch' ? PINCH_OFF : m.index ? PINCH_ON * 0.64 : PINCH_ON;
  let g = 'other';
  const upright = m.middle && m.ring && m.little;
  if (m.pinch < limit && m.indexReach > 0.5) g = 'pinch';
  else if (m.index && upright) g = 'palm';
  else if (m.index && !m.ring && !m.little) g = 'point';
  else if (!m.index && !m.middle && !m.ring && !m.little) g = 'fist';
  return { gesture: g, closing: m.pinch < PINCH_NEAR && m.indexReach > 0.5, m };
}

/** One Euro filter (Casiez et al., CHI 2012): steady when the hand is still, quick when it moves. */
export class OneEuro {
  constructor(minCutoff = 1.1, beta = 5, dCutoff = 1) { Object.assign(this, { minCutoff, beta, dCutoff }); this.reset(); }
  reset() { this.x = null; this.dx = 0; this.t = 0; }
  static a(cut, dt) { const r = 2 * Math.PI * cut * dt; return r / (r + 1); }
  next(v, tMs) {
    if (this.x === null) { this.x = v; this.t = tMs; return v; }
    const dt = Math.max((tMs - this.t) / 1000, 1e-3); this.t = tMs;
    this.dx += OneEuro.a(this.dCutoff, dt) * ((v - this.x) / dt - this.dx);
    this.x += OneEuro.a(this.minCutoff + this.beta * Math.abs(this.dx), dt) * (v - this.x);
    return this.x;
  }
}

/** Map a normalised camera point to screen space (0..1 inside the window). Not clamped here: the tracker clamps after its aim correction. Only the comfortable middle of the picture is used, so nobody has to reach the edges. */
export const REACH = { x0: 0.2, x1: 0.8, y0: 0.14, y1: 0.72 };
export function toScreen(p, mirror = true) {
  const x = mirror ? 1 - p.x : p.x;
  return { x: (x - REACH.x0) / (REACH.x1 - REACH.x0), y: (p.y - REACH.y0) / (REACH.y1 - REACH.y0) };
}
