import { isNonProductionEnv } from '@/core/utils';
import {
  initI18nEngine,
  validateI18nEngine,
  type LocaleLabelInfo,
  type TranslationDictionary
} from '@/core/i18n';
import {
  sanitizeAiProviderHeaders,
  normalizeReasoningOptions,
  validateBrainEngine,
  type CustomModeConfig
} from '@/core/brain';
import { resolveNeuralVoice } from '@/core/speech';
import { createBaseStore } from '@/core/store';
import {
  AVATAR_MODE_MAP,
  DEFAULT_AVATAR_MODE,
  DEFAULT_LOCALE,
  GENDER_MAP,
  DEFAULT_GENDER,
  DEFAULT_ENABLE_MODEL_DROP,
  DEFAULT_ENABLE_SKIN_MODE_TOGGLE,
  DEFAULT_ENABLE_AUTO_CONTINUE,
  DEFAULT_MAX_AUTO_CONTINUATIONS,
  AUTO_CONTINUE_MODE_MAP,
  DEFAULT_AUTO_CONTINUE_MODE,
  DEFAULT_ENABLE_MEMORY,
  DEFAULT_ISOLATE_MODE_HISTORY,
  DEFAULT_AI_PROVIDER_STATUS,
  AI_PROVIDER_PING_STRATEGY_MAP,
  DEFAULT_AI_PROVIDER_PING_STRATEGY,
  type AiProviderPingStrategy
} from '@/core/constants';
import type {
  AiAvatarWidget,
  AvatarBotOptions,
  AvatarBotStore,
  AvatarBotStoreState,
  CustomI18nContext,
  I18nEngine
} from './types';
import type {
  AutoContinuePromptResolver,
  AvatarMode,
  Gender
} from '@/core/types';

export { normalizeReasoningOptions };

/**
 * Checks whether a candidate value is a valid `AutoContinuePromptResolver`
 * (string, resolver function, or non-array multi-locale dictionary object).
 */
export function isValidAutoContinuePromptValue(
  value: unknown
): value is AutoContinuePromptResolver {
  return (
    typeof value === 'string' ||
    typeof value === 'function' ||
    (typeof value === 'object' &&
      value !== null &&
      Array.isArray(value) === false)
  );
}

/**
 * Safely invokes a user-defined event callback function with optional context and arguments.
 */
export function callOptionEvent<T = unknown>(
  options: Record<string, unknown> | AvatarBotOptions | undefined | null,
  context: unknown,
  eventName: string,
  ...eventArguments: unknown[]
): T | undefined {
  if (typeof options === 'object' && options !== null) {
    const eventCallback = (options as Record<string, unknown>)[eventName];
    if (typeof eventCallback === 'function') {
      return eventCallback.call(context, ...eventArguments) as T;
    }
  }
  return undefined;
}

/**
 * Normalizes an arbitrary error value into an `Error` instance and forwards it to `widget.onError`.
 */
export function notifyWidgetError(
  widget: AiAvatarWidget | null | undefined,
  error: unknown,
  fallbackMessage = ''
): void {
  if (typeof widget?.onError === 'function') {
    const errObj =
      error instanceof Error
        ? error
        : new Error(
            typeof error === 'object' &&
              error !== null &&
              'message' in error &&
              typeof (error as { message?: unknown }).message === 'string'
              ? (error as { message: string }).message
              : String(error || fallbackMessage)
          );
    widget.onError(errObj, widget);
  }
}

/**
 * Compile-time enforced whitelist of all valid `AvatarBotOptions` keys.
 * Adding, renaming, or removing any property on `AvatarBotOptions` requires
 * keeping this table strictly in sync.
 */
