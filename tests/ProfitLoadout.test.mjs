// 收益面板「套用各專業配裝」：用該專業的配裝而不是目前裝備計算（node --test 'tests/*.test.mjs'）
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { loadProfitScript } from './ProfitScriptLoader.mjs';

const repositoryRoot = join(dirname(fileURLToPath(import.meta.url)), '..');
const readGameData = name => JSON.parse(readFileSync(join(repositoryRoot, `simulator/src/combatsimulator/data/${name}.json`), 'utf8'));
const itemDetailMap = readGameData('itemDetailMap');
const actionDetailMap = readGameData('actionDetailMap');
const bonusTable = readGameData('enhancementLevelTotalBonusMultiplierTable');
const talismanModifierDetailMap = readGameData('talismanModifierDetailMap');
const profitScript = loadProfitScript(join(repositoryRoot, 'profit.js'));
const { globals, ProfitCaculation, getLoadoutPlan, findLoadoutForActionType, validateProfitSettings, GenerateDom } = profitScript;

const MILKING = '/action_types/milking';
const cow = actionDetailMap['/actions/milking/cow'];
const market = {};
for (const item of Object.values(itemDetailMap)) if (item.isTradable) market[item.name] = { ask: item.sellPrice * 2 + 10, bid: item.sellPrice * 2 };
const marketJson = { market };

const createItem = (location, name, enhancementLevel = 0) => ({ itemLocationHrid: `/item_locations/${location}`, itemHrid: `/items/${name}`, enhancementLevel, count: 1 });
const hash = (location, name, level = 0) => `1::/item_locations/${location}::/items/${name}::${level}`;
const speedBuff = flatBoost => ({ typeHrid: '/buff_types/action_speed', flatBoost, ratioBoost: 0 });
const createLoadout = (overrides = {}) => ({
    id: 1, name: '擠奶裝', actionTypeHrid: MILKING, isDefault: true, useExactEnhancement: false, wearableMap: {}, drinkItemHrids: ['', '', ''], ...overrides
});
// 目前拿乳酪刷（+15%）
const createState = (loadouts, overrides = {}) => ({
    characterItemMap: new Map([createItem('milking_tool', 'cheese_brush'), createItem('inventory', 'celestial_brush', 5)].map((item, index) => [index, item])),
    characterTalismanMap: new Map(),
    characterLoadoutDict: Object.fromEntries(loadouts.map(loadout => [loadout.id, loadout])),
    equipmentActionTypeBuffsDict: { [MILKING]: [speedBuff(0.15)] },
    equipmentTaskActionBuffs: [],
    ...overrides
});
const close = (actual, expected) => assert.ok(Math.abs(actual - expected) < 1e-6, `預期 ${expected}，實際 ${actual}`);

beforeEach(() => {
    globals.initClientData_actionDetailMap = actionDetailMap;
    globals.initClientData_itemDetailMap = itemDetailMap;
    globals.initClientData_openableLootDropMap = readGameData('openableLootDropMap');
    globals.initClientData_enhancementLevelTotalBonusMultiplierTable = bonusTable;
    globals.initClientData_talismanModifierDetailMap = talismanModifierDetailMap;
    globals.initCharacterData_characterSkills = [{ skillHrid: '/skills/milking', level: 1 }];
    globals.initCharacterData_actionTypeDrinkSlotsMap = {};
    globals.initCharacterData_onTaskActionHridSet = {};
    globals.profitSettings = validateProfitSettings({});
});

test('選配裝：該專業預設 → 全部技能預設 → 唯一的一套；有多套又沒預設就不套用', () => {
    const own = createLoadout({ id: 1 });
    const all = createLoadout({ id: 2, actionTypeHrid: '' });
    const notDefault = createLoadout({ id: 3, isDefault: false });
    const pick = (...loadouts) => findLoadoutForActionType({ ...loadouts }, MILKING)?.id;
    assert.equal(pick(all, own), 1);
    assert.equal(pick(notDefault, all), 2);
    assert.equal(pick(notDefault), 3);
    assert.equal(pick(notDefault, { ...notDefault, id: 4 }), undefined);
    assert.equal(pick(createLoadout({ actionTypeHrid: '/action_types/cooking' })), undefined);
});

