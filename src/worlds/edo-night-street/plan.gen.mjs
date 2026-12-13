// Edo Night Street plan generator: frame units (x 0..SW, y 0..1) -> scene fractions -> brief.json -> `refkit plan` -> plan.json
// node plan.gen.mjs && node $S/scripts/refkit.mjs plan --brief brief.json --out plan.json
import fs from 'node:fs';
const SW = 2.3, W = 640, H = 360;
const fx = (x) => +(x / SW).toFixed(4), fy = (y) => +y.toFixed(4);
const box = (x, y, w, h) => [fx(x), fy(y), +(w / SW).toFixed(4), +h.toFixed(4)];
const out = (pts) => pts.map(([x, y]) => [fx(x), fy(y)]);
const shapes = [], lamps = [], motion = [], regions = [];
const T = {
  TILE: '#3a444e', TILE2: '#505c68', PLASTER: '#cbb590', PLASTER2: '#b59f7e', TIMBER: '#4c3526', BURNT: '#2c2018', LAT: '#6a4a30', SHOJI: '#f2dca4',
  INTD: '#1c1a20', NOREN: '#2a3c64', NOREN2: '#8a3030', STONE: '#8c8d90', STONE2: '#686a70', COBBLE: '#7c766e', WATER: '#2c5266',
  WOOD: '#7c5434', RED: '#b23c2e', CHO: '#cc4430', CHOW: '#f2e6ca', PINE: '#2e4a3a', PINE2: '#40664c', BAMBOO: '#6c9050', HILL: '#6a78a8',
  HILL2: '#4e5c8c', FAR: '#4e5c78', FARW: '#c8c4bc', MIDT: '#2a3646', GOLD: '#d8a040', WARM: '#ffb85a', INK: '#14161e', INK2: '#222a36', CLOTH: '#e8e0d0',
  LAUNDRY: '#7a98b4', LAUNDRY2: '#c8a888', CART: '#5a3a28', STEAM: '#e8e4dc', BRONZE: '#8c6a3a', MOSS: '#4a6a44',
};
const S = (o) => { shapes.push(o); return o; };
const B = (id, plane, x, y, w, h, tone, form, extra = {}) => S({ id, plane, box: box(x, y, w, h), tone, form, ...extra });
const O = (id, plane, pts, tone, form, extra = {}) => S({ id, plane, outline: out(pts), tone, form, ...extra });
const E = (id, plane, x, y, w, h, tone, form, extra = {}) => S({ id, plane, box: box(x, y, w, h), kind: 'ellipse', tone, form, ...extra });
const lamp = (x, y, r, color, soft = true) => lamps.push({ x: fx(x), y: fy(y), radius: r, color, plane: 'play', ...(soft ? {} : {}) });
const CYL = { kind: 'round', of: 'cylinder' }, RELIEF = 'relief';
const TILEF = { kind: 'relief', ridged: { along: 'u', period: .013, profile: 'round' } };
const G = (n) => (n * 37 % 11) / 11;   // deterministic variation 0..1

// ---------------- far planes ----------------
for (const [i, px, py, w] of [[0, .12, .26, .45], [1, .62, .15, .55], [2, 1.1, .24, .5], [3, 1.52, .17, .55], [4, 2.0, .2, .5], [5, 2.3, .27, .4]]) {
  O(`mtn-${i}`, 'hill', [[px - w * .85, .72], [px - w * .6, py + .12], [px - w * .3, py + .05], [px - w * .08, py + .01], [px, py], [px + w * .1, py + .03], [px + w * .4, py + .09], [px + w * .6, py + .15], [px + w * .9, .72]], '#6e7cac', { kind: 'relief', ridged: { along: 'u', period: .09, profile: 'saw' } }, { edge: { kind: 'wobble', amp: .012, cell: .06 }, cast: 'none', moves: 'warp' });
  for (let k = 0; k < 3; k++) {
    const o = G(i * 3 + k), sx = px - w * (.45 - k * .1), sy = py + .05 + k * .035;
    O(`mtn-${i}-spur-${k}`, 'hill', [[sx, sy], [sx - w * .1, sy + .09 + o * .03], [sx - w * .03, sy + .14 + o * .03], [sx + w * .05, sy + .08], [sx + w * .03, sy + .02]], '#7a88b8', { kind: 'relief', ridged: { along: 'u', period: .06, profile: 'saw' } }, { cast: 'none', edge: { kind: 'wobble', amp: .01, cell: .03 } });
    O(`mtn-${i}-gully-${k}`, 'hill', [[px + w * (.1 + k * .13), py + .04 + k * .02], [px + w * (.2 + k * .13), py + .15 + o * .03], [px + w * (.13 + k * .13), py + .17 + o * .03], [px + w * (.06 + k * .13), py + .07]], '#56628e', { kind: 'relief', ridged: { along: 'u', period: .06, profile: 'vee' } }, { cast: 'none', edge: { kind: 'wobble', amp: .01, cell: .03 } });
  }
}
O('hills-d', 'hill', [[0, .60], [.4, .54], [.9, .58], [1.3, .52], [1.8, .57], [SW, .53], [SW, .72], [0, .72]], '#4a5684', RELIEF, { edge: { kind: 'wobble', amp: .01, cell: .05 } });
O('hills-c', 'hill', [[0, .52], [.25, .45], [.55, .50], [.85, .42], [1.2, .49], [1.6, .43], [1.95, .48], [SW, .44], [SW, .72], [0, .72]], '#5a6a98', RELIEF, { edge: { kind: 'wobble', amp: .01, cell: .05 } });
O('hills-b', 'hill', [[0, .42], [.3, .33], [.6, .40], [.9, .30], [1.4, .38], [1.7, .31], [SW, .39], [SW, .72], [0, .72]], T.HILL2, RELIEF, { edge: { kind: 'wobble', amp: .01, cell: .06 } });

