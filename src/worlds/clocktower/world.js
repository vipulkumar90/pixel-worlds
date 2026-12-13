// @ts-check
// Clocktower: the inside of a clock tower at dusk. One scene (640x360), 8 depth planes, six turning gears, a bell,
// a pendulum, a lever, a keeper who climbs a ladder to oil a gear, pigeons, bats, lamps, light shafts, dust,
// rain through the open arch window and mist. The picture is gen-plan.mjs -> plan.json (blockoutScene) plus the
// movers and creatures below.
import plan from './plan.json' with { type: 'json' };
import {
  createApp, setFrame, withUrlEnv, STEP, bakeScene, blockoutScene, buildPalette, registerPalette, hexToLinear,
  createWind, createLife, createField, createPart, createWarp, liftArt, blendEnv, rampFrom, mixRamps, Z,
  createBiped, stridePhase, shapeOf, formOf, materialOf, paintSurface, createParticles, defineEmitters, createAmbience, veilTones,
  createCollider, createToneClock, Plate, skyGradient, makeStyle, loopBlink, loopSway,
} from '../../engine/pixelcore.js';
import { createClockSound } from './sound.js';
import { nightEnv, hourToNight, lampLevel } from '../../shared/daynight';

const [W, H] = plan.size, S = setFrame(W, H);
const RAMP = /** @type {Record<string, number[]>} */ (plan.palette.ramps);
const SOFT_FROM = 8;   // lamps from this index on are wall glows (face, panes): soft lights
const B = blockoutScene(plan, { view: [W, H], figures: false, spare: 84, paint: { shapeOf, formOf, materialOf, paintSurface } });
// ---- camera: the scene is wider than the view; drag / swipe / arrows pan it. Planes scroll at their own parallax.
const SCENE_W = B.size[0];
const CAM = { x: 0, y: 0, vx: 0 };
const PAN = { min: 0, max: Math.max(0, SCENE_W - W) };
/** scroll factor of each layer (the play layer is 'surface') @type {Record<string, number>} */
const PAR = { surface: 1, fore: 1.1, ...Object.fromEntries(B.stack.planes.map((/** @type {any} */ p) => [p.name, p.parallax])) };
/** layer px -> world px: a layer scrolls at its own parallax, drawn art (batch, lights, fx) is placed in world px (liveFromLayer) */
const wl = (/** @type {number} */ lx, /** @type {number} */ par) => lx + Math.floor(CAM.x) - Math.floor(CAM.x * par);
const clampCam = (/** @type {number} */ x) => Math.max(PAN.min, Math.min(PAN.max, x));

// ---- palette: the plan's colours + moonlit versions of the big materials + the figures' ramps --------------------
const SKIN = rampFrom([0x5a3a2c, 0x9a6a50, 0xd8a47c, 0xf6d4b0, 0xffecd4], 5);
const COAT = rampFrom([0x1c3448, 0x3e6a88, 0x78a8b8, 0xc4e0dc], 5);
const TROU = rampFrom([0x3a4a6a, 0x7a90b8, 0xc4d4ec], 4);
const APRON = rampFrom([0x6a5a48, 0x9a8468, 0xd0bc98, 0xf0e4c8], 5);
const KH = 46;
const COAT2 = rampFrom([0x6a3a30, 0xb4705a, 0xe0a088, 0xf8d4bc], 5), HAIR2 = rampFrom([0x5a3a2a, 0x8a6040, 0xc09866], 4);   // the apprentice
const HAIR = rampFrom([0x6a4a20, 0xb08840, 0xe8c870], 4);
const PIG = [0x4a4a5c, 0x8a8aa0, 0xd8c8d8], PIGN = 0x6a8a84, BEAK = 0xd8a070, EYE = 0x101018;
const BAT = [0x1a1620, 0x2c2638, 0x5a4a60];
// sky ramps: 1-7 the gradient, 8 far roofs, 9 near roofs and tower, 10 lit town windows
const DAYC = [...rampFrom([0x5e7aa4, 0xa0b8cc, 0xe8eadc], 7), 0x6a7c98, 0x3e4a64, 0x8a98ac];
const DUSKC = [...rampFrom([0x2e2552, 0x8a4a68, 0xf6b070], 7), 0x4a2c5a, 0x1c1030, 0xffc470];
const NIGHTC = [...rampFrom([0x080a18, 0x141a38, 0x2c3458], 7), 0x0e1428, 0x04060e, 0xffd890];
const MIST = rampFrom([0x3a2c44, 0x5e4a60, 0x8a7078], 4);
const MOTE = [0xd8a860, 0xf4d090, 0xfff0c8];
const RAINC = [0x9aa8c8, 0xd0d8ee];
const MISTC = 0xa88ea0;
const CAT = [0x241c2c, 0x4e4058, 0x8a7480, 0xc8a890];
const STEAM = [0x5a4a5e, 0x9a8494, 0xd8c4c0];
const MISTV = { levels: 3, cell: [56, 9], grain: 0.75, edge: 0.9, wrap: 8, seed: 1 };
const MOON = [0.38, 0.5, 1.0];
const moonLit = mixRamps([RAMP.glow, RAMP.brick, RAMP.timber, RAMP.iron, RAMP.stone], [MOON.map((c) => c * 0.8)], { fill: [0.05, 0.06, 0.1], steps: 4 });
registerPalette('plan', buildPalette({ colors: [...B.colors, ...veilTones([RAMP.brick[1], RAMP.brick[2], RAMP.timber[1], RAMP.timber[2], RAMP.iron[2], RAMP.stone[2], RAMP.stone[3]], MISTC, [0.16, 0.32, 0.5])], ramps: [SKIN, COAT, TROU, HAIR, COAT2, HAIR2, DAYC, DUSKC, NIGHTC, MIST, MOTE, RAINC, PIG, BAT, [PIGN, BEAK, EYE], STEAM, CAT, ...moonLit] }));

