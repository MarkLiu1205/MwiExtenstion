// 收益面板的動作圖示：沒有專屬圖示的動作要借用物品的圖（node --test 'tests/*.test.mjs'）
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { loadProfitScript } from './ProfitScriptLoader.mjs';

const { globals, getSvg } = loadProfitScript(join(dirname(fileURLToPath(import.meta.url)), '..', 'profit.js'));
globals.initClientData_itemDetailMap = { '/items/ethereal_fiber': {}, '/items/radiant_fiber': {} };

test('複合採摘動作借用 ethereal_fiber 的物品圖示', () => {
    assert.match(getSvg('ethereal_radiant_fiber'), /^items_sprite\..+#ethereal_fiber$/);
});

test('其他動作照舊：先用同名物品，沒有才用動作圖示', () => {
    assert.match(getSvg('radiant_fiber'), /^items_sprite\..+#radiant_fiber$/);
    assert.match(getSvg('asteroid_belt'), /^actions_sprite\..+#asteroid_belt$/);
});
