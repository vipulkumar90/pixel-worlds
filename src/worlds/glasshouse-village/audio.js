// Procedural ambience for the village (pixelcore synth, no files). Silent until setMuted(false) runs from a user gesture.
import { hash2 } from '../../engine/pixelcore.js';

const L = 8, E = 6;   // loop and event level trims (set from offline renders)
const BIRD = ['E6', 'G6', 'A6', 'C7', 'D7'], CHIME = ['C5', 'D5', 'E5', 'G5', 'A5'], PAD = ['A2', 'E3', 'C3', 'G3'];

export function createGlassAudio(/** @type {any} */ app) {
  const au = app.audio;
  au.setMuted(true);   // silent until the shell unmutes from a gesture
  let muted = true, loops = /** @type {any} */ (null), t = 0, swell = 0, n = 0;
  const next = { bird: 1.5, cricket: 0.5, pad: 0.2, chime: 6, fly: 2, step: 0, kid: 0, water: 0 };
  const rnd = (/** @type {number} */ k) => hash2(++n, k, 77);
  const every = (/** @type {keyof typeof next} */ k, /** @type {number} */ lo, /** @type {number} */ hi) => { next[k] = t + lo + (hi - lo) * rnd(lo * 10 | 0); };

  function start() {
    if (loops) return;
    loops = { wind: au.loop('wind', { gain: E * 0.0001 }), water: au.loop('water', { gain: E * 0.0001, x: 760, y: 250 }), rain: au.loop('rain', { gain: E * 0.0001 }), hum: au.loop('hum', { gain: E * 0.0001, pitch: 0.5 }) };
  }
  function stop() { if (!loops) return; for (const k in loops) loops[k].stop(0.1); loops = null; }

  return {
    /** Unmuting creates/resumes the AudioContext here, inside the caller's user gesture. */
    setMuted(/** @type {boolean} */ m) {
      muted = m;
      au.setMuted(m);
      if (m) return;
      au.setVolume('master', 1);
      au.unlock();
      start();
    },
    /** @param {number} dt @param {{ nightK: number, WX: any, snow: number, g: any, k: any, camX: number }} s */
    update(dt, s) {
      t += dt; swell = Math.max(0, swell - dt / 4);
      if (muted || !loops) return;
      const night = s.nightK, day = 1 - night, rain = s.WX.rain, snow = s.WX.snow, mist = s.WX.mist, dry = (1 - rain) * (1 - 0.7 * snow);
      loops.wind.setGain(3.2 * L * ((0.05 + 0.1 * day) * (1 - 0.5 * rain) * (1 - 0.6 * snow) + 0.05 * snow), 0.4);
      loops.water.setGain(3.2 * L * (0.05 + 0.2 * swell) * (1 - 0.5 * snow), 0.3);
      loops.rain.setGain(L * 0.17 * rain, 0.5);
      loops.hum.setGain(3 * L * (0.09 * mist + 0.02 * night), 0.8);
      if (t > next.bird && day > 0.4 && dry > 0.5) {   // birdsong: a short run of rising and falling peeps
        const base = rnd(1) * 2 | 0, k = 2 + (rnd(2) * 3 | 0);
        for (let i = 0; i < k; i++) au.note('lead', BIRD[(base + i * (i % 2 ? 2 : 1)) % 5], { len: 0.07, gain: E * 0.07 * day, delay: i * 0.11 });
        every('bird', 3, 8);
      }
      if (t > next.chime && day > 0.3 && dry > 0.5) { au.note('bell', CHIME[rnd(3) * 5 | 0], { len: 0.6, gain: E * 0.16 * day }); every('chime', 10, 22); }
      if (t > next.cricket && night > 0.3 && rain < 0.6) {   // crickets: a quick trill of high ticks
        for (let i = 0; i < 4; i++) au.note('pluck', 'E7', { len: 0.03, gain: E * 0.04 * night, delay: i * 0.045 });
        every('cricket', 0.6, 1.4);
      }
      if (t > next.pad && night > 0.3) { au.note('pad', PAD[rnd(4) * 4 | 0], { len: 5, gain: E * 0.1 * night }); every('pad', 5, 7); }
      if (t > next.fly && night > 0.4 && rain < 0.5) { au.note('bell', 'E7', { len: 0.05, gain: E * 0.035 * night }); every('fly', 2, 6); }
      if (s.g.mode === 'walk' && t > next.step) { au.play('step', { gain: E * 0.22, pan: 0 }); every('step', 0.4, 0.44); }
      if (s.g.mode === 'water' && t > next.water) { au.play('splash', { gain: E * 0.05, pitch: 2 }); every('water', 0.3, 0.45); }
      if (s.k.moving && t > next.kid && Math.abs(s.k.x - s.camX - 320) < 340) { au.play('step', { gain: E * 0.1, pitch: 1.3 }); every('kid', 0.5, 0.55); }
    },
    fountain() { swell = 1; if (!muted) au.play('splash', { gain: E * 0.1 }); },
    meow() { if (muted) return; au.note('bowed', 'A5', { len: 0.3, gain: E * 0.1 }); au.note('bowed', 'E5', { len: 0.3, gain: E * 0.09, delay: 0.2 }); },
    lantern(/** @type {boolean} */ on) { if (!muted) au.play('ui_select', { gain: E * 0.1, pitch: on ? 1 : 0.7 }); },
    dispose() { stop(); au.dispose?.(); },
  };
}