// ---- light: three envs (noon, dusk = the plan's, night); blended by the hour -------------------------------------
const base = withUrlEnv(B.stack.apply({ ...B.env, palette: 'plan', bloom: { halo: 0 }, lights: { dither: 0.005, wobble: 0.04 }, grade: { dither: 0.005 } }));
const dusk = base;
const noon = structuredClone(dusk);
const night = /** @type {any} */ (nightEnv(dusk));
const sunOf = (/** @type {any} */ e) => e.sun || (e.sun = { color: [1, 0.7, 0.5], intensity: 1.4 });
if (dusk.sun) {
  sunOf(noon).color = [1, 0.86, 0.66]; sunOf(noon).intensity = dusk.sun.intensity * 1.2;
  sunOf(night).color = [0.66, 0.74, 1.0];   // silvery moon: the whole glass dial reads one cool value sunOf(night).intensity = dusk.sun.intensity * 0.7;
}
// dust shafts from the open arch window, frozen in the far layers (same shape in every env)
for (const e of [dusk, noon, night]) delete e.shafts;
const env = blendEnv({}, dusk, night, 0);
const tmp = blendEnv({}, noon, dusk, 0);

// ---- lamps -------------------------------------------------------------------------------------------------------
const LAMPS = B.lamps.map((l, i) => {
  const o = { name: `lamp${i}`, ...l, color: hexToLinear(l.color), kind: 'point' };
  return i >= SOFT_FROM ? { ...o, soft: true, intensity: i === SOFT_FROM ? 0.55 : 0.4 } : o;
});
const FACE_WARM = hexToLinear(0xff9a48), FACE_COOL = hexToLinear(0x8aa4ff);
const LAMP0X = LAMPS.map((l) => l.x), LAMPPAR = LAMPS.map((l) => PAR[l.layer] ?? 1);   // layer px of each lamp and its layer's scroll
/** @type {null | { x: number, y: number, cam: number, moved: boolean }} */ let drag = null;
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
  const sw = ctx.layers.sky.w, sh = ctx.layers.sky.h;
  const plate = (/** @type {number} */ gy) => { const P = new Plate(sw, sh); skyGradient(P, 0, 0, sw, sh, idx, { seam: 5, warp: 6, glow: { x: 150, y: gy, r: 220, ry: 120, steps: 2, toward: 'end' }, seed: ctx.seed }); town(P); return P; };
  /** rooftops, a bell tower and lit windows of the town behind the second window (sky px) @param {any} P */
  const town = (P) => {
    const h1 = (/** @type {number} */ n) => ((Math.imul(n + 1, 2654435761) >>> 0) % 997) / 997;
    for (let i = 0, x = 430; x < sw; i++) { const wd = 16 + Math.round(h1(i) * 14), yb = 100 + Math.round(h1(i + 40) * 10), pk = 7 + Math.round(h1(i + 80) * 9); P.poly([x, yb, x + wd / 2, yb - pk, x + wd, yb, x + wd, 270, x, 270], 8); x += wd - 2; }
    P.poly([597, 270, 597, 84, 609, 84, 609, 270], 9); P.poly([595, 84, 603, 58, 611, 84], 9); P.ellipse(603, 98, 3, 3, 10);
    for (let i = 0, x = 440; x < sw; i++) { const wd = 22 + Math.round(h1(i + 7) * 18), yb = 126 + Math.round(h1(i + 60) * 8), pk = 10 + Math.round(h1(i + 20) * 12); P.poly([x, yb, x + wd * 0.5, yb - pk, x + wd, yb, x + wd, 280, x, 280], 9); P.rect?.(x + 3, yb + 4, 2, 2, 10); for (let k = 0; k < 3; k++) if (h1(i * 3 + k + 5) > 0.35) { const wx = x + 3 + k * 6, wy = yb + 3 + Math.round(h1(i + k) * 6); P.hspan(wx, wx + 1, wy, 10); P.hspan(wx, wx + 1, wy + 1, 10); } x += wd + 3; }
  };
  const A = plate(60), Bp = plate(170);
  A.flush(ctx.layers.sky, DAYC, { despeckle: false });
  SKYKEYS.length = 0; SKYKEYS.push({ plate: A, colors: DAYC }, { plate: Bp, colors: DUSKC }, { plate: Bp, colors: NIGHTC });
} };

