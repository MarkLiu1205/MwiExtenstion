// mwiTools 排隊列表的預估時間：用該動作自己的配裝、任務徽章計算（node --test 'tests/*.test.mjs'）
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { loadFunctionsFromScript } from './UserScriptFunctionExtractor.mjs';

const repositoryRoot = join(dirname(fileURLToPath(import.meta.url)), '..');
const readGameData = name => JSON.parse(readFileSync(join(repositoryRoot, `simulator/src/combatsimulator/data/${name}.json`), 'utf8'));
const clientData = Object.fromEntries(
    ['itemDetailMap', 'actionDetailMap', 'enhancementLevelTotalBonusMultiplierTable', 'talismanModifierDetailMap'].map(name => [name, readGameData(name)])
);
const { getCurrentQueueGear, applyLoadoutToQueueGear, calculateQueuedActionSeconds } = loadFunctionsFromScript(
    join(repositoryRoot, 'mwiTools.js'),
    ['parseItemHash', 'getCurrentQueueGear', 'applyLoadoutToQueueGear', 'sumQueueGearStats', 'calculateQueuedActionSeconds']
);

const cowHrid = '/actions/milking/cow';
const cow = clientData.actionDetailMap[cowHrid];
const baseSeconds = cow.baseTimeCost / 1e9;
const milking = '/action_types/milking';
const hash = (location, itemHrid, level) => `1::/item_locations/${location}::/items/${itemHrid}::${level}`;
const createItem = (location, itemHrid, enhancementLevel = 0) => ({
    itemLocationHrid: `/item_locations/${location}`, itemHrid: `/items/${itemHrid}`, enhancementLevel, count: 1
});

// 目前拿乳酪刷（+15% 速度）、技能等級剛好等於需求，所以沒有等級效率
function createState(overrides = {}) {
    const items = [createItem('milking_tool', 'cheese_brush'), createItem('inventory', 'celestial_brush', 5), createItem('inventory', 'expert_task_badge')];
    return {
        characterItemMap: new Map(items.map((item, index) => [index, item])),
        characterSkillMap: new Map([['/skills/milking', { level: cow.levelRequirement.level }]]),
        characterQuestMap: new Map(),
        equipmentActionTypeBuffsDict: { [milking]: [{ typeHrid: '/buff_types/action_speed', flatBoost: 0.15, ratioBoost: 0 }] },
        equipmentTaskActionBuffs: [],
        ...overrides
    };
}
const createLoadout = (wearableMap, overrides = {}) => ({ actionTypeHrid: milking, wearableMap, drinkItemHrids: [], useExactEnhancement: false, ...overrides });
function calculate(state, loadout, count = 100) {
    const currentGear = getCurrentQueueGear(state);
    const gear = applyLoadoutToQueueGear(currentGear, loadout, state);
    return calculateQueuedActionSeconds({ actionHrid: cowHrid }, count, gear, currentGear, state, clientData);
}
const assertClose = (actual, expected) => assert.ok(Math.abs(actual - expected) < 1e-6, `${actual} ≠ ${expected}`);
const perAction = (speed, taskSpeed = 0) => Math.max(3, baseSeconds / (1 + speed) / (1 + taskSpeed));

test('沒有指定配裝：用目前的裝備', () => {
    assertClose(calculate(createState(), undefined), 100 * perAction(0.15));
});

test('有指定配裝：用配裝的工具，且拿持有的最高強化等級', () => {
    const level5Bonus = clientData.enhancementLevelTotalBonusMultiplierTable[5] * 0.021;
    const loadout = createLoadout({ '/item_locations/milking_tool': hash('milking_tool', 'celestial_brush', 0) });
    assertClose(calculate(createState(), loadout), 100 * perAction(1.05 + level5Bonus));
    assertClose(calculate(createState(), { ...loadout, useExactEnhancement: true }), 100 * perAction(1.05));
});

test('配裝有任務徽章：只加速任務剩餘的次數', () => {
    const quest = {
        category: '/quest_category/random_task', status: '/quest_status/in_progress', actionHrid: cowHrid, goalCount: 50, currentCount: 10
    };
    const state = createState({ characterQuestMap: new Map([[1, quest]]) });
    const loadout = createLoadout({ '/item_locations/trinket': hash('trinket', 'expert_task_badge', 0) });
    assertClose(calculate(state, loadout), 40 * perAction(0.15, 0.15) + 60 * perAction(0.15));
    // 不是任務的動作，徽章沒有作用
    assertClose(calculate(createState(), loadout), 100 * perAction(0.15));
});

test('目前戴著徽章、排隊的配裝沒有：不能算到徽章的加速', () => {
    const quest = {
        category: '/quest_category/random_task', status: '/quest_status/in_progress', actionHrid: cowHrid, goalCount: 100, currentCount: 0
    };
    const state = createState({
        characterQuestMap: new Map([[1, quest]]),
        characterItemMap: new Map([[1, createItem('milking_tool', 'cheese_brush')], [2, createItem('trinket', 'expert_task_badge')]]),
        equipmentTaskActionBuffs: [{ typeHrid: '/buff_types/task_action_speed', flatBoost: 0.15, ratioBoost: 0 }]
    });
    assertClose(calculate(state, undefined), 100 * perAction(0.15, 0.15));
    assertClose(calculate(state, createLoadout({ '/item_locations/trinket': '' })), 100 * perAction(0.15));
});

test('配裝的飲料、社群加成也算進效率', () => {
    const state = createState({ communityActionTypeBuffsDict: { [milking]: [{ typeHrid: '/buff_types/efficiency', flatBoost: 0.2, ratioBoost: 0 }] } });
    const loadout = createLoadout({}, { drinkItemHrids: ['/items/efficiency_tea', '', ''] });
    assertClose(calculate(state, loadout), 100 * perAction(0.15) / 1.3);
});
