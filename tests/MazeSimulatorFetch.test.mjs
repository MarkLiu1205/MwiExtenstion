// 迷宮勝率用的遠端模擬器：每次先確認有沒有新版，連不上才用瀏覽器快取（node --test 'tests/*.test.mjs'）
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { extractFunctionSource } from './UserScriptFunctionExtractor.mjs';

const source = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '..', 'maze.js'), 'utf8');
const createFetcher = fetch =>
    new Function('fetch', 'console', `return async ${extractFunctionSource(source, 'fetchCombatWorkerChunkText')}`)(fetch, { warn: () => {} });

test('連得上時用伺服器確認過的版本', async () => {
    const cacheModes = [];
    const fetchText = createFetcher(async (url, { cache }) => (cacheModes.push(cache), { ok: true, text: async () => '新版' }));
    assert.equal(await fetchText('https://example.test/worker.js'), '新版');
    assert.deepEqual(cacheModes, ['no-cache']);
});

test('伺服器掛掉時退回快取，兩者都失敗才報錯', async () => {
    const offline = createFetcher(async (url, { cache }) => (cache === 'force-cache' ? { ok: true, text: async () => '快取' } : { ok: false, status: 503 }));
    assert.equal(await offline('https://example.test/worker.js'), '快取');
    await assert.rejects(createFetcher(async () => ({ ok: false, status: 404 }))('https://example.test/worker.js'), /HTTP 404/);
});
