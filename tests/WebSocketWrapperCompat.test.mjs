// mate 與 mwiCombat 都包裝 WebSocket：不論誰先誰後，遊戲連線都要被 instanceof WebSocket 認得
// （mooket2 / maze 靠它判斷，認不得就收不到即時價格）（node --test 'tests/*.test.mjs'）
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { loadFunctionsFromScript } from './UserScriptFunctionExtractor.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const GAME_URL = 'wss://api.milkywayidle.com/ws?x=1';

function createPage() {
    class NativeWebSocket extends EventTarget {
        constructor(url) { super(); this.url = url; }
    }
    return { WebSocket: NativeWebSocket, received: [] };
}
function withPage(page, run) {
    globalThis.__wrapperTestPage = page;
    try { return run(); } finally { delete globalThis.__wrapperTestPage; }
}
const installMate = page => withPage(page, () => loadFunctionsFromScript(join(root, 'mate.js'), ['setupWSInterceptor'], `
    const PAGE_WINDOW = globalThis.__wrapperTestPage, SCRIPT = { version: 't' }, _currentLang = 'zh', console = { log() {}, warn() {} };
    const handleGameWSMessage = message => PAGE_WINDOW.received.push(message);`).setupWSInterceptor());
const installCombat = page => withPage(page, () => loadFunctionsFromScript(join(root, 'mwiCombat.js'), ['installMainSiteSocketBridge'], `
    const pageWindow = globalThis.__wrapperTestPage, mainSiteState = {}, instrumentMainSiteSocket = socket => socket;`).installMainSiteSocketBridge());

for (const [name, installers] of [
    ['mwiCombat 先、mate 後', [installCombat, installMate]],
    ['mate 先、mwiCombat 後', [installMate, installCombat]],
    ['只有 mate', [installMate]],
]) {
    test(`${name}：遊戲連線認得出來，其他物件不會誤認，mate 仍收得到訊息`, () => {
        const page = createPage();
        installers.forEach(install => install(page));
        const socket = new page.WebSocket(GAME_URL);
        assert.equal(socket instanceof page.WebSocket, true);
        assert.equal({} instanceof page.WebSocket, false);
        assert.equal(null instanceof page.WebSocket, false);
        socket.dispatchEvent(Object.assign(new Event('message'), { data: 'hi' }));
        assert.deepEqual(page.received, ['hi']);
    });
}
