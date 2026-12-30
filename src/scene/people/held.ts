import * as THREE from 'three';
import type { Gesture } from './performer';

type Item = 'phone' | 'camera' | 'can' | 'cigarette' | 'sausage';
/** 做這些動作的時候手上拿著什麼 */
const IN_HAND: Partial<Record<Gesture, Item>> = {
  phone: 'phone',
  text: 'phone',
  photo: 'camera',
  selfie: 'phone',
  soda: 'can',
  smoke: 'cigarette',
  snack: 'sausage',
};

/** 右手攤平的時候：手指朝哪、手心朝哪、食指那一側朝哪 */
const FINGERS = new THREE.Vector3(-0.615, -0.722, 0.317);
const PALM = new THREE.Vector3(0.774, -0.63, 0.066);
const THUMB = new THREE.Vector3(0.152, 0.286, 0.946);

const paint = (color: string, roughness = 0.35, metalness = 0): THREE.MeshStandardMaterial =>
  new THREE.MeshStandardMaterial({ color, roughness, metalness });

/** 手心的座標：沿著手指、往食指那側、離開手心；轉成手自己的位置 */
const inPalm = (along: number, up: number, off: number): THREE.Vector3 =>
  new THREE.Vector3()
    .addScaledVector(FINGERS, along)
    .addScaledVector(THUMB, up)
    .addScaledVector(PALM, off);

/** 東西自己的 y 朝哪、z 朝哪 */
function orient(item: THREE.Object3D, y: THREE.Vector3, z: THREE.Vector3): void {
  const x = new THREE.Vector3().crossVectors(y, z);
  item.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z));
}

/** 手機：深色外殼，亮著的螢幕朝手心外 */
function phone(): THREE.Object3D {
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.74, 1.52, 0.08), paint('#20242b', 0.3, 0.4));
  const glow = new THREE.MeshBasicMaterial({ color: '#9fc4e8' });
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.67, 1.42), glow);
  screen.position.z = 0.042;
  const lens = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.26, 0.03), paint('#0c0e11', 0.1, 0.6));
  lens.position.set(0.18, 0.55, -0.05);
  body.add(screen, lens);
  body.position.copy(inPalm(1.3, 0.05, 0.36));
  orient(body, FINGERS, PALM);
  return body;
}

/** 兩手橫著拿的手機，螢幕朝自己 */
function camera(): THREE.Object3D {
  const body = phone();
  body.position.set(-0.335, -1.525, 0.906);
  orient(body, new THREE.Vector3(-0.29, 0.887, -0.359), new THREE.Vector3(0.21, 0.424, 0.881));
  return body;
}

/** 汽水罐：紅色罐身、銀色上下蓋 */
function can(): THREE.Object3D {
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 1, 20), paint('#a3271f'));
  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.323, 0.323, 0.3, 20), paint('#efe3c4'));
  const metal = paint('#c9ccd0', 0.3, 0.85);
  const ends = [0.56, -0.56].map((y) => {
    const end = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.32, 0.12, 20), metal);
    end.position.y = y;
    if (y < 0) end.rotation.x = Math.PI;
    return end;
  });
  body.add(band, ...ends);
  body.position.copy(inPalm(1, 0.1, 0.48));
  orient(body, THUMB, FINGERS);
  return body;
}

/** 香菸：夾在食指和中指中間，亮的那頭朝手背 */
function cigarette(): THREE.Object3D {
  const stick = new THREE.CylinderGeometry(0.045, 0.045, 0.62, 8);
  const body = new THREE.Mesh(stick, paint('#f2efe8', 0.9));
  const filter = new THREE.Mesh(
    new THREE.CylinderGeometry(0.047, 0.047, 0.24, 8),
    paint('#c98a45'),
  );
  filter.position.y = 0.42;
  const glow = new THREE.MeshBasicMaterial({ color: '#ff7a2e' });
  const ember = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.04, 0.05, 8), glow);
  ember.position.y = -0.33;
  body.add(filter, ember);
  body.position.copy(inPalm(1.45, 0.14, -0.1));
  orient(body, PALM, FINGERS);
  return body;
}

/** 香腸：插在竹籤上，兩頭尖尖的 */
function sausage(): THREE.Object3D {
  const body = new THREE.Group();
  const meat = new THREE.Mesh(new THREE.CapsuleGeometry(0.19, 1.05, 6, 14), paint('#7a2a14', 0.28));
  const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.5, 6), paint('#cfae72'));
  meat.position.y = 1.1;
  body.add(meat, stick);
  body.position.copy(inPalm(1, 0.35, 0.32));
  orient(body, THUMB, FINGERS);
  return body;
}

const MAKERS: Record<Item, () => THREE.Object3D> = { phone, camera, can, cigarette, sausage };

/** 右手拿的小東西：手機、飲料、香菸。動作做完就收起來 */
export class Held {
  private readonly items = new Map<Item, THREE.Object3D>();
  private shown: THREE.Object3D | null = null;
  private surroundings: THREE.Texture | null = null;

  constructor(private readonly palm: THREE.Object3D | undefined) {}

  /** 照到哪裡的光，跟身體一樣 */
  lightBy(surroundings: THREE.Texture): void {
    this.surroundings = surroundings;
    for (const item of this.items.values()) this.shine(item);
  }

  show(gesture: Gesture | null): void {
    const item = gesture && IN_HAND[gesture];
    const next = item ? this.find(item) : null;
    if (next === this.shown) return;
    if (this.shown) this.shown.visible = false;
    if (next) next.visible = true;
    this.shown = next;
  }

  private shine(item: THREE.Object3D): void {
    item.traverse((part) => {
      if (part instanceof THREE.Mesh && part.material instanceof THREE.MeshStandardMaterial)
        part.material.envMap = this.surroundings;
    });
  }

  /** 第一次用到才做 */
  private find(item: Item): THREE.Object3D {
    const made = this.items.get(item) ?? MAKERS[item]();
    if (!this.items.has(item)) this.palm?.add(made);
    this.items.set(item, made);
    this.shine(made);
    return made;
  }
}
