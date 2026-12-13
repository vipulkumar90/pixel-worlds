# HANDOFF: resume this project from nothing
1. Read local `plan.md` (checklist), `changes.md` (log), `test-report.md`; they are git-ignored but live in the project root. If missing, rebuild from `docs/PLAN-ORIGINAL.md`.
2. Engine/skill: `pixelcore` (https://github.com/xikhar/pixelcore, MIT). Install: `npx skills add xikhar/pixelcore -g` or copy `skills/pixelcore/` to `~/.claude/skills/pixelcore/`. The project owns a copy of the engine in `src/engine/` (v0.2.0); do not auto-update.
3. QA env: `export CHROME="C:\Program Files\Google\Chrome\Application\chrome.exe"`; ffmpeg optional (`PX_FFMPEG`). `S=~/.claude/skills/pixelcore`; use `node $S/scripts/{round,shot,record,rigid}.mjs`; each has `--help`.
4. Run: `npm install && npm run dev`. Build: `npm run build`. Phone test: dev server on LAN.
5. Rules: commit+push after each major change (conventional commits, noreply email); storage keys prefixed `pw-`; no secrets; original art only (procedural).
6. Parallel worlds: each instance owns only `src/worlds/<id>/` (+ its rows in docs/WORLDS.md); never edit shell files.
