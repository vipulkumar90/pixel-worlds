// Orbital Station: an observation promenade. plan.json (baked through the surface primitives) + live kits + figures.
// Scene 1280x360 on a 640x360 frame: drag / swipe or arrow keys to pan. Shift = hour: sunlit planet-side or eclipse.
import plan from './plan.json' with { type: 'json' };
import {
  createApp, setFrame, withUrlEnv, STEP, bakeScene, blockoutScene, buildPalette, registerPalette, hexToLinear, rampFrom,
  planShapeBox, blendEnv, shapeOf, formOf, materialOf, paintSurface, makeStyle, Z,
  createFigure, createBiped, contactShadow, createWind, createLife, createStrands, createBlades, createNet,
  createRotor, createDrifter, shapeBlob, formRound, createSprite, createPainted, createToneClock, createEmitterSwitch, createReflection, createJet, createWeather, createParticles, defineEmitters, createCollider,
} from '../../engine/pixelcore.js';
import { createStationSound } from './sound.js';
import { nightEnv, hourToNight, lampLevel } from '../../shared/daynight';

const [W, H] = plan.size;
const S = setFrame(W, H);
const SEED = 7;
const SCENE_W = plan.scene[0];

// ---- palette: the plan's tones + the ramps of everything live -------------------------------------------------
/** a planet tone as the eclipsed side shows it: 80 % toward a deep blue-black */
const NIGHTS = [0x04080f, 0x08111f, 0x0d1a2e];
const RING = 0x1c5a96;   // the atmosphere keeps a dim blue limb on the eclipsed side
const eclipse = (c) => { if ((c & 0xfcfcfc) === (0x4a96d8 & 0xfcfcfc)) return RING; const y = (((c >> 16) & 255) * 0.3 + ((c >> 8) & 255) * 0.6 + (c & 255) * 0.1) / 255; return NIGHTS[y < 0.3 ? 0 : y < 0.55 ? 1 : 2]; };
const RIM = 0xaee8ff, OUT = 0x0a0c11, DK_CY = 0x0c5a6a, DK_AM = 0x6a4410, DK_GR = 0x14683c, DK_PK = 0x70104a;
const SKIN = rampFrom([0x2c1810, 0x6e4030, 0xb07858, 0xdcaa84, 0xf6dcc0], 5);
const SUIT = rampFrom([0x4a1c08, 0xa8481a, 0xee7a2c, 0xffb870, 0xffe2b8], 5);
const TROU = rampFrom([0x4a4a5c, 0x9a9aae, 0xe4e4f0], 5);
const HAIR = rampFrom([0x0e0a12, 0x2a2038, 0x4c3a66], 4);
const BOT = rampFrom([0x2c3440, 0x6a788c, 0xaebccc, 0xf0f6fc], 5);
const HAZ = rampFrom([0x5a3200, 0xb06a00, 0xf0a020, 0xffd860], 4);
const WHEEL = rampFrom([0x7a3a00, 0xe08a10, 0xffc040], 3);
const DRONE = HAZ;
const CLOUDC = rampFrom([0x1f5a92, 0x2f72ae, 0x4486c2], 3);   // planet cloud bands: a step or two off the disc
const STEAM = [0xe8f0fa, 0xb4c4d8, 0x7488a8];
const HOLO = [0x1c6a88, 0x44e8ff, 0xcffaff];
const TANKC = rampFrom([0x1a5a70, 0x48c8c0, 0xb8fff0, 0xff8ad8], 4);
const CABLE = rampFrom([0x1a1f2b, 0x3a4458, 0x6c7a90], 3);
const BANNER = rampFrom([0x4a1030, 0xa02068, 0xff58a8], 3);
const VINE = rampFrom([0x1f5a3a, 0x3f9a58, 0x8be08a], 3);
const SHUT = rampFrom([0x1c2230, 0x3a465c, 0x5f6f8a, 0x8796b0], 4);
const SPARK = [0xfff0b0, 0xffb040, 0xff6a20];
const RAIN = [0xcfe6ff, 0x8fb4e0];

const B = blockoutScene(plan, { view: [W, H], figures: false, spare: 80, paint: { shapeOf, formOf, materialOf, paintSurface } });
registerPalette('plan', buildPalette({ colors: [...B.colors, 0xffffff, 0xbcd4ff, 0xffe8c0, OUT, DK_CY, DK_AM, DK_GR, DK_PK, RIM, ...NIGHTS, RING, 0x44e8ff, 0xffb040, 0x6dff9a],
  ramps: [SKIN, SUIT, TROU, HAIR, BOT, HAZ, WHEEL, TANKC, CABLE, BANNER, VINE, SHUT, STEAM, HOLO, SPARK, RAIN, CLOUDC] }));
const DAY = withUrlEnv(B.stack.apply({ ...B.env, palette: 'plan', areas: [], bloom: { halo: 0, sky: 0, intensity: 0.7, radius: 5 }, lights: { dither: 0.02 } }));

