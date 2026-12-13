// Regenerates plan.json: node plan.gen.mjs <out.json> (needs the pixelcore skill at ~/.claude/skills/pixelcore; plan.json is the committed result)
import { planFromBrief } from 'file:///C:/Users/vipul/.claude/skills/pixelcore/scripts/lib/plan.mjs';
import fs from 'node:fs';
const W = 1280, H = 360;
const PAR = { rear: 0.8, truss: 0.6, planet: 0.35, sky: 0.1, fore: 1.2 };
// scene px (as seen with the camera at c0) -> a plane's own layer fractions
const mk = (pl, c0 = 320) => {
  const p = PAR[pl] ?? 1, Lw = 640 + 640 * p, ox = c0 * (1 - p);
  return { b: (x, y, w, h) => [(x - ox) / Lw, y / H, w / Lw, h / H], o: (...pts) => pts.map(([x, y]) => [(x - ox) / Lw, y / H]) };
};
const Pl = { b: (x, y, w, h) => [x / W, y / H, w / W, h / H] };
const rear = mk('rear'), truss = mk('truss'), planet = mk('planet');
const shapes = [], seenTones = [];
const dist = (a, b) => Math.hypot((a >> 16) - (b >> 16), ((a >> 8) & 255) - ((b >> 8) & 255), (a & 255) - (b & 255));
const S = (o) => { if (Number.isInteger(o.tone) && o.role !== 'light') { const m = seenTones.find((t) => dist(t, o.tone) < 40); if (m) o.tone = m; else seenTones.push(o.tone); } shapes.push(o); };
const hull = 0x59687f, hullD = 0x2f3a4d, deck = 0x2b3447, trim = 0x7d8ca3;
// ---- sky + planet ----
S({ id: 'space', plane: 'sky', box: [0, 0, 1, 1], tone: 0x070a1e, form: 'flat', role: 'mass' });
S({ id: 'atmo', plane: 'planet', box: planet.b(186, 62, 908, 908), kind: 'ellipse', tone: 0x1d5a90, form: { kind: 'round', of: 'sphere' }, pattern: { kind: 'streaks', cell: 0.02 }, emis: 92, role: 'accent', cast: 'none' });
S({ id: 'planet', plane: 'planet', box: planet.b(196, 76, 888, 888), kind: 'ellipse', tone: 0x2b6fa6, form: { kind: 'round', of: 'sphere' }, pattern: { kind: 'streaks', cell: 0.03 }, cast: 'none' });
S({ id: 'sun', plane: 'planet', box: planet.b(832, 120, 12, 12), kind: 'ellipse', tone: 0xfff2c8, form: 'flat', role: 'light', emis: 200 });
{
  const cx = 640, cy = 520, r = 444, pts = [];
  for (let k = 0; k <= 24; k++) { const th = (-90 + k * 7.5) * Math.PI / 180 + Math.PI; pts.push([cx + r * Math.cos(th - Math.PI), Math.min(360, cy + r * Math.sin(th - Math.PI))]); } // left arc, top->bottom
  pts.length = 0;
  for (let k = 0; k <= 24; k++) { const t = (-90 - k * 7.5) * Math.PI / 180; pts.push([cx + r * Math.cos(t), Math.max(76, Math.min(360, cy + r * Math.sin(t)))]); } // top -> left -> bottom (t from -90 to -270)
  for (let k = 0; k <= 24; k++) { const t = (90 - k * 7.5) * Math.PI / 180; pts.push([cx + 0.5 * r * Math.cos(t) + 40, Math.max(76, Math.min(360, cy + r * Math.sin(t)))]); } // terminator, bottom -> top, bulging right
  S({ id: 'night', plane: 'planet', outline: planet.o(...pts.map(([x, y]) => [Math.max(208, Math.min(1072, x)), y])), tone: 0x14294a, form: { kind: 'round', of: 'sphere' }, pattern: { kind: 'streaks', cell: 0.04 }, cast: 'none', edge: { kind: 'wobble', amp: 0.006, cell: 0.03 } });
  for (let i = 0; i < 22; i++) { const x = 330 + ((i * 97) % 300), y = 205 + ((i * 53) % 130); S({ id: 'city' + i, plane: 'planet', box: planet.b(x, y, 2 + (i % 3), 2), tone: 0xffc070, form: 'flat', role: 'light', emis: 90, group: 'cities' }); }
}
for (const [k, x, y, w, h, t] of [[4, 780, 200, 150, 40, 0x2c4a7c], [5, 900, 270, 120, 34, 0x223c68], [6, 760, 330, 170, 44, 0x2c4a7c], [7, 940, 360, 90, 30, 0x1c3258]]) S({ id: 'storm' + k, plane: 'planet', box: planet.b(x, y, w, h), kind: 'ellipse', tone: t, form: { kind: 'round', of: 'sphere' }, cast: 'none', edge: { kind: 'wobble', amp: 0.01, cell: 0.03 } });
S({ id: 'cloud1', plane: 'planet', outline: planet.o([330, 232], [450, 216], [560, 234], [510, 250], [350, 252]), tone: 0xa4b8d4, form: { kind: 'round', of: 'sphere' }, cast: 'none', edge: { kind: 'wobble', amp: 0.01, cell: 0.03 } });
S({ id: 'cloud2', plane: 'planet', outline: planet.o([600, 262], [740, 244], [840, 264], [750, 282]), tone: 0xa4b8d4, form: { kind: 'round', of: 'sphere' }, cast: 'none', edge: { kind: 'wobble', amp: 0.01, cell: 0.03 } });
S({ id: 'cloud3', plane: 'planet', outline: planet.o([420, 305], [560, 288], [700, 308], [560, 328]), tone: 0x90a8c8, form: { kind: 'round', of: 'sphere' }, cast: 'none' });
// ---- truss outside the window ----
S({ id: 'girderA', plane: 'truss', outline: truss.o([470, 150], [900, 86], [900, 104], [470, 168]), tone: 0x5b6a86, form: { kind: 'round', of: 'cylinder' }, cast: 'none' });
S({ id: 'girderC', plane: 'truss', box: truss.b(480, 30, 22, 206), tone: 0x4b5974, form: { kind: 'round', of: 'cylinder' }, cast: 'none' });
S({ id: 'girderB', plane: 'truss', box: truss.b(690, 20, 16, 220), tone: 0x4b5974, form: { kind: 'round', of: 'cylinder' }, cast: 'none' });
S({ id: 'solar1', plane: 'truss', outline: truss.o([790, 44], [880, 34], [880, 120], [790, 134]), tone: 0x0f1d40, form: { kind: 'round', of: 'cylinder' }, pattern: { kind: 'tiles', cell: 0.012 }, cast: 'none' });
S({ id: 'solar2', plane: 'truss', outline: truss.o([500, 150], [680, 140], [680, 236], [500, 240]), tone: 0x24407a, form: { kind: 'round', of: 'cylinder' }, pattern: { kind: 'tiles', cell: 0.012 }, cast: 'none' });
S({ id: 'dishStrut', plane: 'truss', outline: truss.o([590, 120], [600, 120], [640, 170], [630, 172]), tone: 0x6c7a92, form: { kind: 'round', of: 'cylinder' }, cast: 'none' });
S({ id: 'dish', plane: 'truss', box: truss.b(540, 52, 130, 70), kind: 'ellipse', tone: 0x6c7a92, form: { kind: 'round', of: 'dome' }, pattern: { kind: 'panels', cell: 0.03 }, reflect: 0.3, gloss: 0.5, cast: 'none' });
S({ id: 'beacon', plane: 'truss', box: truss.b(504, 164, 6, 6), tone: 0xff4040, form: 'flat', role: 'light', emis: 120 });
// ---- rear plane: hydroponic bay (left) and corridor (right) ----
S({ id: 'bayWall', plane: 'rear', box: rear.b(70, 52, 396, 200), tone: 0x1f3a3a, form: { kind: 'round', of: 'cylinder' }, pattern: { kind: 'panels', cell: 0.04 }, cast: 'none' });
for (let i = 0; i < 3; i++) {
  const y = 92 + i * 50;
  S({ id: 'shelf' + i, plane: 'rear', box: rear.b(76, y + 14, 384, 8), tone: 0x6c7a90, form: { kind: 'plane', pitch: 70 }, cast: 'none' });
  S({ id: 'glow' + i, plane: 'rear', box: rear.b(76, y - 6, 384, 4), tone: 0xff5ab8, form: 'flat', role: 'light', emis: 100 });
  for (let j = 0; j < 10; j++) S({ id: `plant${i}_${j}`, plane: 'rear', box: rear.b(82 + j * 38 + (i * 7) % 12, y - 4 + (j % 2) * 3, 30, 20), kind: 'ellipse', tone: [0x3f9a58, 0x58b04a, 0x2e8a5a][(i + j) % 3], form: 'relief', pattern: { kind: 'clumps', cell: 0.03 }, cast: 'none', group: 'plants' });
}
S({ id: 'bayPipe', plane: 'rear', box: rear.b(70, 52, 396, 8), tone: 0x66748c, form: { kind: 'round', of: 'cylinderX' }, cast: 'none' });
const cor = mk('rear', 640);
S({ id: 'corWall', plane: 'rear', box: cor.b(990, 60, 200, 210), tone: 0x26324a, form: { kind: 'round', of: 'cylinder' }, pattern: { kind: 'panels', cell: 0.04 }, cast: 'none' });
S({ id: 'corFloor', plane: 'rear', box: cor.b(990, 232, 200, 40), tone: 0x1e2638, form: { kind: 'plane', pitch: 65, horizon: 0.3 }, pattern: 'tiles', reflect: 0.3, gloss: 0.5, cast: 'none' });
S({ id: 'corDoorL', plane: 'rear', box: cor.b(1050, 110, 38, 124), tone: 0x6a7a92, form: { kind: 'plane', pitch: 80 }, pattern: 'panels', cast: 'none' });
S({ id: 'corDoorR', plane: 'rear', box: cor.b(1092, 110, 38, 124), tone: 0x6a7a92, form: { kind: 'plane', pitch: 80 }, pattern: 'panels', cast: 'none' });
S({ id: 'corSeam', plane: 'rear', box: cor.b(1088, 110, 4, 124), tone: 0xffc070, form: 'flat', role: 'light', emis: 105 });
S({ id: 'corFrame', plane: 'rear', box: cor.b(1044, 104, 92, 8), tone: 0x8a99b0, form: { kind: 'round', of: 'cylinderX' }, cast: 'none' });
for (let k = 0; k < 3; k++) S({ id: 'corLight' + k, plane: 'rear', box: cor.b(1004 + k * 62, 92, 40, 5), tone: 0xffc070, form: 'flat', role: 'light', emis: 110 });
// ---- play plane ----
const wall = (id, b, extra = {}) => S({ id, plane: 'play', box: Pl.b(...b), tone: hull, form: { kind: 'plane', pitch: 75 }, pattern: { kind: 'panels', cell: 0.045 }, ...extra });
S({ id: 'ceiling', plane: 'play', box: Pl.b(0, 0, 1280, 24), tone: hullD, form: { kind: 'plane', pitch: 70, ridged: { along: 'u', period: 0.06, profile: 'step' } }, pattern: 'panels' });
wall('wallL1', [0, 24, 76, 238]); wall('wallL2', [460, 24, 20, 238]); wall('bayTop', [76, 24, 384, 40]);
S({ id: 'bayBench', plane: 'play', box: Pl.b(76, 236, 384, 26), tone: hullD, form: 'relief', pattern: 'panels' });
wall('hdrWin', [480, 24, 380, 16], { tone: hullD });
wall('wallR1', [860, 24, 90, 238]); wall('wallR2', [950, 24, 60, 238]); wall('corTop', [1010, 24, 160, 60], { tone: hullD }); wall('wallR3', [1170, 24, 110, 238]);
for (const [i, x] of [20, 462, 858, 948, 1176].entries()) S({ id: 'rib' + i, plane: 'play', box: Pl.b(x, 28, 10, 230), tone: trim, form: { kind: 'round', of: 'cylinder' }, group: 'ribs' });
for (const [i, x] of [575, 670, 765].entries()) S({ id: 'mull' + i, plane: 'play', box: Pl.b(x, 40, 12, 192), tone: trim, form: { kind: 'round', of: 'cylinder' }, group: 'mullions', cast: 'none' });
S({ id: 'transom', plane: 'play', box: Pl.b(480, 120, 380, 8), tone: trim, form: { kind: 'round', of: 'cylinderX' }, cast: 'none' });
S({ id: 'desk', plane: 'play', box: Pl.b(480, 232, 380, 30), tone: 0x66748c, form: { kind: 'plane', pitch: 80 }, pattern: 'panels' });
S({ id: 'deskTop', plane: 'play', box: Pl.b(476, 228, 388, 6), tone: 0x8a99b0, form: { kind: 'plane', pitch: 20 }, reflect: 0.3, gloss: 0.6 });
for (const [x, col, id] of [[492, 0x44e8ff, 'c1'], [600, 0xffb040, 'c2'], [762, 0x6dff9a, 'c3']]) {
  S({ id: id + 'body', plane: 'play', box: Pl.b(x, 204, 84, 26), tone: 0x3b475c, form: 'relief', pattern: 'panels', group: 'consoles' });
  S({ id: id + 'scr', plane: 'play', box: Pl.b(x + 8, 208, 68, 14), tone: col, form: 'flat', role: 'light', emis: 105, group: 'screens' });
}
S({ id: 'holoBase', plane: 'play', box: Pl.b(630, 196, 24, 6), tone: 0x44e8ff, form: 'flat', role: 'light', emis: 120 });
S({ id: 'tankFrame', plane: 'play', box: Pl.b(872, 84, 76, 128), tone: 0x66748c, form: 'relief' });
S({ id: 'tankWater', plane: 'play', box: Pl.b(878, 90, 64, 116), tone: 0x145a78, form: 'flat', emis: 92, transl: 0.6, role: 'opening' });
S({ id: 'tankGravel', plane: 'play', box: Pl.b(878, 196, 64, 10), tone: 0x7a6a50, form: 'relief', pattern: 'clumps' });
S({ id: 'tankLight', plane: 'play', box: Pl.b(878, 86, 64, 4), tone: 0xbff4ff, form: 'flat', role: 'light', emis: 110 });
S({ id: 'signBack', plane: 'play', box: Pl.b(868, 44, 84, 30), tone: hullD, form: 'relief' });
S({ id: 'signGlyph', plane: 'play', box: Pl.b(874, 50, 72, 18), tone: 0xff3fa8, form: 'flat', role: 'light', emis: 115 });
for (const x of [20, 396, 1000, 1200]) S({ id: 'vent' + x, plane: 'play', box: Pl.b(x, 236, 26, 26), tone: 0x232b3a, form: 'relief', pattern: 'weave', group: 'vents' });
S({ id: 'cableTray', plane: 'play', box: Pl.b(0, 28, 1280, 6), tone: 0x3d495e, form: { kind: 'round', of: 'cylinderX' } });
S({ id: 'floor', plane: 'play', box: Pl.b(0, 262, 1280, 98), tone: deck, form: { kind: 'plane', pitch: 55, horizon: 0.55 }, pattern: { kind: 'tiles', cell: 0.09 }, reflect: 0.55, gloss: 0.7, cast: 'none' });
for (const x of [700, 330]) S({ id: 'grate' + x, plane: 'play', box: Pl.b(x, x === 700 ? 288 : 304, 44, 8), tone: 0x1a2030, form: 'relief', pattern: 'weave', group: 'vents' });
S({ id: 'guideCyan', plane: 'play', box: Pl.b(0, 318, 1280, 3), tone: 0x44e8ff, form: 'flat', role: 'light', emis: 100 });
S({ id: 'guideAmber', plane: 'play', box: Pl.b(0, 270, 1280, 2), tone: 0xffb040, form: 'flat', role: 'light', emis: 90 });
// ---- fore (three tones, relief, broken edges) ----
const F = mk('fore');
S({ id: 'foreRail', plane: 'fore', box: F.b(0, 330, 1408, 30), tone: 0x2a3446, form: { kind: 'round', of: 'cylinderX' }, cast: 'none', edge: { kind: 'chip', amp: 0.006, cell: 0.05 } });
S({ id: 'foreRailTop', plane: 'fore', box: F.b(0, 330, 1408, 5), tone: 0x5a6a88, form: 'relief', cast: 'none', edge: { kind: 'chip', amp: 0.004, cell: 0.03 } });
for (let i = 0; i < 6; i++) {
  S({ id: 'post' + i, plane: 'fore', box: F.b(90 + i * 240, 280, 14, 80), tone: 0x232c40, form: { kind: 'round', of: 'cylinder' }, group: 'posts', cast: 'none', edge: { kind: 'chip', amp: 0.004, cell: 0.04 } });
  S({ id: 'postCap' + i, plane: 'fore', box: F.b(86 + i * 240 + (i % 2), 276, 22, 8), tone: 0x2a3446, form: 'relief', group: 'caps', cast: 'none' });
}
S({ id: 'foreTop', plane: 'fore', box: F.b(0, 0, 1408, 16), tone: 0x232c40, form: { kind: 'round', of: 'cylinderX' }, cast: 'none', edge: { kind: 'chip', amp: 0.006, cell: 0.05 } });
S({ id: 'foreTop2', plane: 'fore', box: F.b(0, 16, 1408, 6), tone: 0x4a5878, form: { kind: 'round', of: 'cylinderX' }, cast: 'none', edge: { kind: 'chip', amp: 0.004, cell: 0.06 } });
const lamp = (x, y, plane, color, radius) => ({ x, y, plane, color, radius });
const lamps = [
  ...[[538, 214, 0x44e8ff, 0.4], [642, 214, 0xffc070, 0.18], [804, 214, 0x6dff9a, 0.35], [910, 59, 0xff3fa8, 0.4], [910, 140, 0x58d8ff, 0.35]].map(([x, y, c, r]) => lamp(x / W, y / H, 'play', c, r)),
  lamp(rear.b(270, 100, 0, 0)[0], 100 / H, 'rear', 0xff5ab8, 0.5),
  lamp(1090 / W, 104 / H, 'play', 0xffc070, 0.5),
  lamp(planet.b(838, 126, 0, 0)[0], 126 / H, 'planet', 0xfff0d0, 0.6),
  lamp(660 / W, 330 / H, 'play', 0x44e8ff, 0.45),
];
const brief = {
  size: [640, 360], scene: [1280, 360], start: [0.5, 0.6], backdrop: true,
  planes: [
    { name: 'fore', depth: -0.3, parallax: PAR.fore, value: [5, 25] },
    { name: 'play', depth: 0, value: [12, 80] },
    { name: 'rear', depth: 0.25, parallax: PAR.rear, value: [12, 55] },
    { name: 'truss', depth: 0.5, parallax: PAR.truss, value: [15, 60] },
    { name: 'planet', depth: 0.8, parallax: PAR.planet, value: [15, 75] },
    { name: 'sky', depth: 1, parallax: PAR.sky, value: [3, 14] },
  ],
  shapes,
  light: { key: { azimuth: 12, elevation: 30, color: 0xe6f0ff, intensity: 1.6 }, fill: { near: 0.28, far: 0.12 }, haze: { color: 0x4a6a9a, from: 0.15, to: 0.7 }, lamps, mirrors: [{ axis: 'y', line: 262 / H, plane: 'play' }] },
  regions: [],
};
const plan = planFromBrief(brief, { size: [640, 360] });
fs.writeFileSync(process.argv[2], JSON.stringify(plan, null, 1));
console.log('shapes', plan.shapes.length);
