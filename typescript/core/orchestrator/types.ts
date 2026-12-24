import type {
  BrainEngine,
  BrainEngineOptions,
  FallbackResponseConfig,
  KnowledgeEntry,
  CustomModeConfig,
  PersonaProfile,
  ModeMemoryBucket,
  MemoryAdapter,
  MemoryData,
  BrainCompressionOptions,
  LLMMessage,
  ChatLogItem,
  AiProviderFetchOptionsFactory,
  AiProviderFetchPayloadFactory,
  AiProviderToolCallExtractor
} from '@/core/brain';
import type {
  SpeechEngine,
  SpeechEngineOptions,
  STTEngine,
  STTEngineOptions,
  TTSEngine,
  TTSEngineOptions,
  NeuralVoiceConfig,
  NeuralVoiceGenderMap,
  TTSFetchAudioContext,
  TTSFetchAudioFn
} from '@/core/speech';
import type {
  SkinEngine,
  SkinEngineOptions,
  Skin2DConfig,
  Skin3DConfig,
  Renderer2D,
  Renderer3D,
  SkinUnifiedGestureHandler,
  SkinModelUrlConfig
} from '@/core/skin';
import type {
  ToolsEngine,
  ToolsEngineOptions,
  ToolDefinition,
  ToolEventName,
  ToolOfferInfo,
  ToolInputRequiredInfo,
  ToolAmbiguousInfo,
  ToolConfirmInfo,
  ToolCancelInfo,
  ToolExecuteInfo,
  ToolResultData
} from '@/core/tools';
import type { UiDom, UiContext } from '@/core/ui';
import type { BaseStore } from '@/core/store';
import type {
  I18nEngine,
  I18nEngineOptions,
  LocaleLabelInfo,
  TranslationDictionary
} from '@/core/i18n';
import type {
  EmotionToolsPluginOptions,
  GestureToolsPluginOptions
} from '@/core/plugins';
import type {
  AiProviderPingStrategy,
  AiProviderStatus
} from '@/core/constants';
import type {
  AvatarMode,
  Gender,
  FitMode,
  EngineMode,
  AutoContinueMode,
  LocalizableOrResolver,
  DynamicTextOrResolver,
  AutoContinuePromptResolver,
  AutoContinueStartInfo,
  AutoContinueResumeInfo,
  AutoContinueEndInfo,
  ToolNotFoundErrorInfo,
  ToolErrorInfo,
  LlmLoadProgressInfo,
  ReasoningStartInfo,
  ReasoningChunkInfo,
  ReasoningEndInfo,
  ReasoningOptions,
  LlmOomFallbackInfo
} from '@/core/types';

/**
 * Registry of central coordinator sub-engines.
 */
export interface OrchestratorEngines {
  brainEngine: BrainEngine | null;
  speechEngine: SpeechEngine | null;
  skinEngine: SkinEngine | null;
  toolsEngine: ToolsEngine | null;
}

/**
 * Accessor function returning active orchestrator sub-engines.
 */
export type GetEnginesFn = () => OrchestratorEngines;

/**
 * Lazy context passed as the optional second argument to `customEngines.i18n` factories.
 */
export interface CustomI18nContext {
  /**
   * Lazily retrieves the integrated `AiAvatarWidget` controller.
   * Returns `null` during early boot (before `createAvatarWidget()` completes),
   * and returns the live widget instance once initialization finishes.
   */
  getWidget: () => AiAvatarWidget | null;
}

/**
 * Custom sub-engines injection configuration.
 *
 * @remarks
 * All 8 sub-engine factory slots can access the integrated `AiAvatarWidget` controller:
 * - Core engines (`brain`, `speech`, `tools`, `skin`) and nested speech engines (`tts`, `stt`) receive `(options, widget)`.
 * - UI engine (`ui`) receives `(container, stageEl, i18nEngine, widget)` (backward-compatible with 3-arg factories; `widget.uiDom` and downstream engines are populated after `ui` returns).
 * - I18n engine (`i18n`, earliest in boot sequence) receives `(options, context)` where `context.getWidget()` lazily returns `AiAvatarWidget | null`.
 *
 * **Factory Function (Recommended) vs. Pre-built Instance Handoff Contract:**
 * - Passing a **factory function** receives the orchestrator's pre-wired options and lifecycle callbacks (recommended for full event/pipeline integration).
 * - Passing a **pre-built instance** preserves its own initialization settings; global `options.gender` never mutates pre-built instances. Only explicit top-level `options.locale`, `options.avatarMode`, `options.brainGender`, `options.speechGender`, `options.skinGender`, `options.isMuted`, and `options.ttsPlaybackRate` are symmetrically synced on boot without clobbering unstated defaults.
 * - **`tools` Important Distinction**: Factory functions `(toolsOptions, widget) => ...` receive `toolsOptions.tools` (pre-assembled from `options.tools` + built-in emotion/gesture plugins) and retain **full control** over their returned `tools` list — filtered-out tools are never forced back in. In contrast, **pre-built `tools` instances** automatically merge any missing `initialTools` on boot.
 * - **Pre-built `tts` / `stt` Auto-Chaining**: Pre-built instances reverse-sync existing state into `speechEngine.store` and automatically chain runtime callbacks (`WeakMap`-guarded against SPA remount double-wrapping); minimal third-party pre-built TTS without an `onSpeakEnd` setter falls back to `subscribe('isSpeaking')` end-detection.
 * - **Pre-built `skin` Handoff**: Syncs explicit `options.skinGender` symmetrically (single-string custom `live2dUrl` / `vrmUrl` are preserved across `setGender()`), attaches SPA-safe `WeakMap`-deduplicated `#stage` `<canvas>` tap delegation, and auto-bridges `computeMouth` when unset.
 */
