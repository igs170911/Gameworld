export type Motor = 'scooter' | 'car';

/** 慢速和全速時的音高、多悶、多大聲 */
const VOICES: Readonly<Record<Motor, { idle: number; top: number; tone: number; loud: number }>> = {
  scooter: { idle: 62, top: 190, tone: 900, loud: 0.05 },
  car: { idle: 38, top: 96, tone: 420, loud: 0.09 },
};
/** 變化多快，太快會有喀喀聲 */
const EASE = 0.12;

/** 引擎聲：現算的，跟著車速變高 */
export class Engine {
  private readonly out: GainNode;
  private readonly pistons: readonly OscillatorNode[];

  constructor(
    private readonly context: AudioContext,
    private readonly motor: Motor,
  ) {
    const { idle, tone, loud } = VOICES[motor];
    this.out = new GainNode(context, { gain: 0 });
    const muffler = new BiquadFilterNode(context, { type: 'lowpass', frequency: tone });
    this.pistons = [1, 1.51].map((ratio) => {
      const piston = new OscillatorNode(context, { type: 'sawtooth', frequency: idle * ratio });
      piston.connect(muffler);
      piston.start();
      return piston;
    });
    muffler.connect(this.out).connect(context.destination);
    this.out.gain.setTargetAtTime(loud, context.currentTime, EASE);
  }

  /** effort 是車速，0 到 1 */
  rev(effort: number): void {
    const { idle, top } = VOICES[this.motor];
    const now = this.context.currentTime;
    this.pistons.forEach(({ frequency }, i) => {
      frequency.setTargetAtTime((idle + (top - idle) * effort) * (i === 0 ? 1 : 1.51), now, EASE);
    });
  }

  stop(): void {
    const now = this.context.currentTime;
    this.out.gain.setTargetAtTime(0, now, EASE);
    for (const piston of this.pistons) piston.stop(now + EASE * 6);
  }
}
