// The four interactive demonstrations. Each returns { update(dt), pointer(p), slider(v), button(i), dispose() }.
// p = { x, y, down, pressed, released, gesture, mode } in screen pixels.
import { THREE, COLORS } from './scene.js';
const V3 = THREE.Vector3, vec = a => new V3(...a), clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), ease = t => t * t * (3 - 2 * t);
const glow = (c, o = 1) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: o, depthTest: false, toneMapped: false });
const ball = (r, c, o) => { const m = new THREE.Mesh(new THREE.SphereGeometry(r, 20, 14), glow(c, o)); m.renderOrder = 20; return m; };
function strand(pts, r, c, o = 1, dashed) {                 // a tube that can be drawn on progressively
  const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal'), N = 80, g = new THREE.TubeGeometry(curve, N, r, 8), m = new THREE.Mesh(g, glow(c, o)); m.renderOrder = 19; const all = g.index.count;
  if (dashed) { const idx = [], per = all / N; for (let s = 0; s < N; s++) if (Math.floor(s / 4) % 2 === 0) for (let i = 0; i < per; i++) idx.push(g.index.array[s * per + i]); g.setIndex(idx); }
  m.userData = { curve, grow: t => g.setDrawRange(0, Math.floor(clamp(t) * N) * (all / N)) }; return m;
}

