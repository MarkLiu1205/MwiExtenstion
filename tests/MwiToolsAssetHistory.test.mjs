// mwiTools 每日資產盈虧：紀錄、比較、平均、物品/掛單增量合併、代幣估價（node --test 'tests/*.test.mjs'）
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { loadFunctionsFromScript } from './UserScriptFunctionExtractor.mjs';

const repositoryRoot = join(dirname(fileURLToPath(import.meta.url)), '..');
const assetHistory = loadFunctionsFromScript(
    join(repositoryRoot, 'mwiTools.js'),
    [
        'padTwoDigits', 'getAssetHistoryDayKey', 'getAssetHistoryDayGap', 'getCharacterItemKey', 'mergeCharacterItems', 'mergeMarketListings',
        'getWeightedMarketPrice', 'getMarketFairPrice', 'getShopItemCosts', 'getShopCurrencyValue', 'computeOptionalAssetValues', 'buildAssetSnapshot',
        'recordAssetSnapshot', 'getAssetDailyChange', 'getAssetSevenDayAverage', 'buildAssetHistoryRows', 'formatSignedAssetChange',
        'formatAssetChangePercent', 'buildAssetDailyChangeSentence', 'buildAssetShareMessage', 'getAssetShareTemplateIndex', 'formatAssetHistoryDate',
        'buildAssetHistoryHtml', 'getAssetChangeBreakdown', 'mergeCharacterAbilities', 'hasAbilityLevelChange', 'getAskBidWithFallback'
    ],
    'const ASSET_HISTORY_DISPLAY_DAYS = 14;'
);
const daysOf = totalsByDay => Object.fromEntries(Object.entries(totalsByDay).map(([dayKey, total]) => [dayKey, { total }]));
const plainFormat = value => String(Math.round(value));

describe('日期', () => {
    test('本機日期 YYYY-MM-DD 與相隔天數（跨月）', () => {
        assert.equal(assetHistory.getAssetHistoryDayKey(new Date(2026, 9, 1, 23, 59)), '2026-10-01');
        assert.equal(assetHistory.getAssetHistoryDayGap('2026-09-30', '2026-10-01'), 1);
        assert.equal(assetHistory.getAssetHistoryDayGap('2026-09-24', '2026-10-01'), 7);
    });
});

