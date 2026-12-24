import {
  renderSuggestions,
  bindTyping,
  bindUiEvent,
  initSkinModeChangeButton,
  updateUIStrings
} from '@/core/ui';
import { assignPropertySafely } from '@/core/utils';
import { normalizeOptions } from './options';
import { createAvatarWidget } from './widget';
import { setupStoreSubscribers, setupI18nSubscribers } from './subscribers';
import { createUserPipeline } from './pipeline-user';
import { createStreamPipeline } from './pipeline-stream';
import { createTapAvatarHandler, createModelDropHandler } from './interaction';
import {
  setupI18nEngine,
  setupUiEngine,
  setupBrainEngine,
  setupSpeechEngine,
  setupToolsEngine,
  setupSkinEngine
} from './engine-factory';
import type { SpeechEngine } from '@/core/speech';
import type { ToolsEngine } from '@/core/tools';
import type { AiAvatarWidget, AvatarBotOptions, UiDom } from './types';
import type { BrainEngine } from '@/core/brain';
import type { SkinEngine } from '@/core/skin';

export * from './types';
export * from './options';
export * from './widget';
export * from './subscribers';
export * from './pipeline-user';
export * from './pipeline-stream';
export * from './interaction';
export * from './engine-factory';

const prebuiltSkinTapHandlers = new WeakMap<HTMLElement, () => void>();

/**
 * Initializes, mounts, and wires together all subsystems of the AI Avatar Bot.
 */