export function createDemo(id, body, ui) {
  const L = body.lm, grp = new THREE.Group(); body.extras.add(grp); let time = 0;
  const base = { dispose() { body.extras.remove(grp); grp.traverse(o => { o.geometry?.dispose(); o.material?.dispose?.(); }); body.tint(null); body.rest(); body.setLabels([]); }, slider() {}, button() {}, pointer() {} };
  const goal = i => ui.goal(i);

  if (id === 'c7') {
    body.setLayer('bone'); body.setFocus(['C7']); body.go('c7demo');
    const s6 = L.spinous.C6, s7 = L.spinous.C7, s1 = L.spinous.T1, pads = [ball(0.0062, COLORS.you), ball(0.0062, COLORS.you)]; grp.add(...pads);
    body.setLabels([{ text: 'C6', at: () => body.carried('C6', s6), side: 'l', dx: 70, dy: -36 }, { text: 'C7', at: () => body.carried('C7', s7), side: 'l', dx: 84, dy: 0, kind: 'focus' }, { text: 'T1', at: vec(s1), side: 'l', dx: 70, dy: 36 }]);
    let deg = 0, goalDeg = 0, own = false, grab = null; const set = v => { own = true; goalDeg = clamp(v, -32, 48); };
    return { ...base, slider: v => set(-32 + v * 80), get value() { return (deg + 32) / 80; },
      pointer(p) { if (p.pressed) grab = { y: p.y, d: deg }; if (p.down && grab) set(grab.d + (p.y - grab.y) / body.h * 190); if (!p.down) grab = null; },
      update(dt) {
        time += dt; if (!own) goalDeg = Math.sin(time * 0.9) * (Math.sin(time * 0.9) > 0 ? 40 : 28); deg += (goalDeg - deg) * (1 - Math.exp(-dt * 7)); body.neck(deg);
        const ext = clamp(-deg / 28); const a = body.carried('C6', s6), b = body.carried('C7', s7); a.z += 0.012 - ext * 0.004; b.z += 0.012; pads[0].position.copy(a); pads[1].position.copy(b); pads[0].material.opacity = 1 - ext * 0.65; pads[0].scale.setScalar(1 - ext * 0.3);
        ui.read(Math.abs(deg) < 3 ? 'Neutral' : deg > 0 ? `Flexion ${Math.round(deg)}°` : `Extension ${Math.round(-deg)}°`, deg < -12 ? 'C6 is harder to feel. C7 stays.' : 'Both bumps can be felt.');
        if (own && deg > 34) goal(0); if (own && deg < -22) goal(1);
      } };
  }

  if (id === 'scap') {
    body.setLayer('bone'); body.setFocus(['scapula_R']); body.go('scapdemo');
    const tip = L.scapula_inferior_angle_R.bone, dot = ball(0.0095, COLORS.focus), ring = new THREE.Mesh(new THREE.TorusGeometry(0.02, 0.002, 8, 40), glow(COLORS.focus, .8)); ring.renderOrder = 20;
    const start = ball(0.006, 0xffffff, .75); start.position.copy(vec(tip)).z += .02; const trail = new THREE.Line(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: COLORS.focus, transparent: true, opacity: .9, depthTest: false })); trail.renderOrder = 18; grp.add(dot, ring, start, trail);
    const pts = []; for (let d = 0; d <= 150; d += 5) { body.arm(d); body.world.updateMatrixWorld(true); const q = body.carried('scapula', tip); q.z += .02; pts.push(q); } body.arm(0);
    trail.geometry.setFromPoints(pts);
    body.setLabels([{ text: 'Inferior angle', at: () => body.carried('scapula', tip), dx: 58, dy: 34, kind: 'focus' }, { text: 'T8 (imaging average)', at: vec(L.spinous.T8), side: 'l', dx: 70, dy: 20 }, { text: 'T7', at: vec(L.spinous.T7), side: 'l', dx: 70, dy: -14 }]);
    let deg = 0, goalDeg = 0, own = false, grab = null, up = false; const set = v => { own = true; goalDeg = clamp(v, 0, 150); };
    return { ...base, slider: v => set(v * 150), get value() { return deg / 150; },
      pointer(p) { if (p.mode === 'hand') { if (p.gesture === 'palm' || p.gesture === 'pinch') set((0.8 - p.y / body.h) / 0.6 * 150); return; } if (p.pressed) grab = { y: p.y, d: deg }; if (p.down && grab) set(grab.d + (grab.y - p.y) / body.h * 260); if (!p.down) grab = null; },
      update(dt) {
        time += dt; if (!own) goalDeg = 65 - 65 * Math.cos(time * 0.8); deg += (goalDeg - deg) * (1 - Math.exp(-dt * 6)); body.arm(deg);
        const q = body.carried('scapula', tip); q.z += .02; dot.position.copy(q); ring.position.copy(q); ring.scale.setScalar(1 + .15 * Math.sin(time * 4)); trail.geometry.setDrawRange(0, Math.max(2, Math.ceil(deg / 5) + 1));
        ui.read(`Arm ${Math.round(deg)}°`, `Scapula has rotated about ${Math.round(body.scapDeg)}°`);
        if (own && deg > 100) { up = true; goal(0); } if (own && up && deg < 15) goal(1);
      } };
  }

  if (id === 'l4') {
    body.setLayer('bone'); body.setFocus(['hip_R', 'hip_L']); body.go('l4demo');
    const mid = vec(L.spinous.L4); mid.z += .012; mid.x = 0; const ends = [vec(L.iliac_crest_top_L.bone), vec(L.iliac_crest_top_R.bone)];
    const lines = ends.map(e => { const m = strand([e.clone().add(new V3(0, .002, .012)), e.clone().lerp(mid, .5).add(new V3(0, .002, .02)), mid], .0021, COLORS.focus); m.userData.grow(0); return m; });
    const guides = ends.map(e => strand([e.clone().add(new V3(0, .002, .012)), e.clone().lerp(mid, .5).add(new V3(0, .002, .02)), mid], .0008, COLORS.you, .55, true)); const dots = ends.map(e => { const b = ball(.0075, COLORS.you); b.position.copy(e).add(new V3(0, .002, .012)); return b; });
    const heads = ends.map(() => { const b = ball(.0055, COLORS.focus); b.visible = false; return b; }); const lift = .031, felt = strand([ends[0].clone().add(new V3(0, lift, .02)), mid.clone().add(new V3(0, lift, .006)), ends[1].clone().add(new V3(0, lift, .02))], .0011, 0xffffff, .0, true);
    grp.add(...lines, ...guides, ...dots, ...heads, felt); const prog = [0, 0], auto = [false, false]; let active = -1, done = false;
    const names = () => body.setLabels([{ text: 'Left iliac crest', at: ends[0], side: 'l', dx: 10, dy: -40 }, { text: 'Right iliac crest', at: ends[1], dx: 10, dy: -40 }, ...(done ? [{ text: 'L4', at: vec(L.spinous.L4), dx: 40, dy: 34, kind: 'focus' }, { text: 'Often felt here (L3–L4)', at: mid.clone().add(new V3(0, lift, .006)), side: 'l', dx: 46, dy: -40 }] : [])]); names();
    const near = (p, i) => { let best = 0, bd = 1e9; for (let k = 0; k <= 40; k++) { const s = body.project(guides[i].userData.curve.getPointAt(k / 40)), q = Math.hypot(s.x - p.x, s.y - p.y); if (q < bd) { bd = q; best = k / 40; } } return [best, bd]; };
    return { ...base, targets: () => dots.map(d => body.project(d.position)), button: i => { auto[i] = true; },
      pointer(p) {
        const tol = p.mode === 'hand' ? 78 : 46;
        if (p.pressed || (p.vr && p.down && active < 0)) { active = -1; [0, 1].forEach(i => { const [t, dd] = near(p, i); if (dd < tol && t <= prog[i] + .22) if (active < 0 || dd < near(p, active)[1]) active = i; }); }
        if (p.down && active >= 0) { const [t, dd] = near(p, active); if (dd < tol * 1.4 && t > prog[active] && t < prog[active] + .4) prog[active] = t > .88 ? 1 : t; } if (!p.down) active = -1;
      },
      update(dt) {
        time += dt; [0, 1].forEach(i => { if (auto[i]) prog[i] = Math.min(1, prog[i] + dt / 1.4); lines[i].userData.grow(prog[i]); heads[i].visible = prog[i] > .01 && prog[i] < 1; if (heads[i].visible) heads[i].position.copy(lines[i].userData.curve.getPointAt(prog[i])); dots[i].scale.setScalar(prog[i] ? .8 : 1 + .22 * Math.sin(time * 4)); guides[i].material.opacity = prog[i] >= 1 ? 0 : .55; if (prog[i] >= 1) goal(i); });
        if (!done && prog[0] >= 1 && prog[1] >= 1) { done = true; body.setFocus(['L4']); names(); } if (done) felt.material.opacity = Math.min(.85, felt.material.opacity + dt * .7);
        ui.read(done ? 'The lines meet at L4' : `Traced ${Math.round((prog[0] + prog[1]) * 50)}%`, done ? 'Dashed: where touch often places the line.' : 'Follow the dashed guide towards the spine.');
      } };
  }

  // PSIS: hold two points, then a schematic load path
  body.setLayer('bone'); body.setFocus(['hip_R', 'hip_L']); body.go('psisdemo');
  const P = [vec(L.psis_L.bone), vec(L.psis_R.bone)], dots = P.map(p => { const b = ball(.0072, COLORS.you); b.position.copy(p); b.position.z += .008; return b; }), arcs = P.map(p => { const t = strand(Array.from({ length: 33 }, (_, k) => new V3(p.x + .015 * Math.sin(k / 32 * 6.27), p.y + .015 * Math.cos(k / 32 * 6.27), p.z + .01)), .0019, COLORS.focus); t.userData.grow(0); t.renderOrder = 21; return t; });
  const mid = P[0].clone().add(P[1]).multiplyScalar(.5); mid.z += .012; const join = strand([P[0].clone().add(new V3(0, 0, .01)), mid, P[1].clone().add(new V3(0, 0, .01))], .0018, COLORS.focus); join.userData.grow(0);
  const si = s => new V3(s * .036, .885, -.03), path = s => [new V3(0, 1.06, -.06), new V3(0, .965, -.055), new V3(s * .006, .925, -.045), si(s), new V3(s * .068, .862, -.055), new V3(s * .09, .815, -.075), new V3(s * .098, .73, -.075)];
  const flows = [-1, 1].map(s => { const m = strand(path(s), .0032, COLORS.focus, .3); m.userData.grow(0); return m; }), beads = [-1, 1].flatMap((s, i) => Array.from({ length: 7 }, (_, k) => { const c = new THREE.Mesh(new THREE.ConeGeometry(.0068, .015, 14), glow(0xffd28a)); c.renderOrder = 22; c.visible = false; c.userData = { i, k }; return c; })); const joints = [-1, 1].map(s => { const b = ball(.012, COLORS.focus, 0); b.position.copy(si(s)); return b; });
  grp.add(...dots, ...arcs, join, ...flows, ...beads, ...joints); const held = [0, 0], fixed = [false, false], auto = [false, false]; let load = 0, show = false, linked = 0, on = [], wants = false;
  const names = () => body.setLabels([{ text: 'Left PSIS', at: P[0], side: 'l', dx: 74, dy: 30, kind: 'focus' }, { text: 'Right PSIS', at: P[1], dx: 74, dy: 30, kind: 'focus' }, ...(show ? [{ text: 'Sacroiliac joint', at: si(1), dx: 110, dy: -44 }, { text: 'Sacrum', at: new V3(0, .87, 0), side: 'l', dx: 120, dy: 66 }] : [])]); names();
  const start = () => { if (fixed[0] && fixed[1] && !show) { show = true; body.setFocus(['sacrum', 'hip_R', 'hip_L']); names(); } };
  return { ...base, targets: () => dots.map(d => body.project(d.position)), button: i => { if (i < 2) auto[i] = true; else { auto[0] = auto[1] = true; wants = true; } },
    pointer(p) { const tol = p.mode === 'hand' ? 58 : 34; const holding = p.mode === 'hand' || p.down, S = dots.map(d => body.project(d.position)); on = !holding ? [] : (p.points ?? [p]).map(q => { let near = -1, bd = tol; S.forEach((s, i) => { const e = Math.hypot(s.x - q.x, s.y - q.y); if (e < bd) { bd = e; near = i; } }); return near; }); if (p.mode === 'hand' && p.gesture === 'palm' && (p.vr || on[0] < 0)) start(); },
    update(dt) {
      time += dt; [0, 1].forEach(i => { if (!fixed[i]) { held[i] = clamp(held[i] + (on.includes(i) || auto[i] ? dt / 1.1 : -dt * 1.5)); if (held[i] >= 1) { fixed[i] = true; ui.tick?.(); goal(i); } } arcs[i].userData.grow(held[i]); dots[i].scale.setScalar(fixed[i] ? .85 : 1 + .2 * Math.sin(time * 4)); });
      if (fixed[0] && fixed[1]) { linked = Math.min(1, linked + dt / .8); join.userData.grow(ease(linked)); if (wants) start(); }
      if (show) { load = Math.min(1, load + dt / 2.2); flows.forEach(f => f.userData.grow(load)); beads.forEach(b => { const t = (time * .22 + b.userData.k / 7) % 1; b.visible = t < load && t > .02; const c = flows[b.userData.i].userData.curve; b.position.copy(c.getPointAt(t)); b.quaternion.setFromUnitVectors(new V3(0, 1, 0), c.getTangentAt(t)); }); joints.forEach(j => { j.material.opacity = load * (.35 + .2 * Math.sin(time * 3)); }); if (load >= 1) goal(2); }
      ui.read(show ? 'Spine → sacrum → sacroiliac joints → legs' : fixed[0] && fixed[1] ? 'Both points joined' : `${fixed.filter(Boolean).length} of 2 points held`, show ? 'Schematic only: direction, not force.' : fixed[0] && fixed[1] ? 'Now show an open palm, or press Show load.' : 'Stay on a dot until the ring closes.');
    } };
}