describe('紀錄與比較', () => {
    test('同一天只留最後一筆，不改動原紀錄，不同角色分開', () => {
        const empty = { version: 1, roles: {} };
        const first = assetHistory.recordAssetSnapshot(empty, 'char1', '2026-10-01', { total: 100 });
        const second = assetHistory.recordAssetSnapshot(first, 'char1', '2026-10-01', { total: 150 });
        const otherCharacter = assetHistory.recordAssetSnapshot(second, 'char2', '2026-10-01', { total: 5 });
        assert.equal(second.roles.char1.days['2026-10-01'].total, 150);
        assert.equal(first.roles.char1.days['2026-10-01'].total, 100);
        assert.equal(otherCharacter.roles.char1.days['2026-10-01'].total, 150);
        assert.equal(otherCharacter.roles.char2.days['2026-10-01'].total, 5);
    });

    test('今日盈虧：跟前一個有紀錄的日子比（中間跳過的天數也算出來）', () => {
        const days = daysOf({ '2026-09-27': 1000, '2026-09-30': 1200, '2026-10-01': 1500 });
        assert.deepEqual({ ...assetHistory.getAssetDailyChange(days, '2026-10-01') }, { previousDayKey: '2026-09-30', gapDays: 1, change: 300, previousTotal: 1200 });
        assert.deepEqual({ ...assetHistory.getAssetDailyChange(days, '2026-09-30') }, { previousDayKey: '2026-09-27', gapDays: 3, change: 200, previousTotal: 1000 });
        assert.equal(assetHistory.getAssetDailyChange(days, '2026-09-27'), null);
        assert.equal(assetHistory.getAssetDailyChange(days, '2026-10-02'), null);
    });

    test('近 7 日平均：對約 7 天前那筆，不足 7 天用最早一筆', () => {
        const longHistory = daysOf({ '2026-09-20': 0, '2026-09-24': 400, '2026-10-01': 1100 });
        assert.equal(assetHistory.getAssetSevenDayAverage(longHistory, '2026-10-01'), 100);
        const shortHistory = daysOf({ '2026-09-29': 1000, '2026-10-01': 1400 });
        assert.equal(assetHistory.getAssetSevenDayAverage(shortHistory, '2026-10-01'), 200);
        assert.equal(assetHistory.getAssetSevenDayAverage(daysOf({ '2026-10-01': 5 }), '2026-10-01'), null);
    });

    test('表格列：新到舊、帶跟前一筆的差、最多 N 列', () => {
        const rows = assetHistory.buildAssetHistoryRows(daysOf({ '2026-09-29': 100, '2026-09-30': 80, '2026-10-01': 130 }), 2);
        assert.deepEqual(rows.map(row => ({ ...row })), [
            { dayKey: '2026-10-01', total: 130, change: 50 },
            { dayKey: '2026-09-30', total: 80, change: -20 }
        ]);
    });

    test('今日一句話：金額（小數兩位）+ 身家百分比，跟上游分享訊息同格式', () => {
        // 正式環境傳 numberFormatter(數字, 小數位數)，這裡模擬 M 單位、檢查有要求兩位小數
        const millionFormat = (value, digits) => `${(value / 1e6).toFixed(digits)}M`;
        const loss = { previousDayKey: '2026-09-30', gapDays: 1, change: -194470000, previousTotal: 5947095000 };
        assert.equal(assetHistory.buildAssetDailyChangeSentence(loss, millionFormat, true), '今天 -194.47M，身家 -3.27%');
        assert.equal(assetHistory.buildAssetDailyChangeSentence(loss, millionFormat, false), 'Today -194.47M, net worth -3.27%');
        const gain = { previousDayKey: '2026-09-27', gapDays: 3, change: 200, previousTotal: 1000 };
        assert.equal(assetHistory.buildAssetDailyChangeSentence(gain, plainFormat, true), '近 3 天 +200，身家 +20.00%');
        // 基準是 0（例如剛開始玩）就不顯示百分比，避免除以 0
        assert.equal(assetHistory.buildAssetDailyChangeSentence({ gapDays: 1, change: 50, previousTotal: 0 }, plainFormat, true), '今天 +50');
    });

    test('畫面 HTML：今日趣味句子、比較基準、炫耀按鈕、第一天提示', () => {
        const days = daysOf({ '2026-09-30': 1000, '2026-10-01': 900 });
        const html = assetHistory.buildAssetHistoryHtml(days, '2026-10-01', true, plainFormat, true);
        const todayLine = assetHistory.buildAssetShareMessage(
            { gapDays: 1, change: -100, previousTotal: 1000 }, plainFormat, true, assetHistory.getAssetShareTemplateIndex('2026-10-01')
        );
        assert.ok(html.includes(todayLine), `摘要應該是當天固定的那一句：${todayLine}`);
        // 有些虧損句子寫「亏 100」不帶負號（照原版），所以只檢查金額本身
        assert.match(todayLine, /100/);
        assert.match(todayLine, /10\.00%/);
        assert.match(html, /比較基準：09\/30（昨天）/);
        assert.match(html, /id="script_assetHistoryShare"[^>]*>炫耀到聊天框</);
        assert.match(html, /display: block/);
        const firstDayHtml = assetHistory.buildAssetHistoryHtml(daysOf({ '2026-10-01': 900 }), '2026-10-01', false, plainFormat, true);
        assert.match(firstDayHtml, /明天開始顯示/);
        assert.match(firstDayHtml, /display: none/);
        assert.doesNotMatch(firstDayHtml, /script_assetHistoryShare/, '沒有可比較的紀錄就不顯示炫耀');
    });

    test('畫面 HTML：基準是 0 算不出百分比時，退回平鋪的一句話、不顯示炫耀', () => {
        const html = assetHistory.buildAssetHistoryHtml(daysOf({ '2026-09-30': 0, '2026-10-01': 50 }), '2026-10-01', true, plainFormat, true);
        assert.match(html, /今天 \+50\s/);
        assert.doesNotMatch(html, /script_assetHistoryShare/);
    });
});

