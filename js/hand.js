// Webcam + MediaPipe Hand Landmarker. Everything runs in the browser: no picture ever leaves the device.
import { classify, OneEuro, toScreen } from './gestures.js';

const VENDOR = new URL('../vendor/mediapipe/', import.meta.url).href;

export const CAMERA_ERRORS = {
  insecure: ['The camera needs a secure page', 'Open this lab from an address that starts with https:// or from localhost.'],
  NotAllowedError: ['Camera access is blocked', 'Select the camera or lock icon in the address bar, allow the camera, then try again.'],
  NotFoundError: ['No camera found', 'Connect a webcam and try again, or continue with mouse or touch.'],
  NotReadableError: ['The camera is busy', 'Close other apps that use the camera, such as Teams or Zoom, then try again.'],
  AbortError: ['The camera stopped', 'Unplug and reconnect it, then try again.'],
  model: ['Hand tracking could not load', 'Check your connection and try again, or continue with mouse or touch.'],
  other: ['The camera could not start', 'Try again, or continue with mouse or touch.'],
};

export class HandTracker {
  constructor(video) {
    this.video = video; this.running = false; this.state = 'off';
    this.fx = new OneEuro(); this.fy = new OneEuro();
    this.gesture = 'none'; this.lastSeen = 0; this.stats = { ms: 0, fps: 0, delegate: '' };
    this.onframe = () => {}; this.onstate = () => {};
    this.lum = document.createElement('canvas'); this.lum.width = 32; this.lum.height = 24;
  }
  set(s, detail) { this.state = s; this.onstate(s, detail); }

  async loadModel() {
    if (this.model) return;
    const { FilesetResolver, HandLandmarker } = await import(VENDOR + 'vision_bundle.mjs');
    const files = await FilesetResolver.forVisionTasks(VENDOR + 'wasm');
    const make = delegate => HandLandmarker.createFromOptions(files, {
      baseOptions: { modelAssetPath: VENDOR + 'hand_landmarker.task', delegate }, runningMode: 'VIDEO', numHands: 1,
      minHandDetectionConfidence: 0.55, minHandPresenceConfidence: 0.55, minTrackingConfidence: 0.5,
    });
    const want = new URLSearchParams(location.search).get('delegate')?.toUpperCase();
    try { this.model = await make(want || 'GPU'); this.stats.delegate = want || 'GPU'; }
    catch { this.model = await make('CPU'); this.stats.delegate = 'CPU'; }
  }