// castle keep, centred over the canal gap (x 1.19): stone base, three white tiers with dark curved roofs
O('keep-base', 'far', [[.96, .58], [1.03, .43], [1.35, .43], [1.42, .58]], T.STONE2, RELIEF, { pattern: { kind: 'courses', cell: .02 } });
B('keep-t1', 'far', 1.06, .32, .26, .11, T.FARW, RELIEF, { pattern: { kind: 'grain', cell: .02 } });
O('keep-r1', 'far', [[1.00, .335], [1.07, .285], [1.31, .285], [1.38, .335], [1.30, .325], [1.08, .325]], T.MIDT, RELIEF, { pattern: { kind: 'tiles', cell: .014 } });
B('keep-t2', 'far', 1.10, .215, .18, .07, T.FARW, RELIEF, { pattern: { kind: 'grain', cell: .02 } });
O('keep-r2', 'far', [[1.05, .23], [1.12, .185], [1.26, .185], [1.33, .23], [1.26, .222], [1.12, .222]], T.MIDT, RELIEF, { pattern: { kind: 'tiles', cell: .014 } });
B('keep-t3', 'far', 1.14, .145, .10, .04, T.FARW, RELIEF, { pattern: { kind: 'grain', cell: .02 } });
O('keep-r3', 'far', [[1.10, .155], [1.16, .105], [1.22, .105], [1.28, .155], [1.22, .15], [1.16, .15]], T.MIDT, RELIEF, { pattern: { kind: 'tiles', cell: .014 } });
O('keep-fin-l', 'far', [[1.155, .108], [1.165, .075], [1.172, .108]], T.GOLD, RELIEF);
O('keep-fin-r', 'far', [[1.208, .108], [1.215, .075], [1.225, .108]], T.GOLD, RELIEF);
for (const [i, x, y] of [[0, 1.12, .345], [1, 1.19, .345], [2, 1.26, .345], [3, 1.16, .25], [4, 1.22, .25]]) B(`keep-win-${i}`, 'far', x, y, .018, .03, T.WARM, 'flat', { role: 'light', emis: 95 });
// town roofs: varied low houses on the far plane with a few lit windows, a three-tier pagoda right
for (let i = 0; i < 20; i++) {
  const x = .05 + i * .115 + G(i) * .04, w = .08 + G(i + 2) * .07, h = .05 + G(i + 6) * .05, y0 = .62 - h;
  if (x > .93 && x < 1.46) continue;
  B(`town-w-${i}`, 'far', x, y0, w, h + .02, i % 3 ? T.FARW : '#a8a8b0', RELIEF, { pattern: { kind: 'grain', cell: .02 } });
  O(`town-r-${i}`, 'far', [[x - .012, y0 + .004], [x + w * (.3 + G(i) * .2), y0 - .04 - G(i + 4) * .03], [x + w + .012, y0 + .004]], i % 2 ? T.MIDT : T.TILE, RELIEF, { pattern: { kind: 'tiles', cell: .014 } });
  if (i % 3 === 1) B(`town-lit-${i}`, 'far', x + w * .4, y0 + h * .35, .016, .022, T.WARM, 'flat', { role: 'light', emis: 95 });
}
for (let k = 0; k < 3; k++) {
  const w = .12 - k * .02, x = 1.74 + (.12 - w) / 2, y = .46 - k * .075;
  B(`pagoda-t${k}`, 'far', x, y, w, .06, T.FARW, RELIEF, { pattern: { kind: 'grain', cell: .02 } });
  O(`pagoda-r${k}`, 'far', [[x - .035, y + .008], [x + w / 2, y - .035], [x + w + .035, y + .008]], T.MIDT, RELIEF, { pattern: { kind: 'tiles', cell: .014 } });
}
B('keep-gate-l', 'far', .9, .50, .1, .09, T.STONE2, RELIEF, { pattern: { kind: 'courses', cell: .02 } });
O('keep-gate-roof-l', 'far', [[.885, .505], [.95, .46], [1.015, .505]], T.MIDT, RELIEF, { pattern: { kind: 'tiles', cell: .014 } });
B('keep-gate-r', 'far', 1.38, .50, .1, .09, T.STONE2, RELIEF, { pattern: { kind: 'courses', cell: .02 } });
O('keep-gate-roof-r', 'far', [[1.365, .505], [1.43, .46], [1.495, .505]], T.MIDT, RELIEF, { pattern: { kind: 'tiles', cell: .014 } });
O('pagoda-spire', 'far', [[1.795, .235], [1.8, .17], [1.805, .235]], T.GOLD, RELIEF);
B('pagoda-base', 'far', 1.72, .52, .16, .10, T.STONE2, RELIEF, { pattern: { kind: 'courses', cell: .02 } });
// mid plane: the street's far end behind the bridge, torii, stone lanterns, pines, back roofs, a fire watchtower
B('mid-street', 'mid', .92, .70, .62, .05, T.COBBLE, { kind: 'plane', pitch: 70, horizon: .5 }, { pattern: { kind: 'tiles', cell: .02 }, cast: 'none' });
O('mid-hill-bank', 'mid', [[.92, .70], [.96, .62], [1.2, .60], [1.44, .62], [1.5, .70]], T.PINE, RELIEF, { pattern: { kind: 'clumps', cell: .014 }, moves: 'warp', cast: 'none' });
for (const x of [1.125, 1.265]) B(`torii-post-${x}`, 'mid', x, .46, .012, .20, T.RED, CYL, { cast: 'none' });
B('torii-nuki', 'mid', 1.105, .50, .185, .012, T.RED, CYL, { cast: 'none' });
O('torii-kasagi', 'mid', [[1.08, .452], [1.095, .44], [1.30, .44], [1.315, .452], [1.30, .462], [1.095, .462]], T.INK2, RELIEF, { cast: 'none' });
B('torii-shimaki', 'mid', 1.10, .462, .20, .012, T.RED, 'flat', { cast: 'none' });
for (const [i, x] of [[0, 1.02], [1, 1.37]]) { B(`mid-slant-${i}`, 'mid', x, .56, .014, .10, T.STONE, CYL, { cast: 'none' }); E(`mid-slant-hat-${i}`, 'mid', x - .01, .53, .034, .035, T.STONE, { kind: 'round', of: 'sphere' }, { cast: 'none' }); }
for (let i = 0; i < 6; i++) { const x = [.0, .34, .72, 1.5, 1.72, 1.98][i], hh = .05 + G(i) * .04; O(`mid-roof-${i}`, 'mid', [[x - .01, .40 + hh], [x + .12, .28 + hh], [x + .26, .40 + hh]], T.MIDT, RELIEF, { pattern: { kind: 'tiles', cell: .014 }, cast: 'none' }); B(`mid-wall-${i}`, 'mid', x + .01, .40 + hh, .24, .14, '#2a3340', 'flat', { cast: 'none' }); }
// the watchtower (hinomi yagura): four legs, a hut, a small roof
for (const x of [1.56, 1.65]) B(`tower-leg-${x}`, 'mid', x, .28, .008, .32, T.TIMBER, CYL, { cast: 'none' });
B('tower-hut', 'mid', 1.545, .24, .12, .06, T.PLASTER2, 'flat', { cast: 'none' });
O('tower-roof', 'mid', [[1.53, .245], [1.605, .20], [1.68, .245]], T.MIDT, RELIEF, { cast: 'none' });
B('tower-lit', 'mid', 1.585, .255, .02, .03, T.WARM, 'flat', { role: 'light', emis: 55 });
for (let i = 0; i < 13; i++) { const x = .02 + i * .18 + G(i) * .06, s = .07 + G(i + 3) * .06; E(`mid-pine-${i}`, 'mid', x, .50 + G(i + 7) * .06, s * 1.3, s, i % 2 ? T.PINE : T.PINE2, { kind: 'round' }, { pattern: { kind: 'clumps', cell: .012 }, cast: 'none', moves: 'warp' }); }

