import type { Chart } from '../scene/outing';
import type { Stage } from '../scene/stage';
import { Atlas, listPlaces } from '../ui/atlas';
import { find } from '../ui/dom';
import { closeSheet, openSheet } from '../ui/sheets';
import type { Journey } from './journey';

/** 每幾格畫面重畫一次小地圖 */
const EVERY = 3;

const canvasOf = (id: string): HTMLCanvasElement => find(id) as HTMLCanvasElement;

/** 出門以後的小地圖；點開是整張，可以直接過去鎮上的地方 */
export class Guide {
  private atlas: Atlas | null = null;
  private frame = 0;

  constructor(
    private readonly stage: Stage,
    private readonly journey: Journey,
  ) {
    find('radar').addEventListener('click', () => {
      this.unfold();
    });
    window.addEventListener('keydown', ({ key, repeat }) => {
      if (key.toLowerCase() === 'm' && !repeat && !find('radar').hidden) this.unfold();
    });
  }

  update(): void {
    const { chart } = this.stage.outing;
    find('radar').hidden = chart === null;
    if (!chart) return;
    this.frame++;
    if (this.frame % EVERY !== 0) return;
    this.open(chart).radar(canvasOf('radar-map'), this.me);
  }

  private get me(): { x: number; z: number; heading: number } {
    const { at, heading } = this.stage.me;
    return { ...at, heading };
  }

  private open(chart: Chart): Atlas {
    if (this.atlas) return this.atlas;
    this.atlas = new Atlas(chart);
    listPlaces(chart.places, (place) => {
      closeSheet('map');
      this.journey.visit(chart.places.find(({ name }) => name === place?.name) ?? null);
    });
    return this.atlas;
  }

  private unfold(): void {
    const { chart } = this.stage.outing;
    if (!chart || this.journey.moving) return;
    openSheet('map');
    this.open(chart).whole(canvasOf('map-sheet'), this.me);
  }
}