const LIGHTS = B.lamps.map((l, i) => {
  const [w, h] = B.layerBox[l.layer], on = [0, 0];
  for (const s of plan.shapes) {
    const b = B.layerOf[s.plane] === l.layer && !s.figure && planShapeBox(s.shape), u = b && l.x / w - b[0], v = b && l.y / h - b[1];
    if (b && u >= 0 && u <= b[2] && v >= 0 && v <= b[3]) on[/light|opening/.test(s.role) ? 0 : 1]++;
  }
  return { name: `lamp${i + 1}`, ...l, color: hexToLinear(l.color), kind: 'point', ...(on[0] && on[1] ? { soft: true, intensity: 0.3 } : {}) };
});
const SCREEN_LAMPS = [];     // console screens: they blink
const baseI = LIGHTS.map((l) => l.intensity ?? 1);

// ---- stars, painted into the sky layer (unlit space) ------------------------------------------------------------
const STARS = {
  name: 'stars',
  paint(ctx) {
    const pb = ctx.layers.sky, z = B.stack.layers.find((l) => l.name === 'sky').z;
    pb.brush({ z, occ: 0, emis: 0, nx: 0, ny: 0 });
    let s = 12345;
    const rnd = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
    for (let i = 0; i < 70; i++) {
      const x = Math.floor(rnd() * pb.w), y = Math.floor(rnd() * pb.h * 0.7), c = [0xffffff, 0xbcd4ff, 0xffe8c0][i % 3];
      pb.rect(x, y, i % 11 === 0 ? 2 : 1, i % 11 === 0 ? 2 : 1, c);
    }
  },
};

// ---- figures ----------------------------------------------------------------------------------------------------
const S_ACT = makeStyle({ z: Z.ACTOR, occ: 0, emis: 0, emisGI: null, outline: null, shade: 'flat' });
const S_EMI = makeStyle({ z: Z.ACTOR - 0.004, occ: 0, emis: 140, emisGI: null, outline: null, shade: 'flat' });
const S_HOLO = makeStyle({ z: Z.ACTOR + 0.01, occ: 0, emis: 120, emisGI: null, outline: null, shade: 'flat' });
const S_SHUT = makeStyle({ z: Z.ACTOR - 0.02, occ: 0, emis: 0, emisGI: null, outline: null, shade: 'flat' });

function createBot() {
  const Hh = 38;
  const fig = createFigure({
    size: [Math.ceil(Hh * 1.4), Math.ceil(Hh * 1.3)], outline: RIM, light: [-0.6, -0.8],
    parts: { wheel: { ramp: WHEEL }, armFar: { ramp: BOT, dim: 1 }, body: { ramp: BOT, finish: 'metal' }, stripe: { ramp: HAZ }, head: { ramp: BOT, finish: 'metal' }, ant: { ramp: WHEEL }, armNear: { ramp: BOT }, tool: { ramp: HAZ } },
  });
  const P = fig.part, POSE = { turn: 1, dx: 0, shear: 0, sy: 1 }, A = new Float64Array(2), T = new Float64Array(2);
  const s = { x: 600, y: 304, dir: 1, task: 0, wait: 0, beep: 0, eyeX: 0, eyeY: 0, tip: [0, 0], blink: 0 };
  const stops = [722, 352];            // the floor grates it repairs
  let stopIdx = 0;
  function step() {
    if (s.beep > 0) s.beep--;
    if (s.wait > 0) {
      s.wait--;
      if (s.task === 1 && s.wait % 7 === 0) return 'weld';
      return null;
    }
    s.task = 0;
    const goal = stops[stopIdx];
    const d = goal - s.x;
    if (Math.abs(d) < 2) { s.wait = 150; s.task = 1; stopIdx = (stopIdx + 1) % stops.length; return null; }
    s.dir = d > 0 ? 1 : -1;
    s.x += s.dir * 0.4;
    return null;
  }
  function pose(t) {
    const bob = s.task === 1 ? 0 : Math.round(Math.sin(t * 9) * 0.5 + 0.5);
    POSE.turn = s.dir; POSE.dx = s.x - Math.round(s.x);
    fig.begin(POSE);
    fig.z(-2); fig.limb(-Hh * 0.05, Hh * 0.62, Hh * 0.2, s.task === 1 ? Hh * 0.2 : Hh * 0.4, Hh * 0.16, Hh * 0.14, -1, Hh * 0.05, Hh * 0.045, Hh * 0.045, P.armFar);
    fig.z(0); fig.solid(0.8);
    fig.ellipse(0, Hh * 0.15 + bob, Hh * 0.17, Hh * 0.15, P.wheel);
    fig.capsule(-Hh * 0.04, Hh * 0.3 + bob, -Hh * 0.04, Hh * 0.58 + bob, Hh * 0.2, Hh * 0.16, P.body);
    fig.capsule(-Hh * 0.04, Hh * 0.42 + bob, -Hh * 0.04, Hh * 0.46 + bob, Hh * 0.205, Hh * 0.17, P.stripe);
    fig.ellipse(Hh * 0.06, Hh * 0.74 + bob, Hh * 0.19, Hh * 0.13, P.head);
    fig.solid(0);
    fig.capsule(-Hh * 0.06, Hh * 0.84 + bob, -Hh * 0.1, Hh * 0.98 + bob + (s.beep ? 2 : 0), Hh * 0.025, Hh * 0.02, P.ant);
    fig.z(2);
    const hu = s.task === 1 ? Hh * 0.3 : Hh * 0.26, hv = s.task === 1 ? Hh * 0.12 : Hh * 0.46;
    fig.limb(Hh * 0.08, Hh * 0.6 + bob, hu, hv + (s.task === 1 ? 0 : bob), Hh * 0.17, Hh * 0.15, -1, Hh * 0.05, Hh * 0.045, Hh * 0.045, P.armNear);
    fig.capsule(hu, hv, hu + Hh * 0.1, hv - Hh * 0.04, Hh * 0.03, Hh * 0.02, P.tool);
    fig.z(0);
    fig.finish();
    fig.at(Hh * 0.2, Hh * 0.76 + bob, A); s.eyeX = Math.floor(A[0]); s.eyeY = Math.floor(A[1]);
    fig.at(hu + Hh * 0.1, hv - Hh * 0.04, T); s.tip[0] = T[0]; s.tip[1] = T[1];
  }
  function draw(r) {
    const rx = Math.round(s.x), ry = Math.round(s.y);
    pose(r.time);
    r.batch.style(S_ACT); fig.draw(r.batch, rx, ry);
    r.batch.style(S_EMI); r.batch.rect(rx + s.eyeX, ry + s.eyeY, 2, 2, s.beep ? 0xffd860 : 0x44e8ff);
    contactShadow(r.fx, rx, ry, Hh * 0.55, Z.ACTOR + 0.004, 0);
    return [rx, ry];
  }
  return { s, step, draw, H: Hh };
}