describe('每日盈虧趣味句子（移植自 MWITools 26.4.24）', () => {
    const gain = { gapDays: 1, change: 300, previousTotal: 1000 };
    const loss = { gapDays: 1, change: -300, previousTotal: 1000 };
    const flat = { gapDays: 1, change: 0, previousTotal: 1000 };
    const allLines = (dailyChange, isChinese) => Array.from({ length: 12 }, (_, index) => assetHistory.buildAssetShareMessage(dailyChange, plainFormat, isChinese, index));

    test('賺、虧、持平各 12 句不重複，每句都帶金額和百分比', () => {
        for (const isChinese of [true, false]) {
            // 虧損句子有的寫「-300」、有的寫「亏 300」，金額只檢查數字本身
            for (const [dailyChange, amountPattern, percentPattern] of [[gain, /300/, /30\.00%/], [loss, /300/, /-?30\.00%/], [flat, /\b0\b/, /0\.00%/]]) {
                const lines = allLines(dailyChange, isChinese);
                assert.equal(new Set(lines).size, 12);
                for (const line of lines) {
                    assert.match(line, amountPattern, line);
                    assert.match(line, percentPattern, line);
                }
            }
        }
        assert.equal(assetHistory.buildAssetShareMessage(gain, plainFormat, true, 4), '敬今天的自己一杯：今天赚了 300，身家 +30.00%。');
        assert.equal(assetHistory.buildAssetShareMessage(flat, plainFormat, true, 1), '今天盈亏 0，变化 0.00%，那咋了。');
        assert.equal(assetHistory.buildAssetShareMessage(loss, plainFormat, false, 2), 'The math is not mathing: Today, -300 and -30.00%.');
    });

    test('賺錢只用賺錢的句子、虧錢只用虧錢的句子（看第一句的 emoji）', () => {
        assert.match(assetHistory.buildAssetShareMessage(gain, plainFormat, true, 0), /^📈/);
        assert.match(assetHistory.buildAssetShareMessage(loss, plainFormat, true, 0), /^📉/);
        assert.match(assetHistory.buildAssetShareMessage(flat, plainFormat, true, 0), /^➖/);
        assert.match(assetHistory.buildAssetShareMessage(loss, plainFormat, false, 0), /^📉 Financial canon event/);
    });

    test('中文句子刻意保留原版簡體（沒有被轉成繁體）', () => {
        const traditionalCharacters = /[資產漲虧賬帳錢這財賺態說時還進現數變樣讓餘穩總]/;
        for (const dailyChange of [gain, loss, flat]) {
            for (const line of allLines(dailyChange, true)) assert.doesNotMatch(line, traditionalCharacters, line);
        }
    });

    test('中間沒開遊戲寫「近 N 天」；金額用兩位小數格式化', () => {
        const millionFormat = (value, digits) => `${(value / 1e6).toFixed(digits)}M`;
        const line = assetHistory.buildAssetShareMessage({ gapDays: 3, change: -194470000, previousTotal: 5947095000 }, millionFormat, true, 3);
        assert.equal(line, '这次我绷住了：近 3 天亏 194.47M，资产 -3.27%。');
        assert.match(assetHistory.buildAssetShareMessage({ ...gain, gapDays: 3 }, plainFormat, false, 1), /Over the last 3 days/);
    });

    test('算不出百分比（基準 0 或負數、金額不是數字）回傳 null', () => {
        assert.equal(assetHistory.buildAssetShareMessage({ gapDays: 1, change: 50, previousTotal: 0 }, plainFormat, true, 0), null);
        assert.equal(assetHistory.buildAssetShareMessage({ gapDays: 1, change: 50, previousTotal: -10 }, plainFormat, true, 0), null);
        assert.equal(assetHistory.buildAssetShareMessage({ gapDays: 1, change: NaN, previousTotal: 10 }, plainFormat, true, 0), null);
    });

    test('同一天固定同一句、索引超出範圍或負數會繞回；沒給索引就隨機挑一句', () => {
        assert.equal(assetHistory.getAssetShareTemplateIndex('2026-10-01'), assetHistory.getAssetShareTemplateIndex('2026-10-01'));
        const indexes = new Set(['2026-10-01', '2026-10-02', '2026-10-03', '2026-10-04', '2026-10-05'].map(day => assetHistory.getAssetShareTemplateIndex(day) % 12));
        assert.ok(indexes.size > 1, '不同天應該會換句子');
        assert.equal(assetHistory.buildAssetShareMessage(gain, plainFormat, true, 16), assetHistory.buildAssetShareMessage(gain, plainFormat, true, 4));
        assert.equal(assetHistory.buildAssetShareMessage(gain, plainFormat, true, -8), assetHistory.buildAssetShareMessage(gain, plainFormat, true, 4));
        const profitLines = new Set(allLines(gain, true));
        for (let attempt = 0; attempt < 20; attempt++) assert.ok(profitLines.has(assetHistory.buildAssetShareMessage(gain, plainFormat, true)));
    });
});

