# 📌 TODO 7：協調器 (`core/orchestrator`) 與共用層 (`core/constants`, `core/types`, `core/plugins`) 逐步檢視與重構追蹤清單
*(Orchestrator & Shared Layer Step-by-Step Audit & Refactoring Master Checklist)*

> **文件狀態**：全六階段皆已完成（2026-12-10 收官）  
> **建立日期**：2026-11-26  
> **關聯核心**：`core/constants.ts`、`core/types.ts`、`core/index.ts`、`core/plugins/emotion-tools.ts`、`core/orchestrator/*`  
> **關聯規格書**：[`API_NAMING_CONVENTIONS`](./API_NAMING_CONVENTIONS.md)、[`TODO-1`](./TODO-1-DOMAIN-NEUTRAL-BRAIN-DECOUPLING.md)、[`TODO-4`](./TODO-4-SPEECH-ENGINE-CLEAN-DECOUPLING.md)、[`TODO-5`](./TODO-5-UI-ENGINE-REACTIVE-STORE-DECOUPLING.md)、[`TODO-6`](./TODO-6-I18N-DICTIONARY-SSOT-AND-LOCALE-SYNC.md)、[`TODO-8`](./TODO-8-CUSTOM-ENGINES-CONTEXT-INJECTION.md)

---

## ⚡ 跨 Session 快速索引與讀取指南 (Cross-Session AI Reading Guide)

> **🤖 AI 跨 Session 接手守則（必讀）**：
> 1. **分段精準讀取**：新 Session 接手時，請先用 `read_file` 讀取本文件 **第 1 ～ 32 行** 掌握各階段進度與設計原則，再依下表「章節行號區間」僅讀取當前要討論或處理的階段。
> 2. **標準推進流程（先討論 ➔ 建獨立計畫 ➔ 後實作）**：
>    - 每次僅聚焦一個階段與開發者討論確認（不擅自跳階段或一次全改）。
>    - 該階段討論拍板後，**必須另行建立獨立的單一階段實作計畫（Artifact Plan）**（切勿將冗長程式碼 Diff 塞入本追蹤文件），且計畫最後一步**必須包含同步更新 `package/typescript/README.md`、`package/typescript/README_ZH.md`（並檢查外層 `package/README*.md` 是否受影響）以及回寫本文件進度**。
> 3. **已確立之跨階段命名與設計原則**：
>    - **跨領域開發者視角 (Domain DX)**：兼顧「AI / LLM」、「2D / 3D 虛擬人像」、「TTS / STT 語音」與「全端多領域整合」開發者直覺；具有跨領域對稱或業界標準價值的靜態常數別名予以保留並於 `README` 與 JSDoc 明確標註對照表，非業界慣例的隨手縮寫則果斷移除。
>    - **近代套件實例純淨原則**：靜態常數匯出層（`@ai-avatar-bot/sdk/constants`）可保留領域友善別名，但執行期控制器實例（`AiAvatarWidget`、`BrainEngine`）上僅保留唯一主名稱，不重複掛載別名 Getter。
>    - **引擎邊界約束**：各子引擎本體先前已整理完畢，本次邊界為「各子引擎以外的共用層與協調器」；若發現需進子引擎大改的項目，先與開發者討論或歸入 `TODO-1` / `TODO-4` / `TODO-5` / `TODO-6` 最終收網。

| 階段 | 主題範圍 | 核心目標檔案 | 決策狀態 | 實作狀態 | 章節行號區間 |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **階段一** | **共用常數與型別層** | `core/types.ts`、`core/constants.ts`、`core/index.ts`（含 `enableSkinModeToggle` 連動） | ✅ 已拍板 | ✅ 已完成 | L34 – L55 |
| **階段二** | **頂層初始化參數 `AvatarBotOptions`** | `core/orchestrator/types.ts`、`options.ts`、`index.ts`、`widget.ts`、`subscribers.ts`、`interaction.ts`、`engine-factory.ts`、`core/brain/*` | ✅ 已拍板 | ✅ 已完成 | L58 – L77 |
| **階段三** | **控制器實例 `AiAvatarWidget` 與 `rootStore`** | `core/orchestrator/widget.ts`、`subscribers.ts`、`index.ts`、`options.ts`、`types.ts`、`core/brain/*` | ✅ 已拍板 | ✅ 已完成 | L80 – L100 |
| **階段四** | **協調器內部管線、工廠、內建插件與語音性別同步** | `engine-factory.ts`、`pipeline-*.ts`、`options.ts`、`index.ts`、`subscribers.ts`、`interaction.ts`、`widget.ts`、`core/plugins/*`、`core/speech/*` | ✅ 已拍板 | ✅ 已完成 | L103 – L132 |
| **階段五** | **跨引擎規格書總對帳、無障礙鍵／ID 正名與全專案 UI 狀態屬性／CSS 保底收斂** | `docs/TODO-1/4/5/6.md`、`core/ui/*`、`core/i18n/locales/*`、`core/orchestrator/widget.ts`、`engine-factory.ts`、`style/style.scss` | ✅ 已拍板 | ✅ 已完成 | L136 – L154 |
| **階段六** | **全套件跨引擎參數與狀態屬性命名一致性總體檢** | `core/**` 全引擎與協調器公開介面、Options、Store 狀態、`docs/API_NAMING_CONVENTIONS.md` | ✅ 已拍板 | ✅ 已完成 | L157 – L192 |

---

## 🔍 階段一：共用常數與型別層（✅ 已完成）

