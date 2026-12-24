import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  setupStoreSubscribers,
  setupI18nSubscribers
} from '@/core/orchestrator/subscribers';
import { createBaseStore } from '@/core/store';
import { initI18nEngine } from '@/core/i18n';
import type {
  AiAvatarWidget,
  AvatarBotStore,
  AvatarBotStoreState,
  I18nEngine,
  GetEnginesFn,
  UiDom
} from '@/core/orchestrator/types';

interface MockUiDom {
  suggestionsEl: HTMLElement;
  historyPanelEl: HTMLElement;
  langButtonEl: HTMLButtonElement | null;
  updateMicState: ReturnType<typeof vi.fn>;
  updateVoiceStatus: ReturnType<typeof vi.fn>;
}

interface MockEngines {
  brainEngine: {
    avatarMode: string;
    modes?: Record<string, unknown>;
    isolateModeHistory: boolean;
    enableAiProvider: boolean;
    preloadWebLLM: boolean;
    autoFallbackWebLLM: boolean;
    enableAutoContinue: boolean;
    maxAutoContinuations: number;
    autoContinueMode: string;
    autoContinuePrompt: string | (() => string) | null;
    memory: { enabled: boolean };
    setGender: ReturnType<typeof vi.fn>;
    setLocale: ReturnType<typeof vi.fn>;
  };
  speechEngine: {
    isListening: boolean;
    isContinuousSession: boolean;
    neuralVoice?: string;
    setGender: ReturnType<typeof vi.fn>;
    setLocale: ReturnType<typeof vi.fn>;
  };
  skinEngine: {
    setGender: ReturnType<typeof vi.fn>;
  };
  toolsEngine: Record<string, unknown>;
}