export async function initAvatarBot(
  rawOptions: AvatarBotOptions = {}
): Promise<AiAvatarWidget | void> {
  if (typeof window !== 'object') {
    return;
  }

  if (rawOptions.container instanceof HTMLElement === false) {
    throw new Error('container must be an HTMLElement');
  }

  let aiAvatarWidget: AiAvatarWidget | null = null;
  const getWidget = (): AiAvatarWidget => aiAvatarWidget as AiAvatarWidget;
  const getWidgetOrNull = (): AiAvatarWidget | null => aiAvatarWidget;

  const prebuiltI18nEngine = await setupI18nEngine({
    options: rawOptions,
    getWidget: getWidgetOrNull
  });

  const {
    options,
    container,
    rootStore,
    i18nEngine,
    isMinimal,
    enableModelDrop,
    enableSkinModeToggle,
    neuralVoice,
    baseNeuralVoice
  } = normalizeOptions(rawOptions, prebuiltI18nEngine);

  const stageEl = document.createElement('div');
  stageEl.setAttribute('id', 'stage');
  let uiDom: UiDom | null = null;

  let brainEngine: BrainEngine | null = null;
  let speechEngine: SpeechEngine | null = null;
  let skinEngine: SkinEngine | null = null;
  let toolsEngine: ToolsEngine | null = null;

  const getEngines = () => ({
    brainEngine,
    speechEngine,
    skinEngine,
    toolsEngine
  });
  const getUiDom = (): UiDom => uiDom as UiDom;

  const streamSpeechState = { sentenceBuffer: '' };
  const autoContinueState = {
    isActive: false,
    continuationIndex: 0,
    maxContinuations: 0,
    accumulatedText: ''
  };

  const streamPipeline = createStreamPipeline({
    getWidget,
    options,
    getEngines,
    autoContinueState,
    streamSpeechState
  });

  const handleUser = createUserPipeline({
    getWidget,
    rootStore,
    i18nEngine,
    getEngines,
    autoContinueState
  });

  const onTapAvatar = createTapAvatarHandler({
    getWidget,
    options,
    rootStore,
    i18nEngine,
    getEngines
  });

  const updateModelDropListeners = createModelDropHandler({
    container,
    getSkinEngine: () => skinEngine
  });

  aiAvatarWidget = createAvatarWidget({
    options,
    container,
    rootStore,
    i18nEngine,
    getUiDom,
    getEngines,
    handleUser
  });

  uiDom = await setupUiEngine({
    options,
    container,
    stageEl,
    i18nEngine,
    widget: aiAvatarWidget
  });

  setupStoreSubscribers({
    widget: aiAvatarWidget,
    rootStore,
    i18nEngine,
    getUiDom,
    getEngines,
    updateModelDropListeners,
    voiceBeforeModeOverride:
      neuralVoice !== baseNeuralVoice ? baseNeuralVoice : null
  });

  setupI18nSubscribers({
    widget: aiAvatarWidget,
    options,
    rootStore,
    i18nEngine,
    container,
    getUiDom,
    getEngines
  });

  brainEngine = await setupBrainEngine({
    options,
    widget: aiAvatarWidget,
    rootStore,
    i18nEngine,
    getEngines,
    getUiDom,
    streamPipeline
  });

  speechEngine = await setupSpeechEngine({
    options,
    widget: aiAvatarWidget,
    rootStore,
    i18nEngine,
    getEngines,
    getUiDom,
    handleUser,
    onTapAvatar,
    streamPipeline,
    neuralVoice,
    baseNeuralVoice
  });

  toolsEngine = await setupToolsEngine({
    options,
    widget: aiAvatarWidget,
    rootStore,
    i18nEngine,
    getEngines,
    getUiDom
  });

  skinEngine = await setupSkinEngine({
    options,
    widget: aiAvatarWidget,
    rootStore,
    getEngines,
    getUiDom,
    stageEl
  });

  if (
    typeof speechEngine === 'object' &&
    speechEngine !== null &&
    typeof speechEngine.subscribe === 'function'
  ) {
    speechEngine.subscribe('isSpeaking', (isSpeaking: boolean) => {
      if (
        typeof skinEngine === 'object' &&
        skinEngine !== null &&
        typeof skinEngine.setIsSpeaking === 'function'
      ) {
        skinEngine.setIsSpeaking(isSpeaking);
      }
    });
  }

  // Initialize UI voice status (guarded for Headless / partial customEngines.ui)
  if (typeof uiDom?.updateVoiceStatus === 'function') {
    uiDom.updateVoiceStatus({
      isContinuousSession:
        aiAvatarWidget.speechEngine?.isContinuousSession ?? false,
      text:
        typeof i18nEngine?.t === 'function'
          ? i18nEngine.t('ui.voice.standby')
          : '即時語音待命',
      level: 0,
      i18nEngine
    });
  }

  if (uiDom?.skinModeButtonEl instanceof HTMLElement) {
    initSkinModeChangeButton(aiAvatarWidget, {
      has2D: skinEngine?.has2D === true,
      has3D: skinEngine?.has3D === true,
      enableSkinModeToggle
    });
  }
  if (uiDom?.suggestionsEl instanceof HTMLElement) {
    renderSuggestions(aiAvatarWidget);
  }
  if (uiDom?.questionInputEl instanceof HTMLInputElement) {
    bindTyping(aiAvatarWidget);
  }
  bindUiEvent(aiAvatarWidget);
  updateUIStrings(container, i18nEngine);

  if (
    uiDom?.langButtonEl instanceof HTMLButtonElement &&
    typeof i18nEngine === 'object' &&
    i18nEngine !== null
  ) {
    uiDom.langButtonEl.textContent =
      typeof i18nEngine.labels?.shortLabel === 'string' &&
      i18nEngine.labels.shortLabel !== ''
        ? i18nEngine.labels.shortLabel
        : typeof i18nEngine.labels?.label === 'string' &&
            i18nEngine.labels.label !== ''
          ? i18nEngine.labels.label
          : typeof i18nEngine.locale === 'string' && i18nEngine.locale !== ''
            ? i18nEngine.locale
            : '繁中';
  }

  if (
    uiDom?.muteButtonEl instanceof HTMLElement &&
    typeof speechEngine === 'object' &&
    speechEngine !== null
  ) {
    const isMutedState = speechEngine.isMuted === true;
    uiDom.muteButtonEl.textContent = isMutedState === true ? '🔇' : '🔊';
    uiDom.muteButtonEl.setAttribute('aria-pressed', String(isMutedState));
  }

  if (
    uiDom?.speedButtonEl instanceof HTMLElement &&
    typeof speechEngine === 'object' &&
    speechEngine !== null &&
    typeof speechEngine.playbackRate === 'number' &&
    Number.isFinite(speechEngine.playbackRate) === true &&
    speechEngine.playbackRate > 0
  ) {
    uiDom.speedButtonEl.textContent = `${speechEngine.playbackRate.toFixed(1)}×`;
  }

  aiAvatarWidget.speechEngine?.setMic?.(false);

  if (enableModelDrop === true) {
    updateModelDropListeners(true);
  }

  if (aiAvatarWidget.isIframe === true) {
    if (uiDom.isMinimal !== false) {
      assignPropertySafely(uiDom, 'isMinimal', false, 'uiDom');
    }
    if (typeof aiAvatarWidget.onMinimalTrigger === 'function') {
      aiAvatarWidget.onMinimalTrigger(
        options.isMinimal === true,
        aiAvatarWidget
      );
    }
    aiAvatarWidget.hideMinimalEl();
  } else {
    if (uiDom.isMinimal !== isMinimal) {
      assignPropertySafely(uiDom, 'isMinimal', isMinimal, 'uiDom');
    }
    if (isMinimal === true) {
      aiAvatarWidget.showMinimalEl();
    } else {
      aiAvatarWidget.hideMinimalEl();
    }
    if (typeof aiAvatarWidget.onMinimalTrigger === 'function') {
      aiAvatarWidget.onMinimalTrigger(isMinimal, aiAvatarWidget);
    }
  }

  const isPrebuiltCustomSkin =
    typeof options.customEngines?.skin === 'object' &&
    options.customEngines.skin !== null &&
    skinEngine === options.customEngines.skin;

  if (isPrebuiltCustomSkin === true && skinEngine !== null) {
    if (skinEngine.stageEl instanceof HTMLElement) {
      const stageTarget = skinEngine.stageEl;
      const alreadyBound = prebuiltSkinTapHandlers.has(stageTarget);
      prebuiltSkinTapHandlers.set(stageTarget, () => {
        getWidget().tap();
      });
      if (alreadyBound === false) {
        stageTarget.addEventListener('pointerdown', (event: Event) => {
          if (event.target instanceof HTMLCanvasElement) {
            prebuiltSkinTapHandlers.get(stageTarget)?.();
          }
        });
      }
    }

    if (typeof skinEngine.computeMouth !== 'function') {
      assignPropertySafely(
        skinEngine,
        'computeMouth',
        () => getEngines().speechEngine?.computeMouth?.(),
        'skinEngine'
      );
    }

    if (
      typeof speechEngine === 'object' &&
      speechEngine !== null &&
      typeof brainEngine?.getWelcomeText === 'function'
    ) {
      const welcomeMsg = await brainEngine.getWelcomeText();
      assignPropertySafely(
        speechEngine,
        'spokenDisplayText',
        typeof welcomeMsg === 'string' ? welcomeMsg : '',
        'speechEngine'
      );
    }
    if (typeof aiAvatarWidget.onReady === 'function') {
      aiAvatarWidget.onReady(aiAvatarWidget);
    }
  }

  return aiAvatarWidget;
}

export const createAvatarBot = initAvatarBot;
export default initAvatarBot;
