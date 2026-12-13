# Plan: pixel-worlds, an app of living full-screen pixel-art worlds

## Context
Cosmic wants an app of many highly detailed, "alive" pixel-art worlds (foliage sway, NPCs, weather, day-night, lamps,
haze), full-screen, on PC and phone. Fantasy / sci-fi / historical. Reference image = the clocktower frame, which is
literally pixelcore's own gallery piece (`~/.claude/skills/pixelcore/assets/gallery/made-with-engine/clocktower-interior-dusk.png`).
Top priority: detail. Must be resumable after context loss, so everything is logged to MD files.

Decisions (user, 2026-12-13): diorama first, walkable hero later; pixelcore engine + thin Vite/React/TS shell;
v1 = 3 worlds (clocktower = historical/steampunk, glasshouse = fantasy village, sci-fi station), built in parallel.

## Research result
- **pixelcore** (github.com/xikhar/pixelcore, MIT, installed globally 2026-12-13): zero-dep WebGL2 engine, deferred
  computed 2D light (shadows, occlusion, reflection, haze, bloom), planes/parallax, `createLife` (wind, foliage
  kits, weather, hangers, strands, lamps), game page w/ camera + virtual input, figure/character kit (NPCs),
  `setAutoQuality`, `build-single`, headless shot/record/round QA scripts. Procedural: no sprite sheets. Best fit; no
  engine-bound alternative (Sprite Lamp, Aseprite Relight, Godot/Unity 2D lights) beats it for a web app.
- Gaps to verify in a spike: embedding engine in a Vite shell, a runtime time-of-day, phone perf, Chrome/ffmpeg
  for QA (selftest: Chrome at `C:\Program Files\Google\Chrome\Application\chrome.exe` exists, set `CHROME=`; ffmpeg missing, optional).
- ChatGPT/Codex (`codex exec`, `dual-plan` skill): use for mockup/concept images per world (reference only, never
  textures: pixelcore law 2) and for bulk research/sweeps. Not for final art.

## Architecture
Repo `D:\Project\Claude\pixel-worlds` → `github.com/vipulkumar90/pixel-worlds` (own repo; `gh repo create`).
- `src/shell/`: Vite+React+TS strict. World picker, full-screen host canvas, HUD (time-of-day slider, weather
  chips, mute, quality, fullscreen), EN/JA later, PWA manifest + service worker, per-project storage keys `pw-*`.
- `src/engine/`: copy of `pixelcore/assets/engine/` (project holds its own copy; note version 0.2.0 in docs).
- `src/worlds/<id>/`: `plan.json`, `scene.js` (kits, lamps, life), `DECISIONS.md` (the pixelcore frame spec),
  `npc.js`, `world.json` meta (title, theme, palette swatch, default time, weather set). One folder = one instance's scope.
- World contract (defined in Phase 0): `mount(canvas, {time, weather, quality, input}) → {setTime, setWeather, setQuality, pause, destroy}`.
- Time-of-day: one `sky/key light/ramp-LUT` driver (key colour+elevation, ambient, lamp intensity ramp by hour,
  windows lit at dusk) shared by all worlds via `src/shared/daynight.ts`; per-world overrides in `world.json`.
- Weather: shared driver over pixelcore weather kits (rain, snow, fog, dust motes, embers, wind gusts).
- Interaction v1 (diorama): drag/swipe pans scene when larger than view, tap hotspots (lamp, gear, door, NPC) →
  reaction (light flicker, gear spin up, NPC wave) via `life` disturbers. v2 (later phase): hero via `createPlatformer`/`createHero`.
- Rendering: whole-number scale to full screen (pixelcore law 1), `setAutoQuality(true)`, DPR-aware, pause on hidden tab,
  respect `prefers-reduced-motion` (slower wind, no flashes), keyboard-accessible controls.

## Detail bar (what "highest detail" means, enforced per world)
Per world spec in `DECISIONS.md` following pixelcore's frame spec; minimum 4-6 planes, every mass has shape+form+material,
light computed (`--view light` shows structure alone), every plane has a mover, every NPC reads at 1x with a `boxes()` row,
no repeated stamps (recipes + `stampSet`), 3+ distinct emitters each landing on something, haze per plane, palette ≤256.
Frame size ~480x270 min (clocktower ref is 640x360); larger worlds scroll. Each world must pass `round.mjs` to
`CAPTURE NOW` then `--handover` OK with its budget (use 90+ min per world), `shot.mjs --strict` 0 errors, `rigid.mjs` clean.

## Phases
- **P0 Spike & scaffold (me, solo)**: new Vite project; `new-project.mjs --kind loop` and `--kind game` smoke test; run `selftest` with `CHROME=`;
  mount clocktower-like page inside the shell; prove time-of-day change at runtime, resize/full-screen scaling, phone perf on LAN (`http://<lan-ip>:port`).
  Write world contract + `daynight.ts`. Deploy hello-world to Cloudflare Pages. **Exit: one world switchable day/night on PC + phone.**
