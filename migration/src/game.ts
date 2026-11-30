import { createPlayer, stepPlayer, type Player } from './player';

export type State = 'start' | 'playing' | 'paused' | 'gameover';
export interface Food { x: number; y: number; w: number; h: number; bunch: boolean; bob: number; life: number }
export interface Stone { x: number; y: number; w: number; h: number; life: number }
export const levels = [{ min: 0, speed: 5 }, { min: 15, speed: 6 }, { min: 30, speed: 7.2 }, { min: 55, speed: 8.5 }, { min: 80, speed: 9.8 }, { min: 110, speed: 11.5 }];
export function overlap(ax: number, ay: number, aw: number, ah: number, bx: number, by: number, bw: number, bh: number): boolean {
  return ax < bx + bw && ax + aw > bx && ay < by + bh && ay + ah > by;
}
export function levelIndex(score: number): number { let index = 0; levels.forEach((level, i) => { if (score >= level.min) index = i; }); return index; }
export interface StorageLike { getItem(key: string): string | null; setItem(key: string, value: string): void }
export class Save {
  constructor(private storage: StorageLike | null) {}
  high(): number { try { return parseInt(this.storage?.getItem('monkeyGame_highScore') || '0', 10) || 0; } catch { return 0; } }
  save(score: number): boolean { if (score <= this.high() || !this.storage) return false; try { this.storage.setItem('monkeyGame_highScore', String(score)); return true; } catch { return false; } }
  muted(): boolean { try { return this.storage?.getItem('monkeyGame_muted') === 'true'; } catch { return false; } }
  setMuted(value: boolean): void { try { this.storage?.setItem('monkeyGame_muted', String(value)); } catch { /* storage may be unavailable */ } }
}
export class Game {
  state: State = 'start'; player: Player = createPlayer(); score = 0; lives = 3; speed = 5; ticks = 0; frame = 0; frameTimer = 0;
  hitCooldown = 0; hitStop = 0; scroll = 0; nextFood = 40; nextStone = 110; duckTimer = 0; ducking = false;
  foods: Food[] = []; stones: Stone[] = []; newHigh = false;
  constructor(readonly save: Save, private random = Math.random, private notify: (type: 'collect' | 'hit', x: number, y: number, points: number) => void = () => {}) {}
  start(): void {
    this.player = createPlayer(); this.score = 0; this.lives = 3; this.speed = 5; this.ticks = 0; this.frame = 0; this.frameTimer = 0;
    this.hitCooldown = 0; this.hitStop = 0; this.scroll = 0; this.nextFood = 40; this.nextStone = 110;
    this.duckTimer = 0; this.ducking = false; this.foods = []; this.stones = []; this.newHigh = false; this.state = 'playing';
  }
  togglePause(): void { if (this.state === 'playing') this.state = 'paused'; else if (this.state === 'paused') this.state = 'playing'; }
  spawnFood(): void {
    if (--this.nextFood > 0) return;
    this.nextFood = Math.max(38, 88 - Math.floor(this.score / 5) * 4) * (0.8 + this.random() * 0.5);
    const bunch = this.random() > 0.52; let y = (bunch ? 200 : 210) + this.random() * (bunch ? 65 : 70);
    if (this.stones.some(o => o.x > 710)) y = Math.min(y, 215);
    this.foods.push({ x: 820, y, w: bunch ? 58 : 42, h: bunch ? 58 : 42, bunch, bob: this.random() * Math.PI * 2, life: 320 });
  }
  spawnStone(): void {
    if (--this.nextStone > 0) return;
    this.nextStone = Math.max(100, 270 - Math.floor(this.score / 10) * 13) * (0.85 + this.random() * 0.4);
    // Birds and paired obstacles are scheduled for a later milestone.
    this.stones.push({ x: 820, y: 268, w: 46, h: 52, life: 320 });
  }
  update(jump: boolean, down: boolean): void {
    if (this.state !== 'playing') return;
    if (this.hitStop > 0) { this.hitStop--; return; }
    this.ticks++; if (this.hitCooldown > 0) this.hitCooldown--;
    const level = levels[levelIndex(this.score)];
    this.speed += (Math.min(level.speed + (this.score - level.min) * .03, 14) - this.speed) * .05;
    this.scroll += this.speed * .35;
    this.ducking = this.player.grounded && (down || this.duckTimer > 0);
    if (this.duckTimer > 0) this.duckTimer--;
    if (jump) this.ducking = false;
    stepPlayer(this.player, jump, down);
    this.frameTimer++;
    const animSpeed = this.player.grounded ? Math.max(2, 7 - Math.floor(this.speed / 2)) : 6;
    if (this.frameTimer >= animSpeed) { this.frameTimer = 0; this.frame = (this.frame + 1) % 10; }
    this.spawnFood(); this.spawnStone();
    const boxH = this.ducking ? 40 : 68; const boxY = this.player.y + 68 - boxH;
    for (let i = this.foods.length - 1; i >= 0; i--) {
      const f = this.foods[i]; f.x -= this.speed + 1.2; f.life--; f.bob += .07;
      if (f.life <= 0 || f.x < -80) { this.foods.splice(i, 1); continue; }
      const fy = f.y + Math.sin(f.bob) * 4;
      if (overlap(81, boxY, 58, boxH, f.x - f.w / 2, fy - f.h / 2, f.w, f.h)) { const points = f.bunch ? 5 : 2; this.score += points; this.notify('collect', f.x, fy, points); this.foods.splice(i, 1); }
    }
    for (let i = this.stones.length - 1; i >= 0; i--) {
      const o = this.stones[i]; o.x -= this.speed + 2; o.life--;
      if (o.life <= 0 || o.x < -80) { this.stones.splice(i, 1); continue; }
      if (this.hitCooldown === 0 && overlap(87, boxY + 6, 46, boxH - 6, o.x - o.w / 2, o.y, o.w, o.h)) {
        this.lives--; this.hitCooldown = 90; this.hitStop = 5; this.notify('hit', o.x, o.y + o.h / 2, 0); this.stones.splice(i, 1);
        if (this.lives <= 0) { this.state = 'gameover'; this.newHigh = this.save.save(this.score); return; }
      }
    }
  }
}
