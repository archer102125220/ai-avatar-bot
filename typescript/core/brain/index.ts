import {
  createBrainStore,
  registerBrainStore,
  getBrainStore
} from './internal-store';
import { resolveLocalized } from '@/core/i18n';
import {
  STATE_MAP,
  AVATAR_MODE_MAP,
  DEFAULT_AVATAR_MODE,
  DEFAULT_LOCALE,
  DEFAULT_LLM_FALLBACK_MODEL,
  DEFAULT_LLM_MAX_TOKENS,
  DEFAULT_ENABLE_MEMORY,
  DEFAULT_ISOLATE_MODE_HISTORY,
  DEFAULT_MAX_HISTORY_TURNS,
  DEFAULT_MEMORY_KEY,
  BRAIN_ENGINE_TYPE_MAP,
  DEFAULT_ENABLE_AUTO_CONTINUE,
  DEFAULT_MAX_AUTO_CONTINUATIONS,
  AUTO_CONTINUE_MODE_MAP,
  DEFAULT_AUTO_CONTINUE_MODE,
  DEFAULT_REASONING_OPTIONS,
  REASONING_MODE_MAP
} from '@/core/constants';
import { normalizeTool, type ToolDefinition } from '@/core/tools';
import type {
  ReasoningStartInfo,
  ReasoningChunkInfo,
  ReasoningEndInfo,
  ReasoningMode,
  ReasoningOptions,
  LlmOomFallbackInfo
} from '@/core/types';
import type {
  BrainEngine,
  BrainEngineOptions,
  AvatarMode,
  KnowledgeEntry,
  CustomModeConfig,
  MemoryInstance,
  LLMEngine,
  AiProviderEngine,
  ChatLogItem,
  AddChatMessageOptions,
  UpdateChatMessageOptions
} from './types';
import { fetchKnowledge, findBestMatch } from './knowledge';
import { classifyEmotion, applyEmotionFromText } from './emotion';
import { initMemory, triggerRollingSummaryIfNeeded } from './memory';
import {
  getBrainMessage,
  getWelcomeText,
  buildDefaultLLMMessages
} from './messages';
import { initWebLLM, chatWithWebLLM } from './web-llm';
import { initAiProvider, chatWithAiProvider } from './ai-provider';

export * from './types';
export * from './compression';
export * from './knowledge';
export * from './emotion';
export * from './memory';
export * from './messages';
export * from './tool-calling';
export * from './web-llm';
export * from './ai-provider';
export * from './stream-parser';

/**
 * Normalizes and validates AI reasoning configuration options.
 * When `baseReasoning` is provided, omitted fields inherit from `baseReasoning` before falling back to defaults.
 */
export function normalizeReasoningOptions(
  rawReasoning?: ReasoningOptions | null,
  baseReasoning?: ReasoningOptions | null
): ReasoningOptions & {
  mode: ReasoningMode;
  showThinkingInBubble: boolean;
} {
  const rawObj =
    typeof rawReasoning === 'object' && rawReasoning !== null
      ? rawReasoning
      : undefined;
  const baseObj =
    typeof baseReasoning === 'object' && baseReasoning !== null
      ? baseReasoning
      : undefined;

  const isValidMode = (mode: unknown): mode is ReasoningMode =>
    mode === REASONING_MODE_MAP.always ||
    mode === REASONING_MODE_MAP.never ||
    mode === REASONING_MODE_MAP.auto;

  const resolvedMode: ReasoningMode = isValidMode(rawObj?.mode)
    ? rawObj.mode
    : isValidMode(baseObj?.mode)
      ? baseObj.mode
      : DEFAULT_REASONING_OPTIONS.mode;

  const resolvedShowThinkingInBubble: boolean =
    typeof rawObj?.showThinkingInBubble === 'boolean'
      ? rawObj.showThinkingInBubble
      : typeof baseObj?.showThinkingInBubble === 'boolean'
        ? baseObj.showThinkingInBubble
        : DEFAULT_REASONING_OPTIONS.showThinkingInBubble;

  const isValidPromptDirective = (
    directive: unknown
  ): directive is ReasoningOptions['promptDirective'] =>
    typeof directive === 'string' ||
    typeof directive === 'function' ||
    directive === false;

  let promptDirectivePatch: Pick<ReasoningOptions, 'promptDirective'> = {};
  if (rawObj !== undefined && 'promptDirective' in rawObj) {
    if (isValidPromptDirective(rawObj.promptDirective)) {
      promptDirectivePatch = { promptDirective: rawObj.promptDirective };
    }
  } else if (
    baseObj !== undefined &&
    isValidPromptDirective(baseObj.promptDirective)
  ) {
    promptDirectivePatch = { promptDirective: baseObj.promptDirective };
  }

  return {
    mode: resolvedMode,
    showThinkingInBubble: resolvedShowThinkingInBubble,
    ...promptDirectivePatch
  };
}

/**
 * Creates and initializes the Brain cognitive engine instance (orchestrating AI Provider, WebLLM, RAG knowledge, and memory).
 *
 * @param options - Brain engine options.
 * @returns Initialized Brain engine instance.
 */
