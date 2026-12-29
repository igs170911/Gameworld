import type { Stand } from '../scene/outing';
import type { Stage } from '../scene/stage';
import { hideBubbles } from '../ui/hud';
import { showNote } from '../ui/note';
import type { Sound } from '../ui/sound';
import type { Brawl } from './brawl';
import type { Family } from './family';

/** 畫面暗下來要多久，跟 style.css 的 #fade 一樣 */
const FADE = 450;

interface World {
  readonly stage: Stage;
  readonly sound: Sound;
  readonly family: Family;
}

const pause = (milliseconds: number): Promise<void> =>
  new Promise((resolve) => {
    window.setTimeout(resolve, milliseconds);
  });

/** 從客廳大門走出去，再走回來 */
export class Journey {
  /** 正在開門走過去，先不要做別的事 */
  moving = false;

  constructor(
    private readonly world: World,
    private readonly brawl: Brawl,
  ) {}

  goOut(): void {
    this.world.sound.make('door');
    this.cross(async () => {
      await this.world.stage.outing.prepare();
      this.brawl.begin(false);
      this.world.family.away = true;
      this.world.stage.outing.leaveHome();
      hideBubbles();
      this.brawl.begin(true);
      this.world.sound.hearOutside(true);
    }, '到外面了，左上角是地圖，走回家門口就能進屋');
  }

  goHome(): void {
    this.world.sound.make('door');
    this.cross(() => {
      this.arrive(true);
      return Promise.resolve();
    }, '回到家了');
  }

  /** 直接到鎮上另一個地方；null 是回到家門口 */
  visit(place: (Stand & { readonly name: string }) | null): void {
    this.cross(
      async () => {
        this.brawl.begin(false);
        hideBubbles();
        // 沒載到就留在原地，還是要能動
        await this.world.stage.outing.visit(place).finally(() => {
          this.brawl.begin(true);
        });
      },
      `到${place?.name ?? '阿嬤家門口'}了`,
    );
  }

  /** 在外面就按了坐回位子：直接回座位 */
  hurryHome(): void {
    if (this.world.stage.outing.out) this.arrive(false);
  }

  private arrive(walking: boolean): void {
    const { stage, sound, family } = this.world;
    stage.outing.comeHome();
    hideBubbles();
    family.away = false;
    sound.hearOutside(false);
    if (walking) this.brawl.begin(true);
  }

  private cross(step: () => Promise<void>, note: string): void {
    if (this.moving) return;
    this.moving = true;
    document.body.classList.add('crossing');
    pause(FADE)
      .then(step)
      .then(
        () => {
          showNote(note);
        },
        () => {
          showNote('門打不開，網路可能斷了，等一下再試');
        },
      )
      .finally(() => {
        this.moving = false;
        document.body.classList.remove('crossing');
      })
      .catch(() => undefined);
  }
}
