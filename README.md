# TestSurvivor

上帝視角 2D ARPG 網頁遊戲，用 GitHub Pages 開啟遊玩。

## 玩法（v0.3）

- 開啟 `index.html` 或 GitHub Pages 頁面
- 主角是 **Merlin**（米白毛茸茸玩偶頭像，`assets/merlin-token.png`；圖片載入失敗時改畫藍色圓形角色）
- 12×8 格子世界，使用 **WASD** 或方向鍵移動，按一下走一格，可推動石頭、箱子、鑰匙
- 目標：走到旗子那格就過關；小心史萊姆，血量歸零就陣亡
- 場上除了固定的 2 顆石頭，還有 4 顆石頭每次重設關卡（重啟網頁也會）隨機擺放

## 戰鬥系統（吸血鬼倖存者 like）

- 每 X 秒（右側「戰鬥設定」可調，預設 3 秒）在玩家周圍 2~3 格生出 1 隻史萊姆，不會超出牆壁外
- 敵人每 0.7 秒走一格靠近玩家；碰到玩家時每秒最多造成 1 次傷害
- 玩家每 0.5 秒自動攻擊前方 180 度、2.5 格內的敵人，面向跟著最後一次移動方向
- 數值：玩家血量 100、玩家傷害 25、敵人血量 50、敵人傷害 10（都可在「戰鬥設定」調整）
- 玩家與敵人頭上都有血條，HUD 顯示血量、擊殺數與敵人數

## BABA IS YOU 動態世界規則

世界規則由 `js/rules.js` 解析，右側的規則編輯器可即時新增 / 刪除 / 調整：

- 預設規則：**MERLIN IS YOU**（最基礎，沒有它就無法操作）、**WALL IS STOP**、**FLAG IS WIN**、**SLIME IS ENEMY**
- 支援 IS / HAS / EAT、YOU / WIN / DEFEAT / STOP / FLOAT / PUSH / ENEMY、AND、NOT、X IS X 自我鎖定
- 例：`SKULL IS DEFEAT`（碰到骷髏會死）、`ROCK IS FLAG`（石頭變旗子）、`MERLIN AND KEKE IS YOU`（兩隻一起操控）
- **ENEMY 就是戰鬥開關**：只有帶 ENEMY 的物件才是敵人。刪掉 `SLIME IS ENEMY` 後史萊姆立刻不生成、不追擊、不傷人也不被打；加回來就恢復。也可以試 `ROCK IS ENEMY` 讓石頭變敵人
- 規則存在瀏覽器 localStorage，重新整理後還在；v0.3 存檔版本為 v2（第一次開啟會回到含 `SLIME IS ENEMY` 的新預設規則）；詳細規則書見 `docs/baba-rules.md`

## 開發方式

- 每個核心功能開一個 feature branch，透過 Pull Request 合併到 `main`
- 每個小步驟用一個 commit 紀錄
- 每個 PR 在建立並實作相關功能後，Merge 由幻星手動執行，Merlin 不可自行合併

## 路線圖

- [x] 專案骨架與 GitHub Pages 入口（`index.html`）
- [x] 角色 WASD 移動（`feature/player-movement`）
- [x] BABA IS YOU 動態世界規則系統（`feature/baba-rules`）
- [x] 敵人生成與追擊（`feature/combat-system`）
- [x] 攻擊 / 血量（`feature/combat-system`：每 0.5 秒前方 180 度自動攻擊，玩家與敵人血量）
- [ ] 經驗值與升級
