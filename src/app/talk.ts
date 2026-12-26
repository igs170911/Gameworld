import type { Seat } from '../rules/types';
import type { TalkChoice } from '../ui/talkMenu';
import { closeTalk, showTalk } from '../ui/talkMenu';
import type { Sound } from '../ui/sound';
import type { Family } from './family';
import { pickFresh } from './fresh';
import { nameOf } from './narration';
import type { Offer } from './offers';
import { offersFor } from './offers';

const PER_PAGE = 4;

/** 走到家人旁邊、或點他們，跳出一排可以說的話 */
export class Talk {
  private seat: Seat | null = null;
  private page = 0;

  constructor(
    private readonly sound: Sound,
    private readonly family: Family,
  ) {}

  open(seat: Seat): void {
    if (this.seat !== seat) this.page = 0;
    this.seat = seat;
    this.render(seat);
  }

  close(): void {
    this.seat = null;
    closeTalk();
  }

  private render(seat: Seat): void {
    const offers = offersFor(seat);
    const start = (this.page * PER_PAGE) % offers.length;
    const choices = offers.slice(start, start + PER_PAGE).map((offer): TalkChoice => {
      return {
        label: offer.say,
        choose: () => {
          this.say(seat, offer);
        },
      };
    });
    showTalk(`跟${nameOf(seat)}說`, choices, {
      more: () => {
        this.page++;
        this.render(seat);
      },
      close: () => {
        this.close();
      },
    });
  }

  private say(seat: Seat, { mood, replies, noise }: Offer): void {
    if (noise) this.sound.make(noise);
    this.family.tell([{ seat, mood, text: pickFresh(replies, Math.random) }]);
  }
}
