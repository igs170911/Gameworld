import type { Speaker } from './speaker';

interface Note {
  readonly pitch: number;
  readonly at: number;
  readonly length: number;
}

const WIN_TUNE = [523, 659, 784, 1047, 784, 1047, 1319];

const RECORDED = [
  'slap',
  'shuffle',
  'crunch',
  'pour',
  'click',
  'creak',
  'scrape',
  'crackers',
] as const;
type Recorded = (typeof RECORDED)[number];
export type Noise =
  'scrape' | 'slap' | 'draw' | 'crunch' | 'pour' | 'click' | 'ring' | 'boom' | 'door';

/** 音效：拍牌、倒茶這些用錄好的，提示音用合成的 */
export class Sound {
  private on = true;
  private outside: { stop(): void } | null = null;

  constructor(private readonly speaker: Speaker) {}

  unlock(): void {
    this.speaker.unlock();
    this.speaker.prepare(RECORDED);
  }

  get enabled(): boolean {
    return this.on;
  }

  set enabled(on: boolean) {
    this.on = on;
    if (!on) this.hearOutside(false);
  }

  /** 門開著就聽得到外面的夜市 */
  hearOutside(open: boolean): void {
    this.outside?.stop();
    this.outside = open && this.on ? this.speaker.play('market', 0.5, true) : null;
  }

  /** 洗牌、發牌 */
  deal(): void {
    this.record('shuffle', 1);
  }

  /** 紙牌拍在桌上 */
  slap(): void {
    this.record('slap', 0.9);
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
  make(noise: Noise): void {
    if (noise === 'scrape' || noise === 'slap' || noise === 'crunch' || noise === 'click')
      this.record(noise, 0.9);
    else if (noise === 'pour') this.record(noise, 1);
    else if (noise === 'draw') this.draw();
    else if (noise === 'door') this.record('creak', 0.8);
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
    this.record('crackers', 0.6);
  }

  lose(): void {
    this.tones([392, 349, 294].map((pitch, i) => ({ pitch, at: i * 0.2, length: 0.34 })));
  }

  private record(name: Recorded, volume: number): void {
    if (this.enabled) this.speaker.play(name, volume);
  }

  private tones(notes: readonly Note[], volume = 0.11): void {
    const { context } = this.speaker;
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
    const { context } = this.speaker;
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
