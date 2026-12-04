# TestSurvivor

上帝視角 2D ARPG 網頁遊戲，用 GitHub Pages 開啟遊玩。

## 玩法（v0.1）

- 開啟 `index.html` 或 GitHub Pages 頁面
- 使用 **WASD** 移動角色（支援斜向移動）
- 角色會被限制在世界邊界內，相機會跟隨角色

## 開發方式

- 每個核心功能開一個 feature branch，透過 Pull Request 合併到 `main`
- 每個小步驟用一個 commit 紀錄

## 路線圖

- [x] 專案骨架與 GitHub Pages 入口（`index.html`）
- [x] 角色 WASD 移動（`feature/player-movement`）
- [ ] 敵人生成與追擊
- [ ] 攻擊 / 技能
- [ ] 血量、經驗值與升級
