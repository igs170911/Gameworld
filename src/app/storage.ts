import type { Level } from '../ai/player';
import { DEFAULT_RULES } from '../rules/config';
import type { Game } from '../rules/types';
import type { Look } from '../scene/people/clothes';
import { readLook } from './closet';

export interface Settings {
  readonly level: Level;
  readonly pace: 'slow' | 'normal' | 'fast';
  readonly sound: 'on' | 'off';
  /** 家人說話的聲音；泡泡一直都有 */
  readonly voice: 'on' | 'off';
  readonly music: 'on' | 'off';
  /** 外面的天氣：雨後的傍晚，或晴天 */
  readonly weather: 'rain' | 'fine';
}
export interface Saved {
  readonly version: string;
  readonly settings: Settings;
  readonly scores: readonly number[];
  readonly game: Game;
}

const KEY = 'laoshu';
/** 穿什麼另外存，牌局重來衣服也不會變 */
const LOOK_KEY = 'laoshu-look';
/** 規則一改，舊的牌局就不能接著玩，所以把規則放進版本 */
export const SAVE_VERSION = `2-${JSON.stringify(DEFAULT_RULES)}`;
export const DEFAULT_SETTINGS: Settings = {
  level: 'normal',
  pace: 'normal',
  sound: 'on',
  voice: 'on',
  music: 'on',
  weather: 'rain',
};

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null;

export function isSaved(value: unknown): value is Saved {
  if (!isRecord(value) || value['version'] !== SAVE_VERSION) return false;
  const { scores, game, settings } = value;
  return (
    Array.isArray(scores) && isRecord(game) && Array.isArray(game['players']) && isRecord(settings)
  );
}

export function load(): Saved | null {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(KEY) ?? 'null');
    // 舊存檔可能少了新的設定，用預設值補上
    return isSaved(value)
      ? { ...value, settings: { ...DEFAULT_SETTINGS, ...value.settings } }
      : null;
  } catch {
    return null;
  }
}

export function save(saved: Saved): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(saved));
  } catch {
    // 無痕模式可能不能存，遊戲照樣能玩
  }
}

export function loadLook(): Look {
  try {
    return readLook(JSON.parse(localStorage.getItem(LOOK_KEY) ?? 'null'));
  } catch {
    return readLook(null);
  }
}

export function saveLook(look: Look): void {
  try {
    localStorage.setItem(LOOK_KEY, JSON.stringify(look));
  } catch {
    // 跟上面一樣，不能存就算了
  }
}