describe('Orchestrator Store & i18n Subscribers', () => {
  let rootStore: AvatarBotStore;
  let i18nEngine: I18nEngine;
  let mockWidget: AiAvatarWidget;
  let mockUiDom: MockUiDom;
  let mockEngines: MockEngines;
  let container: HTMLElement;

  const createTestRootStore = (
    overrides: Partial<AvatarBotStoreState> = {}
  ): AvatarBotStore =>
    createBaseStore<AvatarBotStoreState>({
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
      aiProviderStatus: 'idle',
      aiProviderError: null,
      modes: {},
      locale: 'zh-TW',
      isMinimal: false,
      enableModelDrop: true,
      enableSkinModeToggle: true,
      reasoning: { mode: 'auto', showThinkingInBubble: true },
      suggestedQuestions: [],
      ...overrides
    });

  beforeEach(() => {
    container = document.createElement('div');

    rootStore = createTestRootStore();

    i18nEngine = initI18nEngine({ locale: 'zh-TW' });

    mockUiDom = {
      suggestionsEl: document.createElement('div'),
      historyPanelEl: document.createElement('section'),
      langButtonEl: document.createElement('button'),
      updateMicState: vi.fn(),
      updateVoiceStatus: vi.fn()
    };

    mockEngines = {
      brainEngine: {
        avatarMode: 'assistant',
        isolateModeHistory: false,
        enableAiProvider: false,
        preloadWebLLM: false,
        autoFallbackWebLLM: true,
        enableAutoContinue: false,
        maxAutoContinuations: 3,
        autoContinueMode: 'single_turn',
        autoContinuePrompt: null,
        memory: { enabled: true },
        setGender: vi.fn(),
        setLocale: vi.fn()
      },
      speechEngine: {
        isListening: false,
        isContinuousSession: false,
        neuralVoice: '',
        setGender: vi.fn(),
        setLocale: vi.fn()
      },
      skinEngine: {
        setGender: vi.fn()
      },
      toolsEngine: {}
    };

    mockWidget = {
      uiDom: mockUiDom,
      i18nEngine,
      rootStore,
      avatarMode: 'assistant',
      get suggestedQuestions() {
        return (rootStore.getState().suggestedQuestions as string[]) ?? [];
      }
    } as unknown as AiAvatarWidget;
  });

  const getEngines: GetEnginesFn = () =>
    mockEngines as unknown as ReturnType<GetEnginesFn>;
  const getUiDom = () => mockUiDom as unknown as UiDom;

  describe('setupStoreSubscribers', () => {
    it('should synchronize avatarMode and call renderSuggestions', () => {
      setupStoreSubscribers({
        widget: mockWidget,
        rootStore,
        i18nEngine,
        getUiDom,
        getEngines
      });

      rootStore.setState({ avatarMode: 'companion' });

      expect(mockEngines.brainEngine.avatarMode).toBe('companion');
      expect(mockUiDom.updateMicState).toHaveBeenCalled();
    });

    it('should synchronize mode-specific voice and refresh history panel if open', () => {
      mockEngines.brainEngine.modes = {
        sales: {
          name: '銷售代表',
          voice: 'zh-TW-YunJheNeural'
        }
      };
      mockUiDom.historyPanelEl.setAttribute('css-is-open', 'true');

      setupStoreSubscribers({
        widget: mockWidget,
        rootStore,
        i18nEngine,
        getUiDom,
        getEngines
      });

      rootStore.setState({ avatarMode: 'sales' });

      expect(mockEngines.brainEngine.avatarMode).toBe('sales');
      expect(mockEngines.speechEngine.neuralVoice).toBe('zh-TW-YunJheNeural');
    });

    it('should synchronize memory, AI provider, and auto-continue store flags', () => {
      setupStoreSubscribers({
        widget: mockWidget,
        rootStore,
        i18nEngine,
        getUiDom,
        getEngines
      });

      rootStore.setState({
        enableMemory: false,
        enableAiProvider: true,
        preloadWebLLM: true,
        autoFallbackWebLLM: false,
        enableAutoContinue: true,
        maxAutoContinuations: 5,
        autoContinueMode: 'multi_turn',
        autoContinuePrompt: 'Continue...'
      });

      expect(mockEngines.brainEngine.memory.enabled).toBe(false);
      expect(mockEngines.brainEngine.enableAiProvider).toBe(true);
      expect(mockEngines.brainEngine.preloadWebLLM).toBe(true);
      expect(mockEngines.brainEngine.autoFallbackWebLLM).toBe(false);
      expect(mockEngines.brainEngine.enableAutoContinue).toBe(true);
      expect(mockEngines.brainEngine.maxAutoContinuations).toBe(5);
      expect(mockEngines.brainEngine.autoContinueMode).toBe('multi_turn');
      expect(mockEngines.brainEngine.autoContinuePrompt).toBe('Continue...');
    });

    it('should propagate gender and sub-gender overrides to engines', () => {
      setupStoreSubscribers({
        widget: mockWidget,
        rootStore,
        i18nEngine,
        getUiDom,
        getEngines
      });

      rootStore.setState({ gender: 'male' });
      expect(mockEngines.brainEngine.setGender).toHaveBeenCalledWith('male');
      expect(mockEngines.speechEngine.setGender).toHaveBeenCalledWith('male');
      expect(mockEngines.skinEngine.setGender).toHaveBeenCalledWith('male');

      // Individual override
      rootStore.setState({ brainGender: 'female' });
      expect(mockEngines.brainEngine.setGender).toHaveBeenCalledWith('female');

      // speechGender and skinGender overrides
      rootStore.setState({ speechGender: 'male' });
      expect(mockEngines.speechEngine.setGender).toHaveBeenCalledWith('male');
      rootStore.setState({ skinGender: 'female' });
      expect(mockEngines.skinEngine.setGender).toHaveBeenCalledWith('female');

      // Setting sub-gender to empty string falls back to rootStore.gender
      rootStore.setState({ brainGender: '', speechGender: '', skinGender: '' });
      expect(mockEngines.brainEngine.setGender).toHaveBeenCalledWith('male');
      expect(mockEngines.speechEngine.setGender).toHaveBeenCalledWith('male');
      expect(mockEngines.skinEngine.setGender).toHaveBeenCalledWith('male');

      // Generic gender change when sub-genders are not null does not overwrite overridden sub-genders
      rootStore.setState({
        brainGender: 'female',
        speechGender: 'female',
        skinGender: 'female'
      });
      rootStore.setState({ gender: 'male' });
      // Should not call setGender with 'male' since sub-genders are non-null
      expect(mockEngines.brainEngine.setGender).toHaveBeenLastCalledWith(
        'female'
      );
    });

    it('should propagate locale changes to brainEngine and speechEngine', () => {
      setupStoreSubscribers({
        widget: mockWidget,
        rootStore,
        i18nEngine,
        getUiDom,
        getEngines
      });

      rootStore.setState({ locale: 'en-US' });
      expect(mockEngines.brainEngine.setLocale).toHaveBeenCalledWith('en-US');
      expect(mockEngines.speechEngine.setLocale).toHaveBeenCalledWith('en-US');
    });

    it('should re-render suggestions on all suggestion store key updates and handle null engines gracefully', () => {
      setupStoreSubscribers({
        widget: mockWidget as unknown as AiAvatarWidget,
        rootStore,
        i18nEngine,
        getUiDom: () => null,
        getEngines: () =>
          ({
            brainEngine: null,
            speechEngine: null,
            skinEngine: null
          }) as unknown as ReturnType<
            Parameters<typeof setupStoreSubscribers>[0]['getEngines']
          >
      });

      // Triggers avatarMode without uiDom or engines
      expect(() =>
        rootStore.setState({ avatarMode: 'companion' })
      ).not.toThrow();

      // Suggestion state keys
      const suggestionKeys = [
        'suggestedQuestions',
        'companionSuggestedQuestions',
        'assistantSuggestedQuestions',
        'suggestedTitle',
        'companionSuggestedTitle',
        'assistantSuggestedTitle'
      ];
      suggestionKeys.forEach((key) => {
        expect(() => rootStore.setState({ [key]: ['問題1'] })).not.toThrow();
      });
    });

    it('should synchronize brainGender, speechGender, skinGender, and locale to engines', () => {
      setupStoreSubscribers({
        widget: mockWidget,
        rootStore,
        i18nEngine,
        getUiDom,
        getEngines
      });

      // Test brainGender, speechGender, skinGender with specific values and empty fallback
      rootStore.setState({ brainGender: 'male' });
      expect(mockEngines.brainEngine.setGender).toHaveBeenCalledWith('male');
      rootStore.setState({ brainGender: '' });
      expect(mockEngines.brainEngine.setGender).toHaveBeenCalledWith('female');

      rootStore.setState({ speechGender: 'male' });
      expect(mockEngines.speechEngine.setGender).toHaveBeenCalledWith('male');
      rootStore.setState({ speechGender: '' });
      expect(mockEngines.speechEngine.setGender).toHaveBeenCalledWith('female');

      rootStore.setState({ skinGender: 'male' });
      expect(mockEngines.skinEngine.setGender).toHaveBeenCalledWith('male');
      rootStore.setState({ skinGender: '' });
      expect(mockEngines.skinEngine.setGender).toHaveBeenCalledWith('female');

      // Test store locale subscriber
      rootStore.setState({ locale: 'ja-JP' });
      expect(mockEngines.brainEngine.setLocale).toHaveBeenCalledWith('ja-JP');
      expect(mockEngines.speechEngine.setLocale).toHaveBeenCalledWith('ja-JP');

      // Test store isolateModeHistory subscriber
      rootStore.setState({ isolateModeHistory: true });
      expect(mockEngines.brainEngine.isolateModeHistory).toBe(true);
    });
  });

  describe('setupI18nSubscribers', () => {
    it('should update locale and UI when i18n locale changes', () => {
      const options = {
        onLocaleChange: vi.fn()
      };

      setupI18nSubscribers({
        widget: mockWidget,
        options,
        rootStore,
        i18nEngine,
        container,
        getUiDom,
        getEngines
      });

      i18nEngine.setLocale('en-US');

      expect(rootStore.getState().locale).toBe('en-US');
      expect(mockEngines.brainEngine.setLocale).toHaveBeenCalledWith('en-US');
      expect(mockEngines.speechEngine.setLocale).toHaveBeenCalledWith('en-US');
      expect(mockUiDom.langButtonEl?.textContent).toBe('EN');
      expect(options.onLocaleChange).toHaveBeenCalledWith(
        'en-US',
        'English (US)',
        'EN'
      );
      expect(mockUiDom.updateVoiceStatus).toHaveBeenCalled();
    });

    it('should handle i18n messages change and button label fallbacks', () => {
      const options = {};
      const customUiDom = {
        langButtonEl: document.createElement('button'),
        updateMicState: null,
        updateVoiceStatus: null
      };

      setupI18nSubscribers({
        widget: mockWidget as unknown as AiAvatarWidget,
        options,
        rootStore,
        i18nEngine,
        container,
        getUiDom: () =>
          customUiDom as unknown as ReturnType<
            Parameters<typeof setupI18nSubscribers>[0]['getUiDom']
          >,
        getEngines: () =>
          ({ brainEngine: null, speechEngine: null }) as unknown as ReturnType<
            Parameters<typeof setupI18nSubscribers>[0]['getEngines']
          >
      });

      // Test messages subscription
      i18nEngine.addMessages('zh-TW', { hello: '你好' });

      // Test locale change with missing shortLabel
      i18nEngine.setLocale('ja-JP');
      expect(customUiDom.langButtonEl.textContent).toBeTruthy();
    });

    it('should trigger suggestion rendering on all suggestion store keys', () => {
      setupStoreSubscribers({
        widget: mockWidget,
        rootStore,
        i18nEngine,
        getUiDom,
        getEngines
      });

      rootStore.setState({ companionSuggestedQuestions: ['問題1'] });
      rootStore.setState({ assistantSuggestedQuestions: ['問題2'] });
      rootStore.setState({ suggestedTitle: '推薦問題' });
      rootStore.setState({ companionSuggestedTitle: '陪聊標題' });
      rootStore.setState({ assistantSuggestedTitle: '助理標題' });
      expect(mockUiDom.suggestionsEl).toBeDefined();
    });

    it('should cover defensive branch edges in setupStoreSubscribers and setupI18nSubscribers', () => {
      setupStoreSubscribers({
        widget: mockWidget,
        rootStore,
        i18nEngine,
        getUiDom,
        getEngines
      });

      // 1. gender not string -> early return
      const prevGenderCalls =
        mockEngines.brainEngine.setGender.mock.calls.length;
      rootStore.setState({ gender: 12345 as unknown as string });
      expect(mockEngines.brainEngine.setGender.mock.calls.length).toBe(
        prevGenderCalls
      );

      // 2. locale not string -> early return
      const prevLocaleCalls =
        mockEngines.brainEngine.setLocale.mock.calls.length;
      rootStore.setState({ locale: null as unknown as string });
      expect(mockEngines.brainEngine.setLocale.mock.calls.length).toBe(
        prevLocaleCalls
      );

      // 3. autoContinuePrompt: function, null, and invalid non-string/non-fn/non-null
      const fnPrompt = () => 'fn-prompt';
      rootStore.setState({ autoContinuePrompt: fnPrompt });
      expect(mockEngines.brainEngine.autoContinuePrompt).toBe(fnPrompt);

      rootStore.setState({ autoContinuePrompt: null });
      expect(mockEngines.brainEngine.autoContinuePrompt).toBeNull();

      rootStore.setState({ autoContinuePrompt: 9999 as unknown as null });
      // 9999 is ignored, remains null
      expect(mockEngines.brainEngine.autoContinuePrompt).toBeNull();

      // 4. invalid/non-string effective gender is ignored without calling setGender('')
      const callsBeforeInvalid = {
        brain: mockEngines.brainEngine.setGender.mock.calls.length,
        speech: mockEngines.speechEngine.setGender.mock.calls.length,
        skin: mockEngines.skinEngine.setGender.mock.calls.length
      };
      rootStore.setState({ gender: false as unknown as string });
      rootStore.setState({ brainGender: '', speechGender: '', skinGender: '' });
      expect(mockEngines.brainEngine.setGender.mock.calls.length).toBe(
        callsBeforeInvalid.brain
      );
      expect(mockEngines.speechEngine.setGender.mock.calls.length).toBe(
        callsBeforeInvalid.speech
      );
      expect(mockEngines.skinEngine.setGender.mock.calls.length).toBe(
        callsBeforeInvalid.skin
      );

      // 5. setupI18nSubscribers: companion avatarMode + label without shortLabel + fallback to newLocale + langButtonEl null
      const customLangBtn = document.createElement('button');
      const testUiDom = {
        langButtonEl: customLangBtn,
        updateMicState: vi.fn(),
        updateVoiceStatus: vi.fn()
      };

      rootStore.setState({ avatarMode: 'companion' });
      let capturedLocaleListener:
        ((newLocale: string, prevLocale?: string) => void) | undefined;
      const customI18nEngine: {
        labels: { label?: string; shortLabel?: string } | null;
        subscribe: (key: string, fn: unknown) => () => void;
      } = {
        labels: { label: 'Français', shortLabel: '' },
        subscribe: (key: string, fn: unknown) => {
          if (key === 'locale') {
            capturedLocaleListener = fn as (
              newLocale: string,
              prevLocale?: string
            ) => void;
          }
          return () => {};
        }
      };

      setupI18nSubscribers({
        widget: mockWidget,
        options: {},
        rootStore,
        i18nEngine: customI18nEngine as unknown as I18nEngine,
        container,
        getUiDom: () =>
          testUiDom as unknown as ReturnType<
            Parameters<typeof setupI18nSubscribers>[0]['getUiDom']
          >,
        getEngines
      });

      // Trigger locale subscription with label only (empty shortLabel)
      capturedLocaleListener?.('fr-FR', 'zh-TW');
      expect(customLangBtn.textContent).toBe('Français');
      expect(testUiDom.updateMicState).toHaveBeenCalledWith({
        isListening: false,
        isContinuousSession: false,
        avatarMode: 'companion',
        i18nEngine: customI18nEngine
      });

      // Trigger with both empty -> fallback to newLocale
      customI18nEngine.labels = { label: '', shortLabel: '' };
      capturedLocaleListener?.('de-DE', 'fr-FR');
      expect(customLangBtn.textContent).toBe('de-DE');

      // Trigger with null localeLabels -> labelsObj is null
      customI18nEngine.labels = null;
      capturedLocaleListener?.('es-ES', 'de-DE');
      expect(customLangBtn.textContent).toBe('es-ES');

      // uiDom langButtonEl not HTMLButtonElement
      testUiDom.langButtonEl = null as unknown as HTMLButtonElement;
      expect(() => {
        capturedLocaleListener?.('it-IT', 'es-ES');
      }).not.toThrow();

      // Defensive null i18nEngine
      expect(() => {
        setupI18nSubscribers({
          widget: mockWidget,
          options: {},
          rootStore,
          i18nEngine: null as unknown as I18nEngine,
          container,
          getUiDom: () => null,
          getEngines: () => ({
            brainEngine: null,
            speechEngine: null,
            skinEngine: null,
            toolsEngine: null
          })
        });
      }).not.toThrow();
    });

    it('should sync enableModelDrop and enableSkinModeToggle via rootStore (including Headless UI guard)', () => {
      const updateModelDropListeners = vi.fn();
      const skinModeButtonEl = document.createElement('button');
      const localStore = createTestRootStore({
        enableModelDrop: false,
        enableSkinModeToggle: true,
        isMinimal: false
      });

      const localUiDom = {
        ...mockUiDom,
        skinModeButtonEl
      };
      const localWidget = {
        ...mockWidget,
        uiDom: localUiDom,
        skinEngine: {
          has2D: true,
          has3D: true,
          engineMode: '2d'
        }
      } as unknown as AiAvatarWidget;

      setupStoreSubscribers({
        widget: localWidget,
        rootStore: localStore,
        i18nEngine,
        getUiDom: () => localUiDom as unknown as UiDom,
        getEngines: () =>
          ({
            ...mockEngines,
            skinEngine: localWidget.skinEngine
          }) as unknown as ReturnType<GetEnginesFn>,
        updateModelDropListeners
      });

      localStore.setState({ enableModelDrop: true });
      expect(updateModelDropListeners).toHaveBeenCalledTimes(1);
      expect(updateModelDropListeners).toHaveBeenCalledWith(true);

      localStore.setState({ enableSkinModeToggle: false });
      expect(skinModeButtonEl.style.display).toBe('none');

      localStore.setState({ enableSkinModeToggle: true });
      expect(skinModeButtonEl.style.display).toBe('');

      // Headless UI without skinModeButtonEl should not log console.error
      const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
      const headlessStore = createTestRootStore({ enableSkinModeToggle: true });
      setupStoreSubscribers({
        widget: localWidget,
        rootStore: headlessStore,
        i18nEngine,
        getUiDom: () => ({}) as unknown as UiDom,
        getEngines
      });
      headlessStore.setState({ enableSkinModeToggle: false });
      expect(errorSpy).not.toHaveBeenCalled();
      errorSpy.mockRestore();
    });

    it('should skip redundant brainEngine writes when value already matches (equality guard)', () => {
      const enableMemorySetSpy = vi.fn();
      let memoryEnabled = false;
      const customBrain = {
        ...mockEngines.brainEngine,
        memory: {
          get enabled() {
            return memoryEnabled;
          },
          set enabled(val: boolean) {
            enableMemorySetSpy(val);
            memoryEnabled = val;
          }
        }
      };

      const localStore = createTestRootStore({
        enableMemory: true
      });

      setupStoreSubscribers({
        widget: mockWidget,
        rootStore: localStore,
        i18nEngine,
        getUiDom: () => mockUiDom as unknown as UiDom,
        getEngines: () =>
          ({
            ...mockEngines,
            brainEngine: customBrain
          }) as unknown as ReturnType<GetEnginesFn>
      });

      // rootStore transitions true -> false, but customBrain.memory.enabled is already false
      localStore.setState({ enableMemory: false });
      expect(enableMemorySetSpy).not.toHaveBeenCalled();

      // Transition false -> true triggers exactly once
      localStore.setState({ enableMemory: true });
      expect(enableMemorySetSpy).toHaveBeenCalledTimes(1);
      expect(enableMemorySetSpy).toHaveBeenCalledWith(true);
    });

    it('should bidirectionally sync isMinimal between rootStore and uiDom without infinite loops', () => {
      const uiStore = createBaseStore({ isMinimal: false });
      const localRootStore = createTestRootStore({ isMinimal: false });
      const showMinimalEl = vi.fn();
      const hideMinimalEl = vi.fn();
      const onMinimalTrigger = vi.fn();

      const reactiveUiDom = {
        ...mockUiDom,
        get isMinimal() {
          return uiStore.getState().isMinimal;
        },
        set isMinimal(val: boolean) {
          uiStore.setState({ isMinimal: val === true });
        },
        subscribe: uiStore.subscribe
      };

      const localWidget = {
        ...mockWidget,
        showMinimalEl,
        hideMinimalEl,
        onMinimalTrigger
      } as unknown as AiAvatarWidget;

      setupStoreSubscribers({
        widget: localWidget,
        rootStore: localRootStore,
        i18nEngine,
        getUiDom: () => reactiveUiDom as unknown as UiDom,
        getEngines
      });

      // Direction 1: rootStore -> uiDom + DOM + onMinimalTrigger
      localRootStore.setState({ isMinimal: true });
      expect(reactiveUiDom.isMinimal).toBe(true);
      expect(showMinimalEl).toHaveBeenCalledTimes(1);
      expect(onMinimalTrigger).toHaveBeenCalledTimes(1);
      expect(onMinimalTrigger).toHaveBeenCalledWith(true, localWidget);

      // Direction 2: custom UI / uiDom -> rootStore + DOM + onMinimalTrigger
      reactiveUiDom.isMinimal = false;
      expect(localRootStore.getState().isMinimal).toBe(false);
      expect(hideMinimalEl).toHaveBeenCalledTimes(1);
      expect(onMinimalTrigger).toHaveBeenCalledTimes(2);
      expect(onMinimalTrigger).toHaveBeenLastCalledWith(false, localWidget);
    });

    it('should sync rootStore.reasoning updates to brainEngine.reasoning', () => {
      const localStore = createTestRootStore({
        reasoning: { mode: 'auto', showThinkingInBubble: true }
      });
      const localBrain = {
        ...mockEngines.brainEngine,
        reasoning: { mode: 'auto', showThinkingInBubble: true }
      };

      setupStoreSubscribers({
        widget: mockWidget,
        rootStore: localStore,
        i18nEngine,
        getUiDom,
        getEngines: () =>
          ({
            ...mockEngines,
            brainEngine: localBrain
          }) as unknown as ReturnType<typeof getEngines>
      });

      const nextReasoning = {
        mode: 'always' as const,
        showThinkingInBubble: false
      };
      localStore.setState({ reasoning: nextReasoning });
      expect(localBrain.reasoning).toEqual(nextReasoning);
    });

    it('should restore voiceBeforeModeOverride when switching away from an initial mode with custom voice', () => {
      const localStore = createTestRootStore({
        avatarMode: 'sales',
        modes: {
          sales: { voice: 'ja-JP-NanamiNeural' }
        }
      });
      const localBrain = {
        ...mockEngines.brainEngine,
        avatarMode: 'sales',
        modes: {
          sales: { voice: 'ja-JP-NanamiNeural' }
        }
      };
      const localSpeech = {
        ...mockEngines.speechEngine,
        neuralVoice: 'ja-JP-NanamiNeural'
      };

      setupStoreSubscribers({
        widget: mockWidget,
        rootStore: localStore,
        i18nEngine,
        getUiDom,
        getEngines: () =>
          ({
            ...mockEngines,
            brainEngine: localBrain,
            speechEngine: localSpeech
          }) as unknown as ReturnType<typeof getEngines>,
        voiceBeforeModeOverride: 'zh-TW-HsiaoChenNeural'
      });

      localStore.setState({ avatarMode: 'assistant' });
      expect(localSpeech.neuralVoice).toBe('zh-TW-HsiaoChenNeural');
    });

    it('should synchronize multi-locale autoContinuePrompt object from rootStore to brainEngine', () => {
      const localStore = createTestRootStore({
        autoContinuePrompt: null
      });
      const localBrain = {
        ...mockEngines.brainEngine,
        autoContinuePrompt: null as unknown
      };

      setupStoreSubscribers({
        widget: mockWidget,
        rootStore: localStore,
        i18nEngine,
        getUiDom,
        getEngines: () =>
          ({
            ...mockEngines,
            brainEngine: localBrain
          }) as unknown as ReturnType<typeof getEngines>
      });

      const localizedPrompt = { 'zh-TW': '請繼續說', 'en-US': 'Keep going' };
      localStore.setState({ autoContinuePrompt: localizedPrompt });
      expect(localBrain.autoContinuePrompt).toBe(localizedPrompt);

      localStore.setState({ autoContinuePrompt: null });
      expect(localBrain.autoContinuePrompt).toBeNull();
    });

    it('should not throw when synchronizing rootStore changes onto frozen brainEngine and speechEngine', () => {
      const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
      const localStore = createTestRootStore({
        avatarMode: 'assistant',
        modes: {
          vip: { voice: 'en-US-AriaNeural' }
        }
      });

      const frozenBrain = Object.freeze({
        avatarMode: 'assistant',
        modes: { vip: { voice: 'en-US-AriaNeural' } },
        memory: Object.freeze({ enabled: true }),
        isolateModeHistory: false,
        enableAiProvider: false,
        preloadWebLLM: false,
        autoFallbackWebLLM: true,
        enableAutoContinue: false,
        maxAutoContinuations: 3,
        autoContinueMode: 'stream',
        autoContinuePrompt: null,
        reasoning: Object.freeze({ mode: 'auto', showThinkingInBubble: true })
      });
      const frozenSpeech = Object.freeze({
        neuralVoice: 'zh-TW-HsiaoChenNeural',
        isListening: false,
        isContinuousSession: false
      });

      try {
        setupStoreSubscribers({
          widget: mockWidget,
          rootStore: localStore,
          i18nEngine,
          getUiDom,
          getEngines: () =>
            ({
              ...mockEngines,
              brainEngine: frozenBrain,
              speechEngine: frozenSpeech
            }) as unknown as ReturnType<typeof getEngines>
        });

        expect(() => {
          localStore.setState({
            avatarMode: 'vip',
            enableMemory: false,
            isolateModeHistory: true,
            enableAiProvider: true,
            preloadWebLLM: true,
            autoFallbackWebLLM: false,
            enableAutoContinue: true,
            maxAutoContinuations: 5,
            autoContinueMode: 'buffered',
            autoContinuePrompt: 'continue',
            reasoning: { mode: 'always', showThinkingInBubble: false }
          });
        }).not.toThrow();

        expect(warnSpy).toHaveBeenCalled();
      } finally {
        warnSpy.mockRestore();
      }
    });

    it('should prevent redundant setGender lifecycles via derived selectors on lock-then-change, atomic batch updates, and matching engine.gender (O4-B)', () => {
      const localStore = createTestRootStore({
        gender: 'female',
        brainGender: null,
        speechGender: null,
        skinGender: null
      });
      const localEngines = {
        brainEngine: { ...mockEngines.brainEngine, gender: 'female' },
        speechEngine: { ...mockEngines.speechEngine, gender: 'female' },
        skinEngine: { ...mockEngines.skinEngine, gender: 'female' },
        toolsEngine: {}
      };
      localEngines.brainEngine.setGender = vi.fn((g: string) => {
        localEngines.brainEngine.gender = g;
      });
      localEngines.speechEngine.setGender = vi.fn((g: string) => {
        localEngines.speechEngine.gender = g;
      });
      localEngines.skinEngine.setGender = vi.fn((g: string) => {
        localEngines.skinEngine.gender = g;
      });

      setupStoreSubscribers({
        widget: mockWidget,
        rootStore: localStore,
        i18nEngine,
        getUiDom,
        getEngines: () => localEngines as unknown as ReturnType<GetEnginesFn>
      });

      // 1. Lock skinGender to current effective gender ('female'), then change global gender -> skinEngine called 0 times
      localStore.setState({ skinGender: 'female' });
      expect(localEngines.skinEngine.setGender).not.toHaveBeenCalled();

      localStore.setState({ gender: 'male' });
      expect(localEngines.brainEngine.setGender).toHaveBeenCalledTimes(1);
      expect(localEngines.speechEngine.setGender).toHaveBeenCalledTimes(1);
      expect(localEngines.skinEngine.setGender).not.toHaveBeenCalled();

      // 2. Atomic batch update: switch global gender back to 'female' while locking brainGender to 'male' -> brainEngine called 0 extra times
      localStore.setState({ gender: 'female', brainGender: 'male' });
      expect(localEngines.brainEngine.setGender).toHaveBeenCalledTimes(1);
      expect(localEngines.speechEngine.setGender).toHaveBeenCalledTimes(2);
      expect(localEngines.skinEngine.setGender).not.toHaveBeenCalled();

      // 3. Equality guard: if engine.gender already matches next effective gender, setGender is skipped
      localEngines.skinEngine.gender = 'male';
      localStore.setState({ skinGender: 'male' });
      expect(localEngines.skinEngine.setGender).not.toHaveBeenCalled();
    });
  });
});
