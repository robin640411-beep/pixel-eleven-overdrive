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
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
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
      this.crowdGain.gain.setTargetAtTime(m ? 0 : 0.03, this.ctx.currentTime, 0.08);
    }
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
      data[i] *= 2.8;
    }

    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;
    noise.loop = true;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 580;
    filter.Q.value = 0.85;

    const gain = this.ctx.createGain();
    gain.gain.value = 0.025;

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    noise.start();

    this.crowdFilter = filter;
    this.crowdGain = gain;
  }

  updateCrowdExcitement(dangerLevel: number): void {
    if (!this.ctx || !this.crowdGain || !this.crowdFilter || this.muted) return;
    const clamped = Math.max(0, Math.min(1, dangerLevel));
    const targetGain = 0.02 + clamped * 0.085;
    const targetFreq = 480 + clamped * 760;
    this.crowdGain.gain.setTargetAtTime(targetGain, this.ctx.currentTime, 0.12);
    this.crowdFilter.frequency.setTargetAtTime(targetFreq, this.ctx.currentTime, 0.12);
  }

  startBgm(): void {
    if (!this.bgmEnabled || this.bgmTimer !== null || typeof window === 'undefined') return;
    // Energetic 16-bit sports chiptune loop (C minor / Eb major arcade vibe)
    const bassNotes = [130.8, 130.8, 155.6, 174.6, 196.0, 174.6, 155.6, 146.8];
    const leadNotes = [
      523.3, 0, 622.3, 698.5, 784.0, 0, 698.5, 622.3,
      587.3, 0, 622.3, 698.5, 784.0, 932.3, 784.0, 0,
    ];

    this.bgmTimer = window.setInterval(() => {
      if (this.muted || !this.bgmEnabled || !this.ctx || this.ctx.state !== 'running') return;
      const mult = this.overdriveMode ? 1.122 : 1; // +2 semitones in Overdrive!
      const bass = bassNotes[this.bgmStep % bassNotes.length] * mult;
      const lead = leadNotes[this.bgmStep % leadNotes.length] * mult;

      this.playTone(bass, 0.11, 'triangle', 0.055);
      if (lead > 0) {
        this.playTone(lead, 0.09, 'square', this.overdriveMode ? 0.036 : 0.024);
      }
      this.bgmStep++;
    }, 155);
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
        case 'kick':
          this.playKick(ev.power, ev.skill !== null);
          break;
        case 'tackle':
          this.playNoiseBurst(0.11, ev.isSkill ? 950 : 620, ev.isSkill ? 0.16 : 0.09);
          break;
        case 'post_hit':
          this.playPostClang();
          break;
        case 'save':
          this.playTone(ev.isSkill ? 680 : 420, 0.16, 'triangle', 0.14);
          if (ev.isSkill) this.playTone(980, 0.22, 'sine', 0.12, 0.06);
          break;
        case 'goal':
          this.playGoalFanfare();
          break;
        case 'whistle':
          this.playWhistle(ev.kind === 'full' ? 0.55 : 0.28);
          break;
        case 'overdrive':
          this.playOverdriveChord();
          break;
        case 'clutch_trigger':
          this.playTone(320, 0.18, 'sine', 0.12);
          this.playTone(480, 0.22, 'sine', 0.1, 0.07);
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

  private playTone(
    freq: number,
    dur: number,
    type: OscillatorType,
    vol: number,
    delay = 0,
  ): void {
    if (!this.ctx) return;
    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  private playKick(power: number, isSkill: boolean): void {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = isSkill ? 'sawtooth' : 'sine';
    osc.frequency.setValueAtTime(isSkill ? 240 : 155, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + (isSkill ? 0.24 : 0.1));
    gain.gain.setValueAtTime(isSkill ? 0.24 : 0.12 + power * 0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + (isSkill ? 0.26 : 0.12));
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.28);

    if (isSkill) {
      this.playTone(520, 0.14, 'square', 0.08);
      this.playTone(780, 0.22, 'sawtooth', 0.07, 0.05);
    }
  }

  private playPostClang(): void {
    this.playTone(940, 0.35, 'triangle', 0.2);
    this.playTone(1410, 0.28, 'square', 0.08);
    this.playTone(620, 0.3, 'sine', 0.14);
  }

  private playWhistle(dur: number): void {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const lfo = this.ctx.createOscillator();
    const lfoGain = this.ctx.createGain();
    const gain = this.ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(2680, now);
    lfo.frequency.setValueAtTime(34, now); // pea-whistle trill!
    lfoGain.gain.setValueAtTime(110, now);

    lfo.connect(lfoGain);
    lfoGain.connect(osc.frequency);

    gain.gain.setValueAtTime(0.11, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);

    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    lfo.start(now);
    osc.stop(now + dur + 0.02);
    lfo.stop(now + dur + 0.02);
  }

  private playGoalFanfare(): void {
    // Crowd roar burst + stadium horn + joyful arcade arpeggio!
    this.playNoiseBurst(1.1, 1100, 0.22);
    this.playTone(261.6, 0.55, 'sawtooth', 0.11);
    this.playTone(329.6, 0.55, 'sawtooth', 0.09);
    const notes = [523.3, 659.3, 784.0, 1046.5];
    notes.forEach((f, idx) => {
      this.playTone(f, 0.22, 'square', 0.09, idx * 0.09);
    });
  }

  private playOverdriveChord(): void {
    [440, 554.4, 659.3, 880].forEach((f, idx) => {
      this.playTone(f, 0.36, 'sawtooth', 0.08, idx * 0.04);
    });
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
    const gain = this.ctx.createGain();
    const now = this.ctx.currentTime;
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    src.start(now);
  }
}
