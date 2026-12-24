# 📐 API 命名與設計規範（API Naming Conventions & Design Decisions）

> **建立日期**：2026-12-10（階段六全套件跨引擎命名總體檢定稿；最後更新：2026-12-24 五輪覆檢收斂 `readonly locale/gender`、`NeuralVoiceConfig` / `SkinModelUrlConfig`、頂層 TTS 選項、`LOCALE_MAP` SSOT 與三引擎預建交接契約）  
> **適用範圍**：`package/typescript/core/*`（`brain`、`speech`、`skin`、`tools`、`ui`、`i18n`、`orchestrator`、`constants`、`types`）  
> **維護目的**：固定本套件在 `v1.0.0` 正式版前的公開 API 命名準則與**刻意保留之邊界決策（ADR）**，避免未來開發者或 AI 模型迭代時因脈絡遺忘而重複搖擺或破壞一致性。

---

## 1. 布林開關與狀態的四層邊界（Boolean Naming Taxonomy）

布林屬性依據「**所屬層級與語意角色**」劃分為四層，彼此不混用：

| 層級 | 命名規則 | 範例 | 說明 |
| :--- | :--- | :--- | :--- |
| **L1：頂層設定開關（`AvatarBotOptions` / `BrainEngineOptions` / `RootStore`）** | `enable*`（功能開關）或 `is*`（模式／外觀狀態） | `enableMemory`、`enableAiProvider`、`enableOomFallback`、`enableModelDrop`、`isMinimal`、`isIframe` | 頂層選項物件同時承載 7 大引擎設定，統一以 `enable*` 表達功能開關、`is*` 表達布林狀態。 |
| **L2：子實例功能開關（Sub-instance Toggle）** | **`enabled`**（刻意保留，不加 `is*`） | `MemoryInstance.enabled`、`AiProviderEngine.enabled`、`AiProviderOptions.enabled` | 掛載於具名子實例（`brain.memory.enabled`、`brain.aiProvider.enabled`）下時，主詞已明確，`enabled` 為業界主流開關慣例，與頂層 `enableMemory` / `enableAiProvider` 形成明確對照。 |
| **L3：執行期狀態（Engine Instance / Store Runtime State）** | **強制 `is*` 前綴** | `SpeechEngine.isSpeaking` / `isListening` / `isMuted` / `isProcessing` / `isContinuousSession`、`SkinEngine.isSwitching`、`AiProviderEngine.isReady`、`LLMEngine.isSupported`、`UiVoiceLiveState.isActive`、`BrainEngine.isSummarizing` | 所有執行期動態布林狀態皆以 `is*` 開頭，一眼即可區分「靜態設定」與「當下運作狀態」。特別注意 `isContinuousSession` 刻意避免 `Mode` 字眼，以區隔靜態角色模式 `avatarMode` 與執行期連續語音工作階段啟停狀態。 |
| **L4：資料載體與命令意圖（DTO / Payload Flags）** | **維持名詞／動作原狀，刻意不加 `is*`** | `ChatLogItem.streaming`、`ChatLogItem.reasoningStreaming`、`UpdateBubbleOptions.show`、`TTSSpeakOptions.instant` | 序列化的聊天紀錄 DTO 或單次指令選項（如 `updateBubble(text, { show: true })`）著重簡潔與序列化可讀性，不強加 `is*` 前綴。 |

---

## 2. 跨層前綴、引擎命名與內部區域變數規範

### 2.1 頂層領域前綴 vs 獨立子模組無前綴（Two-Tier Prefix Rule）

- **頂層扁平選項（`AvatarBotOptions` / `BrainEngineOptions`）**：因同時涵蓋多引擎設定，必須加上**領域前綴**避免撞名：
  - 遠端 AI 伺服器：`aiProvider*`（如 `aiProviderBaseUrl`、`aiProviderModel`、`aiProviderChatUrl`、`aiProviderMaxTokens`、`aiProviderTemperature`、`aiProviderIsStream`、`aiProviderCreateFetchOptions`）
  - 瀏覽器內建 WebLLM：`webLlm*`（如 `webLlmModel`、`webLlmFallbackModel`、`webLlmMaxTokens`、`webLlmTemperature`、`webLlmIsStream`；事件回呼則沿用 `onLlm*`）