export async function initBrainEngine(
  options: BrainEngineOptions = {}
): Promise<BrainEngine> {
  const {
    webLlmModel,
    preloadWebLLM = false,
    autoFallbackWebLLM = true,
    enableAutoContinue = DEFAULT_ENABLE_AUTO_CONTINUE,
    maxAutoContinuations = DEFAULT_MAX_AUTO_CONTINUATIONS,
    autoContinueMode = DEFAULT_AUTO_CONTINUE_MODE,
    autoContinuePrompt = null,
    sharedKnowledge,
    sharedKnowledgeUrl,
    assistantKnowledge,
    assistantKnowledgeUrl,
    knowledge = [],
    knowledgeUrl,
    companionKnowledge = [],
    companionKnowledgeUrl,
    fallback,
    assistantFallback,
    companionFallback,
    knowledgeLimit,
    ragTopK,
    knowledgeFilter = true,
    enableAiProvider,
    aiProviderModel,
    aiProviderBaseUrl,

    enableMemory = DEFAULT_ENABLE_MEMORY,
    isolateModeHistory = DEFAULT_ISOLATE_MODE_HISTORY,
    maxHistoryTurns = DEFAULT_MAX_HISTORY_TURNS,
    memoryKey = DEFAULT_MEMORY_KEY,
    memoryAdapter = null,
    compression = {},
    modes = {},

    welcomeText = null,
    companionWelcomeText = null,
    assistantWelcomeText = null,

    webLlmFallbackModel,
    enableOomFallback = true,
    webLlmMaxTokens,
    webLlmTemperature,
    webLlmIsStream,
    onLlmLoading,
    onLlmLoadProgress,
    onLlmLoaded,
    onLlmLoadError,
    onLlmOomFallback = null,
    onLlmChatting,
    onLlmStreamChatting,
    onReasoningStart = null,
    onReasoningChunk = null,
    onReasoningEnd = null,

    onAiProviderConnecting,
    onAiProviderConnected,
    onAiProviderError,
    onAiProviderChatting,
    onAiProviderStreamChatting,

    onAddChatMessage,
    onUpdateChatMessage,
    onChatHistoryChange,
    onSpokenAudioPlayNow,
    onSpokenDisplayTextChange,
    onSpokenAudioTextChange,
    onSentimentChange,
    onSummaryUpdate,
    onSummarizingChange,
    onStreamStart,
    onStreamChunk,
    onStreamEnd,
    onAutoContinueStart = null,
    onAutoContinueWait = null,
    onAutoContinueResume = null,
    onAutoContinueEnd = null,

    aiProviderCreateFetchOptions = null,
    aiProviderCreateFetchPayload = null,
    aiProviderResponseFormat = null,
    aiProviderPingUrl,
    aiProviderAutoPing,
    aiProviderChatUrl,
    aiProviderMaxTokens,
    aiProviderTemperature,
    aiProviderIsStream,
    aiProviderExtractToolCalls,
    aiProviderHeaders,
    tools: staticTools,
    getTools,
    getToolByName,
    offerToolConfirmation,
    executeTool,
    buildLLMMessages,
    i18nEngine = null,
    locale,
    systemContextTemplate,
    companionSystemContextTemplate,
    ragTemplate,
    customContext,
    languageRule,
    gender,
    genderRule,
    onBrainFallback = null,
    onToolNotFound = null,
    onToolError = null,
    reasoning
  } = options;

  let _reasoning = normalizeReasoningOptions(reasoning);

  const resolvedLocale =
    typeof locale === 'string' && locale !== ''
      ? locale
      : typeof i18nEngine?.locale === 'string' && i18nEngine.locale !== ''
        ? i18nEngine.locale
        : DEFAULT_LOCALE;

  const resolvedWebLlmModel =
    typeof webLlmModel === 'string' && webLlmModel !== ''
      ? webLlmModel
      : undefined;

  const resolvedWebLlmFallbackModel =
    webLlmFallbackModel !== undefined
      ? webLlmFallbackModel
      : DEFAULT_LLM_FALLBACK_MODEL;

  // 1. 通用常識庫 (General/Shared Knowledge) 解析與載入
  const resolvedSharedKnowledge =
    sharedKnowledge !== undefined ? sharedKnowledge : knowledge;
  const resolvedSharedKnowledgeUrl =
    typeof sharedKnowledgeUrl === 'string' && sharedKnowledgeUrl !== ''
      ? sharedKnowledgeUrl
      : typeof knowledgeUrl === 'string' && knowledgeUrl !== ''
        ? knowledgeUrl
        : undefined;

  const safeKnowledge: KnowledgeEntry[] =
    Array.isArray(resolvedSharedKnowledge) && resolvedSharedKnowledge.length > 0
      ? (resolvedSharedKnowledge as KnowledgeEntry[])
      : typeof resolvedSharedKnowledgeUrl === 'string' &&
          resolvedSharedKnowledgeUrl !== ''
        ? await fetchKnowledge(resolvedSharedKnowledgeUrl)
        : [];

  // 2. 模式專屬庫解析與載入
  // 2.1 Assistant 模式專屬庫
  const resolvedAssistantKnowledgeUrl =
    typeof assistantKnowledgeUrl === 'string' && assistantKnowledgeUrl !== ''
      ? assistantKnowledgeUrl
      : undefined;

  const safeAssistantKnowledge: KnowledgeEntry[] | undefined =
    Array.isArray(assistantKnowledge) && assistantKnowledge.length > 0
      ? (assistantKnowledge as KnowledgeEntry[])
      : typeof resolvedAssistantKnowledgeUrl === 'string' &&
          resolvedAssistantKnowledgeUrl !== ''
        ? await fetchKnowledge(resolvedAssistantKnowledgeUrl)
        : undefined;

  // 2.2 Companion 模式專屬庫
  const resolvedCompanionKnowledgeUrl =
    typeof companionKnowledgeUrl === 'string' && companionKnowledgeUrl !== ''
      ? companionKnowledgeUrl
      : undefined;

  const safeCompanionKnowledge: KnowledgeEntry[] =
    Array.isArray(companionKnowledge) && companionKnowledge.length > 0
      ? (companionKnowledge as KnowledgeEntry[])
      : typeof resolvedCompanionKnowledgeUrl === 'string' &&
          resolvedCompanionKnowledgeUrl !== ''
        ? await fetchKnowledge(resolvedCompanionKnowledgeUrl)
        : [];

  // 2.3 自訂模式專屬庫 (支援 modes[modeKey].knowledgeUrl 非同步載入)
  const resolvedModes: Record<string, CustomModeConfig> =
    typeof modes === 'object' && modes !== null
      ? { ...(modes as Record<string, CustomModeConfig>) }
      : {};

  await Promise.all(
    Object.entries(resolvedModes).map(async ([modeKey, modeConfig]) => {
      if (
        typeof modeConfig === 'object' &&
        modeConfig !== null &&
        typeof modeConfig.knowledgeUrl === 'string' &&
        modeConfig.knowledgeUrl !== '' &&
        (!Array.isArray(modeConfig.knowledge) ||
          modeConfig.knowledge.length === 0)
      ) {
        const fetchedCustomKnowledge = await fetchKnowledge(
          modeConfig.knowledgeUrl
        );
        resolvedModes[modeKey] = {
          ...modeConfig,
          knowledge: fetchedCustomKnowledge
        };
      }
    })
  );

  // 3. RAG 條目上限與過濾開關解析
  const resolvedLimit =
    typeof knowledgeLimit === 'number' &&
    Number.isFinite(knowledgeLimit) === true
      ? Math.max(0, knowledgeLimit)
      : typeof ragTopK === 'number' && Number.isFinite(ragTopK) === true
        ? Math.max(0, ragTopK)
        : 3;

  const resolvedFilter:
    boolean | ((entry: KnowledgeEntry, question: string) => boolean) =
    typeof knowledgeFilter === 'function'
      ? knowledgeFilter
      : typeof knowledgeFilter === 'boolean'
        ? knowledgeFilter
        : true;

  let llm: LLMEngine | null = null;
  let memory: MemoryInstance | null = null;
  let aiProvider: AiProviderEngine | null = null;

  const resolvedToolsList = Array.isArray(staticTools)
    ? staticTools.map((toolItem) => normalizeTool(toolItem))
    : undefined;
  const resolvedGetTools =
    typeof getTools === 'function'
      ? getTools
      : resolvedToolsList !== undefined
        ? () => resolvedToolsList
        : () => [];
  const resolvedGetToolByName =
    typeof getToolByName === 'function'
      ? getToolByName
      : resolvedToolsList !== undefined
        ? (name: string) =>
            resolvedToolsList.find((t: ToolDefinition) => t.name === name) ||
            null
        : null;

  const brainStore = createBrainStore();

  if (typeof onSummarizingChange === 'function') {
    brainStore.subscribe('isSummarizing', (currentValue) => {
      onSummarizingChange(currentValue);
    });
  }

  let _welcomeText: BrainEngine['welcomeText'] = null;
  let _companionWelcomeText: BrainEngine['companionWelcomeText'] = null;
  let _assistantWelcomeText: BrainEngine['assistantWelcomeText'] = null;

  let _knowledge: KnowledgeEntry[] = safeKnowledge;
  let _assistantKnowledge: KnowledgeEntry[] | undefined =
    safeAssistantKnowledge;
  let _companionKnowledge: KnowledgeEntry[] = safeCompanionKnowledge;
  let _isolateModeHistory =
    typeof isolateModeHistory === 'boolean'
      ? isolateModeHistory
      : DEFAULT_ISOLATE_MODE_HISTORY;
  let _avatarMode: AvatarMode = (options.avatarMode ||
    DEFAULT_AVATAR_MODE) as AvatarMode;
  let _sharedPreIsolationChatLog: ChatLogItem[] = [];
  const _modeChatLogs: Record<string, ChatLogItem[]> = {};

  const brainEngine: BrainEngine = {
    get avatarMode(): AvatarMode {
      return _avatarMode;
    },
    set avatarMode(newMode: AvatarMode) {
      const oldMode = _avatarMode;
      _avatarMode = newMode;

      if (
        _isolateModeHistory === true &&
        typeof newMode === 'string' &&
        newMode !== oldMode
      ) {
        if (typeof oldMode === 'string' && oldMode !== '') {
          _modeChatLogs[oldMode] = brainEngine.chatLog;
        }
        if (Array.isArray(_modeChatLogs[newMode]) === false) {
          _modeChatLogs[newMode] = _sharedPreIsolationChatLog.map((item) => ({
            ...item
          }));
        }
        brainEngine.chatLog = _modeChatLogs[newMode];
        if (typeof brainEngine.onChatHistoryChange === 'function') {
          brainEngine.onChatHistoryChange(brainEngine.chatLog);
        }
      }
    },

    get isSummarizing(): boolean {
      return brainStore.getState().isSummarizing;
    },

    get assistantKnowledgeUrl(): string | undefined {
      return resolvedAssistantKnowledgeUrl;
    },
    get assistantKnowledge(): KnowledgeEntry[] | undefined {
      return _assistantKnowledge;
    },
    set assistantKnowledge(entries: KnowledgeEntry[] | undefined) {
      _assistantKnowledge = Array.isArray(entries) ? entries : undefined;
    },
    get sharedKnowledgeUrl(): string | undefined {
      return resolvedSharedKnowledgeUrl;
    },
    get knowledgeUrl(): string | undefined {
      return resolvedSharedKnowledgeUrl;
    },
    get sharedKnowledge(): KnowledgeEntry[] {
      return _knowledge;
    },
    set sharedKnowledge(entries: KnowledgeEntry[]) {
      _knowledge = Array.isArray(entries) ? entries : [];
    },
    get knowledge(): KnowledgeEntry[] {
      return _knowledge;
    },
    set knowledge(entries: KnowledgeEntry[]) {
      _knowledge = Array.isArray(entries) ? entries : [];
    },
    get companionKnowledgeUrl(): string | undefined {
      return resolvedCompanionKnowledgeUrl;
    },
    get companionKnowledge(): KnowledgeEntry[] {
      return _companionKnowledge;
    },
    set companionKnowledge(entries: KnowledgeEntry[]) {
      _companionKnowledge = Array.isArray(entries) ? entries : [];
    },
    get knowledgeLimit(): number {
      return resolvedLimit;
    },
    get knowledgeFilter():
      boolean | ((entry: KnowledgeEntry, question: string) => boolean) {
      return resolvedFilter;
    },
    get fallback() {
      return fallback;
    },
    get assistantFallback() {
      return assistantFallback;
    },
    get companionFallback() {
      return companionFallback;
    },
    get fallbackIndex(): number {
      return brainStore.getState().fallbackIndex;
    },
    resetFallback(): void {
      brainStore.setState({ fallbackIndex: -1 });
    },

    tools: resolvedToolsList,
    getTools: resolvedGetTools,
    getToolByName: resolvedGetToolByName,
    offerToolConfirmation:
      typeof offerToolConfirmation === 'function'
        ? offerToolConfirmation
        : null,
    executeTool:
      typeof executeTool === 'function'
        ? executeTool
        : async (
            tool: ToolDefinition | string,
            args: Record<string, unknown>,
            _options?: unknown
          ): Promise<unknown> => {
            const targetTool =
              typeof tool === 'string' &&
              typeof resolvedGetToolByName === 'function'
                ? resolvedGetToolByName(tool)
                : tool;
            if (
              typeof targetTool === 'object' &&
              targetTool !== null &&
              typeof targetTool.execute === 'function'
            ) {
              return await targetTool.execute({
                args,
                context: { brainEngine },
                query: ''
              });
            }
            return null;
          },

    onLlmLoading: null,
    onLlmLoadProgress: null,
    onLlmLoaded: null,
    onLlmLoadError: null,
    onLlmChatting: null,
    onLlmStreamChatting: null,

    onAiProviderConnecting: null,
    onAiProviderConnected: null,
    onAiProviderError: null,
    onAiProviderChatting: null,
    onAiProviderStreamChatting: null,

    onAddChatMessage: onAddChatMessage || null,
    onUpdateChatMessage: onUpdateChatMessage || null,
    onChatHistoryChange: onChatHistoryChange || null,
    onSpokenAudioPlayNow: onSpokenAudioPlayNow || null,
    onSpokenDisplayTextChange: onSpokenDisplayTextChange || null,
    onSpokenAudioTextChange: onSpokenAudioTextChange || null,
    onSentimentChange: onSentimentChange || null,
    onSummaryUpdate: onSummaryUpdate || null,
    onSummarizingChange: onSummarizingChange || null,
    onStreamStart: onStreamStart || null,
    onStreamChunk: onStreamChunk || null,
    onStreamEnd: onStreamEnd || null,
    onReasoningStart: onReasoningStart || null,
    onReasoningChunk: onReasoningChunk || null,
    onReasoningEnd: onReasoningEnd || null,
    onAutoContinueStart: onAutoContinueStart || null,
    onAutoContinueWait: onAutoContinueWait || null,
    onAutoContinueResume: onAutoContinueResume || null,
    onAutoContinueEnd: onAutoContinueEnd || null,
    onToolNotFound: onToolNotFound || null,
    onToolError: onToolError || null,
    onLlmOomFallback: onLlmOomFallback || null,
    webLlmFallbackModel: resolvedWebLlmFallbackModel,
    enableOomFallback:
      typeof enableOomFallback === 'boolean' ? enableOomFallback : true,
    get reasoning(): ReasoningOptions {
      return _reasoning;
    },
    set reasoning(newReasoning: ReasoningOptions | undefined) {
      if (typeof newReasoning === 'object' && newReasoning !== null) {
        _reasoning = normalizeReasoningOptions(newReasoning, _reasoning);
      }
    },

    enableAutoContinue:
      typeof enableAutoContinue === 'boolean'
        ? enableAutoContinue
        : DEFAULT_ENABLE_AUTO_CONTINUE,
    maxAutoContinuations:
      typeof maxAutoContinuations === 'number' &&
      Number.isFinite(maxAutoContinuations) === true &&
      maxAutoContinuations > 0
        ? maxAutoContinuations
        : DEFAULT_MAX_AUTO_CONTINUATIONS,
    autoContinueMode:
      autoContinueMode === AUTO_CONTINUE_MODE_MAP.BUFFERED
        ? AUTO_CONTINUE_MODE_MAP.BUFFERED
        : AUTO_CONTINUE_MODE_MAP.STREAM,
    autoContinuePrompt: autoContinuePrompt || null,

    chatLog: [],
    get chatSeq(): number {
      return brainStore.getState().chatSeq;
    },

    i18nEngine: i18nEngine || null,
    locale: resolvedLocale,
    systemContextTemplate,
    companionSystemContextTemplate,
    ragTemplate,
    customContext: customContext || null,
    languageRule,
    gender,
    genderRule,
    compression:
      typeof compression === 'object' && compression !== null
        ? compression
        : {},

    setGender: (newGender: string) => {
      brainEngine.gender = newGender;
    },

    setLocale: (newLocale: string) => {
      brainEngine.locale = newLocale;
    },

    get welcomeText() {
      return _welcomeText;
    },
    set welcomeText(newWelcomeText: BrainEngine['welcomeText']) {
      _welcomeText = newWelcomeText;
    },

    get companionWelcomeText() {
      return _companionWelcomeText;
    },
    set companionWelcomeText(
      newCompanionWelcomeText: BrainEngine['companionWelcomeText']
    ) {
      _companionWelcomeText = newCompanionWelcomeText;
    },

    get assistantWelcomeText() {
      return _assistantWelcomeText;
    },
    set assistantWelcomeText(
      newAssistantWelcomeText: BrainEngine['assistantWelcomeText']
    ) {
      _assistantWelcomeText = newAssistantWelcomeText;
    },

    buildLLMMessages:
      typeof buildLLMMessages === 'function'
        ? buildLLMMessages
        : (question: string, engineType: string) =>
            buildDefaultLLMMessages(brainEngine, question, engineType),

    get buildDefaultLLMMessages() {
      return (question: string, engineType: string) =>
        buildDefaultLLMMessages(brainEngine, question, engineType);
    },

    getWelcomeText: () => getWelcomeText(brainEngine),
    classifyEmotion: classifyEmotion,

    applyEmotionFromText: (text: string) =>
      applyEmotionFromText(brainEngine, text),
    answerQuestion: (question: string) => answerQuestion(brainEngine, question),
    emitAnswer: (text: string, reasoning?: string, reasoningTimeMs?: number) =>
      emitAnswer(brainEngine, text, reasoning, reasoningTimeMs),
    getRetrievalAnswer: (rawQuestion: string) =>
      getRetrievalAnswer(brainEngine, rawQuestion),
    getCompanionFallbackResponse: (question: string) =>
      getCompanionFallbackResponse(brainEngine, question),
    chatWithAiProvider: (question: string) =>
      chatWithAiProvider(brainEngine, question),
    chatWithWebLLM: (question: string) => chatWithWebLLM(brainEngine, question),
    triggerRollingSummaryIfNeeded: () =>
      triggerRollingSummaryIfNeeded(brainEngine),

    addChatMessage: (
      role: string,
      text: string,
      options?: AddChatMessageOptions
    ) => addChatMessage(brainEngine, role, text, options),
    updateChatMessage: (
      id: string,
      text: string,
      options?: UpdateChatMessageOptions
    ) => updateChatMessage(brainEngine, id, text, options),

    get llm() {
      return llm;
    },
    get memory() {
      return memory;
    },
    get enableMemory() {
      return memory?.enabled ?? DEFAULT_ENABLE_MEMORY;
    },
    set enableMemory(enabled: boolean) {
      if (typeof enabled === 'boolean' && memory !== null) {
        memory.enabled = enabled;
      }
    },
    get isolateModeHistory(): boolean {
      return _isolateModeHistory;
    },
    set isolateModeHistory(val: boolean) {
      const prevIsolated = _isolateModeHistory;
      _isolateModeHistory = Boolean(val);
      if (prevIsolated === false && _isolateModeHistory === true) {
        _sharedPreIsolationChatLog = Array.isArray(brainEngine.chatLog)
          ? brainEngine.chatLog.map((item) => ({ ...item }))
          : [];
        if (typeof _avatarMode === 'string' && _avatarMode !== '') {
          _modeChatLogs[_avatarMode] = brainEngine.chatLog;
        }
      }
      if (memory !== null && typeof memory === 'object') {
        memory.isolateModeHistory = _isolateModeHistory;
      }
    },
    get enableAiProvider() {
      return (
        aiProvider?.enabled ??
        (typeof enableAiProvider === 'boolean'
          ? enableAiProvider
          : typeof aiProviderBaseUrl === 'string' && aiProviderBaseUrl !== '')
      );
    },
    set enableAiProvider(enabled: boolean) {
      if (typeof enabled === 'boolean' && aiProvider !== null) {
        aiProvider.enabled = enabled;
      }
    },
    preloadWebLLM: typeof preloadWebLLM === 'boolean' ? preloadWebLLM : false,
    autoFallbackWebLLM:
      typeof autoFallbackWebLLM === 'boolean' ? autoFallbackWebLLM : true,
    onBrainFallback:
      typeof onBrainFallback === 'function' ? onBrainFallback : null,
    get aiProvider() {
      return aiProvider;
    },
    get aiProviderHeaders(): Readonly<Record<string, string>> {
      return aiProvider?.headers ?? Object.freeze({});
    },
    set aiProviderHeaders(newHeaders: Record<string, string>) {
      if (aiProvider !== null && typeof aiProvider === 'object') {
        aiProvider.headers = newHeaders;
      }
    },
    pingAiProvider: async (
      fetchOptions?: RequestInit | null
    ): Promise<boolean> => {
      if (aiProvider !== null && typeof aiProvider.ping === 'function') {
        return aiProvider.ping(fetchOptions);
      }
      return false;
    },
    modes: resolvedModes,
    get availableModes() {
      const customModeKeys =
        typeof brainEngine.modes === 'object' && brainEngine.modes !== null
          ? Object.keys(brainEngine.modes)
          : [];
      return Array.from(
        new Set([...Object.values(AVATAR_MODE_MAP), ...customModeKeys])
      );
    }
  } as unknown as BrainEngine;

  registerBrainStore(brainEngine, brainStore);

  const isValidWelcomeTextValue = (
    value: unknown
  ): value is NonNullable<BrainEngine['welcomeText']> =>
    typeof value === 'string' ||
    typeof value === 'function' ||
    (typeof value === 'object' &&
      value !== null &&
      Array.isArray(value) === false);

  if (isValidWelcomeTextValue(welcomeText) === true) {
    brainEngine.welcomeText = welcomeText;
  }
  if (isValidWelcomeTextValue(companionWelcomeText) === true) {
    brainEngine.companionWelcomeText = companionWelcomeText;
  }
  if (isValidWelcomeTextValue(assistantWelcomeText) === true) {
    brainEngine.assistantWelcomeText = assistantWelcomeText;
  }

  if (typeof onLlmLoading === 'function') {
    brainEngine.onLlmLoading = onLlmLoading.bind(brainEngine);
  }
  if (typeof onLlmLoadProgress === 'function') {
    brainEngine.onLlmLoadProgress = onLlmLoadProgress.bind(brainEngine);
  }
  if (typeof onLlmLoaded === 'function') {
    brainEngine.onLlmLoaded = onLlmLoaded.bind(brainEngine);
  }
  if (typeof onLlmLoadError === 'function') {
    brainEngine.onLlmLoadError = onLlmLoadError.bind(brainEngine);
  }
  if (typeof onLlmChatting === 'function') {
    brainEngine.onLlmChatting = onLlmChatting.bind(brainEngine);
  }
  if (typeof onLlmStreamChatting === 'function') {
    brainEngine.onLlmStreamChatting = onLlmStreamChatting.bind(brainEngine);
  }

  if (typeof onAiProviderConnecting === 'function') {
    brainEngine.onAiProviderConnecting =
      onAiProviderConnecting.bind(brainEngine);
  }
  if (typeof onAiProviderConnected === 'function') {
    brainEngine.onAiProviderConnected = onAiProviderConnected.bind(brainEngine);
  }
  if (typeof onAiProviderError === 'function') {
    brainEngine.onAiProviderError = onAiProviderError.bind(brainEngine);
  }
  if (typeof onAiProviderChatting === 'function') {
    brainEngine.onAiProviderChatting = onAiProviderChatting.bind(brainEngine);
  }
  if (typeof onAiProviderStreamChatting === 'function') {
    brainEngine.onAiProviderStreamChatting =
      onAiProviderStreamChatting.bind(brainEngine);
  }

  const resolvedWebLlmMaxTokens =
    typeof webLlmMaxTokens === 'number' &&
    Number.isFinite(webLlmMaxTokens) === true &&
    webLlmMaxTokens > 0
      ? webLlmMaxTokens
      : DEFAULT_LLM_MAX_TOKENS;

  llm = initWebLLM(
    {
      model: resolvedWebLlmModel,
      fallbackModel: resolvedWebLlmFallbackModel,
      enableOomFallback: brainEngine.enableOomFallback,
      maxTokens: resolvedWebLlmMaxTokens,
      temperature: webLlmTemperature,
      isStream: webLlmIsStream,
      onLoading: (...args: unknown[]) => {
        return brainEngine.onLlmLoading?.(...args);
      },
      onLoadProgress: (progressInfo?: unknown, ...args: unknown[]) => {
        const safeProgress =
          typeof progressInfo === 'number'
            ? progressInfo
            : typeof (progressInfo as { progress?: unknown })?.progress ===
                'number'
              ? Number((progressInfo as { progress: number }).progress)
              : 0;
        const progressPayload =
          typeof progressInfo === 'object' && progressInfo !== null
            ? { ...progressInfo, progress: safeProgress }
            : { progress: safeProgress };
        return brainEngine.onLlmLoadProgress?.(progressPayload, ...args);
      },
      onLoaded: (engineInstance?: unknown, ...args: unknown[]) => {
        return brainEngine.onLlmLoaded?.(engineInstance, ...args);
      },
      onLoadError: (error?: unknown, ...args: unknown[]) => {
        const safeError =
          error instanceof Error
            ? error
            : new Error(String(error ?? 'Unknown error'));
        return brainEngine.onLlmLoadError?.(safeError, ...args);
      },
      onOomFallback: (info: LlmOomFallbackInfo) => {
        return brainEngine.onLlmOomFallback?.(info);
      },
      onChatting: (response?: unknown, ...args: unknown[]) => {
        return brainEngine.onLlmChatting?.(response, ...args);
      },
      onStreamChatting: (chunk?: unknown, ...args: unknown[]) => {
        return brainEngine.onLlmStreamChatting?.(chunk, ...args);
      },
      onReasoningStart: (info: ReasoningStartInfo) => {
        return brainEngine.onReasoningStart?.(info);
      },
      onReasoningChunk: (info: ReasoningChunkInfo) => {
        return brainEngine.onReasoningChunk?.(info);
      },
      onReasoningEnd: (info: ReasoningEndInfo) => {
        return brainEngine.onReasoningEnd?.(info);
      },
      reasoning: brainEngine.reasoning
    },
    brainEngine
  );
  memory = initMemory({
    avatarMode: brainEngine.avatarMode as AvatarMode,
    enableMemory:
      typeof enableMemory === 'boolean' ? enableMemory : DEFAULT_ENABLE_MEMORY,
    isolateModeHistory: _isolateModeHistory,
    memoryKey,
    maxHistoryTurns,
    memoryAdapter,
    getAvatarMode: () => brainEngine.avatarMode || DEFAULT_AVATAR_MODE
  });
  aiProvider = await initAiProvider(
    {
      enabled: enableAiProvider,
      model: aiProviderModel,
      baseUrl: aiProviderBaseUrl,
      headers: aiProviderHeaders,
      reasoning: brainEngine.reasoning,

      createFetchOptions: aiProviderCreateFetchOptions,
      createFetchPayload: aiProviderCreateFetchPayload,
      responseFormat: aiProviderResponseFormat,

      pingUrl: aiProviderPingUrl,
      autoPing: aiProviderAutoPing,
      chatUrl: aiProviderChatUrl,
      maxTokens: aiProviderMaxTokens,
      temperature: aiProviderTemperature,
      isStream: aiProviderIsStream,
      extractToolCalls: aiProviderExtractToolCalls,

      onConnecting: (fetchOptions?: unknown, ...args: unknown[]) => {
        return brainEngine.onAiProviderConnecting?.(fetchOptions, ...args);
      },
      onConnected: (response?: unknown, ...args: unknown[]) => {
        return brainEngine.onAiProviderConnected?.(response, ...args);
      },
      onError: (error?: unknown, ...args: unknown[]) => {
        const safeError =
          error instanceof Error
            ? error
            : new Error(String(error ?? 'Unknown error'));
        return brainEngine.onAiProviderError?.(safeError, ...args);
      },
      onChatting: (response?: unknown, ...args: unknown[]) => {
        return brainEngine.onAiProviderChatting?.(response, ...args);
      },
      onStreamChatting: (chunk?: unknown, ...args: unknown[]) => {
        return brainEngine.onAiProviderStreamChatting?.(chunk, ...args);
      },
      onReasoningStart: (info: ReasoningStartInfo) => {
        return brainEngine.onReasoningStart?.(info);
      },
      onReasoningChunk: (info: ReasoningChunkInfo) => {
        return brainEngine.onReasoningChunk?.(info);
      },
      onReasoningEnd: (info: ReasoningEndInfo) => {
        return brainEngine.onReasoningEnd?.(info);
      }
    },
    brainEngine
  );

  if (
    brainEngine.preloadWebLLM === true &&
    brainEngine.llm?.isSupported === true
  ) {
    brainEngine.llm.load().catch((error: unknown) => {
      console.warn('[initBrainEngine] Preload WebLLM failed:', error);
    });
  }

  return brainEngine;
}