// ---------------- play plane: ground, canal, bridge ----------------
B('street-l', 'play', 0, .70, 1.0, .30, T.COBBLE, { kind: 'plane', pitch: 62, horizon: .66, ridged: { along: 'u', period: .16, profile: 'round' } }, { pattern: { kind: 'courses', cell: .034 }, cast: 'none' });
B('street-r', 'play', 1.38, .70, SW - 1.38, .30, T.COBBLE, { kind: 'plane', pitch: 62, horizon: .66, ridged: { along: 'u', period: .16, profile: 'round' } }, { pattern: { kind: 'courses', cell: .034 }, cast: 'none' });
B('curb-l', 'play', .975, .695, .028, .305, T.STONE, RELIEF, { pattern: { kind: 'courses', cell: .03 } });
B('curb-r', 'play', 1.377, .695, .028, .305, T.STONE, RELIEF, { pattern: { kind: 'courses', cell: .03 } });
// puddle patches that mirror the lanterns while it rains
for (const [i, x, y, w, h] of [[1, .45, .84, .22, .034], [2, .82, .91, .2, .034], [3, 1.62, .86, .22, .036], [4, 1.92, .93, .2, .03], [5, .15, .95, .16, .026]]) E(`puddle-${i}`, 'play', x - w / 2, y - h / 2, w, h, '#6a7684', 'flat', { reflect: .6, gloss: .5, cast: 'none' });
// the bridge: abutments, arched wooden deck with plank courses, rail, posts with caps, lantern post
B('abut-l', 'play', .97, .625, .075, .09, T.STONE2, RELIEF, { pattern: { kind: 'courses', cell: .02 } });
B('abut-r', 'play', 1.335, .625, .075, .09, T.STONE2, RELIEF, { pattern: { kind: 'courses', cell: .02 } });
O('bridge-under', 'play', [[1.02, .655], [1.19, .612], [1.36, .655], [1.36, .688], [1.19, .648], [1.02, .688]], T.TIMBER, RELIEF, { pattern: { kind: 'boards', cell: .012 } });
O('bridge-deck', 'play', [[.99, .635], [1.19, .585], [1.39, .635], [1.39, .655], [1.19, .605], [.99, .655]], T.WOOD, { kind: 'relief', ridged: { along: 'u', period: .02, profile: 'round' } }, { pattern: { kind: 'boards', cell: .012 } });
for (let i = 0; i < 9; i++) { const u = i / 8, x = 1.0 + u * .38, yy = .635 - .05 * (1 - Math.pow((x - 1.19) / .19, 2)) - .004; B(`bridge-post-${i}`, 'play', x - .005, yy - .075, .011, .08, i % 4 === 0 ? T.RED : T.TIMBER, CYL, { cast: 'none' }); if (i % 4 === 0) E(`bridge-cap-${i}`, 'play', x - .009, yy - .098, .019, .026, T.RED, { kind: 'round', of: 'sphere' }, { cast: 'none' }); }
O('bridge-rail-a', 'play', [[1.0, .568], [1.19, .518], [1.38, .568], [1.38, .575], [1.19, .525], [1.0, .575]], T.TIMBER, RELIEF);
O('bridge-rail-b', 'play', [[1.0, .59], [1.19, .54], [1.38, .59], [1.38, .596], [1.19, .546], [1.0, .596]], T.TIMBER, RELIEF);
// stone lantern on the near right bank
B('slant-base', 'play', .925, .685, .048, .026, T.STONE2, RELIEF); B('slant-post', 'play', .938, .62, .022, .07, T.STONE, CYL);
B('slant-box', 'play', .925, .575, .048, .05, T.STONE, RELIEF, { pattern: { kind: 'courses', cell: .02 }, cast: 'none' }); B('slant-glow', 'play', .936, .588, .026, .026, T.WARM, 'flat', { role: 'light', emis: 100 });
O('slant-cap', 'play', [[.91, .578], [.949, .54], [.988, .578]], T.STONE2, RELIEF, { cast: 'none' }); lamp(.949, .60, .1, '#ffb868');
// bell stand at the bridge head (hotspot): two posts, a beam, a bronze bell
B('bell-post-a', 'play', 1.42, .54, .012, .16, T.TIMBER, CYL); B('bell-post-b', 'play', 1.55, .54, .012, .16, T.TIMBER, CYL); B('bell-beam', 'play', 1.41, .535, .16, .014, T.TIMBER, CYL);
// ---------------- machiya ----------------
// a timber merchant house: hisashi (shop eave), latticed upper windows, noren shop door, tile roof; all vary per call
function machiya(id, x0, w, o) {
  const x1 = x0 + w, yR = o.ridge, yE = .435, yH = .545;
  B(`${id}-up`, 'play', x0 + .015, yE, w - .03, yH - yE + .01, o.wall, 'flat', { pattern: { kind: 'grain', cell: .024 }, cast: 'none' });
  B(`${id}-low`, 'play', x0 + .015, yH, w - .03, .70 - yH, T.BURNT, 'flat', { pattern: { kind: 'boards', cell: .014 }, cast: 'none' });
  for (const px of [x0 + .01, x1 - .022, ...(o.posts ?? [])]) B(`${id}-post-${px.toFixed(3)}`, 'play', px, yE, .013, .70 - yE, T.TIMBER, CYL);
  B(`${id}-sill`, 'play', x0 + .01, yH - .006, w - .02, .012, T.TIMBER, CYL);
  // roof: a long hip with ridge cap, kawara courses, onigawara ends, eave edge and shadow band under it
  O(`${id}-roof`, 'play', [[x0 - .035, yE + .012], [x0 + .07 + o.hip, yR], [x1 - .07 - o.hip, yR], [x1 + .035, yE + .012]], T.TILE, TILEF, { pattern: { kind: 'tiles', cell: .016 } });
  B(`${id}-ridge`, 'play', x0 + .07 + o.hip, yR - .012, w - .14 - o.hip * 2, .014, T.TILE2, CYL);
  E(`${id}-oni-l`, 'play', x0 + .05 + o.hip, yR - .026, .028, .03, T.TILE2, { kind: 'round', of: 'sphere' }); E(`${id}-oni-r`, 'play', x1 - .078 - o.hip, yR - .026, .028, .03, T.TILE2, { kind: 'round', of: 'sphere' });
  B(`${id}-eave`, 'play', x0 - .035, yE + .006, w + .07, .016, T.TIMBER, CYL);
  // shop eave (hisashi) with its own small tile roof and a dark underside
  O(`${id}-his`, 'play', [[x0 - .02, yH + .028], [x0 + .01, yH - .008], [x1 - .01, yH - .008], [x1 + .02, yH + .028]], T.TILE2, TILEF, { pattern: { kind: 'tiles', cell: .014 } });
  B(`${id}-his-u`, 'play', x0 - .01, yH + .028, w + .02, .01, T.BURNT, 'flat', { cast: 'none' });
  // upper latticed windows with lit paper behind
  const nw = o.win.length;
  o.win.forEach(([wx, ww], k) => {
    const y = yE + .028, h = .062;
    B(`${id}-wf-${k}`, 'play', wx, y, ww, h, T.TIMBER, 'flat');
    B(`${id}-wp-${k}`, 'play', wx + .006, y + .006, ww - .012, h - .012, o.lit ? T.SHOJI : T.INTD, 'flat', o.lit ? { role: 'light', emis: 95, cast: 'none' } : { cast: 'none' });
    if (o.lit) lamp(wx + ww / 2, y + h / 2, .1, '#ffd890');
    const ns = Math.max(4, Math.floor(ww / .0145));
    for (let s = 0; s <= ns; s++) B(`${id}-wl-${k}-${s}`, 'play', wx + .006 + s * (ww - .018) / ns, y + .006, .005, h - .012, T.LAT, CYL, { cast: 'none' });
    B(`${id}-wh-${k}`, 'play', wx + .006, y + h * .45, ww - .012, .005, T.LAT, CYL, { cast: 'none' });
  });
  void nw;
  // the shop opening: dark depth, warm paper lantern glow at the back, noren (cloth with a gap and a mark), counter
  const [sx, sw] = o.shop;
  B(`${id}-shop`, 'play', sx, yH + .035, sw, .70 - yH - .035, T.INTD, 'flat', { cast: 'none' });
  if (o.shopLit) { B(`${id}-shop-glow`, 'play', sx + sw * .15, yH + .06, sw * .7, .075, T.SHOJI, 'flat', { role: 'light', emis: 92, cast: 'none' }); lamp(sx + sw / 2, yH + .1, .12, '#ffcf80'); }
  B(`${id}-noren-bar`, 'play', sx - .004, yH + .032, sw + .008, .008, T.TIMBER, CYL);
  const np = o.noren.n;
  for (let k = 0; k < np; k++) {
    const pw = (sw + .008) / np - .008, nx = sx - .004 + k * ((sw + .008) / np), len = .075 + G(k + id.length) * .012;
    B(`${id}-noren-${k}`, 'play', nx, yH + .041, pw, len, o.noren.tone, 'flat', { moves: 'warp', pattern: { kind: 'weave', cell: .006 }, cast: 'none' });
  }
  // invented mark on the middle noren: a ring and a stroke (no real signage)
  const mx = sx + sw / 2;
  E(`${id}-mark-a`, 'play', mx - .012, yH + .06, .024, .026, o.noren.mark, 'flat', { cast: 'none', moves: 'warp' });
  E(`${id}-mark-b`, 'play', mx - .006, yH + .066, .012, .014, o.noren.tone, 'flat', { cast: 'none', moves: 'warp' });
  // sliding lattice door beside the shop
  const [dx, dw] = o.door;
  B(`${id}-door`, 'play', dx, yH + .035, dw, .70 - yH - .035, T.INTD, 'flat', { cast: 'none' });
  const nd = Math.floor(dw / .016);
  for (let s = 0; s <= nd; s++) B(`${id}-dl-${s}`, 'play', dx + s * (dw - .006) / nd, yH + .04, .006, .70 - yH - .045, T.LAT, CYL, { cast: 'none' });
  B(`${id}-dh-a`, 'play', dx, yH + .09, dw, .006, T.LAT, CYL, { cast: 'none' });
  B(`${id}-dh-b`, 'play', dx, yH + .045 + .08, dw, .006, T.LAT, CYL, { cast: 'none' });
  B(`${id}-step`, 'play', x0 + .015, .685, w - .03, .02, T.STONE2, RELIEF);
}
machiya('l1', .0, .52, { ridge: .30, hip: .02, wall: T.PLASTER, win: [[.07, .14], [.30, .14]], lit: true, shop: [.075, .20], shopLit: true, door: [.32, .15], noren: { n: 3, tone: T.NOREN, mark: T.CLOTH }, posts: [.27] });
machiya('l2', .55, .43, { ridge: .27, hip: .035, wall: T.PLASTER2, win: [[.62, .1], [.76, .1]], lit: true, shop: [.60, .17], shopLit: false, door: [.79, .13], noren: { n: 2, tone: T.NOREN2, mark: T.CLOTH }, posts: [.775] });
machiya('r1', 1.88, .42, { ridge: .31, hip: .04, wall: T.PLASTER, win: [[1.94, .11], [2.10, .11]], lit: true, shop: [2.03, .14], shopLit: true, door: [2.19, .10], noren: { n: 3, tone: T.NOREN, mark: T.CLOTH }, posts: [2.17] });
// r1 extras: a bathhouse-style chimney (brick) behind the ridge
B('r1-chim', 'play', 2.12, .20, .045, .13, '#8a5a48', 'flat', { pattern: { kind: 'courses', cell: .02 } });
B('r1-chim-cap', 'play', 2.11, .192, .065, .014, T.TIMBER, 'flat');
// l2: shutter box over the shop (the shutter itself is drawn live), laundry pole on the upper floor with cloth
B('l2-shut-box', 'play', .60, .578, .17, .016, T.TIMBER, 'flat');
B('l2-pole', 'play', .60, .50, .30, .007, T.WOOD, CYL);
for (const [i, x, w, h, t] of [[0, .62, .05, .09, T.LAUNDRY], [1, .70, .04, .11, T.LAUNDRY2], [2, .77, .06, .08, T.CLOTH]]) B(`laundry-${i}`, 'play', x, .507, w, h, t, 'flat', { moves: 'warp', pattern: { kind: 'weave', cell: .008 }, cast: 'none' });
// yatai noodle stall: cart body, counter, indigo roof with valance, poles, lantern, pot
B('yatai-back', 'play', 1.620, .56, .21, .095, T.INTD, 'flat', { cast: 'none' });
for (const x of [1.620, 1.805]) B(`yatai-pole-${x}`, 'play', x, .545, .01, .11, T.TIMBER, CYL);
O('yatai-roof', 'play', [[1.590, .565], [1.620, .535], [1.810, .535], [1.840, .565]], T.NOREN, 'flat', { pattern: { kind: 'weave', cell: .008 } });
B('yatai-valance', 'play', 1.590, .565, .25, .022, T.NOREN2, 'flat', { moves: 'warp', pattern: { kind: 'weave', cell: .006 }, cast: 'none' });
E('yatai-w1', 'play', 1.635, .70, .05, .05, T.TIMBER, { kind: 'round', of: 'sphere' }); E('yatai-w2', 'play', 1.770, .70, .05, .05, T.TIMBER, { kind: 'round', of: 'sphere' });
E('yatai-pot', 'play', 1.755, .60, .075, .048, '#5c6068', { kind: 'round', of: 'cylinder' });
B('yatai-pot-glow', 'play', 1.773, .60, .04, .012, T.WARM, 'flat', { role: 'light', emis: 100, cast: 'none' });
E('yatai-lant', 'play', 1.635, .57, .026, .05, T.CHO, { kind: 'round', of: 'sphere' }, { role: 'light', emis: 105, cast: 'none' }); lamp(1.648, .595, .14, '#ff9a50');
B('yatai-stool', 'play', 1.650, .70, .06, .02, T.WOOD, 'flat');
// stand-ins for the figure kit
// bamboo and a stone water basin by the left house, a hanging laundry line detail
for (let i = 0; i < 4; i++) B(`bamboo-${i}`, 'play', 2.20 + i * .028, .34 + G(i) * .1, .01, .36 - G(i) * .08, T.BAMBOO, CYL, { moves: 'warp' });
for (let i = 0; i < 4; i++) O(`bamboo-leaf-${i}`, 'play', [[2.195 + i * .028, .36 + G(i) * .1], [2.21 + i * .028, .31 + G(i) * .1], [2.27 + i * .028, .345 + G(i) * .1], [2.24 + i * .028, .39]], T.PINE2, RELIEF, { moves: 'warp', cast: 'none' });

