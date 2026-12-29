import * as THREE from 'three';
import { Glow } from './glow';
import { Grade } from './grade';

import type { Lights } from './lamps';
import { Mirror } from './mirror';
import { openRain } from './rain';
import type { Weather } from './surface';
import type { Vehicle } from './vehicle';

/** 遠的地方淡到這個顏色：晴天、下雨的傍晚 */
export const HAZE = { fine: '#d9d6cf', rain: '#2a3240' } as const;

/** 下雨的傍晚：雨、路燈、濕路面的倒影、電影的色調 */
export class Evening {
  readonly group = new THREE.Group();
  readonly fog = new THREE.Fog(HAZE.fine);
  private readonly mirror: Mirror;
  private readonly grade = new Grade();
  private readonly glow: Glow;
  private readonly rain: THREE.LineSegments;

  constructor(
    private readonly weather: Weather,
    lights: Lights,
  ) {
    this.mirror = new Mirror(weather);
    this.glow = new Glow(weather, lights);
    this.rain = openRain(weather);
    this.group.add(this.glow.mesh, this.rain);
    this.set(false);
  }

  get raining(): boolean {
    return this.group.visible;
  }

  set(rainy: boolean): void {
    this.group.visible = rainy;
    this.weather.dusk.value = Number(rainy);
    this.weather.haze.value.set(rainy ? HAZE.rain : HAZE.fine);
    this.fog.color.copy(this.weather.haze.value);
    [this.fog.near, this.fog.far] = rainy ? [100, 3200] : [600, 6000];
  }

  update(vehicles: readonly Vehicle[]): void {
    if (this.raining) this.glow.update(vehicles);
  }

  /** 自己畫了就回 true；晴天照平常畫 */
  draw(
    renderer: THREE.WebGLRenderer,
    scene: THREE.Scene,
    camera: THREE.PerspectiveCamera,
    rich: boolean,
  ): boolean {
    if (!this.raining) return false;
    if (rich) {
      // 雨絲太細，倒影裡看不到，不用畫
      this.rain.visible = false;
      this.mirror.draw(renderer, scene, camera);
      this.rain.visible = true;
    } else this.weather.mirrored.value = 0;
    this.grade.draw(renderer, scene, camera);
    return true;
  }
}