  async start(deviceId) {
    this.stop(true);
    const run = this.run = (this.run || 0) + 1;            // ignore results of a start that has been superseded
    if (!navigator.mediaDevices?.getUserMedia) { this.set('error', 'insecure'); return false; }
    this.set('asking');
    try {
      const size = { width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { ideal: 30 } };
      const stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: deviceId ? { deviceId: { exact: deviceId }, ...size } : { facingMode: 'user', ...size } });
      if (run !== this.run) { stream.getTracks().forEach(t => t.stop()); return false; }
      this.stream = stream;
    } catch (e) { if (run === this.run) this.set('error', CAMERA_ERRORS[e.name] ? e.name : 'other'); return false; }
    const track = this.stream.getVideoTracks()[0];
    this.deviceId = track.getSettings().deviceId;
    this.mirror = track.getSettings().facingMode !== 'environment';
    track.addEventListener('ended', () => { if (run === this.run) { this.stop(true); this.set('error', 'AbortError'); } });
    this.video.srcObject = this.stream; this.video.classList.toggle('mirror', this.mirror);
    await this.video.play().catch(() => {});
    this.set('loading');
    try { await this.loadModel(); } catch (e) { console.error(e); if (run === this.run) { this.stop(true); this.set('error', 'model'); } return false; }
    if (run !== this.run) return false;
    this.running = true; this.set('searching'); this.loop(run);
    return true;
  }

  stop(quiet) {
    this.running = false; this.run = (this.run || 0) + 1;
    this.stream?.getTracks().forEach(t => t.stop()); this.stream = null; this.video.srcObject = null;
    this.reset(); if (!quiet) this.set('off');
  }
  reset() { this.fx.reset(); this.fy.reset(); this.gesture = 'none'; this.cand = null; this.pos = null; this.anchor = null; this.offset = null; this.wasPinched = false; this.wrist = null; this.jumpAt = -1e9; this.trail = []; }

  async cameras() { return (await navigator.mediaDevices?.enumerateDevices?.() ?? []).filter(d => d.kind === 'videoinput'); }

  loop(run) {
    const v = this.video, hasCb = 'requestVideoFrameCallback' in v; let lastTime = -1;
    const tick = () => {
      if (!this.running || run !== this.run) return;
      if (v.readyState >= 2 && v.currentTime !== lastTime && !document.hidden) { lastTime = v.currentTime; this.detect(); }
      hasCb ? v.requestVideoFrameCallback(tick) : requestAnimationFrame(tick);
    };
    tick();
  }

  detect() {
    const t = performance.now(); let r;
    try { r = this.model.detectForVideo(this.video, t); } catch (e) { console.error(e); this.stop(true); this.set('error', 'model'); return; }
    const now = performance.now(); this.stats.ms += ((now - t) - this.stats.ms) * 0.1;
    this.stats.fps += (1000 / Math.max(1, t - (this.prev ?? t - 33)) - this.stats.fps) * 0.1; this.prev = t;
    if (!r.landmarks?.length) {
      if (this.state === 'tracking' && t - this.lastSeen > 300) { this.reset(); this.set('searching'); this.onframe(null); }
      if (this.state === 'searching') this.checkLight(t);
      return;
    }
    this.lastSeen = t; if (this.state !== 'tracking') this.set('tracking');
    this.onframe(this.interpret(r.landmarks[0], r.worldLandmarks[0], t));
  }

  /** Turn raw landmarks into a cursor + gesture. Kept separate from detect() so tests can feed it recorded landmarks. */
  interpret(lm, world, t) {
    const { gesture, closing, m } = classify(world, this.gesture);
    // a gesture must repeat on two frames before it counts, which removes one-frame misreads
    if (gesture !== this.gesture) { if (this.cand === gesture) { this.gesture = gesture; this.cand = null; } else this.cand = gesture; } else this.cand = null;
    // the wrist hardly moves while pinching, so a wrist that leaps between two frames is a tracking glitch, not a pinch
    if (this.wrist && Math.hypot(this.wrist.x - lm[0].x, this.wrist.y - lm[0].y) > 0.12) this.jumpAt = t;
    this.wrist = { x: lm[0].x, y: lm[0].y };
    const pinched = this.gesture === 'pinch';
    const raw = pinched ? { x: (lm[4].x + lm[8].x) / 2, y: (lm[4].y + lm[8].y) / 2 } : lm[8];
    const p = toScreen(raw, this.mirror !== false);
    if (pinched !== this.wasPinched) {                       // the fingertip travels while pinching: keep the point the user was aiming at
      const aim = pinched && this.pos && t - this.jumpAt > 200 ? this.pos : null;
      this.offset = aim ? { x: aim.x - p.x, y: aim.y - p.y } : { x: 0, y: 0 };
      this.fx.reset(); this.fy.reset(); this.anchor = null; this.wasPinched = pinched;
    }
    let x = this.fx.next(p.x + (this.offset?.x ?? 0), t), y = this.fy.next(p.y + (this.offset?.y ?? 0), t);
    if (closing && !pinched) {                               // fingers are closing: hold the aim almost still for up to half a second
      const before = this.trail.findLast(q => t - q.t >= 80) ?? this.trail[0] ?? { x, y };   // where they aimed just before the fingers moved
      this.anchor ??= { x: before.x, y: before.y, t };
      if (t - this.anchor.t < 500) { const near = v => Math.min(0.012, Math.max(-0.012, v * 0.15)); x = this.anchor.x + near(x - this.anchor.x); y = this.anchor.y + near(y - this.anchor.y); }
    } else this.anchor = null;
    if (pinched && gesture !== 'pinch' && this.pos) ({ x, y } = this.pos);   // fingers are opening: stay put until the release is confirmed
    x = Math.min(1, Math.max(0, x)); y = Math.min(1, Math.max(0, y)); this.pos = { x, y };
    this.trail.push({ x, y, t }); while (this.trail.length > 1 && t - this.trail[1].t >= 80) this.trail.shift();
    const size = Math.hypot(lm[0].x - lm[9].x, (lm[0].y - lm[9].y) * 0.75);
    return { x, y, gesture: this.gesture, lm, size, tip: size > 0.42 ? 'back' : size < 0.07 ? 'closer' : '', m };
  }

  checkLight(t) {
    if (t - (this.lightAt ?? 0) < 1200) return; this.lightAt = t;
    const c = this.lum.getContext('2d', { willReadFrequently: true }); c.drawImage(this.video, 0, 0, 32, 24);
    const px = c.getImageData(0, 0, 32, 24).data; let s = 0; for (let i = 0; i < px.length; i += 4) s += px[i] * 0.3 + px[i + 1] * 0.59 + px[i + 2] * 0.11;
    this.dark = s / 768 < 45; this.onstate('searching', this.dark ? 'dark' : '');
  }
}
