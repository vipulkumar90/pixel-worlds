// Orbital Station ambient sound: procedural only (pixelcore synth beds, voices and a step sequencer), no audio files.
// The world starts silent. setOn(true) runs from a user gesture: it unlocks the AudioContext inside that call.
import { createSequencer } from '../../engine/pixelcore.js';

const DAY_PAD = ['A2', null, null, null, 'E3', null, null, null, 'C#3', null, null, null, 'E3', null, null, null];
const NIGHT_PAD = ['A1', null, null, null, null, null, null, null, 'E2', null, null, null, null, null, 'Bb1', null];
const DAY_BELL = ['A5', null, null, 'E5', null, null, null, null, 'C#6', null, null, null, null, 'B5', null, null];
const NIGHT_BELL = ['E6', null, null, null, null, null, null, null, null, 'Bb5', null, null, null, null, null, null];

const K = 2.8;   // master trim: renders to about -18 dBFS RMS, peaks under -3
export function createStationSound(realAudio) {
  const audio = {
    sfxLoop: (e) => realAudio.sfxLoop(e.gain === undefined ? e : { ...e, gain: e.gain * K }),
    note: (v, n, o) => realAudio.note(v, n, { ...o, gain: o.gain * K }),
    play: (id, o) => realAudio.play(id, { ...o, gain: o.gain * K }),
    setLowpass: (...a) => realAudio.setLowpass(...a), setMuted: (m) => realAudio.setMuted(m), unlock: () => realAudio.unlock(),
    stopLoops: (f) => realAudio.stopLoops(f), dispose: () => realAudio.dispose(),
  };
  audio.setMuted(true);
  let frame = 0, on = false, seq = null, seqNight = -1, t = 0, rs = 0x5eed1, lp = 0;
  const rnd = () => ((rs = (rs * 1664525 + 1013904223) >>> 0) / 4294967296);
  const held = new Map();                       // keyed loop -> ticks left before it stops
  const nxt = { beep: 300, blip: 700, bubble: 120, drip: 0, lp: 0 };
  let prevMoving = false;

  const loop = (key, id, gain, x, y, fade) => audio.sfxLoop({ id, key, gain, x, y, fade });
  // a keyed loop that lives while its cause keeps renewing it; position refreshed every 6 ticks
  const hold = (key, id, gain, x, y, ticks) => { if (!held.has(key) || frame % 6 === 0) loop(key, id, gain, x, y); held.set(key, ticks); };
  const bed = (night) => {
    const g = Math.sin(t * 0.21) * 0.5 + 0.5;   // slow drift: two hum levels beat against each other
    loop('hum', 'hum_lifesupport', (0.95 - 0.4 * night) * (0.85 + 0.15 * g), undefined, undefined);
    loop('vent', 'wind_ventilation', 0.55 * (0.7 + 0.3 * (1 - g)) * (1 - 0.35 * night), undefined, undefined);
    loop('tank', 'water_tank', 0.5, 910, 150);
  };

  /** @param {{ night: number, weather: string, cam: number, bot: any, shutter: number, goal: number, jets: any[] }} s */
  function update(s) {
    if (!on) return;
    t += 1 / 60; frame++;
    const night = s.night > 0.5 ? 1 : 0;
    if (night !== seqNight) {
      seqNight = night;
      seq = createSequencer({ bpm: night ? 40 : 52, stepsPerBeat: 2, start: t, tracks: [
        { voice: 'pad', steps: night ? NIGHT_PAD : DAY_PAD, len: night ? 8 : 6, gain: night ? 0.5 : 0.42 },
        { voice: 'bell', steps: night ? NIGHT_BELL : DAY_BELL, len: 2, gain: night ? 0.07 : 0.1 },
      ] });
    }
    seq.update(t, audio);
    if ((nxt.lp -= 1) <= 0) { nxt.lp = 90; lp = 1500 + 900 * Math.sin(t * 0.07) - 650 * s.night; audio.setLowpass(lp, 1.5); bed(s.night); }
    // console beeps and the holo panel's idle chirp
    if (--nxt.beep <= 0) {
      nxt.beep = 200 + rnd() * 420;
      const f = ['E6', 'A6', 'B6', 'C#7'][Math.floor(rnd() * 4)];
      audio.note('lead', f, { len: 0.05, gain: 0.05 });
      if (rnd() < 0.4) audio.note('lead', f, { len: 0.05, gain: 0.04, delay: 0.12 });
    }
    // bot: servo whirr while it rolls, welding crackle while it works
    const b = s.bot, rolling = b.wait === 0, welding = b.task === 1 && b.wait > 0;
    if (rolling) hold('servo', 'machine_servo', 0.4, b.x, b.y - 18, 8);
    if (welding && b.wait % 7 === 0) hold('weld', 'fire_weld', 0.5, b.x, b.y - 20, 14);
    // steam: a hiss while any vent jet is active
    s.jets.forEach(({ jet, x, y }, i) => { if (jet.on && jet.state === 2) hold('jet' + i, 'rain_steam', 0.4, x, y, 10); });
    if (s.weather === 'mist') loop('mist', 'rain_coolant_mist', 0.28, undefined, undefined);
    else if (s.weather === 'rain') {
      loop('sprinkler', 'rain_sprinkler', 0.4, undefined, undefined);
      if (--nxt.drip <= 0) { nxt.drip = 4 + rnd() * 10; audio.play('drip_sprinkler', { gain: 0.1, pitch: 0.9 + rnd() * 0.7, x: s.cam + rnd() * 640, y: 300 }); }
    }
    if (s.weather !== 'mist') audio.sfxLoop({ id: 'x', key: 'mist', on: false });
    if (s.weather !== 'rain') audio.sfxLoop({ id: 'x', key: 'sprinkler', on: false });
    // blast shutter: motor while it moves, a thunk when it seats
    const moving = s.shutter !== s.goal * 8;
    if (moving) hold('shutter', 'machine_shutter', 0.5, 670, 120, 6);
    else if (prevMoving) audio.play('hit_shutter', { gain: 0.18, pitch: 0.5, x: 670, y: 120 });
    prevMoving = moving;
    // fish tank bubbles
    if (--nxt.bubble <= 0) {
      nxt.bubble = 50 + rnd() * 150;
      for (let i = 0, n = 1 + Math.floor(rnd() * 3); i < n; i++) audio.play('drip_bubble', { gain: 0.14, pitch: 1.6 + rnd() * 1.2, delay: i * 0.09, x: 910, y: 150 });
    }
    for (const [k, left] of held) {
      if (left <= 1) { audio.sfxLoop({ id: 'x', key: k, on: false, fade: 0.25 }); held.delete(k); } else held.set(k, left - 1);
    }
  }

  return {
    update,
    /** pointer hotspot hit: 'bot' | 'console' | 'vent' | 'tank' | 'shutter' */
    tap(kind) {
      if (!on || !kind) return;
      if (kind === 'bot') { audio.note('lead', 'E6', { len: 0.07, gain: 0.12 }); audio.note('lead', 'A6', { len: 0.09, gain: 0.12, delay: 0.1 }); }
      else if (kind === 'console') { audio.note('bell', 'E6', { len: 0.1, gain: 0.18 }); audio.note('bell', 'B6', { len: 0.14, gain: 0.16, delay: 0.08 }); audio.note('bell', 'E7', { len: 0.2, gain: 0.12, delay: 0.16 }); }
      else if (kind === 'tank') for (let i = 0; i < 4; i++) audio.play('drip_bubble', { gain: 0.16, pitch: 1.5 + i * 0.3, delay: i * 0.07, x: 910, y: 150 });
    },
    setOn(v) {
      if (v === on) return;
      on = v;
      if (v) { audio.setMuted(false); audio.unlock(); seqNight = -1; nxt.lp = 0; }
      else { audio.stopLoops(0.12); audio.setMuted(true); held.clear(); }
    },
    dispose() { on = false; audio.stopLoops(0.05); audio.dispose(); },
  };
}
