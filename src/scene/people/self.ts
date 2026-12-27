import me from './assets/me.glb?inline';
import body from './assets/me_body.webp';
import bodyBumps from './assets/me_body_n.webp';
import hair from './assets/me_hair.webp';
import head from './assets/me_head.webp';
import headBumps from './assets/me_head_n.webp';
import { TRACKSUIT } from './fabric';
import type { Files } from './model';

/** 你的角色，開始玩了才下載 */
export const SELF: Files = {
  model: me,
  skins: { body: [body, bodyBumps], head: [head, headBumps], opacity: [hair], fabric: TRACKSUIT },
  manner: 'm',
  scale: 0.95,
};
