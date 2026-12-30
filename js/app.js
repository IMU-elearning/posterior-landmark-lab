// Lesson flow, panels, and one shared pointer for hand, mouse, touch and keyboard.
import { Body, THREE } from './scene.js';
import { createDemo } from './demos.js';
import { HandTracker, CAMERA_ERRORS } from './hand.js';
import { Glove, POSES } from './glove.js';
import { sound } from './sound.js';
import { VR } from './vr.js';
import { LANDMARKS, ORIENTATION, PRACTICE, FINAL, PASS, EXPLAIN, OUTCOME, REFS, SAFETY } from './content.js';

const $ = s => document.querySelector(s), params = new URLSearchParams(location.search);
const h = (tag, props = {}, ...kids) => { const e = document.createElement(tag); for (const [k, v] of Object.entries(props)) { if (v == null || v === false) continue; if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (k === 'class') e.className = v; else if (k in e && k !== 'list') e[k] = v; else e.setAttribute(k, v); } e.append(...kids.flat().filter(k => k != null && k !== false)); return e; };
const btn = (text, onclick, cls = '', more = {}) => h('button', { type: 'button', class: `btn ${cls}`, onclick, ...more }, text);
const byId = Object.fromEntries(LANDMARKS.map(l => [l.id, l])), shuffle = a => { a = [...a]; for (let i = a.length - 1; i; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

const el = { stage: $('#stage'), panel: $('#panel'), spots: $('#spots'), tip: $('#tip'), cam: $('#cam'), camtext: $('#camtext'), dialog: $('#dialog') };
const body = new Body($('#gl'), $('#labels')), glove = new Glove($('#fx')), tracker = new HandTracker($('#video'));
const isTouch = matchMedia('(pointer: coarse)').matches;
const S = { stage: 'start', done: new Set(), reached: 0, demo: null, spots: [], ready: false, handOn: false, dwellAll: localStorage.getItem('lab.hold') === 'on', result: null };
const vr = new VR({ body, panel: el.panel, S, step: t => step(t), onchange: left => { if (left) { P.mode = isTouch ? 'touch' : 'mouse'; resize(); body.go(body.viewName, true); if (S.stage === 'setup') go('orient'); else S.again?.(); } else if (S.ready && !vr.on) { vr.prepare(); if (S.stage === 'start') go('start'); } modeButton(); } });
const P = { x: innerWidth * .3, y: innerHeight * .5, tx: 0, ty: 0, down: false, pressed: false, released: false, gesture: 'none', mode: isTouch ? 'touch' : 'mouse', seen: false, inStage: false };

vr.P = P;

// ---- saved progress (this browser only) ------------------------------------------------------------------------
try { const s = JSON.parse(localStorage.getItem('lab.progress') || '{}'); (s.done ?? []).filter(d => byId[d]).forEach(d => S.done.add(d)); S.reached = s.reached ?? 0; } catch { /* start fresh */ }
const save = () => { try { localStorage.setItem('lab.progress', JSON.stringify({ done: [...S.done], reached: S.reached })); } catch { /* private mode */ } };
if (params.has('unlock')) S.reached = 6;

// ---- stages ----------------------------------------------------------------------------------------------------
const STAGES = [['start', 'Start'], ['setup', 'Hand set-up'], ['orient', 'Orientation'], ['explore', 'Explore'], ['practice', 'Practice'], ['final', 'Assessment'], ['results', 'Results']];
const SCREENS = { start, setup, orient, explore, practice, final, results };
function go(stage, ...a) {
  clearStage(); S.again = null; S.stage = stage; const i = STAGES.findIndex(s => s[0] === stage); if (i > S.reached) { S.reached = i; save(); }
  $('#stages').replaceChildren(...STAGES.map(([id, name], k) => h('button', { type: 'button', disabled: id !== stage && (k > S.reached || (id === 'results' && !S.result)), 'aria-current': id === stage ? 'step' : null, onclick: () => id !== stage && go(id) }, name)));
  document.body.dataset.stage = stage; SCREENS[stage](...a);
}
function clearStage() { S.demo?.dispose(); S.demo = null; S.onpick = null; S.ontarget = null; S.hold = 0; setSpots([]); setTargets(null); hideTip(); body.setLabels([]); body.tint(null); body.setFocus([]); body.rest(); layers(true); el.cam.classList.remove('big'); }
function panel(content, foot) { el.panel.replaceChildren(h('div', { class: 'body' }, content), ...(foot ? [h('div', { class: 'foot' }, foot)] : [])); }
const powered = cls => h('p', { class: `powered ${cls}` }, 'Powered by: ', h('img', { src: 'assets/brand/elearning.png', width: 480, height: 126, alt: 'IMU e-Learning' }));
const refs = keys => h('p', { class: 'small soft' }, 'Source: ', ...keys.flatMap((k, i) => [i ? '; ' : '', h('a', { href: REFS[k].url, target: '_blank', rel: 'noopener' }, REFS[k].short)]));
function layers(show) { const box = $('#layers'); box.hidden = !show; if (show) box.replaceChildren(...[['skin', 'Skin'], ['muscle', 'Muscle'], ['bone', 'Bone']].map(([id, n]) => h('button', { type: 'button', 'aria-pressed': String(body.layer === id), onclick: () => { body.setLayer(id); layers(true); } }, n))); }
const layer = l => { body.setLayer(l); if (!$('#layers').hidden) layers(true); };

const reveal = n => n.scrollIntoView({ block: 'nearest', behavior: vr.on ? 'instant' : 'smooth' });

// ---- 1 start -----------------------------------------------------------------------------------------------------
function start() {
  body.go('home'); layer('skin'); layers(false);
  panel([
    h('h1', {}, 'Find four landmarks on the human back'),
    h('p', { class: 'lead' }, vr.quest ? 'Stand or sit behind a life-size body and touch it with your own hands. Explore each landmark, see what lies beneath it, then test yourself.' : 'Move a virtual hand with your own hand, or with a mouse or touchscreen. Explore each landmark, see what lies beneath it, then test yourself.'),
    h('div', { class: 'note' }, h('h3', {}, 'By the end you should be able to'), h('p', {}, OUTCOME[0].toLowerCase() + OUTCOME.slice(1))),
    h('div', { class: 'stack' }, vr.supported ? btn('Enter VR', enterVR) : null, vr.quest ? null : btn('Use my hand', () => go('setup'), vr.supported ? 'ghost' : ''), btn(isTouch ? 'Use touch' : 'Use my mouse', () => { useHand(false); go('orient'); }, 'ghost')),
    h('p', { class: 'small soft' }, vr.quest ? 'Allow about 25 minutes, with breaks when you need them. This page uses your hand movements only while it is open, and never records or sends them.' : 'Allow about 25 minutes. Camera video stays on this device and is never recorded or sent.'),
    h('p', { class: 'small soft' }, SAFETY), powered('in-panel no-vr'),
  ]);
}

// ---- 2 hand set-up ------------------------------------------------------------------------------------------------
const TASKS = [
  { say: 'Point', text: 'Point with your index finger. Move the fingertip onto the circle.', at: [.32, .36], ok: (on) => on },
  { say: 'Pinch', text: 'Keep your aim on the circle. Touch your thumb and index finger together.', at: [.66, .34], ok: (on) => on && P.pressed },
  { say: 'Hold', text: 'Keep the fingertip on the circle until the ring closes.', at: [.64, .62], hold: true, ok: () => S.hold >= 1 },
  { say: 'Open palm', text: 'Show your open palm to the camera with your fingers spread.', at: null, ok: () => P.gesture === 'palm' },
];
function setup() {
  if (vr.on) return setupVR();
  body.go('home'); layer('skin'); layers(false); el.cam.classList.add('big');
  S.task = 0; setupPanel(); useHand(true);
}
function setupPanel(err) {
  const t = TASKS[S.task], ready = S.handOn && ['searching', 'tracking'].includes(tracker.state);
  const cams = h('div', {}); tracker.cameras().then(list => { if (list.length > 1 && ready) cams.append(h('label', { class: 'small' }, 'Camera', h('select', { onchange: e => tracker.start(e.target.value) }, list.map((d, i) => h('option', { value: d.deviceId, selected: d.deviceId === tracker.deviceId }, d.label || `Camera ${i + 1}`))))); });
  setTargets(ready && t?.at ? t : null);
  panel([
    h('h2', {}, t ? 'Try the four gestures' : 'Your hand is ready'),
    err ? h('div', { class: 'fb bad' }, h('h3', {}, err[0]), h('p', {}, err[1])) : null,
    !err && !ready ? h('p', { class: 'lead', role: 'status' }, tracker.state === 'loading' ? 'Loading hand tracking. The first visit downloads about 10 MB.' : 'Choose Allow when the browser asks to use your camera.') : null,
    ready && t ? h('div', { class: 'note' }, h('h3', {}, `${S.task + 1} of 4: ${t.say}`), h('p', {}, t.text)) : null,
    ready && !t ? h('p', { class: 'lead' }, 'Point to move, pinch to select, hold to confirm. You can also hold on a landmark instead of pinching.') : null,
    h('ul', { class: 'goals' }, TASKS.map((x, i) => h('li', { class: i < S.task ? 'ok' : '' }, x.say))),
    h('p', { class: 'small soft' }, 'Sit an arm’s length away with light on your hand and a plain background. Rest your elbow on the desk so your arm does not tire.'), cams,
  ], [err ? btn('Try again', () => { useHand(true); setupPanel(); }) : btn(t ? 'Skip practice' : 'Continue', () => go('orient'), t ? 'ghost' : '', { disabled: !ready }), btn(isTouch ? 'Use touch' : 'Use mouse', () => { useHand(false); go('orient'); }, 'ghost')]);
}
// The same warm-up inside the headset: touch, pinch from a distance, open palm.
const TASKS_VR = [
  { say: 'Touch', text: 'Reach out and touch the marker with your index fingertip.', at: [.02, 1.22], ok: () => vr.touching },
  { say: 'Pinch from a distance', text: 'Take your hand off the body. Point at the marker, then touch your thumb and index finger together.', at: [-.09, 1.08], ok: () => !vr.touching },
  { say: 'Open palm', text: 'Hold up one open hand with your fingers spread.' },
];
function setupVR() { body.go('home'); layer('skin'); layers(false); S.task = 0; setupVRPanel(); }
function setupVRPanel() {
  const t = TASKS_VR[S.task]; setSpots(t?.at ? [{ lm: 'try', text: '', cls: 'next', at: vr.skinAt(...t.at), label: t.say }] : [], () => { if (t.ok()) nextVR(); });
  panel([
    h('h2', {}, t ? 'Try your hands in VR' : 'Your hands are ready'), h('p', {}, 'The body is life size and within reach. The card on your right turns it, moves it or leaves VR.'),
    t ? h('div', { class: 'note' }, h('h3', {}, `${S.task + 1} of 3: ${t.say}`), h('p', {}, t.text)) : h('p', { class: 'lead' }, 'Touch what you can reach. Point and pinch at anything else. Press these buttons the same way.'),
    h('ul', { class: 'goals' }, TASKS_VR.map((x, i) => h('li', { class: i < S.task ? 'ok' : '' }, x.say))),
    h('p', { class: 'small soft' }, 'Holding controllers? Put them down to use your hands, or use the trigger to select and the grip button for the open palm.'),
    h('p', { class: 'small soft' }, 'Keep the space around you clear. If you feel dizzy or unwell, stop and take the headset off.'),
  ], [btn(t ? 'Skip practice' : 'Continue', () => go('orient'), t ? 'ghost' : '')]);
}
function nextVR() { S.task++; sound.play('goal'); setupVRPanel(); }
function setTargets(t) { el.spots.querySelector('.target')?.remove(); S.target = null; if (t) { const e = h('div', { class: 'target' }, t.say); el.spots.append(e); S.target = { el: e, at: t.at }; } }
function setupTick() {
  if (vr.on) { if (S.task === 2 && vr.palm) { S.hold = (S.hold ?? 0) + S.dt / .4; if (S.hold >= 1) { S.hold = 0; nextVR(); } } return; }
  const t = TASKS[S.task]; if (!t || tracker.state !== 'tracking') return; let on = false;
  if (S.target) { const c = S.target.px, d = Math.hypot(P.x - c.x, P.y - c.y); on = d < 62; S.target.el.classList.toggle('hot', on); if (t.hold) S.hold = on ? Math.min(1, S.hold + S.dt / 1.1) : 0; }
  if (P.mode === 'hand' && t.ok(on)) { S.hold = 0; S.task++; sound.play('goal'); setupPanel(); }
}

// ---- 3 orientation --------------------------------------------------------------------------------------------------
const REGION_TINT = { cervical: ['Cervical, C1 to C7', '#8dbbff', i => 'C' + (i + 1), 7, 'C4'], thoracic: ['Thoracic, T1 to T12', '#ffb238', i => 'T' + (i + 1), 12, 'T6'], lumbar: ['Lumbar, L1 to L5', '#7fd6a4', i => 'L' + (i + 1), 5, 'L3'], sacrum: ['Sacrum', '#ff9c8f', () => 'sacrum', 1, null] };
function orient(i = 0) {
  S.again = () => orient(i); const c = ORIENTATION[i], last = i === ORIENTATION.length - 1; body.tint(null); body.setLabels([]); body.go(c.view); layer(c.layer);
  if (c.regions) { const tint = {}, tags = []; for (const [name, col, f, n, mid] of Object.values(REGION_TINT)) { for (let k = 0; k < n; k++) tint[f(k)] = col; tags.push({ text: name, at: new THREE.Vector3(...(mid ? body.lm.spinous[mid] : [0, .87, 0])), dx: 84, dy: 0 }); } body.tint(tint); body.setLabels(tags); }
  panel([
    h('p', { class: 'small soft' }, `Orientation, ${i + 1} of ${ORIENTATION.length}`), h('h2', {}, c.title), c.body ? h('p', { class: 'lead' }, c.body) : null,
    c.terms ? h('dl', { class: 'terms' }, c.terms.map(([a, b]) => h('div', {}, h('dt', {}, a), h('dd', {}, b)))) : null,
    i === 0 ? h('p', { class: 'soft' }, P.mode === 'hand' ? 'To turn the body with your hand, pinch on it and move sideways.' : 'Use the + and − buttons, or scroll, to zoom.') : null,
  ], [i ? btn('Back', () => orient(i - 1), 'ghost') : null, btn(last ? 'Start exploring' : 'Next', () => last ? go('explore') : orient(i + 1))]);
}

// ---- 4 explore --------------------------------------------------------------------------------------------------------
const skinPt = (id, side = 'R') => new THREE.Vector3(...({ c7: body.lm.C7, l4: body.lm.L4, scap: body.lm['scapula_inferior_angle_' + side], psis: body.lm['psis_' + side] })[id].skin);
const sides = id => ['scap', 'psis'].includes(id) ? ['L', 'R'] : ['R'];
function explore() {
  clearStage(); S.again = explore; body.go('home'); layer('skin'); const next = LANDMARKS.find(l => !S.done.has(l.id)), all = !next;
  setSpots(LANDMARKS.map(l => ({ lm: l.id, text: String(l.n), at: skinPt(l.id), cls: S.done.has(l.id) ? 'done' : l === next ? 'next' : '', label: `${l.n}. ${l.name}`, tip: [l.name, l.region] })), id => lesson(id));
  panel([
    h('h2', {}, all ? 'All four landmarks explored' : S.done.size ? 'Choose your next landmark' : 'Explore four landmarks'),
    h('p', {}, all ? 'Reopen any landmark, switch layers or turn the body. When you are ready, practise finding them without markers.' : vr.on ? 'Touch a numbered marker on the body, or point at it and pinch.' : P.mode === 'hand' ? 'Move your fingertip to a numbered marker. Pinch, or hold still, to open it.' : `${P.mode === 'touch' ? 'Tap' : 'Select'} a numbered marker on the body, or choose from the list.`),
    h('ul', { class: 'pick' }, LANDMARKS.map(l => h('li', {}, h('button', { type: 'button', class: `lmrow ${S.done.has(l.id) ? 'isdone' : ''}`, onclick: () => lesson(l.id) }, h('span', { class: 'num' }, String(l.n)), h('span', { style: 'color:inherit;font-size:1rem' }, h('b', {}, l.name), h('span', {}, l.region)), h('span', { class: 'state' }, S.done.has(l.id) ? 'Done' : ''))))),
  ], [btn('Go to practice', () => go('practice'), all ? '' : 'ghost', { disabled: !all && !params.has('unlock') })]);
}
const STEPS = ['Find it', 'Structures', 'Try it', 'Check'];
function lesson(id, step = 0) {
  clearStage(); S.again = () => lesson(id, step); sound.play('tap'); const l = byId[id];
  const head = [h('ol', { class: 'steps' }, STEPS.map((s, i) => h('li', { class: i === step ? 'now' : i < step ? 'past' : '', 'aria-current': i === step ? 'step' : null }, s))), h('h2', {}, l.name)];
  const nav = (label = 'Next', dis = false) => [btn('Back', () => step ? lesson(id, step - 1) : explore(), 'ghost'), btn(label, () => step < 3 ? lesson(id, step + 1) : explore(), '', { disabled: dis })];
  const side = id === 'scap' || id === 'psis' ? 'R' : null;
  if (step === 0) {
    body.go(id); layer('bone'); body.setFocus({ c7: ['C7'], scap: ['scapula_R'], l4: ['L4'], psis: ['hip_R'] }[id]); const b = { c7: body.lm.C7, l4: body.lm.L4, scap: body.lm.scapula_inferior_angle_R, psis: body.lm.psis_R }[id];
    body.setLabels([{ text: side ? `Right ${l.alias === 'PSIS' ? 'PSIS' : 'inferior angle'}` : l.name.split(' ')[0], at: new THREE.Vector3(...b.bone), dx: 70, dy: -30, kind: 'focus' }]);
    setSpots([{ text: '', at: new THREE.Vector3(...b.bone), cls: 'true' }]);
    panel([...head, h('p', { class: 'soft' }, `${l.alias} · ${l.region}`), h('div', { class: 'kv' }, h('h3', {}, 'Where it is'), h('p', { class: 'lead' }, l.where)), h('div', { class: 'kv' }, h('h3', {}, 'Why it matters'), h('p', {}, l.why)), h('p', { class: 'small soft' }, `Type: ${l.kind.toLowerCase()}`)], nav());
  }
  if (step === 1) {
    body.go(id); layer('bone'); const list = h('ul', { class: 'pick' }), note = h('p', { role: 'status' });
    const choose = k => { const s = l.structures[k]; body.setFocus(s.mesh); const m = body.parts[s.mesh[0]], c = new THREE.Box3().setFromObject(m).getCenter(new THREE.Vector3()); [...list.children].forEach((li, i) => li.firstChild.setAttribute('aria-pressed', String(i === k))); note.textContent = s.note; const pt = /^[CTL]\d/.test(s.mesh[0]) ? new THREE.Vector3(...body.lm.spinous[s.mesh[0]]) : m.userData.type === 'muscle' ? muscleAnchor(m, id) : s.mesh[0] === 'hip_R' ? new THREE.Vector3(...body.lm.iliac_crest_top_R.bone) : c; body.setLabels([{ text: s.label, at: pt, dx: 72, dy: -34, kind: 'focus' }]); };
    list.append(...l.structures.map((s, k) => h('li', {}, h('button', { type: 'button', 'aria-pressed': 'false', onclick: () => { choose(k); sound.play('tap'); } }, h('b', {}, s.label)))));
    panel([...head, h('p', {}, 'Select each structure to see it on the body.'), list, h('div', { class: 'note' }, note), h('div', { class: 'kv' }, h('h3', {}, 'How sure can touch be?'), h('p', {}, l.certainty), refs(l.refs))], nav()); choose(0);
  }
  if (step === 2) {
    layers(false); const d = l.demo, big = h('b', {}, ''), sub = h('span', { class: 'soft' }, ''), goals = h('ul', { class: 'goals' }, d.goals.map(g => h('li', {}, g))), met = d.goals.map(() => false), fin = h('div', { role: 'status' }), foot = nav('Next', true);
    const ui = { read: (a, b) => { if (big.textContent !== a) big.textContent = a; if (sub.textContent !== b) sub.textContent = b; }, tick: () => sound.play('tap'), goal: i => { if (met[i]) return; met[i] = true; goals.children[i].classList.add('ok'); if (met.every(Boolean)) { sound.play('done'); foot[1].disabled = false; fin.replaceChildren(h('div', { class: 'fb good' }, h('h3', {}, 'Demonstration complete'), h('p', {}, d.done))); reveal(fin); } else sound.play('goal'); } };
    S.demo = createDemo(id, body, ui); let ctl;
    if (d.slider) { const r = S.slider = h('input', { type: 'range', min: 0, max: 100, value: 0, 'aria-label': d.slider, oninput: e => S.demo.slider(e.target.value / 100) }); ctl = h('label', {}, h('span', { class: 'small soft' }, d.slider), r); }
    if (d.buttons) ctl = h('div', { class: 'row' }, d.buttons.map((t, i) => btn(t, () => S.demo.button(i), 'ghost')));
    panel([...head, h('div', { class: 'stack', style: 'gap:4px' }, h('h3', {}, d.title), h('p', {}, d.intro)), h('div', { class: 'note read' }, h('p', { class: 'small', style: 'color:var(--focus);font-weight:620' }, vr.on ? d.vr : P.mode === 'hand' ? d.verb : d.mouse), big, sub), ctl, goals, fin, h('p', { class: 'small soft' }, 'Conceptual demonstration with simplified movement. It is not a treatment technique.')], foot);
  }
  if (step === 3) {
    body.go(id); layer('bone'); body.setFocus({ c7: ['C7'], scap: ['scapula_R'], l4: ['L4'], psis: ['hip_R', 'sacrum'] }[id]); const foot = nav('Finish landmark', true), slot = h('div', { role: 'status' });
    panel([...head, h('p', { class: 'lead' }, l.check.q), mcq(l.check.a, ok => { feedback(slot, ok, ok ? l.check.right : l.check.wrong); S.done.add(id); save(); slot.append(h('div', { class: 'note', style: 'margin-top:12px' }, h('h3', {}, 'What you learned'), h('p', {}, l.learned))); foot[1].disabled = false; reveal(slot); }), slot], foot);
  }
}
function muscleAnchor(m, id) { const near = skinPt(id), p = m.geometry.attributes.position, v = new THREE.Vector3(); let best = new THREE.Vector3(), bd = 1e9; for (let i = 0; i < p.count; i += 3) { v.fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld); if (v.x < 0.012) continue; const d = v.distanceTo(near) - v.z * .8; if (d < bd) { bd = d; best.copy(v); } } return best; }
function mcq(answers, done) { const right = answers[0], list = h('ul', { class: 'pick' }); list.append(...shuffle(answers).map(a => h('li', {}, h('button', { type: 'button', onclick: e => { const ok = a === right; [...list.querySelectorAll('button')].forEach(b => { b.disabled = true; if (b.textContent === right) b.classList.add('ok'); }); if (!ok) e.currentTarget.classList.add('no'); done(ok); } }, a)))); return list; }
function feedback(slot, ok, text) { sound.play(ok ? 'right' : 'wrong'); slot.replaceChildren(h('div', { class: `fb ${ok ? 'good' : 'bad'}` }, h('h3', {}, ok ? 'Correct' : 'Not quite'), h('p', {}, text))); }

// ---- 5 and 6: practice and assessment ------------------------------------------------------------------------------------
const TOL = 0.03;                                       // metres: a touch within 3 cm of the landmark counts as found
function locate(l, { onresult, retry }) {
  body.go('close'); layer('skin'); layers(false); setSpots([]); body.setLabels([]); let pin = null, over = false; const slot = h('div', { role: 'status' }), check = btn('Check my point', judge, '', { disabled: true });
  S.onpick = (x, y) => { if (over) return; const p = body.hit(x, y); if (!p) return; pin = p; check.disabled = false; sound.play('tap'); setSpots([{ text: '', at: p, cls: 'pin' }]); };
  function judge() {
    const best = sides(l.id).map(s => skinPt(l.id, s)).sort((a, b) => a.distanceTo(pin) - b.distanceTo(pin))[0], cm = best.distanceTo(pin) * 100, ok = cm <= TOL * 100;
    if (!ok && retry) { sound.play('wrong'); check.disabled = true; slot.replaceChildren(h('div', { class: 'fb bad' }, h('h3', {}, `${cm.toFixed(1)} cm away`), h('p', {}, `${l.hint} Try again.`))); return; }
    over = true; S.onpick = null; check.disabled = true; setSpots([{ text: '', at: pin, cls: 'pin' }, { text: '', at: best, cls: 'true' }]); body.setLabels([{ text: ok ? l.name : `${l.name}, ${cm.toFixed(1)} cm away`, at: best, dx: 60, dy: -34, kind: ok ? 'good' : 'bad' }]);
    feedback(slot, ok, `${ok ? `You were ${cm.toFixed(1)} cm from the landmark.` : `Your point was ${cm.toFixed(1)} cm away. The ring shows the landmark.`} ${l.where}`); onresult(ok);
  }
  return [h('p', { class: 'lead' }, 'Place a point on the ', h('b', {}, l.name.replace(/^./, c => /^[CL]\d/.test(l.name) ? c : c.toLowerCase())), '.'), h('p', { class: 'soft' }, `${vr.on ? 'Touch the body, or point and pinch, to place your point.' : P.mode === 'hand' ? 'Pinch on the body, or hold still, to place your point.' : P.mode === 'touch' ? 'Tap the body to place your point.' : 'Click the body to place your point.'} You can move it before checking.${sides(l.id).length > 1 ? ' Either side is fine.' : ''}`), check, slot];
}
function practice(i = 0) {
  if (i || S.again) clearStage(); S.again = () => practice(i); if (i >= PRACTICE.length) { body.go('home'); layer('skin'); sound.play('done'); panel([h('h2', {}, 'Practice complete'), h('p', { class: 'lead' }, 'You found all four landmarks without markers and told them apart by function.'), h('p', {}, `The assessment has ${FINAL.length} questions. You get one attempt at each, with feedback after every answer. The pass mark is ${PASS}.`)], [btn('Practise again', () => practice(0), 'ghost'), btn('Start assessment', () => go('final'))]); return; }
  const t = PRACTICE[i], l = byId[t.lm], next = btn(i === PRACTICE.length - 1 ? 'Finish practice' : 'Next', () => practice(i + 1), '', { disabled: true }), top = [h('p', { class: 'small soft' }, `Practice, ${i + 1} of ${PRACTICE.length}`), h('h2', {}, t.type === 'locate' ? 'Find it by eye' : 'Which landmark?')];
  if (t.type === 'locate') { panel([...top, ...locate(l, { retry: true, onresult: () => { next.disabled = false; } })], [next]); return; }
  body.go('close'); layer('skin'); layers(false); const slot = h('div', { role: 'status' });
  setSpots(LANDMARKS.map(x => ({ lm: x.id, text: '', at: skinPt(x.id), cls: 'blank', label: `Unnamed marker: ${x.region}` })), id => { const ok = id === t.lm; if (ok) { S.spots.forEach(s => s.el.disabled = true); S.spotPick = null; body.setLabels([{ text: l.name, at: skinPt(t.lm), dx: 60, dy: -34, kind: 'good' }]); next.disabled = false; feedback(slot, true, t.why); } else feedback(slot, false, `That marker is the ${byId[id].name.toLowerCase().replace(/^([cl]\d)/, m => m.toUpperCase())}. Try another.`); });
  panel([...top, h('p', { class: 'lead' }, t.q), h('p', { class: 'soft' }, 'Choose one of the four markers on the body.'), slot], [next]);
}
function final(i = 0, log = []) {
  S.again = null;                                       // an assessment answer is never offered twice, so this card stays as it is
  if (i) clearStage(); if (i >= FINAL.length) { S.result = { log, date: new Date() }; go('results'); return; }
  const t = FINAL[i], l = byId[t.lm], next = btn(i === FINAL.length - 1 ? 'See my results' : 'Next', () => final(i + 1, log), '', { disabled: true }), record = ok => { log[i] = ok; next.disabled = false; }, top = [h('p', { class: 'small soft' }, `Assessment, ${i + 1} of ${FINAL.length}`)];
  if (t.type === 'locate') { panel([...top, h('h2', {}, 'Find it by eye'), ...locate(l, { onresult: record })], [next]); return; }
  body.go('home'); layer('skin'); layers(false); const slot = h('div', { role: 'status' });
  panel([...top, h('h2', {}, t.q), mcq(t.a, ok => { feedback(slot, ok, t.why); record(ok); body.go(t.lm); body.setFocus({ c7: ['C7'], scap: ['scapula_R'], l4: ['L4', 'hip_R', 'hip_L'], psis: ['hip_R', 'sacrum'] }[t.lm]); reveal(slot); }), slot], [next]);
}

// ---- 7 results --------------------------------------------------------------------------------------------------------------
function results() {
  if (!S.result) return go('explore'); body.go('home'); layer('skin'); const { log, date } = S.result, score = log.filter(Boolean).length, pass = score >= PASS;
  const tally = f => { const q = FINAL.map((t, i) => [t, log[i]]).filter(([t]) => f(t)); return [q.filter(x => x[1]).length, q.length]; }; const weak = LANDMARKS.filter(l => { const [a, b] = tally(t => t.lm === l.id); return a < b; });
  setSpots(LANDMARKS.map(l => ({ lm: l.id, text: String(l.n), at: skinPt(l.id), cls: weak.includes(l) ? 'next' : 'done', label: l.name, tip: [l.name, weak.includes(l) ? 'Review this landmark' : 'All correct'] })), id => { go('explore'); lesson(id); });
  const model = h('div', { hidden: true, class: 'stack' }, h('p', {}, 'Compare your answer. A strong explanation does all three:'), EXPLAIN.model.map(m => h('label', { class: 'check' }, h('input', { type: 'checkbox' }), h('span', {}, m))));
  panel([
    h('div', { class: 'print-only print-brand' }, h('img', { class: 'uni', src: 'assets/brand/imu-university.png', width: 720, height: 323, alt: 'IMU University' })),
    h('h2', {}, pass ? 'You met the learning outcome' : 'Not there yet'), h('p', { class: 'score' }, String(score), h('small', {}, ` of ${FINAL.length}`)),
    h('p', {}, pass ? (weak.length ? `You passed. Review ${weak.map(l => l.name).join(', ')} to close the remaining gaps.` : 'You answered every question correctly.') : `The pass mark is ${PASS}. Review ${weak.map(l => l.name).join(', ')}, then try again.`),
    h('table', {}, h('tr', {}, h('th', {}, 'Landmark'), h('th', {}, 'Correct')), LANDMARKS.map(l => h('tr', {}, h('td', {}, l.name), h('td', {}, tally(t => t.lm === l.id).join(' of '))))),
    h('table', {}, h('tr', {}, h('th', {}, 'Thinking skill'), h('th', {}, 'Correct')), ['Remember', 'Understand', 'Apply', 'Analyse'].map(b => h('tr', {}, h('td', {}, b), h('td', {}, tally(t => t.bloom === b).join(' of '))))),
    h('div', { class: 'stack' }, h('h3', {}, 'Explain it in your own words'), h('p', { class: 'soft' }, EXPLAIN.q), h('p', { class: 'vr-only' }, 'Say your explanation aloud, then compare it.'), h('textarea', { 'aria-label': 'Your explanation' }), btn('Compare with a strong answer', e => { model.hidden = false; e.currentTarget.hidden = true; reveal(model); }, 'ghost no-print'), model),
    h('label', { class: 'small no-vr' }, 'Name for the printed summary (optional)', h('input', { type: 'text', autocomplete: 'off' })), h('p', { class: 'small soft' }, `Completed ${date.toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })}. Results are not sent anywhere.`), h('p', { class: 'print-only' }, 'Posterior Landmark Lab, final assessment summary'), powered('print-only'),
  ], [btn('Try again', () => go('final'), 'ghost'), btn('Print or save', () => print(), 'no-vr')]);
}

// ---- markers and tooltip ------------------------------------------------------------------------------------------------------
function setSpots(list, onpick) { S.spots.forEach(s => s.el.remove()); S.spotPick = onpick ?? null; S.spots = list.map(s => { const pick = s.lm && onpick; const e = h(pick ? 'button' : 'div', { class: `spot ${s.cls ?? ''}`, ...(pick ? { type: 'button', 'aria-label': s.label, onclick: () => S.spotPick?.(s.lm) } : {}) }, s.text); el.spots.append(e); return { ...s, el: e, pick }; }); }
function hideTip() { el.tip.hidden = true; S.tipFor = null; }
function hoverSpot(s) {
  S.spots.forEach(x => x.el.classList.toggle('hot', x === s)); if (!s?.tip) return hideTip(); if (S.tipFor !== s) { S.tipFor = s; el.tip.replaceChildren(h('b', {}, s.tip[0]), h('span', {}, s.tip[1]), h('div', {}, P.mode === 'hand' ? 'Pinch or hold to open' : P.mode === 'touch' ? 'Tap to open' : 'Click to open')); el.tip.hidden = false; }
  const w = body.w - body.inset.r, tw = el.tip.offsetWidth, th = el.tip.offsetHeight, right = s.px.x + 40 + tw <= w, left = s.px.x - 34 - tw >= 8;
  const x = right ? s.px.x + 34 : left ? s.px.x - 34 - tw : Math.min(w - tw - 8, Math.max(8, s.px.x - tw / 2)), y = right || left ? s.px.y - 90 : s.px.y - th - 28;   // narrow screens: above the marker
  el.tip.style.transform = `translate(${x}px,${Math.max(8, y)}px)`;
}

// ---- help ------------------------------------------------------------------------------------------------------------------------
$('#help').onclick = () => {
  const box = (label, on, fn) => h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: on, onchange: e => fn(e.target.checked) }), h('span', {}, label));
  el.dialog.replaceChildren(h('div', { class: 'body' },
    h('h2', { id: 'dlg-title' }, 'Help'), h('dl', { class: 'gest' }, [['Point', 'Move the virtual hand with your index fingertip.'], ['Pinch', 'Touch thumb and index finger together to select. Keep them together to drag or turn the body.'], ['Hold', 'Keep still on a marker for about a second to select it.'], ['Open palm', 'Used in the arm and pelvis demonstrations.'], ...(vr.supported ? [['VR headset', 'Choose Enter VR, then touch the life-size body with your fingertip, or point and pinch.']] : []), ['Mouse', 'Click to select, drag to turn, scroll to zoom.'], ['Keyboard', 'Tab moves between controls. On the body, use the arrow keys and Enter.']].flatMap(([a, b]) => [h('dt', {}, a), h('dd', {}, b)])),
    h('div', {}, box('Hold to select everywhere, not only on markers', S.dwellAll, v => { S.dwellAll = v; localStorage.setItem('lab.hold', v ? 'on' : 'off'); }), box('Play sounds', sound.on, v => { sound.on = v; })),
    h('h3', {}, 'If your hand is not picked up'), h('p', { class: 'soft' }, 'Face a light, show your whole hand from wrist to fingertips, and keep it an arm’s length from the camera. Mouse and touch always work.'),
    h('h3', {}, 'About this lab'), h('p', { class: 'soft' }, SAFETY), h('p', { class: 'soft' }, 'The text is drafted from the sources below and needs review by qualified anatomy and chiropractic staff before use in teaching. The 3D body is simplified from one adult male reference. The shorts are added.'),
    h('ul', { class: 'pick small' }, Object.values(REFS).map(r => h('li', {}, h('a', { href: r.url, target: '_blank', rel: 'noopener' }, r.full)))), h('p', { class: 'small soft' }, 'Built with Three.js (MIT), MediaPipe Tasks Vision (Apache 2.0), WebXR hand models (MIT) and Figtree (OFL).'),
    btn('Close', () => el.dialog.close()))); el.dialog.showModal(); el.dialog.scrollTop = 0;
};

