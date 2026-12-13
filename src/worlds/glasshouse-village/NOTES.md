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
round: HAND OVER EARLY at 23 % (min 21 of 90), recorded in the scratch project's shots/LOG.md (11 look items open: plane-shares, figure contrast at 1x for child/cat, lone px, flat faces on gh-base/path/lawn, lamp emissive on beams).

## Test results
- shot --strict hour 12/18/20/23 and rain/snow/mist: 0 console errors, 0 exceptions, 0 GL errors.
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
