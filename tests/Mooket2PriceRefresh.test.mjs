// mooket2 自選列的價格更新：開頁面一定抓官方價格，之後每小時跟著更新（node --test 'tests/*.test.mjs'）
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const source = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '..', 'mooket2.js'), 'utf8').replace(/\r\n/g, '\n');
const start = source.indexOf('    class CoreMarket {');
const classSource = source.slice(start, source.indexOf('\n    }\n', start) + '\n    }\n'.length);
const constantsSource = source.match(/    const OFFICIAL_PRICE_.*\n/g).join('');
const MILK = '/items/eternal_milk';
const flush = () => new Promise(resolve => setImmediate(resolve));

function createMarket(stored) {
    const env = { now: 1_800_000_000, feed: null, fetchCount: 0, checks: [] };
    const store = new Map(Object.entries(stored));
    const localStorage = { getItem: key => store.get(key) ?? null, setItem: (key, value) => store.set(key, String(value)) };
    const fetch = async () => {
        env.fetchCount++;
        if (!env.feed) return { ok: false, status: 503 };
        const feed = env.feed;
        return { ok: true, json: async () => feed };
    };
    // 角色資料還沒載入（gameMode 未知），跟剛開頁面時一樣
    const mwi = { character: undefined, ensureItemHrid: hrid => hrid };
    env.create = () => new Function(
        'localStorage', 'fetch', 'mwi', 'ReconnectWebSocket', 'hookMessage', 'setInterval', 'dispatchEvent', 'CustomEvent', 'Date', 'console',
        `const NATIVE_API_URL = 'x', MY_API_HOST = 'https://example.test';\n${constantsSource}${classSource}\nreturn new CoreMarket();`
    )(localStorage, fetch, mwi, class {}, () => {}, (callback, ms) => env.checks.push({ callback, ms }), () => {}, class {}, { now: () => env.now * 1000 }, { warn() {} });
    env.runChecks = async () => {
        env.checks.filter(check => check.ms === 300000).forEach(check => check.callback());
        await flush();
    };
    return env;
}
const feedOf = (timestamp, ask) => ({ timestamp, marketData: { [MILK]: { 0: { a: ask, b: ask - 1 } } } });

test('剛重新整理過也會抓新價格，不會停在存檔裡的舊價', async () => {
    const env = createMarket({
        MYAPI_LATEST_CACHE_TIME: 1_800_000_000 - 60,
        MWICore_marketData: JSON.stringify({ [`${MILK}:0`]: { ask: 150000, bid: 148500, time: 1_800_000_000 - 9000 } }),
    });
    env.feed = feedOf(env.now - 600, 109200);
    const market = env.create();
    assert.equal(market.getItemPrice(`${MILK}:0`).ask, 150000);
    await flush();
    assert.equal(market.getItemPrice(`${MILK}:0`).ask, 109200);
});

test('頁面一直開著：滿一小時才重抓，抓到新檔就更新', async () => {
    const env = createMarket({});
    env.feed = feedOf(env.now, 100);
    const market = env.create();
    await flush();
    env.now += 1800;
    await env.runChecks();
    assert.equal(env.fetchCount, 1);
    env.now += 1900;
    env.feed = feedOf(env.now - 60, 200);
    await env.runChecks();
    assert.equal(env.fetchCount, 2);
    assert.equal(market.getItemPrice(`${MILK}:0`).ask, 200);
});

test('抓失敗下一輪會再試；剛看過掛單的較新價格不會被舊檔蓋掉', async () => {
    const env = createMarket({});
    const market = env.create();
    await flush();
    market.updateItem(`${MILK}:0`, { ask: 300, bid: 299, time: env.now });
    env.feed = feedOf(env.now - 600, 100);
    await env.runChecks();
    assert.equal(env.fetchCount, 2);
    assert.equal(market.getItemPrice(`${MILK}:0`).ask, 300);
});
