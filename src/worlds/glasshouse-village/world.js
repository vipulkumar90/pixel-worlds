// @ts-check
// Glasshouse Village: a golden-hour fantasy village edge with a big iron-and-glass greenhouse, cottages, a fountain,
// lanterns, layered forest hills and a painted sky that turns to dusk and night. Foliage, vines and flowers sway in ONE
// wind; pollen drifts by day, fireflies at dusk; rain, snow and mist each change the whole scene.
// Drag / swipe / arrow keys to pan. Tap the fountain, the lanterns, the cat or the flower bed.
import plan from './plan.json' with { type: 'json' };
import { createGlassAudio } from './audio.js';
import { createApp, setFrame, withUrlEnv, bakeScene, blockoutScene, buildPalette, registerPalette, hexToLinear,
  createWind, createLife, createField, createWarp, planShapeBox, blendEnv, makeStyle, Z,
  shapeOf, formOf, materialOf, paintSurface, Plate, skyGradient, cloudField, rampFrom, createToneClock,
  createParticles, defineEmitters, createWeather, createCollider, createBlades, createStrands, createPuffs, createCritters,
  createCloudDrift, bridgeLife, hash2 } from '../../engine/pixelcore.js';
import { nightEnv, hourToNight, lampLevel } from '../../shared/daynight';
import { createNpcs, ALL_RAMPS } from './npc.js';

const [W, H] = plan.size, S = setFrame(W, H);
const SHAPES = /** @type {any[]} */ (plan.shapes);
const B = blockoutScene(plan, { view: [W, H], spare: 92, paint: { shapeOf, formOf, materialOf, paintSurface } });
const SCENE_W = B.size[0];
const U = W; // px per frame unit of plan generation

// ---- colours the page adds to the plan's palette (sky keys, figure ramps, particles)
// sky tone indices: 1-8 gradient top->bottom, 9 cloud shade, 10 body, 11 lit, 12 rim
const SKY_COLORS = [
  [...rampFrom([0x4f86bf, 0x8fb8d8, 0xe9dcb4], 8), 0x9a8aa0, 0xd8c0b0, 0xfff0d0, 0xffffff],
  [...rampFrom([0x2c2a66, 0x9a4e7c, 0xffa858], 8), 0x5a3a68, 0xb86a78, 0xffc080, 0xffe8b0],
  [...rampFrom([0x060914, 0x10173a, 0x2a3860], 8), 0x0c1230, 0x1c2848, 0x3a4c74, 0x5a6c94],
];
const GRASSR = rampFrom([0x2c5a2a, 0x4a8a3a, 0x8ac050], 3), VINE = rampFrom([0x1c3a24, 0x3a7a3c, 0x7ac060], 3);
const AIRC = { rain: [0xb8c8dc, 0xdce6f0], snow: [0xffffff, 0xdce6f0, 0xb8c8dc], mist: [0xdce6f0, 0xb8c8dc],
  smoke: [0xe0d4c4, 0xa89c98, 0x78706c], petal: [0xf07a96, 0xf6d060, 0xb890e8], fly: [0xd8ff7a, 0xfff6a0], pollen: [0xfff0b0, 0xffe090],
  bird: [0x2a2630, 0x5a5060, 0xd0705a], drop: [0x8cc8e8, 0xd0f0ff] };
const EXTRA = [...GRASSR, ...VINE, ...Object.values(AIRC).flat(), ...ALL_RAMPS.flat()];
registerPalette('plan', buildPalette({ colors: [...B.colors, ...SKY_COLORS.flat(), ...EXTRA] }));
const ENV = withUrlEnv(B.stack.apply({ ...B.env, palette: 'plan', bloom: { halo: 0 }, lights: { dither: 0.02 } }));
ENV.areas = ENV.areas ?? [];

