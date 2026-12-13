// plan generator: frame units (x 0..SW, y 0..1) -> scene fractions. Output: plan.json via refkit
import fs from 'node:fs';
const SW = 1.8, W = 640, H = 360;
let GD = 0; // current group shift (frame units)
const fx = (x) => +((x + GD) / SW).toFixed(4), fy = (y) => +y.toFixed(4);
const box = (x, y, w, h) => [fx(x), fy(y), +(w / SW).toFixed(4), +h.toFixed(4)];
const out = (pts) => pts.map(([x, y]) => [fx(x), fy(y)]);
const shapes = [], lamps = [], motion = [], regions = [];
const T = { IRON: '#2a2e34', INT: '#2c5650', LEAF: '#3f8a46', LEAF2: '#68b060', STONE: '#a8aab0', BRICK: '#8f5d4a', PLASTER: '#e8d6b0',
  RED: '#a14b36', PURP: '#6a5a8a', WOOD: '#5a3d28', GRASS: '#7d9a4a', PATH: '#d2b27c', WARM: '#ffb85a', SOIL: '#4a3022', GLASS: '#a2ccc8',
  WATER: '#6aa8c8', HILL: '#9a9cc0', FAR: '#6a8478', MID: '#3e6544', FORE: '#1c3524', PINK: '#e0607a', YEL: '#f0c050', VIO: '#9a70d8', BEAM: '#fff0b8', BARK: '#6a4a30', TERRA: '#9a5a3c' };
const SHIFTED = /^(gh-|leaf-|palm|pot-|bench|beam-|fountain|puddle-|post-[23]|lantern-[23])/;
const S = (o) => { shapes.push(o); return o; };
const gd = (id) => (SHIFTED.test(id) ? -0.10 : 0);
const B = (id, plane, x, y, w, h, tone, form, extra = {}) => (GD = gd(id), S({ id, plane, box: box(x, y, w, h), tone, form, ...extra }));
const O = (id, plane, pts, tone, form, extra = {}) => (GD = gd(id), S({ id, plane, outline: out(pts), tone, form, ...extra }));
const E = (id, plane, x, y, w, h, tone, form, extra = {}) => (GD = gd(id), S({ id, plane, box: box(x, y, w, h), kind: 'ellipse', tone, form, ...extra }));
const lamp = (x, y, r, color, plane = 'play') => lamps.push({ x: fx(x), y: fy(y), radius: r, color, plane });
const mv = (shape, op, amp, period) => motion.push({ shape, op, field: 'wind', amp, period });
const plane = { kind: 'plane', pitch: 62, horizon: .6 };