export interface CustomEnginesConfig {
  /**
   * Custom Skin engine instance or factory.
   * When passing a pre-built instance, global `options.gender` is ignored while explicit `options.skinGender`
   * syncs symmetrically (custom single-string `live2dUrl` / `vrmUrl` remain protected in `setGender()`).
   * The orchestrator also attaches SPA-safe `#stage` `<canvas>` `pointerdown` tap delegation and
   * auto-bridges `computeMouth` to `speechEngine.computeMouth()` only if unset.
   */
  skin?:
    | SkinEngine
    | ((
        options: SkinEngineOptions,
        widget: AiAvatarWidget
      ) => Promise<SkinEngine> | SkinEngine)
    | null;
  /**
   * Custom Tools engine instance or factory.
   *
   * **Important behavior difference:**
   * - **Factory function `(toolsOptions, widget) => ToolsEngine`**: Receives pre-assembled `toolsOptions.tools`
   *   (`options.tools` + enabled emotion/gesture plugins) and retains **full control** over its returned `tools` list.
   *   If your factory intentionally filters out or replaces tools, the orchestrator will **not** force-merge `initialTools` back in.
   * - **Pre-built instance**: Automatically merges any missing `initialTools` (top-level `options.tools` + enabled plugins)
   *   onto `toolsEngine.tools` during boot.
   */
  tools?:
    | ToolsEngine
    | ((
        options: ToolsEngineOptions,
        widget: AiAvatarWidget
      ) => Promise<ToolsEngine> | ToolsEngine)
    | null;
  /**
   * Custom Brain engine instance or factory.
   * Note: `widget.store` (`aiProviderStatus`) is the single source of truth for `widget.isAiProviderReady`
   * and health-status subscribers. When providing a custom or pre-built Brain engine, either forward
   * `brainOptions` lifecycle callbacks via a factory function or explicitly sync
   * `widget.store.setState({ aiProviderStatus })` whenever provider connectivity changes.
   * Pre-built instances sync explicit top-level `avatarMode`, `locale`, and `brainGender` on boot.
   */
  brain?:
    | BrainEngine
    | ((
        options: BrainEngineOptions,
        widget: AiAvatarWidget
      ) => Promise<BrainEngine> | BrainEngine)
    | null;
  /**
   * Custom Speech engine instance or factory.
   * Pre-built instances sync explicit top-level `locale`, `speechGender`, `isMuted`, and `ttsPlaybackRate` on boot.
   * Minimal custom speech factories omitting `subscribe()` still drive `skinEngine.setIsSpeaking(true/false)` via `onSpeakStart` / `onSpeakEnd`.
   */
  speech?:
    | SpeechEngine
    | ((
        options: SpeechEngineOptions,
        widget: AiAvatarWidget
      ) => Promise<SpeechEngine> | SpeechEngine)
    | null;
  /**
   * Custom Speech-to-Text (STT) engine instance or factory (used when `customEngines.speech` is not set).
   * Factory functions `(sttOptions, widget) => ...` receive pre-wired callbacks directly.
   * Pre-built instances (such as `initDefaultSTTEngine()`) reverse-sync `isListening`, auto-chain all 6 event callbacks
   * (`WeakMap`-guarded against SPA remount double-wrapping), auto-wire unset `get*` state queries, and sync explicit top-level `locale` on boot.
   */
  stt?:
    | STTEngine
    | ((
        options: STTEngineOptions,
        widget: AiAvatarWidget
      ) => Promise<STTEngine> | STTEngine)
    | null;
  /**
   * Custom Text-to-Speech (TTS) engine instance or factory (used when `customEngines.speech` is not set).
   * Factory functions `(ttsOptions, widget) => ...` receive pre-wired callbacks directly.
   * Pre-built instances (such as `initDefaultTTSEngine()`) reverse-sync existing `isMuted`, `playbackRate`, `neuralVoice`,
   * `gender`, `locale`, and `ttsEndpoint` into `speechEngine.store`, auto-chain all 5 event callbacks
   * (`WeakMap`-guarded against SPA remount double-wrapping), and sync explicit top-level `locale`, `speechGender`,
   * `isMuted`, and `ttsPlaybackRate` on boot. Minimal third-party pre-built TTS without `onSpeakEnd` setter
   * falls back to `subscribe('isSpeaking')` end-detection.
   */
  tts?:
    | TTSEngine
    | ((
        options: TTSEngineOptions,
        widget: AiAvatarWidget
      ) => Promise<TTSEngine> | TTSEngine)
    | null;
  /**
   * Custom Internationalization (i18n) engine instance or factory.
   * Pre-built instances preserve their own locale unless an explicit non-empty top-level `options.locale` is provided,
   * in which case `setLocale(options.locale)` is synced on boot.
   */
  i18n?:
    | I18nEngine
    | ((
        options: I18nEngineOptions,
        context?: CustomI18nContext
      ) => Promise<I18nEngine> | I18nEngine)
    | null;
  /**
   * Custom UI DOM / Headless UI engine instance or factory.
   * Receives `(container, stageEl, i18nEngine, widget)` when passed as a factory.
   */
  ui?:
    | UiDom
    | ((
        container: HTMLElement,
        stageEl: HTMLElement,
        i18nEngine: I18nEngine,
        widget: AiAvatarWidget
      ) => Promise<UiDom> | UiDom)
    | null;
}

/**
 * Comprehensive configuration options for initializing the Avatar Bot.
 */
