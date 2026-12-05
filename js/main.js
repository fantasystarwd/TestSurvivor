// TestSurvivor v0.2 — BABA IS YOU 動態世界規則系統
// 格子世界（12×8，一格 80px，整張地圖剛好等於畫布），WASD / 方向鍵一次走一格。
// 世界規則由 js/rules.js 解析，UI（index.html 的規則編輯器）可即時新增 / 刪除 / 調整。
// 預設規則：MERLIN IS YOU、WALL IS STOP、FLAG IS WIN。
(() => {
  "use strict";
  const R = window.TestSurvivorRules;

  const canvas = document.getElementById("game");
  const ctx = canvas.getContext("2d");
  const hud = document.getElementById("hud");
  const statusEl = document.getElementById("status");
  const eventsEl = document.getElementById("events");

  const COLS = 12;
  const ROWS = 8;
  const TILE = 80;
  const STORAGE_KEY = "testsurvivor.rules.v1";
  const MOVE_COOLDOWN_MS = 120;

  const DEFAULT_RULES = [
    { id: 1, subjects: ["MERLIN"], verb: "IS", negated: false, object: "YOU" },
    { id: 2, subjects: ["WALL"], verb: "IS", negated: false, object: "STOP" },
    { id: 3, subjects: ["FLAG"], verb: "IS", negated: false, object: "WIN" },
  ];

  // 關卡配置：邊界圍牆 + 一道有缺口的牆、石頭擋路、旗子在右側。
  // 預設玩法：把 (5,3) 的石頭一路往右推，走到旗子那格就過關。
  function initialEntities() {
    const list = [];
    let id = 1;
    const add = (type, x, y) => list.push({ id: id++, type, x, y });
    for (let x = 0; x < COLS; x++) { add("WALL", x, 0); add("WALL", x, ROWS - 1); }
    for (let y = 1; y < ROWS - 1; y++) { add("WALL", 0, y); add("WALL", COLS - 1, y); }
    add("WALL", 7, 2);
    add("WALL", 7, 4);
    add("MERLIN", 2, 3);
    add("KEKE", 2, 5);
    add("ROCK", 5, 3);
    add("ROCK", 6, 5);
    add("BOX", 3, 5);
    add("KEY", 4, 1);
    add("STAR", 8, 1);
    add("FLAG", 9, 3);
    add("SKULL", 9, 5);
    return list;
  }

  let entities = initialEntities();
  let nextId = entities.reduce((m, e) => Math.max(m, e.id), 0) + 1;
  let rules = loadRules();
  let parsed = R.parseRules(rules);
  let status = "playing"; // playing | won | lost | no-you
  let lastEvents = [];
  let lastMoveAt = 0;

  function loadRules() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return DEFAULT_RULES.map((r) => ({ ...r, subjects: [...r.subjects] }));
      const saved = JSON.parse(raw);
      if (!Array.isArray(saved)) throw new Error("bad rules");
      return saved.filter((r) => !R.validateRule(r));
    } catch {
      return DEFAULT_RULES.map((r) => ({ ...r, subjects: [...r.subjects] }));
    }
  }

  function saveRules() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(rules)); } catch { /* 無痕模式等寫入失敗時照常玩 */ }
  }

  function nextRuleId() {
    return rules.reduce((m, r) => Math.max(m, r.id || 0), 0) + 1;
  }

  // 重新解析規則：轉換物件、結算重疊互動、更新狀態。規則一改就立即生效。
  function applyRules() {
    parsed = R.parseRules(rules);
    R.applyTransforms(entities, parsed);
    const result = R.resolveInteractions(entities, parsed, nextId);
    entities = result.entities;
    nextId = result.nextId;
    lastEvents = result.events;
    if (result.won) status = "won";
    else if (parsed.properties.YOU.size === 0) status = "no-you";
    else if (!entities.some((e) => parsed.properties.YOU.has(e.type))) status = "lost";
    else status = "playing";
    render();
    renderRulesUI();
  }

  function resetLevel() {
    entities = initialEntities();
    nextId = entities.reduce((m, e) => Math.max(m, e.id), 0) + 1;
    lastEvents = [];
    applyRules();
  }

  // ---- 移動：先排好整條推動鏈，整條都走得通才一次套用 ----
  function planMove(entity, dx, dy, plan, visiting) {
    if (plan.has(entity.id)) return true;
    if (visiting.has(entity.id)) return false; // 推動循環，直接擋下
    visiting.add(entity.id);
    const tx = entity.x + dx;
    const ty = entity.y + dy;
    if (tx < 0 || tx >= COLS || ty < 0 || ty >= ROWS) { visiting.delete(entity.id); return false; }
    const occupants = entities.filter((e) => e.id !== entity.id && e.x === tx && e.y === ty);
    for (const other of occupants) {
      // STOP 阻擋（FLOAT 與地面層互不阻擋，浮空可穿越地面 STOP）。
      if (parsed.properties.STOP.has(other.type) && R.sameLayer(entity.type, other.type, parsed)) {
        visiting.delete(entity.id);
        return false;
      }
      // 可推動的物件要整條鏈一起走；其餘物件可重疊（Stacking）。
      if (R.isPushable(other.type, parsed)) {
        if (!planMove(other, dx, dy, plan, visiting)) {
          visiting.delete(entity.id);
          return false;
        }
      }
    }
    plan.set(entity.id, { x: tx, y: ty });
    visiting.delete(entity.id);
    return true;
  }

  function tryMove(dx, dy) {
    if (status === "won" || status === "lost") return;
    if (parsed.properties.YOU.size === 0) return; // 沒有 YOU 規則，無法操作
    const now = performance.now();
    if (now - lastMoveAt < MOVE_COOLDOWN_MS) return;
    lastMoveAt = now;

    const youList = entities.filter((e) => parsed.properties.YOU.has(e.type));
    if (youList.length === 0) return;
    // 順著移動方向、前面先走，後面的 YOU 才不會把前面的推出去。
    youList.sort((a, b) => (dx !== 0 ? (b.x - a.x) * dx : (b.y - a.y) * dy));
    const plan = new Map();
    for (const you of youList) {
      if (!planMove(you, dx, dy, plan, new Set())) return; // 有一個 YOU 走不動，整步取消
    }
    if (plan.size === 0) return;
    for (const e of entities) {
      const to = plan.get(e.id);
      if (to) { e.x = to.x; e.y = to.y; }
    }
    applyRules();
  }

  // ---- 規則編輯器 UI ----
  const $ = (id) => document.getElementById(id);
  const rulesListEl = $("rules-list");
  const summaryEl = $("rules-summary");
  const addForm = $("rule-add-form");

  function objectOptions(verb, current) {
    const groups = verb === "IS"
      ? [["性質", R.PROPERTIES], ["名詞（轉換對象）", R.NOUNS]]
      : [["名詞", R.NOUNS]];
    return groups.map(([label, items]) =>
      `<optgroup label="${label}">` +
      items.map((v) => `<option value="${v}"${v === current ? " selected" : ""}>${v}</option>`).join("") +
      "</optgroup>").join("");
  }

  function nounOptions(current, allowEmpty) {
    const empty = allowEmpty ? `<option value="">—（無）</option>` : "";
    return empty + R.NOUNS.map((v) =>
      `<option value="${v}"${v === current ? " selected" : ""}>${v}</option>`).join("");
  }

  function renderRulesUI() {
    if (!rulesListEl) return;
    rulesListEl.innerHTML = rules.map((rule, i) => {
      const s2 = rule.subjects[1] || "";
      return `<li class="rule-row" data-index="${i}">
        <span class="rule-sentence">${R.sentence(rule)}</span>
        <label>主詞 <select class="rule-subject" data-index="${i}">${nounOptions(rule.subjects[0])}</select></label>
        <label>AND <select class="rule-subject2" data-index="${i}">${nounOptions(s2, true)}</select></label>
        <label>動詞 <select class="rule-verb" data-index="${i}">${R.VERBS.map((v) =>
          `<option${v === rule.verb ? " selected" : ""}>${v}</option>`).join("")}</select></label>
        <label class="rule-not"><input type="checkbox" class="rule-negated" data-index="${i}"${rule.negated ? " checked" : ""} /> NOT</label>
        <label>受詞 <select class="rule-object" data-index="${i}">${objectOptions(rule.verb, rule.object)}</select></label>
        <button type="button" class="rule-delete" data-index="${i}" aria-label="刪除規則">✕</button>
      </li>`;
    }).join("") || `<li class="rule-empty">目前沒有規則。沒有 MERLIN IS YOU 就無法操作。</li>`;

    // 生效中的性質一覽
    const parts = [];
    for (const p of R.PROPERTIES) {
      const types = [...parsed.properties[p]];
      if (types.length) parts.push(`${p}：${types.join("、")}`);
    }
    if (parsed.transforms.size) {
      parts.push("轉換：" + [...parsed.transforms.entries()].map(([a, b]) => `${a} → ${b}`).join("、"));
    }
    if (parsed.has.size) {
      parts.push("HAS：" + [...parsed.has.entries()].map(([a, b]) => `${a} → ${b}`).join("、"));
    }
    if (parsed.eat.size) {
      parts.push("EAT：" + [...parsed.eat.entries()].map(([a, set]) => `${a} 吃 ${[...set].join("、")}`).join("、"));
    }
    summaryEl.textContent = parts.length ? parts.join(" ｜ ") : "沒有任何生效的性質或轉換。";

    const statusText = {
      playing: "可操作：WASD / 方向鍵走一格",
      won: "過關！碰到 WIN 物件了 🎉",
      lost: "全滅：所有 YOU 物件都被摧毀了",
      "no-you": "沒有 YOU 規則，無法操作——先加一條 MERLIN IS YOU",
    }[status];
    statusEl.textContent = statusText;
    statusEl.dataset.status = status;
    eventsEl.textContent = lastEvents.length ? lastEvents.join("；") : "";
  }

  function updateRuleFromRow(index) {
    const row = rulesListEl.querySelector(`.rule-row[data-index="${index}"]`);
    if (!row) return;
    const subject = row.querySelector(".rule-subject").value;
    const subject2 = row.querySelector(".rule-subject2").value;
    const verb = row.querySelector(".rule-verb").value;
    const object = row.querySelector(".rule-object").value;
    const candidate = {
      ...rules[index],
      subjects: subject2 && subject2 !== subject ? [subject, subject2] : [subject],
      verb,
      negated: row.querySelector(".rule-negated").checked,
      object,
    };
    const error = R.validateRule(candidate);
    if (error) {
      alert(`這條規則不成立：${error}`);
      renderRulesUI();
      return;
    }
    rules[index] = candidate;
    saveRules();
    applyRules();
  }

  if (rulesListEl) {
    rulesListEl.addEventListener("change", (event) => {
      const index = Number(event.target.dataset.index);
      if (Number.isNaN(index)) return;
      // 改動詞時受詞選項要跟著換（HAS / EAT 只能接名詞）
      if (event.target.classList.contains("rule-verb")) {
        const objectSelect = rulesListEl.querySelector(`.rule-row[data-index="${index}"] .rule-object`);
        objectSelect.innerHTML = objectOptions(event.target.value, R.NOUNS.includes(rules[index].object) ? rules[index].object : R.NOUNS[0]);
      }
      updateRuleFromRow(index);
    });
    rulesListEl.addEventListener("click", (event) => {
      const btn = event.target.closest(".rule-delete");
      if (!btn) return;
      rules.splice(Number(btn.dataset.index), 1);
      saveRules();
      applyRules();
    });
  }

  if (addForm) {
    const verbSelect = $("rule-verb");
    const objectSelect = $("rule-object");
    const syncObjectOptions = () => {
      objectSelect.innerHTML = objectOptions(verbSelect.value, objectSelect.value);
    };
    verbSelect.addEventListener("change", syncObjectOptions);
    syncObjectOptions();
    addForm.addEventListener("submit", (event) => {
      event.preventDefault();
      const subject = $("rule-subject").value;
      const subject2 = $("rule-subject2").value;
      const candidate = {
        id: nextRuleId(),
        subjects: subject2 && subject2 !== subject ? [subject, subject2] : [subject],
        verb: verbSelect.value,
        negated: $("rule-not").checked,
        object: objectSelect.value,
      };
      const error = R.validateRule(candidate);
      if (error) { alert(`這條規則不成立：${error}`); return; }
      if (rules.some((r) => R.sentence(r) === R.sentence(candidate))) {
        alert("這條規則已經存在了。");
        return;
      }
      rules.push(candidate);
      saveRules();
      applyRules();
    });
    $("reset-rules").addEventListener("click", () => {
      rules = DEFAULT_RULES.map((r) => ({ ...r, subjects: [...r.subjects] }));
      saveRules();
      applyRules();
    });
    $("clear-rules").addEventListener("click", () => {
      if (!confirm("確定清除全部規則嗎？沒有 MERLIN IS YOU 就無法操作。")) return;
      rules = [];
      saveRules();
      applyRules();
    });
    $("reset-level").addEventListener("click", resetLevel);
    document.querySelectorAll("[data-preset-rule]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const [subjects, verb, object, negated] = JSON.parse(btn.dataset.presetRule);
        const candidate = { id: nextRuleId(), subjects, verb, negated: Boolean(negated), object };
        if (rules.some((r) => R.sentence(r) === R.sentence(candidate))) {
          alert("這條規則已經存在了。");
          return;
        }
        rules.push(candidate);
        saveRules();
        applyRules();
      });
    });
  }

  // ---- 輸入 ----
  const KEY_TO_DIR = {
    KeyW: { x: 0, y: -1 }, ArrowUp: { x: 0, y: -1 },
    KeyA: { x: -1, y: 0 }, ArrowLeft: { x: -1, y: 0 },
    KeyS: { x: 0, y: 1 }, ArrowDown: { x: 0, y: 1 },
    KeyD: { x: 1, y: 0 }, ArrowRight: { x: 1, y: 0 },
  };
  window.addEventListener("keydown", (event) => {
    const dir = KEY_TO_DIR[event.code];
    if (!dir) return;
    // 在規則編輯器的輸入框 / 下拉選單裡按方向鍵時，不觸發移動。
    if (event.target && ["INPUT", "SELECT", "TEXTAREA", "BUTTON"].includes(event.target.tagName)) return;
    event.preventDefault();
    tryMove(dir.x, dir.y);
  });

  // ---- 繪製 ----
  const sprite = new Image();
  let spriteReady = false;
  sprite.onload = () => { spriteReady = true; render(); };
  sprite.onerror = () => { spriteReady = false; };
  sprite.src = "assets/merlin-token.png";

  function drawGrid() {
    ctx.strokeStyle = "rgba(255, 255, 255, 0.06)";
    ctx.lineWidth = 1;
    for (let x = 0; x <= COLS; x++) {
      ctx.beginPath(); ctx.moveTo(x * TILE, 0); ctx.lineTo(x * TILE, ROWS * TILE); ctx.stroke();
    }
    for (let y = 0; y <= ROWS; y++) {
      ctx.beginPath(); ctx.moveTo(0, y * TILE); ctx.lineTo(COLS * TILE, y * TILE); ctx.stroke();
    }
  }

  function drawEntity(e) {
    const px = e.x * TILE + TILE / 2;
    const py = e.y * TILE + TILE / 2;
    const isYou = parsed.properties.YOU.has(e.type);
    if (isYou) {
      ctx.fillStyle = "rgba(76, 194, 255, 0.18)";
      ctx.fillRect(e.x * TILE + 2, e.y * TILE + 2, TILE - 4, TILE - 4);
    }
    switch (e.type) {
      case "MERLIN":
        if (spriteReady) {
          const size = 66;
          ctx.drawImage(sprite, px - size / 2, py - size / 2 - 4, size, size);
        } else {
          ctx.fillStyle = "#4cc2ff";
          ctx.beginPath(); ctx.arc(px, py - 4, 24, 0, Math.PI * 2); ctx.fill();
          ctx.strokeStyle = "#eaf6ff"; ctx.lineWidth = 3; ctx.stroke();
        }
        break;
      case "WALL":
        ctx.fillStyle = "#3a4a63";
        ctx.fillRect(e.x * TILE + 2, e.y * TILE + 2, TILE - 4, TILE - 4);
        ctx.strokeStyle = "#5b7aa6"; ctx.lineWidth = 2;
        ctx.strokeRect(e.x * TILE + 6, e.y * TILE + 6, TILE - 12, TILE - 12);
        break;
      case "ROCK":
        ctx.fillStyle = "#8a94a6";
        ctx.beginPath(); ctx.arc(px, py, 24, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#6b7484";
        ctx.beginPath(); ctx.arc(px - 8, py - 6, 8, 0, Math.PI * 2); ctx.fill();
        break;
      case "FLAG":
        ctx.strokeStyle = "#e8eef7"; ctx.lineWidth = 4;
        ctx.beginPath(); ctx.moveTo(px - 10, py + 26); ctx.lineTo(px - 10, py - 26); ctx.stroke();
        ctx.fillStyle = "#ffd23f";
        ctx.beginPath(); ctx.moveTo(px - 10, py - 26); ctx.lineTo(px + 22, py - 14); ctx.lineTo(px - 10, py - 2); ctx.closePath(); ctx.fill();
        break;
      case "SKULL":
        ctx.fillStyle = "#f2f2f2";
        ctx.beginPath(); ctx.arc(px, py - 2, 22, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#182238";
        ctx.beginPath(); ctx.arc(px - 8, py - 6, 5, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(px + 8, py - 6, 5, 0, Math.PI * 2); ctx.fill();
        break;
      case "BOX":
        ctx.fillStyle = "#a4713b";
        ctx.fillRect(px - 22, py - 22, 44, 44);
        ctx.strokeStyle = "#7a4f22"; ctx.lineWidth = 3;
        ctx.strokeRect(px - 22, py - 22, 44, 44);
        ctx.beginPath(); ctx.moveTo(px - 22, py - 22); ctx.lineTo(px + 22, py + 22); ctx.stroke();
        break;
      case "KEY":
        ctx.fillStyle = "#ffd23f";
        ctx.beginPath(); ctx.arc(px - 10, py - 6, 10, 0, Math.PI * 2); ctx.fill();
        ctx.fillRect(px - 2, py - 8, 26, 6);
        ctx.fillRect(px + 16, py - 8, 5, 12);
        break;
      case "STAR":
        ctx.fillStyle = "#ffd23f";
        ctx.beginPath();
        for (let i = 0; i < 10; i++) {
          const r = i % 2 === 0 ? 24 : 10;
          const a = (Math.PI / 5) * i - Math.PI / 2;
          ctx[i === 0 ? "moveTo" : "lineTo"](px + Math.cos(a) * r, py + Math.sin(a) * r);
        }
        ctx.closePath(); ctx.fill();
        break;
      case "KEKE":
        ctx.fillStyle = "#ff7a9e";
        ctx.beginPath(); ctx.arc(px, py - 2, 24, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#182238";
        ctx.beginPath(); ctx.arc(px - 8, py - 8, 4, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(px + 8, py - 8, 4, 0, Math.PI * 2); ctx.fill();
        break;
      default:
        ctx.fillStyle = "#9fb0c7";
        ctx.beginPath(); ctx.arc(px, py, 20, 0, Math.PI * 2); ctx.fill();
    }
    // 名稱標籤，方便對照規則
    ctx.fillStyle = "rgba(232, 238, 247, 0.85)";
    ctx.font = "bold 11px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(e.type, px, e.y * TILE + TILE - 8);
    if (isYou) {
      ctx.fillStyle = "#4cc2ff";
      ctx.font = "bold 11px system-ui, sans-serif";
      ctx.fillText("YOU", px, e.y * TILE + 16);
    }
  }

  function drawBanner(text, sub) {
    ctx.fillStyle = "rgba(5, 10, 20, 0.78)";
    ctx.fillRect(0, ROWS * TILE / 2 - 52, COLS * TILE, 104);
    ctx.fillStyle = "#e8eef7";
    ctx.font = "bold 32px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(text, (COLS * TILE) / 2, ROWS * TILE / 2 + 2);
    ctx.fillStyle = "#9fb0c7";
    ctx.font = "16px system-ui, sans-serif";
    ctx.fillText(sub, (COLS * TILE) / 2, ROWS * TILE / 2 + 32);
  }

  function render() {
    ctx.clearRect(0, 0, COLS * TILE, ROWS * TILE);
    ctx.fillStyle = "#182238";
    ctx.fillRect(0, 0, COLS * TILE, ROWS * TILE);
    drawGrid();
    // 先畫非 YOU 物件，再畫 YOU，主角永遠在最上層。
    const sorted = [...entities].sort((a, b) =>
      Number(parsed.properties.YOU.has(b.type)) - Number(parsed.properties.YOU.has(a.type)));
    for (const e of sorted) drawEntity(e);
    if (status === "won") drawBanner("過關！", "按「重置關卡」可以再玩一次");
    else if (status === "lost") drawBanner("全滅", "所有 YOU 物件都被摧毀了，按「重置關卡」重來");
    else if (status === "no-you") drawBanner("沒有 YOU", "先加一條 MERLIN IS YOU 才能操作");

    const you = entities.find((e) => parsed.properties.YOU.has(e.type));
    hud.textContent = you
      ? `${you.type} · 格子 (${you.x}, ${you.y}) · 規則 ${rules.length} 條`
      : `無 YOU 物件 · 規則 ${rules.length} 條`;
  }

  applyRules();

  // 方便在瀏覽器驗證：window.__testSurvivor.state()
  window.__testSurvivor = {
    state: () => ({ status, rules: rules.map(R.sentence), entities: entities.map((e) => `${e.type}@(${e.x},${e.y})`) }),
    move: tryMove,
    resetLevel,
  };
})();
