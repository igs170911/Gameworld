import * as THREE from 'three';
import { turnBetween } from '../stride';
import { here } from '../terrain';
import { Face } from './face';
import type { FigureModel } from './model';
import { soak } from './soak';
import type { Outfit } from './outfit';
import { Held } from './held';
import { Layer } from './layer';
import type { Cue, Gait, Gesture } from './performer';
import { Brace } from './brace';
import { Gadgets } from './gadgets';
import { Performer } from './performer';

/** 動作快做完就開始接下一個 */
const FADE = 0.22;
const TURN = 14;
/** 轉彎時身體往裡面傾、起跑往前傾、煞住往後仰 */
const LEAN = { side: 0.0032, most: 0.13, ahead: 0.0016, run: 0.0022, ease: 7 } as const;
/** 彈弓放手以後幾秒，才又捏著下一顆石頭 */
const RELOAD = 0.45;
/** 走、跑、蹲著走的腳步對得起來 */
const STEPS: ReadonlySet<string> = new Set(['walk', 'run', 'sprint', 'sneak']);
/** 這些關節算下半身；大腿接在腰椎上，所以腰椎也算 */
const isLeg = (joint: string): boolean => /^(hips|spine$|thigh|shin|foot|toe)/u.test(joint);

/** 腳底下那一圈淡淡的影子 */
function blob(): THREE.Mesh {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const pen = canvas.getContext('2d');
  const shade = pen?.createRadialGradient(size / 2, size / 2, 2, size / 2, size / 2, size / 2);
  shade?.addColorStop(0, 'rgb(0 0 0 / 75%)');
  shade?.addColorStop(1, 'rgb(0 0 0 / 0%)');
  if (pen && shade) {
    pen.fillStyle = shade;
    pen.fillRect(0, 0, size, size);
  }
  const map = new THREE.CanvasTexture(canvas);
  const material = new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(6.5, 6.5).rotateX(-Math.PI / 2), material);
  mesh.position.y = 0.06;
  return mesh;
}

/** 身體現在在哪、面向哪裡、走多快 */
export interface Whereabouts {
  readonly at: { readonly x: number; readonly z: number };
  readonly heading: number;
  readonly speed: number;
  readonly gait: Gait;
  /** 腳離地板多高；沒寫就是站在地上 */
  readonly lift?: number;
  /** 正倒退著走 */
  readonly back?: boolean;
}
/** 兩手舉高扛東西時，這些關節不聽走路的動作 */
const ARMS = ['arm', 'fore', 'hand'].flatMap((name) => [`${name}L`, `${name}R`]);

/** 一個人的身體：坐著、站著、打架都是同一個。位置由外面給，動作由 Performer 決定 */
export class Figure {
  readonly group = new THREE.Group();
  readonly performer = new Performer();
  readonly face: Face;
  /** 正用兩隻手把東西舉過頭 */
  lifting = false;
  /** 右手指根，拿東西的時候跟著 */
  readonly hand: THREE.Object3D | undefined;
  private readonly mixer: THREE.AnimationMixer;
  private readonly legs: Layer;
  private readonly torso: Layer;
  private readonly held: Held;
  private readonly brace: Brace;
  /** 彈弓、水槍 */
  readonly gadgets: Gadgets;
  /** 瞄準：往上看多少、上半身比腳多轉多少 */
  aim: { readonly pitch: number; readonly twist: number } | null = null;
  private steps = '';
  private speed = 0;
  private readonly raised: readonly { bone: THREE.Object3D; turn: THREE.Quaternion }[];
  private readonly shade = blob();

  constructor(private readonly model: FigureModel) {
    this.mixer = new THREE.AnimationMixer(model.body);
    this.legs = new Layer(this.mixer, model.clips, isLeg);
    this.torso = new Layer(this.mixer, model.clips, (joint) => !isLeg(joint));
    this.group.rotation.order = 'YXZ';
    this.group.add(model.body, this.shade);
    this.face = new Face(model.body, model.meshes);
    this.hand = model.body.getObjectByName('finger20R');
    this.held = new Held(model.body.getObjectByName('handR'));
    this.brace = new Brace(model.body, model.clips.get('idle'));
    this.gadgets = new Gadgets((name) => model.body.getObjectByName(name));
    this.group.add(this.gadgets.group);
    this.raised = this.findArms();
    for (const { material } of model.meshes)
      if (material instanceof THREE.MeshStandardMaterial && material.envMap) {
        this.held.lightBy(material.envMap);
        this.gadgets.lightBy(material.envMap);
      }
  }