// ---- input: camera hand ------------------------------------------------------------------------------------------------------------
async function useHand(on) { S.handOn = on; el.cam.hidden = !on; modeButton(); if (on) await tracker.start(); else { tracker.stop(); if (P.mode === 'hand' && !vr.on) { P.mode = isTouch ? 'touch' : 'mouse'; P.down = false; P.gesture = 'none'; } } modeButton(); }
async function enterVR() {
  if (!S.ready) return;
  try { await vr.enter(); useHand(false); el.dialog.close(); if (S.stage === 'start' || S.stage === 'setup') go('setup'); else S.again?.(); }
  catch (e) { console.warn(e); el.dialog.replaceChildren(h('div', { class: 'body' }, h('h2', { id: 'dlg-title' }, 'VR did not start'), h('p', {}, e.name === 'NotAllowedError' ? 'The headset did not allow VR for this page. Choose Enter VR again, then Allow.' : 'Check that the headset is on and connected, then choose Enter VR again.'), btn('Close', () => el.dialog.close()))); if (!el.dialog.open) el.dialog.showModal(); }
}
function modeButton() { $('#vr').hidden = !vr.supported; $('#mode').hidden = vr.quest; $('#mode').textContent = S.handOn ? 'Turn camera off' : 'Use my hand'; }
$('#vr').onclick = enterVR;
$('#mode').onclick = () => { if (S.handOn) { useHand(false); if (S.stage === 'setup') go('orient'); } else go2setup(); };
const go2setup = () => { if (S.reached > 1 && tracker.model) { useHand(true); } else go('setup'); };
tracker.onstate = (s, detail) => {
  el.cam.classList.toggle('on', s === 'tracking'); el.cam.classList.toggle('warn', s === 'searching' || s === 'error');
  el.camtext.textContent = { asking: 'Waiting for permission', loading: 'Loading hand tracking', searching: detail === 'dark' ? 'Too dark. Add light.' : 'Show your hand', tracking: 'Hand found', error: 'Camera off', off: '' }[s];
  if (s === 'searching') $('#bones').getContext('2d').clearRect(0, 0, 320, 240);
  if (s === 'error') { S.handOn = false; el.cam.hidden = true; if (P.mode === 'hand') { P.mode = isTouch ? 'touch' : 'mouse'; P.down = false; } modeButton(); if (S.stage === 'setup') setupPanel(CAMERA_ERRORS[detail]); else { el.dialog.replaceChildren(h('div', { class: 'body' }, h('h2', { id: 'dlg-title' }, CAMERA_ERRORS[detail][0]), h('p', {}, CAMERA_ERRORS[detail][1]), btn('Continue', () => el.dialog.close()))); if (!el.dialog.open) el.dialog.showModal(); } }
  else if (S.stage === 'setup' && s !== S.lastState && !(s === 'searching' && S.lastState === 'tracking') && s !== 'tracking') setupPanel(); S.lastState = s;
};
const LINKS = [[0, 1], [1, 2], [2, 3], [3, 4], [0, 5], [5, 6], [6, 7], [7, 8], [5, 9], [9, 10], [10, 11], [11, 12], [9, 13], [13, 14], [14, 15], [15, 16], [13, 17], [17, 18], [18, 19], [19, 20], [0, 17]];
tracker.onframe = f => {
  S.frame = f; if (!f) { if (P.mode === 'hand') { if (P.down) P.released = true; P.down = false; P.gesture = 'none'; } return; }
  const g = $('#bones').getContext('2d'), X = q => (tracker.mirror ? 1 - q.x : q.x) * 320, Y = q => q.y * 240; g.clearRect(0, 0, 320, 240); g.strokeStyle = '#8dbbff'; g.lineWidth = 3; g.beginPath(); for (const [a, b] of LINKS) { g.moveTo(X(f.lm[a]), Y(f.lm[a])); g.lineTo(X(f.lm[b]), Y(f.lm[b])); } g.stroke(); g.fillStyle = '#ffb238'; g.beginPath(); g.arc(X(f.lm[8]), Y(f.lm[8]), 6, 0, 7); g.fill();
  const say = f.tip === 'back' ? 'Move your hand back' : f.tip === 'closer' ? 'Move your hand closer' : { point: 'Pointing', pinch: 'Pinch', palm: 'Open palm', fist: 'Fist' }[f.gesture] ?? 'Hand found'; if (el.camtext.textContent !== say) el.camtext.textContent = say;
  if (performance.now() - (P.mouseAt ?? -1e9) < 1200) return;                    // a moving mouse takes over for a moment
  P.mode = 'hand'; P.seen = true; P.tx = f.x * innerWidth; P.ty = f.y * innerHeight; P.gesture = f.gesture; const down = f.gesture === 'pinch'; if (down && !P.down) { P.pressed = true; P.x = P.tx; P.y = P.ty; } if (!down && P.down) P.released = true; P.down = down;
};