// ---------------- street props: barrels, crates, a signboard, bench, bucket and broom, firewood, a bonsai ----------------
function barrel(id, x, y, s = 1) {
  const w = .034 * s, h = .05 * s;
  E(`${id}-body`, 'play', x, y - h, w, h, T.WOOD, { kind: 'round', of: 'cylinder' }, { pattern: { kind: 'boards', cell: .008 } });
  for (const k of [.2, .6]) B(`${id}-hoop-${k}`, 'play', x + .001, y - h + h * k, w - .002, .005, T.INK2, 'flat', { cast: 'none' });
  E(`${id}-lid`, 'play', x + .002, y - h - .006, w - .004, .014, T.LAT, 'flat', { cast: 'none' });
}
barrel('bar-a', .515, .745); barrel('bar-b', .553, .752, .9); barrel('bar-c', .535, .712, .85);
B('crate-a', 'play', .93, .735, .04, .04, T.WOOD, 'flat', { pattern: { kind: 'boards', cell: .008 } }); B('crate-a2', 'play', .945, .70, .035, .035, T.LAT, 'flat', { pattern: { kind: 'boards', cell: .008 } });
B('sign-post', 'play', .485, .52, .008, .18, T.TIMBER, CYL);
B('sign-board', 'play', .495, .545, .035, .09, T.WOOD, 'flat', { pattern: { kind: 'boards', cell: .01 } });
B('sign-m1', 'play', .503, .56, .02, .008, T.CLOTH, 'flat', { cast: 'none' }); B('sign-m2', 'play', .510, .56, .006, .05, T.CLOTH, 'flat', { cast: 'none' }); E('sign-m3', 'play', .503, .612, .02, .018, T.RED, 'flat', { cast: 'none' });
B('bench-top', 'play', .12, .712, .16, .012, T.WOOD, 'flat', { pattern: { kind: 'boards', cell: .01 } }); B('bench-l1', 'play', .13, .724, .008, .026, T.TIMBER, 'flat'); B('bench-l2', 'play', .26, .724, .008, .026, T.TIMBER, 'flat');
E('bucket', 'play', .30, .742, .028, .028, T.WOOD, { kind: 'round', of: 'cylinder' }); B('broom-h', 'play', .345, .66, .006, .09, T.LAT, CYL); O('broom-b', 'play', [[.337, .75], [.352, .75], [.356, .765], [.333, .765]], T.BAMBOO, RELIEF);
for (let i = 0; i < 6; i++) E(`log-${i}`, 'play', .015 + (i % 3) * .024, .745 - Math.floor(i / 3) * .022, .026, .024, i % 2 ? T.LAT : T.WOOD, { kind: 'round', of: 'cylinder' });
E('bonsai-pot', 'play', 2.05, .555, .03, .022, T.TERRA ?? '#9a5a3c', { kind: 'round', of: 'cylinder' }); E('bonsai-crown', 'play', 2.04, .515, .05, .04, T.PINE2, 'relief', { pattern: { kind: 'clumps', cell: .012 }, moves: 'warp' });
B('r1-shelf', 'play', 2.03, .572, .06, .008, T.TIMBER, 'flat');

