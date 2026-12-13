// Generates plan.json (run: node gen-plan.mjs). Everything is authored in px of the 640x360 frame and written as
// fractions, so the plan builds at any size. Round things are polygons made here (gear teeth, rings, numerals).
import { writeFileSync } from 'node:fs';

const W = 640, H = 360;
const RAMPS = {
  brick: [0x2a1a1e, 0x3f2a2c, 0x56393a, 0x724b45, 0x946056],
  timber: [0x241810, 0x3a2818, 0x54391f, 0x704c2a, 0x8f6838],
  iron: [0x1a171c, 0x2e2a2c, 0x463b33, 0x655142, 0x8a7054],
  brass: [0x3a2812, 0x66461a, 0x9a6e26, 0xcf9e3e, 0xf0cd72],
  glow: [0x9a6232, 0xcf8e48, 0xf2bc6c, 0xffdc98, 0xfff2c4],
  stone: [0x2a2226, 0x453a3a, 0x625348, 0x84735f, 0xa69580],
  ink: [0x0c0a10, 0x1a1620, 0x2a2430, 0x3a3240],
  sky: [0x1c1838, 0x2e2552, 0x4d3566, 0x7a4668, 0xb0606a, 0xdc8a6e, 0xf6b878],
  pane: [0x5a3a58, 0xa8607a, 0xe89a78, 0xffc890],
  flame: [0xb85a1c, 0xf09030, 0xffc860, 0xfff0b0],
  cloth: [0x2a2030, 0x4a3a4c, 0x6e5a62, 0x947c78],
  rope: [0x3a2c1c, 0x5e4a2c, 0x8a6e3e, 0xb89860],
};
const shapes = [], motion = [], lamps = [], regions = [];
const f = (n, d) => +(n / d).toFixed(5);
const FX = (x) => f(x, W), FY = (y) => f(y, H);
const poly = (pts) => ({ outline: pts.map(([x, y]) => [FX(x), FY(y)]) });
const box = (x, y, w, h, kind) => ({ box: [FX(x), FY(y), f(w, W), f(h, H)], ...(kind ? { kind } : {}) });
const ell = (cx, cy, rx, ry) => box(cx - rx, cy - ry, rx * 2, ry * 2, 'ellipse');
const mat = (ramp, body, extra = {}) => ({ ramp, body, ...extra });
const add = (id, plane, shape, form, material, o = {}) => shapes.push({ id, plane, shape, form, material, ...o });
const pat = (kind, cell) => ({ kind, cell: f(cell, 360) });

/** a stroke of width w as a quad */
function stroke(x1, y1, x2, y2, w) {
  const dx = x2 - x1, dy = y2 - y1, l = Math.hypot(dx, dy) || 1, nx = (-dy / l) * (w / 2), ny = (dx / l) * (w / 2);
  return [[x1 + nx, y1 + ny], [x2 + nx, y2 + ny], [x2 - nx, y2 - ny], [x1 - nx, y1 - ny]];
}
/** ring (C-cut so the hole is open) from rOut to rIn, 48 segments, optional teeth on the outside */
function ring(cx, cy, rOut, rIn, teeth = 0, tooth = 0, rot = 0) {
  const O = [];
  if (teeth) {
    const p = (Math.PI * 2) / teeth, Rr = rOut - tooth;
    for (let i = 0; i < teeth; i++) {
      const b = rot + i * p;
      for (const [r, a] of [[Rr, -0.5], [Rr, -0.27], [rOut, -0.15], [rOut, 0.15], [Rr, 0.27]]) O.push([cx + Math.cos(b + a * p) * r, cy + Math.sin(b + a * p) * r]);
    }
  } else for (let i = 0; i < 56; i++) { const a = rot + (i / 56) * Math.PI * 2; O.push([cx + Math.cos(a) * rOut, cy + Math.sin(a) * rOut]); }
  const I = [];
  for (let i = 0; i < 40; i++) { const a = rot + (i / 40) * Math.PI * 2; I.push([cx + Math.cos(a) * rIn, cy + Math.sin(a) * rIn]); }
  return [...O, O[0], I[0], ...I.slice(1).reverse(), I[0]];
}

