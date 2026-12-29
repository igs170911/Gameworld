import * as THREE from 'three';
import type { Spot } from '../../terrain';
import type { Lights } from '../lamps';
import type { Pictures } from '../pictures';
import type { Weather } from '../surface';
import { Bounds } from './bounds';
import { Chunks, openWhole } from './chunks';
import { Close } from './close';
import { Crops } from './crops';
import { Grove } from './grove';
import type { Door, Survey } from './survey';

/** 站在門前這麼近，就是要進這一間 */
const DOORSTEP = 16;
/** 走多遠重新挑一次路燈 */
const EACH = 150;

/** 手工那條街以外的整個小鎮 */
export class Wide {
  readonly group = new THREE.Group();
  readonly bounds: Bounds;
  readonly chunks: Chunks;
  private readonly crops: Crops;
  private readonly doors: Close<Door>;
  private last: Spot = { x: 1e6, z: 1e6 };

  private constructor(
    survey: Survey,
    private readonly grove: Grove,
    private readonly lights: Lights,
    { pictures, weather }: { readonly pictures: Pictures; readonly weather: Weather },
  ) {
    this.chunks = new Chunks(pictures, weather);
    this.crops = new Crops(survey, pictures, weather);
    this.bounds = new Bounds(survey, grove.trees);
    this.doors = new Close(survey.doors);
    this.group.add(this.chunks.group, this.crops.group, grove.group);
  }

  static async open(
    survey: Survey,
    lights: Lights,
    looks: { readonly pictures: Pictures; readonly weather: Weather },
  ): Promise<Wide> {
    const grove = new Grove(await openWhole('trees'), looks.pictures, looks.weather);
    const wide = new Wide(survey, grove, lights, looks);
    await wide.chunks.shell();
    return wide;
  }

  /** 在誰家門口 */
  doorAt(at: Spot): string | null {
    const [door] = this.doors.around(at, DOORSTEP);
    return door ? `house${door.number}` : null;
  }

  update(at: Spot): void {
    this.chunks.update(at);
    this.grove.update(at);
    this.crops.update(at);
    this.bounds.update(at);
    if (Math.hypot(at.x - this.last.x, at.z - this.last.z) < EACH) return;
    this.last = at;
    this.lights.gather(at);
  }
}