- **獨立子模組選項（`AiProviderOptions` / `LLMEngineOptions`）**：已處於專屬子模組作用域內，一律採用**純淨無前綴單一主名**：
  - `AiProviderOptions`：`enabled`、`baseUrl`、`pingUrl`、`autoPing`、`chatUrl`、`model`、`headers`、`createFetchOptions`、`createFetchPayload`、`responseFormat`、`extractToolCalls`、`maxTokens`、`temperature`（`number | false`）、`isStream`、`reasoning`
  - `LLMEngineOptions`：`model`、`fallbackModel`、`enableOomFallback`、`maxTokens`、`isStream`、`temperature`、`reasoning`、`onOomFallback`
- **嚴禁第三套中間前綴**：禁止再出現 `providerBaseUrl`、`providerModel`、`providerHeaders`、`providerEnabled` 等第三套雙重別名，避免解構預設值覆蓋 Bug 與文件心智負擔。

### 2.2 `webLlmIsStream` vs `aiProviderIsStream` 區隔

| 選項 | 控制對象 | 預設值 | 說明 |
| :--- | :--- | :---: | :--- |
| **`webLlmIsStream`** | 瀏覽器本地端 WebGPU 推論（WebLLM） | `true` | 本地推論無跨網延遲且首字產生較慢，預設開啟串流以提供即時字幕與逐句語音播放。 |
| **`aiProviderIsStream`** | 遠端 AI 伺服器（OpenAI-compatible / Ollama） | `false` | 考量部分企業內部代理／自訂後端尚未開啟 SSE 串流，預設採非串流 JSON 回應；若後端支援 SSE，可顯式設為 `true`。 |

### 2.3 六大引擎實例命名（`<domain>Engine` 零例外）

- 所有跨模組傳遞之引擎實例屬性／參數名稱一律採 **`<domain>Engine`** 全名：
  - `brainEngine`、`speechEngine`、`skinEngine`、`toolsEngine`、`i18nEngine`、`uiDom`（未來 UI 引擎化後對齊 `uiEngine`）
- 即使是業界常簡寫為 `i18n` 的多語系實例，在所有選項介面（包含 `VoiceStatusOptions.i18nEngine`、`MicStateOptions.i18nEngine`、`BrainEngineOptions.i18nEngine`）與上下文中亦統一使用 **`i18nEngine`**，不開 `i18n` 雙別名以維持六大引擎對稱性。
- **唯一例外（刻意保留）**：`AvatarBotOptions.customEngines` 內的短鍵名 `{ i18n, ui, brain, speech, skin, tools, stt, tts }` 屬於註冊表字典鍵（因外層物件名已含 `Engines`），維持簡短名稱不重複綴字。

### 2.4 函式內部區域變數 `resolved*` vs `safe*` 慣例（嚴禁外露於公開型別）

函式實作內部（例如 `normalizeOptions` 與各子引擎初始化函式）若需與解構出的原始參數區分，依語意分工如下：

- **`resolved*`（推導／合併值）**：經過多層 fallback、優先權合併、覆寫規則或依其他欄位推算出的最終值。
  - 例：`resolvedLocale`、`resolvedGender`、`resolvedNeuralVoice`（依 `locale` + `speechGender || gender` 推導）、`resolvedMinimal`（受 `isIframe` 覆寫）、`resolvedAvatarMode`。
- **`safe*`（清洗／防禦值）**：單純對外部不可信輸入執行型別防護或 sanitize 清洗後的安全值。
  - 例：`safeAiProviderHeaders = sanitizeAiProviderHeaders(...)`、`safeSpeechGender`、`safeReasoning`、`safeText`。