function pickNonRepeatingFallbackPhrase(
  engine: Partial<BrainEngine> & Record<string, unknown>,
  list: string[]
): string {
  if (list.length === 0) {
    return '';
  }

  const store = getBrainStore(engine);
  const rawPrevIndex =
    store !== undefined
      ? store.getState().fallbackIndex
      : typeof (engine as { fallbackIndex?: number }).fallbackIndex === 'number'
        ? (engine as { fallbackIndex: number }).fallbackIndex
        : -1;
  const prevIndex =
    typeof rawPrevIndex === 'number' && Number.isFinite(rawPrevIndex) === true
      ? rawPrevIndex
      : -1;

  let nextIndex = 0;
  if (list.length === 1) {
    nextIndex = 0;
  } else if (prevIndex < 0 || prevIndex >= list.length) {
    // First fallback (or right after resetFallback / switching from a longer list): start at index 0
    nextIndex = 0;
  } else if (list.length === 2) {
    // Strictly alternate between 0 and 1 when length is 2
    nextIndex = prevIndex === 0 ? 1 : 0;
  } else {
    // Pick uniformly at random among all indices excluding prevIndex
    const raw = Math.floor(Math.random() * (list.length - 1));
    nextIndex = raw >= prevIndex ? raw + 1 : raw;
  }

  if (store !== undefined) {
    store.setState({ fallbackIndex: nextIndex });
  } else {
    try {
      (engine as Record<string, unknown>).fallbackIndex = nextIndex;
    } catch {
      // Ignored if readonly
    }
  }

  return list[nextIndex] || '';
}

