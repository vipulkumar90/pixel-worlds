// @ts-check
// Edo Night Street: an evening on a narrow merchant street of a castle town (original design). Timber machiya with tile roofs,
// noren and lattice, paper lanterns that a lamplighter lights one by one at dusk, a canal with a wooden arch bridge and reflections,
// a noodle stall with steam, a torii at the end of the street and the castle keep over the hills. Rain, snow and mist each change
// the whole scene. Drag / swipe / arrow keys to pan. Tap the lanterns, the stall, the bell, the cat, the canal or the shutter.
import plan from './plan.json' with { type: 'json' };
import { createStreetAudio } from './audio.js';
import { createApp, setFrame, withUrlEnv, bakeScene, blockoutScene, buildPalette, registerPalette, hexToLinear,
  createWind, createLife, createField, createWarp, planShapeBox, blendEnv, makeStyle, Z,
  shapeOf, formOf, materialOf, paintSurface, Plate, skyGradient, cloudField, rampFrom, createToneClock,
  createParticles, defineEmitters, createWeather, createCollider, createStrands, createPuffs, createCritters, createHanger,
  createWaterSurface, createCloudDrift, bridgeLife, hash2 } from '../../engine/pixelcore.js';
import { nightEnv, hourToNight, lampLevel } from '../../shared/daynight';
import { createNpcs, ALL_RAMPS, sAtX } from './npc.js';

const [W, H] = plan.size, S = setFrame(W, H);
const SHAPES = /** @type {any[]} */ (plan.shapes);
const B = blockoutScene(plan, { view: [W, H], spare: 56, paint: { shapeOf, formOf, materialOf, paintSurface } });
const SCENE_W = B.size[0];
const U = W;   // px per frame unit of plan generation

// ---- colours the page adds to the plan's palette: three sky keys, lantern paper, figure ramps, particle tints
const SKY_COLORS = [
  [...rampFrom([0x5a86b8, 0x9cbcd4, 0xe8dcc0], 8), 0x9a96a8, 0xd8c8c0, 0xfff0d8, 0xffffff],
  [...rampFrom([0x2a2a62, 0x8a4a7c, 0xf09868], 8), 0x584068, 0xb06678, 0xffb480, 0xffe0b0],
  [...rampFrom([0x050814, 0x0c1432, 0x1e2c52], 8), 0x0a1028, 0x16223e, 0x30426c, 0x566a98],
];
const CHO = rampFrom([0x7a2418, 0xa83a2c, 0xe0603c, 0xffa860, 0xffd890], 5), CHOW = rampFrom([0x8a8070, 0xc8bca0, 0xf2e6ca, 0xfff0c8], 4), ROPE = rampFrom([0x2a2018, 0x5a4630, 0x8a7048], 3);
const NIGHTC = rampFrom([0x0c1430, 0x1a2646, 0x2e3e68], 3);
const SMOKE = rampFrom([0x4a4a52, 0x8a8a92, 0xd0ccc8], 3), STEAM = rampFrom([0xa8a8b0, 0xdcdcdc, 0xffffff], 3);
const AIRC = { rain: [0xb8c8dc, 0xdce6f0], snow: [0xffffff, 0xdce6f0, 0xb8c8dc], mist: [0xdce6f0, 0xb8c8dc], fly: [0xd8ff7a, 0xfff6a0],
  crow: [0x16141a, 0x2c2a34, 0x5a5460], sparrow: [0x6a4a30, 0x8a6a48, 0xd8c8a8], water: [0xa8d0dc, 0x2c5a72, 0x1a3548], carp: [0xe8802c, 0xf4f0e4, 0xb83a20], cap: [0xffffff, 0xdce6f0, 0xb8c8dc] };
const EXTRA = [...NIGHTC, ...CHO, ...CHOW, ...ROPE, ...SMOKE, ...STEAM, ...Object.values(AIRC).flat(), ...ALL_RAMPS.flat()];
// the page's own colours join the plan's only where no existing colour is already near (the palette holds 256)
const rgbD = (/** @type {number} */ a, /** @type {number} */ b) => Math.hypot(((a >> 16) & 255) - ((b >> 16) & 255), ((a >> 8) & 255) - ((b >> 8) & 255), (a & 255) - (b & 255));
const PAL = /** @type {number[]} */ ([...B.colors]);
for (const c of [...SKY_COLORS.flat(), ...EXTRA]) if (!PAL.some((o) => rgbD(o, c) < 30)) PAL.push(c);
if (PAL.length > 256) throw new Error(`edo palette ${B.colors.length} plan + extras = ${PAL.length}`);
registerPalette('plan', buildPalette({ colors: PAL }));
const ENV = withUrlEnv(B.stack.apply({ ...B.env, palette: 'plan', bloom: { halo: 0 }, lights: { dither: 0.005 }, grade: { dither: 0.005 } }));
ENV.areas = ENV.areas ?? [];

const KEYS = /** @type {any[]} */ ([]);
const skyStage = { name: 'sky keys', paint(/** @type {any} */ ctx) {
  const pb = ctx.layers.sky;
  if (!pb) return;
  const idx = [1, 2, 3, 4, 5, 6, 7, 8];
  const plate = (/** @type {number} */ gy, /** @type {number} */ cover) => {
    const P = new Plate(pb.w, pb.h);
    skyGradient(P, 0, 0, pb.w, pb.h, idx, { seam: 1, warp: 22, curve: 1.0, seed: B.seed, glow: { x: pb.w * 0.5, y: gy, r: pb.w * 0.4, ry: pb.h * 0.45, steps: 3, toward: 'end' } });
    cloudField(P, { top: pb.h * 0.02, bottom: pb.h * 0.55, tones: { shade: 9, body: 10, lit: 11, rim: 12 }, seed: B.seed + 3, cover: cover + 0.15, cell: [pb.w * 0.09, pb.h * 0.15], soft: 0.9, belly: 8, light: [-1, -0.4] });
    return P;
  };
  const A = plate(pb.h * 0.62, 0.4), D = plate(pb.h * 0.72, 0.5), N = plate(pb.h * 0.8, 0.3);
  A.flush(pb, SKY_COLORS[0], { despeckle: false });
  KEYS.push({ plate: A, colors: SKY_COLORS[0] }, { plate: D, colors: SKY_COLORS[1] }, { plate: N, colors: SKY_COLORS[2] });
} };

