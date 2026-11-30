import { describe, it, expect, vi } from 'vitest';
import { Game, Save, levelIndex, type PowerType } from '../src/game';
import { AudioEffects } from '../src/audio';

const save = () => new Save({ getItem: () => null, setItem: () => {} });
function sequence(...values: number[]) { let i=0; return () => values[i++] ?? .5; }
function food(g: Game, bunch = false) { g.foods.push({x:116.2,y:280,w:bunch?58:42,h:bunch?58:42,bunch,bob:0,life:320}); g.update(false,false); }
function stone(g: Game, type?: 'bird') { g.stones.push({x:117,y:type ? 238 : 268,w:46,h:type ? 28 : 52,life:320,type}); g.update(false,false); }

describe('advanced baseline mechanics', () => {
  it('uses all six thresholds and the original interpolated speed target', () => {
    expect([0,14,15,29,30,54,55,79,80,109,110].map(levelIndex)).toEqual([0,0,1,1,2,2,3,3,4,4,5]);
    const g = new Game(save()); g.start(); g.score=80; g.speed=5; g.update(false,false); expect(g.speed).toBeCloseTo(5+(9.8-5)*.05);
    g.score=1000; g.speed=13; g.update(false,false); expect(g.speed).toBeCloseTo(13.05);
  });
  it('spawns birds from level 2 and paired stones from level 4', () => {
    const bird = new Game(save(), sequence(.5,.1,.5,.5)); bird.start(); bird.score=15; bird.nextStone=1; bird.spawnStone();
    expect(bird.stones[0]).toMatchObject({type:'bird',w:46,h:28,y:241});
    const pair = new Game(save(), sequence(.5,.9,.1)); pair.start(); pair.score=55; pair.nextStone=1; pair.spawnStone();
    expect(pair.stones.map(o=>o.x)).toEqual([820,890]);
  });
  it('ducks under a bird and resets combo when hit', () => {
    const g=new Game(save()); g.start(); g.combo=4; stone(g,'bird'); expect(g.lives).toBe(2); expect(g.combo).toBe(0);
    g.start(); g.stones.push({type:'bird',x:118.5,y:238,w:46,h:28,life:320}); g.update(false,true); expect(g.ducking).toBe(true); expect(g.lives).toBe(3);
  });
  it('increments combos, applies double points and expires after 100 updates', () => {
    const g=new Game(save()); g.start(); for(let i=0;i<4;i++) food(g); expect(g.score).toBe(8); g.x2=600; food(g,true); expect(g.score).toBe(28); expect(g.combo).toBe(5);
    g.nextFood=10000; g.nextStone=10000; g.nextPower=10000; for(let i=0;i<99;i++) g.update(false,false); expect(g.combo).toBe(5); g.update(false,false); expect(g.combo).toBe(0);
  });
  it('caps combo multiplier at four and resets on shield collision', () => {
    const g=new Game(save()); g.start(); g.combo=50; g.x2=20; food(g); expect(g.score).toBe(16);
    g.shield=true; stone(g); expect(g.shield).toBe(false); expect(g.lives).toBe(3); expect(g.combo).toBe(0); expect(g.hitCooldown).toBe(45);
  });
  it('applies each power, durations, heart cap, magnet attraction and restart reset', () => {
    const g=new Game(save()); g.start(); const apply=(type:PowerType)=>g.applyPower({type,x:200,y:220,bob:0});
    apply('shield'); apply('magnet'); apply('x2'); g.lives=2; apply('heart'); apply('heart'); expect(g.lives).toBe(3); expect(g.magnet).toBe(480); expect(g.x2).toBe(600);
    g.foods.push({x:300,y:220,w:42,h:42,bunch:false,bob:0,life:320}); g.update(false,false); expect(g.foods[0].x).toBeLessThan(293.8); expect(g.magnet).toBe(479); expect(g.x2).toBe(599);
    g.start(); expect(g).toMatchObject({shield:false,magnet:0,x2:0,combo:0,comboTimer:0,nextPower:500,powerups:[]});
    g.nextPower=1; const heartAtFull=new Game(save(),sequence(.5,.99,.5)); heartAtFull.start(); heartAtFull.nextPower=1; heartAtFull.spawnPower(); expect(heartAtFull.powerups[0].type).toBe('shield');
  });
  it('freezes timers during pause and hit-stop, expires on updates', () => {
    const g=new Game(save()); g.start(); g.magnet=2; g.x2=2; g.combo=2; g.comboTimer=2; g.togglePause(); g.update(false,false); expect(g.magnet).toBe(2);
    g.togglePause(); g.hitStop=1; g.update(false,false); expect(g.magnet).toBe(2); g.update(false,false); g.update(false,false); expect([g.magnet,g.x2,g.combo]).toEqual([0,0,0]);
  });
});

describe('audio lifecycle', () => {
  it('does not unlock while muted and cancels delayed notes on mute and dispose', () => {
    vi.useFakeTimers();
    const param={setValueAtTime:vi.fn(),linearRampToValueAtTime:vi.fn(),exponentialRampToValueAtTime:vi.fn()};
    const oscillator={type:'',frequency:param,connect:vi.fn(),disconnect:vi.fn(),start:vi.fn(),stop:vi.fn(),onended:null};
    const gain={gain:param,connect:vi.fn(),disconnect:vi.fn()}; oscillator.connect.mockReturnValue(gain); gain.connect.mockReturnValue({});
    const context={state:'running',currentTime:0,destination:{},createOscillator:vi.fn(()=>oscillator),createGain:vi.fn(()=>gain),close:vi.fn(()=>Promise.resolve())};
    const make=vi.fn(()=>context as unknown as AudioContext); const audio=new AudioEffects(make);
    audio.setMuted(true); audio.play('bunch'); expect(make).not.toHaveBeenCalled(); audio.setMuted(false); audio.play('bunch'); expect(context.createOscillator).toHaveBeenCalledTimes(1);
    audio.setMuted(true); vi.runAllTimers(); expect(context.createOscillator).toHaveBeenCalledTimes(1); audio.dispose(); expect(context.close).toHaveBeenCalledOnce(); vi.useRealTimers();
  });
});
