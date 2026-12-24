import { initBrainEngine, validateBrainEngine } from '@/core/brain';
import { assignPropertySafely } from '@/core/utils';
import {
  initSpeechEngine,
  validateSpeechEngine,
  validateTTSEngine,
  validateSTTEngine
} from '@/core/speech';
import {
  initToolsEngine,
  validateToolsEngine,
  getAiAvailableTools,
  normalizeTool
} from '@/core/tools';
import { initSkinEngine, validateSkinEngine } from '@/core/skin';
import {
  initI18nEngine,
  validateI18nEngine,
  type I18nEngine,
  type I18nEngineOptions
} from '@/core/i18n';
import {
  createEmotionToolsPlugin,
  createGestureToolsPlugin
} from '@/core/plugins';
import {
  DEFAULT_LLM_MODEL,
  DEFAULT_LLM_MAX_TOKENS,
  DEFAULT_AI_PROVIDER_MODEL,
  DEFAULT_AI_PROVIDER_MAX_TOKENS,
  DEFAULT_TTS_ENDPOINT,
  DEFAULT_ENABLE_SKIN_MODE_TOGGLE,
  ENGINE_MODE_MAP,
  AI_PROVIDER_STATUS_MAP,
  DEFAULT_LOCALE,
  GENDER_MAP
} from '@/core/constants';
import type {
  AvatarMode,
  EngineMode,
  Gender,
  LlmOomFallbackInfo
} from '@/core/types';
import {
  initUi,
  setHistoryOpen,
  renderHistory,
  initSkinModeChangeButton,
  applyHiddenFallback,
  type UiDom,
  type UiContext
} from '@/core/ui';
import { callOptionEvent, notifyWidgetError } from './options';
import type {
  BrainEngine,
  BrainEngineOptions,
  ChatLogItem,
  UpdateChatMessageOptions
} from '@/core/brain';
import type {
  SpeechEngine,
  SpeechEngineOptions,
  SpeechEngineState,
  STTEngineOptions,
  TTSEngineOptions
} from '@/core/speech';
import type {
  SkinEngine,
  SkinEngineOptions,
  Renderer2D,
  Renderer3D
} from '@/core/skin';
import type {
  ToolsEngine,
  ToolDefinition,
  ToolOfferInfo,
  ToolInputRequiredInfo,
  ToolAmbiguousInfo,
  ToolConfirmInfo,
  ToolCancelInfo,
  ToolExecuteInfo,
  ToolResultData,
  ToolEventName,
  ToolsEngineOptions
} from '@/core/tools';
import type {
  AiAvatarWidget,
  AvatarBotOptions,
  AvatarBotStore,
  CustomI18nContext,
  GetEnginesFn
} from './types';
import type { StreamPipeline } from './pipeline-stream';

/**
 * Event name emitted by `pixi-live2d-display` Live2DModel when a hit area is tapped.
 * Module-private constant; not exported as part of the public SDK API.
 */
const LIVE2D_HIT_EVENT = 'hit';

const modelTapBoundCanvases = new WeakMap<object, () => void>();
const modelTapBoundAvatars = new WeakMap<object, () => void>();

const isValidGender = (value: unknown): value is Gender =>
  typeof value === 'string' &&
  (Object.values(GENDER_MAP) as string[]).includes(value);

export interface SetupI18nParams {
  options: AvatarBotOptions;
  getWidget?: () => AiAvatarWidget | null;
}

/**
 * Creates and initializes the Internationalization (i18n) engine instance.
 * Supports synchronous/asynchronous custom engines via `customEngines.i18n` with interface validation and automatic fallback.
 */
export async function setupI18nEngine({
  options,
  getWidget
}: SetupI18nParams): Promise<I18nEngine> {
  const { locale = DEFAULT_LOCALE, customEngines = {} } = options;
  const i18nOptions: I18nEngineOptions = {
    locale:
      typeof locale === 'string' && locale !== '' ? locale : DEFAULT_LOCALE,
    messages: options.i18nMessages,
    localeLabels: options.localeLabels
  };
  const i18nContext: CustomI18nContext = {
    getWidget: typeof getWidget === 'function' ? getWidget : () => null
  };

  const customI18n = customEngines.i18n;
  const isPrebuiltCustomI18n =
    typeof customI18n === 'object' && customI18n !== null;

  if (
    typeof customI18n === 'function' ||
    (typeof customI18n === 'object' && customI18n !== null)
  ) {
    try {
      const customInstance =
        typeof customI18n === 'function'
          ? await customI18n(i18nOptions, i18nContext)
          : customI18n;
      const validation = validateI18nEngine(customInstance);
      if (validation.isValid === true) {
        if (
          isPrebuiltCustomI18n === true &&
          typeof options.locale === 'string' &&
          options.locale !== '' &&
          typeof customInstance.setLocale === 'function' &&
          customInstance.locale !== options.locale
        ) {
          customInstance.setLocale(options.locale);
        }
        return customInstance;
      }
      console.error(
        `[AvatarBot] 自訂 i18nEngine 驗證失敗，缺少以下實作: ${validation.missing.join(', ')}。將退回使用預設引擎。`
      );
    } catch (error) {
      console.error(
        `[AvatarBot] 初始化自訂 i18nEngine 發生錯誤:`,
        error,
        `將退回使用預設引擎。`
      );
    }
  }

  return initI18nEngine(i18nOptions);
}

export interface SetupUiParams {
  options: AvatarBotOptions;
  container: HTMLElement;
  stageEl: HTMLElement;
  i18nEngine: I18nEngine;
  widget?: AiAvatarWidget;
}

/**
 * Creates and initializes the UI DOM / Headless UI engine instance.
 * Supports synchronous/asynchronous custom UI via `customEngines.ui` with error recovery fallback to default `initUi`.
 */
export async function setupUiEngine({
  options,
  container,
  stageEl,
  i18nEngine,
  widget
}: SetupUiParams): Promise<UiDom> {
  const customUi = options.customEngines?.ui;

  if (
    typeof customUi === 'function' ||
    (typeof customUi === 'object' && customUi !== null)
  ) {
    try {
      const customInstance =
        typeof customUi === 'function'
          ? await customUi(
              container,
              stageEl,
              i18nEngine,
              widget as AiAvatarWidget
            )
          : customUi;
      if (typeof customInstance === 'object' && customInstance !== null) {
        return customInstance;
      }
      console.error(
        `[AvatarBot] 自訂 uiEngine 驗證失敗：必須回傳非空物件。將退回使用預設介面引擎。`
      );
    } catch (error) {
      console.error(
        `[AvatarBot] 初始化自訂 uiEngine 發生錯誤:`,
        error,
        `將退回使用預設介面引擎。`
      );
    }
  }

  const defaultUiDom = initUi(container, stageEl, i18nEngine);
  if (typeof defaultUiDom !== 'object' || defaultUiDom === null) {
    throw new Error('[aiAvatarBot] Failed to initialize UI DOM');
  }
  return defaultUiDom;
}

export interface SetupBrainParams {
  options: AvatarBotOptions;
  widget: AiAvatarWidget;
  rootStore: AvatarBotStore;
  i18nEngine: I18nEngine;
  getEngines: GetEnginesFn;
  getUiDom: () => UiDom | null;
  streamPipeline: StreamPipeline;
}

/**
 * Creates and initializes the Brain engine instance.
 */