const KEYS = /** @type {any[]} */ ([]);
const skyStage = { name: 'sky keys', paint(/** @type {any} */ ctx) {
  const pb = ctx.layers.sky;
  if (!pb) return;
  const idx = [1, 2, 3, 4, 5, 6, 7, 8];
  const plate = (/** @type {number} */ gy, /** @type {number} */ cover) => {
    const P = new Plate(pb.w, pb.h);
    skyGradient(P, 0, 0, pb.w, pb.h, idx, { seam: Math.round(pb.h / 7 * 0.9), warp: 22, curve: 1.0, seed: B.seed, glow: { x: pb.w * 0.3, y: gy, r: pb.w * 0.4, ry: pb.h * 0.45, steps: 3, toward: 'end' } });
    cloudField(P, { top: pb.h * 0.02, bottom: pb.h * 0.62, tones: { shade: 9, body: 10, lit: 11, rim: 12 }, seed: B.seed + 3, cover: cover + 0.2, cell: [pb.w * 0.09, pb.h * 0.17], soft: 0.9, belly: 8, light: [-1, -0.4] });
    return P;
  };
  const A = plate(pb.h * 0.62, 0.42), D = plate(pb.h * 0.7, 0.5), N = plate(pb.h * 0.8, 0.28);
  A.flush(pb, SKY_COLORS[0], { despeckle: false });
  KEYS.push({ plate: A, colors: SKY_COLORS[0] }, { plate: D, colors: SKY_COLORS[1] }, { plate: N, colors: SKY_COLORS[2] });
} };

// ---- lamps: the plan's, capped at what the renderer lights; a hamlet window is just emissive
const LIGHTS = B.lamps.filter((l) => l.layer === B.layerOf.play).map((l, i) => {
  const [w, h] = B.layerBox[l.layer], on = [0, 0];
  for (const s of SHAPES) {
    const b = B.layerOf[s.plane] === l.layer && !s.figure && planShapeBox(s.shape), u = b && l.x / w - b[0], v = b && l.y / h - b[1];
    if (b && u >= 0 && u <= b[2] && v >= 0 && v <= b[3]) on[/light|opening/.test(s.role) ? 0 : 1]++;
  }
  return { name: `lamp${i + 1}`, ...l, color: hexToLinear(l.color), kind: 'point', ...(on[0] && on[1] ? { soft: true, intensity: 0.14 } : {}) };
});
const LANTERN_CENTERS = SHAPES.filter((s) => /^lantern-/.test(s.id)).map((s) => { const b = /** @type {number[]} */ (planShapeBox(s.shape)); return [(b[0] + b[2] / 2) * SCENE_W, (b[1] + b[3] / 2) * H]; });
const LANTERN_LAMPS = LIGHTS.filter((l) => LANTERN_CENTERS.some((c) => Math.hypot(c[0] - l.x, c[1] - l.y) < 14));   // the post lanterns (hotspot: toggle)
const lanternOn = LANTERN_LAMPS.map(() => 1), lanternK = LANTERN_LAMPS.map(() => 1);

// ---- world geometry (scene px), from the plan's frame units
const HOT = {
  fountain: [U * 0.95, H * 0.62, U * 0.28, H * 0.26],
  bed: [U * 0.06, H * 0.69, U * 0.34, H * 0.13],
};
const LANTERN_BOX = LANTERN_LAMPS.map((l) => [l.x - 12, l.y - 14, 24, 30]);
const GROUND_Y0 = H * 0.66;

/** hour -> sky key position: 0 day, 1 dusk, 2 night */
const hourToSky = (/** @type {number} */ h) => { h = ((h % 24) + 24) % 24; return h < 5 ? 2 : h < 7 ? 2 - (h - 5) : h < 16 ? 0 : h < 18.5 ? (h - 16) / 2.5 : h < 21 ? 1 + (h - 18.5) / 2.5 : 2; };

