import { describe, expect, it } from 'vitest';
import {
  areTalismansEqual,
  combatTalismanModifiers,
  createEmptyTalismans,
  formatTalismanSummary,
  getBeltTalismanSlotCount,
  getTalismanModifierStatKey,
  getTalismanModifierValue,
  isSpecialTalismanModifier,
  mapLoadoutTalismans,
  mapSlottedTalismans,
  normalizeTalismans,
  sumTalismanCombatStats,
  TALISMAN_MODIFIER_COUNT,
  TALISMAN_SLOT_COUNT,
} from '../talismans.js';

const ECHO = '/talisman_modifiers/echo';
const THREAT = '/talisman_modifiers/threat';
const EMPTY_MODIFIER = { modifierHrid: '', grade: 1 };

function talisman(...modifiers) {
  return { modifiers: modifiers.map(([modifierHrid, grade]) => ({ modifierHrid, grade })) };
}

describe('符石资料', () => {
  it('战斗词条都有 6 个等级的数值与对应的战斗属性', () => {
    expect(combatTalismanModifiers).toHaveLength(48);
    for (const modifier of combatTalismanModifiers) {
      expect(modifier.gradeValues).toHaveLength(6);
      expect(getTalismanModifierStatKey(modifier.hrid)).toBeTruthy();
    }
    expect(combatTalismanModifiers.filter(({ hrid }) => isSpecialTalismanModifier(hrid))).toHaveLength(6);
  });

  it('腰带决定可用的槽数，没有腰带时为 0', () => {
    expect(getBeltTalismanSlotCount('')).toBe(0);
    expect(getBeltTalismanSlotCount('/items/talisman_belt')).toBeGreaterThan(0);
    expect(getBeltTalismanSlotCount('/items/orions_belt_refined')).toBe(TALISMAN_SLOT_COUNT);
  });
});

describe('normalizeTalismans', () => {
  it('旧存档没有符石时补成 3 个空槽', () => {
    expect(normalizeTalismans(undefined)).toEqual(createEmptyTalismans());
    expect(normalizeTalismans(undefined)).toHaveLength(TALISMAN_SLOT_COUNT);
  });

  it('清掉未知、生活与重复词条，等级收进 1–6', () => {
    const [first] = normalizeTalismans([
      talisman([ECHO, 9], [ECHO, 2], ['/talisman_modifiers/does_not_exist', 3], [THREAT, 0]),
    ]);
    expect(first.modifiers).toEqual([
      { modifierHrid: ECHO, grade: 6 },
      EMPTY_MODIFIER,
      EMPTY_MODIFIER,
      { modifierHrid: THREAT, grade: 1 },
    ]);
  });
});

describe('主站资料转换', () => {
  const characterTalismans = [
    { id: 11, slotIndex: 0, modifiers: [{ hrid: THREAT, grade: 5 }] },
    { id: 12, slotIndex: 2, modifiers: [{ hrid: ECHO, grade: 3 }] },
  ];

  it('已装备的符石按槽位放好，背包里的不算', () => {
    const talismans = mapSlottedTalismans(characterTalismans);
    expect(formatTalismanSummary(talismans[0])).toBe('-');
    expect(talismans[1].modifiers[0]).toEqual({ modifierHrid: ECHO, grade: 3 });
    expect(talismans[1].modifiers).toHaveLength(TALISMAN_MODIFIER_COUNT);
  });

  it('配装用 id 找符石，0 与已删除的 id 都是空槽', () => {
    const talismans = mapLoadoutTalismans({ 1: 11, 2: 0, 3: 99 }, characterTalismans);
    expect(talismans[0].modifiers[0]).toEqual({ modifierHrid: THREAT, grade: 5 });
    expect(formatTalismanSummary(talismans[1])).toBe('-');
    expect(formatTalismanSummary(talismans[2])).toBe('-');
  });
});

describe('sumTalismanCombatStats', () => {
  it('普通词条相加、特殊词条只取最高，两者都乘符石威力', () => {
    const talismans = [talisman([ECHO, 2], [THREAT, 1]), talisman([ECHO, 4], [THREAT, 3])];
    const totals = sumTalismanCombatStats(talismans, { slotCount: 3, power: 0.1 });
    expect(totals.echo).toBeCloseTo(getTalismanModifierValue(ECHO, 4) * 1.1, 12);
    expect(totals.threat).toBeCloseTo(
      (getTalismanModifierValue(THREAT, 1) + getTalismanModifierValue(THREAT, 3)) * 1.1,
      12,
    );
  });

  it('超出腰带槽数的符石不生效', () => {
    const talismans = [talisman([THREAT, 1]), talisman([ECHO, 4])];
    expect(sumTalismanCombatStats(talismans, { slotCount: 1 }).echo).toBeUndefined();
    expect(sumTalismanCombatStats(talismans, { slotCount: 0 })).toEqual({});
  });
});

describe('比较与摘要', () => {
  it('内容相同即相等，null 等同空符石', () => {
    expect(areTalismansEqual(talisman([ECHO, 2]), talisman([ECHO, 2]))).toBe(true);
    expect(areTalismansEqual(talisman([ECHO, 2]), talisman([ECHO, 3]))).toBe(false);
    expect(areTalismansEqual(null, createEmptyTalismans()[0])).toBe(true);
  });

  it('摘要使用传入的词条名称', () => {
    expect(formatTalismanSummary(talisman([ECHO, 2], [THREAT, 1]), (hrid) => hrid.split('/').pop())).toBe(
      'echo G2, threat G1',
    );
  });
});
