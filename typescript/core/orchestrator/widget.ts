import {
  AVATAR_MODE_MAP,
  AUTO_CONTINUE_MODE_MAP,
  GENDER_MAP,
  DEFAULT_ENABLE_MEMORY,
  DEFAULT_ISOLATE_MODE_HISTORY,
  DEFAULT_ENABLE_AUTO_CONTINUE,
  DEFAULT_MAX_AUTO_CONTINUATIONS,
  DEFAULT_AUTO_CONTINUE_MODE,
  DEFAULT_ENABLE_MODEL_DROP,
  DEFAULT_ENABLE_SKIN_MODE_TOGGLE,
  DEFAULT_REASONING_OPTIONS,
  AI_PROVIDER_STATUS_MAP
} from '@/core/constants';
import {
  renderSuggestions,
  applyHiddenFallback,
  applyStageMinimalFallback,
  type UiDom
} from '@/core/ui';
import { assignPropertySafely, isNonProductionEnv } from '@/core/utils';
import type { I18nEngine } from '@/core/i18n';
import type { BrainEngine, CustomModeConfig, LLMMessage } from '@/core/brain';
import type { SpeechEngine } from '@/core/speech';
import type { SkinEngine, Skin2DConfig, Skin3DConfig } from '@/core/skin';
import type { ToolsEngine } from '@/core/tools';
import {
  isValidAutoContinuePromptValue,
  normalizeReasoningOptions
} from './options';
import type {
  AiAvatarWidget,
  AvatarBotOptions,
  AvatarBotStore,
  AutoContinueMode,
  GetEnginesFn,
  ReasoningOptions
} from './types';
import type {
  AutoContinuePromptResolver,
  AvatarMode,
  FitMode,
  Gender
} from '@/core/types';

export interface CreateAvatarWidgetParams {
  options: AvatarBotOptions;
  container: HTMLElement;
  rootStore: AvatarBotStore;
  i18nEngine: I18nEngine;
  getUiDom: () => UiDom;
  getEngines: GetEnginesFn;
  handleUser: (text?: string) => Promise<void> | void;
}

/**
 * Constructs and encapsulates the public AiAvatarWidget controller instance.
 */