// ---------------------------------------------------------------- the back wall, with real holes for the sky
const holes = [
  { sx: 60, pts: (() => { const p = [], x0 = 36, x1 = 84, y1 = 118, ya = 52; p.push([x0, y1], [x0, ya]); for (let i = 0; i <= 12; i++) { const a = Math.PI + (i / 12) * Math.PI; p.push([60 + Math.cos(a) * 24, ya + Math.sin(a) * 24 * 1.0]); } p.push([x1, y1]); return p; })(), top: 26 },
];
// notch cut from the top edge down into each hole (zero-width slit)
function wallOutline() {
  const out = [[0, 0]];
  for (const h of holes) {
    out.push([h.sx, 0], [h.sx, h.top]);
    const pts = h.pts.slice().sort(() => 0);
    out.push(...pts.slice().reverse(), [h.sx, h.top]);
  }
  out.push([W, 0], [W, H], [0, H]);
  return out;
}
add('wall', 'back', poly(wallOutline()), { kind: 'relief', ridged: { along: 'v', period: 0.025, profile: 'step' }, facet: { cell: 0.06 } }, mat('brick', 2, { pattern: pat('courses', 9), wear: 0.12, cast: 'none' }), { role: 'mass' });
// brick arch and a lighter stone lintel round the open window
add('wallArch', 'frame', poly((() => { const a = []; for (let i = 0; i <= 14; i++) { const t = Math.PI + (i / 14) * Math.PI; a.push([60 + Math.cos(t) * 30, 52 + Math.sin(t) * 30]); } for (let i = 14; i >= 0; i--) { const t = Math.PI + (i / 14) * Math.PI; a.push([60 + Math.cos(t) * 24, 52 + Math.sin(t) * 24]); } return a; })()), { kind: 'relief' }, mat('stone', 3, { pattern: pat('courses', 6), cast: 'none' }));

// two tall lit windows on the right wall (panes, soft lamps)
for (const [i, x] of [[0, 566], [1, 592]]) {
  add(`win${i}`, 'back', box(x, 62, 14, 54), { kind: 'flat' }, mat('pane', 2, { emis: 95, cast: 'none' }), { role: 'light' });
  add(`winBar${i}`, 'frame', box(x + 6, 62, 2, 54), { kind: 'flat' }, mat('ink', 1, { cast: 'none' }));
  add(`winSill${i}`, 'frame', box(x - 2, 116, 18, 4), { kind: 'flat' }, mat('stone', 3, { cast: 'none' }));
  add(`winTop${i}`, 'frame', box(x - 2, 58, 18, 5), { kind: 'flat' }, mat('stone', 3, { cast: 'none' }));
}

// ---------------------------------------------------------------- frame plane: timbers and braces
const beam = (id, x, y, w, h, plane = 'frame', body = 2) => add(id, plane, box(x, y, w, h), { kind: 'relief' }, mat('timber', body, { pattern: pat('boards', 6), wear: 0.4, cast: 'form' }));
beam('beamTop', 0, 16, W, 14);
beam('beamMid', 0, 266, W, 12);
beam('postL', 12, 30, 16, 236);
beam('postR', 612, 30, 16, 236);
add('braceL', 'frame', poly([[28, 118], [28, 142], [92, 30], [66, 30]]), { kind: 'relief' }, mat('timber', 2, { pattern: pat('boards', 6), cast: 'form' }));
add('braceR', 'frame', poly([[612, 118], [612, 142], [548, 30], [574, 30]]), { kind: 'relief' }, mat('timber', 2, { pattern: pat('boards', 6), cast: 'form' }));
beam('yoke', 196, 60, 98, 9, 'frame', 3);
beam('yokeP1', 198, 60, 8, 60, 'frame', 2);
beam('yokeP2', 284, 60, 8, 60, 'frame', 2);
beam('trussA', 300, 30, 12, 12, 'frame');
// iron straps / rivets on posts
for (const [i, y] of [[0, 80], [1, 150], [2, 220]]) add(`strapL${i}`, 'frame', box(10, y, 20, 5), { kind: 'flat' }, mat('iron', 3, { pattern: pat('marks', 3), cast: 'form' }));
for (const [i, y] of [[0, 80], [1, 150], [2, 220]]) add(`strapR${i}`, 'frame', box(610, y, 20, 5), { kind: 'flat' }, mat('iron', 3, { pattern: pat('marks', 3), cast: 'form' }));

