import type { Seat } from '../rules/types';
import type { ClothId, Slot } from '../scene/people/clothes';
import { CLOTHES } from '../scene/people/clothes';
import type { Gesture } from '../scene/people/performer';
import type { Stage } from '../scene/stage';
import { showNote } from '../ui/note';
import type { Sound } from '../ui/sound';
import type { TalkChoice } from '../ui/talkMenu';
import { choice, closeTalk, showTalk } from '../ui/talkMenu';
import type { Change } from './closet';
import { dressed, Layers, MINE, quickChanges } from './closet';
import { nameOf } from './narration';
import { loadLook, saveLook } from './storage';

const SLOTS: readonly { readonly slot: Slot; readonly label: string }[] = [
  { slot: 'top', label: '上衣' },
  { slot: 'bottom', label: '褲子' },
  { slot: 'shoes', label: '鞋子' },
  { slot: 'hat', label: '帽子' },
];
/** 換哪裡，身體怎麼動 */
const MOVES: Record<Slot, Gesture> = {
  top: 'stretch',
  bottom: 'pick',
  shoes: 'pick',
  hat: 'stretch',
};
/** 動作做到一半衣服才換過去（毫秒） */
const HALFWAY = 650;
/** 家人自己覺得冷或熱，隔多久一次（秒） */
const WEATHER = { least: 150, more: 200 } as const;
const FAMILY: readonly Seat[] = [1, 2, 3];

const nextWeather = (): number => WEATHER.least + WEATHER.more * Math.random();

interface World {
  readonly stage: Stage;
  readonly sound: Sound;
}

/** 換衣服：你在衣櫃前面換；家人的外套他們自己穿脫 */
export class Wardrobe {
  private look = loadLook();
  /** 上次穿的外套 */
  private coat: ClothId | undefined;
  private readonly layers = new Layers();
  private wait = nextWeather();

  constructor(private readonly world: World) {}

  /** 打開衣櫃：先選換哪裡 */
  open(): void {
    const choices = SLOTS.map(({ slot, label }): TalkChoice => {
      return {
        label,
        choose: () => {
          this.browse(slot);
        },
      };
    });
    showTalk('換哪裡？', choices, { close: closeTalk });
  }

  /** 動作選單裡的：隨手脫外套、拿下帽子 */
  quick(): readonly TalkChoice[] {
    return quickChanges(this.look, this.coat).map(({ label, ...change }) =>
      choice(label, () => {
        this.change(change);
      }),
    );
  }

  /** 跟家人說話時可以問的 */
  suggest(seat: Seat): TalkChoice {
    return choice(this.layers.isWarm(seat) ? '會不會熱？' : '會不會冷？', () => {
      this.shed(seat);
    });
  }

  /** 家人坐久了也會自己加衣服、脫衣服 */
  update(dt: number): void {
    this.wait -= dt;
    if (this.wait > 0) return;
    this.wait = nextWeather();
    const seat = FAMILY[Math.floor(Math.random() * FAMILY.length)];
    if (seat !== undefined && !this.world.stage.outing.out) this.shed(seat);
  }

  private browse(slot: Slot): void {
    const wearing = this.look[slot];
    const choices = MINE[slot]
      .filter((id) => id !== wearing)
      .map((id) =>
        choice(CLOTHES[id].name, () => {
          this.change({ slot, id });
        }),
      );
    if (slot === 'hat' && wearing !== null)
      choices.push(
        choice('不戴帽子', () => {
          this.change({ slot, id: null });
        }),
      );
    showTalk('換哪一件？', choices, { close: closeTalk });
  }

  private change(change: Change): void {
    const { me } = this.world.stage;
    if (!me.outfit) {
      showNote('衣服還在路上，等一下再換');
      return;
    }
    me.showFront();
    if (!me.perform(MOVES[change.slot])) return;
    if (CLOTHES[this.look.top].outer) this.coat = this.look.top;
    this.look = dressed(this.look, change);
    saveLook(this.look);
    const { slot, id } = change;
    this.swap(() => me.outfit?.wear(slot, id));
  }

  private shed(seat: Seat): void {
    const folk = this.world.stage.scuffle.person(seat);
    if (!folk?.outfit || !folk.temper.seated) return;
    const { outfit } = folk;
    const id = this.layers.flip(seat);
    if (id === null) return;
    folk.gesture('tableEase');
    const verb = this.layers.isWarm(seat) ? '穿上' : '脫掉外衣，剩下';
    showNote(`${nameOf(seat)}${verb}${CLOTHES[id].name}`);
    this.swap(() => outfit.wear('top', id));
  }

  private swap(wear: () => Promise<void> | undefined): void {
    this.world.sound.make('draw');
    window.setTimeout(() => {
      wear()?.catch(() => {
        showNote('衣服拿不到，網路可能斷了');
      });
    }, HALFWAY);
  }
}
