import type { Happening } from './narration';

/** 對話裡的情境；{牌} 會換成生肖 */
export type Topic =
  | 'eat'
  | 'kong'
  | 'win'
  | 'gaveWin'
  | 'lost'
  | 'playerWon'
  | 'threw'
  | 'playerThrew'
  | 'playerAte'
  | 'playerClose'
  | 'nearlyThere'
  | 'badDraw'
  | 'fewLeft'
  | 'drawnGame'
  | 'waiting'
  | 'wandering'
  | 'peeking'
  | 'poked'
  | 'leading'
  | 'behind';

type Lines = Readonly<Record<Topic, readonly string[]>>;

const UNCLE: Lines = {
  eat: ['這張我要啦！', '吃！歹勢啦', '等{牌}等很久了'],
  kong: ['四張啦！整組帶走', '看到沒，這就是實力'],
  win: ['胡啦！錢拿來拿來', '哈哈，阿舅出手就是不一樣'],
  gaveWin: ['唉唷！我怎麼丟這張啦', '啊，手太快了'],
  lost: ['好啦好啦，這局讓你們', '運氣而已啦，再來'],
  playerWon: ['喔，你有練過喔', '不錯嘛，有學到阿舅的功夫'],
  threw: ['{牌}給你們啦', '這張沒用，丟掉', '{牌}，有人要嗎'],
  playerThrew: ['你真的要丟{牌}喔', '好膽識喔，丟{牌}'],
  playerAte: ['喂，吃那麼快', '你手氣不錯喔'],
  playerClose: ['小心，他快胡了', '你那邊只剩幾張啦，恐怖喔'],
  nearlyThere: ['嘿嘿，我差一張而已', '皮繃緊一點，我快好了'],
  badDraw: ['又是這種牌', '唉，手氣有夠差'],
  fewLeft: ['牌快抽完了，緊張喔'],
  drawnGame: ['蛤，沒人胡喔', '白打了啦'],
  waiting: ['換你了啦，想那麼久', '快點啦，瓜子都嗑完了'],
  wandering: ['你要去哪，牌打一半耶', '順便幫我倒杯茶'],
  peeking: ['欸！不准偷看', '走開走開，看什麼看'],
  poked: ['幹嘛啦', '打牌要專心，不要亂摸'],
  leading: ['今天阿舅贏最多，紅包免包了'],
  behind: ['我今天是在熱身而已'],
};

const GRANDMA: Lines = {
  eat: ['阿嬤要這張喔', '{牌}給阿嬤', '剛好欠這張'],
  kong: ['四張，阿嬤都湊齊囉', '呵呵，慢慢打就有'],
  win: ['胡了胡了，阿嬤胡了', '呵呵，薑是老的辣'],
  gaveWin: ['哎唷，阿嬤老花看錯了', '唉，丟錯張了'],
  lost: ['沒關係，開心就好', '好啦，給你們買糖吃'],
  playerWon: ['我的金孫好厲害', '贏了要請阿嬤吃飯喔'],
  threw: ['阿嬤丟{牌}喔', '這張不要了', '來，{牌}'],
  playerThrew: ['乖孫，{牌}不留喔', '丟得好，丟得好'],
  playerAte: ['好好好，多吃一點', '有吃就是福'],
  playerClose: ['乖孫快要胡了喔', '哎唷，我孫子好會打'],
  nearlyThere: ['阿嬤快好囉', '再一張就好囉'],
  badDraw: ['哎唷，不是這張', '唉，又沒有'],
  fewLeft: ['牌剩沒幾張囉'],
  drawnGame: ['沒關係，再來一局', '大家都沒胡，平安就好'],
  waiting: ['換你囉，慢慢想沒關係', '乖孫，輪到你了'],
  wandering: ['要吃橘子自己拿喔', '電視太小聲可以轉大聲'],
  peeking: ['乖，不可以偷看喔', '阿嬤的牌不給看'],
  poked: ['怎麼啦，肚子餓喔', '呵呵，好癢'],
  leading: ['阿嬤今天手氣真好'],
  behind: ['阿嬤的買菜錢要輸光囉'],
};

const COUSIN: Lines = {
  eat: ['耶，這張我要！', '吃！謝啦', '{牌}！我等超久'],
  kong: ['四張耶！太神啦', '哈哈，暗爽'],
  win: ['胡了！我太強了吧', '耶！請叫我賭神'],
  gaveWin: ['啊！我是笨蛋', '不算不算，我丟錯了'],
  lost: ['吼，差一點耶', '再來再來，我不服'],
  playerWon: ['你是不是有作弊', '太扯了吧，你也贏'],
  threw: ['{牌}掰掰', '這張超沒用的', '{牌}送你們'],
  playerThrew: ['你丟{牌}？真的假的', '哇，{牌}你也敢丟'],
  playerAte: ['吼，那張我也想要', '齁，被你搶走了'],
  playerClose: ['他快胡了啦，大家小心', '完了完了，你要贏了'],
  nearlyThere: ['我快胡了，嘻嘻', '拜託再來一張'],
  badDraw: ['蛤，又是爛牌', '我的手好黑喔'],
  fewLeft: ['快沒牌了啦，好緊張'],
  drawnGame: ['沒人贏喔，好無聊', '這局不算，重來'],
  waiting: ['你睡著了喔', '哈囉，換你了'],
  wandering: ['你在幹嘛，偷懶喔', '幫我拿一顆橘子'],
  peeking: ['欸欸欸，偷看是小狗', '變態，不要看我的牌'],
  poked: ['不要戳我啦', '幹嘛，想認輸喔'],
  leading: ['今天我最有錢'],
  behind: ['我的零用錢啊'],
};

/** 依座位 1、2、3 */
export const LINES: readonly Lines[] = [UNCLE, GRANDMA, COUSIN];

export const TOPIC_OF: Readonly<Partial<Record<Happening, Topic>>> = {
  eat3: 'eat',
  eat4: 'kong',
  hidden: 'kong',
  added: 'kong',
};