function createCrew() {
  const Hh = 46;
  const R = createBiped({ H: Hh, head: 0.3, skin: SKIN, top: SUIT, legs: TROU, hair: HAIR, outline: OUT, belt: true, sleeve: 'long', z: Z.ACTOR, face: true, brow: HAIR[0], name: 'crew' });
  return {
    R, x: 566, y: 284, Hh,
    draw(r, poke) {
      const t = r.time, p = R.pose;
      p.turn = 1; p.legs = 'stand';
      p.breath = Math.round(Math.sin(t * 1.4) * 0.5 + 0.5) * 1;
      p.look = Math.sin(t * 0.5) > 0.6 ? 1 : 0;
      p.blink = Math.sin(t * 1.9 + 1) > 0.97 ? 1 : 0;
      // hands up at the holo panel; a tap of the far hand now and then, bigger when the console was poked
      const k = Hh / 30, tap = (Math.floor(t * 2.5) % 3 === 0 ? 1 : 0) * k;
      p.hands = [13 * k, 20 * k + tap * (poke ? 3 : 1), 11 * k, 22 * k - tap];
      R.build();
      R.draw(r, this.x, this.y);
    },
  };
}

function createDrone() {
  const Hh = 24;
  const fig = createFigure({ size: [Hh * 2, Hh * 2], outline: OUT, light: [-0.6, -0.8], parts: { shell: { ramp: DRONE, finish: 'metal' }, fin: { ramp: BOT, dim: 1 } } });
  const P = fig.part, POSE = { turn: 1, dx: 0, shear: 0, sy: 1 };
  const s = { x: 640, y: 110, face: 1 };
  function update(tick) {
    const t = tick / 60;
    const nx = 668 + Math.sin(t * 0.37) * 150 + Math.sin(t * 0.91) * 16, ny = 100 + Math.sin(t * 0.53) * 26 + Math.sin(t * 1.7) * 2;
    s.face = nx > s.x ? 1 : -1; s.x = nx; s.y = ny;
  }
  function draw(r) {
    POSE.turn = s.face; fig.begin(POSE);
    fig.z(-1); fig.capsule(-Hh * 0.45, Hh * 0.62, -Hh * 0.7, Hh * 0.72, Hh * 0.05, Hh * 0.04, P.fin);
    fig.z(0); fig.solid(0.8); fig.ellipse(0, Hh * 0.5, Hh * 0.5, Hh * 0.32, P.shell); fig.solid(0);
    fig.capsule(-Hh * 0.1, Hh * 0.78, Hh * 0.1, Hh * 0.78, Hh * 0.03, Hh * 0.03, P.fin);
    fig.finish();
    const rx = Math.round(s.x), ry = Math.round(s.y);
    r.batch.style(S_ACT); fig.draw(r.batch, rx, ry);
    r.batch.style(S_EMI); r.batch.rect(rx + s.face * 7, ry - Hh * 0.55, 3, 3, Math.floor(r.time * 2) % 2 ? 0xff6a20 : 0x44e8ff);
  }
  return { s, update, draw };
}

/** the tank's creature: a small glowing ray, drawn from whole-px rects riding a slow path */
function drawRay(r, t) {
  const cx = 910 + Math.sin(t * 0.6) * 18, cy = 150 + Math.sin(t * 0.9) * 22, f = Math.cos(t * 0.6) > 0 ? 1 : -1;
  const x = Math.round(cx), y = Math.round(cy), flap = Math.floor(t * 4) % 2;
  r.batch.style(S_HOLO);
  const b = r.batch;
  b.rect(x - 5, y - 1, 11, 3, TANKC[1]); b.rect(x - 3, y - 2, 7, 1, TANKC[2]); b.rect(x - 4, y + 2, 9, 1, TANKC[0]);
  b.rect(x - 7 * f - (f < 0 ? 0 : 0), y + flap - 1, 3, 1, TANKC[1]); b.rect(x - 8 * f, y + 1 + flap, 2, 1, TANKC[3]);
  b.rect(x + 3 * f, y - 1, 2, 1, TANKC[0]);
  b.rect(x + 4 * f, y, 1, 1, TANKC[3]);
}

