import { describe, expect, it, vi } from 'vitest';
import { Clips } from '../src/ui/clips';

const index = { sounds: { 叩: [0, 2, 0.5] }, voices: { 嗨: [1, 3, 1.2] } };
const file = Uint8Array.from([1, 2, 3, 4, 5]).buffer;

describe('錄音檔', () => {
  it('切出要的那一段，檔案只下載一次', async () => {
    const fetchFile = vi.fn(() => Promise.resolve(file));
    const clips = new Clips(index, fetchFile);
    expect(clips.seconds('嗨')).toBe(1.2);
    expect(clips.seconds('沒有')).toBeNull();
    expect(await clips.cut('沒有')).toBeNull();
    expect(fetchFile).not.toHaveBeenCalled();
    expect(new Uint8Array((await clips.cut('嗨')) ?? file)).toEqual(Uint8Array.from([2, 3, 4]));
    await clips.cut('嗨');
    expect(fetchFile).toHaveBeenCalledTimes(1);
  });

  it('下載失敗，下次會再試', async () => {
    const fetchFile = vi.fn(() => Promise.resolve(file)).mockRejectedValueOnce(new Error('斷網'));
    const clips = new Clips(index, fetchFile);
    await expect(clips.cut('叩')).rejects.toThrow('斷網');
    expect(await clips.cut('叩')).not.toBeNull();
  });
});
