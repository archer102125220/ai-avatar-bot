# 📌 TODO 4：語音引擎跨領域狀態解耦與動態收集規格書
*(Domain-Neutral Speech Engine Decoupling & Dynamic Registry Specification)*

> **文件狀態**：草案與動態更新中 (Living Document / RFC)  
> **建立日期**：2026-11-08  
> **對應追蹤**：`package/typescript/README_ZH.md` 🗺️ 未來架構演進待辦事項（TODO 4）  
> **關聯核心**：`package/typescript/core/speech/`、`package/typescript/core/orchestrator/`、`package/typescript/core/tools/`、`package/typescript/core/ui/`、`package/typescript/core/i18n/`  
> **關聯前期**：[`docs/API_NAMING_CONVENTIONS.md`](./API_NAMING_CONVENTIONS.md)、[`docs/TODO-1-DOMAIN-NEUTRAL-BRAIN-DECOUPLING.md`](file:///Users/parkerchen/Desktop/code/ai-avatar-bot/package/typescript/docs/TODO-1-DOMAIN-NEUTRAL-BRAIN-DECOUPLING.md)、[`docs/TODO-5-UI-ENGINE-REACTIVE-STORE-DECOUPLING.md`](file:///Users/parkerchen/Desktop/code/ai-avatar-bot/package/typescript/docs/TODO-5-UI-ENGINE-REACTIVE-STORE-DECOUPLING.md)、[`docs/TODO-6-I18N-DICTIONARY-SSOT-AND-LOCALE-SYNC.md`](file:///Users/parkerchen/Desktop/code/ai-avatar-bot/package/typescript/docs/TODO-6-I18N-DICTIONARY-SSOT-AND-LOCALE-SYNC.md)、[`docs/TODO-7-ORCHESTRATOR-AND-SHARED-CLEANUP.md`](file:///Users/parkerchen/Desktop/code/ai-avatar-bot/package/typescript/docs/TODO-7-ORCHESTRATOR-AND-SHARED-CLEANUP.md)

---

## 🎯 一、背景與重構目標 (Background & Objective)

### 1.1 現況痛點 (Current Problem)
目前在 `package/typescript/core/speech/` 中，語音引擎直接承襲了來自 `origin` 單體前端架構的跨領域雜質：
1. **大腦推論生命週期洩漏**：`SpeechEngineState.isProcessing` 直接由大腦推論流程強制修改，並由 STT 用來判斷化身是否正在思考。
2. **UI 氣泡與字幕狀態硬塞**：`SpeechEngineState.spokenDisplayText` 與內部 6 秒計時器（`spokenDisplayTextTimer`）負責關閉 DOM 氣泡，音訊引擎直接掌管了 UI 表現層。
3. **副作用賦值反模式**：全專案多處透過 `speechEngine.spokenAudioText = '...'` 賦值引發 store 監聽來觸發語音播放（這正好是大腦 `onSpokenAudioPlayNow` / `onSpokenAudioTextChange` 的接收端）。
4. **化身互動防抖滲透**：`SpeechEngine.onTapTimer` 與 `triggerTap()` 負責化身點擊防抖與轉發，把點擊業務邏輯塞進了語音核心。
5. ~~**全域開關名稱非標準化**：`convoOn`（口語縮寫）與 `ttsMuted`（前綴不一致）。~~ *(已於 `TODO-7` 階段六 Phase 6B 正名為 `isContinuousSession` 與 `isMuted` ✅)*

### 1.2 治理策略：分層治理與動態收集 (Two-Tier Governance)
若現在直接對全專案的上述項目進行硬性切除，將一次波及 15+ 個管線與 UI 檔案，造成巨大的爆炸半徑。因此我們比照先前大腦重構的成功模式：
* **語音內部純淨化（Tier 1 先行處理）**：死碼與無用私有狀態清理（`container`、`STTEngineState` 之 `spokenDisplayText` / `lastRestart` / `speechStartTime`、`tts.ts` 內部 5 個死屬性、`index.ts` 內部 `_speechQueue` / `_speechBuffer` / `_speechEndedFlag`）、實例方法 `drainSentences` 標註 `@deprecated`、STT/TTS 內部現代化與快取修復（`preloadAudio`、`playbackRate`、`consecutiveNoSpeechCount`、`onSpeakStart(text)` 參數補齊、`CustomEnginesConfig.speech` 注入驗證）。
* **跨領域強耦合項目（本 TODO 4 封存追蹤）**：建立**「跨引擎動態收集看板」**，在後續依序重構工具（Tools）、國際化（I18n）、UI 與互動層時，邊處理邊收集真實邊界規格，最後於協調層（Orchestrator）一口氣乾淨收網！

---

## 📋 二、跨引擎動態收集看板 (Cross-Engine Dynamic Coupling Registry)

> 💡 **使用說明**：當您在整理 `ToolsEngine`、`I18nEngine`、`UiEngine` 與 `Interaction` 的型別與參數時，凡是有發現和語音相關的隱性依賴或具體規格，請直接將條目追加在此區。

### 發現與收集清單：

- [x] **耦合項 01（ToolsEngine 發音回呼與持續對話狀態中立化）**：
  * **現狀**：[`core/tools/index.ts`](file:///Users/parkerchen/Desktop/code/ai-avatar-bot/package/typescript/core/tools/index.ts) 內共有 9 處直接呼叫 `toolsEngine.onSpokenAudioPlayNow`（L228 缺少必填參數提示、L261 取消補填參數、L295 參數驗證失敗重試提示、L357 提供多工具候選清單、L395 取消候選清單、L444 候選序號無法辨識重試提示、L597 詢問工具執行確認、L895 取消待確認工具、L970 工具執行結果朗讀），且 L891 透過 `options.isConvoOn()`（對應 [`core/tools/types.ts`](file:///Users/parkerchen/Desktop/code/ai-avatar-bot/package/typescript/core/tools/types.ts#L377) 與 [`core/orchestrator/engine-factory.ts`](file:///Users/parkerchen/Desktop/code/ai-avatar-bot/package/typescript/core/orchestrator/engine-factory.ts#L1677)）讀取 `speechEngine.isContinuousSession` 來判斷取消時是否發聲（但 L261 與 L395 同為取消卻未檢查 `isConvoOn`）。
  * **已收集規格**：於 `ToolsEngineOptions` 引入領域中立回呼 `onNoticeMessage?: (text: string, options?: ToolNoticeOptions) => void`（於 `v1.0.0` 正式版前直接移除舊名 `onSpokenAudioPlayNow`，不留過渡別名），其中 `ToolNoticeOptions` 攜帶 `{ phase?: 'input_prompt' | 'input_retry' | 'choice_offer' | 'choice_retry' | 'confirm_offer' | 'cancel' | 'result'; onlyInContinuousSession?: boolean }`，並自 `ToolsEngine` 移除對語音狀態 `isConvoOn` 的感知；改由協調層（`engine-factory.ts`）統一依 `speechEngine.isContinuousSession` 與 `speechEngine.isMuted` 決定是否調用 `speechEngine.speak(text)`。
  * **收集進度**：✅ 已於盤點 ToolsEngine 時完成規格收集（待協調層與跨引擎收網時實作）。

- [x] **耦合項 02（I18nEngine 多語系字典、死鍵合一與語系切換三重觸發解耦 — 詳見 [`TODO-6`](./TODO-6-I18N-DICTIONARY-SSOT-AND-LOCALE-SYNC.md)）**：
  * **現狀**：
    1. **`DEFAULT_STT_MESSAGES` 與 `core/i18n/locales/*.ts` 的 `speech.*` 雙軌字典分裂（8 個死鍵 + 4 個未入庫硬編碼字串）**：
       - [`core/i18n/locales/`](file:///Users/parkerchen/Desktop/code/ai-avatar-bot/package/typescript/core/i18n/locales/zh-TW.ts#L44-L52) 四語系字典中雖已定義 9 個 `speech.*` 鍵，但除了 `speech.sessionEnded` 被 [`core/ui/events.ts`](file:///Users/parkerchen/Desktop/code/ai-avatar-bot/package/typescript/core/ui/events.ts#L82) 讀取外，其餘 8 個鍵（`speech.unsupported`、`speech.micError`、`speech.startFailed`、`speech.listening`、`speech.permissionDenied`、`speech.noSpeech`、`speech.bgStop`、`speech.noSpeechAbort`）在全專案 **0 次引用**！
       - [`core/speech/stt.ts`](file:///Users/parkerchen/Desktop/code/ai-avatar-bot/package/typescript/core/speech/stt.ts#L48-L139) 另行硬編碼了一份完全重複的 `DEFAULT_STT_MESSAGES` 與 `getSttMessage()`，且多出一個未收錄於 `locales/*.ts` 的 `requestPermission`（`'正在取得麥克風權限…'`）；此外 [`core/speech/index.ts`](file:///Users/parkerchen/Desktop/code/ai-avatar-bot/package/typescript/core/speech/index.ts) 還硬編碼了 L638 `'已停止回答，請繼續說…'`（`interruptForVoice`）、L829 `'你：' + text + '…'`（STT 暫時預覽，未復用 `brain.userPrefix`）與 L832 `'正在辨識：' + text`。這導致開發者透過 `i18nMessages` 覆寫 `speech.*` 時，STT 引擎完全不會生效。
    2. **`SpeechEngine.setLocale()` 語言標籤硬編碼與頂層 `onLocaleChange` 三重觸發衝突**：
       - [`core/speech/index.ts`](file:///Users/parkerchen/Desktop/code/ai-avatar-bot/package/typescript/core/speech/index.ts#L709-L727) 在 `setLocale(locale)` 內硬編碼了 `'英文 (English)'`、`shortLabel = 'English'` 等標籤並觸發 `emitLanguageChange(locale, label, shortLabel)`，與 [`core/i18n/constants.ts`](file:///Users/parkerchen/Desktop/code/ai-avatar-bot/package/typescript/core/i18n/constants.ts#L24-L29) 的 `LOCALE_LABELS`（`{ label: 'English (US)', shortLabel: 'EN' }`）互相衝突（註：`locales/*.ts` 中重複的 `'ui.lang.buttonText'` 已於 I18n Tier 1 移除）。
       - 當呼叫 `i18nEngine.setLocale()` 時，[`core/orchestrator/subscribers.ts`](file:///Users/parkerchen/Desktop/code/ai-avatar-bot/package/typescript/core/orchestrator/subscribers.ts#L492-L540) 先執行 `rootStore.setState({ locale })`（觸發 `setupStoreSubscribers` L371–L381 呼叫第 1 次 `speechEngine.setLocale` ➔ 經 `engine-factory.ts` `speechOptions.onLanguageChange` 派發第 1 次 `onLocaleChange`），接著 L500 又手動呼叫第 2 次 `speechEngine.setLocale`（派發第 2 次），最後 L532–L539 又直接觸發第 3 次 `options.onLocaleChange`！導致單次語系切換會連續觸發 **3 次** 頂層 `onLocaleChange`（原舊名 `onLanguageChanged` 已於階段二正名），且前兩次與第三次的 `label` / `shortLabel` 參數值完全不同。
    3. **點擊化身問候語 `greeting.*` 未接線（3 個死鍵）**：
       - `core/i18n/locales/*.ts` 定義了 `greeting.default`、`greeting.companion`、`greeting.assistant`，但 [`core/orchestrator/interaction.ts`](file:///Users/parkerchen/Desktop/code/ai-avatar-bot/package/typescript/core/orchestrator/interaction.ts#L74-L181) 卻以 `if (/en/i.test(currentLocale))` 硬編碼四語系問候語，未接入 `i18nEngine`。
    4. **工具引擎硬編碼字串**：[`core/tools/index.ts`](file:///Users/parkerchen/Desktop/code/ai-avatar-bot/package/typescript/core/tools/index.ts) 內部硬編碼了 16+ 處繁體中文提示字串與語音意圖正則（如 L178 參數詢問、L250/L373/L924/L929 確認與取消正則 `/^(取消|不要|算了|cancel)$/i`、L406–L411 候選序號正則 `/(?:第一|1|一)/`、L254/L386/L437/L492/L582/L610/L678/L736/L820/L878/L881/L944 狀態文字），且 [`core/tools/validator.ts`](file:///Users/parkerchen/Desktop/code/ai-avatar-bot/package/typescript/core/tools/validator.ts#L160-L249) 內部硬編碼了 11 處繁體中文驗證錯誤訊息（如 `'必須是整數'`、`'為必填'` 等），目前完全未接入 `i18nEngine`。
  * **已收集規格**：
    1. **語音引擎移除語言標籤推導與 `onLanguageChange` 回呼**：語音引擎僅負責將 `locale` 同步給 STT (`recognition.lang`) 與 TTS (`loadVoice` / `localeVoice`)，自 `SpeechEngine` 移除硬編碼語言名稱與 `onLanguageChange` / `onLanguageChanged`；語系變更事件與按鈕標籤統一由 `I18nEngine` / `Orchestrator` 單一來源派發，並消除 `subscribers.ts` 中 `speechEngine.setLocale` 的重複呼叫。
    2. **收斂 `speech.*` 單一事實來源（SSOT）**：將 `speech.requestPermission`、`speech.interrupted`（`'已停止回答，請繼續說…'`）、`speech.recognizing`（`'正在辨識：{text}'`）補齊至 `core/i18n/locales/*.ts`，讓 `stt.ts` 與 `speech/index.ts` 直接對接 `i18nEngine`（或共用 `DEFAULT_I18N_MESSAGES` fallback），徹底廢除重複的 `DEFAULT_STT_MESSAGES`。
    3. **接通 `greeting.*` 與抽離 `tools.*` 字典**：將 `interaction.ts` 的預設問候語改由 `i18nEngine.t('greeting.*')` 讀取，並將 `ToolsEngine` 的互動提示與驗證錯誤納入 `i18nEngine` 的 `tools.*` 命名空間。
  * **收集進度**：✅ 已於盤點 I18nEngine 時完成全量死鍵與衝突規格收集（完整追蹤清單請見 [`docs/TODO-6-I18N-DICTIONARY-SSOT-AND-LOCALE-SYNC.md`](./TODO-6-I18N-DICTIONARY-SSOT-AND-LOCALE-SYNC.md)）。

- [x] **耦合項 03（大腦雙軌 Store 歸位與 UI 模組氣泡字幕/6 秒定時器解耦）**：
  * **現狀**：
    1. 當初為了區分大腦「思考過程不發聲（僅顯示文字）」與「回答朗讀發聲」，在 `SpeechEngine` 內設計了 `spokenDisplayText`（搭配 6 秒計時器 `spokenDisplayTextTimer`）與 `spokenAudioText`，導致大腦為了顯示不發聲的思考文字與靜音串流，反而必須繞道寫入 `SpeechEngine`。
    2. **UI 控制提示借道語音引擎**：UI 控制項點擊回饋（[`core/ui/events.ts`](file:///Users/parkerchen/Desktop/code/ai-avatar-bot/package/typescript/core/ui/events.ts#L133) 靜音切換、L157 語速調整、L184 語言切換、L226 清除歷史、L257–L285 大腦狀態）及 [`core/ui/history.ts`](file:///Users/parkerchen/Desktop/code/ai-avatar-bot/package/typescript/core/ui/history.ts#L238) 複製回答成功時，過去皆直接賦值 `speechEngine.spokenDisplayText = ...` 來觸發 6 秒氣泡（現已遷移為 `uiDom.toast()`）。
  * **已拍板規格（大腦雙軌分流 + UI Store 終端匯流）**：
    1. **大腦雙軌 Store 源頭分流（TODO 1 對齊）**：於 `BrainStoreState` 建立 **`displayText`**（視覺顯示軌，供 `UIEngine` 監聽，含思考提示與串流文字）與 **`spokenText`**（語音發聲軌，供 `SpeechEngine` 監聽，僅含需朗讀之完句）。
    2. **UI 引擎獨立 Store 化（TODO 5 對齊）**：UI 模組引入 `createBaseStore<UiEngineState>`，自主管理 `bubbleText`、`isBubbleVisible` 與專屬的 6 秒 `bubbleTimer`（匯流大腦 `displayText`、STT 預覽與 UI 自身 `toast()`）。
    3. **語音引擎徹底移除視覺狀態**：在正式版 `v1.0.0` 前，自 `SpeechEngine` 徹底刪除 `spokenDisplayText`、`spokenDisplayTextTimer`、`onSpokenDisplayTextChange` 與 `onSpokenDisplayTextTimeout`（不留過渡期相容代理），讓語音核心 100% 回歸純粹的 STT / TTS 音訊職能。
  * **收集進度**：✅ UI 端已率先落實 `createUiStore()`、6 秒 `bubbleTimer` 與 `uiDom.toast()`（`events.ts` 與 `history.ts` 已徹底脫離 `speechEngine.spokenDisplayText`）；大腦雙軌分流與自 `SpeechEngine` 移除 `spokenDisplayText` 待協調層收網時實作。

- [x] **耦合項 04（Interaction 與 UI 化身點擊防抖移出）**：
  * **現狀**：
    1. [`core/orchestrator/interaction.ts#L43-L52`](file:///Users/parkerchen/Desktop/code/ai-avatar-bot/package/typescript/core/orchestrator/interaction.ts#L43-L52) 使用 `speechEngine.onTapTimer = true`（已改以 `assignPropertySafely` 防呆）進行點擊化身手勢與發聲的防抖。
    2. [`core/orchestrator/widget.ts#L272-L277`](file:///Users/parkerchen/Desktop/code/ai-avatar-bot/package/typescript/core/orchestrator/widget.ts#L272-L277)（`widget.tap()`）與 [`core/orchestrator/engine-factory.ts#L1961-L2015`](file:///Users/parkerchen/Desktop/code/ai-avatar-bot/package/typescript/core/orchestrator/engine-factory.ts#L1961-L2015)（`onModelChangeEnd` 的 `hit` / `pointerdown`）目前仍依賴 `speechEngine.triggerTap()`；當使用者以僅符合 `validateSpeechEngine()` 最小契約（無 `triggerTap`）的 `customEngines.speech` 部分取代時，點擊化身會空轉（2026-12-17 覆檢確認直接歸入本 TODO 收網，不寫過渡碼）。
    3. 盤點 `core/ui` 時確認：[`core/ui/types.ts`](file:///Users/parkerchen/Desktop/code/ai-avatar-bot/package/typescript/core/ui/types.ts)（`UiDom.onTapTimer: boolean`）與 [`core/ui/dom.ts`](file:///Users/parkerchen/Desktop/code/ai-avatar-bot/package/typescript/core/ui/dom.ts)（`onTapTimer: false`）全專案無任何讀寫引用，為 100% 死程式碼（已於 UI Tier 1 移除）。
  * **已收集規格**：收網時將化身點擊防抖收斂至 `interaction.ts` 自建閉包變數，從 `SpeechEngine` 徹底移除 `onTapTimer` 與 `triggerTap()`；`widget.ts` 的 `widget.tap()` 改直接呼叫 `onTapAvatar()`，`engine-factory.ts` 的 `onModelChangeEnd` 移除對 `speechEngine.triggerTap()` 依賴改一律呼叫 `widget.tap()`。
  * **收集進度**：✅ 已移除 `UiDom.onTapTimer` 死屬性；其餘 `SpeechEngine.onTapTimer` / `triggerTap()`、`widget.tap()` 與 `onModelChangeEnd` 切斷作業排定於本 TODO 收網時一次落地。

- [x] **耦合項 05（BrainEngine 發聲軌監聽與副作用賦值徹底消除）**：
  * **現狀**：目前協調器仍有 4 處透過 `speechEngine.spokenAudioText = text` 賦值（內部轉為 `spokenAudioState`；已全面以 `assignPropertySafely` 防爆）來觸發發聲：[`core/orchestrator/interaction.ts#L198`](file:///Users/parkerchen/Desktop/code/ai-avatar-bot/package/typescript/core/orchestrator/interaction.ts#L198)（點擊問候語）、[`core/orchestrator/pipeline-user.ts#L98`](file:///Users/parkerchen/Desktop/code/ai-avatar-bot/package/typescript/core/orchestrator/pipeline-user.ts#L98)（清除記憶回覆）、[`core/orchestrator/engine-factory.ts#L617`](file:///Users/parkerchen/Desktop/code/ai-avatar-bot/package/typescript/core/orchestrator/engine-factory.ts#L617)（WebLLM 載入完成提示）與 [`core/orchestrator/engine-factory.ts#L942`](file:///Users/parkerchen/Desktop/code/ai-avatar-bot/package/typescript/core/orchestrator/engine-factory.ts#L942)（`onSpokenAudioTextChange` 橋接）；若使用僅實作 `speak()` 的最小契約 `customEngines.speech`，這些賦值將不會觸發發聲（2026-12-17 覆檢確認不加過渡碼，直接歸入本 TODO 一次改完）。
  * **已拍板規格**：與大腦 TODO 1 雙軌 Store 鏡像對齊。當大腦更新發聲軌 `spokenText`（觸發 `onSpokenTextChange(text)`）或上述 4 處需要發聲時，Orchestrator 統一改為直接執行 `speechEngine.speak(text)`，並自 `SpeechEngine` 徹底移除 `spokenAudioText` 與 `spokenAudioState`。
  * **收集進度**：✅ 已與 TODO 1 & TODO 5 完成雙軌規格對齊，待協調層整合時一併收網。

- [x] **耦合項 06（RootStore / Widget 全域開關名稱收斂 — 已完成 ✅）**：
  * **完成狀態**：已於 [`TODO-7` 階段六 (Phase 6B)](./TODO-7-ORCHESTRATOR-AND-SHARED-CLEANUP.md) 全數完成——`SpeechEngine`、`UiMicState`、`VoiceStatusOptions`、`MicStateOptions` 與協調器事件參數全面正名為 **`isContinuousSession`**（搭配 `STTEngineOptions.getContinuousSession`）與 **`isMuted`**；全專案 `core/speech` 16 處 `@deprecated` 舊別名已全數清倉（僅 `ToolsEngineOptions.isConvoOn` 依邊界守衛留待耦合項 01 移除，`engine-factory.ts` 端改讀 `speechEngine?.isContinuousSession`）✅。
  * **收集進度**：✅ 已實作並通過全量測試與零殘留掃描。

- [x] **耦合項 07（串流管線 `drainSentences` 純函式化與實例轉發方法移除 — 已完成 ✅）**：
  * **完成狀態**：已於 [`TODO-7` 階段四 (4.4)](./TODO-7-ORCHESTRATOR-AND-SHARED-CLEANUP.md) 完成——移除 `StreamSpeechState.buf` 雙緩衝、`pipeline-stream.ts` 5 處全面改為直接呼叫頂層純函式 `import { drainSentences } from '@/core/speech'`，並自 `SpeechEngine` 介面與實例徹底移除 `@deprecated drainSentences` 方法，同時更新 `pipeline.test.ts` 與 `speech-index.test.ts` ✅。
  * **附帶完成（動態性別／語系 Neural TTS 音色同步、獨立推導、三引擎 `gender` 統一、單邊 `tts`/`stt` 補強與第五輪強化 ✅）**：配合 [`TODO-7` 階段四 (4.7 & 4.8)](./TODO-7-ORCHESTRATOR-AND-SHARED-CLEANUP.md) 與 2026-12-15 / 2026-12-18 / 2026-12-22 / 2026-12-24 覆檢，擴充 `localeVoice(locale?, gender?)` 支援四語系男女音色、修復 `tts.setGender` / `tts.setLocale` 與 `speechEngine.neuralVoice` 同步、於 `normalizeOptions` 與獨立 `initDefaultTTSEngine()` / `initSpeechEngine()` 自動推導初始音色、補齊無 `subscribe` 之自訂 TTS 透過回呼同步 `isSpeaking`、移除歷史 `SpeechEngineOptions.getGender` 使三引擎統一採 `gender?: Gender`、防護精簡 `customEngines.tts` 的 `getState()?.speakSeq` 避免 `NaN`、並於 `subscribers.ts` 補齊切回無專屬 `voice` 模式時的原語音自動還原機制；第四輪覆檢（2026-12-22）補齊單邊替換 `tts`/`stt` 強化（`T1`–`T4`）、`assignPropertySafely` 全量凍結防爆（`P2`）與 `beginSpeech() === 0` 哨兵（`P5`）；第五輪覆檢（2026-12-24）進一步完成：
    1. `S1`–`S6` / `N1`–`N4`：空 `ttsEndpoint: ''` 純瀏覽器模式免發 `fetch`、動態 `ttsEndpoint` 重置 `neuralDisabled`、串流 `assistantSpeechStartedAt` Barge-in 防回音修正、`STTEngine.locale` / `SpeechEngine.locale` / `SpeechEngine.gender` 收緊為 `readonly`、三層同構 `NeuralVoiceConfig`＋`ttsFetchAudio`/`ttsPlaybackRate`/`isMuted`、自訂語系 `loadVoice` 動態匹配、`tts.ts`/`stt.ts` 執行期回呼 `get/set` 與 `initSpeechEngine` `WeakMap` 防重複自動回呼串接＋極簡預建 TTS `subscribe('isSpeaking')` 保底、`SpeechEngine` 暴露唯讀 `ttsEngine`/`sttEngine`、`drainSentences` 收斂為 `{ sentenceBuffer: string }` 移除舊欄位 `buf?`、清理重複 export 與收斂 `LOCALE_MAP` SSOT（全數納入整合測試 Chain 11）。
    2. **示範後端 `/api/tts` 上游事件紀錄（2026-12-23）**：微軟非官方 Edge TTS 對 `zh-TW-YunJheNeural` 連線約 3.3 秒後無音訊幀與 `turn.end` 直接斷線回 502（另實測 `en-US-GuyNeural` 輸入中文回傳 0 bytes、`en-US-AndrewMultilingualNeural` 逾時）。已於 [`package/shared/api/tts.ts`](file:///Users/parkerchen/Desktop/code/ai-avatar-bot/package/shared/api/tts.ts) 補齊三語男聲與 `zh-CN-YunxiNeural` 白名單並導出可配置 `createTtsHandler({ voiceFallbackMap, extraVoices })`（預設 `{}` 中立不跨區替換，支援 `TTS_VOICE_FALLBACK_MAP` 環境變數），並於 DEMO 入口 [`package/typescript/api/tts.ts`](file:///Users/parkerchen/Desktop/code/ai-avatar-bot/package/typescript/api/tts.ts) 顯式啟用 `zh-TW-YunJheNeural -> zh-CN-YunxiNeural` 降級。
  * **收集進度**：✅ 已實作並全數通過單元測試與型別檢查。

- [x] **耦合項 08（UI 與頂層 `AvatarBotOptions` 語音新舊別名全面收斂 — 已完成 ✅）**：
  * **完成狀態**：
    1. ~~`speechEngine.ttsRate` / `noSpeechRuns`~~ ➔ 已遷移為 `playbackRate` / `consecutiveNoSpeechCount`，並於 Phase 6B 徹底清除 `@deprecated` 舊別名 ✅。
    2. ~~`convoOn` / `ttsMuted`~~ ➔ 已於 [`TODO-7` 階段六 (Phase 6B)](./TODO-7-ORCHESTRATOR-AND-SHARED-CLEANUP.md) 在 `core/speech`、`core/ui`（`events.ts`、`history.ts`、`dom.ts`、`store.ts`、`types.ts`）與 `core/orchestrator` 全面收斂為 **`isContinuousSession`** 與 **`isMuted`** ✅。
    3. ~~舊語音回呼名稱（`onSpeakingEnd`、`onMicStateChanged`、`onVoiceStatusChanged`、`onLanguageChanged`）~~ ➔ 已於階段二確立模式 A 三段式生命週期（`onSpeakStart` ➔ `onSpeaking` ➔ `onSpeakEnd`）並正名為 `onMicStateChange`、`onVoiceStatusChange`、`onLocaleChange`，且已於 Phase 6B 徹底清除 16 處 `@deprecated` 舊別名 ✅。
  * **收集進度**：✅ 已全數實作完成。

---

## 🏗️ 三、受影響之跨引擎依賴矩陣 (Cross-Engine Dependency Matrix)

在後續模組重構與協調層接網時，請依下列「大腦雙軌分流 + UI 終端匯流」架構進行對齊：

```mermaid
flowchart TD
    subgraph Brain ["🧠 大腦引擎 (core/brain) - TODO 1"]
        B_DISPLAY["Store 軌道 1：displayText<br>(含思考提示 '讓我想想…' / 串流逐字 / 完整回答)"]
        B_SPEECH["Store 軌道 2：spokenText<br>(僅含需發聲朗讀之回答，思考時靜默)"]
    end

    subgraph Tools ["🛠️ 工具引擎 (core/tools)"]
        TL1["輸出中立回呼：onNoticeMessage(text)"]
    end

    subgraph Speech ["🔊 語音引擎 (core/speech) - TODO 4"]
        SP1["核心發聲：speak(text) / pushSpeech()"]
        SP2["口型計算：computeMouth() 0~1"]
        SP3["STT 語音辨識預覽事件"]
    end

    subgraph Skin ["🎭 外觀引擎 (core/skin)"]
        SK1["每幀調用 computeMouth() 計算嘴型 Viseme"]
        SK2["監聽 isSpeaking 驅動 talking 動作池"]
    end

    subgraph UI ["🎨 介面引擎 (core/ui) - TODO 5"]
        UI1["UiEngineStore (bubbleText + 6s 計時器)<br>匯流：大腦 displayText / STT 預覽 / UI Toast"]
        UI2["控制 isContinuousSession 與 isMuted 開關"]
    end

    subgraph Orchestrator ["🎛️ 協調層 (core/orchestrator) - 終點收網"]
        OC1["監聽大腦 displayText ➔ 更新 UI bubbleText"]
        OC2["監聽大腦 spokenText ➔ 轉發 speech.speak()"]
        OC3["接管工具 onNoticeMessage ➔ 分發 UI 與 Speech"]
        OC4["獨立管理化身點擊防抖 & assistantActive"]
    end

    B_DISPLAY ===>|"1. 視覺軌 (靜音亦正常跳字)"| OC1
    B_SPEECH ===>|"2. 發聲軌"| OC2
    Tools -->|onNoticeMessage| OC3
    OC1 -->|寫入 bubbleText| UI1
    OC2 -->|speak(text)| SP1
    OC3 --> UI1
    OC3 --> SP1
    SP1 -->|computeMouth() / isSpeaking| Skin
    SP3 -->|使用者語音預覽 '你：…'| UI1
```

---

## 🛡️ 四、終極純淨目標介面預覽 (Target Clean Architecture Interface)

當所有後續引擎整理完畢、協調層統一收網後，`SpeechEngine` 將達成的最終純淨型別：

```typescript
export interface SpeechEngine extends SubscribableStore<SpeechEngineState> {
  /** 當前語音性別 ('female' | 'male')，唯讀（請透過 `setGender()` 變更） */
  readonly gender: Gender;
  setGender(gender: Gender): void;

  /** 當前語言語系代碼 (例如 'zh-TW', 'en-US')，唯讀（請透過 `setLocale()` 變更） */
  readonly locale: string;
  setLocale(locale: string): void;

  /** 底層 TTS / STT 子引擎唯讀參照 */
  readonly ttsEngine?: TTSEngine | null;
  readonly sttEngine?: STTEngine | null;

  /** TTS 語音合成 API 端點 */
  ttsEndpoint: string;
  /** 語音模型識別碼 */
  neuralVoice?: string;
  /** 當前語音句子流序號 */
  speakSeq: number;

  /** 是否正在播放語音合成音訊 (外觀引擎動作池依賴，維持不動) */
  readonly isSpeaking: boolean;
  /** 是否正在監聽麥克風輸入 (維持不動) */
  readonly isListening: boolean;
  /** 是否處於靜音狀態 (標準命名) */
  isMuted: boolean;
  /** 語音播放倍率 (標準命名) */
  playbackRate: number;

  /** 連續無語音偵測次數 (標準命名) */
  consecutiveNoSpeechCount: number;
  /** 是否正處於即時連續語音對話工作階段中 (標準命名) */
  isContinuousSession: boolean;

  /**
   * 核心發聲方法：立即合成並播放指定文字
   */
  speak(text: string, options?: TTSSpeakOptions): void;
  /** 立即停止當前語音播放 */
  stopSpeaking(): void;
  /** 使用者插話打斷 (Barge-in)，停止播放並重啟麥克風監聽 */
  interruptForVoice(): void;

  /**
   * 核心口型計算：計算當前幀的嘴型張合幅度 (0 ~ 1)
   * (外觀引擎 2D/3D 口型同步專用，維持不動)
   */
  computeMouth(): number;

  /** 結束即時語音對話 Session */
  stopVoiceSession(message?: string): void;
  /** 設定麥克風監聽狀態並觸發通知 */
  setMic(isListening: boolean): void;
  /** 啟動麥克風監聽 */
  startListening(): void;

  /** 預先載入並快取指定文字之語音音訊 Buffer (通用現代化名稱) */
  preloadAudio(text: string): Promise<AudioBuffer | null> | void;

  /** 串流語音序號管理 */
  beginSpeech(): number;
  pushSpeech(speechSequenceId: number, text: string, options?: TTSSpeakOptions): void;
  endSpeech(speechSequenceId: number): void;
  onUtteranceEnd(): void;
}
```

---

## 🚀 五、最終驗收清單 (Final Acceptance Checklist)

當所有引擎盤點完畢、協調層執行最後收網時，逐一驗收確認：

- [ ] `core/speech/` 完全清除 `spokenAudioText`、`spokenDisplayText`、`isProcessing`、`onTapTimer`、`triggerTap()` *(註：全部 16 處過渡期 `@deprecated` 別名 `preloadTapGreeting`、`ttsRate`、`noSpeechRuns`、`onSpeakingEnd`、`onVoiceStatusChanged`、`onMicStateChanged`、`onLanguageChanged` 已於 TODO-7 階段六 Phase 6B 清倉 ✅；實例方法 `drainSentences` 已於階段四移除 ✅，`onSpeaking` 已轉正為每句播報事件而保留)*。
- [ ] `core/tools/` 徹底移除 `onSpokenAudioPlayNow`，改發送中立通知回呼。
- [ ] `core/i18n/` 完整接管語音模組的所有提示訊息字典與語言顯示標籤。
- [x] `core/ui/` 已建立 `UiEngineStore` 與自主 6 秒 `bubbleTimer`（`uiDom.toast()`）、移除 `UiDom.onTapTimer` 死屬性，並於 `events.ts` / `history.ts` 完成遷移 `playbackRate`、`consecutiveNoSpeechCount`、`isMuted` 與 `isContinuousSession` ✅。
- [ ] `core/ui/` 搭配協調層接上大腦視覺軌 `displayText`，徹底切斷字幕氣泡對 `speechEngine.spokenDisplayText` 的最後依賴。
- [ ] `core/orchestrator/interaction.ts`、`widget.ts`、`engine-factory.ts` 完成點擊防抖閉包化、`widget.tap()` 直接驅動 `onTapAvatar()`、`onModelChangeEnd` 改呼叫 `widget.tap()`，並於 `integration.test.ts`（Chain 7）補驗最小契約 `customEngines.speech` 的 `widget.tap()` 與 `speak()`。
- [ ] `core/orchestrator/pipeline-*.ts`、`interaction.ts`、`engine-factory.ts` 全部 4 處 `spokenAudioText =` 全面改用 `speechEngine.speak()` *(註：`isMuted` 與 `isContinuousSession` 已於 TODO-7 階段六 Phase 6B 遷移 ✅；`pipeline-stream.ts` 改用頂層純函式 `import { drainSentences } from '@/core/speech'` 與移除 `StreamSpeechState.buf` 已於階段四完成 ✅)*。
- [x] `core/speech/` 與 `core/orchestrator/`（`AvatarBotOptions`、`engine-factory.ts`）已完成模式 A 三段式語音生命週期（`onSpeakStart` 初次開口 1 次 ➔ `onSpeaking` 每句連續播報 ➔ `onSpeakEnd` 全部結束）與回呼正名（`onMicStateChange`、`onVoiceStatusChange`、`onLocaleChange`）✅。
- [ ] 單元測試全數通過（`yarn test:unit`）且型別檢查零錯誤（`yarn test:typecheck`）。
- [ ] `README_ZH.md` 狀態更新為 `✅ TODO 4 (Implemented)`。

