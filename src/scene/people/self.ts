import me from './assets/me.glb?inline';
import hair from './assets/me_hair.webp';
import locks from './assets/me_hair.bin?inline';
import head from './assets/me_head.webp';
import headBumps from './assets/me_head_n.webp';
import type { Look } from './clothes';
import type { Files } from './model';

/** 你的角色，開始玩了才下載 */
export const selfIn = (look: Look): Files => ({
  look,
  model: me,
  real: { skins: { head: [head, headBumps], opacity: [hair] }, hair: { locks, color: '#1a1716' } },
  manner: 'm',
  scale: 0.95,
});
