import { afterEach, describe, expect, it, vi } from 'vitest';
import { handOrder } from '../src/app/narration';
import { viewResult } from '../src/app/resultView';
import type { Saved } from '../src/app/storage';
import { DEFAULT_SETTINGS, isSaved, load, save, SAVE_VERSION } from '../src/app/storage';
import { ME, Table } from '../src/app/table';
import { seededRandom } from '../src/rules/random';
import type { Game } from '../src/rules/types';
import { cards, table as setup, thrown } from './helpers';

const seated = (game: Game): Table => {
  const saved: Saved = {
    version: SAVE_VERSION,
    settings: DEFAULT_SETTINGS,
    scores: [100, 100, 100, 100],
    game,
  };
  return new Table(saved, seededRandom(1));
};

/** 讓真人照提示打，直到這局結束 */
function playRound(table: Table): void {
  for (let i = 0; i < 400 && table.game.phase.name !== 'over'; i++) {
    if (!table.waiting) table.advance();
    else if (table.prompt.choices[0]) table.act(table.prompt.choices[0]);
    else {
      table.act('hint');
      table.act('discard');
    }
  }
}

describe('Table 一個人對三個電腦', () => {
  it('可以打完一局、算分、再開下一局', () => {
    for (let seed = 0; seed < 12; seed++) {
      const table = new Table(null, seededRandom(seed));
      playRound(table);
      expect(table.game.phase.name).toBe('over');
      expect(table.waiting).toBe(true);
      expect(table.scores.reduce((a, b) => a + b, 0)).toBe(400);
      const winner = table.game.phase.name === 'over' ? table.game.phase.result.winner : null;
      table.nextRound();
      expect(table.game.dealer).toBe(winner);
    }
  });

  it('掀桌重發：分數不變，莊家不變', () => {
    const table = new Table(null, seededRandom(4));
    const { scores, game } = table;
    table.redeal();
    expect(table.game).not.toBe(game);
    expect(table.game.dealer).toBe(game.dealer);
    expect(table.scores).toEqual(scores);
  });

  it('第一次點是選牌，換一張點不會丟，再點同一張才丟', () => {
    const table = new Table(null, seededRandom(1));
    const [first = -1, second = -1] = handOrder(table.game, ME);
    expect(table.pick(first)).toBe(false);
    expect(table.pick(second)).toBe(false);
    expect(table.pick(second)).toBe(true);
    expect(table.game.river.at(-1)?.card).toBe(second);
    expect(table.selected).toBeNull();
    expect(table.pick(first)).toBe(false);
  });

  it('沒選牌就按丟出、輪到自己時叫電腦走，都不會有事', () => {
    const table = new Table(null, seededRandom(1));
    const before = table.game;
    table.act('discard');
    table.advance();
    expect(table.game).toBe(before);
  });

  it('自摸、暗槓按鈕有效', () => {
    const win = seated(setup({ hands: [cards('鼠鼠鼠牛牛牛虎虎'), [], [], []] }));
    win.act('self-win');
    expect(win.scores).toEqual([145, 85, 85, 85]);
    const kong = seated(setup({ hands: [cards('鼠鼠鼠鼠牛虎兔龍'), [], [], []] }));
    kong.act('kong-0');
    expect(kong.game.players[0]?.melds).toHaveLength(1);
  });

  it('問要不要時可以說不要', () => {
    const hands = [cards('鼠鼠牛虎兔龍蛇'), [], [], []];
    const table = seated(setup({ hands, phase: thrown('鼠', 3) }));
    expect(table.waiting).toBe(true);
    table.act('pass');
    expect(table.game.players[0]?.melds).toEqual([]);
    expect(table.game.players[0]?.hand).toHaveLength(8);
  });
});

describe('存檔', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });
  const fakeStorage = (): void => {
    const data = new Map<string, string>();
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => data.get(k) ?? null,
      setItem: (k: string, v: string) => data.set(k, v),
    });
  };

  it('存了可以接著玩', () => {
    fakeStorage();
    expect(load()).toBeNull();
    const table = new Table(null, seededRandom(5));
    save(table.snapshot());
    expect(new Table(load(), seededRandom(9)).game).toEqual(table.game);
  });
  it('不能存的瀏覽器也不會壞', () => {
    vi.stubGlobal('localStorage', {
      getItem: () => '{壞掉',
      setItem: () => {
        throw new Error('滿了');
      },
    });
    expect(load()).toBeNull();
    expect(() => {
      save(new Table(null, seededRandom(5)).snapshot());
    }).not.toThrow();
  });
  it('規則不同的舊檔不收', () => {
    const good = new Table(null, seededRandom(5)).snapshot();
    expect(isSaved({ ...good, version: '舊' })).toBe(false);
    expect(isSaved(null)).toBe(false);
  });
});

describe('結果畫面', () => {
  const resultOf = (table: Table): ReturnType<typeof viewResult> => {
    if (table.game.phase.name !== 'over') throw new Error('還沒結束');
    return viewResult(table.game, table.game.phase.result, table.scores);
  };

  it('自摸寫清楚誰付', () => {
    const table = seated(setup({ hands: [cards('鼠鼠鼠牛牛牛虎虎'), [], [], []] }));
    table.act('self-win');
    const view = resultOf(table);
    expect(view.heading).toBe('你胡了！');
    expect(view.detail).toBe('你自摸，每家都要付。');
    expect(view.rows[0]?.groups).toEqual([
      [0, 0, 0],
      [1, 1, 1],
      [2, 2],
    ]);
  });
  it('電腦胡你丟的，你是莊家要多付', () => {
    const ready = cards('鼠鼠鼠牛牛牛虎', 1);
    const table = seated(setup({ hands: [cards('虎', 7), ready, [], []] }));
    table.act('hint');
    table.act('discard');
    table.advance();
    expect(resultOf(table).detail).toBe('阿舅胡你丟的虎。你是莊家，多付 5 顆。');
    expect(table.scores).toEqual([85, 115, 100, 100]);
  });
  it('流局', () => {
    const table = seated(setup({ hands: [[], [], [], []], wall: [], phase: thrown('虎', 1) }));
    table.advance();
    expect(resultOf(table).heading).toBe('流局');
  });
});
