// TestSurvivor — 專案骨架佔位版
// WASD 移動將在 feature/player-movement 實作
(() => {
  const canvas = document.getElementById("game");
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#182238";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = "#e8eef7";
  ctx.font = "28px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("TestSurvivor", canvas.width / 2, canvas.height / 2 - 10);
  ctx.fillStyle = "#9fb0c7";
  ctx.font = "16px system-ui, sans-serif";
  ctx.fillText("WASD 移動即將推出", canvas.width / 2, canvas.height / 2 + 24);
  document.getElementById("hud").textContent = "專案骨架已建立 · WASD 移動即將推出";
})();