// ---- lamps from the plan (windows, stall lantern, stone lantern); the hanging lanterns are live kits with their own lights
const LIGHTS = B.lamps.filter((l) => l.layer === B.layerOf.play).map((l, i) => ({ name: `lamp${i + 1}`, ...l, color: hexToLinear(l.color), kind: 'point', soft: true, intensity: 0.34 }));
const planBox = (/** @type {string} */ id) => { const s = SHAPES.find((q) => q.id === id); const b = /** @type {number[]} */ (planShapeBox(s.shape)); return [b[0] * SCENE_W, b[1] * H, b[2] * SCENE_W, b[3] * H]; };

// ---- hanging lanterns (px of the scene): anchor under an eave, rope length, paper shape, light colour
/** @type {{ x: number, y: number, len: number, shape: 'round'|'long'|'sq', c: number }[]} */
const HANGS = [
  { x: 0.10, y: 0.573, len: 16, shape: 'round', c: 0 }, { x: 0.255, y: 0.573, len: 11, shape: 'long', c: 1 }, { x: 0.45, y: 0.573, len: 18, shape: 'round', c: 0 },
  { x: 0.62, y: 0.573, len: 13, shape: 'sq', c: 1 }, { x: 0.83, y: 0.573, len: 19, shape: 'long', c: 0 },
  { x: 1.005, y: 0.512, len: 10, shape: 'sq', c: 1 }, { x: 1.375, y: 0.512, len: 10, shape: 'round', c: 0 },
  { x: 1.93, y: 0.573, len: 15, shape: 'round', c: 0 }, { x: 2.08, y: 0.573, len: 11, shape: 'long', c: 1 }, { x: 2.26, y: 0.573, len: 17, shape: 'round', c: 0 },
].map((h) => ({ ...h, x: h.x * U, y: h.y * H }));
const hangBoxes = /** @type {number[][]} */ ([]);

// ---- world geometry (scene px)
const WATER = { x: 642, y: 250, w: 238 };
const HOT = {
  stall: [1.59 * U, 0.52 * H, 0.30 * U, 0.22 * H],
  bell: [1.41 * U, 0.53 * H, 0.16 * U, 0.17 * H],
  shut: [0.60 * U, 0.575 * H, 0.17 * U, 0.125 * H],
  canal: [WATER.x, WATER.y, WATER.w, H - WATER.y],
};
const SHUT = { x: 0.60 * U, y: 0.58 * H, w: 0.17 * U, h: 0.12 * H };
const GROUND_Y0 = 0.74 * H;

/** hour -> sky key position: 0 day, 1 dusk or dawn, 2 night */
const hourToSky = (/** @type {number} */ h) => { h = ((h % 24) + 24) % 24; return h < 5 ? 2 : h < 7 ? 2 - (h - 5) : h < 16.5 ? 0 : h < 18.5 ? (h - 16.5) / 2 : h < 21 ? 1 + (h - 18.5) / 2.5 : 2; };

/** @type {any} */ let M;
let skyU = 0, nightK = 0, hourNow = 19;
const WX = { rain: 0, snow: 0, mist: 0 }, WT = { rain: 0, snow: 0, mist: 0 };
/** @type {'clear'|'rain'|'snow'|'mist'} */ let weather = 'clear';
const FLY = Array.from({ length: 14 }, (_, i) => ({ x: 600 + hash2(i, 1, 7) * 340, y: 250 + hash2(i, 2, 7) * 40, ax: 12 + hash2(i, 3, 7) * 26, ay: 5 + hash2(i, 4, 7) * 12, f: 0.2 + hash2(i, 5, 7) * 0.4, p: hash2(i, 6, 7) * 6.28 }));
const FLY2 = Array.from({ length: 6 }, (_, i) => ({ x: 1250 + hash2(i, 1, 8) * 200, y: 270 + hash2(i, 2, 8) * 50, ax: 12 + hash2(i, 3, 8) * 20, ay: 5 + hash2(i, 4, 8) * 10, f: 0.2 + hash2(i, 5, 8) * 0.4, p: hash2(i, 6, 8) * 6.28 }));
const STARS = Array.from({ length: 30 }, (_, i) => ({ x: hash2(i, 21, 5), y: hash2(i, 22, 5) * 0.5, v: hash2(i, 23, 5) }));
const FISH = [{ cx: 760, cy: 318, rx: 82, ry: 12, f: 0.31, p: 0, c: 0 }, { cx: 764, cy: 340, rx: 70, ry: 7, f: 0.24, p: 2.1, c: 1 }, { cx: 750, cy: 290, rx: 60, ry: 8, f: 0.38, p: 4.0, c: 2 }];
const FLOATS = [{ x0: 10, y: 262, v: 5, p: 0 }, { x0: 120, y: 292, v: 7, p: 2 }, { x0: 60, y: 332, v: 4, p: 4 }];
const CAM = { x: B.first[0], y: 0, vx: 0 };
const PAN = { min: 0, max: Math.max(0, SCENE_W - W) };
const PUDDLES = SHAPES.filter((s) => /^puddle-/.test(s.id)).map((s) => { const b = planBox(s.id); return [b[0] + b[2] / 2, b[1] + b[3] / 2, b[2], b[3]]; });
// snow lines [x0, y0, x1, y1] along roofs, ridges, eaves and tops, from the house parameters in plan.gen.mjs
const HOUSES = [[0.0, 0.52, 0.30, 0.02], [0.55, 0.43, 0.27, 0.035], [1.88, 0.42, 0.31, 0.04]];
const CAP_LINES = /** @type {number[][]} */ ([]);
for (const [x0, w, rg, hip] of HOUSES) {
  CAP_LINES.push([x0 - 0.035, 0.447, x0 + 0.07 + hip, rg], [x0 + 0.07 + hip, rg - 0.012, x0 + w - 0.07 - hip, rg - 0.012], [x0 + w - 0.07 - hip, rg, x0 + w + 0.035, 0.447], [x0 - 0.02, 0.537, x0 + 0.01, 0.537], [x0 + 0.01, 0.537, x0 + w - 0.01, 0.537]);
}
CAP_LINES.push([1.59, 0.565, 1.62, 0.535], [1.62, 0.535, 1.81, 0.535], [1.81, 0.535, 1.84, 0.565], [1.41, 0.535, 1.57, 0.535], [1.0, 0.568, 1.19, 0.518], [1.19, 0.518, 1.38, 0.568], [0.91, 0.578, 0.949, 0.54], [0.949, 0.54, 0.988, 0.578]);
for (const l of CAP_LINES) { l[0] *= U; l[1] *= H; l[2] *= U; l[3] *= H; }
const snowCaps = /** @type {number[][]} */ ([]);
for (let i = 0; i < 150; i++) snowCaps.push([hash2(i, 31, 3) * SCENE_W, GROUND_Y0 + 6 + hash2(i, 32, 3) * (H - GROUND_Y0 - 12), Math.round(8 + hash2(i, 33, 3) * 18), Math.round(2 + hash2(i, 34, 3) * 3)]);

