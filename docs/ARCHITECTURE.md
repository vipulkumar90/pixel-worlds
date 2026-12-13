# Architecture
- `src/shell/` Vite+React+TS: world picker, full-screen canvas host, HUD (time, weather, mute, quality, fullscreen), PWA.
- `src/engine/` pixelcore engine copy. `src/shared/` daynight + weather drivers, engine type shim.
- `src/worlds/<id>/` plan.json, scene.js, npc.js, DECISIONS.md (pixelcore frame spec), world.json.
- World contract: `mount(canvas, {time, weather, quality, input}) -> {setTime, setWeather, setQuality, pause, destroy}`.
- Time of day: two+ LightEnvs blended with `blendEnv` (light.md §17); keep frozen-background light shape equal across envs or it re-freezes every frame. Painted sky layers need `createToneClock`.
- Weather: pixelcore weather kits in `createLife`; wind shared via `createWind`.
- Perf: `setAutoQuality(true)`, 12 point-light cap, 8 env.areas, bake per scene (`bakeSceneAsync` for big ones).

- Audio (P3): optional `setMuted(muted)` on the WorldHandle. Worlds start silent (autoplay policy); the shell holds `pw-settings.muted` (default muted) and calls `setMuted(false)` after the user turns sound on (a click = gesture). Worlds build ambient audio with pixelcore `audio` (sound.md) and must `resume()` the AudioContext inside `setMuted(false)`.
- Reduced motion: if `prefers-reduced-motion: reduce`, the shell starts every world paused after the first frame and shows a note; the user presses play.
- Bundle: Vite `codeSplitting` group `engine` (one lazy ~270 kB gzip chunk).
