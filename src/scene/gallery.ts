import * as THREE from 'three';
import type { Who } from './cast';
import type { Folk } from './folk';
import type { Photo, Portrait } from './people/photo';
import { EYE } from './view';

/** 坐在位子上的時候，把家人換成寫實照片；站起來走動就換回 3D 的人 */
export class Gallery {
  readonly group = new THREE.Group();
  private readonly photos = new Map<Folk, Photo>();

  /** 照片很小，跟人一起下載 */
  async hang(folk: readonly Folk[]): Promise<void> {
    const [{ Photo }, { PORTRAITS }] = await Promise.all([
      import('./people/photo'),
      import('./people/portraits'),
    ]);
    const eye = new THREE.Vector3(...EYE);
    await Promise.all(
      folk.map(async (person) => {
        const portraits: Partial<Record<Who, Portrait>> = PORTRAITS;
        const portrait = portraits[person.actor.name];
        if (!portrait) return;
        const photo = await Photo.open(portrait, person.actor, eye);
        this.photos.set(person, photo);
        this.group.add(photo.mesh);
      }),
    );
  }

  /** still 是你坐好了、眼睛沒有在移動 */
  update(time: number, dt: number, still: boolean): void {
    for (const [person, photo] of this.photos) {
      photo.update(person.actor, time, dt, {
        shown: still && person.temper.seated,
        coated: person.outfit?.coated ?? true,
      });
      person.pose(photo.covering ? photo.face : null);
    }
  }
}
