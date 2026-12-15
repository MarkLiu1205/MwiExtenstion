// 收益面板的市價新鮮度（UnifyMarketData.postUpdate / stat）：「最舊」不該指向從沒拿到市價的 Init 物品（node --test 'tests/*.test.mjs'）
import { test, describe, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { loadProfitScript } from './ProfitScriptLoader.mjs';

const repositoryRoot = join(dirname(fileURLToPath(import.meta.url)), '..');
// PROFIT_SCRIPT_PATH 可指定要測的檔案（例如拿修正前的版本確認測試抓得到問題）
const { globals } = loadProfitScript(process.env.PROFIT_SCRIPT_PATH || join(repositoryRoot, 'profit.js'));
const marketData = globals.freshnessMarketJson;

const priceEntry = (src, secondsAgo) => ({ ask: 10, bid: 9, src, time: secondsAgo === null ? 0 : Date.now() / 1000 - secondsAgo });

describe('市價新鮮度：最舊的資料', () => {
    beforeEach(() => {
        globals.isZHInGameSetting = false;
    });

    test('Init 物品（time 0、從沒拿到市價）不算最舊，改取有市價的物品裡最舊的', () => {
        marketData.market = {
            'Cursed Bow (R)': priceEntry('Init', null),
            Milk: priceEntry('Official', 7200),
            Egg: priceEntry('User', 60),
        };
        marketData.postUpdate();
        assert.equal(marketData.statMap.oldestItem.name, 'Milk');
        // 面板上方的「數據更新於」用的是 marketData.time，不能變成 1970 年
        assert.ok(Math.abs(Date.now() / 1000 - 7200 - marketData.time) < 5);
        assert.match(marketData.stat(), /^Oldest: Milk\(2h 0m ago\)/);
        assert.match(marketData.stat(), /Init \(33\.3+%\)/, 'Init 的佔比仍列在數據來源');
    });

    test('全部都只有 Init 時顯示「無」，不顯示 49 萬小時前', () => {
        marketData.market = { 'Cursed Bow (R)': priceEntry('Init', null) };
        marketData.postUpdate();
        assert.match(marketData.stat(), /^Oldest: None /);
    });

    test('中文介面找不到翻譯時退回英文名稱，不顯示 undefined', () => {
        globals.isZHInGameSetting = true;
        globals.en2ZhMap = {};
        marketData.market = { Milk: priceEntry('Official', 600) };
        marketData.postUpdate();
        assert.match(marketData.stat(), /^最舊: Milk\(/);
    });
});
