// mwiTools：沒人掛單的物品（市價檔給 -1）不能當成「成本 -1 金幣」；戰鬥統計要認得繁體介面的文字（node --test 'tests/*.test.mjs'）
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { loadMwiToolsScript } from './MwiToolsScriptLoader.mjs';

const repositoryRoot = join(dirname(fileURLToPath(import.meta.url)), '..');
const readGameData = fileName => JSON.parse(readFileSync(join(repositoryRoot, 'simulator/src/combatsimulator/data', fileName), 'utf8'));
const itemDetailMap = readGameData('itemDetailMap.json');

// 腳本啟動與登入流程會印很多 log / 找不到 DOM 的錯誤，測試時先關掉
async function quietly(callback) {
    const { log, error, debug } = console;
    console.log = console.error = console.debug = () => {};
    try {
        return await callback();
    } finally {
        Object.assign(console, { log, error, debug });
    }
}

async function loadScript(marketData, language = 'zh-TW') {
    return quietly(() => {
        const hooks = loadMwiToolsScript(['handleTooltipItem', 'handleBattleSummary', 'getBuyCost', 'readMarketPrice'], {
            localStorageValues: { i18nextLng: language },
        });
        // 登入前腳本會清掉舊的市價快取，載入後再放
        hooks.localStorage.setItem('MWITools_marketAPI_timestamp', String(Date.now()));
        hooks.localStorage.setItem('MWITools_marketAPI_json', JSON.stringify({ timestamp: 1, marketData }));
        hooks.feedMessage({
            type: 'init_client_data',
            itemDetailMap,
            actionDetailMap: readGameData('actionDetailMap.json'),
            levelExperienceTable: readGameData('levelExperienceTable.json'),
            actionCategoryDetailMap: {},
            abilityDetailMap: readGameData('abilityDetailMap.json'),
            openableLootDropMap: readGameData('openableLootDropMap.json'),
        });
        hooks.feedMessage({
            type: 'init_character_data',
            character: { id: 1, name: 'Me' },
            characterSkills: [],
            characterItems: [],
            characterHouseRoomMap: {},
            actionTypeDrinkSlotsMap: { '/action_types/brewing': [], '/action_types/crafting': [], '/action_types/cheesesmithing': [] },
            characterAbilities: [],
            myMarketListings: [],
            combatUnit: { combatAbilities: [] },
            characterActions: [],
        });
        return hooks;
    });
}

// 打開物品懸浮窗，回傳腳本加進去的文字
async function readTooltip(hooks, itemName) {
    let html = '';
    const anchor = { insertAdjacentHTML: (position, text) => (html += text), closest: () => ({ isConnected: false }) };
    const nameElement = { textContent: itemName, getAttribute: () => null, parentNode: { nextSibling: anchor } };
    await quietly(() => hooks.handleTooltipItem({ querySelectorAll: () => [nameElement] }));
    return html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
}

const price = (a, b) => ({ 0: { a, b } });

