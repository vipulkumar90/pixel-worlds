// @ts-check
// Glasshouse Village creatures: the gardener (waters and prunes the flower bed), a child with a lantern walking the
// path, and a cat that sits, strolls and runs when tapped. All figure-kit bodies (createBiped / createQuadruped):
// painted tones, no sprites. Time-scheduled (pure functions of scene time), so a seek replays the same day.
import { createBiped, createQuadruped, rampFrom, Z, stridePhase, loopBlink } from '../../engine/pixelcore.js';

export const SKIN = rampFrom([0x4a2c1c, 0x8a5a3c, 0xc89068, 0xf0c8a0], 4);
export const APRON = rampFrom([0x2a4a30, 0x4a7a48, 0x86b068, 0xc8dc9c], 4);
export const SHIRT = rampFrom([0x4a3a2c, 0x8a6a4c, 0xd0b48c, 0xf2e2c0], 4);
export const TROUSER = rampFrom([0x2a2c3c, 0x4a4e66, 0x7a82a0], 3);
export const HAIR = rampFrom([0x1a1210, 0x4a3022, 0x8a6038], 3);
export const COATC = rampFrom([0x4a2030, 0x8a3a4c, 0xd0687a, 0xf09aa0], 4);
export const TABBY = rampFrom([0x3a2414, 0x8a5226, 0xd48a3a, 0xf4d6a2], 4);
export const ALL_RAMPS = [SKIN, APRON, SHIRT, TROUSER, HAIR, COATC, TABBY];

const smooth = (/** @type {number} */ a, /** @type {number} */ b, /** @type {number} */ x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const lerp = (/** @type {number} */ a, /** @type {number} */ b, /** @type {number} */ t) => a + (b - a) * t;

/** Points along a polyline by arclength u 0..1. @param {number[][]} pts @param {number} u */
function along(pts, u) {
  let tot = 0;
  const seg = [];
  for (let i = 1; i < pts.length; i++) { const d = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); seg.push(d); tot += d; }
  let d = Math.min(1, Math.max(0, u)) * tot;
  for (let i = 0; i < seg.length; i++) {
    if (d <= seg[i] || i === seg.length - 1) { const t = seg[i] ? d / seg[i] : 0; return [lerp(pts[i][0], pts[i + 1][0], t), lerp(pts[i][1], pts[i + 1][1], t), pts[i + 1][0] - pts[i][0]]; }
    d -= seg[i];
  }
  return [pts[0][0], pts[0][1], 1];
}

/**
 * @param {{ ps: any, EM: Record<string, number>, S: any }} deps
 * @returns {{ update(dt: number, t: number): void, draw(r: any, night: number): void, boxes(): any[], tapCat(): void, cat: any, child: any, gardener: any, childLight(night: number): any }}
 */