test('配裝的工具取代目前工具，並拿持有的最高強化等級', () => {
    const plan = getLoadoutPlan(MILKING, createState([createLoadout({ wearableMap: { '/item_locations/milking_tool': hash('milking_tool', 'celestial_brush') } })]));
    close(plan.equipmentBuff.action_speed, 100 * (1.05 + bonusTable[5] * 0.021));
    const result = ProfitCaculation(cow, marketJson, [], plan);
    assert.ok(result.profitPerHour > ProfitCaculation(cow, marketJson).profitPerHour);
});

test('配裝跟目前裝備一樣時，加成完全等於遊戲給的數字', () => {
    const plan = getLoadoutPlan(MILKING, createState([createLoadout({ wearableMap: { '/item_locations/milking_tool': hash('milking_tool', 'cheese_brush') } })]));
    close(plan.equipmentBuff.action_speed, 15);
});

test('飲料：只喝配裝的前幾格，效果受袋子的飲料濃度放大', () => {
    const drinkItemHrids = ['/items/efficiency_tea', '/items/gathering_tea', ''];
    const withoutPouch = getLoadoutPlan(MILKING, createState([createLoadout({ drinkItemHrids })]));
    assert.equal(withoutPouch.drinksList.length, 1);
    close(withoutPouch.teaBuffs.efficiency, 10);
    close(withoutPouch.teaBuffs.gathering, 0);
    const withPouch = getLoadoutPlan(MILKING, createState([createLoadout({ drinkItemHrids, wearableMap: { '/item_locations/pouch': hash('pouch', 'guzzling_pouch') } })]));
    assert.equal(withPouch.drinksList.length, 2);
    close(withPouch.teaBuffs.efficiency, 11);
});

test('任務徽章與符石', () => {
    const talisman = { id: 7, slotIndex: 0, modifiers: [{ modifierHrid: '/talisman_modifiers/milking_speed', grade: 6 }, { modifierHrid: '/talisman_modifiers/brewing_speed', grade: 6 }] };
    const state = createState([createLoadout({
        wearableMap: { '/item_locations/trinket': hash('trinket', 'expert_task_badge'), '/item_locations/belt': hash('belt', 'talisman_belt') },
        talismanIdMap: { 1: 7, 2: 0 }
    })], { characterTalismanMap: new Map([[7, talisman]]) });
    const plan = getLoadoutPlan(MILKING, state);
    close(plan.taskActionBuffs.reduce((total, buff) => total + buff.flatBoost, 0), 0.15);
    close(plan.equipmentBuff.action_speed, 15 + 8 * 1.1);
});

test('遊戲裡每一種生活裝備屬性都有對應的加成，或已知跟收益無關', () => {
    const ignored = /ChallengeSuccess$|^skillingChallengeDoubleProgress$|^enhancing|^drinkConcentration$|^taskSpeed$|^conservation$/;
    const keys = new Set(Object.values(itemDetailMap).flatMap(item => Object.keys(item.equipmentDetail?.noncombatStats || {})));
    for (const detail of Object.values(talismanModifierDetailMap)) {
        if (detail.targetHrid.endsWith('/noncombat_stat')) for (const key of detail.keys) keys.add(key.charAt(0).toLowerCase() + key.slice(1));
    }
    const suffixes = Object.keys(profitScript.gearStatSuffixToBuffType);
    const unknown = [...keys].filter(key => !ignored.test(key) && !(key in profitScript.gearStatToBuffType) && !suffixes.some(suffix => key.endsWith(suffix)));
    assert.deepEqual(unknown, []);
});

test('面板標題顯示套用的配裝名稱（跳脫 HTML），關閉開關就不顯示', () => {
    globals.profitSettings = validateProfitSettings({ actionCategories: ['milking'] });
    profitScript.setSharedGame({ state: createState([createLoadout({ name: '<b>奶</b>' })]) });
    try {
        assert.match(GenerateDom(marketJson), /&lt;b&gt;奶&lt;\/b&gt;/);
        globals.profitSettings = { ...globals.profitSettings, isLoadoutApplied: false };
        assert.doesNotMatch(GenerateDom(marketJson), /&lt;b&gt;奶/);
    } finally {
        profitScript.setSharedGame(null);
    }
});
