import type { Brain } from '../ai/player';
import { chooseDiscard } from '../ai/player';
import { DEFAULT_RULES } from '../rules/config';
import { discard, kong, newGame, winBySelf } from '../rules/game';
import { nextDealer } from '../rules/scoring';
import type { CardId, ClaimAction, Game, Seat } from '../rules/types';
import type { Move } from './mischief';
import { moveSeeds } from './mischief';
import type { ActionId } from './narration';
import type { Prompt } from './session';
import { answerPrompt, computerMove, promptFor } from './session';
import type { Saved, Settings } from './storage';
import { DEFAULT_SETTINGS, SAVE_VERSION } from './storage';

export const ME = 0;
const START_SEEDS = 100;
const NO_PROMPT: Prompt = { choices: [], rivals: [] };

/** 牌局進行中的全部狀態。沒有畫面、沒有計時器，所以可以直接測試 */
export class Table {
  game: Game;
  scores: readonly number[];
  settings: Settings;
  selected: CardId | null = null;
  prompt: Prompt = NO_PROMPT;

  constructor(
    saved: Saved | null,
    private readonly random: () => number,
  ) {
    this.settings = saved?.settings ?? DEFAULT_SETTINGS;
    this.game = saved?.game ?? newGame(DEFAULT_RULES, ME, random);
    this.scores = saved?.scores ?? this.game.players.map(() => START_SEEDS);
    this.askMe();
  }

  /** 要等真人決定，電腦不能自己往下走 */
  get waiting(): boolean {
    const { phase, turn } = this.game;
    if (phase.name === 'over') return true;
    return phase.name === 'act' ? turn === ME : this.prompt.choices.length > 0;
  }

  /** 電腦走一步，或沒人能吃時往下輪 */
  advance(): void {
    if (this.waiting) return;
    const { game } = this;
    this.change(
      game.phase.name === 'act'
        ? computerMove(game, this.brain)
        : answerPrompt(game, ME, this.prompt, null),
    );
  }

  /** 點手牌：第一次選起來，第二次丟出去。回傳有沒有丟 */
  pick(card: CardId): boolean {
    if (this.game.phase.name !== 'act' || this.game.turn !== ME) return false;
    if (this.selected !== card) {
      this.selected = card;
      return false;
    }
    this.change(discard(this.game, card));
    return true;
  }

  act(action: ActionId): void {
    if (action === 'hint')
      this.selected = chooseDiscard(this.game, { level: 'normal', random: this.random });
    else if (action === 'discard') {
      if (this.selected !== null) this.pick(this.selected);
    } else if (action === 'self-win') this.change(winBySelf(this.game));
    else if (action === 'pass') this.answer(null);
    else if (action === 'win' || action === 'eat3' || action === 'eat4') this.answer(action);
    else this.change(kong(this.game, Number(action.slice('kong-'.length))));
  }

  nextRound(): void {
    this.deal(nextDealer(this.game));
  }

  /** 這局不算，莊家不變 */
  redeal(): void {
    this.deal(this.game.dealer);
  }

  private deal(dealer: Seat): void {
    this.selected = null;
    this.prompt = NO_PROMPT;
    this.game = newGame(DEFAULT_RULES, dealer, this.random);
  }

  /** 牌局以外的瓜子進出：偷的、賠的 */
  move(move: Move): void {
    this.scores = moveSeeds(this.scores, move);
  }

  snapshot(): Saved {
    const { settings, scores, game } = this;
    return { version: SAVE_VERSION, settings, scores, game };
  }

  private get brain(): Brain {
    return { level: this.settings.level, random: this.random };
  }

  private answer(action: ClaimAction | null): void {
    this.change(answerPrompt(this.game, ME, this.prompt, action));
  }

  private change(game: Game): void {
    this.game = game;
    this.selected = null;
    this.askMe();
    if (game.phase.name !== 'over') return;
    const { delta } = game.phase.result;
    this.scores = this.scores.map((n, seat) => n + (delta[seat] ?? 0));
  }

  private askMe(): void {
    this.prompt =
      this.game.phase.name === 'claim' ? promptFor(this.game, ME, this.brain) : NO_PROMPT;
  }
}