// ---------------------------------------------------------------- the clock face (plane 'face')
const CX = 408, CY = 134;
add('bezel', 'face', poly(ring(CX, CY, 116, 102)), { kind: 'relief' }, mat('stone', 3, { pattern: pat('courses', 8), cast: 'form' }));
add('bezelStep', 'face', poly(ring(CX, CY, 102, 98)), { kind: 'relief' }, mat('stone', 2, { cast: 'form' }));
add('faceDisc', 'face', ell(CX, CY, 98, 98), { kind: 'round', of: 'dome' }, mat('glow', 1, { cast: 'none', light: { transl: 0.9 } }));
add('faceMid', 'face', ell(CX, CY, 86, 86), { kind: 'round', of: 'dome' }, mat('glow', 2, { cast: 'none', light: { transl: 0.9 } }));
add('faceIn', 'face', ell(CX, CY, 60, 60), { kind: 'round', of: 'dome' }, mat('glow', 3, { cast: 'none', light: { transl: 0.9 } }));
add('faceCore', 'face', ell(CX, CY, 30, 30), { kind: 'round', of: 'dome' }, mat('glow', 4, { cast: 'none', light: { transl: 0.9 } }));
for (let k = 0; k < 12; k++) { const a = ((k + 0.5) / 12) * Math.PI * 2, s = Math.sin(a), c = -Math.cos(a); add('divider' + k, 'face', poly(stroke(CX + s * 62, CY + c * 62, CX + s * 85, CY + c * 85, 1.5)), { kind: 'flat' }, mat('iron', 2, { cast: 'none' }), { group: 'divider' }); }
add('faceTrackO', 'face', poly(ring(CX, CY, 88, 86)), { kind: 'flat' }, mat('iron', 2, { cast: 'none' }));
add('faceTrackI', 'face', poly(ring(CX, CY, 62, 60)), { kind: 'flat' }, mat('iron', 2, { cast: 'none' }));
add('faceHubRing', 'face', poly(ring(CX, CY, 20, 18)), { kind: 'flat' }, mat('iron', 2, { cast: 'none' }));
// minute ticks (every 5th is a bar), hour dots
for (let m = 0; m < 60; m++) {
  const a = (m / 60) * Math.PI * 2, s = Math.sin(a), c = -Math.cos(a), big = m % 5 === 0;
  const r0 = big ? 90 : 91, r1 = 96;
  if (!big) add(`tick${m}`, 'face', poly(stroke(CX + s * r0, CY + c * r0, CX + s * r1, CY + c * r1, 1.5)), { kind: 'flat' }, mat('iron', 2, { cast: 'none' }), { group: 'tick' });
}
// roman numerals: strokes of I, V, X laid radially
function glyphStrokes(ch, ox, h) {
  if (ch === 'I') return [[ox, -h / 2, ox, h / 2]];
  const hw = 3.6;
  if (ch === 'V') return [[ox - hw, -h / 2, ox, h / 2], [ox + hw, -h / 2, ox, h / 2]];
  return [[ox - hw, -h / 2, ox + hw, h / 2], [ox + hw, -h / 2, ox - hw, h / 2]];
}
const ROMAN = ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'];
ROMAN.forEach((txt, k) => {
  const a = (k / 12) * Math.PI * 2, rc = 74, px = CX + Math.sin(a) * rc, py = CY - Math.cos(a) * rc, h = 14;
  const adv = { I: 4, V: 9.5, X: 9.5 };
  let tw = 0; for (const ch of txt) tw += adv[ch]; tw -= 2;
  let x = -tw / 2; const parts = [];
  for (const ch of txt) { const w = ch === 'I' ? 0 : 3.6; for (const s of glyphStrokes(ch, x + (ch === 'I' ? 0 : w), h)) parts.push(s); x += adv[ch]; }
  const ca = Math.cos(a), sa = Math.sin(a);
  parts.forEach(([x1, y1, x2, y2], j) => {
    const r = (u, v) => [px + u * ca - v * sa, py + u * sa + v * ca];
    const A = r(x1, y1), B = r(x2, y2);
    add(`num${k}_${j}`, 'face', poly(stroke(A[0], A[1], B[0], B[1], 2.4)), { kind: 'flat' }, mat('ink', 1, { cast: 'none' }), { group: 'numeral' });
  });
});
// cartouche tracery: four small brass studs between
for (let k = 0; k < 4; k++) { const a = (k / 4) * Math.PI * 2 + Math.PI / 4; add(`stud${k}`, 'face', ell(CX + Math.sin(a) * 48, CY - Math.cos(a) * 48, 3, 3), { kind: 'round', of: 'sphere' }, mat('brass', 2, { cast: 'none' })); }

