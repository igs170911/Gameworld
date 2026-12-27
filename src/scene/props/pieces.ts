import * as THREE from 'three';

function rootOf(parent: number[], i: number): number {
  let at = i;
  let up = parent[at] ?? at;
  while (up !== at) {
    parent[at] = parent[up] ?? up;
    at = up;
    up = parent[at] ?? at;
  }
  return at;
}

/** 位置一樣的點算同一點，不管貼圖座標 */
function welded(position: THREE.BufferAttribute): number[] {
  const seen = new Map<string, number>();
  return Array.from({ length: position.count }, (_, i) => {
    const key = [position.getX(i), position.getY(i), position.getZ(i)]
      .map((n) => n.toFixed(2))
      .join();
    const first = seen.get(key) ?? i;
    seen.set(key, first);
    return first;
  });
}

interface Cluster {
  readonly box: THREE.Box3;
  readonly faces: number[];
}

/** 把相連的三角形分成一塊一塊 */
function islands(geometry: THREE.BufferGeometry, order: readonly number[]): Cluster[] {
  const position = geometry.getAttribute('position') as THREE.BufferAttribute;
  const parent = welded(position);
  for (let i = 0; i < order.length; i += 3) {
    const [a, b, c] = [0, 1, 2].map((k) => rootOf(parent, order[i + k] ?? 0));
    if (a === undefined || b === undefined || c === undefined) continue;
    parent[b] = a;
    parent[rootOf(parent, c)] = a;
  }
  const clusters = new Map<number, Cluster>();
  const point = new THREE.Vector3();
  order.forEach((vertex, i) => {
    const root = rootOf(parent, vertex);
    const cluster = clusters.get(root) ?? { box: new THREE.Box3(), faces: [] };
    clusters.set(root, cluster);
    cluster.box.expandByPoint(point.fromBufferAttribute(position, vertex));
    if (i % 3 === 0) cluster.faces.push(i);
  });
  return [...clusters.values()];
}

/** 靠在一起的塊合成一件，例如相框和裡面的照片 */
function gather(clusters: readonly Cluster[], near: number): Cluster[] {
  const pieces: Cluster[] = [];
  for (const cluster of clusters) {
    const reach = cluster.box.clone().expandByScalar(near);
    const touching = pieces.filter(({ box }) => box.intersectsBox(reach));
    const merged = { box: cluster.box.clone(), faces: [...cluster.faces] };
    for (const piece of touching) {
      merged.box.union(piece.box);
      merged.faces.push(...piece.faces);
      pieces.splice(pieces.indexOf(piece), 1);
    }
    pieces.push(merged);
  }
  return pieces;
}

/** 好幾件東西做在同一個模型裡（三張椅子、四張照片），拆成一件一件才能分開拿。離不到 near 的算同一件 */
export function split(geometry: THREE.BufferGeometry, near: number): THREE.BufferGeometry[] {
  const index = geometry.getIndex();
  if (!index) return [geometry];
  const order = Array.from(index.array);
  const pieces = gather(islands(geometry, order), near);
  pieces.sort((a, b) => a.box.min.z - b.box.min.z || a.box.min.x - b.box.min.x);
  return pieces.map(({ faces }) => {
    const part = new THREE.BufferGeometry();
    const corners = faces.flatMap((i) => order.slice(i, i + 3));
    const used = [...new Set(corners)];
    const renumber = new Map(used.map((old, i) => [old, i]));
    for (const [name, source] of Object.entries(geometry.attributes))
      part.setAttribute(name, pick(source as THREE.BufferAttribute, used));
    part.setIndex(corners.map((corner) => renumber.get(corner) ?? 0));
    return part;
  });
}

function pick(source: THREE.BufferAttribute, used: readonly number[]): THREE.BufferAttribute {
  const { array, itemSize, normalized } = source;
  const data = array.slice(0, used.length * itemSize);
  used.forEach((old, i) => {
    for (let k = 0; k < itemSize; k++) data[i * itemSize + k] = array[old * itemSize + k] ?? 0;
  });
  return new THREE.BufferAttribute(data, itemSize, normalized);
}