/** @type {any} */ let M;
let skyU = 0, nightK = 0;
const WX = { rain: 0, snow: 0, mist: 0 }, WT = { rain: 0, snow: 0, mist: 0 };
/** @type {'clear'|'rain'|'snow'|'mist'} */ let weather = 'clear';
const FLY = Array.from({ length: 16 }, (_, i) => ({ x: 120 + hash2(i, 1, 7) * (SCENE_W - 240), y: 236 + hash2(i, 2, 7) * 100, ax: 14 + hash2(i, 3, 7) * 30, ay: 6 + hash2(i, 4, 7) * 14, f: 0.2 + hash2(i, 5, 7) * 0.4, p: hash2(i, 6, 7) * 6.28 }));
const POL = Array.from({ length: 18 }, (_, i) => ({ x: hash2(i, 11, 9) * SCENE_W, y: 120 + hash2(i, 12, 9) * 200, s: 3 + hash2(i, 13, 9) * 6, p: hash2(i, 14, 9) * 6.28 }));
const STARS = Array.from({ length: 24 }, (_, i) => ({ x: hash2(i, 21, 5), y: hash2(i, 22, 5) * 0.55, v: hash2(i, 23, 5) }));
const CAM = { x: B.first[0], y: 0, vx: 0 };
const PAN = { min: 0, max: Math.max(0, SCENE_W - W) };
const snowCaps = /** @type {number[][]} */ ([]);
// snow lines (scene px): [x0, y0, x1, y1] along roofs, eaves and tops
const CAP_LINES = [
  [0, 0.47, 0.16, 0.30], [0.16, 0.30, 0.32, 0.47], [1.30, 0.45, 1.47, 0.27], [1.47, 0.27, 1.64, 0.45], [1.62, 0.51, 1.74, 0.38], [1.74, 0.38, 1.86, 0.51],
  [0.245, 0.295, 0.808, 0.295], [0.245, 0.31, 0.452, 0.17], [0.808, 0.31, 0.601, 0.17], [0.04, 0.46, 0.28, 0.46], [1.34, 0.44, 1.60, 0.44], [1.36, 0.66, 1.80, 0.66], [0.26, 0.56, 0.793, 0.56],
].map((l) => [l[0] * U, l[1] * H, l[2] * U, l[3] * H]);
for (let i = 0; i < 130; i++) snowCaps.push([hash2(i, 31, 3) * SCENE_W, GROUND_Y0 + 8 + hash2(i, 32, 3) * (H - GROUND_Y0 - 14), Math.round(8 + hash2(i, 33, 3) * 18), Math.round(2 + hash2(i, 34, 3) * 3)]);
const PUDDLES = [[544, 288, 96, 14], [397, 310, 110, 15], [768, 324, 130, 15], [192, 313, 96, 13]];

