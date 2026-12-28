import type { EngineVisualEvent } from '../engine/matchEngine';

export class SoundEngine {
  private ctx: AudioContext | null = null;
  private crowdGain: GainNode | null = null;
  private crowdFilter: BiquadFilterNode | null = null;
  private bgmTimer: number | null = null;
  private bgmStep = 0;

  muted = false;
  bgmEnabled = true;
  private overdriveMode = false;

  unlock(): void {
    if (typeof window === 'undefined') return;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.setupCrowdNoise();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
  }

  setMuted(m: boolean): void {
    this.muted = m;
    if (this.crowdGain && this.ctx) {
      this.crowdGain.gain.setTargetAtTime(m ? 0 : 0.025, this.ctx.currentTime, 0.08);
    }
  }

  dispose(): void {
    this.stopBgm();
    this.muted = true;
    // Closing the context also releases the looping crowd source and its audio buffer.
    if (this.ctx && this.ctx.state !== 'closed') void this.ctx.close();
    this.ctx = null;
    this.crowdFilter = null;
    this.crowdGain = null;
  }

  toggleMute(): boolean {
    this.setMuted(!this.muted);
    return this.muted;
  }

  toggleBgm(): boolean {
    this.bgmEnabled = !this.bgmEnabled;
    if (!this.bgmEnabled) this.stopBgm();
    else this.startBgm();
    return this.bgmEnabled;
  }

  setOverdriveMode(active: boolean): void {
    this.overdriveMode = active;
  }

  private setupCrowdNoise(): void {
    if (!this.ctx) return;
    const bufferSize = this.ctx.sampleRate * 2;
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let lastOut = 0;
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1;
      data[i] = (lastOut + 0.04 * white) / 1.04;
      lastOut = data[i];
      data[i] *= 2.5;
    }
    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;
    noise.loop = true;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 540;
    filter.Q.value = 0.85;

    const gain = this.ctx.createGain();
    gain.gain.value = 0.02;

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    noise.start();

