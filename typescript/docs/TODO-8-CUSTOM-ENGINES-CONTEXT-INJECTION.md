# 📌 TODO 8：全 `customEngines` 工廠整合實例（`AiAvatarWidget`）補齊追蹤計畫
*(Full `customEngines` Factory Integration Context Injection Roadmap)*

> **文件狀態**：✅ 已完成（2026-12-11 全 8 個插槽落地並通過全量測試）  
> **建立日期**：2026-12-03  
> **完成日期**：2026-12-11  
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
| **`tts`** | `(ttsOptions, widget)`（由協調層 `setupSpeechEngine` 薄轉接） | ✅ 已於 TODO-8（2.1）補齊 | — |
| **`stt`** | `(sttOptions, widget)`（由協調層 `setupSpeechEngine` 薄轉接） | ✅ 已於 TODO-8（2.1）補齊 | — |
| **`ui`** | `(container, stageEl, i18nEngine, widget)`（調整 `initAvatarBot` 時序，相容 3 參數工廠） | ✅ 已於 TODO-8（2.2 選項 B）補齊 | — |
| **`i18n`** | `(i18nOptions, context?: CustomI18nContext)`（`context.getWidget()` 延遲取得） | ✅ 已於 TODO-8（2.3）補齊 | — |

---

## 📋 二、待後續補齊與評估項目

### 2.1 `customEngines.tts` 與 `customEngines.stt` 透傳 `widget`（✅ 已完成）
- **落地實作**：維持 `core/speech` 獨立純淨不依賴 `AiAvatarWidget`；於 [`core/orchestrator/engine-factory.ts#L933-L945`](file:///Users/parkerchen/Desktop/code/ai-avatar-bot/package/typescript/core/orchestrator/engine-factory.ts#L933-L945) 的 `setupSpeechEngine` 中，對函式型 `customEngines.tts` / `customEngines.stt` 包裝薄轉接器 `(opts) => customFactory(opts, widget)` 傳入 `speechOptions.customEngines`，使 `tts` / `stt` 工廠與四大核心引擎對稱支援 `(options, widget)`。

### 2.2 `customEngines.ui` 存取 `widget`（✅ 已完成 — 採選項 B）
- **落地實作**：經確認 `createAvatarWidget()` 建構當下不執行同步 `getUiDom()` 讀取，於 [`core/orchestrator/index.ts#L125-L143`](file:///Users/parkerchen/Desktop/code/ai-avatar-bot/package/typescript/core/orchestrator/index.ts#L125-L143) 將 `createAvatarWidget()` 移至 `await setupUiEngine(...)` 之前（`setupStoreSubscribers` 維持在 `setupUiEngine` 之後），並於 [`core/orchestrator/engine-factory.ts#L160-L199`](file:///Users/parkerchen/Desktop/code/ai-avatar-bot/package/typescript/core/orchestrator/engine-factory.ts#L160-L199) 呼叫 `customUi(container, stageEl, i18nEngine, widget)`，讓 Headless UI 在初始化當下即可訂閱 `widget.store`、呼叫 `widget.handleUser`，並對既有 3 參數工廠維持 100% 向下相容。

### 2.3 `customEngines.i18n` 延遲上下文補齊（✅ 已完成）
- **落地實作**：新增並導出 `CustomI18nContext`（`{ getWidget: () => AiAvatarWidget | null }`），於 [`core/orchestrator/index.ts#L51-L58`](file:///Users/parkerchen/Desktop/code/ai-avatar-bot/package/typescript/core/orchestrator/index.ts#L51-L58)、[`core/orchestrator/engine-factory.ts#L106-L157`](file:///Users/parkerchen/Desktop/code/ai-avatar-bot/package/typescript/core/orchestrator/engine-factory.ts#L106-L157) 及 [`core/orchestrator/options.ts`](file:///Users/parkerchen/Desktop/code/ai-avatar-bot/package/typescript/core/orchestrator/options.ts) 同步傳入第二參數 `context`：建構初期 `getWidget()` 回傳 `null`，待初始化完成後於事件或呼叫期即可取得完整 `AiAvatarWidget` 實例。

---

## 🚀 三、驗收清單 (Checklist — ✅ 全數完成)

- [x] 確認 `customEngines.tts` / `customEngines.stt` 於 `setupSpeechEngine` 以薄轉接器對稱傳入 `(options, widget)`，並更新 `CustomEnginesConfig` 型別與單元測試。
- [x] 拍板 `customEngines.ui` 採選項 B（調整時序於第 4 參數傳入 `widget`），並補齊 Headless UI 單元與整合測試。
- [x] 拍板 `customEngines.i18n` 補上選填第二參數 `CustomI18nContext`（`{ getWidget }`），並補齊單元與整合測試。
- [x] 同步更新 `package/typescript/README.md`、`README_ZH.md` 的 `CustomEnginesConfig` 完整簽名對照表。
