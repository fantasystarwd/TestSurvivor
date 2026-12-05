// TestSurvivor v0.3 — 戰鬥系統測試（Node）
// 用法：node scripts/test_combat.js
// 1) rules.js：SLIME / ENEMY 關鍵字與否定優先
// 2) combat.js：生成位置、追擊步進、前方 180 度攻擊、擊殺
// 3) main.js（DOM stub）：生成、追擊、接觸傷害、陣亡、移除 ENEMY 規則後敵人停擺、隨機石頭
"use strict";

const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const ROOT = path.join(__dirname, "..");
const rules = require(path.join(ROOT, "js", "rules.js"));
const combat = require(path.join(ROOT, "js", "combat.js"));
const { COMBAT } = combat;

let passed = 0;
function check(name, fn) {
  fn();
  passed++;
  console.log(`ok - ${name}`);
}

// ---------- 1) 規則引擎 ----------
check("SLIME IS ENEMY 解析為 ENEMY 性質", () => {
  const parsed = rules.parseRules([
    { id: 1, subjects: ["MERLIN"], verb: "IS", negated: false, object: "YOU" },
    { id: 4, subjects: ["SLIME"], verb: "IS", negated: false, object: "ENEMY" },
  ]);
  assert.ok(parsed.properties.ENEMY.has("SLIME"));
  assert.ok(rules.validateRule({ subjects: ["SLIME"], verb: "IS", negated: false, object: "ENEMY" }) === null);
  assert.ok(rules.NOUNS.includes("SLIME") && rules.PROPERTIES.includes("ENEMY"));
});

check("SLIME IS NOT ENEMY 否定優先，失去 ENEMY", () => {
  const parsed = rules.parseRules([
    { id: 4, subjects: ["SLIME"], verb: "IS", negated: false, object: "ENEMY" },
    { id: 5, subjects: ["SLIME"], verb: "IS", negated: true, object: "ENEMY" },
  ]);
  assert.ok(!parsed.properties.ENEMY.has("SLIME"));
  assert.ok(!combat.isEnemy("SLIME", parsed));
});

// ---------- 2) combat.js 純邏輯 ----------
const player = { x: 5, y: 4 };
const walls = [];
for (let x = 0; x < 12; x++) { walls.push({ id: 100 + x, type: "WALL", x, y: 0 }); walls.push({ id: 200 + x, type: "WALL", x, y: 7 }); }
for (let y = 1; y < 7; y++) { walls.push({ id: 300 + y, type: "WALL", x: 0, y }); walls.push({ id: 400 + y, type: "WALL", x: 11, y }); }
const baseEntities = [...walls, { id: 1, type: "MERLIN", x: 5, y: 4 }];

check("生成位置在玩家周圍 2~3 格、界內、沒有物件、不會是牆", () => {
  for (let i = 0; i < 50; i++) {
    const tile = combat.pickSpawnTile(player, baseEntities, 12, 8);
    assert.ok(tile, "應有生成格");
    const dist = Math.max(Math.abs(tile.x - 5), Math.abs(tile.y - 4));
    assert.ok(dist >= 2 && dist <= 3, `距離應為 2~3，實際 ${dist}`);
    assert.ok(!baseEntities.some((e) => e.x === tile.x && e.y === tile.y), "生成格不可有物件");
  }
});

check("生成格被圍住時回傳 null，不硬生", () => {
  const boxed = [{ id: 1, type: "MERLIN", x: 5, y: 4 }];
  for (const t of combat.spawnCandidates(player, [{ id: 1, type: "MERLIN", x: 5, y: 4 }], 12, 8)) {
    boxed.push({ id: 10 + t.x * 10 + t.y, type: "ROCK", x: t.x, y: t.y });
  }
  assert.strictEqual(combat.pickSpawnTile(player, boxed, 12, 8), null);
});

check("追擊：朝玩家走一格，優先走差距大的軸", () => {
  const blocked = () => false;
  assert.deepStrictEqual(combat.stepToward({ x: 8, y: 5 }, { x: 5, y: 4 }, blocked), { x: 7, y: 5 });
  assert.deepStrictEqual(combat.stepToward({ x: 5, y: 1 }, { x: 5, y: 4 }, blocked), { x: 5, y: 2 });
});