// ---------------------------------------------------------------- gears
const turners = [];
function gear(id, plane, cx, cy, R, teeth, tooth, spokes, rimW, hubR, ramp = 'iron', body = 2) {
  const grp = id; rimW = Math.max(rimW, tooth + 4);
  add(`${id}Rim`, plane, poly(ring(cx, cy, R, R - rimW, teeth, tooth)), { kind: 'plane', pitch: 80 }, mat(ramp, body, { pattern: pat('marks', 4), wear: 0.4, cast: 'form' }), { group: grp });
  const sw = Math.max(5, R / 9);
  for (let s = 0; s < spokes; s++) {
    const a = (s / spokes) * Math.PI * 2 + 0.3;
    add(`${id}Sp${s}`, plane, poly(stroke(cx + Math.cos(a) * hubR * 0.5, cy + Math.sin(a) * hubR * 0.5, cx + Math.cos(a) * (R - rimW + 2), cy + Math.sin(a) * (R - rimW + 2), sw)), { kind: 'relief' }, mat(ramp, body, { cast: 'form' }), { group: grp });
  }
  add(`${id}Hub`, plane, ell(cx, cy, hubR, hubR), { kind: 'round', of: 'dome' }, mat('brass', 2, { cast: 'form' }), { group: grp });
  add(`${id}Axle`, plane, ell(cx, cy, Math.max(2, hubR / 3), Math.max(2, hubR / 3)), { kind: 'round', of: 'sphere' }, mat('iron', 4, { cast: 'form' }), { group: grp });
  turners.push({ id, plane, cx, cy, R, teeth, box: [cx - R, cy - R, R * 2, R * 2] });
  motion.push({ shape: `${id}Rim`, op: 'turn' });
}
gear('g1', 'gearsM', 118, 196, 92, 30, 8, 6, 11, 14, 'brass', 1);
gear('g4', 'gearsM', 498, 140, 44, 16, 6, 6, 7, 8, 'brass', 2);
gear('g5', 'gearsM', 556, 236, 38, 14, 6, 5, 6, 7);
gear('g3', 'gearsF', 396, 152, 58, 20, 7, 6, 8, 10, 'iron', 4);
gear('g7', 'gearsF', 246, 236, 40, 15, 6, 5, 6, 7, 'brass', 2);
gear('g8', 'gearsF', 304, 96, 30, 12, 5, 4, 5, 6);


