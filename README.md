# Pixel Worlds

Living, full-screen pixel-art worlds: computed 2D light, a day-night cycle, weather, creatures and things to tap. Works on PC and phone, installs as an app.

**Live:** https://pixel-worlds.career-bloom.workers.dev

| Clocktower | Glasshouse Village | Orbital Station |
|---|---|---|
| ![Clocktower](public/thumbs/clocktower.png) | ![Glasshouse Village](public/thumbs/glasshouse-village.png) | ![Orbital Station](public/thumbs/orbital-station.png) |

## Use it
- Pick a world, drag the **time** slider (dawn, noon, dusk, night), switch **weather**, tap things (bell, lanterns, consoles, pigeons).
- Drag or swipe to look around wider scenes. `h` hides the controls, `f` toggles fullscreen.
- English / Japanese (日本語) toggle; settings are saved in your browser (`pw-settings`). Phones: landscape is bigger; installable as a PWA.

## Run locally
```sh
npm install
npm run dev        # http://localhost:5173 (add --host to test on a phone over Wi-Fi)
npm test           # vitest
npm run lint && npx tsc -b && npm run build
```

## Tech
Vite + React + TypeScript (strict) shell. Worlds run on [pixelcore](https://github.com/xikhar/pixelcore) (MIT, copy in `src/engine/`): a zero-dependency WebGL2 engine, procedural art with no sprite sheets. Each world is a folder in `src/worlds/<id>/` (`world.json` + `world.js` exporting `mount`), listed automatically. Shared day-night driver in `src/shared/daynight.ts`. Deployed on Cloudflare Workers static assets (`wrangler.jsonc`).

Docs: `docs/ARCHITECTURE.md` (contract), `docs/WORLDS.md` (worlds), `docs/WORLD-BUILDER-BRIEF.md` (how to add a world), `docs/HANDOFF.md` (resume from nothing), `THIRD_PARTY_LICENSES.txt`.

All art is original and procedural; no copyrighted characters.