    this.crowdFilter = filter;
    this.crowdGain = gain;
  }

  updateCrowdExcitement(level: number): void {
    if (!this.ctx || !this.crowdGain || !this.crowdFilter || this.muted) return;
    const c = Math.max(0, Math.min(1, level));
    this.crowdGain.gain.setTargetAtTime(0.018 + c * 0.075, this.ctx.currentTime, 0.12);
    this.crowdFilter.frequency.setTargetAtTime(480 + c * 740, this.ctx.currentTime, 0.12);
  }

  startBgm(): void {
    if (!this.bgmEnabled || this.bgmTimer !== null || typeof window === 'undefined') return;
    // Funky Streetball Arcade Hip-Hop 16-bit Groove!
    const bass = [98.0, 0, 98.0, 116.5, 130.8, 0, 146.8, 116.5];
    const lead = [
      392.0, 0, 466.2, 523.3, 0, 587.3, 523.3, 466.2,
      392.0, 0, 349.2, 392.0, 523.3, 0, 587.3, 698.5,
    ];
    this.bgmTimer = window.setInterval(() => {
      if (this.muted || !this.bgmEnabled || !this.ctx || this.ctx.state !== 'running') return;
      const mult = this.overdriveMode ? 1.122 : 1;
      const b = bass[this.bgmStep % bass.length] * mult;
      const l = lead[this.bgmStep % lead.length] * mult;
      if (b > 0) this.playTone(b, 0.12, 'triangle', 0.065);
      if (l > 0) this.playTone(l, 0.09, 'square', this.overdriveMode ? 0.032 : 0.022);
      // Crispy hi-hat tick on odd steps
      if (this.bgmStep % 2 === 1) this.playNoiseBurst(0.03, 4200, 0.025);
      this.bgmStep++;
    }, 148);
  }

  stopBgm(): void {
    if (this.bgmTimer !== null && typeof window !== 'undefined') {
      window.clearInterval(this.bgmTimer);
      this.bgmTimer = null;
    }
  }

  handleEvents(events: EngineVisualEvent[]): void {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
    for (const ev of events) {
      switch (ev.type) {
        case 'dribble_bounce':
          this.playBounce();
          break;
        case 'shot_release':
          this.playTone(ev.skill ? 520 : 340, 0.12, 'sine', 0.08);
          if (ev.skill) this.playTone(760, 0.18, 'triangle', 0.09, 0.04);
          break;
        case 'dunk_slam':
          this.playDunkSlam(ev.impact);
          break;
        case 'swish':
          this.playSwish(ev.points === 3 || ev.isOnFire);
          break;
        case 'rim_clang':
          this.playRimClang();
          break;
        case 'block_swat':
          this.playBlockSwat();
          break;
        case 'ankle_broken':
          this.playAnkleBreak();
          break;
        case 'steal':
          this.playNoiseBurst(0.08, 1800, 0.12);
          break;
        case 'buzzer':
          this.playArenaBuzzer(ev.kind === 'final' ? 0.65 : 0.35);
          break;
        case 'overdrive':
          this.playOverdriveChord();
          break;
        case 'clutch_trigger':
          this.playTone(330, 0.15, 'sine', 0.11);
          this.playTone(494, 0.2, 'sine', 0.1, 0.06);
          break;
        case 'clutch_resolve':
          this.playTone(587, 0.09, 'square', 0.09);
          this.playTone(880, 0.16, 'square', 0.09, 0.06);
          break;
        default:
          break;
      }
    }
  }

  private playBounce(): void {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(145, now);
    osc.frequency.exponentialRampToValueAtTime(55, now + 0.08);
    g.gain.setValueAtTime(0.11, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    osc.connect(g);
    g.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.1);
  }

  private playDunkSlam(impact?: string): void {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(195, now);
    osc.frequency.exponentialRampToValueAtTime(30, now + 0.34);
    g.gain.setValueAtTime(0.3, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.36);
    osc.connect(g);
    g.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.38);

    // Extra iconic audio layer per outrageous impact!
    if (impact === 'shatter_glass') {
      // Shimmering glass shatter crash!
      this.playNoiseBurst(0.42, 4800, 0.24);
      [1800, 2400, 3100, 1450].forEach((f, i) => this.playTone(f, 0.14, 'triangle', 0.08, i * 0.035));
    } else if (impact === 'lightning_strike') {
      this.playNoiseBurst(0.55, 650, 0.26);
      this.playTone(1320, 0.2, 'sawtooth', 0.12);
    } else if (impact === 'blackhole_vortex') {
      this.playTone(90, 0.4, 'sine', 0.2);
      this.playTone(620, 0.28, 'triangle', 0.1, 0.05);
    }

    this.playTone(680, 0.22, 'triangle', 0.14);
    this.playNoiseBurst(0.75, 1100, 0.2);
    [523.3, 659.3, 784.0].forEach((f, i) => this.playTone(f, 0.18, 'square', 0.07, 0.08 + i * 0.07));
  }

  private playSwish(big: boolean): void {
    this.playNoiseBurst(0.18, 2800, 0.16);
    if (big) {
      this.playNoiseBurst(0.55, 1100, 0.16);
      this.playTone(587.3, 0.16, 'square', 0.08, 0.05);
      this.playTone(880.0, 0.22, 'square', 0.09, 0.12);
    } else {
      this.playTone(659.3, 0.14, 'triangle', 0.08, 0.04);
    }
  }

  private playRimClang(): void {
    this.playTone(820, 0.26, 'triangle', 0.18);
    this.playTone(1240, 0.18, 'square', 0.07);
  }

  private playBlockSwat(): void {
    this.playNoiseBurst(0.14, 1500, 0.24);
    this.playTone(210, 0.15, 'sawtooth', 0.16);
    this.playTone(920, 0.16, 'sine', 0.1, 0.04);
  }

  private playAnkleBreak(): void {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(760, now);
    osc.frequency.exponentialRampToValueAtTime(160, now + 0.22);
    g.gain.setValueAtTime(0.14, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    osc.connect(g);
    g.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.25);
  }

  private playArenaBuzzer(dur: number): void {
    this.playTone(116.5, dur, 'sawtooth', 0.16);
    this.playTone(123.5, dur, 'sawtooth', 0.14);
  }

  private playOverdriveChord(): void {
    [440, 554.4, 659.3, 880].forEach((f, i) => this.playTone(f, 0.35, 'sawtooth', 0.08, i * 0.04));
  }

  private playTone(freq: number, dur: number, type: OscillatorType, vol: number, delay = 0): void {
    if (!this.ctx) return;
    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    g.gain.setValueAtTime(vol, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + dur);
    osc.connect(g);
    g.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  private playNoiseBurst(dur: number, freq: number, vol: number): void {
    if (!this.ctx) return;
    const bufferSize = Math.floor(this.ctx.sampleRate * dur);
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) data[i] = Math.random() * 2 - 1;

    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = freq;
    const g = this.ctx.createGain();
    const now = this.ctx.currentTime;
    g.gain.setValueAtTime(vol, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + dur);
    src.connect(filter);
    filter.connect(g);
    g.connect(this.ctx.destination);
    src.start(now);
  }
}