// ---------------------------------------------------------------- the bell plane: bell, pendulum, lever
add('bell', 'gearsF', poly((() => { const p = [], cx = 230, top = 76; // a flared bell profile, mirrored
  const half = [[0, 0], [5, 0], [8, 6], [10, 16], [13, 26], [18, 34], [24, 40], [26, 44]];
  for (const [dx, dy] of half) p.push([cx + dx, top + dy]);
  for (const [dx, dy] of half.slice().reverse()) p.push([cx - dx, top + dy]); return p; })()), { kind: 'round', of: 'cylinder' }, mat('brass', 3, { cast: 'form' }));
add('bellLip', 'gearsF', box(203, 118, 54, 5), { kind: 'round', of: 'cylinderX' }, mat('brass', 3, { cast: 'form' }));
add('bellClapper', 'gearsF', ell(230, 126, 4, 4), { kind: 'round', of: 'sphere' }, mat('iron', 3, { cast: 'form' }));
add('pendRod', 'gearsF', box(469, 216, 3, 72), { kind: 'flat' }, mat('iron', 3, { cast: 'form' }));
add('pendBob', 'gearsF', ell(470, 296, 14, 14), { kind: 'round', of: 'sphere' }, mat('brass', 2, { cast: 'form', light: { gloss: 0.4 } }));
add('pendHouse', 'frame', box(460, 208, 22, 10), { kind: 'relief' }, mat('iron', 2, { cast: 'form' }));
add('leverArm', 'gearsF', poly(stroke(318, 296, 308, 262, 4)), { kind: 'relief' }, mat('iron', 3, { cast: 'form' }));
add('leverKnob', 'gearsF', ell(308, 260, 5, 5), { kind: 'round', of: 'sphere' }, mat('brass', 3, { cast: 'form' }));
motion.push({ shape: 'bell', op: 'cycle' }, { shape: 'pendBob', op: 'cycle' }, { shape: 'leverArm', op: 'cycle' });

