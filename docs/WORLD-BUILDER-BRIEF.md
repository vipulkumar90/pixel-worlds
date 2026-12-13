# World builder brief (give this to every instance building a world)

You build ONE world for the app `pixel-worlds` using the **pixelcore** skill (`~/.claude/skills/pixelcore/SKILL.md`; load it with the Skill tool, read it fully). Detail is the top priority: the bar is the pixelcore gallery piece `made-with-engine/clocktower-interior-dusk.png` (640x360, 6+ planes, lit by many real lamps, backlit disc, haze, dust, moving machinery, a keeper figure) or better.

## Ownership (parallel instances: do not collide)
- You own ONLY `src/worlds/<id>/` and your row in `docs/WORLDS.md` and your section in `test-report.md` / `changes.md` (git-ignored, repo root; create your section, do not rewrite others).
- Never edit `src/shell/`, `src/shared/`, `src/engine/`, `src/App.tsx`, package files. Need a change there? Write it under "Requests to lead" in `changes.md`.
- Work in your git worktree/branch; commit often (`feat(<id>): ...`); do NOT push to main; the lead merges.

## Deliverable: `src/worlds/<id>/`
- `world.json`: `{ "id", "title", "theme", "defaultHour", "weather": ["rain"|"snow"|"mist", ...] }`
- `world.js`: `export async function mount(canvas, opts)` returning the WorldHandle of `src/shared/types.ts`. Copy the structure of `src/worlds/demo/world.js` (it shows engine import path `../../engine/pixelcore.js`, `blendEnv` DAY/NIGHT via `nightEnv`, `hourToNight`, `lampLevel`, lamps scaled by `lampLevel(night)`, `app.stop()` in destroy, `setAutoQuality`).
- `plan.json`, `DECISIONS.md` (the filled pixelcore frame spec, numbers not adjectives), `npc.js` if useful.
- Must be a scene LARGER than one screen where it helps (camera pan by drag/swipe; add pointer-drag camera in `mount`) or a rich single frame; whole-number scaling is handled by the engine.

## Required life (all of it, per world)
foliage/cloth/chains sway in ONE wind (`createWind`, `createLife`), at least 2 NPCs/creatures acting (figure kit, `characters.md`), weather support for the weathers you list in world.json (`setWeather` must really change the scene: rain/snow/mist kits per `life.md`), runtime day-night (windows light at dusk, lamps ramp, sky recolour via `createToneClock` for a painted sky), at least 6 planes with parallax, 3+ distinct real emitters, ambient motes/particles, 3+ tap hotspots that react (`life` disturbers / lamp ignite), and NO sprite sheets / pasted bitmaps / copyrighted characters (pixelcore laws 1-10).

## Workflow
1. `export CHROME="C:\Program Files\Google\Chrome\Application\chrome.exe"`; `S=~/.claude/skills/pixelcore`. Software GL only: always `--gpu swiftshader`. ALWAYS pass FULL URLs (`http://localhost:PORT/...`) to shot/harness, never bare paths.
2. Develop as a standalone pixelcore project in a scratch folder (`node $S/scripts/new-project.mjs <id> --kind game|loop --size WxH`), follow the skill's route: spec -> plan -> blockout -> test strip -> look rounds (`round.mjs`) until `CAPTURE NOW`, then `round.mjs --handover` OK. Budget >= 90 min of rounds. Optional concept image via Codex (`codex exec`) as REFERENCE only.
3. Port into `src/worlds/<id>/` (engine import `../../engine/pixelcore.js`), then verify inside the shell: `npm install` in your worktree, `npx vite build`, serve `dist` (`node $S/scripts/serve.mjs --port <yours> --detach` from dist), `shot.mjs "http://localhost:<port>/?world=<id>&hour=12" --gpu swiftshader --strict --wait 1500` and again for hour 19 and 23, and each weather. 0 console errors/exceptions/GL errors.
4. Capture 4x crops of the 3 busiest regions; judge material/light at 4x, not only numbers.
5. Quality gates before you report: `npx tsc -b`, `npm run lint`, `npm test`, `rigid.mjs` if it scrolls, `shot --strict` OK, perf note (ms/frame via `__px.stats()`), the round `--handover` line.
6. Report: what you built, the handover line, screenshot paths, what falls short, what you did not verify, and the "Requests to lead".

## Ports to use (avoid clashes): clocktower 5301, glasshouse-village 5302, orbital-station 5303.

## Lessons from worlds 1-3 (read before you start; all apply to every new world)
- Do NOT hand over early. `round.mjs --handover` without `--early` is the only acceptable finish; early handovers were rejected three times. Run rounds in the background while editing if a round takes 2+ minutes (software GL).
- Judge your own frames before reporting: view hours 12/19/23 and each weather at 2x and a 4x crop. Flat rectangles, banding, ruled edges, blocks over windows and lost lights were all shipped by agents who did not look.
- Audio is part of the deliverable now: `setMuted(muted)` on the handle, procedural only, silent start, unmute creates/resumes the AudioContext inside the call, destroy() closes it, levels about -18 dBFS RMS and peaks under -3 (`__px.audio.render`). Pattern: `src/worlds/orbital-station/sound.js`, `glasshouse-village/audio.js`, `clocktower/sound.js`. Never pass `muted: true` to createApp (it disables the engine for good).
- The shell owns `?weather=`, `?hour=`, quality, mute and reduced motion; a world reads `opts` only. `destroy()` must `app.stop()`, `app.renderer?.dispose?.()`, remove every listener, close audio. Keyboard handlers must ignore events whose target is INPUT/SELECT/BUTTON.
- Scenes wider than a frame: drag/swipe/arrow-key camera (see clocktower, glasshouse, orbital world.js); `?cam=<px>` for test shots.
- Windows: run vite with `--host 127.0.0.1` for the harness; always full `http://localhost:PORT/...` URLs; `--gpu swiftshader`; palette stays under 256 (keep headroom: ramp edits can snap colours); perf under SwiftShader is slow and not representative, but do not add per-frame allocations.
- Original art only: no copyrighted characters, brands, real logos, or real signage text.
