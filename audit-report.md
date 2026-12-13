# Audit report: pixel-worlds (shell, shared, world mount() entry points)

Date 2026-12-13, branch main. Scope as requested; src/engine only checked for a licence (THIRD_PARTY_LICENSES.txt exists, MIT, pixelcore v0.2.0; there is no LICENSE file inside src/engine itself).

## Checks run
| Check | Result |
|---|---|
| `npx tsc -b` | pass, no output |
| `npm run lint` | pass, 0 problems |
| `npm test` | 22 passed, 5 files |
| `npx vite build` | pass. index 229 kB (gzip 73), shared engine chunk `daynight-*.js` 723 kB (gzip 271), worlds 55/95/123 kB (gzip 13/17/31), CSS 3.2 kB. Warns: chunk >500 kB; INEFFECTIVE_DYNAMIC_IMPORT for engine renderer.js |

No source files edited. test-report.md not touched.

## Findings (ranked)

### High / Medium-high

1. **WebGL context and renderer never disposed on world switch** (all `world.js` `destroy()`: clocktower:473, glasshouse-village ~383, orbital-station ~478, demo)
   - `destroy()` only calls `app.stop()` (stops the loop). `app.renderer.dispose()` (engine renderer.js:2415, frees GL objects and disconnects its ResizeObserver) is never called, and nothing calls `WEBGL_lose_context`. Canvas is removed from the DOM but the context, its textures (baked layers, G-buffers) and the observer stay alive until GC.
   - Fails when: a user flips between worlds repeatedly (picker). Browsers cap live contexts (about 16 desktop, fewer on iOS); older contexts get force-lost with console warnings, and mobile GPU memory climbs per switch. Cannot confirm the exact count without a real GPU.
   - Fix: in each `destroy()` call `app.stop(); app.renderer.dispose?.(); canvas.getContext?.('webgl2')?.getExtension('WEBGL_lose_context')?.loseContext()` (or have WorldHost do the lose-context step on the canvas). Better to do it once in the shell.
   - Status: Verified by reading (no dispose call exists in worlds or WorldHost). Runtime effect Unverified.

