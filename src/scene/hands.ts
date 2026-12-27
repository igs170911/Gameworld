import * as THREE from 'three';
import type { Presence } from './presence';
import type { Props } from './props/props';

/** 東西在手掌的哪裡，手骨頭自己的座標 */
const GRIP = new THREE.Vector3(-0.35, -0.75, 0.25);
export const ME = 'me';

/** 手骨頭 → 手掌握住的位置 */
export const gripOf = (hand: THREE.Object3D): THREE.Vector3 => hand.localToWorld(GRIP.clone());

/** 你手上拿的東西：小的握在手裡，大的舉過頭 */
export class Hands {
  held: string | null = null;

  constructor(
    private readonly props: Props,
    private readonly me: Presence,
  ) {}

  get mass(): number {
    return this.held === null ? 0 : this.props.specOf(this.held).mass;
  }

  take(name: string): boolean {
    if (this.held !== null || !this.me.perform('reach')) return false;
    if (!this.props.lift(name)) return false;
    this.held = name;
    this.me.lifting = this.props.specOf(name).big === true;
    return true;
  }

  letGo(speed: THREE.Vector3): void {
    if (this.held !== null) this.props.release(this.held, speed, ME);
    this.empty();
  }

  /** 手空了，東西破了或被收走了 */
  empty(): void {
    this.held = null;
    this.me.lifting = false;
  }

  /** 砸下去破掉了 */
  shatter(): boolean {
    if (this.held === null || !this.props.smash(this.held)) return false;
    this.empty();
    return true;
  }

  update(): void {
    const mesh = this.held === null ? null : this.props.mesh(this.held);
    if (!mesh) return;
    const { at, heading, hand } = this.me;
    if (!hand) return;
    if (this.me.lifting) {
      const bottom = mesh.geometry.boundingBox?.min.y ?? 0;
      const { y } = gripOf(hand);
      mesh.position.set(at.x, y - bottom, at.z);
      mesh.rotation.set(0, heading, 0);
    } else mesh.position.copy(gripOf(hand));
  }
}
