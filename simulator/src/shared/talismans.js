import talismanModifierDetailMap from '../combatsimulator/data/talismanModifierDetailMap.json';
import talismanInfo from '../combatsimulator/data/talismanInfo.json';
import { equipmentOptionsBySlot } from './gameDataIndex.js';

const COMBAT_STAT_TARGET_HRID = '/talisman_modifier_targets/combat_stat';
const SPECIAL_GROUP_HRID = '/talisman_modifier_groups/special';

export const TALISMAN_SLOT_COUNT = Number(talismanInfo?.maxSlotCount) || 3;
export const TALISMAN_MODIFIER_COUNT = Number(talismanInfo?.maxModifierCount) || 4;
export const TALISMAN_MAX_GRADE = Number(talismanInfo?.maxGrade) || 6;

// 模拟器只关心战斗符石；生活符石的词条在战斗里没有任何效果。
export const combatTalismanModifiers = Object.freeze(
  Object.values(talismanModifierDetailMap || {})
    .filter((modifier) => modifier?.targetHrid === COMBAT_STAT_TARGET_HRID)
    .sort((left, right) => left.sortIndex - right.sortIndex),
);

const combatModifierByHrid = new Map(combatTalismanModifiers.map((modifier) => [modifier.hrid, modifier]));

function toCombatStatName(modifierKey) {
  return modifierKey.charAt(0).toLowerCase() + modifierKey.slice(1);
}

export function isSpecialTalismanModifier(modifierHrid) {
  return combatModifierByHrid.get(modifierHrid)?.groupHrid === SPECIAL_GROUP_HRID;
}

export function getTalismanModifierValue(modifierHrid, grade) {
  return Number(combatModifierByHrid.get(modifierHrid)?.gradeValues?.[grade - 1]) || 0;
}

export function createEmptyTalisman() {
  return { modifiers: Array.from({ length: TALISMAN_MODIFIER_COUNT }, () => ({ modifierHrid: '', grade: 1 })) };
}

export function createEmptyTalismans() {
  return Array.from({ length: TALISMAN_SLOT_COUNT }, () => createEmptyTalisman());
}

function normalizeModifier(rawModifier) {
  const modifierHrid = String(rawModifier?.modifierHrid || rawModifier?.hrid || '');
  const grade = Math.floor(Number(rawModifier?.grade));
  return {
    modifierHrid: combatModifierByHrid.has(modifierHrid) ? modifierHrid : '',
    grade: Number.isFinite(grade) ? Math.min(Math.max(grade, 1), TALISMAN_MAX_GRADE) : 1,
  };
}

/**
 * 归一化玩家配置里的符石槽。固定返回 3 个槽、每槽 4 条词条；
 * 未知词条、生活词条和缺失的数据都清成空词条，旧存档因此可以直接读取。
 */
export function normalizeTalismans(rawTalismans) {
  const source = Array.isArray(rawTalismans) ? rawTalismans : [];
  return Array.from({ length: TALISMAN_SLOT_COUNT }, (unusedSlot, slotIndex) => normalizeTalisman(source[slotIndex]));
}

function normalizeTalisman(rawTalisman) {
  const rawModifiers = Array.isArray(rawTalisman?.modifiers) ? rawTalisman.modifiers : [];
  const usedModifierHrids = new Set();
  const modifiers = Array.from({ length: TALISMAN_MODIFIER_COUNT }, (unusedModifier, modifierIndex) => {
    const modifier = normalizeModifier(rawModifiers[modifierIndex]);
    // 同一颗符石不会有两条相同词条；空词条的等级没有意义，统一为 1。
    if (!modifier.modifierHrid || usedModifierHrids.has(modifier.modifierHrid)) {
      return { modifierHrid: '', grade: 1 };
    }
    usedModifierHrids.add(modifier.modifierHrid);
    return modifier;
  });
  return { modifiers };
}