/** @param {any} baked @param {any} events @param {any} ps @param {Record<string, number>} EM */
function createMovers(baked, events, ps, EM) {
  const wind = createWind({ x: S.len(10), gust: S.len(16), seed: B.seed });
  const rects = [[0.245 * U, 0.17 * H, 0.563 * U, 0.01 * H], [0.423 * U, 0.04 * H, 0.207 * U, 0.01 * H], [0, 0.30 * H, 0.32 * U, 0.01 * H], [1.30 * U, 0.27 * H, 0.34 * U, 0.01 * H]];
  const col = createCollider({ rects });
  const life = createLife({ wind, particles: ps, events, collider: col, emit: EM, view: [W, H], seed: B.seed, layers: B.stack });
  const air = life.add(createField('wind', { amp: S.len(3) }));
  for (const m of B.motion) {
    const layer = baked.buffers[m.layer], plane = B.stack.planes.find((p) => p.name === m.layer), [x, y, w, h] = m.box;
    if (!layer || m.op !== 'warp') continue;
    life.add(createWarp({ layer, name: m.layer, ...(plane ? { plane } : {}), x, y, w, h, field: air, pin: 'bottom', amp: m.layer === B.layerOf.play ? m.amp * 2.4 : m.amp }));
  }
  // grass and flowers on the front lawn lip and round the bed; vines and pots under the glass; ivy on the eaves
  for (const [x, y, w] of [[30, 292, 140], [180, 292, 80], [700, 352, 100], [820, 352, 100], [1020, 332, 100], [240, 345, 120]]) life.add(createBlades({ x, y, w, colors: GRASSR, preset: 'grass', count: 10 }));
  for (const [x, y, w, len] of [[172, 108, 110, 22], [290, 108, 90, 18], [390, 108, 100, 26], [18, 168, 90, 24], [950, 160, 70, 24]]) life.add(createStrands({ x, y, w, len, colors: VINE, preset: 'vine' }));
  for (const [x, y] of [[0.337 * U, 0.355 * H], [0.704 * U, 0.355 * H]]) life.add(createStrands({ x, y, w: 16, len: 26, colors: VINE, preset: 'vine' }));
  // chimney smoke
  life.add(createPuffs({ x: 0.24 * U, y: 0.22 * H, preset: 'smoke', colors: AIRC.smoke, len: 70 }));
  life.add(createPuffs({ x: 1.54 * U, y: 0.20 * H, preset: 'smoke', colors: AIRC.smoke, len: 70 }));
  // birds on the ridges and the finial
  life.add(createCritters({ spots: [[0.16 * U, 0.30 * H], [0.16 * U + 12, 0.30 * H + 6], [0.715 * U + 4, 22]], preset: 'birds', colors: AIRC.bird, scare: 70 }));
  life.add(createCritters({ spots: [[1.47 * U, 0.27 * H + 1], [1.47 * U + 9, 0.27 * H + 5], [1.56 * U, 0.66 * H]], preset: 'birds', colors: AIRC.bird, scare: 70 }));
  // butterflies over the bed
  life.add(createCritters({ x: 0.2 * U, y: 0.66 * H, count: 3, spacing: 26, preset: 'insects', colors: AIRC.petal }));
  // weather kits: levels are faded by setLevel; mist wisps are added while it is misty
  const rain = life.add(createWeather(ps, { kind: 'rain', density: 6, colors: AIRC.rain, alpha: 1, splash: true, view: [W, H] }));
  const snow = life.add(createWeather(ps, { kind: 'snow', density: 6.5, colors: AIRC.snow, view: [W, H] }));
  rain.setLevel(0); snow.setLevel(0);
  /** @type {any[]} */ const mist = [];
  bridgeLife(events, life, {
    splash: { burst: ['drop', 16, -90, 70], disturb: [24, 90] },
    petals: { burst: ['petal', 46, -90, 160], disturb: [30, 140], puff: [26, 30] },
  });
  return { life, wind, rain, snow, mist, sky: /** @type {any[]} */ ([]), ps, col };
}