// ---- far planes
O('hills', 'hill', [[0, .50], [.25, .38], [.5, .46], [.8, .34], [1.1, .44], [1.4, .36], [1.8, .46], [1.8, .70], [0, .70]], T.HILL, 'relief', { edge: { kind: 'wobble', amp: .01, cell: .08 } });
O('forest-far', 'far', [[0, .56], [.2, .47], [.45, .53], [.7, .45], [.95, .52], [1.25, .44], [1.55, .5], [1.8, .46], [1.8, .72], [0, .72]], T.FAR, 'relief', { pattern: { kind: 'clumps', cell: .035 }, edge: { kind: 'scallop', amp: .014, cell: .04 } });
mv('forest-far', 'warp', .004, 6);
// a far hamlet on the far plane: lit windows
for (const [i, x, w, h] of [[1, .12, .10, .07], [2, .30, .08, .06], [3, 1.25, .11, .08], [4, 1.42, .08, .06], [5, 1.62, .10, .07]]) {
  B(`hamlet-${i}`, 'far', x, .60 - h, w, h, T.PLASTER, 'flat', { pattern: { kind: 'grain', cell: .02 } });
  O(`hamlet-roof-${i}`, 'far', [[x - .01, .60 - h], [x + w / 2, .60 - h - .045], [x + w + .01, .60 - h]], T.RED, 'flat');
  B(`hamlet-win-${i}`, 'far', x + w * .35, .60 - h * .6, .018, .022, T.WARM, 'flat', { role: 'light', emis: 100 });
}
B('spire', 'far', .86, .34, .03, .28, T.STONE, 'flat', { pattern: { kind: 'courses', cell: .02 } });
O('spire-top', 'far', [[.85, .34], [.875, .24], [.9, .34]], T.RED, 'flat');
O('forest-mid', 'mid', [[0, .60], [.15, .54], [.35, .58], [.6, .52], [.9, .57], [1.2, .5], [1.5, .56], [1.8, .52], [1.8, .74], [0, .74]], T.MID, 'relief', { pattern: { kind: 'clumps', cell: .05 }, edge: { kind: 'scallop', amp: .02, cell: .05 } });
mv('forest-mid', 'warp', .006, 5);
// ---- ground
B('lawn', 'play', 0, .66, SW, .34, T.GRASS, plane, { pattern: { kind: 'clumps', cell: .03 }, cast: 'none' });
O('path', 'play', [[.86, 1], [.98, .96], [.9, .9], [.74, .84], [.68, .78], [.78, .72], [.7, .68], [.76, .665], [.9, .665], [.9, .7], [.84, .76], [.96, .84], [1.16, .94], [1.3, 1]], T.PATH, plane, { pattern: { kind: 'tiles', cell: .03 }, cast: 'none' });
// ---- greenhouse: brick plinth, dark leafy interior seen through glass, iron lattice, dome
B('gh-base', 'play', .36, .56, .72, .13, T.BRICK, 'flat', { pattern: { kind: 'courses', cell: .028 } });
B('gh-interior', 'play', .36, .30, .72, .27, T.INT, 'flat', { pattern: { kind: 'clumps', cell: .04 }, cast: 'none' });
B('gh-pav-interior', 'play', .62, .16, .20, .15, T.INT, 'flat', { pattern: { kind: 'clumps', cell: .04 }, cast: 'none' });
O('gh-roof-l', 'play', [[.34, .31], [.62, .17], [.62, .31]], T.GLASS, 'flat', { pattern: { kind: 'panels', cell: .05 }, transl: .55, reflect: .2, cast: 'none' });
O('gh-roof-r', 'play', [[1.1, .31], [.82, .17], [.82, .31]], T.GLASS, 'flat', { pattern: { kind: 'panels', cell: .05 }, transl: .55, reflect: .2, cast: 'none' });
E('gh-dome', 'play', .58, .04, .28, .31, T.GLASS, { kind: 'round', of: 'dome' }, { pattern: { kind: 'panels', cell: .05 }, transl: .6, reflect: .3, cast: 'none' });
B('gh-eave', 'play', .34, .295, .76, .014, T.IRON, 'flat', { cast: 'none' });
for (let i = 0; i <= 12; i++) { const x = .36 + i * .06; if (x > .6 && x < .84) continue; B(`gh-mull-${i}`, 'play', x, .31, .008, .26, T.IRON, 'flat', { cast: 'none' }); }
for (let j = 0; j < 4; j++) B(`gh-tran-${j}`, 'play', .36, .36 + j * .065, .72, .006, T.IRON, 'flat', { cast: 'none' });
for (const x of [.615, .815]) B(`gh-pier-${x}`, 'play', x, .17, .012, .40, T.IRON, 'flat', { cast: 'none' });
for (let i = 0; i < 4; i++) B(`gh-pmull-${i}`, 'play', .63 + i * .045, .17, .006, .39, T.IRON, 'flat', { cast: 'none' });
B('gh-finial', 'play', .715, .0, .012, .06, T.IRON, 'flat', { cast: 'none' });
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
O('beam-1', 'play', [[.40, .34], [.50, .34], [.66, .56], [.54, .56]], T.BEAM, 'flat', { role: 'accent', emis: 26, pattern: { kind: 'panels', cell: .05 }, cast: 'none' });
O('beam-2', 'play', [[.84, .34], [.94, .34], [1.04, .56], [.92, .56]], T.BEAM, 'flat', { role: 'accent', emis: 26, pattern: { kind: 'panels', cell: .05 }, cast: 'none' });
// ---- left cottage (wall + roof + chimney + lit windows)
B('c1-wall', 'play', .04, .46, .24, .22, T.PLASTER, 'flat', { pattern: { kind: 'grain', cell: .03 } });
B('c1-beam', 'play', .04, .46, .24, .014, T.WOOD, 'flat');
O('c1-roof', 'play', [[.0, .47], [.16, .30], [.32, .47]], T.RED, 'flat', { pattern: { kind: 'scales', cell: .025 } });
B('c1-chim', 'play', .22, .22, .04, .12, T.BRICK, 'flat', { pattern: { kind: 'courses', cell: .02 } });
B('c1-door', 'play', .15, .56, .04, .12, T.WOOD, 'flat', { pattern: { kind: 'boards', cell: .012 } });
for (const x of [.07, .21]) { B(`c1-frame-${x}`, 'play', x - .008, .515, .066, .09, T.IRON, 'flat'); B(`c1-win-${x}`, 'play', x, .52, .05, .07, T.WARM, 'flat', { role: 'light', emis: 110 }); lamp(x + .025, .555, .09, '#ffb060'); }
// ---- right cottages
B('c2-wall', 'play', 1.34, .44, .26, .24, T.PLASTER, 'flat', { pattern: { kind: 'grain', cell: .03 } });
B('c2-beam', 'play', 1.34, .44, .26, .016, T.WOOD, 'flat');
O('c2-roof', 'play', [[1.30, .45], [1.47, .27], [1.64, .45]], T.PURP, 'flat', { pattern: { kind: 'scales', cell: .025 } });
B('c2-chim', 'play', 1.52, .20, .04, .12, T.BRICK, 'flat', { pattern: { kind: 'courses', cell: .02 } });
B('c2-door', 'play', 1.47, .56, .045, .12, T.WOOD, 'flat', { pattern: { kind: 'boards', cell: .012 } });
for (const x of [1.39, 1.53]) { B(`c2-frame-${x}`, 'play', x - .008, .495, .066, .09, T.IRON, 'flat'); B(`c2-win-${x}`, 'play', x, .50, .05, .07, T.WARM, 'flat', { role: 'light', emis: 110 }); lamp(x + .025, .535, .09, '#ffb060'); }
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
S({ id: 'gardener', plane: 'play', box: box(.17, .62, .03, .10), tone: T.PLASTER, figure: true });
S({ id: 'cat', plane: 'play', box: box(.72, .76, .03, .03), tone: T.PLASTER, figure: true });
// ---- foreground
O('fore-leaf-l', 'fore', [[0, 1], [0, .66], [.08, .72], [.16, .84], [.26, .94], [.3, 1]], T.FORE, 'relief', { moves: 'warp', edge: { kind: 'scallop', amp: .02, cell: .05 } });
O('fore-leaf-r', 'fore', [[1.8, 1], [1.8, .62], [1.7, .74], [1.6, .86], [1.5, .96], [1.45, 1]], T.FORE, 'relief', { moves: 'warp', edge: { kind: 'scallop', amp: .02, cell: .05 } });
O('fore-leaf-tl', 'fore', [[0, 0], [.28, 0], [.2, .08], [.1, .14], [0, .24]], T.FORE, 'relief', { moves: 'warp', edge: { kind: 'scallop', amp: .02, cell: .05 } });
O('fore-leaf-tr', 'fore', [[1.8, 0], [1.5, 0], [1.58, .07], [1.7, .13], [1.8, .22]], T.FORE, 'relief', { moves: 'warp', edge: { kind: 'scallop', amp: .02, cell: .05 } });
O('fore-grass', 'fore', [[0, 1], [0, .96], [.4, .95], [.8, .97], [1.2, .955], [1.8, .96], [1.8, 1]], T.FORE, 'relief', { pattern: { kind: 'clumps', cell: .015 }, moves: 'warp' });

const bb = (s) => s.box ?? (() => { const xs = s.outline.map((p) => p[0]), ys = s.outline.map((p) => p[1]); const x = Math.min(...xs), y = Math.min(...ys); return [x, y, Math.max(...xs) - x, Math.max(...ys) - y]; })();
const keep = ['lawn', 'gh-interior', 'gh-dome', 'c1-wall', 'c2-wall', 'fountain-basin', 'forest-mid', 'leaf-a', 'path', 'gh-base'];
for (const s of shapes) if (keep.includes(s.id)) regions.push({ name: s.id, box: bb(s), shape: s.id });
const brief = { size: [W, H], scene: [SW, 1], start: [.365, .5], planes: ['mid', 'far', 'hill'], backdrop: true, shapes,
  light: { key: { azimuth: 155, elevation: 28, color: '#ffd9a0', intensity: 1.3 }, fill: { near: .42, far: .5 }, haze: { color: '#e0c8a0', from: .2, to: .65 }, lamps, mirrors: [] },
  motion, regions };
fs.writeFileSync('brief.json', JSON.stringify(brief, null, 1));