describe('沒有賣單的原料', () => {
    const marketData = {
        '/items/red_tea_leaf': price(100, 90),
        '/items/peach': price(200, 180),
        '/items/cooking_essence': price(300, 280),
        '/items/crushed_amber': price(1000, 900),
        '/items/cooking_tea': price(-1, 1210),
        '/items/super_cooking_tea': price(5000, 4000),
    };

    test('讀市價：-1 與缺資料都是「沒有」，0 仍是合法價格', async () => {
        const { readMarketPrice, getBuyCost } = await loadScript(marketData);
        const json = { marketData: { '/items/x': price(-1, 50), '/items/free': price(0, 0), '/items/y': { 1: { a: 5, b: 5 } } } };
        assert.deepEqual({ ...readMarketPrice(json, '/items/x') }, { ask: null, bid: 50 });
        const costOf = (marketJson, itemHrid) => {
            const { ask, bid, priceSource } = getBuyCost(marketJson, itemHrid);
            return [ask, bid, priceSource];
        };
        assert.deepEqual(costOf(json, '/items/x'), [50, 50, 'bid']);
        assert.deepEqual(costOf(json, '/items/free'), [0, 0, 'ask']);
        // 只有強化版掛單、沒有 +0 的物品
        assert.deepEqual(costOf(json, '/items/y'), [0, 0, 'none']);
        assert.deepEqual(costOf(null, '/items/x'), [0, 0, 'none']);
    });

    test('成本改用收購價估算，並在利潤下方註明是哪個物品', async () => {
        const text = await readTooltip(await loadScript(marketData, 'en'), 'Super Cooking Tea');
        // 100 + 200 + 300×2 + 1000 + 1210（升級用的烹飪茶）
        assert.match(text, /Total 5 3\.1k /);
        // 表格照實顯示「沒有賣單」，不拿估算值冒充
        assert.match(text, /Cooking Tea: - \/ 1\.2k /);
        assert.match(text, /No sell listings for (Cooking Tea|烹飪茶)|(Cooking Tea|烹飪茶) 目前沒有賣單/);
    });

    test('完全沒有市價時註明成本沒算進去', async () => {
        const { '/items/cooking_tea': removed, ...withoutTea } = marketData;
        const text = await readTooltip(await loadScript(withoutTea, 'en'), 'Super Cooking Tea');
        assert.match(text, /Total 5 1\.9k /);
        assert.match(text, /No market price for|沒有市價，成本沒有計入/);
    });

    test('每樣原料都有賣單時不加註', async () => {
        const text = await readTooltip(await loadScript({ ...marketData, '/items/cooking_tea': price(1300, 1210) }, 'en'), 'Super Cooking Tea');
        assert.match(text, /Total 5 3\.2k /);
        assert.doesNotMatch(text, /※|\* No /);
    });
});

describe('戰鬥統計', () => {
    async function readBattleSummary([duration, battles, deaths], marketData = { '/items/coin': price(1, 1), '/items/milk': price(100, 90) }) {
        const hooks = await loadScript(marketData);
        const lines = [];
        const container = { insertAdjacentHTML: (position, html) => lines.push(html.replace(/<[^>]+>/g, '')) };
        hooks.sandbox.document.querySelector = selector => {
            if (selector.startsWith('.BattlePanel_gainedExp')) return { parentElement: container };
            if (selector.startsWith('.BattlePanel_combatInfo')) return { innerHTML: `<div>${duration}: 1h 0m 0s</div><div>${battles}: 61</div><div>${deaths}: 2</div>` };
            return null;
        };
        await quietly(() =>
            hooks.handleBattleSummary({
                unit: {
                    totalLootMap: { a: { itemHrid: '/items/coin', count: 5000 }, b: { itemHrid: '/items/milk', count: 10 } },
                    totalSkillExperienceMap: { '/skills/magic': 100, '/skills/stamina': 60 },
                },
            }),
        );
        return lines;
    }

    const languages = { 繁體: ['戰鬥時間', '交戰', '戰敗'], 简体: ['战斗时间', '交战', '战败'], English: ['Combat Duration', 'Battles', 'Deaths'] };
    for (const [language, labels] of Object.entries(languages)) {
        test(`${language}介面讀得到戰鬥時間與次數`, async () => {
            const lines = await readBattleSummary(labels);
            assert.equal(lines.length, 9);
            assert.match(lines[0], /60\.0/);
            assert.match(lines[1], /: 6k \/ 5\.9k$/);
        });
    }

    test('讀不到戰鬥時間時仍顯示總收穫與總經驗', async () => {
        assert.equal((await readBattleSummary(['戦闘時間', '戦闘', '死亡'])).length, 2);
    });

    test('戰利品沒有賣單時用收購價，沒有 +0 價格時不報錯', async () => {
        const lines = await readBattleSummary(languages.繁體, { '/items/coin': price(1, 1), '/items/milk': price(-1, 90) });
        assert.match(lines[1], /: 5\.9k \/ 5\.9k$/);
        assert.equal((await readBattleSummary(languages.繁體, { '/items/milk': { 1: { a: 5, b: 5 } } })).length, 9);
    });
});
