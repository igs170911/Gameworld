import * as THREE from 'three';
import { Body } from './body';
import type { CameraRig } from './cameraRig';
import { blinkAt } from './cast';
import type { Home } from './home';
import type { Look } from './people/clothes';
import type { Outfit } from './people/outfit';
import type { Stance } from './people/gestures';
import { LOUNGING } from './people/performer';
import { Restless } from './people/restless';
import { hangOn, sitOn } from './rider';
import { Figure } from './people/figure';
import { gripOf } from './grip';
import { Hanging } from './hanging';
import { Tread } from './tread';
import { Lean } from './lean';
import type { Shot } from './viewfinder';
import { lookThrough } from './viewfinder';

/** 鏡頭貼到頭上時就不畫自己，不然會看到頭的裡面 */
const TOO_CLOSE = 4.5;
/** 動作最後留一點時間接下一個 */
const BLEND = 0.12;
/** 掉多高要彎一下膝蓋、多高要翻滾 */
const DROP = { bend: 5, roll: 17 } as const;
/** 離地幾秒才算在往下掉 */
const FLOATING = 0.08;
/** 跑多快，跳起來才是助跑跳 */
const SPRINGY = 15;

/** 水多深全身都濕、上岸幾秒才乾 */
const SOAKED = 9;
const DRY = 75;

/** 你在這個場景裡的身體：站、蹲、做動作 */
export class Presence extends Body {
  /** 每踩一步通知一次，和多大聲 */
  onStep: (loud: number) => void = () => undefined;
  /** 從高處跳下來落地 */
  onLand: () => void = () => undefined;
  /** 身上多濕，0 到 1 */
  wet = 0;
  /** 正在按快門：這一格從手機看出去 */
  shot: Shot | null = null;
  /** 正在瞄準：拿什麼、往上看多少 */
  aiming: { readonly stance: Stance; readonly pitch: number } | null = null;
  /** 湊近看東西的鏡頭 */
  readonly lean = new Lean();
  /** 躲在牆後面，丟過來的東西打不到 */
  hidden = false;
  private readonly tread = new Tread();
  private readonly restless = new Restless(Math.random);
  private readonly indoorLight: THREE.Texture;
  private readonly hanging: Hanging;

  constructor(
    private readonly scene: THREE.Scene,
    rig: CameraRig,
    home: Home,
  ) {
    super(rig);
    this.indoorLight = home.surroundings;
    this.hanging = new Hanging(home);
    this.rig.walker.fall.onLand = (drop) => {
      this.land(drop);
    };
    this.rig.walker.routine.onLeg = (stunt) => {
      this.figure?.perform(stunt);
      return (this.figure?.lengthOf(stunt) ?? 1) - BLEND;
    };
  }

  /** 站起來才看得到自己，開始玩了再下載 */
  async invite(look: Look): Promise<void> {
    const [{ loadFigure }, { selfIn }] = await Promise.all([
      import('./people/model'),
      import('./people/self'),
    ]);
    this.figure = new Figure(await loadFigure(selfIn(look), this.indoorLight));
    this.scene.add(this.figure.group);
  }

  /** 身上照到哪裡的光；null 是家裡的 */
  light(surroundings: THREE.Texture | null): void {
    this.figure?.lightBy(surroundings ?? this.indoorLight);
  }

  /** 身上的衣服；還沒下載好就沒有 */
  get outfit(): Outfit | null {
    return this.figure?.outfit ?? null;
  }

  /** 正在瞄準或躲著，不要抓頭發呆 */
  private get occupied(): boolean {
    return this.aiming !== null || this.hidden;
  }

  /** 石頭、水從哪裡飛出去；還沒舉好就沒有 */
  get mouth(): THREE.Vector3 | null {
    return this.figure?.gadgets.mouth ?? null;
  }

  /** 右手手心在哪 */
  get palm(): THREE.Vector3 {
    return this.hand ? gripOf(this.hand) : this.head;
  }

