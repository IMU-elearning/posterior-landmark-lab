// The virtual hand: a translucent examination glove drawn from 21 landmarks. The index fingertip is always the cursor.
const FINGERS = [[1, 2, 3, 4], [5, 6, 7, 8], [9, 10, 11, 12], [13, 14, 15, 16], [17, 18, 19, 20]], PALM = [0, 1, 5, 9, 13, 17];
const p = a => a.map(([x, y]) => ({ x, y }));
// Resting poses used for mouse control, in units where wrist-to-middle-knuckle is 1. Index fingertip sits at 0,0.
export const POSES = {
  point: p([[.35, 1.95], [.02, 1.72], [-.13, 1.45], [.02, 1.26], [.22, 1.2], [.08, 1.02], [.03, .62], [.01, .3], [0, 0], [.33, .98], [.34, .74], [.36, .95], [.36, 1.14], [.55, 1.04], [.57, .84], [.56, 1.04], [.54, 1.2], [.76, 1.15], [.78, .98], [.76, 1.12], [.73, 1.26]]),
  pinch: p([[.55, 1.62], [.2, 1.42], [-.02, 1.05], [-.06, .6], [-.02, .1], [.32, .72], [.25, .28], [.1, .06], [0, 0], [.58, .7], [.62, .22], [.55, -.08], [.44, -.28], [.79, .76], [.88, .32], [.86, .02], [.78, -.2], [.98, .88], [1.12, .54], [1.16, .3], [1.14, .1]]),
};
export class Glove {
  constructor(canvas) { this.c = canvas; this.g = canvas.getContext('2d'); this.pts = null; this.alpha = 0; }
  resize(w, h) { const d = Math.min(devicePixelRatio || 1, 2); this.c.width = w * d; this.c.height = h * d; this.d = d; this.w = w; this.h = h; }
  /** Convert camera landmarks to screen pixels around the cursor. The hand keeps a steady size on screen. */
  static fromLandmarks(lm, cur, scale, mirror) {
    const ax = 4 / 3, size = Math.hypot((lm[0].x - lm[9].x) * ax, lm[0].y - lm[9].y, (lm[0].z - lm[9].z) * ax) || .1, k = scale / size;
    return lm.map(q => ({ x: cur.x + (q.x - lm[8].x) * ax * k * (mirror ? -1 : 1), y: cur.y + (q.y - lm[8].y) * k, z: q.z }));
  }
  draw(target, { show, gesture, hold = 0, ring = false, x, y, hot }, dt) {
    const g = this.g; g.setTransform(this.d, 0, 0, this.d, 0, 0); g.clearRect(0, 0, this.w, this.h);
    this.alpha += ((show ? 1 : 0) - this.alpha) * (1 - Math.exp(-dt * 10)); if (this.alpha < .02) { this.pts = null; return; }
    if (target) { const k = this.pts ? 1 - Math.exp(-dt * 26) : 1; this.pts = target.map((t, i) => { const o = this.pts?.[i] ?? t; const nx = x + (t.x - x), ny = y + (t.y - y); return { x: o.x + (nx - o.x) * k, y: o.y + (ny - o.y) * k, z: t.z ?? 0 }; }); const e = this.pts[8], ox = target[8].x - e.x, oy = target[8].y - e.y; this.pts.forEach(q => { q.x += ox; q.y += oy; }); }
    const P = this.pts; if (P && !ring) {
      const u = Math.hypot(P[0].x - P[9].x, P[0].y - P[9].y) || 60, W = [.27, .235, .24, .225, .195].map(v => v * Math.min(u, 130)); g.lineCap = g.lineJoin = 'round';
      const finger = (f, w) => { g.beginPath(); g.lineWidth = w; const q = FINGERS[f]; g.moveTo(P[q[0]].x, P[q[0]].y); for (let i = 1; i < 4; i++) g.lineTo(P[q[i]].x, P[q[i]].y); g.stroke(); };
      const palm = w => { g.beginPath(); PALM.forEach((i, k) => g[k ? 'lineTo' : 'moveTo'](P[i].x, P[i].y)); g.closePath(); g.lineWidth = w; g.stroke(); g.fill(); };
      const order = [0, 1, 2, 3, 4].sort((a, b) => P[FINGERS[b][3]].z - P[FINGERS[a][3]].z);
      g.globalAlpha = this.alpha * .3; g.strokeStyle = g.fillStyle = '#02060c'; g.save(); g.translate(5, 9); g.filter = 'blur(7px)'; palm(W[1]); order.forEach(f => finger(f, W[f])); g.restore();
      g.globalAlpha = this.alpha * .92; g.strokeStyle = g.fillStyle = '#173a74'; palm(W[1] + 4); order.forEach(f => finger(f, W[f] + 4));
      const grad = g.createLinearGradient(P[8].x, P[8].y, P[0].x, P[0].y); grad.addColorStop(0, gesture === 'pinch' ? '#a9cbff' : '#86b4fb'); grad.addColorStop(1, '#3f74c9'); g.strokeStyle = g.fillStyle = grad; palm(W[1]);
      for (const f of order) { g.strokeStyle = 'rgba(18,48,100,.5)'; finger(f, W[f] + 2); g.strokeStyle = grad; finger(f, W[f]); g.save(); g.translate(-W[f] * .16, -W[f] * .1); g.strokeStyle = 'rgba(226,238,255,.33)'; finger(f, W[f] * .22); g.restore(); }
      g.globalAlpha = this.alpha * .75; g.fillStyle = 'rgba(200,222,255,.35)'; for (const k of [5, 9, 13, 17]) { g.beginPath(); g.arc(P[k].x, P[k].y, W[1] * .22, 0, 7); g.fill(); }
    }
    g.globalAlpha = this.alpha; g.lineCap = 'round'; g.strokeStyle = 'rgba(5,12,22,.55)'; g.lineWidth = 5; g.beginPath(); g.arc(x, y, hot ? 15 : 10, 0, 7); g.stroke(); g.strokeStyle = '#fff'; g.lineWidth = 2; g.stroke(); g.fillStyle = gesture === 'pinch' ? '#ffb238' : '#fff'; g.beginPath(); g.arc(x, y, gesture === 'pinch' ? 6 : 2.6, 0, 7); g.fill();
    if (hold > .03) { g.strokeStyle = '#ffb238'; g.lineWidth = 5; g.beginPath(); g.arc(x, y, 22, -Math.PI / 2, -Math.PI / 2 + hold * Math.PI * 2); g.stroke(); }
    g.globalAlpha = 1;
  }
}
