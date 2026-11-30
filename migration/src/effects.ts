import Phaser from 'phaser';
import type { Game, PowerType } from './game';

type Spark = { x: number; y: number; vx: number; vy: number; life: number; decay: number; size: number; color: number };
const mod = (n: number, d: number) => ((n % d) + d) % d;

/** Visual-only layers. All timings advance with fixed simulation updates. */
export class Effects {
  private mid: Phaser.GameObjects.Graphics; private near: Phaser.GameObjects.Graphics; private particles: Phaser.GameObjects.Graphics;
  private leaves = Array.from({ length: 16 }, () => ({ x: Math.random() * 800, y: Math.random() * 320, size: 4 + Math.random() * 4, speed: .5 + Math.random() * .9, phase: Math.random() * 6 }));
  private sparks: Spark[] = Array.from({ length: 96 }, () => ({ x: 0, y: 0, vx: 0, vy: 0, life: 0, decay: 0, size: 0, color: 0 }));
  private scroll = 0; private t = 0; private flash = 0; private squash = 0; private spin = 0;
  private scoreTexts: { text: Phaser.GameObjects.Text; life: number }[] = [];
  private vignette: Phaser.GameObjects.Image; private shafts: Phaser.GameObjects.Image[] = [];
  private banner: Phaser.GameObjects.Text; private bannerTimer = 0;
  private advanced: Phaser.GameObjects.Graphics; private hud: Phaser.GameObjects.Text; private powerIcons: Phaser.GameObjects.Text[] = [];
  private reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  private motionPreference = false;
  setReducedMotion(value: boolean) { this.motionPreference = value; }
  private get reduce() { return this.motionPreference || this.reduced.matches; }
  constructor(private scene: Phaser.Scene) {
    this.mid = scene.add.graphics().setDepth(.5); this.near = scene.add.graphics().setDepth(4); this.particles = scene.add.graphics().setDepth(4.1);
    this.advanced = scene.add.graphics().setDepth(3.5);
    this.hud = scene.add.text(10, 10, '', { font: 'bold 17px Arial', color: '#ffffff', stroke: '#000000', strokeThickness: 4 }).setDepth(5);
    const vignette = scene.textures.createCanvas('jungle-vignette', 800, 400)!;
    const vc = vignette.context, vg = vc.createRadialGradient(400, 200, 140, 400, 200, 520);
    vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,.35)'); vc.fillStyle = vg; vc.fillRect(0, 0, 800, 400); vignette.refresh();
    this.vignette = scene.add.image(400, 200, 'jungle-vignette').setDepth(4.05);
    const beam = scene.textures.createCanvas('jungle-beam', 220, 320)!;
    const bc = beam.context, bg = bc.createLinearGradient(0, 0, 0, 320);
    bg.addColorStop(0, 'rgba(255,240,170,.12)'); bg.addColorStop(1, 'rgba(255,240,170,0)'); bc.fillStyle = bg;
    bc.beginPath(); bc.moveTo(150, 0); bc.lineTo(210, 0); bc.lineTo(110, 320); bc.lineTo(0, 320); bc.fill(); beam.refresh();
    this.shafts = [0,1,2].map(i => scene.add.image(150 + i * 280, 0, 'jungle-beam').setOrigin(.7, 0).setDepth(.6).setBlendMode(Phaser.BlendModes.ADD));
    this.banner = scene.add.text(400, 120, '', { font: 'bold 68px Arial', color: '#ffd700', stroke: '#5a3a00', strokeThickness: 7 }).setOrigin(.5).setDepth(5).setVisible(false);
  }
  reset() { this.scroll = 0; this.t = 0; this.flash = 0; this.squash = 0; this.spin = 0; this.bannerTimer = 0; this.banner.setVisible(false); this.scene.tweens.killTweensOf(this.scene.cameras.main); this.scene.cameras.main.setZoom(1); this.sparks.forEach(p => p.life = 0); this.scoreTexts.forEach(p => p.text.destroy()); this.scoreTexts = []; }
  burst(x: number, y: number, kind: 'gold' | 'dust', count = 12) {
    for (let i = 0; i < count; i++) {
      const p = this.sparks.find(s => s.life <= 0); if (!p) break;
      const angle = kind === 'gold' ? Math.PI * 2 * i / count : Math.PI + (Math.random() - .5) * 1.2;
      const speed = 1.5 + Math.random() * 3;
      Object.assign(p, { x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed - 1.5, life: 1, decay: .025 + Math.random() * .02, size: 3 + Math.random() * 4, color: kind === 'gold' ? (i % 2 ? 0xffd700 : 0xfff176) : 0xa89268 });
    }
  }
  collect(x: number, y: number, points: number) {
    this.burst(x, y, 'gold', points === 5 ? 16 : 9);
    const text = this.scene.add.text(x, y - 20, `+${points}`, { font: 'bold 22px Arial', color: '#ffd700', stroke: '#503000', strokeThickness: 3 }).setOrigin(.5).setDepth(4.2);
    this.scoreTexts.push({ text, life: 55 });
  }
  power(x: number, y: number, type: PowerType) { this.burst(x, y, 'gold', 16); this.label(x, y, ({shield:'SHIELD!',magnet:'MAGNET!',x2:'DOUBLE POINTS!',heart:'+1 LIFE!'})[type]); }
  expired(x: number, y: number, type: PowerType) { this.label(x, y, type === 'magnet' ? 'MAGNET ENDED' : 'DOUBLE POINTS ENDED'); }
  shieldBreak(x: number, y: number) { this.burst(x, y, 'gold', 18); this.label(110, y - 20, 'SHIELD!'); }
  private label(x: number, y: number, value: string) {
    const text = this.scene.add.text(x, y - 20, value, {font:'bold 22px Arial',color:'#ffffff',stroke:'#503000',strokeThickness:3}).setOrigin(.5).setDepth(4.2);
    this.scoreTexts.push({text, life:55});
  }
  hit(x: number, y: number) { this.burst(x, y, 'dust', 14); this.flash = 1; if (!this.reduce) this.scene.cameras.main.shake(300, .004); }
  levelUp(level: number) {
    this.burst(400, 200, 'gold', 20);
    this.bannerTimer = 100; this.banner.setText(`LEVEL ${level}`).setVisible(true);
    if (!this.reduce) this.scene.tweens.add({ targets: this.scene.cameras.main, zoom: 1.03, duration: 120, yoyo: true });
  }
  land() { this.squash = 1; this.burst(110, 318, 'dust', 8); }
  jump(second: boolean, feetY: number) { this.burst(110, feetY, second ? 'gold' : 'dust', second ? 10 : 6); }
  update(g: Game, idle = false) {
    this.t++; this.scroll += idle ? 1.5 : g.speed;
    if (!idle && g.player.grounded && g.ticks % 7 === 0) this.burst(90, 318, 'dust', 2);
    if (this.bannerTimer > 0) { const p = --this.bannerTimer / 100; const opacity = p > .85 ? (1-p)/.15 : p < .25 ? p/.25 : 1; this.banner.setAlpha(opacity).setScale(this.reduce ? 1 : .8 + .2 * opacity).setVisible(this.bannerTimer > 0); }
    if (g.player.jumps >= 2 && !g.player.grounded) this.spin += .32; else if (g.player.grounded) this.spin = 0;
    for (const l of this.leaves) { l.x -= g.speed * .9 + l.speed; l.y += .5 + Math.sin(this.t * .04 + l.phase) * .4; if (l.x < -20 || l.y > 330) { l.x = 820; l.y = Math.random() * 210 - 10; } }
    for (const p of this.sparks) if (p.life > 0) { p.x += p.vx; p.y += p.vy; p.vy += .12; p.vx *= .97; p.life -= p.decay; }
    for (let i = this.scoreTexts.length - 1; i >= 0; i--) { const s = this.scoreTexts[i]; s.text.y -= 1.6; s.text.setAlpha(Math.max(0, --s.life / 55)); if (s.life <= 0) { s.text.destroy(); this.scoreTexts.splice(i, 1); } }
  }
  decayImpact() { this.flash *= .92; this.squash *= .82; }
  transform(monkey: Phaser.GameObjects.Image, g: Game) {
    const air = !g.player.grounded;
    const sy = 1 + (air ? Math.min(Math.abs(g.player.vy) * .012, .16) : 0) - this.squash * .22 - (g.ducking ? .36 : 0);
    monkey.setScale(68 / 300 * (g.ducking ? 1.2 : 1 / sy), 68 / 300 * sy);
    const tilt = this.reduce ? 0 : (air ? g.player.vy * .018 : g.ducking ? 0 : .05 + Math.sin(g.ticks * .35) * .02);
    const spin = this.reduce ? 0 : this.spin;
    // Rotate the feet about the original 34px center, then apply the body tilt.
    const dx = -34 * Math.sin(spin), dy = 34 * (Math.cos(spin) - 1);
    monkey.setPosition(110 + dx * Math.cos(tilt) - dy * Math.sin(tilt), g.player.y + 68 + dx * Math.sin(tilt) + dy * Math.cos(tilt));
    monkey.setRotation(tilt + spin);
  }
  draw(g: Game) {
    const mid = this.mid.clear(), near = this.near.clear(), particles = this.particles.clear();
    const advanced = this.advanced.clear();
    for (const o of g.stones) if (o.type === 'bird') {
      const flap = Math.sin(g.ticks * .35 + (o.ph ?? 0)), x = o.x, y = o.y + o.h / 2 + flap * 3;
      advanced.fillStyle(0xc0392b).fillEllipse(x, y, 40, 22).fillStyle(0xe74c3c).fillCircle(x - 17, y - 3, 8);
      advanced.fillStyle(0xf1c40f).fillTriangle(x - 24, y - 3, x - 33, y, x - 24, y + 2);
      advanced.fillStyle(0xffffff).fillCircle(x - 19, y - 5, 2.2).fillStyle(0x922b21).fillTriangle(x - 4, y - 2, x + 7, y - 4 - 24 * flap, x + 18, y - 2);
    }
    if (g.shield) advanced.lineStyle(3,0x7fd4ff,.8).strokeCircle(110,g.player.y+34,46 + Math.sin(g.ticks*.15)*2);
    if (g.magnet > 0) { advanced.lineStyle(2,0xff6b6b,.45).strokeCircle(110,g.player.y+34,70 + Math.sin(g.ticks*.1)*6); if (!this.reduce && g.ticks % 6 < 3) for (const f of g.foods) if (Math.hypot(110-f.x,g.player.y+34-f.y)<260) advanced.lineStyle(1,0xffd700,.35).lineBetween(f.x,f.y,f.x+8,f.y); }
    const icons: Record<PowerType,string> = {shield:'🛡️',magnet:'🧲',x2:'⭐',heart:'❤️'};
    while (this.powerIcons.length < g.powerups.length) this.powerIcons.push(this.scene.add.text(0,0,'',{font:'26px Arial'}).setOrigin(.5).setDepth(3.6));
    this.powerIcons.forEach((icon,i) => { const p=g.powerups[i]; icon.setVisible(!!p); if (p) { const y=p.y+Math.sin(p.bob)*6; advanced.fillStyle(0xffdd55,.28).fillCircle(p.x,y,24+Math.sin(p.bob*2)*2); icon.setText(icons[p.type]).setPosition(p.x,y); } });
    const buffs = [g.shield ? '🛡️' : '', g.magnet > 0 ? `🧲 ${Math.ceil(g.magnet/60)}s` : '', g.x2 > 0 ? `⭐ ${Math.ceil(g.x2/60)}s` : ''].filter(Boolean).join('  ');
    const combo = g.combo >= 3 ? `COMBO ${g.combo}  x${Math.min(4,1+Math.floor(g.combo/5))}` : '';
    this.hud.setText([buffs,combo].filter(Boolean).join('\n'));
    for (let i = 0; i < 6; i++) {
      const x = mod(i * 150 - this.scroll * .55, 1000) - 100, sw = Math.sin(this.t * .03 + i) * 12;
      mid.fillStyle(0x071d0a, .56).fillRect(x, 0, 30 + i % 3 * 6, 320);
      mid.lineStyle(3, 0x286e2d, .85).beginPath().moveTo(x + 15, 0).lineTo(x + 15 + sw * .3, 75 + i % 3 * 12).lineTo(x + 15 + sw, 150 + i % 3 * 25).strokePath();
      mid.fillStyle(0x46963c, .9).fillEllipse(x + 15 + sw, 155 + i % 3 * 25, 12, 20);
    }
    this.shafts.forEach((shaft, i) => shaft.setPosition(150 + i * 280 + Math.sin(this.t * .008 + i * 2) * 40, 0).setAlpha(.65 + .3 * Math.sin(this.t * .02 + i)));
    near.lineStyle(2, 0x78dc64, .4);
    for (let i = 0; i < 26; i++) { const x = mod(i * 32 - this.scroll * 1.1, 840) - 20, sw = Math.sin(this.t * .08 + i * 32) * 2; near.beginPath().moveTo(x, 321).lineTo(x + sw * 2 + 3, 305 - i % 8).strokePath(); }
    near.fillStyle(0xffffff, .07); for (let i = 0; i < 10; i++) near.fillRect(mod(i * 90 - this.scroll * 1.1, 890) - 45, 334 + i % 3 * 18, 40, 2);
    near.fillStyle(0x78be46, .8); for (const l of this.leaves) near.fillEllipse(l.x, l.y, l.size * 2, l.size);
    near.fillStyle(0x081c0a, .88); for (let i = 0; i < 5; i++) { near.fillEllipse(i * 17, 390 - i * 12 + Math.sin(this.t * .025 + i) * 4, 150, 18); near.fillEllipse(800 - i * 17, 390 - i * 12 + Math.sin(this.t * .025 + i) * 4, 150, 18); }
    const level = g.score >= 110 ? 5 : g.score >= 80 ? 4 : g.score >= 55 ? 3 : 0;
    if (level) near.fillStyle([0,0,0,0xffaa3c,0xff7828,0x783ca0][level], [.0,.0,.0,.06,.10,.14][level]).fillRect(0, 0, 800, 400);
    if (g.speed >= 8 && !this.reduce) { near.lineStyle(1.5, 0xffffff, Math.min(.22, (g.speed - 8) * .04)); for (let i = 0; i < 7; i++) { const y = 30 + (i * 47 + this.t * 3) % 280, x = mod(i * 131 - this.t * g.speed * 2.2, 920) - 60; near.beginPath().moveTo(x,y).lineTo(x + 40 + g.speed * 3,y).strokePath(); } }
    if (this.flash > .02) near.fillStyle(0xff1e1e, this.flash * (this.reduce ? .09 : .3)).fillRect(0,0,800,400);
    for (const p of this.sparks) if (p.life > 0) particles.fillStyle(p.color, Math.max(0,p.life)).fillCircle(p.x,p.y,p.size * p.life);
  }
}
