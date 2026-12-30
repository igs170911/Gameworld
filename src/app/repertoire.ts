import type { Gesture } from '../scene/people/performer';
import type { Stage } from '../scene/stage';
import { find } from '../ui/dom';
import { showNote } from '../ui/note';
import type { TalkChoice } from '../ui/talkMenu';
import { choice, closeTalk, showTalk } from '../ui/talkMenu';
import type { Brawl } from './brawl';
import type { Deeds } from './deeds';
import type { Marksman } from './marksman';
import type { Pranks } from './pranks';
import type { Snack } from './snack';
import type { Wardrobe } from './wardrobe';

type Show = readonly [label: string, gesture: Gesture];

const DAILY: readonly Show[] = [
  ['自拍', 'selfie'],
  ['拍照', 'photo'],
  ['講手機', 'phone'],
  ['滑手機', 'text'],
  ['喝汽水', 'soda'],
  ['抽菸', 'smoke'],
];
const GREETINGS: readonly Show[] = [
  ['揮手', 'wave'],
  ['比讚', 'thumb'],
  ['敬禮', 'salute'],
  ['點頭', 'nod'],
  ['搖頭', 'refuse'],
  ['拍手', 'clap'],
  ['歡呼', 'cheer'],
  ['大笑', 'laugh'],
  ['聳肩', 'shrug'],
  ['罵人', 'scold'],
];
const FUN: readonly Show[] = [
  ['跳舞', 'dance'],
  ['搖擺', 'groove'],
  ['搞笑舞', 'silly'],
  ['伸懶腰', 'stretch'],
  ['抓頭', 'scratch'],
  ['東張西望', 'look'],
  ['撿東西', 'pick'],
];

/** 選單上的動作要用到的東西 */
export interface Repertoire {
  readonly stage: Stage;
  readonly deeds: Deeds;
  readonly brawl: Brawl;
  readonly pranks: Pranks;
  readonly wardrobe: Wardrobe;
  readonly marksman: Marksman;
  readonly snack: Snack;
}

/** 坐在地上、靠牆 */
function rests({ me, outing }: Stage): TalkChoice[] {
  return [
    choice(outing.out ? '坐路邊' : '坐地上', () => {
      me.lounge('ground');
    }),
    choice('靠牆', () => {
      if (!me.lounge('lean')) showNote('旁邊沒有牆可以靠，走近一點');
    }),
  ];
}

/** 彈弓、水槍，還有躲起來 */
function toys({ marksman }: Repertoire): TalkChoice[] {
  return [
    choice('彈弓', () => {
      marksman.draw('sling');
    }),
    choice('水槍', () => {
      marksman.draw('gun');
    }),
    choice('躲起來', () => {
      marksman.hide();
    }),
  ];
}

function mischief({ brawl, pranks }: Repertoire): TalkChoice[] {
  return [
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
}

/** 一頁一頁的：日常、打招呼、好玩的 */
function open(world: Repertoire, page: number): void {
  const { stage, deeds, wardrobe, snack } = world;
  const list = (shows: readonly Show[]): TalkChoice[] =>
    shows.map(([label, gesture]) =>
      choice(label, () => {
        deeds.perform(gesture);
      }),
    );
  // 外面沒有牌桌可以掀，家人也不在
  const wild = stage.outing.out ? [] : mischief(world);
  const pages = [
    ['日常', [...snack.bites(), ...wardrobe.quick(), ...list(DAILY), ...rests(stage)]],
    ['打招呼', list(GREETINGS)],
    ['好玩的', [...toys(world), ...list(FUN), ...wild]],
  ] as const;
  const [title, choices] = pages[page] ?? pages[0];
  showTalk(title, choices, {
    next: '下一頁',
    more: () => {
      open(world, (page + 1) % pages.length);
    },
    close: closeTalk,
  });
}

/** 「動作」按下去的選單，再按一次收起來 */
export function toggleRepertoire(world: Repertoire): void {
  if (find('talk').hidden) open(world, 0);
  else closeTalk();
}
