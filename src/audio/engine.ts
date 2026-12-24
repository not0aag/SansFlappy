export class AudioEngine {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private droneNodes: AudioNode[] = [];
  private musicTimer: number | null = null;
  musicLevel = 0.45;
  sfxLevel = 0.7;
  private started = false;

  async unlock(): Promise<void> {
    if (!this.ctx) {
      const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new Ctor();
      this.master = this.ctx.createGain();
      this.musicGain = this.ctx.createGain();
      this.sfxGain = this.ctx.createGain();
      this.musicGain.connect(this.master);
      this.sfxGain.connect(this.master);
      this.master.connect(this.ctx.destination);
      this.applyLevels();
    }
    if (this.ctx.state === "suspended") await this.ctx.resume();
  }

  setLevels(music: number, sfx: number): void {
    this.musicLevel = music;
    this.sfxLevel = sfx;
    this.applyLevels();
  }

  private applyLevels(): void {
    if (this.musicGain) this.musicGain.gain.value = this.musicLevel;
    if (this.sfxGain) this.sfxGain.gain.value = this.sfxLevel;
  }

  startAmbient(night = false): void {
    if (!this.ctx || !this.musicGain || this.started) return;
    this.started = true;
    const ctx = this.ctx;
    const base = night ? 110 : 130.8;
    const freqs = [base, base * 1.5, base * 2.002];
    for (const freq of freqs) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const filter = ctx.createBiquadFilter();
      osc.type = "sawtooth";
      osc.frequency.value = freq;
      filter.type = "lowpass";
      filter.frequency.value = night ? 420 : 680;
      gain.gain.value = 0.035;
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.musicGain);
      osc.start();
      this.droneNodes.push(osc, gain, filter);
    }
    this.schedulePercussion();
  }

  stopAmbient(): void {
    for (const node of this.droneNodes) {
      if ("stop" in node && typeof node.stop === "function") {
        try {
          node.stop();
        } catch {
          /* already stopped */
        }
      }
      node.disconnect();
    }
    this.droneNodes = [];
    this.started = false;
    if (this.musicTimer !== null) {
      window.clearTimeout(this.musicTimer);
      this.musicTimer = null;
    }
  }

  private schedulePercussion(): void {
    if (!this.ctx || !this.musicGain || !this.started) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const buffer = ctx.createBuffer(1, ctx.sampleRate * 0.08, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i += 1) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
    }
    const src = ctx.createBufferSource();
    const gain = ctx.createGain();
    const filter = ctx.createBiquadFilter();
    src.buffer = buffer;
    filter.type = "bandpass";
    filter.frequency.value = 180;
    gain.gain.value = 0.08;
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.musicGain);
    src.start(now);
    this.musicTimer = window.setTimeout(() => this.schedulePercussion(), 1400 + Math.random() * 900);
  }

  flap(): void {
    this.tone(420, 0.07, "triangle", 0.08);
  }

  collect(): void {
    this.tone(660, 0.09, "sine", 0.1);
    this.tone(880, 0.12, "sine", 0.06, 0.05);
  }

  wrong(): void {
    this.tone(160, 0.18, "sawtooth", 0.08);
  }

  complete(): void {
    this.tone(523, 0.12, "sine", 0.09);
    this.tone(659, 0.14, "sine", 0.08, 0.08);
    this.tone(784, 0.2, "sine", 0.08, 0.16);
  }

  crash(): void {
    this.tone(90, 0.28, "square", 0.07);
  }

  speak(text: string): void {
    if (!("speechSynthesis" in window)) return;
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = "hi-IN";
    utter.rate = 0.85;
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(utter);
  }

  private tone(
    freq: number,
    dur: number,
    type: OscillatorType,
    volume: number,
    delay = 0,
  ): void {
    if (!this.ctx || !this.sfxGain) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    const t = this.ctx.currentTime + delay;
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(volume, t + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }
}
