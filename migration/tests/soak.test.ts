import { expect, it } from 'vitest';
import { Game, Save } from '../src/game';

it('runs 100,000 deterministic ticks with bounded entities and valid collisions', () => {
  let seed=123456; const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0; return seed/4294967296;};
  const g=new Game(new Save(null),random); g.start(); let restarts=0, peak=0, invalid=false;
  for(let i=0;i<100000;i++) {
    if(g.state==='gameover') {g.start(); restarts++;}
    g.update(i%48===0,i%160>=125);
    peak=Math.max(peak,g.foods.length+g.stones.length+g.powerups.length);
    invalid ||= g.lives < 0 || g.lives > 3 || !Number.isFinite(g.player.y);
  }
  expect(invalid).toBe(false); expect(restarts).toBeGreaterThan(0); expect(peak).toBeLessThan(40);
  console.log('deterministic soak',JSON.stringify({ticks:100000,restarts,peakEntities:peak}));
});
