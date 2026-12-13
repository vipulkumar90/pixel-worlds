// @ts-check
// Edo Night Street people and animals (figure kit, painted tones, no sprites), all pure functions of scene time where they can
// be: the noodle vendor (stirs, ladles, serves), the lantern lighter (walks the street and the bridge with a pole, lights and
// douses the hanging lanterns), a woman with an umbrella crossing the bridge, a child chasing a cat along the right bank.
import { createBiped, createQuadruped, rampFrom, Z, stridePhase, loopBlink } from '../../engine/pixelcore.js';

export const SKIN = rampFrom([0x4a2c1c, 0x8a5a3c, 0xc89068, 0xf0c8a0], 4);
export const INDIGO = rampFrom([0x141c34, 0x2a3c64, 0x4a62a0], 3);
export const APRON = rampFrom([0x6a625a, 0xb8b0a0, 0xf0ead8], 3);
export const HAIR = rampFrom([0x0c0a10, 0x2a2024, 0x5a4038], 3);
export const KIMONO = rampFrom([0x8a6a7a, 0xd0a4b4, 0xf0d0dc, 0xffffff], 4);
export const OBI = rampFrom([0x1c2a3a, 0x3a5a72, 0x7aa0b4], 3);
export const HAPPI = rampFrom([0x7a5a34, 0xc89c58, 0xf0d090], 3);
export const KID = rampFrom([0x7a1c14, 0xc83a2c, 0xf07a4a, 0xffc890], 4);
export const SHORTS = rampFrom([0x2a3030, 0x4a5a58, 0x7a8e88], 3);
export const TABBY = rampFrom([0x5a3418, 0xc88040, 0xffc070, 0xfff4d8], 4);
export const UMB = rampFrom([0x7a1c1c, 0xc4382c, 0xe87858], 3);
export const ALL_RAMPS = [SKIN, INDIGO, APRON, HAIR, KIMONO, OBI, HAPPI, KID, SHORTS, TABBY, UMB];