/** a paper lantern drawn by hand: ribbed rows, glowing with the lamp's level, a dark cap and base, a pictograph mark (no real signage) */
function drawChochin(/** @type {any} */ b, /** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ ang, /** @type {any} */ def, /** @type {() => number} */ level) {
  const lv = level(), on = lv > 0.15, sh = def.shape, w = sh === 'round' ? 11 : sh === 'long' ? 7 : 9, h = sh === 'round' ? 12 : sh === 'long' ? 17 : 10;
  const P = def.c === 0 ? CHO : CHOW, k = on ? 1 : 0;
  b.style({ z: Z.ACTOR - 0.02, emis: on ? 105 : 0, occ: 0 });
  b.rect(x - 2, y, 5, 1, 0x1c1a1c);                                         // top cap
  for (let j = 0; j < h; j++) {
    const v = (j - (h - 1) / 2) / (h / 2), ww = sh === 'round' ? Math.max(5, Math.round(w * Math.sqrt(Math.max(0, 1 - v * v * 0.9)))) : w;
    const sx = Math.round(ang * (j + 2) * 2.2), xx = x - (ww >> 1) + sx;
    const rib = j % 3 === 1, tone = on ? (rib ? P[P.length - 3] : P[P.length - 2]) : (rib ? P[0] : P[1]);
    b.rect(xx, y + 1 + j, ww, 1, sh === 'sq' && (j === 0 || j === h - 1) ? 0x3a2a1c : tone);
    if (on && ww > 4) b.rect(xx + (ww >> 1) - 1, y + 1 + j, 2, 1, P[P.length - 1]);
  }
  const mx = x + Math.round(ang * (h / 2 + 2) * 2.2), my = y + 1 + (h >> 1);
  const mk = def.c === 0 ? CHOW[2] : CHO[1];
  b.rect(mx - 1, my - 1, 3, 1, mk); b.rect(mx - 1, my + 1, 3, 1, mk); b.rect(mx - 1, my, 1, 1, mk); b.rect(mx + 1, my, 1, 1, mk);
  b.rect(x - 2 + Math.round(ang * (h + 2) * 2.2), y + 1 + h, 5, 1, 0x1c1a1c); b.rect(x + Math.round(ang * (h + 3) * 2.2), y + 2 + h, 1, 2, 0x2a2018);   // base and tassel
  void k;
}

