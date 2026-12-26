import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import type { CardId, Game, Seat } from '../rules/types';
import type { Insets, ViewMode } from './cameraRig';
import { CameraRig } from './cameraRig';
import { CardField } from './cardField';
import { Quality } from './quality';
import { buildCat } from './cat';
import { Confetti, Fireworks } from './celebration';
import { buildBench, buildFan, buildTelevision } from './furniture';
import type { HandArea } from './handLayout';
import { HandView } from './handView';
import type { Pose } from './layout';
import { layoutTable } from './layout';
import { buildOranges } from './oranges';
import type { Person } from './people';
import { buildPerson } from './people';
import { buildRoom } from './room';
import { buildTable } from './tableware';

const DECK: Pose = { at: [0, 0.6, 0], turn: [Math.PI / 2, 0, 0], scale: 0.95 };
const MAX_DT = 0.05;

function addLights(scene: THREE.Scene): THREE.Light {
  const lamp = new THREE.SpotLight('#ffdca8', 520, 60, 0.62, 0.6);
  lamp.position.set(3.5, 17, 5.5);
  lamp.target.position.set(0, 0, -1);
  lamp.castShadow = true;
  lamp.shadow.mapSize.set(2048, 2048);
  lamp.shadow.bias = -0.0004;
  lamp.shadow.normalBias = 0.03;
  lamp.shadow.radius = 5;
  lamp.shadow.camera.near = 6;
  lamp.shadow.camera.far = 40;
  const glow = new THREE.PointLight('#ff9a4a', 60, 26);
  glow.position.set(0, 6.5, -6.5);
  scene.add(lamp, lamp.target, glow, new THREE.HemisphereLight('#ffe9c9', '#6b4030', 0.95));
  return lamp;
}

/** 整個 3D 畫面。只吃牌局狀態，不會自己改牌局 */
export class Stage {
  private readonly renderer: THREE.WebGLRenderer;
  private readonly quality: Quality;
  private readonly scene = new THREE.Scene();
  private readonly rig = new CameraRig();
  private readonly table: CardField;
  private readonly hand: HandView;
  private readonly people: readonly Person[];
  private readonly confetti = new Confetti();
  private readonly fireworks = new Fireworks();
  private readonly fan = buildFan();
  private readonly tv = buildTelevision();
  private readonly cat = buildCat();
  private readonly oranges = buildOranges();
  private readonly clock = new THREE.Timer();
  private active: Seat | null = null;
  private happy: Seat | null = null;
  private showHand = false;

  constructor(canvas: HTMLCanvasElement, atlas: HTMLCanvasElement, cardCount: number) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.renderer.autoClear = false;
    this.quality = new Quality(this.renderer, addLights(this.scene));
    const map = new THREE.CanvasTexture(atlas);
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = 8;
    this.table = new CardField(map, cardCount);
    this.hand = new HandView(map, cardCount);
    this.people = [1, 2, 3].map(buildPerson);
    this.build();
  }

  /** 換到新的牌局狀態；fresh 代表剛發牌，整副牌從桌子中間發出去 */
  sync(game: Game, fresh: boolean): void {
    const poses = layoutTable(game);
    this.active = game.phase.name === 'act' ? game.turn : null;
    this.happy = game.phase.name === 'over' ? game.phase.result.winner : null;
    if (fresh)
      this.table.moveTo(poses, { duration: 0.5, stagger: 0.007, arc: 0.12, startAt: DECK });
    else this.table.moveTo(poses, { duration: 0.42, arc: 0.18 });
  }

  setHand(cards: readonly CardId[], area: HandArea, top: number, selected: CardId | null): void {
    this.hand.show(cards, area, top, selected);
  }

  setHandVisible(visible: boolean): void {
    this.showHand = visible;
  }

  celebrate(): void {
    this.confetti.start();
  }

  setMode(mode: ViewMode): void {
    this.rig.setMode(mode);
  }

  drag(dx: number, dy: number): void {
    this.rig.drag(dx, dy);
  }

  resize(width: number, height: number, insets: Insets): void {
    this.renderer.setSize(width, height, false);
    this.rig.resize(width, height, insets);
    this.hand.resize(width, height);
  }

  /** 名牌在畫面上的位置，0 到 1 */
  tagPoint(seat: Seat): { x: number; y: number } {
    const point = this.people[seat - 1]?.tag.clone().project(this.rig.camera);
    return { x: ((point?.x ?? 0) + 1) / 2, y: (1 - (point?.y ?? 0)) / 2 };
  }

  /** 點一下場景，x 和 y 是 0 到 1；有點到小東西就回傳 true */
  tap(x: number, y: number): boolean {
    const ray = new THREE.Raycaster();
    ray.setFromCamera(new THREE.Vector2(x * 2 - 1, 1 - y * 2), this.rig.camera);
    const toys = [this.fan, this.tv, this.cat, this.oranges];
    const toy = toys.find((t) => ray.intersectObject(t.group, true).length > 0);
    toy?.poke();
    return toy !== undefined;
  }

  render(milliseconds: number): void {
    this.clock.update(milliseconds);
    const dt = Math.min(MAX_DT, this.clock.getDelta());
    this.quality.measure(this.clock.getDelta());
    this.animate(this.clock.getElapsed(), dt);
    this.renderer.clear();
    this.renderer.render(this.scene, this.rig.camera);
    if (!this.showHand) return;
    this.renderer.clearDepth();
    this.renderer.render(this.hand.scene, this.hand.camera);
  }

  private animate(time: number, dt: number): void {
    this.rig.update(dt);
    this.table.update(dt);
    this.hand.update(dt);
    this.confetti.update(dt);
    this.fireworks.update(dt);
    this.fan.update(time);
    this.tv.update(time);
    this.cat.update(time, dt);
    this.oranges.update(dt);
    this.people.forEach((person, i) => {
      person.update(time, this.active === i + 1, this.happy === i + 1);
    });
  }

  private build(): void {
    const { scene } = this;
    scene.background = new THREE.Color('#2a1410');
    const generator = new THREE.PMREMGenerator(this.renderer);
    scene.environment = generator.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environmentIntensity = 0.28;
    scene.add(buildRoom(), buildTable(), buildBench(), this.table.mesh);
    scene.add(this.fan.group, this.tv.group, this.cat.group, this.oranges.group);
    scene.add(this.confetti.group, this.fireworks.points, ...this.people.map((p) => p.group));
  }
}