// ---- emissive signage: invented glyphs, console readouts, status LEDs (whole px, held steps) --------------------------
const hash = (n) => { n = Math.imul(n ^ (n >>> 15), 2246822519); n = Math.imul(n ^ (n >>> 13), 3266489917); return (n ^ (n >>> 16)) >>> 0; };
/** one invented glyph: a 3x5 cell of strokes chosen by the seed, no real script */
function glyph(b, x, y, seed, c) {
  const h = hash(seed);
  for (let k = 0; k < 15; k++) if ((h >> (k % 15)) & 1 && (k % 3 === 0 || k % 3 === 2 || (h >> 20) & 1 || k % 5 === 2)) b.rect(x + (k % 3), y + ((k / 3) | 0), 1, 1, c);
}
function drawSigns(r, tick) {
  const b = r.batch, t = tick / 60, step = Math.floor(t * 0.8);
  b.style(S_HOLO);
  // neon sign over the tank: a line of glyphs that re-roll one at a time
  for (let i = 0; i < 12; i++) glyph(b, 878 + i * 6, 54, i * 31 + (i === step % 12 ? step * 7 : 0) + 3, DK_PK);
  b.rect(876, 63, 68, 1, DK_PK);
  // console 1: bar graph
  for (let k = 0; k < 13; k++) { const h = 2 + (hash(k * 7 + Math.floor(t * 3 + k * 0.3)) % 9); b.rect(502 + k * 5, 221 - h, 3, h, DK_CY); }
  // console 2: scrolling text lines
  for (let l = 0; l < 3; l++) for (let g = 0; g < 9; g++) if ((g + l * 2 + Math.floor(t * 2)) % 7) glyph(b, 610 + g * 7, 210 + l * 4 - (l ? 0 : 0), g * 5 + l * 17 + Math.floor(t * 0.5) * (g === 3 ? 1 : 0), DK_AM);
  // console 3: a radar sweep
  const cx = 804, cy = 215, a = t * 1.6;
  b.rect(cx - 12, cy, 25, 1, DK_GR); b.rect(cx, cy - 6, 1, 13, DK_GR);
  for (let d = 2; d < 12; d += 2) b.rect(cx + Math.round(Math.cos(a) * d), cy + Math.round(Math.sin(a) * d * 0.5), 2, 1, DK_GR);
  // wall status LEDs, each on its own beat
  for (let i = 0; i < 10; i++) {
    const x = [326, 336, 346, 356, 366, 376, 386, 396, 982, 990, 998, 1190, 1200, 1210][i], y = i < 8 ? 52 : 100 + (i % 3) * 6, on = (hash(i + 90) + Math.floor(t * (0.7 + (i % 4) * 0.4))) % 5 > 1;
    if (on) b.rect(x, y, 2, 2, [0x44e8ff, 0xffb040, 0x6dff9a][i % 3]);
  }
}

// ---- the scene ---------------------------------------------------------------------------------------------------
const NEON = [[538, 214, 0x44e8ff, 60], [642, 214, 0xffb040, 50], [804, 214, 0x6dff9a, 50], [910, 59, 0xff3fa8, 70], [660, 330, 0x44e8ff, 40]];
const HOT = { vents: [[409, 236], [722, 288], [352, 304], [1013, 236]], consoles: [480, 196, 860, 262], window: [480, 40, 860, 196], tankBox: [872, 84, 948, 212] };