/** @param {any} baked @param {any} events @param {any} ps @param {Record<string, number>} EM */
function createMovers(baked, events, ps, EM) {
  const wind = createWind({ x: S.len(10), gust: S.len(16), seed: B.seed });
  const rects = [];
  for (const [x0, w, rg] of HOUSES) rects.push([(x0 - 0.035) * U, rg * H, (w + 0.07) * U, 0.01 * H], [(x0 - 0.02) * U, 0.537 * H, (w + 0.04) * U, 0.008 * H]);
  rects.push([1.59 * U, 0.535 * H, 0.25 * U, 0.008 * H], [1.0 * U, 0.52 * H, 0.38 * U, 0.01 * H]);
  const col = createCollider({ rects });
  const life = createLife({ wind, particles: ps, events, collider: col, emit: EM, view: [W, H], seed: B.seed, layers: B.stack });
  const air = life.add(createField('wind', { amp: S.len(3) }));
  for (const m of B.motion) {
    const layer = baked.buffers[m.layer], plane = B.stack.planes.find((p) => p.name === m.layer), [x, y, w, h] = m.box;
    if (!layer || m.op !== 'warp') continue;
    life.add(createWarp({ layer, name: m.layer, ...(plane ? { plane } : {}), x, y, w, h, field: air, pin: 'bottom', amp: m.layer === B.layerOf.play ? m.amp * 2.4 : m.amp }));
  }
  // the canal: springs, ripples from rain, taps and the carp, and the mirror of everything above the line
  const water = life.add(createWaterSurface({ x: WATER.x, y: WATER.y, w: WATER.w, depth: H - WATER.y - 1, amp: 4, colors: AIRC.water, mirror: { alpha: 0.85, depth: 104, rate: 3, tint: 0x6a88b0 }, splash: true }));
  // hanging lanterns, each with its own light; lit by the lamplighter at dusk
  /** @type {any[]} */ const hangs = [];
  HANGS.forEach((d, i) => {
    /** @type {any} */ let kit = null;
    kit = createHanger({ x: d.x, y: d.y, len: d.len, chain: 'rope', colors: ROPE, z: Z.ACTOR - 0.02, bob: { w: 10, h: 12, draw: (/** @type {any} */ b, /** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ a) => drawChochin(b, x, y, a, d, () => (kit && kit.lamp ? kit.lamp.level : 0)) },
      light: { color: d.c === 0 ? 0xff9650 : 0xffd090, radius: 58, intensity: 0.95, soft: true, lit: false, model: 'steady', seed: i + 3 } });
    life.add(kit);
    hangs.push(kit);
    hangBoxes.push([d.x - 9, d.y - 2, 18, d.len + 20]);
  });
  // the bell: a bronze bell on a rod from the beam; a tap kicks it and it rings out
  /** @type {any} */ const bell = life.add(createHanger({ x: 1.487 * U, y: 0.549 * H, len: 6, chain: 'rod', z: Z.ACTOR - 0.02, ring: 1.6, decay: 0.7, bob: { w: 16, h: 18, draw: (/** @type {any} */ b, /** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ a) => {
    b.style({ z: Z.ACTOR - 0.02, emis: 0, occ: 0 });
    const rows = [[6, 1], [8, 1], [10, 2], [11, 2], [12, 2], [12, 2], [13, 2], [13, 2], [14, 2], [14, 2], [15, 2], [15, 3], [16, 3], [16, 3]];
    rows.forEach(([ww, tn], j) => { const sx = Math.round(a * (j + 2) * 2.2); b.rect(x - (ww >> 1) + sx, y + j, ww, 1, [0x5a4020, 0x8c6a3a, 0xb8904e, 0xd8b068][tn]); });
    b.rect(x - 7 + Math.round(a * 16 * 2.2), y + 14, 15, 1, 0x3a2a14); b.rect(x - 1 + Math.round(a * 17 * 2.2), y + 15, 3, 2, 0x2a2010);
  } } }));
  // smoke from the bathhouse chimney, steam over the noodle pot
  life.add(createPuffs({ x: 2.1325 * U, y: 0.19 * H, preset: 'smoke', colors: SMOKE, len: 70 }));
  const potSteam = life.add(createPuffs({ x: 1.7925 * U, y: 0.595 * H, preset: 'steam', colors: STEAM, len: 34 }));
  // crows on the left ridge, sparrows on the middle house, a second pair far right
  const birds = [life.add(createCritters({ spots: [[150, 0.288 * H - 1], [166, 0.288 * H + 1]], preset: 'birds', colors: AIRC.crow, scare: 70 })),
    life.add(createCritters({ spots: [[0.7 * U, 0.258 * H - 1], [0.7 * U + 10, 0.258 * H + 1]], preset: 'birds', colors: AIRC.sparrow, scare: 70 }))];
  // laundry: strands on the pole are baked; blades of grass at the curb and under the bridge
  life.add(createStrands({ x: 0.96 * U, y: 0.7 * H, w: 14, len: 14, colors: ROPE, preset: 'vine' }));
  // weather kits: levels are faded by setLevel; mist wisps are added while it is misty
  const rain = life.add(createWeather(ps, { kind: 'rain', density: 6, colors: AIRC.rain, alpha: 1, splash: true, view: [W, H], water }));
  const snow = life.add(createWeather(ps, { kind: 'snow', density: 6.5, colors: AIRC.snow, view: [W, H] }));
  rain.setLevel(0); snow.setLevel(0);
  /** @type {any[]} */ const mist = [];
  bridgeLife(events, life, {
    steam: { burst: ['steamb', 18, -90, 60], disturb: [24, 60] },
  });
  return { life, wind, rain, snow, mist, sky: /** @type {any[]} */ ([]), ps, col, water, hangs, potSteam, bell, birds };
}

const scene = (/** @type {any} */ app) => {
  /** @type {any} */ let clock = null;
  /** @type {any} */ let baked = null;
  const ps = createParticles({ capacity: 1400, seed: B.seed });
  const EM = defineEmitters(ps, { steamb: { preset: 'steam', colors: STEAM }, splash: { preset: 'splash', colors: AIRC.rain } });
  const lanterns = HANGS.map((d, i) => ({ x: d.x, y: d.y + d.len, thr: 0.1 + (0.7 * i) / (HANGS.length - 1), lit: false, set(/** @type {boolean} */ on, /** @type {boolean} */ quiet = false) { setLantern(i, on, quiet); } }));
  const order = HANGS.map((d, i) => [d.x, i]).sort((a, b) => a[0] - b[0]).map((q) => q[1]);
  lanterns.sort((a, b) => a.x - b.x);
  /** lamps are lit by their rank on the street */
  const setLantern = (/** @type {number} */ i, /** @type {boolean} */ on, /** @type {boolean} */ quiet) => {
    const q = lanterns[i], k = M?.hangs[order[i]];
    q.lit = on;
    if (!k) return;
    if (on) k.lamp.ignite(quiet); else k.lamp.douse(quiet);
  };
  lanterns.forEach((q, i) => { q.set = (on, quiet = false) => { if (on !== q.lit) SND?.lantern(on); setLantern(i, on, quiet); }; });
  const npcs = createNpcs({ ps, EM, S, lanterns, onEvent: (n, a) => {
    if (n === 'steam') app.events.emit('steam', a);
    else if (n === 'clink') SND?.clink();
    else if (n === 'meow') SND?.meow();
  } });
  const SNOWST = makeStyle({ z: Z.FRONT, emis: 0, occ: 0 });
  let t = 0, snowAcc = 0, shutK = 1, shutOver = -1;
  const rip = /** @type {number[][]} */ ([]);   // canal ripples from taps: [x, y, t0]
  const self = {
    camera: CAM,
    enter() {
      baked = bakeScene({ layers: B.stack.layers, stages: [skyStage, ...B.stages], view: [W, H], size: B.size, seed: B.seed });
      app.renderer.setEnvironment(env);
      app.renderer.preloadPalette('plan');
      app.setLayers(baked);
      M = createMovers(baked, app.events, ps, EM);
      M.life.update(0, CAM);
      // the lamps start in the state the hour calls for (the lamplighter keeps them from then on)
      lanterns.forEach((q, i) => { const on = nightK > q.thr; q.lit = on; if (on) M.hangs[order[i]].lamp.ignite(true); });
      applyEnv();
    },
    update(/** @type {number} */ dt) {
      t += dt;
      CAM.x = Math.max(PAN.min, Math.min(PAN.max, CAM.x + CAM.vx * dt));
      CAM.vx *= 0.9; if (Math.abs(CAM.vx) < 4) CAM.vx = 0;
      for (const k of /** @type {const} */ (['rain', 'snow', 'mist'])) WX[k] += (WT[k] - WX[k]) * Math.min(1, dt * 0.8);
      M.rain.setLevel(WX.rain); M.snow.setLevel(WX.snow);
      snowAcc = Math.min(1, Math.max(0, snowAcc + (WT.snow > 0.5 ? dt / 9 : -dt / 12)));
      if (WT.mist > 0.5 && !M.mist.length) for (const [y, h, sp, sz] of [[0.52, 0.18, 4, 1], [0.66, 0.22, -6, 1.3], [0.82, 0.2, 8, 1.5]])
        M.mist.push(M.life.add(createCloudDrift({ x: 0, y: y * H, w: SCENE_W, h: h * H, count: 9, speed: sp, kind: 'puff', size: [26 * sz, 60 * sz], colors: AIRC.mist, z: y > 0.7 ? Z.FRONT + 0.02 : Z.PROP })));
      const skyPl = B.stack.planes.find((p) => p.name === 'sky');
      const wantNight = nightK >= 0.5;
      if (M.sky.length && M.skyNight !== wantNight) { for (const k of M.sky) M.life.remove(k); M.sky.length = 0; }
      if (!M.sky.length && skyPl) {
        M.skyNight = wantNight;
        M.sky.push(M.life.add(createCloudDrift({ x: 0, y: wantNight ? 40 : 30, w: B.layerBox.sky[0], h: 120, count: wantNight ? 4 : 5, speed: wantNight ? 2 : 2.5, kind: 'wisp', colors: wantNight ? NIGHTC : AIRC.mist, plane: skyPl })));
      }
      if (WT.mist < 0.5 && WX.mist < 0.05 && M.mist.length) { for (const k of M.mist) M.life.remove(k); M.mist.length = 0; }
      // the shutter: open from 6 to 21 h unless a tap says otherwise
      const wantOpen = shutOver >= 0 ? shutOver : (hourNow >= 6 && hourNow < 21 ? 1 : 0);
      shutK += Math.sign(wantOpen - shutK) * Math.min(Math.abs(wantOpen - shutK), dt * 0.25);
      for (let i = rip.length - 1; i >= 0; i--) if (t - rip[i][2] > 3) rip.splice(i, 1);
      applyEnv();
      npcs.update(dt, t, { nk: nightK, rain: WX.rain });
      const cx = CAM.x + W / 2, near = (/** @type {number} */ x) => (Math.abs(x - cx) < 360 ? 1 : 0);
      SND?.update(dt, { nk: nightK, WX, wind: M.wind.at ? M.wind.at(cx, 150) : 0, walk: { w: npcs.woman.step, l: npcs.lighter.step, k: npcs.child.step },
        near: { w: near(npcs.woman.x), l: npcs.lighter.active ? near(npcs.lighter.x) : 0, k: near(npcs.child.x) } });
      M.life.update(dt, CAM);
      M.ps.update(dt, M.col, M.wind.sample);
    },
    render(/** @type {any} */ r) {
      if (!clock && KEYS.length && baked) clock = createToneClock(baked.buffers.sky, KEYS, { sweep: 0.97, dir: 'down' });
      if (clock && clock.set(skyU)) r.updateLayerRect('sky', 0, clock.y0, clock.layer.w, clock.y1 - clock.y0);
      const day = 1 - nightK;
      drawSkyBodies(r, day);
      M.life.draw(r.batch, 0, r.camera);
      drawShutter(r);
      drawYatai(r);
      npcs.draw(r, nightK, WX);
      drawFish(r);
      drawFloaters(r);
      drawSnow(r);
      M.life.draw(r.batch, 1);
      M.ps.drawInto?.(r.batch, r.fx);
      M.life.drawFx(r.fx);
      drawPuddles(r);
      drawAir(r, day);
      M.life.lights(r);
      // lamps from the plan: the ones nearest the view first (the hanging lanterns bring their own)
      const cx = CAM.x + W / 2;
      const lits = LIGHTS.filter((l) => Math.abs(l.x - cx) < W * 0.8).sort((a, b) => Math.abs(a.x - cx) - Math.abs(b.x - cx)).slice(0, 6);
      for (const l of lits) r.addLight(l);
      const ln = npcs.lighter;
      if (ln.active && nightK > 0.05 && Math.abs(ln.x - cx) < W * 0.7) r.addLight({ name: 'pole', x: ln.x + ln.face * 8, y: ln.y - 58, radius: 40, color: hexToLinear(0xff9040), kind: 'point', soft: true, intensity: 0.5, layer: B.layerOf.play });
    },
    inspect: () => ({ warnings: [...B.warnings, ...M.life.warnings], lamps: LIGHTS.length, weather, life: { ...M.life.stats } }),
    boxes: () => npcs.boxes(),
  };

  /** sun by day, moon and stars by night, drawn on the sky layer's own px so they scroll with it */
  function drawSkyBodies(/** @type {any} */ r, /** @type {number} */ day) {
    const sky = B.stack.planes.find((p) => p.name === 'sky');
    const par = Array.isArray(sky?.parallax) ? sky.parallax[0] : (sky?.parallax ?? 0.1), ox = CAM.x * (1 - par);
    const fog = 1 - Math.min(1, WX.rain * 0.9 + WX.snow * 0.8 + WX.mist * 0.9);
    r.fx.style({ z: 0.985, lit: false, blend: 'add', gain: 1 });
    if (day > 0.05 && fog > 0.05) {
      const sx = ox + 140, sy = 100 + skyU * 90;
      r.fx.glow(sx, sy, 90, 0xffd890, 0.5 * fog * day, 2);
      r.fx.circle(sx, sy, 10, 0xfff0c8, 0.9 * fog * day);
    }
    if (nightK > 0.3) {
      const a = nightK * (1 - Math.min(1, WX.rain + WX.snow + WX.mist));
      for (const s of STARS) if (s.v < a) r.fx.point(ox + s.x * W * 1.15, s.y * H, 2, 0xdce6ff, 0.5 + 0.5 * s.v);
      r.fx.glow(ox + 235, 58, 54, 0xb8c8ff, 0.4 * a, 2);
      r.fx.circle(ox + 235, 58, 10, 0xf2f4ff, a);
      r.fx.circle(ox + 238, 55, 3, 0xd8dcf0, 0.35 * a);
    }
    r.fx.style({ z: 0, blend: 'alpha' });
  }

  /** the shop shutter over l2's opening: slats roll up under the box as it opens */
  function drawShutter(/** @type {any} */ r) {
    const c = 1 - shutK, hh = Math.round(SHUT.h * c);
    if (hh < 2) return;
    r.batch.style({ z: Z.PROP - 0.01, emis: 0, occ: 0 });
    const x = Math.round(SHUT.x), w = Math.round(SHUT.w), y = Math.round(SHUT.y);
    r.batch.rect(x, y, w, hh, 0x4a3426);
    for (let j = 0; j < hh; j += 3) r.batch.rect(x, y + j, w, 1, 0x30221a);
    r.batch.rect(x, y + hh - 2, w, 2, 0x6a4a30);
    r.batch.rect(x + (w >> 1) - 3, y + hh - 5, 6, 2, 0x1c1a1c);
  }

  /** the stall's front panel and counter (drawn live so the vendor's legs stand behind it), the bowl on the counter */
  function drawYatai(/** @type {any} */ r) {
    const x0 = Math.round(1.62 * U), x1 = Math.round(1.83 * U), y0 = Math.round(0.645 * H);
    r.batch.style({ z: Z.ACTOR - 0.005, emis: 0, occ: 0 });
    r.batch.rect(x0 - 2, y0, x1 - x0 + 4, 3, 0x7c5434);
    r.batch.rect(x0, y0 + 3, x1 - x0, Math.round(0.07 * H), 0x5a3a28);
    for (let x = x0 + 4; x < x1; x += 7) r.batch.rect(x, y0 + 3, 1, Math.round(0.07 * H), 0x44281a);
    r.batch.rect(x0 + 8, y0 + 8, 18, 9, 0x2a3c64);   // a painted panel with an invented mark
    r.batch.rect(x0 + 14, y0 + 10, 6, 5, 0xe8e0d0); r.batch.rect(x0 + 16, y0 + 12, 2, 1, 0x2a3c64);
    if (npcs.vendor.bowl > 0) {
      const bx = Math.round(1.70 * U), by = y0 - 4;
      r.batch.rect(bx, by + 1, 9, 3, 0xe8e0d0); r.batch.rect(bx + 1, by + 4, 7, 1, 0xb8b0a0); r.batch.rect(bx + 1, by, 7, 1, 0xd8a050);
    }
  }

  /** carp: three koi under the surface, their tails beating; they flee a tap */
  function drawFish(/** @type {any} */ r) {
    const dark = 0.55 + 0.45 * (1 - nightK);
    r.batch.style({ z: Z.FRONT - 0.02, emis: 0, occ: 0 });
    for (const f of FISH) {
      const a = t * f.f * 1.1 + f.p, x = Math.round(f.cx + f.rx * Math.sin(a)), y = Math.round(f.cy + f.ry * Math.sin(a * 2)), d = Math.cos(a) > 0 ? 1 : -1;
      const wag = Math.round(Math.sin(t * 5 + f.p) * 1.2), c = AIRC.carp[f.c % 3];
      void dark;
      r.batch.rect(x - 7, y - 2, 13, 5, c); r.batch.rect(x - 5, y - 3, 8, 1, c); r.batch.rect(x + d * 6 - (d < 0 ? 2 : 0), y - 1, 3, 3, f.c === 1 ? AIRC.carp[2] : AIRC.carp[1]);
      r.batch.rect(x - d * 7 - (d > 0 ? 2 : -1), y - 2 + wag, 3, 3, AIRC.carp[2]);   // tail
      r.batch.rect(x + d * 4, y, 1, 1, 0x1a1418);                                   // eye
    }
  }

  /** paper lanterns drifting on the canal from dusk (they bob, and the mirror carries their glow) */
  function drawFloaters(/** @type {any} */ r) {
    if (nightK < 0.12) return;
    const e = Math.min(1, (nightK - 0.12) * 3);
    for (const f of FLOATS) {
      const x = Math.round(WATER.x + 12 + ((f.x0 + t * f.v) % (WATER.w - 24))), y = f.y + Math.round(Math.sin(t * 1.3 + f.p) * 1);
      r.batch.style({ z: Z.FRONT - 0.02, emis: 0, occ: 0 });
      r.batch.rect(x - 5, y + 3, 11, 2, 0x5a3a28); r.batch.rect(x - 4, y + 5, 9, 1, 0x3a2418);
      r.batch.style({ z: Z.FRONT - 0.02, emis: Math.round(115 * e), occ: 0 });
      r.batch.rect(x - 4, y - 2, 9, 5, CHOW[2]); r.batch.rect(x - 4, y - 3, 9, 1, 0x3a2418); r.batch.rect(x - 1, y - 1, 3, 3, CHO[4]);
    }
  }

  function drawAir(/** @type {any} */ r, /** @type {number} */ day) {
    const calm = 1 - Math.min(1, WX.rain + WX.snow);
    r.fx.style({ z: 0, lit: false, blend: 'add', air: true, gain: 1.3 });
    if (nightK > 0.2 && calm > 0.3) {
      for (const f of [...FLY, ...FLY2]) {
        const x = f.x + Math.sin(t * f.f + f.p) * f.ax, y = f.y + Math.cos(t * f.f * 1.3 + f.p) * f.ay, b = Math.max(0, Math.sin(t * 1.6 + f.p * 3));
        if (x < CAM.x - 20 || x > CAM.x + W + 20) continue;
        r.fx.glow(x, y, 7, 0xd8ff7a, 0.45 * b * nightK, 2);
        r.fx.point(x, y, 2, AIRC.fly[1], b * nightK);
      }
    }
    // dawn: a low mist over the canal and street; any weather mist adds to it
    const dawn = hourNow >= 4.5 && hourNow < 8.5 ? Math.sin(Math.PI * (hourNow - 4.5) / 4) : 0;
    const mk = Math.max(WX.mist, dawn * 0.55);
    if (mk > 0.02) {
      r.fx.style({ z: 0, lit: false, blend: 'alpha', air: true, gain: 1 });
      r.fx.veilRect(CAM.x, 170, W, H - 170, 0xd0d4d8, 0.2 * mk * (0.4 + 0.6 * day), 0, 0);
      if (WX.mist > 0.02) r.fx.veilRect(CAM.x, 40, W, 130, 0xcdd6d4, 0.18 * WX.mist, 0, 0);
    }
    r.fx.style({ z: 0, blend: 'alpha', air: false, gain: 1 });
  }

  /** wet street: a mirror of the frame inside the baked reflective patches while it rains */
  function drawPuddles(/** @type {any} */ r) {
    const k = Math.max(WX.rain, 0.0);
    if (k < 0.15) return;
    r.fx.style({ onMat: true, z: 0, lit: false, blend: 'alpha' });
    r.fx.mirrorStyle({ row: 1, jitter: 1, gap: 0.3, stretch: 1.2 });
    for (const [x, y, w, h] of PUDDLES) r.fx.mirror(x - w / 2, y - h / 2, w, h, y - h / 2, 0xe8f4ff, 1 * k, ((t * 4) | 0) % 9);
    r.fx.style({ onMat: false });
  }

  function drawSnow(/** @type {any} */ r) {
    if (snowAcc < 0.02) return;
    r.batch.style(SNOWST);
    const th = 3 + Math.round(snowAcc * 5);
    for (const [x0, y0, x1, y1] of CAP_LINES) {
      const len = Math.abs(x1 - x0), dir = x1 >= x0 ? 1 : -1;
      for (let i = 0; i < len; i += 2) {
        const x = x0 + dir * i, y = y0 + ((y1 - y0) * i) / len, bump = hash2(i, x0 | 0, 5) > 0.7 ? 1 : 0;
        r.batch.rect(x, y - th - bump, 2, th + bump, i % 8 < 2 ? AIRC.cap[2] : AIRC.cap[0]);
      }
    }
    const n = Math.round(snowCaps.length * snowAcc);
    for (let i = 0; i < n; i++) { const c = snowCaps[i]; r.batch.rect(c[0], c[1], c[2], c[3], i % 3 ? AIRC.cap[1] : AIRC.cap[0]); }
  }

  const hit = (/** @type {number[]} */ b, /** @type {number} */ x, /** @type {number} */ y, pad = 0) => x >= b[0] - pad && x <= b[0] + b[2] + pad && y >= b[1] - pad && y <= b[1] + b[3] + pad;
  function tapAt(/** @type {number} */ x, /** @type {number} */ y) {
    for (let i = 0; i < hangBoxes.length; i++) if (hit(hangBoxes[i], x, y, 4)) {
      const k = M.hangs[i];
      k.push((x < HANGS[i].x ? 1 : -1) * 90);
      const q = lanterns[order.indexOf(i)];
      q.set(!q.lit, false); q.thr = q.lit ? -1 : 2;   // a tapped lantern stays as set
      return true;
    }
    if (hit(HOT.bell, x, y)) { M.bell.push(x < 1.487 * U ? 170 : -170); SND?.bell(); for (const k of M.birds) k.scatter(0.7 * U, 0.26 * H, 400); return true; }
    if (hit(HOT.stall, x, y)) { npcs.tapStall(); SND?.clink(); return true; }
    if (hit(HOT.shut, x, y)) { shutOver = shutK > 0.5 ? 0 : 1; SND?.shutter(); return true; }
    const c = npcs.cat;
    if (Math.abs(x - c.x) < 20 && y > c.y - 26 && y < c.y + 8) { npcs.tapCat(); return true; }
    if (hit(HOT.canal, x, y)) { M.water.splash(x, 90); rip.push([x, y, t]); SND?.ripple(); return true; }
    return false;
  }
  TAP = tapAt;
  return self;
};

// ---- env: day/night blend, then the weather's multipliers
const day = ENV;
const night = nightEnv(day);
{ // the plane fog colours (nested under fog.layers) are not tinted by nightEnv: pull them to night too; moonlight is blue
  const fl = /** @type {any} */ (night).fog?.layers;
  if (fl) for (const k of Object.keys(fl)) if (Array.isArray(fl[k].color)) fl[k].color = fl[k].color.map((/** @type {number} */ c, /** @type {number} */ i) => c * [0.09, 0.12, 0.26][i]);
  const sun = /** @type {any} */ (night).sun;
  if (sun && Array.isArray(sun.color)) { sun.color = [0.55, 0.68, 1]; sun.intensity = (sun.intensity ?? 1) * 2.6; }
}
const env = blendEnv({}, day, night, 0);
function applyEnv() {
  blendEnv(env, day, night, nightK);
  const e = /** @type {any} */ (env), r = WX.rain, s = WX.snow, m = WX.mist;
  if (e.sun) e.sun.intensity *= 1 - 0.62 * r - 0.35 * s - 0.5 * m;
  if (e.ambient) for (const k of ['near', 'far']) {
    const a = e.ambient[k];
    if (!a) continue;
    a[0] *= 1 - 0.25 * r + 0.35 * s + 0.45 * m; a[1] *= 1 - 0.12 * r + 0.4 * s + 0.5 * m; a[2] *= 1 + 0.08 * r + 0.55 * s + 0.55 * m;
  }
}

/** @type {any} */ let SND = null;
/** @type {any} */ let TAP = null;
export async function mount(/** @type {HTMLCanvasElement} */ canvas, opts = {}) {
  let paused = false;
  const apply = (/** @type {number} */ hour) => { hourNow = ((hour % 24) + 24) % 24; skyU = hourToSky(hour); nightK = hourToNight(hour); };
  apply(opts.hour ?? 19);
  const setW = (/** @type {string} */ w) => {
    weather = /** @type {any} */ (w === 'rain' || w === 'snow' || w === 'mist' ? w : 'clear');
    WT.rain = weather === 'rain' ? 1 : 0; WT.snow = weather === 'snow' ? 1 : 0; WT.mist = weather === 'mist' ? 1 : 0;
  };
  setW(opts.weather ?? 'clear');
  if (weather !== 'clear') for (const k of /** @type {const} */ (['rain', 'snow', 'mist'])) WX[k] = WT[k];
  const app = await createApp({ canvas, width: W, height: H, seed: B.seed, rendererOptions: { depth: B.stack.depth }, scenes: { main: scene }, initial: 'main', audio: { manifest: {}, storageKey: null } });
  const sound = createStreetAudio(app);
  SND = sound;
  app.renderer.setEnvironment(env);
  app.renderer.setAutoQuality?.(opts.quality !== 'high');
  const px = /** @type {any} */ (globalThis).__px;
  if (px) { px.life = () => (M ? M.life.stats : null); px.lights = () => LIGHTS; }
  const baseI = LIGHTS.map((l) => l.intensity ?? 1);
  const relight = () => LIGHTS.forEach((l, i) => { l.intensity = baseI[i] * lampLevel(nightK); });
  relight();

  // ---- input: drag / swipe / arrows pan; a tap is a hotspot
  canvas.style.touchAction = 'none';
  let down = /** @type {null | { x: number, y: number, cam: number, moved: boolean, id: number }} */ (null);
  const toScene = (/** @type {PointerEvent} */ e) => { const b = canvas.getBoundingClientRect(); return [((e.clientX - b.left) / b.width) * W, ((e.clientY - b.top) / b.height) * H]; };
  const onDown = (/** @type {PointerEvent} */ e) => { const [x, y] = toScene(e); down = { x, y, cam: CAM.x, moved: false, id: e.pointerId }; CAM.vx = 0; try { canvas.setPointerCapture?.(e.pointerId); } catch { /* synthetic pointer */ } };
  const onMove = (/** @type {PointerEvent} */ e) => {
    if (!down || e.pointerId !== down.id) return;
    const [x] = toScene(e), dx = x - down.x;
    if (Math.abs(dx) > 5) down.moved = true;
    if (down.moved) CAM.x = Math.max(PAN.min, Math.min(PAN.max, Math.round(down.cam - dx)));
  };
  const onUp = (/** @type {PointerEvent} */ e) => {
    if (!down || e.pointerId !== down.id) return;
    const d = down; down = null;
    if (!d.moved) TAP?.(d.cam + d.x, d.y);
  };
  const onCancel = () => { down = null; };
  const onKey = (/** @type {KeyboardEvent} */ e) => {
    const tg = /** @type {HTMLElement | null} */ (e.target);
    if (tg && /^(INPUT|SELECT|BUTTON|TEXTAREA)$/.test(tg.tagName)) return;
    if (e.key === 'ArrowLeft') CAM.vx = -240; else if (e.key === 'ArrowRight') CAM.vx = 240;
  };
  canvas.addEventListener('pointerdown', onDown); canvas.addEventListener('pointermove', onMove);
  canvas.addEventListener('pointerup', onUp); canvas.addEventListener('pointercancel', onCancel);
  canvas.addEventListener('keydown', onKey);
  app.start();
  return {
    size: [W, H],
    setTime(hour) { apply(hour); relight(); },
    setMuted(m) { sound.setMuted(m); },
    setWeather(w) { setW(w); },
    setQuality(q) { app.renderer.setAutoQuality?.(q === 'auto'); if (q !== 'auto') app.renderer.setQuality?.(q); },
    pause(on) { paused = on; px?.pause?.(on); },
    isPaused: () => paused,
    destroy() {
      SND = null; sound.dispose(); app.stop(); app.renderer?.dispose?.();
      canvas.removeEventListener('pointerdown', onDown); canvas.removeEventListener('pointermove', onMove);
      canvas.removeEventListener('pointerup', onUp); canvas.removeEventListener('pointercancel', onCancel); canvas.removeEventListener('keydown', onKey);
    },
  };
}
void sAtX;
