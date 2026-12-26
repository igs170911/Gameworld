import * as THREE from 'three';

/** 圖放大一點，湊近往上看也看不到邊 */
const SPREAD = 1.2;

/** 門外、窗外看得到的景色：一張大圖立在後面。之後真的走得出去，就換成那個地方的模型 */
export function hangOutlook(board: THREE.Mesh, view: THREE.Texture, facing: number): void {
  board.geometry.computeBoundingBox();
  const size = (board.geometry.boundingBox ?? new THREE.Box3()).getSize(new THREE.Vector3());
  const sheet = new THREE.PlaneGeometry(size.x * SPREAD, size.y * SPREAD);
  board.geometry = sheet.translate(0, (size.y * (SPREAD - 1)) / 2, 0).rotateY(facing);
  board.material = new THREE.MeshBasicMaterial({ map: view, toneMapped: false });
}
