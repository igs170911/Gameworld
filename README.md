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

| 資料夾   | 做什麼                       | 不能依賴       |
| -------- | ---------------------------- | -------------- |
| `rules`  | 規則和計分，純函式           | 其他全部、畫面 |
| `ai`     | 電腦怎麼打                   | 畫面           |
| `art`    | 牌面插畫                     | 牌局流程、3D   |
| `street` | 打架的規矩：脾氣、星星、血量 | 畫面、牌局     |
| `scene`  | 3D 場景                      | 電腦、操作介面 |
| `ui`     | 按鈕、視窗、聲音             | 電腦、3D       |
| `app`    | 把上面接起來                 |                |

分層由 ESLint 強制，違反就不會過。

## 畫面怎麼來的

客廳的光影事先用 Blender Cycles 算好貼在表面，所以手機不必即時算，又能走來走去。人、紙牌、金幣是即時打光，影子會落在房間裡（`baked.ts` 的 `SHADE`）。

- `src/scene/assets/*.bin`：模型（壓縮過），由 `src/scene/bundle.ts` 讀取。
- `src/scene/assets/*.webp`：算好光影的貼圖。
- 葉子（`leaf.webp`）的貼圖有鏤空，重複用同一張圖，光影記在頂點上。
- `src/scene/people/`：人。你和三個家人都是 `Figure`，坐著、站著、打架用同一個身體，全部的動作放在一份 `moves.glb` 共用。模型是標準的 glTF（meshopt 壓縮），頭和骨架一份，衣服每件一份。
  - `performer.ts` 決定現在播哪個動作，`habits.ts` 決定坐著時什麼時候抓頭、拍手，`face.ts` 是表情、轉頭和眼睛看哪裡。
  - `clothes.ts` 列出每一件衣服，`outfit.ts` 把它掛到這個人的骨架上；外套、褲子、鞋子、帽子各是一個模型，穿到了才下載。上衣是整件換（外套裡本來就有 T 恤），所以不會互相穿過去。要加一件：把模型和兩張貼圖放進 `assets/wear/`，在 `clothes.ts` 加一行，再放進 `src/app/closet.ts`。
  - 要加一個人：放模型和貼圖，在 `crowd.ts` 加一筆，再到地圖的 `chairs` 給他一張椅子。
- `src/scene/props/`：能拿、能丟、會打翻、會破的東西。`catalog.ts` 列出每樣多重、破了是什麼顏色，加一行就能拿；`tumble.ts` 算怎麼飛、怎麼滾。
- `src/scene/gallery.ts`：你坐著打牌時，家人換成寫實照片。坐著的眼睛不會移動，所以一張正對著你的圖看起來就是真人；站起來走動就換回 3D 的人。`people/photo.ts` 負責表情混合、眨眼、講話、呼吸和配合吊燈的顏色，圖在 `assets/photo/`：每人一張半身、一張脫掉外套的、六個表情拼成一張。
- `src/scene/scuffle.ts`：打架。`folk.ts` 是一個家人的身體，`hands.ts` 是你手上拿的，`arsenal.ts` 是拖鞋、鞭炮和掀桌。
- `src/scene/atmosphere.ts`：燈暈、光束、飄在空中的灰塵。
- `src/scene/things.ts`：每樣能摸的東西叫什麼名字；`toys.ts` 決定怎麼動，`src/app/touches.ts` 決定寫什麼字、發什麼聲音。
- `src/ui/assets/sounds.mp3`、`voices.mp3`：音效和音樂一包、語音一包，`audio.json` 是目錄（`src/ui/clips.ts`）。語音等開始玩了才下載。
- `src/app/lines.json`：家人的台詞。每句都有錄音，改了字要重錄，測試會檢查有沒有漏。
- `src/app/offers.ts`：你可以跟每個家人說什麼。
- `src/street/`：跟這個客廳無關，以後別的地方也能用。`temper.ts` 是一個人被惹到會衝過來、丟拖鞋還是跑掉，`wanted.ts` 是星星，`vitals.ts` 是血量。
- `src/app/brawl.ts`：打架的結果：聲音、台詞、被打趴、被抓到。`pranks.ts` 是搶劫、放鞭炮、掀桌，`options.ts` 是對每樣東西能做的選單。被打倒的人過幾秒會自己爬起來。
- `src/app/mischief.ts`：偷東西會不會被抓、賠多少。`deeds.ts` 負責演出來，`moves.ts` 是跳、蹲、丟的按鈕和按鍵（空白鍵跳、C 蹲、F 丟、G 放下、E 打，R 用面前的東西，按住 Shift 用跑的）。

## 加一個新地方

走出客廳大門是 `src/scene/town/`：一段真實比例的鄉下馬路。模型、貼圖、算好的光影另外打包，走出去才下載；`outing.ts` 負責把人送出去、接回來，`ground.ts` 是地形，`road.ts` 從光影圖查腳下有沒有太陽。

