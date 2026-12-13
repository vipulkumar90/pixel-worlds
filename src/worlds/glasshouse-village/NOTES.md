# Glasshouse Village: notes (log committed because changes.md/test-report.md are git-ignored)

## Progress
- plan.gen.mjs (brief generator, frame units) -> plan.json (refkit plan) -> world.js (blockout with surface primitives + painted sky + life) + npc.js (figure kit).
- Done: 6 planes, painted sky with tone clock, day/night, fireflies/pollen, rain/snow/mist, gardener/child/cat/birds/butterflies, 4 hotspots, drag pan.

## Decisions
- Sky is baked as tone-index plates (3 keys) and recoloured by createToneClock; far planes are NOT recoloured at night (they stay slightly bright, see shortfalls).
- Palette: blockout `spare: 92`; plan ramps merged to 27; 249/256 colours used.
- Hamlet windows on the far plane are emissive only (no lamps) to stay within the 12-light cap.
- Weather also reads `?weather=` from the URL (the shell passes none) for tests.

## Handover line
round: HAND OVER: OK at 81 % (min 73 of 90), round 24. Handed over at min 73 of 90 (81 %), CAPTURE NOW. Open: none.

## Test results
- shot --strict hour 12/19/23 and rain/snow/mist (final build): 0 console errors, 0 exceptions, 0 GL errors.
- harness: tap lantern (toggles pool + glass), tap fountain (spray), drag pans camera: OK.
- tsc -b, npm run lint (0 warnings in this world), npm test (5), vite build: OK.

## Requests to lead
- App.tsx does not pass `weather` from the URL / HUD default to opts on first mount in `?weather=`; world reads the URL itself. Consider a `?weather=` param in the shell.
- Optional: shell could offer the shared day-night driver a hook for painted far planes (tone clock) so worlds need not each build one.

## Perf
- SwiftShader software GL: 218 ms/frame avg (4.6 fps), only a smoke number; real-GPU cost unmeasured. Auto quality is on.

## Shortfalls
- Far/mid planes are barely visible (plane-shares); far planes do not recolour at night (hills glow warm at night).
- Greenhouse is a single big mass with dark interior; no true inside depth. Rain drops are sparse; puddle mirrors weakly visible.
- Child and cat are low-contrast at 1x in some states; 16 pollen/firefly specks count as lone px.

- Final: figures judged by round.mjs; palette 244/256; perf measured only on SwiftShader (about 4-5 fps, real GPU unmeasured). Not re-verified after last edits: petal puff size, cat tap run, rigid.mjs scroll check, 4x crops of final build. Weather: world still falls back to the URL; prefer opts.weather/setWeather (already done).

## Polish pass (lead review)
- Handover: HAND OVER: OK at 114 % (min 102 of 90), round 26, over budget; open per round: hill/far/mid still low form share (flat plane), hill share 7.8 %.
- Sky stripes were the hill plane's ridged form, not the sky; removed. Far/mid scale pattern replaced by irregular crowns, a second hill ridge and lumps. Rain 6x, snow 6.5x density, faster/thicker snow, larger puddle mirrors; three lit globes in the greenhouse (lamp cap 11 + child lantern).
- Petal puff and cat tap verified visually with paused stepping (`__px.step`): the page runs at under 3 fps on SwiftShader, so real-time waits in the harness show nothing moving.
- Not verified: real-GPU frame time (more shapes now, probably heavier), real phone, rigid.mjs.
