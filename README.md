# TestSurvivor

上帝視角 2D ARPG 網頁遊戲，用 GitHub Pages 開啟遊玩。

## 玩法（v0.1）

- 開啟 `index.html` 或 GitHub Pages 頁面
- 主角是 **Merlin**（米白毛茸茸玩偶頭像，`assets/merlin-token.png`；圖片載入失敗時改畫藍色圓形角色）
- 使用 **WASD** 移動角色（支援斜向移動，斜向速度會正規化）
- 角色會被限制在世界邊界內（世界 1600×1200），相機會跟隨角色，HUD 顯示座標

## 開發方式

- 每個核心功能開一個 feature branch，透過 Pull Request 合併到 `main`
- 每個小步驟用一個 commit 紀錄
- 每個 PR 在建立並實作相關功能後，Merge 由幻星手動執行，Merlin 不可自行合併

## 路線圖

- [x] 專案骨架與 GitHub Pages 入口（`index.html`）
- [x] 角色 WASD 移動（`feature/player-movement`）
- [ ] 敵人生成與追擊
- [ ] 攻擊 / 技能
- [ ] 血量、經驗值與升級
