import {
  initSkinModeChangeButton,
  renderSuggestions,
  renderHistory,
  updateUIStrings
} from '@/core/ui';
import { assignPropertySafely } from '@/core/utils';
import { callOptionEvent, isValidAutoContinuePromptValue } from './options';
import type {
  AiAvatarWidget,
  AvatarBotOptions,
  AvatarBotStore,
  I18nEngine,
  GetEnginesFn,
  UiDom
} from './types';

export interface SetupStoreSubscribersParams {
  widget: AiAvatarWidget;
  rootStore: AvatarBotStore;
  i18nEngine: I18nEngine;
  getUiDom: () => UiDom | null;
  getEngines: GetEnginesFn;
  updateModelDropListeners?: (enabled: boolean) => void;
  voiceBeforeModeOverride?: string | null;
}

/**
 * Subscribes to central rootStore state changes and synchronizes updates to sub-engines and UI components.
 */
export function setupStoreSubscribers({
  widget,
  rootStore,
  i18nEngine,
  getUiDom,
  getEngines,
  updateModelDropListeners,
  voiceBeforeModeOverride: initialVoiceOverride
}: SetupStoreSubscribersParams): void {
  let voiceBeforeModeOverride: string | null =
    typeof initialVoiceOverride === 'string' && initialVoiceOverride !== ''
      ? initialVoiceOverride
      : null;

  rootStore.subscribe('avatarMode', (newAvatarMode) => {
    const { brainEngine, speechEngine } = getEngines();
    const uiDom = getUiDom();

    if (
      typeof brainEngine === 'object' &&
      brainEngine !== null &&
      typeof newAvatarMode === 'string'
    ) {
      assignPropertySafely(
        brainEngine,
        'avatarMode',
        newAvatarMode,
        'brainEngine'
      );
    }

    // 1. 模式專屬語音角色 (voice) 連動切換與切回還原（優先讀 brainEngine.modes，並退回 rootStore.modes 兼容自訂精簡大腦）
    if (typeof newAvatarMode === 'string' && newAvatarMode !== '') {
      const brainModes =
        typeof brainEngine?.modes === 'object' && brainEngine.modes !== null
          ? brainEngine.modes
          : null;
      const stateModes = rootStore.getState().modes;
      const modeConfig =
        brainModes?.[newAvatarMode] ??
        (typeof stateModes === 'object' && stateModes !== null
          ? stateModes[newAvatarMode]
          : undefined);
      const modeVoice =
        typeof modeConfig === 'object' &&
        modeConfig !== null &&
        typeof modeConfig.voice === 'string'
          ? modeConfig.voice.trim()
          : '';

      if (typeof speechEngine === 'object' && speechEngine !== null) {
        if (modeVoice !== '') {
          if (
            voiceBeforeModeOverride === null &&
            typeof speechEngine.neuralVoice === 'string'
          ) {
            voiceBeforeModeOverride = speechEngine.neuralVoice;
          }
          assignPropertySafely(
            speechEngine,
            'neuralVoice',
            modeVoice,
            'speechEngine'
          );
        } else if (voiceBeforeModeOverride !== null) {
          assignPropertySafely(
            speechEngine,
            'neuralVoice',
            voiceBeforeModeOverride,
            'speechEngine'
          );
          voiceBeforeModeOverride = null;
        }
      }
    }

    if (uiDom?.suggestionsEl instanceof HTMLElement) {
      renderSuggestions(widget);
    }

    // 2. 歷史紀錄面板即時刷新
    if (uiDom?.historyPanelEl?.getAttribute('css-is-open') === 'true') {
      renderHistory(widget);
    }

    if (typeof uiDom?.updateMicState === 'function') {
      uiDom.updateMicState({
        isListening: speechEngine?.isListening ?? false,
        isContinuousSession: speechEngine?.isContinuousSession ?? false,
        avatarMode: newAvatarMode,
        i18nEngine
      });
    }
  });

  rootStore.subscribe('enableMemory', (newEnableMemory) => {
    const { brainEngine } = getEngines();
    if (
      typeof brainEngine?.memory === 'object' &&
      brainEngine?.memory !== null &&
      typeof newEnableMemory === 'boolean' &&
      brainEngine.memory.enabled !== newEnableMemory
    ) {
      assignPropertySafely(
        brainEngine.memory,
        'enabled',
        newEnableMemory,
        'brainEngine.memory'
      );
    }
  });

  rootStore.subscribe('isolateModeHistory', (newIsolateModeHistory) => {
    const { brainEngine } = getEngines();
    if (
      typeof brainEngine === 'object' &&
      brainEngine !== null &&
      typeof newIsolateModeHistory === 'boolean' &&
      brainEngine.isolateModeHistory !== newIsolateModeHistory
    ) {
      assignPropertySafely(
        brainEngine,
        'isolateModeHistory',
        newIsolateModeHistory,
        'brainEngine'
      );
    }
  });

  rootStore.subscribe('enableAiProvider', (newEnableAiProvider) => {
    const { brainEngine } = getEngines();
    if (
      typeof brainEngine === 'object' &&
      brainEngine !== null &&
      typeof newEnableAiProvider === 'boolean' &&
      brainEngine.enableAiProvider !== newEnableAiProvider
    ) {
      assignPropertySafely(
        brainEngine,
        'enableAiProvider',
        newEnableAiProvider,
        'brainEngine'
      );
    }
  });

  rootStore.subscribe('preloadWebLLM', (newPreloadWebLLM) => {
    const { brainEngine } = getEngines();
    if (
      typeof brainEngine === 'object' &&
      brainEngine !== null &&
      typeof newPreloadWebLLM === 'boolean' &&
      brainEngine.preloadWebLLM !== newPreloadWebLLM
    ) {
      assignPropertySafely(
        brainEngine,
        'preloadWebLLM',
        newPreloadWebLLM,
        'brainEngine'
      );
    }
  });

  rootStore.subscribe('autoFallbackWebLLM', (newAutoFallbackWebLLM) => {
    const { brainEngine } = getEngines();
    if (
      typeof brainEngine === 'object' &&
      brainEngine !== null &&
      typeof newAutoFallbackWebLLM === 'boolean' &&
      brainEngine.autoFallbackWebLLM !== newAutoFallbackWebLLM
    ) {
      assignPropertySafely(
        brainEngine,
        'autoFallbackWebLLM',
        newAutoFallbackWebLLM,
        'brainEngine'
      );
    }
  });

  rootStore.subscribe('enableAutoContinue', (newEnableAutoContinue) => {
    const { brainEngine } = getEngines();
    if (
      typeof brainEngine === 'object' &&
      brainEngine !== null &&
      typeof newEnableAutoContinue === 'boolean' &&
      brainEngine.enableAutoContinue !== newEnableAutoContinue
    ) {
      assignPropertySafely(
        brainEngine,
        'enableAutoContinue',
        newEnableAutoContinue,
        'brainEngine'
      );
    }
  });

  rootStore.subscribe('maxAutoContinuations', (newMaxAutoContinuations) => {
    const { brainEngine } = getEngines();
    if (
      typeof brainEngine === 'object' &&
      brainEngine !== null &&
      typeof newMaxAutoContinuations === 'number' &&
      brainEngine.maxAutoContinuations !== newMaxAutoContinuations
    ) {
      assignPropertySafely(
        brainEngine,
        'maxAutoContinuations',
        newMaxAutoContinuations,
        'brainEngine'
      );
    }
  });

  rootStore.subscribe('autoContinueMode', (newAutoContinueMode) => {
    const { brainEngine } = getEngines();
    if (
      typeof brainEngine === 'object' &&
      brainEngine !== null &&
      typeof newAutoContinueMode === 'string' &&
      brainEngine.autoContinueMode !== newAutoContinueMode
    ) {
      assignPropertySafely(
        brainEngine,
        'autoContinueMode',
        newAutoContinueMode,
        'brainEngine'
      );
    }
  });

  rootStore.subscribe('autoContinuePrompt', (newAutoContinuePrompt) => {
    const { brainEngine } = getEngines();
    if (
      typeof brainEngine === 'object' &&
      brainEngine !== null &&
      (newAutoContinuePrompt === null ||
        isValidAutoContinuePromptValue(newAutoContinuePrompt) === true) &&
      brainEngine.autoContinuePrompt !== newAutoContinuePrompt
    ) {
      assignPropertySafely(
        brainEngine,
        'autoContinuePrompt',
        newAutoContinuePrompt,
        'brainEngine'
      );
    }
  });

  rootStore.subscribe('reasoning', (newReasoning) => {
    const { brainEngine } = getEngines();
    if (
      typeof brainEngine === 'object' &&
      brainEngine !== null &&
      typeof newReasoning === 'object' &&
      newReasoning !== null &&
      brainEngine.reasoning !== newReasoning
    ) {
      assignPropertySafely(
        brainEngine,
        'reasoning',
        newReasoning,
        'brainEngine'
      );
    }
  });

  rootStore.subscribe('gender', (newGender) => {
    if (typeof newGender !== 'string') {
      return;
    }
    const { brainEngine, speechEngine, skinEngine } = getEngines();
    const state = rootStore.getState();
    if (
      state.brainGender === null &&
      typeof brainEngine?.setGender === 'function'
    ) {
      brainEngine.setGender(newGender);
    }
    if (
      state.speechGender === null &&
      typeof speechEngine?.setGender === 'function'
    ) {
      voiceBeforeModeOverride = null;
      speechEngine.setGender(newGender);
    }
    if (
      state.skinGender === null &&
      typeof skinEngine?.setGender === 'function'
    ) {
      skinEngine.setGender(newGender);
    }
  });

  rootStore.subscribe('brainGender', (newBrainGender) => {
    const { brainEngine } = getEngines();
    const state = rootStore.getState();
    const resolvedGender =
      typeof newBrainGender === 'string' && newBrainGender !== ''
        ? newBrainGender
        : typeof state.gender === 'string'
          ? state.gender
          : '';
    if (typeof brainEngine?.setGender === 'function') {
      brainEngine.setGender(resolvedGender);
    }
  });

  rootStore.subscribe('speechGender', (newSpeechGender) => {
    const { speechEngine } = getEngines();
    const state = rootStore.getState();
    const resolvedGender =
      typeof newSpeechGender === 'string' && newSpeechGender !== ''
        ? newSpeechGender
        : typeof state.gender === 'string'
          ? state.gender
          : '';
    if (typeof speechEngine?.setGender === 'function') {
      voiceBeforeModeOverride = null;
      speechEngine.setGender(resolvedGender);
    }
  });

  rootStore.subscribe('skinGender', (newSkinGender) => {
    const { skinEngine } = getEngines();
    const state = rootStore.getState();
    const resolvedGender =
      typeof newSkinGender === 'string' && newSkinGender !== ''
        ? newSkinGender
        : typeof state.gender === 'string'
          ? state.gender
          : '';
    if (typeof skinEngine?.setGender === 'function') {
      skinEngine.setGender(resolvedGender);
    }
  });

  rootStore.subscribe('locale', (newLocale) => {
    if (typeof newLocale !== 'string') {
      return;
    }
    const { brainEngine, speechEngine } = getEngines();
    if (typeof brainEngine?.setLocale === 'function') {
      brainEngine.setLocale(newLocale);
    }
    if (typeof speechEngine?.setLocale === 'function') {
      voiceBeforeModeOverride = null;
      speechEngine.setLocale(newLocale);
    }
  });

  rootStore.subscribe('enableModelDrop', (newEnableModelDrop) => {
    if (
      typeof newEnableModelDrop === 'boolean' &&
      typeof updateModelDropListeners === 'function'
    ) {
      updateModelDropListeners(newEnableModelDrop);
    }
  });

  rootStore.subscribe('enableSkinModeToggle', (newEnableSkinModeToggle) => {
    if (typeof newEnableSkinModeToggle !== 'boolean') {
      return;
    }
    const uiDom = getUiDom();
    if (uiDom?.skinModeButtonEl instanceof HTMLElement) {
      const { skinEngine } = getEngines();
      initSkinModeChangeButton(widget, {
        has2D: skinEngine?.has2D === true,
        has3D: skinEngine?.has3D === true,
        enableSkinModeToggle: newEnableSkinModeToggle
      });
    }
  });

  rootStore.subscribe('isMinimal', (newIsMinimal) => {
    if (typeof newIsMinimal !== 'boolean') {
      return;
    }
    const uiDom = getUiDom();
    if (
      typeof uiDom === 'object' &&
      uiDom !== null &&
      uiDom.isMinimal !== newIsMinimal
    ) {
      assignPropertySafely(uiDom, 'isMinimal', newIsMinimal, 'uiDom');
    }
    if (newIsMinimal === true) {
      widget.showMinimalEl();
    } else {
      widget.hideMinimalEl();
    }
    if (typeof widget.onMinimalTrigger === 'function') {
      widget.onMinimalTrigger(newIsMinimal, widget);
    }
  });

  const currentUiDom = getUiDom();
  if (typeof currentUiDom?.subscribe === 'function') {
    currentUiDom.subscribe('isMinimal', (newIsMinimal: boolean) => {
      if (
        typeof newIsMinimal === 'boolean' &&
        rootStore.getState().isMinimal !== newIsMinimal
      ) {
        rootStore.setState({ isMinimal: newIsMinimal });
      }
    });
  }

  const suggestionStateKeys = [
    'suggestedQuestions',
    'companionSuggestedQuestions',
    'assistantSuggestedQuestions',
    'suggestedTitle',
    'companionSuggestedTitle',
    'assistantSuggestedTitle'
  ];
  suggestionStateKeys.forEach((key) => {
    rootStore.subscribe(key, () => {
      if (getUiDom()?.suggestionsEl instanceof HTMLElement) {
        renderSuggestions(widget);
      }
    });
  });
}

