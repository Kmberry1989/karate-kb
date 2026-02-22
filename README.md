# Karate Wave Breaker

Mobile-first endless martial-arts arena brawler with gesture combat.

## Controls (touch)

- Tap enemy: light jab
- Double tap enemy: heavy cross
- Triple tap enemy: launcher
- Swipe left/right across enemy: sweep kick
- Swipe up across enemy: flying kick
- Swipe down across enemy: drop kick
- Hold >= 400ms then release on enemy: hurricane
- Hold >= 550ms and swipe up on enemy: spin flip ultimate

## Controls (keyboard fallback)

- `A`: light jab
- `B` or `S`: heavy cross
- `ArrowRight` or `D`: launcher
- `ArrowLeft` or `Q`: sweep kick
- `ArrowUp` or `W`: flying kick
- `ArrowDown` or `E`: drop kick
- `Enter` or `R`: hurricane
- `Space`: start game
- `P`: pause/resume

## Run

```bash
npm run dev
```

## Tests

```bash
npm test
```

## Asset pipeline

Convert selected FBX animations to GLB clips:

```bash
tools/convert-animations.sh
```

Requires Blender CLI (`blender`) on PATH.

## Notes

- Models used: `assets/models/kyle_karate.glb`, `assets/models/thug1.glb`, `assets/models/thug2.glb`, `assets/models/thug3.glb`, `assets/models/thug4.glb`.
- Runtime now renders your GLB character/enemy models through local vendored Three.js modules in `src/vendor/three`.
- Game exposes deterministic automation hooks:
  - `window.render_game_to_text()`
  - `window.advanceTime(ms)`
