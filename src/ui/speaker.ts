import type { Clips } from './clips';

/** 迴圈的頭尾各多留半秒，避開壓縮檔開頭的空白 */
const SPARE = 0.5;
/** 太晚才載到就不播了，不然嘴巴早就停了才出聲（毫秒） */
const TOO_LATE = 700;

interface Manner {
  readonly loop?: boolean;
  /** 放慢、放快；慢一點聲音會比較低 */
  readonly rate?: number;
}

interface Playing {
  stop(): void;
}

/** 唯一的喇叭：語音、音效、音樂都從這裡出去。要等使用者點過畫面才能出聲 */
export class Speaker {
  context: AudioContext | null = null;
  private readonly ready = new Map<string, Promise<AudioBuffer | null>>();

  constructor(private readonly clips: Clips) {
    // 切到別的 App 就安靜，回來再繼續
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) void this.context?.suspend();
      else void this.context?.resume();
    });
  }

  unlock(): void {
    this.context ??= new AudioContext();
    if (this.context.state !== 'running') void this.context.resume();
  }

  seconds(name: string): number | null {
    return this.clips.seconds(name);
  }

  /** 先解碼好，要用的時候才不會慢半拍 */
  prepare(names: readonly string[]): void {
    for (const name of names) void this.decode(name, true);
    this.clips.open('voices').catch(() => undefined);
  }

  play(name: string, volume: number, { loop = false, rate = 1 }: Manner = {}): Playing {
    let source: AudioBufferSourceNode | null = null;
    let stopped = false;
    const asked = performance.now();
    void this.decode(name, loop).then((buffer) => {
      const late = !loop && performance.now() - asked > TOO_LATE;
      if (buffer && !stopped && !late) source = this.start(buffer, volume, { loop, rate });
    });
    return {
      stop: () => {
        stopped = true;
        source?.stop();
      },
    };
  }

  /** 一句話只講一次，不留著佔記憶體；常用的音效才留 */
  private decode(name: string, keep: boolean): Promise<AudioBuffer | null> {
    const known = this.ready.get(name);
    if (known) return known;
    const buffer = this.load(name).catch(() => null);
    if (keep) this.ready.set(name, buffer);
    return buffer;
  }

  private async load(name: string): Promise<AudioBuffer | null> {
    const packed = await this.clips.cut(name);
    return packed && this.context ? this.context.decodeAudioData(packed) : null;
  }

  private start(
    buffer: AudioBuffer,
    volume: number,
    { loop, rate }: Required<Manner>,
  ): AudioBufferSourceNode | null {
    const { context } = this;
    if (!context) return null;
    const source = context.createBufferSource();
    source.buffer = buffer;
    const gain = context.createGain();
    gain.gain.value = volume;
    source.connect(gain).connect(context.destination);
    source.playbackRate.value = rate;
    source.loop = loop;
    if (loop) {
      source.loopStart = SPARE;
      source.loopEnd = buffer.duration - SPARE;
    }
    source.start();
    return source;
  }
}
