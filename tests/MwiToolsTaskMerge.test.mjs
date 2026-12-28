// mwiTools 任務「前往」：相同任務的剩餘次數加總（node --test 'tests/*.test.mjs'）
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { loadFunctionsFromScript } from './UserScriptFunctionExtractor.mjs';

const scriptPath = join(dirname(fileURLToPath(import.meta.url)), '..', 'mwiTools.js');

const createQuest = (overrides = {}) => ({
    category: '/quest_category/random_task', type: '/quest_type/action', status: '/quest_status/in_progress',
    actionHrid: '/actions/milking/cow', monsterHrid: '', goalCount: 100, currentCount: 0, ...overrides
});
const createMonsterQuest = (monsterHrid, overrides = {}) =>
    createQuest({ type: '/quest_type/monster', actionHrid: '', monsterHrid, ...overrides });

// 模擬點擊任務卡上的按鈕，回傳遊戲收到的呼叫
function clickTaskButton(quests, { isGoButton = true, isEnabled = true } = {}) {
    const calls = [];
    const instance = {
        goToActionOrMonster() {},
        discardQuest() {},
        props: {
            characterQuest: quests[0],
            goToActionHandler: (...args) => calls.push(['action', ...args]),
            goToMonsterHandler: (...args) => calls.push(['monster', ...args])
        }
    };
    const button = {
        '__reactFiber$test': {
            // 遊戲的 <button> 綁的是按鈕元件自己的 handleClick，任務的處理函式在上一層按鈕元件的 props
            stateNode: null,
            memoizedProps: { onClick() {} },
            return: {
                stateNode: { handleClick() {} },
                memoizedProps: { onClick: isGoButton ? instance.goToActionOrMonster : instance.discardQuest },
                return: { stateNode: instance, memoizedProps: instance.props, return: null }
            }
        }
    };
    const gamePage = { state: { characterQuestMap: new Map(quests.map((quest, index) => [index, quest])) } };
    const { handleTaskGoClick } = loadFunctionsFromScript(
        scriptPath, ['findTaskGoComponent', 'getSameTaskRemaining', 'handleTaskGoClick'],
        `const settingsMap = { taskMergeRemaining: { isTrue: ${isEnabled} } };
        const findGamePageComponent = () => globalThis.testGamePage;`
    );
    globalThis.testGamePage = gamePage;
    let isStopped = false;
    handleTaskGoClick({
        target: { closest: () => button }, preventDefault() {}, stopPropagation() { isStopped = true; }
    });
    delete globalThis.testGamePage;
    return { calls, isStopped };
}

test('相同動作的任務：帶入剩餘總和，不同動作與已完成的不算', () => {
    const { calls, isStopped } = clickTaskButton([
        createQuest({ goalCount: 100, currentCount: 30 }),
        createQuest({ goalCount: 250, currentCount: 0 }),
        createQuest({ actionHrid: '/actions/foraging/egg', goalCount: 999 }),
        createQuest({ goalCount: 50, currentCount: 50, status: '/quest_status/completed' })
    ]);
    assert.deepEqual(calls, [['action', '/actions/milking/cow', 320]]);
    assert.equal(isStopped, true);
});

test('相同怪物的任務也會加總，不同怪物不算', () => {
    const { calls } = clickTaskButton([
        createMonsterQuest('/monsters/fly', { currentCount: 40 }),
        createMonsterQuest('/monsters/fly', { goalCount: 80 }),
        createMonsterQuest('/monsters/rat')
    ]);
    assert.deepEqual(calls, [['monster', '/monsters/fly', 140]]);
});

test('沒有重複任務、點其他按鈕、關閉設定時，都交回遊戲處理', () => {
    const duplicated = [createQuest(), createQuest()];
    for (const result of [
        clickTaskButton([createQuest(), createMonsterQuest('/monsters/fly')]),
        clickTaskButton(duplicated, { isGoButton: false }),
        clickTaskButton(duplicated, { isEnabled: false })
    ]) assert.deepEqual(result, { calls: [], isStopped: false });
});
