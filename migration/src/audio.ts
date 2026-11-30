type Sound = 'jump' | 'banana' | 'bunch' | 'hit' | 'milestone' | 'level' | 'gameover';
type Tone = { freq: number; end?: number; type?: OscillatorType; gain?: number; duration?: number };

/** Original synthesized effects, with lazy unlock and cancellable sequences. */
export class AudioEffects {
  private context: AudioContext | null = null;
  private pending = new Set<ReturnType<typeof setTimeout>>();
  private active = new Set<AudioScheduledSourceNode>();
  private muted = false;
  constructor(private makeContext: () => AudioContext = () => {
    const Audio = window.AudioContext || (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Audio) throw new Error('Web Audio unavailable');
    return new Audio();
  }) {}
  unlock() { if (this.muted) return; try { this.context ??= this.makeContext(); if (this.context.state === 'suspended') void this.context.resume().catch(() => {}); } catch { /* unavailable */ } }
  setMuted(value: boolean) { this.muted = value; if (value) this.cancel(); }
  private cancel() { this.pending.forEach(clearTimeout); this.pending.clear(); this.active.forEach(node => { try { node.stop(); } catch { /* already stopped */ } }); this.active.clear(); }
  private later(fn: () => void, delay: number) { const id = setTimeout(() => { this.pending.delete(id); if (!this.muted) fn(); }, delay); this.pending.add(id); }
  private tone({freq, end, type = 'sine', gain = .2, duration = .15}: Tone) {
    if (this.muted) return; this.unlock(); const c = this.context; if (!c) return;
    try {
      const osc = c.createOscillator(), volume = c.createGain(), now = c.currentTime;
      osc.type = type; osc.frequency.setValueAtTime(freq, now); if (end) osc.frequency.exponentialRampToValueAtTime(end, now + duration);
      volume.gain.setValueAtTime(.001, now); volume.gain.linearRampToValueAtTime(gain, now + .01); volume.gain.exponentialRampToValueAtTime(.001, now + duration);
      osc.connect(volume).connect(c.destination); this.active.add(osc); osc.onended = () => { this.active.delete(osc); osc.disconnect(); volume.disconnect(); };
      osc.start(now); osc.stop(now + duration);
    } catch { /* audio may be blocked by the browser */ }
  }
  private noise() {
    this.unlock(); const c = this.context; if (!c || this.muted) return;
    try { const buffer = c.createBuffer(1, Math.floor(c.sampleRate * .15), c.sampleRate), data = buffer.getChannelData(0); for (let i=0;i<data.length;i++) data[i]=Math.random()*2-1;
      const source = c.createBufferSource(), filter = c.createBiquadFilter(), volume = c.createGain(); source.buffer=buffer; filter.type='bandpass'; filter.frequency.value=300;
      volume.gain.setValueAtTime(.35,c.currentTime); volume.gain.exponentialRampToValueAtTime(.001,c.currentTime+.15); source.connect(filter).connect(volume).connect(c.destination);
      this.active.add(source); source.onended=()=>{this.active.delete(source); source.disconnect(); filter.disconnect(); volume.disconnect();}; source.start();
    } catch { /* audio may be blocked */ }
  }
  play(sound: Sound) {
    if (this.muted) return;
    if (sound === 'jump') this.tone({freq:300,end:600,gain:.15,duration:.12});
    if (sound === 'banana') this.tone({type:'triangle',freq:523,end:1046,gain:.25,duration:.14});
    if (sound === 'bunch') { this.tone({type:'triangle',freq:659,end:1318,gain:.28,duration:.1}); this.later(() => this.tone({type:'triangle',freq:784,end:1568,gain:.22,duration:.12}),80); }
    if (sound === 'hit') { this.noise(); this.tone({type:'sawtooth',freq:220,end:60,gain:.3,duration:.22}); }
    const sequences = { milestone: [523,659,784], level: [523,659,784,1047], gameover: [392,330,262,196] };
    if (sound === 'milestone' || sound === 'level' || sound === 'gameover') sequences[sound].forEach((freq,i) => this.later(() => this.tone({type:sound === 'milestone' ? 'square' : 'triangle',freq,gain:.16,duration:.2}), i * (sound === 'gameover' ? 120 : 100)));
  }
  newHighScore() { this.later(() => this.play('level'), 500); }
  reset() { this.cancel(); }
  dispose() { this.cancel(); if (this.context) { void this.context.close().catch(() => {}); this.context = null; } }
}