// ---------------------------------------------------------------- the play plane: floor, ladder, gallery, props
add('floor', 'play', box(0, 304, W, 22), { kind: 'plane', pitch: 65, horizon: 0.0 }, mat('timber', 2, { pattern: pat('boards', 7), wear: 0.45, cast: 'slab' }), { role: 'mass' });
add('floorEdge', 'play', box(0, 326, W, 8), { kind: 'relief' }, mat('timber', 1, { pattern: pat('boards', 8), cast: 'form' }));
// ladder
add('ladderRailL', 'play', box(146, 126, 3, 178), { kind: 'relief' }, mat('timber', 3, { cast: 'form' }));
add('ladderRailR', 'play', box(166, 126, 3, 178), { kind: 'relief' }, mat('timber', 3, { cast: 'form' }));
for (let y = 134, i = 0; y < 300; y += 9, i++) { if (i === 11) continue; const j = (i * 7) % 3 - 1, wv = 17 + ((i * 5) % 4); add(`rung${i}`, 'play', box(148 + (i % 2), y + (i % 5 === 3 ? 1 : 0), wv + (i === 6 ? -3 : 0), 2 + (i % 4 === 1 ? 1 : 0)), { kind: 'round', of: 'cylinderX' }, mat('timber', 2 + ((i + j + 3) % 2), { cast: 'form' })); }
add('ladderHook', 'play', box(142, 122, 31, 4), { kind: 'flat' }, mat('iron', 3, { cast: 'form' }));
// gallery on the right
add('gallery', 'gearsF', box(536, 152, 104, 8), { kind: 'plane', pitch: 70 }, mat('timber', 3, { pattern: pat('boards', 6), cast: 'slab' }));
add('galleryFascia', 'gearsF', box(536, 160, 104, 6), { kind: 'relief' }, mat('timber', 2, { cast: 'form' }));
add('railTop', 'gearsF', box(536, 126, 104, 3), { kind: 'relief' }, mat('timber', 3, { cast: 'form' }));
add('railMid', 'gearsF', box(536, 140, 104, 2), { kind: 'relief' }, mat('timber', 2, { cast: 'form' }));
for (const [i, x] of [[0, 538], [1, 568], [2, 598], [3, 630]]) add(`railPost${i}`, 'gearsF', box(x, 126, 4, 26), { kind: 'round', of: 'cylinder' }, mat('timber', 3, { cast: 'form' }), { group: 'post' });
add('galleryStrutL', 'gearsF', poly([[540, 166], [560, 166], [600, 208], [584, 208]]), { kind: 'relief' }, mat('timber', 2, { cast: 'form' }));
add('pier', 'gearsF', box(572, 166, 68, 140), { kind: 'relief' }, mat('stone', 2, { pattern: pat('courses', 10), wear: 0.4, cast: 'form' }));
add('pierCap', 'gearsF', box(568, 164, 72, 6), { kind: 'relief' }, mat('stone', 3, { cast: 'form' }));
// props
add('barrel', 'play', box(22, 270, 30, 34), { kind: 'round', of: 'cylinder' }, mat('timber', 3, { pattern: pat('boards', 5), cast: 'form' }));
add('barrelHoop1', 'play', box(22, 278, 30, 3), { kind: 'round', of: 'cylinder' }, mat('iron', 3, { cast: 'form' }));
add('barrelHoop2', 'play', box(22, 294, 30, 3), { kind: 'round', of: 'cylinder' }, mat('iron', 3, { cast: 'form' }));
add('crateA', 'play', box(560, 276, 32, 28), { kind: 'relief' }, mat('timber', 3, { pattern: pat('boards', 5), cast: 'form' }));
add('crateB', 'play', box(568, 252, 24, 24), { kind: 'relief' }, mat('timber', 2, { pattern: pat('boards', 5), cast: 'form' }));
add('leverBase', 'play', box(302, 292, 28, 12), { kind: 'relief' }, mat('iron', 2, { cast: 'form' }));
add('toolbox', 'play', box(180, 290, 26, 14), { kind: 'relief' }, mat('iron', 3, { cast: 'form' }));
add('oilCan', 'play', poly([[262, 304], [262, 290], [268, 284], [274, 290], [274, 304]]), { kind: 'round', of: 'cylinder' }, mat('brass', 2, { cast: 'form', light: { gloss: 0.4 } }));
add('bench', 'play', box(350, 292, 70, 5), { kind: 'relief' }, mat('timber', 3, { cast: 'form' }));
add('benchLegL', 'play', box(356, 297, 5, 7), { kind: 'relief' }, mat('timber', 2, { cast: 'form' }));
add('benchLegR', 'play', box(408, 297, 5, 7), { kind: 'relief' }, mat('timber', 2, { cast: 'form' }));
add('bucket', 'play', poly([[430, 304], [433, 288], [449, 288], [452, 304]]), { kind: 'round', of: 'cylinder' }, mat('iron', 3, { cast: 'form' }));

add('rafter2', 'gearsF', poly([[0, 120], [0, 138], [110, 70], [110, 52]]), { kind: 'relief' }, mat('timber', 2, { pattern: pat('boards', 6), cast: 'form' }));
add('braceLow', 'gearsF', poly([[492, 284], [570, 262], [570, 274], [492, 296]]), { kind: 'relief' }, mat('timber', 2, { cast: 'form' }));
add('pipeRun', 'gearsM', box(214, 280, 304, 12), { kind: 'round', of: 'cylinderX' }, mat('iron', 3, { cast: 'form' }));
add('pipeJoint1', 'gearsM', box(300, 276, 8, 20), { kind: 'relief' }, mat('iron', 4, { cast: 'form' }));
add('pipeJoint2', 'gearsM', box(420, 276, 8, 20), { kind: 'relief' }, mat('iron', 4, { cast: 'form' }));
add('cornice', 'gearsM', box(214, 34, 306, 10), { kind: 'relief' }, mat('stone', 2, { pattern: pat('courses', 6), cast: 'form' }));
add('plinth', 'gearsM', box(0, 296, W, 10), { kind: 'relief' }, mat('stone', 2, { pattern: pat('courses', 8), cast: 'form' }));
add('ledgeL', 'gearsM', box(0, 296, 214, 3), { kind: 'flat' }, mat('stone', 4, { cast: 'form' }));