- [x] **1.1 同名型別單一來源收斂與 `@ai-avatar-bot/sdk/types` 補齊**
  - **位置**：[core/types.ts#L82-L155](file:///Users/parkerchen/Desktop/code/ai-avatar-bot/package/typescript/core/types.ts#L82-L155)、[core/constants.ts#L35-L58](file:///Users/parkerchen/Desktop/code/ai-avatar-bot/package/typescript/core/constants.ts#L35-L58)、[core/index.ts#L4-L7](file:///Users/parkerchen/Desktop/code/ai-avatar-bot/package/typescript/core/index.ts#L4-L7)
  - **已拍板決策**：全專案 231 個導出型別中唯一重名的 `EngineMode`、`FitMode`、`AutoContinueMode`、`ChatRole` 語意完全相同無需拆分；連同 `constants.ts` 內 15 個衍生型別（`AvatarState`、`CompressionStrategy`、`AiProviderStatus`、`ToolRoutingMode` 等）統一由 `core/types.ts` 定義、`core/constants.ts` 於檔案頂部自 `./types` 集中二次導出並附上架構註解；修正 `MemoryClearTarget` 為 `| (string & {})` 保留自動完成；移除 `core/index.ts` 手寫壓制衝突的重複 `export type`。
- [x] **1.2 模型預設路徑常數與頂層參數（`live2dUrl` / `vrmUrl`）對齊**
  - **位置**：[core/constants.ts#L737-L789](file:///Users/parkerchen/Desktop/code/ai-avatar-bot/package/typescript/core/constants.ts#L737-L789)
  - **已拍板決策**：移除跨領域易與 LLM Model 混淆的 `DEFAULT_MODEL_URL`；保留 `DEFAULT_VRM_URL`（對齊 `vrmUrl`）並新增對稱的 `DEFAULT_LIVE2D_URL = DEFAULT_2D_MODEL_URL`（對齊 `live2dUrl`），同時保留 `DEFAULT_2D_MODEL_URL` / `DEFAULT_3D_MODEL_URL` 家族。
- [x] **1.3 常數別名與執行期實例重複 Getter 清理（「靜態領域別名保留 vs 執行期實例單一純淨」規範）**
  - **位置**：[core/constants.ts#L358-L1068](file:///Users/parkerchen/Desktop/code/ai-avatar-bot/package/typescript/core/constants.ts#L358-L1068)、[orchestrator/types.ts](file:///Users/parkerchen/Desktop/code/ai-avatar-bot/package/typescript/core/orchestrator/types.ts)、[orchestrator/widget.ts](file:///Users/parkerchen/Desktop/code/ai-avatar-bot/package/typescript/core/orchestrator/widget.ts)、[brain/types.ts](file:///Users/parkerchen/Desktop/code/ai-avatar-bot/package/typescript/core/brain/types.ts)、[brain/index.ts](file:///Users/parkerchen/Desktop/code/ai-avatar-bot/package/typescript/core/brain/index.ts)
  - **已拍板決策**：
    1. `constants.ts` 移除 `DEFAULT_REASONING_CONFIG`（全套件統一用 `*Options`）與 `EMO_TARGET_MAP`（統一用 `EMOTION_TARGET_MAP`）。
    2. `constants.ts` 靜態匯出層**刻意保留 4 組跨領域直覺對稱別名**，並於 `constants.ts` JSDoc 及 `README.md` / `README_ZH.md` 明確標註對照表與設計脈絡：
       - `DEFAULT_LIVE2D_URL` ⇄ `DEFAULT_2D_MODEL_URL`（對齊 `live2dUrl` 參數與 Live2D 領域直覺）
       - `DEFAULT_VRM_URL` ⇄ `DEFAULT_3D_MODEL_URL`（對齊 `vrmUrl` 參數與 3D VRM 領域直覺）
       - `FINISH_REASON_MAP` ⇄ `LLM_FINISH_REASON_MAP`（對齊 OpenAI/LLM 標準 `finish_reason` / `result.finishReason`）
       - `BRAIN_FALLBACK_TYPE_MAP` ⇄ `BRAIN_ENGINE_TYPE_MAP`（對齊 `onBrainFallback` 回呼攔截情境）
    3. 執行期實例（`AiAvatarWidget` 與 `BrainEngine`）移除重複掛載的別名 Getter（`BRAIN_FALLBACK_TYPE_MAP`、`FINISH_REASON_MAP`），實例層僅留唯一主名稱。
- [x] **1.4 2D/3D 外觀模式切換開關正名與單一名稱收斂（方案 B + 徹底統一為 `enableSkinModeToggle`）**
  - **位置**：[core/constants.ts#L789](file:///Users/parkerchen/Desktop/code/ai-avatar-bot/package/typescript/core/constants.ts#L789)、[orchestrator/types.ts#L301](file:///Users/parkerchen/Desktop/code/ai-avatar-bot/package/typescript/core/orchestrator/types.ts#L301)（及 L642, L739）、[orchestrator/options.ts#L63](file:///Users/parkerchen/Desktop/code/ai-avatar-bot/package/typescript/core/orchestrator/options.ts#L63)（及 L92, L194, L275, L315）、[orchestrator/index.ts#L60](file:///Users/parkerchen/Desktop/code/ai-avatar-bot/package/typescript/core/orchestrator/index.ts#L60)（及 L225）、[orchestrator/widget.ts#L557-L566](file:///Users/parkerchen/Desktop/code/ai-avatar-bot/package/typescript/core/orchestrator/widget.ts#L557-L566)、[orchestrator/engine-factory.ts#L1507-L1515](file:///Users/parkerchen/Desktop/code/ai-avatar-bot/package/typescript/core/orchestrator/engine-factory.ts#L1507-L1515)、[core/ui/types.ts#L109](file:///Users/parkerchen/Desktop/code/ai-avatar-bot/package/typescript/core/ui/types.ts#L109)、[core/ui/utils.ts#L372](file:///Users/parkerchen/Desktop/code/ai-avatar-bot/package/typescript/core/ui/utils.ts#L372)
  - **已拍板決策**：採用方案 B 並徹底收斂為單一名稱 `DEFAULT_ENABLE_SKIN_MODE_TOGGLE` 與 `enableSkinModeToggle`（連同 `NormalizedOptionsResult` 與 `SkinModeToggleOptions` 的 `isSkinModeToggleEnabled` 一併統一為 `enableSkinModeToggle`，消除同一布林開關出現兩種命名格式的混亂）。

---

## 🛠️ 階段二：頂層初始化參數 `AvatarBotOptions`（✅ 已完成）

- [x] **2.1 WebLLM 模型參數 `@deprecated` 舊別名清理（`llmModel` / `llmFallbackModel`）**
  - **位置**：[orchestrator/types.ts#L251-L253](file:///Users/parkerchen/Desktop/code/ai-avatar-bot/package/typescript/core/orchestrator/types.ts#L251-L253)、[orchestrator/widget.ts](file:///Users/parkerchen/Desktop/code/ai-avatar-bot/package/typescript/core/orchestrator/widget.ts)、[orchestrator/engine-factory.ts#L180-L181](file:///Users/parkerchen/Desktop/code/ai-avatar-bot/package/typescript/core/orchestrator/engine-factory.ts#L180-L181)（及 L220–L236）、[brain/types.ts#L324-L328](file:///Users/parkerchen/Desktop/code/ai-avatar-bot/package/typescript/core/brain/types.ts#L324-L328)（及 L707–L709, L930）、[brain/index.ts#L486](file:///Users/parkerchen/Desktop/code/ai-avatar-bot/package/typescript/core/brain/index.ts#L486)（及 L746–L747）
  - **已拍板決策**：`v1.0.0` 正式版前徹底移除 `AvatarBotOptions`、`AiAvatarWidget`、`setupBrainEngine` 與 `BrainEngine` 實例上的 `llmModel` 與 `llmFallbackModel`，全套件統一使用 `webLlmModel` 與 `webLlmFallbackModel`。
- [x] **2.2 VRM 拖放開關重複別名清理（`allowModelDrop` vs `enableModelDrop`）**
  - **位置**：[orchestrator/types.ts#L299](file:///Users/parkerchen/Desktop/code/ai-avatar-bot/package/typescript/core/orchestrator/types.ts#L299)（及 L641, L738）、[orchestrator/options.ts#L62](file:///Users/parkerchen/Desktop/code/ai-avatar-bot/package/typescript/core/orchestrator/options.ts#L62)（及 L91, L189, L274, L314）、[orchestrator/index.ts#L59](file:///Users/parkerchen/Desktop/code/ai-avatar-bot/package/typescript/core/orchestrator/index.ts#L59)（及 L251）
  - **已拍板決策**：考量 3D/WebGL 生態系（Three.js 等）開關亦以 `enable*` 為標準慣例，且 `ModelDrop` 兼顧跨領域無歧義與未來格式擴充性，移除冗餘別名 `allowModelDrop`，並將 `NormalizedOptionsResult.isModelDropEnabled` 一併正名為 `enableModelDrop`（全程維持單一名稱）。
- [x] **2.3 頂層漏接參數與強型別修補（`isolateModeHistory`、`localeLabels`、`onTapAvatar`、`emotionToolsOptions`）**
  - **已拍板決策**：
    1. `isolateModeHistory`：補齊完整響應式鏈路（`AvatarBotStoreState`、`AiAvatarWidget`、`normalizeOptions` 以 `DEFAULT_ISOLATE_MODE_HISTORY` 初始化、`setupBrainEngine` 透傳至 `brainOptions`、`widget.ts` Getter/Setter 搭配 `subscribers.ts` 單向寫入 `brainEngine.isolateModeHistory`）。
    2. `localeLabels`：於 `AvatarBotOptions` 補上 `localeLabels?: Record<string, Partial<LocaleLabelInfo>>`，並於 `normalizeOptions` 轉發至 `initI18nEngine` 與自訂 `customEngines.i18n` 工廠。
    3. `onTapAvatar`：於 `AvatarBotOptions` 補宣告 `onTapAvatar?: (widget: AiAvatarWidget, ...args: unknown[]) => void`，並於 [orchestrator/interaction.ts#L40-L42](file:///Users/parkerchen/Desktop/code/ai-avatar-bot/package/typescript/core/orchestrator/interaction.ts#L40-L42) 觸發時傳入 `widget` 作為第一參數。
    4. `emotionToolsOptions`：於 `core/orchestrator/types.ts` 匯入並二次導出 `EmotionToolsPluginOptions`，將 `AvatarBotOptions.emotionToolsOptions` 強型別化。
- [x] **2.4 頂層事件回呼名稱與簽名對齊**
  - **已拍板決策**：
    1. 語音與語系回呼：頂層 `AvatarBotOptions`、`core/speech` 與 `setupSpeechEngine` / `setupI18nSubscribers` 確立模式 A 三段式語音生命週期 **`onSpeakStart`**（初次開口 1 次）➔ **`onSpeaking`**（逐句連續播報，正式自 `@deprecated` 轉正）➔ **`onSpeakEnd`**（全部結束 1 次），並正名為 `onMicStateChange`（補齊第二參數 `continuousMode`）、`onVoiceStatusChange`（參數正名 `continuousMode`）與 **`onLocaleChange`**（對齊頂層 `locale` / `localeLabels` 與 `I18nEngine.onLocaleChange`；`SpeechEngine` 移除 `onLanguageChange` 消除三重觸發仍依 `TODO-6` 收網）。
    2. 對話歷史回呼：`AvatarBotOptions` 與 `BrainEngineOptions` / `BrainEngine` 100% 同步收斂為單一 `(item: ChatLogItem, ...args: unknown[]) => void` 簽名，徹底移除 `engine-factory.ts` 與 `core/brain/index.ts` 中的 `fn.length > 1` 參數個數嗅探（含 `setupToolsEngine` 無 `brainEngine` fallback 分支亦組裝 `ChatLogItem` 物件傳遞）。
    3. 0 引用舊型別別名：已移除 `SpeechEngineOptions as SpeechEngineSetting`。

---

## 🎛️ 階段三：控制器實例 `AiAvatarWidget` 與 `rootStore`（✅ 已完成）

- [x] **3.1 `AiAvatarWidget`（與 `BrainEngine`）實例上的唯讀 `on*` 回呼／設定 Getter 與大寫靜態常數 Getter 清理**
  - **位置**：[orchestrator/types.ts](file:///Users/parkerchen/Desktop/code/ai-avatar-bot/package/typescript/core/orchestrator/types.ts)、[orchestrator/widget.ts](file:///Users/parkerchen/Desktop/code/ai-avatar-bot/package/typescript/core/orchestrator/widget.ts)、[core/ui/types.ts#L221](file:///Users/parkerchen/Desktop/code/ai-avatar-bot/package/typescript/core/ui/types.ts#L221)、[core/brain/types.ts#L919](file:///Users/parkerchen/Desktop/code/ai-avatar-bot/package/typescript/core/brain/types.ts#L919)、[core/brain/index.ts](file:///Users/parkerchen/Desktop/code/ai-avatar-bot/package/typescript/core/brain/index.ts)
  - **已拍板決策**：
    1. 移除 `AiAvatarWidget` 上 11 個冗餘唯讀代理 Getter（`onLlmOomFallback`、`onAiProviderConnecting/Connected/Error`、`onReasoningStart/Chunk/End`、`onStreamChunk`、`webLlmFallbackModel`、`enableOomFallback`、`reasoning`），初始化設定統一透過 `widget.options.*` 存取，主動健康檢查與狀態訂閱透過 `widget.pingAiProvider()` 與 `widget.store.subscribe('aiProviderStatus')`。
    2. 採方案 A 全面移除 `AiAvatarWidget`（11 個）與 `BrainEngine`（8 個）執行期實例上的大寫靜態常數 Getter，大幅降低實作 `customEngines.brain` 的介面負擔，六大子引擎與協調器統一走 `@ai-avatar-bot/sdk/constants`。
    3. 將 `AiAvatarWidget.onMinimalTrigger` 第二參數收緊為 `widget: AiAvatarWidget`（搭配 `UiContext.onMinimalTrigger` 改用方法簽名以維持嚴格型別相容）。
- [x] **3.2 消除 `widget.ts` Setter 與 `subscribers.ts` 雙重賦值，並補齊 Store 訂閱（兼顧 `customEngines` 防呆）**
  - **位置**：[orchestrator/widget.ts](file:///Users/parkerchen/Desktop/code/ai-avatar-bot/package/typescript/core/orchestrator/widget.ts)、[orchestrator/subscribers.ts](file:///Users/parkerchen/Desktop/code/ai-avatar-bot/package/typescript/core/orchestrator/subscribers.ts)、[orchestrator/index.ts](file:///Users/parkerchen/Desktop/code/ai-avatar-bot/package/typescript/core/orchestrator/index.ts)
  - **已拍板決策**：
    1. 9 個大腦設定 Setter（`enableMemory`、`isolateModeHistory`、`enableAiProvider`、`preloadWebLLM`、`autoFallbackWebLLM`、`enableAutoContinue`、`maxAutoContinuations`、`autoContinueMode`、`autoContinuePrompt`）改由 `rootStore` 單向驅動（`subscribers.ts` 寫入前加相等性守衛），並於 `widget.ts` Setter 補上「`prevValue === newVal` 且底層大腦實值偏離時才補寫 1 次」的防卡死守衛；Getter 維持 `brain?.xxx ?? rootStore.getState().xxx ?? DEFAULT`。
    2. 將 `updateModelDropListeners` 移交 `setupStoreSubscribers`，補齊 `enableModelDrop` 與 `enableSkinModeToggle`（帶 `skinModeButtonEl instanceof HTMLElement` 守衛，避免 Headless `customEngines.ui` 報錯）訂閱。
    3. 6 個 `suggested*` Setter 與 `setSuggestedQuestions` 移除對 `options.*` 的副作用覆寫，維持 `widget.options` 快照純淨。
- [x] **3.3 `widget.isMinimal`、`rootStore` 與 `uiDom.isMinimal`（`UiEngineStore`）雙向安全同步**
  - **位置**：[orchestrator/types.ts](file:///Users/parkerchen/Desktop/code/ai-avatar-bot/package/typescript/core/orchestrator/types.ts)、[orchestrator/options.ts](file:///Users/parkerchen/Desktop/code/ai-avatar-bot/package/typescript/core/orchestrator/options.ts)、[orchestrator/widget.ts](file:///Users/parkerchen/Desktop/code/ai-avatar-bot/package/typescript/core/orchestrator/widget.ts)、[orchestrator/subscribers.ts](file:///Users/parkerchen/Desktop/code/ai-avatar-bot/package/typescript/core/orchestrator/subscribers.ts)、[orchestrator/index.ts](file:///Users/parkerchen/Desktop/code/ai-avatar-bot/package/typescript/core/orchestrator/index.ts)
  - **已拍板決策**：採方案 A 將 `isMinimal` 納入 `AvatarBotStoreState`（移除私有 `_isMinimal`），並於 `subscribers.ts` 建立帶相等性守衛的 `rootStore ⇄ uiDom.isMinimal` 雙向安全橋接（無無限迴圈，完整支援 `customEngines.ui` / Headless UI），`showMinimalEl` / `hiddenMinimalEl` 補 `uiDom?.stageEl` 容錯 fallback，`initAvatarBot` 初始化收尾完整保留 `isIframe` 與首次 `onMinimalTrigger` 回呼行為；獨立使用 `initUi()` 時 `uiDom.isMinimal` 之 DOM 顯隱職責已同步記錄至 `TODO-5`。
- [x] **3.4 `options.onError` 全域錯誤回呼漏綁定與 `onReady` / `onMinimalTrigger` 綁定時機修正**
  - **位置**：[orchestrator/widget.ts](file:///Users/parkerchen/Desktop/code/ai-avatar-bot/package/typescript/core/orchestrator/widget.ts)、[orchestrator/index.ts](file:///Users/parkerchen/Desktop/code/ai-avatar-bot/package/typescript/core/orchestrator/index.ts)
  - **已拍板決策**：於 `createAvatarWidget()` 建立實例時立即綁定 `options.onReady`、`options.onMinimalTrigger` 與先前漏綁的 `options.onError`（移除 `index.ts` 在 `await setupSkinEngine` 後才綁定的程式碼），確保四大子引擎與 `customEngines.*` 初始化階段皆能即時捕獲錯誤與就緒事件。

---

## ⚙️ 階段四：協調器內部管線、工廠、內建插件與語音性別同步（✅ 已完成）

- [x] **4.1 `onLlmOomFallback` 傳參結構錯位與 `onReasoningChunk/End` 多餘位置參數修正（含 `brainOptions` 強型別化）**
  - **位置**：[orchestrator/engine-factory.ts](file:///Users/parkerchen/Desktop/code/ai-avatar-bot/package/typescript/core/orchestrator/engine-factory.ts)、[core/brain/types.ts](file:///Users/parkerchen/Desktop/code/ai-avatar-bot/package/typescript/core/brain/types.ts)、[orchestrator/pipeline-stream.ts](file:///Users/parkerchen/Desktop/code/ai-avatar-bot/package/typescript/core/orchestrator/pipeline-stream.ts)、[example/demo.ts](file:///Users/parkerchen/Desktop/code/ai-avatar-bot/package/typescript/example/demo.ts)
  - **已拍板決策**：將 `setupBrainEngine` 內 `brainOptions` 改為強型別 `BrainEngineOptions`（同步對齊 `BrainEngineOptions` 聯集型別）；`onLlmOomFallback` 改為直接透傳單一物件 `info: LlmOomFallbackInfo`；`pipeline-stream.ts` 的 `onReasoningChunk` 與 `onReasoningEnd` 移除多餘位置參數僅傳 `safeInfo`（同步修正 `example/demo.ts` 與 `README*.md`）。
- [x] **4.2 `CustomEnginesConfig`（`skin`、`tools`、`i18n`、`ui`）自訂引擎工廠傳參、非同步 `await` 與驗證統一**
  - **位置**：[orchestrator/types.ts](file:///Users/parkerchen/Desktop/code/ai-avatar-bot/package/typescript/core/orchestrator/types.ts)、[orchestrator/engine-factory.ts](file:///Users/parkerchen/Desktop/code/ai-avatar-bot/package/typescript/core/orchestrator/engine-factory.ts)、[orchestrator/options.ts](file:///Users/parkerchen/Desktop/code/ai-avatar-bot/package/typescript/core/orchestrator/options.ts)、[orchestrator/index.ts](file:///Users/parkerchen/Desktop/code/ai-avatar-bot/package/typescript/core/orchestrator/index.ts)
  - **已拍板決策**：
    1. 四大核心引擎（`brain`、`speech`、`tools`、`skin`）工廠統一為對稱雙參數 `(engineOptions, widget)`，補齊 `setupSkinEngine` 完整 `SkinEngineOptions`（其餘 4 個插槽 `tts`/`stt`/`ui`/`i18n` 之整合實例評估另立 [`TODO-8`](./TODO-8-CUSTOM-ENGINES-CONTEXT-INJECTION.md) 追蹤）。
    2. `setupToolsEngine` 改為 `async function` 並於 `initAvatarBot` `await`。
    3. 採方案 A 新增 `async setupI18nEngine`（接入 `validateI18nEngine()` 與異常降級保護），`normalizeOptions(rawOptions, prebuiltI18nEngine?)` 維持純同步零破壞相容。
    4. 新增 `async setupUiEngine`（包裹 `try/catch` 與非空物件最小檢查，兼顧 Headless UI 彈性與降級保護）。
- [x] **4.3 `setupBrainEngine` 13 處解構自我預設冗餘與隱藏 `options.brain?.compression` 清理**
  - **位置**：[orchestrator/engine-factory.ts](file:///Users/parkerchen/Desktop/code/ai-avatar-bot/package/typescript/core/orchestrator/engine-factory.ts)
  - **已拍板決策**：清除 13 處自我預設冗餘、簡化 `companionFallback = []`，並移除不存在的 `options.brain?.compression` 隱藏讀取。
- [x] **4.4 `StreamSpeechState` 雙緩衝清理、純函式 `drainSentences` 切換與內部 `AvatarBotStore` / `GetEnginesFn` 型別收斂**
  - **位置**：[orchestrator/index.ts](file:///Users/parkerchen/Desktop/code/ai-avatar-bot/package/typescript/core/orchestrator/index.ts)、[orchestrator/pipeline-stream.ts](file:///Users/parkerchen/Desktop/code/ai-avatar-bot/package/typescript/core/orchestrator/pipeline-stream.ts)、[core/speech/types.ts](file:///Users/parkerchen/Desktop/code/ai-avatar-bot/package/typescript/core/speech/types.ts)、[core/speech/index.ts](file:///Users/parkerchen/Desktop/code/ai-avatar-bot/package/typescript/core/speech/index.ts)、[orchestrator/subscribers.ts](file:///Users/parkerchen/Desktop/code/ai-avatar-bot/package/typescript/core/orchestrator/subscribers.ts)、[orchestrator/interaction.ts](file:///Users/parkerchen/Desktop/code/ai-avatar-bot/package/typescript/core/orchestrator/interaction.ts)、[orchestrator/pipeline-user.ts](file:///Users/parkerchen/Desktop/code/ai-avatar-bot/package/typescript/core/orchestrator/pipeline-user.ts)、[orchestrator/widget.ts](file:///Users/parkerchen/Desktop/code/ai-avatar-bot/package/typescript/core/orchestrator/widget.ts)
  - **已拍板決策**：`StreamSpeechState` 移除 `buf` 僅留 `{ sentenceBuffer: string }`；`pipeline-stream.ts` 全面改呼叫頂層純函式 `drainSentences()` 並徹底移除 `@deprecated SpeechEngine.drainSentences` 實例方法；協調器內部統一為 `AvatarBotStore` 與 `GetEnginesFn`。
- [x] **4.5 非串流模式（知識庫檢索 `emitAnswer` / 例外）下 `skinEngine.gestureName = 'thinking'` 與 `speechEngine.isProcessing` 狀態歸位**
  - **位置**：[orchestrator/engine-factory.ts](file:///Users/parkerchen/Desktop/code/ai-avatar-bot/package/typescript/core/orchestrator/engine-factory.ts)、[orchestrator/pipeline-user.ts](file:///Users/parkerchen/Desktop/code/ai-avatar-bot/package/typescript/core/orchestrator/pipeline-user.ts)
  - **已拍板決策**：於 `onSpokenAudioPlayNow` 即時重置 `thinking` 手勢並在靜音時補呼叫 `onUtteranceEnd()`；於 `pipeline-user.ts` 監看 `answerQuestion`（同步／Promise）完成時保底歸位 `thinking`，拋錯時歸位 `isProcessing`（不切斷串流排隊播放中之 TTS）。
- [x] **4.6 內建表情與肢體動作插件職責徹底拆分（方案 1：`emotion-tools.ts` + `gesture-tools.ts`）**
  - **位置**：[core/constants.ts](file:///Users/parkerchen/Desktop/code/ai-avatar-bot/package/typescript/core/constants.ts)、[core/plugins/emotion-tools.ts](file:///Users/parkerchen/Desktop/code/ai-avatar-bot/package/typescript/core/plugins/emotion-tools.ts)、[core/plugins/gesture-tools.ts](file:///Users/parkerchen/Desktop/code/ai-avatar-bot/package/typescript/core/plugins/gesture-tools.ts)、[core/plugins/index.ts](file:///Users/parkerchen/Desktop/code/ai-avatar-bot/package/typescript/core/plugins/index.ts)、[orchestrator/types.ts](file:///Users/parkerchen/Desktop/code/ai-avatar-bot/package/typescript/core/orchestrator/types.ts)、[orchestrator/engine-factory.ts](file:///Users/parkerchen/Desktop/code/ai-avatar-bot/package/typescript/core/orchestrator/engine-factory.ts)
  - **已拍板決策**：淨化 `DEFAULT_SUPPORTED_EMOTIONS`（7 個純臉部表情）與 `emotion-tools.ts`（純呼叫 `setEmotion`，`routingMode`/`resultMode` 強型別化）；新增 `DEFAULT_SUPPORTED_GESTURES`（6 個動作）、`DEFAULT_GESTURE_TOOL_NAME`（`'play_gesture'`）、`createGestureToolsPlugin`（呼叫 `await playGesture` 含容錯）與頂層 `enableGestureTools` / `gestureToolsOptions`。
- [x] **4.7 修復動態切換性別／語系時 Neural TTS 音色未連動切換 Bug**
  - **位置**：[core/speech/tts.ts](file:///Users/parkerchen/Desktop/code/ai-avatar-bot/package/typescript/core/speech/tts.ts)、[core/speech/index.ts](file:///Users/parkerchen/Desktop/code/ai-avatar-bot/package/typescript/core/speech/index.ts)、[orchestrator/options.ts](file:///Users/parkerchen/Desktop/code/ai-avatar-bot/package/typescript/core/orchestrator/options.ts)
  - **已拍板決策**：擴充 `localeVoice(locale?, gender?)` 支援四語系男女音色；修復 `tts.setGender` 同步更新 `neuralVoice` 與 `tts.setLocale` 保留當前性別；於 `SpeechEngine` 帶相等性守衛同步 `neuralVoice`；於 `normalizeOptions` 依 `speechGender || gender` 與初始 `locale` 推導初始 `safeNeuralVoice`。
- [x] **4.8 跨引擎貫穿整合測試補強與模式切換接縫修復**
  - **位置**：[test/unit/orchestrator/integration.test.ts](file:///Users/parkerchen/Desktop/code/ai-avatar-bot/package/typescript/test/unit/orchestrator/integration.test.ts)、[core/brain/index.ts](file:///Users/parkerchen/Desktop/code/ai-avatar-bot/package/typescript/core/brain/index.ts)、[core/brain/types.ts](file:///Users/parkerchen/Desktop/code/ai-avatar-bot/package/typescript/core/brain/types.ts)、[core/ui/types.ts](file:///Users/parkerchen/Desktop/code/ai-avatar-bot/package/typescript/core/ui/types.ts)、[core/ui/suggestions.ts](file:///Users/parkerchen/Desktop/code/ai-avatar-bot/package/typescript/core/ui/suggestions.ts)、[core/orchestrator/subscribers.ts](file:///Users/parkerchen/Desktop/code/ai-avatar-bot/package/typescript/core/orchestrator/subscribers.ts)
  - **已完成內容**：新增 5 條真實 `initAvatarBot()` 跨引擎貫穿整合測試（串流 `<think>` 雙軌推論、非串流知識檢索與靜音歸位、表情／動作工具雙通道、`avatarMode` 動態切換全連動、子引擎性別覆寫優先權），並於實測期間同步修復 `isolateModeHistory: true` 下 `brainEngine.chatLog` 跨模式洩漏、補齊 `modes[mode].suggestedQuestions` / `suggestedTitle` 支援，以及補齊切回無專屬 `voice` 模式時的語音自動還原。

---

## 📄 階段五：跨引擎規格書總對帳、無障礙鍵／ID 正名與全專案 UI 狀態屬性／CSS 保底收斂（✅ 已完成）

- [x] **5.1 跨引擎規格書（`TODO-1`、`TODO-4`、`TODO-5`、`TODO-6`）總對帳與行號全面校正**
  - **已同步至 [`TODO-1`](./TODO-1-DOMAIN-NEUTRAL-BRAIN-DECOUPLING.md)**：
    - 以刪除線＋已完成備註更新 3 處已修復項目（`ToolsEngineOptions.onUpdateChatMessage`、`prepareTool` 第 5 參數 `context` 與 `offerTool`、`skinEngine.setEmotion` 不再改寫 `gestureName`）；同步階段四 4.5（思考手勢與 `isProcessing` 歸位）、4.6（`emotion-tools.ts` / `gesture-tools.ts` 拆分）、4.8（`isolateModeHistory: true` `chatLog` 跨模式隔離修復），以及階段一～三之常數型別 SSOT 與大寫 Getter 移除；全面校正程式碼行號錨點。
  - **已同步至 [`TODO-4`](./TODO-4-SPEECH-ENGINE-CLEAN-DECOUPLING.md)**：
    - 對齊頂層語系回呼名稱 `onLocaleChange`（標明三重觸發仍待 `TODO-6` 收網）；補齊階段四 4.4（`drainSentences` 純函式化）、4.7（動態性別／語系 Neural TTS 音色同步）與 4.8（切回無專屬 `voice` 模式語音自動還原）；耦合項 06 標記盤點完成並關聯階段六 6.1；拆分驗收清單區分 UI 已完成項目與大腦 `displayText` 待收網項目；全面校正行號。
  - **已同步至 [`TODO-5`](./TODO-5-UI-ENGINE-REACTIVE-STORE-DECOUPLING.md) & [`TODO-6`](./TODO-6-I18N-DICTIONARY-SSOT-AND-LOCALE-SYNC.md)**：
    - 對齊 `onLocaleChange` 與 `speechOptions.onLanguageChange` 敘述；同步階段四 4.2-3（`setupI18nEngine`）、4.2-4（`setupUiEngine`）、4.8（`modes[mode].suggestedQuestions` / `suggestedTitle` 多語系解析）；回寫階段五 `ui.skinMode.ariaLabel`、`#btn-skin-mode` 與 `UiEngine` 自驅動狀態屬性／CSS 保底成果；全面校正行號。
- [x] **5.2 無障礙鍵與按鈕 ID 四層正名（`ui.skinMode.ariaLabel` & `#btn-skin-mode`）**
  - **位置**：[core/ui/dom.ts#L174-L180](file:///Users/parkerchen/Desktop/code/ai-avatar-bot/package/typescript/core/ui/dom.ts#L174-L180)、[core/i18n/locales/zh-TW.ts](file:///Users/parkerchen/Desktop/code/ai-avatar-bot/package/typescript/core/i18n/locales/zh-TW.ts)、`en-US.ts`、`ja-JP.ts`、`ko-KR.ts`、[style/style.scss#L209-L213](file:///Users/parkerchen/Desktop/code/ai-avatar-bot/package/typescript/style/style.scss#L209-L213)
  - **已完成內容**：將 `ui.engine.ariaLabel` 與 `#btn-engine` 全面正名為 `ui.skinMode.ariaLabel` 與 `#btn-skin-mode`，與 `skinModeButtonEl`、`enableSkinModeToggle`、`DEFAULT_ENABLE_SKIN_MODE_TOGGLE` 達成四層 100% 語意一致。
- [x] **5.3 `isMinimal` / `isHistoryOpen` 自驅動重構 ＋ 全專案防呆 CSS 隱藏偵測與底線 `_` CSS 變數化**
  - **位置**：[core/ui/utils.ts](file:///Users/parkerchen/Desktop/code/ai-avatar-bot/package/typescript/core/ui/utils.ts)、[core/ui/dom.ts](file:///Users/parkerchen/Desktop/code/ai-avatar-bot/package/typescript/core/ui/dom.ts)、[core/ui/history.ts](file:///Users/parkerchen/Desktop/code/ai-avatar-bot/package/typescript/core/ui/history.ts)、[core/orchestrator/widget.ts](file:///Users/parkerchen/Desktop/code/ai-avatar-bot/package/typescript/core/orchestrator/widget.ts)、[core/orchestrator/engine-factory.ts](file:///Users/parkerchen/Desktop/code/ai-avatar-bot/package/typescript/core/orchestrator/engine-factory.ts)、[style/style.scss](file:///Users/parkerchen/Desktop/code/ai-avatar-bot/package/typescript/style/style.scss)
  - **已完成內容**：
    1. 於 `core/ui/utils.ts` 建立共用防呆偵測與分流保底函式（`isElementHiddenByStyle`、`applyHiddenFallback`、`applyOpacityHiddenFallback`、`applyStageMinimalFallback`，全附完整 JSDoc）：偵測 `display: none`、`visibility: hidden/collapse`、`opacity: 0`、`pointer-events: none`、`0px` 寬高與進行中之隱藏轉場／動畫，兼顧「有 CSS 零 inline style 侵入／不切斷動畫」與「無 CSS 自動保底」，且 `#stage` 專屬避開 `display: none` 保護 WebGL Canvas。
    2. `initUi()` 透過 `store.subscribe('isMinimal')` 與 `store.subscribe('isHistoryOpen')` 獨立自驅動 DOM 屬性與 `inert` / `aria-expanded`（同步修復 `onSetHistoryOpen` 的 `UiEngineStore` 失步）；`widget.ts` 的 `showMinimalEl()` / `hiddenMinimalEl()` 移除無條件 inline style 改由 `[css-is-minimal]` ＋ 保底驅動。
    3. 全 `core/` 顯隱元素（`stageEl`、`minimalEl`、`historyPanelEl`、`suggestionsEl`、`bubbleEl`、`skinModeButtonEl`、`voiceLiveEl`、`directWarnEl`）全面收斂為 `[css-is-*]` ＋ 共用保底，並於 `style/style.scss` 採巢狀寫法新增 13 個底線 `_` 命名 CSS 變數（`--stage_minimal_*`、`--minimal_*`、`--history_panel_display`、`--voice_live_display`、`--direct_warn_display`）。

---

## 🧭 階段六：全套件跨引擎參數、狀態與介面屬性命名一致性總體檢（✅ 已完成）

> **背景脈絡**：在階段一處理 `enableSkinModeToggle` vs `isSkinModeToggleEnabled` 時發現，同一個布林開關或設定項在「頂層 `AvatarBotOptions`」、「正規化結果 `NormalizedOptionsResult`」、「Store 狀態」、「引擎 `Options`」與「執行期實例屬性」之間存在命名落差。在 `v1.0.0` 正式版發佈前，已完成全套件 7 大模組（`brain`、`speech`、`skin`、`tools`、`ui`、`i18n`、`orchestrator`）分 5 階段（Phase 6A ～ 6E）跨層級一致性重構，並將所有準則與刻意保留決策（ADR）固化至 [`docs/API_NAMING_CONVENTIONS.md`](./API_NAMING_CONVENTIONS.md)。

- [x] **6.1 布林開關、執行期狀態命名規範與 18 處 `@deprecated` 清倉（Phase 6A ～ 6D）**
  - **6.1-A 語音與 UI 狀態正名**：`SpeechEngine`、`UiMicState`、`VoiceStatusOptions`、`MicStateOptions` 與協調器事件參數統一正名為 **`isContinuousSession`**（區隔靜態 `avatarMode` 與執行期連續語音工作階段啟停）與 **`isMuted`**；`STTEngineOptions.getConvoOn` ➔ **`getContinuousSession`**（`ToolsEngineOptions.isConvoOn` 維持留待 `TODO-4` 耦合項 01 移除，`engine-factory.ts` 端改傳 `speechEngine?.isContinuousSession`）。
  - **6.1-B 外觀切換狀態**：`SkinEngine.switching?: boolean | null` ➔ **`isSwitching: boolean`**。
  - **6.1-C 布林四層邊界**：確立頂層 `enable*`/`is*` ⇄ 子實例功能開關 `enabled`（`memory.enabled`、`aiProvider.enabled`）⇄ 子實例與 Store 執行期狀態 `is*`（`AiProviderEngine.isReady`、`LLMEngine.isSupported`、`UiVoiceLiveState.isActive`）⇄ DTO / 命令載體維持原狀（`ChatLogItem.streaming`、`UpdateBubbleOptions.show`）。
  - **6.1-D 清倉全部 18 處 `@deprecated`**：全數移除 `core/brain`（2 處：`providerEnabled`、`companionFallbackIdx`）與 `core/speech`（16 處：`noSpeechRuns`、`ttsRate`、`preloadTapGreeting`、`onSpeakingEnd`、`onVoiceStatusChanged`、`onMicStateChanged`、`onLanguageChanged`）殘留舊別名。
- [x] **6.2 跨層傳遞參數名對稱性、正規化欄位對齊與 5 個實質 Bug 修復（Phase 6C ～ 6D）**
  - **6.2-A `AiProviderOptions` 純淨無前綴收斂 ＋ 修復 3 個 Bug**：全面收斂為 `enabled` / `baseUrl` / `pingUrl` / `autoPing` / `chatUrl` / `model` / `headers` / `createFetchOptions` / `createFetchPayload` / `responseFormat` / `extractToolCalls` / `maxTokens` / `isStream` / `reasoning`，修復 `initAiProvider` 原本解構預設值吃掉 `model` / `maxTokens` / `isStream` 的 3 個 Bug 並補齊回歸測試。
  - **6.2-B `LLMEngineOptions` 純淨無前綴收斂**：收斂為 `model` / `fallbackModel` / `enableOomFallback` / `maxTokens` / `isStream` / `temperature` / `reasoning` / `onOomFallback`（同步 `LLMEngine.onOomFallback`）。
  - **6.2-C 正規化欄位對齊與內部變數規範**：`NormalizedOptionsResult` 收斂並收緊型別為 `isMinimal: boolean`、`gender: Gender`、`neuralVoice: string`、`avatarMode: AvatarMode`；`SetupSpeechParams.safeNeuralVoice` ➔ `neuralVoice: string`；同步於 `API_NAMING_CONVENTIONS.md` 明定函式內部 `resolved*`（推導值）vs `safe*`（清洗值）慣例且嚴禁外露於公開型別。
  - **6.2-D 六大引擎命名零例外**：`VoiceStatusOptions.i18n` / `MicStateOptions.i18n` 統一正名為 **`i18nEngine`**。
  - **6.2-E 頂層 `AvatarBotOptions` 補齊 4 組透傳 ＋ 修復 2 個漏傳 Bug**：
    1. 修復 `setupSkinEngine` 之 `onVrmFileChangeSuccess(vrmUrl)` 與 `onModelChangeEnd(renderer, newMode)` 參數漏傳 Bug。
    2. 頂層補齊並透傳 `webLlmIsStream`（同步將 `BrainEngineOptions.llmIsStream` 正名為 `webLlmIsStream` 對比 `aiProviderIsStream`）、`aiProviderChatUrl`、`onStreamStart`（`pipeline-stream.ts` 補發 `callOptionEvent`）、`onGestureStart/End/Error`、`onModelChangeError`。
- [x] **6.3 型別與設定介面後綴三大分工（Phase 6A ～ 6C & 6E）**
  - **6.3-A / 6.3-B**：移除 0 引用別名 `VRMSettings`（統一 `Skin3DConfig`）；單數 `Skin3DActionOption` / `Skin3DGestureOption` 正名為 **`Skin3DActionConfig` / `Skin3DGestureConfig`**。
  - **6.3-C**：5 個子引擎初始化函式形參 `setting` ➔ `options`；公開 `FetchSetting` 全面正名為 `*FetchOptions*`（`AiProviderFetchOptionsFactory`、`aiProviderCreateFetchOptions`、`createFetchOptions`、`pingAiProvider(fetchOptions?)`）。
  - **6.3-D**：於 [`API_NAMING_CONVENTIONS.md`](./API_NAMING_CONVENTIONS.md) 正式確立 `*Options` / `*Config` / `*Params` 三大分工，刻意保留現有 12 個 `*Config` 與 13 個 `*Params`。
- [x] **6.4 事件回呼時態正名與 5 組刻意保留清單（Phase 6A, 6C, 6D, 6E）**
  - **6.4-A / 6.4-B**：`onChatHistoryChanged` ➔ **`onChatHistoryChange`**、`onSummaryUpdated` ➔ **`onSummaryUpdate`**（與 `onSummarizingChange` 區隔）。
  - **6.4-C**：`SkinEngineOptions.onGesture` ➔ **`onGestureStart`**（旁補未來「正在動作中」事件與狀態 TODO 註解並列入 README Roadmap）。
  - **6.4-D / 6.4-E**：刻意保留 `onVrmFileChangeSuccess` / `onVrmFileChangeFail`、WebLLM 與 AI Provider 狀態機事件、`onMounted` 與語音模式 A 三段式事件，均已補齊程式碼 JSDoc 註記並收錄至 [`API_NAMING_CONVENTIONS.md`](./API_NAMING_CONVENTIONS.md)。

---

## 🔍 附錄：協調器二次複檢收斂與 `TODO-8` 落地紀錄（2026-12-11 ✅ 已完成）

在六階段收官後進行的最終安全網複檢中，分 5 步驟補完以下收斂並同步結案 [`TODO-8`](./TODO-8-CUSTOM-ENGINES-CONTEXT-INJECTION.md)：

- [x] **Step 1（型別契約收斂與方法正名）**：`AiAvatarWidget.hiddenMinimalEl()` 正名為 **`hideMinimalEl()`**；`widget.playGesture` 回傳型別改為 **`Promise<void>`**（內部捕獲錯誤記 `console.warn` 不拋未處理 rejection）；收緊 `AvatarBotOptions.onMinimalTrigger` 第二參數為 `AiAvatarWidget`、補齊 `welcomeText*` / `greeting*` / `companionFallback` / `aiProviderResponseFormat` 與 `CustomModeConfig.greeting` 型別；移除 `widget.ts` 多餘 `as` 斷言；修正 `interaction.ts` L140 / L168 兩處韓文漢字錯字。
- [x] **Step 2（`reasoning` 全鏈路響應式資料驅動）**：抽出共用 `normalizeReasoningOptions()`；於 `AiAvatarWidget` 提供可讀寫 **`widget.reasoning`**（支援部分欄位合併更新＋防卡死守衛）；`subscribers.ts` 補齊 `rootStore.subscribe('reasoning')`；`pipeline-stream.ts` 改動態讀取 `store.getState().reasoning?.showThinkingInBubble`；`ai-provider.ts` 與 `web-llm.ts` 改動態讀取 `brain.reasoning`（含 `set reasoning`），並於 `API_NAMING_CONVENTIONS.md` 明確區隔設定 (`ReasoningOptions`) vs 唯讀推論輸出 (`onReasoning*` / `ChatLogItem.reasoning`)。
- [x] **Step 3（實質 Bug 修復、全域 `onError` 匯流與管線強化）**：修復 `onBrainFallback` 反轉包裝（確保 `this === widget`）；啟動時 `modes[avatarMode].voice` 優先於頂層 `neuralVoice` 並透過 `baseNeuralVoice` / `voiceBeforeModeOverride` 支援切回基準音色還原；統一透過 `notifyWidgetError()` 將 `onLlmLoadError`、`onAiProviderError`、`onGestureError`、`onModelChangeError`、`pipeline-user.ts` `answerQuestion` 例外與 `onToolError`（方案 B：未提供 `options.onToolError` 時 fallback）匯流至 `widget.onError`；`StreamPipeline` 補齊 `AutoContinue*Info` 強型別；`pipeline-stream.ts` `controller.abort()` 空 `catch` 改以跨打包器安全 `isNonProductionEnv()` 於非生產環境輸出 `console.warn`（搭配 `vite.iife.config.ts` 顯式 `define` 靜態替換）。
- [x] **Step 4（`TODO-8` 全 8 插槽整合實例注入落地）**：`setupSpeechEngine` 以薄轉接器傳入 `(options, widget)` 給 `customEngines.tts` / `stt`；調整 `initAvatarBot` 時序先 `createAvatarWidget` 再 `setupUiEngine` 使 `customEngines.ui` 第 4 參數收到完整 `widget`（選項 B）；新增 `CustomI18nContext` 讓 `customEngines.i18n` 透過選填第二參數 `{ getWidget }` 延遲取得 `widget`；新增跨引擎整合測試 Chain 6 驗證。
- [x] **Step 5（ADR 補錄、規格書／README 同步與 `dist/` 三格式實測）**：於 `API_NAMING_CONVENTIONS.md` §5 補錄知識庫 3 組雙別名 ADR；校正 `TODO-1 / 4 / 5 / 6` 行號與附註；結案 `TODO-8`；同步 `README.md` / `README_ZH.md` 並完成全量建構與 ESM / CJS / IIFE 產物實測驗證。

---

## 🛡️ 附錄二：正式版前協調器終檢、子引擎獨立運作與部分取代強化（2026-12-15 ✅ 已完成）

在 `v1.0.0` 正式版發佈前，針對協調器公開介面、單獨子引擎運作與 `customEngines.*` 全 8 插槽部分取代情境執行最終收斂：

- [x] **公開選項、Widget 與三層同構兜底收斂**：`llmMaxTokens` 正名為 **`webLlmMaxTokens`**；移除冗餘 `AiAvatarWidget.setAiProviderHeaders()`（統一使用 `widget.aiProviderHeaders = ...`）；移除死參數 `companionFallbackContext` / `assistantFallbackContext`，確立 `FallbackResponseConfig` 三層兜底（`modes[mode].fallback` ➔ `assistantFallback` / `companionFallback` ➔ 通用 `fallback` ➔ 內建多語預設），並將索引與重設通用化為 **`fallbackIndex`**（初始 `-1`、防連續重複抽取）與 **`resetFallback()`**（助理模式補齊 2 句內建四語兜底）；收緊 `AiAvatarWidget.playGesture`、`tap` 與 `AvatarBotStoreState.reasoning` 為必填。
- [x] **事件回調補齊與情緒雙層分工**：大腦層全面由 `onEmotionChange` 收斂為領域中立的 **`onSentimentChange`**；頂層 `AvatarBotOptions` 補齊 **`onEmotionChange`**（接續 `skinEngine.setEmotion` 觸發）、**`onInterrupt`**、以及 **`onLlmChatting` / `onLlmStreamChatting` / `onAiProviderChatting` / `onAiProviderStreamChatting`** 透傳。
- [x] **子引擎單獨運作補齊**：將 `normalizeReasoningOptions()` 下沉至 `core/brain` 並讓獨立 `initBrainEngine()` 原生支援 `reasoning` 正規化與部分合併；修復獨立 `initDefaultTTSEngine()` / `initSpeechEngine()` 未傳 `neuralVoice` 時留空問題（自動依 `localeVoice(locale, gender)` 推導）；修正 `core/brain/index.ts` 韓文漢字錯字；防護獨立 `setHistoryOpen` / `renderHistory` 在 `context.uiDom` 缺席時不拋錯。
- [x] **部分取代（`customEngines.*`）防呆強化**：為 Headless `customEngines.ui`（無 `updateVoiceStatus` / 無預設 DOM 元素）、精簡 `customEngines.speech`（無 `setMic` / 無 `speakSeq`）、無 `subscribe` 之 `customEngines.tts`（補齊 `store.setState({ isSpeaking })` 連動外觀說話狀態）、以及 `customEngines.tools` / `brain` 補齊完整守衛與跨引擎整合測試（Chain 7）。
- [x] **協調器內部收斂與唯讀選項保護**：抽離零依賴內部工具 [`core/utils.ts`](file:///Users/parkerchen/Desktop/code/ai-avatar-bot/package/typescript/core/utils.ts)（`isNonProductionEnv()`）；`NormalizedOptionsResult.rawOptions` 正名為 `options: Readonly<AvatarBotOptions>`，改採編譯期白名單 `KNOWN_AVATAR_BOT_OPTION_KEYS` 過濾未知鍵（非生產環境輸出 `console.warn`）並以 `Object.freeze()` 凍結；移除 `core/orchestrator/types.ts` 末尾重複常數值匯出；共用 `notifyWidgetError()`；修復 `onAiProviderConnected` 延遲計時器與 `onModelChangeEnd` `hit` 事件過期 `speechEngine` 捕獲競態，並統一 `subscribers.ts` / `interaction.ts` 之 `modes` 優先序查詢與模組私有 Live2D 常數。
- [x] **二次安全網覆檢補完（2026-12-17 ✅）**：
  - **多語系物件修復（P1）**：修復 `autoContinuePrompt`（`options.ts` / `widget.ts` / `subscribers.ts` 共用 `isValidAutoContinuePromptValue`）與 `welcomeText` / `companionWelcomeText` / `assistantWelcomeText`（`core/brain/index.ts`）傳入 `Record<string, string>` 多語系字典物件時被靜默丟棄之 Bug。
  - **型別契約與部分取代補強（P2 / P4 / P5 / P6 / P7-A）**：`AiAvatarWidget.isIframe` 收緊為 `readonly`；暴露 `AiAvatarWidget.readonly modes`（優先 `brainEngine.modes`、退回 `rootStore.modes`）修復精簡 `customEngines.brain` 模式推薦題；補齊 `subscribers.ts`（4 處 `suggestionsEl`）與 `onVrmFileChangeSuccess`（`skinModeButtonEl`）動態 DOM 守衛消除 Headless `customEngines.ui` console 雜訊；收緊 9 個工具事件回呼之 `widget` 為必填；補齊 `AvatarBotOptions` 5 處 `| null`（與 `Promise`）對齊 `BrainEngineOptions`（納入整合測試 Chain 8）。
  - **雙引擎 `temperature` 對稱開放（P7-B）**：新增 `DEFAULT_LLM_TEMPERATURE = 0.6`、`DEFAULT_AI_PROVIDER_TEMPERATURE = 0.4`、`AiProviderOptions.temperature?: number | false`（`false` 顯式省略 `temperature` 欄位以相容不收 temperature 之推理模型）、`AiProviderEngine.readonly temperature`，並完成頂層 `webLlmTemperature` / `aiProviderTemperature` 全鏈路透傳與白名單登錄。
  - **跨引擎待辦歸類（P3 / P8-A）**：最小 `customEngines.speech` 之 `tap()` / `spokenAudioText` 依賴不寫過渡碼，完整歸入 [`TODO-4`](./TODO-4-SPEECH-ENGINE-CLEAN-DECOUPLING.md)（補齊 3 個具體落點）；保留 `pipeline-stream.ts` 的 `llm.controller?.abort()` 推論取消鉤子並補註解，同步將大腦推論中斷待辦（`aiProvider` `AbortController`、`WebLLM` `interruptGenerate()`、`brainEngine.abort()`）記錄至 [`TODO-1`](./TODO-1-DOMAIN-NEUTRAL-BRAIN-DECOUPLING.md)。
- [x] **三輪安全網深度覆檢與部分取代邊界強化（2026-12-18 ✅ — 分 5 批次落地）**：
  - **底層安全賦值與三大子引擎獨立邊界修復（Batch 1 — A8 基礎 / A7 / B1 / B2）**：於 [`core/utils.ts`](file:///Users/parkerchen/Desktop/code/ai-avatar-bot/package/typescript/core/utils.ts) 新增零 `try/catch`、基於標準 ES6 `Reflect.set` 之 `assignPropertySafely()`（凍結／getter-only／`set() => false` 嚴格 Proxy 僅於非生產環境輸出 `console.warn`）；防護 `core/speech/index.ts` 中 `ttsEngine.getState()?.speakSeq` 避免精簡 `customEngines.tts` 導致 `speakSeq` 變 `NaN`；修復獨立 `initUi()` + `bindUiEvent()` 關閉／展開按鈕未同步 `uiDom.isMinimal` 與 DOM `[css-is-minimal]` 問題，並保護 `setHistoryOpen` 寫入；修復獨立 `initBrainEngine({ i18nEngine })` 未傳 `locale` 時未繼承 `i18nEngine.locale` 之問題。
  - **三引擎 `gender` 選項統一與 `modes` / `avatarMode` 全鏈路對齊（Batch 2 — A1 / A3）**：移除歷史 `SpeechEngineOptions.getGender`，使 `Brain` / `Speech` / `Skin` 三引擎於 `engine-factory.ts` 完全對稱傳入動態 `get gender()`；`options.ts` 僅對通過 `validateBrainEngine()` 之預建大腦納入 `modes` / `avatarMode` / 初始音色解析並承接缺省 `avatarMode`；`engine-factory.ts` 於交接時將顯式 `options.avatarMode` 同步至預建大腦；`widget.modes` 採按需合併（維持 `brainModes` 原參考穩定性），`widget.availableModes` 合併 `AVATAR_MODE_MAP`、`stateModes` 與 `brainModes`。
  - **大腦代理 `this` 綁定與 `aiProviderStatus` SSOT 強化（Batch 3 — A4.1 / A4.2 / A4.3）**：`widget.ts` 以箭頭函式轉發 `classifyEmotion` / `applyEmotionFromText` / `answerQuestion` 保留 Class 實例 `this === brain`；守住 `widget.isAiProviderReady` 單一事實來源（`rootStore.aiProviderStatus === 'connected'`），補齊交接 `aiProvider.isReady` 同步、`pingAiProvider()` 退回 `brain.aiProvider.ping()` 與三態同步（`enabled === false` 歸位 `idle` 絕不誤寫 `error`）、`aiProviderHeaders` 讀寫 fallback 及完整 JSDoc／README 契約說明。
  - **工具／語音氣泡／外觀／Headless UI 邊界與整合測試 Chain 9（Batch 4 — A2 / A5 / A6 / A8 協調器端）**：`setupBrainEngine` 的 `getTools` / `getToolByName` 於缺方法時退回 `getAiAvailableTools(toolsEngine.tools)` 與 `normalizeTool(matched)`，`setupToolsEngine` 僅於有缺漏工具時經 `assignPropertySafely` 補併；`setupSpeechEngine` 優先呼叫 `uiDom.updateBubble()`（無則退回 `bubbleEl`）；`setupSkinEngine` 放寬 `directWarnEl instanceof HTMLElement`、`onModelChangeEnd(renderer, newMode)` 支援同步觸發與 `renderer` fallback，`initAvatarBot` 為預建 `customEngines.skin` 補寫歡迎詞並觸發 `onReady`；全面以 `assignPropertySafely` 保護 `uiDom.isMinimal` 與 `uiDom.isHistoryOpen`；新增端到端整合測試 **Chain 9**（全套件 **44 / 44** 測試檔、**795 / 795** 案例全綠通過）。
- **2026-12-22（協調器第四輪安全網覆檢、單邊 `tts`/`stt` 強化與預建實例交接契約定案）**：
  - **公開型別收斂與 `normalizeOptions` 防護（Phase 1 — `N1` / `N2` / `P6`）**：`TapAvatarParams` / `UserPipelineParams` / `StreamPipelineParams` 移除冗餘 `widget?`，統一收斂為單一必填 `getWidget: () => AiAvatarWidget`；`AvatarBotOptions.onModelChangeEnd` 第二參數收斂為 `newMode?: EngineMode` 並自 `setupSkinEngine` 透傳 `resolvedMode`；獨立呼叫 `normalizeOptions()` 針對 `customEngines.i18n` 補上 `try/catch`、`validateI18nEngine` 驗證與 thenable（`async` 工廠）偵測降級警告。
  - **工具執行 fallback、歷史面板單一實作與串流語音哨兵（Phase 2 — `P1` / `P3` / `P5`）**：`setupBrainEngine.executeTool` 於最小 `customEngines.tools` 未實作 `executeToolDirectly` 時自動退回執行 `targetTool.execute({ args, context, query })`；修復 `core/ui/history.ts` `setHistoryOpen` 無 `bubbleEl` 時漏呼叫 `renderHistory()`（同步統一 `isOpen === true`），並將 `engine-factory.ts` `onSetHistoryOpen` 改為直接復用 `setHistoryOpen`（移除 28 行重複 DOM 邏輯）；`pipeline-stream.ts` 串流語音序號哨兵改為 `number | null = null`，支援自訂 `speechEngine.beginSpeech()` 回傳 `0`。
  - **全量 `assignPropertySafely` 防呆與單邊 `tts`/`stt` 補強（Phase 3 — `P2` / `T1`–`T3`）**：`core/speech/index.ts` 及全 `core/orchestrator/` 所有子引擎屬性寫入全面收斂為 `assignPropertySafely`（零裸賦值）；補齊 `isListening` 雙軌同步進 `speechEngine.store`（`sttOptions.onStatusChange` ＋ `sttEngine.subscribe('isListening')`）、`ttsEngine.getState()?.neuralVoice` 選用鏈防護，以及 `sttEngine.startListening()` 非同步拒絕捕捉與 `isListening: false` 歸位。
  - **預建實例交接契約與性別驗證統一（Phase 4 — `P4` / `T4` + `GENDER_MAP` 收斂）**：`core/skin/index.ts` `computeMouth` 改為可讀寫屬性（未設定時回傳 `undefined`）；`initAvatarBot` 為預建 `customEngines.skin` 掛載 `WeakSet<HTMLElement>` 防重複之 `#stage` `<canvas>` `pointerdown` 點擊委派並僅於未定義時自動補接 `computeMouth`；`setupBrainEngine` / `setupSpeechEngine` 對預建 `brain` / `speech` / 單邊 `tts` / `stt` 僅於顯式傳入頂層 `locale` / `brainGender` / `speechGender` 時安全同步，預建 `skin` 嚴格不呼叫 `setGender()` 以保護自訂 2D/3D 模型；同步將 `core/` 剩餘 4 處行內性別 OR 判斷統一改為 `(Object.values(GENDER_MAP) as string[]).includes(...)` 並清理 `core/skin/resolver.ts` 單字母變數與硬編碼性別字串。
  - **跨引擎整合測試 Chain 10（Phase 5）**：於 `test/unit/orchestrator/integration.test.ts` 新增 **Chain 10（`10A`–`10E`）**，實測最小工具 fallback、凍結全子引擎與 `beginSpeech() === 0`、無 `bubbleEl` 部分 UI 歷史面板、預建 `skin`/`brain`/`speech` 交接契約，以及單邊替換 `tts` / 單邊替換 `stt` 端到端全鏈路（全套件 **44 / 44** 測試檔、**807 / 807** 案例全綠通過）。
- **2026-12-24（第五輪深度覆檢：語音子引擎獨立強化、預建 `tts`/`stt` 自動串接、`Skin` 性別 URL 保護、`LOCALE_MAP` SSOT 與示範後端 `/api/tts` 可配置降級）**：
  - **`LOCALE_MAP` 單一來源（SSOT）收斂（Step 1.2b）**：於 `core/i18n/constants.ts` 建立 `LOCALE_MAP = { ZH_TW: 'zh-TW', EN_US: 'en-US', JA_JP: 'ja-JP', KO_KR: 'ko-KR' } as const` 並自 `core/constants.ts` 二次導出，`DEFAULT_LOCALE` / `SUPPORTED_LOCALES` / `LOCALE_LABELS` 全面由 `LOCALE_MAP` 衍生，清除全 `core/` 11 支檔案的硬編碼執行期語系字面值。
  - **語音型別收斂與 `tts.ts` / `stt.ts` / `speech/index.ts` 本體強化（Phase 1–2 — `S1`–`S6`、`N1`–`N4`）**：
    - `STTEngine.locale`、`SpeechEngine.locale`、`SpeechEngine.gender` 收緊為 `readonly`（`S4`）；`SpeechEngineOptions.customEngines.stt/tts` 補 `| null`（`N1`）；`TTSEngine.preloadAudio?` 改選填（`N2`）；`drainSentences` 收斂為單一標準欄位 `{ sentenceBuffer: string }` 移除舊欄位 `buf?`（`N3`）；移除 `core/speech/index.ts` 重複具名 export 區塊（`N4`）。
    - 新增三層同構 **`NeuralVoiceConfig`**（`string | JSON 物件 | 解析函式`）與 `resolveNeuralVoice()`，並將 `ttsFetchAudio`、`ttsPlaybackRate`、`isMuted` 一路開通至頂層 `AvatarBotOptions`（含啟動同步 UI `muteButtonEl` / `speedButtonEl`、`modes[avatarMode].voice` 共存、空 `ttsEndpoint: ''` 純瀏覽器模式免打 `fetch`（`S1`）、動態 `ttsEndpoint` 重置 `neuralDisabled`（`S2`）、串流 `assistantSpeechStartedAt` Barge-in 防回音視窗修正（`S3`）、自訂語系 `loadVoice` 動態匹配不誤抓中文與 `widget.locale` 非生產環境未註冊字典警告（`S5`））。
    - `tts.ts`（5 回呼）與 `stt.ts`（6 回呼＋3 查詢函式）全面對稱開放執行期 `get / set`，`initSpeechEngine` 新增預建 `customEngines.tts` / `stt` 反向狀態同步（`S6-1`）、模組私有 `WeakMap` 防 SPA 重掛載重複包裝自動回呼串接與極簡預建 TTS `subscribe('isSpeaking')` 收尾保底（`S6-2`），並於 `SpeechEngine` 暴露唯讀 `ttsEngine` / `sttEngine`（`S6-3`）。
  - **`core/skin` 性別 URL 保護與協調器部分取代強化（Phase 3 — `O1`–`O5`、`N5`）**：
    - 新增 **`SkinModelUrlConfig`**（單一字串或 `{ female?, male? }` JSON 物件）與 `resolveSkinModelUrl()`；`skinEngine.setGender()` 補齊同性別早退、保護自訂單一模型 URL（含外部公開 Setter 與拖曳載入 `.vrm` 寫入）且僅於當前啟用模式實際 URL 變更時重載 Renderer（內部寫 `_live2dUrl` / `_vrmUrl` 不誤鎖預設 URL）。
    - **三引擎零例外預建性別交接＋衍生 Selector 零多餘生命週期（`O4-B`）**：全域 `options.gender` 不改動任何預建引擎，僅顯式 `brainGender` / `speechGender` / `skinGender` 對稱同步預建實例；`subscribers.ts` 4 段性別訂閱升級為 3 條 Pattern 3 衍生 Selector 訂閱＋相等性守衛，消除先鎖再改與原子批次更新之多餘生命週期。
    - **重點差異（`O3`）**：`setupToolsEngine` 區分工廠型與預建型——**工廠函式型 `customEngines.tools` 擁有回傳清單之完整控制權（不會把已過濾之 `initialTools` 強制塞回），僅預建實例自動補併缺少的 `initialTools`**（已同步強調於 `CustomEnginesConfig` JSDoc 與中英文 README）。
    - 補齊無 `subscribe` 之精簡 `customEngines.speech` 連動 `skinEngine.setIsSpeaking(true/false)`（`O1`）、SPA 重掛載 `WeakMap` 點擊委派去重（`O2`）、預建 `customEngines.i18n` 顯式 `options.locale` 同步（`O4-A`）、`core/ui/events.ts` 與 `core/ui/utils.ts` 全量 `assignPropertySafely` 凍結防護（`O5`），以及 `onAiProviderConnected` 1300ms 延遲模型名回退（`N5`）。
  - **示範後端 `/api/tts` 白名單補齊與 2026-12-23 上游斷線事件紀錄（`API-TTS`）**：
    - 2026-12-23 實測發現微軟非官方 Edge TTS WebSocket 端點對 `zh-TW-YunJheNeural` 會於約 3.3 秒後無音訊幀且未送出 `turn.end` 直接斷線回 502（另實測 `en-US-GuyNeural` 輸入中文回傳 0 bytes、`en-US-AndrewMultilingualNeural` 逾時，而 `zh-CN-YunxiNeural` / `zh-HK-WanLungNeural` / 三語男女聲皆正常）。
    - 於 `package/shared/api/tts.ts` 補齊三語男聲與 `zh-CN-YunxiNeural` 白名單，導出 **`createTtsHandler({ voiceFallbackMap, extraVoices })`**（預設 `voiceFallbackMap: {}` 保持通用範本中立不跨區替換，並支援 `TTS_VOICE_FALLBACK_MAP` JSON 環境變數執行期覆寫／設空字串停用）；DEMO 入口 `package/typescript/api/tts.ts` 顯式啟用 `{ 'zh-TW-YunJheNeural': 'zh-CN-YunxiNeural' }` 降級（並於降級時附 `X-TTS-Fallback-Voice` 標頭），同步調整 `package/shared/vite-api-plugin.ts` 優先載入專案自身 `api/*.ts` 確保本機 `yarn dev` 與 Vercel 線上 DEMO 行為一致。
  - **單元測試與跨引擎整合測試 Chain 11（Phase 4）**：補強 9 支子模組單元測試、更新 Chain 10D 並新增 **Chain 11（`11A`–`11E`）**，全套件 **44 / 44** 測試檔、**822 / 822** 案例全綠通過，ESM / CJS / IIFE / Plugins / `.d.ts` 全量建構通過。