export interface AvatarBotOptions {
  /** HTML container element to mount the avatar widget. */
  container?: HTMLElement | null;
  /** Whether to enable the Cloud AI service provider. */
  enableAiProvider?: boolean;
  /** Base URL for the AI Provider API (e.g. 'http://localhost:11434/api'). */
  aiProviderBaseUrl?: string;
  /** Model identifier for the AI Provider (e.g. 'qwen2.5:latest'). */
  aiProviderModel?: string;
  /**
   * Optional custom HTTP headers sent with AI Provider requests (e.g. Authorization, x-api-key).
   * Automatically applied to both health-check ping and chat completion requests.
   */
  aiProviderHeaders?: Record<string, string>;
  /** Custom fetch RequestInit options object or factory for AI Provider. */
  aiProviderCreateFetchOptions?:
    | AiProviderFetchOptionsFactory
    | ((...args: unknown[]) => RequestInit)
    | RequestInit
    | null;
  /** Custom fetch payload object or factory for AI Provider. */
  aiProviderCreateFetchPayload?:
    | AiProviderFetchPayloadFactory
    | ((
        ...args: unknown[]
      ) =>
        | Promise<BodyInit | Record<string, unknown> | null | undefined>
        | BodyInit
        | Record<string, unknown>
        | null
        | undefined)
    | Record<string, unknown>
    | BodyInit
    | null;
  /** Custom response format ('sse', 'json', parser callback, or parsing config object). */
  aiProviderResponseFormat?:
    ((...args: unknown[]) => unknown) | string | Record<string, unknown> | null;
  /** Maximum token limit for AI Provider responses. */
  aiProviderMaxTokens?: number;
  /**
   * Sampling temperature for remote AI Provider responses (`number | false`).
   * - `undefined` (default): uses `DEFAULT_AI_PROVIDER_TEMPERATURE` (`0.4`).
   * - `number`: sends the specified numeric temperature (including `0`).
   * - `false`: explicitly omits `temperature` from the default request payload
   *   (useful for reasoning models that reject the `temperature` parameter).
   */
  aiProviderTemperature?: number | false;
  /** Whether AI Provider should use streaming response. */
  aiProviderIsStream?: boolean;
  /** Custom ping URL endpoint to verify AI Provider connectivity. */
  aiProviderPingUrl?: string;
  /** Custom chat completion endpoint path or full URL for AI Provider (default '/chat/completions'). */
  aiProviderChatUrl?: string;
  /**
   * Health-check ping strategy for AI Provider ('eager' | 'lazy' | 'manual' | false).
   * - 'eager' (default): pings in background during initialization (non-blocking).
   * - 'lazy': pings on first question before dispatching inference.
   * - 'manual' or false: disables automatic pinging; developer calls widget.pingAiProvider() manually.
   */
  aiProviderAutoPing?: AiProviderPingStrategy;
  /** Custom extractor for tool calls from AI Provider chunks. */
  aiProviderExtractToolCalls?:
    | AiProviderToolCallExtractor
    | ((chunk: string) => unknown)
    | ((...args: unknown[]) => unknown)
    | null;
  /**
   * Neural voice model identifier, locale/gender JSON mapping, or resolver function for speech synthesis.
   * - `string`: single initial voice ID (subsequent locale/gender changes fall back to built-in `localeVoice()`).
   * - JSON object: locale-to-gender map or flat gender map, preserved across locale/gender switches.
   * - Function: `(locale, gender) => voiceId`.
   */
  neuralVoice?: NeuralVoiceConfig;
  /** URL to knowledge base JSON for assistant persona. */
  assistantKnowledgeUrl?: string;
  /**
   * 基礎通用知識庫遠端 URL（跨模式共用，與 sharedKnowledgeUrl 互為別名）。
   */
  knowledgeUrl?: string;
  /** 跨模式通用共用知識庫遠端 URL（等同於 knowledgeUrl）。 */
  sharedKnowledgeUrl?: string;
  /** URL to knowledge base JSON for companion persona. */
  companionKnowledgeUrl?: string;
  /** Preloaded knowledge base data for assistant persona. */
  assistantKnowledge?:
    KnowledgeEntry[] | Record<string, unknown> | string | null;
  /**
   * 基礎通用知識庫（跨模式共用，與 sharedKnowledge 互為別名）。
   */
  knowledge?: KnowledgeEntry[] | Record<string, unknown> | string | null;
  /** 跨模式通用共用知識庫（等同於 knowledge）。 */
  sharedKnowledge?: KnowledgeEntry[] | Record<string, unknown> | string | null;
  /** Preloaded companion knowledge data. */
  companionKnowledge?:
    KnowledgeEntry[] | Record<string, unknown> | string | null;
  /**
   * RAG 檢索最多注入 Prompt 的候選條目上限（預設 3）。
   * 設為 0 時代表停用知識庫檢索，100% 由模型自主對話推理。
   */
  knowledgeLimit?: number;
  /**
   * `knowledgeLimit` 之語意別名（等同於 knowledgeLimit）。
   */
  ragTopK?: number;
  /**
   * 是否啟用前端相似度過濾，或傳入自訂過濾函數。預設 true。
   * 設為 false 時將跳過前端相似度過濾，將知識庫全量注入 Prompt（全權由雲端大模型推論理解）。
   */
  knowledgeFilter?:
    boolean | ((entry: KnowledgeEntry, question: string) => boolean);
  /** 2D Live2D avatar model configuration file URL (.model3.json) or gender-keyed `{ female?, male? }` map. */
  live2dUrl?: SkinModelUrlConfig;
  /** Speech synthesis (TTS) API endpoint. Pass `''` to disable HTTP neural TTS and use browser speech synthesis or `ttsFetchAudio`. */
  ttsEndpoint?: string;
  /** Custom audio fetcher replacing the default GET `?voice=&text=` TTS request while preserving queue, lip sync, and browser fallback. */
  ttsFetchAudio?: TTSFetchAudioFn;
  /** Initial TTS speech playback rate multiplier (positive finite number, default `1.0`). */
  ttsPlaybackRate?: number;
  /** Initial muted state for speech output (default `false`). */
  isMuted?: boolean;
  /** In-browser WebGPU LLM model identifier (MLC format). */
  webLlmModel?: string;
  /** Fallback in-browser WebGPU LLM model identifier when OOM occurs. Set to null or false to disable. */
  webLlmFallbackModel?: string | null | false;
  /** Whether to enable automatic WebLLM OOM fallback. Defaults to true. */
  enableOomFallback?: boolean;
  /** Maximum token limit for in-browser WebLLM responses. */
  webLlmMaxTokens?: number;
  /** Sampling temperature for in-browser WebLLM responses (default `0.6`). */
  webLlmTemperature?: number;
  /**
   * Whether the in-browser WebLLM engine uses streaming output (default `true`).
   * Distinct from `aiProviderIsStream` (which controls remote AI Provider SSE streaming and defaults to `false`).
   */
  webLlmIsStream?: boolean;
  /** Whether to preload WebLLM model on initialization. */
  preloadWebLLM?: boolean;
  /** Whether to automatically fallback to WebLLM if AI Provider fails. */
  autoFallbackWebLLM?: boolean;
  /** Whether to enable auto-continuation when output is cut off by token limit. */
  enableAutoContinue?: boolean;
  /** Maximum number of auto-continuation rounds. */
  maxAutoContinuations?: number;
  /** Auto-continuation delivery mode ('stream' | 'buffered'). */
  autoContinueMode?: AutoContinueMode;
  /** Custom auto-continuation prompt string or generator function. */
  autoContinuePrompt?: AutoContinuePromptResolver | null;
  /** Avatar persona mode ('assistant' | 'companion' | custom). */
  avatarMode?: AvatarMode;
  /**
   * 是否在切換模式時隔離各模式的對話歷史紀錄。
   * - `false`（預設）：所有模式共用同一份歷史紀錄（跨模式上下文連貫）。
   * - `true`：各模式開闢獨立的對話歷史，訪客基本資料（姓名/造訪次數）仍維持共享，避免跨人設污染。
   */
  isolateModeHistory?: boolean;
  /** Whether to enable multi-turn persistent conversation memory. */
  enableMemory?: boolean;
  /** Maximum number of history conversation turns retained. */
  maxHistoryTurns?: number;
  /** Storage key for persistent memory in localStorage or custom adapter. */
  memoryKey?: string;
  /** Custom storage adapter for loading and persisting memory. */
  memoryAdapter?: MemoryAdapter | null;
  /** Declarative custom persona modes registry. */
  modes?: Record<string, CustomModeConfig>;
  /** Initial rendering start mode ('2d' | '3d'). */
  startMode?: EngineMode;
  /** Container fit mode ('half' | 'full'). */
  fitMode?: FitMode;
  /** 2D visual transformation configuration. */
  skin2d?: Skin2DConfig;
  /** 3D VRM model URL (.vrm) or gender-keyed `{ female?, male? }` map. */
  vrmUrl?: SkinModelUrlConfig;
  /** 3D visual and animation configuration. */
  skin3d?: Skin3DConfig;
  /** Whether to allow dragging and dropping .vrm files onto canvas to switch models. */
  enableModelDrop?: boolean;
  /** Whether to display 2D/3D skin mode toggle button when both models are available. */
  enableSkinModeToggle?: boolean;
  /** Global unified gesture handler interceptor. */
  gesture?: SkinUnifiedGestureHandler;
  /** Whether to start in minimal UI mode. */
  isMinimal?: boolean;
  /** Whether running inside an iframe. */
  isIframe?: boolean;
  /** Language locale code (e.g. 'zh-TW', 'en-US', 'ja-JP', 'ko-KR'). */
  locale?: string;
  /** Custom translation dictionary messages. */
  i18nMessages?: Record<string, TranslationDictionary>;
  /** Custom display labels mapped by locale code (merged with built-in LOCALE_LABELS). */
  localeLabels?: Record<string, Partial<LocaleLabelInfo>>;
  /** Default avatar gender ('female' | 'male'). */
  gender?: Gender;
  /** Brain gender persona override. */
  brainGender?: Gender | null;
  /** Speech voice gender override. */
  speechGender?: Gender | null;
  /** Skin appearance gender override. */
  skinGender?: Gender | null;
  /** Universal fallback response text, list, localized mapping, or resolver function across all modes. */
  fallback?: FallbackResponseConfig;
  /** Fallback response text, list, localized mapping, or resolver function for assistant mode. */
  assistantFallback?: FallbackResponseConfig;
  /** Fallback response text, list, localized mapping, or resolver function for companion mode. */
  companionFallback?: FallbackResponseConfig;
  /** Custom sub-engines injection configuration. */
  customEngines?: CustomEnginesConfig;
  /** Context compression settings. */
  compression?: BrainCompressionOptions;
  /** System context prompt template for assistant mode. */
  systemContextTemplate?: DynamicTextOrResolver;
  /** System context prompt template for companion mode. */
  companionSystemContextTemplate?: DynamicTextOrResolver;
  /** RAG reference material prompt template. */
  ragTemplate?: DynamicTextOrResolver;
  /** Custom context object appended to LLM prompt. */
  customContext?: Record<string, unknown> | null;
  /** Multilingual response rule prompt. */
  languageRule?: DynamicTextOrResolver;
  /** Gender-specific prompt rule. */
  genderRule?: DynamicTextOrResolver;
  /** List of registered tools for function calling. */
  tools?: ToolDefinition[];
  /**
   * Configuration for AI reasoning and thinking process.
   * @experimental AI reasoning output is currently an experimental feature and stability may vary across models and runtimes.
   */
  reasoning?: ReasoningOptions;
  /** Whether to enable built-in facial emotion tool plugin. */
  enableEmotionTools?: boolean;
  /** Options for built-in facial emotion tool plugin. */
  emotionToolsOptions?: EmotionToolsPluginOptions;
  /** Whether to enable built-in body gesture tool plugin. */
  enableGestureTools?: boolean;
  /** Options for built-in body gesture tool plugin. */
  gestureToolsOptions?: GestureToolsPluginOptions;
  /** Tool confirmation timeout in milliseconds. */
  confirmationTimeoutMs?: number;
  /** Custom message builder function for LLM inference. */
  buildLLMMessages?: (
    ...args: unknown[]
  ) => LLMMessage[] | Promise<LLMMessage[]>;
  /** Welcome message text, localized mapping, or dynamic resolver. */
  welcomeText?:
    | LocalizableOrResolver<string>
    | ((context: unknown) => Promise<string> | string)
    | null;
  /** Welcome message text, localized mapping, or dynamic resolver for companion mode. */
  companionWelcomeText?:
    | LocalizableOrResolver<string>
    | ((context: unknown) => Promise<string> | string)
    | null;
  /** Welcome message text, localized mapping, or dynamic resolver for assistant mode. */
  assistantWelcomeText?:
    | LocalizableOrResolver<string>
    | ((context: unknown) => Promise<string> | string)
    | null;
  /** Spoken audio greeting text, localized mapping, or dynamic resolver. */
  greeting?: LocalizableOrResolver<string> | null;
  /** Spoken audio greeting text, localized mapping, or dynamic resolver for companion mode. */
  companionGreeting?: LocalizableOrResolver<string> | null;
  /** Spoken audio greeting text, localized mapping, or dynamic resolver for assistant mode. */
  assistantGreeting?: LocalizableOrResolver<string> | null;
  /** Suggested questions prompt list. */
  suggestedQuestions?: LocalizableOrResolver<string[]>;
  /** Suggested questions for companion mode. */
  companionSuggestedQuestions?: LocalizableOrResolver<string[]>;
  /** Suggested questions for assistant mode. */
  assistantSuggestedQuestions?: LocalizableOrResolver<string[]>;
  /** Suggested questions section title. */
  suggestedTitle?: LocalizableOrResolver<string>;
  /** Suggested title for companion mode. */
  companionSuggestedTitle?: LocalizableOrResolver<string>;
  /** Suggested title for assistant mode. */
  assistantSuggestedTitle?: LocalizableOrResolver<string>;

