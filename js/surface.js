// Fast questions about the skin surface for VR: "where does this ray land?" and "how far is this fingertip from the skin?"
// A small bounding-volume tree over the triangles, so both take microseconds even on a headset.
export class Surface {
  /** mesh: a THREE.Mesh in its resting place. Coordinates are kept in scene metres. */
  constructor(mesh) {
    mesh.updateMatrixWorld(true);
    const P = mesh.geometry.attributes.position, I = mesh.geometry.index.array, e = mesh.matrixWorld.elements, n = I.length / 3, vx = new Float32Array(P.count * 3);
    for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i); for (let k = 0; k < 3; k++) vx[i * 3 + k] = e[k] * x + e[4 + k] * y + e[8 + k] * z + e[12 + k]; }
    const T = this.T = new Float32Array(n * 9), C = new Float32Array(n * 3), order = new Uint32Array(n);
    for (let t = 0; t < n; t++) { order[t] = t; for (let c = 0; c < 3; c++) for (let k = 0; k < 3; k++) { const v = vx[I[t * 3 + c] * 3 + k]; T[t * 9 + c * 3 + k] = v; C[t * 3 + k] += v / 3; } }
    this.order = order; this.box = []; this.kids = [];
    const build = (a, b) => {
      const id = this.kids.length, lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9], cl = [1e9, 1e9, 1e9], ch = [-1e9, -1e9, -1e9];
      for (let i = a; i < b; i++) { const t = order[i]; for (let k = 0; k < 3; k++) { for (let c = 0; c < 3; c++) { const v = T[t * 9 + c * 3 + k]; if (v < lo[k]) lo[k] = v; if (v > hi[k]) hi[k] = v; } const m = C[t * 3 + k]; if (m < cl[k]) cl[k] = m; if (m > ch[k]) ch[k] = m; } }
      this.box.push(...lo, ...hi); this.kids.push([a, b, -1, -1]); if (b - a <= 8) return id;
      let ax = 0; for (let k = 1; k < 3; k++) if (ch[k] - cl[k] > ch[ax] - cl[ax]) ax = k; const mid = (cl[ax] + ch[ax]) / 2; let i = a, j = b - 1;
      while (i <= j) { if (C[order[i] * 3 + ax] < mid) i++; else { const s = order[i]; order[i] = order[j]; order[j] = s; j--; } } if (i === a || i === b) i = (a + b) >> 1;
      const l = build(a, i), r = build(i, b); this.kids[id][2] = l; this.kids[id][3] = r; return id;
    };
    build(0, n); this.box = new Float32Array(this.box); this.stack = [];
  }

  /** Nearest hit along a ray. Returns the distance, or Infinity. d must have length 1. */
  ray(o, d, far = 4) {
    const { T, box, kids, order, stack } = this, O = [o.x, o.y, o.z], D = [d.x, d.y, d.z]; let best = far; stack.length = 0; stack.push(0);
    while (stack.length) {
      const n = stack.pop(), b = n * 6; let t0 = 0, t1 = best;
      for (let k = 0; k < 3 && t0 <= t1; k++) { const inv = 1 / (D[k] || 1e-12); let a = (box[b + k] - O[k]) * inv, c = (box[b + 3 + k] - O[k]) * inv; if (a > c) { const s = a; a = c; c = s; } if (a > t0) t0 = a; if (c < t1) t1 = c; }
      if (t0 > t1) continue; const [a, z, l, r] = kids[n]; if (l >= 0) { stack.push(l, r); continue; }
      for (let i = a; i < z; i++) {
        const t = order[i] * 9, ax = T[t], ay = T[t + 1], az = T[t + 2], e1x = T[t + 3] - ax, e1y = T[t + 4] - ay, e1z = T[t + 5] - az, e2x = T[t + 6] - ax, e2y = T[t + 7] - ay, e2z = T[t + 8] - az;
        const px = D[1] * e2z - D[2] * e2y, py = D[2] * e2x - D[0] * e2z, pz = D[0] * e2y - D[1] * e2x, det = e1x * px + e1y * py + e1z * pz; if (Math.abs(det) < 1e-14) continue;
        const sx = O[0] - ax, sy = O[1] - ay, sz = O[2] - az, u = (sx * px + sy * py + sz * pz) / det; if (u < 0 || u > 1) continue;
        const qx = sy * e1z - sz * e1y, qy = sz * e1x - sx * e1z, qz = sx * e1y - sy * e1x, v = (D[0] * qx + D[1] * qy + D[2] * qz) / det; if (v < 0 || u + v > 1) continue;
        const q = (e2x * qx + e2y * qy + e2z * qz) / det; if (q > 1e-5 && q < best) best = q;
      }
    }
    return best < far ? best : Infinity;
  }

  /** Closest skin point to p within `reach`. Returns { x, y, z, d } with d negative when p is inside the body, or null. */
  near(p, reach = 0.15) {
    const { T, box, kids, order, stack } = this, X = p.x, Y = p.y, Z = p.z; let best = reach * reach, out = null; stack.length = 0; stack.push(0);
    while (stack.length) {
      const n = stack.pop(), b = n * 6, dx = Math.max(box[b] - X, 0, X - box[b + 3]), dy = Math.max(box[b + 1] - Y, 0, Y - box[b + 4]), dz = Math.max(box[b + 2] - Z, 0, Z - box[b + 5]); if (dx * dx + dy * dy + dz * dz >= best) continue;
      const [a, z, l, r] = kids[n]; if (l >= 0) { stack.push(l, r); continue; }
      for (let i = a; i < z; i++) { const t = order[i] * 9, q = closest(T, t, X, Y, Z), d = (q[0] - X) ** 2 + (q[1] - Y) ** 2 + (q[2] - Z) ** 2; if (d < best) { best = d; out = [q[0], q[1], q[2], t]; } }
    }
    if (!out) return null; const t = out[3], ux = T[t + 3] - T[t], uy = T[t + 4] - T[t + 1], uz = T[t + 5] - T[t + 2], wx = T[t + 6] - T[t], wy = T[t + 7] - T[t + 1], wz = T[t + 8] - T[t + 2];
    const side = (X - out[0]) * (uy * wz - uz * wy) + (Y - out[1]) * (uz * wx - ux * wz) + (Z - out[2]) * (ux * wy - uy * wx); return { x: out[0], y: out[1], z: out[2], d: Math.sqrt(best) * (side < 0 ? -1 : 1) };
  }
}

