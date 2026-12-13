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
- Sky stays unlit/constant (space is black in eclipse and shift alike); the day-night contrast is carried by the key, ambient, fog and lamp levels. The PLANET's night side does use `createToneClock` (2 keys, front sweeping left to right, driven by the shift) and its 22 city lights come on one by one at dusk via `createEmitterSwitch`. Planet dims only via env; its night side and city lights are painted shapes in its own plane (far plane: lit by rigid light).
- Palette budget: plan tones snapped to 20 ramps (tone merge < 40 RGB distance in plan.gen.mjs) so figure ramps fit (245/256).
- One life, one wind: rain is added to / removed from the main life on setWeather (no second life, no explicit wind.update). Hotspots call life.impact; bot and crew are life.actor bodies.
- Shutter/holo/signage/mist use batch rects at explicit Z (shutter .36, holo/signs ACTOR-.01); steam jets at Z.ACTOR+.01 (behind actors, in front of the deck).
- `?shutter=1` closes the shutter at load (test hook, harmless).

## Handover line
Polish pass: handed over at min 39 of 45 (86 %) on a fresh 45-minute clock for this pass (the original 90-minute clock had run out), CAPTURE NOW, round.mjs --handover: OK. Open: 7 look rows, the main ones lamp-ramps (palette-snap rings round the green console screen and a bay LED strip) and lone-px at the 1.0 % limit.

## Polish pass (what changed)
- Rigid: the sky "changed" 9 % was bloom from the emissive atmosphere ellipse; atmo is now a plain mass (no emissive) and rigid.mjs PASSES (worst changed 1.7 %). Sun disc emissive 120 (in range).
- Night: the planet sun lamp fades with the shift, the tone clock darkens the disc to three palette darks, fog thins at night: the disc is near black. City lights are not visible in the 23:00 shot (not verified why).
- Far-plane motion: the round's STILL MASS warning is gone (truss 11.8 % px, planet cells 19 %, rear cells 16 %). Movers: a slow search light on the rear and truss planes, hand-drawn cloud wisps on the planet and station traffic with nav lights and a blinking dish beacon on the truss (batch rects at z .6 / .58 with the planes' parallax; engine kits on a plane did not draw here).
- Figures: bot wheel and drone shell now orange (HAZ ramp), drone hit box fixed; crew, bot, drone pass the figure check in the last rounds, but it was sample dependent before.
- Lamps: the green console lamp and the rear pink lamp were removed (they rang at the palette snap); the other console lamps are soft and weak.
- Floor reflection: the plan mirror plus the live createReflection (neon lights) remain; no separate bakeReflection of the rear planes was added.

## Test results
- tsc clean, lint 0 warnings, npm test 5/5.
- Shell strict shots (?world=orbital-station&hour=H&weather=W): 12, 19, 23 clear, 19 mist, 19 rain: 0 errors. Pointer drag pan verified earlier.
- rigid.mjs (cam 200, moves 8;64, --noair): PASS.
- Real GPU, phone and audio not tested.

## Not verified / falls short
- lamp-ramps and lone-px rows still open; headroom row flipped between runs.
- Planet wisps read as flat streaks at 1x; night city lights not visible.
- The night bot still reads green under the cyan lamp.

## Requests to lead
- None blocking.