  /** Lifecycle callback fired when widget is fully initialized and mounted. */
  onReady?: (widget: AiAvatarWidget, ...args: unknown[]) => void;
  /**
   * Callback fired when minimal UI mode is toggled.
   * @param isMinimal - Whether the widget is now minimized.
   * @param widget - Active AiAvatarWidget controller instance.
   */
  onMinimalTrigger?: (
    isMinimal: boolean,
    widget: AiAvatarWidget,
    ...args: unknown[]
  ) => void;
  /**
   * Global error callback aggregating errors across sub-engines (2D/3D rendering, VRM file load,
   * WebLLM load, AI Provider connection, gesture playback, 2D/3D model switch, answer pipeline failures,
   * and unhandled tool execution errors when `onToolError` is not provided).
   */
  onError?: (error: Error, widget: AiAvatarWidget, ...args: unknown[]) => void;
  /** Callback fired when the user taps/clicks on the avatar. */
  onTapAvatar?: (widget: AiAvatarWidget, ...args: unknown[]) => void;
  /**
   * WebLLM lifecycle callbacks intentionally align with `STATE_MAP` (`loading` / `ready` / `error`);
   * see `docs/API_NAMING_CONVENTIONS.md`.
   */
  onLlmLoading?: (...args: unknown[]) => void;
  /** Callback fired during WebLLM download/init progress. */
  onLlmLoadProgress?: (
    progress: LlmLoadProgressInfo,
    ...args: unknown[]
  ) => void;
  /** Callback fired when WebLLM completes loading. */
  onLlmLoaded?: (engineInstance?: unknown, ...args: unknown[]) => void;
  /** Callback fired when WebLLM loading fails. */
  onLlmLoadError?: (error: Error, ...args: unknown[]) => void;
  /** Callback fired when WebLLM encounters OOM and switches to fallback model. */
  onLlmOomFallback?: (info: LlmOomFallbackInfo, ...args: unknown[]) => void;
  /** Low-level callback fired when WebLLM receives a non-streaming completion response. */
  onLlmChatting?: (response?: unknown, ...args: unknown[]) => void;
  /** Low-level callback fired when WebLLM receives a raw streaming chunk. */
  onLlmStreamChatting?: (chunk?: unknown, ...args: unknown[]) => void;
  /**
   * Callback fired when AI reasoning/thinking starts (silent track).
   * @experimental AI reasoning output is currently an experimental feature.
   */
  onReasoningStart?: (info: ReasoningStartInfo, ...args: unknown[]) => void;
  /**
   * Callback fired when AI reasoning/thinking chunk is streamed.
   * @experimental AI reasoning output is currently an experimental feature.
   */
  onReasoningChunk?: (info: ReasoningChunkInfo, ...args: unknown[]) => void;
  /**
   * Callback fired when AI reasoning/thinking process ends.
   * @experimental AI reasoning output is currently an experimental feature.
   */
  onReasoningEnd?: (info: ReasoningEndInfo, ...args: unknown[]) => void;
  /**
   * AI Provider connection callbacks intentionally align with `AI_PROVIDER_STATUS_MAP` (`connecting` / `connected` / `error`);
   * see `docs/API_NAMING_CONVENTIONS.md`.
   */
  onAiProviderConnecting?: (fetchOptions?: unknown, ...args: unknown[]) => void;
  /** Callback fired when AI Provider connects successfully. */
  onAiProviderConnected?: (
    response?: unknown,
    fetchOptions?: unknown,
    aiProvider?: unknown,
    ...args: unknown[]
  ) => void;
  /** Callback fired when AI Provider connection or ping fails. */
  onAiProviderError?: (error: Error, ...args: unknown[]) => void;
  /** Low-level callback fired when AI Provider receives a non-streaming completion response. */
  onAiProviderChatting?: (response?: unknown, ...args: unknown[]) => void;
  /** Low-level callback fired when AI Provider receives a raw streaming chunk. */
  onAiProviderStreamChatting?: (chunk?: unknown, ...args: unknown[]) => void;
  /** Callback fired when a new chat message is added. */
  onAddChatMessage?: (item: ChatLogItem, ...args: unknown[]) => void;
  /** Callback fired when an existing chat message is updated. */
  onUpdateChatMessage?: (item: ChatLogItem, ...args: unknown[]) => void;
  /** Callback fired when conversation history changes. */
  onChatHistoryChange?: (history: ChatLogItem[], ...args: unknown[]) => void;
  /** Callback fired when spoken subtitle text changes. */
  onSpokenDisplayTextChange?: (text: string, ...args: unknown[]) => void;
  /** Callback fired when spoken subtitle times out. */
  onSpokenDisplayTextTimeout?: (...args: unknown[]) => void;
  /** Callback fired when microphone listening state changes. */
  onMicStateChange?: (
    isListening: boolean,
    isContinuousSession: boolean,
    ...args: unknown[]
  ) => void;
  /** Callback fired when voice conversation status changes. */
  onVoiceStatusChange?: (
    isContinuousSession: boolean,
    text?: string,
    state?: string,
    level?: number,
    ...args: unknown[]
  ) => void;
  /** Callback fired when active locale changes. */
  onLocaleChange?: (
    locale: string,
    label?: string,
    shortLabel?: string,
    ...args: unknown[]
  ) => void;
  /**
   * Speech lifecycle callbacks follow Mode A (`onSpeakStart` once per utterance/stream,
   * `onSpeaking` per sentence/chunk, `onSpeakEnd` on completion); see `docs/API_NAMING_CONVENTIONS.md`.
   */
  onSpeakStart?: (text: string, ...args: unknown[]) => void;
  /** Callback fired each time a speech sentence/chunk begins playing (including continuous/streaming sentences). */
  onSpeaking?: (text: string, ...args: unknown[]) => void;
  /** Callback fired when speech synthesis finishes speaking. */
  onSpeakEnd?: (...args: unknown[]) => void;
  /** Callback fired when ongoing avatar speech/inference is interrupted by user voice barge-in. */
  onInterrupt?: (...args: unknown[]) => void;
  /** Callback fired when avatar facial emotion changes from brain sentiment analysis. */
  onEmotionChange?: (emotion: string, ...args: unknown[]) => void;
  /** Callback fired when an LLM streaming response begins. */
  onStreamStart?: (...args: unknown[]) => void;
  /** Callback fired when an answer chunk is streamed. */
  onStreamChunk?: (
    chunkDelta: string,
    rawChunk?: unknown,
    ...args: unknown[]
  ) => void;
  /** Callback fired when LLM stream finishes. */
  onStreamEnd?: (fullText: string, ...args: unknown[]) => void;
  /** Callback fired when auto-continuation starts. */
  onAutoContinueStart?: (
    info: AutoContinueStartInfo,
    ...args: unknown[]
  ) => void;
  /** Callback fired when waiting for continuation stream. */
  onAutoContinueWait?: (
    info: AutoContinueStartInfo,
    ...args: unknown[]
  ) => void;
  /** Callback fired when continuation resumes speaking. */
  onAutoContinueResume?: (
    info: AutoContinueResumeInfo,
    ...args: unknown[]
  ) => void;
  /** Callback fired when auto-continuation completes. */
  onAutoContinueEnd?: (info: AutoContinueEndInfo, ...args: unknown[]) => void;
  /**
   * Callback fired when rolling memory summary content is regenerated (receives new summary string).
   * Distinct from `onSummarizingChange` which notifies boolean progress transitions.
   */
  onSummaryUpdate?: (summary: string, ...args: unknown[]) => void;
  /** Callback fired when background memory summarization state changes. */
  onSummarizingChange?: (isSummarizing: boolean) => void;
  /** Callback fired when brain falls back between engines. */
  onBrainFallback?: (
    fromEngine: string,
    toEngine: string,
    error: unknown,
    ...args: unknown[]
  ) => void;
  /** Callback fired when a tool is triggered for execution without an inline execute handler. */
  onToolCall?: (
    pendingToolData: Record<string, unknown>,
    widget: AiAvatarWidget,
    ...args: unknown[]
  ) => void;
  /** Callback fired when a tool execution is offered. */
  onToolOffer?: (
    info: ToolOfferInfo,
    widget: AiAvatarWidget,
    ...args: unknown[]
  ) => void;
  /** Callback fired when a tool requires missing parameter input from the user. */
  onToolInputRequired?: (
    info: ToolInputRequiredInfo,
    widget: AiAvatarWidget,
    ...args: unknown[]
  ) => void;
  /** Callback fired when multiple candidate tools match ambiguously. */
  onToolAmbiguous?: (
    info: ToolAmbiguousInfo,
    widget: AiAvatarWidget,
    ...args: unknown[]
  ) => void;
  /** Callback fired when a tool execution is confirmed by the user. */
  onToolConfirm?: (
    info: ToolConfirmInfo,
    widget: AiAvatarWidget,
    ...args: unknown[]
  ) => void;
  /** Callback fired when a tool is cancelled or expires. */
  onToolCancel?: (
    info: ToolCancelInfo,
    widget: AiAvatarWidget,
    ...args: unknown[]
  ) => void;
  /** Callback fired when a tool starts executing. */
  onToolExecute?: (
    info: ToolExecuteInfo,
    widget: AiAvatarWidget,
    ...args: unknown[]
  ) => void;
  /** Callback fired when a tool execution completes or yields a result. */
  onToolResult?: (
    info: ToolResultData,
    widget: AiAvatarWidget,
    ...args: unknown[]
  ) => void;
  /** Unified callback fired for any tool lifecycle event in TOOL_EVENT_MAP. */
  onToolEvent?: (
    event: ToolEventName,
    payload: unknown,
    widget: AiAvatarWidget,
    ...args: unknown[]
  ) => void;
  /** Callback fired when AI requests an unregistered tool. */
  onToolNotFound?: (
    info: ToolNotFoundErrorInfo,
    widget: AiAvatarWidget,
    ...args: unknown[]
  ) => unknown;
  /** Callback fired when a tool execution fails. */
  onToolError?: (
    info: ToolErrorInfo,
    widget: AiAvatarWidget,
    ...args: unknown[]
  ) => unknown;
  /** Callback fired when history panel opens/closes. */
  onSetHistoryOpen?: (isOpen: boolean, ...args: unknown[]) => void;
  /** Callback fired when history panel renders. */
  onRenderHistory?: (...args: unknown[]) => void;
  /** Callback fired when audio playback is triggered. */
  onSpokenAudioPlayNow?: (text: string, ...args: unknown[]) => void;
  /** Callback fired on 3D error. */
  on3DError?: (error: Error, ...args: unknown[]) => void;
  /** Callback fired on 2D error. */
  on2DError?: (error: Error, ...args: unknown[]) => void;
  /**
   * Callback fired on VRM file change failure.
   * Note: Paired `onVrmFileChangeSuccess` / `onVrmFileChangeFail` names are intentionally preserved; see `docs/API_NAMING_CONVENTIONS.md`.
   */
  onVrmFileChangeFail?: (error: Error, ...args: unknown[]) => void;
  /** Callback fired on VRM file change success. */
  onVrmFileChangeSuccess?: (vrmUrl?: string, ...args: unknown[]) => void;
  /**
   * Callback fired when an avatar gesture starts playing.
   * TODO: 未來擴充「正在動作中」事件與狀態（如 `SkinEngineState.isPlayingGesture`、`activeGesture`、`onGestureProgress`，並將 `onGestureEnd` 對齊至 Three.js `AnimationMixer` `finished` 與 Live2D 動作實際播完事件）。
   */
  onGestureStart?: (
    gestureName?: string,
    skinEngine?: SkinEngine,
    ...args: unknown[]
  ) => void;
  /** Callback fired when an avatar gesture completes. */
  onGestureEnd?: (
    gestureName?: string,
    skinEngine?: SkinEngine,
    ...args: unknown[]
  ) => void;
  /** Callback fired when an avatar gesture encounters an error. */
  onGestureError?: (
    error?: Error,
    gestureName?: string,
    skinEngine?: SkinEngine,
    ...args: unknown[]
  ) => void;
  /** Callback fired when 2D/3D model mode change starts. */
  onModelChangeStart?: (newMode: EngineMode, ...args: unknown[]) => void;
  /** Callback fired when 2D/3D model mode change ends. */
  onModelChangeEnd?: (
    renderer: Renderer2D | Renderer3D | null,
    newMode?: EngineMode,
    ...args: unknown[]
  ) => void;
  /** Callback fired when 2D/3D model mode change fails. */
  onModelChangeError?: (error?: Error, ...args: unknown[]) => void;
}

