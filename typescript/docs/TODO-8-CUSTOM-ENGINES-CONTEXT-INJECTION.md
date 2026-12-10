# 📌 TODO 8：全 `customEngines` 工廠整合實例（`AiAvatarWidget`）補齊追蹤計畫
*(Full `customEngines` Factory Integration Context Injection Roadmap)*

> **文件狀態**：待後續評估與規劃 (Backlog / RFC)  
> **建立日期**：2026-12-03  
> **關聯核心**：`core/orchestrator/types.ts`、`core/orchestrator/engine-factory.ts`、`core/orchestrator/index.ts`、`core/speech/index.ts`  
> **前置關聯**：[`TODO-7-ORCHESTRATOR-AND-SHARED-CLEANUP.md`](./TODO-7-ORCHESTRATOR-AND-SHARED-CLEANUP.md)（階段四 4.2-1）  
> **命名規範**：[`API_NAMING_CONVENTIONS.md`](./API_NAMING_CONVENTIONS.md)（§2.2 `customEngines` 短 key 與 `<domain>Engine` 命名邊界）

---

## 🎯 一、背景與現況盤點

在 [`TODO-7`](./TODO-7-ORCHESTRATOR-AND-SHARED-CLEANUP.md) 階段四（4.2-1）檢視 `CustomEnginesConfig` 時，確認原本僅有 `customEngines.skin` 曾傳入非標準的 `{ stageEl, aiAvatarWidget, speechEngine }`，其餘引擎皆僅傳入各自的 `*EngineOptions` 而未提供整合實例（`AiAvatarWidget`）。

階段四已先行將 `createAvatarWidget()` 之後初始化的**四大核心引擎**統一補齊為對稱的雙參數簽名 `(engineOptions, widget)`；其餘 4 個因巢狀位置或初始化時序受限的子引擎插槽，則集中收錄於本文件待後續評估補回：

| `customEngines` 插槽 | 目前／階段四後之工廠傳參 | 整合實例 (`widget`) 狀態 | 後續處理歸屬 |
| :--- | :--- | :--- | :--- |
| **`brain`** | `(brainOptions, widget)` | ✅ 已於 TODO-7 階段四補齊 | — |
| **`speech`** | `(speechOptions, widget)` | ✅ 已於 TODO-7 階段四補齊 | — |
| **`tools`** | `(toolsOptions, widget)` | ✅ 已於 TODO-7 階段四補齊 | — |
| **`skin`** | `(skinOptions, widget)` | ✅ 已於 TODO-7 階段四補齊（`widget.speechEngine` 亦可由此存取） | — |
| **`tts`** | `(ttsOptions)`（由 `initSpeechEngine` 內部呼叫） | ⏳ 尚未傳入 `widget` | 本 TODO 8（項目 2.1） |
| **`stt`** | `(sttOptions)`（由 `initSpeechEngine` 內部呼叫） | ⏳ 尚未傳入 `widget` | 本 TODO 8（項目 2.1） |
| **`ui`** | `(container, stageEl, i18nEngine)`（早於 `createAvatarWidget`） | ⏳ 尚未傳入 `widget` / `rootStore` | 本 TODO 8（項目 2.2） |
| **`i18n`** | `(i18nOptions)`（最早初始化，早於 `rootStore` 與 `widget`） | ⏳ 尚未傳入 `widget` | 本 TODO 8（項目 2.3） |

---

## 📋 二、待後續補齊與評估項目