const scene = (/** @type {any} */ app) => {
  /** @type {any} */ let clock = null;
  /** @type {any} */ let baked = null;
  const ps = createParticles({ capacity: 1200, seed: B.seed });
  const EM = defineEmitters(ps, {
    drop: { preset: 'spray', colors: AIRC.drop },
    petal: { preset: 'petals', colors: AIRC.petal, size: [3, 2] },
    splash: { preset: 'splash', colors: AIRC.rain },
  });
  const npcs = createNpcs({ ps, EM, S });
  const SNOWST = makeStyle({ z: Z.FRONT, emis: 0, occ: 0 });
  let t = 0, snowAcc = 0;
  const self = {
    camera: CAM,
    enter() {
      baked = bakeScene({ layers: B.stack.layers, stages: [skyStage, ...B.stages], view: [W, H], size: B.size, seed: B.seed });
      app.renderer.setEnvironment(env);
      app.renderer.preloadPalette('plan');
      app.setLayers(baked);
      M = createMovers(baked, app.events, ps, EM);
      M.npcsRef = npcs;
      M.life.update(0, CAM);
      applyEnv();
    },
    update(/** @type {number} */ dt) {
      t += dt;
      CAM.x = Math.max(PAN.min, Math.min(PAN.max, CAM.x + CAM.vx * dt));
      CAM.vx *= 0.9; if (Math.abs(CAM.vx) < 4) CAM.vx = 0;
      for (const k of /** @type {const} */ (['rain', 'snow', 'mist'])) WX[k] += (WT[k] - WX[k]) * Math.min(1, dt * 0.8);
      M.rain.setLevel(WX.rain); M.snow.setLevel(WX.snow);
      snowAcc = Math.min(1, Math.max(0, snowAcc + (WT.snow > 0.5 ? dt / 9 : -dt / 12)));
      // mist wisps come and go
      if (WT.mist > 0.5 && !M.mist.length) for (const [y, h, sp, sz] of [[0.52, 0.18, 4, 1], [0.66, 0.22, -6, 1.3], [0.82, 0.2, 8, 1.5]])
        M.mist.push(M.life.add(createCloudDrift({ x: 0, y: y * H, w: SCENE_W, h: h * H, count: 9, speed: sp, kind: 'puff', size: [26 * sz, 60 * sz], colors: AIRC.mist, z: y > 0.7 ? Z.FRONT + 0.02 : Z.PROP })));
      const skyPl = B.stack.planes.find((p) => p.name === 'sky');
      if (nightK < 0.5 && !M.sky.length && skyPl) M.sky.push(M.life.add(createCloudDrift({ x: 0, y: 30, w: B.layerBox.sky[0], h: 120, count: 5, speed: 2.5, kind: 'wisp', colors: AIRC.mist, plane: skyPl })));
      if (nightK >= 0.5 && M.sky.length) { for (const k of M.sky) M.life.remove(k); M.sky.length = 0; }
      if (WT.mist < 0.5 && WX.mist < 0.05 && M.mist.length) { for (const k of M.mist) M.life.remove(k); M.mist.length = 0; }
      applyEnv();
      npcs.update(dt, t);
      SND?.update(dt, { nightK, WX, snow: snowAcc, g: npcs.gardener, k: npcs.child, camX: CAM.x });
      M.life.update(dt, CAM);
      M.ps.update(dt, M.col, M.wind.sample);
    },
    render(/** @type {any} */ r) {
      if (!clock && KEYS.length && baked) clock = createToneClock(baked.buffers.sky, KEYS, { sweep: 0.85, dir: 'down' });
      if (clock && clock.set(skyU)) r.updateLayerRect('sky', 0, clock.y0, clock.layer.w, clock.y1 - clock.y0);
      const day = 1 - nightK;
      drawSkyBodies(r, day);
      M.life.draw(r.batch, 0, r.camera);
      npcs.draw(r, nightK);
      drawHotspots(r);
      drawSnow(r);
      M.life.draw(r.batch, 1);
      M.ps.drawInto?.(r.batch, r.fx);
      M.life.drawFx(r.fx);
      drawPuddles(r);
      drawBeams(r, day);
      drawAir(r, day);
      M.life.lights(r);
      // lights: the lanterns, the windows, the child's lantern; nearest the view first, 11 at most
      const cx = CAM.x + W / 2;
      const lits = LIGHTS.filter((l) => Math.abs(l.x - cx) < W * 0.85).sort((a, b) => Math.abs(a.x - cx) - Math.abs(b.x - cx)).slice(0, 11);
      for (const l of lits) r.addLight(l);
      const cl = npcs.childLight(nightK);
      if (cl.on && Math.abs(cl.x - cx) < W * 0.7) r.addLight({ name: 'child', x: cl.x, y: cl.y, radius: 54, color: hexToLinear(0xffc070), kind: 'point', soft: true, intensity: 0.7, layer: B.layerOf.play });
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
      const sx = ox + 150, sy = 120 + skyU * 90;
      r.fx.glow(sx, sy, 90, 0xffd890, 0.55 * fog * day, 2);
      r.fx.circle(sx, sy, 11, 0xfff0c8, 0.95 * fog * day);
    }
    if (nightK > 0.3) {
      const a = nightK * (1 - Math.min(1, WX.rain + WX.snow + WX.mist));
      for (const s of STARS) if (s.v < a) r.fx.point(ox + s.x * W * 1.15, s.y * H, 2, 0xdce6ff, 0.5 + 0.5 * s.v);
      r.fx.glow(ox + 460, 74, 50, 0xb8c8ff, 0.35 * a, 2);
      r.fx.circle(ox + 460, 74, 9, 0xeef2ff, a);
    }
    r.fx.style({ z: 0, blend: 'alpha' });
  }

  /** pollen by day, fireflies from dusk, mist veil */
  /** sun shafts through the glass roof: additive light strips, cut by the transoms; they fade with the day and weather */
  function drawBeams(/** @type {any} */ r, /** @type {number} */ day) {
    const k = day * (1 - Math.min(1, WX.rain + WX.mist * 0.8 + WX.snow * 0.5)) * (nightK < 0.6 ? 1 : 0);
    if (k < 0.05) return;
    r.fx.style({ z: Z.PROP - 0.02, lit: false, blend: 'add', gain: 1 });
    const g0 = 0.30 * H, tr = [0.31, 0.36, 0.425, 0.49, 0.555].map((v) => v * H);
    for (let i = 0; i < 4; i++) {
      const x0 = 0.28 * U + i * 0.115 * U + Math.sin(t * 0.07 + i) * 3, wdt = 20 + (i % 2) * 8, sl = 34;
      for (let j = 0; j < 4; j++) {
        const ya = tr[j] + 2, yb = tr[j + 1] - 1, xa = x0 + sl * (ya - g0) / (0.25 * H), xb = x0 + sl * (yb - g0) / (0.25 * H);
        r.fx.quad(xa, ya, xa + wdt, ya, xb + wdt, yb, xb, yb, 0xfff0b8, 0.22 * k);
      }
    }
    r.fx.style({ z: 0, blend: 'alpha' });
  }

  function drawAir(/** @type {any} */ r, /** @type {number} */ day) {
    const calm = 1 - Math.min(1, WX.rain + WX.snow);
    r.fx.style({ z: 0, lit: false, blend: 'add', air: true, gain: 1.3 });
    if (day > 0.4 && calm > 0.3) {
      const wk = M.wind.sample ? 1 : 0;
      for (const p of POL) {
        const x = (p.x + t * (7 + p.s * 1.5) * wk + Math.sin(t * 0.7 + p.p) * 10) % SCENE_W, y = p.y + Math.sin(t * 0.5 + p.p * 2) * 12;
        if (x < CAM.x - 8 || x > CAM.x + W + 8) continue;
        r.fx.point(x, y, 2, AIRC.pollen[p.s > 5 ? 1 : 0], 0.65 * day * calm);
      }
    }
    if (nightK > 0.25 && calm > 0.3) {
      for (const f of FLY) {
        const x = f.x + Math.sin(t * f.f + f.p) * f.ax, y = f.y + Math.cos(t * f.f * 1.3 + f.p) * f.ay, b = Math.max(0, Math.sin(t * 1.6 + f.p * 3));
        if (x < CAM.x - 20 || x > CAM.x + W + 20) continue;
        r.fx.glow(x, y, 7, 0xd8ff7a, 0.45 * b * nightK, 2);
        r.fx.point(x, y, 2, AIRC.fly[1], b * nightK);
      }
    }
    if (WX.mist > 0.02) {
      r.fx.style({ z: 0, lit: false, blend: 'alpha', air: true, gain: 1 });
      r.fx.veilRect(CAM.x, 150, W, H - 150, 0xcdd6d4, 0.38 * WX.mist * (0.4 + 0.6 * day), 0, 0);
    }
    r.fx.style({ z: 0, blend: 'alpha', air: false, gain: 1 });
  }

  /** reflective puddles, only while it rains (a mirror of the frame inside the baked reflective patches) */
  function drawPuddles(/** @type {any} */ r) {
    const k = WX.rain;
    if (k < 0.15) return;
    r.fx.style({ onMat: true, z: 0, lit: false, blend: 'alpha' });
    r.fx.mirrorStyle({ row: 1, jitter: 1, gap: 0.3, stretch: 1.2 });
    for (const [x, y, w, h] of PUDDLES) r.fx.mirror(x - w / 2, y - h / 2, w, h, y - h / 2, 0xe8f4ff, 1 * k, ((t * 4) | 0) % 9);
    r.fx.style({ onMat: false });
  }

  function drawHotspots(/** @type {any} */ r) {
    r.batch.style({ z: Z.FRONT, emis: 0, occ: 0 });
    LANTERN_LAMPS.forEach((l, i) => { if (lanternK[i] < 0.5) r.batch.rect(l.x - 5, l.y - 6, 10, 14, 0x3a2c20); });
  }

  function drawSnow(/** @type {any} */ r) {
    if (snowAcc < 0.02) return;
    r.batch.style(SNOWST);
    const th = 3 + Math.round(snowAcc * 5);
    for (const [x0, y0, x1, y1] of CAP_LINES) {
      const len = Math.abs(x1 - x0), dir = x1 >= x0 ? 1 : -1;
      for (let i = 0; i < len; i += 2) {
        const x = x0 + dir * i, y = y0 + ((y1 - y0) * i) / len, bump = hash2(i, x0 | 0, 5) > 0.7 ? 1 : 0;
        r.batch.rect(x, y - th - bump, 2, th + bump, i % 8 < 2 ? AIRC.snow[2] : AIRC.snow[0]);
      }
    }
    const n = Math.round(snowCaps.length * snowAcc);
    for (let i = 0; i < n; i++) { const c = snowCaps[i]; r.batch.rect(c[0], c[1], c[2], c[3], i % 3 ? AIRC.snow[1] : AIRC.snow[0]); }
  }
  return self;
};

