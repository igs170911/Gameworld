import * as THREE from 'three';
import type { CardId } from '../rules/types';
import { CardField } from './cardField';
import type { HandArea } from './handLayout';
import type { Pose } from './layout';
import { CARD } from './layout';

const HIDDEN: Pose = { at: [0, 0, 0], turn: [0, 0, 0], scale: 0 };
const LIFT = 12;

/** 自己的手牌：獨立一層，永遠在畫面下方，單位是像素 */
export class HandView {
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.OrthographicCamera(0, 1, 0, -1, -400, 400);
  private readonly cards: CardField;
  private shown: readonly CardId[] = [];

  constructor(map: THREE.Texture, count: number) {
    this.cards = new CardField(map, count, false);
    this.cards.mesh.castShadow = false;
    this.cards.mesh.receiveShadow = false;
    const key = new THREE.DirectionalLight('#fff8ec', 1.5);
    key.position.set(-0.4, 0.7, 1);
    this.scene.add(this.cards.mesh, key, new THREE.AmbientLight('#fff8ec', 1.95));
  }

  resize(width: number, height: number): void {
    this.camera.right = width;
    this.camera.bottom = -height;
    this.camera.updateProjectionMatrix();
  }

  /** top 是手牌區離畫面頂端的距離 */
  show(cards: readonly CardId[], area: HandArea, top: number, selected: CardId | null): void {
    for (const card of this.shown) if (!cards.includes(card)) this.cards.jump(card, HIDDEN);
    cards.forEach((card, i) => {
      const slot = area.slots[i];
      if (!slot) return;
      const lift = card === selected ? LIFT : 0;
      const pose: Pose = {
        at: [slot.left + slot.width / 2, lift - top - slot.top - slot.height / 2, i],
        turn: [-0.1, 0.06, 0],
        scale: slot.width / CARD.width,
      };
      if (this.shown.includes(card)) this.cards.moveTo(new Map([[card, pose]]), { duration: 0.22 });
      else this.enter(card, pose, i);
    });
    this.shown = cards;
  }

  update(dt: number): boolean {
    return this.cards.update(dt);
  }

  private enter(card: CardId, pose: Pose, index: number): void {
    const [x, y, z] = pose.at;
    const startAt: Pose = {
      at: [x, y + 190, z + 60],
      turn: [0.5, 2.6, 0],
      scale: pose.scale * 0.7,
    };
    this.cards.jump(card, startAt);
    const wait = this.shown.length === 0 ? index * 0.05 : 0;
    this.cards.moveTo(new Map([[card, pose]]), { duration: 0.42 + wait, startAt });
  }
}
