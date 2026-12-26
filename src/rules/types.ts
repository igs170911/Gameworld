/** 0 到 11，依序是鼠牛虎兔龍蛇馬羊猴雞狗豬 */
export type Kind = number;
/** 每張實體牌的編號，畫面靠它追蹤同一張牌 */
export type CardId = number;
export type Seat = number;
/** 傳回 0（含）到 1（不含）的亂數 */
export type Random = () => number;

/** eaten：吃來的；hidden：暗槓；added：吃成 3 張後自己抽到第 4 張 */
type MeldForm = 'eaten' | 'hidden' | 'added';

export interface Meld {
  readonly form: MeldForm;
  readonly kind: Kind;
  readonly cards: readonly CardId[];
}

export interface Player {
  readonly hand: readonly CardId[];
  readonly melds: readonly Meld[];
}

interface Discard {
  readonly card: CardId;
  readonly from: Seat;
}

export type ClaimAction = 'win' | 'eat4' | 'eat3';

export type Phase =
  /** 輪到 turn 丟牌、暗槓或自摸 */
  | { readonly name: 'act'; readonly drawn: CardId | null; readonly fresh: boolean }
  /** 有人丟牌，等其他人決定 */
  | { readonly name: 'claim'; readonly discard: Discard }
  | { readonly name: 'over'; readonly result: Result };

export interface Result {
  /** null 代表流局 */
  readonly winner: Seat | null;
  /** 丟牌給人胡的人；null 代表自摸或流局 */
  readonly loser: Seat | null;
  readonly winningCard: CardId | null;
  readonly delta: readonly number[];
}

export interface Rules {
  readonly players: number;
  /** 莊家張數，其他人少一張。必須是 3 的倍數加 2 */
  readonly dealerCards: number;
  readonly copies: number;
  /** first：胡牌優先於吃牌；order：完全照順位 */
  readonly winPriority: 'first' | 'order';
  /** winner：贏的人當下一局的莊；rotate：輪流 */
  readonly nextDealer: 'winner' | 'rotate';
  readonly score: ScoreRules;
}

interface ScoreRules {
  readonly base: number;
  readonly hiddenKong: number;
  readonly selfDraw: number;
  /** 莊家輸的時候多付的，用來平衡莊家優勢 */
  readonly dealerPenalty: number;
}

export interface Game {
  readonly rules: Rules;
  readonly dealer: Seat;
  readonly turn: Seat;
  readonly players: readonly Player[];
  readonly wall: readonly CardId[];
  readonly river: readonly Discard[];
  readonly phase: Phase;
}