function scene(app) {
  const camera = { x: B.first[0], y: 0 };
  const wind = createWind({ x: 6, gust: 10, seed: SEED });
  const ps = createParticles({ capacity: 1024, seed: SEED });
  const EM = defineEmitters(ps, { sparks: { colors: SPARK }, drips: { preset: 'drip', colors: RAIN } });
  const col = createCollider({ rects: [[0, 306, SCENE_W, 60]] });
  let clouds = [], refl = null, clock = null, citySw = null, planetBuf = null, planetLayer = null, nightPx = 0, hits = 0, life, rainKit = null, bot, crew, drone, tick = 0, weather = 'clear', shutter = 0, shutterGoal = 0, holoPop = 0, poke = 0, flash = 0;
  const sound = createStationSound(app.audio);
  sound.setOn(false);
  const jets = [];          // every vent jet, for the steam hiss: { jet, x, y }
  const bursts = [];       // vent bursts: { jet, left }
  const mistKits = [];
  const ptr = { down: false, sx: 0, cam0: 0, moved: false };
  const planeOf = (n) => B.stack.planes.find((p) => p.name === n);

  function build() {
    life = createLife({ wind, particles: ps, events: app.events, collider: col, emit: EM, view: [W, H], seed: SEED, layers: B.stack });
    // cables swaying from the tray, a banner, the bay's vines, the fan on the rear wall: one wind
    // floor planter tufts on the bot's patrol: they bend when it rolls past
    for (const [x, w] of [[420, 56], [610, 64]]) life.add(createBlades({ x, y: 309, w, preset: 'sprouts', colors: VINE, seed: x }));
    for (const [x, len] of [[500, 34], [548, 26], [820, 40], [844, 30], [250, 36], [1060, 30]]) life.add(createStrands({ x, y: 34, w: 0, len, preset: x > 800 ? 'chain' : 'rope', colors: CABLE, seed: x }));
    life.add(createNet({ x: 488, y: 40, w: 22, h: 34, cols: 4, rows: 6, pin: 'top', preset: 'banner', colors: BANNER, fill: true }));
    const rear = planeOf('rear');
    for (let i = 0; i < 3; i++) {
      life.add(createStrands({ x: 20, y: 92 + i * 50 + 22, w: 380, len: 14, preset: 'vine', colors: VINE, plane: rear, seed: 11 + i }));
      life.add(createBlades({ x: 18, y: 92 + i * 50 + 12, w: 186, preset: 'sprouts', colors: VINE, plane: rear, seed: 21 + i }));
      life.add(createBlades({ x: 208, y: 92 + i * 50 + 12, w: 186, preset: 'sprouts', colors: VINE, plane: rear, seed: 31 + i }));
    }
    life.add(createRotor({ x: 368, y: 168, r: 24, blades: 4, speed: 2.4, preset: 'wheel', colors: [CABLE[2], BOT[1], BOT[2]], plane: rear }));
    const tug = life.add(createDrifter({ x: 120, y: 190, dx: 380, speed: 5, mode: 'ping', shape: 'hull', w: 34, h: 9, colors: [BOT[0], BOT[1], BOT[2]], plane: planeOf('truss'), }));
    life.add(createDrifter({ x: 20, y: 60, dx: 330, speed: 8, mode: 'ping', shape: 'hull', w: 70, h: 16, colors: [CABLE[2], BOT[1], BOT[2]], plane: rear }));
    tug.carry(createRotor({ r: 3, preset: 'prop', colors: [BOT[2], BOT[1], BOT[3]] }), 10, -6);
    // steam vents on a clock (offsets keep them apart); each vent also owns a burst jet for the tap
    HOT.vents.forEach(([x, y], i) => {
      jets.push({ jet: life.add(createJet({ x: x + (i === 1 ? 22 : 13), y, dir: -90, len: 46, idle: 4 + i, tell: 0.5, active: 1.4, preset: 'steam', colors: STEAM, offset: i * 1.7, seed: i, z: Z.ACTOR + 0.01 })), x: x + 13, y });
      const burst = createJet({ x: x + (i === 1 ? 22 : 13), y, dir: -90, len: 70, idle: 0, tell: 0, active: 1, preset: 'steam', colors: STEAM, seed: 40 + i, z: Z.ACTOR + 0.01 });
      burst.on = false; life.add(burst); bursts.push({ jet: burst, left: 0, x }); jets.push({ jet: burst, x: x + 13, y });
    });
    // coolant-mist weather: low steam all along the deck (off until 'mist')
    for (let i = 0; i < 8; i++) {
      const k = createJet({ x: 345 + i * 66, y: 300 + (i % 3) * 12, dir: -90, len: 44, idle: 0, tell: 0, active: 1, preset: 'steam', colors: STEAM, seed: 70 + i, offset: i * 0.37, z: Z.ACTOR + 0.01 });
      k.on = false; life.add(k); mistKits.push(k);
    }
    // sprinkler weather
    bot = createBot(); crew = createCrew(); drone = createDrone();
    if (app.param?.('shutter', false)) shutterGoal = 1;   // test hook: start with the blast shutter closing
    drone.update(0);
    refl = life.add(createReflection({ axis: 'y', line: 262, x: 0, y: 262, w: SCENE_W, h: 98, onMat: true, stretch: 1, gap: 0.2, jitter: 1, fade: 0.3, seed: 3 }));
  }

  /** the planet's night side recolours with the shift (createToneClock, front sweeping left to right) and its city lights come on one by one at dusk */
  function initPlanet(baked) {
    planetBuf = baked.buffers.planet; planetLayer = baked.layers.find((l) => l.name === 'planet');
    const { w, h, albedo, aux } = planetBuf, d = new Uint8Array(w * h), day = [], dark = [], idx = new Map();
    const KEEP = new Set([0xfff2c8, 0xffc070]);   // sun disc and city lights: not recoloured, they have their own switch
    nightPx = 0;
    for (let i = 0; i < w * h; i++) {
      const k = i * 4; if (aux[k] === 0) continue;
      const c = (albedo[k] << 16) | (albedo[k + 1] << 8) | albedo[k + 2];
      if (KEEP.has(c)) continue;
      const q = c & 0xfcfcfc;                       // 6 bits a channel: at most a few hundred distinct tones
      let t = idx.get(q);
      if (t === undefined) { if (day.length >= 250) continue; t = day.length + 1; idx.set(q, t); day.push(c); dark.push(eclipse(c)); }
      d[i] = t; nightPx++;
    }
    const plate = { w, h, d };
    clouds = []; if ((app.__night ?? 0) < 0.2) makeClouds();
    clock = createToneClock(planetBuf, [{ plate, colors: day }, { plate, colors: dark }], { sweep: 0.9, dir: 'right' });
    citySw = null;
  }
  /** far-plane movers drawn by hand in the far planes' own parallax (kits on a plane did not show): cloud wisps on the planet,
   *  station traffic with nav lights and the dish beacon on the truss */
  function drawFar(r) {
    const cx = camera.x, T = r.time, tz = 0.58;
    const stT = makeStyle({ z: tz, occ: 0, emis: 0, emisGI: null, outline: null, shade: 'flat' });
    const stE = makeStyle({ z: tz - 0.004, occ: 0, emis: 140, emisGI: null, outline: null, shade: 'flat' });
    const tx = cx * 0.4;
    r.batch.style(stT);
    for (let i = 0; i < 2; i++) {
      const w = 76 - i * 22, span = 340 - w, lx = 365 + ((i * 110 + T * (i ? 14 : 17)) % span);
      const x = Math.round(lx + tx), y = i ? 160 : 70;
      r.batch.rect(x, y, w, 7, BOT[1]); r.batch.rect(x + 4, y - 3, w - 14, 3, BOT[2]); r.batch.rect(x + w - 6, y + 7, 8, 3, BOT[0]);
      r.batch.style(stE); r.batch.rect(x + (Math.floor(T * 2 + i) % 2 ? 0 : w - 2), y + 2, 2, 2, i ? 0xff6a20 : 0x6dff9a); r.batch.style(stT);
    }
    r.batch.style(stE);
    if (Math.floor(T * 1.2) % 2) r.batch.rect(Math.round(477 + tx), 44, 3, 3, 0xff4040);
  }
  /** soft cloud bands on the planet: painted once with the surface primitives (blob + round form, 3 steps), moved inside the planet layer in whole px */
  function makeClouds() {
    const zl = B.stack.layers.find((l) => l.name === 'planet').z;
    clouds = [0, 1, 2, 3, 4, 5].map((k) => {
      const w = 140 + k * 12, h = 30 + (k % 2) * 8, art = createSprite(w, h, { z: zl - 0.01 });
      paintSurface(art, shapeBlob(w / 2, h / 2, w * 0.4, h * 0.3, { amp: 0.28, lobes: 7, seed: 11 + k, flat: 0.25 }), formRound({ of: 'sphere', box: [4, 2, w - 8, h - 4], bands: 3, tilt: [0.5, -0.15] }), { ramp: CLOUDC, body: 1, occ: 0 }, { z: zl - 0.01 });
      return { k, w, kit: life.add(createPainted({ layer: planetBuf, name: 'planet', art, x: 400, y: 120 + k * 17, plane: planeOf('planet'), mode: 'over' })), x0: k * 110, sp: 5 + k * 1.6 };
    });
  }
  function planetTick(r) {
    if (!clock) return;
    const nn = app.__night ?? 0;
    if (nn > 0.35 && clouds.length) { for (const c of clouds) c.kit.remove(); clouds = []; }
    else if (nn < 0.2 && !clouds.length && planetBuf) makeClouds();
    for (const c of clouds) c.kit.moveTo(Math.round(300 + ((c.x0 + r.time * c.sp) % 300)), 104 + c.k * 14);
    const n = app.__night ?? 0;
    if (clock.set(n)) r.updateLayerRect?.('planet', 0, clock.y0, planetBuf.w, clock.y1 - clock.y0);
    if (!citySw) {
      const rects = plan.shapes.filter((s) => s.id.startsWith('city')).map((s) => { const [x, y, bw] = s.shape.box; return { x: Math.round(x * planetBuf.w), y: Math.round(y * planetBuf.h), w: Math.max(2, Math.round(bw * planetBuf.w)), h: 2 }; });
      citySw = createEmitterSwitch(app.renderer, planetLayer, rects, { off: 0x14294a });
      citySw.setAll(() => 0);
    }
    citySw.setAll((i) => Math.max(0, Math.min(1, n * 3 - 0.9 - (i % 9) * 0.1)));
  }
  function setLevels() {
    if (!life) return;
    for (const k of mistKits) k.on = weather === 'mist';
    // sprinkler rain joins the ONE life (and its one wind) only while it rains
    if (weather === 'rain' && !rainKit) rainKit = life.add(createWeather(ps, { kind: 'rain', density: 2.2, collider: col, colors: RAIN, view: [W, H], seed: 5, lit: true }));
    else if (weather !== 'rain' && rainKit) { life.remove(rainKit); rainKit = null; }
  }

  function hotspot(wx, wy) {
    const [cx0, cy0, cx1, cy1] = HOT.consoles;
    for (const v of bursts) if (Math.hypot(wx - (v.x + 14), wy - (HOT.vents[bursts.indexOf(v)][1] - 12)) < 30) { v.left = 90; v.jet.on = true; life.impact(v.x + 14, HOT.vents[bursts.indexOf(v)][1] - 20, 60, 180); return 'vent'; }
    if (Math.abs(wx - bot.s.x) < 22 && wy > bot.s.y - 44 && wy < bot.s.y + 6) { bot.s.beep = 50; bot.s.dir = -bot.s.dir; bot.s.wait = 0; flash = 24; life.impact(bot.s.x, bot.s.y - 20, 40, 140); return 'bot'; }
    if (wx > cx0 && wx < cx1 && wy > cy0 && wy < cy1) { holoPop = 240; poke = 120; flash = 30; life.impact(wx, 40, 90, 150); return 'console'; }
    if (wx > HOT.tankBox[0] && wx < HOT.tankBox[2] && wy > HOT.tankBox[1] && wy < HOT.tankBox[3]) { flash = 18; return 'tank'; }
    if (wx > HOT.window[0] && wx < HOT.window[2] && wy > HOT.window[1] && wy < HOT.window[3]) { shutterGoal = shutterGoal ? 0 : 1; return 'shutter'; }
    return null;
  }

  function updatePointer(app) {
    const p = app.input.pointer, keys = app.input;
    if (p.pressed) { ptr.down = true; ptr.sx = p.x; ptr.cam0 = camera.x; ptr.moved = false; }
    if (ptr.down && p.down) {
      if (Math.abs(p.x - ptr.sx) > 4) ptr.moved = true;
      if (ptr.moved) camera.x = Math.max(0, Math.min(SCENE_W - W, Math.round(ptr.cam0 - (p.x - ptr.sx))));
    }
    if (ptr.down && p.released) { ptr.down = false; if (!ptr.moved && p.x >= 0) { hits++; sound.tap(hotspot(camera.x + p.x, camera.y + p.y)); } }
    const dir = (keys.down?.('right') ? 1 : 0) - (keys.down?.('left') ? 1 : 0);
    if (dir) camera.x = Math.max(0, Math.min(SCENE_W - W, camera.x + dir * 2));
  }

  function step(dt) {
    tick++;
    life.actor({ x: bot.s.x - 14, y: bot.s.y - 36, w: 28, h: 36 }, bot.s.dir * 24, 0);
    life.actor({ x: crew.x - 8, y: crew.y - 46, w: 16, h: 46 }, 0, 0);
    const ev = bot.step();
    if (ev === 'weld') ps.burst(EM.sparks, Math.round(bot.s.x) + (bot.s.dir > 0 ? 1 : -1) * Math.round(bot.s.tip[0]), Math.round(bot.s.y) - Math.round(bot.s.tip[1]), 4, -90, 0, 0, 120);
    drone.update(tick);
    for (const v of bursts) if (v.left > 0 && --v.left === 0) v.jet.on = false;
    if (holoPop > 0) holoPop--; if (poke > 0) poke--; if (flash > 0) flash--;
    if (shutter !== shutterGoal * 8 && tick % 3 === 0) shutter += shutterGoal ? 1 : -1;
    life.update(dt, camera);
    ps.update(dt, col, wind.sample);
    sound.update({ night: app.__night ?? 0, weather, cam: camera.x, bot: bot.s, shutter, goal: shutterGoal, jets });
  }

  const holo = (r, x, y, big) => {
    const t = Math.floor(r.time * 6), w = big ? 36 : 22, h = big ? 26 : 14;
    r.batch.style(S_HOLO);
    r.batch.rect(x, y, w, 1, HOLO[2]); r.batch.rect(x, y + h - 1, w, 1, HOLO[2]); r.batch.rect(x, y, 1, h, HOLO[1]); r.batch.rect(x + w - 1, y, 1, h, HOLO[1]);
    for (let i = 0; i < (big ? 6 : 3); i++) { const bw = 4 + ((t * 7 + i * 13) % (w - 10)); r.batch.rect(x + 3, y + 3 + i * 4, bw, 2, i % 3 ? HOLO[1] : HOLO[2]); }
    if (big) { r.batch.rect(x + w - 10, y + h - 9, 7, 6, HOLO[0]); r.batch.rect(x + w - 9, y + h - 8, 5, 4, HOLO[2]); }
  };

  return {
    camera,
    enter() {
      const baked = bakeScene({ layers: B.stack.layers, stages: [...B.stages, STARS], view: [W, H], size: B.size, seed: B.seed });
      app.renderer.setEnvironment(app.__env ?? DAY);
      app.renderer.preloadPalette('plan');
      app.setLayers(baked);
      build();
      initPlanet(baked);
      setLevels();
      step(0);
    },
    update(dt) { updatePointer(app); step(dt); },
    time(t) { for (let i = 0, n = Math.round(t / STEP); i < n; i++) step(STEP); },
    render(r) {
      planetTick(r);
      drawFar(r);
      life.draw(r.batch, 0, r.camera);
      // station crew and machines
      crew.draw(r, poke);
      const [bx, by] = bot.draw(r);
      drone.draw(r);
      drawRay(r, r.time);
      drawSigns(r, tick);
      // holo panel over the crew's console
      holo(r, crew.x + 14, crew.y - 50, holoPop > 0);
      // the blast shutter: slats lowered over the window in held steps
      if (shutter > 0) {
        const hgt = Math.round(((HOT.window[3] - HOT.window[1]) * shutter) / 8);
        r.batch.style(S_SHUT);
        for (let y = 0; y < hgt; y += 6) { r.batch.rect(480, 40 + y, 380, 5, SHUT[1 + ((y / 6) | 0) % 2]); r.batch.rect(480, 44 + y, 380, 1, SHUT[0]); r.batch.rect(480, 40 + y, 380, 1, SHUT[3]); }
      }
      life.draw(r.batch, 1);
      for (const [x, y, c, rad] of NEON) refl.light(x, y, c, rad);
      life.drawFx(r.fx);
      ps.drawInto(r.batch, r.fx);
      life.lights(r);
      for (let i = 0; i < LIGHTS.length; i++) {
        const l = LIGHTS[i];
        if (l.layer === 'planet') l.intensity = baseI[i] * (1 - 0.97 * (app.__night ?? 0));   // the sun sets on the planet disc
        // consoles blink in held steps; the lights follow the global shift level through intensity
        if (SCREEN_LAMPS.includes(i)) l.intensity = baseI[i] * lampLevel(app.__night ?? 0) * (0.8 + 0.2 * ((Math.floor(r.time * 3 + i * 1.7) & 1) ? 1 : 0.6)) * (holoPop > 0 && i === 1 ? 1.6 : 1);
        r.addLight(l);
      }
      // slow searchlights over the far planes: light that crosses them, in their own layer px
      const T = r.time;
      r.addLight({ name: 'sweepRear', x: 210 + Math.sin(T * 0.21) * 170, y: 150, layer: 'rear', color: hexToLinear(0xbfffe0), radius: S.px(150), kind: 'point', soft: true, intensity: 0.7 });
      r.addLight({ name: 'sweepTruss', x: 470 + Math.sin(T * 0.17 + 1) * 130, y: 110, layer: 'truss', color: hexToLinear(0xdff0ff), radius: S.px(120), kind: 'point', soft: true, intensity: 0.55 });
      // the drone's lamp and the bot's headlamp
      r.addLight({ name: 'drone', x: Math.round(drone.s.x) + drone.s.face * 5, y: Math.round(drone.s.y) - 6, layer: 'play', color: hexToLinear(0xcff4ff), radius: S.px(40), kind: 'point', soft: true, intensity: 0.5 });
      r.addLight({ name: 'bot', x: bx + bot.s.eyeX, y: by + bot.s.eyeY, layer: 'play', color: hexToLinear(bot.s.beep ? 0xffd860 : 0xdff6ff), radius: S.px(26), kind: 'point', soft: true, intensity: bot.s.beep || flash ? 0.8 : 0.28 });
    },
    inspect: () => ({ pz: B.stack.planes.map((p) => [p.name, p.z]), warnings: [...B.warnings, ...(life?.warnings ?? [])], lamps: LIGHTS.length, weather, cam: camera.x, shutter, nightPx, shutterGoal, ptr: [app.input.pointer.x, app.input.pointer.y, ptr.down, ptr.moved, hits], life: { ...(life?.stats ?? {}) } }),
    boxes: () => [
      { name: 'crew', x: crew?.x - 12, y: crew?.y - 48, w: 26, h: 50 },
      { name: 'bot', x: bot ? bot.s.x - 14 : 0, y: bot ? bot.s.y - 36 : 0, w: 30, h: 38 },
      { name: 'drone', x: drone ? drone.s.x - 14 : 0, y: drone ? drone.s.y - 4 : 0, w: 28, h: 26 },
    ],
    api: {
      setWeather(w) { weather = w; setLevels(); },
      setNight(n) { app.__night = n; },
      stats: () => life?.stats,
      mist: () => mistKits.map((k) => [k.on, k.state]),
      setCam(x) { camera.x = Math.max(0, Math.min(SCENE_W - W, Math.round(x))); },
      tap: (wx, wy) => hotspot(wx, wy),
      sound,
    },
  };
}