const smooth = (/** @type {number} */ a, /** @type {number} */ b, /** @type {number} */ x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const lerp = (/** @type {number} */ a, /** @type {number} */ b, /** @type {number} */ t) => a + (b - a) * t;

/** the spine every walker follows (scene px, feet): left street, up to the bridge, over its arch, down, right street */
const deckY = (/** @type {number} */ xPx) => 360 * (0.585 + 0.05 * Math.pow((xPx / 640 - 1.19) / 0.19, 2)) - 1;
export const SPINE = (() => {
  const p = [[24, 312], [300, 306], [540, 300], [598, 272], [634, deckY(634)]];
  for (let i = 1; i < 8; i++) { const x = 640 + i * 31.9; p.push([x, deckY(x)]); }
  p.push([889, deckY(889)], [926, 272], [984, 300], [1240, 306], [1420, 312]);
  return p;
})();
const SEG = SPINE.slice(1).map((q, i) => Math.hypot(q[0] - SPINE[i][0], q[1] - SPINE[i][1]));
export const SPINE_LEN = SEG.reduce((a, b) => a + b, 0);
/** point at arclength s (px): [x, y, dx] */
export function along(/** @type {number} */ s) {
  let d = Math.min(SPINE_LEN, Math.max(0, s));
  for (let i = 0; i < SEG.length; i++) {
    if (d <= SEG[i] || i === SEG.length - 1) { const t = SEG[i] ? d / SEG[i] : 0; return [lerp(SPINE[i][0], SPINE[i + 1][0], t), lerp(SPINE[i][1], SPINE[i + 1][1], t), SPINE[i + 1][0] - SPINE[i][0]]; }
    d -= SEG[i];
  }
  return [SPINE[0][0], SPINE[0][1], 1];
}
/** arclength of the spine where it crosses x (spine x is increasing) */
export function sAtX(/** @type {number} */ x) {
  let s = 0;
  for (let i = 0; i < SEG.length; i++) { if (x <= SPINE[i + 1][0]) return s + SEG[i] * Math.min(1, Math.max(0, (x - SPINE[i][0]) / (SPINE[i + 1][0] - SPINE[i][0]))); s += SEG[i]; }
  return s;
}

const VENDOR = { x: 1204, y: 262 };
const CAT_A = 980, CAT_B = 1380, CAT_Y = 316;
/** cat position by cycle time (14 s): sits at A, runs to B, sits, runs back */
function catAt(/** @type {number} */ tau) {
  const c = ((tau % 14) + 14) % 14;
  if (c < 2) return { x: CAT_A, run: false, dir: -1 };
  if (c < 6) return { x: lerp(CAT_A, CAT_B, smooth(0, 1, (c - 2) / 4)), run: true, dir: 1 };
  if (c < 8) return { x: CAT_B, run: false, dir: 1 };
  if (c < 12) return { x: lerp(CAT_B, CAT_A, smooth(0, 1, (c - 8) / 4)), run: true, dir: -1 };
  return { x: CAT_A, run: false, dir: -1 };
}

/**
 * @param {{ ps: any, EM: Record<string, number>, S: any, lanterns: { x: number, y: number, thr: number, lit: boolean, set: (on: boolean, quiet?: boolean) => void }[], onEvent?: (name: string, a?: any) => void }} deps
 */
export function createNpcs(deps) {
  const { lanterns } = deps;
  const emit = (/** @type {string} */ n, /** @type {any} */ a) => deps.onEvent?.(n, a);
  const vendor = createBiped({ H: 40, head: 0.32, skin: SKIN, top: INDIGO, legs: INDIGO, hair: HAIR, over: APRON, overSpan: 0.55, belt: true, outline: 0xf0e0c0, name: 'vendor', z: Z.ACTOR, face: true });
  const lighter = createBiped({ H: 42, head: 0.32, skin: SKIN, top: HAPPI, legs: INDIGO, hair: HAIR, outline: 0xf0e0c0, name: 'lighter', z: Z.ACTOR, face: true });
  const woman = createBiped({ H: 38, head: 0.3, skin: SKIN, top: KIMONO, legs: INDIGO, hair: HAIR, hairLen: 0.14, over: OBI, overSpan: 0.22, outline: 0xf0e0c0, name: 'woman', z: Z.ACTOR, face: true });
  const kid = createBiped({ H: 30, head: 0.34, skin: SKIN, top: KID, legs: INDIGO, hair: HAIR, hairLen: 0.12, outline: 0xf0e0c0, name: 'child', z: Z.ACTOR, face: true });
  const cat = createQuadruped({ L: 26, legs: 0.36, snout: 0.35, headSize: 0.22, tailLen: 0.55, ears: 'up', coat: TABBY, belly: TABBY, dark: TABBY, outline: 0xf0e0c0, name: 'cat', z: Z.ACTOR });
  let tNow = 0, tOff = 0;
  const V = { mode: 'stir', phase: 0, serve: 0, bowl: 0, ladleAt: 4, step: 0 };
  const L = { s: SPINE_LEN, face: -1, active: false, phase: 0, task: -1, taskT: 0, idle: 0, tgt: -1, step: 0, poleUp: 0, flare: 0, speed: 0, x: 0, y: 0, moving: false };
  const Wm = { s: 0, face: 1, phase: 0, moving: false, step: 0, x: 0, y: 0, rainK: 0 };
  const K = { x: 1000, y: CAT_Y + 4, face: 1, phase: 0, moving: false, show: true, reach: 0, step: 0 };
  const C = { x: CAT_A, y: CAT_Y, face: -1, phase: 0, run: false, hop: 0 };

  function tapCat() { tOff += 3; C.hop = 0.35; emit('meow'); }
  function tapStall() { V.serve = 3.6; V.bowl = 5; emit('stall', { x: VENDOR.x - 40, y: VENDOR.y - 46 }); }

  /** @param {number} dt @param {number} t @param {{ nk: number, rain: number }} w */
  function update(dt, t, w) {
    tNow = t; const nk = w.nk;
    // ---- vendor: stir (3 s), ladle a bowl (every ~11 s), tap serves
    V.serve = Math.max(0, V.serve - dt); V.bowl = Math.max(0, V.bowl - dt);
    const c = t % 11;
    V.mode = V.serve > 0 || (c > 7 && c < 10) ? 'ladle' : 'stir';
    if (V.mode === 'ladle' && ((V.serve > 3.3 && V.serve < 3.6) || (c > 7 && c < 7.05))) { V.bowl = 4.5; emit('steam', { x: VENDOR.x - 52, y: VENDOR.y - 42 }); emit('clink'); }
    // ---- cat and child
    const cc = catAt(t + tOff);
    C.hop = Math.max(0, C.hop - dt);
    const moved = Math.abs(cc.x - C.x) > 0.05;
    if (cc.run || moved) C.face = cc.dir;
    C.x = cc.x; C.y = CAT_Y; C.run = cc.run;
    if (cc.run) C.phase = stridePhase(C.phase, 150 * dt * 0.55, 26);
    const kc = catAt(t + tOff - 2.6), night = nk > 0.9;
    K.show = !night;
    const gap = C.x - kc.x, lag = Math.abs(C.x - kc.x);
    K.moving = kc.run || lag > 30;
    const tx = kc.x - kc.dir * 46;
    K.x = lerp(K.x, tx, Math.min(1, dt * 6)); K.y = CAT_Y + 6;
    if (Math.abs(tx - K.x) > 1.5 || kc.run) K.face = kc.run ? kc.dir : (Math.sign(gap) || 1);
    K.reach = !kc.run && lag < 80 ? 1 : 0;
    if (K.moving) { const n = stridePhase(K.phase, 24 * dt * 1.2, 14); if (Math.floor(n / 7) !== Math.floor(K.phase / 7)) K.step++; K.phase = n; }
    // ---- woman: crosses the bridge and back (a 64 s round: 24 s each way, 8 s to take the view at each end)
    const wt = (t + 11) % 64, A = sAtX(330), Bz = sAtX(1330);
    let wmove = false;
    if (wt < 24) { Wm.s = lerp(A, Bz, wt / 24); Wm.face = 1; wmove = true; } else if (wt < 32) { Wm.s = Bz; Wm.face = 1; } else if (wt < 56) { Wm.s = lerp(Bz, A, (wt - 32) / 24); Wm.face = -1; wmove = true; } else { Wm.s = A; Wm.face = -1; }
    const wp = along(Wm.s); Wm.x = wp[0]; Wm.y = wp[1]; Wm.moving = wmove; Wm.rainK = w.rain;
    if (wmove) { const n = stridePhase(Wm.phase, 28 * dt, 17); if (Math.floor(n / 8.5) !== Math.floor(Wm.phase / 8.5)) Wm.step++; Wm.phase = n; }
    // ---- lighter: lanterns are lit when night passes their threshold; he walks to the next one that is wrong, raises the pole, and sets it
    const wanted = (/** @type {{thr:number}} */ q) => nk > q.thr;
    const jobs = lanterns.filter((q) => wanted(q) !== q.lit);
    for (const q of jobs) if (Math.abs(nk - q.thr) > 0.22) q.set(wanted(q), false);   // the clock ran ahead of him
    const need = lanterns.filter((q) => wanted(q) !== q.lit);
    const dusk = nk > 0.04 && nk < 0.96;
    if (!L.active && (need.length || dusk)) { L.active = true; L.s = t < 1 ? sAtX(690) : SPINE_LEN - 10; L.task = -1; L.tgt = -1; L.idle = 0; }
    if (L.active) {
      let targetS = -1, tq = null;
      if (L.task < 0) {
        if (need.length) { tq = need.reduce((a, b) => (Math.abs(sAtX(a.x) - L.s) < Math.abs(sAtX(b.x) - L.s) ? a : b)); targetS = sAtX(tq.x) - 8; }
        else if (dusk) { const k = ((t / 14) | 0) % lanterns.length; targetS = sAtX(lanterns[(k * 3) % lanterns.length].x) - 8; }
        else targetS = SPINE_LEN - 10;   // back to the door
        const d = targetS - L.s, st = Math.min(Math.abs(d), 27 * dt);
        L.moving = Math.abs(d) > 1;
        if (L.moving) { L.s += Math.sign(d) * st; L.face = d > 0 ? 1 : -1; const n = stridePhase(L.phase, st, 20); if (Math.floor(n / 10) !== Math.floor(L.phase / 10)) L.step++; L.phase = n; }
        else if (tq) { L.task = lanterns.indexOf(tq); L.taskT = 0; L.face = 1; }
        else if (dusk) { L.idle += dt; if (L.idle > 3) { L.idle = 0; L.task = -2; L.taskT = 0; } }
        else L.active = false;
      } else {
        L.taskT += dt; L.moving = false;
        L.poleUp = smooth(0, 0.6, L.taskT) * (1 - smooth(1.9, 2.4, L.taskT));
        if (L.task >= 0 && L.taskT > 1.0 && L.taskT - dt <= 1.0) { const q = lanterns[L.task]; q.set(wanted(q), false); L.flare = 0.5; }
        if (L.taskT > 2.5) { L.task = -1; L.poleUp = 0; }
      }
      L.flare = Math.max(0, L.flare - dt);
      if (L.task < 0) L.poleUp = Math.max(0, L.poleUp - dt * 2);
    }
    const lp = along(L.s); L.x = lp[0]; L.y = lp[1];
  }

  /** @param {any} r @param {number} night @param {{ rain: number, snow: number }} w */
  function draw(r, night, w) {
    const t = tNow;
    // vendor: right of the cart, facing it (left); pot at the counter's right end
    let p = vendor.pose; p.turn = -1; p.legs = 'stand'; p.breath = Math.sin(t * 1.5) > 0 ? 1 : 0; p.blink = loopBlink(t, 11, 4, 2); p.bow = 0.1;
    const sx = V.mode === 'stir' ? Math.sin(t * 5.2) : 0, sy = V.mode === 'stir' ? Math.cos(t * 5.2) : 0;
    if (V.mode === 'stir') { p.hands[0] = 15 + sx * 3; p.hands[1] = 27 + sy * 2; p.hands[2] = 8; p.hands[3] = 22; }
    else { const k = (c => (c > 7 ? (c - 7) / 3 : (V.serve > 0 ? (3.6 - V.serve) / 3.6 * 2 % 1 : 0)))(t % 11); p.hands[0] = 16 + Math.sin(k * 6.28) * 4; p.hands[1] = 27 + Math.sin(k * 6.28 * 2) * 5; p.hands[2] = 10; p.hands[3] = 22; }
    vendor.build(); vendor.draw(r, VENDOR.x, VENDOR.y);
    const hx = VENDOR.x - p.hands[0] - 2, hy = VENDOR.y - p.hands[1];
    r.batch.style({ z: Z.ACTOR - 0.02, emis: 0, occ: 0 });
    r.batch.rect(hx - 8, hy - 1, 9, 1, 0x7a5a38);     // ladle handle
    r.batch.rect(hx - 10, hy - 1, 3, 3, 0xa0a8b0);   // ladle cup
    // lighter
    if (L.active) {
      p = lighter.pose; p.turn = L.face; p.legs = L.moving ? 'walk' : 'stand'; p.stride = L.phase; p.breath = Math.sin(t * 1.7) > 0 ? 1 : 0; p.blink = loopBlink(t, 17, 4, 2);
      if (L.poleUp > 0.05) { p.hands[0] = 8; p.hands[1] = 24 + L.poleUp * 16; p.hands[2] = 11; p.hands[3] = 20 + L.poleUp * 14; p.bow = -0.1 * L.poleUp; }
      else { p.hands[0] = NaN; p.hands[1] = NaN; p.hands[2] = 6; p.hands[3] = 22; p.bow = 0; }
      lighter.build(); lighter.draw(r, L.x, L.y);
      // the pole: leans over the shoulder when carried, raised to the lamp when working; a glowing wick tip
      const up = L.poleUp, bx = L.x + L.face * 7, by = L.y - 22 - up * 12, len = 40 + up * 24;
      r.batch.style({ z: Z.ACTOR - 0.02, emis: 0, occ: 0 });
      const lean = L.face * (1 - up) * 0.35;
      for (let i = 0; i < len; i += 2) r.batch.rect(Math.round(bx + lean * i), Math.round(by - i), 1, 2, i > len - 6 ? 0x4a3a2a : 0x8a6a44);
      const tx = Math.round(bx + lean * len), ty = Math.round(by - len);
      r.batch.style({ z: Z.ACTOR - 0.02, emis: 140, occ: 0 });
      r.batch.rect(tx - 1, ty - 2, 3, 3, L.flare > 0 ? 0xfff0b0 : 0xff9a40);
      r.batch.rect(tx, ty - 3, 1, 1, 0xffd870);
    }
    // woman with umbrella (open in rain or snow: a dome of stepped rows; closed otherwise: a stick in the hand)
    p = woman.pose; p.turn = Wm.face; p.legs = Wm.moving ? 'walk' : 'stand'; p.stride = Wm.phase; p.breath = Math.sin(t * 1.4) > 0 ? 1 : 0; p.blink = loopBlink(t, 9, 4, 2); p.bow = 0;
    const open = Math.min(1, w.rain + w.snow);
    p.hands[0] = NaN; p.hands[1] = NaN; p.hands[2] = open > 0.4 ? 13 : 7; p.hands[3] = open > 0.4 ? 27 : 17;
    woman.build(); woman.draw(r, Wm.x, Wm.y);
    const ux = Wm.x + Wm.face * (open > 0.4 ? 6 : 8), uy = Wm.y - (open > 0.4 ? 27 : 17);
    r.batch.style({ z: Z.ACTOR - 0.03, emis: 0, occ: 0 });
    if (open > 0.4) {
      const rows = [[8, 0], [14, 1], [20, 2], [24, 3], [28, 4], [30, 5], [32, 6], [32, 7]];
      for (const [wd, k] of rows) r.batch.rect(Math.round(ux - wd / 2), uy - 19 + k, wd, 1, k % 3 === 2 ? UMB[2] : k % 3 === 1 ? UMB[1] : UMB[1]);
      r.batch.rect(Math.round(ux - 16), uy - 11, 32, 1, UMB[0]);
      for (let k = -12; k <= 12; k += 6) r.batch.rect(ux + k, uy - 18 + Math.round(Math.abs(k) / 6), 1, 7 - Math.round(Math.abs(k) / 6), UMB[0]);
      r.batch.rect(ux, uy - 19, 1, 21, 0x6a4a30);
    } else { r.batch.rect(ux, uy - 14, 1, 16, 0x6a4a30); r.batch.rect(ux, uy - 16, 1, 3, 0x1c1a20); }
    // child and cat
    if (K.show) {
      p = kid.pose; p.turn = K.face; p.legs = K.moving ? 'walk' : 'stand'; p.stride = K.phase; p.breath = Math.sin(t * 2) > 0 ? 1 : 0; p.blink = loopBlink(t, 8, 4, 2);
      if (K.reach) { p.hands[0] = 14; p.hands[1] = 16; p.hands[2] = 12; p.hands[3] = 12; p.bow = 0.2; } else { p.hands[0] = NaN; p.hands[1] = NaN; p.hands[2] = 11; p.hands[3] = 22; p.bow = 0; }
      kid.build(); kid.draw(r, K.x, K.y);
    }
    const q = cat.pose; q.turn = C.face; q.mode = C.run ? 'walk' : (night > 0.8 ? 'lie' : 'sit'); q.stride = C.phase; q.breath = Math.sin(t * 1.8) > 0 ? 1 : 0;
    q.tail = Math.sin(t * (C.run ? 5 : 1.3)); q.ear = Math.sin(t * 0.7) > 0.95 ? 1 : 0; q.blink = loopBlink(t, 12, 5, 2); q.head = 0.2;
    cat.build(); cat.draw(r, C.x, C.y - (C.hop > 0 ? Math.round(Math.sin(C.hop / 0.35 * Math.PI) * 9) : 0));
  }

  return {
    update, draw, tapCat, tapStall, vendor: V, lighter: L, woman: Wm, child: K, cat: C, VENDOR,
    boxes: () => [
      { name: 'vendor', x: VENDOR.x - 12, y: VENDOR.y - 40, w: 24, h: 40 },
      ...(L.active ? [{ name: 'lighter', x: L.x - 12, y: L.y - 42, w: 24, h: 42 }] : []),
      { name: 'woman', x: Wm.x - 12, y: Wm.y - 38, w: 24, h: 38 },
      ...(K.show ? [{ name: 'child', x: K.x - 9, y: K.y - 30, w: 18, h: 30 }] : []),
      { name: 'cat', x: C.x - 14, y: C.y - 18, w: 28, h: 20 },
    ],
  };
}
