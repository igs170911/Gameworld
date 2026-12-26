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

## 檢查標準

- TypeScript 開到最嚴，不用 `any`。
- 檔案最多 200 行、函式最多 40 行、參數最多 4 個、巢狀最多 3 層、複雜度最多 10。
- 不能用註解關掉檢查，不能有循環依賴、沒用到的程式碼。
- 規則、電腦、流程和擺位的測試覆蓋率至少 95%（分支 90%）。
- CSS 用 Stylelint，HTML 用 html-validate，格式用 Prettier。