export async function setupBrainEngine({
  options,
  widget,
  rootStore,
  i18nEngine,
  getEngines,
  getUiDom,
  streamPipeline
}: SetupBrainParams): Promise<BrainEngine | null> {
  const {
    webLlmModel,
    webLlmFallbackModel,
    enableOomFallback,
    webLlmMaxTokens,
    webLlmTemperature,
    webLlmIsStream,
    maxHistoryTurns,
    memoryKey,
    memoryAdapter,
    sharedKnowledge,
    sharedKnowledgeUrl,
    assistantKnowledgeUrl,
    knowledgeUrl,
    companionKnowledgeUrl,
    assistantKnowledge,
    knowledge,
    companionKnowledge,
    fallback,
    assistantFallback,
    companionFallback,
    knowledgeLimit,
    ragTopK,
    knowledgeFilter,
    aiProviderBaseUrl = '',
    aiProviderModel = DEFAULT_AI_PROVIDER_MODEL,
    aiProviderHeaders,
    aiProviderCreateFetchOptions,
    aiProviderCreateFetchPayload,
    aiProviderResponseFormat,
    aiProviderPingUrl,
    aiProviderAutoPing,
    aiProviderChatUrl,
    aiProviderMaxTokens,
    aiProviderTemperature,
    aiProviderIsStream,
    customEngines = {},
    compression = {},
    systemContextTemplate,
    companionSystemContextTemplate,
    ragTemplate,
    customContext,
    languageRule,
    genderRule
  } = options;

  const resolvedWebLlmModel =
    typeof webLlmModel === 'string' && webLlmModel !== ''
      ? webLlmModel
      : DEFAULT_LLM_MODEL;

  const resolvedWebLlmMaxTokens =
    typeof webLlmMaxTokens === 'number' &&
    Number.isFinite(webLlmMaxTokens) === true &&
    webLlmMaxTokens > 0
      ? webLlmMaxTokens
      : DEFAULT_LLM_MAX_TOKENS;

  const brainOptions: BrainEngineOptions = {
    webLlmModel: resolvedWebLlmModel,
    webLlmFallbackModel,
    enableOomFallback:
      typeof enableOomFallback === 'boolean' ? enableOomFallback : true,
    reasoning: options.reasoning,
    onLlmOomFallback: (info: LlmOomFallbackInfo, ...args: unknown[]) => {
      return callOptionEvent(
        options,
        widget,
        'onLlmOomFallback',
        info,
        ...args
      );
    },
    webLlmMaxTokens: resolvedWebLlmMaxTokens,
    webLlmTemperature,
    webLlmIsStream,
    preloadWebLLM: rootStore.getState().preloadWebLLM,
    autoFallbackWebLLM: rootStore.getState().autoFallbackWebLLM,
    enableAutoContinue: rootStore.getState().enableAutoContinue,
    maxAutoContinuations: rootStore.getState().maxAutoContinuations,
    autoContinueMode: rootStore.getState().autoContinueMode,
    autoContinuePrompt: rootStore.getState().autoContinuePrompt,
    avatarMode: rootStore.getState().avatarMode,
    enableMemory: rootStore.getState().enableMemory,
    isolateModeHistory: rootStore.getState().isolateModeHistory,
    enableAiProvider: rootStore.getState().enableAiProvider,
    onBrainFallback(
      fromEngine: string,
      toEngine: string,
      error?: unknown,
      ...args: unknown[]
    ) {
      return callOptionEvent(
        options,
        widget,
        'onBrainFallback',
        fromEngine,
        toEngine,
        error,
        ...args
      );
    },
    maxHistoryTurns,
    memoryKey,
    memoryAdapter,
    modes: rootStore.getState().modes,
    assistantKnowledgeUrl,
    knowledgeUrl,
    sharedKnowledgeUrl,
    companionKnowledgeUrl,
    assistantKnowledge,
    knowledge,
    sharedKnowledge,
    companionKnowledge,
    fallback,
    assistantFallback,
    companionFallback,
    knowledgeLimit,
    ragTopK,
    knowledgeFilter,
    aiProviderBaseUrl,
    aiProviderModel,
    aiProviderHeaders,
    aiProviderCreateFetchOptions,
    aiProviderCreateFetchPayload,
    aiProviderResponseFormat,
    aiProviderPingUrl,
    aiProviderAutoPing,
    aiProviderChatUrl,
    aiProviderMaxTokens:
      typeof aiProviderMaxTokens === 'number' &&
      Number.isFinite(aiProviderMaxTokens) === true &&
      aiProviderMaxTokens > 0
        ? aiProviderMaxTokens
        : DEFAULT_AI_PROVIDER_MAX_TOKENS,
    aiProviderTemperature,
    aiProviderIsStream,
    aiProviderExtractToolCalls: options.aiProviderExtractToolCalls,
    getTools: () => {
      const { toolsEngine } = getEngines();
      if (typeof toolsEngine === 'object' && toolsEngine !== null) {
        if (typeof toolsEngine.getAiAvailableTools === 'function') {
          return toolsEngine.getAiAvailableTools();
        }
        if (Array.isArray(toolsEngine.tools) === true) {
          return getAiAvailableTools(toolsEngine.tools);
        }
      }
      return [];
    },
    getToolByName: (toolName: string) => {
      const { toolsEngine } = getEngines();
      if (typeof toolsEngine === 'object' && toolsEngine !== null) {
        if (typeof toolsEngine.getToolByName === 'function') {
          return toolsEngine.getToolByName(toolName);
        }
        if (
          typeof toolName === 'string' &&
          toolName.trim() !== '' &&
          Array.isArray(toolsEngine.tools) === true
        ) {
          const targetName = toolName.trim();
          const matchedTool = toolsEngine.tools.find(
            (toolItem) =>
              typeof toolItem === 'object' &&
              toolItem !== null &&
              (toolItem.name === targetName ||
                normalizeTool(toolItem).name === targetName)
          );
          if (typeof matchedTool === 'object' && matchedTool !== null) {
            return normalizeTool(matchedTool);
          }
        }
      }
      return null;
    },
    offerToolConfirmation: (
      tool: ToolDefinition | unknown,
      toolArguments?: unknown,
      toolOptions?: unknown
    ) => {
      const { toolsEngine, skinEngine, brainEngine, speechEngine } =
        getEngines();
      if (
        typeof toolsEngine === 'object' &&
        toolsEngine !== null &&
        typeof toolsEngine.offerTool === 'function'
      ) {
        const defaultContext = {
          skinEngine,
          brainEngine,
          speechEngine,
          aiAvatarWidget: widget,
          store: rootStore,
          i18nEngine
        };
        const resolvedOptions =
          typeof toolOptions === 'object' && toolOptions !== null
            ? {
                ...(toolOptions as Record<string, unknown>),
                context: {
                  ...defaultContext,
                  ...(typeof (toolOptions as Record<string, unknown>)
                    .context === 'object' &&
                  (toolOptions as Record<string, unknown>).context !== null
                    ? ((toolOptions as Record<string, unknown>)
                        .context as Record<string, unknown>)
                    : {})
                }
              }
            : { context: defaultContext };

        toolsEngine.offerTool(
          tool as ToolDefinition,
          '',
          { confidence: 1, reason: 'ai_tool_call' },
          toolArguments as Record<string, unknown> | undefined,
          resolvedOptions
        );
      }
    },
    executeTool: async (
      tool: ToolDefinition | unknown,
      toolArguments?: unknown,
      toolOptions?: unknown
    ) => {
      const { toolsEngine, skinEngine, brainEngine, speechEngine } =
        getEngines();
      const defaultContext = {
        skinEngine,
        brainEngine,
        speechEngine,
        aiAvatarWidget: widget,
        store: rootStore,
        i18nEngine
      };

      const toolOptionsRecord =
        typeof toolOptions === 'object' && toolOptions !== null
          ? (toolOptions as Record<string, unknown>)
          : null;
      const toolOptionsInput =
        toolOptionsRecord !== null &&
        typeof toolOptionsRecord.input === 'object' &&
        toolOptionsRecord.input !== null
          ? (toolOptionsRecord.input as Record<string, unknown>)
          : {};

      const mergedContext = {
        ...defaultContext,
        ...(typeof toolOptionsInput.context === 'object' &&
        toolOptionsInput.context !== null
          ? (toolOptionsInput.context as Record<string, unknown>)
          : {})
      };
      const resolvedQuery =
        typeof toolOptionsInput.query === 'string'
          ? toolOptionsInput.query
          : '';
      const resolvedArgs =
        typeof toolArguments === 'object' && toolArguments !== null
          ? (toolArguments as Record<string, unknown>)
          : {};

      if (
        typeof toolsEngine === 'object' &&
        toolsEngine !== null &&
        typeof toolsEngine.executeToolDirectly === 'function'
      ) {
        const resolvedOptions =
          toolOptionsRecord !== null
            ? {
                ...toolOptionsRecord,
                input: {
                  ...toolOptionsInput,
                  context: mergedContext,
                  query: resolvedQuery
                }
              }
            : { input: { context: mergedContext, query: resolvedQuery } };

        return await toolsEngine.executeToolDirectly(
          tool as ToolDefinition,
          resolvedArgs,
          resolvedOptions
        );
      }

      // Fallback for minimal customEngines.tools (passes validateToolsEngine without executeToolDirectly)
      const targetTool =
        typeof tool === 'string' &&
        typeof brainOptions.getToolByName === 'function'
          ? brainOptions.getToolByName(tool)
          : (tool as ToolDefinition | null | undefined);

      if (
        typeof targetTool === 'object' &&
        targetTool !== null &&
        typeof targetTool.execute === 'function'
      ) {
        return await targetTool.execute({
          args: resolvedArgs,
          context: mergedContext,
          query: resolvedQuery
        });
      }

      return null;
    },
    buildLLMMessages: options.buildLLMMessages,

    i18nEngine,
    locale:
      typeof i18nEngine?.locale === 'string' && i18nEngine.locale !== ''
        ? i18nEngine.locale
        : rootStore.getState().locale,
    get gender() {
      return rootStore.getState().brainGender || rootStore.getState().gender;
    },
    systemContextTemplate,
    companionSystemContextTemplate,
    ragTemplate,
    customContext,
    languageRule,
    genderRule,
    compression,

    welcomeText: options.welcomeText,
    companionWelcomeText: options.companionWelcomeText,
    assistantWelcomeText: options.assistantWelcomeText,

    onLlmLoading(...args: unknown[]) {
      const { speechEngine } = getEngines();
      if (speechEngine !== null && typeof speechEngine === 'object') {
        assignPropertySafely(
          speechEngine,
          'spokenDisplayText',
          typeof i18nEngine?.t === 'function'
            ? i18nEngine.t('brain.llm.loading')
            : '開始下載 AI 大腦（約 1GB，只需第一次）…',
          'speechEngine'
        );
      }
      return callOptionEvent(options, widget, 'onLlmLoading', ...args);
    },
    onLlmLoadProgress(loadProgress: unknown, ...args: unknown[]) {
      const progressRatio =
        typeof loadProgress === 'number'
          ? loadProgress
          : typeof loadProgress === 'object' &&
              loadProgress !== null &&
              'progress' in loadProgress &&
              typeof (loadProgress as { progress?: unknown }).progress ===
                'number'
            ? (loadProgress as { progress: number }).progress
            : 0;
      const uiDom = getUiDom();
      const llmButtonEl = uiDom?.llmButtonEl;
      if (llmButtonEl instanceof HTMLElement) {
        llmButtonEl.textContent = '🧠 ' + Math.round(progressRatio * 100) + '%';
      }
      return callOptionEvent(
        options,
        widget,
        'onLlmLoadProgress',
        loadProgress,
        ...args
      );
    },
    onLlmLoaded(...args: unknown[]) {
      const { speechEngine } = getEngines();
      const uiDom = getUiDom();
      const llmButtonEl = uiDom?.llmButtonEl;
      if (llmButtonEl instanceof HTMLElement) {
        llmButtonEl.textContent = '🧠✓';
        llmButtonEl.setAttribute('css-llm-on', 'true');
      }
      const loadedMsg =
        typeof i18nEngine?.t === 'function'
          ? i18nEngine.t('brain.llm.loaded')
          : 'AI 大腦啟用完成，現在我可以聊得更自然囉！';
      if (speechEngine !== null && typeof speechEngine === 'object') {
        assignPropertySafely(
          speechEngine,
          'spokenAudioText',
          loadedMsg,
          'speechEngine'
        );
        assignPropertySafely(
          speechEngine,
          'spokenDisplayText',
          loadedMsg,
          'speechEngine'
        );
      }
      return callOptionEvent(options, widget, 'onLlmLoaded', ...args);
    },
    onLlmLoadError(error?: unknown, ...args: unknown[]) {
      const { speechEngine } = getEngines();
      const uiDom = getUiDom();
      const llmButtonEl = uiDom?.llmButtonEl;
      if (llmButtonEl instanceof HTMLElement) {
        llmButtonEl.textContent = '🧠✗';
      }
      const errorMsg =
        typeof error === 'object' &&
        error !== null &&
        'message' in error &&
        typeof (error as { message?: unknown }).message === 'string'
          ? (error as { message: string }).message
          : String(error || '');

      if (speechEngine !== null && typeof speechEngine === 'object') {
        assignPropertySafely(
          speechEngine,
          'spokenDisplayText',
          typeof i18nEngine?.t === 'function'
            ? i18nEngine.t('brain.llm.error', {
                error: errorMsg
              })
            : 'AI 大腦載入失敗：' + errorMsg,
          'speechEngine'
        );
      }
      notifyWidgetError(widget, error, errorMsg || 'WebLLM load error');
      return callOptionEvent(options, widget, 'onLlmLoadError', error, ...args);
    },
    onLlmChatting(response?: unknown, ...args: unknown[]) {
      return callOptionEvent(
        options,
        widget,
        'onLlmChatting',
        response,
        ...args
      );
    },
    onLlmStreamChatting(chunk?: unknown, ...args: unknown[]) {
      return callOptionEvent(
        options,
        widget,
        'onLlmStreamChatting',
        chunk,
        ...args
      );
    },
    onAiProviderConnecting(...args: unknown[]) {
      rootStore.setState({
        aiProviderStatus: AI_PROVIDER_STATUS_MAP.CONNECTING,
        aiProviderError: null
      });
      const uiDom = getUiDom();
      const llmButtonEl = uiDom?.llmButtonEl;
      if (llmButtonEl instanceof HTMLElement) {
        llmButtonEl.textContent = '🧠…';
        llmButtonEl.title =
          typeof i18nEngine?.t === 'function'
            ? i18nEngine.t('brain.aiProvider.connecting')
            : 'AI 伺服器大腦（連線中）';
      }
      return callOptionEvent(
        options,
        widget,
        'onAiProviderConnecting',
        ...args
      );
    },
    onAiProviderConnected(
      response?: unknown,
      _fetchOptions?: unknown,
      aiProvider?: unknown,
      ...args: unknown[]
    ) {
      const uiDom = getUiDom();
      const isConnectionSuccessful =
        typeof response === 'object' &&
        response !== null &&
        'ok' in response &&
        (response as { ok?: unknown }).ok === true;

      rootStore.setState({
        aiProviderStatus:
          isConnectionSuccessful === true
            ? AI_PROVIDER_STATUS_MAP.CONNECTED
            : AI_PROVIDER_STATUS_MAP.ERROR,
        aiProviderError:
          isConnectionSuccessful === true
            ? null
            : 'AI Provider connection failed'
      });

      const llmButtonEl = uiDom?.llmButtonEl;

      const aiProviderObj =
        typeof aiProvider === 'object' && aiProvider !== null
          ? (aiProvider as { model?: unknown })
          : null;
      const aiProviderModelName =
        typeof aiProviderObj?.model === 'string' ? aiProviderObj.model : '';

      if (llmButtonEl instanceof HTMLElement) {
        llmButtonEl.textContent =
          isConnectionSuccessful === true ? '🧠✓' : '🧠✗';
        if (isConnectionSuccessful === true) {
          llmButtonEl.setAttribute('css-llm-on', 'true');
        } else {
          llmButtonEl.removeAttribute('css-llm-on');
        }
        llmButtonEl.setAttribute(
          'aria-pressed',
          String(isConnectionSuccessful === true)
        );
        if (isConnectionSuccessful === true) {
          llmButtonEl.title =
            typeof i18nEngine?.t === 'function'
              ? i18nEngine.t('brain.aiProvider.connected', {
                  model: aiProviderModelName
                })
              : 'AI 伺服器：已連線 ' + aiProviderModelName;
        } else {
          llmButtonEl.title =
            typeof i18nEngine?.t === 'function'
              ? i18nEngine.t('brain.aiProvider.error')
              : 'AI 伺服器連不上（檢查 AI 伺服器是否在跑 / CORS）';
        }
      }
      if (isConnectionSuccessful === true) {
        setTimeout(() => {
          const { brainEngine: currentBrain, speechEngine: currentSpeech } =
            getEngines();
          if (currentSpeech !== null && typeof currentSpeech === 'object') {
            const resolvedModelName =
              aiProviderModelName !== ''
                ? aiProviderModelName
                : typeof currentBrain?.aiProvider?.model === 'string'
                  ? currentBrain.aiProvider.model
                  : '';
            assignPropertySafely(
              currentSpeech,
              'spokenDisplayText',
              typeof i18nEngine?.t === 'function'
                ? i18nEngine.t('brain.aiProvider.connectedMsg', {
                    model: resolvedModelName
                  })
                : '已接上 AI 伺服器大腦（' +
                    resolvedModelName +
                    '）🧠 問我問題吧！',
              'speechEngine'
            );
          }
        }, 1300);
      }
      return callOptionEvent(
        options,
        widget,
        'onAiProviderConnected',
        response,
        _fetchOptions,
        aiProvider,
        ...args
      );
    },
    onAiProviderError(error?: unknown, ...args: unknown[]) {
      const errorMsg =
        typeof error === 'object' &&
        error !== null &&
        'message' in error &&
        typeof (error as { message?: unknown }).message === 'string'
          ? (error as { message: string }).message
          : String(error || 'AI Provider connection error');

      rootStore.setState({
        aiProviderStatus: AI_PROVIDER_STATUS_MAP.ERROR,
        aiProviderError: errorMsg
      });

      const uiDom = getUiDom();
      const llmButtonEl = uiDom?.llmButtonEl;
      if (llmButtonEl instanceof HTMLElement) {
        llmButtonEl.textContent = '🧠✗';
        llmButtonEl.removeAttribute('css-llm-on');
        llmButtonEl.setAttribute('aria-pressed', 'false');
        llmButtonEl.title =
          typeof i18nEngine?.t === 'function'
            ? i18nEngine.t('brain.aiProvider.error')
            : 'AI 伺服器連不上（檢查 AI 伺服器是否在跑 / CORS）';
      }
      notifyWidgetError(widget, error, errorMsg);
      return callOptionEvent(
        options,
        widget,
        'onAiProviderError',
        error,
        ...args
      );
    },
    onAiProviderChatting(response?: unknown, ...args: unknown[]) {
      return callOptionEvent(
        options,
        widget,
        'onAiProviderChatting',
        response,
        ...args
      );
    },
    onAiProviderStreamChatting(chunk?: unknown, ...args: unknown[]) {
      return callOptionEvent(
        options,
        widget,
        'onAiProviderStreamChatting',
        chunk,
        ...args
      );
    },
    onSummaryUpdate(summary?: unknown, ...args: unknown[]) {
      return callOptionEvent(
        options,
        widget,
        'onSummaryUpdate',
        summary,
        ...args
      );
    },
    onSummarizingChange(isSummarizing: boolean, ...args: unknown[]) {
      return callOptionEvent(
        options,
        widget,
        'onSummarizingChange',
        isSummarizing,
        ...args
      );
    },
    onAddChatMessage(chatMessageItem?: unknown, ...args: unknown[]) {
      const uiDom = getUiDom();
      if (uiDom?.historyPanelEl?.getAttribute('css-is-open') === 'true') {
        renderHistory(widget);
      }
      return callOptionEvent(
        options,
        widget,
        'onAddChatMessage',
        chatMessageItem,
        ...args
      );
    },
    onUpdateChatMessage(chatMessageItem?: unknown, ...args: unknown[]) {
      const uiDom = getUiDom();
      if (uiDom?.historyPanelEl?.getAttribute('css-is-open') === 'true') {
        renderHistory(widget);
      }
      return callOptionEvent(
        options,
        widget,
        'onUpdateChatMessage',
        chatMessageItem,
        ...args
      );
    },
    onChatHistoryChange(chatLog?: unknown, ...args: unknown[]) {
      return callOptionEvent(
        options,
        widget,
        'onChatHistoryChange',
        chatLog,
        ...args
      );
    },
    onSpokenAudioPlayNow(text: string, ...args: unknown[]) {
      const { speechEngine, skinEngine } = getEngines();
      if (
        typeof skinEngine === 'object' &&
        skinEngine !== null &&
        skinEngine.gestureName === 'thinking'
      ) {
        assignPropertySafely(
          skinEngine,
          'gestureName',
          'neutral',
          'skinEngine'
        );
      }
      if (typeof speechEngine?.speak === 'function') {
        speechEngine.speak(text);
      }
      if (
        speechEngine !== null &&
        typeof speechEngine === 'object' &&
        speechEngine.isMuted === true &&
        typeof speechEngine.onUtteranceEnd === 'function'
      ) {
        speechEngine.onUtteranceEnd();
      }
      return callOptionEvent(
        options,
        widget,
        'onSpokenAudioPlayNow',
        text,
        ...args
      );
    },
    onSpokenDisplayTextChange(text: string) {
      const { speechEngine } = getEngines();
      if (speechEngine !== null && typeof speechEngine === 'object') {
        assignPropertySafely(
          speechEngine,
          'spokenDisplayText',
          text,
          'speechEngine'
        );
      }
    },
    onSpokenAudioTextChange(text: string) {
      const { speechEngine } = getEngines();
      if (speechEngine !== null && typeof speechEngine === 'object') {
        assignPropertySafely(
          speechEngine,
          'spokenAudioText',
          text,
          'speechEngine'
        );
      }
    },
    onSentimentChange(sentiment: string, ...args: unknown[]) {
      const { skinEngine } = getEngines();
      if (typeof skinEngine === 'object' && skinEngine !== null) {
        if (typeof skinEngine.setEmotion === 'function') {
          skinEngine.setEmotion(sentiment);
        } else if (skinEngine.gestureName !== undefined) {
          assignPropertySafely(
            skinEngine,
            'gestureName',
            sentiment,
            'skinEngine'
          );
        }
      }
      return callOptionEvent(
        options,
        widget,
        'onEmotionChange',
        sentiment,
        ...args
      );
    },
    onStreamStart: streamPipeline.onStreamStart,
    onStreamChunk: streamPipeline.onStreamChunk,
    onStreamEnd: streamPipeline.onStreamEnd,
    onReasoningStart: streamPipeline.onReasoningStart,
    onReasoningChunk: streamPipeline.onReasoningChunk,
    onReasoningEnd: streamPipeline.onReasoningEnd,
    onAutoContinueStart: streamPipeline.onAutoContinueStart,
    onAutoContinueWait: streamPipeline.onAutoContinueWait,
    onAutoContinueResume: streamPipeline.onAutoContinueResume,
    onAutoContinueEnd: streamPipeline.onAutoContinueEnd,
    onToolNotFound(info?: unknown, ...args: unknown[]) {
      return callOptionEvent(
        options,
        widget,
        'onToolNotFound',
        info,
        widget,
        ...args
      );
    },
    onToolError(info?: unknown, ...args: unknown[]) {
      if (typeof options.onToolError === 'function') {
        return callOptionEvent(
          options,
          widget,
          'onToolError',
          info,
          widget,
          ...args
        );
      }
      const toolError =
        typeof info === 'object' && info !== null && 'error' in info
          ? (info as { error?: unknown }).error
          : info;
      notifyWidgetError(widget, toolError, 'Tool execution error');
      return undefined;
    }
  };

  let brainEngine: BrainEngine | null = null;
  let useCustomBrainEngine = false;
  const customBrain = customEngines.brain;
  const isPrebuiltCustomBrain =
    typeof customBrain === 'object' && customBrain !== null;

  if (
    typeof customBrain === 'function' ||
    (typeof customBrain === 'object' && customBrain !== null)
  ) {
    try {
      const customInstance =
        typeof customBrain === 'function'
          ? await customBrain(brainOptions, widget)
          : customBrain;

      const validation = validateBrainEngine(customInstance);
      if (validation.isValid === true) {
        brainEngine = customInstance;
        useCustomBrainEngine = true;
      } else {
        console.error(
          `[AvatarBot] 自訂 brainEngine 驗證失敗，缺少以下實作: ${validation.missing.join(', ')}。將退回使用預設引擎。`
        );
      }
    } catch (error) {
      console.error(
        `[AvatarBot] 初始化自訂 brainEngine 發生錯誤:`,
        error,
        `將退回使用預設引擎。`
      );
    }
  }

  if (useCustomBrainEngine === false) {
    brainEngine = await initBrainEngine(brainOptions);
  } else if (brainEngine !== null) {
    if (
      brainEngine.aiProvider?.isReady === true &&
      rootStore.getState().aiProviderStatus !== AI_PROVIDER_STATUS_MAP.CONNECTED
    ) {
      rootStore.setState({
        aiProviderStatus: AI_PROVIDER_STATUS_MAP.CONNECTED,
        aiProviderError: null
      });
    }
    if (isPrebuiltCustomBrain === true) {
      if (typeof options.avatarMode === 'string' && options.avatarMode !== '') {
        const targetAvatarMode = rootStore.getState().avatarMode;
        if (brainEngine.avatarMode !== targetAvatarMode) {
          assignPropertySafely(
            brainEngine,
            'avatarMode',
            targetAvatarMode,
            'brainEngine'
          );
        }
      }

      if (
        typeof options.locale === 'string' &&
        options.locale !== '' &&
        typeof brainEngine.setLocale === 'function'
      ) {
        const targetLocale = rootStore.getState().locale;
        if (
          typeof targetLocale === 'string' &&
          targetLocale !== '' &&
          brainEngine.locale !== targetLocale
        ) {
          brainEngine.setLocale(targetLocale);
        }
      }

      if (
        isValidGender(options.brainGender) === true &&
        typeof brainEngine.setGender === 'function'
      ) {
        const storeBrainGender = rootStore.getState().brainGender;
        const targetBrainGender: Gender =
          isValidGender(storeBrainGender) === true
            ? storeBrainGender
            : options.brainGender;
        if (brainEngine.gender !== targetBrainGender) {
          brainEngine.setGender(targetBrainGender);
        }
      }
    }
  }

  return brainEngine;
}