外面有兩種天氣，在設定裡切換。下雨的傍晚不另外下載：`dusk.ts` 從白天算好的光影扣掉太陽，再加上路燈（`lamps.ts`）、亮燈的窗戶和水窪；`mirror.ts` 畫濕路面的倒影，`rain.ts` 是雨絲，`grade.ts` 是光暈和電影色調。跑不動倒影的裝置改畫路燈拉長的光。

街上的東西：

- `rides.ts`：每種車多大、多快、怎麼坐，和路邊停了哪些車；加一台車改這裡。`vehicle.ts` 是一台車怎麼開、怎麼撞，`traffic.ts` 是自己開過去的車。
- `passersby.ts`：路人走哪條路線；身體在 `people/strangers.ts`，台詞在 `src/app/street.json`（一樣每句都有錄音）。
- `clutter.ts`：三角錐、塑膠椅這些能拿能丟的。`roadside.ts` 把上面這些接到打架的規矩。
- `src/app/driving.ts`：上下車、油門、喇叭（電腦：方向鍵或 WASD 開、空白鍵按喇叭、R 上下車）。

每個室內的地方是一份 `Place`，像 `src/scene/livingRoom.ts`：

- `models`、`pictures`：要用的模型和貼圖。
- `ground`：地形（`terrain.ts`）。牆、桌子、櫃子在哪，走路、丟東西、鏡頭、逃跑路線都只看這一份。
- `chairs`：誰坐在哪。

寫好後在 `src/scene/places.ts` 的 `MAPS` 加一行，再交給 `Home.load`。每張地圖打包成自己的一份，走到了才下載。

## 加一款新桌遊

桌上玩什麼由 `Tabletop`（`src/scene/tabletop.ts`）決定，老鼠牌是 `cardTable.ts`。新的桌遊照這個介面寫一個交給 `Stage`，房間、人、走動、打架都不用改。規則放 `src/rules`，節奏由 `src/app/controller.ts` 控制。

別人的手牌正面用跟牌面無關的亂數色塊蓋住，走到背後也猜不出來。

素材：

- 人物，和坐著、走路、聊天的動作：[Microsoft Rocketbox](https://github.com/microsoft/Microsoft-Rocketbox)（MIT，授權全文在 `public/licenses.txt`）。臉、皮膚和頭髮是重做的，衣服保留原本照片的皺褶和縫線，換了顏色和花布，布紋由著色器即時算出來：用 AI 產生的虛構人像（Z-Image Turbo，Apache-2.0）貼合到模型上，不是任何真人。
- 打架、翻滾、跳的動作：[CMU Graphics Lab Motion Capture Database](http://mocap.cs.cmu.edu)（可自由使用）。
- 機車、汽車、腳踏車：Sketchfab 上的 CC BY 4.0 模型，減了面數、重新上色、去掉商標和車牌。作者和連結：[TVS Jupiter Grande Scooter](https://sketchfab.com/3d-models/ec06d06938f24660bb244712ac82f1ad)（Shyam Barange）、[Nissan Sylphy ev 2018](https://sketchfab.com/3d-models/26b14a10024e4a3ca5f27af75b0d6d88)（Davidson）、[Mitsubishi Minicab 2005](https://sketchfab.com/3d-models/0203f5e1bda44380914a2280e4d99689)（own.guest）、[Bike](https://sketchfab.com/3d-models/f256203558c24ea09385a861b917c75a)（krichwow），也列在 `public/licenses.txt`。
- 木頭、牆面、布料的材質，還有電視、沙發、花瓶等家具：[Poly Haven](https://polyhaven.com)（CC0）。
- 春聯、月曆和招牌的字：[霞鶩文楷 TC](https://github.com/lxgw/LxgwWenKaiTC)（OFL）。
- 坐在牌桌邊的家人是 AI 產的虛構人像（Z-Image Turbo，Apache-2.0），不是任何真人。
- 老照片、電視畫面、街道的材質（磁磚、柏油、鐵皮、樹葉）是 AI 產的圖（Z-Image），照片裡的人都不存在。
- 說話聲（Qwen3-TTS）、音樂（ACE-Step）、音效（MOSS-SoundEffect）也是 AI 產的，聲音只用文字描述，沒有模仿任何真人。

## 檢查標準

- TypeScript 開到最嚴，不用 `any`。
- 檔案最多 200 行、函式最多 40 行、參數最多 4 個、巢狀最多 3 層、複雜度最多 10。
- 不能用註解關掉檢查，不能有循環依賴、沒用到的程式碼。
- 規則、電腦、流程和擺位的測試覆蓋率至少 95%（分支 90%）。
- CSS 用 Stylelint，HTML 用 html-validate，格式用 Prettier。
