# TestSurvivor

上帝視角 2D ARPG 網頁遊戲，用 GitHub Pages 開啟遊玩。

## 玩法（v0.2）

- 開啟 `index.html` 或 GitHub Pages 頁面
- 主角是 **Merlin**（米白毛茸茸玩偶頭像，`assets/merlin-token.png`；圖片載入失敗時改畫藍色圓形角色）
- 12×8 格子世界，使用 **WASD** 或方向鍵移動，按一下走一格，可推動石頭、箱子、鑰匙
- 目標：走到旗子那格就過關

## BABA IS YOU 動態世界規則

世界規則由 `js/rules.js` 解析，右側的規則編輯器可即時新增 / 刪除 / 調整：

- 預設規則：**MERLIN IS YOU**（最基礎，沒有它就無法操作）、**WALL IS STOP**、**FLAG IS WIN**
- 支援 IS / HAS / EAT、YOU / WIN / DEFEAT / STOP / FLOAT / PUSH、AND、NOT、X IS X 自我鎖定
- 例：`SKULL IS DEFEAT`（碰到骷髏會死）、`ROCK IS FLAG`（石頭變旗子）、`MERLIN AND KEKE IS YOU`（兩隻一起操控）
- 規則存在瀏覽器 localStorage，重新整理後還在；詳細規則書見 `docs/baba-rules.md`

## 開發方式

- 每個核心功能開一個 feature branch，透過 Pull Request 合併到 `main`
- 每個小步驟用一個 commit 紀錄
- 每個 PR 在建立並實作相關功能後，Merge 由幻星手動執行，Merlin 不可自行合併

## 路線圖

- [x] 專案骨架與 GitHub Pages 入口（`index.html`）
- [x] 角色 WASD 移動（`feature/player-movement`）
- [x] BABA IS YOU 動態世界規則系統（`feature/baba-rules`）
- [ ] 敵人生成與追擊
- [ ] 攻擊 / 技能
- [ ] 血量、經驗值與升級
