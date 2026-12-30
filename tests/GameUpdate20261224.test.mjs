// 2026/12/24 大型更新（符石、巨龍星球、星座神殿）的規則變動（node --test 'tests/*.test.mjs'）
// 預期值來自遊戲程式的公式與更新公告
import { test, describe, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { loadProfitScript } from './ProfitScriptLoader.mjs';
import { loadMwiToolsScript } from './MwiToolsScriptLoader.mjs';
import { extractFunctionSource, loadFunctionsFromScript } from './UserScriptFunctionExtractor.mjs';

const repositoryRoot = join(dirname(fileURLToPath(import.meta.url)), '..');
const readGameData = fileName => JSON.parse(readFileSync(join(repositoryRoot, 'simulator/src/combatsimulator/data', fileName), 'utf8'));
const itemDetailMap = readGameData('itemDetailMap.json');
const actionDetailMap = readGameData('actionDetailMap.json');

const MILKING = '/action_types/milking';
const CHEESESMITHING = '/action_types/cheesesmithing';
const COOKING = '/action_types/cooking';
const close = (actual, expected, message = '') => assert.ok(Math.abs(actual - expected) < 1e-6, `${message} 預期 ${expected}，實際 ${actual}`);
const buff = (typeHrid, flatBoost, ratioBoost = 0) => ({ typeHrid: `/buff_types/${typeHrid}`, flatBoost, ratioBoost });

describe('收益面板', () => {
    const { globals, ProfitCaculation, handleMessage, validateProfitSettings, renderBuffSourceRows, calculateWisdomScrollExp } = loadProfitScript(join(repositoryRoot, 'profit.js'));
    const cowMilking = actionDetailMap['/actions/milking/cow'];
    const cheeseMaking = actionDetailMap['/actions/cheesesmithing/cheese'];
    const donutCooking = actionDetailMap['/actions/cooking/donut'];
    const market = {};
    for (const item of Object.values(itemDetailMap)) if (item.isTradable) market[item.name] = { ask: 10, bid: 10 };
    const marketJson = { market };

    function login(buffMaps) {
        handleMessage(JSON.stringify({
            type: 'init_character_data',
            characterSkills: ['milking', 'cheesesmithing', 'cooking'].map(skillName => ({ skillHrid: `/skills/${skillName}`, level: 1 })),
            actionTypeDrinkSlotsMap: { [MILKING]: [], [CHEESESMITHING]: [], [COOKING]: [] },
            characterHouseRoomMap: {},
            characterItems: [],
            communityActionTypeBuffsMap: {},
            consumableActionTypeBuffsMap: {},
            houseActionTypeBuffsMap: {},
            equipmentActionTypeBuffsMap: {},
            achievementActionTypeBuffsMap: {},
            personalActionTypeBuffsMap: {},
            mooPassActionTypeBuffsMap: {},
            noncombatStats: {},
            combatUnit: { combatDetails: { combatStats: { drinkSlots: 2 } } },
            characterQuests: [],
            equipmentTaskActionBuffs: [],
            ...buffMaps,
        }));
    }
    const equip = (actionType, ...buffs) => login({ equipmentActionTypeBuffsMap: { [actionType]: buffs } });
    const countOf = (result, name) => result.outputItems.find(item => item.name === name)?.count ?? 0;

    beforeEach(() => {
        globals.initClientData_actionDetailMap = actionDetailMap;
        globals.initClientData_itemDetailMap = itemDetailMap;
        globals.initClientData_openableLootDropMap = readGameData('openableLootDropMap.json');
        globals.initClientData_personalBuffTypeDetailMap = {};
        globals.profitSettings = validateProfitSettings({});
        globals.isZHInGameSetting = false;
        login({});
    });

    test('行動經驗跟經驗相乘，不是相加', () => {
        const baseline = ProfitCaculation(donutCooking, marketJson);
        equip(COOKING, buff('wisdom', 0.5), buff('action_experience', 0, 0.2));
        const result = ProfitCaculation(donutCooking, marketJson);
        close(result.expPerAction, Math.round(donutCooking.experienceGain.value * 1.5 * 1.2 * 10) / 10);
        close(result.expPerHour / result.expPerAction, baseline.actionPerHour);
        assert.match(renderBuffSourceRows(result), /\+50% ×\+20%/);
    });

    test('開經驗卷軸後的經驗也乘上行動經驗', () => {
        const wisdomScroll = { buff: buff('wisdom', 0.2), usableInActionTypeMap: { [MILKING]: true } };
        const action = { type: MILKING, experienceGain: { value: 100 } };
        close(calculateWisdomScrollExp(action, [buff('wisdom', 0.3), buff('action_experience', 0, 0.1)], [], wisdomScroll), 165);
    });

    test('加工：整次掉落 2 換 1，單數也會轉化（1～3 個、機率 20%）', () => {
        equip(MILKING, buff('processing', 0.2));
        const drop = cowMilking.dropTable[0];
        const averageCount = (drop.minCount + drop.maxCount) / 2;
        const result = ProfitCaculation(cowMilking, marketJson);
        close(countOf(result, 'Cheese'), 0.2 * averageCount / 2, '乳酪');
        close(countOf(result, 'Milk'), 0.8 * averageCount, '剩下的牛奶');
    });

    test('符石特殊詞條的期望值：資源 3 倍、經驗 2 倍、送商店價金幣、飲料效果 2 倍', () => {
        const milkBaseline = countOf(ProfitCaculation(cowMilking, marketJson), 'Milk');
        equip(MILKING, buff('abundance', 0.04), buff('epiphany', 0.04));
        const milking = ProfitCaculation(cowMilking, marketJson);
        close(countOf(milking, 'Milk') / milkBaseline, 1.08, '豐饒');
        close(milking.expPerHour / (milking.expPerAction * milking.actionPerHour), 1.04, '頓悟');

        equip(CHEESESMITHING, buff('prosperity', 0.1));
        close(countOf(ProfitCaculation(cheeseMaking, marketJson), 'Coin'), itemDetailMap['/items/cheese'].sellPrice * 0.1, '繁榮');

        login({ consumableActionTypeBuffsMap: { [COOKING]: [buff('gourmet', 0.12)] }, equipmentActionTypeBuffsMap: { [COOKING]: [buff('invigoration', 0.5)] } });
        close(ProfitCaculation(donutCooking, marketJson).outputItems[0].count, 1 + 0.12 * 1.5, '活力');
    });

    test('中文介面：字典沒有的新物品顯示英文名，不是 undefined', () => {
        const futureItemHrid = '/items/future_milk';
        globals.initClientData_itemDetailMap = { ...itemDetailMap, [futureItemHrid]: { ...itemDetailMap['/items/milk'], hrid: futureItemHrid, name: 'Future Milk' } };
        globals.isZHInGameSetting = true;
        const futureAction = { ...cowMilking, dropTable: [{ ...cowMilking.dropTable[0], itemHrid: futureItemHrid }] };
        assert.equal(ProfitCaculation(futureAction, marketJson).outputItems[0].name, 'Future Milk');
    });
});

describe('MWITools', () => {
    const exportNames = ['getItemEffiBuffByActionHrid', 'getToolsSpeedBuffByActionHrid', 'ZHToItemHridMap', 'ZHToActionHridMap', 'ZHToOthersMap', 'DUNGEON_TOKEN_HRIDS'];
    const { log, error } = console;
    console.log = console.error = () => {};
    const tools = loadMwiToolsScript(exportNames);
    tools.feedMessage({ type: 'init_client_data', itemDetailMap, actionDetailMap, levelExperienceTable: [], actionCategoryDetailMap: {}, abilityDetailMap: {}, openableLootDropMap: {} });
    console.log = log;
    console.error = error;

    test('裝備效率與速度讀遊戲算好的合計（含符石），換裝後跟著更新', () => {
        tools.feedMessage({ type: 'character_stats_updated', noncombatStats: { skillingEfficiency: 0.12, milkingEfficiency: 0.08, skillingSpeed: 0.24, milkingSpeed: 2.1 } });
        assert.equal(tools.getItemEffiBuffByActionHrid('/actions/milking/cow'), '20.0');
        assert.equal(tools.getToolsSpeedBuffByActionHrid('/actions/milking/cow'), '234.0');
        assert.equal(tools.getItemEffiBuffByActionHrid('/actions/cooking/donut'), '12.0');
        tools.feedMessage({ type: 'character_stats_updated', noncombatStats: { milkingEfficiency: 0.05 } });
        assert.equal(tools.getItemEffiBuffByActionHrid('/actions/milking/cow'), '5.0');
    });

    test('新物品 / 動作 / 怪物 / 技能的繁體與簡體名稱都查得到', () => {
        for (const name of ['龍皮', '龙皮']) assert.equal(tools.ZHToItemHridMap[name], '/items/dragon_hide', name);
        for (const name of ['永恆神聖奶牛', '永恒神圣奶牛']) assert.equal(tools.ZHToActionHridMap[name], '/actions/milking/eternal_holy_cow', name);
        assert.equal(tools.ZHToOthersMap['遠古巨龍'], '/monsters/elder_dragon');
        assert.equal(tools.ZHToOthersMap['龍息'], '/abilities/dragonbreath');
    });

    test('星座代幣算進地下城代幣', () => {
        assert.ok(tools.DUNGEON_TOKEN_HRIDS.includes('/items/constellation_token'));
    });

    test('100 級擠奶有兩種掉落：動作面板顯示綜合利潤，不會因為不是採摘而出錯', async () => {
        const cow = actionDetailMap['/actions/milking/cow'];
        const eternalCow = {
            ...cow,
            hrid: '/actions/milking/eternal_holy_cow',
            name: 'Eternal Holy Cow',
            dropTable: [
                { itemHrid: '/items/holy_milk', dropRate: 1, minCount: 1, maxCount: 1 },
                { itemHrid: '/items/eternal_milk', dropRate: 0.1, minCount: 1, maxCount: 1 },
            ],
        };
        const marketData = { '/items/holy_milk': { 0: { a: 100, b: 100 } }, '/items/eternal_milk': { 0: { a: 1000, b: 1000 } } };
        const { handleActionPanel, feedMessage } = loadMwiToolsScript(['handleActionPanel'], {
            localStorageValues: { i18nextLng: 'en', MWITools_marketAPI_ApiVersion: '3', MWITools_marketAPI_timestamp: String(Date.now()), MWITools_marketAPI_json: JSON.stringify({ marketData }) },
        });
        console.log = console.error = () => {};
        feedMessage({ type: 'init_client_data', itemDetailMap, actionDetailMap: { ...actionDetailMap, [eternalCow.hrid]: eternalCow }, levelExperienceTable: readGameData('levelExperienceTable.json'), actionCategoryDetailMap: {}, abilityDetailMap: {}, openableLootDropMap: {} });
        feedMessage({ type: 'init_character_data', character: { id: 1, name: 'Me' }, characterSkills: [{ skillHrid: '/skills/milking', level: 1, experience: 10 }], characterItems: [], characterHouseRoomMap: {}, actionTypeDrinkSlotsMap: { [MILKING]: [] }, characterAbilities: [], myMarketListings: [], combatUnit: { combatAbilities: [] }, characterActions: [], noncombatStats: {} });
        console.log = log;
        console.error = error;

        const insertedHtml = [];
        const createElement = (textContent = '', childCount = 0) => {
            const element = {
                textContent, value: '1', childNodes: [{ textContent }], children: Array.from({ length: childCount }), style: {}, dataset: {},
                insertAdjacentHTML: (position, html) => insertedHtml.push(html), addEventListener() {}, append() {}, getAttribute: () => null, querySelector: () => createElement(),
            };
            element.parentNode = element;
            return element;
        };
        const textBySelector = { SkillActionDetail_name__: 'Eternal Holy Cow', SkillActionDetail_expGain__: '100' };
        const panel = createElement();
        panel.querySelector = selector => createElement(Object.entries(textBySelector).find(([name]) => selector.includes(name))?.[1] ?? '', selector.includes('dropTable') ? 2 : 0);
        panel.querySelectorAll = () => [createElement('36s'), createElement('')];
        await handleActionPanel(panel);
        // 每次動作平均賣價 100 + 1000 × 10% = 200，扣 4% 稅，每小時 3600 / 6 = 600 次
        assert.match(insertedHtml.at(-1), /Overall profit: 115\.2k\/hour/);
    });
});

describe('迷宮', () => {
    const mazeSource = readFileSync(join(repositoryRoot, 'maze.js'), 'utf8');
    const constantsSource = [...mazeSource.matchAll(/^ {4}const (?:SKILLING_ROOM_\w+|TALISMAN_\w+|LABYRINTH_\w+_ROOM_TYPE) = [^;]+;/gm)].map(match => match[0]).join('\n');
    const getRoomType = name => mazeSource.match(new RegExp(`LABYRINTH_${name}_ROOM_TYPE = "([^"]+)"`))[1];
    const combatRoomType = getRoomType('COMBAT');
    const skillingRoomType = getRoomType('SKILLING');
    const maze = loadFunctionsFromScript(
        join(repositoryRoot, 'maze.js'),
        [
            'finiteNumber', 'clamp01', 'computeSkillingSuccessChance', 'createEmptySkillingMetrics', 'cloneSkillingMetrics', 'addSkillingMetrics', 'getBuffAmount',
            'isGatheringSkillId', 'isGourmetSkillId', 'isDoubleProgressBuffApplicable', 'getSkillingBuffMetrics', 'getItemDetailByHrid', 'parseWearableReference',
            'resolveWearableEnhancement', 'getEnhancementBonusMultiplier', 'getCurrentEquippedItemForLocation', 'getToolSlotForActionType', 'shouldUseWearableSlotForSkillingAction',
            'addNoncombatStatsForWearableEntry', 'buildLoadoutNoncombatStatTotals', 'addFlatBuff', 'addRatioBuff', 'buildSkillingEquipmentBuffsFromTotals', 'getChallengeMetrics',
            'addNoncombatStatsForLoadoutTalismans', 'getSkillingRoomLoadoutMetrics', 'formatExpectedRewardCount', 'getCurrentLabyrinthFloor', 'createRoomRewardPreview',
        ],
        `${constantsSource}
        const GATHERING_SKILL_IDS = new Set(["milking", "foraging", "woodcutting"]);
        const GOURMET_SKILL_IDS = new Set(["cooking", "brewing"]);
        const t = key => key;
        const getLabyrinthRoomLoadout = (state, room) => ({ loadout: room.loadout });`
    );

    test('生活房間成功率：70% 起算、挑戰成功率加進加成、最低 5%', () => {
        close(maze.computeSkillingSuccessChance(0, 0), 0.7);
        close(maze.computeSkillingSuccessChance(0.05, 0.28), 0.7 * 1.33);
        assert.equal(maze.computeSkillingSuccessChance(-1.5, 0), 0.05);
        assert.equal(maze.computeSkillingSuccessChance(1, 1), 1);
    });

    test('樓層出口獎勵：第 10 層 125 代幣、第 15 層 350；精煉寶箱 1 + (樓層 − 6) / 5', () => {
        const descendRoomType = getRoomType('DESCEND');
        const rewardsAt = currentFloor => Object.fromEntries(maze.createRoomRewardPreview({ characterLabyrinth: { currentFloor } }, { roomType: descendRoomType }).rows.map(row => [row.label, row.value]));
        assert.equal(rewardsAt(5).tokenExpected, '25');
        assert.equal(rewardsAt(10).tokenExpected, '125');
        assert.equal(rewardsAt(15).tokenExpected, '350');
        assert.equal(rewardsAt(5).refiningChestExpected, '0');
        assert.equal(rewardsAt(11).refiningChestExpected, '2');
        assert.equal(rewardsAt(7).purityRuneExpected, '0');
        assert.equal(rewardsAt(10).purityRuneExpected, '0.06');
    });

    const equipment = (noncombatStats, noncombatEnhancementBonuses = {}, combatStats = {}, combatEnhancementBonuses = {}) =>
        ({ equipmentDetail: { noncombatStats, noncombatEnhancementBonuses, combatStats, combatEnhancementBonuses } });
    const clientData = {
        enhancementLevelTotalBonusMultiplierTable: { 0: 0, 10: 14.5 },
        itemDetailMap: {
            '/items/brush': equipment({ milkingSpeed: 1, milkingExperience: 0.04, milkingChallengeSuccess: 0.1 }, { milkingChallengeSuccess: 0.002 }),
            '/items/hat': equipment({ skillingExperience: 0.06, skillingChallengeDoubleProgress: 0.02 }),
            '/items/belt': equipment({}, {}, { talismanSlots: 1, talismanPower: 0.1 }, { talismanPower: 0.002 }),
        },
        talismanModifierDetailMap: {
            '/m/challenge': { targetHrid: '/talisman_modifier_targets/noncombat_stat', groupHrid: '/talisman_modifier_groups/other', keys: ['SkillingChallengeSuccess'], gradeValues: [0.01, 0.015, 0.02] },
            '/m/armor': { targetHrid: '/talisman_modifier_targets/combat_stat', groupHrid: '/talisman_modifier_groups/other', keys: ['Armor'], gradeValues: [1, 2, 3] },
        },
    };
    const wear = (itemHrid, level = 0) => `1::/item_locations/inventory::${itemHrid}::${level}`;
    const state = {
        characterTalismanMap: new Map([
            [7, { modifiers: [{ hrid: '/m/challenge', grade: 3 }, { hrid: '/m/armor', grade: 1 }] }],
            [8, { modifiers: [{ hrid: '/m/challenge', grade: 3 }] }],
        ]),
        noncombatStats: { milkingChallengeSuccess: 0.28, skillingChallengeSuccess: 0.04, cookingChallengeSuccess: 0.5, skillingChallengeDoubleProgress: 0.02 },
    };

    test('房間配裝：工具與符石的挑戰成功率（腰帶 +10、只有第 1 格有效）、雙倍進度、行動經驗', () => {
        const loadout = {
            actionTypeHrid: MILKING,
            useExactEnhancement: true,
            wearableMap: { '/item_locations/milking_tool': wear('/items/brush', 10), '/item_locations/head': wear('/items/hat'), '/item_locations/belt': wear('/items/belt', 10) },
            talismanIdMap: { 1: 7, 2: 8 },
        };
        const { metrics } = maze.getSkillingRoomLoadoutMetrics(state, clientData, { loadout }, 'milking', MILKING, new Map(), {});
        close(metrics.successBonus, 0.1 + 0.002 * 14.5 + 0.02 * (1 + 0.1 + 0.002 * 14.5), '成功率加成');
        close(metrics.crateDoubleProgressBonus, 0.02, '雙倍進度');
        close(metrics.genericExperienceBonus, 0.06, '經驗');
        close(metrics.skillExperienceBonus, 0.04, '行動經驗');
    });

    test('遠端模擬器不認識新裝備：警告只跳一次，其他房間照常算完', async () => {
        const alerts = [];
        const badges = [];
        const statuses = [];
        const functionSources = ['computeCombatRoomClearChance', 'updateRoomBadges'].map(name => `async ${extractFunctionSource(mazeSource, name)}`);
        const stubNames = [
            'ensureStyle', 'hidePreviewTooltip', 'ensureControlPanel', 'removeBadge', 'clearCellSkillingPreview', 'clearCellCombatPreview', 'clearRoomEstimate', 'updateRoomEstimate',
            'setCellSkillingPreview', 'buildCombatPreview', 'markLabyrinthTransition', 'resetCombatSimulatorWorker', 'getInitClientData', 'buildMaxEnhancementByItem', 'getLabyrinthUpgradeLevels',
            'buildCalculableRoomEntry', 'resolveLabyrinthUpgradeLevels', 'nextFrame', 'getTotalProgressUnits', 'getTotalProgressUnitsForIndexes', 'saveCombatSimTrialsSetting', 'getSelectedCombatSimTrials',
        ];
        const { updateRoomBadges } = new Function('window', 'console', 'upsertBadge', 'setControlStatus', 'roomRows', `
            ${constantsSource}
            ${stubNames.map(name => `const ${name} = () => undefined;`).join('\n')}
            const t = (key, values) => key + (values?.message ?? '');
            const getGameState = () => ({ characterLabyrinth: { roomData: roomRows } });
            const getLabyrinthDisplaySignature = () => 'same';
            const findRoomGridCells = count => Array.from({ length: count }, (_, index) => ({ index }));
            const getTargetRoomIndexes = rooms => rooms.map((_, index) => index);
            const createProgressTracker = () => ({ add() {}, finish(message) { setControlStatus({ message }); } });
            const buildLabyrinthCalcDoneMessage = () => 'calcDone';
            const isCalculableRoom = () => true;
            const positiveNumber = value => value;
            const normalizeCombatSimTrials = () => 1;
            const getCombatRoomSignature = () => 'signature';
            const computeRoomClearChance = () => ({ clearChance: 0.9 });
            const computeCombatRoomClearChanceFullFlow = async () => { throw new Error('No equipment found'); };
            const combatEstimateCache = new Map();
            const alertedCombatErrorMessages = new Set();
            let combatWorkerScriptPromise, lastLabyrinthCalcDoneMessage, lastLabyrinthDisplaySignature, lastRunProcessedRoomEntries;
            ${functionSources.join('\n')}
            return { updateRoomBadges };`)(
            { alert: message => alerts.push(message) },
            { error() {} },
            cell => badges.push(cell.index),
            status => statuses.push(status.message),
            [[{ roomType: combatRoomType, monsterHrid: '/monsters/siren', recommendedLevel: 1 }, { roomType: combatRoomType, monsterHrid: '/monsters/dryad', recommendedLevel: 1 }, { roomType: skillingRoomType, skillHrid: '/skills/milking' }]]
        );
        assert.equal(await updateRoomBadges(), true);
        assert.deepEqual(alerts, ['combatFlowFailedFmtNo equipment found']);
        assert.deepEqual(badges, [2]);
        assert.equal(statuses.at(-1), 'calcDone (calcFailed: 2)');
    });

    test('房間沒指定配裝：用目前身上的挑戰成功率，只算這個專業的', () => {
        const { metrics } = maze.getSkillingRoomLoadoutMetrics(state, clientData, {}, 'milking', MILKING, new Map(), {});
        close(metrics.successBonus, 0.32);
        close(metrics.crateDoubleProgressBonus, 0.02);
    });
});