check("追擊：主軸被擋改走另一軸，兩軸都擋就原地不動", () => {
  const blockX = (x, y) => x === 7 && y === 5;
  assert.deepStrictEqual(combat.stepToward({ x: 8, y: 5 }, { x: 5, y: 4 }, blockX), { x: 8, y: 4 });
  const blockAll = (x, y) => (x === 7 && y === 5) || (x === 8 && y === 4);
  assert.deepStrictEqual(combat.stepToward({ x: 8, y: 5 }, { x: 5, y: 4 }, blockAll), { x: 8, y: 5 });
});

check("攻擊：前方 180 度內命中，背後與正側面不命中、超出 2.5 格不命中、同格命中", () => {
  const facing = { x: 1, y: 0 };
  assert.ok(combat.isInAttackArc(player, facing, { x: 7, y: 4 }, COMBAT.ATTACK_RANGE));
  assert.ok(combat.isInAttackArc(player, facing, { x: 6, y: 5 }, COMBAT.ATTACK_RANGE)); // 斜前方
  assert.ok(!combat.isInAttackArc(player, facing, { x: 3, y: 4 }, COMBAT.ATTACK_RANGE)); // 背後
  assert.ok(!combat.isInAttackArc(player, facing, { x: 5, y: 2 }, COMBAT.ATTACK_RANGE)); // 正側面 dot=0
  assert.ok(!combat.isInAttackArc(player, facing, { x: 8, y: 4 }, COMBAT.ATTACK_RANGE)); // 3 格外
  assert.ok(combat.isInAttackArc(player, facing, { x: 5, y: 4 }, COMBAT.ATTACK_RANGE)); // 同格
});

check("攻擊：25 傷害打兩下擊殺 50 血史萊姆，背後的不扣血", () => {
  const front = { id: 1, type: "SLIME", x: 6, y: 4, hp: 50, maxHp: 50 };
  const back = { id: 2, type: "SLIME", x: 4, y: 4, hp: 50, maxHp: 50 };
  const r1 = combat.applyPlayerAttack([front, back], player, { x: 1, y: 0 }, 25, COMBAT.ATTACK_RANGE);
  assert.strictEqual(r1.hits.length, 1);
  assert.strictEqual(front.hp, 25);
  assert.strictEqual(back.hp, 50);
  const r2 = combat.applyPlayerAttack([front, back], player, { x: 1, y: 0 }, 25, COMBAT.ATTACK_RANGE);
  assert.ok(r2.hits[0].killed);
});

// ---------- 3) main.js 整合（DOM stub） ----------
function makeCtx() {
  return new Proxy({}, { get: () => () => {}, set: () => true });
}
function makeEl(id) {
  return {
    id,
    innerHTML: "",
    textContent: "",
    value: id === "spawn-interval" ? "3" : id === "player-max-hp" ? "100" : id === "player-damage" ? "25" : id === "enemy-max-hp" ? "50" : id === "enemy-damage" ? "10" : "",
    checked: false,
    dataset: {},
    listeners: {},
    addEventListener(type, fn) { (this.listeners[type] = this.listeners[type] || []).push(fn); },
    getContext: () => makeCtx(),
    querySelector: () => null,
    querySelectorAll: () => [],
  };
}

