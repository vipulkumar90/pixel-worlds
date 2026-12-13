// Clocktower ambient sound: procedural only (pixelcore synth recipes + notes), no files.
// Silent until on(true) is called from a user gesture (the shell's HUD toggle -> handle.setMuted(false)).
import { registerSynthAlias } from '../../engine/pixelcore.js';

registerSynthAlias('ct_tick', 'step', 2.1);      // escapement, high
registerSynthAlias('ct_tock', 'step', 1.55);     // escapement, low
registerSynthAlias('ct_creak', 'growl', 2.4);    // a gear groans
registerSynthAlias('ct_flap', 'whoosh', 0.7);    // wing beat

/** Loop id -> master level of that bed (the engine's own bed level is multiplied by it). */
const BED = { ct_room_hum: 1.6, ct_rain_window: 1.4, ct_mist_wind: 2.2 };
const NOTES = ['C3', 'G3', 'E4'];   // bell strike: fundamental, fifth, bright partial
const NOTE_GAIN = [1, 0.45, 0.22];
const TICK_GAIN = 0.5;

/** @param {any} audio  the pixelcore audio instance (app.audio) */
export function createClockSound(audio) {
  let live = false;
  /** @type {Record<string, any>} */
  const loops = {};
  let lastK = -1, creakIn = 2, lastBell = -9, clock = 0;

  const bed = (/** @type {string} */ id, /** @type {boolean} */ want, /** @type {number} */ g) => {
    if (want && !loops[id]) { loops[id] = audio.loop(id, { gain: g }); loops[id].lastG = g; }
    else if (want) { if (Math.abs(g - loops[id].lastG) > 0.03) { loops[id].setGain(g, 0.25); loops[id].lastG = g; } }
    else if (loops[id]) { loops[id].stop(0.3); delete loops[id]; }
  };
  const stopAll = (/** @type {number} */ fade) => { for (const id of Object.keys(loops)) { loops[id].stop(fade); delete loops[id]; } };

  return {
    get live() { return live; },
    /** Turn sound on (inside a user gesture) or off (fast fade, nothing more scheduled). */
    on(/** @type {boolean} */ yes) {
      if (yes === live) return;
      live = yes;
      if (yes) { audio.setMuted(false); audio.unlock?.(); }
      else { stopAll(0.08); audio.setMuted(true); }
    },
    /** Once per sim step. spin 0..1 from the lever, weather 'clear' | 'rain' | 'mist', t = scene seconds. */
    step(/** @type {number} */ dt, /** @type {number} */ t, /** @type {number} */ spin, /** @type {string} */ weather, /** @type {boolean} */ quiet) {
      const k = Math.floor(t / 1.2 + 0.5);   // the pendulum (period 2.4 s) reaches an extreme every 1.2 s
      const swing = k !== lastK && lastK >= 0; lastK = k;
      if (!live || quiet || dt <= 0) return;
      clock += dt;
      bed('ct_room_hum', true, BED.ct_room_hum);
      bed('ct_gear_machine', true, 0.5 + 2.2 * spin);
      bed('ct_rain_window', weather === 'rain', BED.ct_rain_window);
      bed('ct_mist_wind', weather === 'mist', BED.ct_mist_wind);
      if (swing) audio.play(k % 2 ? 'ct_tock' : 'ct_tick', { gain: TICK_GAIN });
      if (spin > 0.25) { creakIn -= dt; if (creakIn <= 0) { creakIn = 0.9 + Math.random() * 1.6; audio.play('ct_creak', { gain: 0.25 * spin, pitch: 0.85 + Math.random() * 0.3 }); } }
    },
    /** n strikes of the bell, 1.3 s apart (a tap is one). Hour changes are rate-limited so a slider drag stays calm. */
    bell(/** @type {number} */ n = 1, /** @type {boolean} */ byClock = false) {
      if (!live) return;
      if (byClock) { if (clock - lastBell < 2.5) return; }
      lastBell = clock;
      for (let i = 0; i < n; i++) NOTES.forEach((nn, j) => audio.note('bell', nn, { len: 1.6, gain: NOTE_GAIN[j] * 0.7, delay: i * 1.3 }));
    },
    /** A few quick wing beats. */
    flap() {
      if (!live) return;
      for (let i = 0; i < 4; i++) audio.play('ct_flap', { gain: 0.35, delay: i * 0.09, pitch: 0.9 + Math.random() * 0.3 });
    },
    dispose() { stopAll(0.02); live = false; audio.dispose?.(); },
  };
}