// ---- the scene -----------------------------------------------------------------------------------------------------
const FACE = { x: 408, y: 134 };
// ---- creatures drawn here (the engine's critter kit is 8 px; these read at 1x) ----------------------------------
const hash = (/** @type {number} */ n) => ((Math.imul(n + 1, 2654435761) >>> 0) % 10007) / 10007;
/** pl: the layer the bird lives on (its x is in that layer's px) @type {{ k: string, x: number, y: number, i: number, t0: number, f: number, pl: string }[]} */
const BIRD = [
  ...[[548, 126], [562, 126], [602, 126], [246, 60], [208, 60]].map(([x, y], i) => ({ k: 'p', x, y, i, t0: -1e9, f: i % 2 ? -1 : 1, pl: 'gearsf' })),
  ...[[812, 160], [850, 160]].map(([x, y], i) => ({ k: 'p', x, y, i: i + 5, t0: -1e9, f: i ? -1 : 1, pl: 'surface' })),
  ...[[300, 30], [314, 30], [492, 30]].map(([x, y], i) => ({ k: 'b', x, y, i: i + 9, t0: -1e9, f: 1, pl: 'gearsf' })),
  ...[[760, 30], [980, 30]].map(([x, y], i) => ({ k: 'b', x, y, i: i + 12, t0: -1e9, f: 1, pl: 'gearsf' })),
];
const birdX = (/** @type {{ x: number, pl: string }} */ b) => b.x - Math.floor(CAM.x * PAR[b.pl]);   // where a perched bird is on screen
/** startle every bird within r px of (x, y); each leaves a beat apart */
/** @type {ReturnType<typeof createClockSound> | null} */ let snd = null;
let seeking = false;   // fast-forward in time(): no sound
function scatterBirds(x, y, r) { let n = 0; for (const b of BIRD) if (Math.hypot(birdX(b) - x, b.y - y) < r) { b.t0 = state.t + hash(b.i) * 0.5; n++; } if (n && !seeking) snd?.flap(); }   // x on screen
const OUT = 1.6, BACK = 2;
/** where a startled bird is: null = perched, else [x, y, flapping] (null pos = out of frame) @param {any} b @param {number} t */
function birdFlight(b, t) {
  const dt = t - b.t0;
  if (dt < 0) return null;
  const away = 4 + hash(b.i + 3) * 3, d = b.i % 2 ? -1 : 1;
  if (dt < OUT) { const u = dt / OUT; return [b.x + d * 260 * u * u, b.y - 20 - 150 * u + 40 * Math.sin(u * 9), true]; }
  if (dt < OUT + away) return [-99, -99, true];
  const u = (dt - OUT - away) / BACK;
  if (u < 1) { const e = 1 - u; return [b.x - d * 200 * e * e, b.y - 150 * e * e + 6 * Math.sin(u * 14) * e, u < 0.85]; }
  b.t0 = -1e9;
  return null;
}
/** gear speeds, deg/s (meshing neighbours turn opposite ways, speed by 1/teeth) @type {Record<string, number>} */
const OMEGA = { g1: 6, g7: -15, g3: 9, g4: -11.25, g5: -7, g8: 14, g9: 7, g10: -10.7, g12: 12, g13: -14 };
/** teeth and spokes: the art repeats every 360 / gcd degrees */
const SYM = { g1: 6, g7: 1, g3: 2, g4: 2, g5: 1, g8: 2, g9: 1, g10: 1, g11: 1, g12: 1, g13: 1 };

/** @type {any} */ let M = null;
const state = { hour: plan ? 18 : 18, night: 0, weather: 'clear', spin: 0, bell: 0, lever: 0, t: 0, tick: 0, clockMin: -1 };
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
function resetState() {
  state.t = 0; state.tick = 0; state.spin = 0; state.bell = 0; state.lever = 0; leverFired = false;
  for (const b of BIRD) b.t0 = -1e9;
  lampSet.fill(1); lampOn.fill(1);
}
/** @type {() => void} */ let weatherHook = () => {};

