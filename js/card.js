// VR cards: a headset cannot show the web page itself, so this redraws a real page element onto a floating panel.
// The page stays the single source of the lesson. Pressing a card presses the real button.
import { THREE } from './scene.js';
export const PX = 0.48 / 480;                               // metres per page pixel
const CTRL = 'button:not(:disabled),input:not([type=text]),label.check', SCALE = 2, FONT = 'Figtree, system-ui, sans-serif';
const num = parseFloat, clear = c => c === 'transparent' || /, 0\)$/.test(c);

export class Card {
  constructor(el) {
    this.el = el; const c = this.canvas = document.createElement('canvas'); this.g = c.getContext('2d');
    this.group = new THREE.Group(); this.face = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ transparent: true, toneMapped: false, depthTest: false })); this.face.renderOrder = 40; this.group.add(this.face);
    this.hot = [0, 1].map(() => { const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ color: 0x8dbbff, transparent: true, opacity: .26, toneMapped: false, depthTest: false })); m.renderOrder = 41; m.visible = false; m.position.z = .0015; this.group.add(m); return m; });
    this.dirty = true; this.at = 0; this.obs = new MutationObserver(() => { this.dirty = true; });
  }
  start() { this.obs.observe(this.el, { subtree: true, childList: true, characterData: true, attributes: true }); this.size(); this.dirty = true; this.at = 0; }
  stop() { this.obs.disconnect(); }
  size() {
    const r = this.el.getBoundingClientRect(), w = Math.max(1, Math.round(r.width)), h = Math.max(1, Math.round(r.height)); if (w === this.w && h === this.h) return; this.w = w; this.h = h; this.canvas.width = w * SCALE; this.canvas.height = h * SCALE; this.face.scale.set(w * PX, h * PX, 1);
    this.tex?.dispose(); const t = this.tex = new THREE.CanvasTexture(this.canvas); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; this.face.material.map = t; this.face.material.needsUpdate = true;
  }
  /** Redraw when the page changed, at most about eight times a second. */
  tick(now) { if (!this.dirty || now - this.at < 120) return; this.at = now; this.dirty = false; this.size(); this.paint(); this.tex.needsUpdate = true; }

  // ---- pressing ------------------------------------------------------------------------------------------------
  /** Local card position (metres from the centre) to page pixels inside the element. */
  toPage(p) { return { x: p.x / PX + this.w / 2, y: this.h / 2 - p.y / PX }; }
  inside(q, pad = 0) { return q.x >= -pad && q.y >= -pad && q.x <= this.w + pad && q.y <= this.h + pad; }
  control(q) {
    const o = this.el.getBoundingClientRect(); let best = null, bd = 9; for (const c of this.el.querySelectorAll(CTRL)) { const r = this.visible(c, o); if (!r) continue; const d = Math.hypot(Math.max(r.x - q.x, 0, q.x - r.x - r.w), Math.max(r.y - q.y, 0, q.y - r.y - r.h)); if (d < bd) { bd = d; best = c; if (!d && c.tagName !== 'LABEL') break; } } return best;
  }
  /** The part of a control you can see, in page pixels, or null when it is scrolled away. */
  visible(c, o = this.el.getBoundingClientRect()) { if (!c.isConnected) return null; const r = c.getBoundingClientRect(); if (!r.width) return null; let t = r.top, b = r.bottom; const s = c.closest('.body'); if (s && this.el.contains(s)) { const k = s.getBoundingClientRect(); t = Math.max(t, k.top); b = Math.min(b, k.bottom); } return b - t < 6 ? null : { x: r.left - o.left, y: t - o.top, w: r.width, h: b - t }; }
  highlight(i, c) { const m = this.hot[i], r = c && this.visible(c); m.visible = !!r; if (r) { m.scale.set(r.w * PX, r.h * PX, 1); m.position.x = (r.x + r.w / 2 - this.w / 2) * PX; m.position.y = (this.h / 2 - r.y - r.h / 2) * PX; } }
  scroller(q) { const s = this.el.querySelector('.body'); if (!s) return null; const o = this.el.getBoundingClientRect(), r = s.getBoundingClientRect(), y = q.y + o.top; return y > r.top && y < r.bottom && s.scrollHeight > s.clientHeight + 2 ? s : null; }

  // ---- drawing -------------------------------------------------------------------------------------------------
  paint() {
    const g = this.g, o = this.el.getBoundingClientRect(); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, this.canvas.width, this.canvas.height); g.setTransform(SCALE, 0, 0, SCALE, -o.left * SCALE, -o.top * SCALE); g.textBaseline = 'alphabetic';
    this.walk(this.el, { t: o.top, b: o.bottom }, 1);
    const s = this.el.querySelector('.body'); if (s && s.scrollHeight > s.clientHeight + 2) { const r = s.getBoundingClientRect(), k = r.height / s.scrollHeight; g.globalAlpha = 1; g.fillStyle = '#56708f'; g.beginPath(); g.roundRect(r.right - 9, r.top + s.scrollTop * k + 4, 5, r.height * k - 8, 3); g.fill(); }
  }
  walk(e, clip, alpha) {
    const cs = getComputedStyle(e); if (cs.display === 'none' || cs.visibility === 'hidden') return; const r = e.getBoundingClientRect(), g = this.g; if (r.bottom < clip.t || r.top > clip.b) return;
    alpha *= num(cs.opacity); g.globalAlpha = alpha; const x = r.left, y = r.top, w = r.width, h = r.height, rad = Math.min(cs.borderTopLeftRadius.endsWith('%') ? 1e3 : num(cs.borderTopLeftRadius) || 0, w / 2, h / 2);
    if (e.tagName === 'INPUT') return this.input(e, r); if (e.tagName === 'IMG') return this.image(e, r, cs, rad);
    if (!clear(cs.backgroundColor)) { g.fillStyle = cs.backgroundColor; g.beginPath(); g.roundRect(x, y, w, h, rad); g.fill(); }
    const b = ['Top', 'Right', 'Bottom', 'Left'].map(k => cs[`border${k}Style`] === 'none' ? 0 : num(cs[`border${k}Width`]));
    if (b[0] && b[0] === b[1] && b[1] === b[2] && b[2] === b[3]) this.ring(r, rad, b[0], cs.borderTopColor); else { if (b[0]) { g.fillStyle = cs.borderTopColor; g.fillRect(x, y, w, b[0]); } if (b[2]) { g.fillStyle = cs.borderBottomColor; g.fillRect(x, y + h - b[2], w, b[2]); } }
    if (e.classList.contains('ghost')) this.ring(r, rad, 1.5, '#4a607b');
    if (e.parentElement?.classList.contains('goals')) { const ok = e.classList.contains('ok'); g.beginPath(); g.arc(x + 10, y + h / 2, ok ? 10 : 9, 0, 7); if (ok) { g.fillStyle = '#7fd6a4'; g.fill(); g.strokeStyle = '#0a121d'; g.lineWidth = 2.2; g.beginPath(); g.moveTo(x + 5.5, y + h / 2 + .4); g.lineTo(x + 9, y + h / 2 + 3.6); g.lineTo(x + 14.5, y + h / 2 - 3.2); g.stroke(); } else { g.strokeStyle = '#56708f'; g.lineWidth = 2; g.stroke(); } }
    const scrolls = e.classList.contains('body'); if (scrolls) { g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); clip = { t: Math.max(clip.t, y), b: Math.min(clip.b, y + h) }; }
    for (const n of e.childNodes) { if (n.nodeType === 1) this.walk(n, clip, alpha); else if (n.nodeType === 3 && n.data.trim()) { g.globalAlpha = alpha; this.text(n, cs, clip); } } if (scrolls) g.restore();
  }
  ring(r, rad, w, color) { const g = this.g; g.strokeStyle = color; g.lineWidth = w; g.beginPath(); g.roundRect(r.left + w / 2, r.top + w / 2, r.width - w, r.height - w, Math.max(0, rad - w / 2)); g.stroke(); }
  text(n, cs, clip) {
    const g = this.g, range = document.createRange(), s = n.data, line = []; g.font = `${cs.fontWeight} ${cs.fontSize} ${FONT}`; g.letterSpacing = cs.letterSpacing === 'normal' ? '0px' : cs.letterSpacing; g.fillStyle = cs.color; const m = g.measureText('Hg'), asc = m.fontBoundingBoxAscent;
    for (const w of s.matchAll(/\S+/g)) { range.setStart(n, w.index); range.setEnd(n, w.index + w[0].length); const r = range.getClientRects()[0]; if (!r) continue; const l = line.at(-1); if (l && Math.abs(l.y - r.top) < 3) l.t += ' ' + w[0]; else line.push({ x: r.left, y: r.top, h: r.height, t: w[0] }); }
    for (const l of line) if (l.y + l.h > clip.t && l.y < clip.b) g.fillText(l.t, l.x, l.y + asc + (l.h - asc - m.fontBoundingBoxDescent) / 2);
  }
  image(e, r, cs, rad) {
    const g = this.g, px = num(cs.paddingLeft), py = num(cs.paddingTop); if (!e.complete || !e.naturalWidth) { e.decode().then(() => { this.dirty = true; }, () => {}); return; }
    if (!clear(cs.backgroundColor)) { g.fillStyle = cs.backgroundColor; g.beginPath(); g.roundRect(r.left, r.top, r.width, r.height, rad); g.fill(); } g.imageSmoothingQuality = 'high'; g.drawImage(e, r.left + px, r.top + py, r.width - 2 * px, r.height - 2 * py);
  }
  input(e, r) {
    const g = this.g, cy = r.top + r.height / 2;
    if (e.type === 'range') { const f = (e.value - e.min) / (e.max - e.min), x = r.left + 10 + f * (r.width - 20); g.fillStyle = '#2b3e56'; g.beginPath(); g.roundRect(r.left, cy - 4, r.width, 8, 4); g.fill(); g.fillStyle = '#ffb238'; g.beginPath(); g.roundRect(r.left, cy - 4, x - r.left, 8, 4); g.fill(); g.beginPath(); g.arc(x, cy, 11, 0, 7); g.fill(); }
    else if (e.type === 'checkbox') { g.beginPath(); g.roundRect(r.left + 1, r.top + 1, r.width - 2, r.height - 2, 4); if (e.checked) { g.fillStyle = '#ffb238'; g.fill(); g.strokeStyle = '#0a121d'; g.lineWidth = 3; g.beginPath(); g.moveTo(r.left + 5, cy); g.lineTo(r.left + 9.5, cy + 4.5); g.lineTo(r.right - 5, cy - 5); g.stroke(); } else { g.strokeStyle = '#8aa0ba'; g.lineWidth = 2; g.stroke(); } }
  }
}

