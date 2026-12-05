// TestSurvivor — 吸血鬼倖存者 like 戰鬥系統（純邏輯，不依賴 DOM）
// 敵人行為完全由 BABA 規則驅動：只有帶 ENEMY 性質的物件才是敵人。
// 規則被移除（或 NOT 否定）時，該物件立刻失去所有敵人專屬動作：
// 不生成、不追擊、不造成接觸傷害，也不再是玩家攻擊的目標。
// 預設：SLIME IS ENEMY；玩家 HP 100、傷害 25；敵人 HP 50、傷害 10。
(() => {
  "use strict";

  const COMBAT = {
    PLAYER_MAX_HP: 100,
    PLAYER_DAMAGE: 25,
    ENEMY_MAX_HP: 50,
    ENEMY_DAMAGE: 10,
    // 生成：每 X 秒（UI 可調，預設 3 秒）在玩家周圍生出一位敵人
    SPAWN_INTERVAL_MS: 3000,
    // 敵人步進：每 0.7 秒朝玩家走一格
    ENEMY_STEP_MS: 700,
    // 玩家攻擊：固定每 0.5 秒，對前方 180 度、2.5 格內的敵人造成傷害
    PLAYER_ATTACK_MS: 500,
    ATTACK_RANGE: 2.5,
    // 接觸傷害：各單位 1 秒只能造成 1 次傷害
    CONTACT_COOLDOWN_MS: 1000,
    // 生成位置：與玩家切比雪夫距離 2~3 格的環帶內，不可超出牆壁外
    SPAWN_MIN_DIST: 2,
    SPAWN_MAX_DIST: 3,
  };

  function isEnemy(type, parsed) {
    return !!parsed && !!parsed.properties && !!parsed.properties.ENEMY && parsed.properties.ENEMY.has(type);
  }

  // 生成候選格：界內、與玩家距離 2~3 格、該格沒有任何物件（也不會是牆）。
  function spawnCandidates(player, entities, cols, rows) {
    const occupied = new Set(entities.map((e) => `${e.x},${e.y}`));
    const out = [];
    for (let x = 0; x < cols; x++) {
      for (let y = 0; y < rows; y++) {
        const dx = Math.abs(x - player.x);
        const dy = Math.abs(y - player.y);
        const dist = Math.max(dx, dy);
        if (dist < COMBAT.SPAWN_MIN_DIST || dist > COMBAT.SPAWN_MAX_DIST) continue;
        if (occupied.has(`${x},${y}`)) continue;
        out.push({ x, y });
      }
    }
    return out;
  }

  function pickSpawnTile(player, entities, cols, rows, random) {
    const candidates = spawnCandidates(player, entities, cols, rows);
    if (candidates.length === 0) return null;
    const rand = typeof random === "function" ? random : Math.random;
    return candidates[Math.floor(rand() * candidates.length)];
  }

  // 朝目標走一格：先走差距較大的軸，被擋住就改走另一軸，兩軸都擋住就原地不動。
  // isBlocked(x, y) 由呼叫方決定（牆 / STOP / 可推動的石頭等都算擋路）。
  function stepToward(entity, target, isBlocked) {
    const dx = target.x - entity.x;
    const dy = target.y - entity.y;
    if (dx === 0 && dy === 0) return { x: entity.x, y: entity.y };
    const axes = Math.abs(dx) >= Math.abs(dy)
      ? [{ x: Math.sign(dx), y: 0 }, { x: 0, y: Math.sign(dy) }]
      : [{ x: 0, y: Math.sign(dy) }, { x: Math.sign(dx), y: 0 }];
    for (const step of axes) {
      if (step.x === 0 && step.y === 0) continue;
      const nx = entity.x + step.x;
      const ny = entity.y + step.y;
      if (!isBlocked(nx, ny)) return { x: nx, y: ny };
    }
    return { x: entity.x, y: entity.y };
  }

  // 玩家攻擊判定：前方 180 度（與面向的內積 > 0 的半平面）且在射程內；
  // 與玩家同格的敵人（距離 0）一定命中。
  function isInAttackArc(player, facing, enemy, range) {
    const vx = enemy.x - player.x;
    const vy = enemy.y - player.y;
    const dist = Math.hypot(vx, vy);
    if (dist === 0) return true;
    if (dist > (range || COMBAT.ATTACK_RANGE)) return false;
    return vx * facing.x + vy * facing.y > 0;
  }

  // 玩家攻擊：對範圍內的敵人扣血，回傳命中紀錄（含是否擊殺）。
  // 呼叫方負責把 killed 的敵人從場上移除。
  function applyPlayerAttack(enemies, player, facing, damage, range) {
    const hits = [];
    for (const e of enemies) {
      if (!isInAttackArc(player, facing, e, range)) continue;
      e.hp = (typeof e.hp === "number" ? e.hp : COMBAT.ENEMY_MAX_HP) - damage;
      hits.push({ entity: e, damage, killed: e.hp <= 0 });
    }
    return { hits };
  }

  const api = { COMBAT, isEnemy, spawnCandidates, pickSpawnTile, stepToward, isInAttackArc, applyPlayerAttack };

  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (typeof window !== "undefined") window.TestSurvivorCombat = api;
})();
