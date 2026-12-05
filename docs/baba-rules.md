# BABA IS YOU 動態世界規則（TestSurvivor）

規則書節錄：`baba_is_you.md`；完整關鍵字表：`baba_is_you_content.csv`。
實作：`js/rules.js`（純規則引擎）＋ `js/main.js`（格子世界）＋ `index.html` 的規則編輯器。

## 世界

- 12×8 格子，一格 80px，整張地圖剛好等於畫布 960×640。
- WASD / 方向鍵按一下走一格（有 120ms 節流，避免按住暴衝）。
- 沒有 STOP 的物件可以重疊在同一格，碰到就立刻觸發互動。

## 預設規則

| 規則 | 意思 |
| --- | --- |
| MERLIN IS YOU | Merlin 是玩家可操控的對象（最基礎，沒有它就無法操作） |
| WALL IS STOP | 牆完全阻擋通行 |
| FLAG IS WIN | 走到旗子那格就過關 |

## 支援的關鍵字（來自 CSV）

- **名詞**：MERLIN、WALL、ROCK、FLAG、SKULL、BOX、KEY、STAR、KEKE
- **動詞**：IS（賦予性質或轉換成另一物件）、HAS（被摧毀時在原地生成指定物件）、EAT（摧毀重疊的指定物件）
- **性質**：YOU（可操控）、WIN（碰到過關）、DEFEAT（YOU 碰到被摧毀）、STOP（阻擋）
- **連接詞**：AND（串聯多個主詞，如 MERLIN AND KEKE IS YOU）、NOT（反轉，優先於正面規則）
- **額外性質**：FLOAT（浮空層，與地面層互不觸發 WIN / DEFEAT / EAT，也可穿越地面 STOP）、PUSH（可推動；石頭、箱子、鑰匙預設可推動）

## 優先權與特殊原則

1. **NOT 優先**：`WALL IS STOP` 和 `WALL IS NOT STOP` 同時存在時，牆不阻擋。
2. **X IS X 自我鎖定**：鎖定身份，優先於其他轉換規則（例如 `MERLIN IS MERLIN` 會擋下 `MERLIN IS WALL`）。
3. **轉換**：`ROCK IS FLAG` 會把場上所有石頭立刻變成旗子；若旗子是 WIN，走到它那格就過關。
4. **HAS / EAT / DEFEAT**：只在物件被摧毀或重疊時觸發；DEFEAT 只對帶 YOU 的物件生效。
5. **FLOAT 隔離**：浮空層與地面層的物件互不影響。

## 規則編輯器

- **新增**：選主詞（可再加一個 AND 主詞）、動詞、NOT、受詞，按「新增規則」。
- **調整**：在「目前的規則」列表裡直接改任一欄的下拉選單或 NOT，立即生效。
- **刪除**：按每條規則右邊的 ✕。
- **快捷**：恢復預設規則、清除全部規則、重置關卡、一鍵試試（SKULL IS DEFEAT、ROCK IS FLAG 等）。
- 規則存在瀏覽器的 localStorage，重新整理後還在；按「恢復預設規則」可回到 MERLIN IS YOU / WALL IS STOP / FLAG IS WIN。

## 關卡

- 邊界圍牆、中間一道有缺口的牆、石頭擋在去旗子的路上、骷髏在旗子下方。
- 預設玩法：把 (5,3) 的石頭一路往右推，走到旗子 (9,3) 那格過關。
- 試試：加上 `SKULL IS DEFEAT` 再靠近骷髏；或 `ROCK IS FLAG` 讓石頭直接變旗子。