describe('物品與掛單增量', () => {
    test('物品：同 hash 取代、數量 0 移除、新物品加入', () => {
        const items = [
            { hash: 'c::inv::/items/milk::0', itemHrid: '/items/milk', count: 10 },
            { hash: 'c::inv::/items/egg::0', itemHrid: '/items/egg', count: 5 }
        ];
        const merged = assetHistory.mergeCharacterItems(items, [
            { hash: 'c::inv::/items/milk::0', itemHrid: '/items/milk', count: 7 },
            { hash: 'c::inv::/items/egg::0', itemHrid: '/items/egg', count: 0 },
            { hash: 'c::inv::/items/cheese::0', itemHrid: '/items/cheese', count: 2 }
        ]);
        assert.deepEqual(merged.map(item => `${item.itemHrid}:${item.count}`).sort(), ['/items/cheese:2', '/items/milk:7']);
        assert.equal(items[0].count, 10);
    });

    test('掛單：進行中或有未領取保留，其餘移除', () => {
        const listings = [{ id: 1, status: '/market_listing_status/active' }, { id: 2, status: '/market_listing_status/active' }];
        const merged = assetHistory.mergeMarketListings(listings, [
            { id: 1, status: '/market_listing_status/filled', unclaimedCoinCount: 500, unclaimedItemCount: 0 },
            { id: 2, status: '/market_listing_status/cancelled', unclaimedCoinCount: 0, unclaimedItemCount: 0 },
            { id: 3, status: '/market_listing_status/active' }
        ]);
        assert.deepEqual(merged.map(listing => listing.id).sort(), [1, 3]);
    });
});

