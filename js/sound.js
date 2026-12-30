// Small synthesised interface sounds, so there are no audio files to license or load.
let ctx, on = localStorage.getItem('lab.sound') !== 'off';
const note = (f, t, len, vol, type = 'sine') => { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.value = f; g.gain.setValueAtTime(0, ctx.currentTime + t); g.gain.linearRampToValueAtTime(vol, ctx.currentTime + t + .008); g.gain.exponentialRampToValueAtTime(.0001, ctx.currentTime + t + len); o.connect(g).connect(ctx.destination); o.start(ctx.currentTime + t); o.stop(ctx.currentTime + t + len + .02); };
export const sound = {
  get on() { return on; }, set on(v) { on = v; localStorage.setItem('lab.sound', v ? 'on' : 'off'); },
  play(k) { if (!on || !navigator.userActivation?.hasBeenActive) return; try { ctx ??= new AudioContext(); if (ctx.state === 'suspended') ctx.resume(); ({ tap: () => note(620, 0, .07, .05), goal: () => { note(660, 0, .12, .05); note(880, .08, .18, .05); }, right: () => { note(587, 0, .14, .06); note(880, .1, .28, .06); }, wrong: () => note(196, 0, .22, .07, 'triangle'), done: () => { note(523, 0, .18, .05); note(659, .1, .2, .05); note(784, .2, .4, .05); } })[k]?.(); } catch { /* sound is optional */ } },
};