// ---- input: mouse, touch, keyboard ----------------------------------------------------------------------------------------------------
const top = () => el.stage.getBoundingClientRect().top;
addEventListener('pointermove', e => { if (S.handOn && e.pointerType === 'mouse' && Math.hypot(e.movementX, e.movementY) < 2) return; P.mouseAt = performance.now(); P.mode = e.pointerType === 'mouse' ? 'mouse' : 'touch'; P.seen = true; P.x = P.tx = e.clientX; P.y = P.ty = e.clientY; P.inStage = el.stage.contains(e.target); });
el.stage.addEventListener('pointerdown', e => { P.mouseAt = performance.now(); P.mode = e.pointerType === 'mouse' ? 'mouse' : 'touch'; P.x = P.tx = e.clientX; P.y = P.ty = e.clientY; P.inStage = true; if (e.target.closest('button')) return; P.down = P.pressed = true; el.stage.setPointerCapture(e.pointerId); });
for (const t of ['pointerup', 'pointercancel']) addEventListener(t, e => { if (P.mode !== 'hand' && P.down) { P.down = false; P.released = true; P.cancel = t === 'pointercancel'; } });
el.stage.addEventListener('wheel', e => { e.preventDefault(); body.zoomBy(Math.exp(e.deltaY * .0012)); }, { passive: false });
$('#zoom').onclick = e => { const z = e.target.dataset.z; if (z === 'reset') body.go(body.viewName); else if (z) body.zoomBy(z === 'in' ? .8 : 1.25); };
el.stage.addEventListener('keydown', e => { if (e.target !== el.stage) return; const k = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (k) { e.preventDefault(); const s = e.shiftKey ? 30 : 8; P.mode = 'mouse'; P.mouseAt = performance.now(); P.seen = P.inStage = true; P.x = P.tx = P.x + k[0] * s; P.y = P.ty = P.y + k[1] * s; } else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); P.pressed = P.tapKey = true; } });

