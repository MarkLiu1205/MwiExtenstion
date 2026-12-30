// mwiTools：有人把便宜物品掛天價（2026-12-30 藍莓蛋糕 900B）時，房子、背包、總資產不能跟著暴增（node --test 'tests/*.test.mjs'）
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { loadMwiToolsScript } from './MwiToolsScriptLoader.mjs';

const CAKE = '/items/blueberry_cake';
const CHARM = '/items/grandmaster_melee_charm';
const TROLL_PRICE = 900e9;
const itemDetailMap = {
    [CAKE]: { name: 'Blueberry Cake', sellPrice: 10 },
    [CHARM]: { name: 'Grandmaster Melee Charm', sellPrice: 10e6 },
};
const houseRoomDetailMap = {
    '/house_rooms/dining_room': { upgradeCostsMap: { 1: [{ itemHrid: CAKE, count: 250 }], 2: [{ itemHrid: CAKE, count: 500 }] } },
};

function silenceConsole(context) {
    for (const methodName of ['log', 'warn', 'error', 'debug']) {
        context.mock.method(console, methodName, () => {});
    }
}

// 像正式環境一樣從市場網址抓一次價格
async function fetchMarketPrices(hooks, marketData) {
    const response = { status: 200, responseText: JSON.stringify({ timestamp: 1, marketData }) };
    hooks.sandbox.GM.xmlHttpRequest = Promise.resolve.bind(Promise, response);
    return hooks.fetchMarketJSON(true);
}

// 載入腳本、登入，再抓一次價格
async function loadWithMarketPrices(context, marketData) {
    silenceConsole(context);
    const hooks = loadMwiToolsScript(['fetchMarketJSON', 'getHouseFullBuildPrice', 'computeLiquidAssetValues']);
    hooks.feedMessage({ type: 'init_client_data', itemDetailMap, houseRoomDetailMap, actionDetailMap: {}, levelExperienceTable: [], actionCategoryDetailMap: {}, abilityDetailMap: {}, openableLootDropMap: {} });
    hooks.feedMessage({
        type: 'init_character_data', character: { id: 1, name: 'Me' }, characterSkills: [], characterHouseRoomMap: {}, actionTypeDrinkSlotsMap: {}, characterAbilities: [],
        myMarketListings: [], combatUnit: { combatAbilities: [] }, characterActions: [],
        characterItems: [{ itemHrid: CAKE, itemLocationHrid: '/item_locations/inventory', enhancementLevel: 0, count: 205 }],
    });
    return { hooks, market: await fetchMarketPrices(hooks, marketData) };
}

describe('天價賣單', () => {
    test('房子和背包改用收購價算，不會變成幾十萬 B', async context => {
        const { hooks, market } = await loadWithMarketPrices(context, { [CAKE]: { 0: { a: TROLL_PRICE, b: 712 } } });
        assert.equal(await hooks.getHouseFullBuildPrice({ houseRoomHrid: '/house_rooms/dining_room', level: 2 }), 750 * 712);
        const liquidValues = await hooks.computeLiquidAssetValues(market);
        assert.equal(liquidValues.inventoryAsk, 205 * 712);
        assert.equal(liquidValues.inventoryBid, 205 * 712);
    });

    test('一小時內重用的快取也是濾過的', async context => {
        const { hooks } = await loadWithMarketPrices(context, { [CAKE]: { 0: { a: TROLL_PRICE, b: 712 } } });
        assert.equal((await hooks.fetchMarketJSON()).marketData[CAKE][0].a, -1);
    });

    test('更新前存下的快取會清掉，不會繼續用天價', context => {
        silenceConsole(context);
        const staleMarket = JSON.stringify({ timestamp: 1, marketData: { [CAKE]: { 0: { a: TROLL_PRICE, b: 712 } } } });
        const { localStorage } = loadMwiToolsScript([], {
            localStorageValues: { MWITools_marketAPI_ApiVersion: '2', MWITools_marketAPI_timestamp: String(Date.now()), MWITools_marketAPI_json: staleMarket },
        });
        assert.equal(localStorage.getItem('MWITools_marketAPI_json'), 'null');
    });

    test('連收購價都沒有時，用商店價判斷', async context => {
        const { market } = await loadWithMarketPrices(context, { [CAKE]: { 0: { a: TROLL_PRICE, b: -1 } } });
        assert.equal(market.marketData[CAKE][0].a, -1);
    });

    test('剛開網頁、還沒有物品資料時，只用收購價判斷', async context => {
        silenceConsole(context);
        const hooks = loadMwiToolsScript(['fetchMarketJSON']);
        const market = await fetchMarketPrices(hooks, { [CAKE]: { 0: { a: TROLL_PRICE, b: 712 } }, [CHARM]: { 0: { a: 574e6, b: -1 } } });
        assert.equal(market.marketData[CAKE][0].a, -1);
        assert.equal(market.marketData[CHARM][0].a, 574e6);
    });
});

const NORMAL_PRICES = {
    一般買賣價差: [CAKE, { a: 2500, b: 712 }],
    '冷門貴重物品：賣價是收購價的 100 倍': [CHARM, { a: 2e9, b: 20e6 }],
    '貴重物品被亂出 1 元收購': [CHARM, { a: 574e6, b: 1 }],
    貴重物品沒有人收購: [CHARM, { a: 574e6, b: -1 }],
    '不認得的新物品沒有人收購（沒得比）': ['/items/unknown_item', { a: TROLL_PRICE, b: -1 }],
};

describe('正常賣單不受影響', () => {
    test('賣價照原樣留著', async context => {
        for (const [name, [itemHrid, price]] of Object.entries(NORMAL_PRICES)) {
            const { market } = await loadWithMarketPrices(context, { [itemHrid]: { 0: price } });
            assert.equal(market.marketData[itemHrid][0].a, price.a, name);
        }
    });

    test('強化裝備的價格不檢查', async context => {
        const { market } = await loadWithMarketPrices(context, { [CHARM]: { 0: { a: 574e6, b: 5e8 }, 12: { a: 900e9, b: 20e6 } } });
        assert.equal(market.marketData[CHARM][12].a, 900e9);
    });
});