// street details: wheel ruts, stepping slabs, a drain grate, fallen leaves, a low bamboo fence along the right bank
for (const [i, x, y, w] of [[0, .08, .86, .5], [1, .15, .93, .62], [2, 1.46, .88, .45], [3, 1.62, .955, .6], [4, 1.95, .87, .3]]) E(`rut-${i}`, 'play', x, y, w, .012, '#5a5650', 'flat', { cast: 'none', pattern: { kind: 'streaks', cell: .01 } });
for (let i = 0; i < 9; i++) B(`slab-${i}`, 'play', .06 + i * .105 + G(i) * .02, .775 + (i % 3) * .004, .07 + G(i + 2) * .03, .018, i % 2 ? '#928c82' : '#847e76', RELIEF, { cast: 'none' });
for (let i = 0; i < 9; i++) B(`slab-r${i}`, 'play', 1.46 + i * .095 + G(i + 4) * .02, .78 + (i % 3) * .004, .065 + G(i + 6) * .03, .018, i % 2 ? '#928c82' : '#847e76', RELIEF, { cast: 'none' });
B('drain', 'play', .70, .87, .1, .02, T.INK2, 'flat', { pattern: { kind: 'courses', cell: .008 }, cast: 'none' });
for (let i = 0; i < 16; i++) B(`fence-p${i}`, 'play', 1.5 + i * .016, .70 + (i % 2) * .004, .007, .062 - (i % 3) * .008, T.BAMBOO, CYL, { cast: 'none' });
B('fence-rail', 'play', 1.49, .735, .27, .006, T.BAMBOO, CYL, { cast: 'none' });
// ---------------- foreground ----------------
O('fore-eave-l', 'fore', [[0, 0], [.46, 0], [.38, .025], [.28, .05], [.18, .06], [.08, .09], [0, .12]], T.INK, RELIEF, { edge: { kind: 'wobble', amp: .01, cell: .05 } });
O('fore-pine-r', 'fore', [[SW, 0], [1.5, 0], [1.62, .045], [1.76, .08], [1.9, .12], [2.04, .17], [SW, .21]], T.INK2, RELIEF, { moves: 'warp', edge: { kind: 'scallop', amp: .016, cell: .04 } });
for (let i = 0; i < 6; i++) E(`fore-needles-${i}`, 'fore', 1.7 + i * .068, .03 + G(i) * .05, .1, .05, T.INK2, RELIEF, { moves: 'warp' });
const stalk = (id, x, top, tone) => {
  B(id, 'fore', x, top, .013, 1.0 - top, tone, CYL);
  for (let k = 0; k < 5; k++) B(`${id}-n${k}`, 'fore', x - .002, top + .12 + k * .17 + G(k + x * 10) * .03, .017, .014, T.INK, 'flat');
  for (let k = 0; k < 6; k++) {
    const ang = -2.6 + k * .9 + G(k + x * 7) * .5, ln = .08 + G(k + 3) * .05, sx = x + .006, sy = top + .02 + (k % 3) * .03;
    const tx = sx + Math.cos(ang) * ln * 1.1, ty = sy + Math.sin(ang) * ln * 1.3 + .04, nx = -Math.sin(ang) * .012, ny = Math.cos(ang) * .018;
    O(`${id}-leaf-${k}`, 'fore', [[sx, sy], [(sx + tx) / 2 + nx, (sy + ty) / 2 + ny], [tx, ty], [(sx + tx) / 2 - nx, (sy + ty) / 2 - ny]], k % 2 ? '#1c3028' : '#26402f', RELIEF, { moves: 'warp', cast: 'none' });
  }
};
stalk('fore-bamboo-0', .03, .10, T.INK2); stalk('fore-bamboo-1', .075, .18, '#1c2a28'); stalk('fore-bamboo-2', .115, .04, T.INK2); stalk('fore-bamboo-r', SW - .03, .08, T.INK2); stalk('fore-bamboo-r2', SW - .075, .2, '#1c2a28');
O('fore-grass-back', 'fore', [[0, .915], [.3, .925], [.7, .91], [1.1, .925], [1.5, .91], [1.9, .925], [SW, .9], [SW, 1], [0, 1]], '#2a4636', RELIEF, { pattern: { kind: 'clumps', cell: .02 }, moves: 'warp', edge: { kind: 'scallop', amp: .015, cell: .04 } });
O('fore-grass', 'fore', [[0, 1], [0, .965], [.2, .975], [.5, .97], [.8, .96], [1.2, .975], [1.6, .96], [1.95, .97], [SW, .955], [SW, 1]], '#1c2230', RELIEF, { pattern: { kind: 'clumps', cell: .015 }, moves: 'warp' });

const bb = (s) => s.box ?? (() => { const xs = s.outline.map((p) => p[0]), ys = s.outline.map((p) => p[1]); const x = Math.min(...xs), y = Math.min(...ys); return [x, y, Math.max(...xs) - x, Math.max(...ys) - y]; })();
for (const id of ['street-l', 'l1-roof', 'l1-up', 'keep-t1', 'bridge-deck', 'r1-roof', 'yatai-roof']) { const s = shapes.find((q) => q.id === id); if (s) regions.push({ name: id, box: bb(s), shape: id }); }
const brief = { size: [W, H], scene: [SW, 1], start: [.625, .5], planes: ['mid', 'far', 'hill'], backdrop: true, shapes,
  light: { key: { azimuth: 150, elevation: 24, color: '#ffd2a0', intensity: 1.25 }, fill: { near: .42, far: .5 }, haze: { color: '#c8c0d0', from: .2, to: .5 }, lamps, mirrors: [] },
  motion, regions };
fs.writeFileSync('brief.json', JSON.stringify(brief, null, 1));
console.log('shapes', shapes.length, 'lamps', lamps.length);