describe('總資產與代幣', () => {
    const marketAPIJson = {
        marketData: {
            '/items/chimerical_essence': { 0: { a: 110, b: 90 } },
            '/items/griffin_leather': { 0: { a: 2000000, b: 1800000 } },
            '/items/bag_of_10_cowbells': { 0: { a: 300000, b: 280000 } }
        }
    };
    const shopItemDetailMap = {
        '/shop_items/essence': { itemHrid: '/items/chimerical_essence', costs: [{ itemHrid: '/items/chimerical_token', count: 1 }] },
        '/shop_items/leather': { itemHrid: '/items/griffin_leather', costs: [{ itemHrid: '/items/chimerical_token', count: 10000 }] },
        '/shop_items/mixed': { itemHrid: '/items/griffin_leather', costs: [{ itemHrid: '/items/chimerical_token', count: 1 }, { itemHrid: '/items/coin', count: 1 }] }
    };
    const taskShopItemDetailMap = { '/task_shop_items/essence': { itemHrid: '/items/chimerical_essence', cost: { itemHrid: '/items/task_token', count: 2 } } };

    test('加權市價：一邊沒掛單用另一邊；完全沒掛單（官方只給 p/v）是 0，不是 NaN 或負數', () => {
        assert.equal(assetHistory.getWeightedMarketPrice([{ a: 110, b: 90 }]), 100);
        assert.equal(assetHistory.getWeightedMarketPrice([{ a: -1, b: 9320 }]), 9320);
        assert.equal(assetHistory.getWeightedMarketPrice([{ a: 5200, b: -1 }]), 5200);
        // 實際遇到的資料：棉手套沒有掛單時只有最後成交價 p 和成交量 v，以前算出 NaN 讓房子分、總資產都變 NaN
        assert.equal(assetHistory.getWeightedMarketPrice([{ p: 4352, v: 1 }]), 0);
        assert.equal(assetHistory.getWeightedMarketPrice([{ a: -1, b: -1 }]), 0);
        assert.equal(assetHistory.getMarketFairPrice({ marketData: { '/items/cotton_gloves': { 0: { p: 4352, v: 1 } } } }, '/items/cotton_gloves'), 0);
        assert.equal(assetHistory.getMarketFairPrice({ marketData: { '/items/milk': { 0: { a: 98, b: 84, p: 84, v: 1822 } } } }, '/items/milk'), 91);
    });

    test('代幣單價：只看單一代幣標價的品項，取最划算的', () => {
        assert.equal(assetHistory.getShopCurrencyValue('/items/chimerical_token', [shopItemDetailMap], marketAPIJson), 190);
        assert.equal(assetHistory.getShopCurrencyValue('/items/task_token', [shopItemDetailMap, taskShopItemDetailMap], marketAPIJson), 50);
        assert.equal(assetHistory.getShopCurrencyValue('/items/pirate_token', [shopItemDetailMap], marketAPIJson), 0);
    });

    test('牛鈴與代幣只算背包裡的', () => {
        const characterItems = [
            { itemHrid: '/items/cowbell', itemLocationHrid: '/item_locations/inventory', count: 20 },
            { itemHrid: '/items/chimerical_token', itemLocationHrid: '/item_locations/inventory', count: 100 },
            { itemHrid: '/items/milk', itemLocationHrid: '/item_locations/inventory', count: 999 }
        ];
        const optionalValues = assetHistory.computeOptionalAssetValues(characterItems, { '/items/chimerical_token': 190 }, 29000);
        assert.deepEqual({ ...optionalValues }, { cowbells: 580000, tokens: 19000 });
    });

    test('總資產 = 流動（高低平均）+ 牛鈴/代幣 + 房子 + 技能書', () => {
        const snapshot = assetHistory.buildAssetSnapshot(
            { equippedAsk: 100, equippedBid: 80, inventoryAsk: 50, inventoryBid: 30, listingsAsk: 20, listingsBid: 20 },
            { cowbells: 5, tokens: 7 },
            { houses: 1000, abilities: 500 },
            '2026-10-01T00:00:00.000Z'
        );
        assert.equal(snapshot.total, 90 + 45 + 20 + 7 + 1000 + 500);
        assert.equal(snapshot.inventory, 45);
    });
});