export interface SetupSpeechParams {
  options: AvatarBotOptions;
  widget: AiAvatarWidget;
  rootStore: AvatarBotStore;
  i18nEngine: I18nEngine;
  getEngines: GetEnginesFn;
  getUiDom: () => UiDom | null;
  handleUser: (text?: string) => void;
  onTapAvatar: () => void;
  streamPipeline: StreamPipeline;
  neuralVoice: string;
  baseNeuralVoice?: string;
}

/**
 * Creates and initializes the Speech engine instance (STT and TTS).
 */
export async function setupSpeechEngine({
  options,
  widget,
  rootStore,
  i18nEngine,
  getEngines,
  getUiDom,
  handleUser,
  onTapAvatar,
  streamPipeline,
  neuralVoice,
  baseNeuralVoice
}: SetupSpeechParams): Promise<SpeechEngine> {
  const {
    customEngines = {},
    ttsEndpoint,
    neuralVoice: configuredNeuralVoice,
    ttsFetchAudio,
    ttsPlaybackRate,
    isMuted
  } = options;

  const customTts = customEngines.tts;
  const customStt = customEngines.stt;

  const resolvedTtsEndpoint =
    typeof ttsEndpoint === 'string' ? ttsEndpoint : DEFAULT_TTS_ENDPOINT;

  const hasPersistentVoiceConfig =
    typeof configuredNeuralVoice === 'function' ||
    (typeof configuredNeuralVoice === 'object' &&
      configuredNeuralVoice !== null);
  const hasInitialModeVoiceOverride =
    typeof baseNeuralVoice === 'string' &&
    baseNeuralVoice !== '' &&
    typeof neuralVoice === 'string' &&
    neuralVoice !== '' &&
    neuralVoice !== baseNeuralVoice;
  const hasExplicitPlaybackRate =
    typeof ttsPlaybackRate === 'number' &&
    Number.isFinite(ttsPlaybackRate) === true &&
    ttsPlaybackRate > 0;
  const hasExplicitMuted = typeof isMuted === 'boolean';

  const speechOptions: SpeechEngineOptions = {
    customEngines: {
      tts:
        typeof customTts === 'function'
          ? (ttsOptions: TTSEngineOptions) => customTts(ttsOptions, widget)
          : customTts || undefined,
      stt:
        typeof customStt === 'function'
          ? (sttOptions: STTEngineOptions) => customStt(sttOptions, widget)
          : customStt || undefined
    },
    ttsEndpoint: resolvedTtsEndpoint,
    neuralVoice:
      hasPersistentVoiceConfig === true ? configuredNeuralVoice : neuralVoice,
    ...(typeof ttsFetchAudio === 'function' ? { ttsFetchAudio } : {}),
    ...(hasExplicitPlaybackRate === true
      ? { playbackRate: ttsPlaybackRate }
      : {}),
    ...(hasExplicitMuted === true ? { isMuted } : {}),
    locale: rootStore.getState().locale,
    get gender() {
      return rootStore.getState().speechGender || rootStore.getState().gender;
    },
    onSpokenDisplayTextChange(newSpeakingLabel: string) {
      const uiDom = getUiDom();
      const hasText =
        typeof newSpeakingLabel === 'string' && newSpeakingLabel !== '';
      if (typeof uiDom?.updateBubble === 'function') {
        if (hasText === true) {
          uiDom.updateBubble(newSpeakingLabel, {
            show: true,
            isThinking: false
          });
        } else {
          uiDom.updateBubble(undefined, { show: false, isThinking: false });
        }
      } else if (uiDom?.bubbleEl instanceof HTMLElement) {
        uiDom.bubbleEl.textContent = newSpeakingLabel;
        if (hasText === true) {
          uiDom.bubbleEl.setAttribute('css-is-show', 'true');
        } else {
          uiDom.bubbleEl.removeAttribute('css-is-show');
        }
        uiDom.bubbleEl.removeAttribute('css-is-thinking');
      }
      callOptionEvent(
        options,
        widget,
        'onSpokenDisplayTextChange',
        newSpeakingLabel
      );
    },
    onSpokenDisplayTextTimeout() {
      const uiDom = getUiDom();
      if (typeof uiDom?.updateBubble === 'function') {
        uiDom.updateBubble(undefined, { show: false });
      } else if (uiDom?.bubbleEl instanceof HTMLElement) {
        uiDom.bubbleEl.removeAttribute('css-is-show');
      }
      callOptionEvent(options, widget, 'onSpokenDisplayTextTimeout');
    },
    onMicStateChange(isListening: boolean, isContinuousSession: boolean) {
      const uiDom = getUiDom();
      if (typeof uiDom?.updateMicState === 'function') {
        const currentAvatarMode = rootStore.getState().avatarMode;
        uiDom.updateMicState({
          isListening,
          isContinuousSession,
          avatarMode: currentAvatarMode as AvatarMode,
          i18nEngine
        });
      }
      callOptionEvent(
        options,
        widget,
        'onMicStateChange',
        isListening,
        isContinuousSession
      );
    },
    onVoiceStatusChange(
      isContinuousSession: boolean,
      text?: string,
      state?: string,
      level?: number
    ) {
      const uiDom = getUiDom();
      if (typeof uiDom?.updateVoiceStatus === 'function') {
        uiDom.updateVoiceStatus({
          isContinuousSession,
          text,
          state,
          level,
          i18nEngine
        });
      }
      callOptionEvent(
        options,
        widget,
        'onVoiceStatusChange',
        isContinuousSession,
        text,
        state,
        level
      );
    },
    onUserInput: (text: string) => {
      return handleUser(text);
    },
    onTapAvatar: () => {
      return onTapAvatar();
    },
    onInterrupt: () => {
      streamPipeline.onInterrupt();
    },
    onSpeechWait: (speechSequenceId?: string | number) => {
      streamPipeline.onSpeechWait(speechSequenceId);
    },
    onLanguageChange(locale: string, localeLabel: string, shortLabel?: string) {
      const uiDom = getUiDom();
      if (uiDom?.langButtonEl instanceof HTMLButtonElement) {
        uiDom.langButtonEl.textContent =
          typeof shortLabel === 'string' && shortLabel !== ''
            ? shortLabel
            : localeLabel;
      }
      callOptionEvent(
        options,
        widget,
        'onLocaleChange',
        locale,
        localeLabel,
        shortLabel
      );
    },
    onSpeakStart: (text: string) => {
      const { speechEngine, skinEngine } = getEngines();
      if (
        typeof speechEngine?.subscribe !== 'function' &&
        typeof skinEngine === 'object' &&
        skinEngine !== null &&
        typeof skinEngine.setIsSpeaking === 'function'
      ) {
        skinEngine.setIsSpeaking(true);
      }
      callOptionEvent(options, widget, 'onSpeakStart', text);
    },
    onSpeaking: (text: string) => {
      callOptionEvent(options, widget, 'onSpeaking', text);
    },
    onSpeakEnd: () => {
      const { speechEngine, skinEngine } = getEngines();
      if (typeof skinEngine === 'object' && skinEngine !== null) {
        if (
          typeof speechEngine?.subscribe !== 'function' &&
          typeof skinEngine.setIsSpeaking === 'function'
        ) {
          skinEngine.setIsSpeaking(false);
        }
        if (typeof skinEngine.setEmotion === 'function') {
          skinEngine.setEmotion('neutral');
        }
      }
      callOptionEvent(options, widget, 'onSpeakEnd');
    }
  };

  const customSpeech = customEngines.speech;
  const isPrebuiltCustomSpeech =
    typeof customSpeech === 'object' && customSpeech !== null;

  if (
    typeof customSpeech === 'function' ||
    (typeof customSpeech === 'object' && customSpeech !== null)
  ) {
    try {
      const customInstance =
        typeof customSpeech === 'function'
          ? await customSpeech(speechOptions, widget)
          : customSpeech;
      const validation = validateSpeechEngine(customInstance);
      if (validation.isValid === true) {
        if (isPrebuiltCustomSpeech === true) {
          if (
            typeof options.locale === 'string' &&
            options.locale !== '' &&
            typeof customInstance.setLocale === 'function'
          ) {
            const targetLocale = rootStore.getState().locale;
            if (
              typeof targetLocale === 'string' &&
              targetLocale !== '' &&
              customInstance.locale !== targetLocale
            ) {
              customInstance.setLocale(targetLocale);
            }
          }
          if (
            isValidGender(options.speechGender) === true &&
            typeof customInstance.setGender === 'function'
          ) {
            const storeSpeechGender = rootStore.getState().speechGender;
            const targetSpeechGender: Gender =
              isValidGender(storeSpeechGender) === true
                ? storeSpeechGender
                : options.speechGender;
            if (customInstance.gender !== targetSpeechGender) {
              customInstance.setGender(targetSpeechGender);
            }
          }
          if (hasExplicitMuted === true && customInstance.isMuted !== isMuted) {
            assignPropertySafely(
              customInstance,
              'isMuted',
              isMuted,
              'speechEngine'
            );
          }
          if (
            hasExplicitPlaybackRate === true &&
            customInstance.playbackRate !== ttsPlaybackRate
          ) {
            assignPropertySafely(
              customInstance,
              'playbackRate',
              ttsPlaybackRate,
              'speechEngine'
            );
          }
        } else if (
          hasPersistentVoiceConfig === true &&
          hasInitialModeVoiceOverride === true &&
          customInstance.neuralVoice !== neuralVoice
        ) {
          assignPropertySafely(
            customInstance,
            'neuralVoice',
            neuralVoice,
            'speechEngine'
          );
        }
        return customInstance;
      }
      console.error(
        `[AvatarBot] 自訂 speechEngine 驗證失敗，缺少以下實作: ${validation.missing.join(', ')}。將退回使用預設引擎。`
      );
    } catch (error) {
      console.error(
        `[AvatarBot] 初始化自訂 speechEngine 發生錯誤:`,
        error,
        `將退回使用預設引擎。`
      );
    }
  }

  const speechEngine = await initSpeechEngine(speechOptions);

  const isPrebuiltCustomTts =
    typeof customTts === 'object' &&
    customTts !== null &&
    validateTTSEngine(customTts).isValid === true;
  const isPrebuiltCustomStt =
    typeof customStt === 'object' &&
    customStt !== null &&
    validateSTTEngine(customStt).isValid === true;

  if (
    isPrebuiltCustomTts === false &&
    hasPersistentVoiceConfig === true &&
    hasInitialModeVoiceOverride === true &&
    speechEngine.neuralVoice !== neuralVoice
  ) {
    assignPropertySafely(
      speechEngine,
      'neuralVoice',
      neuralVoice,
      'speechEngine'
    );
  }

  const hasExplicitLocale =
    typeof options.locale === 'string' && options.locale !== '';
  const targetLocale = rootStore.getState().locale;
  let didSyncPrebuiltTts = false;

  if (
    hasExplicitLocale === true &&
    typeof targetLocale === 'string' &&
    targetLocale !== ''
  ) {
    if (
      isPrebuiltCustomTts === true &&
      typeof customTts.setLocale === 'function' &&
      customTts.locale !== targetLocale
    ) {
      customTts.setLocale(targetLocale);
      didSyncPrebuiltTts = true;
    }
    if (
      isPrebuiltCustomStt === true &&
      typeof customStt.setLocale === 'function' &&
      customStt.locale !== targetLocale
    ) {
      customStt.setLocale(targetLocale);
    }
  }

  if (
    isPrebuiltCustomTts === true &&
    isValidGender(options.speechGender) === true &&
    typeof customTts.setGender === 'function'
  ) {
    const storeSpeechGender = rootStore.getState().speechGender;
    const targetSpeechGender: Gender =
      isValidGender(storeSpeechGender) === true
        ? storeSpeechGender
        : options.speechGender;
    const currentTtsGender =
      typeof customTts.getState === 'function'
        ? customTts.getState()?.gender
        : undefined;
    if (currentTtsGender !== targetSpeechGender) {
      customTts.setGender(targetSpeechGender);
      didSyncPrebuiltTts = true;
    }
  }

  if (
    isPrebuiltCustomTts === true &&
    didSyncPrebuiltTts === true &&
    typeof speechEngine.setState === 'function'
  ) {
    const ttsState =
      typeof customTts.getState === 'function'
        ? customTts.getState()
        : undefined;
    const mirrorUpdates: Partial<SpeechEngineState> = {};
    if (
      typeof customTts.locale === 'string' &&
      customTts.locale !== '' &&
      speechEngine.locale !== customTts.locale
    ) {
      mirrorUpdates.locale = customTts.locale;
    }
    if (
      isValidGender(ttsState?.gender) === true &&
      speechEngine.gender !== ttsState.gender
    ) {
      mirrorUpdates.gender = ttsState.gender;
    }
    if (
      typeof ttsState?.neuralVoice === 'string' &&
      ttsState.neuralVoice !== '' &&
      speechEngine.neuralVoice !== ttsState.neuralVoice
    ) {
      mirrorUpdates.neuralVoice = ttsState.neuralVoice;
    }
    if (Object.keys(mirrorUpdates).length > 0) {
      speechEngine.setState(mirrorUpdates);
    }
  }

  return speechEngine;
}

