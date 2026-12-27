import type { Seat } from '../rules/types';
import type { Noise } from '../ui/sound';
import type { Remark } from './chatter';
import { LINES } from './lines';
import type { Topic } from './lines';
import script from './lines.json';
import street from './street.json';

export interface Offer {
  /** 你要說的話、要做的事 */
  readonly say: string;
  readonly mood: Remark['mood'];
  readonly replies: readonly string[];
  readonly noise?: Noise;
}

const SHARED: readonly { say: string; topic: Topic; noise?: Noise }[] = [
  { say: '隨便聊聊', topic: 'chat' },
  { say: '幫忙倒茶', topic: 'tea', noise: 'pour' },
  { say: '請吃橘子', topic: 'gift', noise: 'crunch' },
  { say: '拜年', topic: 'greet', noise: 'ring' },
];
const MOODS: readonly string[] = ['laugh', 'surprise', 'worry', 'calm'];
const isMood = (mood: string): mood is Remark['mood'] => MOODS.includes(mood);

/** 路人的話題比較少，也不會收你的橘子 */
const chatWith = (seat: Seat): readonly Offer[] =>
  (street[seat - 1 - LINES.length]?.talks ?? []).map(({ say, replies }) => {
    return { say, mood: 'laugh', replies };
  });

/** 可以跟這個人說的每一件事：先是只有他才有的，每頁再配一個大家都有的 */
export function offersFor(seat: Seat): readonly Offer[] {
  if (seat > LINES.length) return chatWith(seat);
  const own = (script.talks[seat - 1] ?? []).map(({ say, mood, replies }): Offer => ({
    say,
    mood: isMood(mood) ? mood : 'calm',
    replies,
  }));
  const shared = SHARED.map(({ topic, ...rest }): Offer => {
    return { ...rest, mood: 'laugh', replies: LINES[seat - 1]?.[topic] ?? [] };
  });
  const mixed: Offer[] = [];
  while (own.length + shared.length > 0) mixed.push(...own.splice(0, 2), ...shared.splice(0, 1));
  return mixed;
}
