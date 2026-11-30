# Phase 2C visual comparison

Reference: root `BASELINE.md`, `sketch.js`, `fx.js`, `particles.js`, and `baseline-screenshots/`. Desktop and mobile captures are in `screenshots/phase2c-final-*` (1280×800 and 375×812, viewport sizes asserted in Playwright). The checklist describes implemented equivalents, not a pixel-perfect or physical-device certification.

| Original effect | Status and comparison |
|---|---|
| Ten-frame monkey animation | Preserved, with original frame timing and shared source images. |
| Ground/air tilt, squash/stretch and duck | Preserved with equivalent Phaser transforms. |
| Double-jump flip | Center-based 34px pivot and tilt restored; reduced-motion disables rotation. |
| Landing, jump and running dust | Restored with bounded reusable particles. Colors and particle shapes are approximate. |
| Dynamic ground shadow | Restored size and alpha changes with height. |
| Damage blink, hit-stop, flash and camera shake | Restored; reduced-motion limits flash and disables shake. Impact decay continues during hit-stop and game over. |
| Scrolling background | Mirrored tiles restored. Cropping the source JPEG's three white edge columns removes the bright seam in the latest capture; extended seam checks are still needed. |
| Trunks, vines, foliage and grass | Layered and animated equivalents restored. Trunks and vines use simplified Phaser shapes instead of the original curved/gradient geometry. |
| Falling leaves, animated light shafts, vignette and tint | Restored with gradients cached in textures, moving leaves and level colors. Lighting is an approximation. |
| Speed lines and ground marks | Restored; speed lines are suppressed for reduced motion. |
| Spinning/bobbing food and rolling/wobbling stones | Restored. |
| Collection sparks and floating scores | Restored with canvas-rendered text. The duplicate DOM score popup is omitted because the floating Phaser score conveys the same feedback. |
| Level-up burst, banner and camera pulse | Restored with a gold particle burst and banner. The original star shapes and toast are approximated by the burst/banner; audio remains deferred. |
| Title screen | Scrolling background, ambient motion, bobbing title and start instructions restored. Typography and exact layout differ. |
| Pause/game-over screen | Darkened overlay, bordered game-over panel, score/restart text and fade restored. Typography and precise spacing differ. |
| Shield/magnet auras, power-up glow and bird animation | Deferred with Phase 2D mechanics. |
| Procedural sound effects | Not yet migrated. |

The current desktop capture shows a simplified foreground and atmosphere compared with the original; full visual parity has not been verified. Effects during higher levels, damage and second-jump rotation need direct visual review on desktop and a physical mobile device. Phaser cleanup destroys the game on React unmount, removes the scene's window/document listeners on shutdown, bounds spark storage at 96 objects, and destroys transient score text on expiration/reset; a full heap/leak profile has not been performed. A headless test completed 20 pause/resume/restart cycles and sampled animation callbacks for 12 seconds; it is not a long-run memory profile or device FPS measurement.
