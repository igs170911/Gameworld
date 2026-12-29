import { Breeze } from './breeze';
import type { Motor } from './engine';
import { Engine } from './engine';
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
  'whoosh',
  'thud',
  'step',
  'land',
  'grab',
  'punch_hit',
  'slipper_smack',
  'glass_smash',
  'wood_crash',
  'metal_clang',
  'body_fall',
  'table_flip',
  'scooter_horn',
  'car_horn',
  'car_alarm',
  'car_kick',
  'car_pass',
] as const;
type Recorded = (typeof RECORDED)[number];
/** 直接播錄音的，和播多大聲 */
const PLAIN = {
  scrape: 0.9,
  slap: 0.9,
  crunch: 0.9,
  click: 0.9,
  pour: 1,
  whoosh: 0.8,
  thud: 1,
  land: 0.7,
  grab: 0.9,
} as const;
/** 打架和打破東西 */
const ROUGH = {
  punch: 'punch_hit',
  smack: 'slipper_smack',
  smash: 'glass_smash',
  crash: 'wood_crash',
  clang: 'metal_clang',
  fall: 'body_fall',
  flip: 'table_flip',
  crackers: 'crackers',
  beep: 'scooter_horn',
  horn: 'car_horn',
  alarm: 'car_alarm',
  dent: 'car_kick',
  pass: 'car_pass',
} as const satisfies Record<string, Recorded>;
export type Noise =
  | keyof typeof PLAIN
  | keyof typeof ROUGH
  | 'draw'
  | 'ring'
  | 'boom'
  | 'door'
  | 'bell'
  | 'shutter'
  | 'splash'
  | 'paddle';

const isRough = (noise: Noise): noise is keyof typeof ROUGH => noise in ROUGH;
const isPlain = (noise: Noise): noise is keyof typeof PLAIN => noise in PLAIN;

/** 音效：拍牌、倒茶這些用錄好的，提示音用合成的 */
export class Sound {
  /** 外面在下雨，聽到的就是雨聲，不是鳥叫 */
  rainy = false;
  private on = true;
  private breeze: Breeze | null = null;
  private engine: Engine | null = null;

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
    if (on) return;
    this.hearOutside(false);
    this.drive(null);
  }

  /** 門開著、或走到外面，就聽得到風和鳥叫 */
  hearOutside(open: boolean): void {
    this.breeze?.stop();
    const { context } = this.speaker;
    this.breeze = open && this.on && context ? new Breeze(context, this.rainy) : null;
  }

  /** 發動引擎；null 是熄火 */
  drive(motor: Motor | null): void {
    this.engine?.stop();
    const { context } = this.speaker;
    this.engine = motor && this.on && context ? new Engine(context, motor) : null;
  }

  /** 油門踩多深，0 到 1 */
  rev(effort: number): void {
    this.engine?.rev(effort);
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
    if (isPlain(noise)) this.record(noise, PLAIN[noise]);
    else if (isRough(noise)) this.record(ROUGH[noise], 1);
    else this.blend(noise);
  }

  /** 沒有錄音，用合成的 */
  private blend(noise: Exclude<Noise, keyof typeof PLAIN | keyof typeof ROUGH>): void {
    if (noise === 'draw') this.draw();
    else if (noise === 'door') this.record('creak', 0.8);
    else if (noise === 'shutter') for (const at of [0, 0.09]) this.noise(at, 0.04, 5200, 0.5);
    else if (noise === 'splash' || noise === 'paddle') this.water(noise === 'splash');
    else if (noise === 'bell')
      this.tones([0, 0.09, 0.32, 0.41].map((at) => ({ pitch: 2350, at, length: 0.3 })));
    else if (noise === 'boom') for (const at of [0.1, 1.7, 3.3]) this.noise(at, 0.7, 180, 0.7);
    else
      this.tones([
        { pitch: 988, at: 0, length: 0.2 },
        { pitch: 1319, at: 0.1, length: 0.35 },
      ]);
  }

  /** 水聲：撲通跳下去，或手划過去 */
  private water(big: boolean): void {
    if (big) for (const pitch of [260, 900, 2600]) this.noise(0, 0.75, pitch, 0.5);
    this.noise(big ? 0.12 : 0, big ? 0.9 : 0.32, big ? 1500 : 1100, big ? 0.35 : 0.16);
  }

  /** 踩在磨石子地板上，用跑的比較大聲 */
  step(loud: number): void {
    this.record('step', loud);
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
