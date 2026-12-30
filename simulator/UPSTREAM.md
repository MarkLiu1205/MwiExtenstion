# 上游來源

本資料夾內容複製自 [azhu949/MWICombatSimulator](https://github.com/azhu949/MWICombatSimulator)（其上游為 AmVoidGuy/MWICombatSimulator，MIT 授權）。

- 複製時的上游 commit：`12f1c72251e67a03e39d7fd5a201c7acc1700d64`（main，v3.2.2 之後，2026-11-20 取得）
- 前一次同步：`f52670eedcc8194a67386146e7d728d38175cdae`（v1.0.28，2026-07-20）
- 排除項目：`.git/`、`node_modules/`、`dist/`、`.github/`（部署 workflow 改放在本 repo 根目錄）
- 上游 `.gitignore` 會忽略 `.prettierrc`，但上游 repo 有強制提交；同步後要 `git add -f simulator/.prettierrc`

## 本地補丁清單（同步上游後需重新套用）

1. **繁體中文化**：`scripts/vite-plugin-zh-traditional.mjs`（本地新增）＋ `opencc-js` devDependency，
   在建置時把 `locales/zh/*` 與 `patchNote.json` 轉成繁體。repo 內的 `locales/zh/*` 保持簡體原文，不要手動轉。
2. **鎖定中文**：`src/ui/i18n/i18n.js` 的 `resolveInitialLanguage` 不讀 localStorage 語言偏好；
   `src/ui/App.vue` 拿掉語言切換按鈕；`src/stores/simulatorStore.js` 的 `ui.language` 固定 `'zh'`；
   `index.html` 的 `lang="zh-Hant"`。
3. **本 repo 的網址與入口**：`src/ui/components/AppSidebar.vue` 的 GitHub 連結改指本 repo、拿掉原作者反饋按鈕；
   `src/ui/config/externalLinks.js` 與 `src/ui/components/home/HomeImportExportModal.vue` 不提供
   GreasyFork 腳本管道（那是上游原版，沒有本站 @match）。
4. **主站匯入腳本**：`scripts/mwi-main-site-import.user.js` 加上本站 `@match`、
   `SIMULATOR_SELF_HOSTED_URL`（預設開啟）、來源白名單與鏡像選單的「自架」選項；中文介面字典與完成訊息轉繁體
   （比對遊戲畫面的選擇器不要轉）。「模擬器」捷徑找不到「新聞」選單項時最多每秒掃描一次，並改用 XPath 找
   （`collectNewsLabelElements`、`mountShortcutWithCooldown`），避免窄視窗一直卡頓。
   改完後執行 `node scripts/sync-userscript-to-public.mjs`，並複製一份到 repo 根目錄的 `mwiCombat.js`。
5. **部署後舊分頁自動重新整理**：`src/ui/main.js` 的 `vite:preloadError` / `router.onError` 處理。
6. **刷圖推薦**：
   - `src/services/advisorDomain.js`：`selectedDifficultyTiers`／`selectedZoneHrids` 篩選（預設全選，全取消＝無目標）
   - `src/services/advisorRunExecution.js`、`src/ui/advisorRuntimePresentation.js`：進度顯示目標數與「輪」單位
   - `src/ui/pages/AdvisorPage.vue`：難度逐級勾選、區域過濾面板（改了立即提交 store 並存檔）、配裝切換
     （`HomeLoadoutSelect`）
   - `locales/*/common.json` 的 `advisor.tierFilterLabel`、`phaseQuickDetail`、`phaseRefineDetail`、`roundsUnit`、
     `zoneFilter*`
7. **2026/12/24 改版**：見下方〈2026/12/24 改版〉。上游若已支援同一版，優先採用上游並丟掉本項。
8. **天價賣單過濾**：`src/shared/implausibleMarketPrice.js`。有人把便宜物品掛天價（例如藍莓蛋糕 900B）時，抓市價（`fetchMarketPriceTable`）與匯入估值
   （`normalizeMarketItemValues`）都會忽略那個價格。門檻與根目錄的 `mwiTools.js`、`profit.js` 相同，要改就一起改。
9. **測試**：配合上述補丁調整的斷言（App 側欄、i18n 繁體字面值等）與刷圖推薦篩選的新增測試。

## 同步上游新版

```sh
git clone --depth 1 https://github.com/azhu949/MWICombatSimulator.git /tmp/mwi-sim-upstream
# 用上游覆蓋 simulator/（保留本檔），再依上面清單重新套用本地補丁
npm ci
# Node 測試會從 engine/pkg 載入 WASM 引擎（git 忽略、需 wasm-pack 編譯）；
# 沒有 Rust 工具鏈時，可先複製部署用的預編譯版：cp public/engine/pkg/* engine/pkg/
npm test && npm run build && npm run verify-pages-build
```

## 2026/12/24 改版

官方資料取自改版後的 `initClientData`。沒有官方原始碼，下列「推定」項目來自公告、說明文字與測試服數值，不保證與伺服器完全一致。

**已支援**

- 遊戲資料：巨龍星球 4 張圖、星座神殿、腰帶、符石、新裝備與技能；5 個地下城 × 3 個難度。
- 符石：`src/shared/talismans.js`（資料與加總）、`src/ui/components/home/HomeTalismanPanel.vue`（編輯）、匯入匯出、
  佇列比較與存檔。基準腰帶尚未開啟的槽位，佇列比較時會與腰帶合成同一個變體。
- 難度公式、怪物開場冷卻、整體抗性、格擋回血、荊棘／反傷可暴擊、地下城 +20% 經驗移除、純淨符文收益。
- 戰鬥規則測試：`engine/src/simulator/combat_rule_tests.rs` 與 `engine/src/combat_utilities.rs`。
  改動 Rust 後要重建 WASM 並更新 `public/engine/pkg`（CI 沒有 Rust）。
- 物品與動作圖示：`src/services/itemIconSprite.js` 先用遊戲目前的 sprite 檔名（官方 `asset-manifest.json` 沒有更新）。
  遊戲再換圖時要更新檔名。

**推定，之後若能對照實測請優先驗證**

- 龍息的命中與傷害算法、固定 400 抗性的套用方式、不觸發荊棘。
- 蓄力被打斷時不消耗法力與冷卻；施法速度會縮短蓄力。
- 破綻與堅守在出手時就套用，不要求命中。
- 荊棘與反傷使用反傷者自己的暴擊與增幅。
- 終結、制裁、穩定、迴響、過量傷害、破甲、堅守的適用範圍；迴響只重複主技能的傷害與治療，不含增益與控制。
- 純淨符文的掉落與寶箱一樣，受隊伍人數與社群增益影響。

**未支援**

- 生活技能的符石詞條（不影響戰鬥）。
