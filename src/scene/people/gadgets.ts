import * as THREE from 'three';
import type { Stance } from './gestures';

const paint = (color: string, roughness = 0.4, metalness = 0): THREE.MeshStandardMaterial =>
  new THREE.MeshStandardMaterial({ color, roughness, metalness });

/** 彈弓的叉子：兩個尖端在哪 */
const TIP = { x: 0.62, y: 1.32 } as const;
/** 皮筋沒拉的時候，皮兜在哪 */
const SLACK = new THREE.Vector3(0, 1.0, -0.55);
/** 槍口在哪 */
const MUZZLE = new THREE.Vector3(0, 0.62, 2.35);
const FORWARD = new THREE.Vector3(0, 0, 1);

/** 兩點之間拉一條 */
function stretch(mesh: THREE.Mesh, a: THREE.Vector3, b: THREE.Vector3): void {
  const way = b.clone().sub(a);
  mesh.position.copy(a).addScaledVector(way, 0.5);
  mesh.scale.set(1, 1, way.length());
  mesh.quaternion.setFromUnitVectors(FORWARD, way.normalize());
}

/** 木頭彈弓：Y 字型樹枝，兩條黃色皮筋接著皮兜 */
class Slingshot {
  readonly group = new THREE.Group();
  private readonly bands: readonly THREE.Mesh[];
  private readonly pouch: THREE.Mesh;
  private readonly stone: THREE.Mesh;

  constructor() {
    const wood = paint('#7a4a26', 0.7);
    const handle = new THREE.Mesh(new THREE.CapsuleGeometry(0.17, 1.15, 6, 14), wood);
    handle.position.y = -0.25;
    const prongs = [-1, 1].map((side) => {
      const bend = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0.2, 0),
        new THREE.Vector3(side * 0.34, 0.55, 0),
        new THREE.Vector3(side * 0.58, 0.9, 0),
        new THREE.Vector3(side * TIP.x, TIP.y + 0.12, 0),
      ]);
      return new THREE.Mesh(new THREE.TubeGeometry(bend, 12, 0.13, 10), wood);
    });
    const rubber = paint('#d8a83e', 0.6);
    this.bands = prongs.map(() => new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.13, 1), rubber));
    this.pouch = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.2, 0.06), paint('#4a2a18', 0.8));
    this.stone = new THREE.Mesh(new THREE.IcosahedronGeometry(0.13, 1), paint('#8b8a86', 0.9));
    this.group.add(handle, ...prongs, ...this.bands, this.pouch, this.stone);
  }

  /** 皮兜拉到哪裡；null 是剛放手 */
  pull(fingers: THREE.Vector3 | null): void {
    const pouch = fingers ? this.group.worldToLocal(fingers.clone()) : SLACK;
    this.pouch.position.copy(pouch);
    this.stone.position.copy(pouch).z += 0.1;
    this.stone.visible = fingers !== null;
    this.bands.forEach((band, i) => {
      stretch(band, new THREE.Vector3(i === 0 ? -TIP.x : TIP.x, TIP.y, 0), pouch);
    });
  }
}

/** 塑膠水槍：橘色槍身、透明水箱、綠色槍口 */
function squirter(): THREE.Group {
  const [orange, green] = [paint('#e8641c', 0.32), paint('#2f9a4a', 0.35)];
  const tank = new THREE.MeshPhysicalMaterial({
    ...{ color: '#6fd0e6', roughness: 0.12, transparent: true, opacity: 0.62 },
  });
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.27, 1.75, 8, 18), orange);
  body.rotation.x = Math.PI / 2;
  body.position.set(0, 0.62, 0.65);
  const grip = new THREE.Mesh(new THREE.CapsuleGeometry(0.17, 0.75, 6, 14), orange);
  grip.rotation.x = 0.22;
  grip.position.set(0, 0.0, -0.06);
  const pump = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.62, 16), green);
  pump.rotation.x = Math.PI / 2;
  pump.position.set(0, 0.36, 1.35);
  const bottle = new THREE.Mesh(new THREE.CapsuleGeometry(0.33, 0.72, 8, 18), tank);
  bottle.rotation.x = Math.PI / 2;
  bottle.position.set(0, 1.12, 0.35);
  const nose = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.17, 0.45, 14), green);
  nose.rotation.x = Math.PI / 2;
  nose.position.set(0, 0.62, 2.1);
  const guard = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.045, 8, 16, Math.PI), orange);
  guard.rotation.set(0, Math.PI / 2, Math.PI);
  guard.position.set(0, 0.36, 0.32);
  return new THREE.Group().add(body, grip, pump, bottle, nose, guard);
}

/** 手指根和手腕在哪，和手心朝哪邊：左手朝右、右手朝左 */
interface Grip {
  readonly wrist: THREE.Object3D;
  readonly finger: THREE.Object3D;
  readonly inward: number;
}

/** 瞄準時拿在手上的玩具：彈弓在左手，水槍在右手。收起來就看不到 */
export class Gadgets {
  readonly group = new THREE.Group();
  private readonly sling = new Slingshot();
  private readonly gun = squirter();
  private shown: Stance | null = null;

  constructor(private readonly bones: (name: string) => THREE.Object3D | undefined) {
    this.group.add(this.sling.group, this.gun);
    this.group.traverse((part) => {
      part.castShadow = true;
    });
    this.show(null);
  }

  lightBy(surroundings: THREE.Texture): void {
    this.group.traverse((part) => {
      if (part instanceof THREE.Mesh && part.material instanceof THREE.MeshStandardMaterial)
        part.material.envMap = surroundings;
    });
  }

  show(what: Stance | null): void {
    this.shown = what;
    this.sling.group.visible = what === 'sling';
    this.gun.visible = what === 'gun';
  }

  /** 東西從哪裡飛出去；手還沒舉好就沒有 */
  get mouth(): THREE.Vector3 | null {
    if (this.shown === 'gun') return this.gun.localToWorld(MUZZLE.clone());
    return this.shown === 'sling'
      ? this.sling.group.localToWorld(new THREE.Vector3(0, 1, 0))
      : null;
  }

  /** 跟著手走，朝著瞄準的方向；loose 是剛放手 */
  follow(toward: THREE.Quaternion, loose: boolean): void {
    const { shown } = this;
    if (shown !== 'sling' && shown !== 'gun') return;
    const [side, inward] = shown === 'sling' ? (['L', -1] as const) : (['R', 1] as const);
    const wrist = this.bones(`hand${side}`);
    const finger = this.bones(`finger20${side}`);
    if (!wrist || !finger) return;
    const item = shown === 'sling' ? this.sling.group : this.gun;
    this.hold(item, { wrist, finger, inward }, toward);
    const pinch = this.bones('finger11R');
    if (shown !== 'sling' || !pinch) return;
    this.sling.pull(loose ? null : pinch.getWorldPosition(new THREE.Vector3()));
  }

  private hold(item: THREE.Object3D, grip: Grip, toward: THREE.Quaternion): void {
    const palm = grip.wrist.getWorldPosition(new THREE.Vector3());
    palm.lerp(grip.finger.getWorldPosition(new THREE.Vector3()), 0.85);
    palm.add(new THREE.Vector3(grip.inward * 0.3, 0, 0).applyQuaternion(toward));
    this.group.worldToLocal(palm);
    const parent = this.group.getWorldQuaternion(new THREE.Quaternion()).invert();
    item.position.copy(palm);
    item.quaternion.copy(parent).multiply(toward);
    item.updateMatrixWorld(true);
  }
}