/**
 * Controller instance returned after initializing the AI Avatar Bot widget.
 */
export interface AiAvatarWidget {
  /** Readonly initialization options snapshot (frozen at runtime). */
  readonly options: Readonly<AvatarBotOptions>;
  /** Registered custom persona mode configurations (prefers `brainEngine.modes`, falls back to `rootStore.modes`). */
  readonly modes: Readonly<Record<string, CustomModeConfig>>;
  /** Available persona modes list. */
  readonly availableModes: string[];
  /**
   * Whether the AI Provider has been successfully verified and is ready for inference.
   * Strictly derived from `widget.store.getState().aiProviderStatus === 'connected'` (single source of truth).
   * When using a custom or pre-built `customEngines.brain`, ensure `aiProviderStatus` is kept in sync
   * either via forwarded `brainOptions` callbacks or explicit `widget.store.setState({ aiProviderStatus })`.
   */
  readonly isAiProviderReady: boolean;
  /**
   * Manually pings the configured AI Provider to verify server health and model connectivity.
   * Updates `aiProviderStatus` in the root store and returns boolean success.
   * @param fetchOptions - Optional custom fetch options for the ping request.
   * @returns Promise resolving to true if ping succeeded, false otherwise.
   */
  pingAiProvider: (fetchOptions?: RequestInit | null) => Promise<boolean>;
  /**
   * Custom HTTP headers for the AI Provider.
   * Getter returns a frozen read-only record (`Object.freeze`); assign via setter to update at runtime.
   */
  aiProviderHeaders: Readonly<Record<string, string>>;
  enableMemory: boolean;
  /** Whether mode-scoped memory history isolation is active. */
  isolateModeHistory: boolean;
  enableAiProvider: boolean;
  preloadWebLLM: boolean;
  autoFallbackWebLLM: boolean;
  enableAutoContinue: boolean;
  maxAutoContinuations: number;
  autoContinueMode: AutoContinueMode;
  autoContinuePrompt: AutoContinuePromptResolver | null;
  /**
   * Configuration options for AI reasoning/thinking capture and display (`ReasoningOptions`).
   * Supports partial updates (merged with current configuration) and drives `rootStore` -> `brainEngine`.
   * Distinct from read-only reasoning output text delivered via `onReasoningStart/Chunk/End` and `ChatLogItem.reasoning`.
   * @experimental AI reasoning output is currently an experimental feature.
   */
  reasoning: ReasoningOptions;
  /** Whether rolling summary is currently running in the background. */
  readonly isSummarizing: boolean;
  /** Resets the fallback selection index back to `-1` so the next fallback starts fresh. */
  resetFallback(): void;
  enableModelDrop: boolean;
  enableSkinModeToggle: boolean;
  /** Mounted root HTML container. */
  readonly container: HTMLElement;
  /** Root reactive store instance for the AI Avatar Bot. */
  readonly store: AvatarBotStore;
  /** UI DOM management helper. */
  readonly uiDom: UiDom;
  /** Internationalization engine instance. */
  readonly i18nEngine: I18nEngine;
  /** Tools and function calling engine instance. */
  readonly toolsEngine: ToolsEngine | null;
  /** Builds LLM messages for question inference. */
  buildLLMMessages?: (
    question?: string,
    engineType?: string,
    ...args: unknown[]
  ) => Promise<LLMMessage[]> | LLMMessage[];
  /** Classifies emotion string from text. */
  classifyEmotion?: (text: string) => string;
  /** Applies emotion to skin from input text. */
  applyEmotionFromText?: (text: string) => void;
  /** Plays a 3D or 2D avatar gesture/animation by name (e.g. 'appearing', 'liked', 'waiting', 'goodbye', 'bow'). */
  playGesture: (gestureName: string) => Promise<void>;
  /** Triggers avatar tap interaction, playing the tap gesture and speech greeting. */
  tap: () => void;
  /** Sends a question to the brain engine and streams / returns response. */
  answerQuestion?: (question: string) => Promise<string | void>;
  /** Main handler for user input text (handles tools, LLM, and UI). */
  handleUser: (text?: string) => Promise<void> | void;
  readonly isIframe: boolean;
  isMinimal: boolean;
  gender: Gender;
  brainGender: Gender | null;
  speechGender: Gender | null;
  skinGender: Gender | null;
  locale: string;
  avatarMode: AvatarMode;
  suggestedQuestions?: LocalizableOrResolver<string[]>;
  companionSuggestedQuestions?: LocalizableOrResolver<string[]>;
  assistantSuggestedQuestions?: LocalizableOrResolver<string[]>;
  suggestedTitle?: LocalizableOrResolver<string>;
  companionSuggestedTitle?: LocalizableOrResolver<string>;
  assistantSuggestedTitle?: LocalizableOrResolver<string>;
  setSuggestedQuestions: (
    questions?: LocalizableOrResolver<string[]>,
    title?: LocalizableOrResolver<string>
  ) => void;
  renderSuggestions: () => void;
  showMinimalEl: () => void;
  hideMinimalEl: () => void;
  /** AI Brain engine instance. */
  readonly brainEngine: BrainEngine | null;
  /** Speech synthesis and recognition engine instance. */
  readonly speechEngine: SpeechEngine | null;
  /** 2D / 3D Avatar skin rendering engine instance. */
  readonly skinEngine: SkinEngine | null;
  /** Updates 2D skin configuration. */
  setSkin2d: (config: Partial<Skin2DConfig>) => void;
  /** Updates 3D skin configuration. */
  setSkin3d: (config: Partial<Skin3DConfig>) => void;
  /** Updates container fitting mode ('half' | 'full'). */
  setFitMode: (fitMode: FitMode) => void;
  onReady?: (widget: AiAvatarWidget, ...args: unknown[]) => void;
  onMinimalTrigger?: (
    isMinimal: boolean,
    widget: AiAvatarWidget,
    ...args: unknown[]
  ) => void;
  onError?: (error: Error, widget: AiAvatarWidget, ...args: unknown[]) => void;
}

