// @ts-check
// Clocktower: the inside of a clock tower at dusk. One scene (640x360), 8 depth planes, six turning gears, a bell,
// a pendulum, a lever, a keeper who climbs a ladder to oil a gear, pigeons, bats, lamps, light shafts, dust,
// rain through the open arch window and mist. The picture is gen-plan.mjs -> plan.json (blockoutScene) plus the
// movers and creatures below.
import plan from './plan.json' with { type: 'json' };
import {
  createApp, setFrame, withUrlEnv, STEP, bakeScene, blockoutScene, buildPalette, registerPalette, hexToLinear,
  createWind, createLife, createField, createPart, createWarp, liftArt, blendEnv, rampFrom, mixRamps, Z,
  createBiped, stridePhase, createCritters, createParticles, defineEmitters, createAmbience, createWeather,
  createCollider, createCloudDrift, createToneClock, Plate, skyGradient, makeStyle, loopBlink, loopSway,
} from '../../engine/pixelcore.js';
import { nightEnv, hourToNight, lampLevel } from '../../shared/daynight';

const [W, H] = plan.size, S = setFrame(W, H);
const RAMP = /** @type {Record<string, number[]>} */ (plan.palette.ramps);
const SOFT_FROM = 6;   // lamps from this index on are wall glows (face, panes): soft lights
const B = blockoutScene(plan, { view: [W, H], figures: false, spare: 84 });

// ---- palette: the plan's colours + moonlit versions of the big materials + the figures' ramps --------------------
const SKIN = rampFrom([0x2c1810, 0x6e4030, 0xb07858, 0xdcaa84, 0xf6dcc0], 5);
const COAT = rampFrom([0x14202a, 0x28404a, 0x3e5e66, 0x6a8a88], 5);
const TROU = rampFrom([0x1a1410, 0x3a2c24, 0x5a483a], 4);
const HAIR = rampFrom([0x1a1414, 0x4a4040, 0x7a706a], 4);
const PIG = [0x4a4a5c, 0x8a8aa0, 0xd8c8d8];
const BAT = [0x1a1620, 0x2c2638, 0x5a4a60];
const DAYC = rampFrom([0x5e7aa4, 0xa0b8cc, 0xe8eadc], 7), DUSKC = rampFrom([0x2e2552, 0x8a4a68, 0xf6b070], 7), NIGHTC = rampFrom([0x080a18, 0x141a38, 0x2c3458], 7);
const MIST = rampFrom([0x5a4a66, 0x9a8a98, 0xd8c0b0], 4);
const MOTE = [0xd8a860, 0xf4d090, 0xfff0c8];
const RAINC = [0x9aa8c8, 0xd0d8ee];
const MOON = [0.38, 0.5, 1.0];
const moonLit = mixRamps([RAMP.glow, RAMP.brick, RAMP.timber, RAMP.iron, RAMP.stone], [MOON.map((c) => c * 0.8)], { fill: [0.05, 0.06, 0.1], steps: 4 });
registerPalette('plan', buildPalette({ colors: B.colors, ramps: [SKIN, COAT, TROU, HAIR, DAYC, DUSKC, NIGHTC, MIST, MOTE, RAINC, PIG, BAT, ...moonLit] }));

// ---- light: three envs (noon, dusk = the plan's, night); blended by the hour -------------------------------------
const base = withUrlEnv(B.stack.apply({ ...B.env, palette: 'plan', bloom: { halo: 0 }, lights: { dither: 0.02 } }));
const dusk = base;
const noon = structuredClone(dusk);
const night = /** @type {any} */ (nightEnv(dusk));
const sunOf = (/** @type {any} */ e) => e.sun || (e.sun = { color: [1, 0.7, 0.5], intensity: 1.4 });
if (dusk.sun) {
  sunOf(noon).color = [1, 0.86, 0.66]; sunOf(noon).intensity = dusk.sun.intensity * 1.2;
  sunOf(night).color = MOON; sunOf(night).intensity = dusk.sun.intensity * 0.7;
}
// dust shafts from the open arch window, frozen in the far layers (same shape in every env)
const shaftsOf = (/** @type {any} */ e, /** @type {number[]} */ c, /** @type {number} */ k) => { e.shafts = { mode: 'parallel', dir: [0.5, 0.86], color: c, intensity: k, levels: 2, streak: { contrast: 0.25 }, sky: 0, glowWeight: 0 }; };
shaftsOf(dusk, [1, 0.62, 0.34], 0.3); shaftsOf(noon, [1, 0.8, 0.5], 0.36); shaftsOf(night, [0.3, 0.4, 0.9], 0.2);
const env = blendEnv({}, dusk, night, 0);
const tmp = blendEnv({}, noon, dusk, 0);

