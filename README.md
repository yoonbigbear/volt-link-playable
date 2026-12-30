# Volt Link — Circuit Puzzle

A tactile HTML5 PCB circuit puzzle game built specifically for **YouTube Playables** (`방구석 전자공방` / `@방구석전자공방`).

## Live Demo
- **Playable HTTPS URL (GitHub Pages):** https://yoonbigbear.github.io/volt-link-playable/

## Features
- **30 mathematically verified levels** across 3 tiers:
  - Tier 1 · Starter Bench (`4×4`, Levels 1–10)
  - Tier 2 · Maker Lab (`5×5`, Levels 11–20)
  - Tier 3 · Master Circuit (`6×6`, Levels 21–30, dual power sources & up to 4 LEDs)
- **Zero external dependencies:** 100% self-contained Canvas 2D renderer and procedural WebAudio synthesizer (except the official YouTube Playables SDK script).
- **YouTube Playables SDK integration:**
  - `firstFrameReady` / `gameReady` lifecycle order
  - Cloud saves via `loadData` / `saveData` (awaited load before save)
  - Deterministic `sendScore` aligned with saved progress
  - Language detection via `getLanguage` (`en` / `ko`)
  - Audio sync via `isAudioEnabled` / `onAudioEnabledChange`
  - Full pause/resume loop & audio suspension via `onPause` / `onResume`
- **Responsive across all aspect ratios:** Supports portrait & landscape (`9:32` through `32:9`), touch, mouse, and keyboard controls (`Arrow`/`WASD`, `Space`/`Enter`, `H` hint, `R` reset).

## Scripts
```bash
node verify_levels.mjs       # Verify all 30 levels are solvable, non-trivial, and par-exact
node verify_compliance.mjs   # Verify YouTube Playables bundle & static rules
bash build_bundle.sh         # Package docs/ -> dist/volt-link-playable.zip
```