// ---- hand acting on ordinary page controls ---------------------------------------------------------------------------------------------
const CTRL = 'button:not(:disabled),a[href],input,select,textarea,label.check';
function control(x, y) { const e = document.elementFromPoint(x, y), hit = e?.closest(CTRL); if (hit) return hit; const root = el.dialog.open ? el.dialog : e?.closest('#panel,#top,#layers,#zoom'); if (!root) return null; let best = null, bd = 26; for (const c of root.querySelectorAll(CTRL)) { const r = c.getBoundingClientRect(); if (!r.width) continue; const d = Math.hypot(Math.max(r.left - x, 0, x - r.right), Math.max(r.top - y, 0, y - r.bottom)); if (d < bd) { bd = d; best = c; } } return best; }
function overStage(x, y) { const e = document.elementFromPoint(x, y); return !el.dialog.open && el.stage.contains(e) && !e.closest('#layers,#zoom,#cam'); }

let last = performance.now(), hotEl = null, holdFor = null, drag = null;
function frame(now) { requestAnimationFrame(frame); if (!vr.on) step(now); }        // in VR the headset sets the pace and calls step() itself
function step(now) {
  const dt = S.dt = Math.min(.1, (now - last) / 1000); last = now; if (!S.ready) return;
  const k = P.mode === 'hand' ? 1 - Math.exp(-dt * 38) : 1; P.x += (P.tx - P.x) * k; P.y += (P.ty - P.y) * k;
  const hand = P.mode === 'hand', ty = vr.on ? 0 : top(), sx = P.x, sy = P.y - ty, stageHit = vr.on ? vr.onBody : hand ? overStage(P.x, P.y) : P.inStage && !el.dialog.open;

  // place markers
  for (const s of S.spots) { s.px = body.project(s.at); s.el.style.transform = `translate(${s.px.x}px,${s.px.y}px)`; }
  if (S.target) { const w = body.w - body.inset.r, ht = body.h - body.inset.b; S.target.px = { x: S.target.at[0] * w, y: S.target.at[1] * ht + ty }; S.target.el.style.left = S.target.px.x + 'px'; S.target.el.style.top = S.target.px.y - ty + 'px'; }

  let spot = null; if (stageHit && !S.demo) { let bd = hand ? 46 : 26; for (const s of S.spots) if (s.pick && !s.el.disabled) { const d = Math.hypot(s.px.x - sx, s.px.y - sy); if (d < bd) { bd = d; spot = s; } } }
  if (S.spotPick || S.tipFor) hoverSpot(spot);
  if (S.stage === 'setup') setupTick();
  const ctrl = hand && !vr.on && !spot && !stageHit ? control(P.x, P.y) : null; if (ctrl !== hotEl) { hotEl?.classList.remove('hand-hot'); ctrl?.classList.add('hand-hot'); hotEl = ctrl; S.hotAt = now; }

  if (P.pressed) {
    drag = { x: P.x, y: P.y, lx: P.x, ly: P.y, stage: stageHit && !spot, el: ctrl, moved: 0, scroll: hand && !vr.on && !stageHit ? document.elementFromPoint(P.x, P.y)?.closest('.body, dialog') : null, key: P.tapKey };
    if (hand && spot) { sound.play('tap'); S.spotPick?.(spot.lm); drag = null; } else if (P.tapKey && spot) { S.spotPick?.(spot.lm); drag = null; } else if (hand && ctrl && ctrl.type !== 'range' && now - S.hotAt > 90) { ctrl.focus({ preventScroll: true }); ctrl.click(); drag = null; }
  }
  if (S.demo) { if (stageHit || P.released || P.down) S.demo.pointer({ x: sx, y: sy, down: P.down && (drag?.stage ?? false), pressed: P.pressed && stageHit, released: P.released, gesture: stageHit ? P.gesture : 'none', mode: P.mode, ...(vr.on ? { vr: true, points: vr.points } : {}) }); S.demo.update(dt); if (S.slider && S.demo.value !== undefined && document.activeElement !== S.slider) S.slider.value = S.demo.value * 100; }
  if (drag && (P.down || drag.key)) {
    const dx = P.x - drag.lx, dy = P.y - drag.ly; drag.moved += Math.abs(dx) + Math.abs(dy); drag.lx = P.x; drag.ly = P.y;
    if (drag.stage && !S.demo && !drag.key && !vr.touching && drag.moved > (hand ? 26 : 5)) body.orbit(dx * .28, dy * .16);
    if (hand && drag.el?.type === 'range') { const r = drag.el.getBoundingClientRect(); drag.el.value = Math.min(1, Math.max(0, (P.x - r.left) / r.width)) * 100; drag.el.dispatchEvent(new Event('input', { bubbles: true })); }
    else if (drag.scroll) drag.scroll.scrollTop -= dy;
  }
  if (drag && (P.released || drag.key)) { if (drag.stage && (drag.moved <= (hand ? 26 : 5) || vr.touched) && !P.cancel) S.onpick?.(drag.x, drag.y - ty); drag = null; P.cancel = false; }

  // hold to select
  if (S.stage !== 'setup') {
    const still = Math.hypot(P.tx - (S.sx ?? 0), P.ty - (S.sy ?? 0)) < 26, what = !hand || P.down || (vr.on && !S.dwellAll) ? null : spot ? spot.el : S.dwellAll && ctrl ? ctrl : S.onpick && stageHit && P.gesture === 'point' ? el.stage : null;
    if (what && what === holdFor && (what !== el.stage || still)) { S.hold += dt / (what === el.stage ? 1.5 : 1.15); if (S.hold >= 1) { S.hold = 0; holdFor = 'spent'; S.spent = { x: P.x, y: P.y, what }; if (what === el.stage) S.onpick(sx, sy); else what.click(); } }
    else if (holdFor === 'spent') { if (Math.hypot(P.x - S.spent.x, P.y - S.spent.y) > 60 || (what && what !== S.spent.what && what.isConnected && what !== el.stage)) holdFor = null; }
    else { S.hold = 0; holdFor = what; S.sx = P.tx; S.sy = P.ty; }
  }

  if (vr.on) { P.pressed = P.released = P.tapKey = false; body.tick(dt); return; }
  const show = P.seen && (hand ? !!S.frame && tracker.state === 'tracking' : P.mode === 'mouse' && stageHit && !overUi()); const sc = Math.min(92, Math.max(54, innerHeight * .1));
  const pts = !show ? null : hand ? Glove.fromLandmarks(S.frame.lm, P, sc, tracker.mirror) : POSES[P.down ? 'pinch' : 'point'].map(q => ({ x: P.x + q.x * sc * .62, y: P.y + q.y * sc * .62, z: 0 }));
  glove.draw(pts, { show, gesture: hand ? P.gesture : P.down ? 'pinch' : 'point', hold: S.hold ?? 0, x: P.x, y: P.y, hot: !!spot || !!ctrl }, dt);
  document.body.classList.toggle('mouse', P.mode === 'mouse');
  P.pressed = P.released = P.tapKey = false; body.tick(dt); if (params.has('debug')) debug();
}
const overUi = () => !!document.elementFromPoint(P.x, P.y)?.closest('#layers,#zoom,#cam');
function debug() { const d = $('#debug') ?? document.body.appendChild(h('pre', { id: 'debug', style: 'position:fixed;left:20px;top:140px;margin:0;font:12px monospace;color:#fff;pointer-events:none;z-index:70' })); d.textContent = `frame ${body.slow?.toFixed(1)} ms\nhand ${tracker.stats.ms.toFixed(1)} ms ${tracker.stats.fps.toFixed(0)} fps ${tracker.stats.delegate}\n${tracker.state} ${P.gesture} ${S.frame?.m ? 'pinch ' + S.frame.m.pinch.toFixed(2) : ''}\nres x${body.dpr.toFixed(2)}`; }

