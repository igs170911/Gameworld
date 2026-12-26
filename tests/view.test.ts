import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import type { ViewMode } from '../src/scene/view';
import { anglesOf, direction, frameView, PANORAMA, radians } from '../src/scene/view';

const SCREENS = [
  [320, 568],
  [390, 760],
  [430, 932],
  [844, 390],
  [1280, 800],
] as const;
const INSETS = { top: 80, bottom: 250 };

describe('從座位看出去', () => {
  it('角度和方向可以互相換算', async () => {
    const lon = fc.double({ min: -79, max: 79, noNaN: true });
    const lat = fc.double({ min: -85, max: 38, noNaN: true });
    await fc.assert(
      fc.property(lon, lat, (a, b) => {
        const [x, y] = anglesOf(direction(a, b));
        expect(x).toBeCloseTo(a, 6);
        expect(y).toBeCloseTo(b, 6);
        return Promise.resolve();
      }),
    );
  });

  it('正前方是 -z，右邊是 +x', () => {
    expect(direction(0, 0)[2]).toBeCloseTo(-1);
    expect(direction(90, 0)[0]).toBeCloseTo(1);
  });

  it.each(SCREENS)('%i×%i：左右兩邊的人都看得到', (width, height) => {
    const { spread } = frameView('seat', { width, height }, INSETS);
    expect(spread * (width / height)).toBeGreaterThanOrEqual(0.42);
  });

  it.each(SCREENS)('%i×%i：往上轉到底也不會看到環景圖外面', (width, height) => {
    for (const mode of ['title', 'seat', 'room'] satisfies ViewMode[]) {
      const view = frameView(mode, { width, height }, INSETS);
      const top = view.pitch + view.up + Math.atan(view.spread);
      expect(top).toBeLessThanOrEqual(radians(PANORAMA.high + 2));
      expect(view.yawLimit).toBeGreaterThanOrEqual(0);
      expect(view.yawLimit + Math.atan(view.spread * (width / height))).toBeLessThanOrEqual(
        Math.max(radians(PANORAMA.lon), Math.atan(view.spread * (width / height))) + 1e-9,
      );
    }
  });
});