// ---------------------------------------------------------------- lamps (bodies at emis 90-130, real lights)
const LAMP = (id, plane, x, y, r, radiusIn, color, cage) => LAMP0(id, plane, x, y, r, radiusIn * 1.6, color, cage);
const LAMP0 = (id, plane, x, y, r, radius, color, cage = true) => {
  add(id, plane, ell(x, y, r, r), { kind: 'round', of: 'sphere' }, mat('flame', 2, { emis: 115, cast: 'none' }), { role: 'light' });
  if (cage) add(`${id}Cage`, plane, box(x - r - 1, y - r - 2, r * 2 + 2, 2), { kind: 'flat' }, mat('iron', 2, { cast: 'none' }));
  lamps.push({ x: FX(x), y: FY(y), plane, color: 0xffb060, radius: f(radius, 360) });
};
LAMP('lampLadder', 'play', 130, 150, 4, 70);
LAMP('lampFloor', 'play', 268, 281, 3, 60);
LAMP('lampHang', 'play', 330, 56, 4, 80);
LAMP('lampGallery', 'play', 584, 120, 4, 70);
LAMP('lampCrate', 'play', 546, 288, 3, 50);
LAMP('lampBarrel', 'play', 38, 264, 3, 50);
add('lampChain', 'frame', box(329, 30, 2, 22), { kind: 'flat' }, mat('iron', 3, { cast: 'none' }));
lamps.push({ x: FX(CX), y: FY(CY), plane: 'face', color: 0xff9a48, radius: f(210, 360) });
for (const x of [573, 599]) lamps.push({ x: FX(x), y: FY(90), plane: 'back', color: 0xffa070, radius: f(60, 360) });

add('banner', 'frame', poly([[150, 30], [178, 30], [178, 84], [164, 74], [150, 86]]), { kind: 'relief' }, mat('brick', 4, { pattern: pat('weave', 4), cast: 'form' }));
add('bannerBar', 'frame', box(146, 28, 36, 4), { kind: 'round', of: 'cylinderX' }, mat('brass', 2, { cast: 'form' }));
motion.push({ shape: 'banner', op: 'warp', field: 'wind', amp: 0.014 });

for (const [i, x, y, n] of [[0, 420, 31, 40], [1, 520, 31, 56], [2, 250, 31, 20]]) { add(`chain${i}`, 'frame', box(x, y, 3, n), { kind: 'round', of: 'cylinder' }, mat('iron', 3, { pattern: pat('marks', 3), cast: 'form' })); motion.push({ shape: `chain${i}`, op: 'warp', field: 'wind', amp: 0.012 }); }
motion.push({ shape: 'lampChain', op: 'warp', field: 'wind', amp: 0.01 });

