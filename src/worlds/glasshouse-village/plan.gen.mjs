// plan generator: frame units (x 0..SW, y 0..1) -> scene fractions. Output: plan.json via refkit
import fs from 'node:fs';
const SW = 1.8, W = 640, H = 360;
let GD = 0, GK = 1; // current group shift (frame units) and x scale about the greenhouse pivot .36
const fx = (x) => +((.36 + GD + (x - .36) * GK) / SW).toFixed(4), fy = (y) => +y.toFixed(4);
const box = (x, y, w, h) => [fx(x), fy(y), +(w * GK / SW).toFixed(4), +h.toFixed(4)];
const out = (pts) => pts.map(([x, y]) => [fx(x), fy(y)]);
const shapes = [], lamps = [], motion = [], regions = [];
const T = { IRON: '#2a2e34', INT: '#3a7066', LEAF: '#3f8a46', LEAF2: '#68b060', STONE: '#a8aab0', BRICK: '#8f5d4a', PLASTER: '#c9ad80',
  RED: '#a14b36', PURP: '#6a5a8a', WOOD: '#5a3d28', GRASS: '#7d9a4a', PATH: '#d2b27c', WARM: '#ffb85a', SOIL: '#4a3022', GLASS: '#a2ccc8',
  WATER: '#6aa8c8', HILL: '#8a78c0', FAR: '#5c7c72', MID: '#3a6a40', FORE: '#1c3524', PINK: '#e0607a', YEL: '#f0c050', VIO: '#9a70d8', BEAM: '#fff0b8', BARK: '#6a4a30', TERRA: '#9a5a3c' };
const SHIFTED = /^(gh-|leaf-|palm|pot-|bench|fountain|puddle-|post-[23]|lantern-[23])/;
const S = (o) => { shapes.push(o); return o; };
const gd = (id) => { GK = /^(gh-|leaf-|palm|pot-|bench)/.test(id) ? 0.74 : 1; return SHIFTED.test(id) ? -0.10 : 0; };
const B = (id, plane, x, y, w, h, tone, form, extra = {}) => (GD = gd(id), S({ id, plane, box: box(x, y, w, h), tone, form, ...extra }));
const O = (id, plane, pts, tone, form, extra = {}) => (GD = gd(id), S({ id, plane, outline: out(pts), tone, form, ...extra }));
const E = (id, plane, x, y, w, h, tone, form, extra = {}) => (GD = gd(id), S({ id, plane, box: box(x, y, w, h), kind: 'ellipse', tone, form, ...extra }));
const lamp = (x, y, r, color, plane = 'play') => lamps.push({ x: fx(x), y: fy(y), radius: r, color, plane });
const mv = (shape, op, amp, period) => motion.push({ shape, op, field: 'wind', amp, period });
const _plane = { kind: 'plane', pitch: 62, horizon: .6 };