- **P1 Worlds in parallel (3 instances, git worktrees `worlds/<id>` branches, each owns only `src/worlds/<id>/`)**:
  1. `clocktower` (historical/steampunk interior: gears, bell, ladder, lamps, dust shafts, bats/pigeon, clockmaker NPC).
  2. `glasshouse-village` (fantasy: glasshouse + village edge, foliage, fireflies, fountain, gardener/cat NPCs, rain/snow/mist).
  3. `orbital-station` (sci-fi: observation deck, holo panels, neon reflections, window to planet, maintenance bot/crew NPC).
  Each instance: concept via Codex imagegen (reference only) → decompose (`refkit plan`) → spec → blockout → test strip → rounds → NPC/weather/day-night hooks → handover. Writes its own `world.json`, log entries, `test-report.md` section. I merge, resolve conflicts, never let two instances edit shell files.
- **P2 Shell polish**: picker with live thumbnails, settings, saves (last world/time/weather), PWA/offline, EN/JA, a11y, loading/boot screen.
- **P3 Interaction**: hotspots + reactions per world; ambient audio per world (pixelcore `audio`, `sound.md`), mute default on mobile until tap.
- **P4 Hero mode** (optional per world): `createPlatformer` + `createVirtualInput` joystick/jump.
- **P5 QA & release**: `code-auditor` agent, 375/768/1440 screenshots, real-phone test, perf budget, README (pitch, GIF, live link, run, tech), add to `ROADMAP.md` Progress table, remind Cosmic to update portfolio repo.
- **P6 More worlds**: new ones follow the same recipe (add world folder + `world.json`; picker auto-lists).

## Parallel instance protocol
Skill `dual-plan`: Opus plans/decides/reviews; Codex CLI workers for sweeps/mockups; world builders = subagents or worktree sessions each given: skill name `pixelcore`,
its world folder, this plan, the detail bar, and "log to `changes.md` + your DECISIONS.md; do not touch other folders". Minor choices decided by multi-instance vote per memory `delegate-minor-decisions`.

## Resume-from-nothing docs (in repo root)
- `plan.md` (git-ignored): checklist of every phase/task; tick as done. READ FIRST.
- `changes.md` (git-ignored): dated entries at top: what/which files/why.
- `test-report.md` (git-ignored): per-world QA table (round verdict, strict errors, rigid, perf fps on PC/phone, screenshots 375/768/1440).
- `docs/HANDOFF.md` (committed): how to resume: skill location, install of pixelcore, env vars (`CHROME`, `PX_PORT`), commands, current state, open questions.
- `docs/ARCHITECTURE.md` (committed): contract, folders, day-night/weather drivers.
- `docs/WORLDS.md` (committed): bible per world (theme, palette, NPCs, hotspots, status).
- Also update memory `pixel-worlds-status` + MEMORY.md index after each phase.

## Critical files / reuse
- Skill: `C:\Users\vipul\.claude\skills\pixelcore\` (`SKILL.md`, `scripts/new-project.mjs`, `round.mjs`, `shot.mjs`, `record.mjs`, `rigid.mjs`, `build-single.mjs`, `assets/pages/{loop,game}.js`, `assets/engine/`).
- Skills also to use: `design-taste` + `frontend-design` (shell UI), `claude-in-chrome`/`run` (screenshots), `code-auditor` agent, `dual-plan`.
- Project rules: `D:\Project\Claude\CLAUDE.md` (commit+push after each major change, vitest, ESLint/Prettier, storage key prefix `pw-`).

## Verification
Per world: `node $S/scripts/shot.mjs index.html --strict` (0 errors), `round.mjs` → `CAPTURE NOW` → `--handover` OK, `rigid.mjs`, `record.mjs --check` (no seam), detail screenshots at 4x.
Shell: `npm run build`, typecheck, lint, vitest (time/weather driver, world contract); Chrome screenshots 375/768/1440; real phone over LAN (fps ≥ 30 at auto-quality, touch pan, rotate, no scroll bounce); Lighthouse PWA; deploy to Cloudflare Pages and open live link.

## Risks / open items
- Engine is JS, not TS: ship as untyped module with `// @ts-check` boundary types in `src/shared/engine.d.ts`.
- Phone GPU perf with 12 lights + bloom: rely on `setAutoQuality`, cap frame size, test early (P0).
- pixelcore is v0.2.0 / unreviewed third-party: pin the copied engine, don't auto-update.
- ffmpeg not installed (GIF/MP4 for README): install or use PNG frames.
- No runtime day-night in pixelcore proven yet: P0 spike decides (fallback: rebuild light uniforms per hour).
