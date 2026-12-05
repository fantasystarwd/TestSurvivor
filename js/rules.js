// TestSurvivor — BABA IS YOU 動態世界規則引擎
// 純邏輯，不依賴 DOM，瀏覽器與 Node 都能用。
// 規則書來源：baba_is_you.md + baba_is_you_content.csv
//
// 一條規則的形狀：
//   { id, subjects: ["MERLIN"], verb: "IS" | "HAS" | "EAT", negated: false, object: "YOU" }
// subjects 可有多個（AND 串聯主詞），object 是性質或名詞。
// 句型：[名詞] IS [性質 / 名詞]、[名詞] HAS [名詞]、[名詞] EAT [名詞]
(() => {
  "use strict";

  const NOUNS = ["MERLIN", "WALL", "ROCK", "FLAG", "SKULL", "BOX", "KEY", "STAR", "KEKE", "SLIME"];
  const VERBS = ["IS", "HAS", "EAT"];
  const PROPERTIES = ["YOU", "WIN", "DEFEAT", "STOP", "FLOAT", "PUSH", "ENEMY"];

  // 簡化版預設可推動的物件（其餘非 STOP 物件可重疊走過，不推動）。
  // 另可用規則賦予 PUSH，例如 FLAG IS PUSH。
  const BASE_PUSHABLE = new Set(["ROCK", "BOX", "KEY"]);

  function sentence(rule) {
    const subject = rule.subjects.join(" AND ");
    const not = rule.negated ? " NOT " : " ";
    return `${subject} ${rule.verb}${not}${rule.object}`;
  }

  function validateRule(rule) {
    if (!rule || !Array.isArray(rule.subjects) || rule.subjects.length === 0) return "主詞不可為空";
    if (rule.subjects.some((s) => !NOUNS.includes(s))) return "主詞必須是名詞";
    if (!VERBS.includes(rule.verb)) return "動詞必須是 IS / HAS / EAT";
    if (rule.verb === "IS") {
      if (!PROPERTIES.includes(rule.object) && !NOUNS.includes(rule.object)) return "IS 的受詞必須是性質或名詞";
    } else if (!NOUNS.includes(rule.object)) {
      return `${rule.verb} 的受詞必須是名詞`;
    }
    return null;
  }

  // 解析一組規則，回傳當下生效的性質 / 轉換 / HAS / EAT。
  // 優先權（見規則書）：NOT 否定 > 正面規則；X IS X 自我鎖定 > 其他轉換。
  function parseRules(rules) {
    const properties = {};
    for (const p of PROPERTIES) properties[p] = new Set();
    const negProperties = {};
    for (const p of PROPERTIES) negProperties[p] = new Set();
    const transforms = new Map(); // from -> to
    const negTransforms = new Set(); // "FROM>TO"
    const has = new Map(); // from -> spawned noun
    const negHas = new Set();
    const eat = new Map(); // eater -> Set(eaten)
    const negEat = new Set(); // "EATER>EATEN"
    const selfLocked = new Set();

    const list = Array.isArray(rules) ? rules : [];

    // 先找自我鎖定：X IS X（未否定）
    for (const r of list) {
      if (r.verb !== "IS" || r.negated) continue;
      for (const s of r.subjects) if (r.object === s) selfLocked.add(s);
    }

    for (const r of list) {
      if (validateRule(r)) continue;
      for (const s of r.subjects) {
        if (r.verb === "IS" && PROPERTIES.includes(r.object)) {
          (r.negated ? negProperties : properties)[r.object].add(s);
        } else if (r.verb === "IS" && NOUNS.includes(r.object)) {
          if (r.negated) negTransforms.add(`${s}>${r.object}`);
          else if (!selfLocked.has(s) && r.object !== s) transforms.set(s, r.object);
        } else if (r.verb === "HAS") {
          if (r.negated) negHas.add(s);
          else has.set(s, r.object);
        } else if (r.verb === "EAT") {
          if (r.negated) negEat.add(`${s}>${r.object}`);
          else {
            if (!eat.has(s)) eat.set(s, new Set());
            eat.get(s).add(r.object);
          }
        }
      }
    }

    // NOT 優先：否定規則蓋掉正面規則。
    for (const p of PROPERTIES) {
      for (const t of negProperties[p]) properties[p].delete(t);
    }
    for (const key of negTransforms) {
      const [from, to] = key.split(">");
      if (transforms.get(from) === to) transforms.delete(from);
    }
    for (const s of negHas) has.delete(s);
    for (const key of negEat) {
      const [eater, eaten] = key.split(">");
      if (eat.has(eater)) eat.get(eater).delete(eaten);
    }

    return { properties, transforms, has, eat, selfLocked };
  }

  function isFloat(type, parsed) {
    return parsed.properties.FLOAT.has(type);
  }

  function isPushable(type, parsed) {
    if (parsed.properties.PUSH.has(type)) return true;
    return BASE_PUSHABLE.has(type);
  }

  function sameLayer(aType, bType, parsed) {
    return isFloat(aType, parsed) === isFloat(bType, parsed);
  }

  // 依轉換規則改寫物件型別（例如 ROCK IS FLAG）。
  // 自我鎖定者不受轉換；A IS B、B IS A 這類循環最多跑 10 輪即停。
  function applyTransforms(entities, parsed) {
    let changed = 0;
    const seen = new Set();
    for (let round = 0; round < 10; round++) {
      const snapshot = entities.map((e) => `${e.id}:${e.type}`).join(",");
      if (seen.has(snapshot)) break;
      seen.add(snapshot);
      let roundChanged = false;
      for (const e of entities) {
        const to = parsed.transforms.get(e.type);
        if (to && to !== e.type) {
          e.type = to;
          changed++;
          roundChanged = true;
        }
      }
      if (!roundChanged) break;
    }
    return changed;
  }

  // 重疊判定：EAT 破壞、DEFEAT 摧毀 YOU、HAS 生成、WIN 過關。
  // 無阻擋物件可重疊於同一格，互動即時觸發；FLOAT 與地面層互不觸發。
  // 回傳 { entities, won, events }，entities 為新陣列。
  function resolveInteractions(entities, parsed, startId) {
    let list = entities.slice();
    let nextId = startId || list.reduce((m, e) => Math.max(m, e.id || 0), 0) + 1;
    const events = [];
    let won = false;

    const spawnHas = (destroyed) => {
      const spawnedType = parsed.has.get(destroyed.type);
      if (!spawnedType) return;
      list.push({ id: nextId++, type: spawnedType, x: destroyed.x, y: destroyed.y });
      events.push(`${destroyed.type} HAS ${spawnedType}：在 (${destroyed.x}, ${destroyed.y}) 生成 ${spawnedType}`);
    };

    for (let round = 0; round < 10; round++) {
      const removed = new Set();

      // EAT：吃掉同一格、同層的指定物件（單向破壞）。
      for (const eater of list) {
        const eatenTypes = parsed.eat.get(eater.type);
        if (!eatenTypes || eatenTypes.size === 0) continue;
        for (const other of list) {
          if (other.id === eater.id || removed.has(other.id)) continue;
          if (other.x !== eater.x || other.y !== eater.y) continue;
          if (!eatenTypes.has(other.type)) continue;
          if (!sameLayer(eater.type, other.type, parsed)) continue;
          removed.add(other.id);
          events.push(`${eater.type} EAT ${other.type}`);
        }
      }
      // DEFEAT：YOU 接觸到 DEFEAT 物件時被摧毀。
      for (const you of list) {
        if (removed.has(you.id)) continue;
        if (!parsed.properties.YOU.has(you.type)) continue;
        for (const other of list) {
          if (other.id === you.id || removed.has(other.id)) continue;
          if (other.x !== you.x || other.y !== you.y) continue;
          if (!parsed.properties.DEFEAT.has(other.type)) continue;
          if (!sameLayer(you.type, other.type, parsed)) continue;
          removed.add(you.id);
          events.push(`${you.type} 碰到 ${other.type}（DEFEAT），被摧毀`);
          break;
        }
      }

      if (removed.size === 0) break;
      const destroyed = list.filter((e) => removed.has(e.id));
      list = list.filter((e) => !removed.has(e.id));
      for (const d of destroyed) spawnHas(d);
    }

    // WIN：YOU 與 WIN 物件同格重疊即過關。
    for (const you of list) {
      if (!parsed.properties.YOU.has(you.type)) continue;
      for (const other of list) {
        if (other.id === you.id) continue;
        if (other.x !== you.x || other.y !== you.y) continue;
        if (!parsed.properties.WIN.has(other.type)) continue;
        if (!sameLayer(you.type, other.type, parsed)) continue;
        won = true;
        events.push(`${you.type} 碰到 ${other.type}（WIN），過關！`);
      }
    }

    return { entities: list, won, events, nextId };
  }

  const api = {
    NOUNS,
    VERBS,
    PROPERTIES,
    BASE_PUSHABLE,
    sentence,
    validateRule,
    parseRules,
    isFloat,
    isPushable,
    sameLayer,
    applyTransforms,
    resolveInteractions,
  };

  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (typeof window !== "undefined") window.TestSurvivorRules = api;
})();
