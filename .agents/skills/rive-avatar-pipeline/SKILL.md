---
name: rive-avatar-pipeline
description: Standard pipeline for creating, exporting, hosting, and rendering QuizPit companion characters and power VFX with Rive (.riv) and pre-rendered WebP thumbnails across cliente-web (React) and cliente-mobile (Android Jetpack Compose).
---

# QuizPit Rive Avatar & VFX Pipeline

Use this skill whenever creating, updating, or rendering companion avatars, mythic skins, or power activation VFX across `apps/cliente-web` and `apps/cliente-mobile`.

## 1. Core Performance Rules

1. **Two-tier asset strategy**:
   - **Static lists, rankings, lobby badges, and inventory grids**: render a pre-rendered `.webp` thumbnail (`128x128` or `256x256` with baked shadows and ink outlines). Never mount live `.riv` instances or complex inline SVGs in large grids or scrollable lists.
   - **Active hero view, avatar detail, and power activation**: render the interactive `.riv` file using the GPU runtime (`@rive-app/react-canvas` on Web, `rive-android` on Android).
2. **Zero DOM/Compose frame-loop overhead**:
   - Web: do not animate inline SVG trees with CSS `drop-shadow`, `mix-blend-overlay`, or sub-200ms `animate-pulse`. Delegate motion to the Rive canvas.
   - Android: do not read `animateFloat` via `by` delegation in composition or recreate `RenderEffect` per frame. Drive Rive state machine inputs imperatively from `LaunchedEffect` or callbacks.
3. **Budget per character**:
   - `.riv` binary target: 20 KB - 80 KB (hard cap: 150 KB).
   - `.webp` thumbnail target: < 25 KB (`256x256`, lossless/q90 alpha).

## 2. Standard State Machine Contract (`QuizPitAvatarSM`)

Every companion `.riv` file must expose the same State Machine name and input contract so clients stay completely data-driven:

- **Artboard**: `AvatarMain` (square `512x512` logical canvas, centered pivot)
- **State Machine**: `QuizPitAvatarSM`
- **Standard Inputs**:
  - `triggerPower` (`Trigger`): plays the signature power activation sequence and returns to `idle`.
  - `triggerVictory` (`Trigger`): plays celebration animation for podium/correct answer.
  - `isStunned` (`Boolean`): loops blinded/silenced/burned state while afflicted by a rival power.
  - `isPressed` (`Boolean`): tactile squash-and-stretch feedback on press.
  - `tiltX` (`Number`, `-1.0` to `1.0`): optional parallax/head tilt driven by pointer (Web) or accelerometer (Android).
  - `tiltY` (`Number`, `-1.0` to `1.0`): optional vertical parallax.

## 3. Analog Sketchbook Art Direction

- Preserve the hand-drawn ink outline (`#091426` / semantic `Ink`) and paper/highlighter palette (`HighYellow`, `HighPink`, `Paper`).
- Bake drop shadows and paper grain textures into the `.riv` artboard or `.webp` thumbnail rather than applying runtime blur/shadow filters.

## 4. OTA Hosting and Fallback Hierarchy

Avatars are resolved dynamically from `GET /api/avatars` using `riveUrl` and `thumbnailUrl`:

1. **List / Compact mode**: render `thumbnailUrl` (cached via browser Cache / Coil disk cache) -> fallback to local static vector asset.
2. **Interactive / Stage mode**: load `riveUrl` (cached locally by URL version) -> if offline or null, fallback to `thumbnailUrl` -> fallback to local static asset.
3. Never hardcode character asset URLs or power descriptions inside `cliente-web` or `cliente-mobile`.