### 2.1 `customEngines.tts` 與 `customEngines.stt` 透傳 `widget`
- **現況原因**：[`core/orchestrator/engine-factory.ts`](file:///Users/parkerchen/Desktop/code/ai-avatar-bot/package/typescript/core/orchestrator/engine-factory.ts#L895-L898) 直接把 `customEngines.tts` / `customEngines.stt` 原樣轉交給 `initSpeechEngine(speechOptions)`，由 [`core/speech/index.ts`](file:///Users/parkerchen/Desktop/code/ai-avatar-bot/package/typescript/core/speech/index.ts#L416-L421)（TTS：L416–L421；STT：[L841–L846](file:///Users/parkerchen/Desktop/code/ai-avatar-bot/package/typescript/core/speech/index.ts#L841-L846)）呼叫，因此 `SpeechEngine` 內部不知曉 `AiAvatarWidget` 的存在。
- **可行補回方案**：
  - 維持 `core/speech` 獨立純淨（不引入 `AiAvatarWidget` 依賴）。
  - 於協調層 `setupSpeechEngine` 中，若 `customEngines.tts` / `customEngines.stt` 為函式，包一層薄轉接器 `(opts) => customTts(opts, widget)` / `(opts) => customStt(opts, widget)` 傳入 `speechOptions.customEngines`，即可在不污染 `SpeechEngine` 的前提下，讓 `CustomEnginesConfig.tts` 與 `CustomEnginesConfig.stt` 也對稱支援 `(options, widget)`。

### 2.2 `customEngines.ui` 存取 `rootStore` 或 `widget`
- **現況原因**：[`core/orchestrator/index.ts`](file:///Users/parkerchen/Desktop/code/ai-avatar-bot/package/typescript/core/orchestrator/index.ts#L66-L71) 在 `createAvatarWidget()` 之前呼叫 `setupUiEngine(...)`（實際於 [`core/orchestrator/engine-factory.ts`](file:///Users/parkerchen/Desktop/code/ai-avatar-bot/package/typescript/core/orchestrator/engine-factory.ts#L128-L165) L143 呼叫 `customUi(container, stageEl, i18nEngine)`），導致 Headless UI（如 Vue / React 客製介面）在初始化當下拿不到 `rootStore` 或 `widget`。
- **可行補回方案（待討論擇一）**：
  - **選項 A（低風險）**：將 `rootStore` 作為第 4 個選填參數傳入：`customEngines.ui(container, stageEl, i18nEngine, rootStore)`，讓 Headless UI 初始化當下即可訂閱 `isMinimal`、`avatarMode`、`aiProviderStatus` 等全域狀態。
  - **選項 B（完整整合）**：調整 `initAvatarBot` 時序（因為 `createAvatarWidget` 原本就透過延遲函式 `getUiDom: () => uiDom` 存取 UI，且 `setupStoreSubscribers` 緊接在 `uiDom` 就緒後執行），評估先建立 `aiAvatarWidget` 再初始化 `uiDom`，使 `customEngines.ui` 也能直接拿到 `widget`（需謹慎檢查 `createAvatarWidget` 內是否會在建構瞬間同步讀 `getUiDom()`）。

### 2.3 `customEngines.i18n` 時序邊界確認
- **現況原因**：`i18nEngine` 必須最先初始化，才能提供 `i18nEngine.locale` 給 `normalizeOptions` 建立 `rootStore` 與後續 `ui`、`widget`。
- **評估方向**：
  - 多數自訂 i18n（如橋接 `vue-i18n`、`i18next`）本質上是純翻譯層，未必需要反向依賴 `widget`；
  - 若後續確實有需求，可評估透過選填第二參數傳入延遲上下文 `{ getWidget: () => AiAvatarWidget | null }` 或留待有真實使用案例時再擴充，避免過度設計。

---

## 🚀 三、後續驗收清單 (Checklist)

- [ ] 確認 `customEngines.tts` / `customEngines.stt` 於 `setupSpeechEngine` 以薄轉接器對稱傳入 `(options, widget)`，並更新 `CustomEnginesConfig` 型別與單元測試。
- [ ] 拍板 `customEngines.ui` 採選項 A（傳 `rootStore`）或選項 B（調整時序傳 `widget`），並補齊 Headless UI 單元測試。
- [ ] 確認 `customEngines.i18n` 是否維持純 `(options: I18nEngineOptions)` 或補延遲上下文。
- [ ] 同步更新 `package/typescript/README.md`、`README_ZH.md` 的 `CustomEnginesConfig` 完整簽名對照表。
