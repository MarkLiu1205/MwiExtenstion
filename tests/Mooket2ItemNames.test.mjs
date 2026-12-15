// mooket2 的物品名稱：依遊戲語言顯示，而且繁體、簡體、英文名稱都查得到（node --test 'tests/*.test.mjs'）
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const source = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '..', 'mooket2.js'), 'utf8').replace(/\r\n/g, '\n');
const start = source.indexOf('    let mwi = {');
const objectSource = source.slice(start, source.indexOf('\n    };', start) + '\n    };'.length);

const pack = itemNames => ({ translation: { itemNames } });
const SWORD = '/items/cheese_sword';
const GUILD = '/items/guild_token';
const builtinLang = { en: pack({ [SWORD]: 'Cheese Sword' }), zh: pack({ [SWORD]: '乳酪劍（內建）' }) };
const gameEnglish = pack({ [SWORD]: 'Cheese Sword', [GUILD]: 'Guild Token' });
const gameSimplified = pack({ [SWORD]: '奶酪剑', [GUILD]: '公会代币' });
const gameTraditional = pack({ [SWORD]: '乳酪劍', [GUILD]: '公會代幣' });

function createMwi(language, lang) {
    const mwi = new Function('localStorage', 'hookMessage', 'hookCallback', 'fetchWithTimeout', `${objectSource}\nreturn mwi;`)({ getItem: () => language });
    Object.assign(mwi, { isZh: language.startsWith('zh'), lang, builtinLang });
    mwi.buildItemNameDict();
    return mwi;
}

describe('mooket2 物品名稱', () => {
    test('繁體介面顯示繁體，不是遊戲 zh 裡的簡體', () => {
        const mwi = createMwi('zh-TW', { en: gameEnglish, zh: gameSimplified, 'zh-TW': gameTraditional });
        assert.equal(mwi.getItemName(SWORD), '乳酪劍');
        assert.ok(mwi.getAllItemNames().includes('乳酪劍'));
        assert.ok(!mwi.getAllItemNames().includes('奶酪剑'));
        for (const name of ['乳酪劍', '奶酪剑', 'Cheese Sword']) assert.equal(mwi.ensureItemHrid(name), SWORD, name);
    });

    test('簡體介面仍是簡體', () => {
        const mwi = createMwi('zh', { en: gameEnglish, zh: gameSimplified });
        assert.equal(mwi.getItemName(SWORD), '奶酪剑');
    });

    test('英文介面沒有載入中文語言包也不會報錯', () => {
        const mwi = createMwi('en', { en: gameEnglish });
        assert.equal(mwi.getItemName(SWORD), 'Cheese Sword');
        assert.deepEqual(mwi.getAllItemNames(), ['Cheese Sword', 'Guild Token']);
        assert.equal(mwi.ensureItemHrid('Guild Token'), GUILD);
    });

    test('英文切到繁體、語言包晚一點才載入：先用內建字典，載入後自動換成遊戲的', () => {
        const lang = { en: gameEnglish };
        const mwi = createMwi('zh-TW', lang);
        assert.equal(mwi.getItemName(SWORD), '乳酪劍（內建）');
        assert.equal(mwi.ensureItemHrid('公會代幣'), null);
        lang['zh-TW'] = gameTraditional;
        assert.equal(mwi.getItemName(SWORD), '乳酪劍');
        assert.equal(mwi.ensureItemHrid('公會代幣'), GUILD);
    });

    test('hrid 直接回傳、查無此物回傳 null', () => {
        const mwi = createMwi('zh-TW', { en: gameEnglish });
        assert.equal(mwi.ensureItemHrid('/items/anything'), '/items/anything');
        assert.equal(mwi.ensureItemHrid('沒有這個東西'), null);
        assert.equal(mwi.getItemName('/items/anything'), undefined);
    });
});
