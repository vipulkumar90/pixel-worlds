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
Handed over at min 37 of 45 (81 %), CAPTURE NOW. Open: none. (Second polish pass, own 45-minute clock; round.mjs --handover: OK at round 19, not early.)

## Second polish pass (what changed)
- Wisp rectangles removed. The planet's motion is now soft painted cloud bands: shapeBlob + formRound sprites in a 3-step ramp a step off the disc (createPainted inside the planet layer, mode over), drifting slowly, removed at night so they do not glow on the dark side. The pale baked cloud spheres were removed too.
- Night: the disc goes near black, the atmosphere keeps a dim blue limb (its tone maps to RING), and the 22 city lights now sit inside the visible window (x 490-680, y 96-188) and come on at dusk.
- Atmosphere is no longer emissive (kept: it was the cause of the rigid sky bloom failure). rigid.mjs PASS.
- lamp-ramps closed by dropping the two console glow lamps, the green screen tone nudged, floor lamp radius .36, matte desk top. Open look rows at the last round: none measured.
- Reactive kits: two floor planter tufts on the bot patrol (a round said nothing reacted).
- Trim tone darkened (it was the headroom clamp source).

## Test results
- tsc clean, lint 0 warnings, tests 5/5. rigid.mjs (cam 200, moves 8;64, --noair): PASS.
- Shell strict shots at 2x: hours 12, 19, 23 clear, 19 mist, 19 rain, 0 errors; 4x crop of the window at 19 checked.
- Real GPU, phone and audio not tested.

## Not verified / falls short
- Crew and bot leg contrast flags (40-50 % of samples) remain advisory in the round.
- The planet clouds are very low contrast by design; the planet still reads partly flat at midday.
- Palette is at 249/256: any new colour can shift snaps (a trim or key change turned the window lavender and was reverted).

## Requests to lead
- None blocking.

## Audio pass (P3)
- `sound.js`: procedural ambient sound on pixelcore audio (no files). Starts silent; `setMuted(false)` calls `audio.setMuted(false)` + `audio.unlock()` inside the gesture; `setMuted(true)` stops loops (0.12 s fade) and mutes master (20 ms time constant). `destroy()` disposes (closes the AudioContext).
- Beds: life-support hum, ventilation air (slow gain drift, master low-pass drifting 0.85-2.4 kHz), fish-tank burble + bubble plops (positional), sequenced pad + sparse bell blips (day: A-major warm; eclipse: lower, colder, slower), console beeps, holo chirp on console tap, bot servo loop while rolling, weld crackle while welding, steam hiss per active vent jet, mist hiss, sprinkler loop + drips in rain, shutter motor loop + thunk, bot tap beep.
- Levels (`__px.audio.render`, 10 s): hour 12 peak -6.0 / rms -18.4 dBFS; hour 23 -7.8 / -20.0; rain -7.4 / -19.4; mist -7.4 / -19.4; stress (all events at once) peak -4.2 / rms -16.8.
- Not verified: listening by ear, real device output, weld crackle in a render (bot not welding in the test window), phone.