function resolveFallbackCandidate(
  candidate: unknown,
  locale: string,
  templateContext: Record<string, unknown>,
  pickFromList: (list: string[]) => string
): string | null {
  if (typeof candidate === 'undefined' || candidate === null) {
    return null;
  }

  const resolved = resolveLocalized<unknown>(
    candidate,
    locale,
    undefined,
    templateContext
  );

  if (typeof resolved === 'string' && resolved !== '') {
    return resolved;
  }

  if (Array.isArray(resolved) && resolved.length > 0) {
    const normalizedList = resolved
      .map((item) => {
        if (typeof item === 'string') {
          return item;
        }
        const localizedItem = resolveLocalized<unknown>(
          item,
          locale,
          '',
          templateContext
        );
        return typeof localizedItem === 'string' ? localizedItem : '';
      })
      .filter((item) => item !== '');

    if (normalizedList.length > 0) {
      return pickFromList(normalizedList);
    }
  }

  return null;
}

/**
 * Generates default fallback response text for companion persona mode when question is not found in knowledge.
 * Supports three-tier precedence: `modes.companion.fallback` -> `companionFallback` -> `fallback` -> built-in localized defaults.
 *
 * @param brainEngine - Brain engine instance.
 * @param question - User question text.
 * @returns Fallback response string.
 */
