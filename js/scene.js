// 3D body: loading, layers, highlighting, camera, labels and the small joint rig used by the demonstrations.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

const V3 = THREE.Vector3, D2R = Math.PI / 180;
export const COLORS = { bone: 0xdccfb4, muscle: 0x9c3f38, focus: 0xffb238, you: 0x6ea8ff, skin: 0xb98263, cloth: 0x2b3a4d };
export const VIEWS = {
  home: { t: [0, 1.135, -0.05], h: 1.16, w: 0.62, az: 0, el: 3 },
  close: { t: [0, 1.13, -0.05], h: 1.06, w: 0.5, az: 0, el: 3 },
  spine: { t: [0, 1.16, -0.05], h: 0.98, w: 0.45, az: 28, el: 4 },
  c7: { t: [0, 1.385, -0.03], h: 0.42, w: 0.34, az: 18, el: 10 }, c7demo: { t: [0, 1.43, -0.08], h: 0.52, w: 0.44, az: 62, el: 6 },
  scap: { t: [0.07, 1.23, -0.04], h: 0.46, w: 0.36, az: 6, el: 4 }, scapdemo: { t: [0.15, 1.42, -0.04], h: 1.16, w: 0.78, az: 0, el: 3 },
  l4: { t: [0, 0.965, -0.05], h: 0.36, w: 0.36, az: 0, el: 4 }, l4demo: { t: [0, 0.955, -0.05], h: 0.32, w: 0.34, az: 0, el: 4 },
  psis: { t: [0.01, 0.9, -0.05], h: 0.36, w: 0.34, az: 8, el: 6 }, psisdemo: { t: [0, 0.9, -0.05], h: 0.42, w: 0.36, az: 0, el: 6 },
};
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

export class Body {
  constructor(canvas, labelRoot) {
    this.labelRoot = labelRoot;
    const r = this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
    r.outputColorSpace = THREE.SRGBColorSpace; r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.12;
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.shadowMap.autoUpdate = false;
    this.dpr = Math.min(devicePixelRatio || 1, 2); r.setPixelRatio(this.dpr);
    this.scene = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(24, 1, 0.1, 20);
    this.world = new THREE.Group(); this.scene.add(this.world); this.extras = new THREE.Group(); this.world.add(this.extras);
    this.lights(); this.grid();
    this.view = { ...VIEWS.home, t: new V3(...VIEWS.home.t) }; this.goal = { ...this.view, t: this.view.t.clone() };
    this.inset = { l: 0, r: 0, t: 0, b: 0 }; this.layer = 'skin'; this.ghost = { value: 0 }; this.lift = { value: 0 }; this.ghostGoal = 0; this.parts = {}; this.focus = []; this.labels = []; this.zoom = 1;
    this.ray = new THREE.Raycaster(); this.reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  }
  lights() {
    const s = this.scene; s.add(new THREE.HemisphereLight(0xcfe0ff, 0x2a1d18, 0.75));
    const key = this.key = new THREE.DirectionalLight(0xfff0de, 2.9); key.position.set(-1.7, 2.9, 1.9); key.target.position.set(0, 1.05, 0); key.castShadow = true;
    key.shadow.mapSize.set(2048, 2048); Object.assign(key.shadow.camera, { left: -0.75, right: 0.75, top: 1, bottom: -1, near: 0.5, far: 6 }); key.shadow.bias = -0.0004; key.shadow.normalBias = 0.006; key.shadow.radius = 5; s.add(key, key.target);
    const fill = new THREE.DirectionalLight(0x9db9e8, 0.55); fill.position.set(2.4, 1.2, 2); s.add(fill);
    const rimA = new THREE.DirectionalLight(0x8fb7ff, 2.2); rimA.position.set(2.2, 1.9, -1.8); s.add(rimA);
    const rimB = new THREE.DirectionalLight(0x6f94d8, 1.3); rimB.position.set(-2.4, 1.1, -1.6); s.add(rimB); this.extraLights = [rimA, rimB];
  }

