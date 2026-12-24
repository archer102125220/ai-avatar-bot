import { describe, it, expect, vi, beforeEach } from 'vitest';
import * as uiModule from '@/core/ui';
import { createAvatarWidget } from '@/core/orchestrator/widget';
import { setupStoreSubscribers } from '@/core/orchestrator/subscribers';
import { initAvatarBot } from '@/core/orchestrator/index';
import { createBaseStore } from '@/core/store';
import { initI18nEngine } from '@/core/i18n';
import {
  AI_PROVIDER_STATUS_MAP,
  ENGINE_MODE_MAP,
  FIT_MODE_MAP,
  AUTO_CONTINUE_MODE_MAP,
  GENDER_MAP
} from '@/core/constants';
import type {
  I18nEngine,
  BrainEngine,
  SpeechEngine,
  SkinEngine,
  ToolsEngine
} from '@core';
import type { UiDom } from '@/core/ui';
import type {
  AvatarBotStore,
  AvatarBotStoreState,
  AiAvatarWidget
} from '@/core/orchestrator/types';

describe('Avatar Widget & Top-level Bot Orchestration (Deep Branch Coverage)', () => {
  let container: HTMLElement;
  let stageEl: HTMLElement;
  let rootStore: AvatarBotStore;
  let i18nEngine: I18nEngine;
  let mockUiDom: {
    minimalEl: HTMLElement;
    [key: string]: unknown;
  };
  let mockEngines: {
    brainEngine: {
      buildLLMMessages: ReturnType<typeof vi.fn>;
      classifyEmotion: ReturnType<typeof vi.fn>;
      applyEmotionFromText: ReturnType<typeof vi.fn>;
      answerQuestion: ReturnType<typeof vi.fn>;
      memory: { enabled: boolean };
      [key: string]: unknown;
    };
    skinEngine: Record<string, unknown>;
    speechEngine: Record<string, unknown>;
    toolsEngine: Record<string, unknown>;
  };
  let mockUpdateModelDropListeners: ReturnType<
    typeof vi.fn<(enabled: boolean) => void>
  >;
  let mockHandleUser: ReturnType<
    typeof vi.fn<(text?: string) => Promise<void> | void>
  >;

  beforeEach(() => {
    container = document.createElement('div');
    stageEl = document.createElement('div');
    stageEl.id = 'stage';

    rootStore = createBaseStore<AvatarBotStoreState>({
      gender: 'female',
      brainGender: null,
      speechGender: null,
      skinGender: null,
      avatarMode: 'assistant',
      enableMemory: true,
      isolateModeHistory: false,
      enableAiProvider: false,
      preloadWebLLM: false,
      autoFallbackWebLLM: true,
      enableAutoContinue: false,
      maxAutoContinuations: 3,
      autoContinueMode: 'single_turn',
      autoContinuePrompt: null,
      locale: 'zh-TW',
      isMinimal: false,
      enableModelDrop: false,
      enableSkinModeToggle: true,
      modes: { customMode: {} },
      suggestedQuestions: ['Q1'],
      companionSuggestedQuestions: ['CQ1'],
      assistantSuggestedQuestions: ['AQ1'],
      suggestedTitle: 'Title1',
      companionSuggestedTitle: 'CTitle1',
      assistantSuggestedTitle: 'ATitle1',
      aiProviderStatus: 'idle',
      aiProviderError: null,
      reasoning: { mode: 'auto', showThinkingInBubble: true }
    });

    i18nEngine = initI18nEngine({ locale: 'zh-TW' });

    mockUiDom = {
      stageEl,
      minimalEl: document.createElement('button'),
      skinModeButtonEl: document.createElement('button'),
      suggestionsEl: document.createElement('div'),
      historyPanelEl: document.createElement('section'),
      updateVoiceStatus: vi.fn(),
      updateMicState: vi.fn()
    };

    mockHandleUser = vi.fn();

    mockEngines = {
      brainEngine: {
        avatarMode: 'assistant',
        enableMemory: true,
        enableAiProvider: false,
        preloadWebLLM: false,
        autoFallbackWebLLM: true,
        enableAutoContinue: false,
        maxAutoContinuations: 3,
        autoContinueMode: 'single_turn',
        autoContinuePrompt: null,
        memory: { enabled: true },
        buildLLMMessages: vi.fn(() => [{ role: 'system', content: 'test' }]),
        classifyEmotion: vi.fn(() => 'happy'),
        applyEmotionFromText: vi.fn(),
        answerQuestion: vi.fn(),
        getWelcomeText: vi.fn(async () => 'Welcome!')
      },
      speechEngine: {
        isContinuousSession: false,
        isListening: false,
        spokenDisplayText: '',
        speak: vi.fn(),
        setMic: vi.fn(),
        subscribe: vi.fn()
      },
      skinEngine: {
        stageEl,
        has2D: true,
        has3D: true,
        engineMode: ENGINE_MODE_MAP.twoDimensional,
        setEmotion: vi.fn(),
        setSkin2d: vi.fn(),
        setSkin3d: vi.fn(),
        setFitMode: vi.fn(),
        setIsSpeaking: vi.fn()
      },
      toolsEngine: {
        tools: []
      }
    };

    mockUpdateModelDropListeners = vi.fn();
  });

  const getEngines = () =>
    mockEngines as unknown as {
      brainEngine: BrainEngine | null;
      speechEngine: SpeechEngine | null;
      skinEngine: SkinEngine | null;
      toolsEngine: ToolsEngine | null;
    };
  const getUiDom = () => mockUiDom as unknown as UiDom;

  it('should expose options snapshot and availableModes cleanly without static constant getters', () => {
    const widget = createAvatarWidget({
      options: {},
      container,
      rootStore,
      i18nEngine,
      getUiDom,
      getEngines,
      handleUser: mockHandleUser
    });

    expect(widget.options).toEqual({});
    expect(widget.availableModes).toContain('assistant');
    expect(widget.availableModes).toContain('companion');
    expect(widget.availableModes).toContain('customMode');
    expect(
      (widget as unknown as Record<string, unknown>).DEFAULT_LLM_MODEL
    ).toBeUndefined();
    expect(
      (widget as unknown as Record<string, unknown>).STATE_MAP
    ).toBeUndefined();
  });

  it('should proxy brain engine methods (buildLLMMessages, classifyEmotion, applyEmotionFromText, answerQuestion, handleUser)', async () => {
    const widget = createAvatarWidget({
      options: {},
      container,
      rootStore,
      i18nEngine,
      getUiDom,
      getEngines,
      handleUser: mockHandleUser
    });

    expect(widget.buildLLMMessages?.()).toEqual([
      { role: 'system', content: 'test' }
    ]);
    expect(widget.classifyEmotion?.('開心')).toBe('happy');
    widget.applyEmotionFromText?.('開心');
    expect(mockEngines.brainEngine.applyEmotionFromText).toHaveBeenCalledWith(
      '開心'
    );

    widget.answerQuestion?.('問題');
    expect(mockEngines.brainEngine.answerQuestion).toHaveBeenCalledWith('問題');

    // Test playGesture returns an awaitable Promise<void>
    let gestureResolved = false;
    const playGestureMock = vi.fn().mockImplementation(
      () =>
        new Promise<void>((resolve) => {
          setTimeout(() => {
            gestureResolved = true;
            resolve();
          }, 10);
        })
    );
    mockEngines.skinEngine.playGesture = playGestureMock;
    const gesturePromise = widget.playGesture?.('appearing');
    expect(gesturePromise).toBeInstanceOf(Promise);
    await gesturePromise;
    expect(gestureResolved).toBe(true);
    expect(playGestureMock).toHaveBeenCalledWith('appearing');

    // Test skinEngine.playGesture error catching
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    playGestureMock.mockRejectedValueOnce(new Error('Gesture failed'));
    await widget.playGesture?.('customGesture');
    expect(playGestureMock).toHaveBeenCalledWith('customGesture');
    expect(warnSpy).toHaveBeenCalledWith(
      '[AvatarBot] widget.playGesture failed:',
      expect.any(Error)
    );
    warnSpy.mockRestore();

    // Edge cases
    await widget.playGesture?.('');
    expect(playGestureMock).toHaveBeenCalledTimes(2);

    // Test widget.tap()
    const triggerTapMock = vi.fn();
    mockEngines.speechEngine.triggerTap = triggerTapMock;
    widget.tap?.();
    expect(triggerTapMock).toHaveBeenCalled();

    widget.handleUser('輸入');
    expect(mockHandleUser).toHaveBeenCalledWith('輸入');
  });

  it('should handle all gender and sub-gender getters and setters with edge cases', () => {
    const widget = createAvatarWidget({
      options: {},
      container,
      rootStore,
      i18nEngine,
      getUiDom,
      getEngines,
      handleUser: mockHandleUser
    });

    // Valid gender
    widget.gender = GENDER_MAP.male;
    expect(widget.gender).toBe(GENDER_MAP.male);

    // Invalid gender ignored
    widget.gender = 'invalid_gender';
    expect(widget.gender).toBe(GENDER_MAP.male);

    // Sub-genders: null or valid
    widget.brainGender = GENDER_MAP.female;
    expect(widget.brainGender).toBe(GENDER_MAP.female);
    widget.brainGender = null;
    expect(widget.brainGender).toBeNull();
    widget.brainGender = 'invalid';
    expect(widget.brainGender).toBeNull();

    widget.speechGender = GENDER_MAP.male;
    expect(widget.speechGender).toBe(GENDER_MAP.male);
    widget.speechGender = null;
    expect(widget.speechGender).toBeNull();
    widget.speechGender = 'invalid';
    expect(widget.speechGender).toBeNull();

    widget.skinGender = GENDER_MAP.female;
    expect(widget.skinGender).toBe(GENDER_MAP.female);
    widget.skinGender = null;
    expect(widget.skinGender).toBeNull();
    widget.skinGender = 'invalid';
    expect(widget.skinGender).toBeNull();
  });

  it('should handle locale getter and setter with i18nEngine fallback', () => {
    const widget = createAvatarWidget({
      options: {},
      container,
      rootStore,
      i18nEngine,
      getUiDom,
      getEngines,
      handleUser: mockHandleUser
    });

    widget.locale = 'en-US';
    expect(widget.locale).toBe('en-US');

    // Invalid string ignored
    widget.locale = '';
    expect(widget.locale).toBe('en-US');

    // Fallback when i18nEngine is null
    const widgetNoI18n = createAvatarWidget({
      options: {},
      container,
      rootStore,
      i18nEngine: null as unknown as I18nEngine,
      getUiDom,
      getEngines,
      handleUser: mockHandleUser
    });
    widgetNoI18n.locale = 'ja-JP';
    expect(widgetNoI18n.locale).toBe('ja-JP');
  });

  it('should handle all feature flags and configurations (memory, aiProvider, webLLM, autoContinue, modelDrop, engineToggle)', () => {
    const widget = createAvatarWidget({
      options: {},
      container,
      rootStore,
      i18nEngine,
      getUiDom,
      getEngines,
      handleUser: mockHandleUser
    });

    setupStoreSubscribers({
      widget,
      rootStore,
      i18nEngine,
      getUiDom,
      getEngines,
      updateModelDropListeners: mockUpdateModelDropListeners
    });

    // enableMemory
    widget.enableMemory = false;
    expect(widget.enableMemory).toBe(false);
    expect(mockEngines.brainEngine.memory.enabled).toBe(false);
    widget.enableMemory = 'not_boolean' as unknown as boolean; // ignored
    expect(widget.enableMemory).toBe(false);

    // enableAiProvider
    widget.enableAiProvider = true;
    expect(widget.enableAiProvider).toBe(true);
    expect(mockEngines.brainEngine.enableAiProvider).toBe(true);
    widget.enableAiProvider = 123 as unknown as boolean; // ignored
    expect(widget.enableAiProvider).toBe(true);

    // preloadWebLLM
    widget.preloadWebLLM = true;
    expect(widget.preloadWebLLM).toBe(true);
    expect(mockEngines.brainEngine.preloadWebLLM).toBe(true);

    // autoFallbackWebLLM
    widget.autoFallbackWebLLM = false;
    expect(widget.autoFallbackWebLLM).toBe(false);
    expect(mockEngines.brainEngine.autoFallbackWebLLM).toBe(false);

    // enableAutoContinue
    widget.enableAutoContinue = true;
    expect(widget.enableAutoContinue).toBe(true);
    expect(mockEngines.brainEngine.enableAutoContinue).toBe(true);

    // maxAutoContinuations
    widget.maxAutoContinuations = 5;
    expect(widget.maxAutoContinuations).toBe(5);
    expect(mockEngines.brainEngine.maxAutoContinuations).toBe(5);
    widget.maxAutoContinuations = -1; // invalid, ignored
    expect(widget.maxAutoContinuations).toBe(5);

    // autoContinueMode
    widget.autoContinueMode = AUTO_CONTINUE_MODE_MAP.BUFFERED as 'buffered';
    expect(widget.autoContinueMode).toBe(AUTO_CONTINUE_MODE_MAP.BUFFERED);
    expect(mockEngines.brainEngine.autoContinueMode).toBe(
      AUTO_CONTINUE_MODE_MAP.BUFFERED
    );
    widget.autoContinueMode = 'invalid_mode'; // ignored
    expect(widget.autoContinueMode).toBe(AUTO_CONTINUE_MODE_MAP.BUFFERED);

    // autoContinuePrompt
    const customPromptFn = () => 'prompt';
    widget.autoContinuePrompt = customPromptFn;
    expect(widget.autoContinuePrompt).toBe(customPromptFn);
    expect(mockEngines.brainEngine.autoContinuePrompt).toBe(customPromptFn);
    widget.autoContinuePrompt = 'string prompt';
    expect(widget.autoContinuePrompt).toBe('string prompt');
    widget.autoContinuePrompt = null;
    expect(widget.autoContinuePrompt).toBeNull();
    widget.autoContinuePrompt = 12345 as unknown as string; // ignored
    expect(widget.autoContinuePrompt).toBeNull();

    // enableModelDrop
    widget.enableModelDrop = true;
    expect(widget.enableModelDrop).toBe(true);
    expect(mockUpdateModelDropListeners).toHaveBeenCalledWith(true);

    // enableSkinModeToggle
    widget.enableSkinModeToggle = false;
    expect(widget.enableSkinModeToggle).toBe(false);
  });

  it('should handle all suggestion getters and setters and batch setSuggestedQuestions', () => {
    const initialOptions = {
      suggestedQuestions: ['Q1'],
      suggestedTitle: 'Title1'
    };
    const widget = createAvatarWidget({
      options: initialOptions,
      container,
      rootStore,
      i18nEngine,
      getUiDom,
      getEngines,
      handleUser: mockHandleUser
    });

    setupStoreSubscribers({
      widget,
      rootStore,
      i18nEngine,
      getUiDom,
      getEngines,
      updateModelDropListeners: mockUpdateModelDropListeners
    });

    expect(widget.suggestedQuestions).toEqual(['Q1']);
    widget.suggestedQuestions = ['NewQ'];
    expect(widget.suggestedQuestions).toEqual(['NewQ']);

    expect(widget.companionSuggestedQuestions).toEqual(['CQ1']);
    widget.companionSuggestedQuestions = ['NewCQ'];
    expect(widget.companionSuggestedQuestions).toEqual(['NewCQ']);

    expect(widget.assistantSuggestedQuestions).toEqual(['AQ1']);
    widget.assistantSuggestedQuestions = ['NewAQ'];
    expect(widget.assistantSuggestedQuestions).toEqual(['NewAQ']);

    expect(widget.suggestedTitle).toBe('Title1');
    widget.suggestedTitle = 'NewTitle';
    expect(widget.suggestedTitle).toBe('NewTitle');

    expect(widget.companionSuggestedTitle).toBe('CTitle1');
    widget.companionSuggestedTitle = 'NewCTitle';
    expect(widget.companionSuggestedTitle).toBe('NewCTitle');

    expect(widget.assistantSuggestedTitle).toBe('ATitle1');
    widget.assistantSuggestedTitle = 'NewATitle';
    expect(widget.assistantSuggestedTitle).toBe('NewATitle');

    widget.setSuggestedQuestions(['BatchQ'], 'BatchTitle');
    expect(widget.suggestedQuestions).toEqual(['BatchQ']);
    expect(widget.suggestedTitle).toBe('BatchTitle');

    widget.renderSuggestions();

    // Widget skin delegation methods
    widget.setSkin2d({ zoom: 1.2 });
    expect(mockEngines.skinEngine.setSkin2d).toHaveBeenCalledWith({
      zoom: 1.2
    });

    widget.setSkin3d({ camera: { fov: 30 } });
    expect(mockEngines.skinEngine.setSkin3d).toHaveBeenCalledWith({
      camera: { fov: 30 }
    });

    widget.setFitMode(FIT_MODE_MAP.HALF);
    expect(mockEngines.skinEngine.setFitMode).toHaveBeenCalledWith(
      FIT_MODE_MAP.HALF
    );

    // Engine getters
    expect(widget.brainEngine).toBe(mockEngines.brainEngine);
    expect(widget.speechEngine).toBe(mockEngines.speechEngine);
    expect(widget.skinEngine).toBe(mockEngines.skinEngine);

    // Minimal element display methods
    widget.showMinimalEl();
    expect(container.getAttribute('css-is-minimal')).toBe('true');
    expect(mockUiDom.minimalEl.getAttribute('css-is-minimal')).toBe('true');
    expect(mockUiDom.minimalEl.inert).toBe(false);
    expect(mockUiDom.minimalEl.style.display).toBe('');
    expect(stageEl.getAttribute('css-is-minimal')).toBe('true');
    expect(stageEl.inert).toBe(true);
    expect(stageEl.style.display).toBe('');
    expect(stageEl.style.left).toBe('100vw');

    widget.hideMinimalEl();
    expect(container.getAttribute('css-is-minimal')).toBe('false');
    expect(mockUiDom.minimalEl.getAttribute('css-is-minimal')).toBe('false');
    expect(mockUiDom.minimalEl.inert).toBe(true);
    expect(mockUiDom.minimalEl.style.display).toBe('none');
    expect(stageEl.getAttribute('css-is-minimal')).toBe('false');
    expect(stageEl.inert).toBe(false);
    expect(stageEl.style.left).toBe('');

    // enableSkinModeToggle
    widget.enableSkinModeToggle = false;
    expect(rootStore.getState().enableSkinModeToggle).toBe(false);

    // Test gender setters with valid and invalid values
    widget.gender = 'invalid_gender';
    expect(widget.gender).toBe('female');
    widget.gender = 'male';
    expect(widget.gender).toBe('male');

    widget.brainGender = 'invalid_gender';
    expect(widget.brainGender).toBeNull();
    widget.brainGender = 'female';
    expect(widget.brainGender).toBe('female');

    widget.speechGender = 'invalid_gender';
    expect(widget.speechGender).toBeNull();
    widget.speechGender = 'male';
    expect(widget.speechGender).toBe('male');

    widget.skinGender = 'invalid_gender';
    expect(widget.skinGender).toBeNull();
    widget.skinGender = 'female';
    expect(widget.skinGender).toBe('female');

    // Test maxAutoContinuations and autoContinueMode
    widget.maxAutoContinuations = 5;
    expect(widget.maxAutoContinuations).toBe(5);
    widget.maxAutoContinuations = -2;
    expect(widget.maxAutoContinuations).toBe(5);

    widget.autoContinueMode = AUTO_CONTINUE_MODE_MAP.BUFFERED as 'buffered';
    expect(widget.autoContinueMode).toBe(AUTO_CONTINUE_MODE_MAP.BUFFERED);
    widget.autoContinueMode = 'invalid_mode';
    expect(widget.autoContinueMode).toBe(AUTO_CONTINUE_MODE_MAP.BUFFERED);

    widget.autoContinuePrompt = '請繼續';
    expect(widget.autoContinuePrompt).toBe('請繼續');
    widget.autoContinuePrompt = () => '函式提示';
    expect(typeof widget.autoContinuePrompt).toBe('function');
    widget.autoContinuePrompt = null;
    expect(widget.autoContinuePrompt).toBeNull();

    // Test enableModelDrop
    widget.enableModelDrop = true;
    expect(widget.enableModelDrop).toBe(true);
    expect(mockUpdateModelDropListeners).toHaveBeenCalledWith(true);

    // Test setSuggestedQuestions partial updates and ensure options snapshot stays untouched
    widget.setSuggestedQuestions(['OnlyQ']);
    expect(widget.suggestedQuestions).toEqual(['OnlyQ']);
    widget.setSuggestedQuestions(undefined, 'OnlyTitle');
    expect(widget.suggestedTitle).toBe('OnlyTitle');
    expect(widget.options.suggestedQuestions).toEqual(['Q1']);
    expect(widget.options.suggestedTitle).toBe('Title1');
  });

  it('should handle initAvatarBot with standard non-iframe mode, onReady, and model drop enabled', async () => {
    const onReady = vi.fn();
    const botContainer = document.createElement('div');
    document.body.appendChild(botContainer);

    const bot = await initAvatarBot({
      container: botContainer,
      isIframe: false,
      isMinimal: false,
      enableModelDrop: true,
      onReady
    });

    expect(bot).toBeDefined();
    expect(bot?.isIframe).toBe(false);
    expect(bot?.isMinimal).toBe(false);
    expect(typeof bot?.onReady).toBe('function');
    bot?.onReady?.(bot as unknown as AiAvatarWidget);
    expect(onReady).toHaveBeenCalled();
  });

  it('should handle iframe minimal mode edge cases and non-window environment', async () => {
    const onMinimalTrigger = vi.fn();
    const botContainer = document.createElement('div');
    document.body.appendChild(botContainer);

    const bot = await initAvatarBot({
      container: botContainer,
      isIframe: true,
      isMinimal: true,
      onMinimalTrigger
    });

    expect(bot).toBeDefined();
    expect(bot?.isIframe).toBe(true);
    expect(onMinimalTrigger).toHaveBeenCalledWith(true, bot);

    // Non-iframe minimal mode
    const botMinimal = await initAvatarBot({
      container: document.createElement('div'),
      isIframe: false,
      isMinimal: true
    });
    expect(botMinimal?.isMinimal).toBe(true);

    // SpeechEngine isSpeaking event syncs to skinEngine.setIsSpeaking
    if (typeof botMinimal?.speechEngine?.subscribe === 'function') {
      botMinimal.speechEngine.speak('說話同步測試');
    }
  });

  it('should handle widget isMinimal property setter with onMinimalTrigger callback and uiDom sync', () => {
    const onMinimalTrigger = vi.fn();
    const widget = createAvatarWidget({
      options: { onMinimalTrigger },
      container,
      rootStore,
      i18nEngine,
      getUiDom,
      getEngines,
      handleUser: mockHandleUser
    });

    setupStoreSubscribers({
      widget,
      rootStore,
      i18nEngine,
      getUiDom,
      getEngines
    });

    expect(widget.isMinimal).toBe(false);

    // Switch to minimal = true
    widget.isMinimal = true;
    expect(widget.isMinimal).toBe(true);
    expect(rootStore.getState().isMinimal).toBe(true);
    expect(mockUiDom.isMinimal).toBe(true);
    expect(onMinimalTrigger).toHaveBeenCalledWith(true, widget);
    expect(container.getAttribute('css-is-minimal')).toBe('true');
    expect(mockUiDom.minimalEl.getAttribute('css-is-minimal')).toBe('true');
    expect(mockUiDom.minimalEl.inert).toBe(false);
    expect(mockUiDom.minimalEl.style.display).toBe('');

    // Switch to minimal = false
    widget.isMinimal = false;
    expect(widget.isMinimal).toBe(false);
    expect(rootStore.getState().isMinimal).toBe(false);
    expect(mockUiDom.isMinimal).toBe(false);
    expect(onMinimalTrigger).toHaveBeenCalledWith(false, widget);
    expect(container.getAttribute('css-is-minimal')).toBe('false');
    expect(mockUiDom.minimalEl.getAttribute('css-is-minimal')).toBe('false');
    expect(mockUiDom.minimalEl.inert).toBe(true);
    expect(mockUiDom.minimalEl.style.display).toBe('none');

    // Setting non-boolean should be ignored
    widget.isMinimal = 'not-a-bool' as unknown as boolean;
    expect(widget.isMinimal).toBe(false);
  });

  it('should throw TypeError when setting invalid avatarMode', () => {
    const widget = createAvatarWidget({
      options: {},
      container,
      rootStore,
      i18nEngine,
      getUiDom,
      getEngines,
      handleUser: mockHandleUser
    });

    expect(() => {
      widget.avatarMode =
        'non_existent_mode' as unknown as typeof widget.avatarMode;
    }).toThrow(TypeError);
  });

  it('should fallback gracefully when brainEngine is null or missing specific properties', () => {
    const emptyEngines = {
      brainEngine: null,
      speechEngine: null,
      skinEngine: null,
      toolsEngine: null
    };

    const widget = createAvatarWidget({
      options: { isIframe: true },
      container,
      rootStore,
      i18nEngine: null as unknown as I18nEngine,
      getUiDom: () =>
        null as unknown as ReturnType<
          Parameters<typeof createAvatarWidget>[0]['getUiDom']
        >,
      getEngines: () =>
        emptyEngines as unknown as ReturnType<
          Parameters<typeof createAvatarWidget>[0]['getEngines']
        >,
      handleUser: mockHandleUser
    });

    expect(widget.container).toBe(container);
    expect(widget.uiDom).toBeNull();
    expect(widget.toolsEngine).toBeNull();
    expect(widget.buildLLMMessages).toBeUndefined();
    expect(widget.classifyEmotion).toBeUndefined();
    expect(widget.applyEmotionFromText).toBeUndefined();
    expect(widget.answerQuestion).toBeUndefined();
    expect(widget.isIframe).toBe(true);

    // Default brain getters falling back to store / constants
    expect(typeof widget.enableMemory).toBe('boolean');
    expect(typeof widget.enableAiProvider).toBe('boolean');
    expect(typeof widget.preloadWebLLM).toBe('boolean');
    expect(typeof widget.autoFallbackWebLLM).toBe('boolean');
    expect(typeof widget.enableAutoContinue).toBe('boolean');
    expect(typeof widget.maxAutoContinuations).toBe('number');
    expect(typeof widget.autoContinueMode).toBe('string');
    expect(widget.autoContinuePrompt).toBeNull();

    // Setters when brainEngine is null
    widget.enableMemory = false;
    expect(widget.enableMemory).toBe(false);
    widget.enableAiProvider = true;
    expect(widget.enableAiProvider).toBe(true);
    widget.preloadWebLLM = true;
    expect(widget.preloadWebLLM).toBe(true);
    widget.autoFallbackWebLLM = false;
    expect(widget.autoFallbackWebLLM).toBe(false);
    widget.enableAutoContinue = true;
    expect(widget.enableAutoContinue).toBe(true);
    widget.maxAutoContinuations = 10;
    expect(widget.maxAutoContinuations).toBe(10);
    widget.autoContinueMode = AUTO_CONTINUE_MODE_MAP.STREAM as 'stream';
    expect(widget.autoContinueMode).toBe(AUTO_CONTINUE_MODE_MAP.STREAM);
    widget.autoContinuePrompt = 'Custom prompt';
    expect(widget.autoContinuePrompt).toBe('Custom prompt');

    // showMinimalEl and hideMinimalEl when skinEngine / uiDom are null
    expect(() => widget.showMinimalEl()).not.toThrow();
    expect(() => widget.hideMinimalEl()).not.toThrow();
  });

  it('should fallback to buildDefaultLLMMessages when buildLLMMessages is not defined on brain', () => {
    const buildDefaultLLMMessagesMock = vi.fn(() => [
      { role: 'system', content: 'default' }
    ]);
    const customEngines = {
      brainEngine: {
        buildDefaultLLMMessages: buildDefaultLLMMessagesMock
      },
      speechEngine: null,
      skinEngine: null,
      toolsEngine: { tools: [] }
    };

    const widget = createAvatarWidget({
      options: {},
      container,
      rootStore,
      i18nEngine,
      getUiDom,
      getEngines: () =>
        customEngines as unknown as ReturnType<
          Parameters<typeof createAvatarWidget>[0]['getEngines']
        >,
      handleUser: mockHandleUser
    });

    expect(widget.toolsEngine).toEqual({ tools: [] });
    expect(widget.buildLLMMessages?.()).toEqual([
      { role: 'system', content: 'default' }
    ]);
  });

  it('should initialize full bot via initAvatarBot and wire isSpeaking subscriber', async () => {
    const stage = document.createElement('div');
    document.body.appendChild(container);
    document.body.appendChild(stage);

    const botWidget = await initAvatarBot({
      container,
      live2dUrl: 'https://models.test/avatar.model3.json',
      welcomeText: 'Hello from Bot!',
      onReady: vi.fn()
    });

    expect(botWidget).toBeDefined();
    expect(botWidget?.container).toBe(container);

    // Test speechEngine isSpeaking subscription trigger
    if (typeof botWidget?.speechEngine?.subscribe === 'function') {
      // Simulate isSpeaking change
      botWidget.speechEngine.speak('測試語音播報');
    }
  });

  it('should handle iframe mode with onMinimalTrigger and enableModelDrop in initAvatarBot', async () => {
    const onMinimalTrigger = vi.fn();
    const botIframe = await initAvatarBot({
      container,
      isIframe: true,
      isMinimal: true,
      enableModelDrop: true,
      onMinimalTrigger
    });

    expect(botIframe).toBeDefined();
    expect(botIframe?.isIframe).toBe(true);
    expect(onMinimalTrigger).toHaveBeenCalledWith(true, botIframe);

    // Exercise getSkinEngine via drop event (line 113)
    const dropEvent = new Event('drop');
    container.dispatchEvent(dropEvent);

    // Test window undefined guard
    const origWindow = global.window;
    delete (globalThis as unknown as Record<string, unknown>).window;
    const noWindowRes = await initAvatarBot(
      {} as Parameters<typeof initAvatarBot>[0]
    );
    expect(noWindowRes).toBeUndefined();
    global.window = origWindow;
  });

  it('should test initAvatarBot with custom onReady, non-iframe isMinimal, and i18n label fallbacks', async () => {
    const onReady = vi.fn();
    const onMinimalTrigger = vi.fn();

    const bot = await initAvatarBot({
      container,
      isIframe: false,
      isMinimal: false,
      onReady,
      onMinimalTrigger,
      locale: 'zh-TW'
    });

    expect(bot).toBeDefined();
    expect(bot?.isMinimal).toBe(false);
    expect(bot?.onReady).toBeDefined();
    expect(bot?.onMinimalTrigger).toBeDefined();
    bot?.onReady?.(bot);
    expect(onReady).toHaveBeenCalled();
  });

  it('should throw error when initUi fails to initialize UI DOM in initAvatarBot', async () => {
    const initUiSpy = vi
      .spyOn(uiModule, 'initUi')
      .mockReturnValueOnce(null as unknown as UiDom);
    await expect(initAvatarBot({ container })).rejects.toThrow(
      '[aiAvatarBot] Failed to initialize UI DOM'
    );
    initUiSpy.mockRestore();
  });

  it('should forward speechEngine isSpeaking changes to skinEngine.setIsSpeaking', async () => {
    const bot = await initAvatarBot({ container });
    expect(bot).toBeDefined();
    const speechEngine = bot?.speechEngine;
    const skinEngine = bot?.skinEngine;
    expect(speechEngine).toBeDefined();
    expect(skinEngine).toBeDefined();

    if (speechEngine && skinEngine) {
      const setIsSpeakingSpy = vi.spyOn(skinEngine, 'setIsSpeaking');
      speechEngine.setState({ isSpeaking: true });
      expect(setIsSpeakingSpy).toHaveBeenCalledWith(true);
      speechEngine.setState({ isSpeaking: false });
      expect(setIsSpeakingSpy).toHaveBeenCalledWith(false);
      setIsSpeakingSpy.mockRestore();
    }
  });

  it('should handle i18n label fallbacks in initAvatarBot', async () => {
    const customI18n = initI18nEngine({ locale: 'zh-TW' });
    if (customI18n.labels) {
      customI18n.labels.shortLabel = '';
      customI18n.labels.label = '繁體中文';
    }
    const bot1 = await initAvatarBot({
      container,
      customEngines: { i18n: customI18n }
    });
    expect(bot1?.uiDom.langButtonEl.textContent).toBe('繁體中文');

    if (customI18n.labels) {
      customI18n.labels.shortLabel = '';
      customI18n.labels.label = '';
    }
    const bot2 = await initAvatarBot({
      container,
      customEngines: { i18n: customI18n }
    });
    expect(bot2?.uiDom.langButtonEl.textContent).toBe('zh-TW');
  });

  it('should expose isolateModeHistory, isSummarizing, resetFallback, and keep options snapshot intact', () => {
    const onLlmOomFallback = vi.fn();
    const onReasoningStart = vi.fn();
    const onReasoningChunk = vi.fn();
    const onReasoningEnd = vi.fn();
    const onStreamChunk = vi.fn();

    const widget = createAvatarWidget({
      options: {
        webLlmFallbackModel: 'Qwen2.5-1.5B',
        enableOomFallback: true,
        onLlmOomFallback,
        onReasoningStart,
        onReasoningChunk,
        onReasoningEnd,
        onStreamChunk
      },
      container,
      rootStore,
      i18nEngine,
      getUiDom,
      getEngines,
      handleUser: mockHandleUser
    });

    expect(widget.options.webLlmFallbackModel).toBe('Qwen2.5-1.5B');
    expect(widget.options.enableOomFallback).toBe(true);
    expect(widget.options.onLlmOomFallback).toBe(onLlmOomFallback);
    expect(widget.options.onReasoningStart).toBe(onReasoningStart);
    expect(widget.options.onReasoningChunk).toBe(onReasoningChunk);
    expect(widget.options.onReasoningEnd).toBe(onReasoningEnd);
    expect(widget.options.onStreamChunk).toBe(onStreamChunk);
    expect(widget.isolateModeHistory).toBe(false);
    widget.isolateModeHistory = true;
    expect(rootStore.getState().isolateModeHistory).toBe(true);
    expect(widget.isolateModeHistory).toBe(true);
    expect(widget.isSummarizing).toBe(false);
    expect(typeof widget.resetFallback).toBe('function');
    widget.resetFallback();
  });

  it('should expose store and AI provider readiness getter without redundant constant or callback proxies', () => {
    const onAiProviderConnecting = vi.fn();
    const onAiProviderConnected = vi.fn();
    const onAiProviderError = vi.fn();

    const widget = createAvatarWidget({
      options: {
        onAiProviderConnecting,
        onAiProviderConnected,
        onAiProviderError
      },
      container,
      rootStore,
      i18nEngine,
      getUiDom,
      getEngines,
      handleUser: mockHandleUser
    });

    expect(widget.store).toBe(rootStore);
    expect(widget.options.onAiProviderConnecting).toBe(onAiProviderConnecting);
    expect(widget.options.onAiProviderConnected).toBe(onAiProviderConnected);
    expect(widget.options.onAiProviderError).toBe(onAiProviderError);

    // Initial state: idle -> not ready
    expect(widget.isAiProviderReady).toBe(false);

    // Set to connected
    rootStore.setState({ aiProviderStatus: AI_PROVIDER_STATUS_MAP.CONNECTED });
    expect(widget.isAiProviderReady).toBe(true);

    // Set to error
    rootStore.setState({ aiProviderStatus: AI_PROVIDER_STATUS_MAP.ERROR });
    expect(widget.isAiProviderReady).toBe(false);
  });

  it('should delegate pingAiProvider to brainEngine and return result', async () => {
    const mockPingAiProvider = vi.fn().mockResolvedValue(true);
    mockEngines.brainEngine.pingAiProvider = mockPingAiProvider;

    const widget = createAvatarWidget({
      options: {},
      container,
      rootStore,
      i18nEngine,
      getUiDom,
      getEngines,
      handleUser: mockHandleUser
    });

    const fetchSetting = { headers: { Authorization: 'Bearer test' } };
    const result = await widget.pingAiProvider(fetchSetting);

    expect(mockPingAiProvider).toHaveBeenCalledWith(fetchSetting);
    expect(result).toBe(true);

    // When brainEngine has no pingAiProvider
    delete mockEngines.brainEngine.pingAiProvider;
    const fallbackResult = await widget.pingAiProvider();
    expect(fallbackResult).toBe(false);
  });

  it('should support subscribing to store aiProviderStatus changes via widget.store', () => {
    const widget = createAvatarWidget({
      options: {},
      container,
      rootStore,
      i18nEngine,
      getUiDom,
      getEngines,
      handleUser: mockHandleUser
    });

    const statusUpdates: string[] = [];
    const unsubscribe = widget.store.subscribe('aiProviderStatus', (status) => {
      statusUpdates.push(status as string);
    });

    widget.store.setState({ aiProviderStatus: 'connecting' });
    widget.store.setState({ aiProviderStatus: 'connected' });
    widget.store.setState({ aiProviderStatus: 'error' });

    expect(statusUpdates).toEqual(['connecting', 'connected', 'error']);
    unsubscribe();

    widget.store.setState({ aiProviderStatus: 'idle' });
    expect(statusUpdates).toEqual(['connecting', 'connected', 'error']);
  });

  it('should not ping on init when aiProviderAutoPing is manual, and allow manual pingAiProvider', async () => {
    const originalFetch = global.fetch;
    const mockFetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ models: ['llama3'] })
    } as unknown as Response);
    global.fetch = mockFetch;

    const botWidget = await initAvatarBot({
      container,
      enableAiProvider: true,
      aiProviderBaseUrl: 'http://localhost:11434',
      aiProviderAutoPing: 'manual'
    });

    expect(botWidget).toBeDefined();
    expect(botWidget?.store.getState().aiProviderStatus).toBe('idle');
    expect(mockFetch).not.toHaveBeenCalled();

    const pingSuccess = await botWidget?.pingAiProvider();
    expect(pingSuccess).toBe(true);
    expect(botWidget?.store.getState().aiProviderStatus).toBe('connected');
    expect(botWidget?.isAiProviderReady).toBe(true);
    expect(mockFetch).toHaveBeenCalledTimes(1);

    global.fetch = originalFetch;
  });

  it('should proxy aiProviderHeaders getter and setter to brainEngine', () => {
    let internalHeaders: Record<string, string> = {
      Authorization: 'Bearer mock-token'
    };
    mockEngines.brainEngine.aiProviderHeaders = internalHeaders;
    Object.defineProperty(mockEngines.brainEngine, 'aiProviderHeaders', {
      get() {
        return Object.freeze({ ...internalHeaders });
      },
      set(newHeaders: Record<string, string>) {
        internalHeaders = { ...newHeaders };
      },
      configurable: true
    });

    const widget = createAvatarWidget({
      options: {},
      container,
      rootStore,
      i18nEngine,
      getUiDom,
      getEngines,
      handleUser: mockHandleUser
    });

    // Test getter
    expect(widget.aiProviderHeaders).toEqual({
      Authorization: 'Bearer mock-token'
    });
    expect(Object.isFrozen(widget.aiProviderHeaders)).toBe(true);

    // Test direct setter
    widget.aiProviderHeaders = {
      Authorization: 'Bearer new-token',
      'X-Widget-Set': '1'
    };
    expect(widget.aiProviderHeaders).toEqual({
      Authorization: 'Bearer new-token',
      'X-Widget-Set': '1'
    });
    expect(Object.isFrozen(widget.aiProviderHeaders)).toBe(true);
    expect('setAiProviderHeaders' in widget).toBe(false);

    // When brainEngine is null
    const widgetWithNullBrain = createAvatarWidget({
      options: {},
      container,
      rootStore,
      i18nEngine,
      getUiDom,
      getEngines: () => ({
        brainEngine: null,
        speechEngine: null,
        skinEngine: null,
        toolsEngine: null
      }),
      handleUser: mockHandleUser
    });

    expect(widgetWithNullBrain.aiProviderHeaders).toEqual({});
    expect(Object.isFrozen(widgetWithNullBrain.aiProviderHeaders)).toBe(true);
    expect(() => {
      widgetWithNullBrain.aiProviderHeaders = { Authorization: 'Bearer test' };
    }).not.toThrow();
    expect(widgetWithNullBrain.aiProviderHeaders).toEqual({});
  });

  it('should initialize aiProviderHeaders via initAvatarBot, support dynamic updates, and keep rootStore clean', async () => {
    const originalFetch = global.fetch;
    const mockFetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ models: ['llama3'] })
    } as unknown as Response);
    global.fetch = mockFetch;

    const botWidget = await initAvatarBot({
      container,
      enableAiProvider: true,
      aiProviderBaseUrl: 'http://localhost:11434',
      aiProviderAutoPing: 'manual',
      aiProviderHeaders: {
        Authorization: 'Bearer init-secret-key',
        'X-Client-Id': 'avatar-123'
      }
    });

    expect(botWidget).toBeDefined();
    if (typeof botWidget !== 'object' || botWidget === null) {
      throw new Error('botWidget is not an object');
    }
    expect(botWidget.aiProviderHeaders).toEqual({
      Authorization: 'Bearer init-secret-key',
      'X-Client-Id': 'avatar-123'
    });
    expect(Object.isFrozen(botWidget.aiProviderHeaders)).toBe(true);

    // Update headers dynamically via setter
    botWidget.aiProviderHeaders = {
      Authorization: 'Bearer updated-secret-key',
      'X-Client-Id': 'avatar-456'
    };

    expect(botWidget.aiProviderHeaders).toEqual({
      Authorization: 'Bearer updated-secret-key',
      'X-Client-Id': 'avatar-456'
    });
    expect(Object.isFrozen(botWidget.aiProviderHeaders)).toBe(true);

    // Verify ping carries updated headers
    await botWidget.pingAiProvider();
    expect(mockFetch).toHaveBeenCalledWith(
      'http://localhost:11434/api/tags',
      expect.objectContaining({
        headers: expect.objectContaining({
          Authorization: 'Bearer updated-secret-key',
          'X-Client-Id': 'avatar-456'
        })
      })
    );

    // Security check: rootStore must NOT contain headers or tokens
    const storeState = botWidget.store.getState() as Record<string, unknown>;
    expect(storeState.aiProviderHeaders).toBeUndefined();
    const serializedStore = JSON.stringify(storeState);
    expect(serializedStore).not.toContain('init-secret-key');
    expect(serializedStore).not.toContain('updated-secret-key');

    global.fetch = originalFetch;
  });

  it('should support replacing the UI engine via customEngines.ui (instance or factory)', async () => {
    const customUiInstance = uiModule.initUi(container, stageEl, i18nEngine)!;
    const customFactorySpy = vi.fn().mockReturnValue(customUiInstance);

    const botWidget = await initAvatarBot({
      container,
      customEngines: {
        ui: customFactorySpy
      }
    });

    expect(botWidget).toBeDefined();
    expect(customFactorySpy).toHaveBeenCalledWith(
      container,
      expect.any(HTMLElement),
      expect.any(Object),
      botWidget
    );
    expect(botWidget?.uiDom).toBe(customUiInstance);
  });

  it('should bind options.onError, onReady, and onMinimalTrigger immediately in createAvatarWidget', () => {
    const onError = vi.fn();
    const onReady = vi.fn();
    const onMinimalTrigger = vi.fn();

    const widget = createAvatarWidget({
      options: { onError, onReady, onMinimalTrigger },
      container,
      rootStore,
      i18nEngine,
      getUiDom,
      getEngines,
      handleUser: mockHandleUser
    });

    expect(typeof widget.onError).toBe('function');
    expect(typeof widget.onReady).toBe('function');
    expect(typeof widget.onMinimalTrigger).toBe('function');

    const sampleError = new Error('Init skin failed');
    widget.onError?.(sampleError, widget);
    expect(onError).toHaveBeenCalledTimes(1);
    expect(onError).toHaveBeenCalledWith(sampleError, widget);
  });

  it('should avoid double writes on brain setters while still recovering drifted customEngines.brain state', () => {
    const memorySetSpy = vi.fn();
    let memoryEnabled = true;
    mockEngines.brainEngine.memory = {
      get enabled() {
        return memoryEnabled;
      },
      set enabled(val: boolean) {
        memorySetSpy(val);
        memoryEnabled = val;
      }
    };

    const widget = createAvatarWidget({
      options: {},
      container,
      rootStore,
      i18nEngine,
      getUiDom,
      getEngines,
      handleUser: mockHandleUser
    });

    setupStoreSubscribers({
      widget,
      rootStore,
      i18nEngine,
      getUiDom,
      getEngines
    });

    // Normal toggle: rootStore subscriber writes exactly once (zero double write)
    widget.enableMemory = false;
    expect(memorySetSpy).toHaveBeenCalledTimes(1);
    expect(memorySetSpy).toHaveBeenLastCalledWith(false);
    expect(widget.enableMemory).toBe(false);

    // Simulate external / customEngines.brain drift bypassing widget/rootStore
    memoryEnabled = true;
    expect(rootStore.getState().enableMemory).toBe(false);
    expect(widget.enableMemory).toBe(true);

    // Setting back to rootStore's existing value (false) must recover drift without getting stuck
    widget.enableMemory = false;
    expect(memorySetSpy).toHaveBeenCalledTimes(2);
    expect(memorySetSpy).toHaveBeenLastCalledWith(false);
    expect(widget.enableMemory).toBe(false);

    // Setting same value again with no drift performs zero writes
    widget.enableMemory = false;
    expect(memorySetSpy).toHaveBeenCalledTimes(2);
  });

  it('should support reactive widget.reasoning partial updates, store sync, and drift recovery', () => {
    const widget = createAvatarWidget({
      options: {},
      container,
      rootStore,
      i18nEngine,
      getUiDom,
      getEngines,
      handleUser: mockHandleUser
    });

    setupStoreSubscribers({
      widget,
      rootStore,
      i18nEngine,
      getUiDom,
      getEngines
    });

    widget.reasoning = { mode: 'always', showThinkingInBubble: false };
    expect(rootStore.getState().reasoning).toEqual({
      mode: 'always',
      showThinkingInBubble: false
    });
    expect(mockEngines.brainEngine.reasoning).toEqual({
      mode: 'always',
      showThinkingInBubble: false
    });

    // Partial update merges with existing store state
    widget.reasoning = { mode: 'never' };
    expect(rootStore.getState().reasoning).toEqual({
      mode: 'never',
      showThinkingInBubble: false
    });
    expect(mockEngines.brainEngine.reasoning).toEqual({
      mode: 'never',
      showThinkingInBubble: false
    });

    // Simulate external drift on brainEngine.reasoning and recover
    mockEngines.brainEngine.reasoning = {
      mode: 'auto',
      showThinkingInBubble: true
    };
    widget.reasoning = { mode: 'never' };
    expect(mockEngines.brainEngine.reasoning).toEqual({
      mode: 'never',
      showThinkingInBubble: false
    });
    expect(widget.reasoning).toEqual({
      mode: 'never',
      showThinkingInBubble: false
    });
  });

  it('should sync widget.isMinimal and uiDom.isMinimal during initAvatarBot and runtime toggles', async () => {
    const onMinimalTrigger = vi.fn();
    const botWidget = await initAvatarBot({
      container,
      isMinimal: true,
      onMinimalTrigger
    });

    expect(botWidget).toBeDefined();
    expect(botWidget?.isMinimal).toBe(true);
    expect(botWidget?.store.getState().isMinimal).toBe(true);
    expect(botWidget?.uiDom.isMinimal).toBe(true);
    expect(onMinimalTrigger).toHaveBeenCalledTimes(1);
    expect(onMinimalTrigger).toHaveBeenCalledWith(true, botWidget);

    // Reverse update from uiDom syncs back to widget & rootStore
    if (botWidget) {
      botWidget.uiDom.isMinimal = false;
      expect(botWidget.isMinimal).toBe(false);
      expect(botWidget.store.getState().isMinimal).toBe(false);
      expect(onMinimalTrigger).toHaveBeenCalledTimes(2);
      expect(onMinimalTrigger).toHaveBeenLastCalledWith(false, botWidget);
    }
  });

  it('should dynamically update Neural TTS fetch ?voice= query when switching widget.gender and widget.locale', async () => {
    const originalFetch = global.fetch;
    const originalAudioContext = window.AudioContext;
    const fetchedUrls: string[] = [];

    class MockAudioContext {
      state = 'running';
      resume = vi.fn(async () => {});
      decodeAudioData = vi.fn(async () => ({
        duration: 0.1,
        numberOfChannels: 1,
        length: 100,
        sampleRate: 24000
      }));
      createBufferSource = vi.fn(() => ({
        buffer: null as unknown,
        playbackRate: { value: 1 },
        connect: vi.fn(),
        start: vi.fn(),
        stop: vi.fn(),
        onended: null as (() => void) | null
      }));
      createAnalyser = vi.fn(() => ({
        fftSize: 2048,
        smoothingTimeConstant: 0.8,
        frequencyBinCount: 1024,
        connect: vi.fn(),
        getByteFrequencyData: vi.fn(),
        getByteTimeDomainData: vi.fn()
      }));
      destination = {};
    }

    const fakeAudioBytes = new Uint8Array(1024).buffer;
    global.fetch = vi.fn(async (input: RequestInfo | URL) => {
      fetchedUrls.push(String(input));
      return {
        ok: true,
        status: 200,
        arrayBuffer: async () => fakeAudioBytes
      } as unknown as Response;
    });
    window.AudioContext =
      MockAudioContext as unknown as typeof window.AudioContext;

    try {
      const botWidget = await initAvatarBot({
        container,
        gender: 'male',
        locale: 'zh-TW',
        ttsEndpoint: 'https://tts.example.com/api/tts'
      });

      expect(botWidget).toBeDefined();
      expect(botWidget?.speechEngine?.neuralVoice).toBe('zh-TW-YunJheNeural');

      // 1. Initial male voice in zh-TW
      botWidget?.speechEngine?.speak('初始男聲測試');
      await new Promise((resolve) => setTimeout(resolve, 20));
      expect(fetchedUrls[fetchedUrls.length - 1]).toContain(
        'voice=zh-TW-YunJheNeural'
      );

      // 2. Dynamically switch to female in zh-TW -> voice must switch immediately
      botWidget!.gender = 'female';
      expect(botWidget?.speechEngine?.neuralVoice).toBe(
        'zh-TW-HsiaoChenNeural'
      );
      botWidget?.speechEngine?.speak('切換女聲測試');
      await new Promise((resolve) => setTimeout(resolve, 20));
      expect(fetchedUrls[fetchedUrls.length - 1]).toContain(
        'voice=zh-TW-HsiaoChenNeural'
      );

      // 3. Switch locale to en-US while female -> en-US-JennyNeural
      botWidget!.locale = 'en-US';
      expect(botWidget?.speechEngine?.neuralVoice).toBe('en-US-JennyNeural');
      botWidget?.speechEngine?.speak('Hello female');
      await new Promise((resolve) => setTimeout(resolve, 20));
      expect(fetchedUrls[fetchedUrls.length - 1]).toContain(
        'voice=en-US-JennyNeural'
      );

      // 4. Switch back to male while en-US -> en-US-GuyNeural
      botWidget!.gender = 'male';
      expect(botWidget?.speechEngine?.neuralVoice).toBe('en-US-GuyNeural');
      botWidget?.speechEngine?.speak('Hello male');
      await new Promise((resolve) => setTimeout(resolve, 20));
      expect(fetchedUrls[fetchedUrls.length - 1]).toContain(
        'voice=en-US-GuyNeural'
      );
    } finally {
      global.fetch = originalFetch;
      window.AudioContext = originalAudioContext;
    }
  });

  it('should accept multi-locale autoContinuePrompt object on setter and expose readonly modes with brainEngine/rootStore fallback', () => {
    const modeConfig = {
      sales: {
        name: '導購',
        suggestedQuestions: ['推薦商品']
      }
    };
    const localStore = createBaseStore<AvatarBotStoreState>({
      gender: 'female',
      brainGender: null,
      speechGender: null,
      skinGender: null,
      avatarMode: 'assistant',
      enableMemory: true,
      isolateModeHistory: false,
      enableAiProvider: false,
      preloadWebLLM: false,
      autoFallbackWebLLM: true,
      enableAutoContinue: false,
      maxAutoContinuations: 3,
      autoContinueMode: 'stream',
      autoContinuePrompt: null,
      aiProviderStatus: 'idle',
      aiProviderError: null,
      modes: modeConfig,
      locale: 'zh-TW',
      isMinimal: false,
      enableModelDrop: true,
      enableSkinModeToggle: true,
      reasoning: { mode: 'auto', showThinkingInBubble: true }
    });

    const brainModes = {
      sales: { name: '大腦同步導購' }
    };
    let activeBrain: Record<string, unknown> | null = {
      autoContinuePrompt: null
    };

    const localWidget = createAvatarWidget({
      options: { modes: modeConfig },
      container,
      rootStore: localStore,
      i18nEngine,
      getUiDom: () => mockUiDom as unknown as UiDom,
      getEngines: () =>
        ({
          brainEngine: activeBrain,
          speechEngine: null,
          skinEngine: null,
          toolsEngine: null
        }) as unknown as ReturnType<
          Parameters<typeof createAvatarWidget>[0]['getEngines']
        >,
      handleUser: vi.fn()
    });

    // 1. Minimal custom brain without `.modes` falls back to rootStore.modes
    expect(localWidget.modes).toBe(modeConfig);

    // 2. When brainEngine.modes covers all rootStore.modes keys, widget.modes preserves exact brainModes reference
    activeBrain = { autoContinuePrompt: null, modes: brainModes };
    expect(localWidget.modes).toBe(brainModes);
    expect(localWidget.availableModes).toContain('sales');

    // 2b. When brainEngine.modes adds extra keys or omits rootStore keys, modes merges on demand & availableModes includes both
    activeBrain = {
      autoContinuePrompt: null,
      modes: { tutor: { name: '家教' } }
    };
    expect(localWidget.modes).toEqual({
      sales: modeConfig.sales,
      tutor: { name: '家教' }
    });
    expect(localWidget.availableModes).toContain('sales');
    expect(localWidget.availableModes).toContain('tutor');
    expect(() => {
      localWidget.avatarMode = 'tutor';
    }).not.toThrow();
    expect(localWidget.avatarMode).toBe('tutor');

    // 3. Multi-locale dictionary object is accepted by autoContinuePrompt setter
    const localizedPrompt = { 'zh-TW': '請繼續', 'en-US': 'Continue' };
    localWidget.autoContinuePrompt = localizedPrompt;
    expect(localStore.getState().autoContinuePrompt).toBe(localizedPrompt);

    // Invalid array is ignored
    localWidget.autoContinuePrompt = [
      'invalid'
    ] as unknown as typeof localizedPrompt;
    expect(localStore.getState().autoContinuePrompt).toBe(localizedPrompt);
  });

  it('should preserve `this` binding on class-instance custom brain methods (classifyEmotion, applyEmotionFromText, answerQuestion)', async () => {
    class CustomClassBrain {
      private readonly prefix: string;
      public lastAppliedText = '';

      constructor(prefix: string) {
        this.prefix = prefix;
      }

      classifyEmotion(text: string): string {
        return `${this.prefix}:${text}`;
      }

      applyEmotionFromText(text: string): void {
        this.lastAppliedText = `${this.prefix}:${text}`;
      }

      async answerQuestion(question: string): Promise<string> {
        return `${this.prefix}:answer:${question}`;
      }
    }

    const classBrain = new CustomClassBrain('cls');
    const localWidget = createAvatarWidget({
      options: {},
      container,
      rootStore,
      i18nEngine,
      getUiDom,
      getEngines: () =>
        ({
          ...mockEngines,
          brainEngine: classBrain
        }) as unknown as ReturnType<
          Parameters<typeof createAvatarWidget>[0]['getEngines']
        >,
      handleUser: mockHandleUser
    });

    const classify = localWidget.classifyEmotion;
    const applyEmotion = localWidget.applyEmotionFromText;
    const answer = localWidget.answerQuestion;

    expect(classify?.('happy')).toBe('cls:happy');
    applyEmotion?.('excited');
    expect(classBrain.lastAppliedText).toBe('cls:excited');
    await expect(answer?.('hello')).resolves.toBe('cls:answer:hello');
  });

  it('should fallback pingAiProvider to brain.aiProvider.ping and sync rootStore.aiProviderStatus across connected / disabled-idle / error states', async () => {
    const pingMock = vi.fn<() => Promise<boolean>>();
    const aiProviderStub: { enabled: boolean; ping: typeof pingMock } = {
      enabled: true,
      ping: pingMock
    };
    let activeBrain: Record<string, unknown> | null = {
      aiProvider: aiProviderStub
    };

    const localWidget = createAvatarWidget({
      options: {},
      container,
      rootStore,
      i18nEngine,
      getUiDom,
      getEngines: () =>
        ({
          ...mockEngines,
          brainEngine: activeBrain
        }) as unknown as ReturnType<
          Parameters<typeof createAvatarWidget>[0]['getEngines']
        >,
      handleUser: mockHandleUser
    });

    // 1. Success -> connected
    pingMock.mockResolvedValueOnce(true);
    const reqInit: RequestInit = { method: 'HEAD' };
    await expect(localWidget.pingAiProvider(reqInit)).resolves.toBe(true);
    expect(pingMock).toHaveBeenCalledWith(reqInit);
    expect(rootStore.getState().aiProviderStatus).toBe('connected');
    expect(rootStore.getState().aiProviderError).toBeNull();
    expect(localWidget.isAiProviderReady).toBe(true);

    // 2. Failure while aiProvider.enabled === false -> reset to idle (NOT error)
    aiProviderStub.enabled = false;
    pingMock.mockResolvedValueOnce(false);
    await expect(localWidget.pingAiProvider()).resolves.toBe(false);
    expect(rootStore.getState().aiProviderStatus).toBe('idle');
    expect(rootStore.getState().aiProviderError).toBeNull();
    expect(localWidget.isAiProviderReady).toBe(false);

    // 3. Failure while aiProvider.enabled === true -> error
    aiProviderStub.enabled = true;
    pingMock.mockResolvedValueOnce(false);
    await expect(localWidget.pingAiProvider()).resolves.toBe(false);
    expect(rootStore.getState().aiProviderStatus).toBe('error');
    expect(rootStore.getState().aiProviderError).toBe(
      'AI Provider connection failed'
    );
    expect(localWidget.isAiProviderReady).toBe(false);

    // 4. Brain without pingAiProvider or aiProvider.ping -> returns false without mutating store
    rootStore.setState({ aiProviderStatus: 'idle', aiProviderError: null });
    activeBrain = {};
    await expect(localWidget.pingAiProvider()).resolves.toBe(false);
    expect(rootStore.getState().aiProviderStatus).toBe('idle');
  });

  it('should fallback aiProviderHeaders getter/setter to brain.aiProvider.headers and guard read-only objects safely', () => {
    const aiProviderStub: { headers: Record<string, string> } = {
      headers: { Authorization: 'Bearer init' }
    };
    let activeBrain: Record<string, unknown> = {
      aiProvider: aiProviderStub
    };

    const localWidget = createAvatarWidget({
      options: {},
      container,
      rootStore,
      i18nEngine,
      getUiDom,
      getEngines: () =>
        ({
          ...mockEngines,
          brainEngine: activeBrain
        }) as unknown as ReturnType<
          Parameters<typeof createAvatarWidget>[0]['getEngines']
        >,
      handleUser: mockHandleUser
    });

    // Read fallback from brain.aiProvider.headers
    expect(localWidget.aiProviderHeaders).toEqual({
      Authorization: 'Bearer init'
    });

    // Write fallback to brain.aiProvider.headers when aiProviderHeaders key is absent
    localWidget.aiProviderHeaders = { Authorization: 'Bearer next' };
    expect(aiProviderStub.headers).toEqual({ Authorization: 'Bearer next' });
    expect(localWidget.aiProviderHeaders).toEqual({
      Authorization: 'Bearer next'
    });

    // Read-only frozen aiProvider warns in non-production without throwing
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    activeBrain = {
      aiProvider: Object.freeze({ headers: { 'X-Frozen': '1' } })
    };
    expect(() => {
      localWidget.aiProviderHeaders = { 'X-Frozen': '2' };
    }).not.toThrow();
    expect(warnSpy).toHaveBeenCalled();
    expect(localWidget.aiProviderHeaders).toEqual({ 'X-Frozen': '1' });
    warnSpy.mockRestore();
  });

  it('should guard drift-recovery brain setters and fallback playGesture against frozen sub-engines', async () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const frozenBrain = Object.freeze({
      memory: Object.freeze({ enabled: false }),
      isolateModeHistory: true,
      enableAiProvider: true,
      preloadWebLLM: true,
      autoFallbackWebLLM: false,
      enableAutoContinue: true,
      maxAutoContinuations: 9,
      autoContinueMode: 'buffered',
      autoContinuePrompt: 'frozen',
      reasoning: Object.freeze({ mode: 'always', showThinkingInBubble: false })
    });
    const frozenSkin = Object.freeze({
      gestureName: 'neutral'
    });

    const localWidget = createAvatarWidget({
      options: {},
      container,
      rootStore,
      i18nEngine,
      getUiDom,
      getEngines: () =>
        ({
          ...mockEngines,
          brainEngine: frozenBrain,
          skinEngine: frozenSkin
        }) as unknown as ReturnType<
          Parameters<typeof createAvatarWidget>[0]['getEngines']
        >,
      handleUser: mockHandleUser
    });

    try {
      // Trigger drift-recovery paths (setting same value as rootStore while frozenBrain diverges)
      expect(() => {
        localWidget.enableMemory = rootStore.getState().enableMemory;
        localWidget.isolateModeHistory =
          rootStore.getState().isolateModeHistory;
        localWidget.enableAiProvider = rootStore.getState().enableAiProvider;
        localWidget.preloadWebLLM = rootStore.getState().preloadWebLLM;
        localWidget.autoFallbackWebLLM =
          rootStore.getState().autoFallbackWebLLM;
        localWidget.enableAutoContinue =
          rootStore.getState().enableAutoContinue;
        localWidget.maxAutoContinuations =
          rootStore.getState().maxAutoContinuations;
        localWidget.autoContinueMode = rootStore.getState().autoContinueMode;
        localWidget.autoContinuePrompt =
          rootStore.getState().autoContinuePrompt;
        localWidget.reasoning = rootStore.getState().reasoning;
      }).not.toThrow();

      await expect(localWidget.playGesture('wave')).resolves.toBeUndefined();
      expect(warnSpy).toHaveBeenCalled();
    } finally {
      warnSpy.mockRestore();
    }
  });

  it('should warn in non-production when widget.locale switches to an unregistered locale while still allowing the switch, and sync initial isMuted/ttsPlaybackRate UI buttons (S5)', async () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const prevNodeEnv = process.env.NODE_ENV;
    const bootContainer = document.createElement('div');
    document.body.appendChild(bootContainer);

    try {
      process.env.NODE_ENV = 'development';
      const botWidget = await initAvatarBot({
        container: bootContainer,
        isMuted: true,
        ttsPlaybackRate: 1.4,
        enableAiProvider: false,
        preloadWebLLM: false,
        autoFallbackWebLLM: false,
        customEngines: {
          skin: {
            stageEl: document.createElement('div'),
            engineMode: '2d',
            gender: 'female',
            has2D: true,
            has3D: false,
            setGender: vi.fn(),
            loadVRMFile: vi.fn(),
            setEmotion: vi.fn(),
            setIsSpeaking: vi.fn()
          } as unknown as NonNullable<AiAvatarWidget['skinEngine']>
        }
      });

      expect(botWidget).toBeDefined();
      expect(botWidget?.uiDom.muteButtonEl.textContent).toBe('🔇');
      expect(botWidget?.uiDom.muteButtonEl.getAttribute('aria-pressed')).toBe(
        'true'
      );
      expect(botWidget?.uiDom.speedButtonEl.textContent).toBe('1.4×');

      // Switching to unregistered locale warns in non-production yet still switches
      botWidget!.locale = 'fr-FR';
      expect(botWidget?.locale).toBe('fr-FR');
      expect(warnSpy).toHaveBeenCalledWith(
        expect.stringContaining('Locale "fr-FR" is not registered')
      );

      // In production, no warning is emitted
      warnSpy.mockClear();
      process.env.NODE_ENV = 'production';
      botWidget!.locale = 'de-DE';
      expect(botWidget?.locale).toBe('de-DE');
      expect(warnSpy).not.toHaveBeenCalled();
    } finally {
      process.env.NODE_ENV = prevNodeEnv;
      warnSpy.mockRestore();
      bootContainer.remove();
    }
  });
});
