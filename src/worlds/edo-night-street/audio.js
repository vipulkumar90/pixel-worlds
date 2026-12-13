// Procedural ambience for Edo Night Street (pixelcore synth only, no files): canal water, wind with furin (wind chimes), a very quiet
// distant festival taiko, rain on tiled roofs, crickets at night, geta footsteps, ladle and pot clinks, the bridge bell.
// Silent until setMuted(false) runs from a user gesture (it unlocks the AudioContext there).
import { hash2 } from '../../engine/pixelcore.js';

const L = 12, E = 6;   // loop and event level trims (set from offline renders)
const FURIN = ['E6', 'G6', 'A6', 'C7', 'D7'];

export function createStreetAudio(/** @type {any} */ app) {
  const au = app.audio;
  au.setMuted(true);
  let muted = true, loops = /** @type {any} */ (null), t = 0, n = 0, gust = 0, bellSwell = 0;
  const next = { furin: 3, cricket: 0.5, drum: 8, clink: 4, tile: 0, owl: 20 };
  const seen = { w: 0, l: 0, k: 0 };
  const rnd = (/** @type {number} */ k) => hash2(++n, k, 91);
  const every = (/** @type {'furin'|'cricket'|'drum'|'clink'|'tile'|'owl'} */ k, /** @type {number} */ lo, /** @type {number} */ hi) => { next[k] = t + lo + (hi - lo) * rnd(lo * 10 | 0); };

  function start() {
    if (loops) return;
    loops = { water: au.loop('water', { gain: E * 0.0001 }), wind: au.loop('wind', { gain: E * 0.0001 }), rain: au.loop('rain', { gain: E * 0.0001 }), hum: au.loop('hum', { gain: E * 0.0001, pitch: 0.5 }) };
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
    /** @param {number} dt @param {{ nk: number, WX: { rain: number, snow: number, mist: number }, wind: number, walk: { w: number, l: number, k: number }, near: { w: number, l: number, k: number } }} s */
    update(dt, s) {
      t += dt; bellSwell = Math.max(0, bellSwell - dt / 5);
      if (muted || !loops) return;
      const night = s.nk, rain = s.WX.rain, snow = s.WX.snow, mist = s.WX.mist, dry = (1 - rain) * (1 - 0.6 * snow);
      gust += (s.wind - gust) * Math.min(1, dt * 2);
      loops.water.setGain(L * (0.27 + 0.14 * bellSwell) * (1 - 0.4 * snow), 0.4);
      loops.wind.setGain(L * (0.12 + 0.2 * Math.abs(gust)) * (1 - 0.5 * rain) * (1 - 0.5 * snow), 0.5);
      loops.rain.setGain(L * 0.11 * rain, 0.5);
      loops.hum.setGain(L * 3 * (0.035 * mist + 0.015 * night), 0.8);
      // furin: a glass chime that rings when the wind gusts
      if (t > next.furin && dry > 0.3) {
        const k = FURIN[rnd(1) * 5 | 0];
        au.note('bell', k, { len: 0.9, gain: E * (0.07 + 0.1 * Math.abs(gust)) });
        if (rnd(2) < 0.5) au.note('bell', FURIN[rnd(3) * 5 | 0], { len: 0.8, gain: E * 0.06, delay: 0.25 });
        every('furin', 3, 9 - 4 * Math.min(1, Math.abs(gust) * 2));
      }
      // rain on tiled roofs: a patter of high ticks
      if (rain > 0.3 && t > next.tile) { au.note('pluck', 'B6', { len: 0.02, gain: E * 0.04 * rain }); every('tile', 0.05, 0.18); }
      // crickets
      if (t > next.cricket && night > 0.3 && rain < 0.6 && snow < 0.5) { for (let i = 0; i < 4; i++) au.note('pluck', 'E7', { len: 0.03, gain: E * 0.04 * night, delay: i * 0.045 }); every('cricket', 0.6, 1.4); }
      // a distant festival taiko: a slow three-stroke figure, very quiet, dusk and night only
      if (t > next.drum && night > 0.3 && rain < 0.6) {
        for (let i = 0; i < 3; i++) au.note('kick', i === 1 ? 'A1' : 'E1', { len: 0.3, gain: E * 0.05 * night, delay: i * 0.55 });
        every('drum', 9, 15);
      }
      // ladle and pot clinks near the stall
      if (t > next.clink) { au.note('bell', 'A6', { len: 0.05, gain: E * 0.05 }); au.note('bell', 'E7', { len: 0.04, gain: E * 0.035, delay: 0.09 }); every('clink', 5, 11); }
      if (night > 0.5 && dry > 0.5 && t > next.owl) { au.note('bowed', 'D4', { len: 0.5, gain: E * 0.03 * night }); au.note('bowed', 'B3', { len: 0.7, gain: E * 0.03 * night, delay: 0.45 }); every('owl', 25, 50); }
      // geta: a dry wooden clack for each step of a walker near the view
      for (const k of /** @type {const} */ (['w', 'l', 'k'])) {
        if (s.walk[k] !== seen[k]) { seen[k] = s.walk[k]; if (s.near[k]) au.play('step', { gain: E * (k === 'k' ? 0.07 : 0.1), pitch: k === 'k' ? 2.1 : 1.7 + 0.1 * (seen[k] % 2) }); }
      }
    },
    bell() { bellSwell = 1; if (muted) return; au.note('bell', 'D3', { len: 3, gain: E * 0.1 }); au.note('bell', 'A3', { len: 2.4, gain: E * 0.05, delay: 0.02 }); au.note('bell', 'D4', { len: 1.8, gain: E * 0.03, delay: 0.04 }); },
    clink() { if (!muted) { au.note('bell', 'A6', { len: 0.06, gain: E * 0.05 }); au.note('bell', 'E7', { len: 0.05, gain: E * 0.035, delay: 0.1 }); } },
    ripple() { bellSwell = Math.max(bellSwell, 0.6); if (!muted) au.play('splash', { gain: E * 0.1, pitch: 1.6 }); },
    meow() { if (muted) return; au.note('bowed', 'A5', { len: 0.3, gain: E * 0.1 }); au.note('bowed', 'E5', { len: 0.3, gain: E * 0.09, delay: 0.2 }); },
    lantern(/** @type {boolean} */ on) { if (!muted) au.play('ui_select', { gain: E * 0.08, pitch: on ? 1.2 : 0.8 }); },
    shutter() { if (!muted) { au.play('hit', { gain: E * 0.1, pitch: 0.7 }); au.play('hit', { gain: E * 0.07, pitch: 0.5, delay: 0.5 }); } },
    chime() { if (!muted) for (let i = 0; i < 3; i++) au.note('bell', FURIN[(rnd(5) * 5 | 0) % 5], { len: 0.9, gain: E * 0.1, delay: i * 0.18 }); },
    dispose() { stop(); au.dispose?.(); },
  };
}