/** 腰带开启的符石槽数量；没有腰带时为 0。 */
export function getBeltTalismanSlotCount(beltItemHrid) {
  const belt = (equipmentOptionsBySlot.belt ?? []).find((option) => option.hrid === beltItemHrid);
  return Number(belt?.talismanSlots) || 0;
}

export function areTalismansEqual(left, right) {
  return JSON.stringify(normalizeTalisman(left)) === JSON.stringify(normalizeTalisman(right));
}

/** 词条摘要，例如「回响 G2, 威胁 G1」；空符石显示「-」。 */
export function formatTalismanSummary(talisman, resolveModifierName = getTalismanModifierFallbackName) {
  const parts = normalizeTalisman(talisman)
    .modifiers.filter((modifier) => modifier.modifierHrid)
    .map((modifier) => `${resolveModifierName(modifier.modifierHrid)} G${modifier.grade}`);
  return parts.length > 0 ? parts.join(', ') : '-';
}

export function getTalismanModifierFallbackName(modifierHrid) {
  return combatModifierByHrid.get(modifierHrid)?.name || String(modifierHrid || '');
}

/** 词条对应的战斗属性键（官方翻译里多数词条直接沿用属性名）。 */
export function getTalismanModifierStatKey(modifierHrid) {
  const [modifierKey = ''] = combatModifierByHrid.get(modifierHrid)?.keys ?? [];
  return toCombatStatName(modifierKey);
}

/**
 * 主站的符石列表 → 玩家配置的 3 个槽。
 * 主站条目形如 { id, slotIndex, talismanTypeHrid, modifiers: [{ hrid, grade }] }，slotIndex 从 1 起，0 表示放在背包。
 */
export function mapSlottedTalismans(rawTalismans) {
  const source = Array.isArray(rawTalismans) ? rawTalismans : [];
  return normalizeTalismans(
    Array.from({ length: TALISMAN_SLOT_COUNT }, (unusedSlot, slotIndex) =>
      source.find((talisman) => Number(talisman?.slotIndex) === slotIndex + 1),
    ),
  );
}

/** 配装的 talismanIdMap（{ "1": 符石 id }，0 为空）→ 玩家配置的 3 个槽。 */
export function mapLoadoutTalismans(talismanIdMap, rawTalismans) {
  const source = Array.isArray(rawTalismans) ? rawTalismans : [];
  return normalizeTalismans(
    Array.from({ length: TALISMAN_SLOT_COUNT }, (unusedSlot, slotIndex) => {
      const talismanId = Number(talismanIdMap?.[slotIndex + 1]) || 0;
      return talismanId ? source.find((talisman) => Number(talisman?.id) === talismanId) : null;
    }),
  );
}

/**
 * 加总已启用符石槽的战斗属性。
 * 普通词条相加；特殊词条（✦）不叠加，只取最高等级。两者都会乘上腰带的符石威力。
 */
export function sumTalismanCombatStats(talismans, { slotCount = 0, power = 0 } = {}) {
  const totals = {};
  const highestSpecialValues = new Map();
  const activeModifiers = normalizeTalismans(talismans)
    .slice(0, Math.max(0, slotCount))
    .flatMap((talisman) => talisman.modifiers)
    .filter((modifier) => modifier.modifierHrid);

  for (const { modifierHrid, grade } of activeModifiers) {
    const value = getTalismanModifierValue(modifierHrid, grade);
    if (isSpecialTalismanModifier(modifierHrid)) {
      highestSpecialValues.set(modifierHrid, Math.max(highestSpecialValues.get(modifierHrid) ?? 0, value));
      continue;
    }
    addModifierValue(totals, modifierHrid, value * (1 + power));
  }
  for (const [modifierHrid, value] of highestSpecialValues) {
    addModifierValue(totals, modifierHrid, value * (1 + power));
  }
  return totals;
}

function addModifierValue(totals, modifierHrid, value) {
  for (const modifierKey of combatModifierByHrid.get(modifierHrid)?.keys ?? []) {
    const statName = toCombatStatName(modifierKey);
    totals[statName] = (totals[statName] ?? 0) + value;
  }
}