// ---- env: day/night blend, then the weather's multipliers
const day = ENV;
const night = nightEnv(day);
{ // the plane fog colours (nested under fog.layers) are not tinted by nightEnv: pull them to night too
  const fl = /** @type {any} */ (night).fog?.layers;
  if (fl) for (const k of Object.keys(fl)) if (Array.isArray(fl[k].color)) fl[k].color = fl[k].color.map((/** @type {number} */ c, /** @type {number} */ i) => c * [0.09, 0.12, 0.26][i]);
}
const env = blendEnv({}, day, night, 0);
/** @type {any} */ let ENV_PATCH = null;
function applyEnv() {
  blendEnv(env, day, night, nightK);
  const e = /** @type {any} */ (env), r = WX.rain, s = WX.snow, m = WX.mist;
  if (e.sun) e.sun.intensity *= 1 - 0.62 * r - 0.35 * s - 0.5 * m;
  if (e.ambient) for (const k of ['near', 'far']) {
    const a = e.ambient[k];
    if (!a) continue;
    // rain: cool and dim; snow: bright and blue-white; mist: flat and pale
    a[0] *= 1 - 0.25 * r + 0.35 * s + 0.45 * m; a[1] *= 1 - 0.12 * r + 0.4 * s + 0.5 * m; a[2] *= 1 + 0.08 * r + 0.55 * s + 0.55 * m;
  }
  void ENV_PATCH;
}