const R = [0, 0, 0];
function closest(T, t, X, Y, Z) {                          // closest point on a triangle (Ericson, Real-Time Collision Detection)
  const ax = T[t], ay = T[t + 1], az = T[t + 2], bx = T[t + 3], by = T[t + 4], bz = T[t + 5], cx = T[t + 6], cy = T[t + 7], cz = T[t + 8];
  const set = (x, y, z) => { R[0] = x; R[1] = y; R[2] = z; return R; }, abx = bx - ax, aby = by - ay, abz = bz - az, acx = cx - ax, acy = cy - ay, acz = cz - az;
  const d1 = abx * (X - ax) + aby * (Y - ay) + abz * (Z - az), d2 = acx * (X - ax) + acy * (Y - ay) + acz * (Z - az); if (d1 <= 0 && d2 <= 0) return set(ax, ay, az);
  const d3 = abx * (X - bx) + aby * (Y - by) + abz * (Z - bz), d4 = acx * (X - bx) + acy * (Y - by) + acz * (Z - bz); if (d3 >= 0 && d4 <= d3) return set(bx, by, bz);
  const vc = d1 * d4 - d3 * d2; if (vc <= 0 && d1 >= 0 && d3 <= 0) { const v = d1 / (d1 - d3); return set(ax + abx * v, ay + aby * v, az + abz * v); }
  const d5 = abx * (X - cx) + aby * (Y - cy) + abz * (Z - cz), d6 = acx * (X - cx) + acy * (Y - cy) + acz * (Z - cz); if (d6 >= 0 && d5 <= d6) return set(cx, cy, cz);
  const vb = d5 * d2 - d1 * d6; if (vb <= 0 && d2 >= 0 && d6 <= 0) { const w = d2 / (d2 - d6); return set(ax + acx * w, ay + acy * w, az + acz * w); }
  const va = d3 * d6 - d5 * d4; if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) { const w = (d4 - d3) / (d4 - d3 + (d5 - d6)); return set(bx + (cx - bx) * w, by + (cy - by) * w, bz + (cz - bz) * w); }
  const k = 1 / (va + vb + vc), v = vb * k, w = vc * k; return set(ax + abx * v + acx * w, ay + aby * v + acy * w, az + abz * v + acz * w);
}