export function createAvatarWidget({
  options,
  container,
  rootStore,
  i18nEngine,
  getUiDom,
  getEngines,
  handleUser
}: CreateAvatarWidgetParams): AiAvatarWidget {
  const isIframe = options?.isIframe === true;

  /**
   * Synchronizes `[css-is-minimal]` state attributes, focus isolation (`inert`),
   * and defensive no-CSS fallbacks for the widget container, stage(s), and floating
   * minimal launcher button.
   *
   * @param isMinimal - `true` to collapse into minimal launcher; `false` to expand stage.
   */
  const syncMinimalElements = (isMinimal: boolean): void => {
    const minimalAttr = isMinimal === true ? 'true' : 'false';
    const skinEngine = getEngines().skinEngine;
    const uiDom = getUiDom();

    if (container instanceof HTMLElement) {
      container.setAttribute('css-is-minimal', minimalAttr);
    }

    const skinStageEl =
      skinEngine?.stageEl instanceof HTMLElement ? skinEngine.stageEl : null;
    const uiStageEl =
      uiDom?.stageEl instanceof HTMLElement ? uiDom.stageEl : null;

    if (skinStageEl instanceof HTMLElement) {
      skinStageEl.setAttribute('css-is-minimal', minimalAttr);
      skinStageEl.inert = isMinimal === true;
      applyStageMinimalFallback(skinStageEl, isMinimal === true);
    }
    if (uiStageEl instanceof HTMLElement && uiStageEl !== skinStageEl) {
      uiStageEl.setAttribute('css-is-minimal', minimalAttr);
      uiStageEl.inert = isMinimal === true;
      applyStageMinimalFallback(uiStageEl, isMinimal === true);
    }
    if (uiDom?.minimalEl instanceof HTMLElement) {
      uiDom.minimalEl.setAttribute('css-is-minimal', minimalAttr);
      uiDom.minimalEl.inert = isMinimal !== true;
      applyHiddenFallback(uiDom.minimalEl, isMinimal !== true);
    }
  };

  const aiAvatarWidget: AiAvatarWidget = {
    get options(): AvatarBotOptions {
      return options;
    },

    get isAiProviderReady(): boolean {
      return (
        rootStore.getState().aiProviderStatus ===
        AI_PROVIDER_STATUS_MAP.CONNECTED
      );
    },
    async pingAiProvider(fetchOptions?: RequestInit | null): Promise<boolean> {
      const brain = getEngines().brainEngine;
      let isOk: boolean;
      if (typeof brain?.pingAiProvider === 'function') {
        isOk = (await brain.pingAiProvider(fetchOptions)) === true;
      } else if (typeof brain?.aiProvider?.ping === 'function') {
        isOk = (await brain.aiProvider.ping(fetchOptions)) === true;
      } else {
        return false;
      }

      const currentStatus = rootStore.getState().aiProviderStatus;
      if (isOk === true) {
        if (currentStatus !== AI_PROVIDER_STATUS_MAP.CONNECTED) {
          rootStore.setState({
            aiProviderStatus: AI_PROVIDER_STATUS_MAP.CONNECTED,
            aiProviderError: null
          });
        }
      } else if (brain?.aiProvider?.enabled === false) {
        if (currentStatus !== AI_PROVIDER_STATUS_MAP.IDLE) {
          rootStore.setState({
            aiProviderStatus: AI_PROVIDER_STATUS_MAP.IDLE,
            aiProviderError: null
          });
        }
      } else if (currentStatus !== AI_PROVIDER_STATUS_MAP.ERROR) {
        rootStore.setState({
          aiProviderStatus: AI_PROVIDER_STATUS_MAP.ERROR,
          aiProviderError: 'AI Provider connection failed'
        });
      }

      return isOk;
    },
    get aiProviderHeaders(): Readonly<Record<string, string>> {
      const brain = getEngines().brainEngine;
      return (
        brain?.aiProviderHeaders ??
        brain?.aiProvider?.headers ??
        Object.freeze({})
      );
    },
    set aiProviderHeaders(newHeaders: Record<string, string>) {
      const brain = getEngines().brainEngine;
      if (brain !== null && typeof brain === 'object') {
        if (
          Reflect.has(brain, 'aiProviderHeaders') === true ||
          typeof brain.aiProvider !== 'object' ||
          brain.aiProvider === null
        ) {
          assignPropertySafely(
            brain,
            'aiProviderHeaders',
            newHeaders,
            'brainEngine'
          );
        } else {
          assignPropertySafely(
            brain.aiProvider,
            'headers',
            newHeaders,
            'brainEngine.aiProvider'
          );
        }
      }
    },

    get container(): HTMLElement {
      return container;
    },

    get store(): AvatarBotStore {
      return rootStore;
    },

    get uiDom(): UiDom {
      return getUiDom();
    },

    get i18nEngine(): I18nEngine {
      return i18nEngine;
    },

    get toolsEngine(): ToolsEngine | null {
      return getEngines().toolsEngine;
    },

    get buildLLMMessages():
      | ((
          question?: string,
          engineType?: string,
          ...args: unknown[]
        ) => Promise<LLMMessage[]> | LLMMessage[])
      | undefined {
      const brain = getEngines().brainEngine;
      if (typeof brain?.buildLLMMessages === 'function') {
        return (question?: string, engineType?: string, ...args: unknown[]) =>
          brain.buildLLMMessages(question ?? '', engineType ?? '', ...args);
      }
      const brainRecord = brain as Record<string, unknown> | null;
      if (typeof brainRecord?.buildDefaultLLMMessages === 'function') {
        return (question?: string, engineType?: string, ...args: unknown[]) =>
          (
            brainRecord.buildDefaultLLMMessages as (
              q?: string,
              e?: string,
              ...rest: unknown[]
            ) => Promise<LLMMessage[]> | LLMMessage[]
          )(question, engineType, ...args);
      }
      return undefined;
    },

    get classifyEmotion(): ((text: string) => string) | undefined {
      const brain = getEngines().brainEngine;
      if (typeof brain?.classifyEmotion === 'function') {
        return (text: string) => brain.classifyEmotion(text);
      }
      return undefined;
    },

    get applyEmotionFromText(): ((text: string) => void) | undefined {
      const brain = getEngines().brainEngine;
      if (typeof brain?.applyEmotionFromText === 'function') {
        return (text: string) => brain.applyEmotionFromText(text);
      }
      return undefined;
    },

    async playGesture(gestureName: string): Promise<void> {
      if (typeof gestureName !== 'string' || gestureName === '') {
        return;
      }
      const skinEngine = getEngines().skinEngine;
      if (typeof skinEngine === 'object' && skinEngine !== null) {
        if (typeof skinEngine.playGesture === 'function') {
          try {
            await skinEngine.playGesture(gestureName);
          } catch (error: unknown) {
            console.warn('[AvatarBot] widget.playGesture failed:', error);
          }
        } else {
          assignPropertySafely(
            skinEngine,
            'gestureName',
            gestureName,
            'skinEngine'
          );
        }
      }
    },

    tap(): void {
      const { speechEngine } = getEngines();
      if (typeof speechEngine?.triggerTap === 'function') {
        speechEngine.triggerTap();
      }
    },

    get answerQuestion():
      ((question: string) => Promise<string | void>) | undefined {
      const brain = getEngines().brainEngine;
      if (typeof brain?.answerQuestion === 'function') {
        return (question: string) => brain.answerQuestion(question);
      }
      return undefined;
    },

    handleUser: (text?: string) => {
      return handleUser(text);
    },

    get isIframe(): boolean {
      return isIframe;
    },

    get isMinimal(): boolean {
      return rootStore.getState().isMinimal === true;
    },
    set isMinimal(newIsMinimal: boolean) {
      if (typeof newIsMinimal === 'boolean') {
        rootStore.setState({ isMinimal: newIsMinimal });
      }
    },
    showMinimalEl(): void {
      syncMinimalElements(true);
    },
    hideMinimalEl(): void {
      syncMinimalElements(false);
    },

    get gender(): Gender {
      return rootStore.getState().gender;
    },
    set gender(newGender: Gender) {
      if (
        typeof newGender === 'string' &&
        newGender !== '' &&
        (Object.values(GENDER_MAP) as string[]).includes(newGender)
      ) {
        rootStore.setState({ gender: newGender });
      }
    },

    get brainGender(): Gender | null {
      return rootStore.getState().brainGender;
    },
    set brainGender(newBrainGender: Gender | null) {
      if (
        newBrainGender === null ||
        (typeof newBrainGender === 'string' &&
          newBrainGender !== '' &&
          (Object.values(GENDER_MAP) as string[]).includes(newBrainGender))
      ) {
        rootStore.setState({ brainGender: newBrainGender });
      }
    },

    get speechGender(): Gender | null {
      return rootStore.getState().speechGender;
    },
    set speechGender(newSpeechGender: Gender | null) {
      if (
        newSpeechGender === null ||
        (typeof newSpeechGender === 'string' &&
          newSpeechGender !== '' &&
          (Object.values(GENDER_MAP) as string[]).includes(newSpeechGender))
      ) {
        rootStore.setState({ speechGender: newSpeechGender });
      }
    },

    get skinGender(): Gender | null {
      return rootStore.getState().skinGender;
    },
    set skinGender(newSkinGender: Gender | null) {
      if (
        newSkinGender === null ||
        (typeof newSkinGender === 'string' &&
          newSkinGender !== '' &&
          (Object.values(GENDER_MAP) as string[]).includes(newSkinGender))
      ) {
        rootStore.setState({ skinGender: newSkinGender });
      }
    },

    get locale(): string {
      return typeof i18nEngine?.locale === 'string' && i18nEngine.locale !== ''
        ? i18nEngine.locale
        : rootStore.getState().locale;
    },
    set locale(newLocale: string) {
      if (typeof newLocale === 'string' && newLocale !== '') {
        if (
          isNonProductionEnv() === true &&
          typeof i18nEngine?.messages === 'object' &&
          i18nEngine.messages !== null &&
          Object.prototype.hasOwnProperty.call(
            i18nEngine.messages,
            newLocale
          ) === false
        ) {
          console.warn(
            `[AvatarBot] Locale "${newLocale}" is not registered in i18nEngine.messages; UI strings will fall back to the default dictionary while switching locale.`
          );
        }
        if (
          i18nEngine !== null &&
          typeof i18nEngine === 'object' &&
          typeof i18nEngine.setLocale === 'function'
        ) {
          i18nEngine.setLocale(newLocale);
        } else {
          rootStore.setState({ locale: newLocale });
        }
      }
    },

    get modes(): Readonly<Record<string, CustomModeConfig>> {
      const stateModes = rootStore.getState().modes || {};
      const brainModes = getEngines().brainEngine?.modes;
      if (typeof brainModes !== 'object' || brainModes === null) {
        return stateModes;
      }
      const hasMissingStateMode = Object.keys(stateModes).some(
        (key) => Object.prototype.hasOwnProperty.call(brainModes, key) === false
      );
      if (hasMissingStateMode === false) {
        return brainModes;
      }
      return { ...stateModes, ...brainModes };
    },

    get availableModes(): string[] {
      const stateModes = rootStore.getState().modes || {};
      const brainModes = getEngines().brainEngine?.modes;
      const brainModeKeys =
        typeof brainModes === 'object' && brainModes !== null
          ? Object.keys(brainModes)
          : [];
      return Array.from(
        new Set([
          ...Object.values(AVATAR_MODE_MAP),
          ...Object.keys(stateModes),
          ...brainModeKeys
        ])
      );
    },

    get avatarMode(): AvatarMode {
      return rootStore.getState().avatarMode;
    },
    set avatarMode(targetAvatarMode: AvatarMode) {
      if (typeof targetAvatarMode === 'string' && targetAvatarMode !== '') {
        const currentAvailableModes = this.availableModes;
        if (currentAvailableModes.includes(targetAvatarMode) === false) {
          throw new TypeError(
            `[ai-avatar-bot] Invalid avatarMode "${targetAvatarMode}". Expected one of: [${currentAvailableModes.join(', ')}].`
          );
        }
        rootStore.setState({ avatarMode: targetAvatarMode });
      }
    },

    get enableMemory(): boolean {
      const brain = getEngines().brainEngine;
      return (
        brain?.memory?.enabled ??
        rootStore.getState().enableMemory ??
        DEFAULT_ENABLE_MEMORY
      );
    },
    set enableMemory(newEnableMemory: boolean) {
      if (typeof newEnableMemory === 'boolean') {
        const prevValue = rootStore.getState().enableMemory;
        rootStore.setState({ enableMemory: newEnableMemory });
        if (prevValue === newEnableMemory) {
          const brain = getEngines().brainEngine;
          if (
            brain?.memory !== null &&
            typeof brain?.memory === 'object' &&
            brain.memory.enabled !== newEnableMemory
          ) {
            assignPropertySafely(
              brain.memory,
              'enabled',
              newEnableMemory,
              'brainEngine.memory'
            );
          }
        }
      }
    },

    get isolateModeHistory(): boolean {
      const brain = getEngines().brainEngine;
      return (
        brain?.isolateModeHistory ??
        rootStore.getState().isolateModeHistory ??
        DEFAULT_ISOLATE_MODE_HISTORY
      );
    },
    set isolateModeHistory(newIsolateModeHistory: boolean) {
      if (typeof newIsolateModeHistory === 'boolean') {
        const prevValue = rootStore.getState().isolateModeHistory;
        rootStore.setState({ isolateModeHistory: newIsolateModeHistory });
        if (prevValue === newIsolateModeHistory) {
          const brain = getEngines().brainEngine;
          if (
            brain !== null &&
            typeof brain === 'object' &&
            brain.isolateModeHistory !== newIsolateModeHistory
          ) {
            assignPropertySafely(
              brain,
              'isolateModeHistory',
              newIsolateModeHistory,
              'brainEngine'
            );
          }
        }
      }
    },

    get enableAiProvider(): boolean {
      const brain = getEngines().brainEngine;
      return (
        brain?.enableAiProvider ??
        rootStore.getState().enableAiProvider ??
        false
      );
    },
    set enableAiProvider(newEnableAiProvider: boolean) {
      if (typeof newEnableAiProvider === 'boolean') {
        const prevValue = rootStore.getState().enableAiProvider;
        rootStore.setState({ enableAiProvider: newEnableAiProvider });
        if (prevValue === newEnableAiProvider) {
          const brain = getEngines().brainEngine;
          if (
            brain !== null &&
            typeof brain === 'object' &&
            brain.enableAiProvider !== newEnableAiProvider
          ) {
            assignPropertySafely(
              brain,
              'enableAiProvider',
              newEnableAiProvider,
              'brainEngine'
            );
          }
        }
      }
    },

    get preloadWebLLM(): boolean {
      const brain = getEngines().brainEngine;
      return (
        brain?.preloadWebLLM ?? rootStore.getState().preloadWebLLM ?? false
      );
    },
    set preloadWebLLM(newPreloadWebLLM: boolean) {
      if (typeof newPreloadWebLLM === 'boolean') {
        const prevValue = rootStore.getState().preloadWebLLM;
        rootStore.setState({ preloadWebLLM: newPreloadWebLLM });
        if (prevValue === newPreloadWebLLM) {
          const brain = getEngines().brainEngine;
          if (
            brain !== null &&
            typeof brain === 'object' &&
            brain.preloadWebLLM !== newPreloadWebLLM
          ) {
            assignPropertySafely(
              brain,
              'preloadWebLLM',
              newPreloadWebLLM,
              'brainEngine'
            );
          }
        }
      }
    },

    get autoFallbackWebLLM(): boolean {
      const brain = getEngines().brainEngine;
      return (
        brain?.autoFallbackWebLLM ??
        rootStore.getState().autoFallbackWebLLM ??
        true
      );
    },
    set autoFallbackWebLLM(newAutoFallbackWebLLM: boolean) {
      if (typeof newAutoFallbackWebLLM === 'boolean') {
        const prevValue = rootStore.getState().autoFallbackWebLLM;
        rootStore.setState({ autoFallbackWebLLM: newAutoFallbackWebLLM });
        if (prevValue === newAutoFallbackWebLLM) {
          const brain = getEngines().brainEngine;
          if (
            brain !== null &&
            typeof brain === 'object' &&
            brain.autoFallbackWebLLM !== newAutoFallbackWebLLM
          ) {
            assignPropertySafely(
              brain,
              'autoFallbackWebLLM',
              newAutoFallbackWebLLM,
              'brainEngine'
            );
          }
        }
      }
    },

    get enableAutoContinue(): boolean {
      const brain = getEngines().brainEngine;
      return (
        brain?.enableAutoContinue ??
        rootStore.getState().enableAutoContinue ??
        DEFAULT_ENABLE_AUTO_CONTINUE
      );
    },
    set enableAutoContinue(newEnableAutoContinue: boolean) {
      if (typeof newEnableAutoContinue === 'boolean') {
        const prevValue = rootStore.getState().enableAutoContinue;
        rootStore.setState({ enableAutoContinue: newEnableAutoContinue });
        if (prevValue === newEnableAutoContinue) {
          const brain = getEngines().brainEngine;
          if (
            brain !== null &&
            typeof brain === 'object' &&
            brain.enableAutoContinue !== newEnableAutoContinue
          ) {
            assignPropertySafely(
              brain,
              'enableAutoContinue',
              newEnableAutoContinue,
              'brainEngine'
            );
          }
        }
      }
    },

    get maxAutoContinuations(): number {
      const brain = getEngines().brainEngine;
      return (
        brain?.maxAutoContinuations ??
        rootStore.getState().maxAutoContinuations ??
        DEFAULT_MAX_AUTO_CONTINUATIONS
      );
    },
    set maxAutoContinuations(newMax: number) {
      if (
        typeof newMax === 'number' &&
        Number.isFinite(newMax) === true &&
        newMax > 0
      ) {
        const prevValue = rootStore.getState().maxAutoContinuations;
        rootStore.setState({ maxAutoContinuations: newMax });
        if (prevValue === newMax) {
          const brain = getEngines().brainEngine;
          if (
            brain !== null &&
            typeof brain === 'object' &&
            brain.maxAutoContinuations !== newMax
          ) {
            assignPropertySafely(
              brain,
              'maxAutoContinuations',
              newMax,
              'brainEngine'
            );
          }
        }
      }
    },

    get autoContinueMode(): AutoContinueMode {
      const brain = getEngines().brainEngine;
      return (
        brain?.autoContinueMode ??
        rootStore.getState().autoContinueMode ??
        DEFAULT_AUTO_CONTINUE_MODE
      );
    },
    set autoContinueMode(newMode: AutoContinueMode) {
      if (
        typeof newMode === 'string' &&
        (Object.values(AUTO_CONTINUE_MODE_MAP) as string[]).includes(
          newMode
        ) === true
      ) {
        const prevValue = rootStore.getState().autoContinueMode;
        rootStore.setState({ autoContinueMode: newMode });
        if (prevValue === newMode) {
          const brain = getEngines().brainEngine;
          if (
            brain !== null &&
            typeof brain === 'object' &&
            brain.autoContinueMode !== newMode
          ) {
            assignPropertySafely(
              brain,
              'autoContinueMode',
              newMode,
              'brainEngine'
            );
          }
        }
      }
    },

    get autoContinuePrompt(): AutoContinuePromptResolver | null {
      const brain = getEngines().brainEngine;
      return (
        brain?.autoContinuePrompt ??
        rootStore.getState().autoContinuePrompt ??
        null
      );
    },
    set autoContinuePrompt(newPrompt: AutoContinuePromptResolver | null) {
      if (
        newPrompt === null ||
        isValidAutoContinuePromptValue(newPrompt) === true
      ) {
        const prevValue = rootStore.getState().autoContinuePrompt;
        rootStore.setState({ autoContinuePrompt: newPrompt });
        if (prevValue === newPrompt) {
          const brain = getEngines().brainEngine;
          if (
            brain !== null &&
            typeof brain === 'object' &&
            brain.autoContinuePrompt !== newPrompt
          ) {
            assignPropertySafely(
              brain,
              'autoContinuePrompt',
              newPrompt,
              'brainEngine'
            );
          }
        }
      }
    },

    get reasoning(): ReasoningOptions {
      const brain = getEngines().brainEngine;
      return (
        brain?.reasoning ??
        rootStore.getState().reasoning ??
        DEFAULT_REASONING_OPTIONS
      );
    },
    set reasoning(newReasoning: ReasoningOptions) {
      if (typeof newReasoning === 'object' && newReasoning !== null) {
        const prevValue = rootStore.getState().reasoning;
        const normalized = normalizeReasoningOptions(newReasoning, prevValue);
        const isSameValue =
          typeof prevValue === 'object' &&
          prevValue !== null &&
          prevValue.mode === normalized.mode &&
          prevValue.showThinkingInBubble === normalized.showThinkingInBubble &&
          prevValue.promptDirective === normalized.promptDirective;

        if (isSameValue === false) {
          rootStore.setState({ reasoning: normalized });
        } else {
          const brain = getEngines().brainEngine;
          if (
            brain !== null &&
            typeof brain === 'object' &&
            (brain.reasoning?.mode !== normalized.mode ||
              brain.reasoning?.showThinkingInBubble !==
                normalized.showThinkingInBubble ||
              brain.reasoning?.promptDirective !== normalized.promptDirective)
          ) {
            assignPropertySafely(brain, 'reasoning', normalized, 'brainEngine');
          }
        }
      }
    },

    get enableModelDrop(): boolean {
      return rootStore.getState().enableModelDrop ?? DEFAULT_ENABLE_MODEL_DROP;
    },
    set enableModelDrop(newEnableModelDrop: boolean) {
      if (typeof newEnableModelDrop === 'boolean') {
        rootStore.setState({ enableModelDrop: newEnableModelDrop });
      }
    },

    get enableSkinModeToggle(): boolean {
      return (
        rootStore.getState().enableSkinModeToggle ??
        DEFAULT_ENABLE_SKIN_MODE_TOGGLE
      );
    },
    set enableSkinModeToggle(newEnableSkinModeToggle: boolean) {
      if (typeof newEnableSkinModeToggle === 'boolean') {
        rootStore.setState({ enableSkinModeToggle: newEnableSkinModeToggle });
      }
    },

    get brainEngine(): BrainEngine | null {
      return getEngines().brainEngine;
    },
    get isSummarizing(): boolean {
      return getEngines().brainEngine?.isSummarizing ?? false;
    },
    resetFallback(): void {
      getEngines().brainEngine?.resetFallback?.();
    },
    get speechEngine(): SpeechEngine | null {
      return getEngines().speechEngine;
    },
    get skinEngine(): SkinEngine | null {
      return getEngines().skinEngine;
    },

    get suggestedQuestions() {
      return rootStore.getState().suggestedQuestions;
    },
    set suggestedQuestions(newQuestions) {
      rootStore.setState({ suggestedQuestions: newQuestions });
    },
    get companionSuggestedQuestions() {
      return rootStore.getState().companionSuggestedQuestions;
    },
    set companionSuggestedQuestions(newQuestions) {
      rootStore.setState({ companionSuggestedQuestions: newQuestions });
    },
    get assistantSuggestedQuestions() {
      return rootStore.getState().assistantSuggestedQuestions;
    },
    set assistantSuggestedQuestions(newQuestions) {
      rootStore.setState({ assistantSuggestedQuestions: newQuestions });
    },
    get suggestedTitle() {
      return rootStore.getState().suggestedTitle;
    },
    set suggestedTitle(newTitle) {
      rootStore.setState({ suggestedTitle: newTitle });
    },
    get companionSuggestedTitle() {
      return rootStore.getState().companionSuggestedTitle;
    },
    set companionSuggestedTitle(newTitle) {
      rootStore.setState({ companionSuggestedTitle: newTitle });
    },
    get assistantSuggestedTitle() {
      return rootStore.getState().assistantSuggestedTitle;
    },
    set assistantSuggestedTitle(newTitle) {
      rootStore.setState({ assistantSuggestedTitle: newTitle });
    },

    setSuggestedQuestions(questions, title) {
      const updates: Record<string, unknown> = {};
      if (typeof questions !== 'undefined') {
        updates.suggestedQuestions = questions;
      }
      if (typeof title !== 'undefined') {
        updates.suggestedTitle = title;
      }
      rootStore.setState(updates);
    },

    renderSuggestions(): void {
      renderSuggestions(aiAvatarWidget);
    },

    setSkin2d(config: Partial<Skin2DConfig> = {}): void {
      const skin = getEngines().skinEngine;
      if (typeof skin?.setSkin2d === 'function') {
        skin.setSkin2d(config);
      }
    },

    setSkin3d(config: Partial<Skin3DConfig> = {}): void {
      const skin = getEngines().skinEngine;
      if (typeof skin?.setSkin3d === 'function') {
        skin.setSkin3d(config);
      }
    },

    setFitMode(fitMode: FitMode): void {
      const skin = getEngines().skinEngine;
      if (typeof skin?.setFitMode === 'function') {
        skin.setFitMode(fitMode);
      }
    }
  };

  if (typeof options?.onReady === 'function') {
    aiAvatarWidget.onReady = options.onReady.bind(aiAvatarWidget);
  }

  if (typeof options?.onMinimalTrigger === 'function') {
    aiAvatarWidget.onMinimalTrigger =
      options.onMinimalTrigger.bind(aiAvatarWidget);
  }

  if (typeof options?.onError === 'function') {
    aiAvatarWidget.onError = options.onError.bind(aiAvatarWidget);
  }

  return aiAvatarWidget;
}