export function createNpcs(deps) {
  const { ps, EM } = deps;
  const garden = createBiped({ H: 40, head: 0.27, skin: SKIN, top: SHIRT, legs: TROUSER, hair: HAIR, over: APRON, overSpan: 0.5, belt: true, outline: 0x120c0a, name: 'gardener', z: Z.ACTOR, face: true });
  const kid = createBiped({ H: 24, head: 0.34, skin: SKIN, top: COATC, legs: TROUSER, hair: HAIR, hairLen: 0.15, outline: 0x120c0a, name: 'child', z: Z.ACTOR, face: true });
  const cat = createQuadruped({ L: 18, legs: 0.36, snout: 0.35, headSize: 0.22, tailLen: 0.55, ears: 'up', coat: TABBY, belly: TABBY, dark: TABBY, outline: 0x120c0a, name: 'cat', z: Z.ACTOR });
  // --- gardener: a 24 s round at the bed (feet y 296): water, step, prune, step back
  const G = { x: 150, y: 300, face: 1, phase: 0, mode: 'water', hold: 0, stream: 0 };
  const GX0 = 150, GX1 = 236;
  // --- child: ping-pong on the path spine (scene px), 50 s round with a rest at each end
  const SPINE = [[672, 358], [590, 335], [474, 297], [462, 262], [512, 244]];
  const K = { x: 672, y: 358, face: -1, phase: 0, moving: false, last: 0 };
  // --- cat
  const SPOTS = [[330, 278], [420, 330], [760, 262], [820, 340], [250, 330]];
  const C = { x: 330, y: 278, face: 1, spot: 0, tx: 330, ty: 278, phase: 0, mode: /** @type {'sit'|'lie'|'curl'|'walk'|'run'} */ ('sit'), wait: 4, run: 0, blinkT: 0, last: -1 };
  let tNow = 0;

  function tapCat() { // run to the spot farthest from here, fast
    let best = 0, bd = -1;
    SPOTS.forEach((s, i) => { const d = Math.hypot(s[0] - C.x, s[1] - C.y); if (d > bd) { bd = d; best = i; } });
    C.spot = best; C.tx = SPOTS[best][0]; C.ty = SPOTS[best][1]; C.mode = 'run'; C.wait = 6;
  }

  /** @param {number} dt @param {number} t */
  function update(dt, t) {
    tNow = t;
    // gardener schedule over 24 s
    const c = t % 24;
    if (c < 8) { G.mode = 'water'; G.x = GX0; G.face = 1; }
    else if (c < 11) { G.mode = 'walk'; G.x = lerp(GX0, GX1, smooth(8, 11, c)); G.face = 1; }
    else if (c < 19) { G.mode = 'prune'; G.x = GX1; G.face = 1; }
    else if (c < 22) { G.mode = 'walk'; G.x = lerp(GX1, GX0, smooth(19, 22, c)); G.face = -1; }
    else { G.mode = 'water'; G.x = GX0; G.face = 1; }
    if (G.mode === 'walk') G.phase = stridePhase(G.phase, Math.abs(104 / 3 * dt), 22);
    // water stream
    if (G.mode === 'water' && ((c * 12) | 0) !== G.stream) { G.stream = (c * 12) | 0; ps.burst(EM.drop, G.x + 17, G.y - 22); }
    // child
    const u = (t % 50) / 50, pos = u < 0.04 ? 0 : u < 0.5 ? (u - 0.04) / 0.46 : u < 0.54 ? 1 : 1 - (u - 0.54) / 0.46;
    const p = along(SPINE, Math.min(1, Math.max(0, pos)));
    K.moving = u >= 0.04 && u < 0.5 || u >= 0.54 && u < 1;
    const dx = p[0] - K.x;
    if (Math.abs(dx) > 0.05) K.face = p[2] * (u < 0.52 ? 1 : -1) < 0 ? -1 : 1;
    K.x = p[0]; K.y = p[1];
    if (K.moving) K.phase = stridePhase(K.phase, 24 * dt, 14);
    // cat
    C.wait -= dt;
    if (C.mode === 'sit' || C.mode === 'lie' || C.mode === 'curl') {
      if (C.wait <= 0) {
        if (((t / 7) | 0) % 3 === 0) { C.spot = (C.spot + 1) % SPOTS.length; C.tx = SPOTS[C.spot][0]; C.ty = SPOTS[C.spot][1]; C.mode = 'walk'; }
        else { C.mode = C.mode === 'sit' ? 'lie' : C.mode === 'lie' ? 'curl' : 'sit'; C.wait = 5 + ((t * 3) | 0) % 4; }
      }
    } else {
      const sp = C.mode === 'run' ? 150 : 24, ddx = C.tx - C.x, ddy = C.ty - C.y, d = Math.hypot(ddx, ddy);
      if (d < 2) { C.mode = 'sit'; C.wait = 5; } else {
        const st = Math.min(d, sp * dt); C.x += ddx / d * st; C.y += ddy / d * st;
        if (Math.abs(ddx) > 1) C.face = ddx < 0 ? -1 : 1;
        C.phase = stridePhase(C.phase, st, C.mode === 'run' ? 26 : 14);
      }
    }
  }

  /** @param {any} r @param {number} night */
  function draw(r, night) {
    const t = r.time ?? tNow;
    // gardener
    let p = garden.pose;
    p.turn = G.face; p.breath = Math.sin(tNow * 1.6) > 0 ? 1 : 0; p.blink = loopBlink(tNow, 24, 4, 2);
    p.hands[0] = NaN; p.hands[1] = NaN; p.hands[2] = NaN; p.hands[3] = NaN; p.bow = 0; p.legs = 'stand';
    if (G.mode === 'walk') { p.legs = 'walk'; p.stride = G.phase; p.bob = 0; }
    else if (G.mode === 'water') { p.bow = 0.18; p.hands[0] = 14; p.hands[1] = 21; p.hands[2] = 12; p.hands[3] = 22; }
    else if (G.mode === 'prune') { const k = Math.sin(tNow * 3.2) > 0 ? 1 : 0; p.bow = 0.08; p.hands[0] = 12 + k * 2; p.hands[1] = 28 + k; p.hands[2] = 9; p.hands[3] = 25; }
    garden.build(); garden.draw(r, G.x, G.y);
    if (G.mode === 'water') { // the can: body, spout, and its handle, unlit mid-tones
      const dir = G.face, cx = G.x + dir * 15, cy = G.y - 26;
      r.batch.style({ z: Z.ACTOR - 0.02, emis: 0, occ: 0 });
      r.batch.rect(dir > 0 ? cx - 3 : cx - 3, cy, 7, 5, 0x7a828a);
      r.batch.rect(dir > 0 ? cx + 4 : cx - 7, cy - 1, 3, 1, 0xa8b2b8);
    }
    // child
    p = kid.pose; p.turn = K.face; p.legs = K.moving ? 'walk' : 'stand'; p.stride = K.phase; p.breath = Math.sin(tNow * 2) > 0 ? 1 : 0; p.blink = loopBlink(tNow, 50, 4, 2);
    p.hands[0] = NaN; p.hands[1] = NaN; p.hands[2] = 6; p.hands[3] = 11; // near arm hangs, far arm holds the lantern forward
    kid.build(); kid.draw(r, K.x, K.y);
    const lx = K.x + K.face * 6, ly = K.y - 11;
    r.batch.style({ z: Z.ACTOR - 0.02, emis: night > 0.3 ? 120 : 0, occ: 0 });
    r.batch.rect(lx - 1, ly, 3, 4, night > 0.3 ? 0xffc870 : 0x8a6a40);
    r.batch.rect(lx, ly - 1, 1, 1, 0x2a2e34);
    // cat
    const q = cat.pose; q.turn = C.face;
    q.mode = C.mode === 'run' ? 'walk' : C.mode; q.stride = C.phase; q.breath = Math.sin(tNow * 1.8) > 0 ? 1 : 0;
    q.tail = Math.sin(tNow * (C.mode === 'sit' ? 1.3 : 3)); q.ear = Math.sin(tNow * 0.7) > 0.95 ? 1 : 0; q.blink = loopBlink(tNow, 24, 5, 2); q.head = 0.2;
    cat.build(); cat.draw(r, C.x, C.y);
    void t;
  }

  return {
    update, draw, tapCat, cat: C, child: K, gardener: G,
    boxes: () => [
      { name: 'gardener', x: G.x - 12, y: G.y - 42, w: 24, h: 44 },
      { name: 'child', x: K.x - 8, y: K.y - 26, w: 16, h: 28 },
      { name: 'cat', x: C.x - 12, y: C.y - 16, w: 24, h: 18 },
    ],
    childLight: (night) => ({ x: K.x + K.face * 6, y: K.y - 9, on: night > 0.3 }),
  };
}