/** A small text sign that floats beside a landmark. */
export function sign(text, { kind = '', sub = '', extra = '' } = {}) {
  const c = document.createElement('canvas'), g = c.getContext('2d'), S = 3, f1 = `620 17px ${FONT}`, f2 = `400 14px ${FONT}`; g.font = f1; let w = g.measureText(text).width; g.font = f2; w = Math.max(w, sub ? g.measureText(sub).width : 0, extra ? g.measureText(extra).width : 0) + 24; const h = 30 + (sub ? 21 : 0) + (extra ? 21 : 0);
  c.width = Math.ceil(w * S); c.height = h * S; g.scale(S, S); const col = { focus: '#ffb238', good: '#7fd6a4', bad: '#ff9c8f' }[kind] ?? (sub ? '#ffb238' : '#5b7490'); g.fillStyle = '#0b1420'; g.strokeStyle = col; g.lineWidth = 1.6; g.beginPath(); g.roundRect(1, 1, w - 2, h - 2, 7); g.fill(); g.stroke();
  g.fillStyle = { focus: '#ffd899', good: '#7fd6a4', bad: '#ff9c8f' }[kind] ?? '#eef2f7'; g.font = f1; g.fillText(text, 12, 21); g.font = f2; g.fillStyle = '#aebccd'; if (sub) g.fillText(sub, 12, 42); if (extra) { g.fillStyle = '#eef2f7'; g.fillText(extra, 12, 63); }
  return plate(c, w * 0.00095, h * 0.00095);
}
/** A numbered marker, matching the ones on the page. */
export function marker(text, cls = '') {
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), has = k => cls.includes(k); g.lineWidth = 9; g.fillStyle = has('pin') ? '#8dbbff' : has('true') ? 'rgba(255,178,56,.25)' : has('done') ? '#1d5a3c' : 'rgba(9,18,30,.78)'; g.strokeStyle = has('true') || has('next') ? '#ffb238' : has('done') ? '#7fd6a4' : '#fff';
  g.beginPath(); g.arc(64, 64, 54, 0, 7); g.fill(); g.stroke(); if (text) { g.fillStyle = '#fff'; g.font = `700 62px ${FONT}`; g.textAlign = 'center'; g.fillText(text, 64, 86); } const s = has('pin') ? .016 : has('true') ? .04 : has('blank') ? .026 : .034; return plate(c, s, s);
}
function plate(canvas, w, h) { const t = new THREE.CanvasTexture(canvas); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthTest: false, toneMapped: false })); m.renderOrder = 30; m.userData = { w, h }; return m; }
export function drop(o) { o.removeFromParent(); o.traverse(m => { m.geometry?.dispose(); m.material?.map?.dispose(); m.material?.dispose?.(); }); }
