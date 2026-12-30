// VR mode (WebXR): a life-size body, bare hands or controllers, and the lesson on floating cards.
// It feeds the same shared pointer as mouse, touch and webcam, so every activity in app.js and demos.js works unchanged.
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { THREE } from './scene.js';
import { Surface } from './surface.js';
import { Card, sign, marker, drop } from './card.js';
import { classify } from './gestures.js';
import { sound } from './sound.js';

const V3 = THREE.Vector3, D2R = Math.PI / 180, SIDES = ['left', 'right'];
const FINGERS = ['index-finger', 'middle-finger', 'ring-finger', 'pinky-finger'], JOINTS = ['wrist', 'thumb-metacarpal', 'thumb-phalanx-proximal', 'thumb-phalanx-distal', 'thumb-tip', ...FINGERS.flatMap(f => ['metacarpal', 'phalanx-proximal', 'phalanx-intermediate', 'phalanx-distal', 'tip'].map(j => `${f}-${j}`))];
const TO21 = [0, 1, 2, 3, 4, 6, 7, 8, 9, 11, 12, 13, 14, 16, 17, 18, 19, 21, 22, 23, 24], TIP = 9, PALM = 10;      // the 25 headset joints in the 21-point order used by gestures.js
const REACH = 0.62, TOUCH_ON = 0.007, TOUCH_OFF = 0.02;      // metres: distance to the body, and fingertip centre to skin
const line = (c, o) => { const l = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new V3(), new V3()]), new THREE.LineBasicMaterial({ color: c, transparent: true, opacity: o, depthTest: false, toneMapped: false })); l.frustumCulled = false; l.renderOrder = 45; return l; };
const setLine = (l, a, b) => { const p = l.geometry.attributes.position; p.setXYZ(0, a.x, a.y, a.z); p.setXYZ(1, b.x, b.y, b.z); p.needsUpdate = true; };

export class VR {
  constructor({ body, panel, P, S, step, go, stages, onchange }) {
    Object.assign(this, { body, panel, P, S, step, go, stages, onchange }); this.on = false; this.supported = false; this.onBody = false; this.touching = false; this.points = []; this.lift = 0;
    this.hands = Object.fromEntries(SIDES.map((s, i) => [s, { side: s, i, seen: false, tip: new V3(), o: new V3(), d: new V3(0, 0, -1), palmAt: new V3(), hist: [], pinch: false, touching: false, grab: null, contact: null, joints: JOINTS.map(() => new V3()) }]));
    const x = navigator.xr; this.quest = /OculusBrowser/.test(navigator.userAgent); if (!x) return;
    const ask = () => x.isSessionSupported('immersive-vr').then(ok => { if (ok !== this.supported) { this.supported = ok; onchange?.(); } }, () => {}); ask(); x.addEventListener?.('devicechange', ask);
  }

  // ---- entering and leaving ------------------------------------------------------------------------------------
  /** Must be called from a click: browsers only open VR after one. */
  async enter() {
    if (this.on || this.opening) return; this.opening = true;
    try {
      const s = await navigator.xr.requestSession('immersive-vr', { requiredFeatures: ['local-floor'], optionalFeatures: ['hand-tracking'] }), r = this.body.renderer; this.session = s; this.build();
      s.addEventListener('end', () => this.leave()); s.addEventListener('selectstart', e => this.select(e, true)); s.addEventListener('selectend', e => this.select(e, false));
      r.xr.enabled = true; r.xr.setReferenceSpaceType('local-floor'); r.xr.setFoveation(1); this.on = true; this.body.vr = this; this.body.setVR(true); document.body.classList.add('vr'); this.body.w = this.body.h = 1000; this.body.inset = { l: 0, r: 0, t: 0, b: 0 };
      await r.xr.setSession(s); r.xr.getReferenceSpace().addEventListener?.('reset', () => { this.placed = 0; });
      this.placed = 0; this.count = 0; this.slow = 12; this.scale = 1; this.body.scene.add(this.rig); this.tools(); this.cards.forEach(c => c.start()); this.toolObs = new MutationObserver(() => this.tools()); for (const q of ['#layers', '#stages']) this.toolObs.observe(document.querySelector(q), { subtree: true, childList: true, attributes: true });
      r.setAnimationLoop((t, f) => { if (f && this.on) this.frame(t, f); }); this.loadHands(); this.onchange?.();
    } catch (e) { if (this.session) { this.session.end().catch(() => {}); } throw e; } finally { this.opening = false; }
  }
  leave() {
    const b = this.body, r = b.renderer; r.setAnimationLoop(null); this.session = null; if (!this.on) return; this.on = false; r.xr.enabled = false; this.cards.forEach(c => c.stop()); this.toolObs?.disconnect(); this.clearSigns(); this.rig.removeFromParent(); b.vr = null; b.setVR(false); document.body.classList.remove('vr');
    Object.assign(this.P, { down: false, pressed: false, released: false, gesture: 'none' }); this.onBody = this.touching = false; for (const h of Object.values(this.hands)) Object.assign(h, { seen: false, pinch: false, touching: false, grab: null, contact: null, cp: null }); setTimeout(() => this.onchange?.(true));             // after Three.js has put the page's canvas back
  }
  prepare() { this.surface ??= new Surface(this.body.proxy); }