export function getCompanionFallbackResponse(
  brainEngine: BrainEngine | Record<string, unknown>,
  question: string
): string {
  const engine = brainEngine as Partial<BrainEngine> & Record<string, unknown>;
  const locale = engine?.locale || DEFAULT_LOCALE;
  const name =
    (engine?.memory?.data as { name?: string } | undefined)?.name || '';
  const templateContext = { question, name, locale };

  const pickFallback = (list: string[]): string =>
    pickNonRepeatingFallbackPhrase(engine, list);

  const companionModeFallback =
    typeof engine?.modes === 'object' && engine.modes !== null
      ? engine.modes[AVATAR_MODE_MAP.companion]?.fallback
      : undefined;

  const fallbackCandidates: unknown[] = [
    companionModeFallback,
    engine?.companionFallback,
    engine?.fallback
  ];

  for (const candidate of fallbackCandidates) {
    const resolvedText = resolveFallbackCandidate(
      candidate,
      locale,
      templateContext,
      pickFallback
    );
    if (typeof resolvedText === 'string' && resolvedText !== '') {
      return resolvedText;
    }
  }

  const hasName = typeof name === 'string' && name !== '';
  let defaultList = [
    (hasName ? `${name}，` : '') + '這個我還不太會聊，但我想聽你說——多講一點？',
    '嗯嗯，我在聽。後來呢？',
    '哈，這題有點考倒我了，你怎麼看？',
    '我還在學著聊這個～對了，按 🧠 開 AI 大腦，我會聊得更順喔。'
  ];

  if (/en/i.test(locale)) {
    defaultList = [
      (hasName ? `${name}, ` : '') +
        'I am still learning to chat about this, but I would love to hear more from you!',
      'Mhm, I am listening. What happened next?',
      'Haha, this question stumped me a bit. What do you think?',
      'I am still getting the hang of this~ By the way, click 🧠 to enable AI Brain for smoother conversations.'
    ];
  } else if (/ja/i.test(locale)) {
    defaultList = [
      (hasName ? `${name}さん、` : '') +
        'それについてはまだ勉強中ですが、もっと詳しく聞かせてくれますか？',
      'うんうん、聞いていますよ。それからどうなりましたか？',
      'ふふ、ちょっと難しい質問ですね！あなたはどう思いますか？',
      'もっとスムーズに話せるよう練習中です〜 🧠 を押してAIブレインを有効にすると、より自然に会話できますよ！'
    ];
  } else if (/ko/i.test(locale)) {
    defaultList = [
      (hasName ? `${name}님, ` : '') +
        '그 부분은 아직 잘 모르지만, 더 자세히 이야기해 주실 수 있나요?',
      '네, 듣고 있어요. 그 다음엔 어떻게 되었나요?',
      '하하, 조금 어려운 질문이네요! 어떻게 생각하세요?',
      '더 자연스럽게 대화하도록 배우는 중이에요~ 🧠를 눌러 AI 브레인을 켜면 더 매끄럽게 이야기할 수 있어요.'
    ];
  }

  return pickFallback(defaultList);
}

