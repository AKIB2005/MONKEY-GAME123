/** Original fixed-step movement constants, in logical pixels per 60 Hz update. */
export const GROUND_Y = 320;
export const PLAYER_HEIGHT = 68;
export interface Player { y: number; vy: number; grounded: boolean; jumps: number }
export function createPlayer(): Player { return { y: GROUND_Y - PLAYER_HEIGHT, vy: 0, grounded: true, jumps: 0 }; }
export function stepPlayer(player: Player, jump: boolean, down: boolean): void {
  if (jump && (player.grounded || player.jumps < 2)) {
    player.vy = player.grounded ? -13.5 : -11.5;
    player.grounded = false;
    player.jumps++;
  }
  if (!player.grounded && down) player.vy += 0.9;
  player.vy += 0.68;
  player.y += player.vy;
  if (player.y >= GROUND_Y - PLAYER_HEIGHT) {
    player.y = GROUND_Y - PLAYER_HEIGHT;
    player.vy = 0;
    player.grounded = true;
    player.jumps = 0;
  }
}