const KNOWN_AVATAR_BOT_OPTION_KEYS: Record<keyof AvatarBotOptions, true> = {
  container: true,
  enableAiProvider: true,
  aiProviderBaseUrl: true,
  aiProviderModel: true,
  aiProviderHeaders: true,
  aiProviderCreateFetchOptions: true,
  aiProviderCreateFetchPayload: true,
  aiProviderResponseFormat: true,
  aiProviderMaxTokens: true,
  aiProviderTemperature: true,
  aiProviderIsStream: true,
  aiProviderPingUrl: true,
  aiProviderChatUrl: true,
  aiProviderAutoPing: true,
  aiProviderExtractToolCalls: true,
  neuralVoice: true,
  assistantKnowledgeUrl: true,
  knowledgeUrl: true,
  sharedKnowledgeUrl: true,
  companionKnowledgeUrl: true,
  assistantKnowledge: true,
  knowledge: true,
  sharedKnowledge: true,
  companionKnowledge: true,
  knowledgeLimit: true,
  ragTopK: true,
  knowledgeFilter: true,
  live2dUrl: true,
  ttsEndpoint: true,
  ttsFetchAudio: true,
  ttsPlaybackRate: true,
  isMuted: true,
  webLlmModel: true,
  webLlmFallbackModel: true,
  enableOomFallback: true,
  webLlmMaxTokens: true,
  webLlmTemperature: true,
  webLlmIsStream: true,
  preloadWebLLM: true,
  autoFallbackWebLLM: true,
  enableAutoContinue: true,
  maxAutoContinuations: true,
  autoContinueMode: true,
  autoContinuePrompt: true,
  avatarMode: true,
  isolateModeHistory: true,
  enableMemory: true,
  maxHistoryTurns: true,
  memoryKey: true,
  memoryAdapter: true,
  modes: true,
  startMode: true,
  fitMode: true,
  skin2d: true,
  vrmUrl: true,
  skin3d: true,
  enableModelDrop: true,
  enableSkinModeToggle: true,
  gesture: true,
  isMinimal: true,
  isIframe: true,
  locale: true,
  i18nMessages: true,
  localeLabels: true,
  gender: true,
  brainGender: true,
  speechGender: true,
  skinGender: true,
  fallback: true,
  assistantFallback: true,
  companionFallback: true,
  customEngines: true,
  compression: true,
  systemContextTemplate: true,
  companionSystemContextTemplate: true,
  ragTemplate: true,
  customContext: true,
  languageRule: true,
  genderRule: true,
  tools: true,
  reasoning: true,
  enableEmotionTools: true,
  emotionToolsOptions: true,
  enableGestureTools: true,
  gestureToolsOptions: true,
  confirmationTimeoutMs: true,
  buildLLMMessages: true,
  welcomeText: true,
  companionWelcomeText: true,
  assistantWelcomeText: true,
  greeting: true,
  companionGreeting: true,
  assistantGreeting: true,
  suggestedQuestions: true,
  companionSuggestedQuestions: true,
  assistantSuggestedQuestions: true,
  suggestedTitle: true,
  companionSuggestedTitle: true,
  assistantSuggestedTitle: true,
  onReady: true,
  onMinimalTrigger: true,
  onError: true,
  onTapAvatar: true,
  onLlmLoading: true,
  onLlmLoadProgress: true,
  onLlmLoaded: true,
  onLlmLoadError: true,
  onLlmOomFallback: true,
  onLlmChatting: true,
  onLlmStreamChatting: true,
  onReasoningStart: true,
  onReasoningChunk: true,
  onReasoningEnd: true,
  onAiProviderConnecting: true,
  onAiProviderConnected: true,
  onAiProviderError: true,
  onAiProviderChatting: true,
  onAiProviderStreamChatting: true,
  onAddChatMessage: true,
  onUpdateChatMessage: true,
  onChatHistoryChange: true,
  onSpokenDisplayTextChange: true,
  onSpokenDisplayTextTimeout: true,
  onMicStateChange: true,
  onVoiceStatusChange: true,
  onLocaleChange: true,
  onSpeakStart: true,
  onSpeaking: true,
  onSpeakEnd: true,
  onInterrupt: true,
  onEmotionChange: true,
  onStreamStart: true,
  onStreamChunk: true,
  onStreamEnd: true,
  onAutoContinueStart: true,
  onAutoContinueWait: true,
  onAutoContinueResume: true,
  onAutoContinueEnd: true,
  onSummaryUpdate: true,
  onSummarizingChange: true,
  onBrainFallback: true,
  onToolCall: true,
  onToolOffer: true,
  onToolInputRequired: true,
  onToolAmbiguous: true,
  onToolConfirm: true,
  onToolCancel: true,
  onToolExecute: true,
  onToolResult: true,
  onToolEvent: true,
  onToolNotFound: true,
  onToolError: true,
  onSetHistoryOpen: true,
  onRenderHistory: true,
  onSpokenAudioPlayNow: true,
  on3DError: true,
  on2DError: true,
  onVrmFileChangeFail: true,
  onVrmFileChangeSuccess: true,
  onGestureStart: true,
  onGestureEnd: true,
  onGestureError: true,
  onModelChangeStart: true,
  onModelChangeEnd: true,
  onModelChangeError: true
};