/** @type {any} */ let SND = null;
export async function mount(/** @type {HTMLCanvasElement} */ canvas, opts = {}) {
  let paused = false;
  const apply = (/** @type {number} */ hour) => { skyU = hourToSky(hour); nightK = hourToNight(hour); };
  apply(opts.hour ?? 18);
  const setW = (/** @type {string} */ w) => {
    weather = /** @type {any} */ (w === 'rain' || w === 'snow' || w === 'mist' ? w : 'clear');
    WT.rain = weather === 'rain' ? 1 : 0; WT.snow = weather === 'snow' ? 1 : 0; WT.mist = weather === 'mist' ? 1 : 0;
  };
  setW(opts.weather ?? 'clear');   // the shell owns ?weather= and validates it
  if (weather !== 'clear') for (const k of /** @type {const} */ (['rain', 'snow', 'mist'])) WX[k] = WT[k];
  const app = await createApp({ canvas, width: W, height: H, seed: B.seed, rendererOptions: { depth: B.stack.depth }, scenes: { main: scene }, initial: 'main', audio: { manifest: {}, storageKey: 'gh.audio' } });
  const sound = createGlassAudio(app);
  SND = sound;
  app.renderer.setEnvironment(env);
  app.renderer.setAutoQuality?.(opts.quality !== 'high');
  const px = /** @type {any} */ (globalThis).__px;
  if (px) { px.life = () => (M ? M.life.stats : null); px.lights = () => LIGHTS; }
  const baseI = LIGHTS.map((l) => l.intensity ?? 1);
  const relight = () => LIGHTS.forEach((l, i) => {
    const li = LANTERN_LAMPS.indexOf(l);
    l.intensity = baseI[i] * lampLevel(nightK) * (li >= 0 ? lanternK[li] : 1);
  });
  relight();

  // ---- input: drag / swipe / arrows pan; a tap is a hotspot
  canvas.style.touchAction = 'none';
  let down = /** @type {null | { x: number, y: number, cam: number, moved: boolean, id: number }} */ (null);
  const toScene = (/** @type {PointerEvent} */ e) => { const b = canvas.getBoundingClientRect(); return [((e.clientX - b.left) / b.width) * W, ((e.clientY - b.top) / b.height) * H]; };
  canvas.addEventListener('pointerdown', (e) => { const [x, y] = toScene(e); down = { x, y, cam: CAM.x, moved: false, id: e.pointerId }; CAM.vx = 0; canvas.setPointerCapture?.(e.pointerId); });
  canvas.addEventListener('pointermove', (e) => {
    if (!down || e.pointerId !== down.id) return;
    const [x] = toScene(e), dx = x - down.x;
    if (Math.abs(dx) > 5) down.moved = true;
    if (down.moved) CAM.x = Math.max(PAN.min, Math.min(PAN.max, Math.round(down.cam - dx)));
  });
  const up = (/** @type {PointerEvent} */ e) => {
    if (!down || e.pointerId !== down.id) return;
    const d = down; down = null;
    if (!d.moved) tap(d.cam + d.x, d.y);
  };
  canvas.addEventListener('pointerup', up);
  canvas.addEventListener('pointercancel', () => { down = null; });
  canvas.addEventListener('keydown', (e) => { if (e.key === 'ArrowLeft') CAM.vx = -240; else if (e.key === 'ArrowRight') CAM.vx = 240; });

  const hit = (/** @type {number[]} */ b, /** @type {number} */ x, /** @type {number} */ y, pad = 0) => x >= b[0] - pad && x <= b[0] + b[2] + pad && y >= b[1] - pad && y <= b[1] + b[3] + pad;
  function tap(/** @type {number} */ x, /** @type {number} */ y) {
    const ev = app.events;
    for (let i = 0; i < LANTERN_BOX.length; i++) if (hit(LANTERN_BOX[i], x, y, 6)) { lanternOn[i] ^= 1; lanternK[i] = lanternOn[i]; relight(); SND?.lantern(!!lanternOn[i]); return; }
    if (hit(HOT.fountain, x, y)) { SND?.fountain(); ev.emit('splash', { x: HOT.fountain[0] + HOT.fountain[2] / 2, y: HOT.fountain[1] + 40 }); return; }
    if (hit(HOT.bed, x, y)) { ev.emit('petals', { x, y: Math.min(y, HOT.bed[1] + 14) }); return; }
    if (CATBOX(x, y)) return;
  }
  const CATBOX = (/** @type {number} */ x, /** @type {number} */ y) => {
    const n = M && M.npcsRef; if (!n) return false;
    const c = n.cat; if (Math.abs(x - c.x) < 20 && y > c.y - 24 && y < c.y + 8) { n.tapCat(); SND?.meow(); return true; }
    return false;
  };
  app.start();
  return {
    size: [W, H],
    setTime(hour) { apply(hour); relight(); },
    setMuted(m) { sound.setMuted(m); },
    setWeather(w) { setW(w); },
    setQuality(q) { app.renderer.setAutoQuality?.(q === 'auto'); if (q !== 'auto') app.renderer.setQuality?.(q); },
    pause(on) { paused = on; px?.pause?.(on); },
    isPaused: () => paused,
    destroy() { SND = null; sound.dispose(); app.stop(); app.renderer?.dispose?.(); },
  };
}
