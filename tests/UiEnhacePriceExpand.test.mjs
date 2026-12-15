// uiEnhace「展開市場價格」：16.74M 要變成 16,740,000，關掉選項要還原成原本的文字（node --test 'tests/*.test.mjs'）
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { extractFunctionSource } from './UserScriptFunctionExtractor.mjs';

const scriptPath = process.env.UI_ENHACE_SCRIPT_PATH || join(dirname(fileURLToPath(import.meta.url)), '..', 'uiEnhace.js');
const source = readFileSync(scriptPath, 'utf8');
const { parseShortPrice, processPrice, setMarketPanel } = new Function(`
    let marketPanel = true;
    ${extractFunctionSource(source, 'parseShortPrice')}
    ${extractFunctionSource(source, 'processPrice')}
    return { parseShortPrice, processPrice, setMarketPanel: value => { marketPanel = value; } };
`)();

// 只模擬價格欄位用得到的部分：<div class="price"><span>16.74M</span></div>
function createPriceElement(text) {
    let html = text;
    const span = {
        dataset: {},
        get textContent() { return html.replace(/<[^>]+>/g, ''); },
        set textContent(value) { html = value; },
        set innerHTML(value) { html = value; },
        get innerHTML() { return html; },
        querySelector: selector => (html.includes(`class="${selector.slice(1)}"`) ? {} : null),
    };
    return { span, querySelector: () => span };
}

describe('展開市場價格', () => {
    test('常見的價格', () => {
        const cases = { 950: '950', 99999: '99,999', '123K': '123,000', '16.74M': '16,740,000', '1.15M': '1,150,000', '10.2B': '10,200,000,000', '12T': '12,000,000,000,000' };
        for (const [label, expected] of Object.entries(cases)) {
            const element = createPriceElement(label);
            processPrice(element);
            assert.equal(element.span.textContent, expected, label);
        }
    });

    test('遊戲可能顯示的每個數字都不會出現小數誤差', () => {
        for (const [unit, size] of Object.entries({ K: 1e3, M: 1e6, B: 1e9, T: 1e12 })) {
            for (let hundredths = 1000; hundredths < 10000; hundredths++) {
                const label = String(hundredths / 100) + unit;
                assert.equal(parseShortPrice(label), hundredths * (size / 100), label);
            }
        }
    });

    test('看不懂的文字不動', () => {
        const element = createPriceElement('Lots!');
        processPrice(element);
        assert.equal(element.span.innerHTML, 'Lots!');
    });

    test('重複處理不會壞；關掉還原、再打開仍正確', () => {
        const element = createPriceElement('16.74M');
        processPrice(element);
        processPrice(element);
        assert.equal(element.span.textContent, '16,740,000');
        setMarketPanel(false);
        processPrice(element);
        assert.equal(element.span.innerHTML, '16.74M');
        setMarketPanel(true);
        processPrice(element);
        assert.equal(element.span.textContent, '16,740,000');
    });
});