// ---------------------------------------------------------------- the near plane: dark framing in 3 tones
add('foreTop', 'fore', box(0, 0, W, 16), { kind: 'relief' }, mat('timber', 1, { pattern: pat('boards', 7), cast: 'none' }));
add('foreL', 'fore', box(0, 0, 18, H), { kind: 'relief' }, mat('timber', 0, { pattern: pat('boards', 7), cast: 'none' }));
add('foreR', 'fore', box(626, 0, 14, H), { kind: 'relief' }, mat('timber', 0, { pattern: pat('boards', 7), cast: 'none' }));
add('foreBase', 'fore', poly([[0, 338], [90, 336], [150, 342], [260, 338], [360, 344], [470, 338], [560, 342], [640, 336], [640, 360], [0, 360]]), { kind: 'relief' }, mat('stone', 0, { pattern: pat('courses', 10), cast: 'none' }));
// cobwebs: radial strokes and drooping arcs in the two top corners
function web(id, ox, oy, dir) {
  const R = 54, n = 5;
  for (let k = 0; k <= n; k++) { const a = (k / n) * (Math.PI / 2), x = ox + dir * Math.cos(a) * R, y = oy + Math.sin(a) * R; add(`${id}r${k}`, 'fore', poly(stroke(ox, oy, x, y, 1)), { kind: 'flat' }, mat('cloth', 3, { cast: 'none' }), { group: id }); }
  for (const rr of [16, 30, 44]) for (let k = 0; k < n; k++) {
    const a0 = (k / n) * (Math.PI / 2), a1 = ((k + 1) / n) * (Math.PI / 2), sag = 2.5;
    const am = (a0 + a1) / 2, m = [ox + dir * Math.cos(am) * (rr - sag), oy + Math.sin(am) * (rr - sag)];
    const p0 = [ox + dir * Math.cos(a0) * rr, oy + Math.sin(a0) * rr], p1 = [ox + dir * Math.cos(a1) * rr, oy + Math.sin(a1) * rr];
    add(`${id}a${rr}_${k}`, 'fore', poly([...stroke(p0[0], p0[1], m[0], m[1], 1), ...stroke(m[0], m[1], p1[0], p1[1], 1)].slice(0, 4)), { kind: 'flat' }, mat('cloth', 3, { cast: 'none' }), { group: id });
  }
}
web('webL', 18, 16, 1);
web('webR', 626, 16, -1);
add('rope', 'fore', box(230, 16, 3, 214), { kind: 'relief' }, mat('rope', 2, { pattern: pat('weave', 3), cast: 'none' }));
motion.push({ shape: 'rope', op: 'warp', field: 'wind', amp: 0.01 });

// ---------------------------------------------------------------- the sky (seen through the open arch window)
add('sky', 'sky', box(0, 0, W, H), { kind: 'flat' }, mat('sky', 3, {}));

regions.push(
  { name: 'face', box: [FX(CX - 100), FY(CY - 100), f(200, W), f(200, H)], shape: 'faceDisc' },
  { name: 'gear1', box: [FX(26), FY(104), f(184, W), f(184, H)], shape: 'g1Rim' },
  { name: 'wall', box: [0, 0.8, 0.15, 0.1], shape: 'wall' },
  { name: 'floor', box: [0, FY(304), 1, f(22, H)], shape: 'floor' },
);

const plan = {
  version: 1, size: [W, H], scene: [W, H], seed: 7, tones: 'local', source: { kind: 'brief' },
  palette: { colors: [], ramps: RAMPS },
  planes: [
    { name: 'fore', depth: -0.3, value: [4, 34] },
    { name: 'play', depth: 0, value: [8, 62] },
    { name: 'gearsF', depth: 0.15, value: [10, 56] },
        { name: 'gearsM', depth: 0.45, value: [12, 52] },
    { name: 'face', depth: 0.6, value: [14, 80] },
    { name: 'frame', depth: 0.75, value: [10, 46] },
    { name: 'back', depth: 0.9, value: [12, 48] },
    { name: 'sky', depth: 1, value: [10, 70] },
  ],
  shapes,
  light: {
    key: { azimuth: 62, elevation: 30, behind: true, color: 0xffb27a, intensity: 1.5 },
    fill: { near: 0.4, far: 0.48 },
    haze: { color: 0x2a1e30, from: 0.04, to: 0.3 },
    lamps, mirrors: [],
  },
  motion, regions,
};
writeFileSync(new URL('./plan.json', import.meta.url), JSON.stringify(plan));
writeFileSync(new URL('./turners.json', import.meta.url), JSON.stringify(turners));
console.log(shapes.length, 'shapes', lamps.length, 'lamps');
