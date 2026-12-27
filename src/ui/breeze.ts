/** 風聲多大、多悶 */
const WIND = { volume: 0.05, tone: 420, sway: 0.11 } as const;
/** 雨打在地上比較尖，打在鐵皮上比較悶 */
const RAIN = { patter: { frequency: 5200, Q: 0.4 }, roof: 900 } as const;
/** 鳥多久叫一次（毫秒），一次叫幾聲 */
const BIRDS = { shortest: 2500, longest: 9000, most: 4 } as const;

const between = (low: number, high: number): number => low + Math.random() * (high - low);

function rustle(context: AudioContext): AudioBuffer {
  const buffer = context.createBuffer(1, context.sampleRate * 4, context.sampleRate);
  const samples = buffer.getChannelData(0);
  for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
  return buffer;
}

/** 鄉下路邊的聲音：風和麻雀，都是現算的，不用下載 */
export class Breeze {
  private readonly out: GainNode;
  private readonly wind: AudioBufferSourceNode;
  private timer = 0;

  constructor(
    private readonly context: AudioContext,
    rainy: boolean,
  ) {
    this.out = context.createGain();
    this.out.connect(context.destination);
    this.wind = new AudioBufferSourceNode(context, { buffer: rustle(context), loop: true });
    const tone = new BiquadFilterNode(context, { type: 'lowpass', frequency: WIND.tone });
    const gust = new GainNode(context, { gain: WIND.volume });
    const sway = new OscillatorNode(context, { frequency: WIND.sway });
    sway.connect(new GainNode(context, { gain: WIND.volume * 0.6 })).connect(gust.gain);
    this.wind.connect(tone).connect(gust).connect(this.out);
    this.wind.start();
    sway.start();
    if (rainy) this.pour(this.wind);
    else this.wait();
  }

  /** 雨聲：同一段雜音，留下高的部分 */
  private pour(noise: AudioNode): void {
    const patter = new BiquadFilterNode(this.context, { type: 'bandpass', ...RAIN.patter });
    const roof = new BiquadFilterNode(this.context, { type: 'lowpass', frequency: RAIN.roof });
    noise
      .connect(patter)
      .connect(new GainNode(this.context, { gain: 0.05 }))
      .connect(this.out);
    noise
      .connect(roof)
      .connect(new GainNode(this.context, { gain: 0.05 }))
      .connect(this.out);
  }

  stop(): void {
    window.clearTimeout(this.timer);
    this.wind.stop();
    this.out.disconnect();
  }

  private wait(): void {
    this.timer = window.setTimeout(
      () => {
        this.sing();
        this.wait();
      },
      between(BIRDS.shortest, BIRDS.longest),
    );
  }

  private sing(): void {
    const count = Math.ceil(Math.random() * BIRDS.most);
    const pitch = between(3200, 4600);
    const pan = new StereoPannerNode(this.context, { pan: between(-0.9, 0.9) });
    pan.connect(this.out);
    for (let i = 0; i < count; i++) this.chirp(pan, pitch, this.context.currentTime + i * 0.16);
  }

  private chirp(to: AudioNode, pitch: number, at: number): void {
    const voice = new OscillatorNode(this.context, { frequency: pitch });
    const loud = new GainNode(this.context, { gain: 0 });
    voice.frequency.setValueAtTime(pitch, at);
    voice.frequency.exponentialRampToValueAtTime(pitch * 0.7, at + 0.08);
    loud.gain.setValueAtTime(0, at);
    loud.gain.linearRampToValueAtTime(0.03, at + 0.012);
    loud.gain.exponentialRampToValueAtTime(0.0005, at + 0.1);
    voice.connect(loud).connect(to);
    voice.start(at);
    voice.stop(at + 0.12);
  }
}