- **硬性邊界**：`resolved*`、`safe*`、`initial*`、`target*` **僅限函式內部區域變數使用，嚴禁外露至任何公開 interface、Options 或回傳型別**（例如 `NormalizedOptionsResult` 一律使用乾淨屬性名 `isMinimal`、`gender`、`neuralVoice`、`avatarMode`；`SetupSpeechParams` 一律使用 `neuralVoice`）。

---

## 3. 型別與參數後綴三大分工（`*Options` / `*Config` / `*Params`）

### 3.1 判斷口訣

| 後綴 | 語意定位 | 判斷基準 | 代表範例 |
| :--- | :--- | :--- | :--- |
| **`*Options`** | **對外開放的選填設定包** | 傳給初始化函式或操作方法的物件，欄位幾乎皆為選填（`?`），呼叫端不傳也能以合理預設值運作。 | `AvatarBotOptions`、`BrainEngineOptions`、`AiProviderOptions`、`LLMEngineOptions`、`SpeechEngineOptions`、`SkinEngineOptions`、`VoiceStatusOptions`、`MicStateOptions` |
| **`*Config`** | **結構化宣告式藍圖／靜態設定檔** | 描述一個實體、角色、皮膚、動作或自訂模式的靜態資料結構，通常作為某個大型選項中的巢狀設定區塊或外部設定表。 | `Skin2DConfig`、`Skin3DConfig`、`Skin3DActionConfig`、`Skin3DGestureConfig`、`CustomModeConfig`、`CustomEnginesConfig`、`SkinCameraConfig` |
| **`*Params`** | **內部函式或回呼的命名參數包（Parameter Object）** | 用於取代超過 3 個位置參數的具名物件參數，多數欄位為必填（內部協調器工廠、工具執行器、壓縮演算法等）。 | `SetupBrainParams`、`SetupSpeechParams`、`SetupSkinParams`、`StreamPipelineParams`、`ToolExecuteParams`、`CompressHistoryParams` |

### 3.2 單複數與淘汰詞彙規則

1. **單數 `*Option` 僅限「下拉／選單候選項目」**：不再用於動作設定或選項型別（已將 `Skin3DActionOption` / `Skin3DGestureOption` 正名為 `Skin3DActionConfig` / `Skin3DGestureConfig`）。
2. **全面淘汰 `*Setting` / `*Settings`**：
   - 初始化函式形參一律統一為 `options`（如 `initBrainEngine(options)`、`initAiProvider(options)`、`initWebLLM(options)`、`initSpeechEngine(options)`、`initSkinEngine(options)`）。
   - Fetch 設定相關公開 API 一律使用 `*FetchOptions*`：`AiProviderFetchOptionsFactory`、`aiProviderCreateFetchOptions`、`createFetchOptions`、`pingAiProvider(fetchOptions?)`、`aiProvider.ping(fetchOptions?)`。
   - 已移除 0 引用的 `VRMSettings` 別名，3D 設定統一以渲染層中立名稱 `Skin3DConfig` 承載。
3. **刻意保留現有 12 個 `*Config` 與 13 個 `*Params`**：它們已精準落入上表分工，後續新增型別依上表口訣歸類，不為了齊頭式命名而把結構藍圖或內部參數包硬改成 `*Options`。

---

## 4. 事件回呼時態與 5 組刻意保留清單（Event Callback Conventions）

### 4.1 通用時態準則

- **一般資料／狀態變更通知一律採現在式動詞原形**：`on*Change`、`on*Update`（不再使用過去式 `Changed` / `Updated`）。
  - 例：`onChatHistoryChange`、`onSummaryUpdate`、`onSummarizingChange`、`onSentimentChange`（大腦層）／`onEmotionChange`（頂層協調器）、`onLocaleChange`、`onMicStateChange`、`onVoiceStatusChange`。
