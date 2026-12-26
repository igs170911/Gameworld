interface Note {
  readonly pitch: number;
  readonly at: number;
  readonly length: number;
}

const WIN_TUNE = [523, 659, 784, 1047, 784, 1047, 1319];

/** 全部用合成音，不用下載音檔。要等使用者點過畫面才能出聲 */
export class Sound {
  enabled = true;
  private context: AudioContext | null = null;

  unlock(): void {
    this.context ??= new AudioContext();
    if (this.context.state === 'suspended') void this.context.resume();
  }

  /** 紙牌拍在桌上 */
  slap(): void {
    this.noise(0, 0.07, 1400, 0.5);
    this.tones([{ pitch: 130, at: 0, length: 0.08 }], 0.16);
  }

  draw(): void {
    this.noise(0, 0.09, 3800, 0.16);
  }

  claim(): void {
    this.slap();
    this.tones([
      { pitch: 440, at: 0.03, length: 0.12 },
      { pitch: 660, at: 0.12, length: 0.18 },
    ]);
  }

  /** 摸家裡東西的小聲音 */
  make(noise: 'slap' | 'draw' | 'crunch' | 'pour' | 'click' | 'ring' | 'boom'): void {
    if (noise === 'slap') this.slap();
    else if (noise === 'draw') this.draw();
    else if (noise === 'crunch') for (const at of [0, 0.09, 0.2]) this.noise(at, 0.05, 2600, 0.5);
    else if (noise === 'pour') for (let i = 0; i < 9; i++) this.pour(i);
    else if (noise === 'click') this.noise(0, 0.03, 2000, 0.6);
    else if (noise === 'boom') for (const at of [0.1, 1.7, 3.3]) this.noise(at, 0.7, 180, 0.7);
    else
      this.tones([
        { pitch: 988, at: 0, length: 0.2 },
        { pitch: 1319, at: 0.1, length: 0.35 },
      ]);
  }

  /** 旋律加一串鞭炮 */
  win(): void {
    this.tones(WIN_TUNE.map((pitch, i) => ({ pitch, at: i * 0.13, length: 0.32 })));
    for (let i = 0; i < 26; i++) this.noise(0.3 + i * 0.07, 0.05, 900 + (i % 5) * 500, 0.35);
  }

  lose(): void {
    this.tones([392, 349, 294].map((pitch, i) => ({ pitch, at: i * 0.2, length: 0.34 })));
  }

  private pour(i: number): void {
    this.noise(0.3 + i * 0.09, 0.12, 700 + (i % 3) * 260, 0.22);
  }

  private tones(notes: readonly Note[], volume = 0.11): void {
    const { context } = this;
    if (!context || !this.enabled) return;
    for (const { pitch, at, length } of notes) {
      const start = context.currentTime + at;
      const oscillator = context.createOscillator();
      oscillator.type = 'triangle';
      oscillator.frequency.value = pitch;
      oscillator.connect(this.fade(context, start, length, volume));
      oscillator.start(start);
      oscillator.stop(start + length);
    }
  }

  private noise(at: number, length: number, pitch: number, volume: number): void {
    const { context } = this;
    if (!context || !this.enabled) return;
    const start = context.currentTime + at;
    const buffer = context.createBuffer(1, context.sampleRate * length, context.sampleRate);
    buffer.getChannelData(0).forEach((_, i, data) => {
      data[i] = Math.random() * 2 - 1;
    });
    const source = context.createBufferSource();
    source.buffer = buffer;
    const filter = context.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = pitch;
    source.connect(filter).connect(this.fade(context, start, length, volume));
    source.start(start);
  }

  private fade(context: AudioContext, start: number, length: number, volume: number): GainNode {
    const gain = context.createGain();
    gain.gain.setValueAtTime(volume, start);
    gain.gain.exponentialRampToValueAtTime(0.001, start + length);
    gain.connect(context.destination);
    return gain;
  }
}
