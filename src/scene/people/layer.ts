import * as THREE from 'three';

/** 換動作要多久（秒），越小越快 */
const BLEND = 0.085;
const FAINT = 0.01;

export interface Play {
  readonly clip: string;
  readonly rate: number;
  readonly once: boolean;
}

/** 身體的一半在播什麼動作。從任何時候換到任何動作都是慢慢融過去，不會跳一下 */
export class Layer {
  private readonly actions = new Map<string, THREE.AnimationAction>();
  private readonly fading = new Map<THREE.AnimationAction, number>();
  private playing: THREE.AnimationAction | null = null;
  private clip = '';

  constructor(
    private readonly mixer: THREE.AnimationMixer,
    private readonly clips: ReadonlyMap<string, THREE.AnimationClip>,
    private readonly keep: (joint: string) => boolean,
  ) {}

  /** 播到哪裡，0 到 1；走路換跑步、上半身接回走路，腳步才對得上 */
  get phase(): number {
    const { playing } = this;
    return playing ? (playing.time / playing.getClip().duration) % 1 : 0;
  }

  /** 同一個動作也從頭播 */
  restart(): void {
    this.clip = '';
  }

  /** 換到這個動作；phase 是從哪裡開始播 */
  follow({ clip, rate, once }: Play, phase: number): void {
    if (clip !== this.clip) this.start(clip, once, phase);
    if (this.playing) this.playing.timeScale = rate;
  }

  /** 舊的越來越淡，新的補滿 */
  blend(dt: number): void {
    const left = Math.exp(-dt / BLEND);
    let rest = 0;
    for (const [action, weight] of this.fading) {
      const next = weight * left;
      if (next < FAINT) {
        action.stop();
        this.fading.delete(action);
        continue;
      }
      this.fading.set(action, next);
      action.setEffectiveWeight(next);
      rest += next;
    }
    this.playing?.setEffectiveWeight(1 - rest);
  }

  private start(name: string, once: boolean, phase: number): void {
    const next = this.actionOf(name);
    if (!next) return;
    this.clip = name;
    if (this.playing && this.playing !== next) this.fade(this.playing);
    this.fading.delete(next);
    next.reset().setLoop(once ? THREE.LoopOnce : THREE.LoopRepeat, Infinity);
    next.clampWhenFinished = true;
    next.time = phase * next.getClip().duration;
    next.play();
    this.playing = next;
  }

  private fade(action: THREE.AnimationAction): void {
    const others = [...this.fading.values()].reduce((sum, weight) => sum + weight, 0);
    this.fading.set(action, Math.max(0, 1 - others));
  }

  private actionOf(name: string): THREE.AnimationAction | null {
    const made = this.actions.get(name);
    if (made) return made;
    const whole = this.clips.get(name);
    if (!whole) return null;
    const tracks = whole.tracks.filter((track) => this.keep(track.name.split('.')[0] ?? ''));
    const action = this.mixer.clipAction(new THREE.AnimationClip(name, whole.duration, tracks));
    this.actions.set(name, action);
    return action;
  }
}
