# Orbital Station: notes (progress, decisions, handover, tests, requests)

## What it is
Observation promenade on a ring station. Scene 1280x360 on a 640x360 frame, pan by drag/swipe or arrow keys. Plan-driven bake (plan.json from plan.gen.mjs, painted through the surface primitives: forms + patterns) plus live kits and figures from the engine's figure kit.

## Implemented (all of it verified by shot unless listed under "Not verified")
- Day/night = station shifts: `hourToNight` + `nightEnv` + `blendEnv`; lamps ramp with `lampLevel`; console lamps blink in held steps, brighter when the console is poked. Planet-side (hour 7-17) cold bright key; eclipse (night) neon and screen glow dominate.
- Weathers declared: `mist` = coolant venting (8 deck steam jets + fog density x2.6 on all plane layers), `rain` = sprinkler / condensation (createWeather rain, density 2.2, lit, splash on a deck collider). Both change the scene visibly (shots c_mist / c_rain).
- NPCs: crew member at a console (biped, breath/look/blink, hands tapping a holo panel), maintenance bot (patrols between two floor grates, stops 2.5 s at each and welds: sparks), small drone (lissajous patrol in front of the window with its own lamp), fish-tank ray (bioluminescent, drawn from rects on a path).
- Hotspots (tap, not drag): console -> holo panel grows to a full readout + console lamp flares; bot -> beeps, flashes, turns round; vent (4 positions) -> steam burst jet for 1.5 s; viewport -> blast shutter lowers/raises in 8 held steps; tank -> light flash.
- Life: one wind drives cables (rope/chain strands), banner net, bay vines + sprouts; rear-plane fan rotor; planet cloud drift; truss-plane tug with prop; 4 timed vent jets; stars baked into the sky.
- Planes: fore, play, rear, truss, planet, sky (6) with parallax 1.2/1/.8/.6/.35/.1. rigid.mjs PASS.
- 3+ real emitters: console screens x3, neon sign, tank, bay grow lights, corridor, sun disc, deck strip, drone and bot lamps.
- Signage: invented 3x5 glyph cells (seeded hash), no real script or brands; console readouts are bar graph / glyph text / radar sweep.

## Decisions
- Sky stays unlit/constant (space is black in eclipse and shift alike); the day-night contrast is carried by the key, ambient, fog and lamp levels. Therefore `createToneClock` is NOT used (nothing in the sky recolours). Planet dims only via env; its night side and city lights are painted shapes in its own plane (far plane: lit by rigid light).
- Palette budget: plan tones snapped to 20 ramps (tone merge < 40 RGB distance in plan.gen.mjs) so figure ramps fit (245/256).
- Shutter/holo/signage/mist use batch rects at explicit Z (shutter .36, holo/signs ACTOR-.01); steam jets at Z.ACTOR+.01 (behind actors, in front of the deck).
- `?shutter=1` closes the shutter at load (test hook, harmless).

## Handover line
(see the end of this file, filled when round.mjs --handover ran)

## Test results
- `npx tsc -b` clean, `npm run lint` clean (0 warnings), `npm test` 5/5, `npx vite build` OK.
- shell shots (dist served on :5303, --gpu swiftshader --strict --wait 3000): hour 12, 19, 23: 0 console errors / 0 exceptions / 0 failed requests / 0 GL errors.
- harness (vite dev) shots: mist, rain, cam 0 / 640 (bay, corridor), shutter, holo tap: strict OK.
- rigid.mjs (cam 200, moves 8;64, --noair): PASS (worst light 0 %).
- Inputs via scripted timeline: click on the viewport -> shutter lowers (hour 19); hold right -> camera pans to the corridor.
- perf: software GL only; engine reports submit total 0.5 ms (CPU side) per frame; real GPU frame time not measured.

## Not verified / falls short
- Pointer drag pan (only keyboard pan and click taps were driven; drag code path = same pointer state).
- Real phone, audio (none implemented), shell HUD weather buttons (weather was driven through the handle in the harness; shell passes opts.weather at mount which the world honours).
- Floor reflection of neon / holo is weak (plan mirror + gloss only; no bakeReflection pass); floor reads mostly as glossy tiles with lamp pools.
- Round warnings left open: planet light range flat (far planes are rigid-lit; terminator is painted), near plane (fore) is one tone, truss plane 6 % of frame, lamp bodies of atmo/tank water below emissive 90, crew silhouette check on dark floor, drone below size floor (4 % of H).
- Budgeted 90 min of look rounds NOT spent: handed over early (see handover line).
- Corridor lights on the rear plane are hidden behind the header wall.

## Requests to lead
- None blocking. Optional: shell could expose a `?weather=` URL param like `?hour=` for QA scripts (weather currently comes from localStorage).
