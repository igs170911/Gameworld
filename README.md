# 老鼠牌

在 3D 阿嬤家跟三個電腦玩的十二生肖牌。TypeScript、Three.js、Vite。

```sh
npm install
npm run dev        # 開發
npm run check      # 全部檢查，每次 commit 前會自動跑
npm run test:e2e   # 開真的瀏覽器打完一局
npm run simulate -- 400 1   # 模擬 400 局看平不平衡，1 是亂數種子
```

想改玩法，改 `src/rules/config.ts`：張數、每種幾張、胡牌優先、誰當莊、計分。

## 分層

| 資料夾  | 做什麼             | 不能依賴       |
| ------- | ------------------ | -------------- |
| `rules` | 規則和計分，純函式 | 其他全部、畫面 |
| `ai`    | 電腦怎麼打         | 畫面           |
| `art`   | 牌面插畫           | 牌局流程、3D   |
| `scene` | 3D 場景            | 電腦、操作介面 |
| `ui`    | 按鈕、視窗、聲音   | 電腦、3D       |
| `app`   | 把上面接起來       |                |

分層由 ESLint 強制，違反就不會過。

## 畫面怎麼來的

客廳和三個家人是真的 3D 模型，光影事先用 Blender Cycles 算好貼在表面，所以手機不必即時算光線，又能走來走去。紙牌、影子和金幣是即時打光。

- `src/scene/assets/*.bin`：模型（壓縮過），由 `src/scene/bundle.ts` 讀取。人物另外帶五種表情的位移。
- `src/scene/assets/*.webp`：算好光影的貼圖。
- `src/scene/toys.ts`：每樣能摸的東西；加新的東西要在這裡和 `src/app/touches.ts` 各加一筆。
- `src/app/lines.ts`：家人的台詞，直接改字就好。說話聲音用手機內建語音，沒有音檔。

別人的手牌正面用跟牌面無關的亂數色塊蓋住，走到背後也猜不出來。

素材：人物、衣服、頭髮、眼鏡來自 [MakeHuman 社群素材](https://github.com/makehumancommunity)（CC0）；圖裡的春聯和月曆字型是 [霞鶩文楷 TC](https://github.com/lxgw/LxgwWenKaiTC)（OFL）。其他都是自己做的。

## 檢查標準

- TypeScript 開到最嚴，不用 `any`。
- 檔案最多 200 行、函式最多 40 行、參數最多 4 個、巢狀最多 3 層、複雜度最多 10。
- 不能用註解關掉檢查，不能有循環依賴、沒用到的程式碼。
- 規則、電腦、流程和擺位的測試覆蓋率至少 95%（分支 90%）。
- CSS 用 Stylelint，HTML 用 html-validate，格式用 Prettier。
