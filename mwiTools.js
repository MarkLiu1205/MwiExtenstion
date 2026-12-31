// ==UserScript==
// @name         MWITools
// @namespace    http://tampermonkey.net/
// @version      25.13
// @description  Tools for MilkyWayIdle. Shows total action time. Shows market prices. Shows action number quick inputs. Shows how many actions are needed to reach certain skill level. Shows skill exp percentages. Shows total networth. Shows combat summary. Shows combat maps index. Shows item level on item icons. Shows how many ability books are needed to reach certain level. Shows market equipment filters.
// @author       bot7420, shykai
// @license      CC-BY-NC-SA-4.0
// @match        https://www.milkywayidle.com/*
// @match        https://test.milkywayidle.com/*
// @match        https://www.milkywayidlecn.com/*
// @match        https://amvoidguy.github.io/MWICombatSimulatorTest/*
// @match        https://shykai.github.io/MWICombatSimulatorTest/dist/*
// @match        https://mooneycalc.netlify.app/*
// @grant        GM_addStyle
// @grant        GM.xmlHttpRequest
// @grant        GM_xmlhttpRequest
// @grant        GM_notification
// @grant        GM_getValue
// @grant        GM_setValue
// @require      https://cdnjs.cloudflare.com/ajax/libs/mathjs/12.4.2/math.js
// @require      https://cdn.jsdelivr.net/npm/chart.js@3.7.0/dist/chart.min.js
// @require      https://cdn.jsdelivr.net/npm/chartjs-plugin-datalabels@2.0.0/dist/chartjs-plugin-datalabels.min.js
// @downloadURL https://update.greasyfork.org/scripts/494467/MWITools.user.js
// @updateURL https://update.greasyfork.org/scripts/494467/MWITools.meta.js
// ==/UserScript==

/*
    Steam客户端玩家还需要额外安装兼容插件。

    MilkyWayIdle Steam game client players should also install this script:
    https://raw.githubusercontent.com/YangLeda/Userscripts-For-MilkyWayIdle/refs/heads/main/MWITools%20addon%20for%20Steam%20version.js
*/

/*
    【遇到MWITools插件有问题时的解决方法】

    请先务必排查以下问题：
    1. 你的MWITools插件已更新至最新版（greasyfork网站有可能被墙，请开梯子更新；或者到QQ群文件里下载后手动导入或复制粘贴代码）；
    2. 你没有重复安装插件（有的人装了新版本插件，但还有个旧版本的没有删除，在同时运行；或者有的人在同一个浏览器里装了两个油猴类浏览器插件）；
    3. 安装或更新完插件后，以及在游戏设置里切换过语言后，必须刷新游戏网页；
    4. 请在电脑上、使用最新版本Chrome浏览器、使用最新版本TamperMonkey（油猴）插件尝试（作者精力有限，做不到逐个适配各种环境、为每个人定位环境问题，
       遇到问题时请优先使用上述主流环境。如果你一定要使用旧版本或其它品牌的浏览器或油猴插件，遇到问题请优先自行摸索如何解决，作者很可能无法解决你的问题。
       手机使用问题很多，作者不定位手机上问题。问问群友用什么浏览器好使，多换几个浏览器试试。苹果手机建议尝试focus浏览器。）。

    如果仍有问题，请私聊作者具体问题是什么、复现问题的具体步骤、最好附带截图；
    与网络有关的问题，右上角红字显示无法从API更新市场数据时，点击红字查看错误信息，截图发给作者；
    报错日志是定位问题的快速甚至唯一方法，请打开浏览器开发者工具查看终端，刷新游戏网页，复现遇到的问题，截图发给作者。
*/

(() => {
    "use strict";

    const THOUSAND_SEPERATOR = new Intl.NumberFormat().format(1111).replaceAll("1", "").at(0) || "";
    const DECIMAL_SEPERATOR = new Intl.NumberFormat().format(1.1).replaceAll("1", "").at(0);

    const isZHInGameSetting = localStorage.getItem("i18nextLng")?.toLowerCase()?.startsWith("zh"); // 获取游戏内设置语言
    let isZH = isZHInGameSetting; // MWITools 本身显示的语言默认由游戏内设置语言决定

    /* 自定义插件字体颜色 */
    /* 找颜色自行网上搜索"CSS颜色" */
    /* 可以是颜色名称，比如"red"；也可以是颜色Hex，比如"#ED694D" */
    // Customization
    let SCRIPT_COLOR_MAIN = "green"; // 脚本主要字体颜色
    let SCRIPT_COLOR_TOOLTIP = "darkgreen"; // 物品悬浮窗的字体颜色
    const SCRIPT_COLOR_ALERT = "red"; // 警告字体颜色

    console.log(window.location.href);
    const MARKET_API_URL = window.location.href.includes("milkywayidle.com")
        ? "https://www.milkywayidle.com/game_data/marketplace.json"
        : "https://www.milkywayidlecn.com/game_data/marketplace.json";

    let settingsMap = {
        useOrangeAsMainColor: {
            id: "useOrangeAsMainColor",
            desc: isZH ? "使用橙色字體" : "Use orange as the main color for the script.",
            isTrue: true,
        },
        displayCapMM: {
            id: "displayCapMM",
            desc: isZH ? "限制最高支持M量級（之前最高B量級）" : "Values are capped at the million level, which used to be billion.",
            isTrue: false,
        },
        totalActionTime: {
            id: "totalActionTime",
            desc: isZH
                ? "左上角顯示：當前動作預計總耗時、預計何時完成"
                : "Top left: Estimated total time of the current action, estimated complete time.",
            isTrue: true,
        },
        actionPanel_totalTime: {
            id: "actionPanel_totalTime",
            desc: isZH
                ? "動作面板顯示：動作預計總耗時、到多少級還需做多少次、每小時經驗"
                : "Action panel: Estimated total time of the action, times needed to reach a target skill level, exp/hour.",
            isTrue: true,
        },
        actionPanel_totalTime_quickInputs: {
            id: "actionPanel_totalTime_quickInputs",
            desc: isZH ? "動作面板顯示：快速輸入次數 [依賴上一項]" : "Action panel: Quick input numbers. [Depends on the previous selection]",
            isTrue: true,
        },
        actionPanel_foragingTotal: {
            id: "actionPanel_foragingTotal",
            desc: isZH
                ? "動作面板顯示：採摘綜合圖顯示綜合收益 [依賴上一項]"
                : "Action panel: Overall profit of the foraging maps with multiple outcomes. [Depends on the previous selection]",
            isTrue: true,
        },
        networth: {
            id: "networth",
            desc: isZH
                ? "右上角顯示：流動資產(+2及以上物品按強化模擬成本計算)"
                : "Top right: Current assets (Items with at least 2 enhancement levels are valued by enchancing simulator).",
            isTrue: true,
        },
        invWorth: {
            id: "invWorth",
            desc: isZH
                ? "倉庫搜索欄下方顯示：倉庫和戰力總結 [依賴上一項]"
                : "Below inventory search bar: Inventory and character summery. [Depends on the previous selection]",
            isTrue: true,
        },
        invSort: {
            id: "invSort",
            desc: isZH ? "倉庫顯示：倉庫物品排序 [依賴上一項]" : "Inventory: Sort inventory items. [Depends on the previous selection]",
            isTrue: true,
        },
        assetHistory: {
            id: "assetHistory",
            desc: isZH
                ? "倉庫總結顯示：每日資產盈虧、近 7 日平均與歷史紀錄 [依賴倉庫和戰力總結]"
                : "Inventory summary: Daily asset change, 7-day average and history. [Depends on inventory summary]",
            isTrue: true,
        },
        includeCowbellsInAssets: {
            id: "includeCowbellsInAssets",
            desc: isZH ? "總資產計入牛鈴（以 10 個牛鈴袋價格 ÷ 10 估價）" : "Include cowbells in total assets (valued at bag of 10 price / 10).",
            isTrue: false,
        },
        includeDungeonTokensInAssets: {
            id: "includeDungeonTokensInAssets",
            desc: isZH ? "總資產計入地下城代幣（以地下城商店最划算的兌換估價）" : "Include dungeon tokens in total assets (valued by the best dungeon shop trade).",
            isTrue: true,
        },
        includeTaskTokensInAssets: {
            id: "includeTaskTokensInAssets",
            desc: isZH ? "總資產計入任務代幣（以任務商店最划算的兌換估價）" : "Include task tokens in total assets (valued by the best task shop trade).",
            isTrue: false,
        },
        profileBuildScore: {
            id: "profileBuildScore",
            desc: isZH ? "人物面板顯示：戰力分" : "Profile panel: Build score.",
            isTrue: true,
        },
        itemTooltip_prices: {
            id: "itemTooltip_prices",
            desc: isZH ? "物品懸浮窗顯示：24小時市場均價" : "Item tooltip: 24 hours average market price.",
            isTrue: true,
        },
        itemTooltip_profit: {
            id: "itemTooltip_profit",
            desc: isZH
                ? "物品懸浮窗顯示：生產成本和利潤計算 [依賴上一項]"
                : "Item tooltip: Production cost and profit. [Depends on the previous selection]",
            isTrue: true,
        },
        showConsumTips: {
            id: "showConsumTips",
            desc: isZH
                ? "物品懸浮窗顯示：消耗品回血回魔速度、回覆性價比、每天最多消耗數量"
                : "Item tooltip: HP/MP consumables restore speed, cost performance, max cost per day.",
            isTrue: true,
        },
        lootChestEstimate: {
            id: "lootChestEstimate",
            desc: isZH ? "物品懸浮窗顯示：寶箱開箱期望價值（產物扣市場稅、扣鑰匙）" : "Item tooltip: Expected value of opening a chest (after tax and key).",
            isTrue: true,
        },
        lootSellAtAsk: {
            id: "lootSellAtAsk",
            desc: isZH
                ? "寶箱期望：產物以賣單掛價估值；關閉則以買單價立即賣出 [依賴上一項]"
                : "Chest value: Value outputs at ask (listing); off = sell to bid now. [Depends on the previous selection]",
            isTrue: false,
        },
        inventoryMarketDoubleClick: {
            id: "inventoryMarketDoubleClick",
            desc: isZH ? "倉庫：雙擊可交易物品，直接打開它的市場頁" : "Inventory: Double-click a tradable item to open its market page.",
            isTrue: true,
        },
        inventoryLootOpenAll: {
            id: "inventoryLootOpenAll",
            desc: isZH ? "倉庫：右鍵寶箱一次開完全部（遊戲原本右鍵只開 1 個）" : "Inventory: Right-click a chest to open all of them (game default opens 1).",
            isTrue: false,
        },
        networkAlert: {
            id: "networkAlert",
            desc: isZH ? "右上角顯示：無法聯網更新市場數據時，紅字警告" : "Top right: Alert message when market price data can not be fetched.",
            isTrue: true,
        },
        expPercentage: {
            id: "expPercentage",
            desc: isZH ? "左側欄顯示：技能經驗百分比" : "Left sidebar: Percentages of exp of the skill levels.",
            isTrue: true,
        },
        battlePanel: {
            id: "battlePanel",
            desc: isZH
                ? "戰鬥總結面板（戰鬥時點擊玩家頭像）顯示：平均每小時戰鬥次數、收入、經驗"
                : "Battle info panel(click on player avatar during combat): Encounters/hour, revenue, exp.",
            isTrue: true,
        },
        itemIconLevel: {
            id: "itemIconLevel",
            desc: isZH ? "裝備圖標右上角顯示：裝備等級" : "Top right corner of equipment icons: Equipment level.",
            isTrue: true,
        },
        showsKeyInfoInIcon: {
            id: "showsKeyInfoInIcon",
            desc: isZH
                ? "鑰匙和鑰匙碎片圖標右上角顯示：對應的地圖序號 [依賴上一項]"
                : "Top right corner of key/fragment icons: Corresponding combat zone index number. [Depends on the previous selection]",
            isTrue: true,
        },
        marketFilter: {
            id: "marketFilter",
            desc: isZH ? "市場頁面顯示：裝備按等級、職業、部位篩選" : "Marketplace: Filter by equipment level, class, slot.",
            isTrue: true,
        },
        taskMapIndex: {
            id: "taskMapIndex",
            desc: isZH ? "任務頁面顯示：目標戰鬥地圖序號" : "Tasks page: Combat zone index number.",
            isTrue: true,
        },
        taskMergeRemaining: {
            id: "taskMergeRemaining",
            desc: isZH ? "任務頁面：按「前往」時，自動帶入所有相同任務的剩餘次數總和" : "Tasks page: \"Go\" fills in the combined remaining count of all identical tasks.",
            isTrue: true,
        },
        mapIndex: {
            id: "mapIndex",
            desc: isZH ? "戰鬥地圖選擇頁面顯示：地圖序號" : "Combat zones page: Combat zone index number.",
            isTrue: true,
        },
        skillbook: {
            id: "skillbook",
            desc: isZH
                ? "技能書的物品詞典面板顯示：到多少級還需要多少本技能書"
                : "Item dictionary of skill books: Number of books needed to reach target skill level.",
            isTrue: true,
        },
        ThirdPartyLinks: {
            id: "ThirdPartyLinks",
            desc: isZH ? "左側菜單欄顯示：第三方工具網站鏈接、腳本設置鏈接" : "Left sidebar: Links to 3rd-party websites, script settings.",
            isTrue: true,
        },
        actionQueue: {
            id: "actionQueue",
            desc: isZH
                ? "上方動作隊列菜單顯示：隊列中每個動作預計總時間、到何時完成"
                : "Queued actions panel at the top: Estimated total time and complete time of each queued action.",
            isTrue: true,
        },
        enhanceSim: {
            id: "enhanceSim",
            desc: isZH
                ? "帶強化等級的裝備的懸浮菜單顯示：強化模擬計算"
                : "Tooltip of equipment with enhancement level: Enhancing simulator calculations.",
            isTrue: true,
        },
        checkEquipment: {
            id: "checkEquipment",
            desc: isZH
                ? "頁面上方顯示：戰鬥時穿了生產裝備，或者生產時沒有穿對應的生產裝備而倉庫裡有，紅字警告"
                : "Top: Alert message when combating with production equipments equipted, or producing when there are unequipted corresponding production equipment in the inventory.",
            isTrue: true,
        },
        notifiEmptyAction: {
            id: "notifiEmptyAction",
            desc: isZH
                ? "彈窗通知：正在空閒（遊戲網頁打開時才有效）"
                : "Browser notification: Action queue is empty. (Works only when the game page is open.)",
            isTrue: false,
        },
        fillMarketOrderPrice: {
            id: "fillMarketOrderPrice",
            desc: isZH
                ? "發佈市場訂單時自動填寫為最小壓價"
                : "Automatically input price with the smallest increasement/decreasement when posting marketplace bid/sell orders.",
            isTrue: true,
        },
        showDamage: {
            id: "showDamage",
            desc: isZH ? "戰鬥時，人物頭像下方顯示：傷害統計數字" : "Bottom of player avatar during combat: DPS.",
            isTrue: true,
        },
        showDamageGraph: {
            id: "showDamageGraph",
            desc: isZH
                ? "戰鬥時，懸浮窗顯示：傷害統計圖表 [依賴上一項]"
                : "Floating window during combat: DPS chart. [Depends on the previous selection]",
            isTrue: true,
        },
        damageGraphTransparentBackground: {
            id: "damageGraphTransparentBackground",
            desc: isZH ? "傷害統計圖表背景透明 [依賴上一項]" : "DPS chart transparent and blur background. [Depends on the previous selection]",
            isTrue: true,
        },
        forceMWIToolsDisplayZH: {
            id: "forceMWIToolsDisplayZH",
            desc: isZH ? "MWITools本身強制顯示中文 MWITools always in Chinese" : "MWITools本身強制顯示中文 MWITools always in Chinese",
            isTrue: false,
        },
        // @@LOCAL_FEATURE_SETTINGS@@
    };
    readSettings();

    // 非游戏网站
    if (document.URL.includes("amvoidguy.github.io") || document.URL.includes("shykai.github.io/MWICombatSimulatorTest/")) {
        addImportButtonForAmvoidguy();
        observeResultsForAmvoidguy();
        return;
    } else if (document.URL.includes("shykai.github.io/mwisim")) {
        addImportButtonFor9Battles();
        observeResultsForAmvoidguy();
        return;
    } else if (document.URL.includes("mooneycalc.netlify.app")) {
        addImportButtonForMooneycalc();
        return;
    }

    /* 官方汉化 */
    // /static/js/main.9972e69d.chunk.js
    const ZHItemNames = {
        "/items/coin": "\u91d1\u5e01",
        "/items/task_token": "\u4efb\u52a1\u4ee3\u5e01",
        "/items/labyrinth_token": "\u8ff7\u5bab\u4ee3\u5e01",
        "/items/chimerical_token": "\u5947\u5e7b\u4ee3\u5e01",
        "/items/sinister_token": "\u9634\u68ee\u4ee3\u5e01",
        "/items/enchanted_token": "\u79d8\u6cd5\u4ee3\u5e01",
        "/items/pirate_token": "\u6d77\u76d7\u4ee3\u5e01",
        "/items/cowbell": "\u725b\u94c3",
        "/items/bag_of_10_cowbells": "\u725b\u94c3\u888b (10\u4e2a)",
        "/items/purples_gift": "\u5c0f\u7d2b\u725b\u7684\u793c\u7269",
        "/items/small_meteorite_cache": "\u5c0f\u9668\u77f3\u8231",
        "/items/medium_meteorite_cache": "\u4e2d\u9668\u77f3\u8231",
        "/items/large_meteorite_cache": "\u5927\u9668\u77f3\u8231",
        "/items/small_artisans_crate": "\u5c0f\u5de5\u5320\u5323",
        "/items/medium_artisans_crate": "\u4e2d\u5de5\u5320\u5323",
        "/items/large_artisans_crate": "\u5927\u5de5\u5320\u5323",
        "/items/small_treasure_chest": "\u5c0f\u5b9d\u7bb1",
        "/items/medium_treasure_chest": "\u4e2d\u5b9d\u7bb1",
        "/items/large_treasure_chest": "\u5927\u5b9d\u7bb1",
        "/items/chimerical_chest": "\u5947\u5e7b\u5b9d\u7bb1",
        "/items/chimerical_refinement_chest": "\u5947\u5e7b\u7cbe\u70bc\u5b9d\u7bb1",
        "/items/sinister_chest": "\u9634\u68ee\u5b9d\u7bb1",
        "/items/sinister_refinement_chest": "\u9634\u68ee\u7cbe\u70bc\u5b9d\u7bb1",
        "/items/enchanted_chest": "\u79d8\u6cd5\u5b9d\u7bb1",
        "/items/enchanted_refinement_chest": "\u79d8\u6cd5\u7cbe\u70bc\u5b9d\u7bb1",
        "/items/pirate_chest": "\u6d77\u76d7\u5b9d\u7bb1",
        "/items/pirate_refinement_chest": "\u6d77\u76d7\u7cbe\u70bc\u5b9d\u7bb1",
        "/items/purdoras_box_skilling": "\u7d2b\u591a\u62c9\u4e4b\u76d2\uff08\u751f\u6d3b\uff09",
        "/items/purdoras_box_combat": "\u7d2b\u591a\u62c9\u4e4b\u76d2\uff08\u6218\u6597\uff09",
        "/items/labyrinth_refinement_chest": "\u8ff7\u5bab\u7cbe\u70bc\u5b9d\u7bb1",
        "/items/seal_of_gathering": "\u91c7\u96c6\u5377\u8f74",
        "/items/seal_of_gourmet": "\u7f8e\u98df\u5377\u8f74",
        "/items/seal_of_processing": "\u52a0\u5de5\u5377\u8f74",
        "/items/seal_of_efficiency": "\u6548\u7387\u5377\u8f74",
        "/items/seal_of_action_speed": "\u884c\u52a8\u901f\u5ea6\u5377\u8f74",
        "/items/seal_of_combat_drop": "\u6218\u6597\u6389\u843d\u5377\u8f74",
        "/items/seal_of_attack_speed": "\u653b\u51fb\u901f\u5ea6\u5377\u8f74",
        "/items/seal_of_cast_speed": "\u65bd\u6cd5\u901f\u5ea6\u5377\u8f74",
        "/items/seal_of_damage": "\u4f24\u5bb3\u5377\u8f74",
        "/items/seal_of_critical_rate": "\u66b4\u51fb\u7387\u5377\u8f74",
        "/items/seal_of_wisdom": "\u7ecf\u9a8c\u5377\u8f74",
        "/items/seal_of_rare_find": "\u7a00\u6709\u53d1\u73b0\u5377\u8f74",
        "/items/blue_key_fragment": "\u84dd\u8272\u94a5\u5319\u788e\u7247",
        "/items/green_key_fragment": "\u7eff\u8272\u94a5\u5319\u788e\u7247",
        "/items/purple_key_fragment": "\u7d2b\u8272\u94a5\u5319\u788e\u7247",
        "/items/white_key_fragment": "\u767d\u8272\u94a5\u5319\u788e\u7247",
        "/items/orange_key_fragment": "\u6a59\u8272\u94a5\u5319\u788e\u7247",
        "/items/brown_key_fragment": "\u68d5\u8272\u94a5\u5319\u788e\u7247",
        "/items/stone_key_fragment": "\u77f3\u5934\u94a5\u5319\u788e\u7247",
        "/items/dark_key_fragment": "\u9ed1\u6697\u94a5\u5319\u788e\u7247",
        "/items/burning_key_fragment": "\u71c3\u70e7\u94a5\u5319\u788e\u7247",
        "/items/chimerical_entry_key": "\u5947\u5e7b\u94a5\u5319",
        "/items/chimerical_chest_key": "\u5947\u5e7b\u5b9d\u7bb1\u94a5\u5319",
        "/items/sinister_entry_key": "\u9634\u68ee\u94a5\u5319",
        "/items/sinister_chest_key": "\u9634\u68ee\u5b9d\u7bb1\u94a5\u5319",
        "/items/enchanted_entry_key": "\u79d8\u6cd5\u94a5\u5319",
        "/items/enchanted_chest_key": "\u79d8\u6cd5\u5b9d\u7bb1\u94a5\u5319",
        "/items/pirate_entry_key": "\u6d77\u76d7\u94a5\u5319",
        "/items/pirate_chest_key": "\u6d77\u76d7\u5b9d\u7bb1\u94a5\u5319",
        "/items/donut": "\u751c\u751c\u5708",
        "/items/blueberry_donut": "\u84dd\u8393\u751c\u751c\u5708",
        "/items/blackberry_donut": "\u9ed1\u8393\u751c\u751c\u5708",
        "/items/strawberry_donut": "\u8349\u8393\u751c\u751c\u5708",
        "/items/mooberry_donut": "\u54de\u8393\u751c\u751c\u5708",
        "/items/marsberry_donut": "\u706b\u661f\u8393\u751c\u751c\u5708",
        "/items/spaceberry_donut": "\u592a\u7a7a\u8393\u751c\u751c\u5708",
        "/items/cupcake": "\u7eb8\u676f\u86cb\u7cd5",
        "/items/blueberry_cake": "\u84dd\u8393\u86cb\u7cd5",
        "/items/blackberry_cake": "\u9ed1\u8393\u86cb\u7cd5",
        "/items/strawberry_cake": "\u8349\u8393\u86cb\u7cd5",
        "/items/mooberry_cake": "\u54de\u8393\u86cb\u7cd5",
        "/items/marsberry_cake": "\u706b\u661f\u8393\u86cb\u7cd5",
        "/items/spaceberry_cake": "\u592a\u7a7a\u8393\u86cb\u7cd5",
        "/items/gummy": "\u8f6f\u7cd6",
        "/items/apple_gummy": "\u82f9\u679c\u8f6f\u7cd6",
        "/items/orange_gummy": "\u6a59\u5b50\u8f6f\u7cd6",
        "/items/plum_gummy": "\u674e\u5b50\u8f6f\u7cd6",
        "/items/peach_gummy": "\u6843\u5b50\u8f6f\u7cd6",
        "/items/dragon_fruit_gummy": "\u706b\u9f99\u679c\u8f6f\u7cd6",
        "/items/star_fruit_gummy": "\u6768\u6843\u8f6f\u7cd6",
        "/items/yogurt": "\u9178\u5976",
        "/items/apple_yogurt": "\u82f9\u679c\u9178\u5976",
        "/items/orange_yogurt": "\u6a59\u5b50\u9178\u5976",
        "/items/plum_yogurt": "\u674e\u5b50\u9178\u5976",
        "/items/peach_yogurt": "\u6843\u5b50\u9178\u5976",
        "/items/dragon_fruit_yogurt": "\u706b\u9f99\u679c\u9178\u5976",
        "/items/star_fruit_yogurt": "\u6768\u6843\u9178\u5976",
        "/items/milking_tea": "\u6324\u5976\u8336",
        "/items/foraging_tea": "\u91c7\u6458\u8336",
        "/items/woodcutting_tea": "\u4f10\u6728\u8336",
        "/items/cooking_tea": "\u70f9\u996a\u8336",
        "/items/brewing_tea": "\u51b2\u6ce1\u8336",
        "/items/alchemy_tea": "\u70bc\u91d1\u8336",
        "/items/enhancing_tea": "\u5f3a\u5316\u8336",
        "/items/cheesesmithing_tea": "\u5976\u916a\u953b\u9020\u8336",
        "/items/crafting_tea": "\u5236\u4f5c\u8336",
        "/items/tailoring_tea": "\u7f1d\u7eab\u8336",
        "/items/super_milking_tea": "\u8d85\u7ea7\u6324\u5976\u8336",
        "/items/super_foraging_tea": "\u8d85\u7ea7\u91c7\u6458\u8336",
        "/items/super_woodcutting_tea": "\u8d85\u7ea7\u4f10\u6728\u8336",
        "/items/super_cooking_tea": "\u8d85\u7ea7\u70f9\u996a\u8336",
        "/items/super_brewing_tea": "\u8d85\u7ea7\u51b2\u6ce1\u8336",
        "/items/super_alchemy_tea": "\u8d85\u7ea7\u70bc\u91d1\u8336",
        "/items/super_enhancing_tea": "\u8d85\u7ea7\u5f3a\u5316\u8336",
        "/items/super_cheesesmithing_tea": "\u8d85\u7ea7\u5976\u916a\u953b\u9020\u8336",
        "/items/super_crafting_tea": "\u8d85\u7ea7\u5236\u4f5c\u8336",
        "/items/super_tailoring_tea": "\u8d85\u7ea7\u7f1d\u7eab\u8336",
        "/items/ultra_milking_tea": "\u7a76\u6781\u6324\u5976\u8336",
        "/items/ultra_foraging_tea": "\u7a76\u6781\u91c7\u6458\u8336",
        "/items/ultra_woodcutting_tea": "\u7a76\u6781\u4f10\u6728\u8336",
        "/items/ultra_cooking_tea": "\u7a76\u6781\u70f9\u996a\u8336",
        "/items/ultra_brewing_tea": "\u7a76\u6781\u51b2\u6ce1\u8336",
        "/items/ultra_alchemy_tea": "\u7a76\u6781\u70bc\u91d1\u8336",
        "/items/ultra_enhancing_tea": "\u7a76\u6781\u5f3a\u5316\u8336",
        "/items/ultra_cheesesmithing_tea": "\u7a76\u6781\u5976\u916a\u953b\u9020\u8336",
        "/items/ultra_crafting_tea": "\u7a76\u6781\u5236\u4f5c\u8336",
        "/items/ultra_tailoring_tea": "\u7a76\u6781\u7f1d\u7eab\u8336",
        "/items/gathering_tea": "\u91c7\u96c6\u8336",
        "/items/gourmet_tea": "\u7f8e\u98df\u8336",
        "/items/wisdom_tea": "\u7ecf\u9a8c\u8336",
        "/items/processing_tea": "\u52a0\u5de5\u8336",
        "/items/efficiency_tea": "\u6548\u7387\u8336",
        "/items/artisan_tea": "\u5de5\u5320\u8336",
        "/items/catalytic_tea": "\u50ac\u5316\u8336",
        "/items/blessed_tea": "\u798f\u6c14\u8336",
        "/items/stamina_coffee": "\u8010\u529b\u5496\u5561",
        "/items/intelligence_coffee": "\u667a\u529b\u5496\u5561",
        "/items/defense_coffee": "\u9632\u5fa1\u5496\u5561",
        "/items/attack_coffee": "\u653b\u51fb\u5496\u5561",
        "/items/melee_coffee": "\u8fd1\u6218\u5496\u5561",
        "/items/ranged_coffee": "\u8fdc\u7a0b\u5496\u5561",
        "/items/magic_coffee": "\u9b54\u6cd5\u5496\u5561",
        "/items/super_stamina_coffee": "\u8d85\u7ea7\u8010\u529b\u5496\u5561",
        "/items/super_intelligence_coffee": "\u8d85\u7ea7\u667a\u529b\u5496\u5561",
        "/items/super_defense_coffee": "\u8d85\u7ea7\u9632\u5fa1\u5496\u5561",
        "/items/super_attack_coffee": "\u8d85\u7ea7\u653b\u51fb\u5496\u5561",
        "/items/super_melee_coffee": "\u8d85\u7ea7\u8fd1\u6218\u5496\u5561",
        "/items/super_ranged_coffee": "\u8d85\u7ea7\u8fdc\u7a0b\u5496\u5561",
        "/items/super_magic_coffee": "\u8d85\u7ea7\u9b54\u6cd5\u5496\u5561",
        "/items/ultra_stamina_coffee": "\u7a76\u6781\u8010\u529b\u5496\u5561",
        "/items/ultra_intelligence_coffee": "\u7a76\u6781\u667a\u529b\u5496\u5561",
        "/items/ultra_defense_coffee": "\u7a76\u6781\u9632\u5fa1\u5496\u5561",
        "/items/ultra_attack_coffee": "\u7a76\u6781\u653b\u51fb\u5496\u5561",
        "/items/ultra_melee_coffee": "\u7a76\u6781\u8fd1\u6218\u5496\u5561",
        "/items/ultra_ranged_coffee": "\u7a76\u6781\u8fdc\u7a0b\u5496\u5561",
        "/items/ultra_magic_coffee": "\u7a76\u6781\u9b54\u6cd5\u5496\u5561",
        "/items/wisdom_coffee": "\u7ecf\u9a8c\u5496\u5561",
        "/items/lucky_coffee": "\u5e78\u8fd0\u5496\u5561",
        "/items/swiftness_coffee": "\u8fc5\u6377\u5496\u5561",
        "/items/channeling_coffee": "\u541f\u5531\u5496\u5561",
        "/items/critical_coffee": "\u66b4\u51fb\u5496\u5561",
        "/items/poke": "\u7834\u80c6\u4e4b\u523a",
        "/items/impale": "\u900f\u9aa8\u4e4b\u523a",
        "/items/puncture": "\u7834\u7532\u4e4b\u523a",
        "/items/penetrating_strike": "\u8d2f\u5fc3\u4e4b\u523a",
        "/items/scratch": "\u722a\u5f71\u65a9",
        "/items/cleave": "\u5206\u88c2\u65a9",
        "/items/maim": "\u8840\u5203\u65a9",
        "/items/crippling_slash": "\u81f4\u6b8b\u65a9",
        "/items/smack": "\u91cd\u78be",
        "/items/sweep": "\u91cd\u626b",
        "/items/stunning_blow": "\u91cd\u9524",
        "/items/fracturing_impact": "\u788e\u88c2\u51b2\u51fb",
        "/items/shield_bash": "\u76fe\u51fb",
        "/items/quick_shot": "\u5feb\u901f\u5c04\u51fb",
        "/items/aqua_arrow": "\u6d41\u6c34\u7bad",
        "/items/flame_arrow": "\u70c8\u7130\u7bad",
        "/items/rain_of_arrows": "\u7bad\u96e8",
        "/items/silencing_shot": "\u6c89\u9ed8\u4e4b\u7bad",
        "/items/steady_shot": "\u7a33\u5b9a\u5c04\u51fb",
        "/items/pestilent_shot": "\u75ab\u75c5\u5c04\u51fb",
        "/items/penetrating_shot": "\u8d2f\u7a7f\u5c04\u51fb",
        "/items/water_strike": "\u6d41\u6c34\u51b2\u51fb",
        "/items/ice_spear": "\u51b0\u67aa\u672f",
        "/items/frost_surge": "\u51b0\u971c\u7206\u88c2",
        "/items/mana_spring": "\u6cd5\u529b\u55b7\u6cc9",
        "/items/entangle": "\u7f20\u7ed5",
        "/items/toxic_pollen": "\u5267\u6bd2\u7c89\u5c18",
        "/items/natures_veil": "\u81ea\u7136\u83cc\u5e55",
        "/items/life_drain": "\u751f\u547d\u5438\u53d6",
        "/items/fireball": "\u706b\u7403",
        "/items/flame_blast": "\u7194\u5ca9\u7206\u88c2",
        "/items/firestorm": "\u706b\u7130\u98ce\u66b4",
        "/items/smoke_burst": "\u70df\u7206\u706d\u5f71",
        "/items/minor_heal": "\u521d\u7ea7\u81ea\u6108\u672f",
        "/items/heal": "\u81ea\u6108\u672f",
        "/items/quick_aid": "\u5feb\u901f\u6cbb\u7597\u672f",
        "/items/rejuvenate": "\u7fa4\u4f53\u6cbb\u7597\u672f",
        "/items/taunt": "\u5632\u8bbd",
        "/items/provoke": "\u6311\u8845",
        "/items/toughness": "\u575a\u97e7",
        "/items/elusiveness": "\u95ea\u907f",
        "/items/precision": "\u7cbe\u786e",
        "/items/berserk": "\u72c2\u66b4",
        "/items/elemental_affinity": "\u5143\u7d20\u589e\u5e45",
        "/items/frenzy": "\u72c2\u901f",
        "/items/spike_shell": "\u5c16\u523a\u9632\u62a4",
        "/items/retribution": "\u60e9\u6212",
        "/items/vampirism": "\u5438\u8840",
        "/items/revive": "\u590d\u6d3b",
        "/items/insanity": "\u75af\u72c2",
        "/items/invincible": "\u65e0\u654c",
        "/items/speed_aura": "\u901f\u5ea6\u5149\u73af",
        "/items/guardian_aura": "\u5b88\u62a4\u5149\u73af",
        "/items/fierce_aura": "\u7269\u7406\u5149\u73af",
        "/items/critical_aura": "\u66b4\u51fb\u5149\u73af",
        "/items/mystic_aura": "\u5143\u7d20\u5149\u73af",
        "/items/gobo_stabber": "\u54e5\u5e03\u6797\u957f\u5251",
        "/items/gobo_slasher": "\u54e5\u5e03\u6797\u5173\u5200",
        "/items/gobo_smasher": "\u54e5\u5e03\u6797\u72fc\u7259\u68d2",
        "/items/spiked_bulwark": "\u5c16\u523a\u91cd\u76fe",
        "/items/werewolf_slasher": "\u72fc\u4eba\u5173\u5200",
        "/items/griffin_bulwark": "\u72ee\u9e6b\u91cd\u76fe",
        "/items/griffin_bulwark_refined": "\u72ee\u9e6b\u91cd\u76fe \u2605",
        "/items/gobo_shooter": "\u54e5\u5e03\u6797\u5f39\u5f13",
        "/items/vampiric_bow": "\u5438\u8840\u5f13",
        "/items/cursed_bow": "\u5492\u6028\u4e4b\u5f13",
        "/items/cursed_bow_refined": "\u5492\u6028\u4e4b\u5f13 \u2605",
        "/items/gobo_boomstick": "\u54e5\u5e03\u6797\u706b\u68cd",
        "/items/cheese_bulwark": "\u5976\u916a\u91cd\u76fe",
        "/items/verdant_bulwark": "\u7fe0\u7eff\u91cd\u76fe",
        "/items/azure_bulwark": "\u851a\u84dd\u91cd\u76fe",
        "/items/burble_bulwark": "\u6df1\u7d2b\u91cd\u76fe",
        "/items/crimson_bulwark": "\u7edb\u7ea2\u91cd\u76fe",
        "/items/rainbow_bulwark": "\u5f69\u8679\u91cd\u76fe",
        "/items/holy_bulwark": "\u795e\u5723\u91cd\u76fe",
        "/items/wooden_bow": "\u6728\u5f13",
        "/items/birch_bow": "\u6866\u6728\u5f13",
        "/items/cedar_bow": "\u96ea\u677e\u5f13",
        "/items/purpleheart_bow": "\u7d2b\u5fc3\u5f13",
        "/items/ginkgo_bow": "\u94f6\u674f\u5f13",
        "/items/redwood_bow": "\u7ea2\u6749\u5f13",
        "/items/arcane_bow": "\u795e\u79d8\u5f13",
        "/items/stalactite_spear": "\u77f3\u949f\u957f\u67aa",
        "/items/granite_bludgeon": "\u82b1\u5c97\u5ca9\u5927\u68d2",
        "/items/furious_spear": "\u72c2\u6012\u957f\u67aa",
        "/items/furious_spear_refined": "\u72c2\u6012\u957f\u67aa \u2605",
        "/items/regal_sword": "\u541b\u738b\u4e4b\u5251",
        "/items/regal_sword_refined": "\u541b\u738b\u4e4b\u5251 \u2605",
        "/items/chaotic_flail": "\u6df7\u6c8c\u8fde\u67b7",
        "/items/chaotic_flail_refined": "\u6df7\u6c8c\u8fde\u67b7 \u2605",
        "/items/soul_hunter_crossbow": "\u7075\u9b42\u730e\u624b\u5f29",
        "/items/sundering_crossbow": "\u88c2\u7a7a\u4e4b\u5f29",
        "/items/sundering_crossbow_refined": "\u88c2\u7a7a\u4e4b\u5f29 \u2605",
        "/items/frost_staff": "\u51b0\u971c\u6cd5\u6756",
        "/items/infernal_battlestaff": "\u70bc\u72f1\u6cd5\u6756",
        "/items/jackalope_staff": "\u9e7f\u89d2\u5154\u4e4b\u6756",
        "/items/rippling_trident": "\u6d9f\u6f2a\u4e09\u53c9\u621f",
        "/items/rippling_trident_refined": "\u6d9f\u6f2a\u4e09\u53c9\u621f \u2605",
        "/items/blooming_trident": "\u7efd\u653e\u4e09\u53c9\u621f",
        "/items/blooming_trident_refined": "\u7efd\u653e\u4e09\u53c9\u621f \u2605",
        "/items/blazing_trident": "\u70bd\u7130\u4e09\u53c9\u621f",
        "/items/blazing_trident_refined": "\u70bd\u7130\u4e09\u53c9\u621f \u2605",
        "/items/cheese_sword": "\u5976\u916a\u5251",
        "/items/verdant_sword": "\u7fe0\u7eff\u5251",
        "/items/azure_sword": "\u851a\u84dd\u5251",
        "/items/burble_sword": "\u6df1\u7d2b\u5251",
        "/items/crimson_sword": "\u7edb\u7ea2\u5251",
        "/items/rainbow_sword": "\u5f69\u8679\u5251",
        "/items/holy_sword": "\u795e\u5723\u5251",
        "/items/cheese_spear": "\u5976\u916a\u957f\u67aa",
        "/items/verdant_spear": "\u7fe0\u7eff\u957f\u67aa",
        "/items/azure_spear": "\u851a\u84dd\u957f\u67aa",
        "/items/burble_spear": "\u6df1\u7d2b\u957f\u67aa",
        "/items/crimson_spear": "\u7edb\u7ea2\u957f\u67aa",
        "/items/rainbow_spear": "\u5f69\u8679\u957f\u67aa",
        "/items/holy_spear": "\u795e\u5723\u957f\u67aa",
        "/items/cheese_mace": "\u5976\u916a\u9489\u5934\u9524",
        "/items/verdant_mace": "\u7fe0\u7eff\u9489\u5934\u9524",
        "/items/azure_mace": "\u851a\u84dd\u9489\u5934\u9524",
        "/items/burble_mace": "\u6df1\u7d2b\u9489\u5934\u9524",
        "/items/crimson_mace": "\u7edb\u7ea2\u9489\u5934\u9524",
        "/items/rainbow_mace": "\u5f69\u8679\u9489\u5934\u9524",
        "/items/holy_mace": "\u795e\u5723\u9489\u5934\u9524",
        "/items/wooden_crossbow": "\u6728\u5f29",
        "/items/birch_crossbow": "\u6866\u6728\u5f29",
        "/items/cedar_crossbow": "\u96ea\u677e\u5f29",
        "/items/purpleheart_crossbow": "\u7d2b\u5fc3\u5f29",
        "/items/ginkgo_crossbow": "\u94f6\u674f\u5f29",
        "/items/redwood_crossbow": "\u7ea2\u6749\u5f29",
        "/items/arcane_crossbow": "\u795e\u79d8\u5f29",
        "/items/wooden_water_staff": "\u6728\u5236\u6c34\u6cd5\u6756",
        "/items/birch_water_staff": "\u6866\u6728\u6c34\u6cd5\u6756",
        "/items/cedar_water_staff": "\u96ea\u677e\u6c34\u6cd5\u6756",
        "/items/purpleheart_water_staff": "\u7d2b\u5fc3\u6c34\u6cd5\u6756",
        "/items/ginkgo_water_staff": "\u94f6\u674f\u6c34\u6cd5\u6756",
        "/items/redwood_water_staff": "\u7ea2\u6749\u6c34\u6cd5\u6756",
        "/items/arcane_water_staff": "\u795e\u79d8\u6c34\u6cd5\u6756",
        "/items/wooden_nature_staff": "\u6728\u5236\u81ea\u7136\u6cd5\u6756",
        "/items/birch_nature_staff": "\u6866\u6728\u81ea\u7136\u6cd5\u6756",
        "/items/cedar_nature_staff": "\u96ea\u677e\u81ea\u7136\u6cd5\u6756",
        "/items/purpleheart_nature_staff": "\u7d2b\u5fc3\u81ea\u7136\u6cd5\u6756",
        "/items/ginkgo_nature_staff": "\u94f6\u674f\u81ea\u7136\u6cd5\u6756",
        "/items/redwood_nature_staff": "\u7ea2\u6749\u81ea\u7136\u6cd5\u6756",
        "/items/arcane_nature_staff": "\u795e\u79d8\u81ea\u7136\u6cd5\u6756",
        "/items/wooden_fire_staff": "\u6728\u5236\u706b\u6cd5\u6756",
        "/items/birch_fire_staff": "\u6866\u6728\u706b\u6cd5\u6756",
        "/items/cedar_fire_staff": "\u96ea\u677e\u706b\u6cd5\u6756",
        "/items/purpleheart_fire_staff": "\u7d2b\u5fc3\u706b\u6cd5\u6756",
        "/items/ginkgo_fire_staff": "\u94f6\u674f\u706b\u6cd5\u6756",
        "/items/redwood_fire_staff": "\u7ea2\u6749\u706b\u6cd5\u6756",
        "/items/arcane_fire_staff": "\u795e\u79d8\u706b\u6cd5\u6756",
        "/items/eye_watch": "\u638c\u4e0a\u76d1\u5de5",
        "/items/snake_fang_dirk": "\u86c7\u7259\u77ed\u5251",
        "/items/vision_shield": "\u89c6\u89c9\u76fe",
        "/items/gobo_defender": "\u54e5\u5e03\u6797\u9632\u5fa1\u8005",
        "/items/vampire_fang_dirk": "\u5438\u8840\u9b3c\u77ed\u5251",
        "/items/knights_aegis": "\u9a91\u58eb\u76fe",
        "/items/knights_aegis_refined": "\u9a91\u58eb\u76fe \u2605",
        "/items/treant_shield": "\u6811\u4eba\u76fe",
        "/items/manticore_shield": "\u874e\u72ee\u76fe",
        "/items/tome_of_healing": "\u6cbb\u7597\u4e4b\u4e66",
        "/items/tome_of_the_elements": "\u5143\u7d20\u4e4b\u4e66",
        "/items/watchful_relic": "\u8b66\u6212\u9057\u7269",
        "/items/bishops_codex": "\u4e3b\u6559\u6cd5\u5178",
        "/items/bishops_codex_refined": "\u4e3b\u6559\u6cd5\u5178 \u2605",
        "/items/cheese_buckler": "\u5976\u916a\u5706\u76fe",
        "/items/verdant_buckler": "\u7fe0\u7eff\u5706\u76fe",
        "/items/azure_buckler": "\u851a\u84dd\u5706\u76fe",
        "/items/burble_buckler": "\u6df1\u7d2b\u5706\u76fe",
        "/items/crimson_buckler": "\u7edb\u7ea2\u5706\u76fe",
        "/items/rainbow_buckler": "\u5f69\u8679\u5706\u76fe",
        "/items/holy_buckler": "\u795e\u5723\u5706\u76fe",
        "/items/wooden_shield": "\u6728\u76fe",
        "/items/birch_shield": "\u6866\u6728\u76fe",
        "/items/cedar_shield": "\u96ea\u677e\u76fe",
        "/items/purpleheart_shield": "\u7d2b\u5fc3\u76fe",
        "/items/ginkgo_shield": "\u94f6\u674f\u76fe",
        "/items/redwood_shield": "\u7ea2\u6749\u76fe",
        "/items/arcane_shield": "\u795e\u79d8\u76fe",
        "/items/gatherer_cape": "\u91c7\u96c6\u8005\u62ab\u98ce",
        "/items/gatherer_cape_refined": "\u91c7\u96c6\u8005\u62ab\u98ce \u2605",
        "/items/artificer_cape": "\u5de5\u5320\u62ab\u98ce",
        "/items/artificer_cape_refined": "\u5de5\u5320\u62ab\u98ce \u2605",
        "/items/culinary_cape": "\u53a8\u5e08\u62ab\u98ce",
        "/items/culinary_cape_refined": "\u53a8\u5e08\u62ab\u98ce \u2605",
        "/items/chance_cape": "\u673a\u7f18\u62ab\u98ce",
        "/items/chance_cape_refined": "\u673a\u7f18\u62ab\u98ce \u2605",
        "/items/sinister_cape": "\u9634\u68ee\u62ab\u98ce",
        "/items/sinister_cape_refined": "\u9634\u68ee\u62ab\u98ce \u2605",
        "/items/chimerical_quiver": "\u5947\u5e7b\u7bad\u888b",
        "/items/chimerical_quiver_refined": "\u5947\u5e7b\u7bad\u888b \u2605",
        "/items/enchanted_cloak": "\u79d8\u6cd5\u62ab\u98ce",
        "/items/enchanted_cloak_refined": "\u79d8\u6cd5\u62ab\u98ce \u2605",
        "/items/red_culinary_hat": "\u7ea2\u8272\u53a8\u5e08\u5e3d",
        "/items/snail_shell_helmet": "\u8717\u725b\u58f3\u5934\u76d4",
        "/items/vision_helmet": "\u89c6\u89c9\u5934\u76d4",
        "/items/fluffy_red_hat": "\u84ec\u677e\u7ea2\u5e3d\u5b50",
        "/items/corsair_helmet": "\u63a0\u593a\u8005\u5934\u76d4",
        "/items/corsair_helmet_refined": "\u63a0\u593a\u8005\u5934\u76d4 \u2605",
        "/items/acrobatic_hood": "\u6742\u6280\u5e08\u515c\u5e3d",
        "/items/acrobatic_hood_refined": "\u6742\u6280\u5e08\u515c\u5e3d \u2605",
        "/items/magicians_hat": "\u9b54\u672f\u5e08\u5e3d",
        "/items/magicians_hat_refined": "\u9b54\u672f\u5e08\u5e3d \u2605",
        "/items/cheese_helmet": "\u5976\u916a\u5934\u76d4",
        "/items/verdant_helmet": "\u7fe0\u7eff\u5934\u76d4",
        "/items/azure_helmet": "\u851a\u84dd\u5934\u76d4",
        "/items/burble_helmet": "\u6df1\u7d2b\u5934\u76d4",
        "/items/crimson_helmet": "\u7edb\u7ea2\u5934\u76d4",
        "/items/rainbow_helmet": "\u5f69\u8679\u5934\u76d4",
        "/items/holy_helmet": "\u795e\u5723\u5934\u76d4",
        "/items/rough_hood": "\u7c97\u7cd9\u515c\u5e3d",
        "/items/reptile_hood": "\u722c\u884c\u52a8\u7269\u515c\u5e3d",
        "/items/gobo_hood": "\u54e5\u5e03\u6797\u515c\u5e3d",
        "/items/beast_hood": "\u91ce\u517d\u515c\u5e3d",
        "/items/umbral_hood": "\u6697\u5f71\u515c\u5e3d",
        "/items/cotton_hat": "\u68c9\u5e3d",
        "/items/linen_hat": "\u4e9a\u9ebb\u5e3d",
        "/items/bamboo_hat": "\u7af9\u5e3d",
        "/items/silk_hat": "\u4e1d\u5e3d",
        "/items/radiant_hat": "\u5149\u8f89\u5e3d",
        "/items/dairyhands_top": "\u6324\u5976\u5de5\u4e0a\u8863",
        "/items/foragers_top": "\u91c7\u6458\u8005\u4e0a\u8863",
        "/items/lumberjacks_top": "\u4f10\u6728\u5de5\u4e0a\u8863",
        "/items/cheesemakers_top": "\u5976\u916a\u5e08\u4e0a\u8863",
        "/items/crafters_top": "\u5de5\u5320\u4e0a\u8863",
        "/items/tailors_top": "\u88c1\u7f1d\u4e0a\u8863",
        "/items/chefs_top": "\u53a8\u5e08\u4e0a\u8863",
        "/items/brewers_top": "\u996e\u54c1\u5e08\u4e0a\u8863",
        "/items/alchemists_top": "\u70bc\u91d1\u5e08\u4e0a\u8863",
        "/items/enhancers_top": "\u5f3a\u5316\u5e08\u4e0a\u8863",
        "/items/gator_vest": "\u9cc4\u9c7c\u9a6c\u7532",
        "/items/turtle_shell_body": "\u9f9f\u58f3\u80f8\u7532",
        "/items/colossus_plate_body": "\u5de8\u50cf\u80f8\u7532",
        "/items/demonic_plate_body": "\u6076\u9b54\u80f8\u7532",
        "/items/anchorbound_plate_body": "\u951a\u5b9a\u80f8\u7532",
        "/items/anchorbound_plate_body_refined": "\u951a\u5b9a\u80f8\u7532 \u2605",
        "/items/maelstrom_plate_body": "\u6012\u6d9b\u80f8\u7532",
        "/items/maelstrom_plate_body_refined": "\u6012\u6d9b\u80f8\u7532 \u2605",
        "/items/marine_tunic": "\u6d77\u6d0b\u76ae\u8863",
        "/items/revenant_tunic": "\u4ea1\u7075\u76ae\u8863",
        "/items/griffin_tunic": "\u72ee\u9e6b\u76ae\u8863",
        "/items/kraken_tunic": "\u514b\u62c9\u80af\u76ae\u8863",
        "/items/kraken_tunic_refined": "\u514b\u62c9\u80af\u76ae\u8863 \u2605",
        "/items/icy_robe_top": "\u51b0\u971c\u888d\u670d",
        "/items/flaming_robe_top": "\u70c8\u7130\u888d\u670d",
        "/items/luna_robe_top": "\u6708\u795e\u888d\u670d",
        "/items/royal_water_robe_top": "\u7687\u5bb6\u6c34\u7cfb\u888d\u670d",
        "/items/royal_water_robe_top_refined": "\u7687\u5bb6\u6c34\u7cfb\u888d\u670d \u2605",
        "/items/royal_nature_robe_top": "\u7687\u5bb6\u81ea\u7136\u7cfb\u888d\u670d",
        "/items/royal_nature_robe_top_refined": "\u7687\u5bb6\u81ea\u7136\u7cfb\u888d\u670d \u2605",
        "/items/royal_fire_robe_top": "\u7687\u5bb6\u706b\u7cfb\u888d\u670d",
        "/items/royal_fire_robe_top_refined": "\u7687\u5bb6\u706b\u7cfb\u888d\u670d \u2605",
        "/items/cheese_plate_body": "\u5976\u916a\u80f8\u7532",
        "/items/verdant_plate_body": "\u7fe0\u7eff\u80f8\u7532",
        "/items/azure_plate_body": "\u851a\u84dd\u80f8\u7532",
        "/items/burble_plate_body": "\u6df1\u7d2b\u80f8\u7532",
        "/items/crimson_plate_body": "\u7edb\u7ea2\u80f8\u7532",
        "/items/rainbow_plate_body": "\u5f69\u8679\u80f8\u7532",
        "/items/holy_plate_body": "\u795e\u5723\u80f8\u7532",
        "/items/rough_tunic": "\u7c97\u7cd9\u76ae\u8863",
        "/items/reptile_tunic": "\u722c\u884c\u52a8\u7269\u76ae\u8863",
        "/items/gobo_tunic": "\u54e5\u5e03\u6797\u76ae\u8863",
        "/items/beast_tunic": "\u91ce\u517d\u76ae\u8863",
        "/items/umbral_tunic": "\u6697\u5f71\u76ae\u8863",
        "/items/cotton_robe_top": "\u68c9\u888d\u670d",
        "/items/linen_robe_top": "\u4e9a\u9ebb\u888d\u670d",
        "/items/bamboo_robe_top": "\u7af9\u888d\u670d",
        "/items/silk_robe_top": "\u4e1d\u7ef8\u888d\u670d",
        "/items/radiant_robe_top": "\u5149\u8f89\u888d\u670d",
        "/items/dairyhands_bottoms": "\u6324\u5976\u5de5\u4e0b\u88c5",
        "/items/foragers_bottoms": "\u91c7\u6458\u8005\u4e0b\u88c5",
        "/items/lumberjacks_bottoms": "\u4f10\u6728\u5de5\u4e0b\u88c5",
        "/items/cheesemakers_bottoms": "\u5976\u916a\u5e08\u4e0b\u88c5",
        "/items/crafters_bottoms": "\u5de5\u5320\u4e0b\u88c5",
        "/items/tailors_bottoms": "\u88c1\u7f1d\u4e0b\u88c5",
        "/items/chefs_bottoms": "\u53a8\u5e08\u4e0b\u88c5",
        "/items/brewers_bottoms": "\u996e\u54c1\u5e08\u4e0b\u88c5",
        "/items/alchemists_bottoms": "\u70bc\u91d1\u5e08\u4e0b\u88c5",
        "/items/enhancers_bottoms": "\u5f3a\u5316\u5e08\u4e0b\u88c5",
        "/items/turtle_shell_legs": "\u9f9f\u58f3\u817f\u7532",
        "/items/colossus_plate_legs": "\u5de8\u50cf\u817f\u7532",
        "/items/demonic_plate_legs": "\u6076\u9b54\u817f\u7532",
        "/items/anchorbound_plate_legs": "\u951a\u5b9a\u817f\u7532",
        "/items/anchorbound_plate_legs_refined": "\u951a\u5b9a\u817f\u7532 \u2605",
        "/items/maelstrom_plate_legs": "\u6012\u6d9b\u817f\u7532",
        "/items/maelstrom_plate_legs_refined": "\u6012\u6d9b\u817f\u7532 \u2605",
        "/items/marine_chaps": "\u822a\u6d77\u76ae\u88e4",
        "/items/revenant_chaps": "\u4ea1\u7075\u76ae\u88e4",
        "/items/griffin_chaps": "\u72ee\u9e6b\u76ae\u88e4",
        "/items/kraken_chaps": "\u514b\u62c9\u80af\u76ae\u88e4",
        "/items/kraken_chaps_refined": "\u514b\u62c9\u80af\u76ae\u88e4 \u2605",
        "/items/icy_robe_bottoms": "\u51b0\u971c\u888d\u88d9",
        "/items/flaming_robe_bottoms": "\u70c8\u7130\u888d\u88d9",
        "/items/luna_robe_bottoms": "\u6708\u795e\u888d\u88d9",
        "/items/royal_water_robe_bottoms": "\u7687\u5bb6\u6c34\u7cfb\u888d\u88d9",
        "/items/royal_water_robe_bottoms_refined": "\u7687\u5bb6\u6c34\u7cfb\u888d\u88d9 \u2605",
        "/items/royal_nature_robe_bottoms": "\u7687\u5bb6\u81ea\u7136\u7cfb\u888d\u88d9",
        "/items/royal_nature_robe_bottoms_refined": "\u7687\u5bb6\u81ea\u7136\u7cfb\u888d\u88d9 \u2605",
        "/items/royal_fire_robe_bottoms": "\u7687\u5bb6\u706b\u7cfb\u888d\u88d9",
        "/items/royal_fire_robe_bottoms_refined": "\u7687\u5bb6\u706b\u7cfb\u888d\u88d9 \u2605",
        "/items/cheese_plate_legs": "\u5976\u916a\u817f\u7532",
        "/items/verdant_plate_legs": "\u7fe0\u7eff\u817f\u7532",
        "/items/azure_plate_legs": "\u851a\u84dd\u817f\u7532",
        "/items/burble_plate_legs": "\u6df1\u7d2b\u817f\u7532",
        "/items/crimson_plate_legs": "\u7edb\u7ea2\u817f\u7532",
        "/items/rainbow_plate_legs": "\u5f69\u8679\u817f\u7532",
        "/items/holy_plate_legs": "\u795e\u5723\u817f\u7532",
        "/items/rough_chaps": "\u7c97\u7cd9\u76ae\u88e4",
        "/items/reptile_chaps": "\u722c\u884c\u52a8\u7269\u76ae\u88e4",
        "/items/gobo_chaps": "\u54e5\u5e03\u6797\u76ae\u88e4",
        "/items/beast_chaps": "\u91ce\u517d\u76ae\u88e4",
        "/items/umbral_chaps": "\u6697\u5f71\u76ae\u88e4",
        "/items/cotton_robe_bottoms": "\u68c9\u888d\u88d9",
        "/items/linen_robe_bottoms": "\u4e9a\u9ebb\u888d\u88d9",
        "/items/bamboo_robe_bottoms": "\u7af9\u888d\u88d9",
        "/items/silk_robe_bottoms": "\u4e1d\u7ef8\u888d\u88d9",
        "/items/radiant_robe_bottoms": "\u5149\u8f89\u888d\u88d9",
        "/items/enchanted_gloves": "\u9644\u9b54\u624b\u5957",
        "/items/pincer_gloves": "\u87f9\u94b3\u624b\u5957",
        "/items/panda_gloves": "\u718a\u732b\u624b\u5957",
        "/items/magnetic_gloves": "\u78c1\u529b\u624b\u5957",
        "/items/dodocamel_gauntlets": "\u6e21\u6e21\u9a7c\u62a4\u624b",
        "/items/dodocamel_gauntlets_refined": "\u6e21\u6e21\u9a7c\u62a4\u624b \u2605",
        "/items/sighted_bracers": "\u7784\u51c6\u62a4\u8155",
        "/items/marksman_bracers": "\u795e\u5c04\u62a4\u8155",
        "/items/marksman_bracers_refined": "\u795e\u5c04\u62a4\u8155 \u2605",
        "/items/chrono_gloves": "\u65f6\u7a7a\u624b\u5957",
        "/items/cheese_gauntlets": "\u5976\u916a\u62a4\u624b",
        "/items/verdant_gauntlets": "\u7fe0\u7eff\u62a4\u624b",
        "/items/azure_gauntlets": "\u851a\u84dd\u62a4\u624b",
        "/items/burble_gauntlets": "\u6df1\u7d2b\u62a4\u624b",
        "/items/crimson_gauntlets": "\u7edb\u7ea2\u62a4\u624b",
        "/items/rainbow_gauntlets": "\u5f69\u8679\u62a4\u624b",
        "/items/holy_gauntlets": "\u795e\u5723\u62a4\u624b",
        "/items/rough_bracers": "\u7c97\u7cd9\u62a4\u8155",
        "/items/reptile_bracers": "\u722c\u884c\u52a8\u7269\u62a4\u8155",
        "/items/gobo_bracers": "\u54e5\u5e03\u6797\u62a4\u8155",
        "/items/beast_bracers": "\u91ce\u517d\u62a4\u8155",
        "/items/umbral_bracers": "\u6697\u5f71\u62a4\u8155",
        "/items/cotton_gloves": "\u68c9\u624b\u5957",
        "/items/linen_gloves": "\u4e9a\u9ebb\u624b\u5957",
        "/items/bamboo_gloves": "\u7af9\u624b\u5957",
        "/items/silk_gloves": "\u4e1d\u624b\u5957",
        "/items/radiant_gloves": "\u5149\u8f89\u624b\u5957",
        "/items/collectors_boots": "\u6536\u85cf\u5bb6\u9774",
        "/items/shoebill_shoes": "\u9cb8\u5934\u9e73\u978b",
        "/items/black_bear_shoes": "\u9ed1\u718a\u978b",
        "/items/grizzly_bear_shoes": "\u68d5\u718a\u978b",
        "/items/polar_bear_shoes": "\u5317\u6781\u718a\u978b",
        "/items/pathbreaker_boots": "\u5f00\u8def\u8005\u9774",
        "/items/pathbreaker_boots_refined": "\u5f00\u8def\u8005\u9774 \u2605",
        "/items/centaur_boots": "\u534a\u4eba\u9a6c\u9774",
        "/items/pathfinder_boots": "\u63a2\u8def\u8005\u9774",
        "/items/pathfinder_boots_refined": "\u63a2\u8def\u8005\u9774 \u2605",
        "/items/sorcerer_boots": "\u5deb\u5e08\u9774",
        "/items/pathseeker_boots": "\u5bfb\u8def\u8005\u9774",
        "/items/pathseeker_boots_refined": "\u5bfb\u8def\u8005\u9774 \u2605",
        "/items/cheese_boots": "\u5976\u916a\u9774",
        "/items/verdant_boots": "\u7fe0\u7eff\u9774",
        "/items/azure_boots": "\u851a\u84dd\u9774",
        "/items/burble_boots": "\u6df1\u7d2b\u9774",
        "/items/crimson_boots": "\u7edb\u7ea2\u9774",
        "/items/rainbow_boots": "\u5f69\u8679\u9774",
        "/items/holy_boots": "\u795e\u5723\u9774",
        "/items/rough_boots": "\u7c97\u7cd9\u9774",
        "/items/reptile_boots": "\u722c\u884c\u52a8\u7269\u9774",
        "/items/gobo_boots": "\u54e5\u5e03\u6797\u9774",
        "/items/beast_boots": "\u91ce\u517d\u9774",
        "/items/umbral_boots": "\u6697\u5f71\u9774",
        "/items/cotton_boots": "\u68c9\u9774",
        "/items/linen_boots": "\u4e9a\u9ebb\u9774",
        "/items/bamboo_boots": "\u7af9\u9774",
        "/items/silk_boots": "\u4e1d\u9774",
        "/items/radiant_boots": "\u5149\u8f89\u9774",
        "/items/small_pouch": "\u5c0f\u888b\u5b50",
        "/items/medium_pouch": "\u4e2d\u888b\u5b50",
        "/items/large_pouch": "\u5927\u888b\u5b50",
        "/items/giant_pouch": "\u5de8\u5927\u888b\u5b50",
        "/items/gluttonous_pouch": "\u8d2a\u98df\u4e4b\u888b",
        "/items/guzzling_pouch": "\u66b4\u996e\u4e4b\u56ca",
        "/items/necklace_of_efficiency": "\u6548\u7387\u9879\u94fe",
        "/items/fighter_necklace": "\u6218\u58eb\u9879\u94fe",
        "/items/ranger_necklace": "\u5c04\u624b\u9879\u94fe",
        "/items/wizard_necklace": "\u5deb\u5e08\u9879\u94fe",
        "/items/necklace_of_wisdom": "\u7ecf\u9a8c\u9879\u94fe",
        "/items/necklace_of_speed": "\u901f\u5ea6\u9879\u94fe",
        "/items/philosophers_necklace": "\u8d24\u8005\u9879\u94fe",
        "/items/earrings_of_gathering": "\u91c7\u96c6\u8033\u73af",
        "/items/earrings_of_essence_find": "\u7cbe\u534e\u53d1\u73b0\u8033\u73af",
        "/items/earrings_of_armor": "\u62a4\u7532\u8033\u73af",
        "/items/earrings_of_regeneration": "\u6062\u590d\u8033\u73af",
        "/items/earrings_of_resistance": "\u6297\u6027\u8033\u73af",
        "/items/earrings_of_rare_find": "\u7a00\u6709\u53d1\u73b0\u8033\u73af",
        "/items/earrings_of_critical_strike": "\u66b4\u51fb\u8033\u73af",
        "/items/philosophers_earrings": "\u8d24\u8005\u8033\u73af",
        "/items/ring_of_gathering": "\u91c7\u96c6\u6212\u6307",
        "/items/ring_of_essence_find": "\u7cbe\u534e\u53d1\u73b0\u6212\u6307",
        "/items/ring_of_armor": "\u62a4\u7532\u6212\u6307",
        "/items/ring_of_regeneration": "\u6062\u590d\u6212\u6307",
        "/items/ring_of_resistance": "\u6297\u6027\u6212\u6307",
        "/items/ring_of_rare_find": "\u7a00\u6709\u53d1\u73b0\u6212\u6307",
        "/items/ring_of_critical_strike": "\u66b4\u51fb\u6212\u6307",
        "/items/philosophers_ring": "\u8d24\u8005\u6212\u6307",
        "/items/trainee_milking_charm": "\u5b9e\u4e60\u6324\u5976\u62a4\u7b26",
        "/items/basic_milking_charm": "\u57fa\u7840\u6324\u5976\u62a4\u7b26",
        "/items/advanced_milking_charm": "\u9ad8\u7ea7\u6324\u5976\u62a4\u7b26",
        "/items/expert_milking_charm": "\u4e13\u5bb6\u6324\u5976\u62a4\u7b26",
        "/items/master_milking_charm": "\u5927\u5e08\u6324\u5976\u62a4\u7b26",
        "/items/grandmaster_milking_charm": "\u5b97\u5e08\u6324\u5976\u62a4\u7b26",
        "/items/trainee_foraging_charm": "\u5b9e\u4e60\u91c7\u6458\u62a4\u7b26",
        "/items/basic_foraging_charm": "\u57fa\u7840\u91c7\u6458\u62a4\u7b26",
        "/items/advanced_foraging_charm": "\u9ad8\u7ea7\u91c7\u6458\u62a4\u7b26",
        "/items/expert_foraging_charm": "\u4e13\u5bb6\u91c7\u6458\u62a4\u7b26",
        "/items/master_foraging_charm": "\u5927\u5e08\u91c7\u6458\u62a4\u7b26",
        "/items/grandmaster_foraging_charm": "\u5b97\u5e08\u91c7\u6458\u62a4\u7b26",
        "/items/trainee_woodcutting_charm": "\u5b9e\u4e60\u4f10\u6728\u62a4\u7b26",
        "/items/basic_woodcutting_charm": "\u57fa\u7840\u4f10\u6728\u62a4\u7b26",
        "/items/advanced_woodcutting_charm": "\u9ad8\u7ea7\u4f10\u6728\u62a4\u7b26",
        "/items/expert_woodcutting_charm": "\u4e13\u5bb6\u4f10\u6728\u62a4\u7b26",
        "/items/master_woodcutting_charm": "\u5927\u5e08\u4f10\u6728\u62a4\u7b26",
        "/items/grandmaster_woodcutting_charm": "\u5b97\u5e08\u4f10\u6728\u62a4\u7b26",
        "/items/trainee_cheesesmithing_charm": "\u5b9e\u4e60\u5976\u916a\u953b\u9020\u62a4\u7b26",
        "/items/basic_cheesesmithing_charm": "\u57fa\u7840\u5976\u916a\u953b\u9020\u62a4\u7b26",
        "/items/advanced_cheesesmithing_charm": "\u9ad8\u7ea7\u5976\u916a\u953b\u9020\u62a4\u7b26",
        "/items/expert_cheesesmithing_charm": "\u4e13\u5bb6\u5976\u916a\u953b\u9020\u62a4\u7b26",
        "/items/master_cheesesmithing_charm": "\u5927\u5e08\u5976\u916a\u953b\u9020\u62a4\u7b26",
        "/items/grandmaster_cheesesmithing_charm": "\u5b97\u5e08\u5976\u916a\u953b\u9020\u62a4\u7b26",
        "/items/trainee_crafting_charm": "\u5b9e\u4e60\u5236\u4f5c\u62a4\u7b26",
        "/items/basic_crafting_charm": "\u57fa\u7840\u5236\u4f5c\u62a4\u7b26",
        "/items/advanced_crafting_charm": "\u9ad8\u7ea7\u5236\u4f5c\u62a4\u7b26",
        "/items/expert_crafting_charm": "\u4e13\u5bb6\u5236\u4f5c\u62a4\u7b26",
        "/items/master_crafting_charm": "\u5927\u5e08\u5236\u4f5c\u62a4\u7b26",
        "/items/grandmaster_crafting_charm": "\u5b97\u5e08\u5236\u4f5c\u62a4\u7b26",
        "/items/trainee_tailoring_charm": "\u5b9e\u4e60\u7f1d\u7eab\u62a4\u7b26",
        "/items/basic_tailoring_charm": "\u57fa\u7840\u7f1d\u7eab\u62a4\u7b26",
        "/items/advanced_tailoring_charm": "\u9ad8\u7ea7\u7f1d\u7eab\u62a4\u7b26",
        "/items/expert_tailoring_charm": "\u4e13\u5bb6\u7f1d\u7eab\u62a4\u7b26",
        "/items/master_tailoring_charm": "\u5927\u5e08\u7f1d\u7eab\u62a4\u7b26",
        "/items/grandmaster_tailoring_charm": "\u5b97\u5e08\u7f1d\u7eab\u62a4\u7b26",
        "/items/trainee_cooking_charm": "\u5b9e\u4e60\u70f9\u996a\u62a4\u7b26",
        "/items/basic_cooking_charm": "\u57fa\u7840\u70f9\u996a\u62a4\u7b26",
        "/items/advanced_cooking_charm": "\u9ad8\u7ea7\u70f9\u996a\u62a4\u7b26",
        "/items/expert_cooking_charm": "\u4e13\u5bb6\u70f9\u996a\u62a4\u7b26",
        "/items/master_cooking_charm": "\u5927\u5e08\u70f9\u996a\u62a4\u7b26",
        "/items/grandmaster_cooking_charm": "\u5b97\u5e08\u70f9\u996a\u62a4\u7b26",
        "/items/trainee_brewing_charm": "\u5b9e\u4e60\u51b2\u6ce1\u62a4\u7b26",
        "/items/basic_brewing_charm": "\u57fa\u7840\u51b2\u6ce1\u62a4\u7b26",
        "/items/advanced_brewing_charm": "\u9ad8\u7ea7\u51b2\u6ce1\u62a4\u7b26",
        "/items/expert_brewing_charm": "\u4e13\u5bb6\u51b2\u6ce1\u62a4\u7b26",
        "/items/master_brewing_charm": "\u5927\u5e08\u51b2\u6ce1\u62a4\u7b26",
        "/items/grandmaster_brewing_charm": "\u5b97\u5e08\u51b2\u6ce1\u62a4\u7b26",
        "/items/trainee_alchemy_charm": "\u5b9e\u4e60\u70bc\u91d1\u62a4\u7b26",
        "/items/basic_alchemy_charm": "\u57fa\u7840\u70bc\u91d1\u62a4\u7b26",
        "/items/advanced_alchemy_charm": "\u9ad8\u7ea7\u70bc\u91d1\u62a4\u7b26",
        "/items/expert_alchemy_charm": "\u4e13\u5bb6\u70bc\u91d1\u62a4\u7b26",
        "/items/master_alchemy_charm": "\u5927\u5e08\u70bc\u91d1\u62a4\u7b26",
        "/items/grandmaster_alchemy_charm": "\u5b97\u5e08\u70bc\u91d1\u62a4\u7b26",
        "/items/trainee_enhancing_charm": "\u5b9e\u4e60\u5f3a\u5316\u62a4\u7b26",
        "/items/basic_enhancing_charm": "\u57fa\u7840\u5f3a\u5316\u62a4\u7b26",
        "/items/advanced_enhancing_charm": "\u9ad8\u7ea7\u5f3a\u5316\u62a4\u7b26",
        "/items/expert_enhancing_charm": "\u4e13\u5bb6\u5f3a\u5316\u62a4\u7b26",
        "/items/master_enhancing_charm": "\u5927\u5e08\u5f3a\u5316\u62a4\u7b26",
        "/items/grandmaster_enhancing_charm": "\u5b97\u5e08\u5f3a\u5316\u62a4\u7b26",
        "/items/trainee_stamina_charm": "\u5b9e\u4e60\u8010\u529b\u62a4\u7b26",
        "/items/basic_stamina_charm": "\u57fa\u7840\u8010\u529b\u62a4\u7b26",
        "/items/advanced_stamina_charm": "\u9ad8\u7ea7\u8010\u529b\u62a4\u7b26",
        "/items/expert_stamina_charm": "\u4e13\u5bb6\u8010\u529b\u62a4\u7b26",
        "/items/master_stamina_charm": "\u5927\u5e08\u8010\u529b\u62a4\u7b26",
        "/items/grandmaster_stamina_charm": "\u5b97\u5e08\u8010\u529b\u62a4\u7b26",
        "/items/trainee_intelligence_charm": "\u5b9e\u4e60\u667a\u529b\u62a4\u7b26",
        "/items/basic_intelligence_charm": "\u57fa\u7840\u667a\u529b\u62a4\u7b26",
        "/items/advanced_intelligence_charm": "\u9ad8\u7ea7\u667a\u529b\u62a4\u7b26",
        "/items/expert_intelligence_charm": "\u4e13\u5bb6\u667a\u529b\u62a4\u7b26",
        "/items/master_intelligence_charm": "\u5927\u5e08\u667a\u529b\u62a4\u7b26",
        "/items/grandmaster_intelligence_charm": "\u5b97\u5e08\u667a\u529b\u62a4\u7b26",
        "/items/trainee_attack_charm": "\u5b9e\u4e60\u653b\u51fb\u62a4\u7b26",
        "/items/basic_attack_charm": "\u57fa\u7840\u653b\u51fb\u62a4\u7b26",
        "/items/advanced_attack_charm": "\u9ad8\u7ea7\u653b\u51fb\u62a4\u7b26",
        "/items/expert_attack_charm": "\u4e13\u5bb6\u653b\u51fb\u62a4\u7b26",
        "/items/master_attack_charm": "\u5927\u5e08\u653b\u51fb\u62a4\u7b26",
        "/items/grandmaster_attack_charm": "\u5b97\u5e08\u653b\u51fb\u62a4\u7b26",
        "/items/trainee_defense_charm": "\u5b9e\u4e60\u9632\u5fa1\u62a4\u7b26",
        "/items/basic_defense_charm": "\u57fa\u7840\u9632\u5fa1\u62a4\u7b26",
        "/items/advanced_defense_charm": "\u9ad8\u7ea7\u9632\u5fa1\u62a4\u7b26",
        "/items/expert_defense_charm": "\u4e13\u5bb6\u9632\u5fa1\u62a4\u7b26",
        "/items/master_defense_charm": "\u5927\u5e08\u9632\u5fa1\u62a4\u7b26",
        "/items/grandmaster_defense_charm": "\u5b97\u5e08\u9632\u5fa1\u62a4\u7b26",
        "/items/trainee_melee_charm": "\u5b9e\u4e60\u8fd1\u6218\u62a4\u7b26",
        "/items/basic_melee_charm": "\u57fa\u7840\u8fd1\u6218\u62a4\u7b26",
        "/items/advanced_melee_charm": "\u9ad8\u7ea7\u8fd1\u6218\u62a4\u7b26",
        "/items/expert_melee_charm": "\u4e13\u5bb6\u8fd1\u6218\u62a4\u7b26",
        "/items/master_melee_charm": "\u5927\u5e08\u8fd1\u6218\u62a4\u7b26",
        "/items/grandmaster_melee_charm": "\u5b97\u5e08\u8fd1\u6218\u62a4\u7b26",
        "/items/trainee_ranged_charm": "\u5b9e\u4e60\u8fdc\u7a0b\u62a4\u7b26",
        "/items/basic_ranged_charm": "\u57fa\u7840\u8fdc\u7a0b\u62a4\u7b26",
        "/items/advanced_ranged_charm": "\u9ad8\u7ea7\u8fdc\u7a0b\u62a4\u7b26",
        "/items/expert_ranged_charm": "\u4e13\u5bb6\u8fdc\u7a0b\u62a4\u7b26",
        "/items/master_ranged_charm": "\u5927\u5e08\u8fdc\u7a0b\u62a4\u7b26",
        "/items/grandmaster_ranged_charm": "\u5b97\u5e08\u8fdc\u7a0b\u62a4\u7b26",
        "/items/trainee_magic_charm": "\u5b9e\u4e60\u9b54\u6cd5\u62a4\u7b26",
        "/items/basic_magic_charm": "\u57fa\u7840\u9b54\u6cd5\u62a4\u7b26",
        "/items/advanced_magic_charm": "\u9ad8\u7ea7\u9b54\u6cd5\u62a4\u7b26",
        "/items/expert_magic_charm": "\u4e13\u5bb6\u9b54\u6cd5\u62a4\u7b26",
        "/items/master_magic_charm": "\u5927\u5e08\u9b54\u6cd5\u62a4\u7b26",
        "/items/grandmaster_magic_charm": "\u5b97\u5e08\u9b54\u6cd5\u62a4\u7b26",
        "/items/basic_task_badge": "\u57fa\u7840\u4efb\u52a1\u5fbd\u7ae0",
        "/items/advanced_task_badge": "\u9ad8\u7ea7\u4efb\u52a1\u5fbd\u7ae0",
        "/items/expert_task_badge": "\u4e13\u5bb6\u4efb\u52a1\u5fbd\u7ae0",
        "/items/celestial_brush": "\u661f\u7a7a\u5237\u5b50",
        "/items/cheese_brush": "\u5976\u916a\u5237\u5b50",
        "/items/verdant_brush": "\u7fe0\u7eff\u5237\u5b50",
        "/items/azure_brush": "\u851a\u84dd\u5237\u5b50",
        "/items/burble_brush": "\u6df1\u7d2b\u5237\u5b50",
        "/items/crimson_brush": "\u7edb\u7ea2\u5237\u5b50",
        "/items/rainbow_brush": "\u5f69\u8679\u5237\u5b50",
        "/items/holy_brush": "\u795e\u5723\u5237\u5b50",
        "/items/celestial_shears": "\u661f\u7a7a\u526a\u5200",
        "/items/cheese_shears": "\u5976\u916a\u526a\u5200",
        "/items/verdant_shears": "\u7fe0\u7eff\u526a\u5200",
        "/items/azure_shears": "\u851a\u84dd\u526a\u5200",
        "/items/burble_shears": "\u6df1\u7d2b\u526a\u5200",
        "/items/crimson_shears": "\u7edb\u7ea2\u526a\u5200",
        "/items/rainbow_shears": "\u5f69\u8679\u526a\u5200",
        "/items/holy_shears": "\u795e\u5723\u526a\u5200",
        "/items/celestial_hatchet": "\u661f\u7a7a\u65a7\u5934",
        "/items/cheese_hatchet": "\u5976\u916a\u65a7\u5934",
        "/items/verdant_hatchet": "\u7fe0\u7eff\u65a7\u5934",
        "/items/azure_hatchet": "\u851a\u84dd\u65a7\u5934",
        "/items/burble_hatchet": "\u6df1\u7d2b\u65a7\u5934",
        "/items/crimson_hatchet": "\u7edb\u7ea2\u65a7\u5934",
        "/items/rainbow_hatchet": "\u5f69\u8679\u65a7\u5934",
        "/items/holy_hatchet": "\u795e\u5723\u65a7\u5934",
        "/items/celestial_hammer": "\u661f\u7a7a\u9524\u5b50",
        "/items/cheese_hammer": "\u5976\u916a\u9524\u5b50",
        "/items/verdant_hammer": "\u7fe0\u7eff\u9524\u5b50",
        "/items/azure_hammer": "\u851a\u84dd\u9524\u5b50",
        "/items/burble_hammer": "\u6df1\u7d2b\u9524\u5b50",
        "/items/crimson_hammer": "\u7edb\u7ea2\u9524\u5b50",
        "/items/rainbow_hammer": "\u5f69\u8679\u9524\u5b50",
        "/items/holy_hammer": "\u795e\u5723\u9524\u5b50",
        "/items/celestial_chisel": "\u661f\u7a7a\u51ff\u5b50",
        "/items/cheese_chisel": "\u5976\u916a\u51ff\u5b50",
        "/items/verdant_chisel": "\u7fe0\u7eff\u51ff\u5b50",
        "/items/azure_chisel": "\u851a\u84dd\u51ff\u5b50",
        "/items/burble_chisel": "\u6df1\u7d2b\u51ff\u5b50",
        "/items/crimson_chisel": "\u7edb\u7ea2\u51ff\u5b50",
        "/items/rainbow_chisel": "\u5f69\u8679\u51ff\u5b50",
        "/items/holy_chisel": "\u795e\u5723\u51ff\u5b50",
        "/items/celestial_needle": "\u661f\u7a7a\u9488",
        "/items/cheese_needle": "\u5976\u916a\u9488",
        "/items/verdant_needle": "\u7fe0\u7eff\u9488",
        "/items/azure_needle": "\u851a\u84dd\u9488",
        "/items/burble_needle": "\u6df1\u7d2b\u9488",
        "/items/crimson_needle": "\u7edb\u7ea2\u9488",
        "/items/rainbow_needle": "\u5f69\u8679\u9488",
        "/items/holy_needle": "\u795e\u5723\u9488",
        "/items/celestial_spatula": "\u661f\u7a7a\u9505\u94f2",
        "/items/cheese_spatula": "\u5976\u916a\u9505\u94f2",
        "/items/verdant_spatula": "\u7fe0\u7eff\u9505\u94f2",
        "/items/azure_spatula": "\u851a\u84dd\u9505\u94f2",
        "/items/burble_spatula": "\u6df1\u7d2b\u9505\u94f2",
        "/items/crimson_spatula": "\u7edb\u7ea2\u9505\u94f2",
        "/items/rainbow_spatula": "\u5f69\u8679\u9505\u94f2",
        "/items/holy_spatula": "\u795e\u5723\u9505\u94f2",
        "/items/celestial_pot": "\u661f\u7a7a\u58f6",
        "/items/cheese_pot": "\u5976\u916a\u58f6",
        "/items/verdant_pot": "\u7fe0\u7eff\u58f6",
        "/items/azure_pot": "\u851a\u84dd\u58f6",
        "/items/burble_pot": "\u6df1\u7d2b\u58f6",
        "/items/crimson_pot": "\u7edb\u7ea2\u58f6",
        "/items/rainbow_pot": "\u5f69\u8679\u58f6",
        "/items/holy_pot": "\u795e\u5723\u58f6",
        "/items/celestial_alembic": "\u661f\u7a7a\u84b8\u998f\u5668",
        "/items/cheese_alembic": "\u5976\u916a\u84b8\u998f\u5668",
        "/items/verdant_alembic": "\u7fe0\u7eff\u84b8\u998f\u5668",
        "/items/azure_alembic": "\u851a\u84dd\u84b8\u998f\u5668",
        "/items/burble_alembic": "\u6df1\u7d2b\u84b8\u998f\u5668",
        "/items/crimson_alembic": "\u7edb\u7ea2\u84b8\u998f\u5668",
        "/items/rainbow_alembic": "\u5f69\u8679\u84b8\u998f\u5668",
        "/items/holy_alembic": "\u795e\u5723\u84b8\u998f\u5668",
        "/items/celestial_enhancer": "\u661f\u7a7a\u5f3a\u5316\u5668",
        "/items/cheese_enhancer": "\u5976\u916a\u5f3a\u5316\u5668",
        "/items/verdant_enhancer": "\u7fe0\u7eff\u5f3a\u5316\u5668",
        "/items/azure_enhancer": "\u851a\u84dd\u5f3a\u5316\u5668",
        "/items/burble_enhancer": "\u6df1\u7d2b\u5f3a\u5316\u5668",
        "/items/crimson_enhancer": "\u7edb\u7ea2\u5f3a\u5316\u5668",
        "/items/rainbow_enhancer": "\u5f69\u8679\u5f3a\u5316\u5668",
        "/items/holy_enhancer": "\u795e\u5723\u5f3a\u5316\u5668",
        "/items/milk": "\u725b\u5976",
        "/items/verdant_milk": "\u7fe0\u7eff\u725b\u5976",
        "/items/azure_milk": "\u851a\u84dd\u725b\u5976",
        "/items/burble_milk": "\u6df1\u7d2b\u725b\u5976",
        "/items/crimson_milk": "\u7edb\u7ea2\u725b\u5976",
        "/items/rainbow_milk": "\u5f69\u8679\u725b\u5976",
        "/items/holy_milk": "\u795e\u5723\u725b\u5976",
        "/items/cheese": "\u5976\u916a",
        "/items/verdant_cheese": "\u7fe0\u7eff\u5976\u916a",
        "/items/azure_cheese": "\u851a\u84dd\u5976\u916a",
        "/items/burble_cheese": "\u6df1\u7d2b\u5976\u916a",
        "/items/crimson_cheese": "\u7edb\u7ea2\u5976\u916a",
        "/items/rainbow_cheese": "\u5f69\u8679\u5976\u916a",
        "/items/holy_cheese": "\u795e\u5723\u5976\u916a",
        "/items/log": "\u539f\u6728",
        "/items/birch_log": "\u767d\u6866\u539f\u6728",
        "/items/cedar_log": "\u96ea\u677e\u539f\u6728",
        "/items/purpleheart_log": "\u7d2b\u5fc3\u539f\u6728",
        "/items/ginkgo_log": "\u94f6\u674f\u539f\u6728",
        "/items/redwood_log": "\u7ea2\u6749\u539f\u6728",
        "/items/arcane_log": "\u795e\u79d8\u539f\u6728",
        "/items/lumber": "\u6728\u677f",
        "/items/birch_lumber": "\u767d\u6866\u6728\u677f",
        "/items/cedar_lumber": "\u96ea\u677e\u6728\u677f",
        "/items/purpleheart_lumber": "\u7d2b\u5fc3\u6728\u677f",
        "/items/ginkgo_lumber": "\u94f6\u674f\u6728\u677f",
        "/items/redwood_lumber": "\u7ea2\u6749\u6728\u677f",
        "/items/arcane_lumber": "\u795e\u79d8\u6728\u677f",
        "/items/rough_hide": "\u7c97\u7cd9\u517d\u76ae",
        "/items/reptile_hide": "\u722c\u884c\u52a8\u7269\u76ae",
        "/items/gobo_hide": "\u54e5\u5e03\u6797\u76ae",
        "/items/beast_hide": "\u91ce\u517d\u76ae",
        "/items/umbral_hide": "\u6697\u5f71\u76ae",
        "/items/rough_leather": "\u7c97\u7cd9\u76ae\u9769",
        "/items/reptile_leather": "\u722c\u884c\u52a8\u7269\u76ae\u9769",
        "/items/gobo_leather": "\u54e5\u5e03\u6797\u76ae\u9769",
        "/items/beast_leather": "\u91ce\u517d\u76ae\u9769",
        "/items/umbral_leather": "\u6697\u5f71\u76ae\u9769",
        "/items/cotton": "\u68c9\u82b1",
        "/items/flax": "\u4e9a\u9ebb",
        "/items/bamboo_branch": "\u7af9\u5b50",
        "/items/cocoon": "\u8695\u8327",
        "/items/radiant_fiber": "\u5149\u8f89\u7ea4\u7ef4",
        "/items/cotton_fabric": "\u68c9\u82b1\u5e03\u6599",
        "/items/linen_fabric": "\u4e9a\u9ebb\u5e03\u6599",
        "/items/bamboo_fabric": "\u7af9\u5b50\u5e03\u6599",
        "/items/silk_fabric": "\u4e1d\u7ef8",
        "/items/radiant_fabric": "\u5149\u8f89\u5e03\u6599",
        "/items/egg": "\u9e21\u86cb",
        "/items/wheat": "\u5c0f\u9ea6",
        "/items/sugar": "\u7cd6",
        "/items/blueberry": "\u84dd\u8393",
        "/items/blackberry": "\u9ed1\u8393",
        "/items/strawberry": "\u8349\u8393",
        "/items/mooberry": "\u54de\u8393",
        "/items/marsberry": "\u706b\u661f\u8393",
        "/items/spaceberry": "\u592a\u7a7a\u8393",
        "/items/apple": "\u82f9\u679c",
        "/items/orange": "\u6a59\u5b50",
        "/items/plum": "\u674e\u5b50",
        "/items/peach": "\u6843\u5b50",
        "/items/dragon_fruit": "\u706b\u9f99\u679c",
        "/items/star_fruit": "\u6768\u6843",
        "/items/arabica_coffee_bean": "\u4f4e\u7ea7\u5496\u5561\u8c46",
        "/items/robusta_coffee_bean": "\u4e2d\u7ea7\u5496\u5561\u8c46",
        "/items/liberica_coffee_bean": "\u9ad8\u7ea7\u5496\u5561\u8c46",
        "/items/excelsa_coffee_bean": "\u7279\u7ea7\u5496\u5561\u8c46",
        "/items/fieriosa_coffee_bean": "\u706b\u5c71\u5496\u5561\u8c46",
        "/items/spacia_coffee_bean": "\u592a\u7a7a\u5496\u5561\u8c46",
        "/items/green_tea_leaf": "\u7eff\u8336\u53f6",
        "/items/black_tea_leaf": "\u9ed1\u8336\u53f6",
        "/items/burble_tea_leaf": "\u7d2b\u8336\u53f6",
        "/items/moolong_tea_leaf": "\u54de\u9f99\u8336\u53f6",
        "/items/red_tea_leaf": "\u7ea2\u8336\u53f6",
        "/items/emp_tea_leaf": "\u865a\u7a7a\u8336\u53f6",
        "/items/catalyst_of_coinification": "\u70b9\u91d1\u50ac\u5316\u5242",
        "/items/catalyst_of_decomposition": "\u5206\u89e3\u50ac\u5316\u5242",
        "/items/catalyst_of_transmutation": "\u8f6c\u5316\u50ac\u5316\u5242",
        "/items/prime_catalyst": "\u81f3\u9ad8\u50ac\u5316\u5242",
        "/items/snake_fang": "\u86c7\u7259",
        "/items/shoebill_feather": "\u9cb8\u5934\u9e73\u7fbd\u6bdb",
        "/items/snail_shell": "\u8717\u725b\u58f3",
        "/items/crab_pincer": "\u87f9\u94b3",
        "/items/turtle_shell": "\u4e4c\u9f9f\u58f3",
        "/items/marine_scale": "\u6d77\u6d0b\u9cde\u7247",
        "/items/treant_bark": "\u6811\u76ae",
        "/items/centaur_hoof": "\u534a\u4eba\u9a6c\u8e44",
        "/items/luna_wing": "\u6708\u795e\u7ffc",
        "/items/gobo_rag": "\u54e5\u5e03\u6797\u62b9\u5e03",
        "/items/goggles": "\u62a4\u76ee\u955c",
        "/items/magnifying_glass": "\u653e\u5927\u955c",
        "/items/eye_of_the_watcher": "\u89c2\u5bdf\u8005\u4e4b\u773c",
        "/items/icy_cloth": "\u51b0\u971c\u7ec7\u7269",
        "/items/flaming_cloth": "\u70c8\u7130\u7ec7\u7269",
        "/items/sorcerers_sole": "\u9b54\u6cd5\u5e08\u978b\u5e95",
        "/items/chrono_sphere": "\u65f6\u7a7a\u7403",
        "/items/frost_sphere": "\u51b0\u971c\u7403",
        "/items/panda_fluff": "\u718a\u732b\u7ed2",
        "/items/black_bear_fluff": "\u9ed1\u718a\u7ed2",
        "/items/grizzly_bear_fluff": "\u68d5\u718a\u7ed2",
        "/items/polar_bear_fluff": "\u5317\u6781\u718a\u7ed2",
        "/items/red_panda_fluff": "\u5c0f\u718a\u732b\u7ed2",
        "/items/magnet": "\u78c1\u94c1",
        "/items/stalactite_shard": "\u949f\u4e73\u77f3\u788e\u7247",
        "/items/living_granite": "\u82b1\u5c97\u5ca9",
        "/items/colossus_core": "\u5de8\u50cf\u6838\u5fc3",
        "/items/vampire_fang": "\u5438\u8840\u9b3c\u4e4b\u7259",
        "/items/werewolf_claw": "\u72fc\u4eba\u4e4b\u722a",
        "/items/revenant_anima": "\u4ea1\u8005\u4e4b\u9b42",
        "/items/soul_fragment": "\u7075\u9b42\u788e\u7247",
        "/items/infernal_ember": "\u5730\u72f1\u4f59\u70ec",
        "/items/demonic_core": "\u6076\u9b54\u6838\u5fc3",
        "/items/griffin_leather": "\u72ee\u9e6b\u4e4b\u76ae",
        "/items/manticore_sting": "\u874e\u72ee\u4e4b\u523a",
        "/items/jackalope_antler": "\u9e7f\u89d2\u5154\u4e4b\u89d2",
        "/items/dodocamel_plume": "\u6e21\u6e21\u9a7c\u4e4b\u7fce",
        "/items/griffin_talon": "\u72ee\u9e6b\u4e4b\u722a",
        "/items/chimerical_refinement_shard": "\u5947\u5e7b\u7cbe\u70bc\u788e\u7247",
        "/items/acrobats_ribbon": "\u6742\u6280\u5e08\u5f69\u5e26",
        "/items/magicians_cloth": "\u9b54\u672f\u5e08\u7ec7\u7269",
        "/items/chaotic_chain": "\u6df7\u6c8c\u9501\u94fe",
        "/items/cursed_ball": "\u8bc5\u5492\u4e4b\u7403",
        "/items/sinister_refinement_shard": "\u9634\u68ee\u7cbe\u70bc\u788e\u7247",
        "/items/royal_cloth": "\u7687\u5bb6\u7ec7\u7269",
        "/items/knights_ingot": "\u9a91\u58eb\u4e4b\u952d",
        "/items/bishops_scroll": "\u4e3b\u6559\u5377\u8f74",
        "/items/regal_jewel": "\u541b\u738b\u5b9d\u77f3",
        "/items/sundering_jewel": "\u88c2\u7a7a\u5b9d\u77f3",
        "/items/enchanted_refinement_shard": "\u79d8\u6cd5\u7cbe\u70bc\u788e\u7247",
        "/items/marksman_brooch": "\u795e\u5c04\u80f8\u9488",
        "/items/corsair_crest": "\u63a0\u593a\u8005\u5fbd\u7ae0",
        "/items/damaged_anchor": "\u7834\u635f\u8239\u951a",
        "/items/maelstrom_plating": "\u6012\u6d9b\u7532\u7247",
        "/items/kraken_leather": "\u514b\u62c9\u80af\u76ae\u9769",
        "/items/kraken_fang": "\u514b\u62c9\u80af\u4e4b\u7259",
        "/items/pirate_refinement_shard": "\u6d77\u76d7\u7cbe\u70bc\u788e\u7247",
        "/items/pathbreaker_lodestone": "\u5f00\u8def\u8005\u78c1\u77f3",
        "/items/pathfinder_lodestone": "\u63a2\u8def\u8005\u78c1\u77f3",
        "/items/pathseeker_lodestone": "\u5bfb\u8def\u8005\u78c1\u77f3",
        "/items/labyrinth_refinement_shard": "\u8ff7\u5bab\u7cbe\u70bc\u788e\u7247",
        "/items/butter_of_proficiency": "\u7cbe\u901a\u4e4b\u6cb9",
        "/items/thread_of_expertise": "\u4e13\u7cbe\u4e4b\u7ebf",
        "/items/branch_of_insight": "\u6d1e\u5bdf\u4e4b\u679d",
        "/items/gluttonous_energy": "\u8d2a\u98df\u80fd\u91cf",
        "/items/guzzling_energy": "\u66b4\u996e\u80fd\u91cf",
        "/items/milking_essence": "\u6324\u5976\u7cbe\u534e",
        "/items/foraging_essence": "\u91c7\u6458\u7cbe\u534e",
        "/items/woodcutting_essence": "\u4f10\u6728\u7cbe\u534e",
        "/items/cheesesmithing_essence": "\u5976\u916a\u953b\u9020\u7cbe\u534e",
        "/items/crafting_essence": "\u5236\u4f5c\u7cbe\u534e",
        "/items/tailoring_essence": "\u7f1d\u7eab\u7cbe\u534e",
        "/items/cooking_essence": "\u70f9\u996a\u7cbe\u534e",
        "/items/brewing_essence": "\u51b2\u6ce1\u7cbe\u534e",
        "/items/alchemy_essence": "\u70bc\u91d1\u7cbe\u534e",
        "/items/enhancing_essence": "\u5f3a\u5316\u7cbe\u534e",
        "/items/swamp_essence": "\u6cbc\u6cfd\u7cbe\u534e",
        "/items/aqua_essence": "\u6d77\u6d0b\u7cbe\u534e",
        "/items/jungle_essence": "\u4e1b\u6797\u7cbe\u534e",
        "/items/gobo_essence": "\u54e5\u5e03\u6797\u7cbe\u534e",
        "/items/eyessence": "\u773c\u7cbe\u534e",
        "/items/sorcerer_essence": "\u6cd5\u5e08\u7cbe\u534e",
        "/items/bear_essence": "\u718a\u718a\u7cbe\u534e",
        "/items/golem_essence": "\u9b54\u50cf\u7cbe\u534e",
        "/items/twilight_essence": "\u66ae\u5149\u7cbe\u534e",
        "/items/abyssal_essence": "\u5730\u72f1\u7cbe\u534e",
        "/items/chimerical_essence": "\u5947\u5e7b\u7cbe\u534e",
        "/items/sinister_essence": "\u9634\u68ee\u7cbe\u534e",
        "/items/enchanted_essence": "\u79d8\u6cd5\u7cbe\u534e",
        "/items/pirate_essence": "\u6d77\u76d7\u7cbe\u534e",
        "/items/labyrinth_essence": "\u8ff7\u5bab\u7cbe\u534e",
        "/items/task_crystal": "\u4efb\u52a1\u6c34\u6676",
        "/items/star_fragment": "\u661f\u5149\u788e\u7247",
        "/items/pearl": "\u73cd\u73e0",
        "/items/amber": "\u7425\u73c0",
        "/items/garnet": "\u77f3\u69b4\u77f3",
        "/items/jade": "\u7fe1\u7fe0",
        "/items/amethyst": "\u7d2b\u6c34\u6676",
        "/items/moonstone": "\u6708\u4eae\u77f3",
        "/items/sunstone": "\u592a\u9633\u77f3",
        "/items/philosophers_stone": "\u8d24\u8005\u4e4b\u77f3",
        "/items/crushed_pearl": "\u73cd\u73e0\u788e\u7247",
        "/items/crushed_amber": "\u7425\u73c0\u788e\u7247",
        "/items/crushed_garnet": "\u77f3\u69b4\u77f3\u788e\u7247",
        "/items/crushed_jade": "\u7fe1\u7fe0\u788e\u7247",
        "/items/crushed_amethyst": "\u7d2b\u6c34\u6676\u788e\u7247",
        "/items/crushed_moonstone": "\u6708\u4eae\u77f3\u788e\u7247",
        "/items/crushed_sunstone": "\u592a\u9633\u77f3\u788e\u7247",
        "/items/crushed_philosophers_stone": "\u8d24\u8005\u4e4b\u77f3\u788e\u7247",
        "/items/shard_of_protection": "\u4fdd\u62a4\u788e\u7247",
        "/items/mirror_of_protection": "\u4fdd\u62a4\u4e4b\u955c",
        "/items/philosophers_mirror": "\u8d24\u8005\u4e4b\u955c",
        "/items/basic_torch": "\u57fa\u7840\u706b\u628a",
        "/items/advanced_torch": "\u8fdb\u9636\u706b\u628a",
        "/items/expert_torch": "\u4e13\u5bb6\u706b\u628a",
        "/items/basic_shroud": "\u57fa\u7840\u6597\u7bf7",
        "/items/advanced_shroud": "\u8fdb\u9636\u6597\u7bf7",
        "/items/expert_shroud": "\u4e13\u5bb6\u6597\u7bf7",
        "/items/basic_beacon": "\u57fa\u7840\u63a2\u7167\u706f",
        "/items/advanced_beacon": "\u8fdb\u9636\u63a2\u7167\u706f",
        "/items/expert_beacon": "\u4e13\u5bb6\u63a2\u7167\u706f",
        "/items/basic_food_crate": "\u57fa\u7840\u98df\u7269\u7bb1",
        "/items/advanced_food_crate": "\u8fdb\u9636\u98df\u7269\u7bb1",
        "/items/expert_food_crate": "\u4e13\u5bb6\u98df\u7269\u7bb1",
        "/items/basic_tea_crate": "\u57fa\u7840\u8336\u53f6\u7bb1",
        "/items/advanced_tea_crate": "\u8fdb\u9636\u8336\u53f6\u7bb1",
        "/items/expert_tea_crate": "\u4e13\u5bb6\u8336\u53f6\u7bb1",
        "/items/basic_coffee_crate": "\u57fa\u7840\u5496\u5561\u7bb1",
        "/items/advanced_coffee_crate": "\u8fdb\u9636\u5496\u5561\u7bb1",
        "/items/expert_coffee_crate": "\u4e13\u5bb6\u5496\u5561\u7bb1",
        "/items/constellation_token": "\u661f\u5ea7\u4ee3\u5e01",
        "/items/guild_token": "\u516c\u4f1a\u4ee3\u5e01",
        "/items/green_guild_credit": "\u7eff\u8272\u516c\u4f1a\u4fe1\u7528\u70b9",
        "/items/brown_guild_credit": "\u68d5\u8272\u516c\u4f1a\u4fe1\u7528\u70b9",
        "/items/white_guild_credit": "\u767d\u8272\u516c\u4f1a\u4fe1\u7528\u70b9",
        "/items/blue_guild_credit": "\u84dd\u8272\u516c\u4f1a\u4fe1\u7528\u70b9",
        "/items/purple_guild_credit": "\u7d2b\u8272\u516c\u4f1a\u4fe1\u7528\u70b9",
        "/items/red_guild_credit": "\u7ea2\u8272\u516c\u4f1a\u4fe1\u7528\u70b9",
        "/items/silver_guild_credit": "\u94f6\u8272\u516c\u4f1a\u4fe1\u7528\u70b9",
        "/items/gold_guild_credit": "\u91d1\u8272\u516c\u4f1a\u4fe1\u7528\u70b9",
        "/items/constellation_chest": "\u661f\u5ea7\u5b9d\u7bb1",
        "/items/constellation_refinement_chest": "\u661f\u5ea7\u7cbe\u70bc\u5b9d\u7bb1",
        "/items/dragon_key_fragment": "\u5de8\u9f99\u94a5\u5319\u788e\u7247",
        "/items/constellation_entry_key": "\u661f\u5ea7\u94a5\u5319",
        "/items/constellation_chest_key": "\u661f\u5ea7\u5b9d\u7bb1\u94a5\u5319",
        "/items/dragon_scale_coffee": "\u9f99\u9cde\u5496\u5561",
        "/items/taurus_slasher": "\u91d1\u725b\u5173\u5200",
        "/items/taurus_slasher_refined": "\u91d1\u725b\u5173\u5200 \u2605",
        "/items/explorers_watch": "\u63a2\u7d22\u5bb6\u624b\u73af",
        "/items/explorers_watch_refined": "\u63a2\u7d22\u5bb6\u624b\u73af \u2605",
        "/items/orions_shield": "\u730e\u6237\u76fe",
        "/items/orions_shield_refined": "\u730e\u6237\u76fe \u2605",
        "/items/explorers_hat": "\u63a2\u7d22\u5bb6\u5e3d",
        "/items/explorers_hat_refined": "\u63a2\u7d22\u5bb6\u5e3d \u2605",
        "/items/explorers_gloves": "\u63a2\u7d22\u5bb6\u624b\u5957",
        "/items/explorers_gloves_refined": "\u63a2\u7d22\u5bb6\u624b\u5957 \u2605",
        "/items/gemini_gloves": "\u53cc\u5b50\u624b\u5957",
        "/items/gemini_gloves_refined": "\u53cc\u5b50\u624b\u5957 \u2605",
        "/items/explorers_boots": "\u63a2\u7d22\u5bb6\u9774",
        "/items/explorers_boots_refined": "\u63a2\u7d22\u5bb6\u9774 \u2605",
        "/items/talisman_belt": "\u7b26\u77f3\u8170\u5e26",
        "/items/dragon_belt": "\u5de8\u9f99\u8170\u5e26",
        "/items/orions_belt": "\u730e\u6237\u8170\u5e26",
        "/items/orions_belt_refined": "\u730e\u6237\u8170\u5e26 \u2605",
        "/items/eternal_milk": "\u6c38\u6052\u725b\u5976",
        "/items/eternal_cheese": "\u6c38\u6052\u5976\u916a",
        "/items/ancient_log": "\u8fdc\u53e4\u539f\u6728",
        "/items/ancient_lumber": "\u8fdc\u53e4\u6728\u677f",
        "/items/dragon_hide": "\u9f99\u76ae",
        "/items/dragon_leather": "\u9f99\u76ae\u9769",
        "/items/ethereal_fiber": "\u7a7a\u7075\u7ea4\u7ef4",
        "/items/ethereal_fabric": "\u7a7a\u7075\u5e03\u6599",
        "/items/dragon_scale": "\u9f99\u9cde",
        "/items/dragon_claw": "\u9f99\u722a",
        "/items/elder_eye": "\u8fdc\u53e4\u5de8\u9f99\u4e4b\u773c",
        "/items/gemini_sigil": "\u53cc\u5b50\u5370\u8bb0",
        "/items/orions_light": "\u730e\u6237\u4e4b\u5149",
        "/items/orions_star": "\u730e\u6237\u4e4b\u661f",
        "/items/dracos_eye": "\u5929\u9f99\u4e4b\u773c",
        "/items/taurus_horn": "\u91d1\u725b\u4e4b\u89d2",
        "/items/constellation_refinement_shard": "\u661f\u5ea7\u7cbe\u70bc\u788e\u7247",
        "/items/explorers_compass": "\u63a2\u7d22\u5bb6\u7f57\u76d8",
        "/items/constellation_essence": "\u661f\u5ea7\u7cbe\u534e",
        "/items/basic_talisman_core": "\u57fa\u7840\u7b26\u77f3\u6838\u5fc3",
        "/items/advanced_talisman_core": "\u9ad8\u7ea7\u7b26\u77f3\u6838\u5fc3",
        "/items/expert_talisman_core": "\u4e13\u5bb6\u7b26\u77f3\u6838\u5fc3",
        "/items/creation_rune": "\u521b\u9020\u7b26\u6587",
        "/items/change_rune": "\u53d8\u5316\u7b26\u6587",
        "/items/destruction_rune": "\u6bc1\u706d\u7b26\u6587",
        "/items/power_rune": "\u529b\u91cf\u7b26\u6587",
        "/items/chaos_rune": "\u6df7\u6c8c\u7b26\u6587",
        "/items/purity_rune": "\u7eaf\u51c0\u7b26\u6587",
        "/items/balance_rune": "\u5e73\u8861\u7b26\u6587",
        "/items/infinity_rune": "\u65e0\u9650\u7b26\u6587",
        "/items/reshaping_orb": "\u91cd\u5851\u7075\u73e0",
        "/items/reforging_orb": "\u91cd\u94f8\u7075\u73e0",
        "/items/focus_orb": "\u4e13\u6ce8\u7075\u73e0",
        "/items/mutation_orb": "\u7a81\u53d8\u7075\u73e0",
        "/items/exchange_orb": "\u7f6e\u6362\u7075\u73e0",
        "/items/attunement_orb": "\u8c03\u8c10\u7075\u73e0",
        "/items/binding_orb": "\u9501\u5b9a\u7075\u73e0"
    };

    const ZHActionNames = {
        "/actions/milking/cow": "\u5976\u725b",
        "/actions/milking/verdant_cow": "\u7fe0\u7eff\u5976\u725b",
        "/actions/milking/azure_cow": "\u851a\u84dd\u5976\u725b",
        "/actions/milking/burble_cow": "\u6df1\u7d2b\u5976\u725b",
        "/actions/milking/crimson_cow": "\u7edb\u7ea2\u5976\u725b",
        "/actions/milking/unicow": "\u5f69\u8679\u5976\u725b",
        "/actions/milking/holy_cow": "\u795e\u5723\u5976\u725b",
        "/actions/foraging/egg": "\u9e21\u86cb",
        "/actions/foraging/wheat": "\u5c0f\u9ea6",
        "/actions/foraging/sugar": "\u7cd6",
        "/actions/foraging/cotton": "\u68c9\u82b1",
        "/actions/foraging/farmland": "\u7fe0\u91ce\u519c\u573a",
        "/actions/foraging/blueberry": "\u84dd\u8393",
        "/actions/foraging/apple": "\u82f9\u679c",
        "/actions/foraging/arabica_coffee_bean": "\u4f4e\u7ea7\u5496\u5561\u8c46",
        "/actions/foraging/flax": "\u4e9a\u9ebb",
        "/actions/foraging/shimmering_lake": "\u6ce2\u5149\u6e56\u6cca",
        "/actions/foraging/blackberry": "\u9ed1\u8393",
        "/actions/foraging/orange": "\u6a59\u5b50",
        "/actions/foraging/robusta_coffee_bean": "\u4e2d\u7ea7\u5496\u5561\u8c46",
        "/actions/foraging/misty_forest": "\u8ff7\u96fe\u68ee\u6797",
        "/actions/foraging/strawberry": "\u8349\u8393",
        "/actions/foraging/plum": "\u674e\u5b50",
        "/actions/foraging/liberica_coffee_bean": "\u9ad8\u7ea7\u5496\u5561\u8c46",
        "/actions/foraging/bamboo_branch": "\u7af9\u5b50",
        "/actions/foraging/burble_beach": "\u6df1\u7d2b\u6c99\u6ee9",
        "/actions/foraging/mooberry": "\u54de\u8393",
        "/actions/foraging/peach": "\u6843\u5b50",
        "/actions/foraging/excelsa_coffee_bean": "\u7279\u7ea7\u5496\u5561\u8c46",
        "/actions/foraging/cocoon": "\u8695\u8327",
        "/actions/foraging/silly_cow_valley": "\u50bb\u725b\u5c71\u8c37",
        "/actions/foraging/marsberry": "\u706b\u661f\u8393",
        "/actions/foraging/dragon_fruit": "\u706b\u9f99\u679c",
        "/actions/foraging/fieriosa_coffee_bean": "\u706b\u5c71\u5496\u5561\u8c46",
        "/actions/foraging/olympus_mons": "\u5965\u6797\u5339\u65af\u5c71",
        "/actions/foraging/spaceberry": "\u592a\u7a7a\u8393",
        "/actions/foraging/star_fruit": "\u6768\u6843",
        "/actions/foraging/spacia_coffee_bean": "\u592a\u7a7a\u5496\u5561\u8c46",
        "/actions/foraging/radiant_fiber": "\u5149\u8f89\u7ea4\u7ef4",
        "/actions/foraging/asteroid_belt": "\u5c0f\u884c\u661f\u5e26",
        "/actions/woodcutting/tree": "\u6811",
        "/actions/woodcutting/birch_tree": "\u6866\u6811",
        "/actions/woodcutting/cedar_tree": "\u96ea\u677e\u6811",
        "/actions/woodcutting/purpleheart_tree": "\u7d2b\u5fc3\u6811",
        "/actions/woodcutting/ginkgo_tree": "\u94f6\u674f\u6811",
        "/actions/woodcutting/redwood_tree": "\u7ea2\u6749\u6811",
        "/actions/woodcutting/arcane_tree": "\u5965\u79d8\u6811",
        "/actions/cheesesmithing/cheese": "\u5976\u916a",
        "/actions/cheesesmithing/cheese_boots": "\u5976\u916a\u9774",
        "/actions/cheesesmithing/cheese_gauntlets": "\u5976\u916a\u62a4\u624b",
        "/actions/cheesesmithing/cheese_sword": "\u5976\u916a\u5251",
        "/actions/cheesesmithing/cheese_brush": "\u5976\u916a\u5237\u5b50",
        "/actions/cheesesmithing/cheese_shears": "\u5976\u916a\u526a\u5200",
        "/actions/cheesesmithing/cheese_hatchet": "\u5976\u916a\u65a7\u5934",
        "/actions/cheesesmithing/cheese_spear": "\u5976\u916a\u957f\u67aa",
        "/actions/cheesesmithing/cheese_hammer": "\u5976\u916a\u9524\u5b50",
        "/actions/cheesesmithing/cheese_chisel": "\u5976\u916a\u51ff\u5b50",
        "/actions/cheesesmithing/cheese_needle": "\u5976\u916a\u9488",
        "/actions/cheesesmithing/cheese_spatula": "\u5976\u916a\u9505\u94f2",
        "/actions/cheesesmithing/cheese_pot": "\u5976\u916a\u58f6",
        "/actions/cheesesmithing/cheese_mace": "\u5976\u916a\u9489\u5934\u9524",
        "/actions/cheesesmithing/cheese_alembic": "\u5976\u916a\u84b8\u998f\u5668",
        "/actions/cheesesmithing/cheese_enhancer": "\u5976\u916a\u5f3a\u5316\u5668",
        "/actions/cheesesmithing/cheese_helmet": "\u5976\u916a\u5934\u76d4",
        "/actions/cheesesmithing/cheese_buckler": "\u5976\u916a\u5706\u76fe",
        "/actions/cheesesmithing/cheese_bulwark": "\u5976\u916a\u91cd\u76fe",
        "/actions/cheesesmithing/cheese_plate_legs": "\u5976\u916a\u817f\u7532",
        "/actions/cheesesmithing/cheese_plate_body": "\u5976\u916a\u80f8\u7532",
        "/actions/cheesesmithing/verdant_cheese": "\u7fe0\u7eff\u5976\u916a",
        "/actions/cheesesmithing/verdant_boots": "\u7fe0\u7eff\u9774",
        "/actions/cheesesmithing/verdant_gauntlets": "\u7fe0\u7eff\u62a4\u624b",
        "/actions/cheesesmithing/verdant_sword": "\u7fe0\u7eff\u5251",
        "/actions/cheesesmithing/verdant_brush": "\u7fe0\u7eff\u5237\u5b50",
        "/actions/cheesesmithing/verdant_shears": "\u7fe0\u7eff\u526a\u5200",
        "/actions/cheesesmithing/verdant_hatchet": "\u7fe0\u7eff\u65a7\u5934",
        "/actions/cheesesmithing/verdant_spear": "\u7fe0\u7eff\u957f\u67aa",
        "/actions/cheesesmithing/verdant_hammer": "\u7fe0\u7eff\u9524\u5b50",
        "/actions/cheesesmithing/verdant_chisel": "\u7fe0\u7eff\u51ff\u5b50",
        "/actions/cheesesmithing/verdant_needle": "\u7fe0\u7eff\u9488",
        "/actions/cheesesmithing/verdant_spatula": "\u7fe0\u7eff\u9505\u94f2",
        "/actions/cheesesmithing/verdant_pot": "\u7fe0\u7eff\u58f6",
        "/actions/cheesesmithing/verdant_mace": "\u7fe0\u7eff\u9489\u5934\u9524",
        "/actions/cheesesmithing/snake_fang_dirk": "\u86c7\u7259\u77ed\u5251",
        "/actions/cheesesmithing/verdant_alembic": "\u7fe0\u7eff\u84b8\u998f\u5668",
        "/actions/cheesesmithing/verdant_enhancer": "\u7fe0\u7eff\u5f3a\u5316\u5668",
        "/actions/cheesesmithing/verdant_helmet": "\u7fe0\u7eff\u5934\u76d4",
        "/actions/cheesesmithing/verdant_buckler": "\u7fe0\u7eff\u5706\u76fe",
        "/actions/cheesesmithing/verdant_bulwark": "\u7fe0\u7eff\u91cd\u76fe",
        "/actions/cheesesmithing/verdant_plate_legs": "\u7fe0\u7eff\u817f\u7532",
        "/actions/cheesesmithing/verdant_plate_body": "\u7fe0\u7eff\u80f8\u7532",
        "/actions/cheesesmithing/azure_cheese": "\u851a\u84dd\u5976\u916a",
        "/actions/cheesesmithing/azure_boots": "\u851a\u84dd\u9774",
        "/actions/cheesesmithing/basic_beacon": "\u57fa\u7840\u63a2\u7167\u706f",
        "/actions/cheesesmithing/azure_gauntlets": "\u851a\u84dd\u62a4\u624b",
        "/actions/cheesesmithing/azure_sword": "\u851a\u84dd\u5251",
        "/actions/cheesesmithing/azure_brush": "\u851a\u84dd\u5237\u5b50",
        "/actions/cheesesmithing/azure_shears": "\u851a\u84dd\u526a\u5200",
        "/actions/cheesesmithing/azure_hatchet": "\u851a\u84dd\u65a7\u5934",
        "/actions/cheesesmithing/azure_spear": "\u851a\u84dd\u957f\u67aa",
        "/actions/cheesesmithing/azure_hammer": "\u851a\u84dd\u9524\u5b50",
        "/actions/cheesesmithing/azure_chisel": "\u851a\u84dd\u51ff\u5b50",
        "/actions/cheesesmithing/azure_needle": "\u851a\u84dd\u9488",
        "/actions/cheesesmithing/azure_spatula": "\u851a\u84dd\u9505\u94f2",
        "/actions/cheesesmithing/azure_pot": "\u851a\u84dd\u58f6",
        "/actions/cheesesmithing/azure_mace": "\u851a\u84dd\u9489\u5934\u9524",
        "/actions/cheesesmithing/pincer_gloves": "\u87f9\u94b3\u624b\u5957",
        "/actions/cheesesmithing/azure_alembic": "\u851a\u84dd\u84b8\u998f\u5668",
        "/actions/cheesesmithing/azure_enhancer": "\u851a\u84dd\u5f3a\u5316\u5668",
        "/actions/cheesesmithing/azure_helmet": "\u851a\u84dd\u5934\u76d4",
        "/actions/cheesesmithing/azure_buckler": "\u851a\u84dd\u5706\u76fe",
        "/actions/cheesesmithing/azure_bulwark": "\u851a\u84dd\u91cd\u76fe",
        "/actions/cheesesmithing/azure_plate_legs": "\u851a\u84dd\u817f\u7532",
        "/actions/cheesesmithing/snail_shell_helmet": "\u8717\u725b\u58f3\u5934\u76d4",
        "/actions/cheesesmithing/azure_plate_body": "\u851a\u84dd\u80f8\u7532",
        "/actions/cheesesmithing/turtle_shell_legs": "\u9f9f\u58f3\u817f\u7532",
        "/actions/cheesesmithing/turtle_shell_body": "\u9f9f\u58f3\u80f8\u7532",
        "/actions/cheesesmithing/burble_cheese": "\u6df1\u7d2b\u5976\u916a",
        "/actions/cheesesmithing/burble_boots": "\u6df1\u7d2b\u9774",
        "/actions/cheesesmithing/burble_gauntlets": "\u6df1\u7d2b\u62a4\u624b",
        "/actions/cheesesmithing/burble_sword": "\u6df1\u7d2b\u5251",
        "/actions/cheesesmithing/burble_brush": "\u6df1\u7d2b\u5237\u5b50",
        "/actions/cheesesmithing/burble_shears": "\u6df1\u7d2b\u526a\u5200",
        "/actions/cheesesmithing/burble_hatchet": "\u6df1\u7d2b\u65a7\u5934",
        "/actions/cheesesmithing/burble_spear": "\u6df1\u7d2b\u957f\u67aa",
        "/actions/cheesesmithing/burble_hammer": "\u6df1\u7d2b\u9524\u5b50",
        "/actions/cheesesmithing/burble_chisel": "\u6df1\u7d2b\u51ff\u5b50",
        "/actions/cheesesmithing/burble_needle": "\u6df1\u7d2b\u9488",
        "/actions/cheesesmithing/burble_spatula": "\u6df1\u7d2b\u9505\u94f2",
        "/actions/cheesesmithing/burble_pot": "\u6df1\u7d2b\u58f6",
        "/actions/cheesesmithing/burble_mace": "\u6df1\u7d2b\u9489\u5934\u9524",
        "/actions/cheesesmithing/burble_alembic": "\u6df1\u7d2b\u84b8\u998f\u5668",
        "/actions/cheesesmithing/burble_enhancer": "\u6df1\u7d2b\u5f3a\u5316\u5668",
        "/actions/cheesesmithing/burble_helmet": "\u6df1\u7d2b\u5934\u76d4",
        "/actions/cheesesmithing/burble_buckler": "\u6df1\u7d2b\u5706\u76fe",
        "/actions/cheesesmithing/burble_bulwark": "\u6df1\u7d2b\u91cd\u76fe",
        "/actions/cheesesmithing/burble_plate_legs": "\u6df1\u7d2b\u817f\u7532",
        "/actions/cheesesmithing/burble_plate_body": "\u6df1\u7d2b\u80f8\u7532",
        "/actions/cheesesmithing/crimson_cheese": "\u7edb\u7ea2\u5976\u916a",
        "/actions/cheesesmithing/crimson_boots": "\u7edb\u7ea2\u9774",
        "/actions/cheesesmithing/advanced_beacon": "\u8fdb\u9636\u63a2\u7167\u706f",
        "/actions/cheesesmithing/crimson_gauntlets": "\u7edb\u7ea2\u62a4\u624b",
        "/actions/cheesesmithing/crimson_sword": "\u7edb\u7ea2\u5251",
        "/actions/cheesesmithing/crimson_brush": "\u7edb\u7ea2\u5237\u5b50",
        "/actions/cheesesmithing/crimson_shears": "\u7edb\u7ea2\u526a\u5200",
        "/actions/cheesesmithing/crimson_hatchet": "\u7edb\u7ea2\u65a7\u5934",
        "/actions/cheesesmithing/crimson_spear": "\u7edb\u7ea2\u957f\u67aa",
        "/actions/cheesesmithing/crimson_hammer": "\u7edb\u7ea2\u9524\u5b50",
        "/actions/cheesesmithing/crimson_chisel": "\u7edb\u7ea2\u51ff\u5b50",
        "/actions/cheesesmithing/crimson_needle": "\u7edb\u7ea2\u9488",
        "/actions/cheesesmithing/crimson_spatula": "\u7edb\u7ea2\u9505\u94f2",
        "/actions/cheesesmithing/crimson_pot": "\u7edb\u7ea2\u58f6",
        "/actions/cheesesmithing/crimson_mace": "\u7edb\u7ea2\u9489\u5934\u9524",
        "/actions/cheesesmithing/crimson_alembic": "\u7edb\u7ea2\u84b8\u998f\u5668",
        "/actions/cheesesmithing/crimson_enhancer": "\u7edb\u7ea2\u5f3a\u5316\u5668",
        "/actions/cheesesmithing/crimson_helmet": "\u7edb\u7ea2\u5934\u76d4",
        "/actions/cheesesmithing/crimson_buckler": "\u7edb\u7ea2\u5706\u76fe",
        "/actions/cheesesmithing/crimson_bulwark": "\u7edb\u7ea2\u91cd\u76fe",
        "/actions/cheesesmithing/crimson_plate_legs": "\u7edb\u7ea2\u817f\u7532",
        "/actions/cheesesmithing/vision_helmet": "\u89c6\u89c9\u5934\u76d4",
        "/actions/cheesesmithing/vision_shield": "\u89c6\u89c9\u76fe",
        "/actions/cheesesmithing/crimson_plate_body": "\u7edb\u7ea2\u80f8\u7532",
        "/actions/cheesesmithing/rainbow_cheese": "\u5f69\u8679\u5976\u916a",
        "/actions/cheesesmithing/rainbow_boots": "\u5f69\u8679\u9774",
        "/actions/cheesesmithing/black_bear_shoes": "\u9ed1\u718a\u978b",
        "/actions/cheesesmithing/grizzly_bear_shoes": "\u68d5\u718a\u978b",
        "/actions/cheesesmithing/polar_bear_shoes": "\u5317\u6781\u718a\u978b",
        "/actions/cheesesmithing/rainbow_gauntlets": "\u5f69\u8679\u62a4\u624b",
        "/actions/cheesesmithing/rainbow_sword": "\u5f69\u8679\u5251",
        "/actions/cheesesmithing/panda_gloves": "\u718a\u732b\u624b\u5957",
        "/actions/cheesesmithing/rainbow_brush": "\u5f69\u8679\u5237\u5b50",
        "/actions/cheesesmithing/rainbow_shears": "\u5f69\u8679\u526a\u5200",
        "/actions/cheesesmithing/rainbow_hatchet": "\u5f69\u8679\u65a7\u5934",
        "/actions/cheesesmithing/rainbow_spear": "\u5f69\u8679\u957f\u67aa",
        "/actions/cheesesmithing/rainbow_hammer": "\u5f69\u8679\u9524\u5b50",
        "/actions/cheesesmithing/rainbow_chisel": "\u5f69\u8679\u51ff\u5b50",
        "/actions/cheesesmithing/rainbow_needle": "\u5f69\u8679\u9488",
        "/actions/cheesesmithing/rainbow_spatula": "\u5f69\u8679\u9505\u94f2",
        "/actions/cheesesmithing/rainbow_pot": "\u5f69\u8679\u58f6",
        "/actions/cheesesmithing/rainbow_mace": "\u5f69\u8679\u9489\u5934\u9524",
        "/actions/cheesesmithing/rainbow_alembic": "\u5f69\u8679\u84b8\u998f\u5668",
        "/actions/cheesesmithing/rainbow_enhancer": "\u5f69\u8679\u5f3a\u5316\u5668",
        "/actions/cheesesmithing/rainbow_helmet": "\u5f69\u8679\u5934\u76d4",
        "/actions/cheesesmithing/rainbow_buckler": "\u5f69\u8679\u5706\u76fe",
        "/actions/cheesesmithing/rainbow_bulwark": "\u5f69\u8679\u91cd\u76fe",
        "/actions/cheesesmithing/rainbow_plate_legs": "\u5f69\u8679\u817f\u7532",
        "/actions/cheesesmithing/rainbow_plate_body": "\u5f69\u8679\u80f8\u7532",
        "/actions/cheesesmithing/holy_cheese": "\u795e\u5723\u5976\u916a",
        "/actions/cheesesmithing/holy_boots": "\u795e\u5723\u9774",
        "/actions/cheesesmithing/expert_beacon": "\u4e13\u5bb6\u63a2\u7167\u706f",
        "/actions/cheesesmithing/holy_gauntlets": "\u795e\u5723\u62a4\u624b",
        "/actions/cheesesmithing/holy_sword": "\u795e\u5723\u5251",
        "/actions/cheesesmithing/holy_brush": "\u795e\u5723\u5237\u5b50",
        "/actions/cheesesmithing/holy_shears": "\u795e\u5723\u526a\u5200",
        "/actions/cheesesmithing/holy_hatchet": "\u795e\u5723\u65a7\u5934",
        "/actions/cheesesmithing/holy_spear": "\u795e\u5723\u957f\u67aa",
        "/actions/cheesesmithing/holy_hammer": "\u795e\u5723\u9524\u5b50",
        "/actions/cheesesmithing/holy_chisel": "\u795e\u5723\u51ff\u5b50",
        "/actions/cheesesmithing/holy_needle": "\u795e\u5723\u9488",
        "/actions/cheesesmithing/holy_spatula": "\u795e\u5723\u9505\u94f2",
        "/actions/cheesesmithing/holy_pot": "\u795e\u5723\u58f6",
        "/actions/cheesesmithing/holy_mace": "\u795e\u5723\u9489\u5934\u9524",
        "/actions/cheesesmithing/magnetic_gloves": "\u78c1\u529b\u624b\u5957",
        "/actions/cheesesmithing/stalactite_spear": "\u77f3\u949f\u957f\u67aa",
        "/actions/cheesesmithing/granite_bludgeon": "\u82b1\u5c97\u5ca9\u5927\u68d2",
        "/actions/cheesesmithing/vampire_fang_dirk": "\u5438\u8840\u9b3c\u77ed\u5251",
        "/actions/cheesesmithing/werewolf_slasher": "\u72fc\u4eba\u5173\u5200",
        "/actions/cheesesmithing/holy_alembic": "\u795e\u5723\u84b8\u998f\u5668",
        "/actions/cheesesmithing/holy_enhancer": "\u795e\u5723\u5f3a\u5316\u5668",
        "/actions/cheesesmithing/holy_helmet": "\u795e\u5723\u5934\u76d4",
        "/actions/cheesesmithing/holy_buckler": "\u795e\u5723\u5706\u76fe",
        "/actions/cheesesmithing/holy_bulwark": "\u795e\u5723\u91cd\u76fe",
        "/actions/cheesesmithing/holy_plate_legs": "\u795e\u5723\u817f\u7532",
        "/actions/cheesesmithing/holy_plate_body": "\u795e\u5723\u80f8\u7532",
        "/actions/cheesesmithing/celestial_brush": "\u661f\u7a7a\u5237\u5b50",
        "/actions/cheesesmithing/celestial_shears": "\u661f\u7a7a\u526a\u5200",
        "/actions/cheesesmithing/celestial_hatchet": "\u661f\u7a7a\u65a7\u5934",
        "/actions/cheesesmithing/celestial_hammer": "\u661f\u7a7a\u9524\u5b50",
        "/actions/cheesesmithing/celestial_chisel": "\u661f\u7a7a\u51ff\u5b50",
        "/actions/cheesesmithing/celestial_needle": "\u661f\u7a7a\u9488",
        "/actions/cheesesmithing/celestial_spatula": "\u661f\u7a7a\u9505\u94f2",
        "/actions/cheesesmithing/celestial_pot": "\u661f\u7a7a\u58f6",
        "/actions/cheesesmithing/celestial_alembic": "\u661f\u7a7a\u84b8\u998f\u5668",
        "/actions/cheesesmithing/celestial_enhancer": "\u661f\u7a7a\u5f3a\u5316\u5668",
        "/actions/cheesesmithing/colossus_plate_body": "\u5de8\u50cf\u80f8\u7532",
        "/actions/cheesesmithing/colossus_plate_legs": "\u5de8\u50cf\u817f\u7532",
        "/actions/cheesesmithing/demonic_plate_body": "\u6076\u9b54\u80f8\u7532",
        "/actions/cheesesmithing/demonic_plate_legs": "\u6076\u9b54\u817f\u7532",
        "/actions/cheesesmithing/spiked_bulwark": "\u5c16\u523a\u91cd\u76fe",
        "/actions/cheesesmithing/pathbreaker_boots": "\u5f00\u8def\u8005\u9774",
        "/actions/cheesesmithing/dodocamel_gauntlets": "\u6e21\u6e21\u9a7c\u62a4\u624b",
        "/actions/cheesesmithing/corsair_helmet": "\u63a0\u593a\u8005\u5934\u76d4",
        "/actions/cheesesmithing/knights_aegis": "\u9a91\u58eb\u76fe",
        "/actions/cheesesmithing/anchorbound_plate_legs": "\u951a\u5b9a\u817f\u7532",
        "/actions/cheesesmithing/maelstrom_plate_legs": "\u6012\u6d9b\u817f\u7532",
        "/actions/cheesesmithing/griffin_bulwark": "\u72ee\u9e6b\u91cd\u76fe",
        "/actions/cheesesmithing/furious_spear": "\u72c2\u6012\u957f\u67aa",
        "/actions/cheesesmithing/chaotic_flail": "\u6df7\u6c8c\u8fde\u67b7",
        "/actions/cheesesmithing/regal_sword": "\u541b\u738b\u4e4b\u5251",
        "/actions/cheesesmithing/anchorbound_plate_body": "\u951a\u5b9a\u80f8\u7532",
        "/actions/cheesesmithing/maelstrom_plate_body": "\u6012\u6d9b\u80f8\u7532",
        "/actions/cheesesmithing/pathbreaker_boots_refined": "\u5f00\u8def\u8005\u9774 \u2605",
        "/actions/cheesesmithing/dodocamel_gauntlets_refined": "\u6e21\u6e21\u9a7c\u62a4\u624b \u2605",
        "/actions/cheesesmithing/corsair_helmet_refined": "\u63a0\u593a\u8005\u5934\u76d4 \u2605",
        "/actions/cheesesmithing/knights_aegis_refined": "\u9a91\u58eb\u76fe \u2605",
        "/actions/cheesesmithing/anchorbound_plate_legs_refined": "\u951a\u5b9a\u817f\u7532 \u2605",
        "/actions/cheesesmithing/maelstrom_plate_legs_refined": "\u6012\u6d9b\u817f\u7532 \u2605",
        "/actions/cheesesmithing/griffin_bulwark_refined": "\u72ee\u9e6b\u91cd\u76fe \u2605",
        "/actions/cheesesmithing/furious_spear_refined": "\u72c2\u6012\u957f\u67aa \u2605",
        "/actions/cheesesmithing/chaotic_flail_refined": "\u6df7\u6c8c\u8fde\u67b7 \u2605",
        "/actions/cheesesmithing/regal_sword_refined": "\u541b\u738b\u4e4b\u5251 \u2605",
        "/actions/cheesesmithing/anchorbound_plate_body_refined": "\u951a\u5b9a\u80f8\u7532 \u2605",
        "/actions/cheesesmithing/maelstrom_plate_body_refined": "\u6012\u6d9b\u80f8\u7532 \u2605",
        "/actions/crafting/lumber": "\u6728\u677f",
        "/actions/crafting/wooden_crossbow": "\u6728\u5f29",
        "/actions/crafting/wooden_water_staff": "\u6728\u5236\u6c34\u6cd5\u6756",
        "/actions/crafting/basic_task_badge": "\u57fa\u7840\u4efb\u52a1\u5fbd\u7ae0",
        "/actions/crafting/advanced_task_badge": "\u9ad8\u7ea7\u4efb\u52a1\u5fbd\u7ae0",
        "/actions/crafting/expert_task_badge": "\u4e13\u5bb6\u4efb\u52a1\u5fbd\u7ae0",
        "/actions/crafting/wooden_shield": "\u6728\u76fe",
        "/actions/crafting/wooden_nature_staff": "\u6728\u5236\u81ea\u7136\u6cd5\u6756",
        "/actions/crafting/wooden_bow": "\u6728\u5f13",
        "/actions/crafting/wooden_fire_staff": "\u6728\u5236\u706b\u6cd5\u6756",
        "/actions/crafting/birch_lumber": "\u767d\u6866\u6728\u677f",
        "/actions/crafting/birch_crossbow": "\u6866\u6728\u5f29",
        "/actions/crafting/birch_water_staff": "\u6866\u6728\u6c34\u6cd5\u6756",
        "/actions/crafting/crushed_pearl": "\u73cd\u73e0\u788e\u7247",
        "/actions/crafting/birch_shield": "\u6866\u6728\u76fe",
        "/actions/crafting/birch_nature_staff": "\u6866\u6728\u81ea\u7136\u6cd5\u6756",
        "/actions/crafting/birch_bow": "\u6866\u6728\u5f13",
        "/actions/crafting/ring_of_gathering": "\u91c7\u96c6\u6212\u6307",
        "/actions/crafting/birch_fire_staff": "\u6866\u6728\u706b\u6cd5\u6756",
        "/actions/crafting/earrings_of_gathering": "\u91c7\u96c6\u8033\u73af",
        "/actions/crafting/cedar_lumber": "\u96ea\u677e\u6728\u677f",
        "/actions/crafting/cedar_crossbow": "\u96ea\u677e\u5f29",
        "/actions/crafting/cedar_water_staff": "\u96ea\u677e\u6c34\u6cd5\u6756",
        "/actions/crafting/basic_milking_charm": "\u57fa\u7840\u6324\u5976\u62a4\u7b26",
        "/actions/crafting/basic_foraging_charm": "\u57fa\u7840\u91c7\u6458\u62a4\u7b26",
        "/actions/crafting/basic_woodcutting_charm": "\u57fa\u7840\u4f10\u6728\u62a4\u7b26",
        "/actions/crafting/basic_cheesesmithing_charm": "\u57fa\u7840\u5976\u916a\u953b\u9020\u62a4\u7b26",
        "/actions/crafting/basic_crafting_charm": "\u57fa\u7840\u5236\u4f5c\u62a4\u7b26",
        "/actions/crafting/basic_tailoring_charm": "\u57fa\u7840\u7f1d\u7eab\u62a4\u7b26",
        "/actions/crafting/basic_cooking_charm": "\u57fa\u7840\u70f9\u996a\u62a4\u7b26",
        "/actions/crafting/basic_brewing_charm": "\u57fa\u7840\u51b2\u6ce1\u62a4\u7b26",
        "/actions/crafting/basic_alchemy_charm": "\u57fa\u7840\u70bc\u91d1\u62a4\u7b26",
        "/actions/crafting/basic_enhancing_charm": "\u57fa\u7840\u5f3a\u5316\u62a4\u7b26",
        "/actions/crafting/basic_torch": "\u57fa\u7840\u706b\u628a",
        "/actions/crafting/cedar_shield": "\u96ea\u677e\u76fe",
        "/actions/crafting/cedar_nature_staff": "\u96ea\u677e\u81ea\u7136\u6cd5\u6756",
        "/actions/crafting/cedar_bow": "\u96ea\u677e\u5f13",
        "/actions/crafting/crushed_amber": "\u7425\u73c0\u788e\u7247",
        "/actions/crafting/cedar_fire_staff": "\u96ea\u677e\u706b\u6cd5\u6756",
        "/actions/crafting/ring_of_essence_find": "\u7cbe\u534e\u53d1\u73b0\u6212\u6307",
        "/actions/crafting/earrings_of_essence_find": "\u7cbe\u534e\u53d1\u73b0\u8033\u73af",
        "/actions/crafting/necklace_of_efficiency": "\u6548\u7387\u9879\u94fe",
        "/actions/crafting/purpleheart_lumber": "\u7d2b\u5fc3\u6728\u677f",
        "/actions/crafting/purpleheart_crossbow": "\u7d2b\u5fc3\u5f29",
        "/actions/crafting/purpleheart_water_staff": "\u7d2b\u5fc3\u6c34\u6cd5\u6756",
        "/actions/crafting/purpleheart_shield": "\u7d2b\u5fc3\u76fe",
        "/actions/crafting/purpleheart_nature_staff": "\u7d2b\u5fc3\u81ea\u7136\u6cd5\u6756",
        "/actions/crafting/purpleheart_bow": "\u7d2b\u5fc3\u5f13",
        "/actions/crafting/advanced_milking_charm": "\u9ad8\u7ea7\u6324\u5976\u62a4\u7b26",
        "/actions/crafting/advanced_foraging_charm": "\u9ad8\u7ea7\u91c7\u6458\u62a4\u7b26",
        "/actions/crafting/advanced_woodcutting_charm": "\u9ad8\u7ea7\u4f10\u6728\u62a4\u7b26",
        "/actions/crafting/advanced_cheesesmithing_charm": "\u9ad8\u7ea7\u5976\u916a\u953b\u9020\u62a4\u7b26",
        "/actions/crafting/advanced_crafting_charm": "\u9ad8\u7ea7\u5236\u4f5c\u62a4\u7b26",
        "/actions/crafting/advanced_tailoring_charm": "\u9ad8\u7ea7\u7f1d\u7eab\u62a4\u7b26",
        "/actions/crafting/advanced_cooking_charm": "\u9ad8\u7ea7\u70f9\u996a\u62a4\u7b26",
        "/actions/crafting/advanced_brewing_charm": "\u9ad8\u7ea7\u51b2\u6ce1\u62a4\u7b26",
        "/actions/crafting/advanced_alchemy_charm": "\u9ad8\u7ea7\u70bc\u91d1\u62a4\u7b26",
        "/actions/crafting/advanced_enhancing_charm": "\u9ad8\u7ea7\u5f3a\u5316\u62a4\u7b26",
        "/actions/crafting/advanced_stamina_charm": "\u9ad8\u7ea7\u8010\u529b\u62a4\u7b26",
        "/actions/crafting/advanced_intelligence_charm": "\u9ad8\u7ea7\u667a\u529b\u62a4\u7b26",
        "/actions/crafting/advanced_attack_charm": "\u9ad8\u7ea7\u653b\u51fb\u62a4\u7b26",
        "/actions/crafting/advanced_defense_charm": "\u9ad8\u7ea7\u9632\u5fa1\u62a4\u7b26",
        "/actions/crafting/advanced_melee_charm": "\u9ad8\u7ea7\u8fd1\u6218\u62a4\u7b26",
        "/actions/crafting/advanced_ranged_charm": "\u9ad8\u7ea7\u8fdc\u7a0b\u62a4\u7b26",
        "/actions/crafting/advanced_magic_charm": "\u9ad8\u7ea7\u9b54\u6cd5\u62a4\u7b26",
        "/actions/crafting/crushed_garnet": "\u77f3\u69b4\u77f3\u788e\u7247",
        "/actions/crafting/crushed_jade": "\u7fe1\u7fe0\u788e\u7247",
        "/actions/crafting/crushed_amethyst": "\u7d2b\u6c34\u6676\u788e\u7247",
        "/actions/crafting/catalyst_of_coinification": "\u70b9\u91d1\u50ac\u5316\u5242",
        "/actions/crafting/treant_shield": "\u6811\u4eba\u76fe",
        "/actions/crafting/purpleheart_fire_staff": "\u7d2b\u5fc3\u706b\u6cd5\u6756",
        "/actions/crafting/ring_of_regeneration": "\u6062\u590d\u6212\u6307",
        "/actions/crafting/earrings_of_regeneration": "\u6062\u590d\u8033\u73af",
        "/actions/crafting/fighter_necklace": "\u6218\u58eb\u9879\u94fe",
        "/actions/crafting/ginkgo_lumber": "\u94f6\u674f\u6728\u677f",
        "/actions/crafting/ginkgo_crossbow": "\u94f6\u674f\u5f29",
        "/actions/crafting/ginkgo_water_staff": "\u94f6\u674f\u6c34\u6cd5\u6756",
        "/actions/crafting/ring_of_armor": "\u62a4\u7532\u6212\u6307",
        "/actions/crafting/catalyst_of_decomposition": "\u5206\u89e3\u50ac\u5316\u5242",
        "/actions/crafting/advanced_torch": "\u8fdb\u9636\u706b\u628a",
        "/actions/crafting/ginkgo_shield": "\u94f6\u674f\u76fe",
        "/actions/crafting/earrings_of_armor": "\u62a4\u7532\u8033\u73af",
        "/actions/crafting/ginkgo_nature_staff": "\u94f6\u674f\u81ea\u7136\u6cd5\u6756",
        "/actions/crafting/ranger_necklace": "\u5c04\u624b\u9879\u94fe",
        "/actions/crafting/ginkgo_bow": "\u94f6\u674f\u5f13",
        "/actions/crafting/ring_of_resistance": "\u6297\u6027\u6212\u6307",
        "/actions/crafting/crushed_moonstone": "\u6708\u4eae\u77f3\u788e\u7247",
        "/actions/crafting/ginkgo_fire_staff": "\u94f6\u674f\u706b\u6cd5\u6756",
        "/actions/crafting/earrings_of_resistance": "\u6297\u6027\u8033\u73af",
        "/actions/crafting/wizard_necklace": "\u5deb\u5e08\u9879\u94fe",
        "/actions/crafting/ring_of_rare_find": "\u7a00\u6709\u53d1\u73b0\u6212\u6307",
        "/actions/crafting/expert_milking_charm": "\u4e13\u5bb6\u6324\u5976\u62a4\u7b26",
        "/actions/crafting/expert_foraging_charm": "\u4e13\u5bb6\u91c7\u6458\u62a4\u7b26",
        "/actions/crafting/expert_woodcutting_charm": "\u4e13\u5bb6\u4f10\u6728\u62a4\u7b26",
        "/actions/crafting/expert_cheesesmithing_charm": "\u4e13\u5bb6\u5976\u916a\u953b\u9020\u62a4\u7b26",
        "/actions/crafting/expert_crafting_charm": "\u4e13\u5bb6\u5236\u4f5c\u62a4\u7b26",
        "/actions/crafting/expert_tailoring_charm": "\u4e13\u5bb6\u7f1d\u7eab\u62a4\u7b26",
        "/actions/crafting/expert_cooking_charm": "\u4e13\u5bb6\u70f9\u996a\u62a4\u7b26",
        "/actions/crafting/expert_brewing_charm": "\u4e13\u5bb6\u51b2\u6ce1\u62a4\u7b26",
        "/actions/crafting/expert_alchemy_charm": "\u4e13\u5bb6\u70bc\u91d1\u62a4\u7b26",
        "/actions/crafting/expert_enhancing_charm": "\u4e13\u5bb6\u5f3a\u5316\u62a4\u7b26",
        "/actions/crafting/expert_stamina_charm": "\u4e13\u5bb6\u8010\u529b\u62a4\u7b26",
        "/actions/crafting/expert_intelligence_charm": "\u4e13\u5bb6\u667a\u529b\u62a4\u7b26",
        "/actions/crafting/expert_attack_charm": "\u4e13\u5bb6\u653b\u51fb\u62a4\u7b26",
        "/actions/crafting/expert_defense_charm": "\u4e13\u5bb6\u9632\u5fa1\u62a4\u7b26",
        "/actions/crafting/expert_melee_charm": "\u4e13\u5bb6\u8fd1\u6218\u62a4\u7b26",
        "/actions/crafting/expert_ranged_charm": "\u4e13\u5bb6\u8fdc\u7a0b\u62a4\u7b26",
        "/actions/crafting/expert_magic_charm": "\u4e13\u5bb6\u9b54\u6cd5\u62a4\u7b26",
        "/actions/crafting/catalyst_of_transmutation": "\u8f6c\u5316\u50ac\u5316\u5242",
        "/actions/crafting/earrings_of_rare_find": "\u7a00\u6709\u53d1\u73b0\u8033\u73af",
        "/actions/crafting/necklace_of_wisdom": "\u7ecf\u9a8c\u9879\u94fe",
        "/actions/crafting/redwood_lumber": "\u7ea2\u6749\u6728\u677f",
        "/actions/crafting/redwood_crossbow": "\u7ea2\u6749\u5f29",
        "/actions/crafting/redwood_water_staff": "\u7ea2\u6749\u6c34\u6cd5\u6756",
        "/actions/crafting/redwood_shield": "\u7ea2\u6749\u76fe",
        "/actions/crafting/redwood_nature_staff": "\u7ea2\u6749\u81ea\u7136\u6cd5\u6756",
        "/actions/crafting/redwood_bow": "\u7ea2\u6749\u5f13",
        "/actions/crafting/crushed_sunstone": "\u592a\u9633\u77f3\u788e\u7247",
        "/actions/crafting/chimerical_entry_key": "\u5947\u5e7b\u94a5\u5319",
        "/actions/crafting/chimerical_chest_key": "\u5947\u5e7b\u5b9d\u7bb1\u94a5\u5319",
        "/actions/crafting/eye_watch": "\u638c\u4e0a\u76d1\u5de5",
        "/actions/crafting/watchful_relic": "\u8b66\u6212\u9057\u7269",
        "/actions/crafting/redwood_fire_staff": "\u7ea2\u6749\u706b\u6cd5\u6756",
        "/actions/crafting/ring_of_critical_strike": "\u66b4\u51fb\u6212\u6307",
        "/actions/crafting/mirror_of_protection": "\u4fdd\u62a4\u4e4b\u955c",
        "/actions/crafting/earrings_of_critical_strike": "\u66b4\u51fb\u8033\u73af",
        "/actions/crafting/necklace_of_speed": "\u901f\u5ea6\u9879\u94fe",
        "/actions/crafting/arcane_lumber": "\u795e\u79d8\u6728\u677f",
        "/actions/crafting/arcane_crossbow": "\u795e\u79d8\u5f29",
        "/actions/crafting/arcane_water_staff": "\u795e\u79d8\u6c34\u6cd5\u6756",
        "/actions/crafting/master_milking_charm": "\u5927\u5e08\u6324\u5976\u62a4\u7b26",
        "/actions/crafting/master_foraging_charm": "\u5927\u5e08\u91c7\u6458\u62a4\u7b26",
        "/actions/crafting/master_woodcutting_charm": "\u5927\u5e08\u4f10\u6728\u62a4\u7b26",
        "/actions/crafting/master_cheesesmithing_charm": "\u5927\u5e08\u5976\u916a\u953b\u9020\u62a4\u7b26",
        "/actions/crafting/master_crafting_charm": "\u5927\u5e08\u5236\u4f5c\u62a4\u7b26",
        "/actions/crafting/master_tailoring_charm": "\u5927\u5e08\u7f1d\u7eab\u62a4\u7b26",
        "/actions/crafting/master_cooking_charm": "\u5927\u5e08\u70f9\u996a\u62a4\u7b26",
        "/actions/crafting/master_brewing_charm": "\u5927\u5e08\u51b2\u6ce1\u62a4\u7b26",
        "/actions/crafting/master_alchemy_charm": "\u5927\u5e08\u70bc\u91d1\u62a4\u7b26",
        "/actions/crafting/master_enhancing_charm": "\u5927\u5e08\u5f3a\u5316\u62a4\u7b26",
        "/actions/crafting/master_stamina_charm": "\u5927\u5e08\u8010\u529b\u62a4\u7b26",
        "/actions/crafting/master_intelligence_charm": "\u5927\u5e08\u667a\u529b\u62a4\u7b26",
        "/actions/crafting/master_attack_charm": "\u5927\u5e08\u653b\u51fb\u62a4\u7b26",
        "/actions/crafting/master_defense_charm": "\u5927\u5e08\u9632\u5fa1\u62a4\u7b26",
        "/actions/crafting/master_melee_charm": "\u5927\u5e08\u8fd1\u6218\u62a4\u7b26",
        "/actions/crafting/master_ranged_charm": "\u5927\u5e08\u8fdc\u7a0b\u62a4\u7b26",
        "/actions/crafting/master_magic_charm": "\u5927\u5e08\u9b54\u6cd5\u62a4\u7b26",
        "/actions/crafting/sinister_entry_key": "\u9634\u68ee\u94a5\u5319",
        "/actions/crafting/sinister_chest_key": "\u9634\u68ee\u5b9d\u7bb1\u94a5\u5319",
        "/actions/crafting/expert_torch": "\u4e13\u5bb6\u706b\u628a",
        "/actions/crafting/arcane_shield": "\u795e\u79d8\u76fe",
        "/actions/crafting/arcane_nature_staff": "\u795e\u79d8\u81ea\u7136\u6cd5\u6756",
        "/actions/crafting/manticore_shield": "\u874e\u72ee\u76fe",
        "/actions/crafting/arcane_bow": "\u795e\u79d8\u5f13",
        "/actions/crafting/enchanted_entry_key": "\u79d8\u6cd5\u94a5\u5319",
        "/actions/crafting/enchanted_chest_key": "\u79d8\u6cd5\u5b9d\u7bb1\u94a5\u5319",
        "/actions/crafting/pirate_entry_key": "\u6d77\u76d7\u94a5\u5319",
        "/actions/crafting/pirate_chest_key": "\u6d77\u76d7\u5b9d\u7bb1\u94a5\u5319",
        "/actions/crafting/arcane_fire_staff": "\u795e\u79d8\u706b\u6cd5\u6756",
        "/actions/crafting/vampiric_bow": "\u5438\u8840\u5f13",
        "/actions/crafting/soul_hunter_crossbow": "\u7075\u9b42\u730e\u624b\u5f29",
        "/actions/crafting/frost_staff": "\u51b0\u971c\u6cd5\u6756",
        "/actions/crafting/infernal_battlestaff": "\u70bc\u72f1\u6cd5\u6756",
        "/actions/crafting/jackalope_staff": "\u9e7f\u89d2\u5154\u4e4b\u6756",
        "/actions/crafting/philosophers_ring": "\u8d24\u8005\u6212\u6307",
        "/actions/crafting/crushed_philosophers_stone": "\u8d24\u8005\u4e4b\u77f3\u788e\u7247",
        "/actions/crafting/philosophers_earrings": "\u8d24\u8005\u8033\u73af",
        "/actions/crafting/philosophers_necklace": "\u8d24\u8005\u9879\u94fe",
        "/actions/crafting/bishops_codex": "\u4e3b\u6559\u6cd5\u5178",
        "/actions/crafting/cursed_bow": "\u5492\u6028\u4e4b\u5f13",
        "/actions/crafting/sundering_crossbow": "\u88c2\u7a7a\u4e4b\u5f29",
        "/actions/crafting/rippling_trident": "\u6d9f\u6f2a\u4e09\u53c9\u621f",
        "/actions/crafting/blooming_trident": "\u7efd\u653e\u4e09\u53c9\u621f",
        "/actions/crafting/blazing_trident": "\u70bd\u7130\u4e09\u53c9\u621f",
        "/actions/crafting/grandmaster_milking_charm": "\u5b97\u5e08\u6324\u5976\u62a4\u7b26",
        "/actions/crafting/grandmaster_foraging_charm": "\u5b97\u5e08\u91c7\u6458\u62a4\u7b26",
        "/actions/crafting/grandmaster_woodcutting_charm": "\u5b97\u5e08\u4f10\u6728\u62a4\u7b26",
        "/actions/crafting/grandmaster_cheesesmithing_charm": "\u5b97\u5e08\u5976\u916a\u953b\u9020\u62a4\u7b26",
        "/actions/crafting/grandmaster_crafting_charm": "\u5b97\u5e08\u5236\u4f5c\u62a4\u7b26",
        "/actions/crafting/grandmaster_tailoring_charm": "\u5b97\u5e08\u7f1d\u7eab\u62a4\u7b26",
        "/actions/crafting/grandmaster_cooking_charm": "\u5b97\u5e08\u70f9\u996a\u62a4\u7b26",
        "/actions/crafting/grandmaster_brewing_charm": "\u5b97\u5e08\u51b2\u6ce1\u62a4\u7b26",
        "/actions/crafting/grandmaster_alchemy_charm": "\u5b97\u5e08\u70bc\u91d1\u62a4\u7b26",
        "/actions/crafting/grandmaster_enhancing_charm": "\u5b97\u5e08\u5f3a\u5316\u62a4\u7b26",
        "/actions/crafting/grandmaster_stamina_charm": "\u5b97\u5e08\u8010\u529b\u62a4\u7b26",
        "/actions/crafting/grandmaster_intelligence_charm": "\u5b97\u5e08\u667a\u529b\u62a4\u7b26",
        "/actions/crafting/grandmaster_attack_charm": "\u5b97\u5e08\u653b\u51fb\u62a4\u7b26",
        "/actions/crafting/grandmaster_defense_charm": "\u5b97\u5e08\u9632\u5fa1\u62a4\u7b26",
        "/actions/crafting/grandmaster_melee_charm": "\u5b97\u5e08\u8fd1\u6218\u62a4\u7b26",
        "/actions/crafting/grandmaster_ranged_charm": "\u5b97\u5e08\u8fdc\u7a0b\u62a4\u7b26",
        "/actions/crafting/grandmaster_magic_charm": "\u5b97\u5e08\u9b54\u6cd5\u62a4\u7b26",
        "/actions/crafting/philosophers_mirror": "\u8d24\u8005\u4e4b\u955c",
        "/actions/crafting/bishops_codex_refined": "\u4e3b\u6559\u6cd5\u5178 \u2605",
        "/actions/crafting/cursed_bow_refined": "\u5492\u6028\u4e4b\u5f13 \u2605",
        "/actions/crafting/sundering_crossbow_refined": "\u88c2\u7a7a\u4e4b\u5f29 \u2605",
        "/actions/crafting/rippling_trident_refined": "\u6d9f\u6f2a\u4e09\u53c9\u621f \u2605",
        "/actions/crafting/blooming_trident_refined": "\u7efd\u653e\u4e09\u53c9\u621f \u2605",
        "/actions/crafting/blazing_trident_refined": "\u70bd\u7130\u4e09\u53c9\u621f \u2605",
        "/actions/tailoring/rough_leather": "\u7c97\u7cd9\u76ae\u9769",
        "/actions/tailoring/cotton_fabric": "\u68c9\u82b1\u5e03\u6599",
        "/actions/tailoring/rough_boots": "\u7c97\u7cd9\u9774",
        "/actions/tailoring/cotton_boots": "\u68c9\u9774",
        "/actions/tailoring/rough_bracers": "\u7c97\u7cd9\u62a4\u8155",
        "/actions/tailoring/cotton_gloves": "\u68c9\u624b\u5957",
        "/actions/tailoring/small_pouch": "\u5c0f\u888b\u5b50",
        "/actions/tailoring/rough_hood": "\u7c97\u7cd9\u515c\u5e3d",
        "/actions/tailoring/cotton_hat": "\u68c9\u5e3d",
        "/actions/tailoring/rough_chaps": "\u7c97\u7cd9\u76ae\u88e4",
        "/actions/tailoring/cotton_robe_bottoms": "\u68c9\u888d\u88d9",
        "/actions/tailoring/rough_tunic": "\u7c97\u7cd9\u76ae\u8863",
        "/actions/tailoring/cotton_robe_top": "\u68c9\u888d\u670d",
        "/actions/tailoring/reptile_leather": "\u722c\u884c\u52a8\u7269\u76ae\u9769",
        "/actions/tailoring/linen_fabric": "\u4e9a\u9ebb\u5e03\u6599",
        "/actions/tailoring/reptile_boots": "\u722c\u884c\u52a8\u7269\u9774",
        "/actions/tailoring/linen_boots": "\u4e9a\u9ebb\u9774",
        "/actions/tailoring/reptile_bracers": "\u722c\u884c\u52a8\u7269\u62a4\u8155",
        "/actions/tailoring/linen_gloves": "\u4e9a\u9ebb\u624b\u5957",
        "/actions/tailoring/basic_shroud": "\u57fa\u7840\u6597\u7bf7",
        "/actions/tailoring/reptile_hood": "\u722c\u884c\u52a8\u7269\u515c\u5e3d",
        "/actions/tailoring/linen_hat": "\u4e9a\u9ebb\u5e3d",
        "/actions/tailoring/reptile_chaps": "\u722c\u884c\u52a8\u7269\u76ae\u88e4",
        "/actions/tailoring/linen_robe_bottoms": "\u4e9a\u9ebb\u888d\u88d9",
        "/actions/tailoring/medium_pouch": "\u4e2d\u888b\u5b50",
        "/actions/tailoring/reptile_tunic": "\u722c\u884c\u52a8\u7269\u76ae\u8863",
        "/actions/tailoring/linen_robe_top": "\u4e9a\u9ebb\u888d\u670d",
        "/actions/tailoring/shoebill_shoes": "\u9cb8\u5934\u9e73\u978b",
        "/actions/tailoring/gobo_leather": "\u54e5\u5e03\u6797\u76ae\u9769",
        "/actions/tailoring/bamboo_fabric": "\u7af9\u5b50\u5e03\u6599",
        "/actions/tailoring/gobo_boots": "\u54e5\u5e03\u6797\u9774",
        "/actions/tailoring/bamboo_boots": "\u7af9\u9774",
        "/actions/tailoring/gobo_bracers": "\u54e5\u5e03\u6797\u62a4\u8155",
        "/actions/tailoring/bamboo_gloves": "\u7af9\u624b\u5957",
        "/actions/tailoring/gobo_hood": "\u54e5\u5e03\u6797\u515c\u5e3d",
        "/actions/tailoring/bamboo_hat": "\u7af9\u5e3d",
        "/actions/tailoring/gobo_chaps": "\u54e5\u5e03\u6797\u76ae\u88e4",
        "/actions/tailoring/bamboo_robe_bottoms": "\u7af9\u888d\u88d9",
        "/actions/tailoring/large_pouch": "\u5927\u888b\u5b50",
        "/actions/tailoring/gobo_tunic": "\u54e5\u5e03\u6797\u76ae\u8863",
        "/actions/tailoring/bamboo_robe_top": "\u7af9\u888d\u670d",
        "/actions/tailoring/marine_tunic": "\u6d77\u6d0b\u76ae\u8863",
        "/actions/tailoring/marine_chaps": "\u822a\u6d77\u76ae\u88e4",
        "/actions/tailoring/icy_robe_top": "\u51b0\u971c\u888d\u670d",
        "/actions/tailoring/icy_robe_bottoms": "\u51b0\u971c\u888d\u88d9",
        "/actions/tailoring/flaming_robe_top": "\u70c8\u7130\u888d\u670d",
        "/actions/tailoring/flaming_robe_bottoms": "\u70c8\u7130\u888d\u88d9",
        "/actions/tailoring/advanced_shroud": "\u8fdb\u9636\u6597\u7bf7",
        "/actions/tailoring/beast_leather": "\u91ce\u517d\u76ae\u9769",
        "/actions/tailoring/silk_fabric": "\u4e1d\u7ef8",
        "/actions/tailoring/beast_boots": "\u91ce\u517d\u9774",
        "/actions/tailoring/silk_boots": "\u4e1d\u9774",
        "/actions/tailoring/beast_bracers": "\u91ce\u517d\u62a4\u8155",
        "/actions/tailoring/silk_gloves": "\u4e1d\u624b\u5957",
        "/actions/tailoring/collectors_boots": "\u6536\u85cf\u5bb6\u9774",
        "/actions/tailoring/sighted_bracers": "\u7784\u51c6\u62a4\u8155",
        "/actions/tailoring/beast_hood": "\u91ce\u517d\u515c\u5e3d",
        "/actions/tailoring/silk_hat": "\u4e1d\u5e3d",
        "/actions/tailoring/beast_chaps": "\u91ce\u517d\u76ae\u88e4",
        "/actions/tailoring/silk_robe_bottoms": "\u4e1d\u7ef8\u888d\u88d9",
        "/actions/tailoring/centaur_boots": "\u534a\u4eba\u9a6c\u9774",
        "/actions/tailoring/sorcerer_boots": "\u5deb\u5e08\u9774",
        "/actions/tailoring/giant_pouch": "\u5de8\u5927\u888b\u5b50",
        "/actions/tailoring/beast_tunic": "\u91ce\u517d\u76ae\u8863",
        "/actions/tailoring/silk_robe_top": "\u4e1d\u7ef8\u888d\u670d",
        "/actions/tailoring/red_culinary_hat": "\u7ea2\u8272\u53a8\u5e08\u5e3d",
        "/actions/tailoring/luna_robe_top": "\u6708\u795e\u888d\u670d",
        "/actions/tailoring/luna_robe_bottoms": "\u6708\u795e\u888d\u88d9",
        "/actions/tailoring/umbral_leather": "\u6697\u5f71\u76ae\u9769",
        "/actions/tailoring/radiant_fabric": "\u5149\u8f89\u5e03\u6599",
        "/actions/tailoring/umbral_boots": "\u6697\u5f71\u9774",
        "/actions/tailoring/radiant_boots": "\u5149\u8f89\u9774",
        "/actions/tailoring/umbral_bracers": "\u6697\u5f71\u62a4\u8155",
        "/actions/tailoring/radiant_gloves": "\u5149\u8f89\u624b\u5957",
        "/actions/tailoring/enchanted_gloves": "\u9644\u9b54\u624b\u5957",
        "/actions/tailoring/fluffy_red_hat": "\u84ec\u677e\u7ea2\u5e3d\u5b50",
        "/actions/tailoring/chrono_gloves": "\u65f6\u7a7a\u624b\u5957",
        "/actions/tailoring/expert_shroud": "\u4e13\u5bb6\u6597\u7bf7",
        "/actions/tailoring/umbral_hood": "\u6697\u5f71\u515c\u5e3d",
        "/actions/tailoring/radiant_hat": "\u5149\u8f89\u5e3d",
        "/actions/tailoring/umbral_chaps": "\u6697\u5f71\u76ae\u88e4",
        "/actions/tailoring/radiant_robe_bottoms": "\u5149\u8f89\u888d\u88d9",
        "/actions/tailoring/umbral_tunic": "\u6697\u5f71\u76ae\u8863",
        "/actions/tailoring/radiant_robe_top": "\u5149\u8f89\u888d\u670d",
        "/actions/tailoring/revenant_chaps": "\u4ea1\u7075\u76ae\u88e4",
        "/actions/tailoring/griffin_chaps": "\u72ee\u9e6b\u76ae\u88e4",
        "/actions/tailoring/dairyhands_top": "\u6324\u5976\u5de5\u4e0a\u8863",
        "/actions/tailoring/dairyhands_bottoms": "\u6324\u5976\u5de5\u4e0b\u88c5",
        "/actions/tailoring/foragers_top": "\u91c7\u6458\u8005\u4e0a\u8863",
        "/actions/tailoring/foragers_bottoms": "\u91c7\u6458\u8005\u4e0b\u88c5",
        "/actions/tailoring/lumberjacks_top": "\u4f10\u6728\u5de5\u4e0a\u8863",
        "/actions/tailoring/lumberjacks_bottoms": "\u4f10\u6728\u5de5\u4e0b\u88c5",
        "/actions/tailoring/cheesemakers_top": "\u5976\u916a\u5e08\u4e0a\u8863",
        "/actions/tailoring/cheesemakers_bottoms": "\u5976\u916a\u5e08\u4e0b\u88c5",
        "/actions/tailoring/crafters_top": "\u5de5\u5320\u4e0a\u8863",
        "/actions/tailoring/crafters_bottoms": "\u5de5\u5320\u4e0b\u88c5",
        "/actions/tailoring/tailors_top": "\u88c1\u7f1d\u4e0a\u8863",
        "/actions/tailoring/tailors_bottoms": "\u88c1\u7f1d\u4e0b\u88c5",
        "/actions/tailoring/chefs_top": "\u53a8\u5e08\u4e0a\u8863",
        "/actions/tailoring/chefs_bottoms": "\u53a8\u5e08\u4e0b\u88c5",
        "/actions/tailoring/brewers_top": "\u996e\u54c1\u5e08\u4e0a\u8863",
        "/actions/tailoring/brewers_bottoms": "\u996e\u54c1\u5e08\u4e0b\u88c5",
        "/actions/tailoring/alchemists_top": "\u70bc\u91d1\u5e08\u4e0a\u8863",
        "/actions/tailoring/alchemists_bottoms": "\u70bc\u91d1\u5e08\u4e0b\u88c5",
        "/actions/tailoring/enhancers_top": "\u5f3a\u5316\u5e08\u4e0a\u8863",
        "/actions/tailoring/enhancers_bottoms": "\u5f3a\u5316\u5e08\u4e0b\u88c5",
        "/actions/tailoring/revenant_tunic": "\u4ea1\u7075\u76ae\u8863",
        "/actions/tailoring/griffin_tunic": "\u72ee\u9e6b\u76ae\u8863",
        "/actions/tailoring/gluttonous_pouch": "\u8d2a\u98df\u4e4b\u888b",
        "/actions/tailoring/guzzling_pouch": "\u66b4\u996e\u4e4b\u56ca",
        "/actions/tailoring/pathfinder_boots": "\u63a2\u8def\u8005\u9774",
        "/actions/tailoring/pathseeker_boots": "\u5bfb\u8def\u8005\u9774",
        "/actions/tailoring/marksman_bracers": "\u795e\u5c04\u62a4\u8155",
        "/actions/tailoring/acrobatic_hood": "\u6742\u6280\u5e08\u515c\u5e3d",
        "/actions/tailoring/magicians_hat": "\u9b54\u672f\u5e08\u5e3d",
        "/actions/tailoring/kraken_chaps": "\u514b\u62c9\u80af\u76ae\u88e4",
        "/actions/tailoring/royal_water_robe_bottoms": "\u7687\u5bb6\u6c34\u7cfb\u888d\u88d9",
        "/actions/tailoring/royal_nature_robe_bottoms": "\u7687\u5bb6\u81ea\u7136\u7cfb\u888d\u88d9",
        "/actions/tailoring/royal_fire_robe_bottoms": "\u7687\u5bb6\u706b\u7cfb\u888d\u88d9",
        "/actions/tailoring/kraken_tunic": "\u514b\u62c9\u80af\u76ae\u8863",
        "/actions/tailoring/royal_water_robe_top": "\u7687\u5bb6\u6c34\u7cfb\u888d\u670d",
        "/actions/tailoring/royal_nature_robe_top": "\u7687\u5bb6\u81ea\u7136\u7cfb\u888d\u670d",
        "/actions/tailoring/royal_fire_robe_top": "\u7687\u5bb6\u706b\u7cfb\u888d\u670d",
        "/actions/tailoring/gatherer_cape_refined": "\u91c7\u96c6\u8005\u62ab\u98ce \u2605",
        "/actions/tailoring/artificer_cape_refined": "\u5de5\u5320\u62ab\u98ce \u2605",
        "/actions/tailoring/culinary_cape_refined": "\u53a8\u5e08\u62ab\u98ce \u2605",
        "/actions/tailoring/chance_cape_refined": "\u673a\u7f18\u62ab\u98ce \u2605",
        "/actions/tailoring/chimerical_quiver_refined": "\u5947\u5e7b\u7bad\u888b \u2605",
        "/actions/tailoring/sinister_cape_refined": "\u9634\u68ee\u62ab\u98ce \u2605",
        "/actions/tailoring/enchanted_cloak_refined": "\u79d8\u6cd5\u62ab\u98ce \u2605",
        "/actions/tailoring/pathfinder_boots_refined": "\u63a2\u8def\u8005\u9774 \u2605",
        "/actions/tailoring/pathseeker_boots_refined": "\u5bfb\u8def\u8005\u9774 \u2605",
        "/actions/tailoring/marksman_bracers_refined": "\u795e\u5c04\u62a4\u8155 \u2605",
        "/actions/tailoring/acrobatic_hood_refined": "\u6742\u6280\u5e08\u515c\u5e3d \u2605",
        "/actions/tailoring/magicians_hat_refined": "\u9b54\u672f\u5e08\u5e3d \u2605",
        "/actions/tailoring/kraken_chaps_refined": "\u514b\u62c9\u80af\u76ae\u88e4 \u2605",
        "/actions/tailoring/royal_water_robe_bottoms_refined": "\u7687\u5bb6\u6c34\u7cfb\u888d\u88d9 \u2605",
        "/actions/tailoring/royal_nature_robe_bottoms_refined": "\u7687\u5bb6\u81ea\u7136\u7cfb\u888d\u88d9 \u2605",
        "/actions/tailoring/royal_fire_robe_bottoms_refined": "\u7687\u5bb6\u706b\u7cfb\u888d\u88d9 \u2605",
        "/actions/tailoring/kraken_tunic_refined": "\u514b\u62c9\u80af\u76ae\u8863 \u2605",
        "/actions/tailoring/royal_water_robe_top_refined": "\u7687\u5bb6\u6c34\u7cfb\u888d\u670d \u2605",
        "/actions/tailoring/royal_nature_robe_top_refined": "\u7687\u5bb6\u81ea\u7136\u7cfb\u888d\u670d \u2605",
        "/actions/tailoring/royal_fire_robe_top_refined": "\u7687\u5bb6\u706b\u7cfb\u888d\u670d \u2605",
        "/actions/cooking/donut": "\u751c\u751c\u5708",
        "/actions/cooking/cupcake": "\u7eb8\u676f\u86cb\u7cd5",
        "/actions/cooking/gummy": "\u8f6f\u7cd6",
        "/actions/cooking/yogurt": "\u9178\u5976",
        "/actions/cooking/blueberry_donut": "\u84dd\u8393\u751c\u751c\u5708",
        "/actions/cooking/blueberry_cake": "\u84dd\u8393\u86cb\u7cd5",
        "/actions/cooking/apple_gummy": "\u82f9\u679c\u8f6f\u7cd6",
        "/actions/cooking/apple_yogurt": "\u82f9\u679c\u9178\u5976",
        "/actions/cooking/blackberry_donut": "\u9ed1\u8393\u751c\u751c\u5708",
        "/actions/cooking/blackberry_cake": "\u9ed1\u8393\u86cb\u7cd5",
        "/actions/cooking/orange_gummy": "\u6a59\u5b50\u8f6f\u7cd6",
        "/actions/cooking/orange_yogurt": "\u6a59\u5b50\u9178\u5976",
        "/actions/cooking/basic_food_crate": "\u57fa\u7840\u98df\u7269\u7bb1",
        "/actions/cooking/strawberry_donut": "\u8349\u8393\u751c\u751c\u5708",
        "/actions/cooking/strawberry_cake": "\u8349\u8393\u86cb\u7cd5",
        "/actions/cooking/plum_gummy": "\u674e\u5b50\u8f6f\u7cd6",
        "/actions/cooking/plum_yogurt": "\u674e\u5b50\u9178\u5976",
        "/actions/cooking/mooberry_donut": "\u54de\u8393\u751c\u751c\u5708",
        "/actions/cooking/mooberry_cake": "\u54de\u8393\u86cb\u7cd5",
        "/actions/cooking/peach_gummy": "\u6843\u5b50\u8f6f\u7cd6",
        "/actions/cooking/peach_yogurt": "\u6843\u5b50\u9178\u5976",
        "/actions/cooking/advanced_food_crate": "\u8fdb\u9636\u98df\u7269\u7bb1",
        "/actions/cooking/marsberry_donut": "\u706b\u661f\u8393\u751c\u751c\u5708",
        "/actions/cooking/marsberry_cake": "\u706b\u661f\u8393\u86cb\u7cd5",
        "/actions/cooking/dragon_fruit_gummy": "\u706b\u9f99\u679c\u8f6f\u7cd6",
        "/actions/cooking/dragon_fruit_yogurt": "\u706b\u9f99\u679c\u9178\u5976",
        "/actions/cooking/spaceberry_donut": "\u592a\u7a7a\u8393\u751c\u751c\u5708",
        "/actions/cooking/spaceberry_cake": "\u592a\u7a7a\u8393\u86cb\u7cd5",
        "/actions/cooking/star_fruit_gummy": "\u6768\u6843\u8f6f\u7cd6",
        "/actions/cooking/star_fruit_yogurt": "\u6768\u6843\u9178\u5976",
        "/actions/cooking/expert_food_crate": "\u4e13\u5bb6\u98df\u7269\u7bb1",
        "/actions/brewing/milking_tea": "\u6324\u5976\u8336",
        "/actions/brewing/stamina_coffee": "\u8010\u529b\u5496\u5561",
        "/actions/brewing/foraging_tea": "\u91c7\u6458\u8336",
        "/actions/brewing/intelligence_coffee": "\u667a\u529b\u5496\u5561",
        "/actions/brewing/gathering_tea": "\u91c7\u96c6\u8336",
        "/actions/brewing/woodcutting_tea": "\u4f10\u6728\u8336",
        "/actions/brewing/cooking_tea": "\u70f9\u996a\u8336",
        "/actions/brewing/defense_coffee": "\u9632\u5fa1\u5496\u5561",
        "/actions/brewing/brewing_tea": "\u51b2\u6ce1\u8336",
        "/actions/brewing/attack_coffee": "\u653b\u51fb\u5496\u5561",
        "/actions/brewing/gourmet_tea": "\u7f8e\u98df\u8336",
        "/actions/brewing/alchemy_tea": "\u70bc\u91d1\u8336",
        "/actions/brewing/enhancing_tea": "\u5f3a\u5316\u8336",
        "/actions/brewing/cheesesmithing_tea": "\u5976\u916a\u953b\u9020\u8336",
        "/actions/brewing/melee_coffee": "\u8fd1\u6218\u5496\u5561",
        "/actions/brewing/basic_tea_crate": "\u57fa\u7840\u8336\u53f6\u7bb1",
        "/actions/brewing/basic_coffee_crate": "\u57fa\u7840\u5496\u5561\u7bb1",
        "/actions/brewing/crafting_tea": "\u5236\u4f5c\u8336",
        "/actions/brewing/ranged_coffee": "\u8fdc\u7a0b\u5496\u5561",
        "/actions/brewing/wisdom_tea": "\u7ecf\u9a8c\u8336",
        "/actions/brewing/wisdom_coffee": "\u7ecf\u9a8c\u5496\u5561",
        "/actions/brewing/tailoring_tea": "\u7f1d\u7eab\u8336",
        "/actions/brewing/magic_coffee": "\u9b54\u6cd5\u5496\u5561",
        "/actions/brewing/super_milking_tea": "\u8d85\u7ea7\u6324\u5976\u8336",
        "/actions/brewing/super_stamina_coffee": "\u8d85\u7ea7\u8010\u529b\u5496\u5561",
        "/actions/brewing/super_foraging_tea": "\u8d85\u7ea7\u91c7\u6458\u8336",
        "/actions/brewing/super_intelligence_coffee": "\u8d85\u7ea7\u667a\u529b\u5496\u5561",
        "/actions/brewing/processing_tea": "\u52a0\u5de5\u8336",
        "/actions/brewing/lucky_coffee": "\u5e78\u8fd0\u5496\u5561",
        "/actions/brewing/super_woodcutting_tea": "\u8d85\u7ea7\u4f10\u6728\u8336",
        "/actions/brewing/super_cooking_tea": "\u8d85\u7ea7\u70f9\u996a\u8336",
        "/actions/brewing/super_defense_coffee": "\u8d85\u7ea7\u9632\u5fa1\u5496\u5561",
        "/actions/brewing/advanced_tea_crate": "\u8fdb\u9636\u8336\u53f6\u7bb1",
        "/actions/brewing/advanced_coffee_crate": "\u8fdb\u9636\u5496\u5561\u7bb1",
        "/actions/brewing/super_brewing_tea": "\u8d85\u7ea7\u51b2\u6ce1\u8336",
        "/actions/brewing/ultra_milking_tea": "\u7a76\u6781\u6324\u5976\u8336",
        "/actions/brewing/super_attack_coffee": "\u8d85\u7ea7\u653b\u51fb\u5496\u5561",
        "/actions/brewing/ultra_stamina_coffee": "\u7a76\u6781\u8010\u529b\u5496\u5561",
        "/actions/brewing/efficiency_tea": "\u6548\u7387\u8336",
        "/actions/brewing/swiftness_coffee": "\u8fc5\u6377\u5496\u5561",
        "/actions/brewing/super_alchemy_tea": "\u8d85\u7ea7\u70bc\u91d1\u8336",
        "/actions/brewing/super_enhancing_tea": "\u8d85\u7ea7\u5f3a\u5316\u8336",
        "/actions/brewing/ultra_foraging_tea": "\u7a76\u6781\u91c7\u6458\u8336",
        "/actions/brewing/ultra_intelligence_coffee": "\u7a76\u6781\u667a\u529b\u5496\u5561",
        "/actions/brewing/channeling_coffee": "\u541f\u5531\u5496\u5561",
        "/actions/brewing/super_cheesesmithing_tea": "\u8d85\u7ea7\u5976\u916a\u953b\u9020\u8336",
        "/actions/brewing/ultra_woodcutting_tea": "\u7a76\u6781\u4f10\u6728\u8336",
        "/actions/brewing/super_melee_coffee": "\u8d85\u7ea7\u8fd1\u6218\u5496\u5561",
        "/actions/brewing/artisan_tea": "\u5de5\u5320\u8336",
        "/actions/brewing/super_crafting_tea": "\u8d85\u7ea7\u5236\u4f5c\u8336",
        "/actions/brewing/ultra_cooking_tea": "\u7a76\u6781\u70f9\u996a\u8336",
        "/actions/brewing/super_ranged_coffee": "\u8d85\u7ea7\u8fdc\u7a0b\u5496\u5561",
        "/actions/brewing/ultra_defense_coffee": "\u7a76\u6781\u9632\u5fa1\u5496\u5561",
        "/actions/brewing/catalytic_tea": "\u50ac\u5316\u8336",
        "/actions/brewing/critical_coffee": "\u66b4\u51fb\u5496\u5561",
        "/actions/brewing/super_tailoring_tea": "\u8d85\u7ea7\u7f1d\u7eab\u8336",
        "/actions/brewing/ultra_brewing_tea": "\u7a76\u6781\u51b2\u6ce1\u8336",
        "/actions/brewing/super_magic_coffee": "\u8d85\u7ea7\u9b54\u6cd5\u5496\u5561",
        "/actions/brewing/ultra_attack_coffee": "\u7a76\u6781\u653b\u51fb\u5496\u5561",
        "/actions/brewing/blessed_tea": "\u798f\u6c14\u8336",
        "/actions/brewing/ultra_alchemy_tea": "\u7a76\u6781\u70bc\u91d1\u8336",
        "/actions/brewing/ultra_enhancing_tea": "\u7a76\u6781\u5f3a\u5316\u8336",
        "/actions/brewing/expert_tea_crate": "\u4e13\u5bb6\u8336\u53f6\u7bb1",
        "/actions/brewing/expert_coffee_crate": "\u4e13\u5bb6\u5496\u5561\u7bb1",
        "/actions/brewing/ultra_cheesesmithing_tea": "\u7a76\u6781\u5976\u916a\u953b\u9020\u8336",
        "/actions/brewing/ultra_melee_coffee": "\u7a76\u6781\u8fd1\u6218\u5496\u5561",
        "/actions/brewing/ultra_crafting_tea": "\u7a76\u6781\u5236\u4f5c\u8336",
        "/actions/brewing/ultra_ranged_coffee": "\u7a76\u6781\u8fdc\u7a0b\u5496\u5561",
        "/actions/brewing/ultra_tailoring_tea": "\u7a76\u6781\u7f1d\u7eab\u8336",
        "/actions/brewing/ultra_magic_coffee": "\u7a76\u6781\u9b54\u6cd5\u5496\u5561",
        "/actions/alchemy/coinify": "\u70b9\u91d1",
        "/actions/alchemy/transmute": "\u8f6c\u5316",
        "/actions/alchemy/decompose": "\u5206\u89e3",
        "/actions/alchemy/unrefine": "\u89e3\u7cbe\u70bc",
        "/actions/enhancing/enhance": "\u5f3a\u5316",
        "/actions/combat/fly": "\u82cd\u8747",
        "/actions/combat/rat": "\u6770\u745e",
        "/actions/combat/skunk": "\u81ed\u9f2c",
        "/actions/combat/porcupine": "\u8c6a\u732a",
        "/actions/combat/slimy": "\u53f2\u83b1\u59c6",
        "/actions/combat/smelly_planet": "\u81ed\u81ed\u661f\u7403",
        "/actions/combat/frog": "\u9752\u86d9",
        "/actions/combat/snake": "\u86c7",
        "/actions/combat/swampy": "\u6cbc\u6cfd\u866b",
        "/actions/combat/alligator": "\u590f\u6d1b\u514b",
        "/actions/combat/swamp_planet": "\u6cbc\u6cfd\u661f\u7403",
        "/actions/combat/sea_snail": "\u8717\u725b",
        "/actions/combat/crab": "\u8783\u87f9",
        "/actions/combat/aquahorse": "\u6c34\u9a6c",
        "/actions/combat/nom_nom": "\u54ac\u54ac\u9c7c",
        "/actions/combat/turtle": "\u5fcd\u8005\u9f9f",
        "/actions/combat/aqua_planet": "\u6d77\u6d0b\u661f\u7403",
        "/actions/combat/jungle_sprite": "\u4e1b\u6797\u7cbe\u7075",
        "/actions/combat/myconid": "\u8611\u83c7\u4eba",
        "/actions/combat/treant": "\u6811\u4eba",
        "/actions/combat/centaur_archer": "\u534a\u4eba\u9a6c\u5f13\u7bad\u624b",
        "/actions/combat/jungle_planet": "\u4e1b\u6797\u661f\u7403",
        "/actions/combat/gobo_stabby": "\u523a\u523a",
        "/actions/combat/gobo_slashy": "\u780d\u780d",
        "/actions/combat/gobo_smashy": "\u9524\u9524",
        "/actions/combat/gobo_shooty": "\u54bb\u54bb",
        "/actions/combat/gobo_boomy": "\u8f70\u8f70",
        "/actions/combat/gobo_planet": "\u54e5\u5e03\u6797\u661f\u7403",
        "/actions/combat/eye": "\u72ec\u773c",
        "/actions/combat/eyes": "\u53e0\u773c",
        "/actions/combat/veyes": "\u590d\u773c",
        "/actions/combat/planet_of_the_eyes": "\u773c\u7403\u661f\u7403",
        "/actions/combat/novice_sorcerer": "\u65b0\u624b\u5deb\u5e08",
        "/actions/combat/ice_sorcerer": "\u51b0\u971c\u5deb\u5e08",
        "/actions/combat/flame_sorcerer": "\u706b\u7130\u5deb\u5e08",
        "/actions/combat/elementalist": "\u5143\u7d20\u6cd5\u5e08",
        "/actions/combat/sorcerers_tower": "\u5deb\u5e08\u4e4b\u5854",
        "/actions/combat/gummy_bear": "\u8f6f\u7cd6\u718a",
        "/actions/combat/panda": "\u718a\u732b",
        "/actions/combat/black_bear": "\u9ed1\u718a",
        "/actions/combat/grizzly_bear": "\u68d5\u718a",
        "/actions/combat/polar_bear": "\u5317\u6781\u718a",
        "/actions/combat/bear_with_it": "\u718a\u718a\u661f\u7403",
        "/actions/combat/magnetic_golem": "\u78c1\u529b\u9b54\u50cf",
        "/actions/combat/stalactite_golem": "\u949f\u4e73\u77f3\u9b54\u50cf",
        "/actions/combat/granite_golem": "\u82b1\u5c97\u5ca9\u9b54\u50cf",
        "/actions/combat/golem_cave": "\u9b54\u50cf\u6d1e\u7a74",
        "/actions/combat/zombie": "\u50f5\u5c38",
        "/actions/combat/vampire": "\u5438\u8840\u9b3c",
        "/actions/combat/werewolf": "\u72fc\u4eba",
        "/actions/combat/twilight_zone": "\u66ae\u5149\u4e4b\u5730",
        "/actions/combat/abyssal_imp": "\u6df1\u6e0a\u5c0f\u9b3c",
        "/actions/combat/soul_hunter": "\u7075\u9b42\u730e\u624b",
        "/actions/combat/infernal_warlock": "\u5730\u72f1\u672f\u58eb",
        "/actions/combat/infernal_abyss": "\u5730\u72f1\u6df1\u6e0a",
        "/actions/combat/chimerical_den": "\u5947\u5e7b\u6d1e\u7a74",
        "/actions/combat/sinister_circus": "\u9634\u68ee\u9a6c\u620f\u56e2",
        "/actions/combat/enchanted_fortress": "\u79d8\u6cd5\u8981\u585e",
        "/actions/combat/pirate_cove": "\u6d77\u76d7\u57fa\u5730",
        "/actions/labyrinth/explore": "\u63a2\u7d22\u8ff7\u5bab",
        "/actions/special/party_ready": "\u961f\u4f0d\u51c6\u5907\u5c31\u7eea",
        "/actions/milking/eternal_holy_cow": "\u6c38\u6052\u795e\u5723\u5976\u725b",
        "/actions/foraging/ethereal_radiant_fiber": "\u7a7a\u7075\u5149\u8f89\u7ea4\u7ef4",
        "/actions/woodcutting/ancient_arcane_tree": "\u8fdc\u53e4\u5965\u79d8\u6811",
        "/actions/cheesesmithing/taurus_slasher": "\u91d1\u725b\u5173\u5200",
        "/actions/cheesesmithing/eternal_cheese": "\u6c38\u6052\u5976\u916a",
        "/actions/cheesesmithing/taurus_slasher_refined": "\u91d1\u725b\u5173\u5200 \u2605",
        "/actions/crafting/orions_shield": "\u730e\u6237\u76fe",
        "/actions/crafting/ancient_lumber": "\u8fdc\u53e4\u6728\u677f",
        "/actions/crafting/basic_talisman_core": "\u57fa\u7840\u7b26\u77f3\u6838\u5fc3",
        "/actions/crafting/reshaping_orb": "\u91cd\u5851\u7075\u73e0",
        "/actions/crafting/constellation_entry_key": "\u661f\u5ea7\u94a5\u5319",
        "/actions/crafting/constellation_chest_key": "\u661f\u5ea7\u5b9d\u7bb1\u94a5\u5319",
        "/actions/crafting/explorers_watch": "\u63a2\u7d22\u5bb6\u624b\u73af",
        "/actions/crafting/reforging_orb": "\u91cd\u94f8\u7075\u73e0",
        "/actions/crafting/focus_orb": "\u4e13\u6ce8\u7075\u73e0",
        "/actions/crafting/orions_shield_refined": "\u730e\u6237\u76fe \u2605",
        "/actions/crafting/advanced_talisman_core": "\u9ad8\u7ea7\u7b26\u77f3\u6838\u5fc3",
        "/actions/crafting/mutation_orb": "\u7a81\u53d8\u7075\u73e0",
        "/actions/crafting/exchange_orb": "\u7f6e\u6362\u7075\u73e0",
        "/actions/crafting/expert_talisman_core": "\u4e13\u5bb6\u7b26\u77f3\u6838\u5fc3",
        "/actions/crafting/attunement_orb": "\u8c03\u8c10\u7075\u73e0",
        "/actions/crafting/explorers_watch_refined": "\u63a2\u7d22\u5bb6\u624b\u73af \u2605",
        "/actions/crafting/binding_orb": "\u9501\u5b9a\u7075\u73e0",
        "/actions/tailoring/gemini_gloves": "\u53cc\u5b50\u624b\u5957",
        "/actions/tailoring/dragon_leather": "\u9f99\u76ae\u9769",
        "/actions/tailoring/ethereal_fabric": "\u7a7a\u7075\u5e03\u6599",
        "/actions/tailoring/explorers_boots": "\u63a2\u7d22\u5bb6\u9774",
        "/actions/tailoring/explorers_hat": "\u63a2\u7d22\u5bb6\u5e3d",
        "/actions/tailoring/explorers_gloves": "\u63a2\u7d22\u5bb6\u624b\u5957",
        "/actions/tailoring/talisman_belt": "\u7b26\u77f3\u8170\u5e26",
        "/actions/tailoring/gemini_gloves_refined": "\u53cc\u5b50\u624b\u5957 \u2605",
        "/actions/tailoring/dragon_belt": "\u5de8\u9f99\u8170\u5e26",
        "/actions/tailoring/explorers_boots_refined": "\u63a2\u7d22\u5bb6\u9774 \u2605",
        "/actions/tailoring/explorers_hat_refined": "\u63a2\u7d22\u5bb6\u5e3d \u2605",
        "/actions/tailoring/explorers_gloves_refined": "\u63a2\u7d22\u5bb6\u624b\u5957 \u2605",
        "/actions/tailoring/orions_belt": "\u730e\u6237\u8170\u5e26",
        "/actions/tailoring/orions_belt_refined": "\u730e\u6237\u8170\u5e26 \u2605",
        "/actions/brewing/dragon_scale_coffee": "\u9f99\u9cde\u5496\u5561",
        "/actions/combat/frostfire_dragon": "\u51b0\u706b\u9f99",
        "/actions/combat/evergreen_dragon": "\u5e38\u9752\u9f99",
        "/actions/combat/sky_dragon": "\u5929\u7a7a\u9f99",
        "/actions/combat/dragon_planet": "\u5de8\u9f99\u661f\u7403",
        "/actions/combat/constellation_temple": "\u661f\u5ea7\u795e\u6bbf"
    };

    const ZHOthersDic = {
        // monsterNames
        "/monsters/abyssal_imp": "\u6df1\u6e0a\u5c0f\u9b3c",
        "/monsters/acrobat": "\u6742\u6280\u5e08",
        "/monsters/anchor_shark": "\u6301\u951a\u9ca8",
        "/monsters/aquahorse": "\u6c34\u9a6c",
        "/monsters/black_bear": "\u9ed1\u718a",
        "/monsters/gobo_boomy": "\u8f70\u8f70",
        "/monsters/brine_marksman": "\u6d77\u76d0\u5c04\u624b",
        "/monsters/butterjerry": "\u8776\u9f20",
        "/monsters/captain_fishhook": "\u9c7c\u94a9\u8239\u957f",
        "/monsters/centaur_archer": "\u534a\u4eba\u9a6c\u5f13\u7bad\u624b",
        "/monsters/cyclops": "\u72ec\u773c\u5de8\u4eba",
        "/monsters/chronofrost_sorcerer": "\u971c\u65f6\u5deb\u5e08",
        "/monsters/dryad": "\u6811\u7cbe",
        "/monsters/crystal_colossus": "\u6c34\u6676\u5de8\u50cf",
        "/monsters/frost_sniper": "\u971c\u51bb\u72d9\u51fb\u624b",
        "/monsters/demonic_overlord": "\u6076\u9b54\u9738\u4e3b",
        "/monsters/deranged_jester": "\u5c0f\u4e11\u7687",
        "/monsters/dodocamel": "\u6e21\u6e21\u9a7c",
        "/monsters/dusk_revenant": "\u9ec4\u660f\u4ea1\u7075",
        "/monsters/elementalist": "\u5143\u7d20\u6cd5\u5e08",
        "/monsters/enchanted_bishop": "\u79d8\u6cd5\u4e3b\u6559",
        "/monsters/enchanted_king": "\u79d8\u6cd5\u56fd\u738b",
        "/monsters/enchanted_knight": "\u79d8\u6cd5\u9a91\u58eb",
        "/monsters/enchanted_pawn": "\u79d8\u6cd5\u58eb\u5175",
        "/monsters/enchanted_queen": "\u79d8\u6cd5\u738b\u540e",
        "/monsters/enchanted_rook": "\u79d8\u6cd5\u5821\u5792",
        "/monsters/eye": "\u72ec\u773c",
        "/monsters/eyes": "\u53e0\u773c",
        "/monsters/flame_sorcerer": "\u706b\u7130\u5deb\u5e08",
        "/monsters/fly": "\u82cd\u8747",
        "/monsters/frog": "\u9752\u86d9",
        "/monsters/sea_snail": "\u8717\u725b",
        "/monsters/giant_shoebill": "\u9cb8\u5934\u9e73",
        "/monsters/gobo_chieftain": "\u54e5\u5e03\u6797\u914b\u957f",
        "/monsters/granite_golem": "\u82b1\u5c97\u9b54\u50cf",
        "/monsters/griffin": "\u72ee\u9e6b",
        "/monsters/grizzly_bear": "\u68d5\u718a",
        "/monsters/gummy_bear": "\u8f6f\u7cd6\u718a",
        "/monsters/crab": "\u8783\u87f9",
        "/monsters/ice_sorcerer": "\u51b0\u971c\u5deb\u5e08",
        "/monsters/infernal_warlock": "\u5730\u72f1\u672f\u58eb",
        "/monsters/jackalope": "\u9e7f\u89d2\u5154",
        "/monsters/rat": "\u6770\u745e",
        "/monsters/juggler": "\u6742\u800d\u8005",
        "/monsters/jungle_sprite": "\u4e1b\u6797\u7cbe\u7075",
        "/monsters/giant_mantis": "\u5de8\u87b3\u8782",
        "/monsters/luna_empress": "\u6708\u795e\u4e4b\u8776",
        "/monsters/magician": "\u9b54\u672f\u5e08",
        "/monsters/magnetic_golem": "\u78c1\u529b\u9b54\u50cf",
        "/monsters/manticore": "\u72ee\u874e\u517d",
        "/monsters/marine_huntress": "\u6d77\u6d0b\u730e\u624b",
        "/monsters/giant_scorpion": "\u5de8\u874e",
        "/monsters/mimic": "\u5b9d\u7bb1\u602a",
        "/monsters/myconid": "\u8611\u83c7\u4eba",
        "/monsters/nom_nom": "\u54ac\u54ac\u9c7c",
        "/monsters/novice_sorcerer": "\u65b0\u624b\u5deb\u5e08",
        "/monsters/panda": "\u718a\u732b",
        "/monsters/polar_bear": "\u5317\u6781\u718a",
        "/monsters/porcupine": "\u8c6a\u732a",
        "/monsters/rabid_rabbit": "\u75af\u9b54\u5154",
        "/monsters/red_panda": "\u5c0f\u718a\u732b",
        "/monsters/alligator": "\u590f\u6d1b\u514b",
        "/monsters/gobo_shooty": "\u54bb\u54bb",
        "/monsters/skunk": "\u81ed\u9f2c",
        "/monsters/gobo_slashy": "\u780d\u780d",
        "/monsters/slimy": "\u53f2\u83b1\u59c6",
        "/monsters/gobo_smashy": "\u9524\u9524",
        "/monsters/soul_hunter": "\u7075\u9b42\u730e\u624b",
        "/monsters/squawker": "\u9e66\u9e49",
        "/monsters/gobo_stabby": "\u523a\u523a",
        "/monsters/stalactite_golem": "\u949f\u4e73\u77f3\u9b54\u50cf",
        "/monsters/pyre_hunter": "\u706b\u7130\u730e\u624b",
        "/monsters/swampy": "\u6cbc\u6cfd\u866b",
        "/monsters/the_kraken": "\u514b\u62c9\u80af",
        "/monsters/the_watcher": "\u89c2\u5bdf\u8005",
        "/monsters/snake": "\u86c7",
        "/monsters/tidal_conjuror": "\u6f6e\u6c50\u53ec\u5524\u5e08",
        "/monsters/salamander": "\u706b\u8725\u8734",
        "/monsters/shadow_archer": "\u6697\u5f71\u5f13\u624b",
        "/monsters/treant": "\u6811\u4eba",
        "/monsters/turtle": "\u5fcd\u8005\u9f9f",
        "/monsters/vampire": "\u5438\u8840\u9b3c",
        "/monsters/veyes": "\u590d\u773c",
        "/monsters/siren": "\u6d77\u5996",
        "/monsters/werewolf": "\u72fc\u4eba",
        "/monsters/zombie": "\u50f5\u5c38",
        "/monsters/zombie_bear": "\u50f5\u5c38\u718a",

        // abilityNames
        "/abilities/poke": "\u7834\u80c6\u4e4b\u523a",
        "/abilities/impale": "\u900f\u9aa8\u4e4b\u523a",
        "/abilities/puncture": "\u7834\u7532\u4e4b\u523a",
        "/abilities/penetrating_strike": "\u8d2f\u5fc3\u4e4b\u523a",
        "/abilities/scratch": "\u722a\u5f71\u65a9",
        "/abilities/cleave": "\u5206\u88c2\u65a9",
        "/abilities/maim": "\u8840\u5203\u65a9",
        "/abilities/crippling_slash": "\u81f4\u6b8b\u65a9",
        "/abilities/smack": "\u91cd\u78be",
        "/abilities/sweep": "\u91cd\u626b",
        "/abilities/stunning_blow": "\u91cd\u9524",
        "/abilities/fracturing_impact": "\u788e\u88c2\u51b2\u51fb",
        "/abilities/shield_bash": "\u76fe\u51fb",
        "/abilities/quick_shot": "\u5feb\u901f\u5c04\u51fb",
        "/abilities/aqua_arrow": "\u6d41\u6c34\u7bad",
        "/abilities/flame_arrow": "\u70c8\u7130\u7bad",
        "/abilities/rain_of_arrows": "\u7bad\u96e8",
        "/abilities/silencing_shot": "\u6c89\u9ed8\u4e4b\u7bad",
        "/abilities/steady_shot": "\u7a33\u5b9a\u5c04\u51fb",
        "/abilities/pestilent_shot": "\u75ab\u75c5\u5c04\u51fb",
        "/abilities/penetrating_shot": "\u8d2f\u7a7f\u5c04\u51fb",
        "/abilities/water_strike": "\u6d41\u6c34\u51b2\u51fb",
        "/abilities/ice_spear": "\u51b0\u67aa\u672f",
        "/abilities/frost_surge": "\u51b0\u971c\u7206\u88c2",
        "/abilities/mana_spring": "\u6cd5\u529b\u55b7\u6cc9",
        "/abilities/entangle": "\u7f20\u7ed5",
        "/abilities/toxic_pollen": "\u5267\u6bd2\u7c89\u5c18",
        "/abilities/natures_veil": "\u81ea\u7136\u83cc\u5e55",
        "/abilities/life_drain": "\u751f\u547d\u5438\u53d6",
        "/abilities/fireball": "\u706b\u7403",
        "/abilities/flame_blast": "\u7194\u5ca9\u7206\u88c2",
        "/abilities/firestorm": "\u706b\u7130\u98ce\u66b4",
        "/abilities/smoke_burst": "\u70df\u7206\u706d\u5f71",
        "/abilities/minor_heal": "\u521d\u7ea7\u81ea\u6108\u672f",
        "/abilities/heal": "\u81ea\u6108\u672f",
        "/abilities/quick_aid": "\u5feb\u901f\u6cbb\u7597\u672f",
        "/abilities/rejuvenate": "\u7fa4\u4f53\u6cbb\u7597\u672f",
        "/abilities/taunt": "\u5632\u8bbd",
        "/abilities/provoke": "\u6311\u8845",
        "/abilities/toughness": "\u575a\u97e7",
        "/abilities/elusiveness": "\u95ea\u907f",
        "/abilities/precision": "\u7cbe\u786e",
        "/abilities/berserk": "\u72c2\u66b4",
        "/abilities/frenzy": "\u72c2\u901f",
        "/abilities/elemental_affinity": "\u5143\u7d20\u589e\u5e45",
        "/abilities/spike_shell": "\u5c16\u523a\u9632\u62a4",
        "/abilities/retribution": "\u60e9\u6212",
        "/abilities/vampirism": "\u5438\u8840",
        "/abilities/revive": "\u590d\u6d3b",
        "/abilities/insanity": "\u75af\u72c2",
        "/abilities/invincible": "\u65e0\u654c",
        "/abilities/speed_aura": "\u901f\u5ea6\u5149\u73af",
        "/abilities/guardian_aura": "\u5b88\u62a4\u5149\u73af",
        "/abilities/fierce_aura": "\u7269\u7406\u5149\u73af",
        "/abilities/critical_aura": "\u66b4\u51fb\u5149\u73af",
        "/abilities/mystic_aura": "\u5143\u7d20\u5149\u73af",
        "/abilities/promote": "\u664b\u5347",
        "/monsters/trial_hedgehog": "\u8bd5\u70bc\u523a\u732c",
        "/monsters/trial_jellyfish": "\u8bd5\u70bc\u6c34\u6bcd",
        "/monsters/elder_dragon": "\u8fdc\u53e4\u5de8\u9f99",
        "/monsters/draco": "\u5929\u9f99\u5ea7",
        "/monsters/trial_chameleon": "\u8bd5\u70bc\u53d8\u8272\u9f99",
        "/monsters/evergreen_dragon": "\u5e38\u9752\u9f99",
        "/monsters/frostfire_dragon": "\u51b0\u706b\u9f99",
        "/monsters/trial_beetle": "\u8bd5\u70bc\u7532\u866b",
        "/monsters/trial_dragonfly": "\u8bd5\u70bc\u873b\u8713",
        "/monsters/trial_wasp": "\u8bd5\u70bc\u9ec4\u8702",
        "/monsters/trial_firefly": "\u8bd5\u70bc\u8424\u706b\u866b",
        "/monsters/gemini": "\u53cc\u5b50\u5ea7",
        "/monsters/trial_badger": "\u8bd5\u70bc\u737e",
        "/monsters/leo": "\u72ee\u5b50\u5ea7",
        "/monsters/orion": "\u730e\u6237\u5ea7",
        "/monsters/pegasus": "\u98de\u9a6c\u5ea7",
        "/monsters/sky_dragon": "\u5929\u7a7a\u9f99",
        "/monsters/taurus": "\u91d1\u725b\u5ea7",
        "/abilities/dragonbreath": "\u9f99\u606f",
        "/abilities/meteor_shower": "\u6d41\u661f\u96e8"
    };

    function inverseKV(obj) {
        const retobj = {};
        for (const key in obj) {
            retobj[obj[key]] = key;
        }
        return retobj;
    }

    const ZHToItemHridMap = inverseKV(ZHItemNames);
    const ZHToActionHridMap = inverseKV(ZHActionNames);
    const ZHToOthersMap = inverseKV(ZHOthersDic);

    // 字典里部分词是简体站(milkywayidlecn.com)的用词，繁体站(milkywayidle.com)实际显示的是不同字/不同词，
    // 补上别名避免对应不到 actionHrid，否则该物品的"升级所需时间/每小时经验"等功能会整段失效
    // 别名表由脚本对照 mwi.html 实际显示文字 + OpenCC 简繁转换生成
    const ZH_TRADITIONAL_ALIAS_MAP = {
        "/items/coin": "金幣",
        "/items/task_token": "任務代幣",
        "/items/labyrinth_token": "迷宮代幣",
        "/items/chimerical_token": "奇幻代幣",
        "/items/sinister_token": "陰森代幣",
        "/items/enchanted_token": "秘法代幣",
        "/items/pirate_token": "海盜代幣",
        "/items/cowbell": "牛鈴",
        "/items/bag_of_10_cowbells": "牛鈴袋 (10個)",
        "/items/purples_gift": "小紫牛的禮物",
        "/items/small_meteorite_cache": "小隕石艙",
        "/items/medium_meteorite_cache": "中隕石艙",
        "/items/large_meteorite_cache": "大隕石艙",
        "/items/small_treasure_chest": "小寶箱",
        "/items/medium_treasure_chest": "中寶箱",
        "/items/large_treasure_chest": "大寶箱",
        "/items/chimerical_chest": "奇幻寶箱",
        "/items/chimerical_refinement_chest": "奇幻精煉寶箱",
        "/items/sinister_chest": "陰森寶箱",
        "/items/sinister_refinement_chest": "陰森精煉寶箱",
        "/items/enchanted_chest": "秘法寶箱",
        "/items/enchanted_refinement_chest": "秘法精煉寶箱",
        "/items/pirate_chest": "海盜寶箱",
        "/items/pirate_refinement_chest": "海盜精煉寶箱",
        "/items/purdoras_box_combat": "紫多拉之盒（戰鬥）",
        "/items/labyrinth_refinement_chest": "迷宮精煉寶箱",
        "/items/seal_of_gathering": "採集卷軸",
        "/items/seal_of_gourmet": "美食卷軸",
        "/items/seal_of_processing": "加工卷軸",
        "/items/seal_of_efficiency": "效率卷軸",
        "/items/seal_of_action_speed": "行動速度卷軸",
        "/items/seal_of_combat_drop": "戰鬥掉落卷軸",
        "/items/seal_of_attack_speed": "攻擊速度卷軸",
        "/items/seal_of_cast_speed": "施法速度卷軸",
        "/items/seal_of_damage": "傷害卷軸",
        "/items/seal_of_critical_rate": "暴擊率卷軸",
        "/items/seal_of_wisdom": "經驗卷軸",
        "/items/seal_of_rare_find": "稀有發現卷軸",
        "/items/blue_key_fragment": "藍色鑰匙碎片",
        "/items/green_key_fragment": "綠色鑰匙碎片",
        "/items/purple_key_fragment": "紫色鑰匙碎片",
        "/items/white_key_fragment": "白色鑰匙碎片",
        "/items/orange_key_fragment": "橙色鑰匙碎片",
        "/items/brown_key_fragment": "棕色鑰匙碎片",
        "/items/stone_key_fragment": "石頭鑰匙碎片",
        "/items/dark_key_fragment": "黑暗鑰匙碎片",
        "/items/burning_key_fragment": "燃燒鑰匙碎片",
        "/items/chimerical_entry_key": "奇幻鑰匙",
        "/items/chimerical_chest_key": "奇幻寶箱鑰匙",
        "/items/sinister_entry_key": "陰森鑰匙",
        "/items/sinister_chest_key": "陰森寶箱鑰匙",
        "/items/enchanted_entry_key": "秘法鑰匙",
        "/items/enchanted_chest_key": "秘法寶箱鑰匙",
        "/items/pirate_entry_key": "海盜鑰匙",
        "/items/pirate_chest_key": "海盜寶箱鑰匙",
        "/items/blueberry_donut": "藍莓甜甜圈",
        "/items/cupcake": "紙杯蛋糕",
        "/items/blueberry_cake": "藍莓蛋糕",
        "/items/gummy": "軟糖",
        "/items/apple_gummy": "蘋果軟糖",
        "/items/orange_gummy": "橙子軟糖",
        "/items/plum_gummy": "李子軟糖",
        "/items/peach_gummy": "桃子軟糖",
        "/items/dragon_fruit_gummy": "火龍果軟糖",
        "/items/star_fruit_gummy": "楊桃軟糖",
        "/items/yogurt": "優格",
        "/items/apple_yogurt": "蘋果優格",
        "/items/orange_yogurt": "橙子優格",
        "/items/plum_yogurt": "李子優格",
        "/items/peach_yogurt": "桃子優格",
        "/items/dragon_fruit_yogurt": "火龍果優格",
        "/items/star_fruit_yogurt": "楊桃優格",
        "/items/milking_tea": "擠奶茶",
        "/items/foraging_tea": "採摘茶",
        "/items/cooking_tea": "烹飪茶",
        "/items/brewing_tea": "沖泡茶",
        "/items/alchemy_tea": "煉金茶",
        "/items/enhancing_tea": "強化茶",
        "/items/cheesesmithing_tea": "乳酪鍛造茶",
        "/items/crafting_tea": "製作茶",
        "/items/tailoring_tea": "縫紉茶",
        "/items/super_milking_tea": "超級擠奶茶",
        "/items/super_foraging_tea": "超級採摘茶",
        "/items/super_woodcutting_tea": "超級伐木茶",
        "/items/super_cooking_tea": "超級烹飪茶",
        "/items/super_brewing_tea": "超級沖泡茶",
        "/items/super_alchemy_tea": "超級煉金茶",
        "/items/super_enhancing_tea": "超級強化茶",
        "/items/super_cheesesmithing_tea": "超級乳酪鍛造茶",
        "/items/super_crafting_tea": "超級製作茶",
        "/items/super_tailoring_tea": "超級縫紉茶",
        "/items/ultra_milking_tea": "究極擠奶茶",
        "/items/ultra_foraging_tea": "究極採摘茶",
        "/items/ultra_woodcutting_tea": "究極伐木茶",
        "/items/ultra_cooking_tea": "究極烹飪茶",
        "/items/ultra_brewing_tea": "究極沖泡茶",
        "/items/ultra_alchemy_tea": "究極煉金茶",
        "/items/ultra_enhancing_tea": "究極強化茶",
        "/items/ultra_cheesesmithing_tea": "究極乳酪鍛造茶",
        "/items/ultra_crafting_tea": "究極製作茶",
        "/items/ultra_tailoring_tea": "究極縫紉茶",
        "/items/gathering_tea": "採集茶",
        "/items/wisdom_tea": "經驗茶",
        "/items/blessed_tea": "福氣茶",
        "/items/defense_coffee": "防禦咖啡",
        "/items/attack_coffee": "攻擊咖啡",
        "/items/melee_coffee": "近戰咖啡",
        "/items/ranged_coffee": "遠程咖啡",
        "/items/super_stamina_coffee": "超級耐力咖啡",
        "/items/super_intelligence_coffee": "超級智力咖啡",
        "/items/super_defense_coffee": "超級防禦咖啡",
        "/items/super_attack_coffee": "超級攻擊咖啡",
        "/items/super_melee_coffee": "超級近戰咖啡",
        "/items/super_ranged_coffee": "超級遠程咖啡",
        "/items/super_magic_coffee": "超級魔法咖啡",
        "/items/ultra_stamina_coffee": "究極耐力咖啡",
        "/items/ultra_intelligence_coffee": "究極智力咖啡",
        "/items/ultra_defense_coffee": "究極防禦咖啡",
        "/items/ultra_attack_coffee": "究極攻擊咖啡",
        "/items/ultra_melee_coffee": "究極近戰咖啡",
        "/items/ultra_ranged_coffee": "究極遠程咖啡",
        "/items/ultra_magic_coffee": "究極魔法咖啡",
        "/items/wisdom_coffee": "經驗咖啡",
        "/items/lucky_coffee": "幸運咖啡",
        "/items/critical_coffee": "暴擊咖啡",
        "/items/poke": "破膽之刺",
        "/items/penetrating_strike": "貫心之刺",
        "/items/scratch": "爪影斬",
        "/items/cleave": "分裂斬",
        "/items/maim": "血刃斬",
        "/items/crippling_slash": "致殘斬",
        "/items/sweep": "重掃",
        "/items/stunning_blow": "重錘",
        "/items/fracturing_impact": "碎裂衝擊",
        "/items/shield_bash": "盾擊",
        "/items/quick_shot": "快速射擊",
        "/items/steady_shot": "穩定射擊",
        "/items/pestilent_shot": "疫病射擊",
        "/items/penetrating_shot": "貫穿射擊",
        "/items/water_strike": "流水衝擊",
        "/items/ice_spear": "冰槍術",
        "/items/mana_spring": "法力噴泉",
        "/items/entangle": "纏繞",
        "/items/toxic_pollen": "劇毒粉塵",
        "/items/firestorm": "火焰風暴",
        "/items/smoke_burst": "煙爆滅影",
        "/items/minor_heal": "初級自愈術",
        "/items/heal": "自愈術",
        "/items/quick_aid": "快速治療術",
        "/items/rejuvenate": "群體治療術",
        "/items/taunt": "嘲諷",
        "/items/provoke": "挑釁",
        "/items/toughness": "堅韌",
        "/items/elusiveness": "閃避",
        "/items/precision": "精確",
        "/items/spike_shell": "尖刺防護",
        "/items/retribution": "懲戒",
        "/items/revive": "復活",
        "/items/insanity": "瘋狂",
        "/items/invincible": "無敵",
        "/items/speed_aura": "速度光環",
        "/items/guardian_aura": "守護光環",
        "/items/fierce_aura": "物理光環",
        "/items/critical_aura": "暴擊光環",
        "/items/mystic_aura": "元素光環",
        "/items/gobo_stabber": "哥布林長劍",
        "/items/gobo_slasher": "哥布林關刀",
        "/items/werewolf_slasher": "狼人關刀",
        "/items/griffin_bulwark": "獅鷲重盾",
        "/items/griffin_bulwark_refined": "獅鷲重盾 ★",
        "/items/gobo_shooter": "哥布林彈弓",
        "/items/cheese_bulwark": "乳酪重盾",
        "/items/verdant_bulwark": "翠綠重盾",
        "/items/azure_bulwark": "蔚藍重盾",
        "/items/crimson_bulwark": "絳紅重盾",
        "/items/holy_bulwark": "神聖重盾",
        "/items/birch_bow": "樺木弓",
        "/items/ginkgo_bow": "銀杏弓",
        "/items/redwood_bow": "紅杉弓",
        "/items/stalactite_spear": "石鍾長槍",
        "/items/granite_bludgeon": "花崗岩大棒",
        "/items/furious_spear": "狂怒長槍",
        "/items/furious_spear_refined": "狂怒長槍 ★",
        "/items/regal_sword": "君王之劍",
        "/items/regal_sword_refined": "君王之劍 ★",
        "/items/chaotic_flail": "混沌連枷",
        "/items/chaotic_flail_refined": "混沌連枷 ★",
        "/items/soul_hunter_crossbow": "靈魂獵手弩",
        "/items/infernal_battlestaff": "煉獄法杖",
        "/items/rippling_trident": "漣漪三叉戟",
        "/items/rippling_trident_refined": "漣漪三叉戟 ★",
        "/items/blooming_trident": "綻放三叉戟",
        "/items/blooming_trident_refined": "綻放三叉戟 ★",
        "/items/blazing_trident": "熾焰三叉戟",
        "/items/blazing_trident_refined": "熾焰三叉戟 ★",
        "/items/cheese_sword": "乳酪劍",
        "/items/verdant_sword": "翠綠劍",
        "/items/azure_sword": "蔚藍劍",
        "/items/burble_sword": "深紫劍",
        "/items/crimson_sword": "絳紅劍",
        "/items/rainbow_sword": "彩虹劍",
        "/items/holy_sword": "神聖劍",
        "/items/cheese_spear": "乳酪長槍",
        "/items/verdant_spear": "翠綠長槍",
        "/items/azure_spear": "蔚藍長槍",
        "/items/burble_spear": "深紫長槍",
        "/items/crimson_spear": "絳紅長槍",
        "/items/rainbow_spear": "彩虹長槍",
        "/items/holy_spear": "神聖長槍",
        "/items/cheese_mace": "乳酪釘頭錘",
        "/items/verdant_mace": "翠綠釘頭錘",
        "/items/azure_mace": "蔚藍釘頭錘",
        "/items/burble_mace": "深紫釘頭錘",
        "/items/crimson_mace": "絳紅釘頭錘",
        "/items/rainbow_mace": "彩虹釘頭錘",
        "/items/holy_mace": "神聖釘頭錘",
        "/items/birch_crossbow": "樺木弩",
        "/items/ginkgo_crossbow": "銀杏弩",
        "/items/redwood_crossbow": "紅杉弩",
        "/items/wooden_water_staff": "木製水法杖",
        "/items/birch_water_staff": "樺木水法杖",
        "/items/ginkgo_water_staff": "銀杏水法杖",
        "/items/redwood_water_staff": "紅杉水法杖",
        "/items/wooden_nature_staff": "木製自然法杖",
        "/items/birch_nature_staff": "樺木自然法杖",
        "/items/ginkgo_nature_staff": "銀杏自然法杖",
        "/items/redwood_nature_staff": "紅杉自然法杖",
        "/items/wooden_fire_staff": "木製火法杖",
        "/items/birch_fire_staff": "樺木火法杖",
        "/items/ginkgo_fire_staff": "銀杏火法杖",
        "/items/redwood_fire_staff": "紅杉火法杖",
        "/items/eye_watch": "掌上監工",
        "/items/snake_fang_dirk": "蛇牙短劍",
        "/items/vision_shield": "視覺盾",
        "/items/gobo_defender": "哥布林防禦者",
        "/items/vampire_fang_dirk": "吸血鬼短劍",
        "/items/knights_aegis": "騎士盾",
        "/items/knights_aegis_refined": "騎士盾 ★",
        "/items/treant_shield": "樹人盾",
        "/items/manticore_shield": "蠍獅盾",
        "/items/tome_of_healing": "治療之書",
        "/items/tome_of_the_elements": "元素之書",
        "/items/watchful_relic": "警戒遺物",
        "/items/cheese_buckler": "乳酪圓盾",
        "/items/verdant_buckler": "翠綠圓盾",
        "/items/azure_buckler": "蔚藍圓盾",
        "/items/burble_buckler": "深紫圓盾",
        "/items/crimson_buckler": "絳紅圓盾",
        "/items/rainbow_buckler": "彩虹圓盾",
        "/items/holy_buckler": "神聖圓盾",
        "/items/birch_shield": "樺木盾",
        "/items/ginkgo_shield": "銀杏盾",
        "/items/redwood_shield": "紅杉盾",
        "/items/gatherer_cape": "採集者披風",
        "/items/gatherer_cape_refined": "採集者披風 ★",
        "/items/artificer_cape": "工匠披風",
        "/items/artificer_cape_refined": "工匠披風 ★",
        "/items/culinary_cape": "廚師披風",
        "/items/culinary_cape_refined": "廚師披風 ★",
        "/items/chance_cape": "機緣披風",
        "/items/chance_cape_refined": "機緣披風 ★",
        "/items/sinister_cape": "陰森披風",
        "/items/sinister_cape_refined": "陰森披風 ★",
        "/items/enchanted_cloak": "秘法披風",
        "/items/enchanted_cloak_refined": "秘法披風 ★",
        "/items/red_culinary_hat": "紅色廚師帽",
        "/items/snail_shell_helmet": "蝸牛殼頭盔",
        "/items/vision_helmet": "視覺頭盔",
        "/items/fluffy_red_hat": "蓬鬆紅帽子",
        "/items/corsair_helmet": "掠奪者頭盔",
        "/items/corsair_helmet_refined": "掠奪者頭盔 ★",
        "/items/acrobatic_hood": "雜技師兜帽",
        "/items/acrobatic_hood_refined": "雜技師兜帽 ★",
        "/items/magicians_hat": "魔術師帽",
        "/items/magicians_hat_refined": "魔術師帽 ★",
        "/items/cheese_helmet": "乳酪頭盔",
        "/items/verdant_helmet": "翠綠頭盔",
        "/items/azure_helmet": "蔚藍頭盔",
        "/items/burble_helmet": "深紫頭盔",
        "/items/crimson_helmet": "絳紅頭盔",
        "/items/rainbow_helmet": "彩虹頭盔",
        "/items/holy_helmet": "神聖頭盔",
        "/items/reptile_hood": "爬行動物兜帽",
        "/items/beast_hood": "野獸兜帽",
        "/items/linen_hat": "亞麻帽",
        "/items/silk_hat": "絲帽",
        "/items/radiant_hat": "光輝帽",
        "/items/dairyhands_top": "擠奶工上衣",
        "/items/foragers_top": "採摘者上衣",
        "/items/cheesemakers_top": "乳酪師上衣",
        "/items/tailors_top": "裁縫上衣",
        "/items/chefs_top": "廚師上衣",
        "/items/brewers_top": "飲品師上衣",
        "/items/alchemists_top": "煉金師上衣",
        "/items/enhancers_top": "強化師上衣",
        "/items/gator_vest": "鱷魚馬甲",
        "/items/turtle_shell_body": "龜殼胸甲",
        "/items/demonic_plate_body": "惡魔胸甲",
        "/items/anchorbound_plate_body": "錨定胸甲",
        "/items/anchorbound_plate_body_refined": "錨定胸甲 ★",
        "/items/maelstrom_plate_body": "怒濤胸甲",
        "/items/maelstrom_plate_body_refined": "怒濤胸甲 ★",
        "/items/revenant_tunic": "亡靈皮衣",
        "/items/griffin_tunic": "獅鷲皮衣",
        "/items/cheese_plate_body": "乳酪胸甲",
        "/items/verdant_plate_body": "翠綠胸甲",
        "/items/azure_plate_body": "蔚藍胸甲",
        "/items/crimson_plate_body": "絳紅胸甲",
        "/items/holy_plate_body": "神聖胸甲",
        "/items/reptile_tunic": "爬行動物皮衣",
        "/items/beast_tunic": "野獸皮衣",
        "/items/linen_robe_top": "亞麻袍服",
        "/items/silk_robe_top": "絲綢袍服",
        "/items/radiant_robe_top": "光輝袍服",
        "/items/dairyhands_bottoms": "擠奶工下裝",
        "/items/foragers_bottoms": "採摘者下裝",
        "/items/lumberjacks_bottoms": "伐木工下裝",
        "/items/cheesemakers_bottoms": "乳酪師下裝",
        "/items/crafters_bottoms": "工匠下裝",
        "/items/tailors_bottoms": "裁縫下裝",
        "/items/chefs_bottoms": "廚師下裝",
        "/items/brewers_bottoms": "飲品師下裝",
        "/items/alchemists_bottoms": "煉金師下裝",
        "/items/enhancers_bottoms": "強化師下裝",
        "/items/turtle_shell_legs": "龜殼腿甲",
        "/items/demonic_plate_legs": "惡魔腿甲",
        "/items/anchorbound_plate_legs": "錨定腿甲",
        "/items/anchorbound_plate_legs_refined": "錨定腿甲 ★",
        "/items/maelstrom_plate_legs": "怒濤腿甲",
        "/items/maelstrom_plate_legs_refined": "怒濤腿甲 ★",
        "/items/marine_chaps": "航海皮褲",
        "/items/revenant_chaps": "亡靈皮褲",
        "/items/griffin_chaps": "獅鷲皮褲",
        "/items/kraken_chaps": "克拉肯皮褲",
        "/items/kraken_chaps_refined": "克拉肯皮褲 ★",
        "/items/cheese_plate_legs": "乳酪腿甲",
        "/items/verdant_plate_legs": "翠綠腿甲",
        "/items/azure_plate_legs": "蔚藍腿甲",
        "/items/crimson_plate_legs": "絳紅腿甲",
        "/items/holy_plate_legs": "神聖腿甲",
        "/items/rough_chaps": "粗糙皮褲",
        "/items/reptile_chaps": "爬行動物皮褲",
        "/items/gobo_chaps": "哥布林皮褲",
        "/items/beast_chaps": "野獸皮褲",
        "/items/umbral_chaps": "暗影皮褲",
        "/items/linen_robe_bottoms": "亞麻袍裙",
        "/items/silk_robe_bottoms": "絲綢袍裙",
        "/items/radiant_robe_bottoms": "光輝袍裙",
        "/items/pincer_gloves": "蟹鉗手套",
        "/items/panda_gloves": "熊貓手套",
        "/items/dodocamel_gauntlets": "渡渡駝護手",
        "/items/dodocamel_gauntlets_refined": "渡渡駝護手 ★",
        "/items/sighted_bracers": "瞄準護腕",
        "/items/marksman_bracers": "神射護腕",
        "/items/marksman_bracers_refined": "神射護腕 ★",
        "/items/chrono_gloves": "時空手套",
        "/items/cheese_gauntlets": "乳酪護手",
        "/items/verdant_gauntlets": "翠綠護手",
        "/items/azure_gauntlets": "蔚藍護手",
        "/items/burble_gauntlets": "深紫護手",
        "/items/crimson_gauntlets": "絳紅護手",
        "/items/rainbow_gauntlets": "彩虹護手",
        "/items/holy_gauntlets": "神聖護手",
        "/items/rough_bracers": "粗糙護腕",
        "/items/reptile_bracers": "爬行動物護腕",
        "/items/gobo_bracers": "哥布林護腕",
        "/items/beast_bracers": "野獸護腕",
        "/items/umbral_bracers": "暗影護腕",
        "/items/linen_gloves": "亞麻手套",
        "/items/silk_gloves": "絲手套",
        "/items/radiant_gloves": "光輝手套",
        "/items/shoebill_shoes": "鯨頭鸛鞋",
        "/items/polar_bear_shoes": "北極熊鞋",
        "/items/pathbreaker_boots": "開路者靴",
        "/items/pathbreaker_boots_refined": "開路者靴 ★",
        "/items/centaur_boots": "半人馬靴",
        "/items/sorcerer_boots": "巫師靴",
        "/items/pathseeker_boots": "尋路者靴",
        "/items/pathseeker_boots_refined": "尋路者靴 ★",
        "/items/cheese_boots": "乳酪靴",
        "/items/verdant_boots": "翠綠靴",
        "/items/azure_boots": "蔚藍靴",
        "/items/crimson_boots": "絳紅靴",
        "/items/holy_boots": "神聖靴",
        "/items/reptile_boots": "爬行動物靴",
        "/items/beast_boots": "野獸靴",
        "/items/linen_boots": "亞麻靴",
        "/items/silk_boots": "絲靴",
        "/items/radiant_boots": "光輝靴",
        "/items/gluttonous_pouch": "貪食之袋",
        "/items/guzzling_pouch": "暴飲之囊",
        "/items/necklace_of_efficiency": "效率項鍊",
        "/items/fighter_necklace": "戰士項鍊",
        "/items/ranger_necklace": "射手項鍊",
        "/items/wizard_necklace": "巫師項鍊",
        "/items/necklace_of_wisdom": "經驗項鍊",
        "/items/necklace_of_speed": "速度項鍊",
        "/items/philosophers_necklace": "賢者項鍊",
        "/items/earrings_of_gathering": "採集耳環",
        "/items/earrings_of_essence_find": "精華發現耳環",
        "/items/earrings_of_armor": "護甲耳環",
        "/items/earrings_of_regeneration": "恢復耳環",
        "/items/earrings_of_resistance": "抗性耳環",
        "/items/earrings_of_rare_find": "稀有發現耳環",
        "/items/earrings_of_critical_strike": "暴擊耳環",
        "/items/philosophers_earrings": "賢者耳環",
        "/items/ring_of_gathering": "採集戒指",
        "/items/ring_of_essence_find": "精華發現戒指",
        "/items/ring_of_armor": "護甲戒指",
        "/items/ring_of_regeneration": "恢復戒指",
        "/items/ring_of_rare_find": "稀有發現戒指",
        "/items/ring_of_critical_strike": "暴擊戒指",
        "/items/philosophers_ring": "賢者戒指",
        "/items/trainee_milking_charm": "實習擠奶護符",
        "/items/basic_milking_charm": "基礎擠奶護符",
        "/items/advanced_milking_charm": "高階擠奶護符",
        "/items/expert_milking_charm": "專家擠奶護符",
        "/items/master_milking_charm": "大師擠奶護符",
        "/items/grandmaster_milking_charm": "宗師擠奶護符",
        "/items/trainee_foraging_charm": "實習採摘護符",
        "/items/basic_foraging_charm": "基礎採摘護符",
        "/items/advanced_foraging_charm": "高階採摘護符",
        "/items/expert_foraging_charm": "專家採摘護符",
        "/items/master_foraging_charm": "大師採摘護符",
        "/items/grandmaster_foraging_charm": "宗師採摘護符",
        "/items/trainee_woodcutting_charm": "實習伐木護符",
        "/items/basic_woodcutting_charm": "基礎伐木護符",
        "/items/advanced_woodcutting_charm": "高階伐木護符",
        "/items/expert_woodcutting_charm": "專家伐木護符",
        "/items/master_woodcutting_charm": "大師伐木護符",
        "/items/grandmaster_woodcutting_charm": "宗師伐木護符",
        "/items/trainee_cheesesmithing_charm": "實習乳酪鍛造護符",
        "/items/basic_cheesesmithing_charm": "基礎乳酪鍛造護符",
        "/items/advanced_cheesesmithing_charm": "高階乳酪鍛造護符",
        "/items/expert_cheesesmithing_charm": "專家乳酪鍛造護符",
        "/items/master_cheesesmithing_charm": "大師乳酪鍛造護符",
        "/items/grandmaster_cheesesmithing_charm": "宗師乳酪鍛造護符",
        "/items/trainee_crafting_charm": "實習製作護符",
        "/items/basic_crafting_charm": "基礎製作護符",
        "/items/advanced_crafting_charm": "高階製作護符",
        "/items/expert_crafting_charm": "專家制作護符",
        "/items/master_crafting_charm": "大師製作護符",
        "/items/grandmaster_crafting_charm": "宗師製作護符",
        "/items/trainee_tailoring_charm": "實習縫紉護符",
        "/items/basic_tailoring_charm": "基礎縫紉護符",
        "/items/advanced_tailoring_charm": "高階縫紉護符",
        "/items/expert_tailoring_charm": "專家縫紉護符",
        "/items/master_tailoring_charm": "大師縫紉護符",
        "/items/grandmaster_tailoring_charm": "宗師縫紉護符",
        "/items/trainee_cooking_charm": "實習烹飪護符",
        "/items/basic_cooking_charm": "基礎烹飪護符",
        "/items/advanced_cooking_charm": "高階烹飪護符",
        "/items/expert_cooking_charm": "專家烹飪護符",
        "/items/master_cooking_charm": "大師烹飪護符",
        "/items/grandmaster_cooking_charm": "宗師烹飪護符",
        "/items/trainee_brewing_charm": "實習沖泡護符",
        "/items/basic_brewing_charm": "基礎沖泡護符",
        "/items/advanced_brewing_charm": "高階沖泡護符",
        "/items/expert_brewing_charm": "專家沖泡護符",
        "/items/master_brewing_charm": "大師沖泡護符",
        "/items/grandmaster_brewing_charm": "宗師沖泡護符",
        "/items/trainee_alchemy_charm": "實習煉金護符",
        "/items/basic_alchemy_charm": "基礎煉金護符",
        "/items/advanced_alchemy_charm": "高階煉金護符",
        "/items/expert_alchemy_charm": "專家煉金護符",
        "/items/master_alchemy_charm": "大師煉金護符",
        "/items/grandmaster_alchemy_charm": "宗師煉金護符",
        "/items/trainee_enhancing_charm": "實習強化護符",
        "/items/basic_enhancing_charm": "基礎強化護符",
        "/items/advanced_enhancing_charm": "高階強化護符",
        "/items/expert_enhancing_charm": "專家強化護符",
        "/items/master_enhancing_charm": "大師強化護符",
        "/items/grandmaster_enhancing_charm": "宗師強化護符",
        "/items/trainee_stamina_charm": "實習耐力護符",
        "/items/basic_stamina_charm": "基礎耐力護符",
        "/items/advanced_stamina_charm": "高階耐力護符",
        "/items/expert_stamina_charm": "專家耐力護符",
        "/items/master_stamina_charm": "大師耐力護符",
        "/items/grandmaster_stamina_charm": "宗師耐力護符",
        "/items/trainee_intelligence_charm": "實習智力護符",
        "/items/basic_intelligence_charm": "基礎智力護符",
        "/items/advanced_intelligence_charm": "高階智力護符",
        "/items/expert_intelligence_charm": "專家智力護符",
        "/items/master_intelligence_charm": "大師智力護符",
        "/items/grandmaster_intelligence_charm": "宗師智力護符",
        "/items/trainee_attack_charm": "實習攻擊護符",
        "/items/basic_attack_charm": "基礎攻擊護符",
        "/items/advanced_attack_charm": "高階攻擊護符",
        "/items/expert_attack_charm": "專家攻擊護符",
        "/items/master_attack_charm": "大師攻擊護符",
        "/items/grandmaster_attack_charm": "宗師攻擊護符",
        "/items/trainee_defense_charm": "實習防禦護符",
        "/items/basic_defense_charm": "基礎防禦護符",
        "/items/advanced_defense_charm": "高階防禦護符",
        "/items/expert_defense_charm": "專家防禦護符",
        "/items/master_defense_charm": "大師防禦護符",
        "/items/grandmaster_defense_charm": "宗師防禦護符",
        "/items/trainee_melee_charm": "實習近戰護符",
        "/items/basic_melee_charm": "基礎近戰護符",
        "/items/advanced_melee_charm": "高階近戰護符",
        "/items/expert_melee_charm": "專家近戰護符",
        "/items/master_melee_charm": "大師近戰護符",
        "/items/grandmaster_melee_charm": "宗師近戰護符",
        "/items/trainee_ranged_charm": "實習遠程護符",
        "/items/basic_ranged_charm": "基礎遠程護符",
        "/items/advanced_ranged_charm": "高階遠程護符",
        "/items/expert_ranged_charm": "專家遠程護符",
        "/items/master_ranged_charm": "大師遠程護符",
        "/items/grandmaster_ranged_charm": "宗師遠程護符",
        "/items/trainee_magic_charm": "實習魔法護符",
        "/items/basic_magic_charm": "基礎魔法護符",
        "/items/advanced_magic_charm": "高階魔法護符",
        "/items/expert_magic_charm": "專家魔法護符",
        "/items/master_magic_charm": "大師魔法護符",
        "/items/grandmaster_magic_charm": "宗師魔法護符",
        "/items/basic_task_badge": "基礎任務徽章",
        "/items/advanced_task_badge": "高階任務徽章",
        "/items/expert_task_badge": "專家任務徽章",
        "/items/cheese_brush": "乳酪刷子",
        "/items/verdant_brush": "翠綠刷子",
        "/items/azure_brush": "蔚藍刷子",
        "/items/crimson_brush": "絳紅刷子",
        "/items/holy_brush": "神聖刷子",
        "/items/cheese_shears": "乳酪剪刀",
        "/items/verdant_shears": "翠綠剪刀",
        "/items/azure_shears": "蔚藍剪刀",
        "/items/crimson_shears": "絳紅剪刀",
        "/items/holy_shears": "神聖剪刀",
        "/items/celestial_hatchet": "星空斧頭",
        "/items/cheese_hatchet": "乳酪斧頭",
        "/items/verdant_hatchet": "翠綠斧頭",
        "/items/azure_hatchet": "蔚藍斧頭",
        "/items/burble_hatchet": "深紫斧頭",
        "/items/crimson_hatchet": "絳紅斧頭",
        "/items/rainbow_hatchet": "彩虹斧頭",
        "/items/holy_hatchet": "神聖斧頭",
        "/items/celestial_hammer": "星空錘子",
        "/items/cheese_hammer": "乳酪錘子",
        "/items/verdant_hammer": "翠綠錘子",
        "/items/azure_hammer": "蔚藍錘子",
        "/items/burble_hammer": "深紫錘子",
        "/items/crimson_hammer": "絳紅錘子",
        "/items/rainbow_hammer": "彩虹錘子",
        "/items/holy_hammer": "神聖錘子",
        "/items/celestial_chisel": "星空鑿子",
        "/items/cheese_chisel": "乳酪鑿子",
        "/items/verdant_chisel": "翠綠鑿子",
        "/items/azure_chisel": "蔚藍鑿子",
        "/items/burble_chisel": "深紫鑿子",
        "/items/crimson_chisel": "絳紅鑿子",
        "/items/rainbow_chisel": "彩虹鑿子",
        "/items/holy_chisel": "神聖鑿子",
        "/items/celestial_needle": "星空針",
        "/items/cheese_needle": "乳酪針",
        "/items/verdant_needle": "翠綠針",
        "/items/azure_needle": "蔚藍針",
        "/items/burble_needle": "深紫針",
        "/items/crimson_needle": "絳紅針",
        "/items/rainbow_needle": "彩虹針",
        "/items/holy_needle": "神聖針",
        "/items/celestial_spatula": "星空鍋鏟",
        "/items/cheese_spatula": "乳酪鍋鏟",
        "/items/verdant_spatula": "翠綠鍋鏟",
        "/items/azure_spatula": "蔚藍鍋鏟",
        "/items/burble_spatula": "深紫鍋鏟",
        "/items/crimson_spatula": "絳紅鍋鏟",
        "/items/rainbow_spatula": "彩虹鍋鏟",
        "/items/holy_spatula": "神聖鍋鏟",
        "/items/celestial_pot": "星空壺",
        "/items/cheese_pot": "乳酪壺",
        "/items/verdant_pot": "翠綠壺",
        "/items/azure_pot": "蔚藍壺",
        "/items/burble_pot": "深紫壺",
        "/items/crimson_pot": "絳紅壺",
        "/items/rainbow_pot": "彩虹壺",
        "/items/holy_pot": "神聖壺",
        "/items/celestial_alembic": "星空蒸餾器",
        "/items/cheese_alembic": "乳酪蒸餾器",
        "/items/verdant_alembic": "翠綠蒸餾器",
        "/items/azure_alembic": "蔚藍蒸餾器",
        "/items/burble_alembic": "深紫蒸餾器",
        "/items/crimson_alembic": "絳紅蒸餾器",
        "/items/rainbow_alembic": "彩虹蒸餾器",
        "/items/holy_alembic": "神聖蒸餾器",
        "/items/celestial_enhancer": "星空強化器",
        "/items/cheese_enhancer": "乳酪強化器",
        "/items/verdant_enhancer": "翠綠強化器",
        "/items/azure_enhancer": "蔚藍強化器",
        "/items/burble_enhancer": "深紫強化器",
        "/items/crimson_enhancer": "絳紅強化器",
        "/items/rainbow_enhancer": "彩虹強化器",
        "/items/holy_enhancer": "神聖強化器",
        "/items/verdant_milk": "翠綠牛奶",
        "/items/azure_milk": "蔚藍牛奶",
        "/items/crimson_milk": "絳紅牛奶",
        "/items/holy_milk": "神聖牛奶",
        "/items/cheese": "乳酪",
        "/items/verdant_cheese": "翠綠乳酪",
        "/items/azure_cheese": "蔚藍乳酪",
        "/items/burble_cheese": "深紫乳酪",
        "/items/crimson_cheese": "絳紅乳酪",
        "/items/rainbow_cheese": "彩虹乳酪",
        "/items/holy_cheese": "神聖乳酪",
        "/items/birch_log": "白樺原木",
        "/items/ginkgo_log": "銀杏原木",
        "/items/redwood_log": "紅杉原木",
        "/items/birch_lumber": "白樺木板",
        "/items/ginkgo_lumber": "銀杏木板",
        "/items/redwood_lumber": "紅杉木板",
        "/items/rough_hide": "粗糙獸皮",
        "/items/reptile_hide": "爬行動物皮",
        "/items/beast_hide": "野獸皮",
        "/items/reptile_leather": "爬行動物皮革",
        "/items/beast_leather": "野獸皮革",
        "/items/flax": "亞麻",
        "/items/cocoon": "蠶繭",
        "/items/radiant_fiber": "光輝纖維",
        "/items/linen_fabric": "亞麻布料",
        "/items/silk_fabric": "絲綢",
        "/items/radiant_fabric": "光輝布料",
        "/items/egg": "雞蛋",
        "/items/wheat": "小麥",
        "/items/blueberry": "藍莓",
        "/items/apple": "蘋果",
        "/items/dragon_fruit": "火龍果",
        "/items/star_fruit": "楊桃",
        "/items/arabica_coffee_bean": "低階咖啡豆",
        "/items/robusta_coffee_bean": "中級咖啡豆",
        "/items/liberica_coffee_bean": "高階咖啡豆",
        "/items/excelsa_coffee_bean": "特級咖啡豆",
        "/items/green_tea_leaf": "綠茶葉",
        "/items/black_tea_leaf": "黑茶葉",
        "/items/burble_tea_leaf": "紫茶葉",
        "/items/moolong_tea_leaf": "哞龍茶葉",
        "/items/red_tea_leaf": "紅茶葉",
        "/items/emp_tea_leaf": "虛空茶葉",
        "/items/catalyst_of_coinification": "點金催化劑",
        "/items/catalyst_of_decomposition": "分解催化劑",
        "/items/catalyst_of_transmutation": "轉化催化劑",
        "/items/prime_catalyst": "至高催化劑",
        "/items/shoebill_feather": "鯨頭鸛羽毛",
        "/items/snail_shell": "蝸牛殼",
        "/items/crab_pincer": "蟹鉗",
        "/items/turtle_shell": "烏龜殼",
        "/items/marine_scale": "海洋鱗片",
        "/items/treant_bark": "樹皮",
        "/items/centaur_hoof": "半人馬蹄",
        "/items/goggles": "護目鏡",
        "/items/magnifying_glass": "放大鏡",
        "/items/eye_of_the_watcher": "觀察者之眼",
        "/items/icy_cloth": "冰霜織物",
        "/items/flaming_cloth": "烈焰織物",
        "/items/sorcerers_sole": "魔法師鞋底",
        "/items/chrono_sphere": "時空球",
        "/items/panda_fluff": "熊貓絨",
        "/items/black_bear_fluff": "黑熊絨",
        "/items/grizzly_bear_fluff": "棕熊絨",
        "/items/polar_bear_fluff": "北極熊絨",
        "/items/red_panda_fluff": "小熊貓絨",
        "/items/magnet": "磁鐵",
        "/items/stalactite_shard": "鐘乳石碎片",
        "/items/living_granite": "花崗岩",
        "/items/soul_fragment": "靈魂碎片",
        "/items/infernal_ember": "地獄餘燼",
        "/items/demonic_core": "惡魔核心",
        "/items/griffin_leather": "獅鷲之皮",
        "/items/manticore_sting": "蠍獅之刺",
        "/items/dodocamel_plume": "渡渡駝之翎",
        "/items/griffin_talon": "獅鷲之爪",
        "/items/chimerical_refinement_shard": "奇幻精煉碎片",
        "/items/acrobats_ribbon": "雜技師綵帶",
        "/items/magicians_cloth": "魔術師織物",
        "/items/chaotic_chain": "混沌鎖鏈",
        "/items/cursed_ball": "詛咒之球",
        "/items/sinister_refinement_shard": "陰森精煉碎片",
        "/items/royal_cloth": "皇家織物",
        "/items/knights_ingot": "騎士之錠",
        "/items/bishops_scroll": "主教卷軸",
        "/items/regal_jewel": "君王寶石",
        "/items/sundering_jewel": "裂空寶石",
        "/items/enchanted_refinement_shard": "秘法精煉碎片",
        "/items/marksman_brooch": "神射胸針",
        "/items/corsair_crest": "掠奪者徽章",
        "/items/damaged_anchor": "破損船錨",
        "/items/maelstrom_plating": "怒濤甲片",
        "/items/pirate_refinement_shard": "海盜精煉碎片",
        "/items/pathbreaker_lodestone": "開路者磁石",
        "/items/pathseeker_lodestone": "尋路者磁石",
        "/items/labyrinth_refinement_shard": "迷宮精煉碎片",
        "/items/thread_of_expertise": "專精之線",
        "/items/gluttonous_energy": "貪食能量",
        "/items/guzzling_energy": "暴飲能量",
        "/items/milking_essence": "擠奶精華",
        "/items/foraging_essence": "採摘精華",
        "/items/woodcutting_essence": "伐木精華",
        "/items/cheesesmithing_essence": "乳酪鍛造精華",
        "/items/crafting_essence": "製作精華",
        "/items/tailoring_essence": "縫紉精華",
        "/items/cooking_essence": "烹飪精華",
        "/items/brewing_essence": "沖泡精華",
        "/items/alchemy_essence": "煉金精華",
        "/items/enhancing_essence": "強化精華",
        "/items/swamp_essence": "沼澤精華",
        "/items/aqua_essence": "海洋精華",
        "/items/jungle_essence": "叢林精華",
        "/items/gobo_essence": "哥布林精華",
        "/items/eyessence": "眼精華",
        "/items/sorcerer_essence": "法師精華",
        "/items/bear_essence": "熊熊精華",
        "/items/golem_essence": "魔像精華",
        "/items/twilight_essence": "暮光精華",
        "/items/abyssal_essence": "地獄精華",
        "/items/chimerical_essence": "奇幻精華",
        "/items/sinister_essence": "陰森精華",
        "/items/enchanted_essence": "秘法精華",
        "/items/pirate_essence": "海盜精華",
        "/items/labyrinth_essence": "迷宮精華",
        "/items/task_crystal": "任務水晶",
        "/items/sunstone": "太陽石",
        "/items/philosophers_stone": "賢者之石",
        "/items/crushed_sunstone": "太陽石碎片",
        "/items/crushed_philosophers_stone": "賢者之石碎片",
        "/items/shard_of_protection": "保護碎片",
        "/items/mirror_of_protection": "保護之鏡",
        "/items/philosophers_mirror": "賢者之鏡",
        "/items/basic_torch": "基礎火把",
        "/items/advanced_torch": "進階火把",
        "/items/expert_torch": "專家火把",
        "/items/basic_shroud": "基礎斗篷",
        "/items/advanced_shroud": "進階斗篷",
        "/items/expert_shroud": "專家斗篷",
        "/items/basic_beacon": "基礎探照燈",
        "/items/advanced_beacon": "進階探照燈",
        "/items/expert_beacon": "專家探照燈",
        "/items/basic_food_crate": "基礎食物箱",
        "/items/advanced_food_crate": "進階食物箱",
        "/items/expert_food_crate": "專家食物箱",
        "/items/basic_tea_crate": "基礎茶葉箱",
        "/items/advanced_tea_crate": "進階茶葉箱",
        "/items/expert_tea_crate": "專家茶葉箱",
        "/items/basic_coffee_crate": "基礎咖啡箱",
        "/items/advanced_coffee_crate": "進階咖啡箱",
        "/items/expert_coffee_crate": "專家咖啡箱",
        "/actions/milking/verdant_cow": "翠綠奶牛",
        "/actions/milking/azure_cow": "蔚藍奶牛",
        "/actions/milking/crimson_cow": "絳紅奶牛",
        "/actions/milking/holy_cow": "神聖奶牛",
        "/actions/foraging/egg": "雞蛋",
        "/actions/foraging/wheat": "小麥",
        "/actions/foraging/farmland": "翠野農場",
        "/actions/foraging/blueberry": "藍莓",
        "/actions/foraging/apple": "蘋果",
        "/actions/foraging/arabica_coffee_bean": "低階咖啡豆",
        "/actions/foraging/flax": "亞麻",
        "/actions/foraging/robusta_coffee_bean": "中級咖啡豆",
        "/actions/foraging/misty_forest": "迷霧森林",
        "/actions/foraging/liberica_coffee_bean": "高階咖啡豆",
        "/actions/foraging/burble_beach": "深紫沙灘",
        "/actions/foraging/excelsa_coffee_bean": "特級咖啡豆",
        "/actions/foraging/cocoon": "蠶繭",
        "/actions/foraging/dragon_fruit": "火龍果",
        "/actions/foraging/olympus_mons": "奧林匹斯山",
        "/actions/foraging/star_fruit": "楊桃",
        "/actions/foraging/radiant_fiber": "光輝纖維",
        "/actions/foraging/asteroid_belt": "小行星帶",
        "/actions/woodcutting/tree": "樹",
        "/actions/woodcutting/birch_tree": "樺樹",
        "/actions/woodcutting/cedar_tree": "雪松樹",
        "/actions/woodcutting/purpleheart_tree": "紫心樹",
        "/actions/woodcutting/ginkgo_tree": "銀杏樹",
        "/actions/woodcutting/redwood_tree": "紅杉樹",
        "/actions/woodcutting/arcane_tree": "奧秘樹",
        "/actions/cheesesmithing/cheese": "乳酪",
        "/actions/cheesesmithing/cheese_boots": "乳酪靴",
        "/actions/cheesesmithing/cheese_gauntlets": "乳酪護手",
        "/actions/cheesesmithing/cheese_sword": "乳酪劍",
        "/actions/cheesesmithing/cheese_brush": "乳酪刷子",
        "/actions/cheesesmithing/cheese_shears": "乳酪剪刀",
        "/actions/cheesesmithing/cheese_hatchet": "乳酪斧頭",
        "/actions/cheesesmithing/cheese_spear": "乳酪長槍",
        "/actions/cheesesmithing/cheese_hammer": "乳酪錘子",
        "/actions/cheesesmithing/cheese_chisel": "乳酪鑿子",
        "/actions/cheesesmithing/cheese_needle": "乳酪針",
        "/actions/cheesesmithing/cheese_spatula": "乳酪鍋鏟",
        "/actions/cheesesmithing/cheese_pot": "乳酪壺",
        "/actions/cheesesmithing/cheese_mace": "乳酪釘頭錘",
        "/actions/cheesesmithing/cheese_alembic": "乳酪蒸餾器",
        "/actions/cheesesmithing/cheese_enhancer": "乳酪強化器",
        "/actions/cheesesmithing/cheese_helmet": "乳酪頭盔",
        "/actions/cheesesmithing/cheese_buckler": "乳酪圓盾",
        "/actions/cheesesmithing/cheese_bulwark": "乳酪重盾",
        "/actions/cheesesmithing/cheese_plate_legs": "乳酪腿甲",
        "/actions/cheesesmithing/cheese_plate_body": "乳酪胸甲",
        "/actions/cheesesmithing/verdant_cheese": "翠綠乳酪",
        "/actions/cheesesmithing/verdant_boots": "翠綠靴",
        "/actions/cheesesmithing/verdant_gauntlets": "翠綠護手",
        "/actions/cheesesmithing/verdant_sword": "翠綠劍",
        "/actions/cheesesmithing/verdant_brush": "翠綠刷子",
        "/actions/cheesesmithing/verdant_shears": "翠綠剪刀",
        "/actions/cheesesmithing/verdant_hatchet": "翠綠斧頭",
        "/actions/cheesesmithing/verdant_spear": "翠綠長槍",
        "/actions/cheesesmithing/verdant_hammer": "翠綠錘子",
        "/actions/cheesesmithing/verdant_chisel": "翠綠鑿子",
        "/actions/cheesesmithing/verdant_needle": "翠綠針",
        "/actions/cheesesmithing/verdant_spatula": "翠綠鍋鏟",
        "/actions/cheesesmithing/verdant_pot": "翠綠壺",
        "/actions/cheesesmithing/verdant_mace": "翠綠釘頭錘",
        "/actions/cheesesmithing/snake_fang_dirk": "蛇牙短劍",
        "/actions/cheesesmithing/verdant_alembic": "翠綠蒸餾器",
        "/actions/cheesesmithing/verdant_enhancer": "翠綠強化器",
        "/actions/cheesesmithing/verdant_helmet": "翠綠頭盔",
        "/actions/cheesesmithing/verdant_buckler": "翠綠圓盾",
        "/actions/cheesesmithing/verdant_bulwark": "翠綠重盾",
        "/actions/cheesesmithing/verdant_plate_legs": "翠綠腿甲",
        "/actions/cheesesmithing/verdant_plate_body": "翠綠胸甲",
        "/actions/cheesesmithing/azure_cheese": "蔚藍乳酪",
        "/actions/cheesesmithing/azure_boots": "蔚藍靴",
        "/actions/cheesesmithing/basic_beacon": "基礎探照燈",
        "/actions/cheesesmithing/azure_gauntlets": "蔚藍護手",
        "/actions/cheesesmithing/azure_sword": "蔚藍劍",
        "/actions/cheesesmithing/azure_brush": "蔚藍刷子",
        "/actions/cheesesmithing/azure_shears": "蔚藍剪刀",
        "/actions/cheesesmithing/azure_hatchet": "蔚藍斧頭",
        "/actions/cheesesmithing/azure_spear": "蔚藍長槍",
        "/actions/cheesesmithing/azure_hammer": "蔚藍錘子",
        "/actions/cheesesmithing/azure_chisel": "蔚藍鑿子",
        "/actions/cheesesmithing/azure_needle": "蔚藍針",
        "/actions/cheesesmithing/azure_spatula": "蔚藍鍋鏟",
        "/actions/cheesesmithing/azure_pot": "蔚藍壺",
        "/actions/cheesesmithing/azure_mace": "蔚藍釘頭錘",
        "/actions/cheesesmithing/pincer_gloves": "蟹鉗手套",
        "/actions/cheesesmithing/azure_alembic": "蔚藍蒸餾器",
        "/actions/cheesesmithing/azure_enhancer": "蔚藍強化器",
        "/actions/cheesesmithing/azure_helmet": "蔚藍頭盔",
        "/actions/cheesesmithing/azure_buckler": "蔚藍圓盾",
        "/actions/cheesesmithing/azure_bulwark": "蔚藍重盾",
        "/actions/cheesesmithing/azure_plate_legs": "蔚藍腿甲",
        "/actions/cheesesmithing/snail_shell_helmet": "蝸牛殼頭盔",
        "/actions/cheesesmithing/azure_plate_body": "蔚藍胸甲",
        "/actions/cheesesmithing/turtle_shell_legs": "龜殼腿甲",
        "/actions/cheesesmithing/turtle_shell_body": "龜殼胸甲",
        "/actions/cheesesmithing/burble_cheese": "深紫乳酪",
        "/actions/cheesesmithing/burble_gauntlets": "深紫護手",
        "/actions/cheesesmithing/burble_sword": "深紫劍",
        "/actions/cheesesmithing/burble_hatchet": "深紫斧頭",
        "/actions/cheesesmithing/burble_spear": "深紫長槍",
        "/actions/cheesesmithing/burble_hammer": "深紫錘子",
        "/actions/cheesesmithing/burble_chisel": "深紫鑿子",
        "/actions/cheesesmithing/burble_needle": "深紫針",
        "/actions/cheesesmithing/burble_spatula": "深紫鍋鏟",
        "/actions/cheesesmithing/burble_pot": "深紫壺",
        "/actions/cheesesmithing/burble_mace": "深紫釘頭錘",
        "/actions/cheesesmithing/burble_alembic": "深紫蒸餾器",
        "/actions/cheesesmithing/burble_enhancer": "深紫強化器",
        "/actions/cheesesmithing/burble_helmet": "深紫頭盔",
        "/actions/cheesesmithing/burble_buckler": "深紫圓盾",
        "/actions/cheesesmithing/crimson_cheese": "絳紅乳酪",
        "/actions/cheesesmithing/crimson_boots": "絳紅靴",
        "/actions/cheesesmithing/advanced_beacon": "進階探照燈",
        "/actions/cheesesmithing/crimson_gauntlets": "絳紅護手",
        "/actions/cheesesmithing/crimson_sword": "絳紅劍",
        "/actions/cheesesmithing/crimson_brush": "絳紅刷子",
        "/actions/cheesesmithing/crimson_shears": "絳紅剪刀",
        "/actions/cheesesmithing/crimson_hatchet": "絳紅斧頭",
        "/actions/cheesesmithing/crimson_spear": "絳紅長槍",
        "/actions/cheesesmithing/crimson_hammer": "絳紅錘子",
        "/actions/cheesesmithing/crimson_chisel": "絳紅鑿子",
        "/actions/cheesesmithing/crimson_needle": "絳紅針",
        "/actions/cheesesmithing/crimson_spatula": "絳紅鍋鏟",
        "/actions/cheesesmithing/crimson_pot": "絳紅壺",
        "/actions/cheesesmithing/crimson_mace": "絳紅釘頭錘",
        "/actions/cheesesmithing/crimson_alembic": "絳紅蒸餾器",
        "/actions/cheesesmithing/crimson_enhancer": "絳紅強化器",
        "/actions/cheesesmithing/crimson_helmet": "絳紅頭盔",
        "/actions/cheesesmithing/crimson_buckler": "絳紅圓盾",
        "/actions/cheesesmithing/crimson_bulwark": "絳紅重盾",
        "/actions/cheesesmithing/crimson_plate_legs": "絳紅腿甲",
        "/actions/cheesesmithing/vision_helmet": "視覺頭盔",
        "/actions/cheesesmithing/vision_shield": "視覺盾",
        "/actions/cheesesmithing/crimson_plate_body": "絳紅胸甲",
        "/actions/cheesesmithing/rainbow_cheese": "彩虹乳酪",
        "/actions/cheesesmithing/polar_bear_shoes": "北極熊鞋",
        "/actions/cheesesmithing/rainbow_gauntlets": "彩虹護手",
        "/actions/cheesesmithing/rainbow_sword": "彩虹劍",
        "/actions/cheesesmithing/panda_gloves": "熊貓手套",
        "/actions/cheesesmithing/rainbow_hatchet": "彩虹斧頭",
        "/actions/cheesesmithing/rainbow_spear": "彩虹長槍",
        "/actions/cheesesmithing/rainbow_hammer": "彩虹錘子",
        "/actions/cheesesmithing/rainbow_chisel": "彩虹鑿子",
        "/actions/cheesesmithing/rainbow_needle": "彩虹針",
        "/actions/cheesesmithing/rainbow_spatula": "彩虹鍋鏟",
        "/actions/cheesesmithing/rainbow_pot": "彩虹壺",
        "/actions/cheesesmithing/rainbow_mace": "彩虹釘頭錘",
        "/actions/cheesesmithing/rainbow_alembic": "彩虹蒸餾器",
        "/actions/cheesesmithing/rainbow_enhancer": "彩虹強化器",
        "/actions/cheesesmithing/rainbow_helmet": "彩虹頭盔",
        "/actions/cheesesmithing/rainbow_buckler": "彩虹圓盾",
        "/actions/cheesesmithing/holy_cheese": "神聖乳酪",
        "/actions/cheesesmithing/holy_boots": "神聖靴",
        "/actions/cheesesmithing/expert_beacon": "專家探照燈",
        "/actions/cheesesmithing/holy_gauntlets": "神聖護手",
        "/actions/cheesesmithing/holy_sword": "神聖劍",
        "/actions/cheesesmithing/holy_brush": "神聖刷子",
        "/actions/cheesesmithing/holy_shears": "神聖剪刀",
        "/actions/cheesesmithing/holy_hatchet": "神聖斧頭",
        "/actions/cheesesmithing/holy_spear": "神聖長槍",
        "/actions/cheesesmithing/holy_hammer": "神聖錘子",
        "/actions/cheesesmithing/holy_chisel": "神聖鑿子",
        "/actions/cheesesmithing/holy_needle": "神聖針",
        "/actions/cheesesmithing/holy_spatula": "神聖鍋鏟",
        "/actions/cheesesmithing/holy_pot": "神聖壺",
        "/actions/cheesesmithing/holy_mace": "神聖釘頭錘",
        "/actions/cheesesmithing/stalactite_spear": "石鍾長槍",
        "/actions/cheesesmithing/granite_bludgeon": "花崗岩大棒",
        "/actions/cheesesmithing/vampire_fang_dirk": "吸血鬼短劍",
        "/actions/cheesesmithing/werewolf_slasher": "狼人關刀",
        "/actions/cheesesmithing/holy_alembic": "神聖蒸餾器",
        "/actions/cheesesmithing/holy_enhancer": "神聖強化器",
        "/actions/cheesesmithing/holy_helmet": "神聖頭盔",
        "/actions/cheesesmithing/holy_buckler": "神聖圓盾",
        "/actions/cheesesmithing/holy_bulwark": "神聖重盾",
        "/actions/cheesesmithing/holy_plate_legs": "神聖腿甲",
        "/actions/cheesesmithing/holy_plate_body": "神聖胸甲",
        "/actions/cheesesmithing/celestial_hatchet": "星空斧頭",
        "/actions/cheesesmithing/celestial_hammer": "星空錘子",
        "/actions/cheesesmithing/celestial_chisel": "星空鑿子",
        "/actions/cheesesmithing/celestial_needle": "星空針",
        "/actions/cheesesmithing/celestial_spatula": "星空鍋鏟",
        "/actions/cheesesmithing/celestial_pot": "星空壺",
        "/actions/cheesesmithing/celestial_alembic": "星空蒸餾器",
        "/actions/cheesesmithing/celestial_enhancer": "星空強化器",
        "/actions/cheesesmithing/demonic_plate_body": "惡魔胸甲",
        "/actions/cheesesmithing/demonic_plate_legs": "惡魔腿甲",
        "/actions/cheesesmithing/pathbreaker_boots": "開路者靴",
        "/actions/cheesesmithing/dodocamel_gauntlets": "渡渡駝護手",
        "/actions/cheesesmithing/corsair_helmet": "掠奪者頭盔",
        "/actions/cheesesmithing/knights_aegis": "騎士盾",
        "/actions/cheesesmithing/anchorbound_plate_legs": "錨定腿甲",
        "/actions/cheesesmithing/maelstrom_plate_legs": "怒濤腿甲",
        "/actions/cheesesmithing/griffin_bulwark": "獅鷲重盾",
        "/actions/cheesesmithing/furious_spear": "狂怒長槍",
        "/actions/cheesesmithing/chaotic_flail": "混沌連枷",
        "/actions/cheesesmithing/regal_sword": "君王之劍",
        "/actions/cheesesmithing/anchorbound_plate_body": "錨定胸甲",
        "/actions/cheesesmithing/maelstrom_plate_body": "怒濤胸甲",
        "/actions/cheesesmithing/pathbreaker_boots_refined": "開路者靴 ★",
        "/actions/cheesesmithing/dodocamel_gauntlets_refined": "渡渡駝護手 ★",
        "/actions/cheesesmithing/corsair_helmet_refined": "掠奪者頭盔 ★",
        "/actions/cheesesmithing/knights_aegis_refined": "騎士盾 ★",
        "/actions/cheesesmithing/anchorbound_plate_legs_refined": "錨定腿甲 ★",
        "/actions/cheesesmithing/maelstrom_plate_legs_refined": "怒濤腿甲 ★",
        "/actions/cheesesmithing/griffin_bulwark_refined": "獅鷲重盾 ★",
        "/actions/cheesesmithing/furious_spear_refined": "狂怒長槍 ★",
        "/actions/cheesesmithing/chaotic_flail_refined": "混沌連枷 ★",
        "/actions/cheesesmithing/regal_sword_refined": "君王之劍 ★",
        "/actions/cheesesmithing/anchorbound_plate_body_refined": "錨定胸甲 ★",
        "/actions/cheesesmithing/maelstrom_plate_body_refined": "怒濤胸甲 ★",
        "/actions/crafting/wooden_water_staff": "木製水法杖",
        "/actions/crafting/basic_task_badge": "基礎任務徽章",
        "/actions/crafting/advanced_task_badge": "高階任務徽章",
        "/actions/crafting/expert_task_badge": "專家任務徽章",
        "/actions/crafting/wooden_nature_staff": "木製自然法杖",
        "/actions/crafting/wooden_fire_staff": "木製火法杖",
        "/actions/crafting/birch_lumber": "白樺木板",
        "/actions/crafting/birch_crossbow": "樺木弩",
        "/actions/crafting/birch_water_staff": "樺木水法杖",
        "/actions/crafting/birch_shield": "樺木盾",
        "/actions/crafting/birch_nature_staff": "樺木自然法杖",
        "/actions/crafting/birch_bow": "樺木弓",
        "/actions/crafting/ring_of_gathering": "採集戒指",
        "/actions/crafting/birch_fire_staff": "樺木火法杖",
        "/actions/crafting/earrings_of_gathering": "採集耳環",
        "/actions/crafting/basic_milking_charm": "基礎擠奶護符",
        "/actions/crafting/basic_foraging_charm": "基礎採摘護符",
        "/actions/crafting/basic_woodcutting_charm": "基礎伐木護符",
        "/actions/crafting/basic_cheesesmithing_charm": "基礎乳酪鍛造護符",
        "/actions/crafting/basic_crafting_charm": "基礎製作護符",
        "/actions/crafting/basic_tailoring_charm": "基礎縫紉護符",
        "/actions/crafting/basic_cooking_charm": "基礎烹飪護符",
        "/actions/crafting/basic_brewing_charm": "基礎沖泡護符",
        "/actions/crafting/basic_alchemy_charm": "基礎煉金護符",
        "/actions/crafting/basic_enhancing_charm": "基礎強化護符",
        "/actions/crafting/basic_torch": "基礎火把",
        "/actions/crafting/ring_of_essence_find": "精華發現戒指",
        "/actions/crafting/earrings_of_essence_find": "精華發現耳環",
        "/actions/crafting/necklace_of_efficiency": "效率項鍊",
        "/actions/crafting/advanced_milking_charm": "高階擠奶護符",
        "/actions/crafting/advanced_foraging_charm": "高階採摘護符",
        "/actions/crafting/advanced_woodcutting_charm": "高階伐木護符",
        "/actions/crafting/advanced_cheesesmithing_charm": "高階乳酪鍛造護符",
        "/actions/crafting/advanced_crafting_charm": "高階製作護符",
        "/actions/crafting/advanced_tailoring_charm": "高階縫紉護符",
        "/actions/crafting/advanced_cooking_charm": "高階烹飪護符",
        "/actions/crafting/advanced_brewing_charm": "高階沖泡護符",
        "/actions/crafting/advanced_alchemy_charm": "高階煉金護符",
        "/actions/crafting/advanced_enhancing_charm": "高階強化護符",
        "/actions/crafting/advanced_stamina_charm": "高階耐力護符",
        "/actions/crafting/advanced_intelligence_charm": "高階智力護符",
        "/actions/crafting/advanced_attack_charm": "高階攻擊護符",
        "/actions/crafting/advanced_defense_charm": "高階防禦護符",
        "/actions/crafting/advanced_melee_charm": "高階近戰護符",
        "/actions/crafting/advanced_ranged_charm": "高階遠程護符",
        "/actions/crafting/advanced_magic_charm": "高階魔法護符",
        "/actions/crafting/catalyst_of_coinification": "點金催化劑",
        "/actions/crafting/treant_shield": "樹人盾",
        "/actions/crafting/ring_of_regeneration": "恢復戒指",
        "/actions/crafting/earrings_of_regeneration": "恢復耳環",
        "/actions/crafting/fighter_necklace": "戰士項鍊",
        "/actions/crafting/ginkgo_lumber": "銀杏木板",
        "/actions/crafting/ginkgo_crossbow": "銀杏弩",
        "/actions/crafting/ginkgo_water_staff": "銀杏水法杖",
        "/actions/crafting/ring_of_armor": "護甲戒指",
        "/actions/crafting/catalyst_of_decomposition": "分解催化劑",
        "/actions/crafting/advanced_torch": "進階火把",
        "/actions/crafting/ginkgo_shield": "銀杏盾",
        "/actions/crafting/earrings_of_armor": "護甲耳環",
        "/actions/crafting/ginkgo_nature_staff": "銀杏自然法杖",
        "/actions/crafting/ranger_necklace": "射手項鍊",
        "/actions/crafting/ginkgo_bow": "銀杏弓",
        "/actions/crafting/ginkgo_fire_staff": "銀杏火法杖",
        "/actions/crafting/earrings_of_resistance": "抗性耳環",
        "/actions/crafting/wizard_necklace": "巫師項鍊",
        "/actions/crafting/ring_of_rare_find": "稀有發現戒指",
        "/actions/crafting/expert_milking_charm": "專家擠奶護符",
        "/actions/crafting/expert_foraging_charm": "專家採摘護符",
        "/actions/crafting/expert_woodcutting_charm": "專家伐木護符",
        "/actions/crafting/expert_cheesesmithing_charm": "專家乳酪鍛造護符",
        "/actions/crafting/expert_crafting_charm": "專家制作護符",
        "/actions/crafting/expert_tailoring_charm": "專家縫紉護符",
        "/actions/crafting/expert_cooking_charm": "專家烹飪護符",
        "/actions/crafting/expert_brewing_charm": "專家沖泡護符",
        "/actions/crafting/expert_alchemy_charm": "專家煉金護符",
        "/actions/crafting/expert_enhancing_charm": "專家強化護符",
        "/actions/crafting/expert_stamina_charm": "專家耐力護符",
        "/actions/crafting/expert_intelligence_charm": "專家智力護符",
        "/actions/crafting/expert_attack_charm": "專家攻擊護符",
        "/actions/crafting/expert_defense_charm": "專家防禦護符",
        "/actions/crafting/expert_melee_charm": "專家近戰護符",
        "/actions/crafting/expert_ranged_charm": "專家遠程護符",
        "/actions/crafting/expert_magic_charm": "專家魔法護符",
        "/actions/crafting/catalyst_of_transmutation": "轉化催化劑",
        "/actions/crafting/earrings_of_rare_find": "稀有發現耳環",
        "/actions/crafting/necklace_of_wisdom": "經驗項鍊",
        "/actions/crafting/redwood_lumber": "紅杉木板",
        "/actions/crafting/redwood_crossbow": "紅杉弩",
        "/actions/crafting/redwood_water_staff": "紅杉水法杖",
        "/actions/crafting/redwood_shield": "紅杉盾",
        "/actions/crafting/redwood_nature_staff": "紅杉自然法杖",
        "/actions/crafting/redwood_bow": "紅杉弓",
        "/actions/crafting/crushed_sunstone": "太陽石碎片",
        "/actions/crafting/chimerical_entry_key": "奇幻鑰匙",
        "/actions/crafting/chimerical_chest_key": "奇幻寶箱鑰匙",
        "/actions/crafting/eye_watch": "掌上監工",
        "/actions/crafting/watchful_relic": "警戒遺物",
        "/actions/crafting/redwood_fire_staff": "紅杉火法杖",
        "/actions/crafting/ring_of_critical_strike": "暴擊戒指",
        "/actions/crafting/mirror_of_protection": "保護之鏡",
        "/actions/crafting/earrings_of_critical_strike": "暴擊耳環",
        "/actions/crafting/necklace_of_speed": "速度項鍊",
        "/actions/crafting/master_milking_charm": "大師擠奶護符",
        "/actions/crafting/master_foraging_charm": "大師採摘護符",
        "/actions/crafting/master_woodcutting_charm": "大師伐木護符",
        "/actions/crafting/master_cheesesmithing_charm": "大師乳酪鍛造護符",
        "/actions/crafting/master_crafting_charm": "大師製作護符",
        "/actions/crafting/master_tailoring_charm": "大師縫紉護符",
        "/actions/crafting/master_cooking_charm": "大師烹飪護符",
        "/actions/crafting/master_brewing_charm": "大師沖泡護符",
        "/actions/crafting/master_alchemy_charm": "大師煉金護符",
        "/actions/crafting/master_enhancing_charm": "大師強化護符",
        "/actions/crafting/master_stamina_charm": "大師耐力護符",
        "/actions/crafting/master_intelligence_charm": "大師智力護符",
        "/actions/crafting/master_attack_charm": "大師攻擊護符",
        "/actions/crafting/master_defense_charm": "大師防禦護符",
        "/actions/crafting/master_melee_charm": "大師近戰護符",
        "/actions/crafting/master_ranged_charm": "大師遠程護符",
        "/actions/crafting/master_magic_charm": "大師魔法護符",
        "/actions/crafting/sinister_entry_key": "陰森鑰匙",
        "/actions/crafting/sinister_chest_key": "陰森寶箱鑰匙",
        "/actions/crafting/expert_torch": "專家火把",
        "/actions/crafting/manticore_shield": "蠍獅盾",
        "/actions/crafting/enchanted_entry_key": "秘法鑰匙",
        "/actions/crafting/enchanted_chest_key": "秘法寶箱鑰匙",
        "/actions/crafting/pirate_entry_key": "海盜鑰匙",
        "/actions/crafting/pirate_chest_key": "海盜寶箱鑰匙",
        "/actions/crafting/soul_hunter_crossbow": "靈魂獵手弩",
        "/actions/crafting/infernal_battlestaff": "煉獄法杖",
        "/actions/crafting/philosophers_ring": "賢者戒指",
        "/actions/crafting/crushed_philosophers_stone": "賢者之石碎片",
        "/actions/crafting/philosophers_earrings": "賢者耳環",
        "/actions/crafting/philosophers_necklace": "賢者項鍊",
        "/actions/crafting/rippling_trident": "漣漪三叉戟",
        "/actions/crafting/blooming_trident": "綻放三叉戟",
        "/actions/crafting/blazing_trident": "熾焰三叉戟",
        "/actions/crafting/grandmaster_milking_charm": "宗師擠奶護符",
        "/actions/crafting/grandmaster_foraging_charm": "宗師採摘護符",
        "/actions/crafting/grandmaster_woodcutting_charm": "宗師伐木護符",
        "/actions/crafting/grandmaster_cheesesmithing_charm": "宗師乳酪鍛造護符",
        "/actions/crafting/grandmaster_crafting_charm": "宗師製作護符",
        "/actions/crafting/grandmaster_tailoring_charm": "宗師縫紉護符",
        "/actions/crafting/grandmaster_cooking_charm": "宗師烹飪護符",
        "/actions/crafting/grandmaster_brewing_charm": "宗師沖泡護符",
        "/actions/crafting/grandmaster_alchemy_charm": "宗師煉金護符",
        "/actions/crafting/grandmaster_enhancing_charm": "宗師強化護符",
        "/actions/crafting/grandmaster_stamina_charm": "宗師耐力護符",
        "/actions/crafting/grandmaster_intelligence_charm": "宗師智力護符",
        "/actions/crafting/grandmaster_attack_charm": "宗師攻擊護符",
        "/actions/crafting/grandmaster_defense_charm": "宗師防禦護符",
        "/actions/crafting/grandmaster_melee_charm": "宗師近戰護符",
        "/actions/crafting/grandmaster_ranged_charm": "宗師遠程護符",
        "/actions/crafting/grandmaster_magic_charm": "宗師魔法護符",
        "/actions/crafting/philosophers_mirror": "賢者之鏡",
        "/actions/crafting/rippling_trident_refined": "漣漪三叉戟 ★",
        "/actions/crafting/blooming_trident_refined": "綻放三叉戟 ★",
        "/actions/crafting/blazing_trident_refined": "熾焰三叉戟 ★",
        "/actions/tailoring/rough_bracers": "粗糙護腕",
        "/actions/tailoring/rough_chaps": "粗糙皮褲",
        "/actions/tailoring/reptile_leather": "爬行動物皮革",
        "/actions/tailoring/linen_fabric": "亞麻布料",
        "/actions/tailoring/reptile_boots": "爬行動物靴",
        "/actions/tailoring/linen_boots": "亞麻靴",
        "/actions/tailoring/reptile_bracers": "爬行動物護腕",
        "/actions/tailoring/linen_gloves": "亞麻手套",
        "/actions/tailoring/basic_shroud": "基礎斗篷",
        "/actions/tailoring/reptile_hood": "爬行動物兜帽",
        "/actions/tailoring/linen_hat": "亞麻帽",
        "/actions/tailoring/reptile_chaps": "爬行動物皮褲",
        "/actions/tailoring/linen_robe_bottoms": "亞麻袍裙",
        "/actions/tailoring/reptile_tunic": "爬行動物皮衣",
        "/actions/tailoring/linen_robe_top": "亞麻袍服",
        "/actions/tailoring/shoebill_shoes": "鯨頭鸛鞋",
        "/actions/tailoring/gobo_bracers": "哥布林護腕",
        "/actions/tailoring/gobo_chaps": "哥布林皮褲",
        "/actions/tailoring/marine_chaps": "航海皮褲",
        "/actions/tailoring/advanced_shroud": "進階斗篷",
        "/actions/tailoring/beast_leather": "野獸皮革",
        "/actions/tailoring/silk_fabric": "絲綢",
        "/actions/tailoring/beast_boots": "野獸靴",
        "/actions/tailoring/silk_boots": "絲靴",
        "/actions/tailoring/beast_bracers": "野獸護腕",
        "/actions/tailoring/silk_gloves": "絲手套",
        "/actions/tailoring/sighted_bracers": "瞄準護腕",
        "/actions/tailoring/beast_hood": "野獸兜帽",
        "/actions/tailoring/silk_hat": "絲帽",
        "/actions/tailoring/beast_chaps": "野獸皮褲",
        "/actions/tailoring/silk_robe_bottoms": "絲綢袍裙",
        "/actions/tailoring/centaur_boots": "半人馬靴",
        "/actions/tailoring/sorcerer_boots": "巫師靴",
        "/actions/tailoring/beast_tunic": "野獸皮衣",
        "/actions/tailoring/silk_robe_top": "絲綢袍服",
        "/actions/tailoring/red_culinary_hat": "紅色廚師帽",
        "/actions/tailoring/radiant_fabric": "光輝布料",
        "/actions/tailoring/radiant_boots": "光輝靴",
        "/actions/tailoring/umbral_bracers": "暗影護腕",
        "/actions/tailoring/radiant_gloves": "光輝手套",
        "/actions/tailoring/fluffy_red_hat": "蓬鬆紅帽子",
        "/actions/tailoring/chrono_gloves": "時空手套",
        "/actions/tailoring/expert_shroud": "專家斗篷",
        "/actions/tailoring/radiant_hat": "光輝帽",
        "/actions/tailoring/umbral_chaps": "暗影皮褲",
        "/actions/tailoring/radiant_robe_bottoms": "光輝袍裙",
        "/actions/tailoring/radiant_robe_top": "光輝袍服",
        "/actions/tailoring/revenant_chaps": "亡靈皮褲",
        "/actions/tailoring/griffin_chaps": "獅鷲皮褲",
        "/actions/tailoring/dairyhands_top": "擠奶工上衣",
        "/actions/tailoring/dairyhands_bottoms": "擠奶工下裝",
        "/actions/tailoring/foragers_top": "採摘者上衣",
        "/actions/tailoring/foragers_bottoms": "採摘者下裝",
        "/actions/tailoring/lumberjacks_bottoms": "伐木工下裝",
        "/actions/tailoring/cheesemakers_top": "乳酪師上衣",
        "/actions/tailoring/cheesemakers_bottoms": "乳酪師下裝",
        "/actions/tailoring/crafters_bottoms": "工匠下裝",
        "/actions/tailoring/tailors_top": "裁縫上衣",
        "/actions/tailoring/tailors_bottoms": "裁縫下裝",
        "/actions/tailoring/chefs_top": "廚師上衣",
        "/actions/tailoring/chefs_bottoms": "廚師下裝",
        "/actions/tailoring/brewers_top": "飲品師上衣",
        "/actions/tailoring/brewers_bottoms": "飲品師下裝",
        "/actions/tailoring/alchemists_top": "煉金師上衣",
        "/actions/tailoring/alchemists_bottoms": "煉金師下裝",
        "/actions/tailoring/enhancers_top": "強化師上衣",
        "/actions/tailoring/enhancers_bottoms": "強化師下裝",
        "/actions/tailoring/revenant_tunic": "亡靈皮衣",
        "/actions/tailoring/griffin_tunic": "獅鷲皮衣",
        "/actions/tailoring/gluttonous_pouch": "貪食之袋",
        "/actions/tailoring/guzzling_pouch": "暴飲之囊",
        "/actions/tailoring/pathseeker_boots": "尋路者靴",
        "/actions/tailoring/marksman_bracers": "神射護腕",
        "/actions/tailoring/acrobatic_hood": "雜技師兜帽",
        "/actions/tailoring/magicians_hat": "魔術師帽",
        "/actions/tailoring/kraken_chaps": "克拉肯皮褲",
        "/actions/tailoring/gatherer_cape_refined": "採集者披風 ★",
        "/actions/tailoring/artificer_cape_refined": "工匠披風 ★",
        "/actions/tailoring/culinary_cape_refined": "廚師披風 ★",
        "/actions/tailoring/chance_cape_refined": "機緣披風 ★",
        "/actions/tailoring/sinister_cape_refined": "陰森披風 ★",
        "/actions/tailoring/enchanted_cloak_refined": "秘法披風 ★",
        "/actions/tailoring/pathseeker_boots_refined": "尋路者靴 ★",
        "/actions/tailoring/marksman_bracers_refined": "神射護腕 ★",
        "/actions/tailoring/acrobatic_hood_refined": "雜技師兜帽 ★",
        "/actions/tailoring/magicians_hat_refined": "魔術師帽 ★",
        "/actions/tailoring/kraken_chaps_refined": "克拉肯皮褲 ★",
        "/actions/cooking/cupcake": "紙杯蛋糕",
        "/actions/cooking/gummy": "軟糖",
        "/actions/cooking/yogurt": "優格",
        "/actions/cooking/blueberry_donut": "藍莓甜甜圈",
        "/actions/cooking/blueberry_cake": "藍莓蛋糕",
        "/actions/cooking/apple_gummy": "蘋果軟糖",
        "/actions/cooking/apple_yogurt": "蘋果優格",
        "/actions/cooking/orange_gummy": "橙子軟糖",
        "/actions/cooking/orange_yogurt": "橙子優格",
        "/actions/cooking/basic_food_crate": "基礎食物箱",
        "/actions/cooking/plum_gummy": "李子軟糖",
        "/actions/cooking/plum_yogurt": "李子優格",
        "/actions/cooking/peach_gummy": "桃子軟糖",
        "/actions/cooking/peach_yogurt": "桃子優格",
        "/actions/cooking/advanced_food_crate": "進階食物箱",
        "/actions/cooking/dragon_fruit_gummy": "火龍果軟糖",
        "/actions/cooking/dragon_fruit_yogurt": "火龍果優格",
        "/actions/cooking/star_fruit_gummy": "楊桃軟糖",
        "/actions/cooking/star_fruit_yogurt": "楊桃優格",
        "/actions/cooking/expert_food_crate": "專家食物箱",
        "/actions/brewing/milking_tea": "擠奶茶",
        "/actions/brewing/foraging_tea": "採摘茶",
        "/actions/brewing/gathering_tea": "採集茶",
        "/actions/brewing/cooking_tea": "烹飪茶",
        "/actions/brewing/defense_coffee": "防禦咖啡",
        "/actions/brewing/brewing_tea": "沖泡茶",
        "/actions/brewing/attack_coffee": "攻擊咖啡",
        "/actions/brewing/alchemy_tea": "煉金茶",
        "/actions/brewing/enhancing_tea": "強化茶",
        "/actions/brewing/cheesesmithing_tea": "乳酪鍛造茶",
        "/actions/brewing/melee_coffee": "近戰咖啡",
        "/actions/brewing/basic_tea_crate": "基礎茶葉箱",
        "/actions/brewing/basic_coffee_crate": "基礎咖啡箱",
        "/actions/brewing/crafting_tea": "製作茶",
        "/actions/brewing/ranged_coffee": "遠程咖啡",
        "/actions/brewing/wisdom_tea": "經驗茶",
        "/actions/brewing/wisdom_coffee": "經驗咖啡",
        "/actions/brewing/tailoring_tea": "縫紉茶",
        "/actions/brewing/super_milking_tea": "超級擠奶茶",
        "/actions/brewing/super_stamina_coffee": "超級耐力咖啡",
        "/actions/brewing/super_foraging_tea": "超級採摘茶",
        "/actions/brewing/super_intelligence_coffee": "超級智力咖啡",
        "/actions/brewing/lucky_coffee": "幸運咖啡",
        "/actions/brewing/super_woodcutting_tea": "超級伐木茶",
        "/actions/brewing/super_cooking_tea": "超級烹飪茶",
        "/actions/brewing/super_defense_coffee": "超級防禦咖啡",
        "/actions/brewing/advanced_tea_crate": "進階茶葉箱",
        "/actions/brewing/advanced_coffee_crate": "進階咖啡箱",
        "/actions/brewing/super_brewing_tea": "超級沖泡茶",
        "/actions/brewing/ultra_milking_tea": "究極擠奶茶",
        "/actions/brewing/super_attack_coffee": "超級攻擊咖啡",
        "/actions/brewing/ultra_stamina_coffee": "究極耐力咖啡",
        "/actions/brewing/super_alchemy_tea": "超級煉金茶",
        "/actions/brewing/super_enhancing_tea": "超級強化茶",
        "/actions/brewing/ultra_foraging_tea": "究極採摘茶",
        "/actions/brewing/ultra_intelligence_coffee": "究極智力咖啡",
        "/actions/brewing/super_cheesesmithing_tea": "超級乳酪鍛造茶",
        "/actions/brewing/ultra_woodcutting_tea": "究極伐木茶",
        "/actions/brewing/super_melee_coffee": "超級近戰咖啡",
        "/actions/brewing/super_crafting_tea": "超級製作茶",
        "/actions/brewing/ultra_cooking_tea": "究極烹飪茶",
        "/actions/brewing/super_ranged_coffee": "超級遠程咖啡",
        "/actions/brewing/ultra_defense_coffee": "究極防禦咖啡",
        "/actions/brewing/critical_coffee": "暴擊咖啡",
        "/actions/brewing/super_tailoring_tea": "超級縫紉茶",
        "/actions/brewing/ultra_brewing_tea": "究極沖泡茶",
        "/actions/brewing/super_magic_coffee": "超級魔法咖啡",
        "/actions/brewing/ultra_attack_coffee": "究極攻擊咖啡",
        "/actions/brewing/blessed_tea": "福氣茶",
        "/actions/brewing/ultra_alchemy_tea": "究極煉金茶",
        "/actions/brewing/ultra_enhancing_tea": "究極強化茶",
        "/actions/brewing/expert_tea_crate": "專家茶葉箱",
        "/actions/brewing/expert_coffee_crate": "專家咖啡箱",
        "/actions/brewing/ultra_cheesesmithing_tea": "究極乳酪鍛造茶",
        "/actions/brewing/ultra_melee_coffee": "究極近戰咖啡",
        "/actions/brewing/ultra_crafting_tea": "究極製作茶",
        "/actions/brewing/ultra_ranged_coffee": "究極遠程咖啡",
        "/actions/brewing/ultra_tailoring_tea": "究極縫紉茶",
        "/actions/brewing/ultra_magic_coffee": "究極魔法咖啡",
        "/actions/alchemy/coinify": "點金",
        "/actions/alchemy/transmute": "轉化",
        "/actions/alchemy/unrefine": "解精煉",
        "/actions/enhancing/enhance": "強化",
        "/actions/combat/fly": "蒼蠅",
        "/actions/combat/rat": "傑瑞",
        "/actions/combat/porcupine": "豪豬",
        "/actions/combat/slimy": "史萊姆",
        "/actions/combat/swampy": "沼澤蟲",
        "/actions/combat/swamp_planet": "沼澤星球",
        "/actions/combat/sea_snail": "蝸牛",
        "/actions/combat/aquahorse": "水馬",
        "/actions/combat/nom_nom": "咬咬魚",
        "/actions/combat/turtle": "忍者龜",
        "/actions/combat/jungle_sprite": "叢林精靈",
        "/actions/combat/treant": "樹人",
        "/actions/combat/centaur_archer": "半人馬弓箭手",
        "/actions/combat/jungle_planet": "叢林星球",
        "/actions/combat/gobo_smashy": "錘錘",
        "/actions/combat/gobo_boomy": "轟轟",
        "/actions/combat/eye": "獨眼",
        "/actions/combat/eyes": "疊眼",
        "/actions/combat/veyes": "複眼",
        "/actions/combat/novice_sorcerer": "新手巫師",
        "/actions/combat/ice_sorcerer": "冰霜巫師",
        "/actions/combat/flame_sorcerer": "火焰巫師",
        "/actions/combat/elementalist": "元素法師",
        "/actions/combat/sorcerers_tower": "巫師之塔",
        "/actions/combat/gummy_bear": "軟糖熊",
        "/actions/combat/panda": "熊貓",
        "/actions/combat/polar_bear": "北極熊",
        "/actions/combat/stalactite_golem": "鐘乳石魔像",
        "/actions/combat/granite_golem": "花崗岩魔像",
        "/actions/combat/zombie": "殭屍",
        "/actions/combat/abyssal_imp": "深淵小鬼",
        "/actions/combat/soul_hunter": "靈魂獵手",
        "/actions/combat/infernal_warlock": "地獄術士",
        "/actions/combat/infernal_abyss": "地獄深淵",
        "/actions/combat/sinister_circus": "陰森馬戲團",
        "/actions/combat/pirate_cove": "海盜基地",
        "/actions/labyrinth/explore": "探索迷宮",
        "/actions/special/party_ready": "隊伍準備就緒",
        "/monsters/abyssal_imp": "深淵小鬼",
        "/monsters/acrobat": "雜技師",
        "/monsters/anchor_shark": "持錨鯊",
        "/monsters/aquahorse": "水馬",
        "/monsters/gobo_boomy": "轟轟",
        "/monsters/brine_marksman": "海鹽射手",
        "/monsters/captain_fishhook": "魚鉤船長",
        "/monsters/centaur_archer": "半人馬弓箭手",
        "/monsters/cyclops": "獨眼巨人",
        "/monsters/chronofrost_sorcerer": "霜時巫師",
        "/monsters/dryad": "樹精",
        "/monsters/frost_sniper": "霜凍狙擊手",
        "/monsters/demonic_overlord": "惡魔霸主",
        "/monsters/dodocamel": "渡渡駝",
        "/monsters/dusk_revenant": "黃昏亡靈",
        "/monsters/elementalist": "元素法師",
        "/monsters/enchanted_king": "秘法國王",
        "/monsters/enchanted_knight": "秘法騎士",
        "/monsters/enchanted_rook": "秘法堡壘",
        "/monsters/eye": "獨眼",
        "/monsters/eyes": "疊眼",
        "/monsters/flame_sorcerer": "火焰巫師",
        "/monsters/fly": "蒼蠅",
        "/monsters/sea_snail": "蝸牛",
        "/monsters/giant_shoebill": "鯨頭鸛",
        "/monsters/gobo_chieftain": "哥布林酋長",
        "/monsters/granite_golem": "花崗魔像",
        "/monsters/griffin": "獅鷲",
        "/monsters/gummy_bear": "軟糖熊",
        "/monsters/ice_sorcerer": "冰霜巫師",
        "/monsters/infernal_warlock": "地獄術士",
        "/monsters/rat": "傑瑞",
        "/monsters/juggler": "雜耍者",
        "/monsters/jungle_sprite": "叢林精靈",
        "/monsters/magician": "魔術師",
        "/monsters/manticore": "獅蠍獸",
        "/monsters/marine_huntress": "海洋獵手",
        "/monsters/giant_scorpion": "巨蠍",
        "/monsters/mimic": "寶箱怪",
        "/monsters/nom_nom": "咬咬魚",
        "/monsters/novice_sorcerer": "新手巫師",
        "/monsters/panda": "熊貓",
        "/monsters/polar_bear": "北極熊",
        "/monsters/porcupine": "豪豬",
        "/monsters/rabid_rabbit": "瘋魔兔",
        "/monsters/red_panda": "小熊貓",
        "/monsters/slimy": "史萊姆",
        "/monsters/gobo_smashy": "錘錘",
        "/monsters/soul_hunter": "靈魂獵手",
        "/monsters/squawker": "鸚鵡",
        "/monsters/stalactite_golem": "鐘乳石魔像",
        "/monsters/pyre_hunter": "火焰獵手",
        "/monsters/swampy": "沼澤蟲",
        "/monsters/the_watcher": "觀察者",
        "/monsters/tidal_conjuror": "潮汐召喚師",
        "/monsters/treant": "樹人",
        "/monsters/turtle": "忍者龜",
        "/monsters/veyes": "複眼",
        "/monsters/zombie": "殭屍",
        "/monsters/zombie_bear": "殭屍熊",
        "/abilities/poke": "破膽之刺",
        "/abilities/penetrating_strike": "貫心之刺",
        "/abilities/scratch": "爪影斬",
        "/abilities/cleave": "分裂斬",
        "/abilities/maim": "血刃斬",
        "/abilities/crippling_slash": "致殘斬",
        "/abilities/sweep": "重掃",
        "/abilities/stunning_blow": "重錘",
        "/abilities/fracturing_impact": "碎裂衝擊",
        "/abilities/shield_bash": "盾擊",
        "/abilities/quick_shot": "快速射擊",
        "/abilities/steady_shot": "穩定射擊",
        "/abilities/pestilent_shot": "疫病射擊",
        "/abilities/penetrating_shot": "貫穿射擊",
        "/abilities/water_strike": "流水衝擊",
        "/abilities/ice_spear": "冰槍術",
        "/abilities/mana_spring": "法力噴泉",
        "/abilities/entangle": "纏繞",
        "/abilities/toxic_pollen": "劇毒粉塵",
        "/abilities/firestorm": "火焰風暴",
        "/abilities/smoke_burst": "煙爆滅影",
        "/abilities/minor_heal": "初級自愈術",
        "/abilities/heal": "自愈術",
        "/abilities/quick_aid": "快速治療術",
        "/abilities/rejuvenate": "群體治療術",
        "/abilities/taunt": "嘲諷",
        "/abilities/provoke": "挑釁",
        "/abilities/toughness": "堅韌",
        "/abilities/elusiveness": "閃避",
        "/abilities/precision": "精確",
        "/abilities/spike_shell": "尖刺防護",
        "/abilities/retribution": "懲戒",
        "/abilities/revive": "復活",
        "/abilities/insanity": "瘋狂",
        "/abilities/invincible": "無敵",
        "/abilities/speed_aura": "速度光環",
        "/abilities/guardian_aura": "守護光環",
        "/abilities/fierce_aura": "物理光環",
        "/abilities/critical_aura": "暴擊光環",
        "/abilities/mystic_aura": "元素光環",
        "/abilities/promote": "晉升",
        "/items/constellation_token": "星座代幣",
        "/items/guild_token": "公會代幣",
        "/items/green_guild_credit": "綠色公會信用點",
        "/items/brown_guild_credit": "棕色公會信用點",
        "/items/white_guild_credit": "白色公會信用點",
        "/items/blue_guild_credit": "藍色公會信用點",
        "/items/purple_guild_credit": "紫色公會信用點",
        "/items/red_guild_credit": "紅色公會信用點",
        "/items/silver_guild_credit": "銀色公會信用點",
        "/items/gold_guild_credit": "金色公會信用點",
        "/items/constellation_chest": "星座寶箱",
        "/items/constellation_refinement_chest": "星座精煉寶箱",
        "/items/dragon_key_fragment": "巨龍鑰匙碎片",
        "/items/constellation_entry_key": "星座鑰匙",
        "/items/constellation_chest_key": "星座寶箱鑰匙",
        "/items/dragon_scale_coffee": "龍鱗咖啡",
        "/items/taurus_slasher": "金牛關刀",
        "/items/taurus_slasher_refined": "金牛關刀 ★",
        "/items/explorers_watch": "探索家手環",
        "/items/explorers_watch_refined": "探索家手環 ★",
        "/items/orions_shield": "獵戶盾",
        "/items/orions_shield_refined": "獵戶盾 ★",
        "/items/gemini_gloves": "雙子手套",
        "/items/gemini_gloves_refined": "雙子手套 ★",
        "/items/talisman_belt": "符石腰帶",
        "/items/dragon_belt": "巨龍腰帶",
        "/items/orions_belt": "獵戶腰帶",
        "/items/orions_belt_refined": "獵戶腰帶 ★",
        "/items/eternal_milk": "永恆牛奶",
        "/items/eternal_cheese": "永恆乳酪",
        "/items/ancient_log": "遠古原木",
        "/items/ancient_lumber": "遠古木板",
        "/items/dragon_hide": "龍皮",
        "/items/dragon_leather": "龍皮革",
        "/items/ethereal_fiber": "空靈纖維",
        "/items/ethereal_fabric": "空靈布料",
        "/items/dragon_scale": "龍鱗",
        "/items/dragon_claw": "龍爪",
        "/items/elder_eye": "遠古巨龍之眼",
        "/items/gemini_sigil": "雙子印記",
        "/items/orions_light": "獵戶之光",
        "/items/orions_star": "獵戶之星",
        "/items/dracos_eye": "天龍之眼",
        "/items/constellation_refinement_shard": "星座精煉碎片",
        "/items/explorers_compass": "探索家羅盤",
        "/items/constellation_essence": "星座精華",
        "/items/basic_talisman_core": "基礎符石核心",
        "/items/advanced_talisman_core": "高階符石核心",
        "/items/expert_talisman_core": "專家符石核心",
        "/items/creation_rune": "創造符文",
        "/items/change_rune": "變化符文",
        "/items/destruction_rune": "毀滅符文",
        "/items/purity_rune": "純淨符文",
        "/items/infinity_rune": "無限符文",
        "/items/reshaping_orb": "重塑靈珠",
        "/items/reforging_orb": "重鑄靈珠",
        "/items/focus_orb": "專注靈珠",
        "/items/mutation_orb": "突變靈珠",
        "/items/exchange_orb": "置換靈珠",
        "/items/attunement_orb": "調諧靈珠",
        "/items/binding_orb": "鎖定靈珠",
        "/actions/milking/eternal_holy_cow": "永恆神聖奶牛",
        "/actions/foraging/ethereal_radiant_fiber": "空靈光輝纖維",
        "/actions/woodcutting/ancient_arcane_tree": "遠古奧秘樹",
        "/actions/cheesesmithing/taurus_slasher": "金牛關刀",
        "/actions/cheesesmithing/eternal_cheese": "永恆乳酪",
        "/actions/cheesesmithing/taurus_slasher_refined": "金牛關刀 ★",
        "/actions/crafting/orions_shield": "獵戶盾",
        "/actions/crafting/ancient_lumber": "遠古木板",
        "/actions/crafting/basic_talisman_core": "基礎符石核心",
        "/actions/crafting/reshaping_orb": "重塑靈珠",
        "/actions/crafting/constellation_entry_key": "星座鑰匙",
        "/actions/crafting/constellation_chest_key": "星座寶箱鑰匙",
        "/actions/crafting/explorers_watch": "探索家手環",
        "/actions/crafting/reforging_orb": "重鑄靈珠",
        "/actions/crafting/focus_orb": "專注靈珠",
        "/actions/crafting/orions_shield_refined": "獵戶盾 ★",
        "/actions/crafting/advanced_talisman_core": "高階符石核心",
        "/actions/crafting/mutation_orb": "突變靈珠",
        "/actions/crafting/exchange_orb": "置換靈珠",
        "/actions/crafting/expert_talisman_core": "專家符石核心",
        "/actions/crafting/attunement_orb": "調諧靈珠",
        "/actions/crafting/explorers_watch_refined": "探索家手環 ★",
        "/actions/crafting/binding_orb": "鎖定靈珠",
        "/actions/tailoring/gemini_gloves": "雙子手套",
        "/actions/tailoring/dragon_leather": "龍皮革",
        "/actions/tailoring/ethereal_fabric": "空靈布料",
        "/actions/tailoring/talisman_belt": "符石腰帶",
        "/actions/tailoring/gemini_gloves_refined": "雙子手套 ★",
        "/actions/tailoring/dragon_belt": "巨龍腰帶",
        "/actions/tailoring/orions_belt": "獵戶腰帶",
        "/actions/tailoring/orions_belt_refined": "獵戶腰帶 ★",
        "/actions/brewing/dragon_scale_coffee": "龍鱗咖啡",
        "/actions/combat/frostfire_dragon": "冰火龍",
        "/actions/combat/evergreen_dragon": "常青龍",
        "/actions/combat/sky_dragon": "天空龍",
        "/actions/combat/dragon_planet": "巨龍星球",
        "/monsters/draco": "天龍座",
        "/monsters/elder_dragon": "遠古巨龍",
        "/monsters/evergreen_dragon": "常青龍",
        "/monsters/frostfire_dragon": "冰火龍",
        "/monsters/gemini": "雙子座",
        "/monsters/leo": "獅子座",
        "/monsters/orion": "獵戶座",
        "/monsters/pegasus": "飛馬座",
        "/monsters/sky_dragon": "天空龍",
        "/monsters/trial_badger": "試煉獾",
        "/monsters/trial_beetle": "試煉甲蟲",
        "/monsters/trial_chameleon": "試煉變色龍",
        "/monsters/trial_dragonfly": "試煉蜻蜓",
        "/monsters/trial_firefly": "試煉螢火蟲",
        "/monsters/trial_hedgehog": "試煉刺蝟",
        "/monsters/trial_jellyfish": "試煉水母",
        "/monsters/trial_wasp": "試煉黃蜂",
        "/abilities/dragonbreath": "龍息"
    };
    for (const [hrid, aliasName] of Object.entries(ZH_TRADITIONAL_ALIAS_MAP)) {
        if (ZHItemNames[hrid] !== undefined) ZHToItemHridMap[aliasName] = hrid;
        if (ZHActionNames[hrid] !== undefined) ZHToActionHridMap[aliasName] = hrid;
        if (ZHOthersDic[hrid] !== undefined) ZHToOthersMap[aliasName] = hrid;
    }

    function getItemEnNameFromZhName(zhName) {
        const itemHrid = ZHToItemHridMap[zhName];
        if (!itemHrid) {
            console.log("Can not find EN name for item " + zhName);
            return "";
        }
        const enName = initData_itemDetailMap[itemHrid]?.name;
        if (!enName) {
            console.log("Can not find EN name for itemHrid " + itemHrid);
            return "";
        }
        return enName;
    }

    function getActionEnNameFromZhName(zhName) {
        const actionHrid = ZHToActionHridMap[zhName];
        if (!actionHrid) {
            console.log("Can not find EN name for action " + zhName);
            return "";
        }
        const enName = initData_actionDetailMap[actionHrid]?.name;
        if (!enName) {
            console.log("Can not find EN name for actionHrid " + actionHrid);
            return "";
        }
        return enName;
    }

    function getOthersFromZhName(zhName) {
        const key = ZHToOthersMap[zhName];
        if (!key) {
            // console.log("Can not find EN key for " + zhName);
            return "";
        }
        return key;
    }

    const itemEnNameToHridMap = {};

    const MARKET_JSON_LOCAL_BACKUP = `{"marketData":{"/items/abyssal_essence":{"0":{"a":260,"b":255}},"/items/acrobatic_hood":{"0":{"a":70000000,"b":68000000},"2":{"a":-1,"b":58000000},"3":{"a":-1,"b":58000000},"4":{"a":-1,"b":58000000},"5":{"a":74000000,"b":66000000},"6":{"a":-1,"b":56000000},"7":{"a":90000000,"b":84000000},"8":{"a":145000000,"b":110000000},"9":{"a":-1,"b":150000000},"10":{"a":280000000,"b":275000000},"11":{"a":-1,"b":340000000},"12":{"a":-1,"b":960000000}},"/items/acrobatic_hood_refined":{"5":{"a":-1,"b":3600000},"10":{"a":580000000,"b":540000000},"11":{"a":-1,"b":3600000}},"/items/acrobats_ribbon":{"0":{"a":6800000,"b":6600000}},"/items/advanced_alchemy_charm":{"0":{"a":39000000,"b":-1},"1":{"a":48000000,"b":-1},"2":{"a":54000000,"b":-1},"3":{"a":52000000,"b":31000000},"4":{"a":74000000,"b":-1},"5":{"a":120000000,"b":-1}},"/items/advanced_attack_charm":{"0":{"a":7400000,"b":6400000},"1":{"a":11000000,"b":7000000},"2":{"a":16000000,"b":9800000},"3":{"a":19500000,"b":18000000},"4":{"a":39000000,"b":-1},"5":{"a":56000000,"b":46000000}},"/items/advanced_brewing_charm":{"0":{"a":16000000,"b":14000000},"2":{"a":25500000,"b":-1},"3":{"a":31000000,"b":-1},"4":{"a":66000000,"b":38000000},"5":{"a":105000000,"b":-1}},"/items/advanced_cheesesmithing_charm":{"0":{"a":23500000,"b":12500000},"3":{"a":42000000,"b":-1},"4":{"a":60000000,"b":-1},"5":{"a":80000000,"b":52000000}},"/items/advanced_cooking_charm":{"0":{"a":-1,"b":20500000},"1":{"a":30000000,"b":-1},"2":{"a":39000000,"b":-1},"3":{"a":38000000,"b":-1},"5":{"a":82000000,"b":74000000}},"/items/advanced_crafting_charm":{"0":{"a":27500000,"b":24000000},"1":{"a":29500000,"b":-1},"2":{"a":36000000,"b":19000000},"3":{"a":46000000,"b":-1},"4":{"a":88000000,"b":-1}},"/items/advanced_defense_charm":{"0":{"a":7000000,"b":6600000},"1":{"a":11000000,"b":9200000},"2":{"a":-1,"b":8200000},"3":{"a":19500000,"b":18500000},"5":{"a":82000000,"b":68000000}},"/items/advanced_enhancing_charm":{"0":{"a":58000000,"b":32000000},"1":{"a":74000000,"b":-1},"3":{"a":96000000,"b":-1},"5":{"a":150000000,"b":100000000}},"/items/advanced_foraging_charm":{"0":{"a":21000000,"b":18500000},"1":{"a":28000000,"b":-1},"3":{"a":38000000,"b":-1},"4":{"a":62000000,"b":-1},"5":{"a":115000000,"b":80000000},"7":{"a":-1,"b":1600000}},"/items/advanced_intelligence_charm":{"0":{"a":7400000,"b":6400000},"1":{"a":13000000,"b":7000000},"3":{"a":21500000,"b":18500000},"4":{"a":-1,"b":37000000},"5":{"a":78000000,"b":62000000}},"/items/advanced_magic_charm":{"0":{"a":11500000,"b":10000000},"1":{"a":15000000,"b":11500000},"3":{"a":22000000,"b":19000000},"4":{"a":42000000,"b":35000000},"5":{"a":-1,"b":68000000}},"/items/advanced_melee_charm":{"0":{"a":6800000,"b":6600000},"1":{"a":9000000,"b":5400000},"2":{"a":13500000,"b":8200000},"3":{"a":18500000,"b":17500000},"4":{"a":49000000,"b":29000000},"5":{"a":58000000,"b":50000000}},"/items/advanced_milking_charm":{"0":{"a":25500000,"b":20500000},"1":{"a":28000000,"b":-1},"2":{"a":28000000,"b":-1},"3":{"a":33000000,"b":-1},"4":{"a":66000000,"b":50000000},"5":{"a":98000000,"b":-1}},"/items/advanced_ranged_charm":{"0":{"a":6800000,"b":6400000},"1":{"a":10000000,"b":-1},"2":{"a":13000000,"b":8000000},"3":{"a":20000000,"b":16500000},"4":{"a":39000000,"b":36000000},"5":{"a":74000000,"b":33000000}},"/items/advanced_stamina_charm":{"0":{"a":14500000,"b":14000000},"1":{"a":-1,"b":12000000},"2":{"a":19500000,"b":12500000},"3":{"a":30000000,"b":26500000},"4":{"a":56000000,"b":44000000},"5":{"a":82000000,"b":64000000}},"/items/advanced_tailoring_charm":{"0":{"a":21000000,"b":15000000},"1":{"a":28000000,"b":-1},"2":{"a":38000000,"b":-1},"3":{"a":40000000,"b":29000000},"4":{"a":68000000,"b":-1},"5":{"a":96000000,"b":64000000}},"/items/advanced_woodcutting_charm":{"0":{"a":22000000,"b":15000000},"1":{"a":38000000,"b":-1},"3":{"a":40000000,"b":-1}},"/items/alchemists_bottoms":{"0":{"a":-1,"b":150000000},"5":{"a":255000000,"b":225000000},"6":{"a":500000000,"b":-1},"7":{"a":265000000,"b":250000000},"8":{"a":310000000,"b":270000000},"10":{"a":480000000,"b":440000000}},"/items/alchemists_top":{"0":{"a":-1,"b":150000000},"1":{"a":-1,"b":3800000},"3":{"a":-1,"b":3500000},"5":{"a":210000000,"b":180000000},"6":{"a":230000000,"b":80000000},"7":{"a":240000000,"b":210000000},"8":{"a":270000000,"b":240000000},"10":{"a":440000000,"b":380000000}},"/items/alchemy_essence":{"0":{"a":400,"b":390}},"/items/alchemy_tea":{"0":{"a":860,"b":820}},"/items/amber":{"0":{"a":21500,"b":21000}},"/items/amethyst":{"0":{"a":34000,"b":33000}},"/items/anchorbound_plate_body":{"0":{"a":96000000,"b":92000000},"1":{"a":-1,"b":84000000},"2":{"a":-1,"b":84000000},"3":{"a":-1,"b":84000000},"4":{"a":-1,"b":86000000},"5":{"a":110000000,"b":100000000},"6":{"a":-1,"b":90000000},"7":{"a":125000000,"b":120000000},"8":{"a":170000000,"b":145000000},"9":{"a":-1,"b":180000000},"10":{"a":410000000,"b":390000000},"12":{"a":1300000000,"b":960000000}},"/items/anchorbound_plate_body_refined":{"10":{"a":-1,"b":4500000}},"/items/anchorbound_plate_legs":{"0":{"a":76000000,"b":72000000},"1":{"a":-1,"b":68000000},"2":{"a":-1,"b":70000000},"4":{"a":-1,"b":66000000},"5":{"a":94000000,"b":84000000},"6":{"a":-1,"b":72000000},"7":{"a":105000000,"b":98000000},"8":{"a":150000000,"b":120000000},"10":{"a":370000000,"b":-1}},"/items/anchorbound_plate_legs_refined":{},"/items/apple":{"0":{"a":23,"b":21}},"/items/apple_gummy":{"0":{"a":19,"b":17}},"/items/apple_yogurt":{"0":{"a":500,"b":440}},"/items/aqua_arrow":{"0":{"a":33000,"b":32000}},"/items/aqua_essence":{"0":{"a":30,"b":25}},"/items/arabica_coffee_bean":{"0":{"a":320,"b":310}},"/items/arcane_bow":{"0":{"a":1000000,"b":980000},"1":{"a":1250000,"b":-1},"2":{"a":1400000,"b":-1},"3":{"a":1300000,"b":-1},"4":{"a":1550000,"b":-1},"5":{"a":1650000,"b":250000},"6":{"a":13000000,"b":-1},"7":{"a":15000000,"b":-1}},"/items/arcane_crossbow":{"0":{"a":760000,"b":740000},"1":{"a":800000,"b":-1},"2":{"a":820000,"b":390000},"3":{"a":840000,"b":400000},"4":{"a":1000000,"b":420000},"5":{"a":1450000,"b":460000},"6":{"a":4700000,"b":460000},"7":{"a":10000000,"b":-1},"10":{"a":72000000,"b":-1}},"/items/arcane_fire_staff":{"0":{"a":760000,"b":740000},"1":{"a":-1,"b":360000},"2":{"a":1200000,"b":-1},"3":{"a":800000,"b":350000},"4":{"a":840000,"b":490000},"5":{"a":920000,"b":440000}},"/items/arcane_log":{"0":{"a":430,"b":410}},"/items/arcane_lumber":{"0":{"a":2200,"b":2150}},"/items/arcane_nature_staff":{"0":{"a":780000,"b":760000},"1":{"a":880000,"b":450000},"2":{"a":880000,"b":-1},"3":{"a":880000,"b":-1},"4":{"a":1000000,"b":460000},"5":{"a":1350000,"b":1000000},"7":{"a":8600000,"b":860000},"9":{"a":9000000,"b":900000}},"/items/arcane_shield":{"0":{"a":520000,"b":490000},"3":{"a":1000000,"b":-1},"4":{"a":980000,"b":-1},"5":{"a":2850000,"b":820000},"6":{"a":-1,"b":540000}},"/items/arcane_water_staff":{"0":{"a":780000,"b":760000},"1":{"a":820000,"b":-1},"2":{"a":760000,"b":-1},"3":{"a":880000,"b":-1},"5":{"a":1650000,"b":500000}},"/items/artisan_tea":{"0":{"a":1750,"b":1700}},"/items/attack_coffee":{"0":{"a":900,"b":880}},"/items/azure_alembic":{"0":{"a":54000,"b":44000},"1":{"a":115000000,"b":-1},"3":{"a":230000,"b":-1}},"/items/azure_boots":{"0":{"a":28500,"b":26000},"1":{"a":36000,"b":-1},"4":{"a":195000,"b":-1}},"/items/azure_brush":{"0":{"a":41000,"b":31000},"1":{"a":64000,"b":2250},"2":{"a":80000,"b":2250},"3":{"a":100000,"b":-1},"9":{"a":720000,"b":-1}},"/items/azure_buckler":{"0":{"a":39000,"b":32000},"1":{"a":70000,"b":-1},"2":{"a":86000,"b":-1},"3":{"a":110000,"b":-1},"5":{"a":150000,"b":-1}},"/items/azure_bulwark":{"0":{"a":50000,"b":45000},"5":{"a":500000,"b":-1}},"/items/azure_cheese":{"0":{"a":940,"b":920}},"/items/azure_chisel":{"0":{"a":56000,"b":32000},"1":{"a":115000,"b":-1},"2":{"a":120000,"b":-1},"3":{"a":235000,"b":-1}},"/items/azure_enhancer":{"0":{"a":68000,"b":39000},"3":{"a":90000,"b":-1},"4":{"a":125000,"b":-1}},"/items/azure_gauntlets":{"0":{"a":26500,"b":23000},"1":{"a":47000,"b":-1},"2":{"a":-1,"b":2350},"3":{"a":205000,"b":-1},"4":{"a":250000,"b":-1}},"/items/azure_hammer":{"0":{"a":54000,"b":37000},"1":{"a":250000,"b":2050},"2":{"a":-1,"b":2050},"3":{"a":400000,"b":2050},"7":{"a":500000,"b":-1}},"/items/azure_hatchet":{"0":{"a":48000,"b":36000},"3":{"a":390000,"b":-1},"5":{"a":380000,"b":-1}},"/items/azure_helmet":{"0":{"a":35000,"b":32000},"1":{"a":45000,"b":-1},"2":{"a":-1,"b":2900}},"/items/azure_mace":{"0":{"a":54000,"b":49000},"1":{"a":115000,"b":-1},"3":{"a":120000,"b":-1}},"/items/azure_milk":{"0":{"a":195,"b":185}},"/items/azure_needle":{"0":{"a":45000,"b":41000},"1":{"a":98000,"b":-1},"3":{"a":235000,"b":-1},"5":{"a":330000,"b":-1}},"/items/azure_plate_body":{"0":{"a":54000,"b":47000},"1":{"a":54000,"b":-1},"2":{"a":105000,"b":78000},"4":{"a":200000,"b":-1},"5":{"a":275000,"b":-1}},"/items/azure_plate_legs":{"0":{"a":46000,"b":44000},"1":{"a":200000,"b":-1},"4":{"a":300000,"b":-1},"5":{"a":430000,"b":-1}},"/items/azure_pot":{"0":{"a":94000,"b":43000},"1":{"a":265000,"b":-1},"2":{"a":175000,"b":-1},"3":{"a":250000,"b":-1}},"/items/azure_shears":{"0":{"a":46000,"b":42000},"1":{"a":32000000,"b":-1},"2":{"a":420000,"b":-1},"3":{"a":78000,"b":-1}},"/items/azure_spatula":{"0":{"a":54000,"b":45000},"2":{"a":150000,"b":-1},"3":{"a":235000,"b":2050},"4":{"a":-1,"b":2050},"6":{"a":-1,"b":2050}},"/items/azure_spear":{"0":{"a":52000,"b":50000},"1":{"a":10000000,"b":-1},"2":{"a":10000000,"b":-1}},"/items/azure_sword":{"0":{"a":56000,"b":52000},"1":{"a":17000000,"b":-1},"2":{"a":200000,"b":-1},"4":{"a":300000,"b":-1},"5":{"a":175000,"b":-1}},"/items/bag_of_10_cowbells":{"0":{"a":540000,"b":500000}},"/items/bamboo_boots":{"0":{"a":25500,"b":20500},"1":{"a":46000,"b":-1},"2":{"a":66000,"b":-1},"3":{"a":160000,"b":-1},"4":{"a":115000,"b":-1},"5":{"a":92000,"b":-1},"6":{"a":680000,"b":-1},"7":{"a":700000,"b":-1},"8":{"a":1200000,"b":-1}},"/items/bamboo_branch":{"0":{"a":25,"b":24}},"/items/bamboo_fabric":{"0":{"a":320,"b":290}},"/items/bamboo_gloves":{"0":{"a":24000,"b":18500},"1":{"a":60000,"b":-1},"2":{"a":86000,"b":-1},"3":{"a":190000,"b":-1},"4":{"a":120000,"b":-1},"5":{"a":380000,"b":-1},"6":{"a":640000,"b":-1}},"/items/bamboo_hat":{"0":{"a":30000,"b":24500},"1":{"a":100000,"b":-1},"2":{"a":135000,"b":-1},"3":{"a":310000,"b":-1}},"/items/bamboo_robe_bottoms":{"0":{"a":37000,"b":34000},"2":{"a":160000,"b":-1},"3":{"a":300000,"b":-1}},"/items/bamboo_robe_top":{"0":{"a":44000,"b":42000},"2":{"a":160000,"b":-1},"3":{"a":220000,"b":-1}},"/items/basic_alchemy_charm":{"0":{"a":4000000,"b":3400000},"1":{"a":12500000,"b":-1}},"/items/basic_attack_charm":{"0":{"a":840000,"b":820000},"1":{"a":960000,"b":-1},"2":{"a":4900000,"b":-1},"3":{"a":7400000,"b":-1},"5":{"a":28500000,"b":-1}},"/items/basic_brewing_charm":{"0":{"a":1800000,"b":1650000},"2":{"a":7800000,"b":-1}},"/items/basic_cheesesmithing_charm":{"0":{"a":2850000,"b":2650000}},"/items/basic_cooking_charm":{"0":{"a":3000000,"b":2600000},"2":{"a":15000000,"b":-1}},"/items/basic_crafting_charm":{"0":{"a":3400000,"b":-1}},"/items/basic_defense_charm":{"0":{"a":860000,"b":840000},"1":{"a":12500000,"b":-1}},"/items/basic_enhancing_charm":{"0":{"a":8200000,"b":7200000},"1":{"a":9600000,"b":-1},"3":{"a":23000000,"b":-1}},"/items/basic_foraging_charm":{"0":{"a":2800000,"b":2300000}},"/items/basic_intelligence_charm":{"0":{"a":840000,"b":820000}},"/items/basic_magic_charm":{"0":{"a":1300000,"b":1250000},"2":{"a":9800000,"b":-1},"3":{"a":9400000,"b":-1}},"/items/basic_melee_charm":{"0":{"a":840000,"b":820000},"1":{"a":1550000,"b":-1},"3":{"a":600000000,"b":-1}},"/items/basic_milking_charm":{"0":{"a":2450000,"b":1800000},"1":{"a":18500000,"b":-1}},"/items/basic_ranged_charm":{"0":{"a":840000,"b":820000},"1":{"a":3800000,"b":-1},"2":{"a":7400000,"b":-1},"3":{"a":7000000,"b":-1}},"/items/basic_stamina_charm":{"0":{"a":1500000,"b":1400000},"2":{"a":7800000,"b":-1}},"/items/basic_tailoring_charm":{"0":{"a":2550000,"b":1750000},"1":{"a":2850000,"b":-1}},"/items/basic_woodcutting_charm":{"0":{"a":2500000,"b":1750000},"1":{"a":3200000,"b":-1}},"/items/bear_essence":{"0":{"a":88,"b":86}},"/items/beast_boots":{"0":{"a":66000,"b":62000},"3":{"a":260000,"b":-1},"5":{"a":280000,"b":-1},"7":{"a":1200000,"b":-1},"8":{"a":1950000,"b":-1}},"/items/beast_bracers":{"0":{"a":96000,"b":92000},"1":{"a":240000,"b":-1},"2":{"a":175000,"b":-1},"3":{"a":220000,"b":-1},"4":{"a":250000,"b":-1},"5":{"a":470000,"b":100000},"6":{"a":800000,"b":-1},"7":{"a":15500000,"b":-1}},"/items/beast_chaps":{"0":{"a":145000,"b":140000},"1":{"a":165000,"b":-1},"2":{"a":165000,"b":-1},"3":{"a":220000,"b":-1},"5":{"a":420000,"b":100000}},"/items/beast_hide":{"0":{"a":22,"b":20}},"/items/beast_hood":{"0":{"a":72000,"b":68000},"2":{"a":78000,"b":-1},"3":{"a":125000,"b":-1},"4":{"a":290000,"b":-1},"5":{"a":480000,"b":100000}},"/items/beast_leather":{"0":{"a":1150,"b":1100}},"/items/beast_tunic":{"0":{"a":180000,"b":175000},"2":{"a":300000,"b":-1},"3":{"a":190000,"b":-1},"4":{"a":310000,"b":-1},"5":{"a":380000,"b":100000},"10":{"a":-1,"b":3000000}},"/items/berserk":{"0":{"a":195000,"b":190000}},"/items/birch_bow":{"0":{"a":23500,"b":18000},"2":{"a":145000,"b":-1},"5":{"a":400000,"b":-1},"6":{"a":700000,"b":-1}},"/items/birch_crossbow":{"0":{"a":34000,"b":13000},"1":{"a":5600000,"b":-1},"3":{"a":145000,"b":-1},"4":{"a":200000,"b":-1},"6":{"a":1400000,"b":-1}},"/items/birch_fire_staff":{"0":{"a":19000,"b":17500},"1":{"a":49000,"b":-1},"2":{"a":49000,"b":-1},"3":{"a":145000,"b":-1},"5":{"a":700000,"b":-1}},"/items/birch_log":{"0":{"a":70,"b":68}},"/items/birch_lumber":{"0":{"a":560,"b":540}},"/items/birch_nature_staff":{"0":{"a":26000,"b":18500},"2":{"a":56000,"b":-1},"8":{"a":1150000,"b":-1},"10":{"a":22000000,"b":-1}},"/items/birch_shield":{"0":{"a":13000,"b":4100}},"/items/birch_water_staff":{"0":{"a":21000,"b":17500},"1":{"a":47000,"b":-1},"2":{"a":280000,"b":-1},"3":{"a":340000,"b":-1}},"/items/bishops_codex":{"0":{"a":98000000,"b":96000000},"1":{"a":-1,"b":80000000},"2":{"a":-1,"b":80000000},"3":{"a":-1,"b":80000000},"4":{"a":-1,"b":80000000},"5":{"a":100000000,"b":96000000},"6":{"a":-1,"b":90000000},"7":{"a":125000000,"b":115000000},"8":{"a":160000000,"b":140000000},"9":{"a":-1,"b":180000000},"10":{"a":360000000,"b":350000000},"11":{"a":-1,"b":440000000},"12":{"a":1200000000,"b":1050000000},"13":{"a":2000000000,"b":1900000000}},"/items/bishops_codex_refined":{"10":{"a":700000000,"b":680000000}},"/items/bishops_scroll":{"0":{"a":8000000,"b":7800000}},"/items/black_bear_fluff":{"0":{"a":125000,"b":120000}},"/items/black_bear_shoes":{"0":{"a":720000,"b":700000},"2":{"a":740000,"b":-1},"3":{"a":940000,"b":-1},"5":{"a":1200000,"b":-1},"6":{"a":1700000,"b":-1},"7":{"a":3200000,"b":-1},"8":{"a":4500000,"b":-1},"9":{"a":9000000,"b":-1},"10":{"a":13000000,"b":12500000},"11":{"a":24000000,"b":-1},"12":{"a":47000000,"b":43000000},"13":{"a":90000000,"b":-1},"14":{"a":165000000,"b":155000000},"15":{"a":320000000,"b":-1},"16":{"a":620000000,"b":-1}},"/items/black_tea_leaf":{"0":{"a":17,"b":16}},"/items/blackberry":{"0":{"a":98,"b":96}},"/items/blackberry_cake":{"0":{"a":800,"b":780}},"/items/blackberry_donut":{"0":{"a":700,"b":680}},"/items/blazing_trident":{"0":{"a":250000000,"b":240000000},"1":{"a":-1,"b":205000000},"2":{"a":-1,"b":205000000},"3":{"a":-1,"b":195000000},"4":{"a":-1,"b":210000000},"5":{"a":250000000,"b":210000000},"6":{"a":-1,"b":210000000},"7":{"a":280000000,"b":265000000},"8":{"a":380000000,"b":310000000},"9":{"a":-1,"b":360000000},"10":{"a":620000000,"b":600000000},"11":{"a":1150000000,"b":860000000},"12":{"a":1750000000,"b":1550000000},"14":{"a":-1,"b":4000000000}},"/items/blazing_trident_refined":{"0":{"a":-1,"b":5000000},"10":{"a":1700000000,"b":1600000000},"12":{"a":-1,"b":110000000},"14":{"a":8600000000,"b":-1}},"/items/blessed_tea":{"0":{"a":1750,"b":1650}},"/items/blooming_trident":{"0":{"a":270000000,"b":265000000},"1":{"a":-1,"b":205000000},"2":{"a":-1,"b":205000000},"3":{"a":-1,"b":205000000},"4":{"a":-1,"b":210000000},"5":{"a":-1,"b":250000000},"6":{"a":-1,"b":255000000},"7":{"a":295000000,"b":285000000},"8":{"a":-1,"b":340000000},"9":{"a":-1,"b":350000000},"10":{"a":660000000,"b":620000000},"11":{"a":-1,"b":680000000},"12":{"a":1850000000,"b":1750000000},"13":{"a":3100000000,"b":-1},"14":{"a":6400000000,"b":-1}},"/items/blooming_trident_refined":{"10":{"a":-1,"b":1050000000},"14":{"a":7200000000,"b":-1}},"/items/blue_key_fragment":{"0":{"a":740000,"b":720000}},"/items/blueberry":{"0":{"a":72,"b":70}},"/items/blueberry_cake":{"0":{"a":720,"b":660}},"/items/blueberry_donut":{"0":{"a":620,"b":600}},"/items/branch_of_insight":{"0":{"a":21000000,"b":20500000}},"/items/brewers_bottoms":{"0":{"a":-1,"b":33000000},"5":{"a":220000000,"b":-1},"7":{"a":240000000,"b":220000000},"8":{"a":275000000,"b":250000000},"9":{"a":-1,"b":235000000},"10":{"a":410000000,"b":390000000},"12":{"a":-1,"b":600000000}},"/items/brewers_top":{"0":{"a":280000000,"b":-1},"5":{"a":185000000,"b":155000000},"6":{"a":190000000,"b":165000000},"7":{"a":230000000,"b":190000000},"8":{"a":235000000,"b":64000000},"9":{"a":-1,"b":235000000},"10":{"a":380000000,"b":370000000},"12":{"a":1150000000,"b":-1}},"/items/brewing_essence":{"0":{"a":200,"b":195}},"/items/brewing_tea":{"0":{"a":520,"b":470}},"/items/brown_key_fragment":{"0":{"a":960000,"b":940000}},"/items/burble_alembic":{"0":{"a":98000,"b":94000},"3":{"a":390000,"b":-1},"5":{"a":-1,"b":400000}},"/items/burble_boots":{"0":{"a":62000,"b":52000},"1":{"a":62000,"b":-1},"2":{"a":280000,"b":-1},"3":{"a":320000,"b":-1}},"/items/burble_brush":{"0":{"a":98000,"b":90000},"1":{"a":145000,"b":-1},"2":{"a":200000,"b":-1},"3":{"a":350000,"b":-1},"5":{"a":500000,"b":-1},"20":{"a":-1,"b":88000}},"/items/burble_buckler":{"0":{"a":76000,"b":60000},"1":{"a":140000,"b":-1},"7":{"a":500000000,"b":-1}},"/items/burble_bulwark":{"0":{"a":125000,"b":110000},"2":{"a":4400000,"b":-1},"5":{"a":300000,"b":-1}},"/items/burble_cheese":{"0":{"a":1250,"b":1200}},"/items/burble_chisel":{"0":{"a":96000,"b":80000},"1":{"a":185000,"b":5200},"2":{"a":-1,"b":5200},"3":{"a":370000,"b":5200}},"/items/burble_enhancer":{"0":{"a":98000,"b":86000},"1":{"a":110000,"b":-1},"2":{"a":120000,"b":-1},"3":{"a":145000,"b":-1},"4":{"a":175000,"b":-1},"5":{"a":160000,"b":-1},"6":{"a":1150000,"b":-1},"7":{"a":6200000,"b":-1}},"/items/burble_gauntlets":{"0":{"a":62000,"b":58000},"1":{"a":90000,"b":2900},"2":{"a":160000,"b":2900},"3":{"a":300000,"b":2900},"4":{"a":-1,"b":2900},"5":{"a":500000,"b":-1},"6":{"a":700000,"b":2900}},"/items/burble_hammer":{"0":{"a":110000,"b":92000},"1":{"a":125000,"b":-1},"2":{"a":300000,"b":-1},"3":{"a":390000,"b":-1}},"/items/burble_hatchet":{"0":{"a":98000,"b":86000},"1":{"a":145000,"b":-1},"2":{"a":170000,"b":-1},"3":{"a":340000,"b":-1},"8":{"a":2500000,"b":-1},"20":{"a":-1,"b":340000}},"/items/burble_helmet":{"0":{"a":74000,"b":70000},"1":{"a":115000,"b":-1}},"/items/burble_mace":{"0":{"a":120000,"b":110000},"3":{"a":340000,"b":-1},"5":{"a":500000,"b":-1},"6":{"a":720000,"b":-1}},"/items/burble_milk":{"0":{"a":255,"b":240}},"/items/burble_needle":{"0":{"a":98000,"b":92000},"2":{"a":2450000,"b":-1},"3":{"a":390000,"b":-1}},"/items/burble_plate_body":{"0":{"a":110000,"b":105000},"1":{"a":110000,"b":-1},"3":{"a":300000,"b":-1},"5":{"a":940000,"b":-1}},"/items/burble_plate_legs":{"0":{"a":96000,"b":94000},"1":{"a":185000,"b":-1},"3":{"a":320000,"b":-1},"5":{"a":540000,"b":-1},"10":{"a":7600000,"b":-1}},"/items/burble_pot":{"0":{"a":105000,"b":84000},"1":{"a":100000,"b":-1},"2":{"a":240000,"b":-1},"3":{"a":380000,"b":-1}},"/items/burble_shears":{"0":{"a":96000,"b":90000},"1":{"a":330000,"b":-1},"2":{"a":490000,"b":-1},"3":{"a":380000,"b":-1},"4":{"a":760000,"b":-1},"5":{"a":-1,"b":640000}},"/items/burble_spatula":{"0":{"a":120000,"b":98000},"2":{"a":230000,"b":-1},"3":{"a":380000,"b":-1}},"/items/burble_spear":{"0":{"a":115000,"b":110000},"3":{"a":200000,"b":-1},"5":{"a":295000,"b":-1},"6":{"a":560000,"b":-1}},"/items/burble_sword":{"0":{"a":120000,"b":115000},"1":{"a":120000,"b":6600},"2":{"a":120000,"b":6600},"3":{"a":180000,"b":6600},"5":{"a":400000,"b":-1},"6":{"a":560000,"b":-1}},"/items/burble_tea_leaf":{"0":{"a":26,"b":24}},"/items/burning_key_fragment":{"0":{"a":2050000,"b":2000000}},"/items/butter_of_proficiency":{"0":{"a":13000000,"b":12500000}},"/items/catalyst_of_coinification":{"0":{"a":4200,"b":4100}},"/items/catalyst_of_decomposition":{"0":{"a":4600,"b":4500}},"/items/catalyst_of_transmutation":{"0":{"a":8200,"b":8000}},"/items/catalytic_tea":{"0":{"a":1650,"b":1600}},"/items/cedar_bow":{"0":{"a":66000,"b":52000},"3":{"a":500000,"b":-1},"5":{"a":3300000,"b":-1}},"/items/cedar_crossbow":{"0":{"a":72000,"b":52000},"2":{"a":80000,"b":-1},"3":{"a":98000,"b":-1},"5":{"a":350000,"b":-1},"7":{"a":4600000,"b":-1}},"/items/cedar_fire_staff":{"0":{"a":54000,"b":48000},"1":{"a":82000,"b":-1},"2":{"a":130000,"b":-1},"4":{"a":490000,"b":-1},"5":{"a":300000,"b":-1}},"/items/cedar_log":{"0":{"a":200,"b":190}},"/items/cedar_lumber":{"0":{"a":1050,"b":1000}},"/items/cedar_nature_staff":{"0":{"a":58000,"b":56000},"1":{"a":98000,"b":-1},"2":{"a":98000,"b":-1},"4":{"a":490000,"b":-1},"7":{"a":600000,"b":-1}},"/items/cedar_shield":{"0":{"a":40000,"b":31000},"1":{"a":50000,"b":-1},"2":{"a":145000,"b":-1},"3":{"a":56000,"b":-1},"4":{"a":520000,"b":-1}},"/items/cedar_water_staff":{"0":{"a":58000,"b":50000},"1":{"a":140000,"b":-1},"2":{"a":160000,"b":-1},"5":{"a":350000,"b":-1},"7":{"a":500000,"b":-1}},"/items/celestial_alembic":{"0":{"a":-1,"b":22000000},"6":{"a":-1,"b":7600000},"7":{"a":440000000,"b":410000000},"8":{"a":520000000,"b":470000000},"10":{"a":820000000,"b":800000000},"20":{"a":-1,"b":5000000}},"/items/celestial_brush":{"0":{"a":350000000,"b":230000000},"5":{"a":-1,"b":220000000},"6":{"a":-1,"b":225000000},"7":{"a":410000000,"b":380000000},"8":{"a":470000000,"b":420000000},"10":{"a":740000000,"b":700000000},"12":{"a":-1,"b":1200000000},"14":{"a":-1,"b":2500000000},"20":{"a":-1,"b":150000000}},"/items/celestial_chisel":{"0":{"a":-1,"b":115000000},"5":{"a":-1,"b":360000000},"7":{"a":420000000,"b":370000000},"8":{"a":490000000,"b":470000000},"10":{"a":740000000,"b":720000000}},"/items/celestial_enhancer":{"0":{"a":450000000,"b":400000000},"10":{"a":1000000000,"b":900000000},"11":{"a":1500000000,"b":-1},"12":{"a":2500000000,"b":-1},"13":{"a":4700000000,"b":-1},"14":{"a":9200000000,"b":21500000},"15":{"a":-1,"b":5000000000}},"/items/celestial_hammer":{"0":{"a":-1,"b":175000000},"1":{"a":-1,"b":25500000},"2":{"a":-1,"b":17500000},"5":{"a":-1,"b":240000000},"6":{"a":-1,"b":300000000},"7":{"a":430000000,"b":370000000},"8":{"a":490000000,"b":380000000},"10":{"a":760000000,"b":410000000}},"/items/celestial_hatchet":{"0":{"a":-1,"b":220000000},"5":{"a":-1,"b":255000000},"7":{"a":400000000,"b":390000000},"8":{"a":-1,"b":400000000},"9":{"a":620000000,"b":140000000},"10":{"a":740000000,"b":700000000}},"/items/celestial_needle":{"0":{"a":410000000,"b":70000000},"1":{"a":-1,"b":27500000},"5":{"a":-1,"b":200000000},"6":{"a":-1,"b":340000000},"7":{"a":400000000,"b":370000000},"8":{"a":470000000,"b":400000000},"10":{"a":720000000,"b":680000000},"20":{"a":-1,"b":5200000}},"/items/celestial_pot":{"0":{"a":-1,"b":5800000},"6":{"a":360000000,"b":300000000},"7":{"a":400000000,"b":350000000},"8":{"a":460000000,"b":430000000},"10":{"a":720000000,"b":660000000},"12":{"a":-1,"b":440000000}},"/items/celestial_shears":{"0":{"a":-1,"b":270000000},"1":{"a":-1,"b":15000000},"2":{"a":-1,"b":200000000},"3":{"a":390000000,"b":-1},"5":{"a":-1,"b":350000000},"7":{"a":410000000,"b":370000000},"8":{"a":460000000,"b":400000000},"10":{"a":740000000,"b":680000000},"11":{"a":1200000000,"b":580000000},"12":{"a":-1,"b":1300000000},"20":{"a":-1,"b":5000000}},"/items/celestial_spatula":{"0":{"a":-1,"b":140000000},"4":{"a":-1,"b":8200000},"5":{"a":-1,"b":340000000},"6":{"a":400000000,"b":360000000},"7":{"a":420000000,"b":380000000},"8":{"a":480000000,"b":400000000},"10":{"a":740000000,"b":720000000},"14":{"a":-1,"b":6200000000}},"/items/centaur_boots":{"0":{"a":900000,"b":860000},"1":{"a":-1,"b":700000},"2":{"a":900000,"b":700000},"5":{"a":1200000,"b":1150000},"6":{"a":1600000,"b":1500000},"7":{"a":2600000,"b":2500000},"8":{"a":8800000,"b":4000000},"9":{"a":8000000,"b":-1},"10":{"a":13500000,"b":13000000},"11":{"a":24000000,"b":14000000},"12":{"a":45000000,"b":42000000},"13":{"a":88000000,"b":80000000},"14":{"a":180000000,"b":170000000},"15":{"a":340000000,"b":-1},"16":{"a":900000000,"b":880000}},"/items/centaur_hoof":{"0":{"a":180000,"b":175000}},"/items/channeling_coffee":{"0":{"a":3100,"b":3000}},"/items/chaotic_chain":{"0":{"a":9800000,"b":9600000}},"/items/chaotic_flail":{"0":{"a":230000000,"b":220000000},"1":{"a":-1,"b":160000000},"2":{"a":-1,"b":165000000},"3":{"a":-1,"b":165000000},"4":{"a":-1,"b":160000000},"5":{"a":255000000,"b":225000000},"6":{"a":-1,"b":170000000},"7":{"a":265000000,"b":255000000},"8":{"a":310000000,"b":275000000},"9":{"a":-1,"b":300000000},"10":{"a":580000000,"b":540000000},"12":{"a":1650000000,"b":1550000000}},"/items/chaotic_flail_refined":{"0":{"a":-1,"b":5400000},"10":{"a":-1,"b":1100000000},"12":{"a":-1,"b":700000000},"14":{"a":-1,"b":6400000000}},"/items/cheese":{"0":{"a":440,"b":430}},"/items/cheese_alembic":{"0":{"a":5000,"b":4300},"1":{"a":9200,"b":-1},"2":{"a":90000000,"b":-1},"3":{"a":14000,"b":-1},"6":{"a":420000,"b":-1},"8":{"a":600000,"b":-1}},"/items/cheese_boots":{"0":{"a":3700,"b":3600},"1":{"a":1750000,"b":-1},"2":{"a":1500000,"b":-1},"4":{"a":380000,"b":-1},"10":{"a":4000000,"b":-1},"12":{"a":4500000,"b":-1},"13":{"a":10000000,"b":-1}},"/items/cheese_brush":{"0":{"a":4000,"b":3800},"1":{"a":5800,"b":-1},"2":{"a":5000,"b":-1},"3":{"a":6600,"b":-1},"4":{"a":8200,"b":-1},"5":{"a":8800,"b":-1},"6":{"a":130000,"b":-1},"10":{"a":2450000,"b":-1}},"/items/cheese_buckler":{"0":{"a":4300,"b":3800},"1":{"a":46000,"b":-1},"2":{"a":78000,"b":-1},"5":{"a":1000000,"b":-1},"7":{"a":280000,"b":-1},"8":{"a":2500000,"b":-1},"9":{"a":3000000,"b":-1}},"/items/cheese_bulwark":{"0":{"a":6400,"b":4800},"1":{"a":90000,"b":-1},"2":{"a":35000,"b":-1},"4":{"a":86000,"b":-1},"5":{"a":88000,"b":-1},"12":{"a":38000000,"b":-1}},"/items/cheese_chisel":{"0":{"a":5000,"b":4800},"5":{"a":220000,"b":-1}},"/items/cheese_enhancer":{"0":{"a":5200,"b":4800},"1":{"a":30000,"b":-1},"5":{"a":60000,"b":-1},"7":{"a":600000,"b":-1},"10":{"a":1500000,"b":-1}},"/items/cheese_gauntlets":{"0":{"a":3700,"b":3600},"1":{"a":25000,"b":-1},"2":{"a":49000,"b":-1},"4":{"a":52000,"b":-1},"5":{"a":64000,"b":-1},"6":{"a":100000,"b":-1},"9":{"a":16000000,"b":-1},"12":{"a":4000000,"b":-1},"13":{"a":8200000,"b":4800000}},"/items/cheese_hammer":{"0":{"a":5200,"b":4600},"1":{"a":5000,"b":-1},"2":{"a":14000,"b":-1}},"/items/cheese_hatchet":{"0":{"a":4600,"b":4100},"1":{"a":50000000,"b":-1},"2":{"a":7000,"b":-1},"10":{"a":4500000,"b":-1}},"/items/cheese_helmet":{"0":{"a":4600,"b":4300},"1":{"a":100000,"b":-1},"3":{"a":115000,"b":-1}},"/items/cheese_mace":{"0":{"a":5000,"b":4200},"1":{"a":4800000,"b":-1},"2":{"a":100000,"b":-1},"5":{"a":100000,"b":-1}},"/items/cheese_needle":{"0":{"a":5000,"b":4500},"1":{"a":245000,"b":-1},"5":{"a":700000,"b":-1}},"/items/cheese_plate_body":{"0":{"a":6600,"b":4800},"1":{"a":11000,"b":-1},"5":{"a":1000000,"b":-1},"10":{"a":6000000,"b":-1}},"/items/cheese_plate_legs":{"0":{"a":6000,"b":4900}},"/items/cheese_pot":{"0":{"a":4800,"b":4600},"1":{"a":30000,"b":-1},"5":{"a":110000,"b":-1}},"/items/cheese_shears":{"0":{"a":4900,"b":4100},"1":{"a":5600,"b":-1},"3":{"a":12000,"b":-1},"5":{"a":98000,"b":-1}},"/items/cheese_spatula":{"0":{"a":7200,"b":4500},"2":{"a":50000,"b":-1}},"/items/cheese_spear":{"0":{"a":5200,"b":5000},"1":{"a":5000,"b":-1},"3":{"a":200000,"b":-1}},"/items/cheese_sword":{"0":{"a":5200,"b":4800},"1":{"a":5000,"b":-1},"3":{"a":43000,"b":-1},"4":{"a":90000,"b":-1},"5":{"a":90000,"b":-1},"7":{"a":1000000,"b":-1},"8":{"a":3700000,"b":-1},"10":{"a":35000000,"b":-1},"12":{"a":9800000,"b":-1},"15":{"a":45000000,"b":-1}},"/items/cheesemakers_bottoms":{"0":{"a":-1,"b":145000000},"5":{"a":230000000,"b":-1},"7":{"a":255000000,"b":210000000},"8":{"a":295000000,"b":-1},"10":{"a":470000000,"b":400000000}},"/items/cheesemakers_top":{"0":{"a":-1,"b":80000000},"5":{"a":200000000,"b":105000000},"6":{"a":210000000,"b":130000000},"7":{"a":210000000,"b":-1},"8":{"a":250000000,"b":8400000},"10":{"a":430000000,"b":-1}},"/items/cheesesmithing_essence":{"0":{"a":340,"b":330}},"/items/cheesesmithing_tea":{"0":{"a":740,"b":640}},"/items/chefs_bottoms":{"0":{"a":-1,"b":140000000},"5":{"a":240000000,"b":190000000},"6":{"a":-1,"b":120000000},"7":{"a":245000000,"b":210000000},"8":{"a":285000000,"b":260000000},"10":{"a":460000000,"b":390000000}},"/items/chefs_top":{"0":{"a":-1,"b":30000000},"5":{"a":195000000,"b":-1},"6":{"a":100000000000,"b":3500000},"7":{"a":210000000,"b":-1},"8":{"a":250000000,"b":205000000},"10":{"a":420000000,"b":390000000}},"/items/chimerical_chest_key":{"0":{"a":2800000,"b":2750000}},"/items/chimerical_entry_key":{"0":{"a":380000,"b":360000}},"/items/chimerical_essence":{"0":{"a":840,"b":820}},"/items/chimerical_refinement_shard":{"0":{"a":2000000,"b":1850000}},"/items/chrono_gloves":{"0":{"a":6800000,"b":6400000},"3":{"a":-1,"b":3600000},"4":{"a":-1,"b":3700000},"5":{"a":8800000,"b":7600000},"6":{"a":9800000,"b":9400000},"7":{"a":15000000,"b":12000000},"8":{"a":20500000,"b":20000000},"9":{"a":-1,"b":27000000},"10":{"a":56000000,"b":54000000},"11":{"a":-1,"b":105000000},"12":{"a":210000000,"b":205000000},"13":{"a":440000000,"b":-1},"14":{"a":880000000,"b":800000000},"15":{"a":1750000000,"b":-1},"16":{"a":3400000000,"b":-1}},"/items/chrono_sphere":{"0":{"a":820000,"b":800000}},"/items/cleave":{"0":{"a":34000,"b":32000}},"/items/cocoon":{"0":{"a":320,"b":300}},"/items/collectors_boots":{"0":{"a":3800000,"b":3500000},"2":{"a":-1,"b":2950000},"3":{"a":4400000,"b":3400000},"4":{"a":-1,"b":3800000},"5":{"a":5400000,"b":4700000},"6":{"a":7200000,"b":200000},"7":{"a":9600000,"b":-1},"8":{"a":16000000,"b":9000000},"9":{"a":28000000,"b":-1},"10":{"a":39000000,"b":36000000},"12":{"a":125000000,"b":105000000},"13":{"a":-1,"b":205000000},"15":{"a":-1,"b":310000000},"20":{"a":-1,"b":440000000}},"/items/colossus_core":{"0":{"a":920000,"b":900000}},"/items/colossus_plate_body":{"0":{"a":9200000,"b":8400000},"1":{"a":-1,"b":8000000},"2":{"a":9000000,"b":8000000},"3":{"a":-1,"b":8000000},"5":{"a":9600000,"b":8200000},"6":{"a":12500000,"b":-1},"7":{"a":19500000,"b":17500000},"8":{"a":29500000,"b":-1},"9":{"a":38000000,"b":-1},"10":{"a":60000000,"b":41000000},"12":{"a":310000000,"b":10000000}},"/items/colossus_plate_legs":{"0":{"a":7400000,"b":6400000},"5":{"a":7600000,"b":6000000},"6":{"a":12000000,"b":-1},"7":{"a":18000000,"b":14500000},"8":{"a":30000000,"b":12000000},"10":{"a":52000000,"b":32000000},"12":{"a":-1,"b":10000000}},"/items/cooking_essence":{"0":{"a":290,"b":285}},"/items/cooking_tea":{"0":{"a":740,"b":620}},"/items/corsair_crest":{"0":{"a":8400000,"b":8200000}},"/items/corsair_helmet":{"0":{"a":96000000,"b":94000000},"3":{"a":130000000,"b":4300000},"5":{"a":105000000,"b":96000000},"6":{"a":110000000,"b":88000000},"7":{"a":120000000,"b":115000000},"8":{"a":160000000,"b":145000000},"9":{"a":220000000,"b":210000000},"10":{"a":370000000,"b":360000000},"11":{"a":640000000,"b":500000000},"12":{"a":1200000000,"b":1100000000}},"/items/corsair_helmet_refined":{"10":{"a":720000000,"b":680000000},"12":{"a":-1,"b":1500000000},"14":{"a":-1,"b":3500000}},"/items/cotton":{"0":{"a":70,"b":64}},"/items/cotton_boots":{"0":{"a":3600,"b":3500},"1":{"a":54000,"b":-1},"2":{"a":300000,"b":-1},"10":{"a":1400000,"b":-1},"11":{"a":4100000,"b":-1},"12":{"a":7600000,"b":-1},"20":{"a":-1,"b":64}},"/items/cotton_fabric":{"0":{"a":420,"b":410}},"/items/cotton_gloves":{"0":{"a":3900,"b":2200},"12":{"a":-1,"b":2700000},"20":{"a":-1,"b":3800}},"/items/cotton_hat":{"0":{"a":3800,"b":3300},"3":{"a":480000,"b":-1},"20":{"a":-1,"b":80}},"/items/cotton_robe_bottoms":{"0":{"a":5000,"b":4700},"2":{"a":82000,"b":-1},"3":{"a":88000,"b":-1},"5":{"a":580000,"b":-1},"20":{"a":-1,"b":115}},"/items/cotton_robe_top":{"0":{"a":6200,"b":5400},"5":{"a":350000,"b":-1},"10":{"a":10000000,"b":-1},"20":{"a":-1,"b":130}},"/items/crab_pincer":{"0":{"a":9200,"b":8800}},"/items/crafters_bottoms":{"0":{"a":350000000,"b":26500000},"5":{"a":240000000,"b":205000000},"7":{"a":255000000,"b":235000000},"8":{"a":300000000,"b":265000000},"10":{"a":460000000,"b":410000000}},"/items/crafters_top":{"5":{"a":195000000,"b":170000000},"6":{"a":245000000,"b":8400000},"7":{"a":215000000,"b":200000000},"8":{"a":255000000,"b":200000000},"10":{"a":420000000,"b":360000000}},"/items/crafting_essence":{"0":{"a":330,"b":320}},"/items/crafting_tea":{"0":{"a":780,"b":640}},"/items/crimson_alembic":{"0":{"a":180000,"b":170000},"1":{"a":285000,"b":-1},"2":{"a":390000,"b":-1},"3":{"a":320000,"b":-1},"5":{"a":820000,"b":210000}},"/items/crimson_boots":{"0":{"a":115000,"b":98000},"1":{"a":140000,"b":-1},"2":{"a":150000,"b":-1},"3":{"a":170000,"b":-1},"5":{"a":350000,"b":-1},"6":{"a":620000,"b":-1},"8":{"a":3000000,"b":-1}},"/items/crimson_brush":{"0":{"a":140000,"b":125000},"2":{"a":260000,"b":-1},"3":{"a":450000,"b":-1},"4":{"a":1200000,"b":-1},"5":{"a":1650000,"b":700000},"8":{"a":5600000,"b":-1}},"/items/crimson_buckler":{"0":{"a":145000,"b":140000},"1":{"a":170000,"b":-1},"2":{"a":170000,"b":-1},"3":{"a":190000,"b":-1},"5":{"a":1550000,"b":-1}},"/items/crimson_bulwark":{"0":{"a":195000,"b":170000},"1":{"a":220000,"b":-1},"3":{"a":330000,"b":-1},"4":{"a":700000,"b":-1}},"/items/crimson_cheese":{"0":{"a":1250,"b":1200}},"/items/crimson_chisel":{"0":{"a":140000,"b":135000},"2":{"a":330000,"b":-1},"3":{"a":430000,"b":-1},"4":{"a":820000,"b":-1},"5":{"a":1900000,"b":270000},"6":{"a":-1,"b":205000}},"/items/crimson_enhancer":{"0":{"a":175000,"b":160000},"1":{"a":180000,"b":-1},"2":{"a":220000,"b":-1},"3":{"a":275000,"b":-1},"4":{"a":620000,"b":-1},"5":{"a":880000,"b":295000},"6":{"a":2800000,"b":680000},"7":{"a":5800000,"b":-1},"10":{"a":6800000,"b":-1}},"/items/crimson_gauntlets":{"0":{"a":100000,"b":96000},"2":{"a":330000,"b":-1},"3":{"a":340000,"b":-1},"4":{"a":500000,"b":-1},"5":{"a":500000,"b":-1}},"/items/crimson_hammer":{"0":{"a":210000,"b":145000},"1":{"a":300000,"b":-1},"2":{"a":350000,"b":-1},"3":{"a":430000,"b":-1},"4":{"a":10000000,"b":-1},"5":{"a":1550000,"b":300000},"6":{"a":-1,"b":420000}},"/items/crimson_hatchet":{"0":{"a":160000,"b":135000},"1":{"a":185000,"b":-1},"3":{"a":4000000,"b":-1},"5":{"a":9000000,"b":700000},"6":{"a":11000000,"b":-1},"10":{"a":52000000,"b":-1}},"/items/crimson_helmet":{"0":{"a":130000,"b":120000},"2":{"a":185000,"b":-1},"3":{"a":330000,"b":-1},"5":{"a":1900000,"b":-1},"8":{"a":60000000,"b":-1}},"/items/crimson_mace":{"0":{"a":200000,"b":195000},"3":{"a":350000,"b":-1}},"/items/crimson_milk":{"0":{"a":350,"b":340}},"/items/crimson_needle":{"0":{"a":175000,"b":140000},"1":{"a":270000,"b":-1},"2":{"a":420000,"b":-1},"3":{"a":600000,"b":-1},"4":{"a":820000,"b":-1},"5":{"a":1050000,"b":-1},"10":{"a":-1,"b":1300000}},"/items/crimson_plate_body":{"0":{"a":190000,"b":185000},"1":{"a":290000,"b":-1},"4":{"a":350000,"b":-1},"5":{"a":400000,"b":100000}},"/items/crimson_plate_legs":{"0":{"a":175000,"b":170000}},"/items/crimson_pot":{"0":{"a":150000,"b":145000},"1":{"a":180000,"b":-1},"2":{"a":230000,"b":-1},"3":{"a":420000,"b":-1},"5":{"a":-1,"b":260000}},"/items/crimson_shears":{"0":{"a":160000,"b":150000},"1":{"a":320000,"b":-1},"2":{"a":-1,"b":11000},"3":{"a":700000,"b":11000},"5":{"a":2600000,"b":235000},"6":{"a":-1,"b":540000}},"/items/crimson_spatula":{"0":{"a":170000,"b":135000},"1":{"a":4500000,"b":-1},"5":{"a":1400000,"b":285000}},"/items/crimson_spear":{"0":{"a":200000,"b":195000},"1":{"a":245000,"b":-1},"2":{"a":400000,"b":-1},"3":{"a":880000,"b":760000},"6":{"a":1000000,"b":-1}},"/items/crimson_sword":{"0":{"a":215000,"b":200000},"1":{"a":220000,"b":-1},"2":{"a":230000,"b":14000},"3":{"a":350000,"b":-1},"4":{"a":860000,"b":-1},"5":{"a":1000000,"b":-1},"8":{"a":6600000,"b":-1}},"/items/crippling_slash":{"0":{"a":48000,"b":47000}},"/items/critical_aura":{"0":{"a":2000000,"b":1950000}},"/items/critical_coffee":{"0":{"a":3700,"b":3600}},"/items/crushed_amber":{"0":{"a":1350,"b":1300}},"/items/crushed_amethyst":{"0":{"a":2150,"b":2100}},"/items/crushed_garnet":{"0":{"a":2150,"b":2100}},"/items/crushed_jade":{"0":{"a":2150,"b":2100}},"/items/crushed_moonstone":{"0":{"a":3100,"b":3000}},"/items/crushed_pearl":{"0":{"a":860,"b":840}},"/items/crushed_philosophers_stone":{"0":{"a":2100000,"b":2050000}},"/items/crushed_sunstone":{"0":{"a":7600,"b":7400}},"/items/cupcake":{"0":{"a":200,"b":155}},"/items/cursed_ball":{"0":{"a":7600000,"b":7400000}},"/items/cursed_bow":{"0":{"a":185000000,"b":175000000},"1":{"a":-1,"b":160000000},"2":{"a":-1,"b":165000000},"3":{"a":-1,"b":165000000},"4":{"a":-1,"b":160000000},"5":{"a":-1,"b":170000000},"6":{"a":205000000,"b":170000000},"7":{"a":230000000,"b":195000000},"8":{"a":340000000,"b":205000000},"9":{"a":-1,"b":255000000},"10":{"a":540000000,"b":420000000},"12":{"a":1550000000,"b":1100000000}},"/items/cursed_bow_refined":{"0":{"a":-1,"b":40000000},"10":{"a":1250000000,"b":6000000}},"/items/dairyhands_bottoms":{"0":{"a":-1,"b":100000000},"1":{"a":-1,"b":60000000},"3":{"a":-1,"b":4100000},"5":{"a":230000000,"b":200000000},"7":{"a":245000000,"b":205000000},"8":{"a":285000000,"b":245000000},"10":{"a":450000000,"b":400000000},"12":{"a":-1,"b":700000000}},"/items/dairyhands_top":{"0":{"a":-1,"b":130000000},"5":{"a":190000000,"b":155000000},"6":{"a":195000000,"b":125000000},"7":{"a":205000000,"b":190000000},"8":{"a":240000000,"b":200000000},"10":{"a":410000000,"b":380000000}},"/items/damaged_anchor":{"0":{"a":8000000,"b":7800000}},"/items/dark_key_fragment":{"0":{"a":1750000,"b":1700000}},"/items/defense_coffee":{"0":{"a":880,"b":840}},"/items/demonic_core":{"0":{"a":920000,"b":900000}},"/items/demonic_plate_body":{"0":{"a":8800000,"b":7800000},"3":{"a":9600000,"b":4000000},"4":{"a":-1,"b":4200000},"5":{"a":12000000,"b":8600000},"6":{"a":14500000,"b":9400000},"7":{"a":20000000,"b":16500000},"8":{"a":-1,"b":20000000},"10":{"a":-1,"b":72000000}},"/items/demonic_plate_legs":{"0":{"a":6800000,"b":6000000},"4":{"a":-1,"b":4000000},"5":{"a":5800000,"b":4900000},"6":{"a":10000000,"b":5200000},"7":{"a":16000000,"b":14000000},"8":{"a":25500000,"b":15500000},"10":{"a":80000000,"b":64000000},"13":{"a":250000000,"b":-1}},"/items/dodocamel_gauntlets":{"0":{"a":50000000,"b":46000000},"4":{"a":-1,"b":8200000},"5":{"a":52000000,"b":48000000},"6":{"a":60000000,"b":-1},"7":{"a":-1,"b":60000000},"8":{"a":90000000,"b":84000000},"9":{"a":-1,"b":100000000},"10":{"a":240000000,"b":235000000},"12":{"a":920000000,"b":880000000}},"/items/dodocamel_gauntlets_refined":{"10":{"a":430000000,"b":410000000},"12":{"a":1150000000,"b":1100000000},"14":{"a":-1,"b":3000000}},"/items/dodocamel_plume":{"0":{"a":7000000,"b":6800000}},"/items/donut":{"0":{"a":165,"b":145}},"/items/dragon_fruit":{"0":{"a":390,"b":380}},"/items/dragon_fruit_gummy":{"0":{"a":1050,"b":1000}},"/items/dragon_fruit_yogurt":{"0":{"a":1400,"b":1350}},"/items/earrings_of_armor":{"0":{"a":6600000,"b":6400000},"1":{"a":9000000,"b":-1},"2":{"a":10500000,"b":-1},"3":{"a":11000000,"b":-1},"4":{"a":29000000,"b":-1},"6":{"a":120000000,"b":-1}},"/items/earrings_of_critical_strike":{"0":{"a":10000000,"b":8200000},"1":{"a":-1,"b":7800000},"2":{"a":-1,"b":10000000},"3":{"a":20500000,"b":18000000},"4":{"a":40000000,"b":31000000},"5":{"a":74000000,"b":72000000},"6":{"a":-1,"b":76000000}},"/items/earrings_of_essence_find":{"0":{"a":6600000,"b":6400000},"7":{"a":175000000,"b":-1}},"/items/earrings_of_gathering":{"0":{"a":7000000,"b":6600000},"2":{"a":14500000,"b":-1},"3":{"a":20000000,"b":-1},"5":{"a":-1,"b":58000000},"10":{"a":-1,"b":400000000}},"/items/earrings_of_rare_find":{"0":{"a":7600000,"b":7000000},"1":{"a":9600000,"b":-1},"2":{"a":-1,"b":9000000},"3":{"a":20500000,"b":18000000},"4":{"a":34000000,"b":32000000},"5":{"a":66000000,"b":64000000},"6":{"a":140000000,"b":-1},"10":{"a":-1,"b":90000000}},"/items/earrings_of_regeneration":{"0":{"a":6600000,"b":6000000},"1":{"a":7200000,"b":6000000},"2":{"a":10000000,"b":7600000},"3":{"a":16000000,"b":14000000},"4":{"a":30000000,"b":26500000},"5":{"a":60000000,"b":54000000},"6":{"a":110000000,"b":70000000},"7":{"a":175000000,"b":165000000},"8":{"a":390000000,"b":-1}},"/items/earrings_of_resistance":{"0":{"a":6800000,"b":6600000},"2":{"a":9800000,"b":-1},"3":{"a":9800000,"b":-1},"4":{"a":21500000,"b":-1},"5":{"a":47000000,"b":-1}},"/items/efficiency_tea":{"0":{"a":1500,"b":1450}},"/items/egg":{"0":{"a":58,"b":56}},"/items/elemental_affinity":{"0":{"a":180000,"b":175000}},"/items/elusiveness":{"0":{"a":68000,"b":66000}},"/items/emp_tea_leaf":{"0":{"a":105,"b":100}},"/items/enchanted_chest_key":{"0":{"a":5200000,"b":5000000}},"/items/enchanted_entry_key":{"0":{"a":640000,"b":620000}},"/items/enchanted_essence":{"0":{"a":1650,"b":1600}},"/items/enchanted_gloves":{"0":{"a":8600000,"b":8000000},"2":{"a":-1,"b":3600000},"5":{"a":9800000,"b":8400000},"6":{"a":12500000,"b":8000000},"7":{"a":18500000,"b":12000000},"8":{"a":27000000,"b":19500000},"9":{"a":-1,"b":10500000},"10":{"a":72000000,"b":64000000},"12":{"a":245000000,"b":210000000}},"/items/enchanted_refinement_shard":{"0":{"a":3600000,"b":3500000}},"/items/enhancers_bottoms":{"0":{"a":-1,"b":25000000},"5":{"a":350000000,"b":25000000},"7":{"a":340000000,"b":265000000},"8":{"a":400000000,"b":280000000},"10":{"a":580000000,"b":560000000}},"/items/enhancers_top":{"5":{"a":340000000,"b":200000000},"6":{"a":265000000,"b":-1},"7":{"a":295000000,"b":205000000},"8":{"a":330000000,"b":250000000},"10":{"a":520000000,"b":500000000},"12":{"a":-1,"b":1400000000}},"/items/enhancing_essence":{"0":{"a":880,"b":860}},"/items/enhancing_tea":{"0":{"a":1150,"b":1100}},"/items/entangle":{"0":{"a":23500,"b":23000}},"/items/excelsa_coffee_bean":{"0":{"a":820,"b":800}},"/items/expert_alchemy_charm":{"3":{"a":280000000,"b":-1},"5":{"a":340000000,"b":250000000}},"/items/expert_attack_charm":{"0":{"a":47000000,"b":43000000},"2":{"a":-1,"b":40000000},"3":{"a":80000000,"b":72000000},"4":{"a":135000000,"b":-1},"5":{"a":185000000,"b":170000000},"6":{"a":310000000,"b":-1}},"/items/expert_brewing_charm":{"0":{"a":105000000,"b":-1},"4":{"a":240000000,"b":-1},"5":{"a":240000000,"b":190000000}},"/items/expert_cheesesmithing_charm":{"0":{"a":245000000,"b":3000000},"5":{"a":295000000,"b":-1}},"/items/expert_cooking_charm":{"3":{"a":160000000,"b":-1},"5":{"a":285000000,"b":-1}},"/items/expert_crafting_charm":{"0":{"a":165000000,"b":42000000},"1":{"a":190000000,"b":-1},"3":{"a":240000000,"b":-1},"5":{"a":310000000,"b":-1}},"/items/expert_defense_charm":{"0":{"a":48000000,"b":31000000},"1":{"a":78000000,"b":-1},"2":{"a":-1,"b":54000000},"3":{"a":76000000,"b":68000000},"4":{"a":140000000,"b":100000000},"5":{"a":195000000,"b":175000000}},"/items/expert_enhancing_charm":{"0":{"a":390000000,"b":-1},"5":{"a":520000000,"b":-1}},"/items/expert_foraging_charm":{"0":{"a":165000000,"b":3300000},"3":{"a":220000000,"b":-1},"5":{"a":275000000,"b":265000000},"7":{"a":-1,"b":5600000}},"/items/expert_intelligence_charm":{"0":{"a":50000000,"b":31000000},"2":{"a":-1,"b":44000000},"3":{"a":-1,"b":68000000},"4":{"a":-1,"b":100000000},"5":{"a":-1,"b":170000000}},"/items/expert_magic_charm":{"0":{"a":76000000,"b":60000000},"1":{"a":84000000,"b":-1},"2":{"a":88000000,"b":-1},"3":{"a":98000000,"b":94000000},"4":{"a":-1,"b":140000000},"5":{"a":210000000,"b":200000000},"6":{"a":340000000,"b":285000000}},"/items/expert_melee_charm":{"0":{"a":48000000,"b":43000000},"3":{"a":78000000,"b":70000000},"5":{"a":185000000,"b":170000000}},"/items/expert_milking_charm":{"0":{"a":160000000,"b":-1},"1":{"a":160000000,"b":-1},"3":{"a":195000000,"b":-1},"5":{"a":275000000,"b":-1},"10":{"a":-1,"b":820000000}},"/items/expert_ranged_charm":{"0":{"a":46000000,"b":40000000},"1":{"a":66000000,"b":-1},"3":{"a":72000000,"b":68000000},"4":{"a":130000000,"b":100000000},"5":{"a":180000000,"b":170000000},"7":{"a":400000000,"b":-1}},"/items/expert_stamina_charm":{"0":{"a":-1,"b":66000000},"1":{"a":80000000,"b":-1},"2":{"a":96000000,"b":74000000},"3":{"a":120000000,"b":-1},"5":{"a":255000000,"b":205000000}},"/items/expert_tailoring_charm":{"0":{"a":-1,"b":52000000},"5":{"a":250000000,"b":-1}},"/items/expert_woodcutting_charm":{"0":{"a":125000000,"b":-1},"3":{"a":230000000,"b":10000000},"5":{"a":275000000,"b":-1}},"/items/eye_of_the_watcher":{"0":{"a":780000,"b":760000}},"/items/eye_watch":{"0":{"a":7400000,"b":7000000},"1":{"a":-1,"b":3100000},"2":{"a":9600000,"b":3100000},"3":{"a":9000000,"b":6000000},"4":{"a":9200000,"b":5800000},"5":{"a":9600000,"b":8800000},"6":{"a":12500000,"b":6000000},"7":{"a":16000000,"b":12500000},"8":{"a":27000000,"b":20000000},"9":{"a":46000000,"b":36000000},"10":{"a":70000000,"b":68000000},"12":{"a":-1,"b":3800000},"13":{"a":-1,"b":100000000}},"/items/eyessence":{"0":{"a":37,"b":36}},"/items/fierce_aura":{"0":{"a":2200000,"b":2150000}},"/items/fieriosa_coffee_bean":{"0":{"a":940,"b":920}},"/items/fighter_necklace":{"0":{"a":14000000,"b":11500000},"1":{"a":-1,"b":8000000},"2":{"a":-1,"b":14000000},"3":{"a":26500000,"b":20500000},"5":{"a":-1,"b":26000000}},"/items/fireball":{"0":{"a":6600,"b":6400}},"/items/firestorm":{"0":{"a":180000,"b":175000}},"/items/flame_arrow":{"0":{"a":33000,"b":32000}},"/items/flame_blast":{"0":{"a":33000,"b":32000}},"/items/flaming_cloth":{"0":{"a":62000,"b":58000}},"/items/flaming_robe_bottoms":{"0":{"a":210000,"b":200000},"2":{"a":260000,"b":-1},"3":{"a":200000,"b":-1},"5":{"a":270000,"b":-1},"6":{"a":800000,"b":-1},"7":{"a":1050000,"b":520000},"8":{"a":1900000,"b":-1},"9":{"a":2500000,"b":600000},"10":{"a":3000000,"b":2300000},"12":{"a":24000000,"b":-1}},"/items/flaming_robe_top":{"0":{"a":260000,"b":255000},"1":{"a":275000,"b":-1},"2":{"a":300000,"b":210000},"3":{"a":275000,"b":-1},"4":{"a":350000,"b":-1},"5":{"a":420000,"b":240000},"6":{"a":700000,"b":-1},"7":{"a":780000,"b":560000},"8":{"a":1750000,"b":580000},"9":{"a":3500000,"b":600000},"10":{"a":4600000,"b":3100000}},"/items/flax":{"0":{"a":84,"b":78}},"/items/fluffy_red_hat":{"0":{"a":5400000,"b":5200000},"5":{"a":5600000,"b":5200000},"6":{"a":6600000,"b":660000},"7":{"a":10000000,"b":8400000},"8":{"a":15500000,"b":11000000},"9":{"a":28000000,"b":15500000},"10":{"a":42000000,"b":40000000}},"/items/foragers_bottoms":{"0":{"a":-1,"b":200000000},"5":{"a":230000000,"b":210000000},"6":{"a":235000000,"b":-1},"7":{"a":250000000,"b":245000000},"8":{"a":290000000,"b":255000000},"10":{"a":450000000,"b":390000000},"11":{"a":-1,"b":260000000}},"/items/foragers_top":{"0":{"a":185000000,"b":100000000},"1":{"a":-1,"b":30000000},"5":{"a":190000000,"b":155000000},"6":{"a":210000000,"b":-1},"7":{"a":210000000,"b":190000000},"8":{"a":245000000,"b":220000000},"10":{"a":410000000,"b":380000000}},"/items/foraging_essence":{"0":{"a":290,"b":285}},"/items/foraging_tea":{"0":{"a":640,"b":620}},"/items/fracturing_impact":{"0":{"a":54000,"b":52000}},"/items/frenzy":{"0":{"a":360000,"b":350000}},"/items/frost_sphere":{"0":{"a":560000,"b":540000}},"/items/frost_staff":{"0":{"a":11000000,"b":10500000},"5":{"a":11000000,"b":10500000},"6":{"a":14000000,"b":-1},"7":{"a":14500000,"b":9400000},"8":{"a":16000000,"b":-1},"9":{"a":23500000,"b":14000000},"10":{"a":44000000,"b":30000000}},"/items/frost_surge":{"0":{"a":320000,"b":310000}},"/items/furious_spear":{"0":{"a":235000000,"b":230000000},"1":{"a":-1,"b":190000000},"2":{"a":-1,"b":185000000},"3":{"a":-1,"b":175000000},"4":{"a":-1,"b":180000000},"5":{"a":255000000,"b":225000000},"6":{"a":-1,"b":200000000},"7":{"a":295000000,"b":270000000},"8":{"a":-1,"b":310000000},"10":{"a":620000000,"b":580000000},"12":{"a":-1,"b":1550000000},"14":{"a":-1,"b":6600000}},"/items/furious_spear_refined":{"10":{"a":-1,"b":5600000},"15":{"a":-1,"b":5000000}},"/items/garnet":{"0":{"a":35000,"b":34000}},"/items/gathering_tea":{"0":{"a":680,"b":600}},"/items/gator_vest":{"0":{"a":18000,"b":17500},"1":{"a":27500,"b":16000},"2":{"a":26000,"b":16000},"3":{"a":32000,"b":16000},"4":{"a":47000,"b":16000},"5":{"a":34000,"b":32000},"6":{"a":76000,"b":56000},"7":{"a":135000,"b":105000},"8":{"a":310000,"b":250000},"9":{"a":900000,"b":500000},"10":{"a":1000000,"b":980000}},"/items/giant_pouch":{"0":{"a":6600000,"b":6400000},"1":{"a":7200000,"b":6400000},"2":{"a":7200000,"b":6400000},"3":{"a":7600000,"b":6400000},"4":{"a":9000000,"b":8200000},"5":{"a":11000000,"b":10000000},"6":{"a":20500000,"b":13500000},"7":{"a":-1,"b":14500000},"10":{"a":-1,"b":1100000}},"/items/ginkgo_bow":{"0":{"a":310000,"b":300000},"3":{"a":560000,"b":-1},"5":{"a":680000,"b":-1},"6":{"a":1550000,"b":-1}},"/items/ginkgo_crossbow":{"0":{"a":220000,"b":195000},"1":{"a":390000,"b":-1},"5":{"a":1400000,"b":-1},"6":{"a":430000000,"b":-1}},"/items/ginkgo_fire_staff":{"0":{"a":250000,"b":220000},"2":{"a":275000,"b":-1},"3":{"a":310000,"b":-1},"5":{"a":480000,"b":-1},"6":{"a":880000,"b":-1},"7":{"a":4100000,"b":-1}},"/items/ginkgo_log":{"0":{"a":230,"b":210}},"/items/ginkgo_lumber":{"0":{"a":1600,"b":1550}},"/items/ginkgo_nature_staff":{"0":{"a":300000,"b":225000},"3":{"a":440000,"b":-1}},"/items/ginkgo_shield":{"0":{"a":140000,"b":135000},"3":{"a":110000,"b":-1},"4":{"a":195000,"b":-1},"5":{"a":350000,"b":-1},"6":{"a":660000,"b":-1}},"/items/ginkgo_water_staff":{"0":{"a":340000,"b":220000},"4":{"a":4500000,"b":-1},"5":{"a":5000000,"b":-1}},"/items/gluttonous_energy":{"0":{"a":16500000,"b":14500000}},"/items/gluttonous_pouch":{"0":{"a":215000000,"b":20500000},"5":{"a":265000000,"b":245000000}},"/items/gobo_boomstick":{"0":{"a":80000,"b":78000},"1":{"a":88000,"b":-1},"2":{"a":98000,"b":-1},"5":{"a":110000,"b":28000},"6":{"a":225000,"b":-1},"7":{"a":520000,"b":-1},"8":{"a":1150000,"b":-1},"10":{"a":4500000,"b":-1}},"/items/gobo_boots":{"0":{"a":38000,"b":24000},"1":{"a":295000,"b":-1},"5":{"a":1100000,"b":-1}},"/items/gobo_bracers":{"0":{"a":43000,"b":37000},"2":{"a":460000,"b":-1},"3":{"a":470000,"b":-1},"5":{"a":330000,"b":-1}},"/items/gobo_chaps":{"0":{"a":64000,"b":60000},"1":{"a":100000,"b":-1},"2":{"a":110000,"b":-1},"3":{"a":225000,"b":-1},"5":{"a":1000000,"b":-1},"6":{"a":1200000,"b":-1}},"/items/gobo_defender":{"0":{"a":420000,"b":410000},"1":{"a":-1,"b":330000},"2":{"a":430000,"b":320000},"3":{"a":430000,"b":310000},"4":{"a":-1,"b":400000},"5":{"a":460000,"b":410000},"6":{"a":540000,"b":410000},"7":{"a":680000,"b":500000},"8":{"a":1100000,"b":900000},"10":{"a":3900000,"b":2550000},"13":{"a":-1,"b":6600000}},"/items/gobo_essence":{"0":{"a":90,"b":88}},"/items/gobo_hide":{"0":{"a":19,"b":17}},"/items/gobo_hood":{"0":{"a":45000,"b":38000},"1":{"a":100000,"b":-1},"2":{"a":290000,"b":-1},"3":{"a":250000,"b":-1},"4":{"a":300000,"b":-1}},"/items/gobo_leather":{"0":{"a":840,"b":800}},"/items/gobo_rag":{"0":{"a":360000,"b":350000}},"/items/gobo_shooter":{"0":{"a":80000,"b":78000},"1":{"a":82000,"b":-1},"2":{"a":96000,"b":-1},"3":{"a":96000,"b":-1},"5":{"a":92000,"b":28000},"6":{"a":145000,"b":-1},"7":{"a":340000,"b":-1},"8":{"a":660000,"b":-1},"10":{"a":3500000,"b":-1}},"/items/gobo_slasher":{"0":{"a":80000,"b":78000},"1":{"a":80000,"b":-1},"2":{"a":92000,"b":-1},"3":{"a":94000,"b":-1},"4":{"a":100000,"b":-1},"5":{"a":120000,"b":100000},"6":{"a":400000,"b":200000},"7":{"a":620000,"b":-1},"8":{"a":2000000,"b":1100000},"10":{"a":4500000,"b":4000000},"11":{"a":10000000,"b":5200000}},"/items/gobo_smasher":{"0":{"a":80000,"b":78000},"1":{"a":270000,"b":-1},"2":{"a":4100000,"b":-1},"3":{"a":100000,"b":-1},"5":{"a":125000,"b":28000},"6":{"a":900000,"b":-1},"7":{"a":1000000,"b":-1},"8":{"a":6600000,"b":-1},"10":{"a":6800000,"b":-1},"14":{"a":160000000,"b":-1}},"/items/gobo_stabber":{"0":{"a":80000,"b":78000},"1":{"a":84000,"b":-1},"2":{"a":100000,"b":-1},"3":{"a":98000,"b":-1},"4":{"a":490000,"b":-1},"5":{"a":100000,"b":-1},"6":{"a":220000,"b":-1},"7":{"a":500000,"b":-1},"8":{"a":1950000,"b":-1},"10":{"a":4900000,"b":-1},"12":{"a":20000000,"b":-1}},"/items/gobo_tunic":{"0":{"a":70000,"b":64000},"1":{"a":105000,"b":-1},"2":{"a":620000,"b":-1},"3":{"a":640000,"b":-1},"4":{"a":1250000,"b":-1},"5":{"a":600000,"b":-1}},"/items/goggles":{"0":{"a":520000,"b":500000}},"/items/golem_essence":{"0":{"a":260,"b":255}},"/items/gourmet_tea":{"0":{"a":720,"b":680}},"/items/grandmaster_alchemy_charm":{},"/items/grandmaster_attack_charm":{"5":{"a":-1,"b":700000000},"8":{"a":-1,"b":2500000000}},"/items/grandmaster_brewing_charm":{},"/items/grandmaster_cheesesmithing_charm":{},"/items/grandmaster_cooking_charm":{"0":{"a":-1,"b":62000000}},"/items/grandmaster_crafting_charm":{},"/items/grandmaster_defense_charm":{"5":{"a":960000000,"b":-1}},"/items/grandmaster_enhancing_charm":{},"/items/grandmaster_foraging_charm":{"0":{"a":-1,"b":14500000},"5":{"a":-1,"b":16000000},"7":{"a":-1,"b":10000000},"8":{"a":-1,"b":1900000000},"10":{"a":-1,"b":3000000000},"20":{"a":-1,"b":14500000}},"/items/grandmaster_intelligence_charm":{},"/items/grandmaster_magic_charm":{"0":{"a":1100000000,"b":-1},"7":{"a":2400000000,"b":-1},"10":{"a":-1,"b":6000000000}},"/items/grandmaster_melee_charm":{"0":{"a":-1,"b":160000000},"5":{"a":-1,"b":1000000000}},"/items/grandmaster_milking_charm":{},"/items/grandmaster_ranged_charm":{"0":{"a":-1,"b":240000000},"5":{"a":-1,"b":225000000},"20":{"a":-1,"b":40000000}},"/items/grandmaster_stamina_charm":{},"/items/grandmaster_tailoring_charm":{"0":{"a":-1,"b":11000000},"5":{"a":-1,"b":1000000000}},"/items/grandmaster_woodcutting_charm":{"0":{"a":-1,"b":10000000},"5":{"a":-1,"b":100000000}},"/items/granite_bludgeon":{"0":{"a":16500000,"b":9800000},"5":{"a":13000000,"b":-1},"6":{"a":15000000,"b":-1},"7":{"a":20000000,"b":12000000},"8":{"a":28000000,"b":18000000},"10":{"a":62000000,"b":49000000},"12":{"a":220000000,"b":21500000},"14":{"a":580000000,"b":560000}},"/items/green_key_fragment":{"0":{"a":580000,"b":560000}},"/items/green_tea_leaf":{"0":{"a":14,"b":13}},"/items/griffin_bulwark":{"0":{"a":185000000,"b":170000000},"5":{"a":-1,"b":180000000},"6":{"a":-1,"b":190000000},"7":{"a":250000000,"b":215000000},"8":{"a":-1,"b":245000000},"10":{"a":480000000,"b":470000000},"11":{"a":820000000,"b":6800000},"12":{"a":1300000000,"b":-1},"14":{"a":-1,"b":5000000000}},"/items/griffin_bulwark_refined":{"10":{"a":-1,"b":115000000},"12":{"a":1950000000,"b":5000000}},"/items/griffin_chaps":{"0":{"a":7600000,"b":7000000},"5":{"a":9800000,"b":8200000},"6":{"a":13000000,"b":-1},"7":{"a":13500000,"b":-1},"8":{"a":15000000,"b":-1},"10":{"a":38000000,"b":20000000},"12":{"a":120000000,"b":-1}},"/items/griffin_leather":{"0":{"a":1100000,"b":1050000}},"/items/griffin_talon":{"0":{"a":6600000,"b":6400000}},"/items/griffin_tunic":{"0":{"a":10500000,"b":10000000},"1":{"a":-1,"b":8400000},"2":{"a":-1,"b":8400000},"3":{"a":-1,"b":8400000},"5":{"a":12000000,"b":8200000},"6":{"a":14000000,"b":-1},"7":{"a":16000000,"b":-1},"8":{"a":24500000,"b":-1},"10":{"a":33000000,"b":-1},"12":{"a":120000000,"b":-1}},"/items/grizzly_bear_fluff":{"0":{"a":92000,"b":90000}},"/items/grizzly_bear_shoes":{"0":{"a":520000,"b":490000},"1":{"a":580000,"b":-1},"4":{"a":800000,"b":-1},"5":{"a":1200000,"b":800000},"6":{"a":2000000,"b":1200000},"7":{"a":2350000,"b":1900000},"8":{"a":4000000,"b":3300000},"10":{"a":11500000,"b":10500000},"11":{"a":-1,"b":12000000},"12":{"a":44000000,"b":35000000},"13":{"a":78000000,"b":-1},"14":{"a":150000000,"b":-1},"15":{"a":290000000,"b":270000000},"16":{"a":600000000,"b":-1}},"/items/guardian_aura":{"0":{"a":1100000,"b":1050000}},"/items/gummy":{"0":{"a":130,"b":115}},"/items/guzzling_energy":{"0":{"a":21500000,"b":21000000}},"/items/guzzling_pouch":{"0":{"a":270000000,"b":260000000},"1":{"a":-1,"b":16000000},"2":{"a":-1,"b":265000000},"3":{"a":-1,"b":265000000},"4":{"a":-1,"b":230000000},"5":{"a":290000000,"b":270000000},"6":{"a":320000000,"b":310000000},"7":{"a":380000000,"b":370000000},"8":{"a":520000000,"b":500000000},"9":{"a":-1,"b":660000000},"10":{"a":1050000000,"b":1000000000},"12":{"a":3000000000,"b":26500000}},"/items/heal":{"0":{"a":33000,"b":32000}},"/items/holy_alembic":{"0":{"a":520000,"b":500000},"1":{"a":540000,"b":210000},"2":{"a":760000,"b":220000},"3":{"a":800000,"b":265000},"4":{"a":1500000,"b":520000},"5":{"a":2000000,"b":1900000},"6":{"a":4800000,"b":-1},"7":{"a":8000000,"b":6600000},"8":{"a":17500000,"b":12000000},"10":{"a":47000000,"b":43000000},"12":{"a":165000000,"b":-1}},"/items/holy_boots":{"0":{"a":240000,"b":225000},"1":{"a":255000,"b":-1},"2":{"a":310000,"b":-1},"3":{"a":370000,"b":-1},"4":{"a":620000,"b":-1},"5":{"a":920000,"b":250000},"6":{"a":4800000,"b":480000}},"/items/holy_brush":{"0":{"a":520000,"b":500000},"1":{"a":520000,"b":100000},"2":{"a":700000,"b":100000},"3":{"a":1050000,"b":-1},"4":{"a":1350000,"b":-1},"5":{"a":2000000,"b":1950000},"6":{"a":4300000,"b":3000000},"7":{"a":7800000,"b":6600000},"8":{"a":15000000,"b":13000000},"9":{"a":27000000,"b":-1},"10":{"a":49000000,"b":42000000},"12":{"a":-1,"b":48000000}},"/items/holy_buckler":{"0":{"a":500000,"b":490000},"1":{"a":470000,"b":-1},"2":{"a":560000,"b":-1},"3":{"a":450000,"b":-1},"5":{"a":1100000,"b":200000},"6":{"a":3900000,"b":-1}},"/items/holy_bulwark":{"0":{"a":900000,"b":800000},"1":{"a":840000,"b":-1},"2":{"a":1000000,"b":-1},"3":{"a":1400000,"b":140000},"4":{"a":1900000,"b":190000},"5":{"a":1700000,"b":175000},"6":{"a":4800000,"b":480000}},"/items/holy_cheese":{"0":{"a":2200,"b":2150}},"/items/holy_chisel":{"0":{"a":520000,"b":500000},"1":{"a":500000,"b":235000},"2":{"a":800000,"b":245000},"3":{"a":1000000,"b":240000},"4":{"a":1250000,"b":-1},"5":{"a":2300000,"b":1800000},"6":{"a":4200000,"b":2900000},"7":{"a":8200000,"b":6000000},"8":{"a":14500000,"b":13000000},"9":{"a":27000000,"b":-1},"10":{"a":49000000,"b":47000000}},"/items/holy_enhancer":{"0":{"a":540000,"b":500000},"1":{"a":560000,"b":-1},"2":{"a":700000,"b":-1},"3":{"a":820000,"b":-1},"4":{"a":1200000,"b":-1},"5":{"a":1950000,"b":1900000},"6":{"a":3900000,"b":1900000},"7":{"a":7800000,"b":6800000},"8":{"a":16000000,"b":13500000},"9":{"a":29000000,"b":-1},"10":{"a":47000000,"b":45000000},"11":{"a":84000000,"b":43000000},"12":{"a":185000000,"b":165000000}},"/items/holy_gauntlets":{"0":{"a":300000,"b":200000},"1":{"a":560000,"b":-1},"2":{"a":560000,"b":-1},"3":{"a":460000,"b":-1},"4":{"a":880000,"b":-1},"5":{"a":1500000,"b":300000},"6":{"a":4400000,"b":2250000},"10":{"a":-1,"b":1000000}},"/items/holy_hammer":{"0":{"a":520000,"b":500000},"1":{"a":640000,"b":225000},"2":{"a":740000,"b":225000},"3":{"a":780000,"b":245000},"4":{"a":1400000,"b":255000},"5":{"a":2000000,"b":1900000},"6":{"a":4200000,"b":2000000},"7":{"a":8000000,"b":6600000},"8":{"a":15000000,"b":13000000},"9":{"a":27500000,"b":-1},"10":{"a":49000000,"b":46000000},"12":{"a":100000000,"b":-1}},"/items/holy_hatchet":{"0":{"a":520000,"b":500000},"1":{"a":540000,"b":200000},"2":{"a":760000,"b":265000},"3":{"a":860000,"b":340000},"5":{"a":1900000,"b":1850000},"6":{"a":4700000,"b":2850000},"7":{"a":7800000,"b":7200000},"8":{"a":15000000,"b":13500000},"9":{"a":-1,"b":20000000},"10":{"a":48000000,"b":47000000}},"/items/holy_helmet":{"0":{"a":430000,"b":420000},"2":{"a":430000,"b":-1},"3":{"a":470000,"b":-1},"4":{"a":600000,"b":-1},"5":{"a":540000,"b":-1},"6":{"a":4200000,"b":420000}},"/items/holy_mace":{"0":{"a":860000,"b":720000},"1":{"a":780000,"b":300000},"2":{"a":-1,"b":230000},"3":{"a":680000,"b":-1},"4":{"a":900000,"b":-1},"5":{"a":1250000,"b":-1},"6":{"a":2000000,"b":200000}},"/items/holy_milk":{"0":{"a":460,"b":450}},"/items/holy_needle":{"0":{"a":500000,"b":460000},"1":{"a":620000,"b":-1},"3":{"a":1050000,"b":720000},"4":{"a":1250000,"b":-1},"5":{"a":2000000,"b":1800000},"6":{"a":4200000,"b":-1},"7":{"a":7600000,"b":6000000},"8":{"a":14500000,"b":-1},"9":{"a":27500000,"b":22500000},"10":{"a":44000000,"b":40000000},"12":{"a":100000000,"b":-1}},"/items/holy_plate_body":{"0":{"a":660000,"b":640000},"1":{"a":840000,"b":-1},"2":{"a":800000,"b":-1},"3":{"a":820000,"b":320000},"4":{"a":860000,"b":-1},"5":{"a":1500000,"b":600000},"6":{"a":4500000,"b":450000}},"/items/holy_plate_legs":{"0":{"a":580000,"b":560000},"1":{"a":440000,"b":-1},"2":{"a":640000,"b":-1},"3":{"a":520000,"b":295000},"4":{"a":1000000,"b":180000},"5":{"a":1550000,"b":350000},"6":{"a":4700000,"b":470000}},"/items/holy_pot":{"0":{"a":520000,"b":490000},"1":{"a":580000,"b":-1},"3":{"a":940000,"b":280000},"4":{"a":1350000,"b":270000},"5":{"a":2000000,"b":1950000},"6":{"a":4500000,"b":3000000},"7":{"a":8200000,"b":6200000},"8":{"a":16500000,"b":13000000},"9":{"a":-1,"b":20000000},"10":{"a":48000000,"b":46000000},"11":{"a":96000000,"b":31000000}},"/items/holy_shears":{"0":{"a":540000,"b":520000},"1":{"a":560000,"b":230000},"2":{"a":880000,"b":230000},"3":{"a":1250000,"b":250000},"4":{"a":1450000,"b":-1},"5":{"a":2000000,"b":1950000},"6":{"a":4800000,"b":3000000},"7":{"a":7800000,"b":6800000},"8":{"a":15000000,"b":13500000},"9":{"a":27000000,"b":-1},"10":{"a":52000000,"b":48000000},"12":{"a":-1,"b":90000000}},"/items/holy_spatula":{"0":{"a":540000,"b":520000},"1":{"a":560000,"b":155000},"2":{"a":680000,"b":275000},"3":{"a":840000,"b":215000},"5":{"a":2000000,"b":1900000},"6":{"a":4400000,"b":3000000},"7":{"a":8400000,"b":7200000},"8":{"a":15000000,"b":13000000},"9":{"a":38000000,"b":62000},"10":{"a":47000000,"b":43000000}},"/items/holy_spear":{"0":{"a":720000,"b":700000},"1":{"a":700000,"b":-1},"2":{"a":760000,"b":-1},"3":{"a":740000,"b":330000},"4":{"a":1100000,"b":-1},"5":{"a":1450000,"b":920000},"6":{"a":5000000,"b":500000},"10":{"a":-1,"b":20000000}},"/items/holy_sword":{"0":{"a":540000,"b":460000},"1":{"a":560000,"b":-1},"2":{"a":980000,"b":440000},"3":{"a":700000,"b":-1},"4":{"a":1650000,"b":410000},"5":{"a":1450000,"b":560000},"6":{"a":4200000,"b":560000},"7":{"a":-1,"b":1000000},"10":{"a":-1,"b":700000}},"/items/ice_spear":{"0":{"a":33000,"b":32000}},"/items/icy_cloth":{"0":{"a":58000,"b":56000}},"/items/icy_robe_bottoms":{"0":{"a":210000,"b":190000},"1":{"a":200000,"b":110000},"2":{"a":-1,"b":110000},"4":{"a":350000,"b":-1},"5":{"a":460000,"b":-1},"6":{"a":490000,"b":-1},"7":{"a":920000,"b":100000},"8":{"a":1400000,"b":-1},"10":{"a":4000000,"b":1650000}},"/items/icy_robe_top":{"0":{"a":265000,"b":255000},"1":{"a":6400000,"b":100000},"3":{"a":300000,"b":100000},"4":{"a":350000,"b":-1},"5":{"a":380000,"b":295000},"6":{"a":740000,"b":330000},"7":{"a":1150000,"b":370000},"8":{"a":1900000,"b":-1},"10":{"a":5000000,"b":2300000}},"/items/impale":{"0":{"a":33000,"b":32000}},"/items/infernal_battlestaff":{"0":{"a":11000000,"b":10500000},"4":{"a":11500000,"b":-1},"5":{"a":11000000,"b":10500000},"6":{"a":12000000,"b":10000000},"7":{"a":13000000,"b":11500000},"8":{"a":17000000,"b":12000000},"10":{"a":39000000,"b":36000000},"12":{"a":170000000,"b":-1}},"/items/infernal_ember":{"0":{"a":540000,"b":520000}},"/items/insanity":{"0":{"a":840000,"b":820000}},"/items/intelligence_coffee":{"0":{"a":740,"b":700}},"/items/invincible":{"0":{"a":820000,"b":800000}},"/items/jackalope_antler":{"0":{"a":2100000,"b":2050000}},"/items/jackalope_staff":{"0":{"a":40000000,"b":34000000},"5":{"a":40000000,"b":34000000},"6":{"a":42000000,"b":35000000},"7":{"a":52000000,"b":44000000},"10":{"a":120000000,"b":88000000}},"/items/jade":{"0":{"a":35000,"b":34000}},"/items/jungle_essence":{"0":{"a":27,"b":26}},"/items/knights_aegis":{"0":{"a":98000000,"b":96000000},"1":{"a":-1,"b":80000000},"3":{"a":-1,"b":80000000},"5":{"a":100000000,"b":96000000},"6":{"a":-1,"b":90000000},"7":{"a":125000000,"b":120000000},"8":{"a":155000000,"b":135000000},"9":{"a":-1,"b":155000000},"10":{"a":360000000,"b":340000000},"11":{"a":-1,"b":400000000},"12":{"a":1250000000,"b":10000000},"20":{"a":-1,"b":6000000}},"/items/knights_aegis_refined":{"10":{"a":680000000,"b":70000000},"14":{"a":-1,"b":4000000}},"/items/knights_ingot":{"0":{"a":7800000,"b":7600000}},"/items/kraken_chaps":{"0":{"a":78000000,"b":74000000},"1":{"a":-1,"b":68000000},"2":{"a":140000000,"b":70000000},"3":{"a":-1,"b":68000000},"4":{"a":-1,"b":66000000},"5":{"a":82000000,"b":68000000},"7":{"a":110000000,"b":100000000},"8":{"a":150000000,"b":125000000},"9":{"a":-1,"b":140000000},"10":{"a":370000000,"b":360000000},"11":{"a":-1,"b":420000000},"12":{"a":-1,"b":1150000000}},"/items/kraken_chaps_refined":{"10":{"a":-1,"b":500000000},"12":{"a":-1,"b":1600000000},"15":{"a":-1,"b":500000000}},"/items/kraken_fang":{"0":{"a":11000000,"b":10500000}},"/items/kraken_leather":{"0":{"a":8400000,"b":8200000}},"/items/kraken_tunic":{"0":{"a":98000000,"b":94000000},"1":{"a":-1,"b":76000000},"2":{"a":165000000,"b":84000000},"3":{"a":-1,"b":84000000},"4":{"a":-1,"b":84000000},"5":{"a":98000000,"b":88000000},"6":{"a":110000000,"b":92000000},"7":{"a":125000000,"b":115000000},"8":{"a":170000000,"b":150000000},"9":{"a":300000000,"b":175000000},"10":{"a":400000000,"b":390000000},"11":{"a":680000000,"b":560000000},"12":{"a":1350000000,"b":1300000000}},"/items/kraken_tunic_refined":{"10":{"a":720000000,"b":660000000},"12":{"a":-1,"b":4500000},"15":{"a":-1,"b":5200000}},"/items/large_pouch":{"0":{"a":780000,"b":740000},"1":{"a":1000000,"b":-1},"2":{"a":1300000,"b":540000},"3":{"a":1400000,"b":-1},"4":{"a":1650000,"b":-1},"5":{"a":2750000,"b":1450000}},"/items/liberica_coffee_bean":{"0":{"a":640,"b":620}},"/items/life_drain":{"0":{"a":52000,"b":49000}},"/items/linen_boots":{"0":{"a":16500,"b":10500},"3":{"a":88000,"b":-1}},"/items/linen_fabric":{"0":{"a":640,"b":620}},"/items/linen_gloves":{"0":{"a":17500,"b":13000},"1":{"a":94000,"b":-1},"2":{"a":110000,"b":-1},"5":{"a":440000,"b":-1}},"/items/linen_hat":{"0":{"a":18500,"b":16500},"1":{"a":86000,"b":-1},"2":{"a":1600000,"b":-1},"5":{"a":350000,"b":-1}},"/items/linen_robe_bottoms":{"0":{"a":24000,"b":22000},"6":{"a":7200000,"b":-1}},"/items/linen_robe_top":{"0":{"a":28000,"b":23000},"2":{"a":115000,"b":-1},"3":{"a":1300000,"b":-1},"5":{"a":700000,"b":-1},"10":{"a":-1,"b":1000000}},"/items/living_granite":{"0":{"a":580000,"b":560000}},"/items/log":{"0":{"a":28,"b":26}},"/items/lucky_coffee":{"0":{"a":2500,"b":2450}},"/items/lumber":{"0":{"a":320,"b":300}},"/items/lumberjacks_bottoms":{"0":{"a":235000000,"b":-1},"5":{"a":230000000,"b":190000000},"7":{"a":240000000,"b":200000000},"8":{"a":270000000,"b":240000000},"10":{"a":450000000,"b":400000000}},"/items/lumberjacks_top":{"5":{"a":190000000,"b":180000000},"6":{"a":195000000,"b":-1},"7":{"a":200000000,"b":175000000},"8":{"a":240000000,"b":-1},"10":{"a":410000000,"b":370000000}},"/items/luna_robe_bottoms":{"0":{"a":2200000,"b":1900000},"1":{"a":2150000,"b":-1},"2":{"a":2200000,"b":-1},"4":{"a":3100000,"b":-1},"5":{"a":3600000,"b":2600000},"6":{"a":4000000,"b":-1},"7":{"a":6200000,"b":5000000},"8":{"a":10500000,"b":8000000},"9":{"a":19500000,"b":11500000},"10":{"a":27000000,"b":26000000},"12":{"a":98000000,"b":-1}},"/items/luna_robe_top":{"0":{"a":2600000,"b":2300000},"2":{"a":3000000,"b":-1},"3":{"a":2950000,"b":-1},"4":{"a":3400000,"b":-1},"5":{"a":4900000,"b":3400000},"6":{"a":5400000,"b":-1},"7":{"a":7000000,"b":-1},"8":{"a":11000000,"b":7800000},"9":{"a":18000000,"b":520000},"10":{"a":29000000,"b":28500000},"11":{"a":-1,"b":43000000},"12":{"a":105000000,"b":86000000}},"/items/luna_wing":{"0":{"a":285000,"b":280000}},"/items/maelstrom_plate_body":{"0":{"a":105000000,"b":98000000},"1":{"a":-1,"b":86000000},"2":{"a":-1,"b":86000000},"3":{"a":-1,"b":86000000},"4":{"a":-1,"b":88000000},"5":{"a":125000000,"b":100000000},"6":{"a":-1,"b":86000000},"7":{"a":125000000,"b":120000000},"8":{"a":175000000,"b":145000000},"9":{"a":-1,"b":180000000},"10":{"a":420000000,"b":400000000},"12":{"a":1350000000,"b":1200000000}},"/items/maelstrom_plate_body_refined":{"1":{"a":-1,"b":4800000},"10":{"a":780000000,"b":700000000},"12":{"a":-1,"b":1250000000},"14":{"a":-1,"b":4500000}},"/items/maelstrom_plate_legs":{"0":{"a":84000000,"b":76000000},"1":{"a":-1,"b":72000000},"2":{"a":-1,"b":72000000},"3":{"a":-1,"b":72000000},"4":{"a":-1,"b":70000000},"5":{"a":92000000,"b":78000000},"6":{"a":98000000,"b":74000000},"7":{"a":110000000,"b":105000000},"8":{"a":150000000,"b":130000000},"9":{"a":-1,"b":170000000},"10":{"a":380000000,"b":370000000},"12":{"a":1200000000,"b":1100000000},"13":{"a":2400000000,"b":-1}},"/items/maelstrom_plate_legs_refined":{"10":{"a":760000000,"b":700000000},"12":{"a":-1,"b":4000000},"14":{"a":-1,"b":4000000}},"/items/maelstrom_plating":{"0":{"a":8400000,"b":8200000}},"/items/magic_coffee":{"0":{"a":1200,"b":1150}},"/items/magicians_cloth":{"0":{"a":6800000,"b":6600000}},"/items/magicians_hat":{"0":{"a":74000000,"b":72000000},"1":{"a":-1,"b":58000000},"2":{"a":-1,"b":58000000},"3":{"a":-1,"b":56000000},"4":{"a":-1,"b":58000000},"5":{"a":76000000,"b":64000000},"6":{"a":-1,"b":68000000},"7":{"a":90000000,"b":86000000},"8":{"a":120000000,"b":100000000},"9":{"a":190000000,"b":170000000},"10":{"a":300000000,"b":295000000},"11":{"a":-1,"b":480000000},"12":{"a":1100000000,"b":880000000},"14":{"a":4200000000,"b":3500000}},"/items/magicians_hat_refined":{"10":{"a":600000000,"b":560000000},"12":{"a":1350000000,"b":1250000000}},"/items/magnet":{"0":{"a":270000,"b":265000}},"/items/magnetic_gloves":{"0":{"a":2600000,"b":2200000},"1":{"a":2900000,"b":-1},"3":{"a":-1,"b":1050000},"5":{"a":3100000,"b":2800000},"6":{"a":4500000,"b":-1},"7":{"a":7000000,"b":6200000},"8":{"a":13500000,"b":8400000},"9":{"a":20500000,"b":-1},"10":{"a":32000000,"b":27500000},"12":{"a":115000000,"b":-1}},"/items/magnifying_glass":{"0":{"a":1800000,"b":1750000}},"/items/maim":{"0":{"a":96000,"b":94000}},"/items/mana_spring":{"0":{"a":74000,"b":72000}},"/items/manticore_shield":{"0":{"a":21000000,"b":20500000},"2":{"a":-1,"b":11000000},"3":{"a":-1,"b":10500000},"5":{"a":23000000,"b":21000000},"6":{"a":27500000,"b":20000000},"7":{"a":31000000,"b":29500000},"8":{"a":58000000,"b":30000000},"9":{"a":88000000,"b":50000000},"10":{"a":130000000,"b":120000000},"12":{"a":440000000,"b":410000000}},"/items/manticore_sting":{"0":{"a":2300000,"b":2250000}},"/items/marine_chaps":{"0":{"a":440000,"b":400000},"2":{"a":680000,"b":-1},"8":{"a":2000000,"b":200000}},"/items/marine_scale":{"0":{"a":64000,"b":62000}},"/items/marine_tunic":{"0":{"a":520000,"b":500000},"3":{"a":620000,"b":-1},"4":{"a":760000,"b":-1}},"/items/marksman_bracers":{"0":{"a":98000000,"b":94000000},"5":{"a":100000000,"b":82000000},"6":{"a":-1,"b":94000000},"7":{"a":115000000,"b":110000000},"8":{"a":150000000,"b":130000000},"9":{"a":-1,"b":160000000},"10":{"a":320000000,"b":310000000},"12":{"a":-1,"b":1000000000}},"/items/marksman_bracers_refined":{"10":{"a":680000000,"b":640000000},"11":{"a":-1,"b":3100000},"12":{"a":-1,"b":1250000000},"15":{"a":-1,"b":5200000}},"/items/marksman_brooch":{"0":{"a":8400000,"b":8200000}},"/items/marsberry":{"0":{"a":135,"b":125}},"/items/marsberry_cake":{"0":{"a":1350,"b":1300}},"/items/marsberry_donut":{"0":{"a":1000,"b":980}},"/items/master_alchemy_charm":{"5":{"a":-1,"b":1000000000}},"/items/master_attack_charm":{"0":{"a":255000000,"b":165000000},"5":{"a":450000000,"b":420000000},"6":{"a":-1,"b":86000000}},"/items/master_brewing_charm":{},"/items/master_cheesesmithing_charm":{"0":{"a":1000000000,"b":-1}},"/items/master_cooking_charm":{},"/items/master_crafting_charm":{"0":{"a":-1,"b":105000000}},"/items/master_defense_charm":{"5":{"a":450000000,"b":-1}},"/items/master_enhancing_charm":{"0":{"a":1700000000,"b":-1}},"/items/master_foraging_charm":{"5":{"a":-1,"b":460000000},"6":{"a":-1,"b":520000000},"7":{"a":-1,"b":6000000}},"/items/master_intelligence_charm":{"5":{"a":580000000,"b":-1}},"/items/master_magic_charm":{"5":{"a":580000000,"b":390000000},"6":{"a":740000000,"b":560000000}},"/items/master_melee_charm":{"0":{"a":-1,"b":130000000},"5":{"a":450000000,"b":400000000}},"/items/master_milking_charm":{"0":{"a":-1,"b":155000000},"10":{"a":-1,"b":2000000000}},"/items/master_ranged_charm":{"0":{"a":290000000,"b":165000000},"1":{"a":320000000,"b":-1},"5":{"a":430000000,"b":400000000}},"/items/master_stamina_charm":{"5":{"a":600000000,"b":400000000}},"/items/master_tailoring_charm":{"0":{"a":-1,"b":12000000}},"/items/master_woodcutting_charm":{"0":{"a":-1,"b":6200000},"1":{"a":-1,"b":10000000}},"/items/medium_pouch":{"0":{"a":155000,"b":140000},"2":{"a":340000,"b":-1},"3":{"a":580000,"b":-1}},"/items/melee_coffee":{"0":{"a":1150,"b":1100}},"/items/milk":{"0":{"a":96,"b":92}},"/items/milking_essence":{"0":{"a":265,"b":260}},"/items/milking_tea":{"0":{"a":540,"b":440}},"/items/minor_heal":{"0":{"a":2900,"b":2750}},"/items/mirror_of_protection":{"0":{"a":11000000,"b":10500000}},"/items/mooberry":{"0":{"a":180,"b":175}},"/items/mooberry_cake":{"0":{"a":1350,"b":1200}},"/items/mooberry_donut":{"0":{"a":880,"b":860}},"/items/moolong_tea_leaf":{"0":{"a":34,"b":32}},"/items/moonstone":{"0":{"a":52000,"b":50000}},"/items/mystic_aura":{"0":{"a":900000,"b":880000}},"/items/natures_veil":{"0":{"a":540000,"b":520000}},"/items/necklace_of_efficiency":{"0":{"a":12000000,"b":11000000},"1":{"a":20000000,"b":-1},"3":{"a":-1,"b":21000000},"6":{"a":-1,"b":100000000}},"/items/necklace_of_speed":{"0":{"a":14500000,"b":13500000},"1":{"a":17000000,"b":13500000},"2":{"a":23000000,"b":17500000},"3":{"a":33000000,"b":31000000},"4":{"a":64000000,"b":52000000},"5":{"a":115000000,"b":110000000},"6":{"a":200000000,"b":150000000},"7":{"a":-1,"b":175000000}},"/items/necklace_of_wisdom":{"0":{"a":11000000,"b":10000000},"1":{"a":14000000,"b":10000000},"2":{"a":19000000,"b":14000000},"3":{"a":31000000,"b":27500000},"4":{"a":58000000,"b":50000000},"5":{"a":105000000,"b":98000000},"6":{"a":-1,"b":92000000},"7":{"a":-1,"b":170000000},"9":{"a":540000000,"b":300000000},"10":{"a":-1,"b":340000000}},"/items/orange":{"0":{"a":18,"b":17}},"/items/orange_gummy":{"0":{"a":86,"b":82}},"/items/orange_key_fragment":{"0":{"a":1050000,"b":1000000}},"/items/orange_yogurt":{"0":{"a":560,"b":540}},"/items/panda_fluff":{"0":{"a":62000,"b":60000}},"/items/panda_gloves":{"0":{"a":470000,"b":360000},"2":{"a":430000,"b":-1},"3":{"a":450000,"b":-1},"4":{"a":480000,"b":-1},"5":{"a":580000,"b":400000},"6":{"a":1200000,"b":150000},"7":{"a":1650000,"b":1150000},"8":{"a":4000000,"b":450000},"9":{"a":-1,"b":360000},"10":{"a":5600000,"b":4200000},"11":{"a":17000000,"b":-1},"12":{"a":35000000,"b":-1}},"/items/peach":{"0":{"a":195,"b":190}},"/items/peach_gummy":{"0":{"a":740,"b":700}},"/items/peach_yogurt":{"0":{"a":1050,"b":1000}},"/items/pearl":{"0":{"a":14000,"b":13500}},"/items/penetrating_shot":{"0":{"a":300000,"b":295000}},"/items/penetrating_strike":{"0":{"a":190000,"b":185000}},"/items/pestilent_shot":{"0":{"a":49000,"b":47000}},"/items/philosophers_earrings":{"0":{"a":660000000,"b":600000000},"1":{"a":-1,"b":560000000},"2":{"a":-1,"b":600000000},"3":{"a":760000000,"b":720000000},"4":{"a":-1,"b":680000000},"5":{"a":980000000,"b":960000000},"6":{"a":-1,"b":1100000000},"7":{"a":1600000000,"b":1550000000},"8":{"a":2150000000,"b":1600000000},"10":{"a":-1,"b":3800000000}},"/items/philosophers_necklace":{"0":{"a":680000000,"b":640000000},"1":{"a":-1,"b":580000000},"2":{"a":-1,"b":620000000},"3":{"a":820000000,"b":780000000},"4":{"a":-1,"b":780000000},"5":{"a":1100000000,"b":1050000000},"6":{"a":-1,"b":1150000000},"7":{"a":1850000000,"b":1800000000},"8":{"a":-1,"b":1900000000},"10":{"a":6000000000,"b":5800000000},"20":{"a":-1,"b":12000000}},"/items/philosophers_ring":{"0":{"a":660000000,"b":600000000},"1":{"a":-1,"b":540000000},"2":{"a":-1,"b":580000000},"3":{"a":760000000,"b":720000000},"4":{"a":-1,"b":780000000},"5":{"a":980000000,"b":960000000},"6":{"a":1250000000,"b":1100000000},"7":{"a":1600000000,"b":1550000000},"8":{"a":2150000000,"b":1800000000},"10":{"a":-1,"b":3800000000}},"/items/philosophers_stone":{"0":{"a":600000000,"b":580000000}},"/items/pincer_gloves":{"0":{"a":27000,"b":24500},"1":{"a":40000,"b":-1},"2":{"a":44000,"b":-1},"3":{"a":50000,"b":-1},"4":{"a":86000,"b":-1},"5":{"a":125000,"b":-1},"6":{"a":340000,"b":-1},"8":{"a":500000,"b":-1},"10":{"a":3700000,"b":1300000},"11":{"a":5800000,"b":-1},"12":{"a":15500000,"b":10500}},"/items/pirate_chest_key":{"0":{"a":5800000,"b":5600000}},"/items/pirate_entry_key":{"0":{"a":640000,"b":620000}},"/items/pirate_essence":{"0":{"a":1950,"b":1900}},"/items/pirate_refinement_shard":{"0":{"a":3600000,"b":3500000}},"/items/plum":{"0":{"a":52,"b":50}},"/items/plum_gummy":{"0":{"a":390,"b":370}},"/items/plum_yogurt":{"0":{"a":740,"b":700}},"/items/poke":{"0":{"a":2950,"b":2900}},"/items/polar_bear_fluff":{"0":{"a":120000,"b":115000}},"/items/polar_bear_shoes":{"0":{"a":820000,"b":760000},"1":{"a":980000,"b":-1},"3":{"a":1250000,"b":-1},"5":{"a":-1,"b":1200000},"6":{"a":-1,"b":1400000},"7":{"a":3000000,"b":2450000},"8":{"a":5000000,"b":-1},"9":{"a":8800000,"b":7600000},"10":{"a":13500000,"b":13000000},"11":{"a":29500000,"b":-1},"12":{"a":46000000,"b":43000000},"13":{"a":92000000,"b":80000000},"14":{"a":200000000,"b":180000000},"15":{"a":440000000,"b":-1}},"/items/precision":{"0":{"a":56000,"b":54000}},"/items/prime_catalyst":{"0":{"a":170000,"b":160000}},"/items/processing_tea":{"0":{"a":2450,"b":2400}},"/items/provoke":{"0":{"a":68000,"b":66000}},"/items/puncture":{"0":{"a":96000,"b":94000}},"/items/purple_key_fragment":{"0":{"a":740000,"b":720000}},"/items/purpleheart_bow":{"0":{"a":165000,"b":135000},"5":{"a":5600000,"b":-1}},"/items/purpleheart_crossbow":{"0":{"a":150000,"b":105000},"1":{"a":155000,"b":-1},"2":{"a":145000,"b":-1},"3":{"a":225000,"b":-1},"4":{"a":14000000,"b":-1},"5":{"a":2000000,"b":-1},"7":{"a":8600000,"b":-1}},"/items/purpleheart_fire_staff":{"0":{"a":130000,"b":115000},"2":{"a":150000,"b":-1},"3":{"a":200000,"b":-1},"5":{"a":1000000,"b":-1},"7":{"a":1200000,"b":-1}},"/items/purpleheart_log":{"0":{"a":265,"b":260}},"/items/purpleheart_lumber":{"0":{"a":1350,"b":1300}},"/items/purpleheart_nature_staff":{"0":{"a":145000,"b":120000},"1":{"a":350000,"b":-1},"2":{"a":260000,"b":-1},"5":{"a":490000,"b":-1}},"/items/purpleheart_shield":{"0":{"a":125000,"b":88000},"1":{"a":120000,"b":-1},"3":{"a":190000,"b":-1},"4":{"a":440000,"b":-1},"5":{"a":390000,"b":-1},"6":{"a":620000,"b":-1}},"/items/purpleheart_water_staff":{"0":{"a":130000,"b":115000},"1":{"a":200000,"b":-1},"2":{"a":8000000,"b":-1},"4":{"a":2200000,"b":-1},"5":{"a":4900000,"b":-1},"8":{"a":7000000,"b":-1}},"/items/quick_aid":{"0":{"a":120000,"b":115000}},"/items/quick_shot":{"0":{"a":2800,"b":2750}},"/items/radiant_boots":{"0":{"a":180000,"b":175000},"2":{"a":245000,"b":-1},"3":{"a":250000,"b":-1},"4":{"a":560000,"b":-1},"5":{"a":1350000,"b":700000},"6":{"a":2800000,"b":280000},"10":{"a":-1,"b":20000000}},"/items/radiant_fabric":{"0":{"a":2750,"b":2700}},"/items/radiant_fiber":{"0":{"a":580,"b":560}},"/items/radiant_gloves":{"0":{"a":185000,"b":175000},"1":{"a":180000,"b":-1},"2":{"a":200000,"b":-1},"3":{"a":300000,"b":-1},"5":{"a":920000,"b":560000},"6":{"a":2950000,"b":295000}},"/items/radiant_hat":{"0":{"a":295000,"b":290000},"1":{"a":370000,"b":215000},"3":{"a":410000,"b":-1},"5":{"a":620000,"b":500000},"6":{"a":2800000,"b":1000000},"7":{"a":-1,"b":3000000},"10":{"a":30000000,"b":25500000}},"/items/radiant_robe_bottoms":{"0":{"a":520000,"b":500000},"1":{"a":660000,"b":-1},"2":{"a":620000,"b":-1},"3":{"a":620000,"b":-1},"4":{"a":980000,"b":-1},"5":{"a":2200000,"b":-1},"7":{"a":8800000,"b":-1}},"/items/radiant_robe_top":{"0":{"a":580000,"b":560000},"1":{"a":620000,"b":-1},"2":{"a":700000,"b":-1},"3":{"a":780000,"b":-1},"4":{"a":900000,"b":-1},"5":{"a":1100000,"b":820000},"6":{"a":4300000,"b":430000}},"/items/rain_of_arrows":{"0":{"a":195000,"b":190000}},"/items/rainbow_alembic":{"0":{"a":300000,"b":260000},"1":{"a":520000,"b":-1},"2":{"a":420000,"b":-1},"3":{"a":700000,"b":100000},"4":{"a":860000,"b":-1},"5":{"a":940000,"b":-1},"6":{"a":-1,"b":540000}},"/items/rainbow_boots":{"0":{"a":195000,"b":190000},"1":{"a":225000,"b":-1},"4":{"a":390000,"b":-1},"5":{"a":360000,"b":-1}},"/items/rainbow_brush":{"0":{"a":250000,"b":210000},"1":{"a":450000,"b":-1},"2":{"a":460000,"b":-1},"3":{"a":600000,"b":100000},"4":{"a":920000,"b":-1},"5":{"a":820000,"b":270000},"6":{"a":5200000,"b":1100000},"7":{"a":10000000,"b":-1}},"/items/rainbow_buckler":{"0":{"a":255000,"b":215000},"1":{"a":330000,"b":-1},"2":{"a":290000,"b":-1},"4":{"a":620000,"b":-1},"5":{"a":940000,"b":-1},"6":{"a":1150000,"b":-1}},"/items/rainbow_bulwark":{"0":{"a":350000,"b":340000},"1":{"a":310000,"b":-1},"2":{"a":580000,"b":-1},"3":{"a":540000,"b":-1},"4":{"a":1000000,"b":-1},"5":{"a":1400000,"b":-1}},"/items/rainbow_cheese":{"0":{"a":1800,"b":1700}},"/items/rainbow_chisel":{"0":{"a":240000,"b":225000},"1":{"a":-1,"b":130000},"2":{"a":255000,"b":135000},"3":{"a":-1,"b":100000},"4":{"a":700000,"b":-1},"5":{"a":1150000,"b":-1},"6":{"a":2000000,"b":1250000}},"/items/rainbow_enhancer":{"0":{"a":310000,"b":240000},"1":{"a":490000,"b":-1},"2":{"a":520000,"b":-1},"3":{"a":-1,"b":100000},"4":{"a":840000,"b":-1},"5":{"a":960000,"b":320000},"6":{"a":1750000,"b":1300000},"7":{"a":5000000,"b":-1}},"/items/rainbow_gauntlets":{"0":{"a":195000,"b":145000},"1":{"a":230000,"b":-1},"2":{"a":200000,"b":-1},"3":{"a":350000,"b":-1},"5":{"a":920000,"b":-1},"6":{"a":2500000,"b":-1}},"/items/rainbow_hammer":{"0":{"a":265000,"b":245000},"1":{"a":390000,"b":-1},"2":{"a":350000,"b":-1},"3":{"a":760000,"b":100000},"5":{"a":1200000,"b":800000},"6":{"a":5400000,"b":1150000},"7":{"a":-1,"b":1300000}},"/items/rainbow_hatchet":{"0":{"a":295000,"b":260000},"1":{"a":320000,"b":-1},"2":{"a":450000,"b":-1},"3":{"a":680000,"b":100000},"4":{"a":1000000,"b":-1},"5":{"a":1500000,"b":800000},"6":{"a":6000000,"b":1300000},"7":{"a":11000000,"b":-1}},"/items/rainbow_helmet":{"0":{"a":235000,"b":220000},"1":{"a":250000,"b":-1},"3":{"a":370000,"b":-1},"4":{"a":440000,"b":-1},"5":{"a":700000,"b":-1}},"/items/rainbow_mace":{"0":{"a":460000,"b":380000},"1":{"a":350000,"b":-1},"3":{"a":470000,"b":-1},"4":{"a":540000,"b":-1}},"/items/rainbow_milk":{"0":{"a":370,"b":360}},"/items/rainbow_needle":{"0":{"a":250000,"b":240000},"3":{"a":-1,"b":100000},"4":{"a":500000,"b":-1},"5":{"a":1150000,"b":-1},"6":{"a":-1,"b":1400000}},"/items/rainbow_plate_body":{"0":{"a":340000,"b":330000},"1":{"a":390000,"b":-1},"2":{"a":520000,"b":-1},"3":{"a":600000,"b":-1},"4":{"a":980000,"b":-1},"5":{"a":1750000,"b":29500}},"/items/rainbow_plate_legs":{"0":{"a":295000,"b":170000},"3":{"a":560000,"b":-1},"4":{"a":4500000,"b":-1},"5":{"a":4500000,"b":-1},"6":{"a":6800000,"b":-1}},"/items/rainbow_pot":{"0":{"a":285000,"b":270000},"1":{"a":320000,"b":-1},"2":{"a":420000,"b":-1},"3":{"a":600000,"b":350000},"5":{"a":1400000,"b":780000},"6":{"a":5400000,"b":1300000},"7":{"a":5000000,"b":-1},"8":{"a":6000000,"b":-1}},"/items/rainbow_shears":{"0":{"a":300000,"b":290000},"1":{"a":400000,"b":-1},"2":{"a":460000,"b":-1},"3":{"a":900000,"b":100000},"4":{"a":1350000,"b":-1},"5":{"a":1100000,"b":-1},"6":{"a":5200000,"b":1450000},"7":{"a":17500000,"b":1250000},"8":{"a":13000000,"b":-1}},"/items/rainbow_spatula":{"0":{"a":430000,"b":280000},"1":{"a":380000,"b":-1},"2":{"a":390000,"b":-1},"3":{"a":560000,"b":100000},"4":{"a":860000,"b":-1},"5":{"a":1150000,"b":-1},"6":{"a":4800000,"b":640000}},"/items/rainbow_spear":{"0":{"a":390000,"b":380000},"1":{"a":700000,"b":-1},"2":{"a":700000,"b":-1},"3":{"a":1050000,"b":-1},"5":{"a":-1,"b":740000}},"/items/rainbow_sword":{"0":{"a":420000,"b":390000},"2":{"a":380000,"b":-1},"3":{"a":430000,"b":-1},"6":{"a":640000,"b":-1},"7":{"a":820000,"b":-1}},"/items/ranged_coffee":{"0":{"a":1200,"b":1100}},"/items/ranger_necklace":{"0":{"a":12000000,"b":11500000},"1":{"a":15000000,"b":8000000},"2":{"a":17000000,"b":10000000},"3":{"a":24500000,"b":16000000},"7":{"a":-1,"b":120000000}},"/items/red_culinary_hat":{"0":{"a":5400000,"b":5200000},"2":{"a":8200000,"b":860000},"4":{"a":-1,"b":1550000},"5":{"a":9000000,"b":6800000},"6":{"a":10500000,"b":-1},"7":{"a":13000000,"b":8800000},"8":{"a":20000000,"b":18000000},"9":{"a":-1,"b":8800000},"10":{"a":50000000,"b":48000000},"12":{"a":190000000,"b":150000000},"15":{"a":1500000000,"b":100000000}},"/items/red_panda_fluff":{"0":{"a":540000,"b":520000}},"/items/red_tea_leaf":{"0":{"a":50,"b":48}},"/items/redwood_bow":{"0":{"a":560000,"b":540000},"3":{"a":1200000,"b":-1},"5":{"a":680000,"b":-1},"6":{"a":2700000,"b":-1}},"/items/redwood_crossbow":{"0":{"a":460000,"b":410000},"1":{"a":400000,"b":-1},"2":{"a":500000,"b":-1},"3":{"a":560000,"b":-1},"5":{"a":660000,"b":-1},"6":{"a":2500000,"b":-1},"7":{"a":6400000,"b":3000000},"8":{"a":14000000,"b":-1},"10":{"a":20500000,"b":-1}},"/items/redwood_fire_staff":{"0":{"a":400000,"b":390000},"2":{"a":900000,"b":-1},"3":{"a":900000,"b":-1},"4":{"a":1200000,"b":-1},"5":{"a":1400000,"b":-1},"8":{"a":6000000,"b":-1}},"/items/redwood_log":{"0":{"a":380,"b":370}},"/items/redwood_lumber":{"0":{"a":1850,"b":1800}},"/items/redwood_nature_staff":{"0":{"a":440000,"b":400000},"1":{"a":520000,"b":-1},"2":{"a":760000,"b":-1},"3":{"a":800000,"b":-1},"5":{"a":1450000,"b":-1}},"/items/redwood_shield":{"0":{"a":265000,"b":250000},"1":{"a":270000,"b":-1},"2":{"a":270000,"b":-1},"3":{"a":460000,"b":-1},"5":{"a":800000,"b":-1},"6":{"a":920000,"b":-1},"10":{"a":21000000,"b":-1}},"/items/redwood_water_staff":{"0":{"a":540000,"b":390000},"1":{"a":540000,"b":-1},"2":{"a":520000,"b":-1},"3":{"a":860000,"b":-1},"4":{"a":600000,"b":-1},"5":{"a":1100000,"b":-1},"7":{"a":2000000,"b":-1},"10":{"a":10000000,"b":-1}},"/items/regal_jewel":{"0":{"a":10500000,"b":10000000}},"/items/regal_sword":{"0":{"a":220000000,"b":180000000},"4":{"a":220000000,"b":-1},"5":{"a":225000000,"b":215000000},"7":{"a":265000000,"b":245000000},"8":{"a":330000000,"b":290000000},"9":{"a":440000000,"b":-1},"10":{"a":600000000,"b":560000000},"12":{"a":1750000000,"b":-1}},"/items/regal_sword_refined":{"0":{"a":-1,"b":5200000},"1":{"a":-1,"b":5600000},"2":{"a":-1,"b":6200000},"3":{"a":-1,"b":6200000},"10":{"a":1650000000,"b":5600000},"12":{"a":2750000000,"b":5800000}},"/items/rejuvenate":{"0":{"a":120000,"b":115000}},"/items/reptile_boots":{"0":{"a":18000,"b":11000},"1":{"a":29500,"b":-1}},"/items/reptile_bracers":{"0":{"a":14500,"b":10000},"1":{"a":60000,"b":-1},"2":{"a":86000,"b":-1},"3":{"a":96000,"b":-1}},"/items/reptile_chaps":{"0":{"a":23000,"b":21000},"2":{"a":250000,"b":-1}},"/items/reptile_hide":{"0":{"a":24,"b":23}},"/items/reptile_hood":{"0":{"a":16000,"b":12000}},"/items/reptile_leather":{"0":{"a":580,"b":560}},"/items/reptile_tunic":{"0":{"a":25500,"b":23000},"1":{"a":80000,"b":-1},"2":{"a":170000,"b":-1}},"/items/retribution":{"0":{"a":52000,"b":50000}},"/items/revenant_anima":{"0":{"a":920000,"b":900000}},"/items/revenant_chaps":{"0":{"a":7200000,"b":6600000},"5":{"a":7200000,"b":6600000},"6":{"a":10000000,"b":-1},"7":{"a":15500000,"b":14000000},"8":{"a":22500000,"b":15000000},"9":{"a":50000000,"b":-1},"10":{"a":70000000,"b":43000000}},"/items/revenant_tunic":{"0":{"a":8600000,"b":8200000},"3":{"a":-1,"b":3200000},"5":{"a":9600000,"b":9200000},"6":{"a":12000000,"b":11000000},"7":{"a":16000000,"b":14000000},"8":{"a":23500000,"b":15000000},"9":{"a":45000000,"b":-1},"10":{"a":66000000,"b":37000000}},"/items/revive":{"0":{"a":820000,"b":800000}},"/items/ring_of_armor":{"0":{"a":6200000,"b":5600000},"1":{"a":6400000,"b":-1},"2":{"a":9800000,"b":-1},"3":{"a":11000000,"b":-1},"4":{"a":30000000,"b":-1}},"/items/ring_of_critical_strike":{"0":{"a":9600000,"b":8200000},"1":{"a":-1,"b":7800000},"2":{"a":-1,"b":10000000},"3":{"a":20500000,"b":18000000},"4":{"a":40000000,"b":32000000},"5":{"a":74000000,"b":70000000},"6":{"a":110000000,"b":74000000}},"/items/ring_of_essence_find":{"0":{"a":7400000,"b":6400000}},"/items/ring_of_gathering":{"0":{"a":6200000,"b":5800000},"1":{"a":11000000,"b":-1}},"/items/ring_of_rare_find":{"0":{"a":7400000,"b":7000000},"1":{"a":9000000,"b":7000000},"2":{"a":-1,"b":9400000},"3":{"a":20000000,"b":17000000},"4":{"a":40000000,"b":29500000},"5":{"a":70000000,"b":66000000},"6":{"a":140000000,"b":-1},"7":{"a":-1,"b":7200000}},"/items/ring_of_regeneration":{"0":{"a":6600000,"b":6000000},"1":{"a":7200000,"b":6400000},"2":{"a":12000000,"b":8400000},"3":{"a":16000000,"b":14500000},"4":{"a":30000000,"b":27000000},"5":{"a":66000000,"b":60000000},"6":{"a":110000000,"b":70000000},"7":{"a":190000000,"b":145000000},"10":{"a":900000000,"b":-1}},"/items/ring_of_resistance":{"0":{"a":5800000,"b":5600000},"1":{"a":9000000,"b":-1},"3":{"a":13000000,"b":-1},"5":{"a":49000000,"b":-1}},"/items/rippling_trident":{"0":{"a":230000000,"b":220000000},"1":{"a":-1,"b":200000000},"2":{"a":-1,"b":200000000},"3":{"a":-1,"b":205000000},"4":{"a":-1,"b":190000000},"5":{"a":300000000,"b":220000000},"6":{"a":-1,"b":220000000},"7":{"a":260000000,"b":245000000},"8":{"a":330000000,"b":285000000},"9":{"a":-1,"b":320000000},"10":{"a":620000000,"b":580000000},"12":{"a":1700000000,"b":1450000000},"14":{"a":6600000000,"b":-1}},"/items/rippling_trident_refined":{"10":{"a":1700000000,"b":1250000000},"12":{"a":2850000000,"b":-1},"14":{"a":7000000000,"b":6000000000}},"/items/robusta_coffee_bean":{"0":{"a":440,"b":420}},"/items/rough_boots":{"0":{"a":2950,"b":2150},"2":{"a":16000,"b":-1}},"/items/rough_bracers":{"0":{"a":3600,"b":2700},"1":{"a":14000,"b":-1},"2":{"a":18000,"b":-1}},"/items/rough_chaps":{"0":{"a":6000,"b":4900},"3":{"a":28000,"b":-1}},"/items/rough_hide":{"0":{"a":76,"b":64}},"/items/rough_hood":{"0":{"a":4900,"b":3400},"2":{"a":20000,"b":-1},"5":{"a":-1,"b":290},"10":{"a":-1,"b":290}},"/items/rough_leather":{"0":{"a":450,"b":440}},"/items/rough_tunic":{"0":{"a":7000,"b":5400},"2":{"a":38000,"b":-1},"3":{"a":76000,"b":-1}},"/items/royal_cloth":{"0":{"a":8000000,"b":7800000}},"/items/royal_fire_robe_bottoms":{"0":{"a":76000000,"b":66000000},"5":{"a":78000000,"b":68000000},"7":{"a":96000000,"b":90000000},"8":{"a":160000000,"b":110000000},"9":{"a":-1,"b":175000000},"10":{"a":370000000,"b":350000000},"12":{"a":1250000000,"b":1150000000}},"/items/royal_fire_robe_bottoms_refined":{"10":{"a":700000000,"b":80000000}},"/items/royal_fire_robe_top":{"0":{"a":88000000,"b":82000000},"3":{"a":-1,"b":80000000},"5":{"a":-1,"b":84000000},"6":{"a":105000000,"b":90000000},"7":{"a":115000000,"b":110000000},"8":{"a":165000000,"b":140000000},"9":{"a":-1,"b":190000000},"10":{"a":400000000,"b":380000000},"12":{"a":1350000000,"b":1200000000}},"/items/royal_fire_robe_top_refined":{"10":{"a":-1,"b":720000000}},"/items/royal_nature_robe_bottoms":{"0":{"a":78000000,"b":68000000},"5":{"a":78000000,"b":70000000},"7":{"a":96000000,"b":92000000},"8":{"a":145000000,"b":115000000},"10":{"a":370000000,"b":360000000},"12":{"a":-1,"b":1150000000}},"/items/royal_nature_robe_bottoms_refined":{"10":{"a":700000000,"b":660000000},"12":{"a":-1,"b":1450000000}},"/items/royal_nature_robe_top":{"0":{"a":90000000,"b":88000000},"5":{"a":94000000,"b":88000000},"6":{"a":100000000,"b":86000000},"7":{"a":115000000,"b":110000000},"8":{"a":160000000,"b":135000000},"9":{"a":255000000,"b":200000000},"10":{"a":410000000,"b":390000000},"12":{"a":1300000000,"b":1100000000}},"/items/royal_nature_robe_top_refined":{"10":{"a":760000000,"b":680000000},"12":{"a":-1,"b":1550000000}},"/items/royal_water_robe_bottoms":{"0":{"a":76000000,"b":68000000},"5":{"a":70000000,"b":64000000},"6":{"a":105000000,"b":64000000},"7":{"a":94000000,"b":92000000},"8":{"a":140000000,"b":110000000},"9":{"a":-1,"b":155000000},"10":{"a":370000000,"b":360000000}},"/items/royal_water_robe_bottoms_refined":{},"/items/royal_water_robe_top":{"0":{"a":90000000,"b":84000000},"5":{"a":96000000,"b":82000000},"6":{"a":105000000,"b":84000000},"7":{"a":-1,"b":110000000},"8":{"a":160000000,"b":140000000},"9":{"a":-1,"b":200000000},"10":{"a":400000000,"b":380000000},"12":{"a":1400000000,"b":-1}},"/items/royal_water_robe_top_refined":{"10":{"a":-1,"b":700000000},"12":{"a":-1,"b":1600000000}},"/items/scratch":{"0":{"a":3300,"b":3200}},"/items/shard_of_protection":{"0":{"a":60000,"b":58000}},"/items/shield_bash":{"0":{"a":48000,"b":47000}},"/items/shoebill_feather":{"0":{"a":110000,"b":105000}},"/items/shoebill_shoes":{"0":{"a":920000,"b":900000},"1":{"a":1100000,"b":110000},"3":{"a":980000,"b":105000},"4":{"a":1650000,"b":170000},"5":{"a":1350000,"b":1200000},"6":{"a":-1,"b":1400000},"7":{"a":2750000,"b":2300000},"8":{"a":8000000,"b":3500000},"9":{"a":8600000,"b":860000},"10":{"a":12000000,"b":10000000},"11":{"a":-1,"b":15000000},"12":{"a":39000000,"b":31000000},"14":{"a":150000000,"b":130000000},"15":{"a":-1,"b":490000}},"/items/sighted_bracers":{"0":{"a":1800000,"b":1700000},"1":{"a":-1,"b":105000},"2":{"a":1800000,"b":105000},"3":{"a":-1,"b":105000},"4":{"a":2000000,"b":105000},"5":{"a":1750000,"b":1000000},"6":{"a":1850000,"b":105000},"7":{"a":2350000,"b":225000},"8":{"a":2600000,"b":225000},"9":{"a":4900000,"b":520000},"10":{"a":5600000,"b":5400000},"11":{"a":14000000,"b":8000000},"12":{"a":31000000,"b":-1}},"/items/silencing_shot":{"0":{"a":96000,"b":94000}},"/items/silk_boots":{"0":{"a":76000,"b":50000},"1":{"a":84000,"b":-1},"2":{"a":125000,"b":-1},"5":{"a":500000,"b":100000},"6":{"a":480000,"b":-1}},"/items/silk_fabric":{"0":{"a":1800,"b":1750}},"/items/silk_gloves":{"0":{"a":68000,"b":66000},"1":{"a":96000,"b":-1},"2":{"a":130000,"b":-1},"3":{"a":220000,"b":-1},"5":{"a":340000,"b":120000},"6":{"a":560000,"b":8000},"7":{"a":2000000,"b":-1}},"/items/silk_hat":{"0":{"a":100000,"b":80000},"1":{"a":120000,"b":-1},"2":{"a":125000,"b":-1},"3":{"a":135000,"b":-1},"4":{"a":200000,"b":-1},"5":{"a":350000,"b":100000}},"/items/silk_robe_bottoms":{"0":{"a":200000,"b":185000},"3":{"a":340000,"b":-1},"5":{"a":500000,"b":170000}},"/items/silk_robe_top":{"0":{"a":210000,"b":200000},"2":{"a":260000,"b":-1},"3":{"a":270000,"b":-1},"5":{"a":500000,"b":230000},"6":{"a":2650000,"b":-1},"7":{"a":6600000,"b":-1}},"/items/sinister_chest_key":{"0":{"a":4100000,"b":4000000}},"/items/sinister_entry_key":{"0":{"a":500000,"b":490000}},"/items/sinister_essence":{"0":{"a":1200,"b":1150}},"/items/sinister_refinement_shard":{"0":{"a":2850000,"b":2800000}},"/items/smack":{"0":{"a":2800,"b":2700}},"/items/small_pouch":{"0":{"a":25000,"b":17500},"1":{"a":33000,"b":-1}},"/items/smoke_burst":{"0":{"a":76000,"b":74000}},"/items/snail_shell":{"0":{"a":9600,"b":9200}},"/items/snail_shell_helmet":{"0":{"a":32000,"b":29000},"1":{"a":62000,"b":-1},"2":{"a":96000,"b":-1},"3":{"a":145000,"b":-1},"4":{"a":960000,"b":-1},"5":{"a":1350000,"b":-1},"6":{"a":2900000,"b":-1},"7":{"a":2000000,"b":-1}},"/items/snake_fang":{"0":{"a":5600,"b":5400}},"/items/snake_fang_dirk":{"0":{"a":38000,"b":27000},"1":{"a":44000,"b":16500},"2":{"a":38000,"b":6400},"3":{"a":45000,"b":6600},"4":{"a":74000,"b":26500},"5":{"a":125000,"b":28000},"6":{"a":310000,"b":31000},"7":{"a":660000,"b":26500},"8":{"a":1150000,"b":68000},"9":{"a":1400000,"b":125000},"10":{"a":1400000,"b":200000},"11":{"a":7000000,"b":1000000},"12":{"a":13500000,"b":1200000},"13":{"a":21500000,"b":-1},"14":{"a":32000000,"b":2000000},"15":{"a":50000000,"b":8000000}},"/items/sorcerer_boots":{"0":{"a":800000,"b":780000},"1":{"a":-1,"b":780000},"2":{"a":-1,"b":780000},"3":{"a":-1,"b":780000},"4":{"a":1050000,"b":780000},"5":{"a":1350000,"b":1300000},"6":{"a":1900000,"b":1800000},"7":{"a":3300000,"b":3200000},"8":{"a":5800000,"b":5000000},"9":{"a":9800000,"b":8200000},"10":{"a":16500000,"b":15000000},"11":{"a":32000000,"b":23000000},"12":{"a":54000000,"b":52000000},"13":{"a":110000000,"b":80000000},"14":{"a":210000000,"b":205000000},"15":{"a":450000000,"b":380000000},"16":{"a":880000000,"b":-1}},"/items/sorcerer_essence":{"0":{"a":125,"b":120}},"/items/sorcerers_sole":{"0":{"a":170000,"b":165000}},"/items/soul_fragment":{"0":{"a":540000,"b":520000}},"/items/soul_hunter_crossbow":{"0":{"a":12000000,"b":9800000},"3":{"a":11000000,"b":-1},"5":{"a":12000000,"b":10000000},"6":{"a":13500000,"b":-1},"7":{"a":15500000,"b":14500000},"8":{"a":20500000,"b":-1},"10":{"a":43000000,"b":40000000}},"/items/spaceberry":{"0":{"a":240,"b":235}},"/items/spaceberry_cake":{"0":{"a":1800,"b":1750}},"/items/spaceberry_donut":{"0":{"a":1400,"b":1350}},"/items/spacia_coffee_bean":{"0":{"a":1100,"b":1050}},"/items/speed_aura":{"0":{"a":2500000,"b":2400000}},"/items/spike_shell":{"0":{"a":70000,"b":68000}},"/items/spiked_bulwark":{"0":{"a":11500000,"b":9800000},"1":{"a":-1,"b":8000000},"2":{"a":-1,"b":8000000},"3":{"a":-1,"b":8000000},"5":{"a":14500000,"b":10000000},"6":{"a":-1,"b":8400000},"7":{"a":25000000,"b":19500000},"8":{"a":24500000,"b":21000000},"10":{"a":-1,"b":42000000}},"/items/stalactite_shard":{"0":{"a":560000,"b":540000}},"/items/stalactite_spear":{"0":{"a":13000000,"b":9800000},"1":{"a":12000000,"b":-1},"3":{"a":15000000,"b":-1},"5":{"a":14000000,"b":12000000},"6":{"a":-1,"b":13000000},"7":{"a":19500000,"b":18000000},"8":{"a":28000000,"b":18000000},"10":{"a":74000000,"b":60000000},"14":{"a":-1,"b":500000}},"/items/stamina_coffee":{"0":{"a":680,"b":620}},"/items/star_fragment":{"0":{"a":13000,"b":12500}},"/items/star_fruit":{"0":{"a":540,"b":520}},"/items/star_fruit_gummy":{"0":{"a":1300,"b":1250}},"/items/star_fruit_yogurt":{"0":{"a":1750,"b":1700}},"/items/steady_shot":{"0":{"a":96000,"b":94000}},"/items/stone_key_fragment":{"0":{"a":1600000,"b":1550000}},"/items/strawberry":{"0":{"a":140,"b":135}},"/items/strawberry_cake":{"0":{"a":1100,"b":1000}},"/items/strawberry_donut":{"0":{"a":740,"b":720}},"/items/stunning_blow":{"0":{"a":96000,"b":94000}},"/items/sugar":{"0":{"a":12,"b":11}},"/items/sundering_crossbow":{"0":{"a":240000000,"b":225000000},"1":{"a":-1,"b":180000000},"2":{"a":-1,"b":185000000},"3":{"a":-1,"b":180000000},"4":{"a":-1,"b":180000000},"5":{"a":255000000,"b":235000000},"6":{"a":-1,"b":225000000},"7":{"a":295000000,"b":265000000},"8":{"a":-1,"b":300000000},"9":{"a":-1,"b":360000000},"10":{"a":620000000,"b":600000000},"11":{"a":-1,"b":760000000},"12":{"a":1800000000,"b":1300000000},"14":{"a":-1,"b":3000000000},"15":{"a":-1,"b":5000000}},"/items/sundering_crossbow_refined":{"0":{"a":-1,"b":5200000},"8":{"a":-1,"b":50000000},"10":{"a":-1,"b":1500000000},"12":{"a":-1,"b":1150000000},"13":{"a":-1,"b":5600000},"14":{"a":-1,"b":6000000},"15":{"a":-1,"b":5800000},"16":{"a":-1,"b":5600000},"20":{"a":-1,"b":5400000}},"/items/sundering_jewel":{"0":{"a":10500000,"b":10000000}},"/items/sunstone":{"0":{"a":520000,"b":500000}},"/items/super_alchemy_tea":{"0":{"a":4000,"b":3900}},"/items/super_attack_coffee":{"0":{"a":3700,"b":3600}},"/items/super_brewing_tea":{"0":{"a":3300,"b":3100}},"/items/super_cheesesmithing_tea":{"0":{"a":4100,"b":3900}},"/items/super_cooking_tea":{"0":{"a":3200,"b":2950}},"/items/super_crafting_tea":{"0":{"a":4400,"b":4000}},"/items/super_defense_coffee":{"0":{"a":3700,"b":3600}},"/items/super_enhancing_tea":{"0":{"a":4800,"b":4700}},"/items/super_foraging_tea":{"0":{"a":7600,"b":2650}},"/items/super_intelligence_coffee":{"0":{"a":2800,"b":2750}},"/items/super_magic_coffee":{"0":{"a":5000,"b":4900}},"/items/super_melee_coffee":{"0":{"a":4900,"b":4800}},"/items/super_milking_tea":{"0":{"a":2250,"b":1850}},"/items/super_ranged_coffee":{"0":{"a":4900,"b":4800}},"/items/super_stamina_coffee":{"0":{"a":2750,"b":2700}},"/items/super_tailoring_tea":{"0":{"a":4400,"b":4200}},"/items/super_woodcutting_tea":{"0":{"a":2700,"b":2500}},"/items/swamp_essence":{"0":{"a":50,"b":47}},"/items/sweep":{"0":{"a":33000,"b":32000}},"/items/swiftness_coffee":{"0":{"a":3000,"b":2950}},"/items/tailoring_essence":{"0":{"a":225,"b":215}},"/items/tailoring_tea":{"0":{"a":740,"b":700}},"/items/tailors_bottoms":{"0":{"a":200000000,"b":25000000},"5":{"a":235000000,"b":160000000},"7":{"a":240000000,"b":170000000},"8":{"a":275000000,"b":240000000},"10":{"a":420000000,"b":360000000},"12":{"a":-1,"b":660000000}},"/items/tailors_top":{"0":{"a":-1,"b":3500000},"3":{"a":175000000,"b":-1},"5":{"a":190000000,"b":160000000},"7":{"a":205000000,"b":180000000},"8":{"a":250000000,"b":8000000},"10":{"a":400000000,"b":330000000}},"/items/taunt":{"0":{"a":56000,"b":54000}},"/items/thread_of_expertise":{"0":{"a":10500000,"b":10000000}},"/items/tome_of_healing":{"0":{"a":38000,"b":37000},"1":{"a":39000,"b":24000},"2":{"a":40000,"b":24000},"3":{"a":41000,"b":25000},"4":{"a":43000,"b":29000},"5":{"a":56000,"b":48000},"6":{"a":84000,"b":68000},"7":{"a":170000,"b":150000},"8":{"a":380000,"b":330000},"10":{"a":1400000,"b":-1},"11":{"a":4700000,"b":-1},"12":{"a":8000000,"b":-1},"15":{"a":80000000,"b":-1},"19":{"a":2000000000,"b":-1}},"/items/tome_of_the_elements":{"0":{"a":2150000,"b":2100000},"1":{"a":-1,"b":1450000},"2":{"a":2200000,"b":1850000},"3":{"a":2500000,"b":1800000},"4":{"a":-1,"b":1650000},"5":{"a":2150000,"b":1050000},"6":{"a":2250000,"b":1800000},"7":{"a":2300000,"b":1950000},"8":{"a":2700000,"b":1600000},"9":{"a":3300000,"b":1750000},"10":{"a":5600000,"b":4800000},"11":{"a":11000000,"b":1050000},"12":{"a":25000000,"b":1100000},"15":{"a":300000000,"b":1250000}},"/items/toughness":{"0":{"a":56000,"b":54000}},"/items/toxic_pollen":{"0":{"a":220000,"b":215000}},"/items/treant_bark":{"0":{"a":30000,"b":29500}},"/items/treant_shield":{"0":{"a":140000,"b":135000},"3":{"a":210000,"b":-1},"4":{"a":170000,"b":-1},"5":{"a":190000,"b":160000},"6":{"a":-1,"b":150000},"7":{"a":1050000,"b":-1},"10":{"a":7400000,"b":-1}},"/items/turtle_shell":{"0":{"a":21500,"b":19000}},"/items/turtle_shell_body":{"0":{"a":80000,"b":78000},"2":{"a":100000,"b":-1},"3":{"a":215000,"b":-1},"4":{"a":220000,"b":-1},"5":{"a":160000,"b":-1}},"/items/turtle_shell_legs":{"0":{"a":62000,"b":50000},"3":{"a":490000,"b":-1},"5":{"a":820000,"b":-1}},"/items/twilight_essence":{"0":{"a":265,"b":260}},"/items/ultra_alchemy_tea":{"0":{"a":7400,"b":7000}},"/items/ultra_attack_coffee":{"0":{"a":10500,"b":10000}},"/items/ultra_brewing_tea":{"0":{"a":7000,"b":6800}},"/items/ultra_cheesesmithing_tea":{"0":{"a":8400,"b":8000}},"/items/ultra_cooking_tea":{"0":{"a":7600,"b":7000}},"/items/ultra_crafting_tea":{"0":{"a":8400,"b":8200}},"/items/ultra_defense_coffee":{"0":{"a":10500,"b":10000}},"/items/ultra_enhancing_tea":{"0":{"a":11000,"b":10500}},"/items/ultra_foraging_tea":{"0":{"a":6600,"b":6200}},"/items/ultra_intelligence_coffee":{"0":{"a":9000,"b":7200}},"/items/ultra_magic_coffee":{"0":{"a":12000,"b":11500}},"/items/ultra_melee_coffee":{"0":{"a":12000,"b":11500}},"/items/ultra_milking_tea":{"0":{"a":6200,"b":6000}},"/items/ultra_ranged_coffee":{"0":{"a":12000,"b":11500}},"/items/ultra_stamina_coffee":{"0":{"a":9400,"b":9200}},"/items/ultra_tailoring_tea":{"0":{"a":8200,"b":8000}},"/items/ultra_woodcutting_tea":{"0":{"a":6200,"b":5800}},"/items/umbral_boots":{"0":{"a":145000,"b":130000},"1":{"a":135000,"b":-1},"2":{"a":180000,"b":-1},"3":{"a":210000,"b":-1},"5":{"a":4700000,"b":320000},"7":{"a":50000000,"b":-1},"8":{"a":68000000,"b":-1}},"/items/umbral_bracers":{"0":{"a":240000,"b":235000},"1":{"a":300000,"b":-1},"2":{"a":300000,"b":-1},"3":{"a":380000,"b":-1},"4":{"a":1050000,"b":-1},"5":{"a":8800000,"b":-1},"10":{"a":25000000,"b":15000000}},"/items/umbral_chaps":{"0":{"a":400000,"b":380000},"1":{"a":700000,"b":-1},"2":{"a":1200000,"b":-1},"3":{"a":1950000,"b":-1},"4":{"a":2500000,"b":-1},"5":{"a":3800000,"b":-1},"6":{"a":6200000,"b":-1}},"/items/umbral_hide":{"0":{"a":240,"b":235}},"/items/umbral_hood":{"0":{"a":180000,"b":175000},"2":{"a":290000,"b":-1},"3":{"a":330000,"b":-1},"4":{"a":600000,"b":-1},"5":{"a":820000,"b":205000},"6":{"a":5800000,"b":-1}},"/items/umbral_leather":{"0":{"a":2050,"b":2000}},"/items/umbral_tunic":{"0":{"a":460000,"b":450000},"2":{"a":90000,"b":-1},"3":{"a":960000,"b":-1},"5":{"a":4000000,"b":700000}},"/items/vampire_fang":{"0":{"a":560000,"b":540000}},"/items/vampire_fang_dirk":{"0":{"a":12000000,"b":9800000},"5":{"a":12500000,"b":10500000},"6":{"a":16000000,"b":-1},"7":{"a":18000000,"b":16000000},"8":{"a":29500000,"b":22000000},"9":{"a":-1,"b":20000000},"10":{"a":58000000,"b":48000000}},"/items/vampiric_bow":{"0":{"a":13000000,"b":10000000},"2":{"a":16500000,"b":-1},"3":{"a":21500000,"b":-1},"4":{"a":20500000,"b":-1},"5":{"a":26000000,"b":-1},"8":{"a":24000000,"b":-1},"10":{"a":80000000,"b":-1}},"/items/vampirism":{"0":{"a":68000,"b":66000}},"/items/verdant_alembic":{"0":{"a":20000,"b":15500},"2":{"a":38000,"b":-1}},"/items/verdant_boots":{"0":{"a":12000,"b":11500},"1":{"a":68000,"b":-1}},"/items/verdant_brush":{"0":{"a":18500,"b":9800},"1":{"a":35000,"b":-1},"2":{"a":66000,"b":-1},"3":{"a":68000,"b":-1},"4":{"a":74000,"b":-1}},"/items/verdant_buckler":{"0":{"a":28000,"b":8600},"1":{"a":22500,"b":-1},"3":{"a":100000,"b":-1},"4":{"a":120000,"b":-1},"5":{"a":390000,"b":-1},"6":{"a":640000,"b":-1},"7":{"a":780000,"b":-1}},"/items/verdant_bulwark":{"0":{"a":23500,"b":18500},"2":{"a":20000,"b":-1},"3":{"a":10000000,"b":-1}},"/items/verdant_cheese":{"0":{"a":660,"b":640}},"/items/verdant_chisel":{"0":{"a":18500,"b":14500}},"/items/verdant_enhancer":{"0":{"a":19000,"b":16000},"2":{"a":25500,"b":-1},"4":{"a":68000,"b":-1},"5":{"a":135000,"b":-1}},"/items/verdant_gauntlets":{"0":{"a":12000,"b":11500},"1":{"a":98000,"b":-1},"2":{"a":20000,"b":-1},"5":{"a":80000,"b":-1}},"/items/verdant_hammer":{"0":{"a":19500,"b":15500}},"/items/verdant_hatchet":{"0":{"a":17500,"b":9800},"4":{"a":70000,"b":-1}},"/items/verdant_helmet":{"0":{"a":15500,"b":14000},"2":{"a":100000,"b":-1}},"/items/verdant_mace":{"0":{"a":20500,"b":19500},"1":{"a":-1,"b":740},"4":{"a":17000,"b":720},"5":{"a":300000,"b":-1}},"/items/verdant_milk":{"0":{"a":135,"b":130}},"/items/verdant_needle":{"0":{"a":18000,"b":16500}},"/items/verdant_plate_body":{"0":{"a":23500,"b":21500}},"/items/verdant_plate_legs":{"0":{"a":19500,"b":18500},"2":{"a":25000000,"b":-1},"5":{"a":1100000,"b":-1}},"/items/verdant_pot":{"0":{"a":20000,"b":18000},"1":{"a":160000,"b":-1},"2":{"a":300000,"b":-1}},"/items/verdant_shears":{"0":{"a":20500,"b":16500},"1":{"a":58000,"b":-1}},"/items/verdant_spatula":{"0":{"a":20000,"b":10000},"3":{"a":560000,"b":560}},"/items/verdant_spear":{"0":{"a":20500,"b":19500},"1":{"a":50000,"b":-1},"2":{"a":50000,"b":-1},"3":{"a":170000,"b":-1},"5":{"a":125000,"b":-1}},"/items/verdant_sword":{"0":{"a":20500,"b":19000},"1":{"a":5600000,"b":-1},"2":{"a":40000,"b":-1},"3":{"a":300000,"b":-1},"4":{"a":200000,"b":-1},"5":{"a":100000,"b":-1}},"/items/vision_helmet":{"0":{"a":520000,"b":500000},"1":{"a":600000,"b":-1},"3":{"a":640000,"b":-1},"4":{"a":1050000,"b":105000},"5":{"a":1250000,"b":160000},"6":{"a":1500000,"b":300000},"7":{"a":3000000,"b":420000},"8":{"a":7000000,"b":1550000},"9":{"a":-1,"b":2500000}},"/items/vision_shield":{"0":{"a":1700000,"b":1600000},"2":{"a":-1,"b":1600000},"4":{"a":-1,"b":100000},"5":{"a":3000000,"b":100000},"6":{"a":-1,"b":100000},"7":{"a":-1,"b":100000},"8":{"a":7800000,"b":100000}},"/items/watchful_relic":{"0":{"a":7600000,"b":7200000},"3":{"a":-1,"b":3100000},"5":{"a":10000000,"b":-1},"7":{"a":12000000,"b":1000000},"8":{"a":16000000,"b":12000000},"9":{"a":-1,"b":500000},"10":{"a":-1,"b":1000000}},"/items/water_strike":{"0":{"a":7600,"b":7400}},"/items/werewolf_claw":{"0":{"a":560000,"b":540000}},"/items/werewolf_slasher":{"0":{"a":15500000,"b":10000000},"5":{"a":13500000,"b":11000000},"6":{"a":20000000,"b":11000000},"7":{"a":22000000,"b":16000000},"8":{"a":30000000,"b":25000000},"9":{"a":-1,"b":10000000},"10":{"a":70000000,"b":50000000},"15":{"a":-1,"b":640000000}},"/items/wheat":{"0":{"a":62,"b":60}},"/items/white_key_fragment":{"0":{"a":980000,"b":960000}},"/items/wisdom_coffee":{"0":{"a":1800,"b":1750}},"/items/wisdom_tea":{"0":{"a":980,"b":960}},"/items/wizard_necklace":{"0":{"a":12500000,"b":10500000},"1":{"a":15000000,"b":-1},"2":{"a":21500000,"b":15000000},"3":{"a":26000000,"b":23500000},"4":{"a":54000000,"b":47000000},"5":{"a":105000000,"b":92000000},"10":{"a":-1,"b":280000000}},"/items/woodcutting_essence":{"0":{"a":260,"b":255}},"/items/woodcutting_tea":{"0":{"a":720,"b":560}},"/items/wooden_bow":{"0":{"a":5000,"b":4900},"1":{"a":88000,"b":-1},"2":{"a":150000,"b":-1},"3":{"a":100000,"b":-1},"4":{"a":68000,"b":-1},"5":{"a":250000,"b":-1},"6":{"a":500000000,"b":-1},"20":{"a":-1,"b":5000}},"/items/wooden_crossbow":{"0":{"a":4900,"b":4100},"1":{"a":9200,"b":5000},"2":{"a":20000,"b":9400},"4":{"a":580000,"b":-1},"5":{"a":160000,"b":-1}},"/items/wooden_fire_staff":{"0":{"a":5200,"b":4700},"2":{"a":40000,"b":-1},"4":{"a":14500000,"b":-1}},"/items/wooden_nature_staff":{"0":{"a":5200,"b":4600},"1":{"a":30000,"b":-1},"2":{"a":84000,"b":-1},"3":{"a":98000,"b":-1},"20":{"a":-1,"b":145}},"/items/wooden_shield":{"0":{"a":3900,"b":3400},"1":{"a":10500000,"b":-1},"2":{"a":92000000,"b":-1},"7":{"a":880000,"b":-1},"10":{"a":-1,"b":3100}},"/items/wooden_water_staff":{"0":{"a":6800,"b":4700},"1":{"a":215000,"b":-1},"4":{"a":280000,"b":-1}},"/items/yogurt":{"0":{"a":350,"b":270}}},"timestamp":1760432846}`;

    // 天價賣單門檻：正常物品的賣價最多約是收購價的 180 倍、商店價的 7000 倍（2026-12-30 全市場），留足夠空間才不會誤殺冷門貨
    const MAX_ASK_TO_BID_RATIO = 1000;
    const MAX_ASK_TO_VENDOR_PRICE_RATIO = 50000;

    let isUsingExpiredMarketJson = false;
    let reasonForUsingExpiredMarketJson = "";

    let initData_characterSkills = null;
    let initData_characterItems = null;
    let initData_combatAbilities = null;
    let initData_characterHouseRoomMap = null;
    let initData_noncombatStats = null;
    let initData_actionTypeDrinkSlotsMap = null;
    let initData_actionDetailMap = null;
    let initData_levelExperienceTable = null;
    let initData_itemDetailMap = null;
    let initData_actionCategoryDetailMap = null;
    let initData_abilityDetailMap = null;
    let initData_openableLootDropMap = null;
    let initData_characterAbilities = null;
    let initData_myMarketListings = null;
    let currentCharacterId = "";

    // 本地移植功能（檔案最後面）共用的狀態：放在這裡，確保收到任何遊戲訊息前就已宣告
    const localFeatureClasses = [];
    let latestParsedMessage = null;
    let localFeatureClientDataCache = null;
    let latestInitCharacterData = null;
    let isLocalFeatureDomChangeScheduled = false;

    let currentActionsHridList = [];
    let currentEquipmentMap = {};

    // localStorageUtil 由 Steam 版外掛腳本提供；網頁版沒有它，缺少防護會直接 ReferenceError 讓整個腳本停擺
    if (localStorage.getItem("initClientData") && typeof localStorageUtil !== "undefined") {
        const obj = localStorageUtil.getInitClientData();
        GM_setValue("init_client_data", JSON.stringify(obj));

        initData_actionDetailMap = obj.actionDetailMap;
        initData_levelExperienceTable = obj.levelExperienceTable;
        initData_itemDetailMap = obj.itemDetailMap;
        initData_actionCategoryDetailMap = obj.actionCategoryDetailMap;
        initData_abilityDetailMap = obj.abilityDetailMap;
        initData_openableLootDropMap = obj.openableLootDropMap;

        for (const [key, value] of Object.entries(initData_itemDetailMap)) {
            itemEnNameToHridMap[value.name] = key;
        }
    }

    hookWS();

    const currentApiVersion = 3; // 3：舊快取可能存著還沒濾掉的天價賣單
    const ApiVersion = localStorage.getItem("MWITools_marketAPI_ApiVersion");
    if (!ApiVersion || parseInt(ApiVersion) < currentApiVersion) {
        console.log("Clearing API cache due to ApiVersion update");
        localStorage.setItem("MWITools_marketAPI_timestamp", JSON.stringify(0));
        localStorage.setItem("MWITools_marketAPI_json", JSON.stringify(null));
        localStorage.setItem("MWITools_marketAPI_ApiVersion", JSON.stringify(currentApiVersion));
    }
    fetchMarketJSON(true);

    function hookWS() {
        const dataProperty = Object.getOwnPropertyDescriptor(MessageEvent.prototype, "data");
        const oriGet = dataProperty.get;

        dataProperty.get = hookedGet;
        Object.defineProperty(MessageEvent.prototype, "data", dataProperty);

        function hookedGet() {
            const socket = this.currentTarget;
            if (!(socket instanceof WebSocket)) {
                return oriGet.call(this);
            }
            if (
                socket.url.indexOf("api.milkywayidle.com/ws") <= -1 &&
                socket.url.indexOf("api-test.milkywayidle.com/ws") <= -1 &&
                socket.url.indexOf("api.milkywayidlecn.com/ws") <= -1 &&
                socket.url.indexOf("api-test.milkywayidlecn.com/ws") <= -1
            ) {
                return oriGet.call(this);
            }

            const message = oriGet.call(this);
            // 自身處理出錯時要保底回傳原始訊息，避免例外沿著 getter 鏈炸掉遊戲本身的收訊
            try {
                Object.defineProperty(this, "data", { value: message }); // Anti-loop
                return handleMessage(message);
            } catch (error) {
                console.error("MWITools handleMessage error:", error);
                return message;
            } finally {
                dispatchLatestMessageToLocalFeatures();
            }
        }
    }

    function handleMessage(message) {
        let obj = JSON.parse(message);
        latestParsedMessage = obj;
        if (obj && obj.type === "init_character_data") {
            console.log(obj);
            GM_setValue("init_character_data", message);

            initData_characterSkills = obj.characterSkills;
            initData_characterItems = obj.characterItems;
            initData_characterHouseRoomMap = obj.characterHouseRoomMap;
            initData_noncombatStats = obj.noncombatStats;
            initData_actionTypeDrinkSlotsMap = obj.actionTypeDrinkSlotsMap;
            initData_characterAbilities = obj.characterAbilities;
            initData_myMarketListings = obj.myMarketListings;
            currentCharacterId = String(obj.character?.id ?? "");
            initData_combatAbilities = obj.combatUnit.combatAbilities;
            currentActionsHridList = [...obj.characterActions];
            if (settingsMap.totalActionTime.isTrue) {
                showTotalActionTime();
            }
            waitForActionPanelParent();
            if (settingsMap.skillbook.isTrue) {
                waitForItemDict();
            }
            if (settingsMap.ThirdPartyLinks.isTrue) {
                add3rdPartyLinks();
            }
            if (settingsMap.networth.isTrue) {
                calculateNetworth();
            }
            for (const item of obj.characterItems) {
                if (item.itemLocationHrid !== "/item_locations/inventory") {
                    currentEquipmentMap[item.itemLocationHrid] = item;
                }
            }
            if (settingsMap.checkEquipment.isTrue) {
                checkEquipment();
            }
            if (settingsMap.notifiEmptyAction.isTrue) {
                notificate();
            }
            if (settingsMap.fillMarketOrderPrice.isTrue) {
                waitForMarketOrders();
            }
        } else if (obj && obj.type === "init_client_data") {
            console.log(obj);
            GM_setValue("init_client_data", message);

            initData_actionDetailMap = obj.actionDetailMap;
            initData_levelExperienceTable = obj.levelExperienceTable;
            initData_itemDetailMap = obj.itemDetailMap;
            initData_actionCategoryDetailMap = obj.actionCategoryDetailMap;
            initData_abilityDetailMap = obj.abilityDetailMap;
            initData_openableLootDropMap = obj.openableLootDropMap;

            for (const [key, value] of Object.entries(initData_itemDetailMap)) {
                itemEnNameToHridMap[value.name] = key;
            }
        } else if (obj && obj.type === "actions_updated") {
            // 與遊戲本身一致：已完成的移除；未完成的依 id 取代（避免同一行動被重複 push），
            // 再依「隊伍行動優先、其次 ordinal」排序，確保 [0] 是真正正在執行的行動
            for (const action of obj.endCharacterActions) {
                if (action.isDone === false) {
                    const idx = currentActionsHridList.findIndex((o) => o.id === action.id);
                    if (idx >= 0) {
                        currentActionsHridList[idx] = action;
                    } else {
                        currentActionsHridList.push(action);
                    }
                } else {
                    currentActionsHridList = currentActionsHridList.filter((o) => {
                        return o.id !== action.id;
                    });
                }
            }
            currentActionsHridList.sort((a, b) => {
                if (a.partyID && !b.partyID) return -1;
                if (!a.partyID && b.partyID) return 1;
                return (a.ordinal || 0) - (b.ordinal || 0);
            });
            if (settingsMap.checkEquipment.isTrue) {
                checkEquipment();
            }
            if (settingsMap.notifiEmptyAction.isTrue) {
                setTimeout(notificate, 1000);
            }
            if (settingsMap.showDamage.isTrue) {
                if (currentActionsHridList.length === 0 || !currentActionsHridList[0].actionHrid.startsWith("/actions/combat/")) {
                    // Clear damage statistics panel
                    players = [];
                    monsters = [];
                    monstersHP = [];
                    playersMP = [];
                    startTime = null;
                    endTime = null;
                    totalDuration = 0;
                    totalDamage = new Array(players.length).fill(0);
                    monsterCounts = {};
                    monsterEvasion = {};
                    monsterHrids = {};
                }
            }
        } else if (obj && obj.type === "action_completed") {
            // 動作的產出與消耗是放在 action_completed 的 endCharacterItems（絕對數量，跟 items_updated 同規則），
            // 不合併的話資產快照與庫存數會一直停在登入當下
            if (Array.isArray(obj.endCharacterItems) && obj.endCharacterItems.length > 0) {
                initData_characterItems = mergeCharacterItems(initData_characterItems, obj.endCharacterItems);
                isAssetSnapshotDirty = true;
            }
            applyAbilityUpdates(obj.endCharacterAbilities);
            const action = obj.endCharacterAction;
            if (action.isDone === false) {
                for (const a of currentActionsHridList) {
                    if (a.id === action.id) {
                        a.currentCount = action.currentCount;
                    }
                }
            }
        } else if (obj && obj.type === "battle_unit_fetched") {
            if (settingsMap.battlePanel.isTrue) {
                handleBattleSummary(obj);
            }
        } else if (obj && obj.type === "character_stats_updated") {
            if (obj.noncombatStats) initData_noncombatStats = obj.noncombatStats;
        } else if (obj && obj.type === "house_rooms_updated" && obj.characterHouseRoomMap) {
            initData_characterHouseRoomMap = obj.characterHouseRoomMap;
            markFixedAssetsChanged();
        } else if (obj && obj.type === "abilities_updated") {
            applyAbilityUpdates(obj.endCharacterAbilities);
        } else if (obj && obj.type === "items_updated" && obj.endCharacterItems) {
            initData_characterItems = mergeCharacterItems(initData_characterItems, obj.endCharacterItems);
            isAssetSnapshotDirty = true;
            for (const item of obj.endCharacterItems) {
                if (item.itemLocationHrid !== "/item_locations/inventory") {
                    if (item.count === 0) {
                        currentEquipmentMap[item.itemLocationHrid] = null;
                    } else {
                        currentEquipmentMap[item.itemLocationHrid] = item;
                    }
                }
            }
            if (settingsMap.checkEquipment.isTrue) {
                checkEquipment();
            }
        } else if (obj && obj.type === "market_listings_updated" && obj.endMarketListings) {
            initData_myMarketListings = mergeMarketListings(initData_myMarketListings, obj.endMarketListings);
            isAssetSnapshotDirty = true;
        } else if (obj && obj.type === "new_battle") {
            GM_setValue("new_battle", message); // This is the only place to get other party members' equipted consumables.

            if (settingsMap.showDamage.isTrue) {
                if (startTime && endTime) {
                    totalDuration += (endTime - startTime) / 1000;
                }
                startTime = Date.now();
                endTime = null;
                monstersHP = obj.monsters.map((monster) => monster.currentHitpoints);
                playersMP = obj.players.map((player) => player.currentManapoints);
                if (!players || players.length === 0) {
                    players = obj.players;
                }
                const playerIndices = Object.keys(players);
                playerIndices.forEach((userIndex) => {
                    players[userIndex].currentAction = players[userIndex].preparingAbilityHrid
                        ? players[userIndex].preparingAbilityHrid
                        : players[userIndex].isPreparingAutoAttack
                            ? "auto"
                            : "idle";
                });
                monsters = obj.monsters;
                if (!totalDamage.length) {
                    totalDamage = new Array(players.length).fill(0);
                }
                // Accumulate monster counts and store evasion ratings by combat style
                obj.monsters.forEach((monster) => {
                    const name = monster.name;
                    monsterHrids[name] = monster.hrid;
                    monsterCounts[name] = (monsterCounts[name] || 0) + 1;
                    if (!monsterEvasion[name]) {
                        monsterEvasion[name] = {};
                    }
                    players.forEach((player) => {
                        if (player.combatDetails && player.combatDetails.combatStats.combatStyleHrids) {
                            player.combatDetails.combatStats.combatStyleHrids.forEach((styleHrid) => {
                                const style = styleHrid.split("/").pop(); // Get the combat style (e.g., "ranged")
                                const evasionRating = monster.combatDetails[`${style}EvasionRating`];
                                monsterEvasion[name][player.name + "-" + style] = evasionRating;
                            });
                        }
                    });
                });
            }
        } else if (obj && obj.type === "profile_shared") {
            let profileExportListString = GM_getValue("profile_export_list", null);
            let profileExportList = null;
            // Remove invalid
            // GM_setValue("profile_export_list", JSON.stringify(new Array())); // Remove stored profiles. Only for testing.
            if (profileExportListString) {
                profileExportList = JSON.parse(profileExportListString);
                if (!profileExportList || !profileExportList.filter) {
                    console.error("Found invalid profileExportList in store. profileExportList cleared.");
                    GM_setValue("profile_export_list", JSON.stringify(new Array()));
                }
            } else {
                GM_setValue("profile_export_list", JSON.stringify(new Array()));
            }

            obj.characterID = obj.profile.characterSkills[0].characterID;
            obj.characterName = obj.profile.sharableCharacter.name;
            obj.timestamp = Date.now();

            profileExportListString = GM_getValue("profile_export_list", null) || JSON.stringify(new Array());
            profileExportList = JSON.parse(profileExportListString);
            profileExportList = profileExportList.filter((item) => item.characterID !== obj.characterID);
            profileExportList.unshift(obj);
            if (profileExportList.length > 20) {
                profileExportList.pop();
            }
            // console.log(profileExportList);
            GM_setValue("profile_export_list", JSON.stringify(profileExportList));

            addExportButton(obj);

            if (settingsMap.profileBuildScore.isTrue) {
                showBuildScoreOnProfile(obj);
            }
        } else if (obj && obj.type === "battle_updated" && monstersHP.length) {
            if (settingsMap.showDamage.isTrue) {
                const mMap = obj.mMap;
                const pMap = obj.pMap;
                const playerIndices = Object.keys(obj.pMap);

                // Decide which player cast a spell by MP decrease.
                let castPlayer = -1;
                playerIndices.forEach((userIndex) => {
                    if (pMap[userIndex].cMP < playersMP[userIndex]) {
                        castPlayer = userIndex;
                    }
                    playersMP[userIndex] = pMap[userIndex].cMP;
                });

                monstersHP.forEach((mHP, mIndex) => {
                    const monster = mMap[mIndex];
                    if (monster) {
                        const hpDiff = mHP - monster.cHP;
                        monstersHP[mIndex] = monster.cHP;
                        if (hpDiff > 0) {
                            if (playerIndices.length > 1) {
                                // Damage is resulted by ManaSpring or Bloom from one of the players.
                                playerIndices.forEach((userIndex) => {
                                    if (userIndex === castPlayer) {
                                        if (!players[userIndex].damageMap) {
                                            players[userIndex].damageMap = new Map();
                                        }
                                        players[userIndex].damageMap.set(
                                            players[userIndex].currentAction,
                                            players[userIndex].damageMap.has(players[userIndex].currentAction)
                                                ? players[userIndex].damageMap.get(players[userIndex].currentAction) + hpDiff
                                                : hpDiff
                                        );
                                        totalDamage[userIndex] += hpDiff;
                                    }
                                });
                            } else {
                                if (!players[playerIndices[0]].damageMap) {
                                    players[playerIndices[0]].damageMap = new Map();
                                }
                                players[playerIndices[0]].damageMap.set(
                                    players[playerIndices[0]].currentAction,
                                    players[playerIndices[0]].damageMap.has(players[playerIndices[0]].currentAction)
                                        ? players[playerIndices[0]].damageMap.get(players[playerIndices[0]].currentAction) + hpDiff
                                        : hpDiff
                                );
                                totalDamage[playerIndices[0]] += hpDiff;
                            }
                        }
                    }
                });

                playerIndices.forEach((userIndex) => {
                    players[userIndex].currentAction = pMap[userIndex].abilityHrid
                        ? pMap[userIndex].abilityHrid
                        : pMap[userIndex].isAutoAtk
                            ? "auto"
                            : "idle";
                });
                endTime = Date.now();
                updateStatisticsPanel();
            }
        }
        return message;
    }

    /* 计算Networth */
    // 不可交易的綁定道具，市場本來就查不到價格，計為 0 元即可，不用印 log 洗版
    const NON_TRADEABLE_ITEM_HRIDS = new Set([
        "/items/culinary_cape",
        "/items/chance_cape",
        "/items/gatherer_cape",
        "/items/task_crystal",
        "/items/labyrinth_token",
    ]);

    // 優先用遊戲物品資料的 isTradable 旗標判斷（印記、公會幣、代幣等都涵蓋），
    // 不用逐一維護硬編碼清單；上面的清單保留作為資料未載入時的後備。
    // 注意：不可交易物品的 isTradable 可能是 false 也可能整個欄位不存在，所以用非 truthy 判斷
    function isUntradableItem(itemHrid) {
        const itemDetail = initData_itemDetailMap?.[itemHrid];
        if (itemDetail) {
            return !itemDetail.isTradable;
        }
        return NON_TRADEABLE_ITEM_HRIDS.has(itemHrid);
    }

    /* 每日資產盈虧（參考 MWITools 26.x 的 assetHistory 精簡改寫） */
    // 每個角色每天存一筆「當天最後一次」的總資產，跟前一個有紀錄的日子比較算盈虧
    const ASSET_HISTORY_STORAGE_KEY = "MWITools_assetHistory_v1";
    const ASSET_HISTORY_DISPLAY_DAYS = 14;
    const ASSET_SNAPSHOT_REFRESH_INTERVAL_MS = 5 * 60 * 1000;
    const DUNGEON_TOKEN_HRIDS = ["/items/chimerical_token", "/items/sinister_token", "/items/enchanted_token", "/items/pirate_token", "/items/constellation_token"];
    const TASK_TOKEN_HRID = "/items/task_token";
    let lastFixedAssetValues = null; // 房子/技能書很少變：登入、升級、跨日時才算，其餘定時刷新沿用
    let isFixedAssetDirty = false;
    let assetTokenUnitValues = {};
    let lastAssetSnapshotDayKey = null;
    let isAssetSnapshotDirty = false;
    let isAssetSnapshotRefreshing = false;
    let assetSnapshotTimer = null;
    const FIXED_ASSET_REFRESH_DELAY_MS = 3000;
    let fixedAssetRefreshTimer = null;
    let isAssetHistoryExpanded = false;

    function padTwoDigits(value) {
        return String(value).padStart(2, "0");
    }

    // 本機日期 YYYY-MM-DD（盈虧以本機的一天為單位）
    function getAssetHistoryDayKey(date) {
        return `${date.getFullYear()}-${padTwoDigits(date.getMonth() + 1)}-${padTwoDigits(date.getDate())}`;
    }

    function getAssetHistoryDayGap(fromDayKey, toDayKey) {
        const [fromYear, fromMonth, fromDay] = fromDayKey.split("-").map(Number);
        const [toYear, toMonth, toDay] = toDayKey.split("-").map(Number);
        return Math.round((Date.UTC(toYear, toMonth - 1, toDay) - Date.UTC(fromYear, fromMonth - 1, fromDay)) / 86400000);
    }

    // 物品的唯一鍵：遊戲用 hash（角色::位置::物品::強化等級）
    function getCharacterItemKey(item) {
        return item.hash || `${item.itemLocationHrid}::${item.itemHrid}::${item.enhancementLevel || 0}`;
    }

    // 照遊戲規則合併物品增量：同一鍵取代，數量 0 代表移除
    function mergeCharacterItems(characterItems, updatedItems) {
        const itemMap = new Map();
        for (const item of characterItems || []) {
            itemMap.set(getCharacterItemKey(item), item);
        }
        for (const item of updatedItems || []) {
            if (!item?.itemHrid) {
                continue;
            }
            if (item.count === 0) {
                itemMap.delete(getCharacterItemKey(item));
            } else {
                itemMap.set(getCharacterItemKey(item), item);
            }
        }
        return [...itemMap.values()];
    }

    // 照遊戲規則合併技能增量：同一個技能取代，新學的加入
    function mergeCharacterAbilities(characterAbilities, updatedAbilities) {
        const abilityMap = new Map();
        for (const ability of [...(characterAbilities || []), ...(updatedAbilities || [])]) {
            abilityMap.set(ability.abilityHrid, ability);
        }
        return [...abilityMap.values()];
    }

    // 技能書估價只看等級：新學或升級才需要重算（戰鬥中每次只漲經驗不算）
    function hasAbilityLevelChange(characterAbilities, updatedAbilities) {
        const levelMap = new Map((characterAbilities || []).map((ability) => [ability.abilityHrid, ability.level]));
        return (updatedAbilities || []).some((ability) => levelMap.get(ability.abilityHrid) !== ability.level);
    }

    function applyAbilityUpdates(updatedAbilities) {
        if (!Array.isArray(updatedAbilities) || updatedAbilities.length === 0) {
            return;
        }
        const isLevelChanged = hasAbilityLevelChange(initData_characterAbilities, updatedAbilities);
        initData_characterAbilities = mergeCharacterAbilities(initData_characterAbilities, updatedAbilities);
        if (isLevelChanged) {
            markFixedAssetsChanged();
        }
    }

    // 房子/技能升級：等幾秒讓同一次操作的扣料訊息也到齊再重算，免得只看到其中一邊
    function markFixedAssetsChanged() {
        isFixedAssetDirty = true;
        clearTimeout(fixedAssetRefreshTimer);
        fixedAssetRefreshTimer = setTimeout(refreshAssetSnapshotIfNeeded, FIXED_ASSET_REFRESH_DELAY_MS);
    }

    // 照遊戲規則合併市場掛單：進行中或還有未領取的留著，其餘移除
    function mergeMarketListings(marketListings, updatedListings) {
        const listingMap = new Map();
        for (const listing of marketListings || []) {
            listingMap.set(listing.id, listing);
        }
        for (const listing of updatedListings || []) {
            if (listing?.id === undefined) {
                continue;
            }
            const isKept = listing.status === "/market_listing_status/active" || listing.unclaimedItemCount > 0 || listing.unclaimedCoinCount > 0;
            if (isKept) {
                listingMap.set(listing.id, listing);
            } else {
                listingMap.delete(listing.id);
            }
        }
        return [...listingMap.values()];
    }

    function getMarketFairPrice(marketAPIJson, itemHrid) {
        const marketPrices = marketAPIJson?.marketData?.[itemHrid];
        if (!marketPrices?.[0]) {
            return 0;
        }
        const price = getWeightedMarketPrice(marketPrices);
        return price > 0 ? price : 0;
    }

    // 商店品項的標價：一般商店是 costs 陣列，任務商店是單一 cost
    function getShopItemCosts(shopItem) {
        if (Array.isArray(shopItem?.costs)) {
            return shopItem.costs;
        }
        return shopItem?.cost ? [shopItem.cost] : [];
    }

    // 代幣估價：商店裡「只用這種代幣標價」的品項，取「品項市價 ÷ 代幣數」最高者；換不到可交易品項就是 0
    function getShopCurrencyValue(currencyItemHrid, shopItemDetailMaps, marketAPIJson) {
        let bestValue = 0;
        for (const shopItemDetailMap of shopItemDetailMaps || []) {
            for (const shopItem of Object.values(shopItemDetailMap || {})) {
                const costs = getShopItemCosts(shopItem);
                if (costs.length !== 1 || costs[0]?.itemHrid !== currencyItemHrid || !(costs[0].count > 0)) {
                    continue;
                }
                const rewardCount = shopItem.count > 0 ? shopItem.count : 1;
                const rewardPrice = getMarketFairPrice(marketAPIJson, shopItem.itemHrid);
                if (rewardPrice > 0) {
                    bestValue = Math.max(bestValue, (rewardPrice * rewardCount) / costs[0].count);
                }
            }
        }
        return bestValue;
    }

    // 牛鈴與代幣（依設定計入）：牛鈴以 10 個牛鈴袋 ÷ 10 估價
    function computeOptionalAssetValues(characterItems, tokenUnitValues, cowbellUnitValue) {
        let cowbells = 0;
        let tokens = 0;
        for (const item of characterItems || []) {
            if (item.itemLocationHrid !== "/item_locations/inventory") {
                continue;
            }
            if (item.itemHrid === "/items/cowbell") {
                cowbells += item.count * cowbellUnitValue;
            } else if (tokenUnitValues?.[item.itemHrid] > 0) {
                tokens += item.count * tokenUnitValues[item.itemHrid];
            }
        }
        return { cowbells, tokens };
    }

    // 總資產 = 流動資產（高低價平均）+ 牛鈴/代幣 + 房子 + 技能書，跟「總NetWorth」同一套算法
    function buildAssetSnapshot(liquidValues, optionalValues, fixedValues, recordedAt) {
        const equipment = (liquidValues.equippedAsk + liquidValues.equippedBid) / 2;
        const inventory = (liquidValues.inventoryAsk + liquidValues.inventoryBid) / 2 + optionalValues.cowbells;
        const marketListings = (liquidValues.listingsAsk + liquidValues.listingsBid) / 2;
        const total = equipment + inventory + marketListings + optionalValues.tokens + fixedValues.houses + fixedValues.abilities;
        return {
            recordedAt,
            total,
            equipment,
            inventory,
            cowbells: optionalValues.cowbells,
            marketListings,
            tokens: optionalValues.tokens,
            houses: fixedValues.houses,
            abilities: fixedValues.abilities,
        };
    }

    // 同一天只留最後一筆；回傳新物件，不改動傳入的紀錄
    function recordAssetSnapshot(history, characterId, dayKey, snapshot) {
        const roles = { ...(history?.roles || {}) };
        const role = roles[characterId] || { days: {} };
        roles[characterId] = { ...role, days: { ...role.days, [dayKey]: snapshot } };
        return { version: 1, roles };
    }

    // 今天跟「前一個有紀錄的日子」比較（中間沒開遊戲的日子會跳過）
    function getAssetDailyChange(days, dayKey) {
        const today = days?.[dayKey];
        if (!Number.isFinite(today?.total)) {
            return null;
        }
        const previousDayKeys = Object.keys(days)
            .filter((key) => key < dayKey && Number.isFinite(days[key]?.total))
            .sort();
        if (previousDayKeys.length === 0) {
            return null;
        }
        const previousDayKey = previousDayKeys[previousDayKeys.length - 1];
        return {
            previousDayKey,
            gapDays: getAssetHistoryDayGap(previousDayKey, dayKey),
            change: today.total - days[previousDayKey].total,
            previousTotal: days[previousDayKey].total,
        };
    }

    // 今日盈虧拆成各分項的增減（只列有變動的，變動大的在前）；任一天缺分項就回傳空陣列
    function getAssetChangeBreakdown(days, dayKey, previousDayKey) {
        const today = days?.[dayKey];
        const previous = days?.[previousDayKey];
        const categories = [
            ["equipment", "裝備", "Equipment"],
            ["inventory", "背包", "Inventory"],
            ["marketListings", "掛單", "Market listings"],
            ["tokens", "代幣", "Tokens"],
            ["houses", "房子", "Houses"],
            ["abilities", "技能", "Abilities"],
        ];
        if (!categories.every(([key]) => Number.isFinite(today?.[key]) && Number.isFinite(previous?.[key]))) {
            return [];
        }
        return categories
            .map(([key, zhLabel, enLabel]) => ({ key, zhLabel, enLabel, change: today[key] - previous[key] }))
            .filter((row) => Math.round(row.change) !== 0)
            .sort((left, right) => Math.abs(right.change) - Math.abs(left.change));
    }

    // 近 7 天平均每日盈虧：最新一筆對約 7 天前那筆（不足 7 天就用最早一筆），除以相隔天數
    function getAssetSevenDayAverage(days, dayKey) {
        const dayKeys = Object.keys(days || {})
            .filter((key) => key <= dayKey && Number.isFinite(days[key]?.total))
            .sort();
        if (dayKeys.length < 2) {
            return null;
        }
        const currentDayKey = dayKeys[dayKeys.length - 1];
        let baselineDayKey = dayKeys[dayKeys.length - 2];
        for (let index = dayKeys.length - 2; index >= 0; index--) {
            baselineDayKey = dayKeys[index];
            if (getAssetHistoryDayGap(baselineDayKey, currentDayKey) >= 7) {
                break;
            }
        }
        const gapDays = getAssetHistoryDayGap(baselineDayKey, currentDayKey);
        return gapDays > 0 ? (days[currentDayKey].total - days[baselineDayKey].total) / gapDays : null;
    }

    // 表格列：新到舊，每列帶「跟前一筆紀錄的差」
    function buildAssetHistoryRows(days, limit) {
        const dayKeys = Object.keys(days || {})
            .filter((key) => Number.isFinite(days[key]?.total))
            .sort();
        const rows = [];
        for (let index = dayKeys.length - 1; index >= 0 && rows.length < limit; index--) {
            const dayKey = dayKeys[index];
            const previousDayKey = dayKeys[index - 1];
            rows.push({
                dayKey,
                total: days[dayKey].total,
                change: previousDayKey ? days[dayKey].total - days[previousDayKey].total : null,
            });
        }
        return rows;
    }

    function formatSignedAssetChange(change, formatNumber) {
        return `${change >= 0 ? "+" : "-"}${formatNumber(Math.abs(change))}`;
    }

    // 身家變化百分比（跟比較基準那天的總資產比），例如 "-3.27%"；基準不是正數就回傳 null
    function formatAssetChangePercent(change, previousTotal) {
        if (!(previousTotal > 0)) {
            return null;
        }
        const percent = (change / previousTotal) * 100;
        return `${percent >= 0 ? "+" : "-"}${Math.abs(percent).toFixed(2)}%`;
    }

    // 例如「今天 -194.47M，身家 -3.27%」；中間沒開遊戲就寫「近 3 天」
    function buildAssetDailyChangeSentence(dailyChange, formatNumber, isChinese) {
        const periodText =
            dailyChange.gapDays > 1 ? (isChinese ? `近 ${dailyChange.gapDays} 天` : `Last ${dailyChange.gapDays} days`) : isChinese ? "今天" : "Today";
        const amountText = `${dailyChange.change >= 0 ? "+" : "-"}${formatNumber(Math.abs(dailyChange.change), 2)}`;
        const percentText = formatAssetChangePercent(dailyChange.change, dailyChange.previousTotal);
        if (!percentText) {
            return `${periodText} ${amountText}`;
        }
        return isChinese ? `${periodText} ${amountText}，身家 ${percentText}` : `${periodText} ${amountText}, net worth ${percentText}`;
    }

    // 每日盈虧的趣味句子（移植自 MWITools 26.4.24 的 buildAssetShareMessage，中文刻意保留原版簡體，不要轉繁）
    // 賺、虧、持平各 12 句；templateIndex 決定用哪一句，沒給就隨機。基準不是正數（算不出百分比）回傳 null
    function buildAssetShareMessage(dailyChange, formatNumber, isChinese, templateIndex) {
        const percent = dailyChange?.previousTotal > 0 ? (dailyChange.change / dailyChange.previousTotal) * 100 : null;
        if (!Number.isFinite(dailyChange?.change) || !Number.isFinite(percent)) {
            return null;
        }
        const change = dailyChange.change;
        const period =
            dailyChange.gapDays > 1
                ? isChinese
                    ? `近 ${dailyChange.gapDays} 天`
                    : `Over the last ${dailyChange.gapDays} days`
                : isChinese
                ? "今天"
                : "Today";
        const amount = formatNumber(Math.abs(change), 2);
        const percentText = `${Math.abs(percent).toFixed(2)}%`;
        const signedAmount = `${change > 0 ? "+" : change < 0 ? "-" : ""}${amount}`;
        const signedPercent = `${percent > 0 ? "+" : ""}${percent.toFixed(2)}%`;
        const zhProfitTemplates = [
            () => `📈 ${period}资产含金量还在上升：+${amount}，涨幅 +${percentText}。`,
            () => `来财，来：${period}进账 ${amount}，总资产 +${percentText}。`,
            () => `${period}收益 +${amount}，助我破鼎；资产再涨 ${percentText}。`,
            () => `千百次练习只为这一刻：${period} +${amount}，资产 +${percentText}。`,
            () => `敬今天的自己一杯：${period}赚了 ${amount}，身家 +${percentText}。`,
            () => `${period}就这么水灵灵地赚了 ${amount}，资产 +${percentText}。`,
            () => `${period}财富曲线直接硬控全场：+${amount}，资产 +${percentText}。`,
            () => `不知道，我的资产很曼妙：${period} +${amount}，身家 +${percentText}。`,
            () => `资产敢这么涨，胆子真是肥嘟嘟的啊：${period} +${amount}，+${percentText}。`,
            () => `来杯好茶摇一摇，余额跟着往上飘：${period} +${amount}，+${percentText}。`,
            () => `中式 DNA 动了，先存钱：${period} +${amount}，资产 +${percentText}。`,
            () => `这收益，大人真乃神人也：${period} +${amount}，资产 +${percentText}。`,
        ];
        const zhLossTemplates = [
            () => `📉 这跌幅我要验牌：${period} -${amount}，资产 -${percentText}。`,
            () => `余额进入奥德赛时期：${period} -${amount}，资产 -${percentText}。`,
            () => `财富肉体还在线，精神已经下班：${period} -${amount}，-${percentText}。`,
            () => `这次我绷住了：${period}亏 ${amount}，资产 -${percentText}。`,
            () => `账本像个草台班子：${period} -${amount}，身家 -${percentText}。`,
            () => `一下亏出班味：${period} -${amount}，资产 -${percentText}。`,
            () => `钱走得很有偷感：${period}少了 ${amount}，资产 -${percentText}。`,
            () => `浪浪山小妖怪下山填坑：${period}亏 ${amount}，资产 -${percentText}。`,
            () => `富婆哦？不讲不讲，${period}刚亏 ${amount}，身家 -${percentText}。`,
            () => `参考文献：${period}亏损 ${amount}，资产变化 -${percentText}。`,
            () => `低山臭水遇至阴，账户一路向下：${period} -${amount}，-${percentText}。`,
            () => `野生狗奶保质期永久，我的余额不是：${period} -${amount}，-${percentText}。`,
        ];
        const zhNeutralTemplates = [
            () => `➖ ${period}账本松弛感拉满：${signedAmount}，变化 ${signedPercent}。`,
            () => `${period}盈亏 ${signedAmount}，变化 ${signedPercent}，那咋了。`,
            () => `${period}资产 ${signedAmount}，变化 ${signedPercent}；如何呢，又能怎。`,
            () => `持平基础，稳得不基础：${period} ${signedAmount}，${signedPercent}。`,
            () => `财富进城办事还没回来：${period}盈亏 ${signedAmount}，变化 ${signedPercent}。`,
            () => `账本切换豆包型人格：${period} ${signedAmount}，情绪稳定在 ${signedPercent}。`,
            () => `做完你的，做你的；资产先不做：${period} ${signedAmount}（${signedPercent}）。`,
            () => `我们不说没动，我们可以说：${period}资产稳得很具体，${signedAmount}（${signedPercent}）。`,
            () => `牌没有问题，资产也没动：${period} ${signedAmount}（${signedPercent}）。`,
            () => `城巴佬第一次看资产曲线：怎么是一条直线？${period} ${signedAmount}（${signedPercent}）。`,
            () => `数值没变，情绪价值给满：${period} ${signedAmount}，变化 ${signedPercent}。`,
            () => `今日村咖特调：零涨跌。${period} ${signedAmount}（${signedPercent}）。`,
        ];
        const enProfitTemplates = [
            () => `📈 POV: the balance finally popped off — ${period}, +${amount} and assets up ${percentText}.`,
            () => `Big W for the balance: ${period}, +${amount} and +${percentText}.`,
            () => `The portfolio understood the assignment: ${period}, +${amount} and +${percentText}.`,
            () => `The grind ate and left no crumbs: ${period}, +${amount} and +${percentText}.`,
            () => `Aura farming paid off: ${period} earned ${amount}, net worth up ${percentText}.`,
            () => `Locked in, ledger edition: ${period}, +${amount}; assets up ${percentText}.`,
            () => `The rent was due and the portfolio delivered: ${period}, +${amount} and +${percentText}.`,
            () => `Let the portfolio cook: ${period}, +${amount}; assets up ${percentText}.`,
            () => `Main-character balance energy: ${period}, +${amount} and +${percentText}.`,
            () => `In my compounding era: ${period}, +${amount}; assets up ${percentText}.`,
            () => `Chef's kiss for this balance: ${period}, +${amount} and +${percentText}.`,
            () => `We love to see it: ${period}, +${amount}; assets up ${percentText}.`,
        ];
        const enLossTemplates = [
            () => `📉 Financial canon event: ${period}, -${amount} and assets down ${percentText}.`,
            () => `The portfolio is cooked: ${period}, -${amount} and -${percentText}.`,
            () => `The math is not mathing: ${period}, -${amount} and -${percentText}.`,
            () => `Caught the balance slipping in 4K: ${period}, -${amount} and -${percentText}.`,
            () => `Portfolio skill issue: ${period}, -${amount}; down ${percentText}.`,
            () => `Villain-origin-story numbers: ${period}, -${amount}; net worth down ${percentText}.`,
            () => `Plot twist nobody ordered: ${period} lost ${amount}, down ${percentText}.`,
            () => `That side quest had microtransactions: ${period}, -${amount} and -${percentText}.`,
            () => `Critical aura loss: ${period}, -${amount}; net worth down ${percentText}.`,
            () => `Entering the crash-out arc: ${period}, -${amount} and -${percentText}.`,
            () => `Task failed successfully: ${period}, -${amount}; assets down ${percentText}.`,
            () => `Chat, is this real? ${period} dropped ${amount}, down ${percentText}.`,
        ];
        const enNeutralTemplates = [
            () => `➖ Very demure, very mindful, very unchanged: ${period}, P/L ${signedAmount}, change ${signedPercent}.`,
            () => `The balance entered NPC idle animation: ${period}, P/L 0 and change ${signedPercent}.`,
            () => `Portfolio loading screen: ${period}, P/L ${signedAmount}, change ${signedPercent}.`,
            () => `No gains, no losses, just vibes: ${period}, ${signedAmount} (${signedPercent}).`,
            () => `Standing on business, literally not moving: ${period}, ${signedAmount} (${signedPercent}).`,
            () => `Zero lore progression: ${period}, P/L 0 and change ${signedPercent}.`,
            () => `The chart is buffering: ${period}, ${signedAmount} and ${signedPercent}.`,
            () => `The portfolio went to touch grass: ${period}, P/L 0 (${signedPercent}).`,
            () => `Low-key the same balance: ${period}, ${signedAmount}; change ${signedPercent}.`,
            () => `No thoughts, head empty, P/L zero: ${period}, ${signedAmount} (${signedPercent}).`,
            () => `Not beating the flat-chart allegations: ${period}, ${signedAmount} (${signedPercent}).`,
            () => `It's giving... absolutely no movement: ${period}, ${signedAmount} (${signedPercent}).`,
        ];
        const templates =
            change === 0
                ? isChinese
                    ? zhNeutralTemplates
                    : enNeutralTemplates
                : change > 0
                ? isChinese
                    ? zhProfitTemplates
                    : enProfitTemplates
                : isChinese
                ? zhLossTemplates
                : enLossTemplates;
        const index = Number.isInteger(templateIndex) ? templateIndex : Math.floor(Math.random() * templates.length);
        return templates[((index % templates.length) + templates.length) % templates.length]();
    }

    // 同一天固定用同一句：畫面每 5 分鐘重繪、展開收合都不會換句子，隔天才換
    function getAssetShareTemplateIndex(dayKey) {
        let hash = 0;
        for (const character of String(dayKey)) {
            hash = (hash * 31 + character.charCodeAt(0)) % 1000003;
        }
        return hash;
    }

    // 把文字放進遊戲聊天輸入框（不送出，玩家自己按 Enter）；遊戲是 React 受控輸入框，要用原生 setter 加 input 事件才會更新
    function pasteMessageToGameChat(message) {
        const inputs = [
            ...document.querySelectorAll(
                'input[class*="Chat_chatInput"],input[placeholder*="輸入訊息"],input[placeholder*="输入消息"],input[placeholder*="message" i]'
            ),
        ];
        const input = inputs.find((candidate) => candidate.getClientRects().length > 0) || inputs[0];
        if (!input || !message) {
            return null;
        }
        const view = input.ownerDocument?.defaultView || window;
        const setValue = Object.getOwnPropertyDescriptor(view.HTMLInputElement.prototype, "value")?.set;
        for (const value of ["", message]) {
            if (setValue) {
                setValue.call(input, value);
            } else {
                input.value = value;
            }
            input.dispatchEvent(new view.Event("input", { bubbles: true }));
        }
        input.focus();
        input.setSelectionRange?.(message.length, message.length);
        return input;
    }

    function formatAssetHistoryDate(dayKey) {
        return dayKey.slice(5).replace("-", "/");
    }

    // 產生「今日盈虧」區塊 HTML（formatNumber 傳入數字格式化函式，方便測試）
    function buildAssetHistoryHtml(days, todayDayKey, isExpanded, formatNumber, isChinese) {
        const dailyChange = getAssetDailyChange(days, todayDayKey);
        let summaryText;
        if (dailyChange) {
            summaryText =
                buildAssetShareMessage(dailyChange, formatNumber, isChinese, getAssetShareTemplateIndex(todayDayKey)) ||
                buildAssetDailyChangeSentence(dailyChange, formatNumber, isChinese);
        } else if (days?.[todayDayKey]) {
            summaryText = isChinese ? "今日盈虧：明天開始顯示（今天是第一筆紀錄）" : "Today's change: available tomorrow (first record today)";
        } else {
            summaryText = isChinese ? "今日盈虧：計算中…" : "Today's change: calculating…";
        }
        const sevenDayAverage = getAssetSevenDayAverage(days, todayDayKey);
        const rowHtmls = buildAssetHistoryRows(days, ASSET_HISTORY_DISPLAY_DAYS).map(
            (row) => `<tr>
                <td style="padding-right: 8px;">${formatAssetHistoryDate(row.dayKey)}</td>
                <td style="padding-right: 8px; text-align: right;">${formatNumber(row.total)}</td>
                <td style="text-align: right;">${row.change === null ? "-" : formatSignedAssetChange(row.change, formatNumber)}</td>
            </tr>`
        );
        let baselineText = "";
        if (dailyChange) {
            const gapText =
                dailyChange.gapDays > 1
                    ? isChinese
                        ? `（${dailyChange.gapDays} 天前，中間沒有紀錄）`
                        : ` (${dailyChange.gapDays} days ago, no records between)`
                    : isChinese
                    ? "（昨天）"
                    : " (yesterday)";
            baselineText = `<div>${isChinese ? "比較基準：" : "Compared with: "}${formatAssetHistoryDate(dailyChange.previousDayKey)}${gapText}</div>`;
        }
        const breakdownRows = dailyChange ? getAssetChangeBreakdown(days, todayDayKey, dailyChange.previousDayKey) : [];
        const breakdownHtml = breakdownRows
            .map((row) => `<div style="margin-left: 12px;">${isChinese ? row.zhLabel + "：" : row.enLabel + ": "}${formatSignedAssetChange(row.change, formatNumber)}</div>`)
            .join("");
        // 「炫耀」：每按一次隨機挑一句放進聊天框（算不出百分比時沒有趣味句子，就不顯示）
        const shareHtml =
            dailyChange && buildAssetShareMessage(dailyChange, formatNumber, isChinese, 0)
                ? `<div style="margin-top: 4px; font-size: 0.75rem;">
                    <span id="script_assetHistoryShare" style="cursor: pointer; text-decoration: underline;" title="${
                        isChinese ? "隨機產生一句今日盈虧放進聊天框，按 Enter 才會送出" : "Paste a random P/L line into chat; press Enter to send"
                    }">${isChinese ? "炫耀到聊天框" : "Flex in chat"}</span>
                    <span id="script_assetHistoryShareStatus" style="margin-left: 6px; opacity: 0.8;"></span>
                </div>`
                : "";
        const averageText =
            sevenDayAverage === null ? "-" : `${formatSignedAssetChange(sevenDayAverage, formatNumber)}${isChinese ? " / 天" : " / day"}`;
        return `<div style="cursor: pointer; font-weight: bold;" id="script_assetHistoryToggle">
                ${isExpanded ? "↓ " : "+ "}${summaryText}
            </div>
            <div style="display: ${isExpanded ? "block" : "none"}; margin-left: 20px;">
                ${baselineText}
                ${breakdownHtml}
                <div>${isChinese ? "近 7 日平均：" : "7-day average: "}${averageText}</div>
                <table style="border-collapse: collapse; margin-top: 4px;">
                    <tr>
                        <th style="text-align: left; padding-right: 8px;">${isChinese ? "日期" : "Date"}</th>
                        <th style="text-align: right; padding-right: 8px;">${isChinese ? "總資產" : "Total"}</th>
                        <th style="text-align: right;">${isChinese ? "盈虧" : "Change"}</th>
                    </tr>
                    ${rowHtmls.join("")}
                </table>
                ${shareHtml}
                <div id="script_assetHistoryClear" style="cursor: pointer; text-decoration: underline; margin-top: 4px; font-size: 0.75rem;">
                    ${isChinese ? "清除這個角色的資產紀錄" : "Clear this character's asset history"}
                </div>
            </div>`;
    }

    function readAssetHistory() {
        try {
            const storedHistory = JSON.parse(GM_getValue(ASSET_HISTORY_STORAGE_KEY, "null"));
            if (storedHistory && typeof storedHistory === "object" && storedHistory.roles) {
                return storedHistory;
            }
        } catch (error) {
            console.error("MWITools readAssetHistory error:", error);
        }
        return { version: 1, roles: {} };
    }

    function writeAssetHistory(history) {
        GM_setValue(ASSET_HISTORY_STORAGE_KEY, JSON.stringify(history));
    }

    // 代幣單價依設定計算（解析一次遊戲資料的商店表）
    function computeAssetTokenUnitValues(marketAPIJson) {
        const tokenUnitValues = {};
        const tokenHrids = [];
        if (settingsMap.includeDungeonTokensInAssets.isTrue) {
            tokenHrids.push(...DUNGEON_TOKEN_HRIDS);
        }
        if (settingsMap.includeTaskTokensInAssets.isTrue) {
            tokenHrids.push(TASK_TOKEN_HRID);
        }
        if (tokenHrids.length === 0) {
            return tokenUnitValues;
        }
        let clientData = null;
        try {
            clientData = JSON.parse(GM_getValue("init_client_data", ""));
        } catch (error) {
            console.error("MWITools computeAssetTokenUnitValues: init_client_data unavailable", error);
            return tokenUnitValues;
        }
        const shopItemDetailMaps = [clientData?.shopItemDetailMap, clientData?.taskShopItemDetailMap];
        for (const tokenHrid of tokenHrids) {
            tokenUnitValues[tokenHrid] = getShopCurrencyValue(tokenHrid, shopItemDetailMaps, marketAPIJson);
        }
        return tokenUnitValues;
    }

    function buildCurrentAssetSnapshot(liquidValues, marketAPIJson) {
        const cowbellUnitValue = settingsMap.includeCowbellsInAssets.isTrue ? getMarketFairPrice(marketAPIJson, "/items/bag_of_10_cowbells") / 10 : 0;
        const optionalValues = computeOptionalAssetValues(initData_characterItems, assetTokenUnitValues, cowbellUnitValue);
        // 房子/技能書分數算失敗時 lastFixedAssetValues 是 null：只用來顯示，以 0 計（此時不會寫進每日紀錄）
        return buildAssetSnapshot(liquidValues, optionalValues, lastFixedAssetValues || { houses: 0, abilities: 0 }, new Date().toISOString());
    }

    // characterId：開始計算時的角色。計算途中（await 期間）換了角色就放棄，免得把舊角色的數值存到新角色名下
    function saveAssetSnapshot(snapshot, characterId = currentCharacterId) {
        if (!currentCharacterId || characterId !== currentCharacterId) {
            return;
        }
        // 任何一項估價出錯（NaN）就不寫：JSON 會把 NaN 存成 null，當天的盈虧整天都算不出來。
        // 不更新 lastAssetSnapshotDayKey，定時刷新下一輪會再試一次
        if (!Number.isFinite(snapshot?.total)) {
            console.warn("MWITools saveAssetSnapshot: 總資產不是有效數字，這次不寫進每日紀錄", snapshot);
            return;
        }
        const dayKey = getAssetHistoryDayKey(new Date());
        writeAssetHistory(recordAssetSnapshot(readAssetHistory(), currentCharacterId, dayKey, snapshot));
        lastAssetSnapshotDayKey = dayKey;
        renderAssetHistory();
    }

    // 物品或掛單有變動、或跨日時，重算流動資產並更新今天的紀錄
    async function refreshAssetSnapshotIfNeeded() {
        if (!settingsMap.assetHistory.isTrue || !lastFixedAssetValues || isAssetSnapshotRefreshing) {
            return;
        }
        const isNewDay = lastAssetSnapshotDayKey !== getAssetHistoryDayKey(new Date());
        if (!isAssetSnapshotDirty && !isFixedAssetDirty && !isNewDay) {
            return;
        }
        const needsFixedAssets = isFixedAssetDirty || isNewDay;
        let isFixedAssetsDone = false;
        isAssetSnapshotRefreshing = true;
        isAssetSnapshotDirty = false;
        isFixedAssetDirty = false;
        const characterId = currentCharacterId;
        try {
            const marketAPIJson = await fetchMarketJSON();
            if (!marketAPIJson) {
                return;
            }
            const fixedValues = needsFixedAssets ? await computeFixedAssetValues() : null;
            const liquidValues = await computeLiquidAssetValues(marketAPIJson);
            if (characterId !== currentCharacterId) {
                return;
            }
            if (fixedValues) {
                lastFixedAssetValues = fixedValues;
                isFixedAssetsDone = true;
            }
            if (isNewDay) {
                assetTokenUnitValues = computeAssetTokenUnitValues(marketAPIJson);
            }
            saveAssetSnapshot(buildCurrentAssetSnapshot(liquidValues, marketAPIJson), characterId);
        } catch (error) {
            console.error("MWITools refreshAssetSnapshotIfNeeded error:", error);
        } finally {
            if (needsFixedAssets && !isFixedAssetsDone && characterId === currentCharacterId) {
                isFixedAssetDirty = true; // 沒算成，下一輪定時刷新再試
            }
            isAssetSnapshotRefreshing = false;
        }
    }

    // 房子（全部房間造價）與技能書（全部已學技能）目前的價值
    async function computeFixedAssetValues() {
        let houses = 0;
        for (const house of Object.values(initData_characterHouseRoomMap || {})) {
            houses += await getHouseFullBuildPrice(house);
        }
        return { houses, abilities: (await calculateAbilityScore(true)) * 1000000 };
    }

    function startAssetSnapshotTimer() {
        if (!assetSnapshotTimer) {
            assetSnapshotTimer = setInterval(refreshAssetSnapshotIfNeeded, ASSET_SNAPSHOT_REFRESH_INTERVAL_MS);
        }
    }

    function renderAssetHistory() {
        const container = document.getElementById("script_assetHistory");
        if (!container) {
            return;
        }
        if (!settingsMap.assetHistory.isTrue || !currentCharacterId) {
            container.innerHTML = "";
            return;
        }
        const days = readAssetHistory().roles[currentCharacterId]?.days || {};
        container.innerHTML = buildAssetHistoryHtml(days, getAssetHistoryDayKey(new Date()), isAssetHistoryExpanded, numberFormatter, isZH);
        container.querySelector("#script_assetHistoryToggle")?.addEventListener("click", toggleAssetHistory);
        container.querySelector("#script_assetHistoryClear")?.addEventListener("click", clearCurrentCharacterAssetHistory);
        container.querySelector("#script_assetHistoryShare")?.addEventListener("click", shareAssetDailyChangeToChat);
    }

    function shareAssetDailyChangeToChat() {
        const days = readAssetHistory().roles[currentCharacterId]?.days || {};
        const dailyChange = getAssetDailyChange(days, getAssetHistoryDayKey(new Date()));
        const message = dailyChange ? buildAssetShareMessage(dailyChange, numberFormatter, isZH) : null;
        const input = message ? pasteMessageToGameChat(message) : null;
        const status = document.getElementById("script_assetHistoryShareStatus");
        if (status) {
            status.textContent = !message
                ? isZH
                    ? "還沒有可比較的紀錄"
                    : "No comparable record yet"
                : input
                ? isZH
                    ? "已放入聊天框，按 Enter 送出"
                    : "Pasted into chat; press Enter to send"
                : isZH
                ? "找不到聊天框，請先展開聊天"
                : "Chat input not found; open chat first";
        }
    }

    function toggleAssetHistory() {
        isAssetHistoryExpanded = !isAssetHistoryExpanded;
        renderAssetHistory();
    }

    function clearCurrentCharacterAssetHistory() {
        if (!confirm(isZH ? "確定清除這個角色的每日資產紀錄？" : "Clear this character's daily asset history?")) {
            return;
        }
        const history = readAssetHistory();
        delete history.roles[currentCharacterId];
        writeAssetHistory(history);
        lastAssetSnapshotDayKey = null;
        isAssetSnapshotDirty = true;
        renderAssetHistory();
        refreshAssetSnapshotIfNeeded();
    }

    // 強化 +2 以上物品用強化模擬成本估價，模擬很花時間：同一份市價內用快取，市價更新才重算
    const enhancedItemCostCache = new Map();
    let enhancedItemCostCacheVersion = null;
    async function getEnhancedItemCost(itemHrid, enhancementLevel) {
        const marketVersion = localStorage.getItem("MWITools_marketAPI_timestamp");
        if (enhancedItemCostCacheVersion !== marketVersion) {
            enhancedItemCostCache.clear();
            enhancedItemCostCacheVersion = marketVersion;
        }
        const cacheKey = `${itemHrid}::${enhancementLevel}`;
        if (enhancedItemCostCache.has(cacheKey)) {
            return enhancedItemCostCache.get(cacheKey);
        }
        // 傳副本：findBestEnhanceStratWithPhiMirror 會跨 await 讀寫參數，共用全域 input_data 時
        // 並行的估價（重連 / 定時刷新 / 懸浮窗）會互相蓋掉 item_hrid、stop_at，錯的結果還會被快取。
        // 快取 Promise 讓同一件物品同時只模擬一次
        const costPromise = findBestEnhanceStratWithPhiMirror({ ...input_data, item_hrid: itemHrid, stop_at: enhancementLevel }).then((best) => {
            const totalCost = best?.totalCost ? Math.round(best.totalCost) : 0;
            return totalCost > 0 ? totalCost : 0;
        });
        costPromise.catch(() => {
            if (enhancedItemCostCache.get(cacheKey) === costPromise) {
                enhancedItemCostCache.delete(cacheKey);
            }
        });
        enhancedItemCostCache.set(cacheKey, costPromise);
        return costPromise;
    }

    // 流動資產（裝備、庫存、市場掛單）的高/低價估值
    async function computeLiquidAssetValues(marketAPIJson) {
        const liquidValues = { equippedAsk: 0, equippedBid: 0, inventoryAsk: 0, inventoryBid: 0, listingsAsk: 0, listingsBid: 0 };
        const unknownPriceItemHrids = [];

        for (const item of initData_characterItems || []) {
            const enhanceLevel = item.enhancementLevel;
            const marketPrices = marketAPIJson.marketData[item.itemHrid];
            const isEquipped = item.itemLocationHrid !== "/item_locations/inventory";

            if (enhanceLevel && enhanceLevel > 1) {
                const totalCost = await getEnhancedItemCost(item.itemHrid, enhanceLevel);
                if (isEquipped) {
                    liquidValues.equippedAsk += item.count * totalCost;
                    liquidValues.equippedBid += item.count * totalCost;
                } else {
                    liquidValues.inventoryAsk += item.count * totalCost;
                    liquidValues.inventoryBid += item.count * totalCost;
                }
            } else if (marketPrices && marketPrices[0]) {
                const { ask: askPrice, bid: bidPrice } = getAskBidWithFallback(marketPrices);
                if (isEquipped) {
                    liquidValues.equippedAsk += item.count * askPrice;
                    liquidValues.equippedBid += item.count * bidPrice;
                } else {
                    liquidValues.inventoryAsk += item.count * askPrice;
                    liquidValues.inventoryBid += item.count * bidPrice;
                }
            } else if (!isUntradableItem(item.itemHrid)) {
                unknownPriceItemHrids.push(item.itemHrid);
            }
        }
        if (unknownPriceItemHrids.length > 0) {
            // 彙總成一行輸出，避免逐筆洗版
            console.debug("calculateNetworth: no market price for " + unknownPriceItemHrids.join(", "));
        }

        for (const item of initData_myMarketListings || []) {
            // 只有進行中的掛單，剩餘數量還掛在市場上；已取消 / 已過期的剩餘物品或金幣已退回背包，
            // 這類掛單只因還有未領取的成交部分才留在清單裡，再算剩餘數量會重複計入（沒有 status 時沿用舊行為）
            const isActiveListing = !item.status || item.status === "/market_listing_status/active";
            const quantity = isActiveListing ? item.orderQuantity - item.filledQuantity : 0;
            const enhancementLevel = item.enhancementLevel;
            const marketPrices = marketAPIJson.marketData[item.itemHrid];
            // 查不到市價時物品以 0 計，但買單押著的金幣和未領取的金幣照算
            if (!marketPrices) {
                console.log("calculateNetworth cannot get marketPrices of " + item.itemHrid);
            }
            let { ask: askPrice, bid: bidPrice } = getAskBidWithFallback(marketPrices);
            if (item.isSell) {
                // 賣單扣掉市場稅：一般 4%、牛鈴袋 18%
                const taxRate = item.itemHrid === "/items/bag_of_10_cowbells" ? 0.18 : 0.04;
                askPrice *= 1 - taxRate;
                bidPrice *= 1 - taxRate;
                if (!enhancementLevel || enhancementLevel <= 1) {
                    liquidValues.listingsAsk += quantity * (askPrice > 0 ? askPrice : 0);
                    liquidValues.listingsBid += quantity * (bidPrice > 0 ? bidPrice : 0);
                } else {
                    const totalCost = await getEnhancedItemCost(item.itemHrid, enhancementLevel);
                    liquidValues.listingsAsk += quantity * totalCost;
                    liquidValues.listingsBid += quantity * totalCost;
                }
                liquidValues.listingsAsk += item.unclaimedCoinCount;
                liquidValues.listingsBid += item.unclaimedCoinCount;
            } else {
                liquidValues.listingsAsk += quantity * item.price;
                liquidValues.listingsBid += quantity * item.price;
                liquidValues.listingsAsk += item.unclaimedItemCount * (askPrice > 0 ? askPrice : 0);
                liquidValues.listingsBid += item.unclaimedItemCount * (bidPrice > 0 ? bidPrice : 0);
            }
        }
        return liquidValues;
    }

    async function calculateNetworth() {
        const characterId = currentCharacterId;
        const marketAPIJson = await fetchMarketJSON();
        if (!marketAPIJson) {
            console.error("calculateNetworth marketAPIJson is null");
            return;
        }

        const liquidValues = await computeLiquidAssetValues(marketAPIJson);
        const equippedNetworthAsk = liquidValues.equippedAsk;
        const equippedNetworthBid = liquidValues.equippedBid;
        const inventoryNetworthAsk = liquidValues.inventoryAsk;
        const marketListingsNetworthAsk = liquidValues.listingsAsk;
        const networthAsk = liquidValues.equippedAsk + liquidValues.inventoryAsk + liquidValues.listingsAsk;
        const networthBid = liquidValues.equippedBid + liquidValues.inventoryBid + liquidValues.listingsBid;

        // 房子/技能書分數（也用在每日資產）：登入時算一次。
        // 算分出錯時頁首資產、倉庫總結照常顯示（分數以 0 顯示），但不寫每日紀錄，免得房子/技能書被記成 0 造成假的大跌
        let buildScores = null;
        try {
            buildScores = await getSelfBuildScores(equippedNetworthAsk * 0.5 + equippedNetworthBid * 0.5);
        } catch (error) {
            console.error("MWITools getSelfBuildScores error:", error);
        }
        if (buildScores) {
            lastFixedAssetValues = { houses: (buildScores[0] + buildScores[1]) * 1000000, abilities: buildScores[3] * 1000000 };
        } else {
            buildScores = [0, 0, 0, 0, 0];
            lastFixedAssetValues = null; // 可能還是上一個角色的值；清掉後定時刷新也會跳過
        }
        assetTokenUnitValues = computeAssetTokenUnitValues(marketAPIJson);
        const assetSnapshot = buildCurrentAssetSnapshot(liquidValues, marketAPIJson);
        if (settingsMap.assetHistory.isTrue && lastFixedAssetValues) {
            saveAssetSnapshot(assetSnapshot, characterId);
            startAssetSnapshotTimer();
        }

        /* 仓库搜索栏下方显示人物总结 */
        // Some code of networth summery is by Stella.
        const addInventorySummery = async (invElem) => {
            const [battleHouseScore, nonBattleHouseScore, abilityScore, allAbilityScore, equipmentScore] = buildScores;
            const totalScore = battleHouseScore + abilityScore + equipmentScore;
            const totalHouseScore = battleHouseScore + nonBattleHouseScore;
            // 跟每日資產紀錄用同一份計算，數字才會一致（含依設定計入的牛鈴/代幣）
            const totalNetworth = assetSnapshot.total;
            const cowbellsRowHtml =
                assetSnapshot.cowbells > 0 ? `<div>${isZH ? "牛鈴價值：" : "Cowbells value: "}${numberFormatter(assetSnapshot.cowbells)}</div>` : "";
            const tokensRowHtml = assetSnapshot.tokens > 0 ? `<div>${isZH ? "代幣價值：" : "Tokens value: "}${numberFormatter(assetSnapshot.tokens)}</div>` : "";

            invElem.insertAdjacentHTML(
                "beforebegin",
                `<div style="text-align: left; color: ${SCRIPT_COLOR_MAIN}; font-size: 0.875rem;">
                    <!-- 戰力打造分 -->
                    <div style="cursor: pointer; font-weight: bold" id="toggleScores">${isZH ? "+ 戰力打造分: " : "+ Character Build Score: "
                }${totalScore.toFixed(1)}</div>
                    <div id="buildScores" style="display: none; margin-left: 20px;">
                            <div>${isZH ? "房子分：" : "House score: "}${battleHouseScore.toFixed(1)}</div>
                            <div>${isZH ? "技能分：" : "Ability score: "}${abilityScore.toFixed(1)}</div>
                            <div>${isZH ? "裝備分：" : "Equipment score: "}${equipmentScore.toFixed(1)}</div>
                    </div>

                    <!-- 總NetWorth -->
                    <div style="cursor: pointer; font-weight: bold;" id="toggleNetWorth">
                        ${isZH ? "+ 總NetWorth：" : "+ Total NetWorth: "}${numberFormatter(totalNetworth)}
                    </div>

                    <div id="netWorthDetails" style="display: none; margin-left: 20px;">
                        <!-- 流動資產 -->
                        <div style="cursor: pointer;" id="toggleCurrentAssets">
                            ${isZH ? "+ 流動資產價值" : "+ Current assets value"}
                        </div>
                        <div id="currentAssets" style="display: none; margin-left: 20px;">
                            <div>${isZH ? "裝備價值：" : "Equipment value: "}${numberFormatter(equippedNetworthAsk)}</div>
                            <div>${isZH ? "庫存價值：" : "Inventory value: "}${numberFormatter(inventoryNetworthAsk)}</div>
                            <div>${isZH ? "訂單價值：" : "Market listing value: "}${numberFormatter(marketListingsNetworthAsk)}</div>
                            ${cowbellsRowHtml}
                        </div>

                        <!-- 非流動資產 -->
                        <div style="cursor: pointer;" id="toggleNonCurrentAssets">
                            ${isZH ? "+ 非流動資產價值" : "+ Fixed assets value"}
                        </div>
                        <div id="nonCurrentAssets" style="display: none; margin-left: 20px;">
                            <div>${isZH ? "房子價值：" : "Houses value: "}${numberFormatter(totalHouseScore * 1000000)}</div>
                            <div>${isZH ? "技能價值：" : "Abilities value: "}${numberFormatter(allAbilityScore * 1000000)}</div>
                            ${tokensRowHtml}
                        </div>
                    </div>

                    <!-- 每日資產盈虧 -->
                    <div id="script_assetHistory"></div>
                </div>`
            );

            // 监听点击事件，控制折叠和展开
            const toggleScores = document.getElementById("toggleScores");
            const ScoreDetails = document.getElementById("buildScores");
            const toggleButton = document.getElementById("toggleNetWorth");
            const netWorthDetails = document.getElementById("netWorthDetails");
            const toggleCurrentAssets = document.getElementById("toggleCurrentAssets");
            const currentAssets = document.getElementById("currentAssets");
            const toggleNonCurrentAssets = document.getElementById("toggleNonCurrentAssets");
            const nonCurrentAssets = document.getElementById("nonCurrentAssets");

            toggleScores.addEventListener("click", () => {
                const isCollapsed = ScoreDetails.style.display === "none";
                ScoreDetails.style.display = isCollapsed ? "block" : "none";
                toggleScores.textContent = (isCollapsed ? "↓ " : "+ ") + (isZH ? "戰力打造分: " : "Character Build Score: ") + totalScore.toFixed(1);
            });

            toggleButton.addEventListener("click", () => {
                const isCollapsed = netWorthDetails.style.display === "none";
                netWorthDetails.style.display = isCollapsed ? "block" : "none";
                toggleButton.textContent =
                    (isCollapsed ? "↓ " : "+ ") + (isZH ? "總NetWorth：" : "Total NetWorth: ") + numberFormatter(totalNetworth);
                currentAssets.style.display = isCollapsed ? "block" : "none";
                toggleCurrentAssets.textContent = (isCollapsed ? "↓ " : "+ ") + (isZH ? "流動資產價值" : "Current assets value");
                nonCurrentAssets.style.display = isCollapsed ? "block" : "none";
                toggleNonCurrentAssets.textContent = (isCollapsed ? "↓ " : "+ ") + (isZH ? "非流動資產價值" : "Fixed assets value");
            });

            toggleCurrentAssets.addEventListener("click", () => {
                const isCollapsed = currentAssets.style.display === "none";
                currentAssets.style.display = isCollapsed ? "block" : "none";
                toggleCurrentAssets.textContent = (isCollapsed ? "↓ " : "+ ") + (isZH ? "流動資產價值" : "Current assets value");
            });

            toggleNonCurrentAssets.addEventListener("click", () => {
                const isCollapsed = nonCurrentAssets.style.display === "none";
                nonCurrentAssets.style.display = isCollapsed ? "block" : "none";
                toggleNonCurrentAssets.textContent = (isCollapsed ? "↓ " : "+ ") + (isZH ? "非流動資產價值" : "Fixed assets value");
            });

            renderAssetHistory();
        };

        const waitForHeader = () => {
            const targetNode = document.querySelector("div.Header_totalLevel__8LY3Q");
            if (targetNode) {
                targetNode.insertAdjacentHTML(
                    "afterend",
                    `<div style="font-size: 0.875rem; font-weight: 500; color: ${SCRIPT_COLOR_MAIN}; text-wrap: nowrap;">Current Assets: ${numberFormatter(
                        networthAsk
                    )} / ${numberFormatter(networthBid)}${`<div id="script_api_fail_alert" style="color: ${SCRIPT_COLOR_ALERT};">${isZH ? "無法從API更新市場數據" : "Can't update market prices"
                    }</div>`}</div>`
                );

                const alertDiv = document.querySelector("div#script_api_fail_alert");
                if (alertDiv) {
                    alertDiv.style.cursor = "pointer";
                    alertDiv.addEventListener("click", () => {
                        showApiFailAlertPopup();
                    });

                    if (isUsingExpiredMarketJson && settingsMap.networkAlert.isTrue) {
                        alertDiv.style.display = "block";
                    } else {
                        alertDiv.style.display = "none";
                    }
                }

                document.body.insertAdjacentHTML(
                    "beforeend",
                    `<div id="script_api_fail_popout" style="display: none; position: absolute; top: 50px; left: 0; padding: 10px; background: white; border: 1px solid black; box-shadow: 2px 2px 10px rgba(0, 0, 0, 0.2); border-radius: 8px; white-space: pre-wrap;"></div>`
                );

                const popout = document.querySelector("#script_api_fail_popout");
                if (popout) {
                    popout.addEventListener("click", function () {
                        const popout = document.querySelector("#script_api_fail_popout");
                        popout.style.display = popout.style.display === "block" ? "none" : "block";
                    });
                }
            } else {
                setTimeout(waitForHeader, 200);
            }
        };
        waitForHeader();

        function showApiFailAlertPopup() {
            console.log(reasonForUsingExpiredMarketJson);
            const popout = document.querySelector("#script_api_fail_popout");
            if (popout) {
                popout.textContent = reasonForUsingExpiredMarketJson;
                popout.style.display = "block";
            }
        }

        const waitForInv = () => {
            const targetNodes = document.querySelectorAll("div.Inventory_items__6SXv0");
            for (const node of targetNodes) {
                if (settingsMap.invWorth.isTrue) {
                    if (!node.classList.contains("script_buildScore_added")) {
                        node.classList.add("script_buildScore_added");
                        addInventorySummery(node);
                    }
                }
                if (settingsMap.invSort.isTrue) {
                    if (!node.classList.contains("script_invSort_added")) {
                        node.classList.add("script_invSort_added");
                        addInvSortButton(node);
                    }
                }
            }
            setTimeout(waitForInv, 1000);
        };
        waitForInv();
    }

    /* 仓库物品排序 */
    // by daluo, bot7420
    async function addInvSortButton(invElem) {
        const price_data = await fetchMarketJSON();
        if (!price_data || !price_data.marketData) {
            console.error("addInvSortButton fetchMarketJSON null");
            return;
        }

        const askButton = `<button
            id="script_sortByAsk_btn"
            style="border-radius: 3px; background-color: ${SCRIPT_COLOR_MAIN}; color: black;">
            ${isZH ? "出售價" : "Ask"}
            </button>`;
        const bidButton = `<button
            id="script_sortByBid_btn"
            style="border-radius: 3px; background-color: ${SCRIPT_COLOR_MAIN}; color: black;">
            ${isZH ? "收購價" : "Bid"}
            </button>`;
        const noneButton = `<button
            id="script_sortByNone_btn"
            style="border-radius: 3px; background-color: ${SCRIPT_COLOR_MAIN}; color: black;">
            ${isZH ? "無" : "None"}
            </button>`;
        const buttonsDiv = `<div style="color: ${SCRIPT_COLOR_MAIN}; font-size: 0.875rem; text-align: left; ">${isZH ? "物品排序：" : "Sort items by: "
            }${askButton} ${bidButton} ${noneButton}</div>`;
        invElem.insertAdjacentHTML("beforebegin", buttonsDiv);

        invElem.parentElement.querySelector("button#script_sortByAsk_btn").addEventListener("click", function (e) {
            sortItemsBy("ask");
        });
        invElem.parentElement.querySelector("button#script_sortByBid_btn").addEventListener("click", function (e) {
            sortItemsBy("bid");
        });
        invElem.parentElement.querySelector("button#script_sortByNone_btn").addEventListener("click", function (e) {
            sortItemsBy("none");
        });

        const sortItemsBy = (order) => {
            for (const typeDiv of invElem.children) {
                const typeName = getOriTextFromElement(typeDiv.getElementsByClassName("Inventory_categoryButton__35s1x")[0]);
                const notNeedSortTypes = ["Loots", "Currencies", "Equipment"];
                if (notNeedSortTypes.includes(typeName)) {
                    continue;
                }

                typeDiv.querySelector(".Inventory_label__XEOAx").style.order = Number.MIN_SAFE_INTEGER;

                const itemElems = typeDiv.querySelectorAll(".Item_itemContainer__x7kH1");
                for (const itemElem of itemElems) {
                    let itemName = itemElem.querySelector("svg").attributes["aria-label"].value;
                    if (isZHInGameSetting) {
                        itemName = getItemEnNameFromZhName(itemName);
                    }
                    const itemHrid = itemEnNameToHridMap[itemName];
                    let itemCount = itemElem.querySelector(".Item_count__1HVvv").innerText;
                    itemCount = Number(itemCount.toLowerCase().replaceAll("k", "000").replaceAll("m", "000000"));
                    let askPrice = 0;
                    if (price_data.marketData[itemHrid] && price_data.marketData[itemHrid][0])
                        askPrice = price_data.marketData[itemHrid][0].a;
                    let bidPrice = 0;
                    if (price_data.marketData[itemHrid] && price_data.marketData[itemHrid][0])
                        bidPrice = price_data.marketData[itemHrid][0].b;
                    const itemAskmWorth = askPrice * itemCount;
                    const itemBidWorth = bidPrice * itemCount;

                    // 价格角标
                    if (!itemElem.querySelector("#script_stack_price")) {
                        itemElem.style.position = "relative";
                        const priceElemHTML = `<div
                            id="script_stack_price"
                            style="z-index: 1; position: absolute; top: 2px; left: 2px; text-align: left;">
                        </div>`;
                        itemElem.querySelector(".Item_item__2De2O.Item_clickable__3viV6").insertAdjacentHTML("beforeend", priceElemHTML);
                    }
                    const priceElem = itemElem.querySelector("#script_stack_price");

                    // 排序
                    if (order === "ask") {
                        itemElem.style.order = -itemAskmWorth;
                        priceElem.textContent = numberFormatter(itemAskmWorth);
                    } else if (order === "bid") {
                        itemElem.style.order = -itemBidWorth;
                        priceElem.textContent = numberFormatter(itemBidWorth);
                    } else if (order === "none") {
                        itemElem.style.order = 0;
                        priceElem.textContent = "";
                    }
                }
            }
        };
    }

    /* 计算打造分 */
    // BuildScore algorithm by Ratatatata (https://greasyfork.org/zh-CN/scripts/511240)
    async function getSelfBuildScores(equippedNetworth) {
        // 房子分：战斗相关房子升级所需总金币
        const battleHouses = ["dining_room", "library", "dojo", "gym", "armory", "archery_range", "mystical_study"];
        let battleHouseScore = 0;
        let nonBattleHouseScore = 0;
        for (const key in initData_characterHouseRoomMap) {
            if (battleHouses.some((house) => initData_characterHouseRoomMap[key].houseRoomHrid.includes(house))) {
                battleHouseScore += (await getHouseFullBuildPrice(initData_characterHouseRoomMap[key])) / 1000000;
            } else {
                nonBattleHouseScore += (await getHouseFullBuildPrice(initData_characterHouseRoomMap[key])) / 1000000;
            }
        }

        // 技能分：当前使用的战斗技能所需技能书总价，单位M
        let abilityScore = 0;
        try {
            abilityScore = await calculateAbilityScore();
        } catch (error) {
            console.error("Error in calculateAbilityScore()", error);
        }
        // console.log("abilityScore " + abilityScore);

        // 总技能分：全部已学技能所需技能书总价，单位M
        let allAbilityScore = 0;
        try {
            allAbilityScore = await calculateAbilityScore(true);
        } catch (error) {
            console.error("Error in calculateAbilityScore(true)", error);
        }
        // console.log("allAbilityScore " + allAbilityScore);

        // 装备分：当前身上装备总价，单位M
        let equipmentScore = equippedNetworth / 1000000;
        // console.log("equipmentScore " + equipmentScore);

        return [battleHouseScore, nonBattleHouseScore, abilityScore, allAbilityScore, equipmentScore];
    }

    // 计算单个房子完整造价
    async function getHouseFullBuildPrice(house) {
        const marketAPIJson = await fetchMarketJSON();
        if (!marketAPIJson) {
            return 0;
        }
        const clientObj = JSON.parse(GM_getValue("init_client_data", ""));

        const upgradeCostsMap = clientObj.houseRoomDetailMap[house.houseRoomHrid].upgradeCostsMap;
        const level = house.level;

        let cost = 0;
        for (let i = 1; i <= level; i++) {
            for (const item of upgradeCostsMap[i]) {
                const marketPrices = marketAPIJson.marketData[item.itemHrid];
                if (marketPrices && marketPrices[0]) {
                    cost += item.count * getWeightedMarketPrice(marketPrices);
                } else {
                    console.log("getHouseFullBuildPrice cannot find price of " + item.itemHrid);
                }
            }
        }
        return cost;
    }

    // 一邊沒掛單（-1）就用另一邊；兩邊都沒有就是 0（同上游 MWITools 的 ask || bid || 0）
    // 官方市場資料在完全沒掛單時只給 { p, v }（例如棉手套），以前直接拿 undefined 計算變成 NaN，
    // 連帶房子分、戰力打造分、總資產與當天的每日盈虧紀錄都壞掉
    function getWeightedMarketPrice(marketPrices, ratio = 0.5) {
        const toListedPrice = (value) => (Number.isFinite(value) && value > 0 ? value : 0);
        let ask = toListedPrice(marketPrices?.[0]?.a);
        let bid = toListedPrice(marketPrices?.[0]?.b);
        if (!ask) {
            ask = bid;
        }
        if (!bid) {
            bid = ask;
        }
        return ask * ratio + bid * (1 - ratio);
    }

    // 高/低價各自的估值：一邊沒掛單就用另一邊，免得平均時被當成 0 而只算一半；兩邊都沒有就都是 0
    function getAskBidWithFallback(marketPrices) {
        const toListedPrice = (value) => (Number.isFinite(value) && value > 0 ? value : 0);
        const ask = toListedPrice(marketPrices?.[0]?.a);
        const bid = toListedPrice(marketPrices?.[0]?.b);
        return { ask: ask || bid, bid: bid || ask };
    }

    // 技能价格计算
    async function calculateAbilityScore(isAll = false) {
        const marketAPIJson = await fetchMarketJSON();
        if (!marketAPIJson) {
            return 0;
        }
        let exp_50_skill = ["poke", "scratch", "smack", "quick_shot", "water_strike", "fireball", "entangle", "minor_heal"];
        const getNeedBooksToLevel = (targetLevel, abilityPerBookExp) => {
            const needExp = initData_levelExperienceTable[targetLevel];
            let needBooks = needExp / abilityPerBookExp;
            needBooks += 1;
            return needBooks.toFixed(1);
        };
        // 技能净值
        let price = 0;
        const abilities = isAll ? initData_characterAbilities : initData_combatAbilities;
        abilities.forEach((item) => {
            let numBooks = 0;
            if (exp_50_skill.some((skill) => item.abilityHrid.includes(skill))) {
                numBooks = getNeedBooksToLevel(item.level, 50);
            } else {
                numBooks = getNeedBooksToLevel(item.level, 500);
            }
            const itemHrid = item.abilityHrid.replace("/abilities/", "/items/");
            const marketPrices = marketAPIJson.marketData[itemHrid];
            if (marketPrices && marketPrices[0]) {
                price += numBooks * getWeightedMarketPrice(marketPrices);
            } else {
                console.log("calculateAbilityScore cannot find price of " + itemHrid);
            }
            // console.log(`技能:${itemHrid},价值${numBooks * (marketPrices[0].b > 0 ? marketPrices[0].b : 0)}`)
        });

        return (price /= 1000000);
    }

    /* 查看人物面板显示打造分 */
    // by Ratatatata (https://greasyfork.org/zh-CN/scripts/511240)
    function getInfoPanel() {
        const selectedElement = document.querySelector(`div.SharableProfile_overviewTab__W4dCV`);
        if (selectedElement) {
            return selectedElement;
        } else {
            return new Promise((resolve) => {
                setTimeout(() => resolve(getInfoPanel()), 500);
            });
        }
    }

    async function showBuildScoreOnProfile(profile_shared_obj) {
        const [battleHouseScore, abilityScore, equipmentScore] = await getBuildScoreByProfile(profile_shared_obj);
        const totalBuildScore = battleHouseScore + abilityScore + equipmentScore;
        const isEquipmentHiddenText = abilityScore + equipmentScore <= 0 ? (isZH ? " (裝備隱藏)" : " (Equipment hidden)") : " ";

        const panel = await getInfoPanel();
        panel.style.height = "auto";
        panel.insertAdjacentHTML(
            "beforeend",
            `<div style="text-align: left; color: ${SCRIPT_COLOR_MAIN}; font-size: 0.875rem;">
                <div style="cursor: pointer; font-weight: bold" id="toggleScores_profile">${isZH ? "+ 戰力打造分: " : "+ Character Build Score: "
            }${totalBuildScore.toFixed(1)}${isEquipmentHiddenText}</div>
                <div id="buildScores_profile" style="display: none; margin-left: 20px;">
                        <div>${isZH ? "房子分：" : "House score: "}${battleHouseScore.toFixed(1)}</div>
                        <div>${isZH ? "技能分：" : "Ability score: "}${abilityScore.toFixed(1)}</div>
                        <div>${isZH ? "裝備分：" : "Equipment score: "}${equipmentScore.toFixed(1)}</div>
                </div>
            </div>`
        );
        // 监听点击事件，控制折叠和展开
        const toggleScores = document.getElementById("toggleScores_profile");
        const ScoreDetails = document.getElementById("buildScores_profile");
        toggleScores.addEventListener("click", () => {
            const isCollapsed = ScoreDetails.style.display === "none";
            ScoreDetails.style.display = isCollapsed ? "block" : "none";
            toggleScores.textContent =
                (isCollapsed ? "↓ " : "+ ") +
                (isZH ? "戰力打造分: " : "Character Build Score: ") +
                totalBuildScore.toFixed(1) +
                isEquipmentHiddenText;
        });
    }

    // 计算打造分
    async function getBuildScoreByProfile(profile_shared_obj) {
        // 房子分：战斗相关房子升级所需总金币
        const battleHouses = ["dining_room", "library", "dojo", "gym", "armory", "archery_range", "mystical_study"];
        let battleHouseScore = 0;
        for (const key in profile_shared_obj.profile.characterHouseRoomMap) {
            if (battleHouses.some((house) => profile_shared_obj.profile.characterHouseRoomMap[key].houseRoomHrid.includes(house))) {
                battleHouseScore += (await getHouseFullBuildPrice(profile_shared_obj.profile.characterHouseRoomMap[key])) / 1000000;
            }
        }
        // console.log("房屋分：" + battleHouseScore);
        if (profile_shared_obj.profile.hideWearableItems) {
            // 对方未展示装备
            return [battleHouseScore, 0, 0];
        }

        // 技能分：当前使用的战斗技能所需技能书总价，单位M
        let abilityScore = 0;
        try {
            abilityScore = await calculateSkill(profile_shared_obj);
            // console.log("技能分：" + abilityScore);
        } catch (error) {
            console.error("Error in calculate skill:", error);
        }

        // 装备分：当前身上装备总价，单位M
        let equipmentScore = 0;
        try {
            equipmentScore = await calculateEquipment(profile_shared_obj);
            // console.log("装备分：" + equipmentScore);
        } catch (error) {
            console.error("Error in calculateEquipmen:", error);
        }

        return [battleHouseScore, abilityScore, equipmentScore];
    }

    // 技能价格计算
    async function calculateSkill(profile_shared_obj) {
        const marketAPIJson = await fetchMarketJSON();
        if (!marketAPIJson) {
            return 0;
        }
        let obj = profile_shared_obj.profile;
        let exp_50_skill = ["poke", "scratch", "smack", "quick_shot", "water_strike", "fireball", "entangle", "minor_heal"];
        const getNeedBooksToLevel = (targetLevel, abilityPerBookExp) => {
            const needExp = initData_levelExperienceTable[targetLevel];
            let needBooks = needExp / abilityPerBookExp;
            needBooks += 1;
            return needBooks.toFixed(1);
        };
        // 技能净值
        let price = 0;
        obj.equippedAbilities.forEach((item) => {
            let numBooks = 0;
            if (exp_50_skill.some((skill) => item.abilityHrid.includes(skill))) {
                numBooks = getNeedBooksToLevel(item.level, 50);
            } else {
                numBooks = getNeedBooksToLevel(item.level, 500);
            }
            const itemHrid = item.abilityHrid.replace("/abilities/", "/items/");
            const marketPrices = marketAPIJson.marketData[itemHrid];
            if (marketPrices && marketPrices[0]) {
                price += numBooks * getWeightedMarketPrice(marketPrices);
            } else {
                console.log("calculateSkill cannot find price of " + itemHrid);
            }
            // console.log(`技能:${itemHrid},价值${numBooks * (marketPrices[0].b > 0 ? marketPrices[0].b : 0)}`)
        });

        return (price /= 1000000);
    }

    // 装备价格计算
    async function calculateEquipment(profile_shared_obj) {
        const marketAPIJson = await fetchMarketJSON();
        if (!marketAPIJson) {
            return 0;
        }
        let obj = profile_shared_obj.profile;
        // 装备净值
        let networthAsk = 0;
        let networthBid = 0;
        for (const key in obj.wearableItemMap) {
            let item = obj.wearableItemMap[key];
            const enhanceLevel = obj.wearableItemMap[key].enhancementLevel;
            const itemHrid = obj.wearableItemMap[key].itemHrid;
            const marketPrices = marketAPIJson.marketData[itemHrid];

            if (enhanceLevel && enhanceLevel > 1) {
                // 傳副本，避免與其他並行估價互相蓋掉 item_hrid / stop_at
                const best = await findBestEnhanceStratWithPhiMirror({ ...input_data, item_hrid: item.itemHrid, stop_at: enhanceLevel });
                let totalCost = best?.totalCost;
                totalCost = totalCost ? Math.round(totalCost) : 0;
                networthAsk += item.count * (totalCost > 0 ? totalCost : 0);
                networthBid += item.count * (totalCost > 0 ? totalCost : 0);
            } else if (marketPrices && marketPrices[0]) {
                networthAsk += item.count * (marketPrices[0].a > 0 ? marketPrices[0].a : 0);
                networthBid += item.count * (marketPrices[0].b > 0 ? marketPrices[0].b : 0);
            } else {
                console.log("calculateEquipment cannot find price of " + itemHrid);
            }
        }

        return (networthAsk * 0.5 + networthBid * 0.5) / 1000000;
    }

    /* 显示当前动作总时间 */
    // 斷線重連/切角色時頁首會重新掛載，且 init_character_data 會比 React 重繪先到，
    // 只綁一次會綁在即將被換掉的舊節點上 → 之後永遠不顯示。改為單一 observer + 定時巡檢：
    // 節點換了就重綁，並順便補算（前一次因資料未就緒而失敗時也能自動恢復）
    let totalTimeObserver = null;
    let totalTimeObservedNode = null;
    let totalTimeWatchdog = null;
    const showTotalActionTime = () => {
        const bindIfNeeded = () => {
            const targetNode = document.querySelector("div.Header_actionName__31-L2");
            if (targetNode && targetNode !== totalTimeObservedNode) {
                totalTimeObserver?.disconnect();
                totalTimeObservedNode = targetNode;
                totalTimeObserver = new MutationObserver(() => calculateTotalTime());
                totalTimeObserver.observe(targetNode, { characterData: true, subtree: true, childList: true });
            }
            calculateTotalTime();
        };
        bindIfNeeded();
        if (!totalTimeWatchdog) {
            totalTimeWatchdog = setInterval(bindIfNeeded, 1000);
        }
    };

    function calculateTotalTime() {
        const targetNode = document.querySelector("div.Header_actionName__31-L2 > div.Header_displayName__1hN09");
        if (!targetNode || targetNode.textContent.includes("[")) {
            return;
        }

        let totalTimeStr = "Error";
        const content = targetNode.innerText;
        const numOfTimes = parseHeaderActionCount(content);
        if (numOfTimes !== null) {
            // 行動剛切換時進度條文字或行動列表可能還沒就緒：先不寫，交給下次變動/巡檢重試
            const progressMatch = getOriTextFromElement(document.querySelector(".ProgressBar_text__102Yn")).match(/[\d\.]+/);
            if (!progressMatch || !currentActionsHridList[0]) {
                return;
            }
            const timePerActionSec = +progressMatch[0];
            const actionHrid = currentActionsHridList[0].actionHrid;
            let effBuff = 1 + getTotalEffiPercentage(actionHrid) / 100;
            if (actionHrid.includes("enhanc")) {
                effBuff = 1;
            }
            const actualNumberOfTimes = Math.round(numOfTimes / effBuff);
            const totalTimeSeconds = actualNumberOfTimes * timePerActionSec;
            totalTimeStr = " [" + timeReadable(totalTimeSeconds) + "]";

            const currentTime = new Date();
            currentTime.setSeconds(currentTime.getSeconds() + totalTimeSeconds);
            totalTimeStr += ` ${formatCompletionClockTime(currentTime)}`;
        } else {
            totalTimeStr = " [∞]";
        }

        targetNode.textContent += totalTimeStr;
    }

    /**
     * 讀頁首動作名稱後面括號裡的次數，例如「桃子優格 (240K)」
     * 遊戲在 10 萬次以上會縮寫成 K/M/B/T（無條件捨去），這裡還原成大約次數；
     * 沒有括號或是遊戲顯示「Lots!」回傳 null（維持顯示 ∞）
     * @param {string} headerText - 頁首動作名稱文字
     * @returns {number|null}
     */
    function parseHeaderActionCount(headerText) {
        const countUnitMap = { K: 1e3, M: 1e6, B: 1e9, T: 1e12 };
        const matchList = [...(headerText || "").matchAll(/\((\d+(?:\.\d+)?)([KMBT])?\)/g)];
        if (matchList.length === 0) {
            return null;
        }
        // 動作名稱本身也可能有括號，次數一定在最後一組
        const [, countText, unit] = matchList[matchList.length - 1];
        return Number(countText) * (unit ? countUnitMap[unit] : 1);
    }

    function timeReadable(sec) {
        if (sec >= 86400) {
            return Number(sec / 86400).toFixed(1) + (isZH ? " 天" : " days");
        }
        const d = new Date(Math.round(sec * 1000));
        function pad(i) {
            return ("0" + i).slice(-2);
        }
        let str = d.getUTCHours() + "h " + pad(d.getUTCMinutes()) + "m " + pad(d.getUTCSeconds()) + "s";
        return str;
    }

    // 完成時間如果不是今天，前面補上月/日，否則超過1天的排隊只顯示時:分:秒會看起來像算錯
    function formatCompletionClockTime(targetDate) {
        const pad2 = (i) => String(i).padStart(2, "0");
        const now = new Date();
        const clock = `${pad2(targetDate.getHours())}:${pad2(targetDate.getMinutes())}:${pad2(targetDate.getSeconds())}`;
        if (targetDate.toDateString() === now.toDateString()) {
            return clock;
        }
        return `${pad2(targetDate.getMonth() + 1)}/${pad2(targetDate.getDate())} ${clock}`;
    }

    function getInventoryCountByHrid(hrid) {
        let total = 0;
        for (const item of initData_characterItems) {
            if (item.itemHrid === hrid && item.itemLocationHrid === "/item_locations/inventory") {
                total += item.count;
            }
        }
        return total;
    }

    // 無限重複（maxCount===0）的動作，若會消耗材料，用目前庫存量反推還能做幾次；
    // 沒有消耗材料（例如採集類動作）就真的沒有上限，回傳 null 表示維持顯示「∞」
    function estimateMaxRepeatableCountByMaterials(actionHrid) {
        const inputItems = initData_actionDetailMap[actionHrid]?.inputItems;
        if (!inputItems || inputItems.length === 0) {
            return null;
        }
        let maxRepeatable = Infinity;
        for (const input of inputItems) {
            const need = input.count;
            if (!need || need <= 0) {
                continue;
            }
            const have = getInventoryCountByHrid(input.itemHrid);
            maxRepeatable = Math.min(maxRepeatable, Math.floor(have / need));
        }
        return Number.isFinite(maxRepeatable) ? Math.max(0, maxRepeatable) : null;
    }

    GM_addStyle(`div.Header_actionName__31-L2 {
        overflow: visible !important;
        white-space: normal !important;
        height: auto !important;
      }`);

    GM_addStyle(`span.NavigationBar_label__1uH-y {
        width: 10px !important;
      }`);

    /* 物品 ToolTips */
    const tooltipObserver = new MutationObserver(async function (mutations) {
        for (const mutation of mutations) {
            for (const added of mutation.addedNodes) {
                // 加到 body 的也可能是文字節點（沒有 classList）
                if (added.classList?.contains("MuiTooltip-popper")) {
                    if (added.querySelector("div.ItemTooltipText_name__2JAHA")) {
                        await handleTooltipItem(added);
                    } else if (added.querySelector("div.QueuedActions_queuedActionsEditMenu__3OoQH")) {
                        handleActionQueueMenue(added.querySelector("div.QueuedActions_queuedActionsEditMenu__3OoQH"));
                    }
                }
            }
        }
    });
    tooltipObserver.observe(document.body, { attributes: false, childList: true, characterData: false });

    /* 倉庫小工具（參考 MWITools 26.x：雙擊開市場、右鍵開完寶箱、寶箱期望價值） */
    // 從倉庫物品格往上找遊戲的 Item 元件，拿 itemHrid / hash / 開箱函式等 props
    function findInventoryItemComponent(itemElement) {
        if (!itemElement) {
            return null;
        }
        const fiberKey = Reflect.ownKeys(itemElement).find((key) => typeof key === "string" && /^__react(Fiber|InternalInstance)\$/.test(key));
        let fiber = fiberKey ? itemElement[fiberKey] : null;
        for (let depth = 0; fiber && depth < 30; depth++, fiber = fiber.return) {
            const instance = fiber.stateNode;
            const props = instance?.props ?? fiber.memoizedProps;
            if (props?.itemHrid && props.hash) {
                return { props, instance };
            }
        }
        return null;
    }

    // 只處理真正的倉庫格子（收益面板也借用倉庫的樣式，要排除）
    function getInventoryItemElement(target) {
        const itemElement = target?.closest?.('div[class*="Item_itemContainer"]');
        if (!itemElement?.closest('div[class*="Inventory_items"]') || itemElement.closest(".profit-pannel")) {
            return null;
        }
        return itemElement;
    }

    function findGamePageComponent() {
        const gamePageElement = document.querySelector('[class^="GamePage"]');
        if (!gamePageElement) {
            return null;
        }
        const fiberKey = Reflect.ownKeys(gamePageElement).find((key) => typeof key === "string" && key.startsWith("__reactFiber$"));
        let fiber = fiberKey ? gamePageElement[fiberKey] : null;
        for (let depth = 0; fiber && depth < 10; depth++, fiber = fiber.return) {
            if (typeof fiber.stateNode?.handleGoToMarketplace === "function") {
                return fiber.stateNode;
            }
        }
        return null;
    }

    // 雙擊可交易物品 → 打開它的市場頁（用遊戲自己的「前往市場」）
    function handleInventoryMarketDoubleClick(event) {
        if (!settingsMap.inventoryMarketDoubleClick.isTrue || (event.button && event.button !== 0)) {
            return;
        }
        const itemComponent = findInventoryItemComponent(getInventoryItemElement(event.target));
        const itemHrid = itemComponent?.props.itemHrid;
        if (!itemHrid || !initData_itemDetailMap?.[itemHrid]?.isTradable) {
            return;
        }
        const gamePage = findGamePageComponent();
        if (!gamePage) {
            return;
        }
        event.preventDefault();
        event.stopPropagation();
        gamePage.handleGoToMarketplace(itemHrid, Number(itemComponent.props.enhancementLevel) || 0);
    }

    // 一次能開幾個：堆疊數量；要鑰匙的寶箱再受鑰匙數限制
    function getLootOpenAllCount(stackCount, isKeyRequired, keyCount) {
        const count = isKeyRequired ? Math.min(Number(stackCount) || 0, Number(keyCount) || 0) : Number(stackCount) || 0;
        return Math.max(0, Math.floor(count));
    }

    // 右鍵寶箱 → 一次開完（遊戲原本右鍵只開 1 個）；不是寶箱就交回遊戲原本的右鍵行為
    function handleInventoryLootContextMenu(event) {
        if (!settingsMap.inventoryLootOpenAll.isTrue || event.button !== 2) {
            return;
        }
        const itemElement = getInventoryItemElement(event.target);
        if (!itemElement || event.target.closest('[class*="Item_actionMenu"]')) {
            return;
        }
        const lootItem = findInventoryItemComponent(itemElement);
        const itemDetail = initData_itemDetailMap?.[lootItem?.props.itemHrid];
        if (!lootItem || itemDetail?.categoryHrid !== "/item_categories/loot" || typeof lootItem.props.openLootHandler !== "function") {
            return;
        }
        // 可交易的開箱物（牛鈴袋）開了會變成不可交易的牛鈴、無法復原，不做一次開完，交回遊戲原本只開 1 個的行為
        if (itemDetail.isTradable) {
            return;
        }
        if (lootItem.instance?.canOpen?.() === false) {
            return;
        }
        const openCount = getLootOpenAllCount(lootItem.props.count, Boolean(itemDetail.openKeyItemHrid), lootItem.props.openLootKeyCount);
        if (openCount < 1) {
            return;
        }
        event.preventDefault();
        event.stopImmediatePropagation();
        lootItem.props.openLootHandler(lootItem.props.hash, openCount);
    }

    // 寶箱產物的變賣價值：可交易物品扣市場稅；產物本身又是寶箱就往下估（最多 3 層）
    function getLootDropSaleValue(itemHrid, itemDetailMap, openableLootDropMap, marketAPIJson, isSellAtAsk, depth) {
        if (itemHrid === "/items/coin") {
            return 1;
        }
        const marketPrices = marketAPIJson?.marketData?.[itemHrid]?.[0];
        if (itemDetailMap?.[itemHrid]?.isTradable && marketPrices) {
            const price = isSellAtAsk ? marketPrices.a : marketPrices.b;
            if (!(price > 0)) {
                return 0;
            }
            const taxRate = itemHrid === "/items/bag_of_10_cowbells" ? 0.18 : 0.04;
            return price * (1 - taxRate);
        }
        if (depth < 3 && openableLootDropMap?.[itemHrid]) {
            return calculateLootChestValue(itemHrid, itemDetailMap, openableLootDropMap, marketAPIJson, isSellAtAsk, depth + 1).netValue;
        }
        return 0;
    }

    /**
     * 開一個寶箱的期望價值
     * @returns {{grossValue: number, keyCost: number, netValue: number}} - 產物期望價值、鑰匙成本（以賣單價立即買入）、淨值
     */
    function calculateLootChestValue(itemHrid, itemDetailMap, openableLootDropMap, marketAPIJson, isSellAtAsk, depth = 0) {
        let grossValue = 0;
        for (const drop of openableLootDropMap?.[itemHrid] || []) {
            const dropRate = Number.isFinite(drop.dropRate) ? drop.dropRate : 1;
            const expectedCount = dropRate * ((drop.minCount + drop.maxCount) / 2);
            grossValue += expectedCount * getLootDropSaleValue(drop.itemHrid, itemDetailMap, openableLootDropMap, marketAPIJson, isSellAtAsk, depth);
        }
        let keyCost = 0;
        const keyItemHrid = itemDetailMap?.[itemHrid]?.openKeyItemHrid;
        if (keyItemHrid) {
            const keyPrices = marketAPIJson?.marketData?.[keyItemHrid]?.[0];
            keyCost = keyPrices?.a > 0 ? keyPrices.a : keyPrices?.b > 0 ? keyPrices.b : 0;
        }
        return { grossValue, keyCost, netValue: grossValue - keyCost };
    }

    function buildLootChestTooltipHtml(itemHrid, amount, marketJson) {
        if (!settingsMap.lootChestEstimate.isTrue || !initData_openableLootDropMap?.[itemHrid] || !marketJson?.marketData) {
            return "";
        }
        // 可交易的開箱物（牛鈴袋）本身就有市價；產物（牛鈴）不可交易、估值為 0，顯示「開箱期望：0」只會誤導
        if (initData_itemDetailMap?.[itemHrid]?.isTradable) {
            return "";
        }
        const chestValue = calculateLootChestValue(itemHrid, initData_itemDetailMap, initData_openableLootDropMap, marketJson, settingsMap.lootSellAtAsk.isTrue);
        const keyText = chestValue.keyCost > 0 ? (isZH ? `（已扣鑰匙 ${numberFormatter(chestValue.keyCost)}）` : ` (key ${numberFormatter(chestValue.keyCost)} deducted)`) : "";
        const totalText = amount > 0 ? (isZH ? `，${amount} 個共 ${numberFormatter(chestValue.netValue * amount)}` : `, ${amount} total ${numberFormatter(chestValue.netValue * amount)}`) : "";
        return `<div style="color: ${SCRIPT_COLOR_TOOLTIP};">${isZH ? "開箱期望：" : "Open value: "}${numberFormatter(chestValue.netValue)}${keyText}${totalText}</div>`;
    }

    document.addEventListener("dblclick", handleInventoryMarketDoubleClick, true);
    document.addEventListener("contextmenu", handleInventoryLootContextMenu, true);

    const actionHridToHouseNamesMap = {
        "/action_types/brewing": "/house_rooms/brewery",
        "/action_types/cheesesmithing": "/house_rooms/forge",
        "/action_types/cooking": "/house_rooms/kitchen",
        "/action_types/crafting": "/house_rooms/workshop",
        "/action_types/foraging": "/house_rooms/garden",
        "/action_types/milking": "/house_rooms/dairy_barn",
        "/action_types/tailoring": "/house_rooms/sewing_parlor",
        "/action_types/woodcutting": "/house_rooms/log_shed",
        "/action_types/alchemy": "/house_rooms/laboratory",
    };

    // 裝備給這個專業的加成（%）。直接用遊戲算好的合計，裝備、強化等級、符石都在裡面
    function getNoncombatStatPercent(actionHrid, statSuffix) {
        const skillName = initData_actionDetailMap[actionHrid].type.replace("/action_types/", "");
        const total = (initData_noncombatStats?.[`skilling${statSuffix}`] || 0) + (initData_noncombatStats?.[`${skillName}${statSuffix}`] || 0);
        return Number(total * 100).toFixed(1);
    }

    function getToolsSpeedBuffByActionHrid(actionHrid) {
        return getNoncombatStatPercent(actionHrid, "Speed");
    }

    function getItemEffiBuffByActionHrid(actionHrid) {
        return getNoncombatStatPercent(actionHrid, "Efficiency");
    }

    function getHousesEffBuffByActionHrid(actionHrid) {
        const houseName = actionHridToHouseNamesMap[initData_actionDetailMap[actionHrid].type];
        if (!houseName) {
            return 0;
        }
        const house = initData_characterHouseRoomMap[houseName];
        if (!house) {
            return 0;
        }
        return house.level * 1.5;
    }

    function getTeaBuffsByActionHrid(actionHrid) {
        const teaBuffs = {
            efficiency: 0, // Efficiency tea, specific teas, -Artisan tea.
            quantity: 0, // Gathering tea, Gourmet tea.
            lessResource: 0, // Artisan tea.
            extraExp: 0, // Wisdom tea. Not used.
            upgradedProduct: 0, // Processing tea. Not used.
        };

        const actionTypeId = initData_actionDetailMap[actionHrid].type;
        const teaList = initData_actionTypeDrinkSlotsMap[actionTypeId];
        for (const tea of teaList) {
            if (!tea || !tea.itemHrid) {
                continue;
            }

            for (const buff of initData_itemDetailMap[tea.itemHrid].consumableDetail.buffs) {
                if (buff.typeHrid === "/buff_types/artisan") {
                    teaBuffs.lessResource += buff.flatBoost * 100;
                } else if (buff.typeHrid === "/buff_types/action_level") {
                    teaBuffs.efficiency -= buff.flatBoost;
                } else if (buff.typeHrid === "/buff_types/gathering") {
                    teaBuffs.quantity += buff.flatBoost * 100;
                } else if (buff.typeHrid === "/buff_types/gourmet") {
                    teaBuffs.quantity += buff.flatBoost * 100;
                } else if (buff.typeHrid === "/buff_types/wisdom") {
                    teaBuffs.extraExp += buff.flatBoost * 100;
                } else if (buff.typeHrid === "/buff_types/processing") {
                    teaBuffs.upgradedProduct += buff.flatBoost * 100;
                } else if (buff.typeHrid === "/buff_types/efficiency") {
                    teaBuffs.efficiency += buff.flatBoost * 100;
                } else if (buff.typeHrid === `/buff_types/${actionTypeId.replace("/action_types/", "")}_level`) {
                    teaBuffs.efficiency += buff.flatBoost;
                }
            }
        }

        return teaBuffs;
    }

    // 市價檔用 -1 代表沒有人掛單，不能當成價格；沒有這一側的價格時回傳 null
    function readMarketPrice(marketJson, itemHrid) {
        const level0Price = marketJson?.marketData?.[itemHrid]?.[0];
        const toPrice = (price) => (Number.isFinite(price) && price >= 0 ? price : null);
        return { ask: toPrice(level0Price?.a), bid: toPrice(level0Price?.b) };
    }

    // 買進成本：沒有賣單就改用收購價估算（反之亦然），兩邊都沒有才當 0；
    // priceSource 讓畫面能標示出「這是估算」或「沒算進去」
    function getBuyCost(marketJson, itemHrid) {
        const { ask, bid } = readMarketPrice(marketJson, itemHrid);
        const priceSource = ask !== null ? "ask" : bid !== null ? "bid" : "none";
        // listedText：表格裡照實顯示目前的掛單，沒有掛單就是「-」，不拿估算值冒充
        const toText = (price) => (price === null ? "-" : numberFormatter(price));
        return { ask: ask ?? bid ?? 0, bid: bid ?? ask ?? 0, priceSource, listedText: { ask: toText(ask), bid: toText(bid) } };
    }

    async function handleTooltipItem(tooltip) {
        const itemNameElems = tooltip.querySelectorAll("div.ItemTooltipText_name__2JAHA span");

        // 带强化等级的物品单独处理
        if (itemNameElems.length > 1) {
            handleItemTooltipWithEnhancementLevel(tooltip);
            return;
        }

        const itemNameElem = itemNameElems[0];
        let itemName = getOriTextFromElement(itemNameElem);
        if (isZHInGameSetting) {
            itemName = getItemEnNameFromZhName(itemName);
        }
        const itemHrid = itemEnNameToHridMap[itemName];

        let amount = 0;
        let insertAfterElem = null;
        const amountSpan = tooltip.querySelectorAll("span")[1];
        if (amountSpan) {
            amount = +getOriTextFromElement(amountSpan).split(": ")[1].replaceAll(THOUSAND_SEPERATOR, "");
            insertAfterElem = amountSpan.parentNode.nextSibling;
        } else {
            insertAfterElem = tooltip.querySelectorAll("span")[0].parentNode.nextSibling;
        }

        let appendHTMLStr = "";
        let marketJson = null;
        let ask = null;
        let bid = null;

        // 物品市场价格
        if (settingsMap.itemTooltip_prices.isTrue) {
            marketJson = await fetchMarketJSON();
            if (!marketJson || !marketJson.marketData) {
                console.error("jsonObj null");
            }

            ask = marketJson?.marketData[itemHrid]?.[0]?.a ?? 0;
            bid = marketJson?.marketData[itemHrid]?.[0]?.b ?? 0;
            appendHTMLStr += `
        <div style="color: ${SCRIPT_COLOR_TOOLTIP};">${isZH ? "價格: " : "Price: "}${numberFormatter(ask)} / ${numberFormatter(bid)} (${ask && ask > 0 ? numberFormatter(ask * amount) : ""
                } / ${bid && bid > 0 ? numberFormatter(bid * amount) : ""})</div>
        `;
        }

        // 寶箱開箱期望價值（只有寶箱才需要市價）
        if (settingsMap.lootChestEstimate.isTrue && initData_openableLootDropMap?.[itemHrid]) {
            appendHTMLStr += buildLootChestTooltipHtml(itemHrid, amount, marketJson || (await fetchMarketJSON()));
        }

        // 消耗品回复计算
        if (settingsMap.showConsumTips.isTrue) {
            let itemDetail = initData_itemDetailMap[itemHrid];
            const hp = itemDetail?.consumableDetail?.hitpointRestore;
            const mp = itemDetail?.consumableDetail?.manapointRestore;
            const cd = itemDetail?.consumableDetail?.cooldownDuration;
            if (hp && cd) {
                const hpPerMiniute = (60 / (cd / 1000000000)) * hp;
                const pricePer100Hp = ask ? ask / (hp / 100) : null;
                const usePerday = (24 * 60 * 60) / (cd / 1000000000);
                appendHTMLStr += `<div style="color: ${SCRIPT_COLOR_TOOLTIP}; font-size: 0.625rem;">${pricePer100Hp ? pricePer100Hp.toFixed(0) + (isZH ? "金/100血, " : "coins/100hp, ") : ""
                    }${hpPerMiniute.toFixed(0) + (isZH ? "血/分" : "hp/min")}, ${usePerday.toFixed(0)}${isZH ? "個/天" : "/day"}</div>`;
            } else if (mp && cd) {
                const mpPerMiniute = (60 / (cd / 1000000000)) * mp;
                const pricePer100Mp = ask ? ask / (mp / 100) : null;
                const usePerday = (24 * 60 * 60) / (cd / 1000000000);
                appendHTMLStr += `<div style="color: ${SCRIPT_COLOR_TOOLTIP}; font-size: 0.625rem;">${pricePer100Mp ? pricePer100Mp.toFixed(0) + (isZH ? "金/100藍, " : "coins/100hp, ") : ""
                    }${mpPerMiniute.toFixed(0) + (isZH ? "藍/分" : "hp/min")}, ${usePerday.toFixed(0)}${isZH ? "個/天" : "/day"}</div>`;
            } else if (cd) {
                const usePerday = (24 * 60 * 60) / (cd / 1000000000);
                appendHTMLStr += `<div style="color: ${SCRIPT_COLOR_TOOLTIP}">${usePerday.toFixed(0)}${isZH ? "個/天" : "/day"}</div>`;
            }
        }

        // 生产利润计算
        if (
            settingsMap.itemTooltip_profit.isTrue &&
            marketJson &&
            getActionHridFromItemName(itemName) &&
            initData_actionDetailMap &&
            initData_itemDetailMap
        ) {
            // 区分生产类动作和采集类动作
            const isProduction =
                initData_actionDetailMap[getActionHridFromItemName(itemName)].inputItems &&
                initData_actionDetailMap[getActionHridFromItemName(itemName)].inputItems.length > 0;

            const actionHrid = getActionHridFromItemName(itemName);
            // 茶效率
            const teaBuffs = getTeaBuffsByActionHrid(actionHrid);

            // 原料信息
            let inputItems = [];
            let totalResourcesAskPricePerAction = 0;
            let totalResourcesBidPricePerAction = 0;
            // 沒有賣單的原料 / 飲料：成本是估算的，或根本沒算進去，最後在利潤下方註明
            const estimatedCostNames = new Set();
            const missingCostNames = new Set();
            const getNotedBuyCost = (costItemHrid) => {
                const cost = getBuyCost(marketJson, costItemHrid);
                const costItemName = (isZH && ZHItemNames[costItemHrid]) || initData_itemDetailMap[costItemHrid]?.name || costItemHrid;
                if (cost.priceSource === "bid") estimatedCostNames.add(costItemName);
                if (cost.priceSource === "none") missingCostNames.add(costItemName);
                return cost;
            };

            if (isProduction) {
                inputItems = JSON.parse(JSON.stringify(initData_actionDetailMap[actionHrid].inputItems));
                for (const item of inputItems) {
                    item.name = initData_itemDetailMap[item.itemHrid].name;
                    item.zhName = ZHItemNames[item.itemHrid];
                    const cost = getNotedBuyCost(item.itemHrid);
                    item.perAskPrice = cost.ask;
                    item.perBidPrice = cost.bid;
                    item.listedText = cost.listedText;
                    totalResourcesAskPricePerAction += item.perAskPrice * item.count;
                    totalResourcesBidPricePerAction += item.perBidPrice * item.count;
                }

                // 茶减少原料消耗（对于升级物品，不影响上一级物品消耗）
                const lessResourceBuff = teaBuffs.lessResource;
                totalResourcesAskPricePerAction *= 1 - lessResourceBuff / 100;
                totalResourcesBidPricePerAction *= 1 - lessResourceBuff / 100;

                // 上级物品作为原料
                const upgradedFromItemHrid = initData_actionDetailMap[actionHrid]?.upgradeItemHrid;
                let upgradedFromItemName = null;
                let upgradedFromItemZhName = null;
                let upgradedFromItemAsk = null;
                let upgradedFromItemBid = null;
                let upgradedFromItemListedText = null;
                if (upgradedFromItemHrid) {
                    upgradedFromItemName = initData_itemDetailMap[upgradedFromItemHrid].name;
                    upgradedFromItemZhName = ZHItemNames[upgradedFromItemHrid];
                    const cost = getNotedBuyCost(upgradedFromItemHrid);
                    upgradedFromItemAsk += cost.ask;
                    upgradedFromItemBid += cost.bid;
                    upgradedFromItemListedText = cost.listedText;
                    totalResourcesAskPricePerAction += upgradedFromItemAsk;
                    totalResourcesBidPricePerAction += upgradedFromItemBid;
                }

                // 使用表格显示原料信息
                appendHTMLStr += `
                                <div style="color: ${SCRIPT_COLOR_TOOLTIP}; font-size: 0.625rem;">
                                    <table style="width:100%; border-collapse: collapse;">
                                        <tr style="border-bottom: 1px solid ${SCRIPT_COLOR_TOOLTIP};">
                                            <th style="text-align: left;">${isZH ? "原料" : "Material"}</th>
                                            <th style="text-align: center;">${isZH ? "數量" : "Count"}</th>
                                            <th style="text-align: right;">${isZH ? "出售價" : "Ask"}</th>
                                            <th style="text-align: right;">${isZH ? "收購價" : "Bid"}</th>
                                        </tr>
                                        <tr style="border-bottom: 1px solid ${SCRIPT_COLOR_TOOLTIP};">
                                            <td style="text-align: left;"><b>${isZH ? "合計" : "Total"}</b></td>
                                            <td style="text-align: center;"><b>${inputItems.reduce((sum, item) => sum + item.count, 0)}</b></td>
                                            <td style="text-align: right;"><b>${numberFormatter(totalResourcesAskPricePerAction)}</b></td>
                                            <td style="text-align: right;"><b>${numberFormatter(totalResourcesBidPricePerAction)}</b></td>
                                        </tr>`;

                for (const item of inputItems) {
                    appendHTMLStr += `
                                        <tr>
                                            <td style="text-align: left;">${isZH ? item.zhName : item.name}</td>
                                            <td style="text-align: center;">${item.count}</td>
                                            <td style="text-align: right;">${item.listedText.ask}</td>
                                            <td style="text-align: right;">${item.listedText.bid}</td>
                                        </tr>`;
                }
                appendHTMLStr += `</table></div>`;

                if (upgradedFromItemHrid) {
                    appendHTMLStr += `
                    <div style="color: ${SCRIPT_COLOR_TOOLTIP}; font-size: 0.625rem;"> ${isZH ? upgradedFromItemZhName : upgradedFromItemName
                        }: ${upgradedFromItemListedText.ask} / ${upgradedFromItemListedText.bid}</div>
                    `;
                }
            }

            // 消耗饮料
            let drinksConsumedPerHourAskPrice = 0;
            let drinksConsumedPerHourBidPrice = 0;

            const drinksList = initData_actionTypeDrinkSlotsMap[initData_actionDetailMap[actionHrid].type];
            for (const drink of drinksList) {
                if (!drink || !drink.itemHrid) {
                    continue;
                }
                const cost = getNotedBuyCost(drink.itemHrid);
                drinksConsumedPerHourAskPrice += cost.ask * 12;
                drinksConsumedPerHourBidPrice += cost.bid * 12;
            }

            // 每小时动作数（包含工具缩减动作时间）
            const baseTimePerActionSec = initData_actionDetailMap[actionHrid].baseTimeCost / 1000000000;
            const toolPercent = getToolsSpeedBuffByActionHrid(actionHrid);
            const actualTimePerActionSec = baseTimePerActionSec / (1 + toolPercent / 100);

            let actionPerHour = 3600 / actualTimePerActionSec;

            // 每小时产品数
            let droprate = null;
            if (isProduction) {
                droprate = initData_actionDetailMap[actionHrid].outputItems[0].count;
            } else {
                droprate =
                    (initData_actionDetailMap[actionHrid].dropTable[0].minCount + initData_actionDetailMap[actionHrid].dropTable[0].maxCount) / 2;
            }
            let itemPerHour = actionPerHour * droprate;

            // 等级碾压提高效率（人物等级不及最低要求等级时，按最低要求等级计算）
            const requiredLevel = initData_actionDetailMap[actionHrid].levelRequirement.level;
            let currentLevel = requiredLevel;
            for (const skill of initData_characterSkills) {
                if (skill.skillHrid === initData_actionDetailMap[actionHrid].levelRequirement.skillHrid) {
                    currentLevel = skill.level;
                    break;
                }
            }
            const levelEffBuff = currentLevel - requiredLevel > 0 ? currentLevel - requiredLevel : 0;

            // 房子效率
            const houseEffBuff = getHousesEffBuffByActionHrid(actionHrid);

            // 特殊装备效率
            const itemEffiBuff = Number(getItemEffiBuffByActionHrid(actionHrid));

            // 总效率影响动作数/生产物品数
            actionPerHour *= 1 + (levelEffBuff + houseEffBuff + teaBuffs.efficiency + itemEffiBuff) / 100;
            itemPerHour *= 1 + (levelEffBuff + houseEffBuff + teaBuffs.efficiency + itemEffiBuff) / 100;

            // 茶额外产品数量（不消耗原料）
            const extraFreeItemPerHour = (itemPerHour * teaBuffs.quantity) / 100;

            // 出售市场税
            const bidAfterTax = Math.max(bid, 0) * 0.96; // bid 是 -1 代表沒人收購

            // 每小时利润
            const profitPerHour =
                itemPerHour * (bidAfterTax - totalResourcesAskPricePerAction / droprate) +
                extraFreeItemPerHour * bidAfterTax -
                drinksConsumedPerHourAskPrice;

            appendHTMLStr += `<div style="color: ${SCRIPT_COLOR_TOOLTIP}; font-size: 0.625rem;">${isZH
                    ? "生產利潤(賣單價進、買單價出，包含銷售稅；不包括加工茶、社區增益、稀有掉落、袋子飲食增益；刷新網頁更新人物數據)："
                    : "Production profit(Sell price in, bid price out, including sales tax; Not including processing tea, comm buffs, rare drops, pouch consumables buffs; Refresh page to update player data): "
                }</div>`;

            appendHTMLStr += `<div style="color: ${SCRIPT_COLOR_TOOLTIP}; font-size: 0.625rem;">${baseTimePerActionSec.toFixed(2)}s ${isZH ? "基礎速度" : "base speed,"
                } x${droprate} ${isZH ? "基礎掉率" : "base drop rate,"} +${toolPercent}%${isZH ? "工具速度" : " tool speed,"} +${levelEffBuff}%${isZH ? "等級效率" : " level eff,"
                } +${houseEffBuff}%${isZH ? "房子效率" : " house eff,"} +${teaBuffs.efficiency}%${isZH ? "茶效率" : " tea eff,"} +${itemEffiBuff}%${isZH ? "裝備效率" : " equipment eff,"
                } +${teaBuffs.quantity}%${isZH ? "茶額外數量" : " tea extra outcome,"} +${teaBuffs.lessResource}%${isZH ? "茶減少消耗" : " tea lower resource"
                }</div>`;

            appendHTMLStr += `<div style="color: ${SCRIPT_COLOR_TOOLTIP}; font-size: 0.625rem;">${isZH ? "每小時飲料消耗: " : "Drinks consumed per hour: "
                }${numberFormatter(drinksConsumedPerHourAskPrice)}  / ${numberFormatter(drinksConsumedPerHourBidPrice)}</div>`;

            appendHTMLStr += `<div style="color: ${SCRIPT_COLOR_TOOLTIP}; font-size: 0.625rem;">${isZH ? "每小時動作" : "Actions per hour"} ${Number(
                actionPerHour
            ).toFixed(1)}${isZH ? " 次" : " times"}, ${isZH ? "每小時生產" : "Production per hour"} ${Number(
                itemPerHour + extraFreeItemPerHour
            ).toFixed(1)}${isZH ? " 個" : " items"}</div>`;

            appendHTMLStr += `<div style="color: ${SCRIPT_COLOR_TOOLTIP};">${isZH ? "利潤: " : "Profit: "}${numberFormatter(
                profitPerHour / actionPerHour
            )}${isZH ? "/動作" : "/action"}, ${numberFormatter(profitPerHour)}${isZH ? "/小時" : "/hour"}, ${numberFormatter(24 * profitPerHour)}${isZH ? "/天" : "/day"
                }</div>`;

            const nameSeparator = isZH ? "、" : ", ";
            if (estimatedCostNames.size > 0) {
                const names = [...estimatedCostNames].join(nameSeparator);
                appendHTMLStr += `<div style="color: ${SCRIPT_COLOR_ALERT}; font-size: 0.625rem;">${isZH
                        ? `※ ${names} 目前沒有賣單，成本用收購價估算，實際可能更高`
                        : `* No sell listings for ${names}; cost estimated from bid price, actual cost may be higher`
                    }</div>`;
            }
            if (missingCostNames.size > 0) {
                const names = [...missingCostNames].join(nameSeparator);
                appendHTMLStr += `<div style="color: ${SCRIPT_COLOR_ALERT}; font-size: 0.625rem;">${isZH
                        ? `※ ${names} 沒有市價，成本沒有計入，實際利潤會更低`
                        : `* No market price for ${names}; cost not included, actual profit is lower`
                    }</div>`;
            }
        }

        insertAfterElem.insertAdjacentHTML("afterend", appendHTMLStr);

        // Make sure the tooltip is fully visible in the viewport
        const tootip = insertAfterElem.closest(".MuiTooltip-popper");
        const fixOverflow = (tootip) => {
            if (!tootip.isConnected) {
                return;
            }
            const bBox = tootip.getBoundingClientRect();
            if (bBox.top < 0 || bBox.bottom > window.innerHeight) {
                const transformString = tootip.style.transform.split(/\w+\(|\);?/);
                const transformValues = transformString[1].split(/,\s?/g).map((numStr) => parseInt(numStr));
                tootip.style.transform = `translate3d(${transformValues[0]}px, 0px, ${transformValues[2]}px)`;
            }
        };
        setTimeout(fixOverflow, 100, tootip); // A delay is added because the game seems to reset the style if applied immediately.
    }

    // 有收購價、商店價就都要離譜才算；兩個都沒有就沒得比，照原價
    function isImplausibleAskPrice(ask, bid, vendorPrice) {
        const hasBid = bid > 0;
        const hasVendorPrice = vendorPrice > 0;
        if (!(ask > 0) || (!hasBid && !hasVendorPrice)) {
            return false;
        }
        return (!hasBid || ask > bid * MAX_ASK_TO_BID_RATIO) && (!hasVendorPrice || ask > vendorPrice * MAX_ASK_TO_VENDOR_PRICE_RATIO);
    }

    // 便宜物品的賣單被買光後，有人掛天價（例如藍莓蛋糕 900B）就會變成唯一賣價，房子、背包、總資產跟著暴增。
    // 這種賣價改成 -1（沒有賣單），其他地方本來就會處理。只看 +0：強化裝備的收購價常常很低，倍數不能比
    function removeImplausibleAskPrices(marketData, itemDetailMap) {
        for (const [itemHrid, levels] of Object.entries(marketData)) {
            const basePrice = levels?.[0];
            if (basePrice && isImplausibleAskPrice(basePrice.a, basePrice.b, itemDetailMap?.[itemHrid]?.sellPrice)) {
                console.warn(`MWITools ignore implausible ask price of ${itemHrid}: ${basePrice.a}`);
                basePrice.a = -1;
            }
        }
    }

    function validateMarketJsonFetch(jsonStr, isSave) {
        if (!jsonStr) {
            console.error("validateMarketJson jsonStr is null");
            return null;
        }

        let jsonObj = null;
        try {
            jsonObj = JSON.parse(jsonStr);
        } catch (error) {
            console.error("validateMarketJson failed to parse JSON:", error.message);
        }

        if (jsonObj && jsonObj.timestamp && jsonObj.marketData) {
            removeImplausibleAskPrices(jsonObj.marketData, initData_itemDetailMap);

            // Add modifications to API data
            jsonObj.marketData["/items/coin"] = { 0: { a: 1, b: 1 } };
            jsonObj.marketData["/items/task_token"] = { 0: { a: 0, b: 0 } };
            jsonObj.marketData["/items/cowbell"] = { 0: { a: 0, b: 0 } };

            jsonObj.marketData["/items/small_treasure_chest"] = { 0: { a: 0, b: 0 } };
            jsonObj.marketData["/items/medium_treasure_chest"] = { 0: { a: 0, b: 0 } };
            jsonObj.marketData["/items/large_treasure_chest"] = { 0: { a: 0, b: 0 } };

            jsonObj.marketData["/items/basic_task_badge"] = { 0: { a: 0, b: 0 } };
            jsonObj.marketData["/items/advanced_task_badge"] = { 0: { a: 0, b: 0 } };
            jsonObj.marketData["/items/expert_task_badge"] = { 0: { a: 0, b: 0 } };

            if (isSave) {
                console.log(jsonObj);
                localStorage.setItem("MWITools_marketAPI_timestamp", Date.now());
                localStorage.setItem("MWITools_marketAPI_json", JSON.stringify(jsonObj));
            }

            return jsonObj;
        } else {
            console.error("validateMarketJson invalid json structure");
            return null;
        }
    }

    async function fetchMarketJSON(forceFetch = false) {
        // console.log(GM_xmlhttpRequest); // Tampermonkey
        // console.log(GM.xmlHttpRequest); // Tampermonkey promise based, Greasemonkey 4.0+

        // Has recently fetched
        if (
            !forceFetch &&
            localStorage.getItem("MWITools_marketAPI_timestamp") &&
            Date.now() - localStorage.getItem("MWITools_marketAPI_timestamp") < 3600000 // 1 hr
        ) {
            return JSON.parse(localStorage.getItem("MWITools_marketAPI_json"));
        }

        // Broswer does not support fetch
        const sendRequest =
            typeof GM.xmlHttpRequest === "function" ? GM.xmlHttpRequest : typeof GM_xmlhttpRequest === "function" ? GM_xmlhttpRequest : null;
        if (typeof sendRequest != "function") {
            console.error("fetchMarketJSON null GM xmlHttpRequest function");
            if (!isUsingExpiredMarketJson) {
                reasonForUsingExpiredMarketJson += new Date().toUTCString() + " Setting isUsingExpiredMarketJson to true:\n";
                reasonForUsingExpiredMarketJson += "GM_xmlhttpRequest " + typeof GM_xmlhttpRequest + "\n";
                reasonForUsingExpiredMarketJson += "GM.xmlHttpRequest " + typeof GM.xmlHttpRequest + "\n";
            }
            isUsingExpiredMarketJson = true;
            const alertDiv = document.querySelector("div#script_api_fail_alert");
            if (alertDiv) {
                alertDiv.style.display = "block";
            }
            reasonForUsingExpiredMarketJson += "\nusing hard-coded backup version\n";

            const jsonStr = MARKET_JSON_LOCAL_BACKUP;
            return validateMarketJsonFetch(jsonStr, false);
        }

        // Start fetch
        console.log("fetchMarketJSON fetch start");
        reasonForUsingExpiredMarketJson += new Date().toUTCString() + " fetch start \n";
        const response = await sendRequest({
            url: MARKET_API_URL,
            method: "GET",
            synchronous: true,
            timeout: 5000,
            onload: (response) => {
                if (response.status == 200) {
                    console.log("fetchMarketJSON fetch success 200");
                    reasonForUsingExpiredMarketJson += new Date().toUTCString() + " fetch onload 200 \n";
                } else {
                    console.error("fetchMarketJSON fetch onload with HTTP status failure " + response.status);
                    reasonForUsingExpiredMarketJson += new Date().toUTCString() + " fetch onload NOT 200 \n";
                }
            },
            onabort: () => {
                console.error("fetchMarketJSON fetch onabort");
                reasonForUsingExpiredMarketJson += new Date().toUTCString() + " fetch onabort \n";
            },
            onerror: () => {
                console.error("fetchMarketJSON fetch onerror");
                reasonForUsingExpiredMarketJson += new Date().toUTCString() + " fetch onerror \n";
            },
            ontimeout: () => {
                console.error("fetchMarketJSON fetch ontimeout");
                reasonForUsingExpiredMarketJson += new Date().toUTCString() + " fetch ontimeout \n";
            },
        });
        console.log("fetchMarketJSON fetch end with response status: " + response?.status);
        reasonForUsingExpiredMarketJson += new Date().toUTCString() + " fetch end with response status " + response?.status + "\n";

        let jsonStr = response?.status === 200 ? response.responseText : null;
        let jsonObj = validateMarketJsonFetch(jsonStr, true);

        if (jsonObj) {
            isUsingExpiredMarketJson = false;
            reasonForUsingExpiredMarketJson = "";
            const alertDiv = document.querySelector("div#script_api_fail_alert");
            if (alertDiv) {
                alertDiv.style.display = "none";
            }
            return jsonObj;
        }

        // Fetch failed
        isUsingExpiredMarketJson = true;
        reasonForUsingExpiredMarketJson += new Date().toUTCString() + " Setting isUsingExpiredMarketJson to true:\n";
        reasonForUsingExpiredMarketJson += "Failed fetch";
        const alertDiv = document.querySelector("div#script_api_fail_alert");
        if (alertDiv) {
            alertDiv.style.display = "block";
        }

        // Try previously fetched version
        if (
            localStorage.getItem("MWITools_marketAPI_json") &&
            localStorage.getItem("MWITools_marketAPI_timestamp") &&
            JSON.parse(MARKET_JSON_LOCAL_BACKUP).timestamp * 1000 < localStorage.getItem("MWITools_marketAPI_timestamp")
        ) {
            console.error("fetchMarketJSON network error, using previously fetched version");
            const jsonStr = localStorage.getItem("MWITools_marketAPI_json");
            const jsonObj = validateMarketJsonFetch(jsonStr, false);
            if (jsonObj) {
                reasonForUsingExpiredMarketJson += "\nusing previously fetched version\n";
                return jsonObj;
            }
        }

        // Use hard-coded backup version
        reasonForUsingExpiredMarketJson += "\nusing hard-coded backup version\n";
        return validateMarketJsonFetch(MARKET_JSON_LOCAL_BACKUP, false);
    }

    function numberFormatter(num, digits = 1) {
        if (num === null || num === undefined) {
            return null;
        }
        if (num < 0) {
            return "-" + numberFormatter(-num);
        }
        const lookup = [
            { value: 1, symbol: "" },
            { value: 1e3, symbol: "k" },
            { value: 1e6, symbol: "M" },
        ];
        if (!settingsMap.displayCapMM.isTrue) {
            lookup.push({ value: 1e9, symbol: "B" });
        }
        const rx = /\.0+$|(\.[0-9]*[1-9])0+$/;
        var item = lookup
            .slice()
            .reverse()
            .find(function (item) {
                return num >= item.value;
            });
        return item ? (num / item.value).toFixed(digits).replace(rx, "$1") + item.symbol : "0";
    }

    function getActionHridFromItemName(name) {
        let newName = name.replace("Milk", "Cow");
        newName = newName.replace("Log", "Tree");
        newName = newName.replace("Cowing", "Milking");
        newName = newName.replace("Rainbow Cow", "Unicow");
        newName = newName.replace("Collector's Boots", "Collectors Boots");
        newName = newName.replace("Knight's Aegis", "Knights Aegis");
        if (!initData_actionDetailMap) {
            console.error("getActionHridFromItemName no initData_actionDetailMap: " + name);
            return null;
        }
        for (const action of Object.values(initData_actionDetailMap)) {
            if (action.name === newName) {
                return action.hrid;
            }
        }
        return null;
    }

    /* 动作面板 */
    const waitForActionPanelParent = () => {
        const targetNode = document.querySelector("div.GamePage_mainPanel__2njyb");
        if (targetNode) {
            console.log("start observe action panel");
            const actionPanelObserver = new MutationObserver(async function (mutations) {
                for (const mutation of mutations) {
                    for (const added of mutation.addedNodes) {
                        if (
                            added?.classList?.contains("Modal_modalContainer__3B80m") &&
                            added.querySelector("div.SkillActionDetail_regularComponent__3oCgr")
                        ) {
                            handleActionPanel(added.querySelector("div.SkillActionDetail_regularComponent__3oCgr"));
                        }
                    }
                }
            });
            actionPanelObserver.observe(targetNode, { attributes: false, childList: true, subtree: true });
        } else {
            setTimeout(waitForActionPanelParent, 200);
        }
    };

    async function handleActionPanel(panel) {
        if (!settingsMap.actionPanel_totalTime.isTrue) {
            return;
        }

        if (!panel.querySelector("div.SkillActionDetail_expGain__F5xHu")) {
            return; // 不处理战斗ActionPanel
        }
        let actionName = getOriTextFromElement(panel.querySelector("div.SkillActionDetail_name__3erHV"));
        if (isZHInGameSetting) {
            actionName = getActionEnNameFromZhName(actionName);
        }

        const exp = Number(
            getOriTextFromElement(panel.querySelector("div.SkillActionDetail_expGain__F5xHu"))
                .replaceAll(THOUSAND_SEPERATOR, "")
                .replaceAll(DECIMAL_SEPERATOR, ".")
        );

        const elems = panel.querySelectorAll("div.SkillActionDetail_value__dQjYH");
        const duration = Number(
            getOriTextFromElement(elems[elems.length - 2])
                .replaceAll(THOUSAND_SEPERATOR, "")
                .replaceAll(DECIMAL_SEPERATOR, ".")
                .replace("s", "")
        );
        const inputElem = panel.querySelector("div.SkillActionDetail_maxActionCountInput__1C0Pw input");

        const actionHrid = initData_actionDetailMap[getActionHridFromItemName(actionName)].hrid;
        const effBuff = 1 + getTotalEffiPercentage(actionHrid, false) / 100;

        // 显示总时间
        let hTMLStr = `<div id="showTotalTime" style="color: ${SCRIPT_COLOR_MAIN}; text-align: left;">${getTotalTimeStr(
            inputElem.value,
            duration,
            effBuff
        )}</div>`;
        const gatherDiv = inputElem.parentNode.parentNode.parentNode;
        gatherDiv.insertAdjacentHTML("afterend", hTMLStr);
        const showTotalTimeDiv = panel.querySelector("div#showTotalTime");

        panel.addEventListener("click", function (evt) {
            setTimeout(() => {
                showTotalTimeDiv.textContent = getTotalTimeStr(inputElem.value, duration, effBuff);
            }, 50);
        });
        inputElem.addEventListener("keyup", function (evt) {
            if (inputElem.value.toLowerCase().includes("k") || inputElem.value.toLowerCase().includes("m")) {
                reactInputTriggerHack(inputElem, inputElem.value.toLowerCase().replaceAll("k", "000").replaceAll("m", "000000"));
            }
            showTotalTimeDiv.textContent = getTotalTimeStr(inputElem.value, duration, effBuff);
        });

        let appendAfterElem = showTotalTimeDiv;

        // 显示快捷按钮
        if (settingsMap.actionPanel_totalTime_quickInputs.isTrue) {
            hTMLStr = `<div id="quickInputHourButtons" style="color: ${SCRIPT_COLOR_MAIN}; text-align: left; display:flex;">${isZH ? "做 " : "Do "}</div>`;
            showTotalTimeDiv.insertAdjacentHTML("afterend", hTMLStr);
            const quickInputHourButtonsDiv = panel.querySelector("div#quickInputHourButtons");

            const presetHours = [0.5, 1, 2, 3, 4, 5, 6, 10, 12, 24];
            for (const value of presetHours) {
                const btn = document.createElement("button");
                btn.className = "Button_button__1Fe9z Button_small__3fqC7";
                btn.style.backgroundColor = "white";
                btn.style.color = "black";
                btn.style.padding = "1px 6px 1px 6px";
                btn.style.margin = "1px";
                btn.innerText = value === 0.5 ? 0.5 : numberFormatter(value);
                btn.onclick = () => {
                    reactInputTriggerHack(inputElem, Math.round((value * 60 * 60 * effBuff) / duration));
                };
                quickInputHourButtonsDiv.append(btn);
            }
            quickInputHourButtonsDiv.append(document.createTextNode(isZH ? " 小時" : " hours"));

            hTMLStr = `<div id="quickInputCountButtons" style="color: ${SCRIPT_COLOR_MAIN}; text-align: left; display:flex;">${isZH ? "做 " : "Do "}</div>`;
            quickInputHourButtonsDiv.insertAdjacentHTML("afterend", hTMLStr);
            const quickInputCountButtonsDiv = panel.querySelector("div#quickInputCountButtons");
            const presetTimes = [10, 100, 300, 500, 1000, 2000];
            for (const value of presetTimes) {
                const btn = document.createElement("button");
                btn.className = "Button_button__1Fe9z Button_small__3fqC7";
                btn.style.backgroundColor = "white";
                btn.style.color = "black";
                btn.style.padding = "1px 6px 1px 6px";
                btn.style.margin = "1px";
                btn.innerText = numberFormatter(value);
                btn.onclick = () => {
                    reactInputTriggerHack(inputElem, value);
                };
                quickInputCountButtonsDiv.append(btn);
            }
            quickInputCountButtonsDiv.append(document.createTextNode(isZH ? " 次" : " times"));

            appendAfterElem = quickInputCountButtonsDiv;
        }

        // 还有多久到多少技能等级
        const skillHrid = initData_actionDetailMap[getActionHridFromItemName(actionName)].experienceGain.skillHrid;
        let currentExp = null;
        let currentLevel = null;
        for (const skill of initData_characterSkills) {
            if (skill.skillHrid === skillHrid) {
                currentExp = skill.experience;
                currentLevel = skill.level;
                break;
            }
        }
        if (currentExp && currentLevel) {
            const calculateNeedToLevel = (currentLevel, targetLevel, effBuff, duration, exp) => {
                let needTotalTimeSec = 0;
                let needTotalNumOfActions = 0;
                for (let level = currentLevel; level < targetLevel; level++) {
                    let needExpToNextLevel = null;
                    if (level === currentLevel) {
                        needExpToNextLevel = initData_levelExperienceTable[level + 1] - currentExp;
                    } else {
                        needExpToNextLevel = initData_levelExperienceTable[level + 1] - initData_levelExperienceTable[level];
                    }
                    const extraLevelEffBuff = (level - currentLevel) * 0.01; // 升级过程中，每升一级，额外多1%效率
                    const needNumOfActionsToNextLevel = Math.round(needExpToNextLevel / exp);
                    needTotalNumOfActions += needNumOfActionsToNextLevel;
                    needTotalTimeSec += (needNumOfActionsToNextLevel / (effBuff + extraLevelEffBuff)) * duration;
                }
                return { numOfActions: needTotalNumOfActions, timeSec: needTotalTimeSec };
            };

            const need = calculateNeedToLevel(currentLevel, currentLevel + 1, effBuff, duration, exp);
            hTMLStr = `<div id="tillLevel" style="color: ${SCRIPT_COLOR_MAIN}; text-align: left;">${isZH ? "到 " : "To reach level "
                }<input id="tillLevelInput" type="number" value="${currentLevel + 1}" min="${currentLevel + 1}" max="200">${isZH ? " 級還需做 " : ", need to do "
                }<span id="tillLevelNumber">${need.numOfActions}${isZH ? " 次" : " times "}[${timeReadable(need.timeSec)}]${isZH ? " (刷新網頁更新當前等級)" : " (Refresh page to update current level)"
                }</span></div>`;

            appendAfterElem.insertAdjacentHTML("afterend", hTMLStr);
            const tillLevelInput = panel.querySelector("input#tillLevelInput");
            const tillLevelNumber = panel.querySelector("span#tillLevelNumber");
            tillLevelInput.onchange = () => {
                const targetLevel = Number(tillLevelInput.value);
                if (targetLevel > currentLevel && targetLevel <= 200) {
                    const need = calculateNeedToLevel(currentLevel, targetLevel, effBuff, duration, exp);
                    tillLevelNumber.textContent = `${need.numOfActions}${isZH ? " 次" : " times "}[${timeReadable(need.timeSec)}]${isZH ? " (刷新網頁更新當前等級)" : " (Refresh page to update current level)"
                        }`;
                } else {
                    tillLevelNumber.textContent = "Error";
                }
            };
            tillLevelInput.addEventListener("keyup", function (evt) {
                const targetLevel = Number(tillLevelInput.value);
                if (targetLevel > currentLevel && targetLevel <= 200) {
                    const need = calculateNeedToLevel(currentLevel, targetLevel, effBuff, duration, exp);
                    tillLevelNumber.textContent = `${need.numOfActions}${isZH ? " 次" : " times "}[${timeReadable(need.timeSec)}]${isZH ? " (刷新網頁更新當前等級)" : " (Refresh page to update current level)"
                        }`;
                } else {
                    tillLevelNumber.textContent = "Error";
                }
            });
        }

        // 显示每小时经验
        panel
            .querySelector("div#tillLevel")
            .insertAdjacentHTML(
                "afterend",
                `<div id="expPerHour" style="color: ${SCRIPT_COLOR_MAIN}; text-align: left;">${isZH ? "每小時經驗: " : "Exp/hour: "}${numberFormatter(
                    Math.round((3600 / duration) * exp * effBuff)
                )} (+${Number((effBuff - 1) * 100).toFixed(1)}%${isZH ? "效率" : " eff"})</div>`
            );

        // 掉落不只一種的採集動作顯示綜合收益（採摘整區、100 級的擠奶 / 伐木 / 採摘）
        if (panel.querySelector("div.SkillActionDetail_dropTable__3ViVp").children.length > 1 && settingsMap.actionPanel_foragingTotal.isTrue) {
            const marketJson = await fetchMarketJSON();

            // 茶效率
            const teaBuffs = getTeaBuffsByActionHrid(actionHrid);

            // 消耗饮料
            let drinksConsumedPerHourAskPrice = 0;
            let drinksConsumedPerHourBidPrice = 0;

            const drinksList = initData_actionTypeDrinkSlotsMap[initData_actionDetailMap[actionHrid].type];
            for (const drink of drinksList) {
                if (!drink || !drink.itemHrid) {
                    continue;
                }
                const cost = getBuyCost(marketJson, drink.itemHrid);
                drinksConsumedPerHourAskPrice += cost.ask * 12;
                drinksConsumedPerHourBidPrice += cost.bid * 12;
            }

            // 每小时动作数（包含工具缩减动作时间）
            const baseTimePerActionSec = initData_actionDetailMap[actionHrid].baseTimeCost / 1000000000;
            const toolPercent = getToolsSpeedBuffByActionHrid(actionHrid);
            const actualTimePerActionSec = baseTimePerActionSec / (1 + toolPercent / 100);
            let actionPerHour = 3600 / actualTimePerActionSec;

            // 将掉落表看作每次动作掉落一件虚拟物品
            const dropTable = initData_actionDetailMap[actionHrid].dropTable;
            let virtualItemBid = 0;
            for (const drop of dropTable) {
                const bid = readMarketPrice(marketJson, drop.itemHrid).bid ?? 0;
                const amount = drop.dropRate * ((drop.minCount + drop.maxCount) / 2);
                virtualItemBid += bid * amount;
            }
            let droprate = 1;
            let itemPerHour = actionPerHour * droprate;

            // 等级碾压提高效率（人物等级不及最低要求等级时，按最低要求等级计算）
            const requiredLevel = initData_actionDetailMap[actionHrid].levelRequirement.level;
            let currentLevel = requiredLevel;
            for (const skill of initData_characterSkills) {
                if (skill.skillHrid === initData_actionDetailMap[actionHrid].levelRequirement.skillHrid) {
                    currentLevel = skill.level;
                    break;
                }
            }
            const levelEffBuff = currentLevel - requiredLevel > 0 ? currentLevel - requiredLevel : 0;

            // 房子效率
            const houseEffBuff = getHousesEffBuffByActionHrid(actionHrid);

            // 特殊装备效率
            const itemEffiBuff = Number(getItemEffiBuffByActionHrid(actionHrid));

            // 总效率影响动作数/生产物品数
            actionPerHour *= 1 + (levelEffBuff + houseEffBuff + teaBuffs.efficiency + itemEffiBuff) / 100;
            itemPerHour *= 1 + (levelEffBuff + houseEffBuff + teaBuffs.efficiency + itemEffiBuff) / 100;

            // 茶额外产品数量（不消耗原料）
            const extraFreeItemPerHour = (itemPerHour * teaBuffs.quantity) / 100;

            // 出售市场税
            const bidAfterTax = virtualItemBid * 0.96;

            // 每小时利润
            const profitPerHour = itemPerHour * bidAfterTax + extraFreeItemPerHour * bidAfterTax - drinksConsumedPerHourAskPrice;

            let htmlStr = `<div id="totalProfit"  style="color: ${SCRIPT_COLOR_MAIN}; text-align: left;">${isZH ? "綜合利潤: " : "Overall profit: "
                }${numberFormatter(profitPerHour)}${isZH ? "/小時" : "/hour"}, ${numberFormatter(24 * profitPerHour)}${isZH ? "/天" : "/day"}</div>`;
            panel.querySelector("div#expPerHour").insertAdjacentHTML("afterend", htmlStr);
        }
    }

    function getTotalEffiPercentage(actionHrid, debug = false) {
        if (debug) {
            console.log("----- getTotalEffiPercentage " + actionHrid);
        }
        // 等级碾压效率
        const requiredLevel = initData_actionDetailMap[actionHrid].levelRequirement.level;
        let currentLevel = requiredLevel;
        for (const skill of initData_characterSkills) {
            if (skill.skillHrid === initData_actionDetailMap[actionHrid].levelRequirement.skillHrid) {
                currentLevel = skill.level;
                break;
            }
        }
        const levelEffBuff = currentLevel - requiredLevel > 0 ? currentLevel - requiredLevel : 0;
        if (debug) {
            console.log("等級碾壓 " + levelEffBuff);
        }
        // 房子效率
        const houseEffBuff = getHousesEffBuffByActionHrid(actionHrid);
        if (debug) {
            console.log("房子 " + houseEffBuff);
        }
        // 茶
        const teaBuffs = getTeaBuffsByActionHrid(actionHrid);
        if (debug) {
            console.log("茶 " + teaBuffs.efficiency);
        }
        // 特殊装备
        const itemEffiBuff = getItemEffiBuffByActionHrid(actionHrid);
        if (debug) {
            console.log("特殊裝備 " + itemEffiBuff);
        }
        // 总效率
        const total = levelEffBuff + houseEffBuff + teaBuffs.efficiency + Number(itemEffiBuff);
        if (debug) {
            console.log("總計 " + total);
        }
        return total;
    }

    function getTotalTimeStr(input, duration, effBuff) {
        if (input === "∞") {
            return "[∞]";
        } else if (isNaN(input)) {
            return "Error";
        }
        return "[" + timeReadable(Math.round(input / effBuff) * duration) + "]";
    }

    function reactInputTriggerHack(inputElem, value) {
        let lastValue = inputElem.value;
        inputElem.value = value;
        let event = new Event("input", { bubbles: true });
        event.simulated = true;
        let tracker = inputElem._valueTracker;
        if (tracker) {
            tracker.setValue(lastValue);
        }
        inputElem.dispatchEvent(event);
    }

    /* 左侧栏显示技能百分比 */
    const waitForProgressBar = () => {
        const elements = document.querySelectorAll(".NavigationBar_currentExperience__3GDeX");
        if (elements.length) {
            removeInsertedDivs();
            elements.forEach((element) => {
                let text = element.style.width;
                text = Number(text.replace("%", "")).toFixed(2) + "%";

                const span = document.createElement("span");
                span.textContent = text;
                span.classList.add("insertedSpan");
                span.style.fontSize = "0.875rem";
                span.style.color = SCRIPT_COLOR_MAIN;

                element.parentNode.parentNode.querySelector("span.NavigationBar_level__3C7eR").style.width = "auto";

                const insertParent = element.parentNode.parentNode.children[0];
                insertParent.insertBefore(span, insertParent.children[1]);
            });
        } else {
            setTimeout(waitForProgressBar, 200);
        }
    };

    const removeInsertedDivs = () => document.querySelectorAll("span.insertedSpan").forEach((div) => div.parentNode.removeChild(div));

    if (settingsMap.expPercentage.isTrue) {
        window.setInterval(() => {
            // 分頁隱藏時看不到側欄，跳過每秒的移除重建
            if (document.hidden) {
                return;
            }
            removeInsertedDivs();
            waitForProgressBar();
        }, 1000);
    }

    /* 战斗总结 */
    async function handleBattleSummary(message) {
        const marketJson = await fetchMarketJSON();
        let hasMarketJson = true;
        if (!marketJson) {
            console.error("handleBattleSummary null marketAPI");
            hasMarketJson = false;
        }
        let totalPriceAsk = 0;
        let totalPriceAskBid = 0;
        let totalRawCoins = 0; // For IC

        if (hasMarketJson && message.unit.totalLootMap) {
            for (const loot of Object.values(message.unit.totalLootMap)) {
                const itemCount = loot.count;
                if (loot.itemHrid === "/items/coin") {
                    totalRawCoins += itemCount;
                }
                if (marketJson.marketData[loot.itemHrid]) {
                    const { ask, bid } = readMarketPrice(marketJson, loot.itemHrid);
                    totalPriceAsk += (ask ?? bid ?? 0) * itemCount;
                    totalPriceAskBid += (bid ?? 0) * itemCount;
                } else {
                    console.log("handleBattleSummary failed to read price of " + loot.itemHrid);
                }
            }
        }

        let totalSkillsExp = 0;
        if (message.unit.totalSkillExperienceMap) {
            for (const exp of Object.values(message.unit.totalSkillExperienceMap)) {
                totalSkillsExp += exp;
            }
        }

        let tryTimes = 0;
        findElem();
        function findElem() {
            tryTimes++;
            let elem = document.querySelector(".BattlePanel_gainedExp__3SaCa")?.parentElement;
            if (elem) {
                // 每一行都接在上一行後面；前面某行沒出現（例如讀不到戰鬥時間）也不影響後面的
                const appendLine = (text, id) => {
                    elem.insertAdjacentHTML("beforeend", `<div${id ? ` id="${id}"` : ""} style="color: ${SCRIPT_COLOR_MAIN};">${text}</div>`);
                };
                // 战斗时长和次数
                let battleDurationSec = null;
                const combatInfoElement = document.querySelector(".BattlePanel_combatInfo__sHGCe");
                if (combatInfoElement) {
                    let matches = combatInfoElement.innerHTML.match(
                        /(戰鬥時間|战斗时间|战斗时长|Combat Duration): (?:(\d+)d\s*)?(?:(\d+)h\s*)?(?:(\d+)m\s*)?(?:(\d+)s).*?(交戰|交战|战斗|Battles): (\d+).*?(戰敗|战败|死亡次数|Deaths): (\d+)/
                    );
                    if (matches) {
                        let days = parseInt(matches[2], 10) || 0;
                        let hours = parseInt(matches[3], 10) || 0;
                        let minutes = parseInt(matches[4], 10) || 0;
                        let seconds = parseInt(matches[5], 10) || 0;
                        let battles = parseInt(matches[7], 10) - 1; // 排除当前战斗
                        battleDurationSec = days * 86400 + hours * 3600 + minutes * 60 + seconds;
                        let efficiencyPerHour = ((battles / battleDurationSec) * 3600).toFixed(1);
                        appendLine(
                            `${isZH ? "每小時戰鬥: " : "Encounters/hour: "}${efficiencyPerHour}${isZH ? " 次" : ""}`,
                            "script_battleNumbers"
                        );
                    }
                }
                // 总收入
                appendLine(
                    `${isZH ? "總收穫: " : "Total revenue: "}${numberFormatter(totalPriceAsk)} / ${numberFormatter(totalPriceAskBid)}`,
                    "script_totalIncome"
                );
                // 平均收入
                if (battleDurationSec) {
                    const battleHours = battleDurationSec / 60 / 60;
                    appendLine(
                        `${isZH ? "每小時收穫: " : "Revenue/hour: "}${numberFormatter(totalPriceAsk / battleHours)} / ${numberFormatter(
                            totalPriceAskBid / battleHours
                        )}`,
                        "script_averageIncome"
                    );
                    appendLine(
                        `${isZH ? "每天收穫: " : "Revenue/day: "}${numberFormatter((totalPriceAsk / battleHours) * 24)} / ${numberFormatter(
                            (totalPriceAskBid / battleHours) * 24
                        )}`,
                        "script_totalIncomeDay"
                    );
                    appendLine(
                        `${isZH ? "每小時僅金幣收穫: " : "Raw coins/hour: "}${numberFormatter(totalRawCoins / battleHours)}`,
                        "script_avgRawCoinHour"
                    );
                }
                // 总经验
                appendLine(`${isZH ? "總經驗: " : "Total exp: "}${numberFormatter(totalSkillsExp)}`, "script_totalSkillsExp");
                // 平均经验
                if (battleDurationSec) {
                    const battleHours = battleDurationSec / 60 / 60;
                    [
                        { skillHrid: "/skills/stamina", zhName: "耐力", enName: "Stamina" },
                        { skillHrid: "/skills/intelligence", zhName: "智力", enName: "Intelligence" },
                        { skillHrid: "/skills/attack", zhName: "攻擊", enName: "Attack" },
                        { skillHrid: "/skills/melee", zhName: "近戰", enName: "Melee" },
                        { skillHrid: "/skills/defense", zhName: "防禦", enName: "Defense" },
                        { skillHrid: "/skills/ranged", zhName: "遠程", enName: "Ranged" },
                        { skillHrid: "/skills/magic", zhName: "魔法", enName: "Magic" },
                    ].forEach((skill) => {
                        const expGained = message.unit.totalSkillExperienceMap?.[skill.skillHrid];
                        if (expGained) {
                            appendLine(
                                `${isZH ? "每小時" : ""}${isZH ? skill.zhName : skill.enName}${isZH ? "經驗: " : " exp/hour: "}${numberFormatter(
                                    expGained / battleHours
                                )}`
                            );
                        }
                    });
                    appendLine(
                        `${isZH ? "每小時總經驗: " : "Total exp/hour: "}${numberFormatter(totalSkillsExp / battleHours)}`,
                        "script_averageSkillsExp"
                    );
                } else {
                    console.error("handleBattleSummary unable to display average exp due to null battleDurationSec");
                }
            } else if (tryTimes <= 10) {
                setTimeout(findElem, 200);
            } else {
                console.error("handleBattleSummary: Elem not found after 10 tries.");
            }
        }
    }

    /* 图标上显示装备等级 */
    function addItemLevels() {
        const iconDivs = document.querySelectorAll("div.Item_itemContainer__x7kH1 div.Item_item__2De2O.Item_clickable__3viV6");
        for (const div of iconDivs) {
            if (div.querySelector("div.Item_name__2C42x")) {
                continue;
            }
            const href = div.querySelector("use").getAttribute("href");
            const hrefName = href.split("#")[1];
            const itemHrid = "/items/" + hrefName;
            const itemLevel = initData_itemDetailMap[itemHrid]?.itemLevel;
            const itemAbilityLevel = initData_itemDetailMap[itemHrid]?.abilityBookDetail?.levelRequirements?.[0]?.level;

            if (initData_itemDetailMap[itemHrid]?.equipmentDetail && itemLevel && itemLevel > 0) {
                if (!div.querySelector("div.script_itemLevel")) {
                    div.style.position = "relative";
                    div.insertAdjacentHTML(
                        "beforeend",
                        `<div class="script_itemLevel" style="z-index: 1; position: absolute; top: 2px; right: 2px; text-align: right; color: ${SCRIPT_COLOR_MAIN};">${itemLevel}</div>`
                    );
                }
                if (
                    !initData_itemDetailMap[itemHrid]?.equipmentDetail?.type?.includes("_tool") &&
                    div.parentElement.parentElement.parentElement.parentElement.className.includes("MarketplacePanel_marketItems__D4k7e")
                ) {
                    handleMarketItemFilter(div, initData_itemDetailMap[itemHrid]);
                }
            } else if (itemAbilityLevel && itemAbilityLevel > 0) {
                if (!div.querySelector("div.script_itemLevel")) {
                    div.style.position = "relative";
                    div.insertAdjacentHTML(
                        "beforeend",
                        `<div class="script_itemLevel" style="z-index: 1; position: absolute; top: 2px; right: 2px; text-align: right; color: ${SCRIPT_COLOR_MAIN};">${itemAbilityLevel}</div>`
                    );
                }
            } else if (settingsMap.showsKeyInfoInIcon.isTrue && (itemHrid.includes("_key_fragment") || itemHrid.includes("_key"))) {
                const map = new Map();
                map.set("/items/blue_key_fragment", isZH ? "圖3" : "Z3");
                map.set("/items/green_key_fragment", isZH ? "圖4" : "Z4");
                map.set("/items/purple_key_fragment", isZH ? "圖5" : "Z5");
                map.set("/items/white_key_fragment", isZH ? "圖6" : "Z6");
                map.set("/items/orange_key_fragment", isZH ? "圖7" : "Z7");
                map.set("/items/brown_key_fragment", isZH ? "圖8" : "Z8");
                map.set("/items/stone_key_fragment", isZH ? "圖9" : "Z9");
                map.set("/items/dark_key_fragment", isZH ? "圖10" : "Z10");
                map.set("/items/burning_key_fragment", isZH ? "圖11" : "Z11");
                map.set("/items/dragon_key_fragment", isZH ? "圖12" : "Z12");

                map.set("/items/chimerical_entry_key", isZH ? "牢1" : "D1");
                map.set("/items/sinister_entry_key", isZH ? "牢2" : "D2");
                map.set("/items/enchanted_entry_key", isZH ? "牢3" : "D3");
                map.set("/items/pirate_entry_key", isZH ? "牢4" : "D4");
                map.set("/items/constellation_entry_key", isZH ? "牢5" : "D5");

                map.set("/items/chimerical_chest_key", "3.4.5.6");
                map.set("/items/sinister_chest_key", "5.7.8.10");
                map.set("/items/enchanted_chest_key", "7.8.9.11");
                map.set("/items/pirate_chest_key", "6.9.10.11");
                map.set("/items/constellation_chest_key", "9.10.11.12");

                if (map.has(itemHrid) && !div.querySelector("div.script_key")) {
                    div.style.position = "relative";
                    div.insertAdjacentHTML(
                        "beforeend",
                        `<div class="script_key" style="z-index: 1; position: absolute; top: 2px; right: 2px; text-align: right; color: ${SCRIPT_COLOR_MAIN};">${map.get(
                            itemHrid
                        )}</div>`
                    );
                }
            }
        }
    }
    /* 共用輪詢排程：多個 500ms DOM 掃描合併成單一 interval，分頁隱藏時暫停 */
    const periodicScanTasks = [];
    function registerPeriodicScan(scanTask) {
        periodicScanTasks.push(scanTask);
        if (periodicScanTasks.length === 1) {
            setInterval(() => {
                if (document.hidden) {
                    return;
                }
                for (const task of periodicScanTasks) {
                    task();
                }
            }, 500);
        }
    }

    if (settingsMap.itemIconLevel.isTrue) {
        registerPeriodicScan(addItemLevels);
    }

    /* 市场物品筛选 */
    let onlyShowItemsAboveLevel = 1;
    let onlyShowItemsBelowLevel = 1000;
    let onlyShowItemsType = "all";
    let onlyShowItemsSkillReq = "all";

    function addMarketFilterButtons() {
        const oriFilter = document.querySelector(".MarketplacePanel_itemFilterContainer__3F3td");
        let filters = document.querySelector("#script_filters");
        if (oriFilter && !filters) {
            oriFilter.insertAdjacentHTML("afterend", `<div id="script_filters" style="float: left; color: ${SCRIPT_COLOR_MAIN};"></div>`);
            filters = document.querySelector("#script_filters");
            filters.insertAdjacentHTML(
                "beforeend",
                `<span id="script_filter_level" style="float: left; color: ${SCRIPT_COLOR_MAIN};">${isZH ? "等級: 大於等於 " : "Equipment level: >= "}
                <select name="script_filter_level_select" id="script_filter_level_select">
                <option value="1">All</option>
                <option value="10">10</option>
                <option value="20">20</option>
                <option value="30">30</option>
                <option value="40">40</option>
                <option value="50">50</option>
                <option value="60">60</option>
                <option value="65">65</option>
                <option value="70">70</option>
                <option value="75">75</option>
                <option value="80">80</option>
                <option value="85">85</option>
                <option value="90">90</option>
                <option value="95">95</option>
                <option value="100">100</option>
            </select>&nbsp;</span>`
            );
            filters.insertAdjacentHTML(
                "beforeend",
                `<span id="script_filter_level_to" style="float: left; color: ${SCRIPT_COLOR_MAIN};">${isZH ? "小於 " : "< "}
                <select name="script_filter_level_select_to" id="script_filter_level_select_to">
                <option value="1000">All</option>
                <option value="10">10</option>
                <option value="20">20</option>
                <option value="30">30</option>
                <option value="40">40</option>
                <option value="50">50</option>
                <option value="60">60</option>
                <option value="65">65</option>
                <option value="70">70</option>
                <option value="75">75</option>
                <option value="80">80</option>
                <option value="85">85</option>
                <option value="90">90</option>
                <option value="95">95</option>
                <option value="100">100</option>
            </select>&emsp;</span>`
            );
            filters.insertAdjacentHTML(
                "beforeend",
                `<span id="script_filter_skill" style="float: left; color: ${SCRIPT_COLOR_MAIN};">${isZH ? "職業: " : "Class: "}
                <select name="script_filter_skill_select" id="script_filter_skill_select">
                    <option value="all">All</option>
                    <option value="attack">Attack</option>
                    <option value="melee">Melee</option>
                    <option value="defense">Defense</option>
                    <option value="ranged">Ranged</option>
                    <option value="magic">Magic</option>
                    <option value="others">Others</option>
                </select>&emsp;</span>`
            );
            filters.insertAdjacentHTML(
                "beforeend",
                `<span id="script_filter_location" style="float: left; color: ${SCRIPT_COLOR_MAIN};">${isZH ? "部位: " : "Slot: "}
                <select name="script_filter_location_select" id="script_filter_location_select">
                    <option value="all">All</option>
                    <option value="main_hand">Main Hand</option>
                    <option value="off_hand">Off Hand</option>
                    <option value="two_hand">Two Hand</option>
                    <option value="head">Head</option>
                    <option value="body">Body</option>
                    <option value="hands">Hands</option>
                    <option value="legs">Legs</option>
                    <option value="feet">Feet</option>
                    <option value="neck">Neck</option>
                    <option value="earrings">Earrings</option>
                    <option value="ring">Ring</option>
                    <option value="pouch">Pouch</option>
                    <option value="back">Back</option>
                    <option value="belt">Belt</option>
                </select>&emsp;</span>`
            );

            const levelFilter = document.querySelector("#script_filter_level_select");
            levelFilter.addEventListener("change", function () {
                if (levelFilter.value && !isNaN(levelFilter.value)) {
                    onlyShowItemsAboveLevel = Number(levelFilter.value);
                }
            });
            const levelToFilter = document.querySelector("#script_filter_level_select_to");
            levelToFilter.addEventListener("change", function () {
                if (levelToFilter.value && !isNaN(levelToFilter.value)) {
                    onlyShowItemsBelowLevel = Number(levelToFilter.value);
                }
            });
            const skillFilter = document.querySelector("#script_filter_skill_select");
            skillFilter.addEventListener("change", function () {
                if (skillFilter.value) {
                    onlyShowItemsSkillReq = skillFilter.value;
                }
            });
            const locationFilter = document.querySelector("#script_filter_location_select");
            locationFilter.addEventListener("change", function () {
                if (locationFilter.value) {
                    onlyShowItemsType = locationFilter.value;
                }
            });
        }
    }
    if (settingsMap.marketFilter.isTrue) {
        registerPeriodicScan(addMarketFilterButtons);
    }

    function handleMarketItemFilter(div, itemDetal) {
        if (!itemDetal.equipmentDetail) {
            return;
        }

        const itemLevel = itemDetal.itemLevel;
        const type = itemDetal.equipmentDetail.type;
        const levelRequirements = itemDetal.equipmentDetail.levelRequirements;

        let isType = false;
        isType = type && type.includes(onlyShowItemsType);
        if (onlyShowItemsType === "all") {
            isType = true;
        }

        let isRequired = false;
        for (const requirement of levelRequirements) {
            if (requirement.skillHrid.includes(onlyShowItemsSkillReq)) {
                isRequired = true;
            }
        }
        if (onlyShowItemsSkillReq === "others") {
            const combatTypes = ["attack", "melee", "defense", "ranged", "magic"];
            isRequired = !combatTypes.some((type) => {
                for (const requirement of levelRequirements) {
                    if (requirement.skillHrid.includes(type)) {
                        return true;
                    }
                }
            });
        }
        if (onlyShowItemsSkillReq === "all") {
            isRequired = true;
        }

        if (itemLevel >= onlyShowItemsAboveLevel && itemLevel < onlyShowItemsBelowLevel && isType && isRequired) {
            div.style.display = "block";
        } else {
            div.style.display = "none";
        }
    }

    /* 任务卡片显示战斗地图序号 */
    function handleTaskCard() {
        const taskNameDivs = document.querySelectorAll("div.RandomTask_randomTask__3B9fA div.RandomTask_name__1hl1b");
        for (const div of taskNameDivs) {
            if (div.querySelector("span.script_taskMapIndex")) {
                continue;
            }

            const taskStr = getOriTextFromElement(div);
            if (!taskStr.startsWith("Defeat - ") && !taskStr.startsWith("擊敗 - ")) {
                continue;
            }

            let monsterName = taskStr.replace("Defeat - ", "").replace("擊敗 - ", "");
            let actionHrid = null;
            if (isZHInGameSetting) {
                actionHrid = (
                    getOthersFromZhName(monsterName) ? getOthersFromZhName(monsterName) : getActionEnNameFromZhName(monsterName)
                )?.replaceAll("/monsters/", "/actions/combat/");
            }

            let actionObj = null;
            for (const action of Object.values(initData_actionDetailMap)) {
                if (action.hrid.includes("/combat/")) {
                    if (action.hrid === actionHrid || action.name.toLowerCase() === monsterName.toLowerCase()) {
                        actionObj = action;
                        break;
                    } else if (action.combatZoneInfo.fightInfo.battlesPerBoss === 10) {
                        if (
                            actionHrid?.replaceAll("/actions/combat/", "/monsters/") ===
                            action.combatZoneInfo.fightInfo.bossSpawns[0].combatMonsterHrid ||
                            "/monsters/" + monsterName.toLowerCase().replaceAll(" ", "_") ===
                            action.combatZoneInfo.fightInfo.bossSpawns[0].combatMonsterHrid
                        ) {
                            actionObj = action;
                            break;
                        }
                    }
                }
            }
            const actionCategoryHrid = actionObj?.category;
            const index = initData_actionCategoryDetailMap?.[actionCategoryHrid]?.sortIndex;
            if (index) {
                div.insertAdjacentHTML(
                    "beforeend",
                    `<span class="script_taskMapIndex" style="text-align: right; color: ${SCRIPT_COLOR_MAIN};"> ${isZH ? "圖" : "Z"}${index}</span>`
                );
            }
        }
    }
    if (settingsMap.taskMapIndex.isTrue) {
        registerPeriodicScan(handleTaskCard);
    }

    /* 任務「前往」：相同任務（同一個動作或同一隻怪物）的剩餘次數加總後帶入 */
    // 從被點的元素往上找「前往」按鈕所屬的任務元件；用 onClick 比對，不受遊戲語言影響，點到其他按鈕回傳 null
    function findTaskGoComponent(target) {
        const button = target?.closest?.("button");
        const fiberKey = button && Reflect.ownKeys(button).find((key) => typeof key === "string" && /^__react(Fiber|InternalInstance)\$/.test(key));
        const clickHandlers = new Set();
        let fiber = fiberKey ? button[fiberKey] : null;
        for (let depth = 0; fiber && depth < 30; depth++, fiber = fiber.return) {
            const goHandler = fiber.stateNode?.goToActionOrMonster;
            if (typeof goHandler === "function") {
                return clickHandlers.has(goHandler) ? fiber.stateNode : null;
            }
            if (fiber.memoizedProps?.onClick) {
                clickHandlers.add(fiber.memoizedProps.onClick);
            }
        }
        return null;
    }

    // 找出和指定任務相同、還在進行中的隨機任務，回傳數量與剩餘次數總和
    function getSameTaskRemaining(targetQuest, quests) {
        let taskCount = 0;
        let remainingCount = 0;
        for (const quest of quests) {
            const isSameTarget =
                quest.type === targetQuest.type &&
                (quest.type === "/quest_type/action"
                    ? quest.actionHrid === targetQuest.actionHrid
                    : quest.type === "/quest_type/monster" && quest.monsterHrid === targetQuest.monsterHrid);
            if (!isSameTarget || quest.category !== "/quest_category/random_task" || quest.status !== "/quest_status/in_progress") {
                continue;
            }
            taskCount++;
            remainingCount += Math.max(0, quest.goalCount - quest.currentCount);
        }
        return { taskCount, remainingCount };
    }

    function handleTaskGoClick(event) {
        if (!settingsMap.taskMergeRemaining.isTrue) {
            return;
        }
        const taskProps = findTaskGoComponent(event.target)?.props;
        const quest = taskProps?.characterQuest;
        const questMap = quest && findGamePageComponent()?.state?.characterQuestMap;
        if (!questMap || quest.category !== "/quest_category/random_task") {
            return;
        }
        const { taskCount, remainingCount } = getSameTaskRemaining(quest, questMap.values());
        // 沒有重複的任務就交回遊戲原本的「前往」
        if (taskCount < 2) {
            return;
        }
        const isMonsterTask = quest.type === "/quest_type/monster";
        const goHandler = isMonsterTask ? taskProps.goToMonsterHandler : taskProps.goToActionHandler;
        if (typeof goHandler !== "function") {
            return;
        }
        event.preventDefault();
        event.stopPropagation();
        goHandler(isMonsterTask ? quest.monsterHrid : quest.actionHrid, remainingCount);
        // 從任務彈窗按「前往」時，和遊戲一樣順便關掉彈窗
        taskProps.closeHandler?.();
    }
    document.addEventListener("click", handleTaskGoClick, true);

    /* 显示战斗地图序号 */
    function addIndexToMaps() {
        const buttons = document.querySelectorAll(
            "div.MainPanel_subPanelContainer__1i-H9 div.CombatPanel_tabsComponentContainer__GsQlg div.MuiTabs-root.MuiTabs-vertical.css-6x4ics button.MuiButtonBase-root.MuiTab-root.MuiTab-textColorPrimary.css-1q2h7u5 span.MuiBadge-root.TabsComponent_badge__1Du26.css-1rzb3uu"
        );
        let index = 1;
        for (const button of buttons) {
            if (!button.querySelector("span.script_mapIndex")) {
                button.insertAdjacentHTML("afterbegin", `<span class="script_mapIndex" style="color: ${SCRIPT_COLOR_MAIN};">${index++}. </span>`);
            }
        }
    }
    if (settingsMap.mapIndex.isTrue) {
        registerPeriodicScan(addIndexToMaps);
    }

    /* 物品词典窗口显示还需多少技能书到X级 */
    const waitForItemDict = () => {
        const targetNode = document.querySelector("div.GamePage_gamePage__ixiPl");
        if (targetNode) {
            console.log("start observe item dict");
            const itemDictPanelObserver = new MutationObserver(async function (mutations) {
                for (const mutation of mutations) {
                    for (const added of mutation.addedNodes) {
                        if (
                            added?.classList?.contains("ItemDictionary_modalWrapper__1Ywn2") &&
                            added.querySelector("div.ItemDictionary_modalContent__WvEBY")
                        ) {
                            handleItemDict(added.querySelector("div.ItemDictionary_modalContent__WvEBY"));
                        }
                    }
                }
            });
            itemDictPanelObserver.observe(targetNode, { attributes: false, childList: true, subtree: true });
        } else {
            setTimeout(waitForItemDict, 200);
        }
    };

    async function handleItemDict(panel) {
        let abilityHrid = null;
        if (isZHInGameSetting) {
            abilityHrid = getOthersFromZhName(panel.querySelector("h1.ItemDictionary_title__27cTd").textContent);
        } else {
            const itemName = getOriTextFromElement(panel.querySelector("h1.ItemDictionary_title__27cTd"))
                .toLowerCase()
                .replaceAll(" ", "_")
                .replaceAll("'", "");
            for (const skillHrid of Object.keys(initData_abilityDetailMap)) {
                if (skillHrid.includes("/" + itemName)) {
                    abilityHrid = skillHrid;
                }
            }
        }
        if (!abilityHrid) {
            return;
        }

        const itemHrid = abilityHrid.replace("/abilities/", "/items/");
        const abilityPerBookExp = initData_itemDetailMap[itemHrid]?.abilityBookDetail?.experienceGain;

        let currentLevel = 0;
        let currentExp = 0;
        for (const a of Object.values(initData_characterAbilities)) {
            if (a.abilityHrid === abilityHrid) {
                currentLevel = a.level;
                currentExp = a.experience;
            }
        }

        const getNeedBooksToLevel = (currentLevel, currentExp, targetLevel, abilityPerBookExp) => {
            const needExp = initData_levelExperienceTable[targetLevel] - currentExp;
            let needBooks = needExp / abilityPerBookExp;
            if (currentLevel === 0) {
                needBooks += 1;
            }
            return (Math.ceil(needBooks * 10) / 10).toFixed(1);
        };

        let numBooks = getNeedBooksToLevel(currentLevel, currentExp, currentLevel + 1, abilityPerBookExp);

        const marketAPIJson = await fetchMarketJSON();
        const ask = marketAPIJson.marketData[itemHrid][0].a || 0;
        const bid = marketAPIJson.marketData[itemHrid][0].b || 0;

        let hTMLStr = `<div id="tillLevel" style="color: ${SCRIPT_COLOR_MAIN}; text-align: left;">${isZH ? "到 " : "To "
            }<input id="tillLevelInput" type="number" value="${currentLevel + 1}" min="${currentLevel + 1}" max="200">${isZH ? " 級還需 " : " level need "
            }
        <span id="tillLevelNumber">${numBooks} (${numberFormatter(numBooks * ask)} / ${numberFormatter(numBooks * bid)})</span>
        <div>${isZH ? " 本書 (刷新網頁更新當前等級)" : " books (Refresh page to update current level.)"}</div>
        </div>`;
        panel.insertAdjacentHTML("beforeend", hTMLStr);

        const tillLevelInput = panel.querySelector("input#tillLevelInput");
        const tillLevelNumber = panel.querySelector("span#tillLevelNumber");
        tillLevelInput.onchange = () => {
            const targetLevel = Number(tillLevelInput.value);
            if (targetLevel > currentLevel && targetLevel <= 200) {
                let numBooks = getNeedBooksToLevel(currentLevel, currentExp, targetLevel, abilityPerBookExp);
                tillLevelNumber.textContent = `${numBooks} (${numberFormatter(numBooks * ask)} / ${numberFormatter(numBooks * bid)})`;
            } else {
                tillLevelNumber.textContent = "Error";
            }
        };
        tillLevelInput.addEventListener("keyup", function (evt) {
            const targetLevel = Number(tillLevelInput.value);
            if (targetLevel > currentLevel && targetLevel <= 200) {
                let numBooks = getNeedBooksToLevel(currentLevel, currentExp, targetLevel, abilityPerBookExp);
                tillLevelNumber.textContent = `${numBooks} (${numberFormatter(numBooks * ask)} / ${numberFormatter(numBooks * bid)})`;
            } else {
                tillLevelNumber.textContent = "Error";
            }
        });
    }

    /* 添加第三方网站链接 */
    function add3rdPartyLinks() {
        const waitForNavi = () => {
            const targetNode = document.querySelector("div.NavigationBar_minorNavigationLinks__dbxh7");
            if (targetNode) {
                let div = document.createElement("div");
                div.setAttribute("class", "NavigationBar_minorNavigationLink__31K7Y");
                div.style.color = SCRIPT_COLOR_MAIN;
                div.innerHTML = isZH ? "插件設置" : "Script settings";
                div.addEventListener("click", () => {
                    const array = document.querySelectorAll(".NavigationBar_navigationLink__3eAHA");
                    array[array.length - 1]?.click();
                });
                targetNode.insertAdjacentElement("afterbegin", div);

                if (isZH) {
                    div = document.createElement("div");
                    div.setAttribute("class", "NavigationBar_minorNavigationLink__31K7Y");
                    div.style.color = SCRIPT_COLOR_MAIN;
                    div.innerHTML = isZH ? "牛牛手冊" : "牛牛手冊";
                    div.addEventListener("click", () => {
                        window.open("https://test-ctmd6jnzo6t9.feishu.cn/docx/KG9ddER6Eo2uPoxJFkicsvbEnCe", "_blank");
                    });
                    targetNode.insertAdjacentElement("afterbegin", div);
                }

                div = document.createElement("div");
                div.setAttribute("class", "NavigationBar_minorNavigationLink__31K7Y");
                div.style.color = SCRIPT_COLOR_MAIN;
                div.innerHTML = isZH ? "利潤計算 Mooneycalc" : "Profit calc Mooneycalc";
                div.addEventListener("click", () => {
                    window.open("https://mooneycalc.netlify.app/", "_blank");
                });
                targetNode.insertAdjacentElement("afterbegin", div);

                div = document.createElement("div");
                div.setAttribute("class", "NavigationBar_minorNavigationLink__31K7Y");
                div.style.color = SCRIPT_COLOR_MAIN;
                div.innerHTML = isZH ? "利潤計算 Milkonomy" : "Profit calc Milkonomy";
                div.addEventListener("click", () => {
                    window.open("https://milkonomy.pages.dev/", "_blank");
                });
                targetNode.insertAdjacentElement("afterbegin", div);

                div = document.createElement("div");
                div.setAttribute("class", "NavigationBar_minorNavigationLink__31K7Y");
                div.style.color = SCRIPT_COLOR_MAIN;
                div.innerHTML = isZH ? "利潤計算 Cowculator" : "Profit calc Cowculator";
                div.addEventListener("click", () => {
                    window.open("https://danthegoodman.github.io/cowculator/", "_blank");
                });
                targetNode.insertAdjacentElement("afterbegin", div);

                div = document.createElement("div");
                div.setAttribute("class", "NavigationBar_minorNavigationLink__31K7Y");
                div.style.color = SCRIPT_COLOR_MAIN;
                div.innerHTML = isZH ? "強化模擬 Enhancelator" : "Enhancement sim Enhancelator";
                div.addEventListener("click", () => {
                    window.open("https://doh-nuts.github.io/Enhancelator/", "_blank");
                });
                targetNode.insertAdjacentElement("afterbegin", div);

                div = document.createElement("div");
                div.setAttribute("class", "NavigationBar_minorNavigationLink__31K7Y");
                div.style.color = SCRIPT_COLOR_MAIN;
                div.innerHTML = isZH ? "戰鬥榜 socko" : "Combat Tracker socko";
                div.addEventListener("click", () => {
                    window.open("https://sockosnewcombattracker.pages.dev/", "_blank");
                });
                targetNode.insertAdjacentElement("afterbegin", div);

                div = document.createElement("div");
                div.setAttribute("class", "NavigationBar_minorNavigationLink__31K7Y");
                div.style.color = SCRIPT_COLOR_MAIN;
                div.innerHTML = isZH ? "戰鬥模擬 shykai" : "Combat sim shykai";
                div.addEventListener("click", () => {
                    window.open("https://shykai.github.io/MWICombatSimulatorTest/dist/", "_blank");
                });
                targetNode.insertAdjacentElement("afterbegin", div);
            } else {
                setTimeout(add3rdPartyLinks, 200);
            }
        };
        waitForNavi();
    }

    /* 排隊動作的裝備：輪到該動作時遊戲會換上它指定的配裝，不能拿目前身上的裝備來算 */
    function parseItemHash(itemHash) {
        const [, itemLocationHrid, itemHrid, enhancementLevel] = String(itemHash || "").split("::");
        return itemHrid ? { itemLocationHrid, itemHrid, enhancementLevel: Number(enhancementLevel) || 0 } : null;
    }

    // 目前身上的裝備、符石；drinkItemHrids 為 null 代表沿用遊戲算好的飲料加成
    function getCurrentQueueGear(gameState) {
        const equipment = {};
        for (const item of gameState.characterItemMap.values()) {
            if (item.itemLocationHrid !== "/item_locations/inventory" && item.count > 0) {
                equipment[item.itemLocationHrid] = { itemHrid: item.itemHrid, enhancementLevel: item.enhancementLevel || 0 };
            }
        }
        const talismans = {};
        for (const talisman of gameState.characterTalismanMap?.values() ?? []) {
            if (talisman.slotIndex >= 1) {
                talismans[talisman.slotIndex] = talisman;
            }
        }
        return { equipment, talismans, drinksByActionType: {} };
    }

    // 換上配裝後的裝備。沒有指定配裝、或配裝已刪除時，遊戲不會換裝，沿用前一個動作的裝備
    function applyLoadoutToQueueGear(gear, loadout, gameState) {
        if (!loadout) {
            return gear;
        }
        const equipment = { ...gear.equipment };
        for (const [locationHrid, itemHash] of Object.entries(loadout.wearableMap || {})) {
            const item = parseItemHash(itemHash);
            if (!item) {
                // 其他專業的工具不在這個配裝的管轄範圍，空白不代表脫下
                if (!locationHrid.endsWith("_tool")) {
                    delete equipment[locationHrid];
                }
                continue;
            }
            let enhancementLevel = item.enhancementLevel;
            if (!loadout.useExactEnhancement) {
                // 沒有勾「使用精確強化等級」時，遊戲會拿持有的同款裝備中強化最高的
                const ownedLevels = [...gameState.characterItemMap.values()]
                    .filter((owned) => owned.itemHrid === item.itemHrid && owned.count > 0)
                    .map((owned) => owned.enhancementLevel || 0);
                enhancementLevel = ownedLevels.length > 0 ? Math.max(...ownedLevels) : enhancementLevel;
            }
            equipment[locationHrid] = { itemHrid: item.itemHrid, enhancementLevel };
        }
        let talismans = gear.talismans;
        if (loadout.talismanIdMap) {
            talismans = {};
            for (const [slotIndex, talismanId] of Object.entries(loadout.talismanIdMap)) {
                const talisman = gameState.characterTalismanMap?.get(Number(talismanId));
                if (talisman) {
                    talismans[slotIndex] = talisman;
                }
            }
        }
        // 「全部技能」的配裝不含飲料
        const drinksByActionType = loadout.actionTypeHrid
            ? { ...gear.drinksByActionType, [loadout.actionTypeHrid]: loadout.drinkItemHrids || [] }
            : gear.drinksByActionType;
        return { equipment, talismans, drinksByActionType };
    }

    // 一套裝備（含強化、符石）的生活屬性合計，例如 { milkingSpeed: 1.05, taskSpeed: 0.15 }
    function sumQueueGearStats(gear, clientData) {
        const stats = { drinkSlots: 0, talismanSlots: 0, talismanPower: 0 };
        const add = (key, value) => (stats[key] = (stats[key] || 0) + (Number(value) || 0));
        for (const { itemHrid, enhancementLevel } of Object.values(gear.equipment)) {
            const detail = clientData.itemDetailMap[itemHrid]?.equipmentDetail;
            if (!detail) {
                continue;
            }
            const enhancementMultiplier = clientData.enhancementLevelTotalBonusMultiplierTable?.[enhancementLevel] || 0;
            for (const [key, value] of Object.entries(detail.noncombatStats || {})) {
                add(key, value + enhancementMultiplier * (detail.noncombatEnhancementBonuses?.[key] || 0));
            }
            add("drinkSlots", detail.combatStats?.drinkSlots);
            add("talismanSlots", detail.combatStats?.talismanSlots);
            add("talismanPower", (detail.combatStats?.talismanPower || 0) + enhancementMultiplier * (detail.combatEnhancementBonuses?.talismanPower || 0));
        }
        for (const [slotIndex, talisman] of Object.entries(gear.talismans)) {
            if (Number(slotIndex) > stats.talismanSlots) {
                continue;
            }
            for (const modifier of talisman.modifiers || []) {
                const detail = clientData.talismanModifierDetailMap?.[modifier.modifierHrid || modifier.hrid];
                if (detail?.targetHrid !== "/talisman_modifier_targets/noncombat_stat") {
                    continue;
                }
                for (const key of detail.keys || []) {
                    add(key.charAt(0).toLowerCase() + key.slice(1), (detail.gradeValues?.[modifier.grade - 1] || 0) * (1 + stats.talismanPower));
                }
            }
        }
        return stats;
    }

    /**
     * 排隊動作做完 count 次要幾秒（公式照遊戲 calculateBuffsForAction / getTimeCost）
     * 裝備加成 = 遊戲算好的目前加成 + 換裝前後的差額，其他來源（社群、公會、房子…）直接用遊戲的數字
     * @param {Object} action - 排隊中的動作
     * @param {number} count - 要做的次數
     * @param {Object} gear - 輪到這個動作時的裝備
     * @param {Object} currentGear - 目前身上的裝備
     * @param {Object} gameState - 遊戲主元件的 state
     * @param {Object} clientData - 遊戲靜態資料
     * @returns {number}
     */
    function calculateQueuedActionSeconds(action, count, gear, currentGear, gameState, clientData) {
        const actionDetail = clientData.actionDetailMap[action.actionHrid];
        const actionType = actionDetail.type;
        const skillName = actionType.replace("/action_types/", "");
        const isGearChanged = gear !== currentGear;
        const gearStats = isGearChanged ? sumQueueGearStats(gear, clientData) : {};
        const currentGearStats = isGearChanged ? sumQueueGearStats(currentGear, clientData) : {};
        const getStatChange = (...keys) => keys.reduce((total, key) => total + (gearStats[key] || 0) - (currentGearStats[key] || 0), 0);

        const buffs = [];
        for (const source of ["mooPass", "community", "house", "guild", "achievement", "personal", "equipment"]) {
            buffs.push(...(gameState[`${source}ActionTypeBuffsDict`]?.[actionType] || []));
        }
        const plannedDrinks = gear.drinksByActionType[actionType];
        if (plannedDrinks) {
            for (const drinkHrid of plannedDrinks.slice(0, 1 + gearStats.drinkSlots)) {
                for (const buff of clientData.itemDetailMap[drinkHrid]?.consumableDetail?.buffs || []) {
                    const concentration = 1 + (gearStats.drinkConcentration || 0);
                    buffs.push({ ...buff, flatBoost: buff.flatBoost * concentration, ratioBoost: buff.ratioBoost * concentration });
                }
            }
        } else {
            buffs.push(...(gameState.consumableActionTypeBuffsDict?.[actionType] || []));
        }
        const sumBuff = (buffList, typeName, field = "flatBoost") =>
            buffList.reduce((total, buff) => total + (buff.typeHrid === `/buff_types/${typeName}` ? buff[field] || 0 : 0), 0);

        let speed = sumBuff(buffs, "action_speed") + getStatChange("skillingSpeed", `${skillName}Speed`);
        let efficiency = sumBuff(buffs, "efficiency") + getStatChange("skillingEfficiency", `${skillName}Efficiency`);

        // 等級高於需求：每高 1 級 +1% 效率（強化是 +1% 速度）；煉金和強化的需求看被加工的物品
        const skillHrid = actionDetail.levelRequirement.skillHrid;
        const isItemLevelBased = skillName === "alchemy" || skillName === "enhancing";
        const primaryItem = isItemLevelBased ? parseItemHash(action.primaryItemHash) : null;
        const requiredLevel = isItemLevelBased
            ? clientData.itemDetailMap[primaryItem?.itemHrid]?.itemLevel || 0
            : actionDetail.levelRequirement.level + sumBuff(buffs, "action_level");
        const skillLevel = gameState.characterSkillMap.get(skillHrid)?.level;
        if (skillLevel !== undefined && (!isItemLevelBased || primaryItem)) {
            const boostedLevel = (1 + sumBuff(buffs, `${skillName}_level`, "ratioBoost")) * skillLevel + sumBuff(buffs, `${skillName}_level`);
            const levelBonus = Math.max(0, boostedLevel - requiredLevel) / 100;
            if (skillName === "enhancing") {
                speed += levelBonus;
            } else {
                efficiency += levelBonus;
            }
        }

        const getSecondsPerAction = (taskSpeed) =>
            Math.max(3, actionDetail.baseTimeCost / 1000000000 / (1 + speed) / (1 + taskSpeed)) / (1 + efficiency);

        // 任務徽章只加速任務還沒做完的那幾次
        let taskRemaining = 0;
        for (const quest of gameState.characterQuestMap?.values() ?? []) {
            if (quest.actionHrid === action.actionHrid && quest.category === "/quest_category/random_task" && quest.status === "/quest_status/in_progress") {
                taskRemaining += Math.max(0, quest.goalCount - quest.currentCount);
            }
        }
        const taskSpeed = sumBuff(gameState.equipmentTaskActionBuffs || [], "task_action_speed") + getStatChange("taskSpeed");
        const taskCount = Math.min(count, taskRemaining);
        return taskCount * getSecondsPerAction(taskSpeed) + (count - taskCount) * getSecondsPerAction(0);
    }

    /* 动作列表菜单计算时间 */
    function handleActionQueueMenue(added) {
        if (!settingsMap.actionQueue.isTrue) {
            return;
        }

        handleActionQueueMenueCalculateTime(added);

        const listDiv = added.querySelector(".QueuedActions_actions__2Lur6");
        new MutationObserver((mutationsList) => {
            handleActionQueueMenueCalculateTime(added);
        }).observe(listDiv, { characterData: false, subtree: false, childList: true });
    }

    function handleActionQueueMenueCalculateTime(added) {
        const actionDivList = added.querySelectorAll("div.QueuedActions_action__r3HlD");
        if (!actionDivList || actionDivList.length === 0) {
            return;
        }
        if (actionDivList.length !== currentActionsHridList.length - 1) {
            // 進入迷宮等情境下佇列會短暫過渡，這只是暫態不一致，靜默跳過即可，不用印錯誤洗版
            console.debug("handleActionQueueTooltip action queue length inconsistency (transient)");
            return;
        }

        let actionDivListIndex = 0;
        let hasSkippedfirstActionObj = false;
        let accumulatedTimeSec = 0;
        let isAccumulatedTimeInfinite = false;
        const gameState = findGamePageComponent()?.state;
        const clientData = getLocalFeatureClientData();
        const currentGear = gameState?.characterItemMap && clientData?.itemDetailMap ? getCurrentQueueGear(gameState) : null;
        let queueGear = currentGear;
        for (const actionObj of currentActionsHridList) {
            const actionHrid = actionObj.actionHrid;
            let count = actionObj.maxCount - actionObj.currentCount;
            let isInfinit = false;
            // maxCount === 0 代表遊戲端設定為「無限重複」，count 在這種情況下會變成負數（0 - currentCount），
            // 不能再用 count === 0 判斷，否則會把無限動作當成有限、算出負的剩餘時間
            if (actionHrid.includes("/combat/")) {
                isInfinit = true;
                isAccumulatedTimeInfinite = true;
            } else if (actionObj.maxCount === 0) {
                // 無限重複但如果這個動作會消耗材料，用目前庫存量反推還能做幾次，比顯示「∞」更實用
                const materialLimitedCount = estimateMaxRepeatableCountByMaterials(actionHrid);
                if (materialLimitedCount === null) {
                    isInfinit = true;
                    isAccumulatedTimeInfinite = true;
                } else {
                    count = materialLimitedCount;
                }
            }

            // 第一個是正在進行的動作，配裝已經換好了；後面的依序換上各自的配裝
            if (currentGear && hasSkippedfirstActionObj) {
                queueGear = applyLoadoutToQueueGear(queueGear, gameState.characterLoadoutDict?.[actionObj.characterLoadoutID], gameState);
            }
            let totalTimeSec = 0;
            if (isInfinit) {
                totalTimeSec = Infinity;
            } else if (currentGear) {
                totalTimeSec = calculateQueuedActionSeconds(actionObj, count, queueGear, currentGear, gameState, clientData);
            } else {
                // 拿不到遊戲狀態時，退回用目前裝備粗估
                const baseTimePerActionSec = initData_actionDetailMap[actionHrid].baseTimeCost / 1000000000;
                const speedMultiplier = 1 + getToolsSpeedBuffByActionHrid(actionHrid) / 100;
                totalTimeSec = (count * baseTimePerActionSec) / speedMultiplier / (1 + getTotalEffiPercentage(actionHrid) / 100);
            }

            let str = isZH ? "到 ∞ " : "Complete at ∞ ";
            if (!isAccumulatedTimeInfinite) {
                accumulatedTimeSec += totalTimeSec;
                const currentTime = new Date();
                currentTime.setSeconds(currentTime.getSeconds() + accumulatedTimeSec);
                str = `${isZH ? "到 " : "Complete at "}${formatCompletionClockTime(currentTime)}`;
            }

            if (hasSkippedfirstActionObj) {
                const html = `<div class="script_actionTime" style="color: ${SCRIPT_COLOR_MAIN};">${isInfinit ? "[ ∞ ] " : `[${timeReadable(totalTimeSec)}]`
                    } ${str}</div>`;
                if (actionDivList[actionDivListIndex].querySelector("div div.script_actionTime")) {
                    actionDivList[actionDivListIndex].querySelector("div div.script_actionTime").innerHTML = html;
                } else {
                    actionDivList[actionDivListIndex].querySelector("div").insertAdjacentHTML("beforeend", html);
                }
                actionDivListIndex++;
            }
            hasSkippedfirstActionObj = true;
        }
        const html = `<div id="script_queueTotalTime" style="color: ${SCRIPT_COLOR_MAIN};">${isZH ? "總時間：" : "Total time: "}${isAccumulatedTimeInfinite ? "[ ∞ ] " : `[${timeReadable(accumulatedTimeSec)}]`
            }</div>`;
        if (document.querySelector("div#script_queueTotalTime")) {
            document.querySelector("div#script_queueTotalTime").innerHTML = html;
        } else {
            document.querySelector("div.QueuedActions_queuedActionsEditMenu__3OoQH").insertAdjacentHTML("afterend", html);
        }
    }

    /* 支持修改版汉化插件 */
    function getOriTextFromElement(elem) {
        if (!elem) {
            console.error("getTextFromElement null elem");
            return "";
        }
        const translatedfrom = elem.getAttribute("script_translatedfrom");
        if (translatedfrom) {
            return translatedfrom;
        }
        return elem.textContent;
    }

    /* 强化模拟器 */
    async function handleItemTooltipWithEnhancementLevel(tooltip) {
        if (!settingsMap.enhanceSim.isTrue) {
            return;
        }

        if (typeof math === "undefined") {
            console.error(`handleItemTooltipWithEnhancementLevel no math lib`);
            tooltip
                .querySelector(".ItemTooltipText_itemTooltipText__zFq3A")
                .insertAdjacentHTML(
                    "beforeend",
                    `<div style="color: ${SCRIPT_COLOR_ALERT};">${isZH ? "由於網絡問題無法強化模擬: 1. 手機可能不支持腳本聯網；2. 請嘗試科學網絡；" : "Enhancement sim Internet error"
                    }</div>`
                );
            return;
        }

        const itemNameElems = tooltip.querySelectorAll("div.ItemTooltipText_name__2JAHA span");
        let itemName = getOriTextFromElement(itemNameElems[0]);
        if (isZHInGameSetting) {
            itemName = getItemEnNameFromZhName(itemName);
        }
        const enhancementLevel = Number(itemNameElems[1].textContent.replace("+", ""));

        let itemHrid = itemEnNameToHridMap[itemName];
        if (!itemHrid || !initData_itemDetailMap[itemHrid]) {
            console.error(`handleItemTooltipWithEnhancementLevel invalid itemHrid ${itemName} ${itemHrid}`);
            return;
        }

        // 傳副本，避免與其他並行估價互相蓋掉 item_hrid / stop_at
        const best = await findBestEnhanceStratWithPhiMirror({ ...input_data, item_hrid: itemHrid, stop_at: enhancementLevel });

        let appendHTMLStr = `<div style="color: ${SCRIPT_COLOR_TOOLTIP};">${isZH ? "不支持模擬+1裝備" : "Enhancement sim of +1 equipments not supported"
            }</div>`;
        if (best) {
            let needMatStr = "";
            if (best.costs.needMap) {
                for (const [key, value] of Object.entries(best.costs.needMap)) {
                    needMatStr += `<div>${isZH ? ZHItemNames[initData_itemDetailMap[key].hrid] : initData_itemDetailMap[key].name} ${isZH ? "單價: " : "price per item: "}${numberFormatter(value)}<div>`;
                }
            }
            appendHTMLStr = `<div style="color: ${SCRIPT_COLOR_TOOLTIP};"><div>${isZH
                    ? "強化模擬（默認125級強化，6級房子，10級星空工具，10級手套，究極茶，幸運茶，賣單價收貨，不包括工時費，不包括市場稅）："
                    : "Enhancement simulator: Default level 12 enhancing, level 6 house, level 10 celestial tool, level 10 gloves, ultra tea, blessed tea, sell order price in, no player time fee, no market tax: "
                }</div><div>${isZH ? "總成本 " : "Total cost "}${numberFormatter(best.totalCost.toFixed(0))}</div>
            <div>${isZH ? "耗時 " : "Time spend "}${best.simResult.totalActionTimeStr}</div>
            ${best.protect_count > 0
                    ? `<div>${isZH ? "從 " : "Use protection from level "}` + best.protect_at + `${isZH ? " 級開始保護" : ""}</div>`
                    : `<div>${isZH ? "不需要保護" : "No protection use"}</div>`
                }
            <div>${isZH ? "保護 " : "Protection "}${best.protect_count.toFixed(1)}${isZH ? " 次" : " times"}</div>
            ${best.costs.inputCount
                    ? `<div>+${best.protect_at}${isZH ? "底子價格: " : " Base item Price: "}${numberFormatter(best.costs.baseCost)}</div>` +
                    `<div>+${best.protect_at}${isZH ? "底子數量: " : " Base item Count: "}${numberFormatter(best.costs.baseCount)}</div>` +
                    `<div>+${best.protect_at - 1}${isZH ? "材料價格: " : " Base item Price: "}${numberFormatter(best.costs.inputCost)}</div>` +
                    `<div>+${best.protect_at - 1}${isZH ? "材料數量: " : " Base item Count: "}${numberFormatter(best.costs.inputCount)}</div>`
                    : `<div>${isZH ? "+0底子價格: " : "+0 Base item Price: "}${numberFormatter(best.costs.baseCost)}</div>`
                }
            <div>${best.protect_count > 0
                    ? (isZH ? "保護單價: " : "Price per protection: ") +
                    (isZH ? ZHItemNames[initData_itemDetailMap[best.costs.choiceOfProtection].hrid] : initData_itemDetailMap[best.costs.choiceOfProtection].name) +
                    " " +
                    numberFormatter(best.costs.minProtectionCost)
                    : ""
                }
             </div>${needMatStr}</div>`;
        }

        tooltip.querySelector(".ItemTooltipText_itemTooltipText__zFq3A").insertAdjacentHTML("beforeend", appendHTMLStr);
    }

    async function findBestEnhanceStratWithPhiMirror(input_data) {
        const price_data = await fetchMarketJSON();
        if (!price_data || !price_data.marketData) {
            console.error("findBestEnhanceStrat fetchMarketJSON null");
            return null;
        }

        let best = await findBestEnhanceStrat(input_data);
        if (!best) {
            return best;
        }

        const pMirrorHrid = "/items/philosophers_mirror";
        const pMirrorCost = getItemMarketPrice(pMirrorHrid, price_data);
        if (pMirrorCost <= 0) {
            return best;
        }

        const enhancementLevel = input_data.stop_at;
        if (enhancementLevel <= 3) {
            return best;
        }

        const keyRefined = "_refined";
        const refinedHrid = input_data.item_hrid;
        const isRefined = input_data.item_hrid.includes(keyRefined);

        input_data.item_hrid = isRefined ? input_data.item_hrid.replace(keyRefined, "") : input_data.item_hrid;

        const lowerBest = {};
        const lowestAt = 9; // from 9 begin
        for (let i = lowestAt; i < enhancementLevel; i++) {
            input_data.stop_at = i;
            lowerBest[i] = await findBestEnhanceStrat(input_data);
        }

        const refinedNeedMap = {};
        let refinedCost = 0;
        if (isRefined) {
            const actionHrid = getActionHridFromItemName(initData_itemDetailMap[refinedHrid].name);
            if (actionHrid && initData_actionDetailMap[actionHrid].inputItems && initData_actionDetailMap[actionHrid].inputItems.length > 0) {
                const inputItems = JSON.parse(JSON.stringify(initData_actionDetailMap[actionHrid].inputItems));
                for (const item of inputItems) {
                    refinedNeedMap[item.itemHrid] = getItemMarketPrice(item.itemHrid, price_data);
                    refinedCost += getItemMarketPrice(item.itemHrid, price_data) * item.count;
                }
            }
        }

        const allResults = [];
        for (let protect_at = lowestAt + 1; protect_at < enhancementLevel; protect_at++) {
            const fibonacci = [0, 1, 1, 2, 3, 5, 8, 13, 21, 34, 55, 89, 144, 233, 377, 610, 987, 1597, 2584, 4181];

            const baseCount = fibonacci[enhancementLevel - protect_at + 1];
            const inputCount = fibonacci[enhancementLevel - protect_at];
            const protectCount = baseCount + inputCount - 1;

            const totalCost = baseCount * lowerBest[protect_at].totalCost + inputCount * lowerBest[protect_at - 1].totalCost + pMirrorCost * protectCount + refinedCost;

            const cost = {
                minProtectionCost: pMirrorCost,
                choiceOfProtection: pMirrorHrid,
                baseCost: lowerBest[protect_at].totalCost,
                baseCount: baseCount,
                inputCost: lowerBest[protect_at - 1].totalCost,
                inputCount: inputCount,
                needMap: refinedNeedMap
            };

            const itemLevel = initData_itemDetailMap[input_data.item_hrid].itemLevel;
            const effective_level =
                input_data.enhancing_level +
                (input_data.tea_enhancing ? 3 : 0) +
                (input_data.tea_super_enhancing ? 6 : 0) +
                (input_data.tea_ultra_enhancing ? 8 : 0);
            const perActionTimeSec = (
                12 /
                (1 +
                    (input_data.enhancing_level > itemLevel
                        ? (effective_level + input_data.laboratory_level - itemLevel + input_data.glove_bonus) / 100
                        : (input_data.laboratory_level + input_data.glove_bonus) / 100))
            ).toFixed(2);
            const totalActionTimeSec = protectCount * perActionTimeSec;
            const simResult = {
                totalActionTimeStr: timeReadable(totalActionTimeSec)
            };

            const r = {};
            r.protect_at = protect_at;
            r.protect_count = protectCount;
            r.intput_count = inputCount;
            r.simResult = simResult;
            r.costs = cost;
            r.totalCost = totalCost;
            allResults.push(r);
        }

        for (const r of allResults) {
            if (r.totalCost < best.totalCost) {
                best = r;
            }
        }
        return best;
    }

    async function findBestEnhanceStrat(input_data) {
        const price_data = await fetchMarketJSON();
        if (!price_data || !price_data.marketData) {
            console.error("findBestEnhanceStrat fetchMarketJSON null");
            return [];
        }

        const allResults = [];
        for (let protect_at = 2; protect_at <= input_data.stop_at; protect_at++) {
            const simResult = Enhancelate(input_data, protect_at);
            const costs = getCosts(input_data.item_hrid, price_data);
            const totalCost = costs.baseCost + costs.minProtectionCost * simResult.protect_count + costs.perActionCost * simResult.actions;
            const r = {};
            r.protect_at = protect_at;
            r.protect_count = simResult.protect_count;
            r.simResult = simResult;
            r.costs = costs;
            r.totalCost = totalCost;
            allResults.push(r);
        }

        let best = null;
        for (const r of allResults) {
            if (best === null || r.totalCost < best.totalCost) {
                best = r;
            }
        }
        return best;
    }

    // Source: https://doh-nuts.github.io/Enhancelator/
    function Enhancelate(input_data, protect_at) {
        const success_rate = [
            50, //+1
            45, //+2
            45, //+3
            40, //+4
            40, //+5
            40, //+6
            35, //+7
            35, //+8
            35, //+9
            35, //+10
            30, //+11
            30, //+12
            30, //+13
            30, //+14
            30, //+15
            30, //+16
            30, //+17
            30, //+18
            30, //+19
            30, //+20
        ];

        // 物品等级
        const itemLevel = initData_itemDetailMap[input_data.item_hrid].itemLevel;

        // 总强化buff
        let total_bonus = null;
        const effective_level =
            input_data.enhancing_level +
            (input_data.tea_enhancing ? 3 : 0) +
            (input_data.tea_super_enhancing ? 6 : 0) +
            (input_data.tea_ultra_enhancing ? 8 : 0);
        if (effective_level >= itemLevel) {
            total_bonus = 1 + (0.05 * (effective_level + input_data.laboratory_level - itemLevel) + input_data.enhancer_bonus) / 100;
        } else {
            total_bonus = 1 - 0.5 * (1 - effective_level / itemLevel) + (0.05 * input_data.laboratory_level + input_data.enhancer_bonus) / 100;
        }

        // 模拟
        let markov = math.zeros(20, 20);
        for (let i = 0; i < input_data.stop_at; i++) {
            const success_chance = (success_rate[i] / 100.0) * total_bonus;
            const destination = i >= protect_at ? i - 1 : 0;
            if (input_data.tea_blessed) {
                markov.set([i, i + 2], success_chance * 0.01);
                markov.set([i, i + 1], success_chance * 0.99);
                markov.set([i, destination], 1 - success_chance);
            } else {
                markov.set([i, i + 1], success_chance);
                markov.set([i, destination], 1.0 - success_chance);
            }
        }
        markov.set([input_data.stop_at, input_data.stop_at], 1.0);
        let Q = markov.subset(math.index(math.range(0, input_data.stop_at), math.range(0, input_data.stop_at)));
        const M = math.inv(math.subtract(math.identity(input_data.stop_at), Q));
        const attemptsArray = M.subset(math.index(math.range(0, 1), math.range(0, input_data.stop_at)));
        const attempts = math.flatten(math.row(attemptsArray, 0).valueOf()).reduce((a, b) => a + b, 0);
        const protectAttempts = M.subset(math.index(math.range(0, 1), math.range(protect_at, input_data.stop_at)));
        const protectAttemptsArray = typeof protectAttempts === "number" ? [protectAttempts] : math.flatten(math.row(protectAttempts, 0).valueOf());
        const protects = protectAttemptsArray.map((a, i) => a * markov.get([i + protect_at, i + protect_at - 1])).reduce((a, b) => a + b, 0);

        // 动作时间
        const perActionTimeSec = (
            12 /
            (1 +
                (input_data.enhancing_level > itemLevel
                    ? (effective_level + input_data.laboratory_level - itemLevel + input_data.glove_bonus) / 100
                    : (input_data.laboratory_level + input_data.glove_bonus) / 100))
        ).toFixed(2);

        const result = {};
        result.actions = attempts;
        result.protect_count = protects;
        result.totalActionTimeSec = perActionTimeSec * attempts;
        result.totalActionTimeStr = timeReadable(result.totalActionTimeSec);
        return result;
    }

    // 自定义强化模拟输入参数
    // Customization
    let input_data = {
        item_hrid: null,
        stop_at: null,

        enhancing_level: 125, // 人物 Enhancing 技能等级
        laboratory_level: 6, // 房子等级
        enhancer_bonus: 5.42, // 工具提高成功率，10级星空强化工具
        glove_bonus: 12.9, // 手套提高强化速度，0级=10，5级=11.2，10级=12.9

        tea_enhancing: false, // 强化茶
        tea_super_enhancing: false, // 超级强化茶
        tea_ultra_enhancing: true,
        tea_blessed: true, // 祝福茶

        priceAskBidRatio: 1, // 取市场卖单价买单价比例，1=只用卖单价，0=只用买单价
    };

    function getCosts(hrid, price_data) {
        const itemDetailObj = initData_itemDetailMap[hrid];

        // +0本体成本
        const baseCost = getRealisticBaseItemPrice(hrid, price_data);

        // 保护成本
        let minProtectionPrice = null;
        let minProtectionHrid = null;
        let protect_item_hrids =
            itemDetailObj.protectionItemHrids == null
                ? [hrid, "/items/mirror_of_protection"]
                : [hrid, "/items/mirror_of_protection"].concat(itemDetailObj.protectionItemHrids);
        protect_item_hrids.forEach((protection_hrid, i) => {
            const this_cost = getRealisticBaseItemPrice(protection_hrid, price_data);
            if (i === 0) {
                minProtectionPrice = this_cost;
                minProtectionHrid = protection_hrid;
            } else {
                if (this_cost > 0 && (minProtectionPrice < 0 || this_cost < minProtectionPrice)) {
                    minProtectionPrice = this_cost;
                    minProtectionHrid = protection_hrid;
                }
            }
        });

        // 强化材料成本
        const needMap = {};
        let totalNeedPrice = 0;
        for (const need of itemDetailObj.enhancementCosts) {
            const price = need.itemHrid.startsWith("/items/trainee_") ? 250000 : getItemMarketPrice(need.itemHrid, price_data); // Trainee charms have a fixed price of 250k
            totalNeedPrice += price * need.count;
            if (!need.itemHrid.includes("/coin")) {
                needMap[need.itemHrid] = price;
            }
        }

        return {
            baseCost: baseCost,
            minProtectionCost: minProtectionPrice,
            perActionCost: totalNeedPrice,
            choiceOfProtection: minProtectionHrid,
            needMap: needMap,
        };
    }

    function getRealisticBaseItemPrice(hrid, price_data) {
        const itemDetailObj = initData_itemDetailMap[hrid];
        const productionCost = getBaseItemProductionCost(itemDetailObj.name, price_data); // Inacuracy warning: productionCost is unreliable, it may be low or 0 due to missing market data.

        const item_price_data = price_data.marketData[hrid];
        const ask = item_price_data?.[0]?.a;
        const bid = item_price_data?.[0]?.b;

        let result = 0;

        if (ask && ask > 0) {
            if (bid && bid > 0) {
                // Both ask and bid.
                if (ask / bid > 1.3) {
                    result = Math.max(bid, productionCost);
                } else {
                    result = ask;
                }
            } else {
                // Only ask.
                if (ask / productionCost > 1.3) {
                    result = productionCost;
                } else {
                    result = Math.max(ask, productionCost);
                }
            }
        } else {
            if (bid && bid > 0) {
                // Only bid.
                result = Math.max(bid, productionCost);
            } else {
                // Neither ask nor bid.
                result = productionCost;
            }
        }

        return result;
    }

    function getItemMarketPrice(hrid, price_data) {
        const item_price_data = price_data.marketData[hrid];

        // Return 0 if the item does not have neither ask nor bid prices for enhancement level 0.
        if (!item_price_data || !item_price_data[0] || (item_price_data[0].a < 0 && item_price_data[0].b < 0)) {
            return 0;
        }

        // Return the other price if the item does not have ask or bid price.
        let ask = item_price_data[0]?.a;
        let bid = item_price_data[0]?.b;
        if (ask > 0 && bid < 0) {
            return ask;
        }
        if (bid > 0 && ask < 0) {
            return bid;
        }

        let final_cost = ask * input_data.priceAskBidRatio + bid * (1 - input_data.priceAskBidRatio);
        return final_cost;
    }

    // +0底子制作成本，仅单层制作，考虑茶减少消耗
    function getBaseItemProductionCost(itemName, price_data) {
        const actionHrid = getActionHridFromItemName(itemName);
        if (!actionHrid || !initData_actionDetailMap[actionHrid]) {
            return -1;
        }

        let totalPrice = 0;

        const inputItems = JSON.parse(JSON.stringify(initData_actionDetailMap[actionHrid].inputItems));
        for (let item of inputItems) {
            totalPrice += getItemMarketPrice(item.itemHrid, price_data) * item.count;
        }
        totalPrice *= 0.9; // 茶减少消耗

        const upgradedFromItemHrid = initData_actionDetailMap[actionHrid]?.upgradeItemHrid;
        if (upgradedFromItemHrid) {
            totalPrice += getItemMarketPrice(upgradedFromItemHrid, price_data) * 1;
        }

        return totalPrice;
    }

    /* 脚本设置面板 */
    const waitForSetttins = () => {
        const targetNode = document.querySelector("div.SettingsPanel_profileTab__214Bj");
        if (targetNode) {
            if (!targetNode.querySelector("#script_settings")) {
                targetNode.insertAdjacentHTML("beforeend", `<div id="script_settings"></div>`);
                const insertElem = targetNode.querySelector("div#script_settings");
                insertElem.insertAdjacentHTML(
                    "beforeend",
                    `<div style="float: left; color: ${SCRIPT_COLOR_MAIN}">${isZH ? "MWITools 設置 （刷新生效）：" : "MWITools Settings (refresh page to apply): "
                    }</div></br>`
                );

                for (const setting of Object.values(settingsMap)) {
                    insertElem.insertAdjacentHTML(
                        "beforeend",
                        `<div style="float: left;"><input type="checkbox" id="${setting.id}" ${setting.isTrue ? "checked" : ""}></input>${setting.desc
                        }</div></br>`
                    );
                }

                insertElem.insertAdjacentHTML(
                    "beforeend",
                    `<div style="float: left;">${isZH
                        ? "代碼裡搜索“自定義”可以手動修改字體顏色、強化模擬默認參數"
                        : `Search "Customization" in code to customize font colors and default enhancement simulation parameters.`
                    }</div></br>`
                );
                insertElem.addEventListener("change", saveSettings);
            }
        }
        setTimeout(waitForSetttins, 500);
    };
    waitForSetttins();

    function saveSettings() {
        for (const checkbox of document.querySelectorAll("div#script_settings input")) {
            settingsMap[checkbox.id].isTrue = checkbox.checked;
            localStorage.setItem("script_settingsMap", JSON.stringify(settingsMap));
        }
    }

    function readSettings() {
        const ls = localStorage.getItem("script_settingsMap");
        if (ls) {
            const lsObj = JSON.parse(ls);
            for (const option of Object.values(lsObj)) {
                if (settingsMap.hasOwnProperty(option.id)) {
                    settingsMap[option.id].isTrue = option.isTrue;
                }
            }
        }

        if (settingsMap.forceMWIToolsDisplayZH.isTrue) {
            isZH = true; // For Traditional Chinese users.
        }

        if (settingsMap.useOrangeAsMainColor.isTrue && SCRIPT_COLOR_MAIN === "green") {
            SCRIPT_COLOR_MAIN = "orange";
        }
        if (settingsMap.useOrangeAsMainColor.isTrue && SCRIPT_COLOR_TOOLTIP === "darkgreen") {
            SCRIPT_COLOR_TOOLTIP = "#804600";
        }
    }

    /* 检查是否穿错生产/战斗装备 */
    // 每個部位的生產裝備：原版、升級成的探索家版、精煉版都算
    const PRODUCTION_HAT_HRIDS = ["/items/red_chefs_hat", "/items/explorers_hat", "/items/explorers_hat_refined"]; // Cooking, Brewing
    const PRODUCTION_OFF_HAND_HRIDS = ["/items/eye_watch", "/items/explorers_watch", "/items/explorers_watch_refined"]; // Cheesesmithing, Crafting, Tailoring
    const PRODUCTION_BOOTS_HRIDS = ["/items/collectors_boots", "/items/explorers_boots", "/items/explorers_boots_refined"]; // Milking, Foraging, Woodcutting
    const PRODUCTION_GLOVES_HRIDS = ["/items/enchanted_gloves", "/items/explorers_gloves", "/items/explorers_gloves_refined"]; // Enhancing

    function checkEquipment() {
        if (currentActionsHridList.length === 0) {
            return;
        }
        const currentActionHrid = currentActionsHridList[0].actionHrid;
        const hasHat = PRODUCTION_HAT_HRIDS.includes(currentEquipmentMap["/item_locations/head"]?.itemHrid);
        const hasOffHand = PRODUCTION_OFF_HAND_HRIDS.includes(currentEquipmentMap["/item_locations/off_hand"]?.itemHrid);
        const hasBoot = PRODUCTION_BOOTS_HRIDS.includes(currentEquipmentMap["/item_locations/feet"]?.itemHrid);
        const hasGlove = PRODUCTION_GLOVES_HRIDS.includes(currentEquipmentMap["/item_locations/hands"]?.itemHrid);

        let warningStr = null;
        if (currentActionHrid.includes("/actions/combat/")) {
            if (hasHat || hasOffHand || hasBoot || hasGlove) {
                warningStr = isZH ? "正穿著生產裝備" : "Production equipment equipted";
            }
        } else if (currentActionHrid.includes("/actions/cooking/") || currentActionHrid.includes("/actions/brewing/")) {
            if (!hasHat && PRODUCTION_HAT_HRIDS.some(hasItemHridInInv)) {
                warningStr = isZH ? "沒穿生產帽" : "Not wearing production hat";
            }
        } else if (
            currentActionHrid.includes("/actions/cheesesmithing/") ||
            currentActionHrid.includes("/actions/crafting/") ||
            currentActionHrid.includes("/actions/tailoring/")
        ) {
            if (!hasOffHand && PRODUCTION_OFF_HAND_HRIDS.some(hasItemHridInInv)) {
                warningStr = isZH ? "沒穿生產副手" : "Not wearing production off-hand";
            }
        } else if (
            currentActionHrid.includes("/actions/milking/") ||
            currentActionHrid.includes("/actions/foraging/") ||
            currentActionHrid.includes("/actions/woodcutting/")
        ) {
            if (!hasBoot && PRODUCTION_BOOTS_HRIDS.some(hasItemHridInInv)) {
                warningStr = isZH ? "沒穿生產鞋" : "Not wearing production boots";
            }
        } else if (currentActionHrid.includes("/actions/enhancing")) {
            if (!hasGlove && PRODUCTION_GLOVES_HRIDS.some(hasItemHridInInv)) {
                warningStr = isZH ? "沒穿強化手套" : "Not wearing enhancing gloves";
            }
        }

        document.body.querySelector("#script_item_warning")?.remove();
        if (warningStr) {
            document.body.insertAdjacentHTML(
                "beforeend",
                `<div id="script_item_warning" style="position: fixed; top: 1%; left: 30%; color: ${SCRIPT_COLOR_ALERT}; font-size: 1rem;">${warningStr}</div>`
            );
        }
    }

    function hasItemHridInInv(hrid) {
        let result = null;
        for (const item of initData_characterItems) {
            if (item.itemHrid === hrid && item.itemLocationHrid === "/item_locations/inventory") {
                result = item;
            }
        }
        return result ? true : false;
    }

    /* 空闲时弹窗通知 */
    function notificate() {
        if (typeof GM_notification === "undefined" || !GM_notification) {
            console.error("notificate null GM_notification");
            return;
        }
        if (currentActionsHridList.length > 0) {
            return;
        }
        console.log("notificate empty action");
        GM_notification({
            text: isZH ? "動作隊列為空" : "Action queue is empty.",
            title: "MWITools",
        });
    }

    /* 市场价格自动输入最小压价 */
    const waitForMarketOrders = () => {
        const element = document.querySelector(".MarketplacePanel_marketListings__1GCyQ");
        if (element) {
            console.log("start observe market order");
            new MutationObserver((mutationsList) => {
                mutationsList.forEach((mutation) => {
                    mutation.addedNodes.forEach((node) => {
                        if (node.classList.contains("Modal_modalContainer__3B80m")) {
                            handleMarketNewOrder(node);
                        }
                    });
                });
            }).observe(element, {
                characterData: false,
                subtree: false,
                childList: true,
            });
        } else {
            setTimeout(waitForMarketOrders, 500);
        }
    };

    function handleMarketNewOrder(node) {
        const title = getOriTextFromElement(node.querySelector(".MarketplacePanel_header__yahJo"));
        if (!title || title.includes(" Now") || title.includes("立即")) {
            return;
        }
        const label = node.querySelector("span.MarketplacePanel_bestPrice__3bgKp");
        const inputDiv = node.querySelector(".MarketplacePanel_inputContainer__3xmB2 .MarketplacePanel_priceInputs__3iWxy");
        if (!label || !inputDiv) {
            console.error("handleMarketNewOrder can not find elements");
            return;
        }

        label.click();

        if (getOriTextFromElement(label.parentElement).toLowerCase().includes("best buy") || label.parentElement.textContent.includes("購買")) {
            inputDiv.querySelectorAll(".MarketplacePanel_buttonContainer__vJQud")[2]?.querySelector("div button")?.click();
        } else if (
            getOriTextFromElement(label.parentElement).toLowerCase().includes("best sell") ||
            label.parentElement.textContent.includes("出售")
        ) {
            inputDiv.querySelectorAll(".MarketplacePanel_buttonContainer__vJQud")[1]?.querySelector("div button")?.click();
        }
    }

    /* 伤害统计 */
    // 此功能基于以下作者的代码：
    // 伤害统计 by ponchain
    // 图表 by Stella
    // 头像下方显示数字 by Truth_Light
    const lang = {
        toggleButtonHide: isZH ? "收起" : "Hide",
        toggleButtonShow: isZH ? "展開" : "Show",
        players: isZH ? "玩家" : "Players",
        dpsTextDPS: isZH ? "DPS" : "DPS",
        dpsTextTotalDamage: isZH ? "總傷害" : "Total Damage",
        totalRuntime: isZH ? "運行時間" : "Runtime",
        totalTeamDPS: isZH ? "團隊DPS" : "Total Team DPS",
        totalTeamDamage: isZH ? "團隊總傷害" : "Total Team Damage",
        damagePercentage: isZH ? "傷害佔比" : "Damage %",
        monstername: isZH ? "怪物" : "Monster",
        encountertimes: isZH ? "遭遇數" : "Encounter",
        hitChance: isZH ? "命中率" : "Hit Chance",
        aura: isZH ? "光環" : "Aura",
    };

    let totalDamage = [];
    let totalDuration = 0;
    let startTime = null;
    let endTime = null;
    let monstersHP = [];
    let playersMP = [];
    let players = [];
    let monsters = [];
    let dragging = false;
    let chart = null;
    let monsterCounts = {}; // Object to store monster counts
    let monsterEvasion = {}; // Object to store monster evasion ratings by combat style
    let monsterHrids = {};
    const calculateHitChance = (accuracy, evasion) => {
        const hitChance = (Math.pow(accuracy, 1.4) / (Math.pow(accuracy, 1.4) + Math.pow(evasion, 1.4))) * 100;
        return hitChance;
    };

    const getStatisticsDom = () => {
        const numPlayers = players.length;
        const chartHeight = numPlayers * 35 + 20;

        if (!document.querySelector(".script_dps_panel")) {
            let panel = document.createElement("div");
            panel.style.position = "fixed";
            panel.style.top = "50px";
            panel.style.left = "50px";
            panel.style.zIndex = "9999";
            panel.style.fontSize = "0.875rem";
            panel.style.padding = "10px";
            panel.style.borderRadius = "16px";
            panel.style.boxShadow = "0 4px 12px rgba(0, 0, 0, 0.3)";
            panel.style.overflow = "auto";
            panel.style.width = "auto";
            panel.style.height = "auto";
            panel.style.backdropFilter = "blur(8px)";
            if (settingsMap.damageGraphTransparentBackground.isTrue) {
                panel.style.background = "rgba(0, 0, 0, 0.5)";
                panel.style.border = "1px solid rgba(255, 255, 255, 0.2)";
                panel.style.boxShadow = "0 4px 12px rgba(0, 0, 0, 0.3)";
                panel.style.backdropFilter = "blur(8px)";
            } else {
                panel.style.background = "rgba(0, 0, 0)";
                panel.style.border = "1px solid rgba(255, 255, 255)";
                panel.style.boxShadow = "0 4px 12px rgba(0, 0, 0)";
            }

            panel.innerHTML = `
            <div id="panelHeader" style="display: flex; justify-content: space-between; align-items: center; cursor: move; width: auto; height: auto;">
                <span style="font-weight: bold; font-size: 1rem; color: #0078d4;">DPS</span>
                <button id="script_toggleButton" style="background-color: #0078d4; color: white; border: none; padding: 5px 10px; margin-left: 10px; border-radius: 8px; cursor: pointer;">${lang.toggleButtonHide}</button>
            </div>
            <div id="script_panelContent">
                <div id="script_dpsChart_div" style="width: 400px; height: ${chartHeight}px;">
                    <canvas id="script_dpsChart"></canvas></div>
                <div id="script_dpsText"></div>
                <div id="script_hitChanceTable" style="margin-top: 10px;"></div>
            </div>`;
            panel.className = "script_dps_panel";

            let offsetX, offsetY;
            let dragging = false;

            const panelHeader = panel.querySelector("#panelHeader");

            // 鼠标拖动面板
            panelHeader.addEventListener("mousedown", function (e) {
                const rect = panel.getBoundingClientRect();
                const isResizing = e.clientX > rect.right - 10 || e.clientY > rect.bottom - 10;
                if (isResizing || e.target.id === "script_toggleButton") return;
                dragging = true;
                offsetX = e.clientX - panel.offsetLeft;
                offsetY = e.clientY - panel.offsetTop;
                e.preventDefault(); // 阻止默认行为，防止选择文本
            });

            let dragStartTime = 0;

            document.addEventListener("mousemove", function (e) {
                if (dragging) {
                    const now = Date.now();
                    if (now - dragStartTime < 16) return; // 限制每16毫秒更新一次
                    dragStartTime = now;

                    var newX = e.clientX - offsetX;
                    var newY = e.clientY - offsetY;
                    panel.style.left = newX + "px";
                    panel.style.top = newY + "px";
                }
            });

            document.addEventListener("mouseup", function () {
                dragging = false;
            });

            panel.addEventListener("touchstart", function (e) {
                const rect = panel.getBoundingClientRect();
                const isResizing = e.clientX > rect.right - 10 || e.clientY > rect.bottom - 10;
                if (isResizing || e.target.id === "script_toggleButton") return;
                dragging = true;
                let touch = e.touches[0];
                offsetX = touch.clientX - panel.offsetLeft;
                offsetY = touch.clientY - panel.offsetTop;
                e.preventDefault();
            });

            document.addEventListener("touchmove", function (e) {
                if (dragging) {
                    const now = Date.now();
                    if (now - dragStartTime < 16) return; // 限制每16毫秒更新一次
                    dragStartTime = now;

                    let touch = e.touches[0];
                    var newX = touch.clientX - offsetX;
                    var newY = touch.clientY - offsetY;
                    panel.style.left = newX + "px";
                    panel.style.top = newY + "px";
                }
            });

            document.addEventListener("touchend", function () {
                dragging = false;
            });

            document.body.appendChild(panel);

            // Toggle button functionality
            if (!localStorage.getItem("script_dpsPanel_isExpanded")) {
                localStorage.setItem("script_dpsPanel_isExpanded", true);
            }
            if (localStorage.getItem("script_dpsPanel_isExpanded") !== "true") {
                document.getElementById("script_panelContent").style.display = "none";
                document.getElementById("script_toggleButton").textContent = lang.toggleButtonShow;
            }

            document.getElementById("script_toggleButton").addEventListener("click", function () {
                let isExpanded = localStorage.getItem("script_dpsPanel_isExpanded") === "true";
                isExpanded = !isExpanded;
                localStorage.setItem("script_dpsPanel_isExpanded", isExpanded ? true : false);
                this.textContent = isExpanded ? lang.toggleButtonHide : lang.toggleButtonShow;
                const panelContent = document.getElementById("script_panelContent");
                if (isExpanded) {
                    panelContent.style.display = "block";
                    this.textContent = lang.toggleButtonHide;
                } else {
                    panelContent.style.display = "none";
                    this.textContent = lang.toggleButtonShow;
                }
            });

            // Create chart
            const ctx = document.getElementById("script_dpsChart").getContext("2d");
            chart = new Chart(ctx, {
                type: "bar",
                data: {
                    labels: [],
                    datasets: [
                        {
                            data: [],
                            backgroundColor: [
                                "rgba(255, 99, 132, 0.6)", // 浅粉色
                                "rgba(54, 162, 235, 0.6)", // 浅蓝色
                                "rgba(255, 206, 86, 0.6)", // 浅黄色
                                "rgba(75, 192, 192, 0.6)", // 浅绿色
                                "rgba(153, 102, 255, 0.6)", // 浅紫色
                                "rgba(255, 159, 64, 0.6)", // 浅橙色
                            ],
                            borderColor: [
                                "rgba(255, 99, 132, 1)", // 浅粉色边框
                                "rgba(54, 162, 235, 1)", // 浅蓝色边框
                                "rgba(255, 206, 86, 1)", // 浅黄色边框
                                "rgba(75, 192, 192, 1)", // 浅绿色边框
                                "rgba(153, 102, 255, 1)", // 浅紫色边框
                                "rgba(255, 159, 64, 1)", // 浅橙色边框
                            ],
                            borderWidth: 1,
                            barPercentage: 0.9,
                            categoryPercentage: 1.0,
                        },
                    ],
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    indexAxis: "y",
                    scales: {
                        x: {
                            beginAtZero: true,
                            grace: "20%",
                            display: false,
                            grid: {
                                display: false,
                            },
                        },
                        y: {
                            grid: {
                                display: false,
                            },
                            ticks: {
                                font: {
                                    size: 12, // 字体大小
                                    weight: "bold", // 加粗字体
                                },
                                color: "rgba(255, 255, 255, 0.7)", // 浅色字体（你可以根据背景调整颜色）
                            },
                        },
                    },
                    layout: {
                        padding: {
                            left: 0,
                            right: 0,
                            top: 0,
                            bottom: 0,
                        },
                    },
                    plugins: {
                        legend: {
                            display: false,
                        },
                        tooltip: {
                            enabled: false,
                        },
                        datalabels: {
                            anchor: "end",
                            align: "right",
                            color: function (context) {
                                const value = context.dataset.data[context.dataIndex];
                                return value > 0 ? "white" : "transparent";
                            },
                            font: {
                                weight: "bold",
                                size: 12,
                            },
                            formatter: function (value) {
                                return `${value.toLocaleString()}`;
                            },
                            clip: false,
                            display: true,
                        },
                    },
                },

                plugins: [ChartDataLabels],
            });
        } else if (document.getElementById("script_dpsChart_div")) {
            document.getElementById("script_dpsChart_div").style.height = `${chartHeight}px`;
        }
        return document.querySelector(".script_dps_panel");
    };

    const updateStatisticsPanel = () => {
        const totalTime = totalDuration + (endTime - startTime) / 1000;
        const dps = totalDamage.map((damage) => (totalTime ? Math.round(damage / totalTime) : 0));
        const totalTeamDamage = totalDamage.reduce((acc, damage) => acc + damage, 0);
        const totalTeamDPS = totalTime ? Math.round(totalTeamDamage / totalTime) : 0;

        // 人物头像下方显示数字
        const playersContainer = document.querySelector(".BattlePanel_combatUnitGrid__2hTAM");
        if (playersContainer) {
            players.forEach((player, index) => {
                const playerElement = playersContainer.children[index];
                if (playerElement) {
                    const statusElement = playerElement.querySelector(".CombatUnit_status__3bH7W");
                    if (statusElement) {
                        let dpsElement = statusElement.querySelector(".dps-info");
                        if (!dpsElement) {
                            dpsElement = document.createElement("div");
                            dpsElement.className = "dps-info";
                            statusElement.appendChild(dpsElement);
                        }
                        dpsElement.textContent = `DPS: ${dps[index].toLocaleString()} (${numberFormatter(totalDamage[index])})`;
                    }
                }
            });
        }

        // 显示图表
        if (settingsMap.showDamageGraph.isTrue && !dragging) {
            const panel = getStatisticsDom();
            chart.data.labels = players.map((player) => player?.name);
            chart.data.datasets[0].data = dps;
            chart.update();

            // Update text information
            const days = Math.floor(totalTime / (24 * 3600));
            const hours = Math.floor((totalTime % (24 * 3600)) / 3600);
            const minutes = Math.floor((totalTime % 3600) / 60);
            const seconds = Math.floor(totalTime % 60);
            const formattedTime = `${days}d ${hours}h ${minutes}m ${seconds}s`;

            const dpsText = document.getElementById("script_dpsText");
            const playerRows = players
                .map((player, index) => {
                    const dpsFormatted = dps[index].toLocaleString();
                    const totalDamageFormatted = totalDamage[index].toLocaleString();
                    const damagePercentage = totalTeamDamage ? ((totalDamage[index] / totalTeamDamage) * 100).toFixed(2) : 0;

                    // Get auraskill for the current player
                    let auraskill = "N/A";
                    let auraskillHrid = null;
                    if (player.combatAbilities && Array.isArray(player.combatAbilities)) {
                        const firstAbility = player.combatAbilities[0];
                        if (firstAbility && firstAbility.abilityHrid) {
                            auraskillHrid = firstAbility.abilityHrid;
                            auraskill = firstAbility.abilityHrid.split("/").pop().replace(/_/g, " ");
                            const validSkills = [
                                "revive",
                                "insanity",
                                "invincible",
                                "fierce aura",
                                "aqua aura",
                                "sylvan aura",
                                "flame aura",
                                "speed aura",
                                "critical aura",
                            ];
                            if (!validSkills.includes(auraskill)) {
                                auraskill = "N/A";
                            }
                        }
                    }

                    // Capitalize the first letter of each word in aura skill
                    auraskill = auraskill
                        .split(" ")
                        .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
                        .join(" ");

                    // Highlight the player with the highest DPS
                    const isHighestDPS = dps[index] === Math.max(...dps);
                    const dpsPrefix = isHighestDPS ? "🔥" : "";

                    return `
            <tr style="color: white;">
                <td style="font-weight: bold;">${dpsPrefix} ${player.name}</td>
                <td>${isZH ? (auraskillHrid ? ZHOthersDic[auraskillHrid] : "無") : auraskill}</td>
                <td>${dpsFormatted}</td>
                <td>${totalDamageFormatted}</td>
                <td>${damagePercentage}%</td>
            </tr>`;
                })
                .join("");

            dpsText.innerHTML = `
    <table style="width: 100%; border-collapse: collapse; font-size: smaller;">
        <thead>
            <tr style="text-align: left; color: white;">
                <th style="font-weight: bold;">${lang.players}</th>
                <th style="font-weight: bold;">${lang.aura}</th>
                <th style="font-weight: bold;">${lang.dpsTextDPS}</th>
                <th style="font-weight: bold;">${lang.dpsTextTotalDamage}</th>
                <th style="font-weight: bold;">${lang.damagePercentage}</th>
            </tr>
        </thead>
        <tbody>
            ${playerRows}
        </tbody>
        <tbody>
            <tr style="border-top: 2px solid white; font-weight: bold; text-align: left; color: white;">
                <td>${formattedTime}</td>
                <td></td>
                <td>${totalTeamDPS.toLocaleString()}</td>
                <td>${totalTeamDamage.toLocaleString()}</td>
                <td>100%</td>
            </tr>
        </tbody>
    </table>`;

            // Update hit chance table
            const hitChanceTable = document.getElementById("script_hitChanceTable");
            const hitChanceRows = players
                .map((player) => {
                    const playerName = player.name;
                    const playerHitChances = Object.entries(monsterCounts)
                        .map(([monsterName, count]) => {
                            const combatStyle = player.combatDetails.combatStats.combatStyleHrids[0].split("/").pop(); // Assuming only one combat style for simplicity
                            const evasionRating = monsterEvasion[monsterName][`${player.name}-${combatStyle}`];
                            const accuracy = player.combatDetails[`${combatStyle}AccuracyRating`];
                            const hitChance = calculateHitChance(accuracy, evasionRating);
                            return `<td style="color: white;">${hitChance.toFixed(0)}%</td>`;
                        })
                        .join("");
                    return `<tr><td style="color: white;">${playerName}</td>${playerHitChances}</tr>`;
                })
                .join("");

            hitChanceTable.innerHTML = `
    <table style="width: 100%; border-collapse: collapse; font-size: smaller;">
        <thead>
            <tr>
                <th style="font-size: smaller; white-space: normal; text-align: left; color: white;">${lang.hitChance}</th>
                ${Object.entries(monsterCounts)
                    .map(
                        ([monsterName, count]) =>
                            `<th style="font-size: smaller; white-space: normal; text-align: left; color: white;">${isZH ? ZHOthersDic[monsterHrids[monsterName]] : monsterName
                            } (${count})</th>`
                    )
                    .join("")}
            </tr>
        </thead>
        <tbody>
            ${hitChanceRows}
        </tbody>
    </table>`;
        }
    };

    /* 为 https://amvoidguy.github.io/MWICombatSimulatorTest/ 添加导入按钮 */
    // Parts of code regarding group export are by Ratatatata (https://greasyfork.org/en/scripts/507255).
    function addImportButtonForAmvoidguy() {
        const checkElem = () => {
            const selectedElement = document.querySelector(`button#buttonImportExport`);
            if (selectedElement) {
                clearInterval(timer);
                let button = document.createElement("button");
                selectedElement.parentNode.parentElement.parentElement.insertBefore(button, selectedElement.parentElement.parentElement.nextSibling);
                button.textContent = isZH
                    ? "單人/組隊導入(刷新遊戲網頁更新人物數據)"
                    : "Import solo/group (Refresh game page to update character set)";
                button.style.backgroundColor = SCRIPT_COLOR_MAIN;
                button.style.padding = "5px";
                button.onclick = function () {
                    console.log("Importer: Import button onclick");
                    const getPriceButton = document.querySelector(`button#buttonGetPrices`);
                    if (getPriceButton) {
                        console.log("Click getPriceButton");
                        getPriceButton.click();
                    }
                    importDataForAmvoidguy(button);
                    return false;
                };
            }
        };
        let timer = setInterval(checkElem, 200);
    }

    async function importDataForAmvoidguy(button) {
        const [exportObj, playerIDs, importedPlayerPositions, zone, difficultyTier, isZoneDungeon, isParty] = constructGroupExportObj();
        console.log(exportObj);
        console.log(playerIDs);

        document.querySelector(`a#group-combat-tab`).click();
        const importInputElem = document.querySelector(`input#inputSetGroupCombatAll`);
        importInputElem.value = JSON.stringify(exportObj);
        document.querySelector(`button#buttonImportSet`).click();

        document.querySelector(`a#player1-tab`).textContent = playerIDs[0];
        document.querySelector(`a#player2-tab`).textContent = playerIDs[1];
        document.querySelector(`a#player3-tab`).textContent = playerIDs[2];
        document.querySelector(`a#player4-tab`).textContent = playerIDs[3];
        document.querySelector(`a#player5-tab`).textContent = playerIDs[4];

        // Select zone or dungeon
        if (zone) {
            if (isZoneDungeon) {
                document.querySelector(`input#simDungeonToggle`).checked = true;
                document.querySelector(`input#simDungeonToggle`).dispatchEvent(new Event("change"));
                const selectDungeon = document.querySelector(`select#selectDungeon`);
                for (let i = 0; i < selectDungeon.options.length; i++) {
                    if (selectDungeon.options[i].value === zone) {
                        selectDungeon.options[i].selected = true;
                        break;
                    }
                }
            } else {
                document.querySelector(`input#simDungeonToggle`).checked = false;
                document.querySelector(`input#simDungeonToggle`).dispatchEvent(new Event("change"));
                const selectZone = document.querySelector(`select#selectZone`);
                for (let i = 0; i < selectZone.options.length; i++) {
                    if (selectZone.options[i].value === zone) {
                        selectZone.options[i].selected = true;
                        break;
                    }
                }
            }

            if (difficultyTier) {
                const selectDifficulty = document.querySelector(`select#selectDifficulty`);
                for (let i = 0; i < selectDifficulty.options.length; i++) {
                    if (Number(selectDifficulty.options[i].value) === difficultyTier) {
                        selectDifficulty.options[i].selected = true;
                        break;
                    }
                }
            }
        }

        // Select sim players
        for (let i = 0; i < 5; i++) {
            if (importedPlayerPositions[i]) {
                if (document.querySelector(`input#player${i + 1}.form-check-input.player-checkbox`)) {
                    document.querySelector(`input#player${i + 1}.form-check-input.player-checkbox`).checked = true;
                    document.querySelector(`input#player${i + 1}.form-check-input.player-checkbox`).dispatchEvent(new Event("change"));
                }
            } else {
                if (document.querySelector(`input#player${i + 1}.form-check-input.player-checkbox`)) {
                    document.querySelector(`input#player${i + 1}.form-check-input.player-checkbox`).checked = false;
                    document.querySelector(`input#player${i + 1}.form-check-input.player-checkbox`).dispatchEvent(new Event("change"));
                }
            }
        }

        // Input simulation time
        document.querySelector(`input#inputSimulationTime`).value = 24;

        button.textContent = isZH ? "已導入" : "Imported";
        if (!isParty) {
            setTimeout(() => {
                document.querySelector(`button#buttonStartSimulation`).click();
            }, 500);
        }
    }

    function constructGroupExportObj() {
        const characterObj = JSON.parse(GM_getValue("init_character_data", ""));
        const clientObj = JSON.parse(GM_getValue("init_client_data", ""));
        let battleObj = null;
        if (GM_getValue("new_battle", "")) {
            battleObj = JSON.parse(GM_getValue("new_battle", ""));
        }
        // console.log(battleObj);
        const storedProfileList = JSON.parse(GM_getValue("profile_export_list", "[]"));
        // console.log(storedProfileList);

        const BLANK_PLAYER_JSON = `{\"player\":{\"attackLevel\":1,\"magicLevel\":1,\"meleeLevel\":1,\"rangedLevel\":1,\"defenseLevel\":1,\"staminaLevel\":1,\"intelligenceLevel\":1,\"equipment\":[]},\"food\":{\"/action_types/combat\":[{\"itemHrid\":\"\"},{\"itemHrid\":\"\"},{\"itemHrid\":\"\"}]},\"drinks\":{\"/action_types/combat\":[{\"itemHrid\":\"\"},{\"itemHrid\":\"\"},{\"itemHrid\":\"\"}]},\"abilities\":[{\"abilityHrid\":\"\",\"level\":\"1\"},{\"abilityHrid\":\"\",\"level\":\"1\"},{\"abilityHrid\":\"\",\"level\":\"1\"},{\"abilityHrid\":\"\",\"level\":\"1\"},{\"abilityHrid\":\"\",\"level\":\"1\"}],\"triggerMap\":{},\"zone\":\"/actions/combat/fly\",\"simulationTime\":\"100\",\"houseRooms\":{\"/house_rooms/dairy_barn\":0,\"/house_rooms/garden\":0,\"/house_rooms/log_shed\":0,\"/house_rooms/forge\":0,\"/house_rooms/workshop\":0,\"/house_rooms/sewing_parlor\":0,\"/house_rooms/kitchen\":0,\"/house_rooms/brewery\":0,\"/house_rooms/laboratory\":0,\"/house_rooms/observatory\":0,\"/house_rooms/dining_room\":0,\"/house_rooms/library\":0,\"/house_rooms/dojo\":0,\"/house_rooms/gym\":0,\"/house_rooms/armory\":0,\"/house_rooms/archery_range\":0,\"/house_rooms/mystical_study\":0}}`;

        const exportObj = {};
        exportObj[1] = BLANK_PLAYER_JSON;
        exportObj[2] = BLANK_PLAYER_JSON;
        exportObj[3] = BLANK_PLAYER_JSON;
        exportObj[4] = BLANK_PLAYER_JSON;
        exportObj[5] = BLANK_PLAYER_JSON;

        let isParty = false;
        const playerIDs = ["Player 1", "Player 2", "Player 3", "Player 4", "Player 5"];
        const importedPlayerPositions = [false, false, false, false, false];
        let zone = "/actions/combat/fly";
        let isZoneDungeon = false;
        let difficultyTier = 0;

        if (!characterObj?.partyInfo?.partySlotMap) {
            exportObj[1] = JSON.stringify(constructSelfPlayerExportObjFromInitCharacterData(characterObj, clientObj));
            playerIDs[0] = characterObj.character.name;
            importedPlayerPositions[0] = true;
            // Zone
            for (const action of characterObj.characterActions) {
                if (action && action.actionHrid.includes("/actions/combat/")) {
                    zone = action.actionHrid;
                    difficultyTier = action.difficultyTier;
                    isZoneDungeon = clientObj.actionDetailMap[action.actionHrid]?.combatZoneInfo?.isDungeon;
                    break;
                }
            }
        } else {
            isParty = true;
            let i = 1;
            for (const member of Object.values(characterObj.partyInfo.partySlotMap)) {
                if (member.characterID) {
                    if (member.characterID === characterObj.character.id) {
                        exportObj[i] = JSON.stringify(constructSelfPlayerExportObjFromInitCharacterData(characterObj, clientObj));
                        playerIDs[i - 1] = characterObj.character.name;
                        importedPlayerPositions[i - 1] = true;
                    } else {
                        const profileList = storedProfileList.filter((item) => item.characterID === member.characterID);
                        if (profileList.length !== 1) {
                            console.log("Can not find stored profile for " + member.characterID);
                            playerIDs[i - 1] = isZH ? "需要點開資料" : "Open profile in game";
                            i++;
                            continue;
                        }
                        const profile = profileList[0];

                        const battlePlayerList = battleObj.players.filter((item) => item.character.id === member.characterID);
                        let battlePlayer = null;
                        if (battlePlayerList.length === 1) {
                            battlePlayer = battlePlayerList[0];
                        }

                        exportObj[i] = JSON.stringify(constructPlayerExportObjFromStoredProfile(profile, clientObj, battlePlayer));
                        playerIDs[i - 1] = profile.characterName;
                        importedPlayerPositions[i - 1] = true;
                    }
                }
                i++;
            }

            // Zone
            zone = characterObj.partyInfo?.party?.actionHrid;
            difficultyTier = characterObj.partyInfo?.party?.difficultyTier;
            isZoneDungeon = clientObj.actionDetailMap[zone]?.combatZoneInfo?.isDungeon;
        }

        return [exportObj, playerIDs, importedPlayerPositions, zone, difficultyTier, isZoneDungeon, isParty];
    }

    function constructSelfPlayerExportObjFromInitCharacterData(characterObj, clientObj) {
        const playerObj = {};
        playerObj.player = {};

        // Levels
        for (const skill of characterObj.characterSkills) {
            if (skill.skillHrid.includes("stamina")) {
                playerObj.player.staminaLevel = skill.level;
            } else if (skill.skillHrid.includes("intelligence")) {
                playerObj.player.intelligenceLevel = skill.level;
            } else if (skill.skillHrid.includes("attack")) {
                playerObj.player.attackLevel = skill.level;
            } else if (skill.skillHrid.includes("melee")) {
                playerObj.player.meleeLevel = skill.level;
            } else if (skill.skillHrid.includes("defense")) {
                playerObj.player.defenseLevel = skill.level;
            } else if (skill.skillHrid.includes("ranged")) {
                playerObj.player.rangedLevel = skill.level;
            } else if (skill.skillHrid.includes("magic")) {
                playerObj.player.magicLevel = skill.level;
            }
        }

        // Items
        playerObj.player.equipment = [];
        for (const item of characterObj.characterItems) {
            if (!item.itemLocationHrid.includes("/item_locations/inventory")) {
                playerObj.player.equipment.push({
                    itemLocationHrid: item.itemLocationHrid,
                    itemHrid: item.itemHrid,
                    enhancementLevel: item.enhancementLevel,
                });
            }
        }

        // Food
        playerObj.food = {};
        playerObj.food["/action_types/combat"] = [];
        for (const food of characterObj.actionTypeFoodSlotsMap["/action_types/combat"]) {
            if (food) {
                playerObj.food["/action_types/combat"].push({
                    itemHrid: food.itemHrid,
                });
            } else {
                playerObj.food["/action_types/combat"].push({
                    itemHrid: "",
                });
            }
        }

        // Drinks
        playerObj.drinks = {};
        playerObj.drinks["/action_types/combat"] = [];
        for (const drink of characterObj.actionTypeDrinkSlotsMap["/action_types/combat"]) {
            if (drink) {
                playerObj.drinks["/action_types/combat"].push({
                    itemHrid: drink.itemHrid,
                });
            } else {
                playerObj.drinks["/action_types/combat"].push({
                    itemHrid: "",
                });
            }
        }

        // Abilities
        playerObj.abilities = [
            {
                abilityHrid: "",
                level: "1",
            },
            {
                abilityHrid: "",
                level: "1",
            },
            {
                abilityHrid: "",
                level: "1",
            },
            {
                abilityHrid: "",
                level: "1",
            },
            {
                abilityHrid: "",
                level: "1",
            },
        ];
        let normalAbillityIndex = 1;
        for (const ability of characterObj.combatUnit.combatAbilities) {
            if (ability && clientObj.abilityDetailMap[ability.abilityHrid].isSpecialAbility) {
                playerObj.abilities[0] = {
                    abilityHrid: ability.abilityHrid,
                    level: ability.level,
                };
            } else if (ability) {
                playerObj.abilities[normalAbillityIndex++] = {
                    abilityHrid: ability.abilityHrid,
                    level: ability.level,
                };
            }
        }

        // TriggerMap
        playerObj.triggerMap = { ...characterObj.abilityCombatTriggersMap, ...characterObj.consumableCombatTriggersMap };

        // HouseRooms
        playerObj.houseRooms = {};
        for (const house of Object.values(characterObj.characterHouseRoomMap)) {
            playerObj.houseRooms[house.houseRoomHrid] = house.level;
        }

        // Achievements
        playerObj.achievements = {};
        for (const achievement of Object.values(characterObj.characterAchievements)) {
            playerObj.achievements[achievement.achievementHrid] = achievement.isCompleted;
        }

        return playerObj;
    }

    function constructPlayerExportObjFromStoredProfile(profile, clientObj, battlePlayer) {
        const playerObj = {};
        playerObj.player = {};

        // Levels
        for (const skill of profile.profile.characterSkills) {
            if (skill.skillHrid.includes("stamina")) {
                playerObj.player.staminaLevel = skill.level;
            } else if (skill.skillHrid.includes("intelligence")) {
                playerObj.player.intelligenceLevel = skill.level;
            } else if (skill.skillHrid.includes("attack")) {
                playerObj.player.attackLevel = skill.level;
            } else if (skill.skillHrid.includes("melee")) {
                playerObj.player.meleeLevel = skill.level;
            } else if (skill.skillHrid.includes("defense")) {
                playerObj.player.defenseLevel = skill.level;
            } else if (skill.skillHrid.includes("ranged")) {
                playerObj.player.rangedLevel = skill.level;
            } else if (skill.skillHrid.includes("magic")) {
                playerObj.player.magicLevel = skill.level;
            }
        }

        // Items
        playerObj.player.equipment = [];
        if (profile.profile.wearableItemMap) {
            for (const key in profile.profile.wearableItemMap) {
                const item = profile.profile.wearableItemMap[key];
                playerObj.player.equipment.push({
                    itemLocationHrid: item.itemLocationHrid,
                    itemHrid: item.itemHrid,
                    enhancementLevel: item.enhancementLevel,
                });
            }
        }

        // Food and drinks
        playerObj.food = {};
        playerObj.food["/action_types/combat"] = [];
        playerObj.drinks = {};
        playerObj.drinks["/action_types/combat"] = [];

        if (battlePlayer?.combatConsumables) {
            for (const foodOrDrink of battlePlayer.combatConsumables) {
                if (foodOrDrink.itemHrid.includes("coffee")) {
                    playerObj.drinks["/action_types/combat"].push({
                        itemHrid: foodOrDrink.itemHrid,
                    });
                } else {
                    playerObj.food["/action_types/combat"].push({
                        itemHrid: foodOrDrink.itemHrid,
                    });
                }
            }
        } else {
            // Assume food and drinks based on equipted weapon
            const weapon =
                profile.profile.wearableItemMap &&
                (profile.profile.wearableItemMap["/item_locations/main_hand"]?.itemHrid ||
                    profile.profile.wearableItemMap["/item_locations/two_hand"]?.itemHrid);
            if (weapon) {
                if (weapon.includes("shooter") || weapon.includes("bow")) {
                    // 远程
                    // xp,超远,暴击
                    playerObj.drinks["/action_types/combat"].push({
                        itemHrid: "/items/wisdom_coffee",
                    });
                    playerObj.drinks["/action_types/combat"].push({
                        itemHrid: "/items/super_ranged_coffee",
                    });
                    playerObj.drinks["/action_types/combat"].push({
                        itemHrid: "/items/critical_coffee",
                    });
                    // 2红1蓝
                    playerObj.food["/action_types/combat"].push({
                        itemHrid: "/items/spaceberry_donut",
                    });
                    playerObj.food["/action_types/combat"].push({
                        itemHrid: "/items/spaceberry_cake",
                    });
                    playerObj.food["/action_types/combat"].push({
                        itemHrid: "/items/star_fruit_yogurt",
                    });
                } else if (weapon.includes("boomstick") || weapon.includes("staff") || weapon.includes("trident")) {
                    // 法师
                    // xp,超魔,吟唱
                    playerObj.drinks["/action_types/combat"].push({
                        itemHrid: "/items/wisdom_coffee",
                    });
                    playerObj.drinks["/action_types/combat"].push({
                        itemHrid: "/items/super_magic_coffee",
                    });
                    playerObj.drinks["/action_types/combat"].push({
                        itemHrid: "/items/channeling_coffee",
                    });
                    // 1红2蓝
                    playerObj.food["/action_types/combat"].push({
                        itemHrid: "/items/spaceberry_cake",
                    });
                    playerObj.food["/action_types/combat"].push({
                        itemHrid: "/items/star_fruit_gummy",
                    });
                    playerObj.food["/action_types/combat"].push({
                        itemHrid: "/items/star_fruit_yogurt",
                    });
                } else if (weapon.includes("bulwark")) {
                    // 双手盾 精暮光
                    // xp,超防,超耐
                    playerObj.drinks["/action_types/combat"].push({
                        itemHrid: "/items/wisdom_coffee",
                    });
                    playerObj.drinks["/action_types/combat"].push({
                        itemHrid: "/items/super_defense_coffee",
                    });
                    playerObj.drinks["/action_types/combat"].push({
                        itemHrid: "/items/super_stamina_coffee",
                    });
                    // 2红1蓝
                    playerObj.food["/action_types/combat"].push({
                        itemHrid: "/items/spaceberry_donut",
                    });
                    playerObj.food["/action_types/combat"].push({
                        itemHrid: "/items/spaceberry_cake",
                    });
                    playerObj.food["/action_types/combat"].push({
                        itemHrid: "/items/star_fruit_yogurt",
                    });
                } else {
                    // 战士
                    // xp,超力,迅捷
                    playerObj.drinks["/action_types/combat"].push({
                        itemHrid: "/items/wisdom_coffee",
                    });
                    playerObj.drinks["/action_types/combat"].push({
                        itemHrid: "/items/super_melee_coffee",
                    });
                    playerObj.drinks["/action_types/combat"].push({
                        itemHrid: "/items/swiftness_coffee",
                    });
                    // 2红1蓝
                    playerObj.food["/action_types/combat"].push({
                        itemHrid: "/items/spaceberry_donut",
                    });
                    playerObj.food["/action_types/combat"].push({
                        itemHrid: "/items/spaceberry_cake",
                    });
                    playerObj.food["/action_types/combat"].push({
                        itemHrid: "/items/star_fruit_yogurt",
                    });
                }
            }
        }

        // Abilities
        playerObj.abilities = [
            {
                abilityHrid: "",
                level: "1",
            },
            {
                abilityHrid: "",
                level: "1",
            },
            {
                abilityHrid: "",
                level: "1",
            },
            {
                abilityHrid: "",
                level: "1",
            },
            {
                abilityHrid: "",
                level: "1",
            },
        ];
        if (profile.profile.equippedAbilities) {
            let normalAbillityIndex = 1;
            for (const ability of profile.profile.equippedAbilities) {
                if (ability && clientObj.abilityDetailMap[ability.abilityHrid].isSpecialAbility) {
                    playerObj.abilities[0] = {
                        abilityHrid: ability.abilityHrid,
                        level: ability.level,
                    };
                } else if (ability) {
                    playerObj.abilities[normalAbillityIndex++] = {
                        abilityHrid: ability.abilityHrid,
                        level: ability.level,
                    };
                }
            }
        }

        // TriggerMap
        if (profile.profile.abilityCombatTriggersMap && profile.profile.consumableCombatTriggersMap) {
            playerObj.triggerMap = {
                ...profile.profile.abilityCombatTriggersMap,
                ...profile.profile.consumableCombatTriggersMap,
            };
        }

        // HouseRooms
        playerObj.houseRooms = {};
        for (const house of Object.values(profile.profile.characterHouseRoomMap)) {
            playerObj.houseRooms[house.houseRoomHrid] = house.level;
        }

        // Achievements
        playerObj.achievements = {};
        for (const achievement of Object.values(profile.profile.characterAchievements)) {
            playerObj.achievements[achievement.achievementHrid] = achievement.isCompleted;
        }

        return playerObj;
    }

    async function observeResultsForAmvoidguy() {
        let resultDiv = document.querySelector(`div.row`)?.querySelectorAll(`div.col-md-5`)?.[2]?.querySelector(`div.row > div.col-md-5`);
        while (!resultDiv) {
            await new Promise((resolve) => setTimeout(resolve, 100));
            resultDiv = document.querySelector(`div.row`)?.querySelectorAll(`div.col-md-5`)?.[2]?.querySelector(`div.row > div.col-md-5`);
        }

        const deathDiv = document.querySelector(`div#simulationResultPlayerDeaths`);
        const expDiv = document.querySelector(`div#simulationResultExperienceGain`);
        const consumeDiv = document.querySelector(`div#simulationResultConsumablesUsed`);
        deathDiv.style.backgroundColor = "#FFEAE9";
        deathDiv.style.color = "black";
        expDiv.style.backgroundColor = "#CDFFDD";
        expDiv.style.color = "black";
        consumeDiv.style.backgroundColor = "#F0F8FF";
        consumeDiv.style.color = "black";

        let div = document.createElement("div");
        div.id = "tillLevel";
        div.style.backgroundColor = "#FFFFE0";
        div.style.color = "black";
        div.textContent = "";
        resultDiv.append(div);

        new MutationObserver((mutationsList) => {
            mutationsList.forEach((mutation) => {
                if (mutation.addedNodes.length >= 3) {
                    handleResultForAmvoidguy(mutation.addedNodes, div);
                }
            });
        }).observe(expDiv, { childList: true, subtree: true });
    }

    function handleResultForAmvoidguy(expNodes, parentDiv) {
        const isZHIn3rdPartyWebsites = localStorage.getItem("i18nextLng")?.toLowerCase()?.startsWith("zh");

        let perHourGainExp = {
            stamina: 0,
            intelligence: 0,
            attack: 0,
            melee: 0,
            defense: 0,
            ranged: 0,
            magic: 0,
        };

        expNodes.forEach((expNode) => {
            if (getOriTextFromElement(expNode.children[0]).includes("Stamina") || getOriTextFromElement(expNode.children[0]).includes("耐力")) {
                perHourGainExp.stamina = Number(expNode.children[1].textContent);
            } else if (
                getOriTextFromElement(expNode.children[0]).includes("Intelligence") ||
                getOriTextFromElement(expNode.children[0]).includes("智力")
            ) {
                perHourGainExp.intelligence = Number(expNode.children[1].textContent);
            } else if (getOriTextFromElement(expNode.children[0]).includes("Attack") || getOriTextFromElement(expNode.children[0]).includes("攻擊")) {
                perHourGainExp.attack = Number(expNode.children[1].textContent);
            } else if (getOriTextFromElement(expNode.children[0]).includes("Melee") || getOriTextFromElement(expNode.children[0]).includes("近戰")) {
                perHourGainExp.melee = Number(expNode.children[1].textContent);
            } else if (
                getOriTextFromElement(expNode.children[0]).includes("Defense") ||
                getOriTextFromElement(expNode.children[0]).includes("防禦")
            ) {
                perHourGainExp.defense = Number(expNode.children[1].textContent);
            } else if (getOriTextFromElement(expNode.children[0]).includes("Ranged") || getOriTextFromElement(expNode.children[0]).includes("遠程")) {
                perHourGainExp.ranged = Number(expNode.children[1].textContent);
            } else if (getOriTextFromElement(expNode.children[0]).includes("Magic") || getOriTextFromElement(expNode.children[0]).includes("魔法")) {
                perHourGainExp.magic = Number(expNode.children[1].textContent);
            }
        });

        let data = GM_getValue("init_character_data", null);
        let obj = JSON.parse(data);
        if (!obj || !obj.characterSkills || !obj.currentTimestamp) {
            console.error("handleResult no character localstorage");
            return;
        }

        let skillLevels = {};
        for (const skill of obj.characterSkills) {
            if (skill.skillHrid.includes("stamina")) {
                skillLevels.stamina = {};
                skillLevels.stamina.skillName = "Stamina";
                skillLevels.stamina.skillZhName = "耐力";
                skillLevels.stamina.currentLevel = skill.level;
                skillLevels.stamina.currentExp = skill.experience;
            } else if (skill.skillHrid.includes("intelligence")) {
                skillLevels.intelligence = {};
                skillLevels.intelligence.skillName = "Intelligence";
                skillLevels.intelligence.skillZhName = "智力";
                skillLevels.intelligence.currentLevel = skill.level;
                skillLevels.intelligence.currentExp = skill.experience;
            } else if (skill.skillHrid.includes("attack")) {
                skillLevels.attack = {};
                skillLevels.attack.skillName = "Attack";
                skillLevels.attack.skillZhName = "攻擊";
                skillLevels.attack.currentLevel = skill.level;
                skillLevels.attack.currentExp = skill.experience;
            } else if (skill.skillHrid.includes("melee")) {
                skillLevels.melee = {};
                skillLevels.melee.skillName = "Melee";
                skillLevels.melee.skillZhName = "近戰";
                skillLevels.melee.currentLevel = skill.level;
                skillLevels.melee.currentExp = skill.experience;
            } else if (skill.skillHrid.includes("defense")) {
                skillLevels.defense = {};
                skillLevels.defense.skillName = "Defense";
                skillLevels.defense.skillZhName = "防禦";
                skillLevels.defense.currentLevel = skill.level;
                skillLevels.defense.currentExp = skill.experience;
            } else if (skill.skillHrid.includes("ranged")) {
                skillLevels.ranged = {};
                skillLevels.ranged.skillName = "Ranged";
                skillLevels.ranged.skillZhName = "遠程";
                skillLevels.ranged.currentLevel = skill.level;
                skillLevels.ranged.currentExp = skill.experience;
            } else if (skill.skillHrid.includes("magic")) {
                skillLevels.magic = {};
                skillLevels.magic.skillName = "Magic";
                skillLevels.magic.skillZhName = "魔法";
                skillLevels.magic.currentLevel = skill.level;
                skillLevels.magic.currentExp = skill.experience;
            }
        }

        const skillNamesInOrder = ["stamina", "intelligence", "attack", "melee", "defense", "ranged", "magic"];
        let hTMLStr = "";
        for (const skill of skillNamesInOrder) {
            hTMLStr += `<div id="${"inputDiv_" + skill}" style="display: flex; justify-content: flex-end">${isZHIn3rdPartyWebsites ? skillLevels[skill].skillZhName : skillLevels[skill].skillName
                }${isZHIn3rdPartyWebsites ? "到" : " to level "}<input id="${"input_" + skill}" type="number" value="${skillLevels[skill].currentLevel + 1
                }" min="${skillLevels[skill].currentLevel + 1}" max="200">${isZHIn3rdPartyWebsites ? "級" : ""}</div>`;
        }

        hTMLStr += `<div id="script_afterDays" style="display: flex; justify-content: flex-end"><input id="script_afterDays_input" type="number" value="1" min="0" max="200">${isZHIn3rdPartyWebsites ? "天后" : "days after"
            }</div>`;

        hTMLStr += `<div id="needDiv"></div>`;
        hTMLStr += `<div id="needListDiv"></div>`;
        parentDiv.innerHTML = hTMLStr;

        for (const skill of skillNamesInOrder) {
            const skillDiv = parentDiv.querySelector(`div#${"inputDiv_" + skill}`);
            const skillInput = parentDiv.querySelector(`input#${"input_" + skill}`);
            skillInput.onchange = () => {
                calculateTill(skill, skillInput, skillLevels, parentDiv, perHourGainExp, isZHIn3rdPartyWebsites);
            };
            skillInput.addEventListener("keyup", function (evt) {
                calculateTill(skill, skillInput, skillLevels, parentDiv, perHourGainExp, isZHIn3rdPartyWebsites);
            });
            skillDiv.onclick = () => {
                calculateTill(skill, skillInput, skillLevels, parentDiv, perHourGainExp, isZHIn3rdPartyWebsites);
            };
        }

        const daysAfterDiv = parentDiv.querySelector(`div#script_afterDays`);
        const daysAfterInput = parentDiv.querySelector(`input#script_afterDays_input`);
        daysAfterInput.onchange = () => {
            calculateAfterDays(daysAfterInput, skillLevels, parentDiv, perHourGainExp, skillNamesInOrder, isZHIn3rdPartyWebsites);
        };
        daysAfterInput.addEventListener("keyup", function (evt) {
            calculateAfterDays(daysAfterInput, skillLevels, parentDiv, perHourGainExp, skillNamesInOrder, isZHIn3rdPartyWebsites);
        });
        daysAfterDiv.onclick = () => {
            calculateAfterDays(daysAfterInput, skillLevels, parentDiv, perHourGainExp, skillNamesInOrder, isZHIn3rdPartyWebsites);
        };

        // 提取成本和收益
        const expensesSpan = document.querySelector(`span#expensesSpan`);
        const revenueSpan = document.querySelector(`span#revenueSpan`);
        const profitSpan = document.querySelector(`span#profitPreview`);
        const expenseDiv = document.querySelector(`div#script_expense`);
        const revenueDiv = document.querySelector(`div#script_revenue`);
        if (expenseDiv && expenseDiv) {
            expenseDiv.textContent = expensesSpan.parentNode.textContent;
            revenueDiv.textContent = revenueSpan.parentNode.textContent;
        } else {
            profitSpan.parentNode.insertAdjacentHTML(
                "beforeend",
                `<div id="script_expense" style="background-color: #DCDCDC; color: black;">${expensesSpan.parentNode.textContent}</div><div id="script_revenue" style="background-color: #DCDCDC; color: black;">${revenueSpan.parentNode.textContent}</div>`
            );
        }
    }

    function calculateAfterDays(daysAfterInput, skillLevels, parentDiv, perHourGainExp, skillNamesInOrder, isZHIn3rdPartyWebsites) {
        const initData_levelExperienceTable = JSON.parse(GM_getValue("init_client_data", null)).levelExperienceTable;
        const days = Number(daysAfterInput.value);
        parentDiv.querySelector(`div#needDiv`).textContent = `${isZHIn3rdPartyWebsites ? "" : "After"} ${days} ${isZHIn3rdPartyWebsites ? "天后：" : "days: "
            }`;
        const listDiv = parentDiv.querySelector(`div#needListDiv`);

        let html = "";
        let resultLevels = {};
        for (const skillName of skillNamesInOrder) {
            for (const skill of Object.values(skillLevels)) {
                if (skill.skillName.toLowerCase() === skillName.toLowerCase()) {
                    const exp = skill.currentExp + perHourGainExp[skill.skillName.toLowerCase()] * days * 24;
                    let level = 1;
                    while (initData_levelExperienceTable[level] < exp) {
                        level++;
                    }
                    level--;
                    const minExpAtLevel = initData_levelExperienceTable[level];
                    const maxExpAtLevel = initData_levelExperienceTable[level + 1] - 1;
                    const expSpanInLevel = maxExpAtLevel - minExpAtLevel;
                    const levelPercentage = Number(((exp - minExpAtLevel) / expSpanInLevel) * 100).toFixed(1);
                    resultLevels[skillName.toLowerCase()] = level;
                    html += `<div>${isZHIn3rdPartyWebsites ? skill.skillZhName : skill.skillName} ${isZHIn3rdPartyWebsites ? "" : "level"} ${level} ${isZHIn3rdPartyWebsites ? "級" : ""
                        } ${levelPercentage}%</div>`;
                    break;
                }
            }
        }
        const combatLevel =
            0.1 * (resultLevels.stamina + resultLevels.intelligence + resultLevels.defense + resultLevels.attack + Math.max(resultLevels.melee, resultLevels.ranged, resultLevels.magic)) +
            0.5 * Math.max(resultLevels.attack, resultLevels.defense, resultLevels.melee, resultLevels.ranged, resultLevels.magic);
        html += `<div>${isZHIn3rdPartyWebsites ? "戰鬥等級：" : "Combat level: "} ${combatLevel.toFixed(1)}</div>`;
        listDiv.innerHTML = html;
    }

    function calculateTill(skillName, skillInputElem, skillLevels, parentDiv, perHourGainExp, isZHIn3rdPartyWebsites) {
        const initData_levelExperienceTable = JSON.parse(GM_getValue("init_client_data", null)).levelExperienceTable;
        const targetLevel = Number(skillInputElem.value);
        parentDiv.querySelector(`div#needDiv`).textContent = `${isZHIn3rdPartyWebsites ? skillLevels[skillName].skillZhName : skillLevels[skillName].skillName
            } ${isZHIn3rdPartyWebsites ? "到" : "to level"} ${targetLevel} ${isZHIn3rdPartyWebsites ? "級 還需：" : " takes: "}`;
        const listDiv = parentDiv.querySelector(`div#needListDiv`);

        const currentLevel = Number(skillLevels[skillName].currentLevel);
        const currentExp = Number(skillLevels[skillName].currentExp);
        if (targetLevel > currentLevel && targetLevel <= 200) {
            if (perHourGainExp[skillName] === 0) {
                listDiv.innerHTML = isZHIn3rdPartyWebsites ? "永遠" : "Forever";
            } else {
                let needExp = initData_levelExperienceTable[targetLevel] - currentExp;
                let needHours = needExp / perHourGainExp[skillName];
                let html = "";
                html += `<div>[${hoursToReadableString(needHours)}]</div>`;

                const consumeDivs = document.querySelectorAll(`div#simulationResultConsumablesUsed div.row`);
                for (const elem of consumeDivs) {
                    const conName = elem.children[0].textContent;
                    const conPerHour = Number(elem.children[1].textContent);
                    html += `<div>${conName} ${Number(conPerHour * needHours).toFixed(0)}</div>`;
                }

                listDiv.innerHTML = html;
            }
        } else {
            listDiv.innerHTML = isZHIn3rdPartyWebsites ? "輸入錯誤" : "Input error";
        }
    }

    function addImportButtonForMooneycalc() {
        const checkElem = () => {
            const selectedElement = document.querySelector(`div[role="tablist"]`);
            if (selectedElement) {
                clearInterval(timer);
                const button = document.createElement("button");
                selectedElement.parentNode.insertBefore(button, selectedElement.nextSibling);
                button.textContent = isZH
                    ? "導入人物數據 (刷新遊戲網頁更新人物數據)"
                    : "Import character settings (Refresh game page to update character settings)";
                button.style.backgroundColor = SCRIPT_COLOR_MAIN;
                button.style.color = "black";
                button.style.padding = "5px";
                button.onclick = function () {
                    console.log("Mooneycalc-Importer: Button onclick");
                    importDataForMooneycalc(button);
                    return false;
                };
            }
        };
        let timer = setInterval(checkElem, 200);
    }

    async function importDataForMooneycalc(button) {
        const characterData = JSON.parse(GM_getValue("init_character_data", ""));
        console.log(characterData);
        if (!characterData || !characterData.characterSkills || !characterData.currentTimestamp) {
            button.textContent = isZH ? "錯誤：沒有人物數據" : "Error: no character settings found";
            return;
        }

        const ls = constructMooneycalcLocalStorage(characterData);
        localStorage.setItem("settings", ls);

        button.textContent = isZH ? "已導入" : "Imported";
        await new Promise((r) => setTimeout(r, 500));
        location.reload();
    }

    function constructMooneycalcLocalStorage(characterData) {
        const ls = localStorage.getItem("settings");
        let lsObj = JSON.parse(ls);

        // 人物技能等级
        lsObj.state.settings.levels = {};
        for (const skill of characterData.characterSkills) {
            lsObj.state.settings.levels[skill.skillHrid] = skill.level;
        }

        // 社区全局buff
        lsObj.state.settings.communityBuffs = {};
        for (const buff of characterData.communityBuffs) {
            lsObj.state.settings.communityBuffs[buff.hrid] = buff.level;
        }

        // 装备 & 装备强化等级
        lsObj.state.settings.equipment = {};
        lsObj.state.settings.equipmentLevels = {};
        for (const item of characterData.characterItems) {
            if (item.itemLocationHrid !== "/item_locations/inventory") {
                lsObj.state.settings.equipment[item.itemLocationHrid.replace("item_locations", "equipment_types")] = item.itemHrid;
                lsObj.state.settings.equipmentLevels[item.itemLocationHrid.replace("item_locations", "equipment_types")] = item.enhancementLevel;
            }
        }

        // 房子
        lsObj.state.settings.houseRooms = {};
        for (const house of Object.values(characterData.characterHouseRoomMap)) {
            lsObj.state.settings.houseRooms[house.houseRoomHrid] = house.level;
        }

        return JSON.stringify(lsObj);
    }

    function hoursToReadableString(hours) {
        const sec = hours * 60 * 60;
        if (sec >= 86400) {
            return Number(sec / 86400).toFixed(1) + (isZH ? " 天" : " days");
        }
        const d = new Date(Math.round(sec * 1000));
        function pad(i) {
            return ("0" + i).slice(-2);
        }
        let str = d.getUTCHours() + "h " + pad(d.getUTCMinutes()) + "m " + pad(d.getUTCSeconds()) + "s";
        return str;
    }

    function addExportButton(obj) {
        const checkElem = () => {
            const selectedElement = document.querySelector(`div.SharableProfile_overviewTab__W4dCV`);
            if (selectedElement) {
                clearInterval(timer);

                const button = document.createElement("button");
                selectedElement.appendChild(button);
                button.textContent = isZH ? "導出人物到剪貼板" : "Export to clipboard";
                button.style.borderRadius = "5px";
                button.style.height = "30px";
                button.style.backgroundColor = SCRIPT_COLOR_MAIN;
                button.style.color = "black";
                button.style.boxShadow = "none";
                button.style.border = "0px";
                button.onclick = function () {
                    let exportString = "";
                    const playerID = obj.profile.characterSkills[0].characterID;
                    const clientObj = JSON.parse(GM_getValue("init_client_data", ""));
                    const characterObj = JSON.parse(GM_getValue("init_character_data", ""));

                    if (playerID === characterObj.character.id) {
                        exportString = JSON.stringify(constructSelfPlayerExportObjFromInitCharacterData(characterObj, clientObj));
                    } else {
                        const storedProfileList = JSON.parse(GM_getValue("profile_export_list", "[]"));
                        const profileList = storedProfileList.filter((item) => item.characterID === playerID);
                        let profile = null;
                        if (profileList.length !== 1) {
                            console.log("Can not find stored profile for " + playerID);
                            return;
                        }
                        profile = profileList[0];

                        let battlePlayer = null;
                        if (GM_getValue("new_battle", "")) {
                            const battleObj = JSON.parse(GM_getValue("new_battle", ""));
                            const battlePlayerList = battleObj.players.filter((item) => item.character.id === playerID);
                            if (battlePlayerList.length === 1) {
                                battlePlayer = battlePlayerList[0];
                            }
                        }

                        exportString = JSON.stringify(constructPlayerExportObjFromStoredProfile(profile, clientObj, battlePlayer));
                    }

                    console.log(exportString);
                    navigator.clipboard.writeText(exportString);
                    button.textContent = isZH ? "已複製" : "Copied";
                    return false;
                };
                return false;
            }
        };
        let timer = setInterval(checkElem, 200);
    }
    /* ── 本地移植功能（參考 MWITools 26.x 新功能的精簡移植）── */
    // 每個功能是一個只有靜態成員的 class，最後 localFeatureClasses.push(類別) 註冊，可實作：
    //   static setup()                腳本啟動時呼叫一次（只有遊戲網站會執行到這裡）
    //   static handleMessage(message) 每則遊戲 WebSocket 訊息（已 JSON.parse，在 mwiTools 自己處理完之後）
    //   static handleDomChange()      畫面有節點增減時呼叫（同一個畫格最多一次，要做得很輕）
    // 設定開關由各功能自己檢查 settingsMap.xxx.isTrue（設定改了要重新整理頁面才生效）

    function dispatchLatestMessageToLocalFeatures() {
        try {
            const message = latestParsedMessage;
            latestParsedMessage = null;
            if (message) {
                dispatchLocalFeatureMessage(message);
            }
        } catch (error) {
            console.error("MWITools local feature dispatch error:", error);
        }
    }

    function dispatchLocalFeatureMessage(message) {
        if (message.type === "init_client_data") {
            localFeatureClientDataCache = message;
        } else if (message.type === "init_character_data") {
            latestInitCharacterData = message;
        }
        for (const featureClass of localFeatureClasses) {
            if (typeof featureClass.handleMessage !== "function") {
                continue;
            }
            try {
                featureClass.handleMessage(message);
            } catch (error) {
                console.error(`MWITools ${featureClass.name}.handleMessage error:`, error);
            }
        }
    }

    // 遊戲靜態資料（init_client_data 全文）：第一次用到才解析，收到新的 init_client_data 時直接換成新的
    function getLocalFeatureClientData() {
        if (!localFeatureClientDataCache) {
            try {
                localFeatureClientDataCache = JSON.parse(GM_getValue("init_client_data", "") || "null");
            } catch (error) {
                console.error("MWITools getLocalFeatureClientData error:", error);
                localFeatureClientDataCache = null;
            }
        }
        return localFeatureClientDataCache;
    }

    // 最近一次的 init_character_data 原始內容（角色、任務、公會等），還沒登入時是 null
    function getLocalFeatureCharacterData() {
        return latestInitCharacterData;
    }

    // 物品 / 動作 / 怪物等 hrid 的顯示名稱：中文用繁體站實際顯示的名稱
    function getLocalFeatureDisplayName(hrid) {
        if (isZH) {
            const chineseName = ZH_TRADITIONAL_ALIAS_MAP[hrid] || ZHItemNames[hrid] || ZHActionNames[hrid];
            if (chineseName) {
                return chineseName;
            }
        }
        const clientData = getLocalFeatureClientData();
        const englishName =
            initData_itemDetailMap?.[hrid]?.name ||
            initData_actionDetailMap?.[hrid]?.name ||
            clientData?.combatMonsterDetailMap?.[hrid]?.name ||
            clientData?.houseRoomDetailMap?.[hrid]?.name;
        return englishName || String(hrid ?? "").split("/").pop().replaceAll("_", " ");
    }

    // 組 HTML 時，遊戲資料或玩家名稱一律先跳脫
    function escapeLocalFeatureHtml(text) {
        return String(text ?? "")
            .replaceAll("&", "&amp;")
            .replaceAll("<", "&lt;")
            .replaceAll(">", "&gt;")
            .replaceAll('"', "&quot;")
            .replaceAll("'", "&#39;");
    }

    // 取 DOM 元素上的 React fiber（遊戲用 React，元件資料在 fiber 的 memoizedProps / stateNode）
    function getLocalFeatureReactFiber(element) {
        if (!element) {
            return null;
        }
        const fiberKey = Reflect.ownKeys(element).find((key) => typeof key === "string" && /^__react(Fiber|InternalInstance)\$/.test(key));
        return fiberKey ? element[fiberKey] : null;
    }

    function runLocalFeatureDomChange() {
        isLocalFeatureDomChangeScheduled = false;
        for (const featureClass of localFeatureClasses) {
            if (typeof featureClass.handleDomChange !== "function") {
                continue;
            }
            try {
                featureClass.handleDomChange();
            } catch (error) {
                console.error(`MWITools ${featureClass.name}.handleDomChange error:`, error);
            }
        }
    }

    function scheduleLocalFeatureDomChange() {
        if (isLocalFeatureDomChangeScheduled) {
            return;
        }
        isLocalFeatureDomChangeScheduled = true;
        requestAnimationFrame(runLocalFeatureDomChange);
    }

    function setupLocalFeatures() {
        for (const featureClass of localFeatureClasses) {
            if (typeof featureClass.setup !== "function") {
                continue;
            }
            try {
                featureClass.setup();
            } catch (error) {
                console.error(`MWITools ${featureClass.name}.setup error:`, error);
            }
        }
        if (localFeatureClasses.some((featureClass) => typeof featureClass.handleDomChange === "function")) {
            new MutationObserver(scheduleLocalFeatureDomChange).observe(document.body, { childList: true, subtree: true });
            scheduleLocalFeatureDomChange();
        }
    }

    // @@LOCAL_FEATURE_BLOCKS@@

    setupLocalFeatures();
})();