function resize() { if (vr.on) return; const r = el.stage.getBoundingClientRect(), p = el.panel.getBoundingClientRect(), sheet = p.width > r.width * .9; body.inset = sheet ? { l: 0, r: 0, t: 6, b: p.height } : { l: 0, r: p.width, t: 14, b: 14 }; body.resize(r.width, r.height); glove.resize(innerWidth, innerHeight); }
addEventListener('resize', resize); resize(); modeButton();

function fail(e) { console.error(e); $('#loading').replaceChildren(h('span', {}, 'The 3D body could not load.'), btn('Reload', () => location.reload())); panel([h('h2', {}, 'The lab could not start'), h('p', {}, location.protocol === 'file:' ? 'Open the lab through a web address, not by double-clicking the file. The user guide explains how to start it on your computer.' : 'Check your connection and reload. Your browser also needs WebGL, which Chrome, Edge, Firefox and Safari support.')]); }
window.lab = { vr, S, P, body, tracker, go, lesson, LANDMARKS, skinPt, params };           // used by the automated tests
requestAnimationFrame(frame);
body.load('assets/models/', v => { const p = $('#loading progress'); if (p) p.value = v; }).then(() => { $('#loading').remove(); S.ready = true; if (vr.supported) setTimeout(() => vr.prepare(), 300); body.go('home', true); go('start'); document.body.dataset.ready = '1'; }).catch(fail);