/** @param {any} baked @param {any} events */
function createMovers(baked, events) {
  const wind = createWind({ x: S.len(10), gust: S.len(16), seed: B.seed });
  const ps = createParticles({ capacity: 600, seed: B.seed });
  const EM = defineEmitters(ps, { dust: { colors: MOTE }, drip: { colors: RAINC }, splash: { colors: RAINC } });
  const col = createCollider({ rects: [[0, 304, SCENE_W, 56], [0, 0, 36, 16], [84, 0, SCENE_W - 84, 16], [536, 152, 104, 8]] });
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
      const pivot = m.shape === 'bell' ? [32, 4] : m.shape === 'pendBob' ? [3 + 1, 0] : [Math.round(w * 0.75), h - 1];
      let bx = x, by = y, bw = w, bh = h;
      if (m.shape === 'bell') { bx = 198; by = 72; bw = 64; bh = 62; }
      if (m.shape === 'pendBob') { by = 208; bh = 306 - 208; bx = 456; bw = 30; }   // rod + bob + housing hook
      const art = liftArt(layer, bx, by, bw, bh);
      const px = m.shape === 'pendBob' ? 470 - bx : pivot[0], py = m.shape === 'pendBob' ? 0 : pivot[1];
      parts[m.shape] = life.add(createPart({ ...on, art, x: bx + px, y: by + py, pivot: [px, py], angles: 48 }));
    }
  }
  // dust motes in the window beam and round the lamps
  const amb = life.add(createAmbience(ps, [
    { source: 'view', emit: 'dust', colors: MOTE, rate: 2 },
    { source: 'light', x: 130, y: 150, emit: 'dust', colors: MOTE, rate: 2 },
    { source: 'light', x: 268, y: 281, emit: 'dust', colors: MOTE, rate: 1 }]));
  return { wind, ps, col, life, air, turns, parts, amb, EM, weather: /** @type {any} */ (null) };
}

