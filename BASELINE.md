# Migration baseline — original game

Baseline commit: `aee22aa` on `main`. Screenshots in `baseline-screenshots/` were captured from that commit before the Phase 1 changes. The game-over screenshot was reached by invoking the existing game-over function in the browser; the other desktop screens were reached using keyboard input. The mobile screenshot uses a 375 × 812 viewport. These are visual references, not proof of device performance.

## Gameplay acceptance reference

- Canvas: logical 800 × 400, ground y=320; fixed 60 Hz simulation, frame delta capped at 100 ms. Monkey x=110, collision size 58 × 68; obstacle collision inset 6.
- Jump velocity −13.5; second jump −11.5; gravity +0.68 per update; held down adds +0.9 in air. Landing resets jumps and spin. Ground duck reduces collision height to 40; swipe duck lasts 30 updates.
- Start with 3 lives. Ordinary hits remove a life, give 90 updates of hit immunity, 20 of shake and 5 of hit-stop; shield absorbs one hit and grants 45 updates of immunity. Game over saves the best score when storage permits.
- Single banana = 2, bunch = 5. Each pickup refreshes a 100-update combo; multiplier is `min(4, 1 + floor(combo / 5))`, additionally doubled while x2 is active. Milestone notifications occur when crossing multiples of 25.
- Levels begin at scores 0, 15, 30, 55, 80 and 110, with respective base speeds 5, 6, 7.2, 8.5, 9.8 and 11.5. Speed approaches `min(base + (score − level threshold) × 0.03, 14)` by 5% each update.
- First food appears after 40 updates; subsequent intervals are `max(38, 88 − floor(score / 5) × 4)` multiplied by a random factor from 0.8 to 1.3. Bunch probability is approximately 48%. First obstacle is after 110 updates; subsequent intervals are `max(100, 270 − floor(score / 10) × 13)` times a random factor from 0.85 to 1.25. From level 2, 30% of obstacles are birds; from level 4, 20% of remaining stone spawns have two stones. Food, obstacle and power-up timers are independent.
- First power-up appears after 500 updates, then after 500–900 updates. Shield lasts until consumed; magnet lasts 480 updates and draws food within 260 units; double points lasts 600 updates; heart restores one life up to 3. A heart rolled at full health becomes a shield.
- Keyboard: Space/Up/W jump, Down/S duck or fast-fall, P/Escape pause, R restart, M mute, F fullscreen. Touch: tap jump/double jump, swipe down duck; start and resume by tap. Existing saved keys: `monkeyGame_highScore` and `monkeyGame_muted`.

## Visual and audio reference

Ten monkey frames animate with speed-dependent timing. The game adds running lean and bounce, air tilt, squash/stretch, double-jump rotation, landing and running dust, ground shadow and damage blink. The world uses mirrored scrolling background tiles, procedural trunks, swaying vines, light shafts, falling leaves, grass and foreground fronds. Higher levels add tint and speed lines. Food bobs and spins; stones roll; birds flap. Pickups create sparkles and score text; impacts create dust, shake, hit-stop and red flash; levels create star bursts, toast, banner and zoom pulse. Power-ups glow and shield/magnet draw auras. Start, pause, loading and game-over screens are drawn on canvas; DOM elements provide title, score, best, level, badge and toast. Sound effects are procedurally synthesized with Web Audio; no music or audio files are present.

## Asset inventory

| Asset | Dimensions |
|---|---|
| Monkey_01–10.png | Respectively 280×293, 259×289, 209×291, 273×307, 272×299, 254×289, 250×288, 208×294, 215×306, 247×300 |
| Banana.png, Bananas.png | 256×256 each |
| stone.png | 512×512 |
| jungle2.jpg | 1003×771 |
| favicon.png | 64×64 |

The background is a single raster image stretched/cropped into the scrolling scene, and the monkey is a single ten-frame sequence reused in the air. The asset set lacks separate authored jump, duck and hit frames, other environments, bird artwork and audio files. Resolution alone does not establish final visual suitability. No asset license or provenance is documented in the repository; establish rights before commercial use. Google Fonts are externally loaded with local fallback fonts.

## Proposed Phase 2 boundaries

Use Phaser scenes for loading, menu, play and game over, with TypeScript modules for player movement, input, collision, generation, scoring/difficulty, power-ups, presentation, audio and persistence. Retain one authoritative game state and expose discrete events to a React UI shell only where needed. Use Vite for development and builds. First implement a narrow parity slice, preserve the two storage keys, and compare timing, visual references and target-device performance before replacing the existing implementation. No framework migration is included in Phase 1.