- **大腦 `onSentimentChange` vs 頂層 `onEmotionChange` 雙層領域分工（2026-12-15 定案）**：
  - `BrainEngineOptions.onSentimentChange` / `BrainEngine.onSentimentChange`：大腦引擎屬於領域中立之認知語意層，僅輸出情感/意圖標籤（`sentiment: string`），不再使用外觀領域詞 `Emotion`。
  - `AvatarBotOptions.onEmotionChange`：頂層協調器為開發者面向虛擬化身外觀之整合介面，訂閱大腦 `onSentimentChange` 後驅動 `skinEngine.setEmotion(sentiment)`，並轉發 `onEmotionChange(emotion, ...args)`。
- **具語意區隔的成對事件**：
  - `onSummaryUpdate(summary: string)`（新摘要文字產出，攜帶字串 payload） vs `onSummarizingChange(isSummarizing: boolean)`（背景摘要執行狀態切換，攜帶布林值）。
- **具明確生命週期區間的行為事件**：統一採 `on<Action>Start` / `on<Action>End` / `on<Action>Error` 三部曲（如 `onStreamStart` / `onStreamChunk` / `onStreamEnd`、`onModelChangeStart` / `onModelChangeEnd` / `onModelChangeError`、`onGestureStart` / `onGestureEnd` / `onGestureError`）。
  - *未來規劃*：`onGestureStart` 旁已預留 TODO，未來將於 `SkinEngine` 補齊「正在動作中」狀態與進度事件（如 `SkinEngineState.isPlayingGesture`、`activeGesture`、`onGestureProgress`，並將 `onGestureEnd` 對齊至 Three.js `AnimationMixer` `finished` / Live2D 實際播完事件）。

### 4.2 5 組刻意保留之非 `on*Change` 事件命名（ADR）

以下 5 組命名皆經審慎評估刻意保留，**請勿在未來重構中誤改為現在式或強行改名**：

1. **WebLLM 載入狀態機事件**：`onLlmLoading` / `onLlmLoadProgress` / `onLlmLoaded` / `onLlmLoadError`（以及子引擎 `onLoading` / `onLoadProgress` / `onLoaded` / `onLoadError`）
   - *理由*：與 `STATE_MAP`（`loading` / `ready` / `error`）及瀏覽器／資源載入生態系（`loading` → `progress` → `loaded`）完全對齊。
2. **AI Provider 連線狀態機事件**：`onAiProviderConnecting` / `onAiProviderConnected` / `onAiProviderError`（以及子引擎 `onConnecting` / `onConnected` / `onError`）
   - *理由*：與 `AI_PROVIDER_STATUS_MAP`（`connecting` / `connected` / `error`）及 WebSocket / 網路連線生命週期語意一致。
3. **外觀掛載完成事件**：`SkinEngineOptions.onMounted`
   - *理由*：對應前端元件掛載慣例（Vue `onMounted` / React mount lifecycle），表達 DOM/Canvas 初次掛載完成的一次性生命週期點。
4. **VRM 拖曳替換成對結果事件**：`onVrmFileChangeSuccess` / `onVrmFileChangeFail`
   - *理由*：兩者呈對稱結果二元對仗（成功／失敗），且失敗情況包含副檔名不符、解析失敗等非系統崩潰之使用者操作失敗，維持 `Success` / `Fail` 語意清晰。
5. **語音播放生命週期（模式 A）**：`onSpeakStart` / `onSpeaking` / `onSpeakEnd`
   - *理由*：`onSpeakStart` 於整段回覆／串流播放第一句時觸發一次、`onSpeaking` 於每一個切分句開始朗讀時觸發、`onSpeakEnd` 於整段佇列朗讀結束時觸發，三者語意層級清晰互補。

---

## 5. 靜態常數領域別名、刻意保留之雙別名與語意邊界 (ADR)