/** @param {any} app */
const scene = (app) => {
  const keeper = { R: createBiped({ H: KH, skin: SKIN, top: COAT, legs: TROU, hair: HAIR, over: APRON, outline: 0x0c0a10, belt: true, hairLen: 0.1, head: 0.26, name: 'keeper' }) };
  const pose = keeper.R.pose;
  const prentice = { R: createBiped({ H: KH - 4, skin: SKIN, top: COAT2, legs: TROU, hair: HAIR2, over: APRON, outline: 0x0c0a10, belt: true, hairLen: 0.05, head: 0.27, name: 'apprentice' }) };
  const AP = { x: 1008, y: 304 };   // at the workbench, on the play layer
  const kout = { x: 110, y: 304, turn: 1, legs: 'stand' };
  let stride = 0, px0 = 110, py0 = 304;
  const hs = makeStyle({ z: 0.5, occ: 0, emis: 0, outline: null, shade: 'flat' });

  let dripX = 0;
  const setWeatherKits = () => {
    if (!M) return;
    if (M.weather) { for (const e of M.weather) e.remove(); M.weather = null; }
    dripX = wl(58, PAR.back);   // the sill of the arch window, on the back layer
    if (state.weather === 'rain') M.weather = [M.ps.emitter(M.EM.drip, dripX - 8, 118), M.ps.emitter(M.EM.drip, dripX + 8, 118)];
  };

  weatherHook = setWeatherKits;
  const step = (/** @type {number} */ dt) => {
    if (dt > 0) { state.tick++; state.t += dt; }
    const t = state.t;
    snd?.step(dt, t, state.spin, state.weather, seeking);
    // gears: steady turn, sped up by the lever
    const mul = 1 + 5 * state.spin;
    for (const g of M.turns) {
      g.ang = (g.ang + (/** @type {any} */ (OMEGA)[g.id] ?? 6) * mul * dt) % (g.period || 360);
      const a = ((g.ang % g.period) + g.period) % g.period;
      g.part.turnTo(a);
    }
    state.spin = Math.max(0, state.spin - dt / 7);
    // bell: damped swing; lever; pendulum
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
    M.life.actor({ x: kout.x - 6, y: kout.y - KH, w: 14, h: KH }, (kout.x - px0) * 60, 0);
    M.life.update(dt, scene.camera);
    M.ps.update(dt, M.col, M.wind.sample);
    // lamp flicker in held steps
    LAMPS.forEach((l, i) => {
      lampOn[i] += (lampSet[i] - lampOn[i]) * Math.min(1, dt * 6);
      const flick = i < SOFT_FROM ? 1 + 0.05 * Math.sin(Math.floor(t * 9 + i * 3) * 2.1 + i) : 1;
      let lv = i < SOFT_FROM ? lampLevel(state.night) : i === SOFT_FROM ? 0.5 + 0.5 * (1 - state.night * 0.5) + state.night * 0.5 : 1 - 0.65 * state.night;
      l.intensity = baseI[i] * lv * lampOn[i] * flick;
      l.x = wl(LAMP0X[i], LAMPPAR[i]);
      if (i === SOFT_FROM) l.color = FACE_WARM.map((c, k) => c + (FACE_COOL[k] - c) * state.night);   // the dial: warm lamp-lit, cool moon-lit at night   // a lamp on a far layer scrolls with it
    });
    // pointer: drag / swipe pans the camera, a press that did not move is a tap on a hotspot
    const p = app.input && app.input.pointer;
    if (p) {
      if (p.pressed && p.x >= 0) drag = { x: p.x, y: p.y, cam: CAM.x, moved: false };
      if (drag && p.down) { const dx = p.x - drag.x; if (Math.abs(dx) > 5) drag.moved = true; if (drag.moved) CAM.x = clampCam(Math.round(drag.cam - dx)); }
      if (p.released && drag) { if (!drag.moved) tap(drag.x, drag.y); drag = null; }
    }
    CAM.x = clampCam(CAM.x + CAM.vx * dt); CAM.vx *= 0.9; if (Math.abs(CAM.vx) < 4) CAM.vx = 0;
    if (state.weather === 'rain' && M.weather && Math.abs(wl(58, PAR.back) - dripX) > 1) setWeatherKits();   // the sill drips follow the window
  };

  /** a tap at view px (x, y): hotspots sit on their own layer, so each is compared in screen px */
  function tap(/** @type {number} */ x, /** @type {number} */ y) {
    const bx = 230 - Math.floor(CAM.x * PAR.gearsf);   // the bell, on the gearsf layer
    if (Math.abs(x - bx) < 32 && y > 70 && y < 130) { state.bell = 1; snd?.bell(1); scatterBirds(bx, 90, 160); return; }
    if (x + CAM.x > 296 && x + CAM.x < 336 && y > 250 && y < 308) { state.lever = 1; state.spin = 1; return; }   // the lever, on the play layer
    for (let i = 0; i < SOFT_FROM; i++) if (Math.hypot(x - (LAMP0X[i] - Math.floor(CAM.x * LAMPPAR[i])), y - LAMPS[i].y) < 14) { lampSet[i] = lampSet[i] > 0.5 ? 0 : 1; return; }
    for (const b of BIRD) if (b.k === 'p' && Math.hypot(x - birdX(b), y - (b.y - 6)) < 16) { scatterBirds(birdX(b), b.y, 80); return; }
  }


  const drawBirds = (/** @type {any} */ r) => {
    const b = r.batch, t = state.t;
    // a bird is drawn at its layer's own depth (a little in front), so it scrolls with that layer
    const zOf = (/** @type {{ pl: string }} */ o) => o.pl === 'surface' ? Z.ACTOR + 0.02 : (B.stack.planes.find((/** @type {any} */ p) => p.name === o.pl)?.z ?? 0.7) - 0.03;
    for (const o of BIRD) {
      const fl = birdFlight(o, t), flap = Math.floor(t * 12 + o.i) % 2;
      if (o.k === 'p') {
        b.style(makeStyle({ z: zOf(o), occ: 0, emis: 0, outline: null, shade: 'flat' }));
        const f = o.f;
        let x = o.x, y = o.y, peck = 0;
        if (fl) { if (fl[0] < -50) continue; x = fl[0]; y = fl[1]; } else peck = Math.floor((t + o.i * 1.7) * 2) % 9 === 0 ? 2 : 0;
        x += wl(0, PAR[o.pl]);
        const air = !!fl;
        b.poly([[x - f * 4, y - 7], [x - f * 11, y - (air ? 6 : 4)], [x - f * 10, y - 2], [x - f * 3, y - 3]], PIG[0]);
        b.ellipse(x, y - 5, 6, 4, 0, PIG[1]);
        b.ellipse(x + f * 2, y - 4, 4, 2, 0, PIG[2]);
        if (air) b.poly([[x - f, y - 6], [x - f * 6, y - 6 - (flap ? 11 : -3)], [x - f * 8, y - 6 - (flap ? 8 : -1)], [x + f * 2, y - 5]], PIG[0]);
        else b.ellipse(x - f, y - 6, 4, 2.5, 0.3 * f, PIG[0]);
        b.circle(x + f * 6, y - 9 + peck, 2.6, PIG[1]);
        b.circle(x + f * 4, y - 7 + peck * 0.5, 1.8, PIGN);
        b.tri(x + f * 8, y - 9.5 + peck, x + f * 11, y - 8.5 + peck, x + f * 8, y - 8 + peck, BEAK);
        b.rect(x + f * 6, y - 10 + peck, 1, 1, EYE);
        if (!air) { b.rect(x - 1, y - 2, 1, 2, BEAK); b.rect(x + 2, y - 2, 1, 2, BEAK); }
      } else {
        b.style(makeStyle({ z: zOf(o), occ: 0, emis: 0, outline: null, shade: 'flat' }));
        let x = o.x, y = o.y, air = false;
        if (fl && fl[0] > -50) { x = fl[0]; y = fl[1]; air = true; }
        else if (fl) continue;
        else if (state.night > 0.55) { x = o.x + 90 * Math.sin(t * 0.55 + o.i * 2) ; y = 60 + 34 * Math.sin(t * 0.9 + o.i); air = true; }
        x += wl(0, PAR[o.pl]);
        if (air) {
          const up = flap ? 7 : -3;
          b.ellipse(x, y, 2.5, 3.5, 0, BAT[1]);
          b.poly([[x, y - 1], [x - 9, y - 2 - up], [x - 6, y + 2], [x - 2, y + 2]], BAT[0]);
          b.poly([[x, y - 1], [x + 9, y - 2 - up], [x + 6, y + 2], [x + 2, y + 2]], BAT[0]);
          b.rect(x - 2, y - 5, 1, 2, BAT[2]); b.rect(x + 1, y - 5, 1, 2, BAT[2]);
        } else {
          b.ellipse(x, y + 7, 3, 6, 0, BAT[1]);
          b.ellipse(x - 3, y + 7, 2, 5, 0.2, BAT[0]); b.ellipse(x + 3, y + 7, 2, 5, -0.2, BAT[0]);
          b.circle(x, y + 12, 2, BAT[2]);
          b.rect(x - 1, y, 2, 2, BAT[0]);
        }
      }
    }
  };

  const drawCat = (/** @type {any} */ r) => {
    const b = r.batch, t = state.t, x = 236, y = 304, a = (t % 14) > 11 ? 1 : 0;   // a stretch every 14 s
    b.style(makeStyle({ z: Z.ACTOR + 0.02, occ: 0, emis: 0, outline: null, shade: 'flat' }));
    const sw = Math.round(3 * Math.sin(t * 1.3)), tw = Math.floor(t * 3) % 2;
    b.line(x - 7, y - 4, x - 13 + sw, y - 8 - sw, 2, CAT[1]);
    b.line(x - 13 + sw, y - 8 - sw, x - 14 + sw * 2, y - 13 - sw, 2, CAT[1]);
    b.ellipse(x, y - 5, 8, 4.5 - a, 0, CAT[1]);
    b.ellipse(x - 4, y - 5, 4.5, 4.5 - a, 0, CAT[0]);
    b.ellipse(x + 2, y - 4, 4, 2, 0, CAT[2]);
    b.rect(x + 3, y - 2, 3, 2, CAT[2]); b.rect(x - 6, y - 2, 3, 2, CAT[0]);
    b.circle(x + 8, y - 9 + a * 3, 3.6, CAT[1]);
    b.tri(x + 5, y - 11 + a * 3, x + 6, y - 15 + a * 3 + tw, x + 8, y - 12 + a * 3, CAT[0]);
    b.tri(x + 9, y - 12 + a * 3, x + 11, y - 15 + a * 3, x + 11, y - 10 + a * 3, CAT[0]);
    if ((t % 6) < 5.7) b.rect(x + 9, y - 10 + a * 3, 1, 1, CAT[3]);
    b.rect(x + 10, y - 8 + a * 3, 1, 1, CAT[2]);
  };

  const drawHands = (/** @type {any} */ r) => {
    const hh = state.hour, mn = (hh % 1) * 60;
    const aMin = (mn / 60) * Math.PI * 2, aHr = ((hh % 12) / 12) * Math.PI * 2;
    const b = r.batch;
    b.style(hs);
    const hand = (/** @type {number} */ a, /** @type {number} */ len, /** @type {number} */ wd, /** @type {number} */ col, /** @type {number} */ tail) => {
      const sx = Math.sin(a), sy = -Math.cos(a), nx = -sy, ny = sx;
      const FX0 = wl(FACE.x, PAR.face), tx = FX0 + sx * len, ty = FACE.y + sy * len, mx = FX0 + sx * len * 0.78, my = FACE.y + sy * len * 0.78;
      b.poly([[FX0 - sx * tail + nx * wd * 0.6, FACE.y - sy * tail + ny * wd * 0.6], [mx + nx * wd * 0.5, my + ny * wd * 0.5], [tx, ty], [mx - nx * wd * 0.5, my - ny * wd * 0.5], [FX0 - sx * tail - nx * wd * 0.6, FACE.y - sy * tail - ny * wd * 0.6]], col);
    };
    hand(aHr, 52, 5, RAMP.ink[2], 12);
    hand(aMin, 80, 3.5, RAMP.ink[1], 16);
    b.circle(wl(FACE.x, PAR.face), FACE.y, 5, RAMP.brass[2]);
  };

  const scene = {
    camera: CAM,
    enter() {
      resetState();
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
    time(t) { M.life.reset(); resetState(); setWeatherKits(); seeking = true; for (let i = 0, n = Math.round(t / STEP); i < n; i++) step(STEP); seeking = false; step(0); },
    /** @param {any} r */
    render(r) {
      CAM.x = r.camera.x;   // the page contract (and rigid.mjs) may override the camera
      if (SKYCLOCK && state.skyU !== undefined && SKYCLOCK.set(state.skyU)) r.updateLayerRect('sky', 0, SKYCLOCK.y0, B.layerBox.sky[0], SKYCLOCK.y1 - SKYCLOCK.y0);
      M.life.draw(r.batch, 0, r.camera);
      drawHands(r);
      drawBirds(r);
      drawCat(r);
      // keeper
      pose.legs = kout.legs === 'walk' || kout.legs === 'climb' ? 'walk' : 'stand';
      pose.stride = stride; pose.turn = kout.turn;
      pose.breath = loopSway(r.time, 8, 2); pose.blink = loopBlink(r.time, 8, 3, 2);
      const t = state.t;
      if (kout.legs === 'climb') { pose.hands[0] = 5; pose.hands[1] = KH * 0.82 + 3 * Math.sin(stride * 6.28); pose.hands[2] = 5; pose.hands[3] = KH * 0.7 - 3 * Math.sin(stride * 6.28); pose.bow = 0.05; }
      else if (kout.legs === 'oil') { pose.hands[0] = 12; pose.hands[1] = KH * 0.62 + 1.5 * Math.sin(t * 5); pose.hands[2] = 9; pose.hands[3] = KH * 0.55; pose.bow = 0.08; }
      else if (kout.legs === 'lever') { pose.hands[0] = 11; pose.hands[1] = KH * 0.5 - 4 * state.lever; pose.hands[2] = NaN; pose.hands[3] = NaN; pose.bow = 0.1; }
      else { pose.hands[0] = pose.hands[1] = pose.hands[2] = pose.hands[3] = NaN; pose.bow = 0; }
      keeper.R.build();
      keeper.R.draw(r, Math.round(kout.x), Math.round(kout.y));
      { // the apprentice files a gear at the workbench: small, steady strokes
        const q = prentice.R.pose, tt = state.t;
        q.legs = 'stand'; q.turn = -1; q.stride = 0; q.breath = loopSway(r.time, 8, 2); q.blink = loopBlink(r.time, 8, 3, 2);
        q.hands[0] = 10 + 2.5 * Math.sin(tt * 4); q.hands[1] = (KH - 4) * 0.8 + 1.2 * Math.sin(tt * 8); q.hands[2] = 8 + 2.5 * Math.sin(tt * 4); q.hands[3] = (KH - 4) * 0.76; q.bow = 0.1;
        prentice.R.build();
        prentice.R.draw(r, AP.x, AP.y);
      }
      M.life.draw(r.batch, 1);
      M.ps.drawInto(r.batch, r.fx, M.amb.styles);
      M.life.drawFx(r.fx);
      M.life.lights(r);
      LAMPS.forEach((l, i) => { l.x = wl(LAMP0X[i], LAMPPAR[i]); r.addLight(l); });
      // evening light beams from the open arch window: three nested levels, additive
      { const k = 1 - state.night * 0.5, c = state.night > 0.5 ? 0xa0b4ff : 0xffb070;
        r.fx.style({ blend: 'add', lit: false, gain: 1, z: 0.2, air: true });
        for (const [w0, w1, a] of [[26, 74, 0.022], [18, 54, 0.022], [9, 32, 0.026]]) r.fx.band(wl(60, PAR.back), 64, CAM.x + 300 + Math.round(16 * Math.sin(state.t * 0.25)), 298, w0, w1 * 0.8, c, a * k); }
      if (state.weather === 'rain') {
        const t = state.t;
        r.fx.style({ blend: 'alpha', lit: false, gain: 1, z: 0.96, air: true });
        for (let k = 0; k < 44; k++) { const ph = (t * 90 + k * 41) % 100, x = 38 + ((k * 19) % 46) - ph * 0.22, y = 26 + ph * 0.95; r.fx.rect(Math.round(wl(x, PAR.back)), Math.round(y), 1, 4, RAINC[k & 1], 0.7); }
      }
      if (state.weather === 'mist') {
        r.fx.style({ blend: 'alpha', lit: true, gain: 1, z: 0, air: true });
        const t = state.t;
        const mx = CAM.x - 20;
        r.fx.veilStyle(MISTV).veilRect(mx, 236, W + 40, 70, MISTC, 0.36, -t * 4 + CAM.x, 0);
        r.fx.veilStyle(MISTV).veilRect(mx, 168, W + 40, 50, MISTC, 0.24, t * 2.5 + CAM.x, 0);
      }
      // keeper's lantern
      r.addLight({ name: 'keeper', x: Math.round(kout.x + kout.turn * 7), y: Math.round(kout.y - 22), radius: 52, color: hexToLinear(0xffb870), kind: 'point', intensity: 0.55 * lampLevel(state.night) });
      // stars and moon in the open window, at night
      if (state.night > 0.5) {
        r.fx.style({ blend: 'add', lit: false, gain: 1, z: 0.96 });
        for (const [sx, sy, big] of /** @type {number[][]} */ ([[48, 40, 1], [70, 34, 0], [58, 66, 0], [74, 82, 1], [44, 96, 0], [66, 100, 0]])) r.fx.rect(wl(sx, PAR.back), sy, 1, 1, 0xdde4ff, big ? 0.9 : 0.5);
      }
    },
    inspect: () => ({ warnings: [...B.warnings, ...(M ? M.life.warnings : [])], lamps: LAMPS.length, motion: B.motion.length, life: M ? { ...M.life.stats } : null }),
    boxes: () => [{ name: 'keeper', role: 'hero', x: Math.round(kout.x) - 10, y: Math.round(kout.y) - KH - 2, w: 20, h: KH + 4 }, { name: 'apprentice', role: 'npc', x: AP.x - 10, y: AP.y - KH - 2, w: 20, h: KH + 4 }],
  };
  return scene;
};

/** World contract (src/shared/types.ts): mount(canvas, opts) -> handle. */
export async function mount(canvas, opts = {}) {
  canvas.style.touchAction = 'none';   // a horizontal drag pans the scene, not the page
  let paused = false;
  let lastHour = -1;
  const apply = (/** @type {number} */ hour) => {
    const hr = Math.floor(hour);
    if (lastHour >= 0 && hr !== lastHour) snd?.bell(Math.min(3, hr % 12 || 12), true);
    lastHour = hr;
    state.hour = hour; state.night = hourToNight(hour);
    const d = Math.min(1, Math.max(0, (hour - 11) / 7));   // noon -> dusk
    blendEnv(tmp, noon, dusk, hour >= 11 && hour < 19 ? d : hour < 11 ? 0 : 1);
    blendEnv(env, tmp, night, state.night);
    /** @type {any} */ (state).skyU = skyKey(hour);
  };
  apply(opts.hour ?? 18);
  state.weather = opts.weather ?? 'clear';   // the shell owns ?weather= and validates it
  const app = await createApp({ canvas, width: W, height: H, seed: B.seed, rendererOptions: { depth: B.stack.depth }, scenes: { main: scene }, initial: 'main',
    audio: { manifest: {}, storageKey: null } });   // synth only, nothing persisted
  snd = createClockSound(app.audio);
  app.audio?.setMuted(true);   // silent until the shell calls setMuted(false) from a gesture
  app.renderer.setEnvironment(env);
  app.renderer.setAutoQuality?.(opts.quality !== 'high');
  const px = /** @type {any} */ (globalThis).__px;
  if (px) { px.life = () => (M ? M.life.stats : null); px.lights = () => LAMPS; }
  // ---- arrow keys pan too (drag / swipe is read from the engine's pointer in step())
  const onKey = (/** @type {KeyboardEvent} */ e) => { if (/^(INPUT|SELECT|BUTTON|TEXTAREA)$/.test(/** @type {any} */ (e.target)?.tagName)) return; if (e.key === 'ArrowLeft') CAM.vx = -300; else if (e.key === 'ArrowRight') CAM.vx = 300; };
  window.addEventListener('keydown', onKey);
  const camParam = Number(new URLSearchParams(globalThis.location?.search ?? '').get('cam'));
  CAM.x = clampCam(Number.isFinite(camParam) ? camParam : 0);   // ?cam=<px> starts the camera there (for testing)
  app.start();
  return {
    size: [W, H],
    setTime(hour) { apply(hour); },
    setWeather(w) { state.weather = w; weatherHook(); },
    setQuality(q) { app.renderer.setAutoQuality?.(q === 'auto'); if (q !== 'auto') app.renderer.setQuality?.(q); },
    pause(on) { paused = on; px?.pause?.(on); },
    isPaused: () => paused,
    setMuted(muted) { snd?.on(!muted); },
    destroy() { snd?.dispose(); snd = null; app.stop(); app.renderer?.dispose?.(); window.removeEventListener('keydown', onKey); },
  };
}
