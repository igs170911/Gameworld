import type { Gesture } from '../scene/people/performer';
import type { Stage } from '../scene/stage';
import { find } from '../ui/dom';
import type { Sound } from '../ui/sound';
import { choice, closeTalk, showTalk } from '../ui/talkMenu';
import type { Brawl } from './brawl';
import type { Deeds } from './deeds';
import type { Driving } from './driving';
import type { Pranks } from './pranks';
import type { Roam } from './roam';
import type { Wardrobe } from './wardrobe';

const SHOWS: readonly { readonly label: string; readonly gesture: Gesture }[] = [
  { label: '揮手', gesture: 'wave' },
  { label: '跳舞', gesture: 'dance' },
  { label: '大笑', gesture: 'laugh' },
  { label: '歡呼', gesture: 'cheer' },
  { label: '拍手', gesture: 'clap' },
  { label: '聳肩', gesture: 'shrug' },
  { label: '罵人', gesture: 'scold' },
  { label: '抓頭', gesture: 'scratch' },
  { label: '東張西望', gesture: 'look' },
  { label: '伸懶腰', gesture: 'stretch' },
  { label: '撿東西', gesture: 'pick' },
];
/** 跳起來多久以後落地 */
const AIRBORNE = 850;
/** 跑這麼快的時候按蹲，是撲倒翻滾 */
const TEARING = 26;

interface World {
  readonly stage: Stage;
  readonly sound: Sound;
  readonly roam: Roam;
  readonly deeds: Deeds;
  readonly brawl: Brawl;
  readonly pranks: Pranks;
  readonly wardrobe: Wardrobe;
  readonly driving: Driving;
}

/** 「動作」按下去的選單 */
function openMenu({ stage, deeds, brawl, pranks, wardrobe }: World): void {
  if (!find('talk').hidden) {
    closeTalk();
    return;
  }
  const shows = SHOWS.map(({ label, gesture }) => {
    return choice(label, () => {
      deeds.perform(gesture);
    });
  });
  const wild = [
    choice('放鞭炮', () => {
      pranks.crackers();
    }),
    choice('掀桌', () => {
      pranks.flip();
    }),
    choice('投降', () => {
      brawl.surrender();
    }),
  ];
  // 外面沒有牌桌可以掀，家人也不在
  showTalk('做動作', [...wardrobe.quick(), ...shows, ...(stage.outing.out ? [] : wild)], {
    close: closeTalk,
  });
}

/** 站著是跳，面前有牆就翻過去、爬上去；蹲著是翻滾 */
function jump({ stage, sound }: World): void {
  if (stage.me.posture === 'crouch') {
    stage.me.perform('roll');
    return;
  }
  if (!stage.me.leap() || stage.me.doing !== 'jump') return;
  window.setTimeout(() => {
    sound.make('land');
  }, AIRBORNE);
}

/** 蹲下、站起來；衝刺的時候是撲出去翻滾 */
function duck({ stage: { me } }: World): void {
  if (me.speed > TEARING) {
    me.perform('roll');
    return;
  }
  me.pose(me.posture === 'crouch' ? 'stand' : 'crouch');
}

/** 按鈕的 id → 做什麼 */
const ACTS: Readonly<Record<string, (world: World) => void>> = {
  jump,
  crouch: duck,
  act: openMenu,
  dash: ({ stage: { me } }) => {
    me.breath.sprinting = !me.breath.sprinting;
  },
  throw: ({ brawl }) => {
    brawl.toss();
  },
  drop: ({ stage }) => {
    stage.scuffle.drop();
  },
  hit: ({ brawl }) => {
    brawl.attack();
  },
  honk: ({ driving }) => {
    driving.honk();
  },
};
const KEYS: Readonly<Record<string, string>> = {
  ' ': 'jump',
  c: 'crouch',
  f: 'throw',
  g: 'drop',
  e: 'hit',
};
/** 在車上只有喇叭 */
const AT_WHEEL: typeof KEYS = { ' ': 'honk', e: 'honk' };

/** 走動時右下角的動作按鈕；電腦用空白鍵跳、C 蹲下、F 丟、G 放下、E 打、Shift 衝刺、R 用面前的東西或上下車 */
export function wireMoves(world: World): void {
  const run = (id: string): void => {
    if (!world.brawl.busy) ACTS[id]?.(world);
  };
  for (const id of Object.keys(ACTS))
    find(id).addEventListener('click', () => {
      run(id);
    });
  // 站著先按住 Shift 再走也算衝刺，所以每次按鍵都看一次
  for (const type of ['keydown', 'keyup'] as const)
    window.addEventListener(type, ({ key, shiftKey }) => {
      if (shiftKey || key === 'Shift')
        world.stage.me.breath.sprinting = shiftKey && world.roam.walking;
    });
  window.addEventListener('keydown', ({ key, repeat, target }) => {
    if (!world.roam.walking || repeat || target instanceof HTMLButtonElement) return;
    if (key.toLowerCase() === 'r') find('poke').click();
    else run((world.driving.on ? AT_WHEEL : KEYS)[key.toLowerCase()] ?? '');
  });
}