// ---- far planes
O('hills', 'hill', [[0, .17], [.2, .06], [.45, .12], [.75, .04], [1.05, .1], [1.35, .03], [1.6, .1], [1.8, .06], [1.8, .70], [0, .70]], T.HILL, 'relief', { edge: { kind: 'wobble', amp: .012, cell: .08 } });
O('forest-far', 'far', [[0, .28], [.2, .13], [.45, .23], [.7, .14], [.95, .24], [1.25, .13], [1.55, .23], [1.8, .17], [1.8, .72], [0, .72]], T.FAR, 'relief', { edge: { kind: 'scallop', amp: .02, cell: .04 } });
mv('forest-far', 'warp', .004, 6);
mv('hills', 'warp', .003, 8);
O('hills-b', 'hill', [[0, .30], [.3, .20], [.62, .27], [.95, .16], [1.3, .26], [1.55, .17], [1.8, .24], [1.8, .70], [0, .70]], '#6a62a2', 'relief', { edge: { kind: 'scallop', amp: .012, cell: .05 } });
mv('hills-b', 'warp', .004, 7);
// irregular tree crowns: sizes, positions and tones all vary, so no rank repeats
for (let i = 0; i < 70; i++) { const h = (i * 37 % 11) / 11, w = .028 + h * .04; E(`fcrown-${i}`, 'far', .01 + i * .026 + ((i * 5) % 3) * .01, .245 + ((i * 7) % 6) * .02 + h * .03, w * 1.4, w, i % 3 ? T.FAR : '#6f9086', 'relief', { pattern: { kind: 'clumps', cell: .012 }, cast: 'none' }); }
for (let i = 0; i < 34; i++) { const h = (i * 29 % 13) / 13, w = .04 + h * .05; E(`mcrown-${i}`, 'mid', .78 + i * .031 + ((i * 3) % 4) * .01, .5 + ((i * 5) % 5) * .028, w * 1.4, w, i % 2 ? '#2f5a38' : '#3f7a48', 'relief', { pattern: { kind: 'clumps', cell: .012 }, cast: 'none', moves: 'warp' }); }
for (let i = 0; i < 16; i++) { const h = (i * 41 % 7) / 7; E(`hill-lump-${i}`, 'hill', .02 + i * .115 + h * .05, .13 + (i % 4) * .045, .16 + h * .3, .05 + h * .06, i % 2 ? T.HILL : '#9a8ac8', 'relief', { cast: 'none', moves: 'warp' }); }
// a far hamlet on the far plane: lit windows
for (const [i, x, w, h] of [[1, .12, .10, .07], [2, .30, .08, .06], [3, 1.25, .11, .08], [4, 1.42, .08, .06], [5, 1.62, .10, .07]]) {
  B(`hamlet-${i}`, 'far', x, .60 - h, w, h, T.PLASTER, 'flat', { pattern: { kind: 'grain', cell: .02 } });
  O(`hamlet-roof-${i}`, 'far', [[x - .01, .60 - h], [x + w / 2, .60 - h - .045], [x + w + .01, .60 - h]], T.RED, 'flat');
  B(`hamlet-win-${i}`, 'far', x + w * .35, .60 - h * .6, .018, .022, T.WARM, 'flat', { role: 'light', emis: 100 });
}
B('spire', 'far', .86, .26, .03, .36, T.STONE, 'flat', { pattern: { kind: 'courses', cell: .02 } });
O('spire-top', 'far', [[.85, .26], [.875, .16], [.9, .26]], T.RED, 'flat');
O('forest-mid', 'mid', [[0, .46], [.15, .38], [.35, .44], [.6, .36], [.9, .43], [1.2, .35], [1.5, .42], [1.8, .38], [1.8, .74], [0, .74]], T.MID, 'relief', { edge: { kind: 'scallop', amp: .025, cell: .05 } });
mv('forest-mid', 'warp', .006, 5);
// individual tree crowns on the near forest: varied sizes, lighter foliage tone, each modelled
for (let i = 0; i < 34; i++) { const sz = .05 + ((i * 7) % 5) * .022, x = .8 + i * .03 + ((i * 3) % 4) * .02; E(`crown-${i}`, 'mid', x, .38 + ((i * 5) % 4) * .012, sz * 1.3, sz, T.LEAF, { kind: 'round' }, { pattern: { kind: 'clumps', cell: .012 }, moves: 'warp' }); }
// ---- ground
B('lawn', 'play', 0, .66, SW, .34, T.GRASS, { kind: 'plane', pitch: 62, horizon: .6, ridged: { along: 'u', period: .22, profile: 'round' } }, { pattern: { kind: 'clumps', cell: .03 }, cast: 'none' });
O('path', 'play', [[.86, 1], [.98, .96], [.9, .9], [.74, .84], [.68, .78], [.78, .72], [.7, .68], [.76, .665], [.9, .665], [.9, .7], [.84, .76], [.96, .84], [1.16, .94], [1.3, 1]], T.PATH, { kind: 'relief', ridged: { along: 'u', period: .12, profile: 'round' } }, { pattern: { kind: 'tiles', cell: .03 }, cast: 'none' });
// ---- greenhouse: brick plinth, dark leafy interior seen through glass, iron lattice, dome
B('gh-base', 'play', .36, .56, .72, .13, T.BRICK, 'relief', { pattern: { kind: 'courses', cell: .028 } });
B('gh-interior', 'play', .36, .30, .72, .27, T.INT, 'flat', { pattern: { kind: 'clumps', cell: .014 }, cast: 'none' });
B('gh-pav-interior', 'play', .62, .16, .20, .15, T.INT, 'flat', { pattern: { kind: 'clumps', cell: .014 }, cast: 'none' });
O('gh-roof-l', 'play', [[.34, .31], [.62, .17], [.62, .31]], T.GLASS, 'flat', { pattern: { kind: 'panels', cell: .05 }, transl: .55, reflect: .2, cast: 'none' });
O('gh-roof-r', 'play', [[1.1, .31], [.82, .17], [.82, .31]], T.GLASS, 'flat', { pattern: { kind: 'panels', cell: .05 }, transl: .55, reflect: .2, cast: 'none' });
E('gh-dome', 'play', .58, .04, .28, .31, T.GLASS, { kind: 'round', of: 'dome' }, { pattern: { kind: 'panels', cell: .05 }, transl: .6, reflect: .3, cast: 'none' });
B('gh-eave', 'play', .34, .295, .76, .014, T.IRON, 'flat', { cast: 'none' });
for (let i = 0; i <= 12; i++) { const x = .36 + i * .06; if (x > .6 && x < .84) continue; B(`gh-mull-${i}`, 'play', x, .31, .008, .26, T.IRON, { kind: 'round', of: 'cylinder' }, { cast: 'none' }); }
for (let j = 0; j < 4; j++) B(`gh-tran-${j}`, 'play', .36, .36 + j * .065, .72, .006, T.IRON, { kind: 'round', of: 'cylinderX' }, { cast: 'none' });
for (const x of [.615, .815]) B(`gh-pier-${x}`, 'play', x, .17, .012, .40, T.IRON, 'flat', { cast: 'none' });
for (let i = 0; i < 4; i++) B(`gh-pmull-${i}`, 'play', .63 + i * .045, .17, .006, .39, T.IRON, 'flat', { cast: 'none' });
B('gh-finial', 'play', .715, .0, .012, .06, T.IRON, 'flat', { cast: 'none' });
for (let k = 0; k < 5; k++) B(`gh-pier-b${k}`, 'play', .37 + k * .165, .555, .03, .14, T.BRICK, 'relief', { pattern: { kind: 'courses', cell: .028 } });
for (const [i, x, y] of [[0, .47, .34], [1, .6, .35], [2, .73, .34]]) { B(`gh-globe-${i}`, 'play', x, y, .018, .028, T.BEAM, 'flat', { role: 'light', emis: 140, cast: 'none' }); lamp(x + .009, y + .014, .26, '#ffd890'); }
B('gh-ledge', 'play', .35, .575, .74, .02, T.STONE, 'relief');
B('gh-plinth', 'play', .35, .655, .74, .035, T.STONE, 'relief', { pattern: { kind: 'courses', cell: .035 } });
B('gh-door', 'play', .69, .42, .06, .15, T.WOOD, 'flat', { pattern: { kind: 'boards', cell: .012 } });
// interior: giant leaves, palm, hanging pots, bench, sunbeams
O('leaf-a', 'play', [[.40, .56], [.43, .40], [.57, .33], [.55, .45], [.49, .56]], T.LEAF, 'relief', { moves: 'warp' });
O('leaf-b', 'play', [[.50, .57], [.55, .42], [.70, .36], [.64, .48], [.56, .57]], T.LEAF2, 'relief', { moves: 'warp' });
O('leaf-c', 'play', [[.92, .57], [.94, .42], [1.05, .35], [1.03, .48], [.99, .57]], T.LEAF, 'relief', { moves: 'warp' });
O('leaf-d', 'play', [[.84, .57], [.88, .45], [.96, .42], [.94, .52]], T.LEAF2, 'relief', { moves: 'warp' });
O('palm-trunk', 'play', [[.775, .60], [.782, .28], [.798, .28], [.806, .60]], T.BARK, { kind: 'round', of: 'cylinder' }, { pattern: { kind: 'courses', cell: .018 } });
O('palm-crown', 'play', [[.70, .22], [.78, .14], [.88, .22], [.85, .30], [.79, .26], [.73, .30]], T.LEAF2, 'relief', { moves: 'warp' });
E('pot-1', 'play', .45, .30, .05, .05, T.TERRA, { kind: 'round', of: 'sphere' });
E('pot-2', 'play', .96, .30, .05, .05, T.TERRA, { kind: 'round', of: 'sphere' });
B('bench', 'play', .53, .60, .20, .03, T.WOOD, 'flat', { pattern: { kind: 'boards', cell: .01 } });
// interior depth: back rafters, two shelves with pots and ferns, a low planting bed, glass sheen strips
B('gh-shelf-1', 'play', .38, .43, .20, .012, T.WOOD, 'flat'); B('gh-shelf-2', 'play', .86, .43, .20, .012, T.WOOD, 'flat');
B('gh-shelf-3', 'play', .38, .50, .20, .012, T.WOOD, 'flat'); B('gh-shelf-4', 'play', .86, .50, .20, .012, T.WOOD, 'flat');
for (let i = 0; i < 6; i++) { const x = .395 + i * .03, y = (i % 2 ? .50 : .43); E(`gh-spot-${i}`, 'play', x, y - .032, .022, .03, T.TERRA, { kind: 'round', of: 'sphere' }); E(`gh-sfern-${i}`, 'play', x - .004, y - .06, .03, .034, T.LEAF2, 'relief', { moves: 'warp' }); }
for (let i = 0; i < 6; i++) { const x = .875 + i * .03, y = (i % 2 ? .43 : .50); E(`gh-spot-r${i}`, 'play', x, y - .032, .022, .03, T.TERRA, { kind: 'round', of: 'sphere' }); E(`gh-sfern-r${i}`, 'play', x - .004, y - .06, .03, .034, T.LEAF, 'relief', { moves: 'warp' }); }
B('gh-bed-in', 'play', .40, .565, .66, .02, T.SOIL, 'flat');
for (let i = 0; i < 5; i++) O(`gh-sheen-${i}`, 'play', [[.40 + i * .14, .32], [.43 + i * .14, .32], [.37 + i * .14, .55], [.34 + i * .14, .55]], T.GLASS, 'flat', { transl: .7, reflect: .85, gloss: .8, cast: 'none' });
// lawn mounds (same grass ramp, modelled) and path edge stones
for (let i = 0; i < 16; i++) E(`mound-${i}`, 'play', .06 + i * .115 + (i % 3) * .03, .74 + (i % 4) * .05, .18, .035, T.GRASS, 'relief', { pattern: { kind: 'clumps', cell: .02 }, cast: 'none', moves: 'warp' });
for (let i = 0; i < 14; i++) E(`stone-${i}`, 'play', .7 + i * .045 + (i % 2) * .03, .70 + i * .021, .03, .018, T.STONE, 'relief', { cast: 'none' });
// ---- left cottage (wall + roof + chimney + lit windows)
B('c1-wall', 'play', .04, .46, .24, .22, T.PLASTER, 'flat', { pattern: { kind: 'grain', cell: .03 } });
B('c1-beam', 'play', .04, .46, .24, .014, T.WOOD, 'flat');
O('c1-roof', 'play', [[.0, .47], [.16, .30], [.32, .47]], T.RED, 'flat', { pattern: { kind: 'scales', cell: .025 } });
B('c1-chim', 'play', .22, .22, .04, .12, T.BRICK, 'flat', { pattern: { kind: 'courses', cell: .02 } });
B('c1-door', 'play', .15, .56, .04, .12, T.WOOD, 'flat', { pattern: { kind: 'boards', cell: .012 } });
for (const x of [.07, .21]) { B(`c1-frame-${x}`, 'play', x - .008, .515, .066, .09, T.IRON, 'flat'); B(`c1-win-${x}`, 'play', x, .52, .05, .07, T.WARM, 'flat', { role: 'light', emis: 90 }); }
// ---- right cottages
B('c2-wall', 'play', 1.34, .44, .26, .24, T.PLASTER, 'flat', { pattern: { kind: 'grain', cell: .03 } });
B('c2-beam', 'play', 1.34, .44, .26, .016, T.WOOD, 'flat');
O('c2-roof', 'play', [[1.30, .45], [1.47, .27], [1.64, .45]], T.PURP, 'flat', { pattern: { kind: 'scales', cell: .025 } });
B('c2-chim', 'play', 1.52, .20, .04, .12, T.BRICK, 'flat', { pattern: { kind: 'courses', cell: .02 } });
B('c2-door', 'play', 1.47, .56, .045, .12, T.WOOD, 'flat', { pattern: { kind: 'boards', cell: .012 } });
for (const x of [1.39, 1.53]) { B(`c2-frame-${x}`, 'play', x - .008, .495, .066, .09, T.IRON, 'flat'); B(`c2-win-${x}`, 'play', x, .50, .05, .07, T.WARM, 'flat', { role: 'light', emis: 110 }); lamp(x + .025, .535, .09, '#ffd0a0'); }
B('c3-wall', 'play', 1.66, .50, .16, .18, T.PLASTER, 'flat', { pattern: { kind: 'grain', cell: .03 } });
O('c3-roof', 'play', [[1.62, .51], [1.74, .38], [1.86, .51]], T.RED, 'flat', { pattern: { kind: 'scales', cell: .025 } });
B('c3-frame', 'play', 1.69, .545, .066, .08, T.IRON, 'flat'); B('c3-win', 'play', 1.698, .55, .05, .06, T.WARM, 'flat', { role: 'light', emis: 110 }); lamp(1.723, .58, .08, '#ffb060');
// ---- puddles: reflective patches (the page mirrors the frame in them while it rains)
for (const [i, x, y, w, h] of [[1, .95, .80, .12, .030], [2, .72, .86, .14, .034], [3, 1.30, .90, .16, .034], [4, .40, .87, .11, .028]]) E(`puddle-${i}`, 'play', x - w / 2, y - h / 2, w, h, '#7d8a88', 'flat', { reflect: .6, gloss: .5, cast: 'none' });
// ---- fountain
E('fountain-basin', 'play', 1.05, .78, .28, .09, T.STONE, { kind: 'round', of: 'cylinder' }, { pattern: { kind: 'courses', cell: .02 } });
E('fountain-water', 'play', 1.07, .79, .24, .05, T.WATER, 'flat', { reflect: .5, gloss: .6, cast: 'none' });
B('fountain-col', 'play', 1.175, .66, .03, .14, T.STONE, { kind: 'round', of: 'cylinder' });
E('fountain-bowl', 'play', 1.14, .64, .10, .03, T.STONE, { kind: 'round', of: 'cylinder' });
// ---- lanterns on posts
for (const [i, x] of [[1, .30], [2, .64], [3, .96], [4, 1.30], [5, 1.76]]) {
  const y = .70 + (i % 2) * .02;
  B(`post-${i}`, 'play', x, y - .15, .008, .15, T.IRON, 'flat');
  B(`lantern-${i}`, 'play', x - .008, y - .19, .024, .04, T.WARM, 'flat', { role: 'light', emis: 110 });
  lamp(x + .004, y - .17, .14, '#ffb868');
}
// ---- flower bed, fence, bushes
B('bed', 'play', .06, .74, .34, .07, T.SOIL, 'flat', { pattern: { kind: 'clumps', cell: .02 } });
E('flowers-a', 'play', .08, .70, .08, .06, T.PINK, 'relief', { pattern: { kind: 'clumps', cell: .012 }, moves: 'warp' });
E('flowers-b', 'play', .18, .71, .08, .05, T.YEL, 'relief', { pattern: { kind: 'clumps', cell: .012 }, moves: 'warp' });
E('flowers-c', 'play', .28, .70, .08, .06, T.VIO, 'relief', { pattern: { kind: 'clumps', cell: .012 }, moves: 'warp' });
O('bush-l', 'play', [[.30, .68], [.33, .60], [.40, .56], [.46, .62], [.42, .68]], T.LEAF, 'relief', { pattern: { kind: 'clumps', cell: .02 }, moves: 'warp' });
O('bush-r', 'play', [[1.08, .68], [1.1, .62], [1.18, .58], [1.26, .62], [1.24, .68]], T.LEAF, 'relief', { pattern: { kind: 'clumps', cell: .02 }, moves: 'warp' });
B('fence', 'play', 1.36, .66, .44, .05, T.WOOD, 'flat', { pattern: { kind: 'boards', cell: .012 }, cast: 'none' });
// ---- figures (stand-ins; the figure kit draws over them): gardener, child, cat
S({ id: 'gardener', plane: 'play', box: box(.17, .62, .03, .10), tone: T.SOIL, figure: true });
S({ id: 'cat', plane: 'play', box: box(.72, .76, .03, .03), tone: T.PLASTER, figure: true });
// ---- foreground
O('fore-leaf-l', 'fore', [[0, 1], [0, .66], [.08, .72], [.16, .84], [.26, .94], [.3, 1]], T.FORE, 'relief', { moves: 'warp', edge: { kind: 'scallop', amp: .02, cell: .05 } });
O('fore-leaf-r', 'fore', [[1.8, 1], [1.8, .62], [1.7, .74], [1.6, .86], [1.5, .96], [1.45, 1]], T.FORE, 'relief', { moves: 'warp', edge: { kind: 'scallop', amp: .02, cell: .05 } });
O('fore-leaf-tl', 'fore', [[0, 0], [.28, 0], [.2, .08], [.1, .14], [0, .24]], T.FORE, 'relief', { moves: 'warp', edge: { kind: 'scallop', amp: .02, cell: .05 } });
O('fore-leaf-tr', 'fore', [[1.8, 0], [1.5, 0], [1.58, .07], [1.7, .13], [1.8, .22]], T.FORE, 'relief', { moves: 'warp', edge: { kind: 'scallop', amp: .02, cell: .05 } });
O('fore-grass', 'fore', [[0, 1], [0, .96], [.4, .95], [.8, .97], [1.2, .955], [1.8, .96], [1.8, 1]], T.FORE, 'relief', { pattern: { kind: 'clumps', cell: .015 }, moves: 'warp' });