export async function mount(canvas, opts = {}) {
  const day = DAY, night = nightEnv(day);
  const env = blendEnv({}, day, night, 0);
  let nightK = 0, paused = false, sc = null;
  const fog0 = day.fog.density;
  let mistK = 0;
  const apply = (hour) => { nightK = hourToNight(hour); blendEnv(env, day, night, nightK); const m = (1 + 1.6 * mistK) * (1 - 0.8 * nightK * (1 - mistK)); env.fog.density = fog0 * m; for (const k in day.fog.layers) env.fog.layers[k].density = day.fog.layers[k].density * m; };
  let curHour = opts.hour ?? 12;
  apply(curHour);
  const holder = { __env: env, __night: nightK };
  const factory = (app) => { app.__env = env; app.__night = nightK; sc = scene(app); return sc; };
  const app = await createApp({ canvas, width: W, height: H, seed: B.seed, rendererOptions: { depth: B.stack.depth }, scenes: { main: factory }, initial: 'main', audio: { manifest: {} } });
  void holder;
  app.renderer.setEnvironment(env);
  app.renderer.setAutoQuality?.(opts.quality !== 'high');
  const relight = () => { app.__night = nightK; LIGHTS.forEach((l, i) => { l.intensity = baseI[i] * lampLevel(nightK); }); };
  relight();
  if (opts.weather) { sc.api.setWeather(opts.weather); mistK = opts.weather === 'mist' ? 1 : 0; apply(curHour); }
  const px = /** @type {any} */ (globalThis).__px;
  if (px) { px.life = () => sc.api.stats(); px.lights = () => LIGHTS; px.orbital = sc.api; }
  app.start();
  return {
    size: [W, H],
    setTime(hour) { curHour = hour; apply(hour); relight(); },
    setWeather(w) { sc.api.setWeather(w); mistK = w === 'mist' ? 1 : 0; apply(curHour); },
    setQuality(q) { app.renderer.setAutoQuality?.(q === 'auto'); if (q !== 'auto') app.renderer.setQuality?.(q); },
    setMuted(muted) { sc.api.sound.setOn(!muted); },
    pause(on) { paused = on; px?.pause?.(on); },
    isPaused: () => paused,
    destroy() { sc.api.sound.dispose(); app.stop(); app.renderer?.dispose?.(); },
  };
}
