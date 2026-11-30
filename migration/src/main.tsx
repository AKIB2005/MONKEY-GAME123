import { useCallback, useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import Phaser from 'phaser';
import { Game, Save, levelIndex } from './game';
import { Effects } from './effects';
import { AudioEffects } from './audio';
import { Menu } from './Menu';
import bg from '../../jungle2.jpg';
import banana from '../../Banana.png';
import bunch from '../../Bananas.png';
import stone from '../../stone.png';
import favicon from '../../favicon.png';
import m01 from '../../Monkey_01.png'; import m02 from '../../Monkey_02.png'; import m03 from '../../Monkey_03.png';
import m04 from '../../Monkey_04.png'; import m05 from '../../Monkey_05.png'; import m06 from '../../Monkey_06.png';
import m07 from '../../Monkey_07.png'; import m08 from '../../Monkey_08.png'; import m09 from '../../Monkey_09.png'; import m10 from '../../Monkey_10.png';
import './style.css';

document.querySelector<HTMLLinkElement>('link[rel="icon"]')!.href = favicon;

const frames = [m01,m02,m03,m04,m05,m06,m07,m08,m09,m10];
type Snapshot = { state: string; score: number; lives: number; level: number; best: number; muted: boolean };
type Controller = { pause(): void; mute(): void; fullscreen(): void };
const storage = new Save(typeof localStorage === 'undefined' ? null : localStorage);

class Runner extends Phaser.Scene {
  private effects!: Effects;
  private audio = new AudioEffects();
  private model = new Game(storage, Math.random, (type, x, y, points, power, bunch) => {
    if (type === 'collect') { this.effects.collect(x, y, points); this.audio.play(bunch ? 'bunch' : 'banana'); if (this.model.combo % 5 === 0) this.audio.play('milestone'); }
    else if (type === 'hit') { this.effects.hit(x, y); this.audio.play('hit'); }
    else if (type === 'shield') { this.effects.shieldBreak(x, y); this.audio.play('milestone'); }
    else if (type === 'power' && power) { this.effects.power(x, y, power); this.audio.play('level'); }
    else if (type === 'expired' && power) this.effects.expired(x, y, power);
    else if (type === 'milestone') this.audio.play('milestone');
    else if (type === 'gameover') { this.audio.play('gameover'); if (this.model.newHigh) this.audio.newHighScore(); }
  });
  private backgrounds: Phaser.GameObjects.Image[] = [];
  private monkey!: Phaser.GameObjects.Image; private shadow!: Phaser.GameObjects.Ellipse;
  private foodSprites: Phaser.GameObjects.Image[] = []; private stoneSprites: Phaser.GameObjects.Image[] = [];
  private overlay!: Phaser.GameObjects.Text; private hearts!: Phaser.GameObjects.Text;
  private overlayShade!: Phaser.GameObjects.Rectangle; private gameOverPanel!: Phaser.GameObjects.Graphics;
  private screenHeading!: Phaser.GameObjects.Text;
  private titleTime = 0; private idleScroll = 0;
  private keys = new Set<string>(); private queued = false; private accumulator = 0;
  private pointerStart: { y: number; playing: boolean } | null = null;
  private lastSnapshot = ''; private muted = storage.muted();
  private lastLevel = 1; private lastState = 'start';
  private menuBlocked = false;
  private motion = false;
  private pendingStart = false;
  constructor(private publish: (snapshot: Snapshot) => void, private requestMenuStart: () => void) { super('runner'); }
  preload() {
    this.load.image('background', bg); this.load.image('banana', banana); this.load.image('bunch', bunch); this.load.image('stone', stone);
    frames.forEach((url, i) => this.load.image(`monkey${i}`, url));
  }
  create() {
    this.game.canvas.dataset.ready = 'true';
    // Development-only deterministic browser test access; removed from builds.
    if (import.meta.env.DEV && new URLSearchParams(location.search).has('testmode')) {
      (window as Window & { __monkeyTest?: Game }).__monkeyTest = this.model;
    }
    // The source JPEG has three white columns at its right edge; exclude them
    // so the mirrored scrolling tiles join without a bright vertical seam.
    this.textures.get('background').add('scene', 0, 0, 154, 1000, 501);
    this.backgrounds = [0,1].map(() => this.add.image(0, 0, 'background', 'scene').setOrigin(0).setDisplaySize(801, 400));
    this.effects = new Effects(this);
    try { this.setMotion(localStorage.getItem('monkeyGame_reducedMotion') === 'true'); } catch { /* optional preference */ }
    this.audio.setMuted(this.muted);
    this.add.rectangle(400, 360, 800, 80, 0x071309, .65).setDepth(1);
    this.add.rectangle(400, 320, 800, 2, 0x50c850, .3).setDepth(1);
    this.shadow = this.add.ellipse(110, 323, 52, 12, 0x000000, .35).setDepth(2.5);
    this.monkey = this.add.image(110, 320, 'monkey0').setOrigin(.5, 1).setDepth(3);
    this.hearts = this.add.text(790, 10, '', { font: '22px Arial', color: '#ff5050', stroke: '#000000', strokeThickness: 3 }).setOrigin(1, 0).setDepth(5);
    this.overlayShade = this.add.rectangle(400, 200, 800, 400, 0x000000, .55).setDepth(5.4);
    this.gameOverPanel = this.add.graphics().setDepth(5.6).fillStyle(0x0f0800, .95).fillRoundedRect(210, 90, 380, 220, 18).lineStyle(3, 0xffd700).strokeRoundedRect(210, 90, 380, 220, 18);
    this.screenHeading = this.add.text(400, 152, '', { font: 'bold 56px Arial', color: '#ffd700', stroke: '#503000', strokeThickness: 5 }).setOrigin(.5).setDepth(6);
    this.overlay = this.add.text(400, 200, '', { font: 'bold 30px Arial', color: '#ffffff', align: 'center', stroke: '#000000', strokeThickness: 5, lineSpacing: 12 }).setOrigin(.5).setDepth(6);
    this.input.keyboard!.on('keydown', this.onKeyDown, this); this.input.keyboard!.on('keyup', this.onKeyUp, this);
    this.input.on('pointerdown', this.onPointerDown, this); this.input.on('pointerup', this.onPointerUp, this);
    window.addEventListener('blur', this.onBlur); document.addEventListener('visibilitychange', this.onVisibility);
    this.events.once('shutdown', () => { window.removeEventListener('blur', this.onBlur); document.removeEventListener('visibilitychange', this.onVisibility); this.audio.dispose(); if (import.meta.env.DEV) delete (window as Window & { __monkeyTest?: Game }).__monkeyTest; });
    this.renderState();
    if (this.pendingStart) { this.pendingStart = false; this.start(); }
  }
  private onKeyDown(event: KeyboardEvent) {
    if (this.menuBlocked || (this.model.state === 'start' && event.target instanceof HTMLElement && !!event.target.closest('button,[role="dialog"]'))) return;
    this.audio.unlock();
    if (this.keys.has(event.code)) return;
    this.keys.add(event.code);
    if (['Space','ArrowUp','ArrowDown'].includes(event.code)) event.preventDefault();
    if (['Space','ArrowUp','KeyW'].includes(event.code)) {
      if (this.model.state === 'start') this.requestMenuStart();
      else if (this.model.state === 'gameover') this.start();
      else if (this.model.state === 'paused') this.pause(); else this.queued = true;
    } else if (event.code === 'KeyR' && (this.model.state === 'gameover' || this.model.state === 'playing')) this.start();
    else if (event.code === 'KeyP' || event.code === 'Escape') this.pause();
    else if (event.code === 'KeyM') this.mute(); else if (event.code === 'KeyF') void this.fullscreen();
  }
  private onKeyUp(event: KeyboardEvent) { this.keys.delete(event.code); }
  private onPointerDown(pointer: Phaser.Input.Pointer) {
    if (this.menuBlocked) return;
    this.audio.unlock();
    this.pointerStart = { y: pointer.y, playing: this.model.state === 'playing' };
    if (this.model.state === 'start') this.requestMenuStart();
    else if (this.model.state === 'gameover') this.start();
    else if (this.model.state === 'paused') this.pause();
  }
  private onPointerUp(pointer: Phaser.Input.Pointer) {
    const start = this.pointerStart; this.pointerStart = null;
    if (!start?.playing || this.model.state !== 'playing') return;
    if (pointer.y - start.y > 35 * 800 / this.scale.displaySize.width) this.model.duckTimer = 30;
    else this.queued = true;
  }
  private onBlur = () => { this.keys.clear(); this.queued = false; if (this.model.state === 'playing') this.pause(); };
  private onVisibility = () => { if (document.hidden) this.onBlur(); };
  start() { if (!this.effects) { this.pendingStart = true; return; } this.audio.reset(); this.model.start(); if (document.hidden || !document.hasFocus()) this.model.togglePause(); this.effects.reset(); this.idleScroll = 0; this.lastLevel = 1; this.queued = false; this.accumulator = 0; this.renderState(); }
  prepareStart() { this.audio.unlock(); }
  setMenuBlocked(value: boolean) { this.menuBlocked = value; this.keys.clear(); this.queued = false; }
  setMotion(value: boolean) { this.motion = value; this.effects.setReducedMotion(value); }
  clearBest() { const ok = storage.clearHigh(); if (this.effects) this.renderState(); return ok; }
  returnToMenu() { this.audio.reset(); this.model.start(); this.model.state = 'start'; this.effects.reset(); this.idleScroll = 0; this.lastLevel = 1; this.queued = false; this.accumulator = 0; this.renderState(); }
  pause() { this.model.togglePause(); this.queued = false; this.accumulator = 0; this.renderState(); }
  mute() { this.muted = !this.muted; this.audio.setMuted(this.muted); storage.setMuted(this.muted); if (this.effects) this.renderState(); }
  async fullscreen() { try { if (document.fullscreenElement) await document.exitFullscreen(); else await this.game.canvas.closest('main')?.requestFullscreen(); } catch { /* unsupported or denied */ } }
  update(_time: number, delta: number) {
    if (this.model.state === 'playing') {
      this.accumulator += Math.min(delta, 100);
      while (this.accumulator >= 1000 / 60) {
        this.accumulator -= 1000 / 60; const stopped = this.model.hitStop > 0;
        this.effects.decayImpact();
        const airborne = !this.model.player.grounded, jumps = this.model.player.jumps, feetY = this.model.player.y + 68;
        this.model.update(this.queued, this.keys.has('ArrowDown') || this.keys.has('KeyS'));
        if (!stopped) { if (this.model.player.jumps > jumps) { this.effects.jump(this.model.player.jumps > 1, feetY); this.audio.play('jump'); } if (airborne && this.model.player.grounded) this.effects.land(); this.effects.update(this.model); const level = levelIndex(this.model.score) + 1; if (level > this.lastLevel) { this.effects.levelUp(level); this.audio.play('level'); } this.lastLevel = level; this.queued = false; }
      }
    } else {
      this.accumulator += Math.min(delta, 100);
      while (this.accumulator >= 1000 / 60) { this.accumulator -= 1000 / 60; this.effects.decayImpact(); if (this.model.state === 'start') { this.titleTime++; this.idleScroll += .6; this.effects.update(this.model, true); } }
    }
    this.renderState();
  }
  private syncSprites<T>(items: T[], sprites: Phaser.GameObjects.Image[], draw: (item: T, sprite: Phaser.GameObjects.Image) => void, texture: string) {
    while (sprites.length < items.length) sprites.push(this.add.image(0, 0, texture).setDepth(2));
    sprites.forEach((sprite, i) => { sprite.setVisible(i < items.length); if (i < items.length) draw(items[i], sprite); });
  }
  private renderState() {
    const g = this.model; const scroll = g.state === 'start' ? this.idleScroll : g.scroll; const tile = Math.floor(scroll / 800), offset = -(scroll - tile * 800);
    this.backgrounds.forEach((image, i) => { const flipped = (tile + i) % 2 !== 0; image.setFlipX(flipped).setPosition(offset + i * 800, 0); });
    this.syncSprites(g.foods, this.foodSprites, (f, s) => s.setTexture(f.bunch ? 'bunch' : 'banana').setPosition(f.x, f.y + Math.sin(f.bob) * 4).setDisplaySize(f.w * (.85 + Math.cos(f.bob * .8) * .15), f.h), 'banana');
    this.syncSprites(g.stones.filter(o => o.type !== 'bird'), this.stoneSprites, (o, s) => s.setPosition(o.x + (g.hitCooldown > 0 ? Math.sin(g.ticks * .3) * 3 : 0), o.y + o.h / 2).setDisplaySize(o.w, o.h).setRotation(-o.x * .045), 'stone');
    this.monkey.setTexture(`monkey${g.state === 'start' ? (this.motion || matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : Math.floor(this.titleTime / 9) % 10) : g.frame}`).setPosition(110, g.player.y + 68).setScale(68 / 300).setAlpha(g.hitCooldown > 0 && Math.floor(g.ticks / 4) % 2 === 0 ? .4 : 1);
    this.effects.transform(this.monkey, g);
    if (g.state === 'start') {
      const portrait = window.innerWidth < 700 && window.innerHeight > window.innerWidth;
      this.monkey.setPosition(portrait ? 410 : 550, (portrait ? 210 : 335) + (this.motion ? 0 : Math.sin(this.titleTime * .04) * 3)).setScale(portrait ? .42 : .65).setRotation(0);
    }
    this.effects.draw(g);
    const lift = Math.min(1, Math.max(0, (252 - g.player.y) / 140));
    this.shadow.setPosition(110, 323).setScale(1 - lift * .4).setAlpha(.35 - lift * .2);
    this.hearts.setText(Array.from({ length: 3 }, (_, i) => i < g.lives ? '♥' : '♡').join(' '));
    const messages: Record<string, string> = { start: 'Eat bananas. Dodge stones.\nPress SPACE or tap to start', paused: 'PAUSED\nPress P, Space or tap to resume', gameover: `Score: ${g.score}\n${g.newHigh ? 'NEW HIGH SCORE!' : `Best: ${storage.high()}`}\nPress R or tap to play again`, playing: '' };
    this.overlayShade.setVisible(g.state !== 'playing' && g.state !== 'start').setAlpha(g.state === 'gameover' ? .7 : .55);
    this.gameOverPanel.setVisible(g.state === 'gameover');
    this.overlay.setText(messages[g.state]).setVisible(g.state !== 'playing' && g.state !== 'start');
    const titleBob = g.state === 'start' && !window.matchMedia('(prefers-reduced-motion: reduce)').matches ? Math.sin(this.titleTime / 21) * 5 : 0;
    this.screenHeading.setVisible(g.state === 'gameover').setText(g.state === 'start' ? 'MONKEY GAME' : 'GAME OVER').setColor(g.state === 'start' ? '#ffd700' : '#ff4444').setY(152 + titleBob);
    this.hearts.setVisible(g.state !== 'start'); this.shadow.setVisible(g.state !== 'start');
    this.overlay.setY(g.state === 'playing' || g.state === 'paused' ? 200 : 240);
    this.overlay.setFontSize(g.state === 'paused' ? 30 : 22);
    if (g.state !== this.lastState) { this.tweens.killTweensOf(this.overlay); if (g.state !== 'playing' && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) this.overlay.setAlpha(0), this.tweens.add({ targets: this.overlay, alpha: 1, duration: 180 }); else this.overlay.setAlpha(1); this.lastState = g.state; }
    const snapshot = { state: g.state, score: g.score, lives: g.lives, level: levelIndex(g.score) + 1, best: storage.high(), muted: this.muted };
    const key = JSON.stringify(snapshot); if (key !== this.lastSnapshot) { this.lastSnapshot = key; this.game.canvas.dataset.state = g.state; this.publish(snapshot); }
  }
}
function App() {
  const mount = useRef<HTMLDivElement>(null); const scene = useRef<Runner | null>(null);
  const timer = useRef<number | null>(null), locked = useRef(false), dialogOpen = useRef(false);
  const [leaving,setLeaving] = useState(false);
  const [reduced,setReduced] = useState(() => { try { return localStorage.getItem('monkeyGame_reducedMotion') === 'true' || matchMedia('(prefers-reduced-motion: reduce)').matches; } catch { return matchMedia('(prefers-reduced-motion: reduce)').matches; } });
  const reducedRef = useRef(reduced); reducedRef.current = reduced;
  const [snapshot, setSnapshot] = useState<Snapshot>({ state: 'start', score: 0, lives: 3, level: 1, best: storage.high(), muted: storage.muted() });
  const requestStart = useCallback(() => { if (locked.current || dialogOpen.current) return; locked.current = true; scene.current?.prepareStart(); setLeaving(true); timer.current = window.setTimeout(() => { scene.current?.start(); setLeaving(false); locked.current = false; }, reducedRef.current ? 0 : 420); }, []);
  const onDialog = useCallback((open: boolean) => { dialogOpen.current = open; scene.current?.setMenuBlocked(open); }, []);
  useEffect(() => { const runner = new Runner(setSnapshot, requestStart); scene.current = runner;
    const game = new Phaser.Game({ type: Phaser.AUTO, width: 800, height: 400, parent: mount.current!, scene: runner, scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH }, input: { touch: { capture: true } } });
    return () => { if (timer.current !== null) clearTimeout(timer.current); scene.current = null; game.destroy(true); };
  }, [requestStart]);
  useEffect(() => { if (scene.current?.scene?.isActive()) scene.current.setMotion(reduced); }, [reduced, snapshot.state]);
  useEffect(() => { if (snapshot.state !== 'start') { const id = requestAnimationFrame(() => scene.current?.scale?.refresh()); return () => cancelAnimationFrame(id); } }, [snapshot.state]);
  const controls: Controller = { pause: () => scene.current?.pause(), mute: () => scene.current?.mute(), fullscreen: () => { void scene.current?.fullscreen(); } };
  return <main className={snapshot.state === 'start' ? 'menu-active' : ''}><h1 hidden={snapshot.state === 'start'}>🐒 MONKEY GAME 🍌</h1><div className="game" ref={mount} aria-label="Monkey Game canvas"/>{snapshot.state === 'start' ? <Menu best={snapshot.best} muted={snapshot.muted} reduced={reduced} leaving={leaving} onPlay={requestStart} onMute={controls.mute} onMotion={value => { try { localStorage.setItem('monkeyGame_reducedMotion',String(value)); } catch { /* unavailable */ } setReduced(value || matchMedia('(prefers-reduced-motion: reduce)').matches); }} onFullscreen={controls.fullscreen} onReset={() => scene.current?.clearBest() ?? false} onDialog={onDialog}/> : <><div className="stats"><span>Score <b>{snapshot.score}</b></span><span>Best <b>{snapshot.best}</b></span><span>Level <b>{snapshot.level}</b></span><button onClick={controls.pause} aria-label={snapshot.state === 'paused' ? 'Resume game' : 'Pause game'}>{snapshot.state === 'paused' ? '▶' : '⏸'}</button><button onClick={controls.mute} aria-label={snapshot.muted ? 'Unmute sound' : 'Mute sound'} aria-pressed={snapshot.muted}>{snapshot.muted ? '🔇' : '🔊'}</button><button onClick={controls.fullscreen} aria-label="Toggle fullscreen">⛶</button>{snapshot.state === 'gameover' && <button onClick={() => scene.current?.returnToMenu()}>Main menu</button>}</div><p className="instructions">Space/↑/W: jump twice · ↓/S: duck or fast-fall · P: pause · R: restart · F: fullscreen · M: mute</p><p className="instructions">Touch: tap to jump twice · swipe down to duck · use ⏸ to pause</p></>}</main>;
}
createRoot(document.getElementById('root')!).render(<App />);