export interface SetupToolsParams {
  options: AvatarBotOptions;
  widget: AiAvatarWidget;
  rootStore?: AvatarBotStore;
  i18nEngine?: I18nEngine | null;
  getEngines: GetEnginesFn;
  getUiDom: () => UiDom | null;
}

/**
 * Creates and initializes the Tools engine instance for external function calls.
 */
export async function setupToolsEngine({
  options,
  widget,
  rootStore,
  i18nEngine,
  getEngines,
  getUiDom
}: SetupToolsParams): Promise<ToolsEngine | null> {
  const { customEngines = {} } = options;

  const customTools =
    Array.isArray(options.tools) && options.tools.length > 0
      ? options.tools
      : [];

  const emotionTools =
    options.enableEmotionTools !== false
      ? createEmotionToolsPlugin(options.emotionToolsOptions || {})
      : [];

  const gestureTools =
    options.enableGestureTools !== false
      ? createGestureToolsPlugin(options.gestureToolsOptions || {})
      : [];

  const initialTools = [...customTools, ...emotionTools, ...gestureTools];

  const toolsOptions: ToolsEngineOptions = {
    tools: initialTools,
    context: () => ({
      skinEngine: getEngines().skinEngine,
      brainEngine: getEngines().brainEngine,
      speechEngine: getEngines().speechEngine,
      aiAvatarWidget: widget,
      store: rootStore,
      i18nEngine
    }),
    confirmationTimeoutMs:
      typeof options.confirmationTimeoutMs === 'number'
        ? options.confirmationTimeoutMs
        : undefined,
    onToolCall: (
      pendingToolCall: Record<string, unknown>,
      ...args: unknown[]
    ) => {
      return callOptionEvent(
        options,
        widget,
        'onToolCall',
        pendingToolCall,
        widget,
        ...args
      );
    },
    onToolOffer: (info: ToolOfferInfo, ...args: unknown[]) => {
      return callOptionEvent(
        options,
        widget,
        'onToolOffer',
        info,
        widget,
        ...args
      );
    },
    onToolInputRequired: (info: ToolInputRequiredInfo, ...args: unknown[]) => {
      return callOptionEvent(
        options,
        widget,
        'onToolInputRequired',
        info,
        widget,
        ...args
      );
    },
    onToolAmbiguous: (info: ToolAmbiguousInfo, ...args: unknown[]) => {
      return callOptionEvent(
        options,
        widget,
        'onToolAmbiguous',
        info,
        widget,
        ...args
      );
    },
    onToolConfirm: (info: ToolConfirmInfo, ...args: unknown[]) => {
      return callOptionEvent(
        options,
        widget,
        'onToolConfirm',
        info,
        widget,
        ...args
      );
    },
    onToolCancel: (info: ToolCancelInfo, ...args: unknown[]) => {
      return callOptionEvent(
        options,
        widget,
        'onToolCancel',
        info,
        widget,
        ...args
      );
    },
    onToolExecute: (info: ToolExecuteInfo, ...args: unknown[]) => {
      return callOptionEvent(
        options,
        widget,
        'onToolExecute',
        info,
        widget,
        ...args
      );
    },
    onToolResult: (info: ToolResultData, ...args: unknown[]) => {
      return callOptionEvent(
        options,
        widget,
        'onToolResult',
        info,
        widget,
        ...args
      );
    },
    onToolEvent: (
      event: ToolEventName,
      payload: unknown,
      ...args: unknown[]
    ) => {
      return callOptionEvent(
        options,
        widget,
        'onToolEvent',
        event,
        payload,
        widget,
        ...args
      );
    },
    onAddChatMessage(
      role: string,
      text: string,
      messageOptions?: unknown,
      ...args: unknown[]
    ) {
      const { brainEngine } = getEngines();
      if (typeof brainEngine?.addChatMessage === 'function') {
        return brainEngine.addChatMessage(
          role,
          text,
          messageOptions as Parameters<
            NonNullable<typeof brainEngine>['addChatMessage']
          >[2]
        );
      }
      const safeOptions =
        typeof messageOptions === 'object' && messageOptions !== null
          ? (messageOptions as Record<string, unknown>)
          : {};
      const fallbackItem: ChatLogItem = {
        ...safeOptions,
        id:
          typeof safeOptions.id === 'string' && safeOptions.id !== ''
            ? safeOptions.id
            : `tool-${Date.now()}`,
        role: role === 'user' ? 'user' : 'assistant',
        text
      };
      callOptionEvent(
        options,
        widget,
        'onAddChatMessage',
        fallbackItem,
        ...args
      );
      return fallbackItem.id;
    },
    onUpdateChatMessage(
      messageId: string,
      text: string,
      updateOptions?: boolean | UpdateChatMessageOptions,
      ...args: unknown[]
    ) {
      const { brainEngine } = getEngines();
      if (typeof brainEngine?.updateChatMessage === 'function') {
        const resolvedOptions =
          typeof updateOptions === 'object' && updateOptions !== null
            ? updateOptions
            : typeof updateOptions === 'boolean'
              ? { streaming: updateOptions }
              : updateOptions;
        return brainEngine.updateChatMessage(messageId, text, resolvedOptions);
      }
      const safeUpdateOptions =
        typeof updateOptions === 'object' && updateOptions !== null
          ? updateOptions
          : typeof updateOptions === 'boolean'
            ? { streaming: updateOptions }
            : {};
      const fallbackItem: ChatLogItem = {
        ...safeUpdateOptions,
        id: messageId,
        role: 'assistant',
        text
      };
      callOptionEvent(
        options,
        widget,
        'onUpdateChatMessage',
        fallbackItem,
        ...args
      );
      return messageId;
    },
    onSetHistoryOpen(isOpen: boolean, ...args: unknown[]) {
      const nextOpen = isOpen === true;
      const uiDom = getUiDom();
      if (typeof uiDom === 'object' && uiDom !== null) {
        const contextForUi: UiContext =
          uiDom === widget.uiDom
            ? widget
            : {
                uiDom,
                brainEngine: getEngines().brainEngine,
                speechEngine: getEngines().speechEngine,
                toolsEngine: getEngines().toolsEngine,
                skinEngine: getEngines().skinEngine,
                i18nEngine
              };
        setHistoryOpen(contextForUi, nextOpen);
      }
      return callOptionEvent(
        options,
        widget,
        'onSetHistoryOpen',
        isOpen,
        ...args
      );
    },
    onRenderHistory(...args: unknown[]) {
      renderHistory(widget);
      return callOptionEvent(options, widget, 'onRenderHistory', ...args);
    },
    onSpokenAudioPlayNow(text: string, ...args: unknown[]) {
      const { speechEngine } = getEngines();
      if (
        typeof speechEngine === 'object' &&
        speechEngine !== null &&
        typeof speechEngine.speak === 'function'
      ) {
        speechEngine.speak(text);
      }
      return callOptionEvent(
        options,
        widget,
        'onSpokenAudioPlayNow',
        text,
        ...args
      );
    },
    getChatLog: () => getEngines().brainEngine?.chatLog || [],
    getChatSeq: () => getEngines().brainEngine?.chatSeq || 0,
    isConvoOn: () => getEngines().speechEngine?.isContinuousSession || false
  };

  let toolsEngine: ToolsEngine | null = null;
  let useCustomToolsEngine = false;
  const customToolsEngine = customEngines.tools;
  const isPrebuiltCustomTools =
    typeof customToolsEngine === 'object' && customToolsEngine !== null;

  if (
    typeof customToolsEngine === 'function' ||
    (typeof customToolsEngine === 'object' && customToolsEngine !== null)
  ) {
    try {
      const customInstance =
        typeof customToolsEngine === 'function'
          ? await customToolsEngine(toolsOptions, widget)
          : customToolsEngine;

      const validation = validateToolsEngine(customInstance);
      if (validation.isValid === true) {
        toolsEngine = customInstance;
        useCustomToolsEngine = true;
      } else {
        console.error(
          `[AvatarBot] 自訂 toolsEngine 驗證失敗，缺少以下實作: ${validation.missing.join(', ')}。將退回使用預設引擎。`
        );
      }
    } catch (error) {
      console.error(
        `[AvatarBot] 初始化自訂 toolsEngine 發生錯誤:`,
        error,
        `將退回使用預設引擎。`
      );
    }
  }

  if (useCustomToolsEngine === false) {
    toolsEngine = initToolsEngine(toolsOptions);
  }

  if (toolsEngine !== null) {
    if (
      useCustomToolsEngine === true &&
      isPrebuiltCustomTools === true &&
      Array.isArray(toolsEngine.tools) === true
    ) {
      const existingTools = toolsEngine.tools;
      const existingNames = new Set(existingTools.map((t) => t.name));
      const toolsToAdd = initialTools.filter((t) => !existingNames.has(t.name));
      if (toolsToAdd.length > 0) {
        assignPropertySafely(
          toolsEngine,
          'tools',
          [...existingTools, ...toolsToAdd],
          'toolsEngine'
        );
      }
    }
  }

  return toolsEngine;
}

