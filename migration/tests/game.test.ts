import { describe, expect, it } from 'vitest';
import { Game, Save, levelIndex, overlap, type StorageLike } from '../src/game';

function memory(initial: Record<string, string> = {}): StorageLike { return { getItem: key => initial[key] ?? null, setItem: (key, value) => { initial[key] = value; } }; }
describe('core game baseline', () => {
  it('spawns food and stones on the original initial timers with baseline sizes', () => {
    const g = new Game(new Save(memory()), () => .5); g.start();
    for (let i = 0; i < 39; i++) g.update(false, false);
    expect(g.foods).toHaveLength(0); g.update(false, false); expect(g.foods[0]).toMatchObject({ bunch: false, w: 42, h: 42 });
    for (let i = 40; i < 110; i++) g.update(false, false);
    expect(g.stones).toHaveLength(1); expect(g.stones[0]).toMatchObject({ y: 268, w: 46, h: 52 });
    const bunch = new Game(new Save(memory()), () => .9); bunch.start(); bunch.nextFood = 1; bunch.spawnFood(); expect(bunch.foods[0]).toMatchObject({ bunch: true, w: 58 });
  });
  it('uses strict rectangle overlap and collects the correct scores', () => {
    expect(overlap(0,0,10,10,10,0,10,10)).toBe(false); expect(overlap(0,0,10,10,9,0,10,10)).toBe(true);
    const g = new Game(new Save(memory())); g.start();
    g.foods.push({x:116.2,y:280,w:42,h:42,bunch:false,bob:0,life:100}); g.update(false,false); expect(g.score).toBe(2);
    g.foods.push({x:116.2,y:280,w:58,h:58,bunch:true,bob:0,life:100}); g.update(false,false); expect(g.score).toBe(7);
  });
  it('protects against repeated damage and ends after three hits', () => {
    const g = new Game(new Save(memory())); g.start();
    const hit = () => { g.stones.push({x:117,y:268,w:46,h:52,life:100}); g.update(false,false); };
    hit(); expect(g.lives).toBe(2); expect(g.hitCooldown).toBe(90);
    g.hitStop = 0; hit(); expect(g.lives).toBe(2);
    g.hitCooldown = 0; hit(); expect(g.lives).toBe(1);
    g.hitStop = 0; g.hitCooldown = 0; hit(); expect(g.state).toBe('gameover'); expect(g.lives).toBe(0);
  });
  it('pauses without advancing and restarts every run field', () => {
    const g = new Game(new Save(memory())); g.start(); g.score = 20; g.lives = 1; g.update(true,false); g.togglePause();
    const tick = g.ticks; g.update(false,false); expect(g.ticks).toBe(tick); g.togglePause(); expect(g.state).toBe('playing');
    g.start(); expect(g).toMatchObject({state:'playing',score:0,lives:3,ticks:0,hitCooldown:0,nextFood:40,nextStone:110,foods:[],stones:[]}); expect(g.player.grounded).toBe(true);
  });
  it('keeps existing storage keys and reports write failure', () => {
    const data = memory({monkeyGame_highScore:'25',monkeyGame_muted:'true'}); const save = new Save(data);
    expect(save.high()).toBe(25); expect(save.muted()).toBe(true); expect(save.save(24)).toBe(false); expect(save.save(30)).toBe(true); expect(data.getItem('monkeyGame_highScore')).toBe('30');
    const blocked = new Save({getItem: () => null, setItem: () => { throw new Error('blocked'); }}); expect(blocked.save(1)).toBe(false);
    expect([0,15,30,55,80,110].map(levelIndex)).toEqual([0,1,2,3,4,5]);
  });
});