/**
 * Processes question retrieval and ranking against knowledge bases.
 *
 * @param brainEngine - Brain engine instance.
 * @param rawQuestion - Raw user question text.
 * @returns Matched answer or fallback response text.
 */
export function getRetrievalAnswer(
  brainEngine: BrainEngine | Record<string, unknown>,
  rawQuestion: string
): string {
  const engine = brainEngine as Partial<BrainEngine> & Record<string, unknown>;
  const locale = engine?.locale || DEFAULT_LOCALE;
  const question = (rawQuestion || '').trim();
  if (question === '') {
    if (/en/i.test(locale)) {
      return "I didn't hear that clearly, could you say it again?";
    }
    if (/ja/i.test(locale)) {
      return 'うまく聞き取れませんでした。もう一度言っていただけますか？';
    }
    if (/ko/i.test(locale)) {
      return '잘 듣지 못했어요. 다시 한 번 말씀해 주시겠어요?';
    }
    return '我好像沒聽清楚，可以再說一次嗎？';
  }
  const currentAvatarMode = (engine?.avatarMode || '') as string;
  const currentCustomMode = (engine?.modes?.[currentAvatarMode] || {}) as {
    knowledge?: KnowledgeEntry[];
    fallback?: unknown;
  };

  // 1. 通用常識庫 (General / Shared Knowledge)
  const sharedKnowledge: KnowledgeEntry[] =
    Array.isArray(engine.sharedKnowledge) && engine.sharedKnowledge.length > 0
      ? engine.sharedKnowledge
      : Array.isArray(engine.knowledge)
        ? engine.knowledge
        : [];

  // 2. 當前模式專屬庫 (Mode-Specific Knowledge)
  let modeKnowledge: KnowledgeEntry[] = [];
  if (currentAvatarMode === AVATAR_MODE_MAP.companion) {
    if (Array.isArray(engine.companionKnowledge) === true) {
      modeKnowledge = engine.companionKnowledge;
    }
  } else if (
    Array.isArray(currentCustomMode?.knowledge) &&
    currentCustomMode.knowledge.length > 0
  ) {
    modeKnowledge = currentCustomMode.knowledge;
  } else if (
    Array.isArray(
      (engine as { assistantKnowledge?: KnowledgeEntry[] }).assistantKnowledge
    ) &&
    (engine as { assistantKnowledge: KnowledgeEntry[] }).assistantKnowledge
      .length > 0
  ) {
    modeKnowledge = (engine as { assistantKnowledge: KnowledgeEntry[] })
      .assistantKnowledge;
  }

  const site = findBestMatch(sharedKnowledge, question);
  const modeMatch = findBestMatch(modeKnowledge, question);

  if (currentAvatarMode === AVATAR_MODE_MAP.companion) {
    if (
      modeMatch.entry !== null &&
      modeMatch.score >= 0.16 &&
      modeMatch.score + 0.05 >= site.score
    ) {
      return modeMatch.entry.a || '';
    }
    if (site.entry !== null && site.score >= 0.16) {
      return site.entry.a || '';
    }
    return getCompanionFallbackResponse(engine, question);
  }

  // Assistant 或自訂模式：專屬優先（+0.05 傾斜），未達則由通用常識庫補位
  if (
    modeMatch.entry !== null &&
    modeMatch.score >= 0.16 &&
    modeMatch.score + 0.05 >= site.score
  ) {
    return modeMatch.entry.a || '';
  }
  if (site.entry !== null && site.score >= 0.16) {
    return site.entry.a || '';
  }
  if (modeMatch.entry !== null && modeMatch.score >= 0.16) {
    return modeMatch.entry.a || '';
  }

  const pickFallback = (list: string[]): string =>
    pickNonRepeatingFallbackPhrase(engine, list);
  const retrievalTemplateContext = { question, locale };
  const isAssistantMode =
    currentAvatarMode === '' || currentAvatarMode === AVATAR_MODE_MAP.assistant;

  const retrievalFallbackCandidates: unknown[] = [
    currentCustomMode?.fallback,
    isAssistantMode === true ? engine.assistantFallback : undefined,
    engine.fallback
  ];

  for (const candidate of retrievalFallbackCandidates) {
    const resolvedText = resolveFallbackCandidate(
      candidate,
      locale,
      retrievalTemplateContext,
      pickFallback
    );
    if (typeof resolvedText === 'string' && resolvedText !== '') {
      return resolvedText;
    }
  }

  let defaultAssistantFallbacks: string[] = [
    '你問的是「' +
      question +
      '」對吧？這題我的知識庫還沒收錄～你可以問我「這是什麼」「怎麼安裝到專案」「支援 3D 與換角色嗎」「AI 大腦是如何運作的」「怎麼使用工具調用」這些喔。',
    '關於「' +
      question +
      '」，我目前還沒找到對應的知識條目～你可以試著換個問法，或點選 🧠 開啟 AI 大腦讓我自由回答喔。'
  ];

  if (/en/i.test(locale)) {
    defaultAssistantFallbacks = [
      'You asked about "' +
        question +
        '", right? My knowledge base does not cover this yet. You can ask me questions like "What is this?", "How to install to project?", "Supports 3D & custom models?", or "How does the AI Brain work?".',
      'I do not have an entry for "' +
        question +
        '" in my knowledge base yet. Try rephrasing it, or click 🧠 to enable the AI Brain for open-ended answers!'
    ];
  } else if (/ja/i.test(locale)) {
    defaultAssistantFallbacks = [
      '「' +
        question +
        '」についてですね。知識ベースにまだ登録されていません。「これは何ですか？」「プロジェクトへの導入方法は？」「3D対応やアバター変更は？」「AIブレインの仕組みは？」などを聞いてみてください。',
      '「' +
        question +
        '」に関する知識データはまだ見つかりませんでした。別の聞き方を試すか、🧠 を押してAIブレインを有効にすると自由に回答できますよ！'
    ];
  } else if (/ko/i.test(locale)) {
    defaultAssistantFallbacks = [
      '"' +
        question +
        '"에 대한 질문이시군요? 지식 베이스에 아직 등록되지 않았습니다. "이것은 무엇인가요?", "프로젝트에 어떻게 설치하나요?", "3D 지원 및 캐릭터 변경은?", "AI 브레인은 어떻게 작동하나요?" 등을 물어보실 수 있어요.',
      '"' +
        question +
        '"에 대한 항목을 지식 베이스에서 아직 찾지 못했어요. 다르게 질문해 보시거나 🧠를 눌러 AI 브레인을 켜시면 자유롭게 답변해 드릴 수 있어요!'
    ];
  }

  return pickFallback(defaultAssistantFallbacks);
}