describe('假虧損修正', () => {
    test('單邊掛單用另一邊的價格，兩邊都沒有是 0', () => {
        const priceOf = prices => ({ ...assetHistory.getAskBidWithFallback(prices) });
        assert.deepEqual(priceOf({ 0: { a: 100, b: -1 } }), { ask: 100, bid: 100 });
        assert.deepEqual(priceOf({ 0: { a: -1, b: 80 } }), { ask: 80, bid: 80 });
        assert.deepEqual(priceOf({ 0: { a: 100, b: 80 } }), { ask: 100, bid: 80 });
        assert.deepEqual(priceOf({ 0: { p: 5, v: 1 } }), { ask: 0, bid: 0 });
        assert.deepEqual(priceOf(undefined), { ask: 0, bid: 0 });
    });

    test('流動資產：單邊掛單不砍半；查不到市價的買單仍計入押金與未領金幣', async () => {
        const script = loadFunctionsFromScript(
            join(repositoryRoot, 'mwiTools.js'),
            ['computeLiquidAssetValues', 'getAskBidWithFallback'],
            `const initData_characterItems = [{ itemHrid: '/items/key', count: 2, itemLocationHrid: '/item_locations/inventory' }];
             const initData_myMarketListings = [
                 { itemHrid: '/items/unlisted', orderQuantity: 3, filledQuantity: 1, price: 10, unclaimedItemCount: 1, unclaimedCoinCount: 0 },
                 { itemHrid: '/items/key', isSell: true, orderQuantity: 1, filledQuantity: 0, price: 100, unclaimedItemCount: 0, unclaimedCoinCount: 7 }
             ];
             const isUntradableItem = () => false;
             const console = { log() {}, debug() {} };`
        );
        const values = await script.computeLiquidAssetValues({ marketData: { '/items/key': { 0: { a: 100, b: -1 } } } });
        assert.equal(values.inventoryAsk, 200);
        assert.equal(values.inventoryBid, 200);
        assert.equal(values.listingsAsk, 20 + 96 + 7);
        assert.equal(values.listingsBid, 20 + 96 + 7);
    });

    test('技能增量：取代舊的、加入新學的；只漲經驗不算升級', () => {
        const current = [{ abilityHrid: '/abilities/poke', level: 5, experience: 1 }];
        const expOnly = [{ abilityHrid: '/abilities/poke', level: 5, experience: 9 }];
        const levelUp = [{ abilityHrid: '/abilities/poke', level: 6, experience: 9 }];
        const learned = [{ abilityHrid: '/abilities/smack', level: 1, experience: 0 }];
        assert.equal(assetHistory.hasAbilityLevelChange(current, expOnly), false);
        assert.equal(assetHistory.hasAbilityLevelChange(current, levelUp), true);
        assert.equal(assetHistory.hasAbilityLevelChange(current, learned), true);
        assert.deepEqual([...assetHistory.mergeCharacterAbilities(current, [...levelUp, ...learned])], [...levelUp, ...learned]);
    });

    test('升級後重算房子/技能；算失敗保留舊值並留待下一輪', async () => {
        const script = loadFunctionsFromScript(
            join(repositoryRoot, 'mwiTools.js'),
            ['refreshAssetSnapshotIfNeeded'],
            `let isAssetSnapshotDirty = false, isFixedAssetDirty = true, isAssetSnapshotRefreshing = false;
             let lastFixedAssetValues = { houses: 1, abilities: 1 }, assetTokenUnitValues = {}, lastAssetSnapshotDayKey = 'd';
             let currentCharacterId = 'c'; const settingsMap = { assetHistory: { isTrue: true } };
             const getAssetHistoryDayKey = () => 'd', fetchMarketJSON = async () => ({}), computeLiquidAssetValues = async () => ({});
             const computeAssetTokenUnitValues = () => ({}), console = { error() {} };
             const probe = globalThis.assetProbe = { fail: true, saved: [], get dirty() { return isFixedAssetDirty; }, get fixed() { return lastFixedAssetValues; } };
             const computeFixedAssetValues = async () => { if (probe.fail) throw new Error('x'); return { houses: 9, abilities: 8 }; };
             const buildCurrentAssetSnapshot = () => lastFixedAssetValues, saveAssetSnapshot = snapshot => probe.saved.push(snapshot);`
        );
        const probe = script.probe ?? globalThis.assetProbe;
        await script.refreshAssetSnapshotIfNeeded();
        assert.equal(probe.dirty, true);
        assert.equal(probe.fixed.houses, 1);
        assert.equal(probe.saved.length, 0);
        probe.fail = false;
        await script.refreshAssetSnapshotIfNeeded();
        assert.equal(probe.dirty, false);
        assert.equal(probe.saved[0].houses, 9);
    });

    test('盈虧分項：只列有變動的、大的在前，加總等於總盈虧；舊紀錄缺分項就不顯示', () => {
        const days = {
            '2026-12-23': { total: 600, equipment: 100, inventory: 100, marketListings: 100, tokens: 100, houses: 100, abilities: 100 },
            '2026-12-24': { total: 570, equipment: 100, inventory: 20, marketListings: 100, tokens: 100, houses: 150, abilities: 100 }
        };
        const rows = assetHistory.getAssetChangeBreakdown(days, '2026-12-24', '2026-12-23');
        assert.deepEqual([...rows].map(row => [row.key, row.change]), [['inventory', -80], ['houses', 50]]);
        const html = assetHistory.buildAssetHistoryHtml(days, '2026-12-24', true, plainFormat, true);
        assert.match(html, /背包：-80/);
        assert.match(html, /房子：\+50/);
        assert.equal(assetHistory.getAssetChangeBreakdown(daysOf({ a: 1, b: 2 }), 'b', 'a').length, 0);
    });
});
