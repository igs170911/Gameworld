import * as THREE from 'three';
import { DEFAULT_RULES, KINDS } from '../rules/config';
import type { CardId, Game, Seat } from '../rules/types';
import { CardField } from './cardField';
import type { HandArea } from './handLayout';
import { HandView } from './handView';
import type { Pose } from './layout';
import { layoutTable, scatter } from './layout';
import type { Peek, Tabletop } from './tabletop';

const DECK: Pose = { at: [0, 0.6, 0], turn: [Math.PI / 2, 0, 0], scale: 0.95 };

/** 老鼠牌的桌面。只照牌局狀態擺牌，不會自己改牌局 */
export class CardTable implements Tabletop {
  readonly board: THREE.Object3D;
  readonly overlay: HandView;
  private readonly table: CardField;
  private game: Game | null = null;
  private away: ReadonlySet<Seat> = new Set();
  private secrets: ReadonlySet<CardId> = new Set();

  constructor(atlas: HTMLCanvasElement) {
    const count = DEFAULT_RULES.copies * KINDS;
    const map = new THREE.CanvasTexture(atlas);
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = 8;
    this.table = new CardField(map, count);
    this.overlay = new HandView(map, count);
    this.board = this.table.mesh;
  }

  /** 換到新的牌局狀態；fresh 代表剛發牌，整副牌從桌子中間發出去 */
  sync(game: Game, fresh: boolean): void {
    this.game = game;
    const poses = layoutTable(game, this.away);
    const hidden = game.phase.name === 'over' ? [] : game.players.slice(1).flatMap((p) => p.hand);
    this.secrets = new Set(hidden);
    this.table.conceal(this.secrets);
    if (fresh)
      this.table.moveTo(poses, { duration: 0.5, stagger: 0.007, arc: 0.12, startAt: DECK });
    else this.table.moveTo(poses, { duration: 0.42, arc: 0.18 });
  }

  setHand(cards: readonly CardId[], area: HandArea, top: number, selected: CardId | null): void {
    this.overlay.show(cards, area, top, selected);
  }

  look(ray: THREE.Raycaster, limit: number): Peek | null {
    this.table.mesh.computeBoundingSphere();
    const [card] = ray.intersectObject(this.table.mesh);
    if (card?.instanceId === undefined || card.distance >= limit) return null;
    return this.secrets.has(card.instanceId) ? 'secret' : 'open';
  }

  /** 有人離開位子或坐回來，手牌就放下或拿起來 */
  leave(away: ReadonlySet<Seat>): void {
    this.away = away;
    if (this.game) this.sync(this.game, false);
  }

  scatter(): void {
    if (this.game) this.table.moveTo(scatter(this.game), { duration: 0.9, arc: 0.5 });
  }

  resize(width: number, height: number): void {
    this.overlay.resize(width, height);
  }

  update(dt: number): void {
    this.table.update(dt);
    this.overlay.update(dt);
  }
}
