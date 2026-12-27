import * as THREE from 'three';
import { here } from '../terrain';
import { Face } from './face';
import type { FigureModel } from './model';
import type { Outfit } from './outfit';
import type { Cue, Gait, Gesture } from './performer';
import { Performer } from './performer';

const FADE = 0.22;
const TURN = 11;

/** 腳底下那一圈淡淡的影子 */
function blob(): THREE.Mesh {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const pen = canvas.getContext('2d');
  const shade = pen?.createRadialGradient(size / 2, size / 2, 2, size / 2, size / 2, size / 2);
  shade?.addColorStop(0, 'rgb(10 4 2 / 75%)');
  shade?.addColorStop(1, 'rgb(10 4 2 / 0%)');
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
  private playing: THREE.AnimationAction | null = null;
  private clip = '';
  private readonly raised: readonly { bone: THREE.Object3D; turn: THREE.Quaternion }[];
  private readonly shade = blob();

  constructor(private readonly model: FigureModel) {
    this.mixer = new THREE.AnimationMixer(model.body);
    this.group.add(model.body, this.shade);
    this.face = new Face(model.body, model.meshes);
    this.hand = model.body.getObjectByName('finger20R');
    this.raised = this.findArms();
  }

  /** 換一個地方，反射的光也要換 */
  lightBy(surroundings: THREE.Texture): void {
    this.model.outfit.lightBy(surroundings);
    for (const { material } of this.model.meshes)
      if (material instanceof THREE.MeshStandardMaterial) material.envMap = surroundings;
  }

  /** 身上的衣服 */
  get outfit(): Outfit {
    return this.model.outfit;
  }

  /** 這個動作多長 */
  lengthOf(name: Gesture): number {
    return this.model.clips.get(name)?.duration ?? 0;
  }

  perform(name: Gesture): void {
    this.clip = '';
    this.performer.perform(name, Math.max(0.1, this.lengthOf(name) - FADE));
  }

  update(place: Whereabouts, dt: number): void {
    const { group, performer } = this;
    performer.update(dt);
    group.position.set(place.at.x, here().room.floor, place.at.z);
    this.shade.visible = performer.posture !== 'table';
    const turn = place.heading - group.rotation.y;
    group.rotation.y += Math.atan2(Math.sin(turn), Math.cos(turn)) * (1 - Math.exp(-dt * TURN));
    this.follow(performer.cue(place.speed, place.gait));
    this.mixer.update(dt);
    if (!this.lifting) return;
    for (const { bone, turn: up } of this.raised) bone.quaternion.copy(up);
  }

  private findArms(): { bone: THREE.Object3D; turn: THREE.Quaternion }[] {
    const tracks = this.model.clips.get('lift')?.tracks ?? [];
    return ARMS.flatMap((name) => {
      const bone = this.model.body.getObjectByName(name);
      const track = tracks.find((t) => t.name === `${name}.quaternion`);
      return bone && track ? [{ bone, turn: new THREE.Quaternion().fromArray(track.values) }] : [];
    });
  }

  private follow({ clip, rate, once }: Cue): void {
    if (clip !== this.clip) this.start(clip, once);
    if (this.playing) this.playing.timeScale = rate;
  }

  private start(name: string, once: boolean): void {
    const clip = this.model.clips.get(name);
    if (!clip) return;
    const next = this.mixer.clipAction(clip);
    next.reset().setLoop(once ? THREE.LoopOnce : THREE.LoopRepeat, Infinity);
    next.clampWhenFinished = true;
    if (this.playing && this.playing !== next) next.crossFadeFrom(this.playing, FADE, false);
    next.play();
    this.playing = next;
    this.clip = name;
  }
}