/**
 * Reactive state snapshot stored in the avatar bot's root store.
 */
export interface AvatarBotStoreState {
  gender: Gender;
  brainGender: Gender | null;
  speechGender: Gender | null;
  skinGender: Gender | null;
  avatarMode: AvatarMode;
  enableMemory: boolean;
  isolateModeHistory: boolean;
  enableAiProvider: boolean;
  preloadWebLLM: boolean;
  autoFallbackWebLLM: boolean;
  enableAutoContinue: boolean;
  maxAutoContinuations: number;
  autoContinueMode: AutoContinueMode;
  autoContinuePrompt: AutoContinuePromptResolver | null;
  /**
   * AI Provider connection health status ('idle' | 'connecting' | 'connected' | 'error').
   * Single source of truth driving `widget.isAiProviderReady` and status subscribers;
   * custom/pre-built Brain engines must keep this field updated (via factory callbacks or `widget.store.setState`)
   * so readiness detection does not stall.
   */
  aiProviderStatus: AiProviderStatus;
  /** Error message if AI Provider ping or connection failed. */
  aiProviderError: string | null;
  modes: Record<string, CustomModeConfig>;
  locale: string;
  isMinimal: boolean;
  enableModelDrop: boolean;
  enableSkinModeToggle: boolean;
  /**
   * Configuration options for AI reasoning/thinking capture and display (`ReasoningOptions`).
   * Distinct from read-only reasoning output text delivered via `onReasoningStart/Chunk/End` and `ChatLogItem.reasoning`.
   * @experimental AI reasoning output is currently an experimental feature.
   */
  reasoning: ReasoningOptions;
  suggestedQuestions?: LocalizableOrResolver<string[]>;
  companionSuggestedQuestions?: LocalizableOrResolver<string[]>;
  assistantSuggestedQuestions?: LocalizableOrResolver<string[]>;
  suggestedTitle?: LocalizableOrResolver<string>;
  companionSuggestedTitle?: LocalizableOrResolver<string>;
  assistantSuggestedTitle?: LocalizableOrResolver<string>;
  [key: string]: unknown;
}

