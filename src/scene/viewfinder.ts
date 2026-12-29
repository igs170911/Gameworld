import * as THREE from 'three';

/** 用手機拍：自拍是拍自己，拍照是拍面前的東西 */
export type Shot = 'selfie' | 'photo';

/** 自拍時手機離臉多遠、比眼睛高多少、往旁邊偏多少，看著臉下面一點 */
const SELFIE = { away: 7.4, above: 1.2, aside: -1.6, low: 1.1 } as const;
/** 拍照時手機在臉前面多遠；看多遠、往下多少 */
const PHOTO = { away: 2.6, far: 30, low: 3 } as const;

interface Holder {
  /** 頭在哪裡 */
  readonly head: THREE.Vector3;
  readonly heading: number;
}

/** 把鏡頭擺到手機的位置 */
export function lookThrough(camera: THREE.Camera, shot: Shot, { head, heading }: Holder): void {
  const ahead = new THREE.Vector3(Math.sin(heading), 0, Math.cos(heading));
  const left = new THREE.Vector3(ahead.z, 0, -ahead.x);
  const { away } = shot === 'selfie' ? SELFIE : PHOTO;
  camera.position.copy(head).addScaledVector(ahead, away);
  const goal = head.clone();
  if (shot === 'selfie') {
    camera.position.addScaledVector(left, SELFIE.aside).y += SELFIE.above;
    goal.y -= SELFIE.low;
  } else {
    goal.addScaledVector(ahead, PHOTO.far).y -= PHOTO.low;
  }
  camera.lookAt(goal);
  camera.updateMatrixWorld();
}