export interface NormalizedOptionsResult {
  options: Readonly<AvatarBotOptions>;
  container: HTMLElement;
  rootStore: AvatarBotStore;
  i18nEngine: I18nEngine;
  isMinimal: boolean;
  enableModelDrop: boolean;
  enableSkinModeToggle: boolean;
  gender: Gender;
  neuralVoice: string;
  baseNeuralVoice: string;
  avatarMode: AvatarMode;
}

/**
 * Validates and normalizes raw AvatarBotOptions, initializing the root reactive store and i18n engine.
 */
export function normalizeOptions(
  rawOptions: AvatarBotOptions = {},
  prebuiltI18nEngine?: I18nEngine
): NormalizedOptionsResult {
  const {
    container = null,
    enableAiProvider,
    aiProviderBaseUrl = '',
    neuralVoice,
    preloadWebLLM = false,
    autoFallbackWebLLM = true,
    enableAutoContinue = DEFAULT_ENABLE_AUTO_CONTINUE,
    maxAutoContinuations = DEFAULT_MAX_AUTO_CONTINUATIONS,
    autoContinueMode = DEFAULT_AUTO_CONTINUE_MODE,
    autoContinuePrompt,
    avatarMode = DEFAULT_AVATAR_MODE,
    enableMemory = DEFAULT_ENABLE_MEMORY,
    isolateModeHistory = DEFAULT_ISOLATE_MODE_HISTORY,
    modes = null,
    enableModelDrop: rawEnableModelDrop = DEFAULT_ENABLE_MODEL_DROP,
    enableSkinModeToggle:
      rawEnableSkinModeToggle = DEFAULT_ENABLE_SKIN_MODE_TOGGLE,
    isMinimal = false,
    isIframe = false,
    locale = DEFAULT_LOCALE,
    gender = '',
    brainGender = null,
    speechGender = null,
    skinGender = null,
    customEngines = {}
  } = rawOptions;

  if (container instanceof HTMLElement === false) {
    throw new Error('container must be an HTMLElement');
  }

  const validPrebuiltBrain =
    typeof customEngines?.brain === 'object' &&
    customEngines.brain !== null &&
    validateBrainEngine(customEngines.brain).isValid === true
      ? customEngines.brain
      : null;

  const prebuiltBrainModes: Record<string, CustomModeConfig> | null =
    validPrebuiltBrain !== null &&
    typeof validPrebuiltBrain.modes === 'object' &&
    validPrebuiltBrain.modes !== null
      ? validPrebuiltBrain.modes
      : null;

  const customModeKeys =
    typeof modes === 'object' && modes !== null ? Object.keys(modes) : [];
  const prebuiltBrainModeKeys =
    prebuiltBrainModes !== null ? Object.keys(prebuiltBrainModes) : [];
  const initialAvailableModes = Array.from(
    new Set([
      ...Object.values(AVATAR_MODE_MAP),
      ...customModeKeys,
      ...prebuiltBrainModeKeys
    ])
  );

  const hasExplicitAvatarMode =
    typeof rawOptions.avatarMode === 'string' && rawOptions.avatarMode !== '';
  const prebuiltBrainAvatarMode =
    validPrebuiltBrain !== null &&
    typeof validPrebuiltBrain.avatarMode === 'string' &&
    validPrebuiltBrain.avatarMode !== ''
      ? validPrebuiltBrain.avatarMode
      : '';

  const resolvedAvatarMode: AvatarMode = hasExplicitAvatarMode
    ? (rawOptions.avatarMode as AvatarMode)
    : prebuiltBrainAvatarMode !== '' &&
        initialAvailableModes.includes(prebuiltBrainAvatarMode) === true
      ? prebuiltBrainAvatarMode
      : typeof avatarMode === 'string' && avatarMode !== ''
        ? avatarMode
        : DEFAULT_AVATAR_MODE;
  if (initialAvailableModes.includes(resolvedAvatarMode) === false) {
    throw new TypeError(
      `[ai-avatar-bot] Invalid avatarMode "${resolvedAvatarMode}". Expected one of: [${initialAvailableModes.join(', ')}].`
    );
  }

  let resolvedGender: Gender = DEFAULT_GENDER;
  if (
    typeof gender === 'string' &&
    gender !== '' &&
    (Object.values(GENDER_MAP) as string[]).includes(gender)
  ) {
    resolvedGender = gender;
  }

  let resolvedMinimal = false;
  if (isIframe === true) {
    resolvedMinimal = false;
  } else if (isMinimal === true) {
    resolvedMinimal = true;
  }

  const defaultI18nOptions = {
    locale:
      typeof locale === 'string' && locale !== '' ? locale : DEFAULT_LOCALE,
    messages: rawOptions.i18nMessages,
    localeLabels: rawOptions.localeLabels
  };

  let i18nEngine: I18nEngine | null = null;
  const isPrebuiltCustomI18n =
    typeof customEngines?.i18n === 'object' && customEngines?.i18n !== null;
  if (typeof prebuiltI18nEngine === 'object' && prebuiltI18nEngine !== null) {
    i18nEngine = prebuiltI18nEngine;
  } else if (
    typeof customEngines?.i18n === 'function' ||
    isPrebuiltCustomI18n === true
  ) {
    try {
      const i18nFactory = customEngines.i18n as
        | ((
            params: {
              locale: string;
              messages?: Record<string, TranslationDictionary>;
              localeLabels?: Record<string, Partial<LocaleLabelInfo>>;
            },
            context?: CustomI18nContext
          ) => unknown)
        | I18nEngine;
      const customCandidate =
        typeof i18nFactory === 'function'
          ? i18nFactory(defaultI18nOptions, { getWidget: () => null })
          : i18nFactory;

      if (
        typeof customCandidate === 'object' &&
        customCandidate !== null &&
        typeof (customCandidate as { then?: unknown }).then === 'function'
      ) {
        if (isNonProductionEnv() === true) {
          console.warn(
            '[AvatarBot] normalizeOptions() is synchronous and cannot await an async customEngines.i18n factory. Use initAvatarBot() or setupI18nEngine() for async i18n factories; falling back to default i18nEngine.'
          );
        }
      } else {
        const validation = validateI18nEngine(customCandidate);
        if (validation.isValid === true) {
          i18nEngine = customCandidate as I18nEngine;
          if (
            isPrebuiltCustomI18n === true &&
            typeof rawOptions.locale === 'string' &&
            rawOptions.locale !== '' &&
            typeof i18nEngine.setLocale === 'function' &&
            i18nEngine.locale !== rawOptions.locale
          ) {
            i18nEngine.setLocale(rawOptions.locale);
          }
        } else {
          console.error(
            `[AvatarBot] 自訂 i18nEngine 驗證失敗，缺少以下實作: ${validation.missing.join(', ')}。將退回使用預設引擎。`
          );
        }
      }
    } catch (error) {
      console.error(
        `[AvatarBot] 初始化自訂 i18nEngine 發生錯誤:`,
        error,
        `將退回使用預設引擎。`
      );
    }
  }

  if (i18nEngine === null) {
    i18nEngine = initI18nEngine(defaultI18nOptions);
  }

  const resolvedLocale =
    typeof i18nEngine?.locale === 'string' && i18nEngine.locale !== ''
      ? i18nEngine.locale
      : typeof locale === 'string' && locale !== ''
        ? locale
        : DEFAULT_LOCALE;

  const safeSpeechGender: Gender | null =
    typeof speechGender === 'string' &&
    speechGender !== '' &&
    (Object.values(GENDER_MAP) as string[]).includes(speechGender)
      ? speechGender
      : null;

  const baseNeuralVoice = resolveNeuralVoice(
    neuralVoice,
    resolvedLocale,
    safeSpeechGender || resolvedGender
  );

  const initialModeConfig =
    (typeof modes === 'object' && modes !== null
      ? modes[resolvedAvatarMode]
      : undefined) ??
    (prebuiltBrainModes !== null
      ? prebuiltBrainModes[resolvedAvatarMode]
      : undefined);
  const initialModeVoice =
    typeof initialModeConfig === 'object' &&
    initialModeConfig !== null &&
    typeof initialModeConfig.voice === 'string'
      ? initialModeConfig.voice.trim()
      : '';
  const resolvedNeuralVoice =
    initialModeVoice !== '' ? initialModeVoice : baseNeuralVoice;

  const enableModelDrop =
    typeof rawEnableModelDrop === 'boolean'
      ? rawEnableModelDrop
      : DEFAULT_ENABLE_MODEL_DROP;

  const enableSkinModeToggle =
    typeof rawEnableSkinModeToggle === 'boolean'
      ? rawEnableSkinModeToggle
      : DEFAULT_ENABLE_SKIN_MODE_TOGGLE;

  const safeReasoning = normalizeReasoningOptions(rawOptions.reasoning);

  const rootStore: AvatarBotStore = createBaseStore<AvatarBotStoreState>({
    gender: resolvedGender,
    brainGender:
      typeof brainGender === 'string' &&
      brainGender !== '' &&
      (Object.values(GENDER_MAP) as string[]).includes(brainGender)
        ? brainGender
        : null,
    speechGender: safeSpeechGender,
    skinGender:
      typeof skinGender === 'string' &&
      skinGender !== '' &&
      (Object.values(GENDER_MAP) as string[]).includes(skinGender)
        ? skinGender
        : null,
    avatarMode: resolvedAvatarMode,
    enableMemory:
      typeof enableMemory === 'boolean' ? enableMemory : DEFAULT_ENABLE_MEMORY,
    isolateModeHistory:
      typeof isolateModeHistory === 'boolean'
        ? isolateModeHistory
        : DEFAULT_ISOLATE_MODE_HISTORY,
    enableAiProvider:
      typeof enableAiProvider === 'boolean'
        ? enableAiProvider
        : typeof aiProviderBaseUrl === 'string' && aiProviderBaseUrl !== '',
    preloadWebLLM: typeof preloadWebLLM === 'boolean' ? preloadWebLLM : false,
    autoFallbackWebLLM:
      typeof autoFallbackWebLLM === 'boolean' ? autoFallbackWebLLM : true,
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
      typeof autoContinueMode === 'string' &&
      (Object.values(AUTO_CONTINUE_MODE_MAP) as string[]).includes(
        autoContinueMode
      ) === true
        ? autoContinueMode
        : DEFAULT_AUTO_CONTINUE_MODE,
    autoContinuePrompt: isValidAutoContinuePromptValue(autoContinuePrompt)
      ? autoContinuePrompt
      : null,
    modes: typeof modes === 'object' && modes !== null ? modes : {},
    locale: resolvedLocale,
    isMinimal: resolvedMinimal,
    enableModelDrop,
    enableSkinModeToggle,
    reasoning: safeReasoning,
    aiProviderStatus: DEFAULT_AI_PROVIDER_STATUS,
    aiProviderError: null,
    suggestedQuestions: rawOptions.suggestedQuestions,
    companionSuggestedQuestions: rawOptions.companionSuggestedQuestions,
    assistantSuggestedQuestions: rawOptions.assistantSuggestedQuestions,
    suggestedTitle: rawOptions.suggestedTitle,
    companionSuggestedTitle: rawOptions.companionSuggestedTitle,
    assistantSuggestedTitle: rawOptions.assistantSuggestedTitle
  });

  const safeAiProviderAutoPing: AiProviderPingStrategy =
    rawOptions.aiProviderAutoPing === false
      ? false
      : typeof rawOptions.aiProviderAutoPing === 'string' &&
          (Object.values(AI_PROVIDER_PING_STRATEGY_MAP) as string[]).includes(
            rawOptions.aiProviderAutoPing
          ) === true
        ? rawOptions.aiProviderAutoPing
        : DEFAULT_AI_PROVIDER_PING_STRATEGY;

  const safeAiProviderHeaders = sanitizeAiProviderHeaders(
    rawOptions.aiProviderHeaders
  );

  const pickedKnownOptions: Record<string, unknown> = {};
  const unknownOptionKeys: string[] = [];

  for (const key of Object.keys(rawOptions)) {
    if (
      Object.prototype.hasOwnProperty.call(KNOWN_AVATAR_BOT_OPTION_KEYS, key)
    ) {
      pickedKnownOptions[key] = (rawOptions as Record<string, unknown>)[key];
    } else {
      unknownOptionKeys.push(key);
    }
  }

  if (unknownOptionKeys.length > 0 && isNonProductionEnv() === true) {
    console.warn(
      `[AvatarBot] Unknown option key(s) ignored in initAvatarBot: ${unknownOptionKeys.join(', ')}`
    );
  }

  // TODO: 日後評估將「呼叫端純原始輸入」與「SDK 正規化結果（reasoning / aiProviderAutoPing / aiProviderHeaders）」進一步分層，
  // 讓開發者在 Console log 或逐步除錯檢閱時能一眼分辨各屬性來源。
  const normalizedOptions: Readonly<AvatarBotOptions> = Object.freeze({
    ...(pickedKnownOptions as AvatarBotOptions),
    reasoning: safeReasoning,
    aiProviderAutoPing: safeAiProviderAutoPing,
    aiProviderHeaders: safeAiProviderHeaders
  });

  return {
    options: normalizedOptions,
    container,
    rootStore,
    i18nEngine,
    isMinimal: resolvedMinimal,
    enableModelDrop,
    enableSkinModeToggle,
    gender: resolvedGender,
    neuralVoice: resolvedNeuralVoice,
    baseNeuralVoice,
    avatarMode: resolvedAvatarMode
  };
}
