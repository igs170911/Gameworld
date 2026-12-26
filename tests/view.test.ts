import { describe, expect, it } from 'vitest';
import type { ViewMode } from '../src/scene/view';
import { frameView, radians } from '../src/scene/view';

const INSETS = { top: 80, bottom: 250 };

describe('視角', () => {
  it.each([
    [320, 568],
    [390, 760],
    [430, 932],
    [844, 390],
    [1280, 800],
  ])('%i×%i：左右兩邊的人都看得到，視角也不會誇張', (width, height) => {
    for (const mode of ['title', 'seat', 'walk'] satisfies ViewMode[]) {
      const { spread, pitch } = frameView(mode, { width, height }, INSETS);
      expect(spread * (width / height)).toBeGreaterThanOrEqual(0.42);
      expect(spread).toBeLessThanOrEqual(1.05);
      expect(Math.abs(pitch)).toBeLessThan(radians(60));
    }
  });

  it('橫拿手機時，家人的頭在畫面裡，沒被上面的按鈕擋住', () => {
    const size = { width: 844, height: 390 };
    const insets = { top: 52, bottom: 135 };
    const { pitch, spread } = frameView('seat', size, insets);
    const middle = (insets.top + size.height - insets.bottom) / 2;
    const headTop = middle - (Math.tan(radians(-16) - pitch) / spread) * (size.height / 2);
    expect(headTop).toBeGreaterThan(insets.top);
  });
});
