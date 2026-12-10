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
      | ((params: {
          locale: string;
          messages?: Record<string, TranslationDictionary>;
          localeLabels?: Record<string, Partial<LocaleLabelInfo>>;
        }) => I18nEngine)
      | I18nEngine;
    i18nEngine =
      typeof i18nFactory === 'function'
        ? i18nFactory({
            locale:
              typeof locale === 'string' && locale !== '' ? locale : 'zh-TW',
            messages: rawOptions.i18nMessages,
            localeLabels: rawOptions.localeLabels
          })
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

  let resolvedNeuralVoice = neuralVoice;
  if (typeof neuralVoice !== 'string' || neuralVoice === '') {
    resolvedNeuralVoice = localeVoice(
      resolvedLocale,
      safeSpeechGender || resolvedGender
    );
  }

  const enableModelDrop =
    typeof rawEnableModelDrop === 'boolean'
      ? rawEnableModelDrop
      : DEFAULT_ENABLE_MODEL_DROP;

  const enableSkinModeToggle =
    typeof rawEnableSkinModeToggle === 'boolean'
      ? rawEnableSkinModeToggle
      : DEFAULT_ENABLE_SKIN_MODE_TOGGLE;

  const safeReasoning: ReasoningOptions & {
    mode: ReasoningMode;
    showThinkingInBubble: boolean;
  } = {
    mode:
      rawOptions.reasoning?.mode === REASONING_MODE_MAP.always ||
      rawOptions.reasoning?.mode === REASONING_MODE_MAP.never ||
      rawOptions.reasoning?.mode === REASONING_MODE_MAP.auto
        ? rawOptions.reasoning.mode
        : DEFAULT_REASONING_OPTIONS.mode,
    showThinkingInBubble:
      typeof rawOptions.reasoning?.showThinkingInBubble === 'boolean'
        ? rawOptions.reasoning.showThinkingInBubble
        : DEFAULT_REASONING_OPTIONS.showThinkingInBubble,
    ...(typeof rawOptions.reasoning?.promptDirective === 'string' ||
    typeof rawOptions.reasoning?.promptDirective === 'function' ||
    rawOptions.reasoning?.promptDirective === false
      ? { promptDirective: rawOptions.reasoning.promptDirective }
      : {})
  };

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
    avatarMode: resolvedAvatarMode
  };
}
