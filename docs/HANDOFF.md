# HANDOFF: resume this project from nothing
1. Read local `plan.md` (checklist), `changes.md` (log), `test-report.md`; they are git-ignored but live in the project root. If missing, rebuild from `docs/PLAN-ORIGINAL.md`.
2. Engine/skill: `pixelcore` (https://github.com/xikhar/pixelcore, MIT). Install: `npx skills add xikhar/pixelcore -g` or copy `skills/pixelcore/` to `~/.claude/skills/pixelcore/`. The project owns a copy of the engine in `src/engine/` (v0.2.0); do not auto-update.
3. QA env: `export CHROME="C:\Program Files\Google\Chrome\Application\chrome.exe"`; ffmpeg optional (`PX_FFMPEG`). `S=~/.claude/skills/pixelcore`; use `node $S/scripts/{round,shot,record,rigid}.mjs`; each has `--help`.
4. Run: `npm install && npm run dev`. Build: `npm run build`. Phone test: dev server on LAN.
5. Rules: commit+push after each major change (conventional commits, noreply email); storage keys prefixed `pw-`; no secrets; original art only (procedural).
6. Parallel worlds: each instance owns only `src/worlds/<id>/` (+ its rows in docs/WORLDS.md); never edit shell files.


## To do next (priority order, updated 2026-12-13)
1. [needs owner] Real-device check: live site in normal Chrome + phone (http://192.168.40.61:5210 if dev server still up); press sound button; report fps, audio tone, touch pan, rotate. Unresolved: headless hardware GL fails with `[gl] link failed for composite` (only SwiftShader tested).
2. [needs owner] Add Pixel Worlds to portfolio repo vipulkumar90/vipulkumar90 (live link + thumbnails). JA proofread (src/shared/i18n.ts, worldTitle).
3. Edo polish (branch worktree-agent-a3e1a4b99e744c006 holds unmerged partial work; resume with SendMessage a3e1a4b99e744c006 or redo): ruled hill/house lines, hard canal edge, orange horizon blobs, faces 3-4 px, cat edge, rigid.mjs (check hours 12/23), lone px 2.1%, opening view crop, add ?cam= param.
4. Glasshouse: flat hill/far planes, rigid.mjs, perf. Clocktower: STILL MASS, rigid only with --noair; hour-bell rings on slider drag. Orbital: crew/bot leg contrast, palette 249/256, bakeReflection.
5. Audit leftovers: per-frame allocs in clocktower render, __px overwritten on rapid switch, manifest landscape lock vs portrait hint, LICENSE file in src/engine, ?cam=x,y parsing, real-GPU context-count test.
6. P4 hero mode (optional, createPlatformer + virtual joystick) after real-device perf known.
7. P6 more worlds: fantasy dwarven forge-city, sci-fi rooftop night market, Roman harbour. README: add live GIF (ffmpeg missing) and Edo thumbnail to the list.
8. Lighthouse/PWA install check; reduced-motion per-world (shell-level only now).
