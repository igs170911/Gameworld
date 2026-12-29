import * as THREE from 'three';
import type { Block, Spot, Terrain } from '../../terrain';
import { FLOOR, SOLIDS, STREET_GROUND } from '../ground';
import { Close } from './close';
import type { Tree } from './grove';
import type { Survey } from './survey';

/** 多遠以內的東西要算碰撞；房子很大，中心可能比較遠 */
const REACH = 1500;
/** 走多遠重新挑一次 */
const EACH = 120;
/** 樹幹多粗、離多近才算 */
const TRUNK = { radius: 2.4, reach: 500 } as const;
/** 有樹幹的那幾種 */
const TRUNKED = new Set([0, 1, 3]);
/** 牆在畫面上叫什麼名字 */
const WALL = 'wall';

type Round = Terrain['rounds'][number];
interface Wall extends Block {
  readonly turn: number;
  readonly top: number;
  readonly name: string;
}

const HAND: readonly Wall[] = SOLIDS.map((block) => ({ ...block, name: WALL }));

/** 房子、欄杆：[x, z, 半長, 半寬, 轉多少, 多高, 門牌幾號] */
const wallOf = ([
  x = 0,
  z = 0,
  halfX = 0,
  halfZ = 0,
  turn = 0,
  ...rest
]: readonly number[]): Wall => {
  const [high = 0, number = 0] = rest;
  const name = number > 0 ? `house${number}` : WALL;
  return { x, z, halfX, halfZ, turn, top: FLOOR + high, name };
};

/** 整個小鎮會擋路的東西很多，只留你身邊的 */
export class Bounds {
  walls: readonly Wall[] = HAND;
  rounds: readonly Round[] = STREET_GROUND.rounds;
  private readonly allWalls: Close<Wall>;
  private readonly allRounds: Close<Round>;
  private readonly boxes = new Map<Wall, THREE.Mesh>();
  private readonly shape = new THREE.BoxGeometry(2, 1, 2).translate(0, 0.5, 0);
  private readonly floor: THREE.Mesh;
  private last: Spot = { x: 1e6, z: 1e6 };

  constructor(
    { blocks, rounds }: Pick<Survey, 'blocks' | 'rounds'>,
    private readonly trees: Close<Tree>,
  ) {
    this.allWalls = new Close([...HAND, ...blocks.map(wallOf)]);
    const poles = rounds.map(([x = 0, z = 0, radius = 0]) => ({ x, z, radius }));
    this.allRounds = new Close([...STREET_GROUND.rounds, ...poles]);
    const { room } = STREET_GROUND;
    const size = [room.right - room.left, room.front - room.back] as const;
    this.floor = new THREE.Mesh(new THREE.PlaneGeometry(...size).rotateX(-Math.PI / 2));
    this.floor.position.set((room.left + room.right) / 2, FLOOR, (room.back + room.front) / 2);
    this.floor.name = 'floor';
    this.floor.updateMatrixWorld();
  }

  update(at: Spot): void {
    if (Math.hypot(at.x - this.last.x, at.z - this.last.z) < EACH) return;
    this.last = at;
    this.walls = this.allWalls.around(at, REACH);
    const trunks = this.trees
      .around(at, TRUNK.reach)
      .filter(({ kind }) => TRUNKED.has(kind))
      .map(({ x, z, size }) => ({ x, z, radius: TRUNK.radius * size }));
    this.rounds = [...this.allRounds.around(at, REACH), ...trunks];
  }

  /** 看不見的方塊，只用來知道眼睛看到的是牆還是路 */
  stands(): THREE.Object3D[] {
    return [this.floor, ...this.walls.map((wall) => this.box(wall))];
  }

  private box(wall: Wall): THREE.Mesh {
    const old = this.boxes.get(wall);
    if (old) return old;
    const mesh = new THREE.Mesh(this.shape);
    mesh.position.set(wall.x, FLOOR, wall.z);
    mesh.rotation.y = -wall.turn;
    mesh.scale.set(wall.halfX, wall.top - FLOOR, wall.halfZ);
    mesh.name = wall.name;
    mesh.updateMatrixWorld();
    this.boxes.set(wall, mesh);
    return mesh;
  }
}