- **執行期實例與選項介面（零 `@deprecated` 舊別名）**：已全數清除階段六以前遺留之 18 處 `@deprecated` 舊別名，絕大多數執行期屬性／事件／設定項只保留**唯一標準主名**。
- **靜態常數模組（`core/constants.ts`）**：階段一（`1.3`）刻意保留的 4 組常數對稱別名（`DEFAULT_LIVE2D_URL` ⇄ `DEFAULT_2D_MODEL_URL`、`DEFAULT_VRM_URL` ⇄ `DEFAULT_3D_MODEL_URL`、`FINISH_REASON_MAP` ⇄ `LLM_FINISH_REASON_MAP`、`BRAIN_FALLBACK_TYPE_MAP` ⇄ `BRAIN_ENGINE_TYPE_MAP`）屬於編譯期零開銷的領域常數導出，不影響執行期實例狀態純淨度，予以保留。
- **知識庫 3 組跨領域友善雙別名（刻意保留 ADR — 2026-12-11 二次複檢定案）**：
  - 為了同時貼合一般前端開發者與多模式／RAG 領域開發者直覺，`AvatarBotOptions` 與 `BrainEngineOptions` 刻意保留以下 3 組互通別名，**請勿在未來重構中誤刪**，優先序明定如下：
    1. **`sharedKnowledge`** ⇄ **`knowledge`**（優先序：`sharedKnowledge ?? knowledge`，跨模式通用共用知識庫）
    2. **`sharedKnowledgeUrl`** ⇄ **`knowledgeUrl`**（優先序：`sharedKnowledgeUrl ?? knowledgeUrl`，跨模式通用知識庫遠端 JSON URL）
    3. **`knowledgeLimit`** ⇄ **`ragTopK`**（優先序：`knowledgeLimit ?? ragTopK`，RAG 檢索注入候選條目上限，預設 `3`，設為 `0` 停用）
- **`reasoning` 設定 vs 推論輸出語意區隔（2026-12-11 二次複檢補錄）**：
  - **`AvatarBotOptions.reasoning` / `AvatarBotStoreState.reasoning` / `AiAvatarWidget.reasoning`**：型別為 **`ReasoningOptions`**（`{ mode?: 'auto' | 'always' | 'never'; showThinkingInBubble?: boolean; promptDirective?: ... }`），屬於**可於執行期響應式切換的推論模式設定**（經 `rootStore` 單向驅動 `brainEngine`、`aiProvider`、`llm` 與 `pipeline-stream`；Setter 支援部分欄位合併更新並經 `normalizeReasoningOptions` 正規化）。
  - **唯讀推論輸出文字**：大腦實際產生的思考過程屬於唯讀輸出，一律透過 **`onReasoningStart` / `onReasoningChunk` / `onReasoningEnd`** 事件與對話歷史項目 **`ChatLogItem.reasoning` / `reasoningTimeMs`** 取得，兩者職責互不混用。
- **三層同構兜底回覆與通用不重複索引（2026-12-15 終檢定案）**：
  - 移除死參數 `companionFallbackContext` / `assistantFallbackContext`，統一改用型別 **`FallbackResponseConfig`**（單句／陣列／多語系字典／函式）提供三層優先序：`modes[mode].fallback` ➔ `assistantFallback` / `companionFallback` ➔ 頂層通用 `fallback` ➔ 內建四語系預設語句（助理模式內建 2 句、陪伴模式內建 4 句）。
  - 索引與重設 API 通用化為 **`fallbackIndex`**（初始 `-1`）與 **`resetFallback()`**（重設為 `-1`），支援跨模式不重複抽取（長度 1 固定、長度 2 嚴格交替、長度 ≥ 3 隨機且避開前一輪索引）。
- **單一存取介面原則（2026-12-15 終檢定案）**：
  - 凡已提供雙向響應式 Getter/Setter 的實例屬性（如 `widget.aiProviderHeaders`），不再重複提供對等 `set*` 方法（已移除冗餘之 `widget.setAiProviderHeaders()`）。
- **`null` vs `false` 語意邊界（2026-12-17 二次覆檢定案）**：
  - **`undefined`**：未指定，採用內建預設值。
  - **`null`**：清除自訂覆寫／未提供自訂實作，退回內建預設行為（如 `brainGender: null`、`autoContinuePrompt: null`、`welcomeText: null`、`memoryAdapter: null`、`customContext: null`）。
  - **`false`**：**顯式停用／省略不注入**（如 `aiProviderAutoPing: false` 停用自動探活、`reasoning.promptDirective: false` 停用思考指令注入、`aiProviderTemperature: false` 顯式省略預設請求 payload 中的 `temperature` 欄位以相容不收 temperature 之推理模型；特例 `webLlmFallbackModel` 同時相容 `null | false` 停用 OOM 降級）。