/**
 * Appends a conversation turn message to internal history log.
 *
 * @param brainEngine - Brain engine instance.
 * @param role - Message author role ('user' | 'assistant').
 * @param text - Message text content.
 * @param options - Additional message options.
 * @returns Generated or assigned message ID.
 */
export function addChatMessage(
  brainEngine: BrainEngine | Record<string, unknown>,
  role: string,
  text: string,
  options: AddChatMessageOptions = {}
): string {
  const engine = brainEngine as Partial<BrainEngine> & Record<string, unknown>;
  const store = getBrainStore(engine);
  let nextSeq = 1;
  if (store !== undefined) {
    nextSeq = store.getState().chatSeq + 1;
    store.setState({ chatSeq: nextSeq });
  } else if (typeof (engine as { chatSeq?: number }).chatSeq === 'number') {
    nextSeq = ++(engine as { chatSeq: number }).chatSeq;
  }

  if (Array.isArray(engine.chatLog) === false) {
    engine.chatLog = [];
  }
  const item: ChatLogItem = {
    id: options.id || 'm' + nextSeq,
    role: role === 'user' ? 'user' : 'assistant',
    text: String(text || '').slice(0, 4000),
    streaming: Boolean(options.streaming),
    pendingTool: options.pendingTool || null,
    pendingChoices: options.pendingChoices || null,
    reasoning:
      typeof options.reasoning === 'string' && options.reasoning !== ''
        ? options.reasoning
        : undefined,
    reasoningStreaming:
      typeof options.reasoningStreaming === 'boolean'
        ? options.reasoningStreaming
        : undefined,
    reasoningTimeMs:
      typeof options.reasoningTimeMs === 'number' &&
      Number.isFinite(options.reasoningTimeMs) === true
        ? options.reasoningTimeMs
        : undefined
  };
  if (typeof options.metadata === 'object' && options.metadata !== null) {
    item.metadata = { ...options.metadata };
  }
  engine.chatLog.push(item);
  if (engine.chatLog.length > 80) {
    engine.chatLog.shift();
  }

  if (typeof engine.onAddChatMessage === 'function') {
    engine.onAddChatMessage(item);
  }
  if (typeof engine.onChatHistoryChange === 'function') {
    engine.onChatHistoryChange(engine.chatLog);
  }
  return item.id;
}

/**
 * Updates an existing message in conversation history log.
 *
 * @remarks
 * [TODO 3 Resolved]: 函式簽名唯一收斂為純 Options 物件（移除長串位置參數多載），
 * 完整支援串流、思維鏈推論與 metadata 淺層合併。
 *
 * @param brainEngine - Brain engine instance.
 * @param id - Target message ID.
 * @param text - Updated text content.
 * @param options - Message update options.
 * @returns Updated message ID.
 */
export function updateChatMessage(
  brainEngine: BrainEngine | Record<string, unknown>,
  id: string,
  text: string,
  options?: UpdateChatMessageOptions
): string {
  const engine = brainEngine as Partial<BrainEngine> & Record<string, unknown>;
  const safeOptions =
    typeof options === 'object' && options !== null ? options : {};
  const {
    streaming = false,
    reasoning,
    reasoningTimeMs,
    reasoningStreaming,
    metadata
  } = safeOptions;

  if (Array.isArray(engine.chatLog) === false) {
    engine.chatLog = [];
  }
  const item = engine.chatLog.find((msg: ChatLogItem) => msg.id === id);
  if (item === undefined) {
    return addChatMessage(engine, 'assistant', text, {
      id,
      streaming,
      reasoning,
      reasoningTimeMs,
      reasoningStreaming,
      metadata
    });
  }
  item.text = String(text || '').slice(0, 4000);
  item.streaming = Boolean(streaming);
  if (typeof reasoning === 'string') {
    item.reasoning = reasoning;
  }
  if (
    typeof reasoningTimeMs === 'number' &&
    Number.isFinite(reasoningTimeMs) === true
  ) {
    item.reasoningTimeMs = reasoningTimeMs;
  }
  if (typeof reasoningStreaming === 'boolean') {
    item.reasoningStreaming = reasoningStreaming;
  }
  if (typeof metadata === 'object' && metadata !== null) {
    item.metadata = {
      ...(typeof item.metadata === 'object' && item.metadata !== null
        ? item.metadata
        : {}),
      ...metadata
    };
  }
  if (typeof engine.onUpdateChatMessage === 'function') {
    engine.onUpdateChatMessage(item);
  }
  if (typeof engine.onChatHistoryChange === 'function') {
    engine.onChatHistoryChange(engine.chatLog);
  }
  return item.id;
}