  /** The point on the back at a given height and distance from the midline. */
  skinAt(x, y) { const o = new V3(x, y, 1); return new V3(x, y, 1 - this.surface.ray(o, new V3(0, 0, -1))); }

  build() {
    this.prepare(); if (this.rig) return; const rig = this.rig = new THREE.Group(), seat = this.seat = new THREE.Group(); rig.position.z = -0.05; rig.add(seat); this.cam = new THREE.PerspectiveCamera(70, 1, 0.05, 30); seat.add(this.cam); this.head = new V3(0, 1.5, REACH);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(9, 32, 20), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, vertexShader: 'varying float y; void main(){ y=normalize(position).y; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying float y; void main(){ vec3 lo=vec3(.022,.036,.058), mid=vec3(.1,.175,.255), hi=vec3(.03,.05,.08); vec3 c=mix(mid,y>0.?hi:lo,smoothstep(0.,.75,abs(y))); c+=(fract(sin(dot(gl_FragCoord.xy,vec2(12.99,78.23)))*43758.5)-.5)/255.; gl_FragColor=vec4(c,1.); }' })); dome.renderOrder = -10; rig.add(dome);
    const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d'), grad = g.createRadialGradient(256, 256, 20, 256, 256, 256); grad.addColorStop(0, 'rgba(98,134,176,.62)'); grad.addColorStop(.4, 'rgba(52,80,112,.42)'); grad.addColorStop(1, 'rgba(20,34,52,0)'); g.fillStyle = grad; g.fillRect(0, 0, 512, 512); g.strokeStyle = 'rgba(141,187,255,.5)'; g.lineWidth = 2; for (const q of [64, 118]) { g.beginPath(); g.arc(256, 256, q, 0, 7); g.stroke(); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const floor = new THREE.Mesh(new THREE.CircleGeometry(1.7, 48), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, toneMapped: false })); floor.rotation.x = -Math.PI / 2; floor.position.y = -0.083; floor.renderOrder = -9; rig.add(floor);
    const el = this.toolEl = document.createElement('section'); el.id = 'vrtools'; el.setAttribute('aria-hidden', 'true'); document.body.append(el);
    this.main = new Card(this.panel); this.side = new Card(el); this.cards = [this.main, this.side]; rig.add(this.main.group, this.side.group);
    for (const h of Object.values(this.hands)) { h.ray = line(0x8dbbff, .55); h.dot = new THREE.Mesh(new THREE.RingGeometry(.72, 1, 36), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, depthTest: false, toneMapped: false })); h.dot.renderOrder = 46; h.model = new THREE.Group(); seat.add(h.model); h.stick = new THREE.Mesh(new THREE.ConeGeometry(.012, .09, 16).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: 0x6ea8ff })); this.bits = (this.bits ?? new THREE.Group()).add(h.ray, h.dot); h.stick.visible = false; seat.add(h.stick); }
  }
  async loadHands() {
    if (this.handsAsked) return; this.handsAsked = true; const l = new GLTFLoader();
    await Promise.all(Object.values(this.hands).map(async h => { const o = (await l.loadAsync(`assets/models/hand_${h.side}.glb`)).scene; o.traverse(m => { if (m.isMesh) { m.material = new THREE.MeshLambertMaterial({ color: 0x5f95ea, emissive: 0x10264d }); m.frustumCulled = false; m.renderOrder = 47; m.material.transparent = true; } }); h.bones = JOINTS.map(j => o.getObjectByName(j)); h.model.add(o); })).catch(e => console.warn('Hand model not loaded', e));
  }

  /** The small card on the right: layers, position, lesson stages, leaving. Its buttons press the page's own controls. */
  tools() {
    const el = this.toolEl, b = (t, f, more = {}) => Object.assign(document.createElement('button'), { type: 'button', className: 'btn ghost', textContent: t, onclick: f, ...more }), h = t => Object.assign(document.createElement('h3'), { textContent: t }), row = (...k) => { const r = document.createElement('div'); r.className = 'row'; r.append(...k); return r; }, layers = document.querySelector('#layers');
    const kids = [document.querySelector('#top .uni').cloneNode()], powered = document.querySelector('#powered').cloneNode(true); powered.removeAttribute('id'); if (!layers.hidden) kids.push(h('Layer'), row(...[...layers.children].map(x => { const n = b(x.textContent, () => x.click()); if (x.getAttribute('aria-pressed') === 'true') n.className = 'btn'; return n; })));
    kids.push(h('Body'), row(b('Turn left', () => this.body.orbit(-90, 0)), b('Turn right', () => this.body.orbit(90, 0))), row(b('Lower', () => this.raise(.06)), b('Raise', () => this.raise(-.06))), row(b('Bring to me', () => { this.placed = 0; this.lift = 0; this.body.go(this.body.viewName); })));
    const st = [...document.querySelectorAll('#stages button')].filter(x => !['Start', 'Hand set-up'].includes(x.textContent)); kids.push(h('Lesson'), ...st.map(x => { const n = b(x.textContent, () => x.click(), { disabled: x.disabled }); if (x.getAttribute('aria-current')) n.className = 'btn'; return n; })); kids.push(h('Finish'), b('Leave VR', () => this.session?.end()), powered); el.replaceChildren(...kids);
  }
  raise(v) { this.lift = Math.max(-.5, Math.min(.5, this.lift + v)); this.seat.position.y = this.seatY + this.lift; this.layout(); }

  // ---- one frame -----------------------------------------------------------------------------------------------
  frame(t, f) {
    const ref = this.body.renderer.xr.getReferenceSpace(), pose = f.getViewerPose(ref); if (!pose) return; const dt = Math.min(.1, (t - (this.last ?? t)) / 1000); this.last = t; this.count++;
    const q = pose.transform.position, o = pose.transform.orientation; if (!this.placed && this.count > 4) this.recentre(q, o); this.rig.updateMatrixWorld(true); this.head.set(q.x, q.y, q.z).applyMatrix4(this.seat.matrixWorld);
    this.slow += (dt * 1000 - this.slow) * .03; if (this.count > 200 && this.slow > 18 && this.scale > .6) { this.scale = Math.max(.6, this.scale * .85); this.count = 60; } if (this.scale < 1) for (const v of pose.views) v.requestViewportScale?.(this.scale);
    this.aim(); this.read(f, ref, t); this.steer(t); this.step(t);
  }
  /** Bring the body to the student: straight ahead, within reach, and at a workable height when seated. */
  recentre(p, o) {
    const q = new THREE.Quaternion(o.x, o.y, o.z, o.w), v = new V3(0, 0, -1).applyQuaternion(q), yaw = Math.atan2(-v.x, -v.z), s = this.seat; s.rotation.y = -yaw; const off = new V3(p.x, 0, p.z).applyAxisAngle(new V3(0, 1, 0), -yaw);
    this.eye = p.y; const y = p.y - .08; this.seatY = (y < 1.42 ? 1.42 : (y + 1.42) / 2) - p.y; s.position.set(-off.x, this.seatY + this.lift, REACH - off.z); this.placed = 1; this.layout();
  }
  layout() {
    const y = this.eye + this.seat.position.y, eye = new V3(0, y, REACH), put = (c, deg, dist, dy) => { const a = deg * D2R; c.group.position.set(Math.sin(a) * dist, y + dy, REACH - Math.cos(a) * dist); const w = eye.clone(); w.applyMatrix4(this.rig.matrixWorld); c.group.lookAt(w); };
    this.rig.updateMatrixWorld(true); put(this.main, -46, .58, -.17); put(this.side, 43, .56, -.24);
  }
  /** Point the lesson's own camera from the student's eyes, so its screen positions match what they see. */
  aim() { const b = this.body, v = b.view, c = b.cam, d = Math.max(.25, this.head.distanceTo(v.t)); c.position.copy(this.head); c.lookAt(v.t); c.aspect = 1; c.near = .02; c.fov = 2 * Math.atan(v.h / 2 / d) / D2R; c.clearViewOffset(); c.updateProjectionMatrix(); c.updateMatrixWorld(); }

  select(e, on) { const h = this.hands[e.inputSource.handedness]; if (h) { h.pinch = on; if (on) h.pinched = true; } }

  read(f, ref, now) {
    const M = this.seat.matrixWorld, seen = new Set(); this.anyHand = false;
    for (const s of f.session.inputSources) {
      const h = this.hands[s.handedness]; if (!h) continue; const ray = f.getPose(s.targetRaySpace, ref); if (ray) { const p = ray.transform.position, o = ray.transform.orientation; h.o.set(p.x, p.y, p.z).applyMatrix4(M); h.d.set(0, 0, -1).applyQuaternion(new THREE.Quaternion(o.x, o.y, o.z, o.w)).transformDirection(M); }
      if (s.hand) {
        const js = JOINTS.map(j => f.getJointPose?.(s.hand.get(j), ref)); if (js.some(j => !j)) continue; js.forEach((j, i) => { const p = j.transform.position, o = j.transform.orientation; h.joints[i].set(p.x, p.y, p.z); const b = h.bones?.[i]; if (b) { b.position.set(p.x, p.y, p.z); b.quaternion.set(o.x, o.y, o.z, o.w); } });
        const g = classify(TO21.map(i => h.joints[i]), h.gesture); h.gesture = g.gesture; h.tip.copy(h.joints[TIP]).applyMatrix4(M); h.palmAt.copy(h.joints[PALM]).applyMatrix4(M); h.hand = true; this.anyHand = true;
      } else { if (!ray) continue; const held = s.gamepad?.buttons[1]?.pressed; h.gesture = held ? 'palm' : h.pinch ? 'pinch' : 'point'; h.tip.copy(h.o).addScaledVector(h.d, .03); h.palmAt.copy(h.o); h.hand = false; const p = ray.transform.position, o = ray.transform.orientation; h.stick.position.set(p.x, p.y, p.z); h.stick.quaternion.set(o.x, o.y, o.z, o.w); }
      h.palm = h.gesture === 'palm' && !h.pinch; seen.add(h.side);
    }
    for (const h of Object.values(this.hands)) { h.seen = seen.has(h.side); h.model.visible = h.seen && h.hand; h.stick.visible = h.seen && !h.hand; if (!h.seen) { h.pinch = h.pinched = h.touching = false; h.grab = h.contact = h.cp = h.over = null; h.hist.length = 0; h.dot.visible = h.ray.visible = false; this.cards.forEach(c => c.highlight(h.i, null)); } else { this.onCards(h, now); this.onSkin(h, now); } h.pinched = false; }
  }

  // ---- cards ---------------------------------------------------------------------------------------------------
  onCards(h, now) {
    let hit = null; const old = h.poke; h.poke = null;
    for (const c of this.cards) { const p = c.group.worldToLocal(h.tip.clone()), q = c.toPage(p); if (Math.abs(p.z) < .11 && c.inside(q, 25)) { hit = { c, q, z: p.z, near: true }; break; } }
    if (!hit && !h.touching && h.grab == null) for (const c of this.cards) { const o = c.group.worldToLocal(h.o.clone()), d = h.d.clone().transformDirection(c.group.matrixWorld.clone().invert()); if (o.z > 0 && d.z < 0) { const k = -o.z / d.z, q = c.toPage(o.addScaledVector(d, k)); if (c.inside(q)) { hit = { c, q, k }; break; } } }
    if (hit?.near) h.poke = { c: hit.c, in: hit.z < (old?.in ? .014 : .004) && (old?.c === hit.c) && (old.in || old.z > .004), z: hit.z };
    h.over = hit; if (hit) h.hist.push({ t: now, q: hit.q, c: hit.c });
    const press = h.poke ? h.poke.in : h.pinch && (h.cp || (h.pinched && hit));
    if (press && !h.cp && hit) { const aim = hit.near ? hit.q : [...h.hist].reverse().find(k => k.q && k.c === hit.c && now - k.t > 80)?.q ?? hit.q, ctl = hit.c.control(aim); h.cp = { c: hit.c, ctl, q: hit.q, far: 0, scroll: hit.c.scroller(aim), near: hit.near }; if (ctl) sound.play('tap'); }
    else if (h.cp && hit?.c === h.cp.c && press) {
      const k = h.cp, dy = hit.q.y - k.q.y; k.far += Math.hypot(hit.q.x - k.q.x, dy); k.q = hit.q;
      if (k.ctl?.type === 'range') { const r = k.c.visible(k.ctl); if (r) { k.ctl.value = Math.min(1, Math.max(0, (hit.q.x - r.x - 10) / (r.w - 20))) * 100; k.ctl.dispatchEvent(new Event('input', { bubbles: true })); k.c.dirty = true; } } else if (k.scroll && k.far > (k.near ? 26 : 20)) { k.scroll.scrollTop -= dy; k.c.dirty = true; }
    } else if (h.cp && !press) { const k = h.cp; h.cp = null; if (k.ctl?.isConnected && k.ctl.type !== 'range' && !k.ctl.disabled && (k.far <= (k.near ? 26 : 20) || !k.scroll)) { k.ctl.click(); k.c.dirty = true; } }
    for (const c of this.cards) c.highlight(h.i, h.cp?.c === c ? h.cp.ctl : hit?.c === c ? c.control(hit.q) : null);
  }

  // ---- body ----------------------------------------------------------------------------------------------------
  onSkin(h, now) {
    if (h.over || h.cp) { h.contact = null; h.grab = null; h.touching = false; h.near = null; return; }
    const n = this.surface.near(h.tip, .12); h.near = n; const was = h.touching; h.touching = !!n && h.gesture !== 'fist' && n.d < (was ? TOUCH_OFF : TOUCH_ON); let at = null, k = 0;
    if (n) at = new V3(n.x, n.y, n.z); else { k = h.grab ?? this.surface.ray(h.o, h.d); if (k < Infinity) at = h.o.clone().addScaledVector(h.d, k); }
    if (h.pinched && at && !h.touching) { h.grab = k; const old = n ? null : [...h.hist].reverse().find(q => q.at && now - q.t > 80); h.off = old ? old.at.clone().sub(at) : new V3(); if (h.off.length() > .05) h.off.set(0, 0, 0); } if (!h.pinch) h.grab = null; if (at && h.grab != null) at.add(h.off);
    h.contact = at; h.hist.push({ t: now, at }); while (h.hist.length > 24) h.hist.shift();
  }

  /** Turn both hands into the one pointer the lesson understands. */
  steer(now) {
    const { P, S, body } = this, H = Object.values(this.hands).filter(h => h.seen), busy = h => h.touching || h.grab != null, score = h => (busy(h) ? 8 : 0) + (h === this.active ? (busy(h) ? 8 : 1) : 0) + (h.near ? 3 : 0);
    const a = this.active = H.filter(h => h.contact).sort((x, y) => score(y) - score(x))[0] ?? null, down = !!a && busy(a), palm = !down && S.demo && H.find(h => h.palm && !h.over); this.palm = H.some(h => h.palm && !h.over); this.touching = !!a?.touching; this.onBody = !!a || !!palm;
    P.mode = 'hand'; P.seen = true; const at = palm ? palm.palmAt : a?.contact; if (at) { const s = body.project(at); P.x = P.tx = s.x; P.y = P.ty = s.y; }
    if (down && !P.down) { P.pressed = true; this.touched = this.touching; this.pick = a.contact.clone(); } else if (!down && P.down) P.released = true; else if (down && !S.demo) this.pick = this.touching ? a.contact.clone() : this.pick; P.down = down; P.gesture = palm ? 'palm' : a?.pinch ? 'pinch' : a ? 'point' : 'none';
    this.points = H.filter(h => h.contact && (busy(h) || h.near || !h.palm)).map(h => body.project(h.contact));
  }

  // ---- drawing -------------------------------------------------------------------------------------------------
  clearSigns() { for (const k of ['tags', 'marks']) { this[k]?.forEach(x => { drop(x.m); if (x.l) drop(x.l); }); this[k] = null; } if (this.tip) drop(this.tip); this.tip = this.tipOf = this.tagsOf = this.marksOf = null; }
  signs(now) {
    const { body, S } = this, sc = body.scene, right = new V3().setFromMatrixColumn(body.cam.matrixWorld, 0), up = new V3().setFromMatrixColumn(body.cam.matrixWorld, 1), face = m => m.quaternion.copy(body.cam.quaternion), K = .00085;
    if (this.tagsOf !== body.labels) { this.tags?.forEach(x => { drop(x.m); drop(x.l); }); this.tagsOf = body.labels; this.tags = body.labels.map(l => { const m = sign(l.text, { kind: l.kind }), n = line(l.kind === 'focus' ? 0xffb238 : 0xeef2f7, .8); n.renderOrder = 29; sc.add(m, n); return { d: l, m, l: n }; }); }
    for (const { d, m, l } of this.tags) { const p = typeof d.at === 'function' ? d.at() : d.at, s = d.side === 'l' ? -1 : 1, e = p.clone().addScaledVector(right, s * (d.dx ?? 64) * K).addScaledVector(up, -(d.dy ?? -26) * K); m.position.copy(e).addScaledVector(right, s * m.userData.w / 2); face(m); setLine(l, p, e); }
    if (this.marksOf !== S.spots) { this.marks?.forEach(x => drop(x.m)); this.marksOf = S.spots; this.marks = S.spots.map(s => { const m = marker(s.text, s.cls); sc.add(m); return { s, m }; }); }
    for (const { s, m } of this.marks) { m.position.copy(s.at); face(m); const hot = s.el.classList.contains('hot'); m.scale.setScalar(hot ? 1.35 : s.cls === 'next' && !body.reduced ? 1.06 + .1 * Math.sin(now / 260) : 1); m.material.color.set(hot ? 0xffd28a : 0xffffff); }
    const t = S.tipFor; if (this.tipOf !== t) { if (this.tip) drop(this.tip); this.tip = null; this.tipOf = t; if (t) { this.tip = sign(t.tip[0], { sub: t.tip[1], extra: 'Touch or pinch to open' }); this.tip.renderOrder = 43; sc.add(this.tip); } } if (this.tip) { this.tip.position.copy(t.at).addScaledVector(right, .045 + this.tip.userData.w / 2).addScaledVector(up, .055); face(this.tip); }
  }
  draw(now) {
    const { body } = this, r = body.renderer; this.rig.rotation.y = body.view.az * D2R; body.scene.add(this.bits); this.signs(now); this.cards.forEach(c => c.tick(now));
    for (const h of Object.values(this.hands)) {
      if (!h.seen) continue; const over = h.over, poke = h.poke, end = h.contact ?? (over && !over.near ? h.o.clone().addScaledVector(h.d, over.k) : null), far = end && !h.near && !poke;
      h.ray.visible = !!far && !(h.palm && this.S.demo); if (h.ray.visible) setLine(h.ray, h.o.clone().addScaledVector(h.d, .04), end);
      h.dot.visible = !!end && !(h.palm && this.S.demo && !h.near); if (h.dot.visible) { h.dot.position.copy(end); h.dot.quaternion.copy(body.cam.quaternion); const on = h.touching || h.grab != null || !!h.cp; h.dot.scale.setScalar(on ? .006 : h.near ? .008 + Math.max(0, h.near.d) * .22 : .008); h.dot.material.color.set(on ? 0xffb238 : 0xffffff); }
    }
    r.render(body.scene, this.cam);
  }
}
