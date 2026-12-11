import {
  initI18nEngine,
  type LocaleLabelInfo,
  type TranslationDictionary
} from '@/core/i18n';
import { sanitizeAiProviderHeaders } from '@/core/brain';
import { localeVoice } from '@/core/speech';
import { createBaseStore } from '@/core/store';
import {
  AVATAR_MODE_MAP,
  DEFAULT_AVATAR_MODE,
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
  DEFAULT_REASONING_OPTIONS,
  REASONING_MODE_MAP,
  DEFAULT_AI_PROVIDER_STATUS,
  AI_PROVIDER_PING_STRATEGY_MAP,
  DEFAULT_AI_PROVIDER_PING_STRATEGY,
  type AiProviderPingStrategy
} from '@/core/constants';
import type {
  AvatarBotOptions,
  AvatarBotStore,
  AvatarBotStoreState,
  CustomI18nContext,
  I18nEngine,
  ReasoningOptions
} from './types';
import type { AvatarMode, Gender, ReasoningMode } from '@/core/types';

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

export interface NormalizedOptionsResult {
  rawOptions: AvatarBotOptions;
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
    neuralVoice = '',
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
    locale = 'zh-TW',
    gender = '',
    brainGender = null,
    speechGender = null,
    skinGender = null,
    customEngines = {}
  } = rawOptions;

  if (container instanceof HTMLElement === false) {
    throw new Error('container must be an HTMLElement');
  }

  const customModeKeys =
    typeof modes === 'object' && modes !== null ? Object.keys(modes) : [];
  const initialAvailableModes = Array.from(
    new Set([...Object.values(AVATAR_MODE_MAP), ...customModeKeys])
  );

  const resolvedAvatarMode: AvatarMode =
    typeof avatarMode === 'string' && avatarMode !== ''
      ? avatarMode
      : DEFAULT_AVATAR_MODE;
  if (initialAvailableModes.includes(resolvedAvatarMode) === false) {
    throw new TypeError(
      `[ai-avatar-bot] Invalid avatarMode "${resolvedAvatarMode}". Expected one of: [${initialAvailableModes.join(', ')}].`
    );
  }

  let resolvedGender: Gender = DEFAULT_GENDER;
  if (gender === GENDER_MAP.female || gender === GENDER_MAP.male) {
    resolvedGender = gender;
  }

  let resolvedMinimal = false;
  if (isIframe === true) {
    resolvedMinimal = false;
  } else if (isMinimal === true) {
    resolvedMinimal = true;
  }

  let i18nEngine: I18nEngine;
  if (typeof prebuiltI18nEngine === 'object' && prebuiltI18nEngine !== null) {
    i18nEngine = prebuiltI18nEngine;
  } else if (
    typeof customEngines?.i18n === 'function' ||
    (typeof customEngines?.i18n === 'object' && customEngines?.i18n !== null)
  ) {
    const i18nFactory = customEngines.i18n as
      | ((
          params: {
            locale: string;
            messages?: Record<string, TranslationDictionary>;
            localeLabels?: Record<string, Partial<LocaleLabelInfo>>;
          },
          context?: CustomI18nContext
        ) => I18nEngine)
      | I18nEngine;
    i18nEngine =
      typeof i18nFactory === 'function'
        ? i18nFactory(
            {
              locale:
                typeof locale === 'string' && locale !== '' ? locale : 'zh-TW',
              messages: rawOptions.i18nMessages,
              localeLabels: rawOptions.localeLabels
            },
            { getWidget: () => null }
          )
        : i18nFactory;
  } else {
    i18nEngine = initI18nEngine({
      locale: typeof locale === 'string' && locale !== '' ? locale : 'zh-TW',
      messages: rawOptions.i18nMessages,
      localeLabels: rawOptions.localeLabels
    });
  }

  const resolvedLocale =
    typeof i18nEngine?.locale === 'string' && i18nEngine.locale !== ''
      ? i18nEngine.locale
      : typeof locale === 'string' && locale !== ''
        ? locale
        : 'zh-TW';

  const safeSpeechGender: Gender | null =
    typeof speechGender === 'string' &&
    speechGender !== '' &&
    (Object.values(GENDER_MAP) as string[]).includes(speechGender)
      ? speechGender
      : null;

  let baseNeuralVoice = neuralVoice;
  if (typeof neuralVoice !== 'string' || neuralVoice === '') {
    baseNeuralVoice = localeVoice(
      resolvedLocale,
      safeSpeechGender || resolvedGender
    );
  }

  const initialModeConfig =
    typeof modes === 'object' && modes !== null
      ? modes[resolvedAvatarMode]
      : undefined;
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
    autoContinuePrompt:
      typeof autoContinuePrompt === 'string' ||
      typeof autoContinuePrompt === 'function'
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

  const normalizedRawOptions: AvatarBotOptions = {
    ...rawOptions,
    reasoning: safeReasoning,
    aiProviderAutoPing: safeAiProviderAutoPing,
    aiProviderHeaders: safeAiProviderHeaders
  };

  return {
    rawOptions: normalizedRawOptions,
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