  /** 往前跳：面前有牆就翻過去、爬上去，在跑就助跑跳 */
  leap(): boolean {
    const { free, rig } = this;
    if (!free) return false;
    if (rig.walker.scramble()) return true;
    return this.perform(rig.walker.speed > SPRINGY ? 'leap' : 'jump');
  }

  /** 落地：高的時候彎膝蓋，跑著從更高的地方跳下來就翻滾 */
  private land(drop: number): void {
    if (drop < DROP.bend) return;
    this.onLand();
    if (drop > DROP.roll && this.speed > SPRINGY) this.perform('roll');
    else this.perform('land');
  }

  rest(): void {
    this.rig.restOnSofa();
    this.pose('rest');
  }

  update(dt: number): void {
    const { figure, rig } = this;
    this.lean.apply(rig.camera, dt);
    if (!figure) return;
    const { performer } = figure;
    const { walker, camera } = rig;
    rig.frozen = performer.planted;
    if (LOUNGING.has(performer.posture) && walker.speed > 0) this.rouse(figure);
    this.drift(dt);
    walker.crouched = performer.posture === 'crouch';
    performer.airborne = walker.fall.airtime > FLOATING;
    this.bathe(dt, figure);
    this.level(figure);
    const loud = this.tread.update(
      walker,
      dt,
      performer.busy || performer.airborne || walker.swim.depth > 0,
    );
    if (loud !== null) this.onStep(loud);
    this.idle(dt, figure);
    this.hanging.clear(rig.head, camera.position);
    figure.update(walker, dt);
    if (this.seating) sitOn(figure, this.seating);
    if (walker.routine.hold) hangOn(figure, walker.routine.hold);
    figure.face.show({ blink: blinkAt(performance.now() / 1000, 0), smile: 0.2 });
    this.reveal(figure);
  }

  /** 舉著瞄準：手擺什麼、上半身轉多少 */
  private level(figure: Figure): void {
    const { aiming } = this;
    figure.performer.aim = aiming?.stance ?? null;
    figure.aim = aiming && { pitch: aiming.pitch, twist: this.sidle.twist };
  }

  /** 下水：蹲著、擺著架式都先放掉；泡過的衣服慢慢才會乾 */
  private bathe(dt: number, figure: Figure): void {
    const { swim } = this;
    const { performer } = figure;
    if (swim.on && !performer.swimming && !performer.down) this.pose('stand');
    performer.swimming = swim.on ? (swim.under ? 'dive' : 'swim') : null;
    const was = this.wet;
    const soaked = Math.min(1, swim.depth / SOAKED);
    this.wet = Math.max(soaked, this.wet - dt / DRY);
    if (this.wet !== was) figure.soak(this.wet);
  }

  /** 鏡頭貼太近就不畫自己；按快門的那一格換成手機看到的 */
  private reveal(figure: Figure): void {
    const { walker, camera } = this.rig;
    if (this.seating) return;
    const { x, z } = walker.at;
    figure.group.visible =
      camera.position.distanceTo(new THREE.Vector3(x, walker.head, z)) > TOO_CLOSE;
    if (this.shot) this.snap(this.shot, figure);
  }

  /** 這一格從手機看出去；手機自己不會入鏡 */
  private snap(shot: Shot, figure: Figure): void {
    const { walker, camera } = this.rig;
    figure.stow();
    figure.group.visible = shot === 'selfie';
    const head = new THREE.Vector3(walker.at.x, walker.head, walker.at.z);
    lookThrough(camera, shot, { head, heading: figure.group.rotation.y });
  }

  /** 站著沒事做，自己會動一動 */
  private idle(dt: number, figure: Figure): void {
    const { performer } = figure;
    const resting = this.rig.walker.speed === 0 && !this.swim.on && performer.posture === 'stand';
    const fidget = this.restless.update(
      dt,
      resting && !performer.busy && !this.lifting && !this.occupied,
    );
    if (fidget) figure.perform(fidget);
  }
}
