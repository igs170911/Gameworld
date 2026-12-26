import type { Gesture } from '../scene/player/performer';
import type { Stage } from '../scene/stage';
import { find } from '../ui/dom';
import type { Sound } from '../ui/sound';
import { closeTalk, showTalk } from '../ui/talkMenu';
import type { Deeds } from './deeds';
import type { Roam } from './roam';

const SHOWS: readonly { readonly label: string; readonly gesture: Gesture }[] = [
  { label: '跳舞', gesture: 'dance' },
  { label: '揮手', gesture: 'wave' },
  { label: '伸懶腰', gesture: 'stretch' },
  { label: '撿東西', gesture: 'pick' },
];
/** 跳起來多久以後落地 */
const AIRBORNE = 850;
interface World {
  readonly stage: Stage;
  readonly sound: Sound;
  readonly roam: Roam;
  readonly deeds: Deeds;
}

/** 走動時右下角的動作按鈕；電腦用空白鍵跳、C 蹲下、F 丟 */
export function wireMoves({ stage, sound, roam, deeds }: World): void {
  const crouch = find('crouch');
  const jump = (): void => {
    if (!stage.me.perform('jump')) return;
    window.setTimeout(() => {
      sound.make('land');
    }, AIRBORNE);
  };
  const duck = (): void => {
    const down = stage.me.posture === 'crouch';
    stage.me.pose(down ? 'stand' : 'crouch');
  };
  const toss = (): void => {
    deeds.toss();
  };
  const menu = (): void => {
    if (!find('talk').hidden) {
      closeTalk();
      return;
    }
    const choices = SHOWS.map(({ label, gesture }) => ({
      label,
      choose: () => {
        closeTalk();
        deeds.perform(gesture);
      },
    }));
    showTalk('做動作', choices, { close: closeTalk });
  };
  find('jump').addEventListener('click', jump);
  crouch.addEventListener('click', duck);
  find('throw').addEventListener('click', toss);
  find('act').addEventListener('click', menu);
  const keys: Readonly<Record<string, () => void>> = { ' ': jump, c: duck, f: toss };
  window.addEventListener('keydown', (event) => {
    if (!roam.walking || event.repeat || event.target instanceof HTMLButtonElement) return;
    keys[event.key]?.();
  });
}
