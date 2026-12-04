// TestSurvivor v0.1 — 上帝視角 2D 角色，WASD 移動
(() => {
  const canvas = document.getElementById("game");
  const ctx = canvas.getContext("2d");
  const hud = document.getElementById("hud");

  // 世界比畫面大，相機跟隨玩家，做出上帝視角的感覺
  const WORLD = { width: 1600, height: 1200 };
  const VIEW = { width: canvas.width, height: canvas.height };
  const TILE = 80;

  const player = {
    x: WORLD.width / 2,
    y: WORLD.height / 2,
    radius: 22,
    speed: 260, // px / 秒
  };

  // 主角：Merlin 頭像（assets/merlin-token.png，圓形裁切透明底）
  // 載入失敗時 fallback 畫原本的藍色圓形角色，不讓畫面空白
  const sprite = new Image();
  let spriteReady = false;
  sprite.onload = () => { spriteReady = true; };
  sprite.onerror = () => { spriteReady = false; };
  sprite.src = "assets/merlin-token.png";

  const camera = { x: 0, y: 0 };
  const keys = new Set();
  let lastTime = performance.now();

  const KEY_TO_DIR = {
    KeyW: { x: 0, y: -1 },
    KeyA: { x: -1, y: 0 },
    KeyS: { x: 0, y: 1 },
    KeyD: { x: 1, y: 0 },
  };

  window.addEventListener("keydown", (event) => {
    if (event.code in KEY_TO_DIR) {
      keys.add(event.code);
      event.preventDefault();
    }
  });
  window.addEventListener("keyup", (event) => keys.delete(event.code));
  window.addEventListener("blur", () => keys.clear());

  function update(dt) {
    let dx = 0;
    let dy = 0;
    for (const code of keys) {
      dx += KEY_TO_DIR[code].x;
      dy += KEY_TO_DIR[code].y;
    }

    // 斜向移動時正規化，避免斜走比直走快
    if (dx !== 0 || dy !== 0) {
      const len = Math.hypot(dx, dy);
      player.x += (dx / len) * player.speed * dt;
      player.y += (dy / len) * player.speed * dt;
    }

    // 世界邊界限制
    player.x = Math.max(player.radius, Math.min(WORLD.width - player.radius, player.x));
    player.y = Math.max(player.radius, Math.min(WORLD.height - player.radius, player.y));

    // 相機跟隨玩家，並限制在世界內
    camera.x = Math.max(0, Math.min(WORLD.width - VIEW.width, player.x - VIEW.width / 2));
    camera.y = Math.max(0, Math.min(WORLD.height - VIEW.height, player.y - VIEW.height / 2));
  }

  function drawGrid() {
    ctx.strokeStyle = "rgba(255, 255, 255, 0.06)";
    ctx.lineWidth = 1;
    const startX = Math.floor(camera.x / TILE) * TILE;
    const startY = Math.floor(camera.y / TILE) * TILE;
    for (let x = startX; x <= camera.x + VIEW.width; x += TILE) {
      ctx.beginPath();
      ctx.moveTo(x - camera.x, 0);
      ctx.lineTo(x - camera.x, VIEW.height);
      ctx.stroke();
    }
    for (let y = startY; y <= camera.y + VIEW.height; y += TILE) {
      ctx.beginPath();
      ctx.moveTo(0, y - camera.y);
      ctx.lineTo(VIEW.width, y - camera.y);
      ctx.stroke();
    }

    // 世界邊界
    ctx.strokeStyle = "#5b7aa6";
    ctx.lineWidth = 3;
    ctx.strokeRect(-camera.x, -camera.y, WORLD.width, WORLD.height);
  }

  function drawPlayer() {
    const px = player.x - camera.x;
    const py = player.y - camera.y;

    // 影子
    ctx.fillStyle = "rgba(0, 0, 0, 0.35)";
    ctx.beginPath();
    ctx.ellipse(px, py + player.radius * 0.85, player.radius * 0.9, player.radius * 0.35, 0, 0, Math.PI * 2);
    ctx.fill();

    if (spriteReady) {
      // Merlin 頭像 sprite，視覺比碰撞半徑稍大一點
      const size = player.radius * 3;
      ctx.drawImage(sprite, px - size / 2, py - size / 2, size, size);
    } else {
      // Fallback：藍色圓形角色
      ctx.fillStyle = "#4cc2ff";
      ctx.beginPath();
      ctx.arc(px, py, player.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#eaf6ff";
      ctx.lineWidth = 3;
      ctx.stroke();

      // 方向指示（朝上）
      ctx.fillStyle = "#0e1420";
      ctx.beginPath();
      ctx.arc(px, py - 6, 5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function draw() {
    ctx.clearRect(0, 0, VIEW.width, VIEW.height);
    ctx.fillStyle = "#182238";
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    drawGrid();
    drawPlayer();
    hud.textContent = `Merlin · WASD 移動 · 座標 (${Math.round(player.x)}, ${Math.round(player.y)})`;
  }

  function loop(now) {
    const dt = Math.min((now - lastTime) / 1000, 0.05);
    lastTime = now;
    update(dt);
    draw();
    requestAnimationFrame(loop);
  }

  requestAnimationFrame(loop);
})();