/**
 * Handles full question answering lifecycle with priority routing (AI Provider -> WebLLM -> Knowledge Retrieval).
 *
 * @param brainEngine - Brain engine instance.
 * @param question - User question text.
 */
export async function answerQuestion(
  brainEngine: BrainEngine | Record<string, unknown>,
  question: string
): Promise<string | void> {
  const engine = brainEngine as Partial<BrainEngine> & Record<string, unknown>;
  const safeQuestion = (question || '').trim();
  if (safeQuestion === '') {
    if (typeof engine.onSpokenAudioTextChange === 'function') {
      engine.onSpokenAudioTextChange(getBrainMessage(engine, 'brain.notClear'));
    }
    return;
  }

  function notifyFallback(
    fromEngine: string,
    toEngine: string,
    error: unknown
  ) {
    if (typeof engine.onBrainFallback === 'function') {
      try {
        engine.onBrainFallback(fromEngine, toEngine, error);
      } catch (fallbackError) {
        console.error('[answerQuestion] onBrainFallback error:', fallbackError);
      }
    }
  }

  function triggerBackgroundWebLLMLoad() {
    if (
      engine.autoFallbackWebLLM === true &&
      engine.llm?.isSupported === true &&
      engine.llm?.state === STATE_MAP.IDLE
    ) {
      engine.llm.load().catch((loadError: unknown) => {
        console.warn(
          '[answerQuestion] Background WebLLM fallback loading failed:',
          loadError
        );
      });
    }
  }

  if (
    engine.aiProvider?.enabled === true &&
    engine.aiProvider.isReady === true
  ) {
    try {
      if (typeof engine.chatWithAiProvider === 'function') {
        return await engine.chatWithAiProvider(question);
      }
      return await chatWithAiProvider(engine, question);
    } catch (error) {
      console.warn(
        '[answerQuestion] AI Provider 呼叫失敗，嘗試降級至 WebLLM 或檢索式後備：',
        error
      );
      triggerBackgroundWebLLMLoad();
      const targetFallback =
        engine.llm?.state === STATE_MAP.READY
          ? BRAIN_ENGINE_TYPE_MAP.WEB_LLM
          : BRAIN_ENGINE_TYPE_MAP.RETRIEVAL;
      notifyFallback(BRAIN_ENGINE_TYPE_MAP.AI_PROVIDER, targetFallback, error);
    }
  } else if (
    engine.aiProvider?.enabled === true &&
    engine.aiProvider.isReady === false
  ) {
    triggerBackgroundWebLLMLoad();
  }

  if (engine.llm?.state === STATE_MAP.READY) {
    try {
      if (typeof engine.chatWithWebLLM === 'function') {
        return await engine.chatWithWebLLM(question);
      }
      return await chatWithWebLLM(engine, question);
    } catch (error) {
      console.warn(
        '[answerQuestion] WebLLM 呼叫失敗，嘗試降級至檢索式後備：',
        error
      );
      notifyFallback(
        BRAIN_ENGINE_TYPE_MAP.WEB_LLM,
        BRAIN_ENGINE_TYPE_MAP.RETRIEVAL,
        error
      );
    }
  } else if (engine.llm?.isSupported === true) {
    console.info(
      `[answerQuestion] WebLLM 當前狀態為 "${engine.llm?.state}"（非 READY），使用知識庫檢索模式處理。`
    );
  }

  const retrievalAnswer = getRetrievalAnswer(engine, safeQuestion);
  console.info(
    `[answerQuestion] 已生成知識庫檢索回答 (問題: "${safeQuestion}")`
  );
  if (typeof engine.emitAnswer === 'function') {
    return engine.emitAnswer(retrievalAnswer);
  }
  return emitAnswer(engine, retrievalAnswer);
}

/**
 * Emits and records assistant answer text (history turn, chat UI, voice synthesis, emotion).
 *
 * @param brainEngine - Brain engine instance.
 * @param text - Answer content text.
 */
export function emitAnswer(
  brainEngine: BrainEngine | Record<string, unknown>,
  text: string,
  reasoning?: string,
  reasoningTimeMs?: number
): string | void {
  const engine = brainEngine as Partial<BrainEngine> & Record<string, unknown>;
  if (typeof text !== 'string' || text === '') {
    return;
  }
  if (engine.memory?.addTurn) {
    const currentMode =
      typeof engine.avatarMode === 'string' && engine.avatarMode !== ''
        ? engine.avatarMode
        : DEFAULT_AVATAR_MODE;
    if (
      typeof reasoning === 'string' ||
      (typeof reasoningTimeMs === 'number' && Number.isFinite(reasoningTimeMs))
    ) {
      engine.memory.addTurn(
        'assistant',
        text,
        reasoning,
        reasoningTimeMs,
        currentMode
      );
    } else {
      engine.memory.addTurn('assistant', text);
    }
  }
  const messageOptions: AddChatMessageOptions = {};
  if (typeof reasoning === 'string') {
    messageOptions.reasoning = reasoning;
  }
  if (
    typeof reasoningTimeMs === 'number' &&
    Number.isFinite(reasoningTimeMs) === true
  ) {
    messageOptions.reasoningTimeMs = reasoningTimeMs;
  }
  const messageId = addChatMessage(engine, 'assistant', text, messageOptions);
  if (typeof engine.applyEmotionFromText === 'function') {
    engine.applyEmotionFromText(text);
  }
  if (typeof engine.onSpokenAudioPlayNow === 'function') {
    engine.onSpokenAudioPlayNow(text);
  }
  if (typeof engine.triggerRollingSummaryIfNeeded === 'function') {
    engine.triggerRollingSummaryIfNeeded();
  }
  return messageId;
}

/**
 * Validates that a custom Brain engine implementation provides all required methods and properties.
 *
 * @param engine - Custom engine instance candidate.
 * @returns Validation result and list of missing members.
 */
export function validateBrainEngine(engine: unknown): {
  isValid: boolean;
  missing: string[];
} {
  if (typeof engine !== 'object' || engine === null) {
    return { isValid: false, missing: ['engine object'] };
  }
  const engineObj = engine as Record<string, unknown>;
  const requiredMethods = [
    'addChatMessage',
    'updateChatMessage',
    'answerQuestion',
    'getWelcomeText',
    'buildLLMMessages',
    'classifyEmotion',
    'applyEmotionFromText'
  ];
  const requiredProps = ['memory', 'llm', 'aiProvider', 'chatLog'];
  const missing: string[] = [];
  requiredMethods.forEach((methodName) => {
    if (typeof engineObj[methodName] !== 'function') {
      missing.push(`${methodName}()`);
    }
  });
  requiredProps.forEach((propName) => {
    if (engineObj[propName] === undefined) {
      missing.push(propName);
    }
  });
  return { isValid: missing.length === 0, missing };
}