  /** Posture grid: lines every 10 cm and a central plumb line, fading out towards the edges. */
  grid() {
    const pos = [], col = [], line = (a, b, s) => { const N = 24; for (let i = 0; i < N; i++) for (const k of [i, i + 1]) { const x = a[0] + (b[0] - a[0]) * k / N, y = a[1] + (b[1] - a[1]) * k / N, f = Math.max(0, 1 - Math.hypot(x / 0.95, (y - 1.12) / 0.82)) * s; pos.push(x, y, -0.36); col.push(.55, .72, .95, f); } };
    for (let i = -10; i <= 10; i++) line([i / 10, .2], [i / 10, 2.1], i ? .3 : .95); for (let i = 2; i <= 21; i++) line([-1, i / 10], [1, i / 10], .3);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 4)); this.world.add(this.gridLines = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false })));
  }

  async load(base, onProgress) {
    const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder); const done = { skin: 0, skeleton: 0, muscles: 0 };
    const get = n => loader.loadAsync(`${base}${n}.glb`, e => { if (e.total) { done[n] = Math.min(1, e.loaded / e.total); onProgress?.((done.skin + done.skeleton + done.muscles) / 3); } }).then(g => { done[n] = 1; onProgress?.((done.skin + done.skeleton + done.muscles) / 3); return g.scene; });
    const [lm, skin, bones, muscles] = await Promise.all([fetch(base + 'landmarks.json').then(r => { if (!r.ok) throw new Error('landmarks.json ' + r.status); return r.json(); }), get('skin'), get('skeleton'), get('muscles')]);
    this.lm = lm;
    const grab = (root, type) => { const list = []; root.updateMatrixWorld(true); root.traverse(o => o.isMesh && list.push(o)); for (const m of list) { m.name = m.name || m.parent.name; m.material = new THREE.MeshStandardMaterial({ color: COLORS[type], roughness: type === 'bone' ? 0.62 : 0.5 }); if (m.name.startsWith('disc_')) m.material.color.set(0x8fa3ae); if (m.name === 'sternum') m.material.color.set(0xcfc6b2); m.userData = { type, base: m.material.color.clone() }; this.world.attach(m); this.parts[m.name] = m; m.castShadow = m.receiveShadow = false; } };
    grab(bones, 'bone'); grab(muscles, 'muscle');
    this.rig(); this.buildSkin(skin); this.lids(); this.setLayer('skin', true); this.renderer.shadowMap.needsUpdate = true;
  }

  // ---- joints -------------------------------------------------------------------------------------------------
  rig() {
    const J = this.joints = {}, add = (n, parent, p) => { const b = new THREE.Bone(); b.name = n; this.world.add(b); b.position.set(...p); b.updateMatrixWorld(true); parent.attach(b); J[n] = b; b.userData.rest = b.quaternion.clone(); return b; };
    const L = this.lm; J.root = new THREE.Bone(); this.world.add(J.root);
    let up = J.root; const order = ['C7', 'C6', 'C5', 'C4', 'C3', 'C2', 'C1'];
    order.forEach(k => { up = add(k, up, [0, L.centre[k].y[0] - 0.003, L.centre[k].z]); up.attach(this.parts[k]); });
    const head = add('head', up, [0, 1.479, -0.066]); head.attach(this.parts.skull);
    for (const k of ['C2', 'C3', 'C4', 'C5', 'C6']) J[{ C2: 'C3', C3: 'C4', C4: 'C5', C5: 'C6', C6: 'C7' }[k]].attach(this.parts['disc_' + k]);
    const clav = add('clavicle', J.root, [0.022, 1.318, -0.142]); clav.attach(this.parts.clavicle_R);
    const scap = add('scapula', clav, [0.137, 1.345, -0.058]); scap.attach(this.parts.scapula_R);
    const h = L.humeral_head_R.bone; const hum = add('humerus', scap, [h[0] + 0.003, h[1] - 0.022, h[2]]); hum.attach(this.parts.humerus_R); hum.attach(this.parts.forearm_R);
    for (const b of Object.values(J)) b.userData.rest = b.quaternion.clone();
  }
  turn(name, axis, deg) { const b = this.joints[name]; b.quaternion.copy(b.userData.rest).premultiply(new THREE.Quaternion().setFromAxisAngle(new V3(...axis), deg * D2R)); this.moved = true; }
  /** deg > 0 bends the neck forward, deg < 0 tips it back. Shared across the segments. */
  neck(deg) { const share = { C7: .07, C6: .12, C5: .15, C4: .15, C3: .12, C2: .10, C1: .04, head: .25 }; for (const k in share) this.turn(k, [1, 0, 0], -deg * share[k]); }
  /** Arm elevation in degrees; about one third comes from the scapula and clavicle. */
  arm(deg) { const st = Math.max(0, deg - 20) / 3.05, gh = deg - st; this.turn('clavicle', [0, 0, 1], st * 0.42); this.turn('scapula', [0, 0, 1], st * 0.58); this.turn('humerus', [0, 0, 1], gh); this.scapDeg = st; this.lift.value = smooth(15, 70, deg); }
  rest() { this.neck(0); this.arm(0); }
  /** Current world position of a point given in the resting pose, carried by joint `name`. */
  carried(name, p) { const b = this.joints[name]; b.updateWorldMatrix(true, false); if (!b.userData.inv) { const q = b.quaternion.clone(); const all = Object.values(this.joints), qs = all.map(j => j.quaternion.clone()); all.forEach(j => j.userData.rest && j.quaternion.copy(j.userData.rest)); b.updateWorldMatrix(true, false); all.forEach(j => j.userData.inv ??= (j.updateWorldMatrix(true, false), j.matrixWorld.clone().invert())); all.forEach((j, i) => j.quaternion.copy(qs[i])); b.quaternion.copy(q); b.updateWorldMatrix(true, false); } return new V3(...p).applyMatrix4(b.userData.inv).applyMatrix4(b.matrixWorld); }

  buildSkin(root) {
    root.updateMatrixWorld(true); const J = this.joints, list = [J.root, J.C7, J.C6, J.C5, J.C4, J.C3, J.C2, J.C1, J.head, J.clavicle, J.scapula, J.humerus];
    const levels = ['C7', 'C6', 'C5', 'C4', 'C3', 'C2', 'C1', 'head'].map(k => J[k].getWorldPosition(new V3()).y), gh = J.humerus.getWorldPosition(new V3());
    const meshes = []; root.traverse(o => o.isMesh && meshes.push(o));
    for (const m of meshes) {
      const isSkin = (m.name || m.parent.name) === 'skin'; m.updateMatrixWorld(true);
      const mat = this.skinMaterial(isSkin); let out = m;
      if (isSkin) {
        const g = m.geometry, P = g.attributes.position, n = P.count, si = new Uint16Array(n * 4), sw = new Float32Array(n * 4), v = new V3();
        const limb = this.armVertices(m);
        for (let i = 0; i < n; i++) {
          v.fromBufferAttribute(P, i).applyMatrix4(m.matrixWorld);
          let idx = [0, 0, 0, 0], w = [1, 0, 0, 0]; const ax = v.x;
          const s = v.y + Math.max(0, -v.z - 0.1) * 0.6;                       // the jaw hangs below the skull joint, so push it up the chain
          if (Math.abs(ax) < 0.13 && s > levels[0] - 0.012) {
            const side = 1 - smooth(0.06, 0.12, Math.abs(ax)) * (1 - smooth(1.42, 1.46, v.y)); let k = 0; while (k < 7 && s > levels[k + 1]) k++;
            const lo = levels[k] - (k ? 0 : 0.012), hi = k < 7 ? levels[k + 1] : lo + 0.02, f = k < 7 ? smooth(lo, hi, s) : 1;
            idx = [k, k + 1, 0, 0]; w = [(1 - f) * side, f * side, 1 - side, 0];
          } else if (ax > 0.06 && v.y > 0.5) {
            const out = (ax - gh.x) + (gh.y - v.y) * 0.18; const arm = limb[i] ? smooth(-0.03, 0.02, out) : smooth(-0.012, 0.05, out) * smooth(limb.top - 0.01, limb.top + 0.07, v.y), sc = (1 - arm) * smooth(0.05, 0.15, ax) * smooth(1.13, 1.27, v.y);
            idx = [11, 10, 0, 0]; w = [arm, sc, 1 - arm - sc, 0];
          }
          si.set(idx, i * 4); sw.set(w, i * 4);
        }
        g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4));
        out = new THREE.SkinnedMesh(g, mat); out.applyMatrix4(m.matrixWorld); this.world.add(out); out.updateMatrixWorld(true); out.bind(new THREE.Skeleton(list), out.matrixWorld); out.frustumCulled = false;
        this.proxy = new THREE.Mesh(g, new THREE.MeshBasicMaterial()); this.proxy.applyMatrix4(m.matrixWorld); this.proxy.updateMatrixWorld(true);
      } else { this.world.attach(m); m.material = mat; }
      out.castShadow = out.receiveShadow = true; out.renderOrder = isSkin ? 5 : 6; this[isSkin ? 'skin' : 'shorts'] = out;
    }
  }
  /** The scan has open eye sockets. Closed lids fill them, because in VR a student can walk round to the face. */
  lids() {
    const g = this.eyelids = new THREE.Group(), mat = new THREE.MeshLambertMaterial({ color: 0xa8745a }); for (const x of [-0.034, 0.034]) { const m = new THREE.Mesh(new THREE.SphereGeometry(0.0165, 20, 14), mat); m.position.set(x, 1.5185, -0.147); m.scale.set(1.2, 1, 1); g.add(m); }
    this.world.add(g); g.updateMatrixWorld(true); this.joints.head.attach(g);
  }
  /** Marks the right arm below the armpit by walking the mesh from the hand, so trunk and thigh never move with it. */
  armVertices(m) {
    const P = m.geometry.attributes.position, I = m.geometry.index.array, n = P.count, y = new Float32Array(n), v = new V3(), seen = new Uint8Array(n); let seed = 0, far = -1;
    for (let i = 0; i < n; i++) { v.fromBufferAttribute(P, i).applyMatrix4(m.matrixWorld); y[i] = v.y; if (v.x > far && v.y > 0.6) { far = v.x; seed = i; } }
    let top = 1.26; const walk = () => { seen.fill(0); seen[seed] = 1; for (let grew = true; grew;) { grew = false; const spread = i => { const a = I[i], b = I[i + 1], c = I[i + 2]; if (y[a] > top || y[b] > top || y[c] > top) return; if ((seen[a] || seen[b] || seen[c]) && !(seen[a] && seen[b] && seen[c])) { seen[a] = seen[b] = seen[c] = 1; grew = true; } }; for (let i = 0; i < I.length; i += 3) spread(i); for (let i = I.length - 3; i >= 0; i -= 3) spread(i); } };
    const leaked = () => { for (let i = 0; i < n; i++) if (seen[i] && Math.abs(v.fromBufferAttribute(P, i).applyMatrix4(m.matrixWorld).x) < 0.1) return true; return false; };
    do { top -= 0.015; walk(); } while (leaked() && top > 1);                // stop just below the armpit, where arm and trunk join
    seen.top = top; return seen;
  }
  skinMaterial(isSkin, lite) {
    const mat = lite ? new THREE.MeshStandardMaterial({ color: isSkin ? COLORS.skin : COLORS.cloth, roughness: isSkin ? 0.56 : 0.92, vertexColors: isSkin, side: isSkin ? THREE.FrontSide : THREE.DoubleSide }) : isSkin ? new THREE.MeshPhysicalMaterial({ color: COLORS.skin, roughness: 0.56, sheen: 0.35, sheenRoughness: 0.5, sheenColor: 0xff9a78, vertexColors: true }) : new THREE.MeshStandardMaterial({ color: COLORS.cloth, roughness: 0.92, side: THREE.DoubleSide });
    mat.transparent = true; mat.customProgramCacheKey = () => `${isSkin}${!!lite}`;
    mat.onBeforeCompile = s => {
      s.uniforms.uGhost = this.ghost; s.uniforms.uLift = this.lift;
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vRest;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvRest=(modelMatrix*vec4(position,1.)).xyz;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
        uniform float uGhost, uLift; varying vec3 vRest;
        ${lite ? 'float h3(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}' : 'float h3(vec3 p){return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5453);}'}
        float n3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}`)
        .replace('#include <color_fragment>', isSkin ? `if(abs(vRest.x)<.195&&vRest.y<.8685&&vRest.y>.5225)discard; float relief=vColor.r*2.-1.; diffuseColor.rgb*=mix(vec3(1.),vec3(.66,.5,.45),smoothstep(.05,1.,relief))*(1.+.12*smoothstep(0.,-.9,relief));
        float mott=${lite ? 'n3(vRest*26.)*.6+n3(vRest*120.)*.4' : 'n3(vRest*26.)*.5+n3(vRest*90.)*.3+n3(vRest*420.)*.2'}; diffuseColor.rgb*=mix(vec3(.88,.84,.82),vec3(1.09,1.06,1.05),mott);
        float hair=smoothstep(1.50,1.535,vRest.y+vRest.z*.42+n3(vRest*vec3(160.,60.,160.))*.012); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.028,.022,.02)*${lite ? '.75' : '(.7+.9*n3(vRest*vec3(700.,250.,700.)))'},hair*${lite ? '.94' : '.86'});` : `#include <color_fragment>
        diffuseColor.rgb*=.85+.3*n3(vRest*vec3(500.,900.,500.)); float hem=smoothstep(.017,.012,min(abs(vRest.y-.8704),abs(vRest.y-.52))); diffuseColor.rgb*=1.+hem*.5;`)
        .replace('#include <opaque_fragment>', `float fr=pow(1.-abs(dot(normalize(normal),normalize(vViewPosition))),1.7);
        ${isSkin ? '' : 'if(!gl_FrontFacing) outgoingLight=diffuseColor.rgb*.9;'}                       // inside of the waistband, seen from above
        vec3 ghostCol=vec3(.42,.6,.88); outgoingLight=mix(outgoingLight,ghostCol*(.12+fr*.9),smoothstep(0.,.8,uGhost)); diffuseColor.a=mix(1.,${isSkin ? '(.035+fr*.5)*(1.-uLift*(1.-smoothstep(.1,.21,distance(vRest.xy,vec2(.15,1.27)))))' : '(.02+fr*.34)*smoothstep(.055,.1,abs(vRest.x))'},uGhost);
        #include <opaque_fragment>`);
    };
    return mat;
  }

  /** Headsets draw every frame twice on a mobile chip, so VR uses simpler shading. The shape and colours stay the same. */
  setVR(on) {
    const swap = (m, make) => { const u = m.userData; u.full ??= m.material; u.lite ??= make(); m.material = on ? u.lite : u.full; }; for (const m of Object.values(this.parts)) swap(m, () => new THREE.MeshLambertMaterial({ color: m.material.color }));
    swap(this.skin, () => this.skinMaterial(true, true)); swap(this.shorts, () => this.skinMaterial(false, true)); this.gridLines.visible = !on; this.extraLights.forEach(l => { l.visible = !on; }); if (!on) { this.cam.fov = 24; this.cam.near = .1; this.cam.updateProjectionMatrix(); } this.wasHidden = false; this.paint();
  }

  // ---- appearance ---------------------------------------------------------------------------------------------
  setLayer(l, now) { this.layer = l; this.ghostGoal = l === 'skin' ? 0 : 1; if (now) this.ghost.value = this.ghostGoal; this.paint(); }
  /** Emphasise parts by mesh name. Muscles that are not on the current layer appear only when emphasised. */
  setFocus(names = []) { this.focus = names; if (names.length && this.layer === 'skin') this.ghostGoal = 1; else this.ghostGoal = this.layer === 'skin' ? 0 : 1; this.paint(); }
  tint(map) { this.tints = map; this.paint(); }
  paint() {
    const f = new Set(this.focus), any = f.size > 0;
    for (const [n, m] of Object.entries(this.parts)) {
      const { type, base } = m.userData, on = f.has(n), t = this.tints?.[n]; m.visible = type === 'bone' ? true : on || this.layer === 'muscle';
      if (type === 'muscle' && any && !on && this.focus.some(x => this.parts[x]?.userData.type === 'bone')) m.visible = false;
      m.material.color.copy(t !== undefined ? new THREE.Color(t) : on ? new THREE.Color(COLORS.focus) : base); if (any && !on && t === undefined) m.material.color.multiplyScalar(0.62);
      m.material.emissive.set(on ? 0x6b3a00 : 0); m.material.emissiveIntensity = on ? 0.55 : 0;
    }
  }

  // ---- camera -------------------------------------------------------------------------------------------------
  go(name, now) { const v = VIEWS[name] ?? VIEWS.home; this.viewName = name; this.zoom = 1; this.goal = { ...v, t: new V3(...v.t) }; if (now || this.reduced) this.view = { ...this.goal, t: this.goal.t.clone() }; }
  orbit(dx, dy) { this.goal.az = Math.max(-80, Math.min(80, this.goal.az - dx)); this.goal.el = Math.max(-18, Math.min(35, this.goal.el + dy)); }
  zoomBy(f) { this.zoom = Math.max(0.35, Math.min(1.5, this.zoom * f)); }
  resize(w, h) { this.w = w; this.h = h; this.renderer.setSize(w, h, false); this.cam.aspect = w / h; }
  place() {
    const v = this.view, iw = Math.max(80, this.w - this.inset.l - this.inset.r), ih = Math.max(80, this.h - this.inset.t - this.inset.b), tan = Math.tan(this.cam.fov * D2R / 2);
    const need = Math.max(v.h / ih, v.w / iw) * this.h * (v.z ?? 1), dist = need / 2 / tan, a = v.az * D2R, e = v.el * D2R;
    this.cam.position.set(v.t.x + dist * Math.sin(a) * Math.cos(e), v.t.y + dist * Math.sin(e), v.t.z + dist * Math.cos(a) * Math.cos(e)); this.cam.lookAt(v.t);
    this.cam.setViewOffset(this.w, this.h, (this.inset.r - this.inset.l) / 2, (this.inset.b - this.inset.t) / 2, this.w, this.h); this.cam.updateMatrixWorld();
  }
  project(p) { const q = (p.isVector3 ? p.clone() : new V3(...p)).project(this.cam); return { x: (q.x + 1) / 2 * this.w, y: (1 - q.y) / 2 * this.h }; }
  /** Point on the skin under a screen position, or null. */
  hit(x, y) { if (this.vr) return this.vr.pick?.clone() ?? null; this.ray.setFromCamera(new THREE.Vector2(x / this.w * 2 - 1, 1 - y / this.h * 2), this.cam); return this.ray.intersectObject(this.proxy, false)[0]?.point ?? null; }

  // ---- labels -------------------------------------------------------------------------------------------------
  setLabels(list) {
    this.labelRoot.replaceChildren(); const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); this.labelRoot.append(svg);
    this.labels = list.map(l => { const el = document.createElement('div'); el.className = `tag ${l.kind ?? ''}`; el.textContent = l.text; const line = document.createElementNS(svg.namespaceURI, 'line'); line.setAttribute('class', l.kind ?? ''); svg.append(line); this.labelRoot.append(el); return { ...l, el, line }; });
  }
  placeLabels() {
    for (const l of this.labels) {
      const p = this.project(typeof l.at === 'function' ? l.at() : l.at), side = l.side === 'l' ? -1 : 1, dx = (l.dx ?? 64) * (this.w < 700 ? 0.55 : 1), dy = l.dy ?? -26; let x = p.x + side * dx, y = p.y + dy; const w = l.el.offsetWidth || 80;
      if (side > 0) x = Math.min(x, this.w - this.inset.r - w - 8); else x = Math.max(x, w + 8);
      l.el.style.transform = `translate(${x}px,${y}px) translate(${side < 0 ? '-100%' : '0'},-50%)`; for (const [k, v] of [['x1', p.x], ['y1', p.y], ['x2', x], ['y2', y]]) l.line.setAttribute(k, v);
    }
  }

  tick(dt) {
    const k = this.reduced ? 1 : 1 - Math.exp(-dt * 4.2), v = this.view, g = this.goal; v.t.lerp(g.t, k); for (const n of ['h', 'w', 'az', 'el']) v[n] += (g[n] - v[n]) * k; v.z = (v.z ?? 1) + (this.zoom - (v.z ?? 1)) * k;
    this.ghost.value += (this.ghostGoal - this.ghost.value) * (this.reduced ? 1 : 1 - Math.exp(-dt * 6)); const gh = this.ghost.value;
    if (this.skin) { this.skin.material.depthWrite = this.shorts.material.depthWrite = gh < 0.4; this.eyelids.visible = gh < 0.4; const inside = gh > 0.01; for (const m of Object.values(this.parts)) if (!inside) m.visible = false; if (inside && this.wasHidden) this.paint(); this.wasHidden = !inside; }
    if (this.moved) { this.moved = false; if (gh < 0.4) this.renderer.shadowMap.needsUpdate = true; }
    if (this.vr) { this.vr.draw(performance.now()); return; }
    this.place(); this.placeLabels(); this.renderer.render(this.scene, this.cam);
    // keep things smooth on modest graphics hardware by lowering the internal resolution
    this.slow = (this.slow ?? 16) + (dt * 1000 - (this.slow ?? 16)) * 0.03; this.frames = (this.frames ?? 0) + 1;
    if (this.frames > 150 && this.slow > 30 && this.dpr > 0.8) { this.dpr = Math.max(0.8, this.dpr * 0.8); this.renderer.setPixelRatio(this.dpr); this.renderer.setSize(this.w, this.h, false); this.frames = 60; }
  }
}
export { THREE };