  /** 換一個地方，反射的光也要換 */
  lightBy(surroundings: THREE.Texture): void {
    this.model.outfit.lightBy(surroundings);
    this.held.lightBy(surroundings);
    this.gadgets.lightBy(surroundings);
    for (const { material } of this.model.meshes)
      if (material instanceof THREE.MeshStandardMaterial) material.envMap = surroundings;
  }

  /** 身上的衣服 */
  get outfit(): Outfit {
    return this.model.outfit;
  }

  /** 衣服濕了多少，0 到 1 */
  soak(wet: number): void {
    for (const { material } of this.outfit.worn.values()) soak(material, wet);
  }

  /** 手上的東西先收起來，下一格再拿出來 */
  stow(): void {
    this.held.show(null);
  }

  /** 這個動作多長 */
  lengthOf(name: Gesture): number {
    return this.model.clips.get(name)?.duration ?? 0;
  }

  perform(name: Gesture): void {
    this.legs.restart();
    this.torso.restart();
    this.performer.perform(name, Math.max(0.1, this.lengthOf(name) - FADE));
  }

  update(place: Whereabouts, dt: number): void {
    const { group, performer } = this;
    performer.update(dt);
    group.position.set(place.at.x, here().room.floor + (place.lift ?? 0), place.at.z);
    this.held.show(performer.doing);
    this.shade.visible = performer.posture !== 'table' && (place.lift ?? 0) >= 0;
    this.swing(place, dt);
    const cue = performer.cue(place.speed, place.gait);
    this.follow(place.back ? { ...cue, rate: -cue.rate } : cue);
    this.legs.blend(dt);
    this.torso.blend(dt);
    this.mixer.update(dt);
    this.level(cue, dt);
    if (!this.lifting) return;
    for (const { bone, turn: up } of this.raised) bone.quaternion.copy(up);
  }

  /** 舉著瞄準：上半身轉過去，手上的玩具跟著 */
  private level({ hold, upper }: Cue, dt: number): void {
    const { aim, group, gadgets, performer } = this;
    const aiming = hold === undefined ? null : aim;
    this.brace.turn(aiming, dt);
    gadgets.show(aiming && performer.aim);
    if (!aiming) return;
    const { x, y, z } = group.rotation;
    const toward = new THREE.Euler(x - aiming.pitch, y + aiming.twist, z, 'YXZ');
    const loose = upper === 'fireSling' && performer.since < RELOAD;
    gadgets.follow(new THREE.Quaternion().setFromEuler(toward), loose);
  }

  private findArms(): { bone: THREE.Object3D; turn: THREE.Quaternion }[] {
    const tracks = this.model.clips.get('lift')?.tracks ?? [];
    return ARMS.flatMap((name) => {
      const bone = this.model.body.getObjectByName(name);
      const track = tracks.find((t) => t.name === `${name}.quaternion`);
      return bone && track ? [{ bone, turn: new THREE.Quaternion().fromArray(track.values) }] : [];
    });
  }

  /** 轉身，還有身體跟著傾：靜止的時候慢慢站直 */
  private swing({ heading, speed }: Whereabouts, dt: number): void {
    const { rotation } = this.group;
    if (dt <= 0) return;
    const turn = turnBetween(rotation.y, heading) * (1 - Math.exp(-dt * TURN));
    const gain = THREE.MathUtils.clamp((speed - this.speed) / dt, -60, 60);
    const clamp = (n: number): number => THREE.MathUtils.clamp(n, -LEAN.most, LEAN.most);
    const ease = 1 - Math.exp(-dt * LEAN.ease);
    this.speed = speed;
    rotation.y += turn;
    rotation.z += (clamp((-turn / dt) * speed * LEAN.side) - rotation.z) * ease;
    rotation.x += (clamp(gain * LEAN.ahead + speed * LEAN.run) - rotation.x) * ease;
  }

  private follow(cue: Cue): void {
    const { legs, torso } = this;
    const onwards = STEPS.has(cue.clip) && STEPS.has(this.steps);
    this.steps = cue.clip;
    legs.follow(cue, onwards ? legs.phase : 0);
    if (cue.upper) torso.follow({ clip: cue.upper, rate: 1, once: true }, 0);
    else if (cue.hold) torso.follow({ clip: cue.hold, rate: 1, once: false }, 0);
    else torso.follow(cue, STEPS.has(cue.clip) ? legs.phase : 0);
  }
}
