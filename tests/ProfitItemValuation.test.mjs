// 收益面板的物品估價（getItemValuation）：完全沒人掛單時，產出不能算成 10 億，也不能變 NaN（node --test 'tests/*.test.mjs'）
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { loadProfitScript } from './ProfitScriptLoader.mjs';

const repositoryRoot = join(dirname(fileURLToPath(import.meta.url)), '..');
// PROFIT_SCRIPT_PATH 可指定要測的檔案（例如拿修正前的版本確認測試抓得到問題）
const { globals, getItemValuation } = loadProfitScript(process.env.PROFIT_SCRIPT_PATH || join(repositoryRoot, 'profit.js'));
globals.initClientData_itemDetailMap = {
    '/items/gloves': { name: 'Cotton Gloves', isTradable: true, sellPrice: 30 },
    '/items/crate': { name: 'Crate', isOpenable: true },
};
globals.initClientData_openableLootDropMap = { '/items/crate': [{ itemHrid: '/items/gloves', dropRate: 0.5, minCount: 2, maxCount: 2 }] };

const value = (price, isOutput, itemHrid = '/items/gloves') => {
    const { ask, bid } = getItemValuation(itemHrid, { market: price ? { 'Cotton Gloves': price } : {} }, isOutput);
    return { ask, bid };
};

describe('有人掛天價（2026-12-30 藍莓蛋糕 900B）', () => {
    test('產出和原料都改用收購價', () => {
        assert.deepEqual(value({ ask: 900e9, bid: 712 }, true), { ask: 712, bid: 712 });
        assert.deepEqual(value({ ask: 900e9, bid: 712 }, false), { ask: 712, bid: 712 });
    });

    test('連收購價都沒有時，跟完全沒人掛單一樣', () => {
        assert.deepEqual(value({ ask: 900e9, bid: -1 }, true), { ask: 30, bid: 30 });
        assert.deepEqual(value({ ask: 900e9, bid: -1 }, false), { ask: 1e9, bid: 1e9 });
    });

    test('寶箱裡有天價物品時，寶箱也不會變天價', () => {
        assert.deepEqual(value({ ask: 900e9, bid: 712 }, true, '/items/crate'), { ask: 712, bid: 712 });
    });

    test('歷史價格也會濾掉', () => {
        globals.medianMarketJson = { market: { 'Cotton Gloves': { ask: 900e9, bid: 700 } } };
        const { medianAsk, medianBid } = getItemValuation('/items/gloves', { market: { 'Cotton Gloves': { ask: 800, bid: 712 } } }, true);
        globals.medianMarketJson = {};
        assert.deepEqual({ medianAsk, medianBid }, { medianAsk: 700, medianBid: 700 });
    });

    test('只是比較貴、或貴重物品被亂出低價收購時，照原價', () => {
        assert.deepEqual(value({ ask: 5000, bid: 50 }, true), { ask: 5000, bid: 50 });
        assert.deepEqual(value({ ask: 200000, bid: 1 }, true), { ask: 200000, bid: 1 });
    });
});

describe('沒有掛單的物品估價', () => {
    const noListing = { '兩邊都是 -1': { ask: -1, bid: -1 }, 欄位不存在: { ask: undefined, bid: undefined }, '從快取讀回來的 null': { ask: null, bid: null }, 市場資料沒有這個物品: null };
    for (const [name, price] of Object.entries(noListing)) {
        test(`${name}：產出只值商店收購價，原料當成買不到`, () => {
            assert.deepEqual(value(price, true), { ask: 30, bid: 30 });
            assert.deepEqual(value(price, false), { ask: 1e9, bid: 1e9 });
        });
    }

    test('只有一邊有掛單時，兩邊都用那個價格', () => {
        for (const isOutput of [true, false]) {
            assert.deepEqual(value({ ask: -1, bid: 50 }, isOutput), { ask: 50, bid: 50 });
            assert.deepEqual(value({ ask: 80, bid: undefined }, isOutput), { ask: 80, bid: 80 });
        }
    });

    test('正常掛單不受影響', () => {
        assert.deepEqual(value({ ask: 80, bid: 50 }, true), { ask: 80, bid: 50 });
        assert.deepEqual(value({ ask: 80, bid: 50 }, false), { ask: 80, bid: 50 });
    });

    test('寶箱當產出時，裡面沒掛單的物品也不會算成天價', () => {
        assert.deepEqual(value({ ask: -1, bid: -1 }, true, '/items/crate'), { ask: 30, bid: 30 });
    });
});
