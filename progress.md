Original prompt: create a fast-paced easy fighting game for mobile touch devices where different tap combinations on the display and hold gestures and swipes against the enemy amount to different attacks and special moves which take down waves of enemies fast. [kyle_karate.glb](assets/models/kyle_karate.glb) is the player protagonist, laying waste to thug models with animations in assets/animation.

## 2026-02-21 - Session Notes
- Initialized repository as a standalone browser game project.
- Network access to npm registry is unavailable in this environment (`ENOTFOUND registry.npmjs.org`), so implementation uses dependency-free ES modules and canvas rendering while preserving the requested systems architecture and asset pipeline scripts.
- Next: implement gesture/combat/wave systems, PWA shell, animation conversion tooling, and automated tests.

## 2026-02-21 - Implemented
- Added mobile-first browser game shell (`index.html`, `src/styles.css`) with start/game-over overlays and in-run HUD.
- Implemented gesture grammar (`src/game/gesture.js`) including tap-chain logic, hold thresholds, swipe direction parsing, and swipe-enemy intersection checks.
- Implemented move mapping and combat move definitions (`src/game/moves.js`) with cooldown and special-move rules.
- Implemented wave pacing and spawn helpers (`src/game/waves.js`) matching endless progression defaults.
- Implemented full game simulation (`src/game/simulation.js`) including auto-approach, attack phase windows, enemy AI, hit/KO scoring, combo logic, camera shake, particles, and game-over persistence.
- Implemented canvas renderer (`src/game/renderer.js`) and audio feedback system (`src/game/audio.js`).
- Added runtime bootstrap with deterministic hooks (`window.render_game_to_text`, `window.advanceTime`) and keyboard fallback bindings (`src/main.js`).
- Added animation/model manifests plus conversion pipeline scripts (`tools/convert_fbx_to_glb.py`, `tools/convert-animations.sh`).
- Added PWA manifest and service worker (`public/manifest.webmanifest`, `public/sw.js`).
- Added unit/integration tests (`tests/gesture.test.js`, `tests/waves.test.js`, `tests/simulation.test.js`).

## 2026-02-21 - Validation
- `npm run check` passed.
- `npm test` passed (13 tests) covering gesture parsing boundaries, move mapping, wave configuration, and combat/wave integration behaviors.
- Attempted required Playwright loop via `$WEB_GAME_CLIENT`; blocked by sandboxed Chromium launch permission error (`mach_port_rendezvous` / EPERM).
- Attempted fallback browser validation via Playwright MCP; blocked because this environment does not allow serving local HTTP (bind PermissionError) and blocks `file://` navigation.

## TODO / Next Agent Suggestions
- Run `tools/convert-animations.sh` on a machine with Blender installed to generate `/assets/animation_glb/*.glb`.
- Run `npm run dev` (or any static server) in an environment that permits local port binding, then execute:
  - `node ~/.codex/skills/develop-web-game/scripts/web_game_playwright_client.js --url http://localhost:5173 --click-selector "#start-btn" --actions-file tests/playwright-actions.json --iterations 3 --pause-ms 250 --screenshot-dir output/web-game`
- Inspect gameplay screenshots for mobile readability and tune values in `src/game/simulation.js` and `src/game/renderer.js` as needed.
- If full 3D model rendering is required instead of the current stylized arena renderer, add Three.js dependencies in a network-enabled environment and migrate draw logic to GLB scene rendering.

## 2026-02-21 - Final pass
- Added stricter gesture targeting behavior: tap/hold gestures now require enemy targeting, and swipe parsing now captures the first enemy intersected by the swipe line.
- Added keyboard-action compatibility for automation keys available in the bundled Playwright choreography client (`A`, `B`, arrows, `Enter`).
- Re-ran tests after final fixes: 14 passing.

## 2026-02-21 - 3D model integration follow-up
- Confirmed user request to use real GLB assets in-game and replaced the 2D placeholder renderer with a Three.js WebGL renderer in `src/game/renderer.js`.
- Vendored local Three.js runtime and loader utilities from an existing local node_modules copy into `src/vendor/three/...` to avoid external package download requirements.
- Added GLB prototype loading for `kyle_karate.glb` + thug models, actor instantiation, camera tracking, per-enemy screen-target projection for touch gestures, and hit-flash material feedback.
- Applied model axis correction (rotate X by `-PI/2`) so characters stand upright instead of lying down.
- Updated service-worker cache list/version for vendored Three.js modules.
- Reduced `preflightAssetAvailability()` to model checks only in `src/main.js` to avoid treating not-yet-converted animation clips as hard runtime noise.
- Visual validation (Playwright MCP): start screen and gameplay screenshots confirm player/enemy 3D models are rendered in the arena.
- Skill Playwright client run remains blocked by Chromium launch sandbox restrictions (`mach_port_rendezvous` permission denied), despite successful local server startup.
- Added localhost-safe service worker behavior (auto-unregister on localhost/127.0.0.1) and cache-busted script URL (`src/main.js?v=3dmodels2`) to prevent stale module caching during dev validation.
- Browser verification screenshots captured after cache-bust:
  - Start: `/tmp/karate-start-clean-final.png`
  - Gameplay: `/tmp/karate-gameplay-clean-final.png`

## 2026-02-22 - FBX animation playback fix
- Root cause for "animations not playing": `src/game/renderer.js` only created an `AnimationMixer` from model-embedded GLB clips and never loaded the external FBX clips referenced in `src/assets/animationManifest.js`, so `animationClipId` state changes had nothing to bind to.
- Vendored `FBXLoader` plus required dependencies (`fflate.module.js`, `NURBSCurve.js`, `NURBSUtils.js`) into `src/vendor/three/examples/jsm/...` and patched imports to the local Three.js build.
- Updated `GameRenderer` to load manifest FBX clips (`assets/animation/*.fbx`), normalize common FBX track binding prefixes (e.g. `Armature|Bone`), cache clips in a shared animation library, and switch/fade actions based on each entity's `animationClipId`.
- Updated `public/sw.js` cache version and pre-cache entries for the newly vendored loader dependencies to avoid stale module loads after refresh.
- Validation: `node --check src/game/renderer.js`, `node --check src/vendor/three/examples/jsm/loaders/FBXLoader.js`, `npm run check`, and `npm test` all passed.
- Runtime visual validation remains blocked in this environment by Playwright MCP Chrome launch failure ("Opening in existing browser session" then exit), so clip-to-rig compatibility still needs local browser confirmation.
