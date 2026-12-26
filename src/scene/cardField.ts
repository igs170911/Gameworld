import * as THREE from 'three';
import { ATLAS } from '../art/cardAtlas';
import { kindOf } from '../rules/hand';
import type { CardId } from '../rules/types';
import type { Pose } from './layout';
import { CARD } from './layout';

interface Placement {
  readonly position: THREE.Vector3;
  readonly quaternion: THREE.Quaternion;
  readonly scale: number;
}

interface Flight {
  from: Placement;
  to: Placement;
  pose: Pose;
  time: number;
  readonly delay: number;
  readonly duration: number;
  readonly arc: number;
}

export interface FlightStyle {
  readonly duration: number;
  /** 每張牌晚多久出發，發牌時用 */
  readonly stagger?: number;
  /** 飛行時拋多高，相對於距離 */
  readonly arc?: number;
  readonly startAt?: Pose;
}

const cellOrigin = (cell: number): [number, number] => [
  (cell % ATLAS.columns) / ATLAS.columns,
  1 - (Math.floor(cell / ATLAS.columns) + 1) / ATLAS.rows,
];

function cardGeometry(): THREE.BufferGeometry {
  const { width: w, height: h, thickness } = CARD;
  const outline = new THREE.Shape();
  const r = 0.045;
  outline.moveTo(-w / 2 + r, -h / 2);
  outline.lineTo(w / 2 - r, -h / 2).quadraticCurveTo(w / 2, -h / 2, w / 2, -h / 2 + r);
  outline.lineTo(w / 2, h / 2 - r).quadraticCurveTo(w / 2, h / 2, w / 2 - r, h / 2);
  outline.lineTo(-w / 2 + r, h / 2).quadraticCurveTo(-w / 2, h / 2, -w / 2, h / 2 - r);
  outline.lineTo(-w / 2, -h / 2 + r).quadraticCurveTo(-w / 2, -h / 2, -w / 2 + r, -h / 2);
  const geometry = new THREE.ExtrudeGeometry(outline, { depth: thickness, bevelEnabled: false });
  geometry.translate(0, 0, -thickness / 2);
  paintSides(geometry);
  return geometry;
}

/** 正面對到自己的生肖格，背面固定對到牌背，側邊取紙張顏色 */
function paintSides(geometry: THREE.BufferGeometry): void {
  const position = geometry.getAttribute('position');
  const normal = geometry.getAttribute('normal');
  const uv = geometry.getAttribute('uv');
  const front = new Float32Array(position.count);
  const [backU, backV] = cellOrigin(ATLAS.back);
  for (let i = 0; i < position.count; i++) {
    const facing = Math.round(normal.getZ(i));
    const u = (position.getX(i) / CARD.width + 0.5) / ATLAS.columns;
    const v = (position.getY(i) / CARD.height + 0.5) / ATLAS.rows;
    front[i] = facing > 0 ? 1 : 0;
    if (facing > 0) uv.setXY(i, u, v);
    else if (facing < 0) uv.setXY(i, backU + 1 / ATLAS.columns - u, backV + v);
    else uv.setXY(i, backU + 0.004, backV + 0.004);
  }
  geometry.setAttribute('front', new THREE.BufferAttribute(front, 1));
}

function cardMaterial(map: THREE.Texture, toneMapped: boolean): THREE.Material {
  const material = new THREE.MeshStandardMaterial({ map, roughness: 0.62, toneMapped });
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        '#include <common>\nattribute vec2 cell;\nattribute float front;',
      )
      .replace('#include <uv_vertex>', '#include <uv_vertex>\nvMapUv += cell * front;');
  };
  return material;
}

const placement = ({ at, turn, scale }: Pose): Placement => ({
  position: new THREE.Vector3(...at),
  quaternion: new THREE.Quaternion().setFromEuler(new THREE.Euler(...turn, 'YXZ')),
  scale,
});

const easeOut = (t: number): number => 1 - (1 - t) ** 3;

const samePose = (a: Pose, b: Pose): boolean =>
  a.scale === b.scale &&
  a.at.every((n, i) => n === b.at[i]) &&
  a.turn.every((n, i) => n === b.turn[i]);

const GONE: Pose = { at: [0, 0, 0], turn: [0, 0, 0], scale: 0 };

/** 一整副牌，只用一次繪製；給它每張牌的目的地，它負責飛過去 */
export class CardField {
  readonly mesh: THREE.InstancedMesh;
  private readonly flights = new Map<CardId, Flight>();
  private readonly matrix = new THREE.Matrix4();

  /** toneMapped 關掉時顏色照原圖，給手牌用 */
  constructor(map: THREE.Texture, count: number, toneMapped = true) {
    const geometry = cardGeometry();
    const cells = Float32Array.from({ length: count * 2 }, (_, i) => {
      const origin = cellOrigin(kindOf(Math.floor(i / 2)));
      return origin[i % 2] ?? 0;
    });
    geometry.setAttribute('cell', new THREE.InstancedBufferAttribute(cells, 2));
    this.mesh = new THREE.InstancedMesh(geometry, cardMaterial(map, toneMapped), count);
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = true;
    this.mesh.receiveShadow = true;
    for (let card = 0; card < count; card++) this.jump(card, GONE);
  }

  /** 直接放好，不飛 */
  jump(card: CardId, pose: Pose): void {
    const place = placement(pose);
    this.flights.set(card, {
      from: place,
      to: place,
      pose,
      time: 1,
      delay: 0,
      duration: 1,
      arc: 0,
    });
    this.write(card, place);
  }

  moveTo(poses: ReadonlyMap<CardId, Pose>, style: FlightStyle): void {
    let order = 0;
    for (const [card, pose] of poses) {
      const now = this.flights.get(card);
      if (!now || (samePose(now.pose, pose) && !style.startAt)) continue;
      const from = style.startAt ? placement(style.startAt) : this.where(now);
      this.flights.set(card, {
        from,
        to: placement(pose),
        pose,
        time: 0,
        delay: order * (style.stagger ?? 0),
        duration: style.duration,
        arc: style.arc ?? 0,
      });
      order++;
    }
  }

  poseOf(card: CardId): Pose {
    return this.flights.get(card)?.pose ?? GONE;
  }

  /** 回傳還有沒有牌在動 */
  update(dt: number): boolean {
    let moving = false;
    for (const [card, flight] of this.flights) {
      if (flight.time >= flight.delay + flight.duration) continue;
      flight.time += dt;
      moving = true;
      this.write(card, this.where(flight));
    }
    return moving;
  }

  private where(flight: Flight): Placement {
    const raw = (flight.time - flight.delay) / flight.duration;
    const t = easeOut(Math.min(1, Math.max(0, raw)));
    const position = flight.from.position.clone().lerp(flight.to.position, t);
    const distance = flight.from.position.distanceTo(flight.to.position);
    position.y += Math.sin(t * Math.PI) * distance * flight.arc;
    return {
      position,
      quaternion: flight.from.quaternion.clone().slerp(flight.to.quaternion, t),
      scale: THREE.MathUtils.lerp(flight.from.scale, flight.to.scale, t),
    };
  }

  private write(card: CardId, place: Placement): void {
    this.matrix.compose(
      place.position,
      place.quaternion,
      new THREE.Vector3().setScalar(place.scale),
    );
    this.mesh.setMatrixAt(card, this.matrix);
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}