- **三引擎 `gender` 選項對稱統一與 `aiProviderStatus` SSOT 契約（2026-12-18 三輪覆檢定案）**：
  - `BrainEngineOptions`、`SpeechEngineOptions`、`SkinEngineOptions` 三引擎統一採單一 `gender?: Gender` 初始化選項（協調器端皆以動態 `get gender()` 傳遞），已移除歷史遺留的 `SpeechEngineOptions.getGender` 以維持零對稱例外。
  - `AiAvatarWidget.isAiProviderReady` 嚴格唯讀 `rootStore.aiProviderStatus === 'connected'` 作為單一事實來源（SSOT）；自訂／預建 `customEngines.brain` 負有主動同步 `rootStore.aiProviderStatus` 之契約責任。
- **語音子引擎唯讀屬性、頂層 TTS 選項對稱命名與 `LOCALE_MAP` SSOT（2026-12-24 五輪覆檢定案）**：
  - **`readonly locale` / `readonly gender` 契約**：`STTEngine.locale`、`TTSEngine.locale`、`SpeechEngine.locale` 與 `SpeechEngine.gender` 統一收緊為 `readonly`（須經由 `setLocale()` / `setGender()` 變更，確保同步觸發音色與 `recognition.lang` 更新）。
  - **頂層 TTS 進階選項兩層前綴對照**（延續 §2.1 規則）：
    - 獨立子引擎（`TTSEngineOptions`）：無前綴 `fetchAudio`、`playbackRate`、`isMuted`、`neuralVoice`
    - 語音協調器（`SpeechEngineOptions`）：`ttsFetchAudio`、`playbackRate`、`isMuted`、`neuralVoice`
    - 頂層入口（`AvatarBotOptions`）：加領域前綴 `ttsFetchAudio`、`ttsPlaybackRate`、`isMuted`、`neuralVoice`
  - **`NeuralVoiceConfig` vs `SkinModelUrlConfig` 單一字串領域差異（刻意設計）**：
    - `NeuralVoiceConfig`（`string | Record<string, NeuralVoiceGenderMap> | ((locale, gender) => string)`）：語音聲線強綁定語系與性別，傳單一字串僅於初始化生效，後續 `setLocale()` / `setGender()` 退回 `localeVoice()` 避免跨語系發音異常（欲跨語系／性別持久化自訂請傳 JSON 物件或解析函式）。
    - `SkinModelUrlConfig`（`string | { female?: string; male?: string }`）：單一自訂 2D/3D 模型網址於執行期切換性別（`setGender()`）時**永久保留且不重載 Renderer**；僅未傳或傳入 JSON 物件時依性別動態切換模型網址。
  - **三引擎零例外預建性別交接 ＋ `customEngines.tools` 工廠 vs 預建差異**：
    - 建立期全域 `options.gender` 絕不主動改動任何預建實例（`brain` / `speech` / `tts` / `skin`）；僅顯式 `brainGender` / `speechGender` / `skinGender` 對稱同步，執行期 `subscribers.ts` 以 3 條衍生 Selector 訂閱確保先鎖再改與原子更新零多餘生命週期。
    - `customEngines.tools` 工廠函式型完全尊重其回傳清單不強制補併，僅預建實例自動補併缺少的 `initialTools`。
  - **語系常數單一事實來源（SSOT）**：新增並導出 `LOCALE_MAP`（`{ ZH_TW, EN_US, JA_JP, KO_KR }`），全 `core/` 統一由此衍生 `DEFAULT_LOCALE` / `SUPPORTED_LOCALES` / `LOCALE_LABELS`，禁止散落硬編碼語系字面值。