function integration() {
  const els = {};
  const documentStub = {
    getElementById: (id) => (els[id] = els[id] || makeEl(id)),
    querySelectorAll: () => [],
    querySelector: () => null,
  };
  const store = new Map();
  global.window = {};
  global.document = documentStub;
  global.localStorage = {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
  };
  global.alert = () => {};
  global.confirm = () => true;
  global.Image = class { set src(_v) {} };
  global.window.addEventListener = () => {};

  const load = (file) => vm.runInThisContext(fs.readFileSync(path.join(ROOT, file), "utf8"), { filename: file });
  load("js/rules.js");
  load("js/combat.js");
  load("js/main.js");
  const T = global.window.__testSurvivor;
  assert.ok(T, "__testSurvivor 應存在");

  const rocks = (s) => s.entities.filter((e) => e.startsWith("ROCK@"));
  const slimes = (s) => s.entities.filter((e) => e.startsWith("SLIME@"));
  const slimePos = (s) => slimes(s).map((e) => e.split(" ")[0]);

  check("開局：玩家 HP 100、1 隻史萊姆 50 血、6 顆石頭（2 固定 + 4 隨機）", () => {
    const s = T.state();
    assert.strictEqual(s.status, "playing");
    assert.strictEqual(s.playerHp, 100);
    assert.strictEqual(slimes(s).length, 1);
    assert.ok(slimes(s)[0].includes("hp50"));
    assert.strictEqual(rocks(s).length, 6);
    assert.ok(s.rules.includes("SLIME IS ENEMY"));
  });

  check("隨機石頭：重置兩次位置不同，且都在界內、不重疊", () => {
    const a = rocks(T.state()).map((r) => r.split(" ")[0]).sort().join(",");
    T.resetLevel();
    const b = rocks(T.state()).map((r) => r.split(" ")[0]).sort().join(",");
    assert.strictEqual(rocks(T.state()).length, 6);
    assert.notStrictEqual(a, b, "兩次重置的隨機石頭位置應不同");
    for (const r of rocks(T.state())) {
      const m = r.match(/ROCK@\((\d+),(\d+)\)/);
      assert.ok(+m[1] >= 1 && +m[1] <= 10 && +m[2] >= 1 && +m[2] <= 6);
    }
  });

  check("戰鬥迴圈：史萊姆會生成、朝玩家走近，玩家在前方時會被擊殺", () => {
    T.resetLevel();
    let now = 100000;
    const killsBefore = T.state().kills;
    let sawSpawn = false;
    let minDist = 99;
    for (let i = 0; i < 200; i++) {
      now += 100;
      T.combatTick(now);
      const s = T.state();
      if (slimes(s).length > 1) sawSpawn = true;
      const p = s.entities.find((e) => e.startsWith("MERLIN@"));
      const pm = p.match(/\((\d+),(\d+)\)/);
      for (const sl of slimes(s)) {
        const m = sl.match(/\((\d+),(\d+)\)/);
        minDist = Math.min(minDist, Math.max(Math.abs(+m[1] - +pm[1]), Math.abs(+m[2] - +pm[2])));
      }
      if (s.kills > killsBefore) break;
    }
    assert.ok(sawSpawn, "應有新史萊姆生成");
    assert.ok(minDist <= 3, `史萊姆應走到玩家附近，實際最近距離 ${minDist}`);
    assert.ok(T.state().kills > killsBefore, "面向右側、史萊姆從右邊來應被擊殺");
  });

  check("移除 SLIME IS ENEMY 後：不生成、不追擊、不扣血；加回來後恢復行動", () => {
    T.resetLevel();
    const noEnemy = [
      { id: 1, subjects: ["MERLIN"], verb: "IS", negated: false, object: "YOU" },
      { id: 2, subjects: ["WALL"], verb: "IS", negated: false, object: "STOP" },
      { id: 3, subjects: ["FLAG"], verb: "IS", negated: false, object: "WIN" },
    ];
    T.setRules(noEnemy);
    const before = T.state();
    const posBefore = slimePos(before).join(",");
    let now = 500000;
    for (let i = 0; i < 300; i++) { now += 100; T.combatTick(now); }
    const after = T.state();
    assert.strictEqual(slimePos(after).join(","), posBefore, "史萊姆應原地不動");
    assert.strictEqual(slimes(after).length, slimes(before).length, "不應生成新史萊姆");
    assert.strictEqual(after.playerHp, before.playerHp, "不應造成接觸傷害");
    assert.strictEqual(after.kills, before.kills, "玩家不應攻擊非敵人");
    T.setRules([...noEnemy, { id: 4, subjects: ["SLIME"], verb: "IS", negated: false, object: "ENEMY" }]);
    const posResume = slimePos(T.state()).join(",");
    now += 100000;
    for (let i = 0; i < 100; i++) { now += 100; T.combatTick(now); }
    assert.notStrictEqual(slimePos(T.state()).join(","), posResume, "規則恢復後史萊姆應重新追擊或被擊殺");
  });

  check("背對敵人時：接觸傷害累積，玩家最終陣亡（dead），血量歸零", () => {
    T.resetLevel();
    T.move(-1, 0); // 向左走一格，面向轉左；史萊姆從右邊背後接近，不會被攻擊
    assert.deepStrictEqual(T.state().facing, { x: -1, y: 0 });
    let now = 900000;
    let dead = false;
    for (let i = 0; i < 900; i++) {
      now += 100;
      T.combatTick(now);
      const s = T.state();
      if (s.status === "dead") { dead = true; break; }
    }
    assert.ok(dead, "玩家應在接觸傷害累積後陣亡");
    assert.strictEqual(T.state().playerHp, 0);
  });
}

try {
  integration();
  console.log(`\n${passed} 項測試全數通過`);
  process.exit(0);
} catch (e) {
  console.error("\n測試失敗：", e);
  process.exit(1);
}
