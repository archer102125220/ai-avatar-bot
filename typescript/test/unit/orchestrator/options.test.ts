import { describe, it, expect, vi } from 'vitest';
import {
  normalizeOptions,
  normalizeReasoningOptions,
  callOptionEvent
} from '@/core/orchestrator/options';
import { initI18nEngine } from '@/core/i18n';
import {
  DEFAULT_AVATAR_MODE,
  GENDER_MAP,
  DEFAULT_GENDER,
  getDefaultNeuralVoice,
  DEFAULT_AUTO_CONTINUE_MODE
} from '@/core/constants';
import type { AvatarBotOptions, CustomEnginesConfig } from '@core';

describe('Orchestrator Options & Configuration', () => {
  describe('callOptionEvent', () => {
    it('should invoke the specified option callback with context and arguments', () => {
      const callback = vi.fn(function (
        this: { name: string },
        a: number,
        b: number
      ) {
        return `${this.name}:${a + b}`;
      });
      const options = { onCustomEvent: callback };
      const context = { name: 'TestContext' };

      const result = callOptionEvent(options, context, 'onCustomEvent', 10, 20);

      expect(callback).toHaveBeenCalledWith(10, 20);
      expect(result).toBe('TestContext:30');
    });

    it('should safely do nothing and return undefined if options is invalid or callback does not exist', () => {
      expect(callOptionEvent(null, {}, 'onTest')).toBeUndefined();
      expect(callOptionEvent({}, {}, 'onMissing')).toBeUndefined();
      expect(
        callOptionEvent({ notAFunc: 123 }, {}, 'notAFunc')
      ).toBeUndefined();
    });
  });

  describe('normalizeOptions', () => {
    it('should throw an error if container is not an HTMLElement', () => {
      expect(() => normalizeOptions({} as unknown as AvatarBotOptions)).toThrow(
        'container must be an HTMLElement'
      );
      expect(() =>
        normalizeOptions({ container: null } as unknown as AvatarBotOptions)
      ).toThrow('container must be an HTMLElement');
      expect(() =>
        normalizeOptions({ container: {} } as unknown as AvatarBotOptions)
      ).toThrow('container must be an HTMLElement');
    });

    it('should throw a TypeError if avatarMode is invalid', () => {
      const container = document.createElement('div');
      expect(() =>
        normalizeOptions({
          container,
          avatarMode:
            'invalid_mode' as unknown as AvatarBotOptions['avatarMode']
        })
      ).toThrowError(/Invalid avatarMode "invalid_mode"/);
    });

    it('should accept custom avatar modes defined in options.modes', () => {
      const container = document.createElement('div');
      const normalized = normalizeOptions({
        container,
        avatarMode: 'doctor',
        modes: {
          doctor: { greeting: '醫生模式' }
        }
      });

      expect(normalized.avatarMode).toBe('doctor');
      expect(normalized.rootStore.getState().avatarMode).toBe('doctor');
    });

    it('should apply defaults for all standard options', () => {
      const container = document.createElement('div');
      const normalized = normalizeOptions({ container });

      expect(normalized.container).toBe(container);
      expect(normalized.avatarMode).toBe(DEFAULT_AVATAR_MODE);
      expect(normalized.gender).toBe(DEFAULT_GENDER);
      expect(normalized.neuralVoice).toBe(
        getDefaultNeuralVoice(DEFAULT_GENDER)
      );
      expect(normalized.isMinimal).toBe(false);
      expect(normalized.enableModelDrop).toBe(false);
      expect(normalized.enableSkinModeToggle).toBe(true);

      const state = normalized.rootStore.getState();
      expect(state.gender).toBe(DEFAULT_GENDER);
      expect(state.brainGender).toBeNull();
      expect(state.speechGender).toBeNull();
      expect(state.skinGender).toBeNull();
      expect(state.avatarMode).toBe(DEFAULT_AVATAR_MODE);
      expect(state.enableMemory).toBe(true);
      expect(state.isolateModeHistory).toBe(false);
      expect(state.enableAiProvider).toBe(false);
      expect(state.preloadWebLLM).toBe(false);
      expect(state.autoFallbackWebLLM).toBe(true);
      expect(state.enableAutoContinue).toBe(false);
      expect(state.maxAutoContinuations).toBe(3);
      expect(state.autoContinueMode).toBe(DEFAULT_AUTO_CONTINUE_MODE);
      expect(state.locale).toBe('zh-TW');
      expect(state.reasoning).toEqual({
        mode: 'auto',
        showThinkingInBubble: true
      });
      expect(normalized.options.reasoning).toEqual({
        mode: 'auto',
        showThinkingInBubble: true
      });
      expect(Object.isFrozen(normalized.options)).toBe(true);
    });

    it('should sanitize and normalize reasoning options correctly', () => {
      const container = document.createElement('div');

      const normCustom = normalizeOptions({
        container,
        reasoning: {
          mode: 'never',
          showThinkingInBubble: false
        }
      });
      expect(normCustom.options.reasoning).toEqual({
        mode: 'never',
        showThinkingInBubble: false
      });
      expect(normCustom.rootStore.getState().reasoning).toEqual({
        mode: 'never',
        showThinkingInBubble: false
      });

      const normInvalid = normalizeOptions({
        container,
        reasoning: {
          mode: 'invalid_mode' as unknown as 'auto',
          showThinkingInBubble: true
        }
      });
      expect(normInvalid.options.reasoning?.mode).toBe('auto');

      const normDirective = normalizeOptions({
        container,
        reasoning: {
          mode: 'always',
          promptDirective: 'Custom directive'
        }
      });
      expect(normDirective.options.reasoning?.promptDirective).toBe(
        'Custom directive'
      );
    });

    it('should sanitize gender and derive default neural voice', () => {
      const container = document.createElement('div');
      const normalizedMale = normalizeOptions({
        container,
        gender: GENDER_MAP.male
      });

      expect(normalizedMale.gender).toBe(GENDER_MAP.male);
      expect(normalizedMale.neuralVoice).toBe(
        getDefaultNeuralVoice(GENDER_MAP.male)
      );

      const normalizedFemale = normalizeOptions({
        container,
        gender: GENDER_MAP.female
      });

      expect(normalizedFemale.gender).toBe(GENDER_MAP.female);
      expect(normalizedFemale.neuralVoice).toBe(
        getDefaultNeuralVoice(GENDER_MAP.female)
      );

      const normalizedCustomVoice = normalizeOptions({
        container,
        gender: GENDER_MAP.male,
        neuralVoice: 'custom-neural-voice'
      });
      expect(normalizedCustomVoice.neuralVoice).toBe('custom-neural-voice');

      const normalizedSpeechGenderAndLocale = normalizeOptions({
        container,
        gender: GENDER_MAP.female,
        speechGender: GENDER_MAP.male,
        locale: 'en-US'
      });
      expect(normalizedSpeechGenderAndLocale.neuralVoice).toBe(
        'en-US-GuyNeural'
      );
    });

    it('should compute isMinimal correctly based on isMinimal and isIframe', () => {
      const container = document.createElement('div');

      const norm1 = normalizeOptions({ container, isMinimal: true });
      expect(norm1.isMinimal).toBe(true);

      const norm2 = normalizeOptions({
        container,
        isMinimal: true,
        isIframe: true
      });
      expect(norm2.isMinimal).toBe(false); // isIframe overrides isMinimal

      const norm3 = normalizeOptions({
        container,
        isMinimal: false,
        isIframe: false
      });
      expect(norm3.isMinimal).toBe(false);
    });

    it('should initialize custom i18n engine if provided as function or object', () => {
      const container = document.createElement('div');

      const customI18nFactory = vi.fn(
        (opts: { locale: string; messages?: Record<string, unknown> }) => ({
          locale: opts.locale,
          messages: {},
          labels: { label: opts.locale, shortLabel: opts.locale },
          t: (k: string) => `custom:${k}`,
          translate: (k: string) => `custom:${k}`,
          addMessages: vi.fn(),
          setLocale: vi.fn(),
          formatParams: (text: string) => text,
          resolveLocalized: (value: unknown) => value,
          subscribe: vi.fn(),
          getState: vi.fn(() => ({
            locale: opts.locale,
            messages: {},
            localeLabels: {}
          })),
          setState: vi.fn()
        })
      );

      const normWithFactory = normalizeOptions({
        container,
        locale: 'en-US',
        localeLabels: {
          'fr-FR': { label: 'Français', shortLabel: 'FR' }
        },
        customEngines: {
          i18n: customI18nFactory as unknown as CustomEnginesConfig['i18n']
        }
      });

      expect(customI18nFactory).toHaveBeenCalledWith(
        {
          locale: 'en-US',
          messages: undefined,
          localeLabels: {
            'fr-FR': { label: 'Français', shortLabel: 'FR' }
          }
        },
        expect.objectContaining({ getWidget: expect.any(Function) })
      );
      expect(normWithFactory.i18nEngine.locale).toBe('en-US');
      expect(normWithFactory.i18nEngine.t('hello')).toBe('custom:hello');

      const customI18nObj = {
        locale: 'ja-JP',
        messages: {},
        labels: { label: '日本語', shortLabel: 'JP' },
        t: (k: string) => `ja:${k}`,
        translate: (k: string) => `ja:${k}`,
        addMessages: vi.fn(),
        setLocale: vi.fn(),
        formatParams: (text: string) => text,
        resolveLocalized: (value: unknown) => value,
        subscribe: vi.fn(),
        getState: vi.fn(() => ({
          locale: 'ja-JP',
          messages: {},
          localeLabels: {}
        })),
        setState: vi.fn()
      };

      const normWithObj = normalizeOptions({
        container,
        customEngines: {
          i18n: customI18nObj as unknown as CustomEnginesConfig['i18n']
        }
      });

      expect(normWithObj.i18nEngine).toBe(customI18nObj);
    });

    it('should safely fallback to default i18nEngine when normalizeOptions receives invalid, throwing, or async customEngines.i18n', () => {
      const container = document.createElement('div');
      const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
      const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});

      try {
        // 1. Invalid partial object missing required I18nEngine contract
        const normInvalid = normalizeOptions({
          container,
          locale: 'en-US',
          customEngines: {
            i18n: {
              locale: 'en-US',
              t: () => 'x'
            } as unknown as CustomEnginesConfig['i18n']
          }
        });
        expect(normInvalid.i18nEngine.locale).toBe('en-US');
        expect(typeof normInvalid.i18nEngine.translate).toBe('function');
        expect(errorSpy).toHaveBeenCalledWith(
          expect.stringContaining('自訂 i18nEngine 驗證失敗')
        );

        // 2. Throwing factory
        const normThrowing = normalizeOptions({
          container,
          locale: 'ja-JP',
          customEngines: {
            i18n: (() => {
              throw new Error('sync i18n boom');
            }) as unknown as CustomEnginesConfig['i18n']
          }
        });
        expect(normThrowing.i18nEngine.locale).toBe('ja-JP');
        expect(typeof normThrowing.i18nEngine.t).toBe('function');
        expect(errorSpy).toHaveBeenCalledWith(
          expect.stringContaining('初始化自訂 i18nEngine 發生錯誤'),
          expect.any(Error),
          expect.stringContaining('退回使用預設引擎')
        );

        // 3. Async factory (returns Promise/thenable) -> warn and fallback cleanly
        const normAsync = normalizeOptions({
          container,
          locale: 'ko-KR',
          customEngines: {
            i18n: (async () => ({
              locale: 'ko-KR'
            })) as unknown as CustomEnginesConfig['i18n']
          }
        });
        expect(normAsync.i18nEngine.locale).toBe('ko-KR');
        expect(typeof normAsync.i18nEngine.t).toBe('function');
        expect(warnSpy).toHaveBeenCalledWith(
          expect.stringContaining('normalizeOptions() is synchronous')
        );
      } finally {
        errorSpy.mockRestore();
        warnSpy.mockRestore();
      }
    });

    it('should resolve enableAiProvider from aiProviderBaseUrl if enableAiProvider is not explicitly boolean', () => {
      const container = document.createElement('div');

      const normWithoutUrl = normalizeOptions({ container });
      expect(normWithoutUrl.rootStore.getState().enableAiProvider).toBe(false);

      const normWithUrl = normalizeOptions({
        container,
        aiProviderBaseUrl: 'https://api.example.com/ai'
      });
      expect(normWithUrl.rootStore.getState().enableAiProvider).toBe(true);

      const normExplicitFalse = normalizeOptions({
        container,
        enableAiProvider: false,
        aiProviderBaseUrl: 'https://api.example.com/ai'
      });
      expect(normExplicitFalse.rootStore.getState().enableAiProvider).toBe(
        false
      );
    });

    it('should configure autoContinue options, autoContinueMode, and custom prompt', () => {
      const container = document.createElement('div');

      const norm = normalizeOptions({
        container,
        enableAutoContinue: true,
        maxAutoContinuations: -1, // invalid -> fallback to default (3)
        autoContinueMode:
          'invalid_mode' as unknown as AvatarBotOptions['autoContinueMode'],
        autoContinuePrompt: '請接續回答'
      });

      const state = norm.rootStore.getState();
      expect(state.enableAutoContinue).toBe(true);
      expect(state.maxAutoContinuations).toBe(3);
      expect(state.autoContinueMode).toBe(DEFAULT_AUTO_CONTINUE_MODE);
      expect(state.autoContinuePrompt).toBe('請接續回答');
    });

    it('should retain customEngines inside rawOptions and initialize custom i18n', () => {
      const container = document.createElement('div');

      const mockBrain = { query: vi.fn() };
      const mockSpeech = { speak: vi.fn() };
      const mockSkin = { render: vi.fn() };
      const mockTools = { execute: vi.fn() };

      const customEngines = {
        brain: vi.fn(() => mockBrain),
        speech: vi.fn(() => mockSpeech),
        skin: vi.fn(() => mockSkin),
        tools: vi.fn(() => mockTools)
      };

      const norm = normalizeOptions({
        container,
        customEngines: customEngines as unknown as CustomEnginesConfig
      });

      expect(norm.options.customEngines).toBe(customEngines);
    });

    it('should test preloadWebLLM, autoFallbackWebLLM, autoContinuePrompt function, and specific component gender overrides', () => {
      const container = document.createElement('div');
      const promptFn = (accum: string) => `繼續：${accum}`;

      const norm = normalizeOptions({
        container,
        preloadWebLLM: true,
        autoFallbackWebLLM: false,
        isolateModeHistory: true,
        autoContinuePrompt: promptFn,
        locale: 'fr-FR',
        localeLabels: {
          'fr-FR': { label: 'Français', shortLabel: 'FR' }
        },
        enableModelDrop: true,
        enableSkinModeToggle: false,
        skinGender: 'male',
        brainGender: 'female',
        speechGender: 'male'
      } as AvatarBotOptions);

      const state = norm.rootStore.getState();
      expect(state.preloadWebLLM).toBe(true);
      expect(state.autoFallbackWebLLM).toBe(false);
      expect(state.isolateModeHistory).toBe(true);
      expect(state.autoContinuePrompt).toBe(promptFn);
      expect(state.locale).toBe('fr-FR');
      expect(norm.i18nEngine.localeLabels['fr-FR']).toEqual({
        label: 'Français',
        shortLabel: 'FR'
      });
      expect(norm.enableModelDrop).toBe(true);
      expect(state.enableModelDrop).toBe(true);
      expect(state.enableSkinModeToggle).toBe(false);
      expect(state.skinGender).toBe('male');
      expect(state.brainGender).toBe('female');
      expect(state.speechGender).toBe('male');
    });

    it('should sanitize aiProviderHeaders in normalized options and never store them in rootStore', () => {
      const container = document.createElement('div');
      const dirtyHeaders: Record<string, unknown> = {
        Authorization: 'Bearer secret-bot-token',
        '  X-Custom-Key  ': 'custom-val',
        '': 'empty-key-dropped',
        InvalidNumber: 12345
      };
      const norm = normalizeOptions({
        container,
        aiProviderHeaders: dirtyHeaders as unknown as Record<string, string>
      });

      // Valid headers sanitized into frozen options snapshot
      expect(norm.options.aiProviderHeaders).toEqual({
        Authorization: 'Bearer secret-bot-token',
        'X-Custom-Key': 'custom-val'
      });
      expect(Object.isFrozen(norm.options)).toBe(true);

      // Security check: rootStore must NOT hold sensitive headers
      const state = norm.rootStore.getState();
      expect(
        (state as Record<string, unknown>).aiProviderHeaders
      ).toBeUndefined();
      expect(JSON.stringify(state)).not.toContain('secret-bot-token');
    });

    it('should initialize rootStore.isMinimal based on isMinimal and isIframe flags', () => {
      const container = document.createElement('div');

      const normDefault = normalizeOptions({ container });
      expect(normDefault.isMinimal).toBe(false);
      expect(normDefault.rootStore.getState().isMinimal).toBe(false);

      const normMinimal = normalizeOptions({ container, isMinimal: true });
      expect(normMinimal.isMinimal).toBe(true);
      expect(normMinimal.rootStore.getState().isMinimal).toBe(true);

      const normIframe = normalizeOptions({
        container,
        isIframe: true,
        isMinimal: true
      });
      expect(normIframe.isMinimal).toBe(false);
      expect(normIframe.rootStore.getState().isMinimal).toBe(false);
    });

    it('should merge and sanitize partial updates in normalizeReasoningOptions', () => {
      const base = normalizeReasoningOptions({
        mode: 'always',
        showThinkingInBubble: false,
        promptDirective: 'Think step by step'
      });
      expect(base).toEqual({
        mode: 'always',
        showThinkingInBubble: false,
        promptDirective: 'Think step by step'
      });

      // Partial mode update preserves showThinkingInBubble and promptDirective
      const merged = normalizeReasoningOptions({ mode: 'never' }, base);
      expect(merged).toEqual({
        mode: 'never',
        showThinkingInBubble: false,
        promptDirective: 'Think step by step'
      });

      // Explicit promptDirective: undefined clears directive while keeping mode
      const cleared = normalizeReasoningOptions(
        { promptDirective: undefined },
        merged
      );
      expect(cleared).toEqual({
        mode: 'never',
        showThinkingInBubble: false
      });
      expect('promptDirective' in cleared).toBe(false);
    });

    it('should prioritize modes[avatarMode].voice over top-level neuralVoice at startup and expose baseNeuralVoice', () => {
      const container = document.createElement('div');
      const norm = normalizeOptions({
        container,
        locale: 'zh-TW',
        neuralVoice: 'zh-TW-HsiaoYuNeural',
        avatarMode: 'sales',
        modes: {
          sales: {
            voice: 'ja-JP-NanamiNeural'
          }
        }
      });

      expect(norm.neuralVoice).toBe('ja-JP-NanamiNeural');
      expect(norm.baseNeuralVoice).toBe('zh-TW-HsiaoYuNeural');

      const normNoModeVoice = normalizeOptions({
        container,
        locale: 'zh-TW',
        avatarMode: 'assistant'
      });
      expect(normNoModeVoice.neuralVoice).toBe(normNoModeVoice.baseNeuralVoice);
    });

    it('should pass lazy { getWidget } context to customEngines.i18n when normalizeOptions runs directly', () => {
      const container = document.createElement('div');
      const customI18nFactory = vi.fn(
        (opts: { locale?: string }, ctx?: { getWidget: () => unknown }) => ({
          locale: opts.locale || 'en-US',
          messages: {},
          labels: { label: 'English', shortLabel: 'EN' },
          t: (k: string) => k,
          translate: (k: string) => k,
          setLocale: vi.fn(),
          addMessages: vi.fn(),
          formatParams: (text: string) => text,
          resolveLocalized: (value: unknown) => value,
          subscribe: vi.fn(() => () => {}),
          getState: vi.fn(() => ({
            locale: opts.locale || 'en-US',
            messages: {},
            localeLabels: {}
          })),
          setState: vi.fn(),
          _ctx: ctx
        })
      );

      normalizeOptions({
        container,
        locale: 'en-US',
        customEngines: {
          i18n: customI18nFactory as unknown as CustomEnginesConfig['i18n']
        }
      });

      expect(customI18nFactory).toHaveBeenCalledTimes(1);
      const passedCtx = customI18nFactory.mock.calls[0][1];
      expect(typeof passedCtx?.getWidget).toBe('function');
      expect(passedCtx?.getWidget()).toBeNull();
    });

    it('should filter unknown keys, freeze options, and warn only in non-production environments', () => {
      const container = document.createElement('div');
      const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
      const prevNodeEnv = process.env.NODE_ENV;

      try {
        process.env.NODE_ENV = 'development';
        const normDev = normalizeOptions({
          container,
          locale: 'en-US',
          unknownTypoOption: 'should-be-dropped',
          anotherExtraKey: 123
        } as unknown as AvatarBotOptions);

        expect(Object.isFrozen(normDev.options)).toBe(true);
        expect(normDev.options.locale).toBe('en-US');
        expect('unknownTypoOption' in normDev.options).toBe(false);
        expect('anotherExtraKey' in normDev.options).toBe(false);
        expect(warnSpy).toHaveBeenCalledTimes(1);
        expect(String(warnSpy.mock.calls[0]?.[0] ?? '')).toContain(
          'unknownTypoOption'
        );
        expect(String(warnSpy.mock.calls[0]?.[0] ?? '')).toContain(
          'anotherExtraKey'
        );

        warnSpy.mockClear();
        process.env.NODE_ENV = 'production';
        const normProd = normalizeOptions({
          container,
          unknownProdKey: true
        } as unknown as AvatarBotOptions);

        expect(Object.isFrozen(normProd.options)).toBe(true);
        expect('unknownProdKey' in normProd.options).toBe(false);
        expect(warnSpy).not.toHaveBeenCalled();
      } finally {
        process.env.NODE_ENV = prevNodeEnv;
        warnSpy.mockRestore();
      }
    });

    it('should preserve multi-locale autoContinuePrompt dictionary and accept dual-engine temperature options without unknown-key warnings', () => {
      const container = document.createElement('div');
      const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
      const prevNodeEnv = process.env.NODE_ENV;
      const localizedPrompt = {
        'zh-TW': '請繼續往下說',
        'en-US': 'Please continue'
      };

      try {
        process.env.NODE_ENV = 'development';
        const norm = normalizeOptions({
          container,
          autoContinuePrompt: localizedPrompt,
          webLlmTemperature: 0.75,
          aiProviderTemperature: false
        });

        expect(norm.rootStore.getState().autoContinuePrompt).toBe(
          localizedPrompt
        );
        expect(norm.options.webLlmTemperature).toBe(0.75);
        expect(norm.options.aiProviderTemperature).toBe(false);
        expect(warnSpy).not.toHaveBeenCalled();

        // Invalid non-record values (e.g., array or number) are rejected to null
        const normInvalid = normalizeOptions({
          container,
          autoContinuePrompt: [
            'bad-array'
          ] as unknown as AvatarBotOptions['autoContinuePrompt']
        });
        expect(normInvalid.rootStore.getState().autoContinuePrompt).toBeNull();
      } finally {
        process.env.NODE_ENV = prevNodeEnv;
        warnSpy.mockRestore();
      }
    });

    it('should validate prebuilt customEngines.brain modes, inherit avatarMode when omitted, and reject invalid brain objects', () => {
      const container = document.createElement('div');
      const validPrebuiltBrain = {
        addChatMessage: vi.fn(),
        updateChatMessage: vi.fn(),
        answerQuestion: vi.fn(),
        getWelcomeText: vi.fn(),
        buildLLMMessages: vi.fn(),
        classifyEmotion: vi.fn(),
        applyEmotionFromText: vi.fn(),
        memory: {},
        llm: {},
        aiProvider: {},
        chatLog: [],
        avatarMode: 'tutor',
        modes: {
          tutor: {
            name: '家教',
            voice: 'zh-TW-YunJheNeural'
          }
        }
      };

      // 1. Inherits prebuilt brain avatarMode and voice when rawOptions.avatarMode is omitted
      const inherited = normalizeOptions({
        container,
        customEngines: {
          brain: validPrebuiltBrain as unknown as CustomEnginesConfig['brain']
        }
      });
      expect(inherited.avatarMode).toBe('tutor');
      expect(inherited.rootStore.getState().avatarMode).toBe('tutor');
      expect(inherited.neuralVoice).toBe('zh-TW-YunJheNeural');

      // 2. Accepts explicit avatarMode defined only on prebuilt brain
      const explicit = normalizeOptions({
        container,
        avatarMode: 'tutor',
        customEngines: {
          brain: {
            ...validPrebuiltBrain,
            avatarMode: 'assistant'
          } as unknown as CustomEnginesConfig['brain']
        }
      });
      expect(explicit.avatarMode).toBe('tutor');
      expect(explicit.neuralVoice).toBe('zh-TW-YunJheNeural');

      // 3. Rejects modes from an invalid prebuilt brain object that fails validateBrainEngine
      expect(() =>
        normalizeOptions({
          container,
          avatarMode: 'fake_mode',
          customEngines: {
            brain: {
              modes: { fake_mode: { name: 'Fake' } }
            } as unknown as CustomEnginesConfig['brain']
          }
        })
      ).toThrowError(/Invalid avatarMode "fake_mode"/);
    });

    it('should accept ttsFetchAudio / ttsPlaybackRate / isMuted without warnings, resolve NeuralVoiceConfig, and sync explicit locale to prebuilt i18n (S5 / O4-A)', () => {
      const container = document.createElement('div');
      const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
      const prevNodeEnv = process.env.NODE_ENV;
      const customFetch = vi.fn(async () => null);
      const prebuiltI18n = initI18nEngine({ locale: 'zh-TW' });

      try {
        process.env.NODE_ENV = 'development';
        const norm = normalizeOptions({
          container,
          locale: 'en-US',
          gender: 'male',
          neuralVoice: {
            'en-US': { female: 'en-f', male: 'en-m' }
          },
          modes: {
            guide: { voice: 'guide-voice' }
          },
          avatarMode: 'guide',
          ttsFetchAudio: customFetch,
          ttsPlaybackRate: 1.3,
          isMuted: true,
          customEngines: {
            i18n: prebuiltI18n
          }
        });

        expect(warnSpy).not.toHaveBeenCalled();
        expect(prebuiltI18n.locale).toBe('en-US');
        expect(norm.rootStore.getState().locale).toBe('en-US');
        expect(norm.baseNeuralVoice).toBe('en-m');
        expect(norm.neuralVoice).toBe('guide-voice');
        expect(norm.options.ttsFetchAudio).toBe(customFetch);
        expect(norm.options.ttsPlaybackRate).toBe(1.3);
        expect(norm.options.isMuted).toBe(true);
      } finally {
        process.env.NODE_ENV = prevNodeEnv;
        warnSpy.mockRestore();
      }
    });
  });
});
