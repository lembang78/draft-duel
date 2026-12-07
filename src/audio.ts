// WebAudio synth SFX — no audio files. Context is created lazily on the
// first user gesture (browser autoplay policy).

export class Sfx {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;

  /** Call from any user gesture so the context is allowed to start. */
  unlock(): void {
    if (!this.ctx) {
      const AC = window.AudioContext ??
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.25;
      this.master.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume();
  }

  private tone(freq: number, dur: number, type: OscillatorType = 'sine', vol = 0.5, slideTo?: number): void {
    if (!this.ctx || !this.master) return;
    const t0 = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo !== undefined) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
    g.gain.setValueAtTime(vol, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(g);
    g.connect(this.master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  private noise(dur: number, vol = 0.4, cutoff = 1200): void {
    if (!this.ctx || !this.master) return;
    const t0 = this.ctx.currentTime;
    const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = cutoff;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vol, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    src.connect(filter);
    filter.connect(g);
    g.connect(this.master);
    src.start(t0);
  }

  /** Card picked — crisp snap. */
  pick(): void {
    this.tone(520, 0.09, 'square', 0.25, 180);
    this.tone(780, 0.12, 'sine', 0.3);
  }

  /** Pick counters the rival's element — bright rising chime. */
  counter(): void {
    this.tone(880, 0.1, 'sine', 0.4);
    window.setTimeout(() => this.tone(1174, 0.12, 'sine', 0.4), 70);
    window.setTimeout(() => this.tone(1568, 0.2, 'sine', 0.4), 140);
  }

  /** Shot clock expired — low thud. */
  timeout(): void {
    this.noise(0.4, 0.6, 500);
    this.tone(140, 0.4, 'sawtooth', 0.5, 40);
  }

  /** Shot-clock ticks grow brighter and louder as time runs out. */
  tick(intensity: number, finalTick: boolean): void {
    this.tone(760 + intensity * 90, 0.06 + intensity * 0.01, 'square', 0.16 + intensity * 0.045);
    if (finalTick) this.tone(180, 0.12, 'sine', 0.28, 70);
  }

  /** A duel lane is revealed — short blip, pitch rises per lane. */
  reveal(lane: number): void {
    this.noise(0.08, 0.12, 1800);
    this.tone(320 + lane * 35, 0.18, 'triangle', 0.32, 640 + lane * 48);
    window.setTimeout(() => this.tone(720 + lane * 40, 0.1, 'sine', 0.24), 80);
  }

  /** Duel won — ascending arpeggio. */
  win(): void {
    [523, 659, 784, 1046].forEach((f, i) =>
      window.setTimeout(() => this.tone(f, 0.18, 'sine', 0.4), i * 90));
  }

  /** Duel lost or drawn — descending notes. */
  lose(): void {
    [392, 330, 262].forEach((f, i) =>
      window.setTimeout(() => this.tone(f, 0.22, 'triangle', 0.35), i * 120));
  }
}