export interface SetupI18nSubscribersParams {
  widget: AiAvatarWidget;
  options: AvatarBotOptions;
  rootStore: AvatarBotStore;
  i18nEngine: I18nEngine;
  container: HTMLElement;
  getUiDom: () => UiDom | null;
  getEngines: GetEnginesFn;
}

/**
 * Sets up subscribers to internationalization changes.
 */
export function setupI18nSubscribers({
  widget,
  options,
  rootStore,
  i18nEngine,
  container,
  getUiDom,
  getEngines
}: SetupI18nSubscribersParams): void {
  if (
    typeof i18nEngine === 'object' &&
    i18nEngine !== null &&
    typeof i18nEngine.subscribe === 'function'
  ) {
    i18nEngine.subscribe('messages', () => {
      updateUIStrings(container, i18nEngine);
      if (getUiDom()?.suggestionsEl instanceof HTMLElement) {
        renderSuggestions(widget);
      }
    });

    i18nEngine.subscribe('locale', (newLocale: string) => {
      const { brainEngine, speechEngine } = getEngines();
      const uiDom = getUiDom();

      rootStore.setState({ locale: newLocale });
      if (typeof brainEngine?.setLocale === 'function') {
        brainEngine.setLocale(newLocale);
      }
      if (typeof speechEngine?.setLocale === 'function') {
        speechEngine.setLocale(newLocale);
      }
      updateUIStrings(container, i18nEngine);
      if (typeof uiDom?.updateMicState === 'function') {
        uiDom.updateMicState({
          isListening: speechEngine?.isListening ?? false,
          isContinuousSession: speechEngine?.isContinuousSession ?? false,
          avatarMode: rootStore.getState().avatarMode,
          i18nEngine
        });
      }
      if (typeof uiDom?.updateVoiceStatus === 'function') {
        uiDom.updateVoiceStatus({
          isContinuousSession: speechEngine?.isContinuousSession ?? false,
          i18nEngine
        });
      }
      if (uiDom?.suggestionsEl instanceof HTMLElement) {
        renderSuggestions(widget);
      }

      const rawLabels = i18nEngine.labels as unknown;
      const labelsObj =
        typeof rawLabels === 'object' && rawLabels !== null
          ? (rawLabels as { label?: unknown; shortLabel?: unknown })
          : null;
      const label = typeof labelsObj?.label === 'string' ? labelsObj.label : '';
      const shortLabel =
        typeof labelsObj?.shortLabel === 'string' ? labelsObj.shortLabel : '';

      if (uiDom?.langButtonEl instanceof HTMLButtonElement) {
        uiDom.langButtonEl.textContent =
          shortLabel !== '' ? shortLabel : label !== '' ? label : newLocale;
      }
      callOptionEvent(
        options,
        widget,
        'onLocaleChange',
        newLocale,
        label,
        shortLabel
      );
    });
  }
}