const bb = (s) => s.box ?? (() => { const xs = s.outline.map((p) => p[0]), ys = s.outline.map((p) => p[1]); const x = Math.min(...xs), y = Math.min(...ys); return [x, y, Math.max(...xs) - x, Math.max(...ys) - y]; })();
O('fore-fern-l', 'fore', [[0, 1], [0, .80], [.06, .86], [.14, .94], [.2, 1]], T.MID, 'relief', { moves: 'warp', edge: { kind: 'scallop', amp: .02, cell: .04 } });
O('fore-fern-r', 'fore', [[1.8, 1], [1.8, .78], [1.74, .86], [1.66, .94], [1.6, 1]], T.MID, 'relief', { moves: 'warp', edge: { kind: 'scallop', amp: .02, cell: .04 } });
O('fore-arch2', 'fore', [[.4, 0], [.95, 0], [.8, .05], [.62, .075], [.48, .045]], T.MID, 'relief', { moves: 'warp', edge: { kind: 'scallop', amp: .015, cell: .05 } });
O('fore-bush-l', 'fore', [[0, 1], [0, .7], [.05, .66], [.12, .74], [.2, .84], [.3, .93], [.36, 1]], T.MID, 'relief', { moves: 'warp', edge: { kind: 'scallop', amp: .02, cell: .05 } });
O('fore-arch', 'fore', [[.5, 0], [1.3, 0], [1.2, .035], [.9, .05], [.6, .035]], T.FORE, 'relief', { moves: 'warp', edge: { kind: 'scallop', amp: .015, cell: .05 } });
O('fore-bush-r', 'fore', [[1.8, 1], [1.8, .58], [1.72, .56], [1.62, .66], [1.5, .8], [1.38, .92], [1.3, 1]], T.MID, 'relief', { moves: 'warp', edge: { kind: 'scallop', amp: .02, cell: .05 } });
O('fore-leaf-tl2', 'fore', [[0, 0], [.4, 0], [.3, .07], [.16, .17], [0, .24]], T.MID, 'relief', { moves: 'warp', edge: { kind: 'scallop', amp: .015, cell: .04 } });
O('fore-leaf-tr2', 'fore', [[1.8, 0], [1.46, 0], [1.54, .06], [1.66, .14], [1.8, .2]], T.MID, 'relief', { moves: 'warp', edge: { kind: 'scallop', amp: .015, cell: .04 } });
for (const [i, x, y, w, h] of [[1, .15, .0, .14, .055], [2, 1.62, .0, .14, .055], [3, .04, .84, .12, .08], [4, 1.62, .8, .1, .1], [5, .9, .005, .22, .02]]) E(`fore-hl-${i}`, 'fore', x, y, w, h, T.LEAF, 'relief', { moves: 'warp' });
O('fore-hedge-r', 'fore', [[1.8, 1], [1.8, .9], [1.7, .88], [1.55, .94], [1.45, 1]], T.LEAF, 'relief', { moves: 'warp', edge: { kind: 'scallop', amp: .02, cell: .04 } });
O('fore-hedge-l', 'fore', [[0, 1], [0, .92], [.14, .9], [.3, .96], [.4, 1]], T.LEAF, 'relief', { moves: 'warp', edge: { kind: 'scallop', amp: .02, cell: .04 } });
const keep = ['lawn', 'gh-interior', 'gh-dome', 'c1-wall', 'c2-wall', 'fountain-basin', 'forest-mid', 'leaf-a', 'path', 'gh-base'];
for (const s of shapes) if (keep.includes(s.id)) regions.push({ name: s.id, box: bb(s), shape: s.id });
const brief = { size: [W, H], scene: [SW, 1], start: [.365, .5], planes: ['mid', 'far', 'hill'], backdrop: true, shapes,
  light: { key: { azimuth: 155, elevation: 28, color: '#ffd9a0', intensity: 1.3 }, fill: { near: .42, far: .5 }, haze: { color: '#d8c4a8', from: .2, to: .48 }, lamps, mirrors: [] },
  motion, regions };
fs.writeFileSync('brief.json', JSON.stringify(brief, null, 1));