// ---- lamps -------------------------------------------------------------------------------------------------------
const LAMPS = B.lamps.map((l, i) => {
  const o = { name: `lamp${i}`, ...l, color: hexToLinear(l.color), kind: 'point' };
  return i >= SOFT_FROM ? { ...o, soft: true, intensity: i === SOFT_FROM ? 0.55 : 0.4 } : o;
});
const lampOn = LAMPS.map(() => 1), lampSet = LAMPS.map(() => 1), baseI = LAMPS.map((l) => l.intensity ?? 1);

// ---- time ---------------------------------------------------------------------------------------------------------
/** 0 noon · 1 dusk · 2 night, from the hour (for the sky keys) @param {number} h */
function skyKey(h) {
  h = ((h % 24) + 24) % 24;
  const ss = (/** @type {number} */ a, /** @type {number} */ b, /** @type {number} */ x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  if (h < 4.5) return 2;
  if (h < 6.5) return 2 - ss(4.5, 6.5, h);
  if (h < 9) return 1 - ss(6.5, 9, h);
  if (h < 16) return 0;
  if (h < 18.5) return ss(16, 18.5, h);
  if (h < 21) return 1 + ss(18.5, 21, h);
  return 2;
}

// ---- the sky, painted as tone indices for three keys, recoloured by a clock ------------------------------------
/** @type {any} */ let SKYCLOCK = null;
const SKYKEYS = /** @type {any[]} */ ([]);
const skyStage = { name: 'sky keys', paint(/** @type {any} */ ctx) {
  const idx = [1, 2, 3, 4, 5, 6, 7];
  const plate = (/** @type {number} */ gy) => { const P = new Plate(W, H); skyGradient(P, 0, 0, W, H, idx, { seam: 5, warp: 6, glow: { x: 150, y: gy, r: 220, ry: 120, steps: 2, toward: 'end' }, seed: ctx.seed }); return P; };
  const A = plate(60), Bp = plate(170);
  A.flush(ctx.layers.sky, DAYC, { despeckle: false });
  SKYKEYS.length = 0; SKYKEYS.push({ plate: A, colors: DAYC }, { plate: Bp, colors: DUSKC }, { plate: Bp, colors: NIGHTC });
} };

// ---- the scene -----------------------------------------------------------------------------------------------------
const FACE = { x: 408, y: 134 };
const rampTurn = /** @type {any[]} */ ([]);
/** gear speeds, deg/s (meshing neighbours turn opposite ways, speed by 1/teeth) @type {Record<string, number>} */
const OMEGA = { g1: 6, g7: -15, g3: 9, g4: -11.25, g5: -7, g8: 14 };
/** teeth and spokes: the art repeats every 360 / gcd degrees */
const SYM = { g1: 6, g7: 1, g3: 2, g4: 2, g5: 1, g8: 2 };

/** @type {any} */ let M = null;
const state = { hour: plan ? 18 : 18, night: 0, weather: 'clear', spin: 0, bell: 0, bellSwing: 0, lever: 0, t: 0, tick: 0, clockMin: -1 };
const KEEP = { x: 110, y: 304, turn: 1, legs: 'stand', hands: [NaN, NaN, NaN, NaN], oil: 0 };
// the keeper's day: [duration s, (u, out) => void]
const lerp = (/** @type {number} */ a, /** @type {number} */ b, /** @type {number} */ u) => a + (b - a) * u;
const ROUTE = [
  [3, (/** @type {number} */ u, /** @type {any} */ o) => { o.x = 110; o.y = 304; o.turn = 1; o.legs = 'stand'; }],
  [4, (u, o) => { o.x = lerp(110, 157, u); o.y = 304; o.turn = 1; o.legs = 'walk'; }],
  [8, (u, o) => { o.x = 157; o.y = lerp(304, 200, u); o.turn = 1; o.legs = 'climb'; }],
  [7, (u, o) => { o.x = 157; o.y = 200; o.turn = -1; o.legs = 'oil'; }],
  [8, (u, o) => { o.x = 157; o.y = lerp(200, 304, u); o.turn = 1; o.legs = 'climb'; }],
  [5, (u, o) => { o.x = lerp(157, 292, u); o.y = 304; o.turn = 1; o.legs = 'walk'; }],
  [3, (u, o) => { o.x = 292; o.y = 304; o.turn = 1; o.legs = 'lever'; }],
  [5, (u, o) => { o.x = lerp(292, 372, u); o.y = 304; o.turn = 1; o.legs = 'walk'; }],
  [4, (u, o) => { o.x = 372; o.y = 304; o.turn = 1; o.legs = 'stand'; }],
  [6, (u, o) => { o.x = lerp(372, 110, u); o.y = 304; o.turn = -1; o.legs = 'walk'; }],
];
const ROUTE_T = ROUTE.reduce((a, r) => a + /** @type {number} */ (r[0]), 0);
let leverFired = false;
/** @type {() => void} */ let weatherHook = () => {};

/** @param {any} baked @param {any} events */
function createMovers(baked, events) {
  const wind = createWind({ x: S.len(10), gust: S.len(16), seed: B.seed });
  const ps = createParticles({ capacity: 600, seed: B.seed });
  const EM = defineEmitters(ps, { dust: { colors: MOTE }, drip: { colors: RAINC }, splash: { colors: RAINC } });
  const col = createCollider({ rects: [[0, 304, W, 56], [0, 0, 36, 16], [84, 0, W - 84, 16], [536, 152, 104, 8]] });
  const life = createLife({ wind, particles: ps, collider: col, emit: EM, events, view: [W, H], seed: B.seed, layers: B.stack });
  const air = life.add(createField('wind', { amp: S.len(3) }));
  /** @type {any[]} */ const turns = [];
  /** @type {Record<string, any>} */ const parts = {};
  for (const m of B.motion) {
    const layer = baked.buffers[m.layer], plane = B.stack.planes.find((/** @type {any} */ p) => p.name === m.layer), [x, y, w, h] = m.box;
    if (!layer) continue;
    const on = { layer, name: m.layer, ...(plane ? { plane } : {}) };
    const id = m.shape.replace(/Rim$/, '');
    if (m.op === 'turn') {
      const sym = /** @type {any} */ (SYM)[id] || 1, NA = Math.max(12, Math.round(60 / sym));
      const part = life.add(createPart({ ...on, art: liftArt(layer, x, y, w, h), x: x + (w >> 1), y: y + (h >> 1), pivot: [w >> 1, h >> 1], angles: NA }));
      turns.push({ id, part, period: 360 / sym, ang: 0 });
    } else if (m.op === 'warp') life.add(createWarp({ ...on, x, y, w, h, field: air, pin: 'top', amp: m.amp }));
    else if (m.op === 'cycle') {
      const pivot = m.shape === 'bell' ? [(w >> 1), 0] : m.shape === 'pendBob' ? [3 + 1, 0] : [Math.round(w * 0.75), h - 1];
      let bx = x, by = y, bw = w, bh = h;
      if (m.shape === 'pendBob') { by = 208; bh = 306 - 208; bx = 456; bw = 30; }   // rod + bob + housing hook
      const art = liftArt(layer, bx, by, bw, bh);
      const px = m.shape === 'pendBob' ? 470 - bx : pivot[0], py = m.shape === 'pendBob' ? 0 : pivot[1];
      parts[m.shape] = life.add(createPart({ ...on, art, x: bx + px, y: by + py, pivot: [px, py], angles: 48 }));
    }
  }
  // pigeons on the gallery rail and the yoke beam; bats under the top beam
  const pigeons = life.add(createCritters({ spots: [[548, 126], [560, 126], [602, 126], [246, 60], [208, 60]], preset: 'birds', colors: PIG, scare: 40 }));
  const bats = life.add(createCritters({ spots: [[300, 30], [312, 30], [492, 30]], preset: 'bats', perch: 'none', colors: BAT, scare: 30 }));
  // dust motes in the window beam and round the lamps
  const amb = life.add(createAmbience(ps, [
    { source: 'view', emit: 'dust', colors: MOTE, rate: 4 },
    { source: 'light', x: 130, y: 150, emit: 'dust', colors: MOTE, rate: 2 },
    { source: 'light', x: 268, y: 281, emit: 'dust', colors: MOTE, rate: 1 }]));
  return { wind, ps, col, life, air, turns, parts, pigeons, bats, amb, EM, weather: /** @type {any} */ (null), mist: /** @type {any[]} */ ([]) };
}

/** @param {any} app */
const scene = (app) => {
  const keeper = { R: createBiped({ H: 34, skin: SKIN, top: COAT, legs: TROU, hair: HAIR, outline: 0x0c0a10, belt: true, hairLen: 0.1, name: 'keeper' }) };
  const pose = keeper.R.pose;
  const kout = { x: 110, y: 304, turn: 1, legs: 'stand' };
  let stride = 0, px0 = 110, py0 = 304;
  const hs = makeStyle({ z: 0.5, occ: 0, emis: 0, outline: null, shade: 'flat' });

  const setWeatherKits = () => {
    if (!M) return;
    if (M.weather) { M.life.remove(M.weather); M.weather = null; }
    for (const k of M.mist) M.life.remove(k);
    M.mist = [];
    if (state.weather === 'rain') M.weather = M.life.add(createWeather(M.ps, { kind: 'rain', density: 0.9, colors: RAINC, collider: M.col, view: [W, H], lit: false }));
    if (state.weather === 'mist') {
      for (const [y, h, sp, pl] of /** @type {any[]} */ ([[196, 70, 3, null], [250, 60, -4, null], [120, 80, 2, null]]))
        M.mist.push(M.life.add(createCloudDrift({ x: 0, y, w: W, h, count: 6, speed: sp, kind: 'wisp', colors: MIST.slice(1), size: [60, 140] })));
    }
  };

  weatherHook = setWeatherKits;
  const step = (/** @type {number} */ dt) => {
    if (dt > 0) { state.tick++; state.t += dt; }
    const t = state.t;
    // gears: steady turn, sped up by the lever
    const mul = 1 + 5 * state.spin;
    for (const g of M.turns) {
      g.ang = (g.ang + (/** @type {any} */ (OMEGA)[g.id] ?? 6) * mul * dt) % (g.period || 360);
      const a = ((g.ang % g.period) + g.period) % g.period;
      g.part.turnTo(a);
    }
    state.spin = Math.max(0, state.spin - dt / 7);
    // bell: damped swing; lever; pendulum
    state.bellSwing += (state.bell - state.bellSwing) * 0 ; // (the swing itself is below)
    const tb = Math.max(0, state.bell);
    if (M.parts.bell) M.parts.bell.turnTo(Math.sin(t * 5.2) * 24 * tb);
    state.bell = Math.max(0, state.bell - dt / 5);
    if (M.parts.pendBob) M.parts.pendBob.turnTo(Math.sin((t / 2.4) * Math.PI * 2) * 5);
    if (M.parts.leverArm) M.parts.leverArm.turnTo(lerp(-16, 40, Math.min(1, state.lever)));
    // keeper
    const ph = t % ROUTE_T;
    let acc = 0;
    for (const [d, fn] of ROUTE) { if (ph < acc + /** @type {number} */ (d)) { /** @type {any} */ (fn)((ph - acc) / /** @type {number} */ (d), kout); break; } acc += /** @type {number} */ (d); }
    if (kout.legs === 'lever' && !leverFired && ph > 0) { leverFired = true; state.lever = 1; state.spin = 1; }
    if (kout.legs !== 'lever') leverFired = false;
    state.lever = kout.legs === 'lever' ? Math.min(1, state.lever + dt * 2) : Math.max(0, state.lever - dt * 0.4);
    const mv = Math.hypot(kout.x - px0, kout.y - py0);
    stride = stridePhase(stride, mv, 20);
    px0 = kout.x; py0 = kout.y;
    // creatures feel the keeper
    M.life.actor({ x: kout.x - 6, y: kout.y - 34, w: 12, h: 34 }, (kout.x - px0) * 60, 0);
    M.life.update(dt, scene.camera);
    M.ps.update(dt, M.col, M.wind.sample);
    // lamp flicker in held steps
    LAMPS.forEach((l, i) => {
      lampOn[i] += (lampSet[i] - lampOn[i]) * Math.min(1, dt * 6);
      const flick = i < SOFT_FROM ? 1 + 0.05 * Math.sin(Math.floor(t * 9 + i * 3) * 2.1 + i) : 1;
      let lv = i < SOFT_FROM ? lampLevel(state.night) : i === SOFT_FROM ? 0.5 + 0.5 * (1 - state.night * 0.5) : 1 - 0.65 * state.night;
      l.intensity = baseI[i] * lv * lampOn[i] * flick;
    });
    // pointer hotspots
    const p = app.input && app.input.pointer;
    if (p && p.pressed && p.x >= 0) tap(p.x, p.y);
  };

  function tap(/** @type {number} */ x, /** @type {number} */ y) {
    if (x > 200 && x < 260 && y > 70 && y < 130) { state.bell = 1; M.pigeons.scatter(230, 90, 140); M.bats.scatter(230, 60, 140); return; }
    if (x > 296 && x < 336 && y > 250 && y < 308) { state.lever = 1; state.spin = 1; return; }
    for (let i = 0; i < SOFT_FROM; i++) if (Math.hypot(x - LAMPS[i].x, y - LAMPS[i].y) < 14) { lampSet[i] = lampSet[i] > 0.5 ? 0 : 1; return; }
    for (const [hx, hy] of [[548, 126], [560, 126], [602, 126], [246, 60], [208, 60]]) if (Math.hypot(x - hx, y - hy) < 16) { M.pigeons.scatter(hx, hy, 70); return; }
  }

  const drawHands = (/** @type {any} */ r) => {
    const hh = state.hour, hr = (hh % 12) + ((hh * 60) % 60) / 60 * 0, mn = (hh % 1) * 60;
    const aMin = (mn / 60) * Math.PI * 2, aHr = ((hh % 12) / 12) * Math.PI * 2;
    const b = r.batch;
    b.style(hs);
    const hand = (/** @type {number} */ a, /** @type {number} */ len, /** @type {number} */ wd, /** @type {number} */ col, /** @type {number} */ tail) => {
      const sx = Math.sin(a), sy = -Math.cos(a), nx = -sy, ny = sx;
      const tx = FACE.x + sx * len, ty = FACE.y + sy * len, mx = FACE.x + sx * len * 0.78, my = FACE.y + sy * len * 0.78;
      b.poly([[FACE.x - sx * tail + nx * wd * 0.6, FACE.y - sy * tail + ny * wd * 0.6], [mx + nx * wd * 0.5, my + ny * wd * 0.5], [tx, ty], [mx - nx * wd * 0.5, my - ny * wd * 0.5], [FACE.x - sx * tail - nx * wd * 0.6, FACE.y - sy * tail - ny * wd * 0.6]], col);
    };
    hand(aHr, 52, 5, RAMP.ink[2], 12);
    hand(aMin, 80, 3.5, RAMP.ink[1], 16);
    b.circle(FACE.x, FACE.y, 5, RAMP.brass[2]);
  };

  const scene = {
    camera: { x: 0, y: 0 },
    enter() {
      const baked = bakeScene({ layers: B.stack.layers, stages: [...B.stages, skyStage], view: [W, H], size: B.size, seed: B.seed });
      app.renderer.setEnvironment(env);
      app.renderer.preloadPalette('plan');
      app.setLayers(baked);
      SKYCLOCK = createToneClock(baked.buffers.sky, SKYKEYS, { sweep: 0.8, dir: 'down' });
      M = createMovers(baked, app.events);
      setWeatherKits();
      step(0);
    },
    update() { step(STEP); },
    /** @param {number} t */
    time(t) { M.life.reset(); state.t = 0; state.tick = 0; for (let i = 0, n = Math.round(t / STEP); i < n; i++) step(STEP); step(0); },
    /** @param {any} r */
    render(r) {
      if (SKYCLOCK && state.skyU !== undefined && SKYCLOCK.set(state.skyU)) r.updateLayerRect('sky', 0, SKYCLOCK.y0, W, SKYCLOCK.y1 - SKYCLOCK.y0);
      M.life.draw(r.batch, 0, r.camera);
      drawHands(r);
      // keeper
      pose.legs = kout.legs === 'walk' || kout.legs === 'climb' ? 'walk' : 'stand';
      pose.stride = stride; pose.turn = kout.turn;
      pose.breath = loopSway(r.time, 8, 2); pose.blink = loopBlink(r.time, 8, 3, 2);
      const t = state.t;
      if (kout.legs === 'climb') { pose.hands[0] = 5; pose.hands[1] = 34 * 0.82 + 3 * Math.sin(stride * 6.28); pose.hands[2] = 5; pose.hands[3] = 34 * 0.7 - 3 * Math.sin(stride * 6.28); pose.bow = 0.05; }
      else if (kout.legs === 'oil') { pose.hands[0] = 12; pose.hands[1] = 34 * 0.62 + 1.5 * Math.sin(t * 5); pose.hands[2] = 9; pose.hands[3] = 34 * 0.55; pose.bow = 0.08; }
      else if (kout.legs === 'lever') { pose.hands[0] = 11; pose.hands[1] = 34 * 0.5 - 4 * state.lever; pose.hands[2] = NaN; pose.hands[3] = NaN; pose.bow = 0.1; }
      else { pose.hands[0] = pose.hands[1] = pose.hands[2] = pose.hands[3] = NaN; pose.bow = 0; }
      keeper.R.build();
      keeper.R.draw(r, Math.round(kout.x), Math.round(kout.y));
      M.life.draw(r.batch, 1);
      M.ps.drawInto(r.batch, r.fx, M.amb.styles);
      M.life.drawFx(r.fx);
      M.life.lights(r);
      for (const l of LAMPS) r.addLight(l);
      // keeper's lantern
      r.addLight({ name: 'keeper', x: Math.round(kout.x + kout.turn * 7), y: Math.round(kout.y - 16), radius: 44, color: hexToLinear(0xffb870), kind: 'point', intensity: 0.55 * lampLevel(state.night) });
      // stars and moon in the open window, at night
      if (state.night > 0.5) {
        r.fx.style({ blend: 'add', lit: false, gain: 1, z: Z.SKY });
        for (const [sx, sy, big] of /** @type {number[][]} */ ([[48, 40, 1], [70, 34, 0], [58, 66, 0], [74, 82, 1], [44, 96, 0], [66, 100, 0]])) r.fx.rect(sx, sy, 1, 1, 0xdde4ff, big ? 0.9 : 0.5);
      }
    },
    inspect: () => ({ warnings: [...B.warnings, ...(M ? M.life.warnings : [])], lamps: LAMPS.length, motion: B.motion.length, life: M ? { ...M.life.stats } : null }),
    boxes: () => [{ name: 'keeper', role: 'hero', x: Math.round(kout.x) - 8, y: Math.round(kout.y) - 36, w: 16, h: 38 }],
  };
  return scene;
};

/** World contract (src/shared/types.ts): mount(canvas, opts) -> handle. */
export async function mount(canvas, opts = {}) {
  let paused = false;
  const apply = (/** @type {number} */ hour) => {
    state.hour = hour; state.night = hourToNight(hour);
    const d = Math.min(1, Math.max(0, (hour - 11) / 7));   // noon -> dusk
    blendEnv(tmp, noon, dusk, hour >= 11 && hour < 19 ? d : hour < 11 ? 0 : 1);
    blendEnv(env, tmp, night, state.night);
    /** @type {any} */ (state).skyU = skyKey(hour);
  };
  apply(opts.hour ?? 18);
  state.weather = opts.weather ?? 'clear';
  const app = await createApp({ canvas, width: W, height: H, seed: B.seed, rendererOptions: { depth: B.stack.depth }, scenes: { main: scene }, initial: 'main' });
  app.renderer.setEnvironment(env);
  app.renderer.setAutoQuality?.(opts.quality !== 'high');
  const px = /** @type {any} */ (globalThis).__px;
  if (px) { px.life = () => (M ? M.life.stats : null); px.lights = () => LAMPS; }
  app.start();
  return {
    size: [W, H],
    setTime(hour) { apply(hour); },
    setWeather(w) { state.weather = w; weatherHook(); },
    setQuality(q) { app.renderer.setAutoQuality?.(q === 'auto'); if (q !== 'auto') app.renderer.setQuality?.(q); },
    pause(on) { paused = on; px?.pause?.(on); },
    isPaused: () => paused,
    destroy() { app.stop(); },
  };
}