/**
 * Root reactive store instance for the AI Avatar Bot.
 */
export type AvatarBotStore = BaseStore<AvatarBotStoreState>;

export type {
  MemoryData,
  MemoryAdapter,
  BrainEngine,
  BrainEngineOptions,
  FallbackResponseConfig,
  CustomModeConfig,
  PersonaProfile,
  ModeMemoryBucket,
  SpeechEngine,
  SpeechEngineOptions,
  NeuralVoiceConfig,
  NeuralVoiceGenderMap,
  TTSFetchAudioContext,
  TTSFetchAudioFn,
  SkinEngine,
  SkinEngineOptions,
  SkinModelUrlConfig,
  ToolsEngine,
  ToolsEngineOptions,
  EmotionToolsPluginOptions,
  GestureToolsPluginOptions,
  ToolDefinition,
  ToolEventName,
  ToolOfferInfo,
  ToolInputRequiredInfo,
  ToolAmbiguousInfo,
  ToolConfirmInfo,
  ToolCancelInfo,
  ToolExecuteInfo,
  ToolResultData,
  UiDom,
  UiContext,
  BaseStore,
  I18nEngine,
  LocaleLabelInfo,
  AutoContinueMode,
  ReasoningStartInfo,
  ReasoningChunkInfo,
  ReasoningEndInfo,
  ReasoningOptions,
  LlmOomFallbackInfo,
  AiProviderPingStrategy,
  AiProviderStatus
};
