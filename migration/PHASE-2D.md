# Phase 2D parity notes

Birds use the original 30% level-2 selection, 46×28 hitbox, faster movement and flapping. At level 4, 20% of non-bird spawns produce two stones 70 logical pixels apart. Timers for food, hazards and powers remain independent, as in the reference. Consequently food or a power-up can overlap an approaching bird or stone, and paired stones can occur near other independently generated objects. These combinations have not been proven fair; preserve them for parity now and evaluate them during later gameplay refinement.

Combos use the original 100-update window, x1–x4 multiplier and reset on obstacle collision, including shield absorption. Double points stacks multiplicatively. Shield, magnet, double points and heart follow the original probabilities, durations and full-health substitution. Timers pause with the game and hit-stop.

Audio is synthesized through Web Audio with the original oscillator types, pitches and sequence intent; envelope timing is an approximation. The original had no dedicated combo or high-score cue, so existing milestone/level motifs provide the requested feedback. Sound availability still depends on browser user-activation policy.

Birds and pickups use Phaser graphics/emoji equivalents to the original procedural shapes and emoji. Magnet trails and expiration labels provide explicit status feedback; these do not alter the simulation. Physical-device audio, screen-reader interaction and long-run fairness have not been certified.