2. **Saved/URL quality and in-flight HUD changes are not applied to a newly mounted world** (`src/App.tsx:31-37`, `src/shell/WorldHost.tsx:27`, worlds' `mount`)
   - `mount` only does `setAutoQuality(opts.quality !== 'high')`; it never applies a manual `med`/`low`. The App effect that calls `setQuality` runs only when `[id,hour,weather,quality,lang]` change, and at that moment `handle.current` is the old, destroyed handle. So a persisted `low` setting is not applied after load or after a world switch until the user toggles it again. The select still shows `low`.
   - Same race for time/weather: `optsRef.current` is read before `mount`, but mount awaits `createApp` (bake can take seconds). Slider/weather changes during that window go to the dead handle and are lost; the world shows the stale hour/weather while the HUD shows the new ones.
   - Fix: in `onReady`, push current opts to the new handle (`h.setTime/setWeather/setQuality` from `optsRef`), and make `mount` honour manual quality. Also null `handle.current` in WorldHost cleanup.
   - Verified by reading.

### Medium

3. **Clocktower keyboard handler is on `window` and ignores focus** (`clocktower/world.js:461-462`)
   - Arrow keys pan the camera even when focus is in the HUD time slider (slider moves and the camera pans) or when the picker is open. Glasshouse correctly binds to the canvas (`world.js:358`). Also the `window` listener is the only thing removed in destroy; fine, but it is a leak if destroy is skipped.
   - Fix: bind to canvas like glasshouse (canvas has tabIndex 0), or skip when `e.target` is an input/select/button.
   - Verified by reading.

4. **`?weather=` precedence differs per world and overrides the HUD on every mount** (`clocktower/world.js:454`, `glasshouse-village/world.js:326`, App.tsx:21)
   - App already seeds weather from the URL. Clocktower then re-reads the URL on every mount and prefers it over `opts.weather`: open `?weather=snow`, choose rain, switch to another world and back, and clocktower is snow again while the HUD says rain. Glasshouse prefers opts unless clear. Orbital ignores the URL (relies on App). The URL value is also cast `as Weather` with no validation (App.tsx:21), and a weather the world does not list (e.g. `?weather=snow` on a world without snow) is stored in localStorage and carried across worlds; the chip row has no matching radio checked.
   - Fix: worlds must trust `opts` only; App validates the URL/localStorage value against `['clear', ...world.weather]` and falls back to clear.
   - Verified by reading.

5. **Service worker can cache the SPA fallback as a JS/CSS asset forever** (`public/sw.js:22`, `wrangler.jsonc` `not_found_handling: single-page-application`)
   - Non-navigation requests are cache-first and stored when `res.ok`. After a deploy, an open old tab requesting a removed hashed chunk (`/assets/world-OLD.js`) gets `index.html` with status 200 from the SPA fallback. The SW stores it under that URL; every later request returns HTML and the dynamic import fails ("Could not start this world") until `VERSION` is bumped.
   - Fix: only cache when `res.headers.get('content-type')` is not text/html for `/assets/`, or restrict caching to a precache list.
   - Also in the same file: `VERSION` is never bumped automatically so unhashed cache-first files (`/thumbs/*.png`, `/icons/*`, `manifest.webmanifest`) stay stale after you change them; navigations are cached per full URL including query (`?weather=`, `?cam=`), which grows the cache without bound; `cache.put` is not wrapped in `e.waitUntil` (may be killed mid-write), and a 206 response (`res.ok` true) makes `put` reject unhandled; offline use only works for worlds already visited (no precache of the other world chunks), otherwise the picker lists worlds that fail to load offline.
   - Verified by reading; the poisoning scenario is Unverified in a real deploy.

6. **`prefers-reduced-motion` is not honoured by the worlds** (`src/index.css:17`, all `world.js`)
   - Only the HUD blur is disabled. No `matchMedia('(prefers-reduced-motion)')` anywhere in worlds or shell (grep). Weather particles, camera drift, flickering lights and bobbing run unchanged. The shell has no reduced-motion option for pausing by default.
   - Fix: read the media query in WorldHost, start paused (or lower weather density) and pass `opts.reducedMotion`.
   - Verified (absence).

7. **Unguarded `localStorage` writes and loosely validated reads** (`src/App.tsx:10-12, 32`)
   - `setItem` in an effect throws in private/blocked storage or on quota, which unmounts the whole React tree (blank page). `load()` accepts any JSON: stored `null` makes `saved.world` throw during render; unknown `quality`/`lang`/`weather` strings flow straight into state (blank select, `dict[lang]` undefined at i18n.ts:60 causes a TypeError on `t()`). `?hour=abc` gives `NaN` (App.tsx:20), which feeds `blendEnv`; the slider shows NaN and the NaN is then saved as `null`.
   - Fix: wrap setItem in try/catch; validate each field (`Number.isFinite`, allow-lists, clamp hour to 0..24).
   - Verified by reading.

### Low

8. **Picker dialog has no focus trap or focus restore** (`src/shell/WorldPicker.tsx:7-34`): `aria-modal` is set but Tab reaches the HUD and canvas behind it; on close focus is lost to body; initial focus is the first card not the current one. Shell shortcuts `h`/`f` still fire behind the dialog (App.tsx:57-58). Fix: `inert` on the rest of the app while open, restore focus to the opening button.
9. **Global shortcuts ignore modifiers and the focused element** (`App.tsx:55-58`): Ctrl+F (browser find) toggles fullscreen; `h`/`f` fire from buttons. Check `e.ctrlKey||e.metaKey||e.altKey`.
10. **Canvas focus ring removed** (`index.css:3`, `outline: none` on the focusable canvas, tabIndex 0 in WorldHost:22). WCAG 2.4.7. Also the canvas gives no instructions that arrow keys pan.
11. **Touch targets below 44 px** (`index.css:9,13,15`): HUD buttons/select min-height 36 px, hud toggle 40 px, range thumb default. HUD radiogroup uses `role="radio"` on buttons without arrow-key roving, so keyboard users Tab through each chip (works, but not the radio pattern).
12. **Hard-coded English outside `src/i18n.ts`**: `WorldHost.tsx:23` (canvas aria-label `... world`), `WorldHost.tsx:43` ("Could not start this world"), `App.tsx:73` ("No worlds found"); `theme` strings from world.json are English only (WorldPicker.tsx:27); JA world titles are in a hard-coded table (i18n.ts:62-66), so adding a world needs a shell edit.
13. **Per-frame allocations in render paths**: clocktower `render` creates literal arrays every frame (beam bands `world.js:415`, stars `:433`), `hand()` builds poly/point arrays per call (`:355-358`), and `drawBirds`/`drawCat` build poly point arrays per entity (`:300-326`). Small but constant GC pressure on phones; hoist constants and reuse scratch arrays. I did not profile glasshouse/orbital render paths (Unverified).
14. **Stale handle used by shell** (`App.tsx:46-50`, `WorldHost.tsx:29-31`): `handle.current` is not cleared when the world switches, so pause/time calls during loading hit a destroyed handle. `onReady` resets `paused` to false even if the tab is hidden at that moment, so a world mounted in a background tab keeps running until the next visibility event.
15. **Module-level mutable state in worlds** (clocktower `state`, `CAM`, `env`, `M`, `SKYCLOCK`; same pattern in glasshouse): a second mount reuses leftovers from the first. React StrictMode in dev mounts twice and the two `createApp` calls overlap (the aborted one is destroyed after the second may already have replaced `window.__px`). The app-level `__px` global is also overwritten by whichever `createApp` finishes last, so `pause()` (which goes through `px?.pause?.()`) can target a stale app after rapid world switching; the handle's own `paused` flag then disagrees. Fix: keep `app` in closure and call the app/loop pause directly.
16. **`?cam=` parse**: clocktower treats `?cam=` as a single number (`world.js:463`); the engine also understands `cam=x,y` and named cams, so `?cam=100,20` becomes NaN then 0 in clocktower. Other worlds ignore it. Low impact (debug param).
17. **Manifest** (`public/manifest.webmanifest`): no `id`, no `lang`, no screenshots; `orientation: landscape` locks installed portrait phones while the shell shows a portrait "rotate" hint, so the hint can never apply to installed use. `start_url`/`scope` and icon paths are root-absolute (fine for Cloudflare, breaks on a subpath such as GitHub Pages).
18. **Security/hardening**: no CSP or security headers (no `_headers`); no third-party requests, no `dangerouslySetInnerHTML`, SW only handles same-origin GET (good). localStorage key is prefixed `pw-` (good).
19. **Bundle**: the shared engine chunk `daynight-*.js` is 723 kB (271 kB gzip) and loads for the first world regardless; renderer.js is both statically and dynamically imported so the dynamic import does nothing. First paint of the first world is index 73 + engine 271 + world 13-31 kB gzip. Acceptable on Wi-Fi, heavy on mobile data; consider code-splitting optional passes in the engine copy.

## Contract conformance (src/shared/types.ts)
All four worlds return `size`, `setTime`, `setWeather`, `setQuality`, `pause`, `isPaused`, `destroy`, and `mount` is async. tsc does not check them because world.js is untyped JS. Gaps: `destroy` is not idempotent-safe against a mount that is still awaiting (WorldHost handles that by destroying after resolve, good), but no world disposes GL (finding 1); demo `setWeather` is a no-op (dev only, hidden in production by registry.ts:18).

## Tests: gaps
Existing tests cover daynight and i18n only. No tests for: App state initialisation from URL/localStorage (NaN hour, invalid weather, `null` storage), WorldHost destroy-before-ready, registry filtering of demo, sw.js fetch strategy (HTML-as-asset case), mount contract per world (needs WebGL, could be a stubbed canvas).

## Could not verify
- Real GPU behaviour: context loss/leak count after repeated world switches, GPU memory, frame time and allocation GC pauses.
- Real phone: touch target feel, pointer capture and drag in glasshouse, portrait/landscape behaviour of the installed PWA, iOS context limits.
- Service worker in a deployed Cloudflare environment (stale chunk/SPA fallback poisoning, update flow).
- Screen reader behaviour and actual contrast ratios (only reviewed CSS values, they look adequate).
- Glasshouse and orbital render-path allocations (only clocktower reviewed in detail).
