import * as THREE from 'three';
import type { Walker } from '../walker';
import type { PlayerModel } from './model';
import type { Cue, Gesture } from './performer';
import { Performer } from './performer';

const FLOOR = -7.2;
const FADE = 0.22;
const TURN = 11;
/** 鏡頭貼到頭上時就不畫自己，不然會看到頭的裡面 */
const TOO_CLOSE = 4.5;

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

/** 走動時看得到的你：位置跟著 Walker，動作由 Performer 決定 */
export class Player {
  readonly group = new THREE.Group();
  readonly performer = new Performer();
  private readonly mixer: THREE.AnimationMixer;
  private playing: THREE.AnimationAction | null = null;
  private clip = '';

  constructor(private readonly model: PlayerModel) {
    this.mixer = new THREE.AnimationMixer(model.body);
    this.group.add(model.body, blob());
    this.group.position.y = FLOOR;
    this.group.visible = false;
  }

  perform(name: Gesture): void {
    const seconds = this.model.clips.get(name)?.duration ?? 0;
    this.clip = '';
    this.performer.perform(name, Math.max(0.1, seconds - FADE));
  }

  /** 右手在哪，拿東西的時候跟著 */
  get hand(): THREE.Object3D | undefined {
    return this.model.body.skeleton.getBoneByName('handR');
  }

  update(walker: Walker, camera: THREE.Vector3, dt: number): void {
    const { group, performer } = this;
    performer.update(dt);
    const { x, z } = walker.at;
    group.position.set(x, FLOOR, z);
    const turn = walker.heading - group.rotation.y;
    group.rotation.y += Math.atan2(Math.sin(turn), Math.cos(turn)) * (1 - Math.exp(-dt * TURN));
    this.follow(performer.cue(walker.speed, walker.gait));
    this.mixer.update(dt);
    group.visible = camera.distanceTo(new THREE.Vector3(x, walker.head, z)) > TOO_CLOSE;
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