export interface SetupSkinParams {
  options: AvatarBotOptions;
  widget: AiAvatarWidget;
  rootStore: AvatarBotStore;
  getEngines: GetEnginesFn;
  getUiDom: () => UiDom | null;
  stageEl: HTMLElement;
}

/**
 * Creates and initializes the Skin rendering engine instance (2D Live2D / 3D VRM).
 */
export async function setupSkinEngine({
  options,
  widget,
  rootStore,
  getEngines,
  getUiDom,
  stageEl
}: SetupSkinParams): Promise<SkinEngine | null> {
  const {
    live2dUrl,
    startMode,
    fitMode,
    vrmUrl,
    skin2d,
    skin3d,
    gesture,
    customEngines = {}
  } = options;

  const skinOptions: SkinEngineOptions = {
    stageEl,
    live2dUrl,
    startMode,
    fitMode,
    skin2d,
    vrmUrl,
    skin3d,
    gesture,
    get gender() {
      return rootStore.getState().skinGender || rootStore.getState().gender;
    },

    computeMouth() {
      const { speechEngine } = getEngines();
      return speechEngine?.computeMouth
        ? speechEngine.computeMouth()
        : undefined;
    },
    async onMounted() {
      const { brainEngine, speechEngine } = getEngines();
      if (speechEngine !== null && typeof speechEngine === 'object') {
        const welcomeMsg = await brainEngine?.getWelcomeText();
        assignPropertySafely(
          speechEngine,
          'spokenDisplayText',
          typeof welcomeMsg === 'string' ? welcomeMsg : '',
          'speechEngine'
        );
      }
      if (typeof widget.onReady === 'function') {
        widget.onReady(widget);
      }
    },
    on3DError(error?: unknown, ...args: unknown[]) {
      notifyWidgetError(widget, error, '3D rendering error');
      return callOptionEvent(options, widget, 'on3DError', error, ...args);
    },
    on2DError(error?: unknown, ...args: unknown[]) {
      const errorMsg =
        typeof error === 'object' &&
        error !== null &&
        'message' in error &&
        typeof (error as { message?: unknown }).message === 'string'
          ? (error as { message: string }).message
          : String(error || '');
      const uiDom = getUiDom();
      const directWarnEl = uiDom?.directWarnEl;
      if (directWarnEl instanceof HTMLElement) {
        directWarnEl.textContent = '2D 啟動失敗：' + errorMsg;
        directWarnEl.setAttribute('css-is-show', 'true');
        applyHiddenFallback(directWarnEl, false);
        if (
          typeof window === 'object' &&
          window !== null &&
          typeof window.getComputedStyle === 'function' &&
          window.getComputedStyle(directWarnEl).display === 'none'
        ) {
          directWarnEl.style.display = 'flex';
        }
      }
      notifyWidgetError(widget, error, errorMsg);
      return callOptionEvent(options, widget, 'on2DError', error, ...args);
    },
    onVrmFileChangeFail(error?: unknown, ...args: unknown[]) {
      console.error(error);
      const errorMsg =
        typeof error === 'object' &&
        error !== null &&
        'message' in error &&
        typeof (error as { message?: unknown }).message === 'string'
          ? (error as { message: string }).message
          : String(error || '');
      const { speechEngine } = getEngines();
      if (speechEngine !== null && typeof speechEngine === 'object') {
        assignPropertySafely(
          speechEngine,
          'spokenDisplayText',
          errorMsg,
          'speechEngine'
        );
      }
      notifyWidgetError(widget, error, errorMsg);
      return callOptionEvent(
        options,
        widget,
        'onVrmFileChangeFail',
        error,
        ...args
      );
    },
    onVrmFileChangeSuccess(vrmUrl?: string, ...args: unknown[]) {
      const { skinEngine: currentSkin, speechEngine } = getEngines();
      const rootState = rootStore?.getState?.() || {};
      const enableSkinModeToggle =
        typeof rootState.enableSkinModeToggle === 'boolean'
          ? rootState.enableSkinModeToggle
          : DEFAULT_ENABLE_SKIN_MODE_TOGGLE;

      const uiDom = getUiDom();
      if (uiDom?.skinModeButtonEl instanceof HTMLElement) {
        initSkinModeChangeButton(widget, {
          has2D: currentSkin?.has2D === true,
          has3D: currentSkin?.has3D === true,
          enableSkinModeToggle
        });
      }

      if (speechEngine !== null && typeof speechEngine === 'object') {
        assignPropertySafely(
          speechEngine,
          'spokenDisplayText',
          '換上你的角色了！🎭',
          'speechEngine'
        );
      }
      callOptionEvent(
        options,
        widget,
        'onVrmFileChangeSuccess',
        vrmUrl,
        ...args
      );
    },
    // TODO: 未來擴充「正在動作中」事件（如 `onGestureProgress`）並同步於此透傳
    onGestureStart(
      gestureName?: string,
      skinEngineInstance?: SkinEngine,
      ...args: unknown[]
    ) {
      callOptionEvent(
        options,
        widget,
        'onGestureStart',
        gestureName,
        skinEngineInstance,
        ...args
      );
    },
    onGestureEnd(
      gestureName?: string,
      skinEngineInstance?: SkinEngine,
      ...args: unknown[]
    ) {
      callOptionEvent(
        options,
        widget,
        'onGestureEnd',
        gestureName,
        skinEngineInstance,
        ...args
      );
    },
    onGestureError(
      error?: Error,
      gestureName?: string,
      skinEngineInstance?: SkinEngine,
      ...args: unknown[]
    ) {
      notifyWidgetError(
        widget,
        error,
        typeof gestureName === 'string' && gestureName !== ''
          ? `Gesture "${gestureName}" failed`
          : 'Gesture playback error'
      );
      callOptionEvent(
        options,
        widget,
        'onGestureError',
        error,
        gestureName,
        skinEngineInstance,
        ...args
      );
    },
    onModelChangeStart(newEngineMode: EngineMode, ...args: unknown[]) {
      const uiDom = getUiDom();
      if (uiDom?.skinModeButtonEl instanceof HTMLElement) {
        if (newEngineMode === ENGINE_MODE_MAP.threeDimensional) {
          uiDom.skinModeButtonEl.textContent = '3D';
        } else {
          uiDom.skinModeButtonEl.textContent = '2D';
        }
      }
      callOptionEvent(
        options,
        widget,
        'onModelChangeStart',
        newEngineMode,
        ...args
      );
    },
    onModelChangeEnd(
      renderer?: Renderer2D | Renderer3D | null,
      newMode?: EngineMode,
      ...args: unknown[]
    ) {
      const uiDom = getUiDom();
      const { skinEngine: currentSkin } = getEngines();
      const resolvedMode = newMode ?? currentSkin?.engineMode;
      if (uiDom?.skinModeButtonEl instanceof HTMLElement) {
        if (resolvedMode === ENGINE_MODE_MAP.threeDimensional) {
          uiDom.skinModeButtonEl.textContent = '3D';
        } else {
          uiDom.skinModeButtonEl.textContent = '2D';
        }
      }

      const invokeTap = (): void => {
        const { speechEngine } = getEngines();
        if (typeof speechEngine?.triggerTap === 'function') {
          speechEngine.triggerTap();
        } else if (typeof widget?.tap === 'function') {
          widget.tap();
        }
      };

      const resolvedAvatarModel = (
        typeof currentSkin?.avatarModel === 'object' &&
        currentSkin.avatarModel !== null
          ? currentSkin.avatarModel
          : (renderer as Partial<Renderer2D> | null | undefined)?.avatarModel
      ) as
        | { on?: (event: string, listener: () => void) => void }
        | null
        | undefined;
      if (
        typeof resolvedAvatarModel === 'object' &&
        resolvedAvatarModel !== null &&
        typeof resolvedAvatarModel.on === 'function'
      ) {
        const alreadyBoundAvatar =
          modelTapBoundAvatars.has(resolvedAvatarModel);
        modelTapBoundAvatars.set(resolvedAvatarModel, invokeTap);
        if (alreadyBoundAvatar === false) {
          resolvedAvatarModel.on(LIVE2D_HIT_EVENT, () => {
            modelTapBoundAvatars.get(resolvedAvatarModel)?.();
          });
        }
      }
      const resolvedCanvas =
        currentSkin?.renderer?.canvas ?? renderer?.canvas ?? null;
      if (
        typeof resolvedCanvas === 'object' &&
        resolvedCanvas !== null &&
        typeof resolvedCanvas.addEventListener === 'function'
      ) {
        const alreadyBoundCanvas = modelTapBoundCanvases.has(resolvedCanvas);
        modelTapBoundCanvases.set(resolvedCanvas, invokeTap);
        if (alreadyBoundCanvas === false) {
          resolvedCanvas.addEventListener('pointerdown', () => {
            modelTapBoundCanvases.get(resolvedCanvas)?.();
          });
        }
      }
      callOptionEvent(
        options,
        widget,
        'onModelChangeEnd',
        renderer,
        resolvedMode,
        ...args
      );
    },
    onModelChangeError(error?: Error, ...args: unknown[]) {
      notifyWidgetError(widget, error, 'Model change error');
      callOptionEvent(options, widget, 'onModelChangeError', error, ...args);
    }
  };

  let skinEngine: SkinEngine | null = null;
  let useCustomSkinEngine = false;
  const customSkin = customEngines.skin;
  const isPrebuiltCustomSkin =
    typeof customSkin === 'object' && customSkin !== null;

  if (
    typeof customSkin === 'function' ||
    (typeof customSkin === 'object' && customSkin !== null)
  ) {
    try {
      const customInstance =
        typeof customSkin === 'function'
          ? await customSkin(skinOptions, widget)
          : customSkin;

      const validation = validateSkinEngine(customInstance);
      if (validation.isValid === true) {
        if (
          isPrebuiltCustomSkin === true &&
          isValidGender(options.skinGender) === true &&
          typeof customInstance.setGender === 'function'
        ) {
          const storeSkinGender = rootStore.getState().skinGender;
          const targetSkinGender: Gender =
            isValidGender(storeSkinGender) === true
              ? storeSkinGender
              : options.skinGender;
          if (customInstance.gender !== targetSkinGender) {
            customInstance.setGender(targetSkinGender);
          }
        }
        skinEngine = customInstance;
        useCustomSkinEngine = true;
      } else {
        console.error(
          `[AvatarBot] 自訂 skinEngine 驗證失敗，缺少以下實作: ${validation.missing.join(', ')}。將退回使用預設引擎。`
        );
      }
    } catch (error) {
      console.error(
        `[AvatarBot] 初始化自訂 skinEngine 發生錯誤:`,
        error,
        `將退回使用預設引擎。`
      );
    }
  }

  if (useCustomSkinEngine === false) {
    skinEngine = initSkinEngine(skinOptions) || null;
  }

  return skinEngine;
}
