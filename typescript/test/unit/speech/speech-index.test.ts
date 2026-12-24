import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  drainSentences,
  initSpeechEngine,
  initDefaultTTSEngine,
  initDefaultSTTEngine,
  validateSpeechEngine
} from '@/core/speech';
import { createBaseStore } from '@/core/store';
import { GENDER_MAP } from '@/core/constants';
import type { SpeechEngine, TTSEngine } from '@core';

describe('Unit Test: core/speech/index.js (Speech Coordinator)', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  describe('validateSpeechEngine', () => {
    it('should report missing methods and properties for invalid engine', () => {
      expect(validateSpeechEngine(null).isValid).toBe(false);
      expect(validateSpeechEngine(null).missing).toContain('engine instance');

      const result = validateSpeechEngine({});
      expect(result.isValid).toBe(false);
      expect(result.missing).toContain('speak()');
      expect(result.missing).toContain('stopSpeaking()');
      expect(result.missing).toContain('computeMouth()');
      expect(result.missing).toContain('beginSpeech()');
      expect(result.missing).toContain('pushSpeech()');
      expect(result.missing).toContain('endSpeech()');
      expect(result.missing).toContain('setLocale()');
      expect(result.missing).toContain('setGender()');
      expect(result.missing).toContain('isSpeaking');
      expect(result.missing).toContain('isListening');
    });

    it('should pass validation for a valid SpeechEngine implementation', () => {
      const result = validateSpeechEngine({
        speak: vi.fn(),
        stopSpeaking: vi.fn(),
        computeMouth: vi.fn(),
        beginSpeech: vi.fn(),
        pushSpeech: vi.fn(),
        endSpeech: vi.fn(),
        setLocale: vi.fn(),
        setGender: vi.fn(),
        isSpeaking: false,
        isListening: false
      });
      expect(result.isValid).toBe(true);
      expect(result.missing).toEqual([]);
    });
  });

  describe('drainSentences', () => {
    it('should handle null or invalid state', () => {
      expect(
        drainSentences(null as unknown as { sentenceBuffer: string })
      ).toEqual([]);
      expect(
        drainSentences(undefined as unknown as { sentenceBuffer: string })
      ).toEqual([]);
    });

    it('should drain completed sentences ending with Chinese and English punctuation', () => {
      const state = {
        sentenceBuffer:
          '你好呀！今天想聊什麼呢？Hello there. How are you?剩餘未結束'
      };
      const sentences = drainSentences(state, false);

      expect(sentences).toEqual([
        '你好呀！',
        '今天想聊什麼呢？',
        'Hello there.',
        'How are you?'
      ]);
      expect(state.sentenceBuffer).toBe('剩餘未結束');
    });

    it('should split at comma if buffer length >= 40 and comma index >= 12', () => {
      const state = {
        sentenceBuffer:
          '這是一段非常長的句子並且超過了四十個字元的長度，這是逗號後面的後半段文字繼續延長'
      };
      const sentences = drainSentences(state, false);
      expect(sentences.length).toBeGreaterThanOrEqual(1);
    });

    it('should cut at 80 characters if buffer length >= 80 without punctuation', () => {
      const state = { sentenceBuffer: '長'.repeat(85) };
      const sentences = drainSentences(state, false);
      expect(sentences.length).toBeGreaterThanOrEqual(1);
    });

    it('should drain remaining buffer when force is true', () => {
      const state = { sentenceBuffer: '最後一句話' };
      const sentences = drainSentences(state, true);

      expect(sentences).toEqual(['最後一句話']);
      expect(state.sentenceBuffer).toBe('');
    });
  });

  describe('initSpeechEngine - State, Getters, Setters, and Subscriptions', () => {
    it('should initialize with custom options, getters and setters', async () => {
      const onSpeaking = vi.fn();
      const onLanguageChange = vi.fn();
      const onMicStateChange = vi.fn();
      const onVoiceStatusChange = vi.fn();

      const engine: SpeechEngine = await initSpeechEngine({
        gender: GENDER_MAP.male,
        locale: 'zh-TW',
        onSpeaking,
        onLanguageChange,
        onMicStateChange,
        onVoiceStatusChange
      });

      expect(engine.gender).toBe(GENDER_MAP.male);
      engine.setGender(GENDER_MAP.female);
      expect(engine.gender).toBe(GENDER_MAP.female);
      expect(engine.neuralVoice).toBe('zh-TW-HsiaoChenNeural');

      engine.setGender(GENDER_MAP.male);
      expect(engine.gender).toBe(GENDER_MAP.male);
      expect(engine.neuralVoice).toBe('zh-TW-YunJheNeural');

      engine.setLocale('en-US');
      expect(engine.neuralVoice).toBe('en-US-GuyNeural');

      engine.setGender(GENDER_MAP.female);
      expect(engine.neuralVoice).toBe('en-US-JennyNeural');
      engine.setLocale('zh-TW');

      engine.playbackRate = 1.5;
      expect(engine.playbackRate).toBe(1.5);

      engine.playbackRate = 1.25;
      expect(engine.playbackRate).toBe(1.25);

      engine.isMuted = true;
      expect(engine.isMuted).toBe(true);
      engine.isMuted = false;

      engine.neuralVoice = 'zh-TW-HsiaoChenNeural';
      expect(engine.neuralVoice).toBe('zh-TW-HsiaoChenNeural');

      engine.ttsEndpoint = 'https://tts.example.com';
      expect(engine.ttsEndpoint).toBe('https://tts.example.com');

      engine.consecutiveNoSpeechCount = 3;
      expect(engine.consecutiveNoSpeechCount).toBe(3);

      engine.consecutiveNoSpeechCount = 2;
      expect(engine.consecutiveNoSpeechCount).toBe(2);

      engine.isContinuousSession = true;
      expect(engine.isContinuousSession).toBe(true);

      engine.isProcessing = true;
      expect(engine.isProcessing).toBe(true);

      // spokenAudioText data-driven reactivity
      engine.spokenAudioText = '資料驅動語音文字';
      expect(engine.spokenAudioText).toBe('資料驅動語音文字');
      expect(onSpeaking).toHaveBeenCalledWith('資料驅動語音文字');

      // setLocale across 4 languages
      engine.setLocale('en-US');
      expect(engine.locale).toBe('en-US');
      expect(onLanguageChange).toHaveBeenCalledWith(
        'en-US',
        expect.stringContaining('English'),
        'English'
      );

      engine.setLocale('ja-JP');
      expect(engine.locale).toBe('ja-JP');
      expect(onLanguageChange).toHaveBeenCalledWith(
        'ja-JP',
        expect.stringContaining('日本語'),
        '日本語'
      );

      engine.setLocale('ko-KR');
      expect(engine.locale).toBe('ko-KR');
      expect(onLanguageChange).toHaveBeenCalledWith(
        'ko-KR',
        expect.stringContaining('한국어'),
        '한국어'
      );

      engine.setLocale('zh-TW');
      expect(engine.locale).toBe('zh-TW');
      expect(onLanguageChange).toHaveBeenCalledWith(
        'zh-TW',
        expect.stringContaining('繁體中文'),
        '中文'
      );
    });

    it('should support direct gender option and standardized present-tense callbacks', async () => {
      const onSpeakStart = vi.fn();
      const onSpeakEnd = vi.fn();
      const onVoiceStatusChange = vi.fn();
      const onMicStateChange = vi.fn();
      const onLanguageChange = vi.fn();
      const preloadAudioSpy = vi.fn().mockResolvedValue(null);

      const engine = await initSpeechEngine({
        gender: GENDER_MAP.male,
        onSpeakStart,
        onSpeakEnd,
        onVoiceStatusChange,
        onMicStateChange,
        onLanguageChange,
        customEngines: {
          tts: {
            speak: vi.fn(),
            stop: vi.fn(),
            computeMouth: vi.fn(() => 0),
            setGender: vi.fn(),
            setLocale: vi.fn(),
            preloadAudio: preloadAudioSpy,
            playbackRate: 1.0,
            isSpeaking: false,
            isMuted: false,
            locale: 'zh-TW',
            subscribe: vi.fn(() => () => {}),
            getState: vi.fn(() => ({ speakSeq: 1 }) as never),
            setState: vi.fn()
          }
        }
      });

      expect(engine.gender).toBe(GENDER_MAP.male);

      engine.setMic(true);
      expect(onMicStateChange).toHaveBeenCalledWith(true, false);

      engine.setLocale('en-US');
      expect(onLanguageChange).toHaveBeenCalledWith(
        'en-US',
        expect.stringContaining('English'),
        'English'
      );

      engine.interruptForVoice();
      expect(onVoiceStatusChange).toHaveBeenCalled();

      engine.spokenAudioText = '測試新回呼';
      expect(onSpeakStart).toHaveBeenCalledTimes(1);
      expect(onSpeakStart).toHaveBeenCalledWith('測試新回呼');

      (engine as unknown as { _onTTSSpeakEnd: () => void })._onTTSSpeakEnd();
      expect(onSpeakEnd).toHaveBeenCalledTimes(1);

      await engine.preloadAudio('預載語音');
      expect(preloadAudioSpy).toHaveBeenCalledWith('預載語音');
    });

    it('should manage speech streaming flow: beginSpeech -> pushSpeech -> endSpeech -> onUtteranceEnd', async () => {
      const onSpeakEnd = vi.fn();
      const onSpeechWait = vi.fn();

      const engine: SpeechEngine = await initSpeechEngine({
        onSpeakEnd,
        onSpeechWait
      });

      const seq = engine.beginSpeech();
      expect(typeof seq).toBe('number');

      engine.pushSpeech(seq, '測試串流語音播放。');
      engine.endSpeech(seq);
      expect('drainSentences' in engine).toBe(false);
    });

    it('should test stopSpeaking, interruptForVoice, stopVoiceSession, and setMic', async () => {
      const onInterrupt = vi.fn();
      const onVoiceStatusChange = vi.fn();
      const onMicStateChange = vi.fn();

      const engine: SpeechEngine = await initSpeechEngine({
        onInterrupt,
        onVoiceStatusChange,
        onMicStateChange
      });

      engine.speak('正在播放測試語音');
      expect(engine.spokenDisplayText).toBe('正在播放測試語音');

      engine.setMic(true);
      expect(onMicStateChange).toHaveBeenCalledWith(true, false);

      engine.interruptForVoice();
      expect(onInterrupt).toHaveBeenCalled();
      expect(onVoiceStatusChange).toHaveBeenCalledWith(
        false,
        expect.stringContaining('已停止回答'),
        'listening',
        0
      );

      engine.stopVoiceSession('對話手動結束');
      expect(engine.isContinuousSession).toBe(false);
      expect(engine.spokenDisplayText).toBe('對話手動結束');
    });

    it('should support custom STT and TTS engines and validate them', async () => {
      const customTTS = {
        speak: vi.fn(),
        stop: vi.fn(),
        computeMouth: vi.fn(() => 0.5),
        setGender: vi.fn(),
        setLocale: vi.fn(),
        isSpeaking: false,
        isMuted: false
      };

      const customSTT = {
        startListening: vi.fn(),
        stopListening: vi.fn(),
        isListening: false
      };

      const engine: SpeechEngine = await initSpeechEngine({
        customEngines: {
          tts: customTTS as unknown as NonNullable<
            NonNullable<Parameters<typeof initSpeechEngine>[0]>['customEngines']
          >['tts'],
          stt: customSTT as unknown as NonNullable<
            NonNullable<Parameters<typeof initSpeechEngine>[0]>['customEngines']
          >['stt']
        }
      });

      expect(engine.computeMouth()).toBe(0.5);
      engine.startListening();
      expect(customSTT.startListening).toHaveBeenCalled();

      engine.speak('自訂引擎說話');
      expect(customTTS.speak).toHaveBeenCalled();
    });

    it('should fallback to default STT when custom STT engine is invalid or throws', async () => {
      // 1. Invalid custom STT object (missing startListening)
      const invalidSTT = { stopListening: vi.fn() };
      const engine1 = await initSpeechEngine({
        customEngines: {
          stt: invalidSTT as unknown as NonNullable<
            NonNullable<Parameters<typeof initSpeechEngine>[0]>['customEngines']
          >['stt']
        }
      });
      expect(engine1).toBeDefined();

      // 2. Custom STT factory throws error
      const throwingSTTFactory = vi.fn().mockImplementation(() => {
        throw new Error('STT init error');
      });
      const engine2 = await initSpeechEngine({
        customEngines: {
          stt: throwingSTTFactory as unknown as NonNullable<
            NonNullable<Parameters<typeof initSpeechEngine>[0]>['customEngines']
          >['stt']
        }
      });
      expect(engine2).toBeDefined();
    });

    it('should trigger STT internal callbacks: onResult, onMicLevel, onBargeIn, onError, onStatusChange, onNoSpeechAbort', async () => {
      interface CapturedSttOptions {
        onResult: (text: string, isFinal: boolean) => void;
        onMicLevel: (
          volume: number,
          speaking: boolean,
          state: string,
          db: number
        ) => void;
        onBargeIn: () => void;
        onError: (message: string, isPermission: boolean) => void;
        onStatusChange: (isListening: boolean, state: string) => void;
        onNoSpeechAbort: () => void;
        getAssistantActive: () => boolean;
        getSpeechDuration: () => number;
        getContinuousSession: () => boolean;
      }
      let capturedSttOptions: CapturedSttOptions | undefined;
      const customSTT = vi.fn().mockImplementation((opt: unknown) => {
        capturedSttOptions = opt as CapturedSttOptions;
        return {
          startListening: vi.fn(),
          stopListening: vi.fn(),
          isListening: false
        };
      });

      const onUserInput = vi.fn();
      const onVoiceStatusChange = vi.fn();
      const onMicStateChange = vi.fn();

      const engine: SpeechEngine = await initSpeechEngine({
        customEngines: {
          stt: customSTT as unknown as NonNullable<
            NonNullable<Parameters<typeof initSpeechEngine>[0]>['customEngines']
          >['stt']
        },
        onUserInput,
        onVoiceStatusChange,
        onMicStateChange
      });

      expect(capturedSttOptions).toBeDefined();
      const sttOpts = capturedSttOptions as CapturedSttOptions;

      // 1. onResult: non-final vs final
      sttOpts.onResult('正在講話', false);
      expect(engine.spokenDisplayText).toBe('你：正在講話…');
      expect(onVoiceStatusChange).toHaveBeenCalledWith(
        false,
        '正在辨識：正在講話',
        'listening',
        0
      );

      sttOpts.onResult('講完了。', true);
      expect(onUserInput).toHaveBeenCalledWith('講完了。');

      // 2. onMicLevel
      sttOpts.onMicLevel(0.8, true, 'listening', 80);
      expect(onVoiceStatusChange).toHaveBeenCalledWith(
        true,
        undefined,
        'listening',
        80
      );

      // 3. onBargeIn
      engine.speak('正在播放');
      sttOpts.onBargeIn();
      expect(onVoiceStatusChange).toHaveBeenCalledWith(
        false,
        expect.stringContaining('已停止回答'),
        'listening',
        0
      );

      // 4. onError: isNotAllowed = true vs false
      sttOpts.onError('麥克風錯誤', false);
      expect(engine.spokenDisplayText).toBe('麥克風錯誤');

      sttOpts.onError('權限被拒絕', true);
      expect(engine.isContinuousSession).toBe(false);
      expect(engine.spokenDisplayText).toBe('權限被拒絕');

      // 5. onStatusChange
      sttOpts.onStatusChange(true, '聆聽中');
      expect(onMicStateChange).toHaveBeenCalledWith(true, false);
      sttOpts.onStatusChange(false, '思考中');
      expect(onMicStateChange).toHaveBeenCalledWith(false, false);

      // 6. onNoSpeechAbort
      sttOpts.onNoSpeechAbort();
      expect(engine.isContinuousSession).toBe(false);

      // 7. sttOptions getters
      expect(sttOpts.getAssistantActive()).toBe(false);
      engine.isProcessing = true;
      expect(sttOpts.getAssistantActive()).toBe(true);
      engine.isProcessing = false;
      expect(sttOpts.getAssistantActive()).toBe(false);

      engine.assistantSpeechStartedAt = 1;
      expect(sttOpts.getSpeechDuration()).toBeGreaterThanOrEqual(0);
      engine.assistantSpeechStartedAt = 0;
      expect(Math.abs(sttOpts.getSpeechDuration())).toBeLessThan(50);

      engine.isContinuousSession = true;
      expect(sttOpts.getContinuousSession()).toBe(true);

      // 8. onUtteranceEnd with isContinuousSession = true triggers startListening
      engine.isContinuousSession = true;
      const startListeningSpy = vi.spyOn(engine, 'startListening');
      engine.onUtteranceEnd();
      expect(startListeningSpy).toHaveBeenCalled();

      // 9. _onTTSSpeakEnd with spokenDisplayText timeout
      vi.useFakeTimers();
      const onSpokenDisplayTextTimeout = vi.fn();
      const onSpeakEnd = vi.fn();
      const engineWithTimeout = await initSpeechEngine({
        onSpokenDisplayTextTimeout,
        onSpeakEnd
      });
      (
        engineWithTimeout as unknown as { _onTTSSpeakEnd: () => void }
      )._onTTSSpeakEnd();
      expect(onSpeakEnd).toHaveBeenCalled();
      vi.advanceTimersByTime(4000);
      expect(onSpokenDisplayTextTimeout).toHaveBeenCalled();
      vi.useRealTimers();
    });

    it('should fallback to default TTS when custom TTS engine is invalid or throws', async () => {
      // 1. Invalid custom TTS object
      const invalidTTS = { speak: vi.fn() };
      const engine1 = await initSpeechEngine({
        customEngines: {
          tts: invalidTTS as unknown as NonNullable<
            NonNullable<Parameters<typeof initSpeechEngine>[0]>['customEngines']
          >['tts']
        }
      });
      expect(engine1).toBeDefined();

      // 2. Custom TTS factory throws error
      const throwingTTSFactory = vi.fn().mockImplementation(() => {
        throw new Error('TTS init error');
      });
      const engine2 = await initSpeechEngine({
        customEngines: {
          tts: throwingTTSFactory as unknown as NonNullable<
            NonNullable<Parameters<typeof initSpeechEngine>[0]>['customEngines']
          >['tts']
        }
      });
      expect(engine2).toBeDefined();
    });

    it('should trigger visibilitychange background stop when document is hidden', async () => {
      const engine: SpeechEngine = await initSpeechEngine();
      engine.isContinuousSession = true;

      Object.defineProperty(document, 'hidden', {
        value: true,
        writable: true
      });
      document.dispatchEvent(new Event('visibilitychange'));

      expect(engine.isContinuousSession).toBe(false);
      expect(engine.spokenDisplayText).toContain('頁面進入背景');
    });

    it('should test pushSpeech and endSpeech mismatch guard, and sentence buffer updates', async () => {
      const pushSpeechSpy = vi.fn();
      const endSpeechSpy = vi.fn();
      const engine: SpeechEngine = await initSpeechEngine({
        customEngines: {
          tts: {
            speak: vi.fn(),
            stop: vi.fn(),
            computeMouth: vi.fn(() => 0),
            setGender: vi.fn(),
            setLocale: vi.fn(),
            preloadAudio: vi.fn(),
            beginSpeech: vi.fn(() => 10),
            pushSpeech: pushSpeechSpy,
            endSpeech: endSpeechSpy,
            playbackRate: 1.0,
            isSpeaking: false,
            isMuted: false,
            locale: 'zh-TW',
            subscribe: vi.fn(() => () => {}),
            getState: vi.fn(() => ({ speakSeq: 10 }) as never),
            setState: vi.fn()
          }
        }
      });

      // Test beginSpeech and pushSpeech
      const seq = engine.beginSpeech();
      expect(seq).toBe(10);

      // pushSpeech with correct seq
      engine.pushSpeech(seq, '測試文字');
      expect(pushSpeechSpy).toHaveBeenCalledWith(seq, '測試文字', {});

      // pushSpeech with wrong seq -> should ignore
      engine.pushSpeech(seq + 999, '略過文字');
      expect(pushSpeechSpy).toHaveBeenCalledTimes(1);

      // endSpeech with wrong seq -> should ignore
      engine.endSpeech(seq + 999);
      expect(endSpeechSpy).not.toHaveBeenCalled();

      // endSpeech with correct seq -> should forward
      engine.endSpeech(seq);
      expect(endSpeechSpy).toHaveBeenCalledWith(seq);

      // Test drainSentences with sentenceBuffer
      const state1 = { sentenceBuffer: '文字。' };
      drainSentences(state1, false);
      expect(state1.sentenceBuffer).toBe('');

      // Comma index < 12 with length >= 40
      const state2 = { sentenceBuffer: '123,45' + 'a'.repeat(40) };
      const sentences = drainSentences(state2, false);
      expect(sentences).toEqual([]);
    });

    it('should test triggerTap, interruptForVoice, and onUtteranceEnd', async () => {
      vi.useFakeTimers();
      const onTapAvatar = vi.fn();
      const onInterrupt = vi.fn();
      const onVoiceStatusChange = vi.fn();

      const engine: SpeechEngine = await initSpeechEngine({
        onTapAvatar,
        onInterrupt,
        onVoiceStatusChange
      });

      // 1. triggerTap
      engine.triggerTap();
      expect(onTapAvatar).toHaveBeenCalled();

      // 2. interruptForVoice
      engine.isContinuousSession = true;
      engine.interruptForVoice();
      expect(onInterrupt).toHaveBeenCalled();
      expect(onVoiceStatusChange).toHaveBeenCalledWith(
        true,
        expect.any(String),
        'listening',
        0
      );
      vi.advanceTimersByTime(120);

      // 3. onUtteranceEnd
      engine.isContinuousSession = true;
      engine.onUtteranceEnd();
      expect(engine.isProcessing).toBe(false);

      // 4. preloadAudio
      global.fetch = vi.fn().mockResolvedValue({
        ok: true,
        arrayBuffer: async () => new ArrayBuffer(2000)
      });
      engine.preloadAudio('你好');

      vi.useRealTimers();
    });

    it('should handle custom TTS and STT engine validation failures and throwing factories', async () => {
      const consoleErrorSpy = vi
        .spyOn(console, 'error')
        .mockImplementation(() => {});

      // 1. Non-streaming custom TTS engine
      const mockCustomTTS = {
        speak: vi.fn(),
        stop: vi.fn(),
        computeMouth: vi.fn(() => 0),
        setGender: vi.fn(),
        setLocale: vi.fn(),
        isSpeaking: false,
        isMuted: false
      };

      const engine: SpeechEngine = await initSpeechEngine({
        customEngines: {
          tts: mockCustomTTS as unknown as NonNullable<
            NonNullable<Parameters<typeof initSpeechEngine>[0]>['customEngines']
          >['tts']
        }
      });

      const seq = engine.beginSpeech();
      engine.pushSpeech(seq, '一般合成測試');
      expect(mockCustomTTS.speak).toHaveBeenCalledWith('一般合成測試', {});
      engine.endSpeech(seq);
      expect(engine.isProcessing).toBe(false);

      // 2. Invalid custom TTS (missing methods)
      const engineWithInvalidTTS = await initSpeechEngine({
        customEngines: {
          tts: { speak: vi.fn() } as unknown as NonNullable<
            NonNullable<Parameters<typeof initSpeechEngine>[0]>['customEngines']
          >['tts']
        }
      });
      expect(engineWithInvalidTTS).toBeDefined();
      expect(consoleErrorSpy).toHaveBeenCalledWith(
        expect.stringContaining('Custom ttsEngine validation failed')
      );

      // 3. Throwing custom TTS factory
      const engineWithThrowingTTS = await initSpeechEngine({
        customEngines: {
          tts: () => {
            throw new Error('TTS factory exploded');
          }
        }
      });
      expect(engineWithThrowingTTS).toBeDefined();

      // 4. Invalid custom STT (missing methods)
      const engineWithInvalidSTT = await initSpeechEngine({
        customEngines: {
          stt: { start: vi.fn() } as unknown as NonNullable<
            NonNullable<Parameters<typeof initSpeechEngine>[0]>['customEngines']
          >['stt']
        }
      });
      expect(engineWithInvalidSTT).toBeDefined();
      expect(consoleErrorSpy).toHaveBeenCalledWith(
        expect.stringContaining('Custom sttEngine validation failed')
      );

      // 5. Throwing custom STT factory
      const engineWithThrowingSTT = await initSpeechEngine({
        customEngines: {
          stt: () => {
            throw new Error('STT factory exploded');
          }
        }
      });
      expect(engineWithThrowingSTT).toBeDefined();

      consoleErrorSpy.mockRestore();
    });

    it('should test speechEngine lifecycle branches, timers, and getters', async () => {
      vi.useFakeTimers();
      const onSpokenDisplayTextTimeout = vi.fn();
      const onSpeaking = vi.fn();
      const onSpeechWait = vi.fn();
      const onSpeakEnd = vi.fn();

      const engine = await initSpeechEngine({
        onSpokenDisplayTextTimeout,
        onSpeaking,
        onSpeechWait,
        onSpeakEnd
      });

      // 1. spokenAudioState getter (line 442)
      expect(engine.spokenAudioState).toBeDefined();

      // 2. spokenDisplayText timeout when not speaking (lines 188-193)
      engine.spokenDisplayText = '顯示文字逾時測試';
      expect(engine.spokenDisplayText).toBe('顯示文字逾時測試');
      vi.advanceTimersByTime(6000);
      expect(onSpokenDisplayTextTimeout).toHaveBeenCalled();
      expect(engine.spokenDisplayText).toBe('');

      // 3. startListening when isSpeaking or isProcessing is true (line 514)
      const stopSpeakingSpy = vi.spyOn(engine, 'stopSpeaking');
      engine.isProcessing = true;
      engine.startListening();
      expect(stopSpeakingSpy).toHaveBeenCalled();

      // 4. _onTTSSpeakEnd and spokenDisplayTextTimer clear/restart (lines 620-630)
      engine.spokenDisplayText = '朗讀即將結束';
      (engine as unknown as { _onTTSSpeakEnd: () => void })._onTTSSpeakEnd();
      expect(onSpeakEnd).toHaveBeenCalled();
      vi.advanceTimersByTime(4000);
      expect(engine.spokenDisplayText).toBe('');

      vi.useRealTimers();
    });

    it('should independently forward ttsSetting callbacks onSpeakStart, onSpeaking, onSpeakEnd, and onSpeechWait (Mode A)', async () => {
      interface CapturedTtsOptions {
        onSpeakStart?: (t: string) => void;
        onSpeaking?: (t: string) => void;
        onSpeakEnd?: () => void;
        onSpeechWait?: (seq?: number) => void;
      }
      let capturedTtsOptions: CapturedTtsOptions | undefined;

      const onSpeakStart = vi.fn();
      const onSpeaking = vi.fn();
      const onSpeechWait = vi.fn();

      const customTts = (opts: unknown) => {
        capturedTtsOptions = opts as CapturedTtsOptions;
        return {
          speak: vi.fn(),
          stop: vi.fn(),
          computeMouth: vi.fn(() => 0),
          setGender: vi.fn(),
          setLocale: vi.fn(),
          isSpeaking: false,
          isMuted: false
        };
      };

      const engine = await initSpeechEngine({
        onSpeakStart,
        onSpeaking,
        onSpeechWait,
        customEngines: {
          tts: customTts as unknown as NonNullable<
            NonNullable<Parameters<typeof initSpeechEngine>[0]>['customEngines']
          >['tts']
        }
      });

      // Invoke internal callbacks independently
      const ttsOpts = capturedTtsOptions as CapturedTtsOptions;
      ttsOpts?.onSpeakStart?.('第一句音訊');
      expect(onSpeakStart).toHaveBeenCalledTimes(1);
      expect(onSpeakStart).toHaveBeenCalledWith('第一句音訊');
      expect(onSpeaking).not.toHaveBeenCalled();

      ttsOpts?.onSpeaking?.('第一句音訊');
      ttsOpts?.onSpeaking?.('第二句音訊');
      expect(onSpeakStart).toHaveBeenCalledTimes(1);
      expect(onSpeaking).toHaveBeenCalledTimes(2);
      expect(onSpeaking).toHaveBeenNthCalledWith(1, '第一句音訊');
      expect(onSpeaking).toHaveBeenNthCalledWith(2, '第二句音訊');

      // Verify spokenAudioText deduplicates only the first chunk, allowing subsequent chunks to fire onSpeaking
      onSpeakStart.mockClear();
      onSpeaking.mockClear();
      engine.spokenAudioText = '第一句。第二句。';
      expect(onSpeakStart).toHaveBeenCalledTimes(1);
      expect(onSpeaking).toHaveBeenCalledTimes(1);

      ttsOpts?.onSpeakStart?.('第一句。');
      ttsOpts?.onSpeaking?.('第一句。');
      expect(onSpeakStart).toHaveBeenCalledTimes(1);
      expect(onSpeaking).toHaveBeenCalledTimes(1);

      ttsOpts?.onSpeaking?.('第二句。');
      expect(onSpeaking).toHaveBeenCalledTimes(2);
      expect(onSpeaking).toHaveBeenNthCalledWith(2, '第二句。');

      ttsOpts?.onSpeechWait?.(123);
      expect(onSpeechWait).toHaveBeenCalledWith(123);

      expect(() => ttsOpts?.onSpeakEnd?.()).not.toThrow();
    });

    it('should auto-derive neuralVoice in standalone initSpeechEngine() and sync isSpeaking for minimal custom TTS without subscribe', async () => {
      const standaloneEngine = await initSpeechEngine({
        locale: 'ko-KR',
        gender: GENDER_MAP.male
      });
      expect(standaloneEngine.neuralVoice).toBe('ko-KR-InJoonNeural');

      let capturedOpts:
        | { onSpeakStart?: (t?: string) => void; onSpeakEnd?: () => void }
        | undefined;
      const customMinimalTts = (opts: unknown) => {
        capturedOpts = opts as {
          onSpeakStart?: (t?: string) => void;
          onSpeakEnd?: () => void;
        };
        return {
          speak: vi.fn(),
          stop: vi.fn(),
          computeMouth: vi.fn(() => 0),
          setGender: vi.fn(),
          setLocale: vi.fn(),
          isSpeaking: false,
          isMuted: false
        };
      };

      const speechWithMinimalTts = await initSpeechEngine({
        locale: 'en-US',
        gender: GENDER_MAP.female,
        customEngines: {
          tts: customMinimalTts as unknown as NonNullable<
            NonNullable<Parameters<typeof initSpeechEngine>[0]>['customEngines']
          >['tts']
        }
      });

      const speakingHistory: boolean[] = [];
      speechWithMinimalTts.subscribe('isSpeaking', (nextVal) => {
        speakingHistory.push(Boolean(nextVal));
      });

      capturedOpts?.onSpeakStart?.('Hello');
      expect(speechWithMinimalTts.isSpeaking).toBe(true);

      capturedOpts?.onSpeakEnd?.();
      expect(speechWithMinimalTts.isSpeaking).toBe(false);

      capturedOpts?.onSpeakStart?.('Interrupted');
      expect(speechWithMinimalTts.isSpeaking).toBe(true);
      speechWithMinimalTts.stopSpeaking();
      expect(speechWithMinimalTts.isSpeaking).toBe(false);

      expect(speakingHistory).toEqual([true, false, true, false]);
    });

    it('should guard speakSeq against undefined/NaN when customEngines.tts.getState() omits speakSeq', async () => {
      const customTtsWithoutSpeakSeq = {
        speak: vi.fn(),
        stop: vi.fn(),
        computeMouth: vi.fn(() => 0),
        setGender: vi.fn(),
        setLocale: vi.fn(),
        isSpeaking: false,
        isMuted: false,
        getState: vi.fn(() => ({}))
      };

      const speechEngine = await initSpeechEngine({
        locale: 'zh-TW',
        gender: GENDER_MAP.female,
        customEngines: {
          tts: customTtsWithoutSpeakSeq as unknown as NonNullable<
            NonNullable<Parameters<typeof initSpeechEngine>[0]>['customEngines']
          >['tts']
        }
      });

      const initialSeq = speechEngine.speakSeq;
      expect(Number.isFinite(initialSeq)).toBe(true);

      speechEngine.speak('測試語音序號保護');
      expect(typeof speechEngine.speakSeq).toBe('number');
      expect(Number.isFinite(speechEngine.speakSeq)).toBe(true);

      const streamId = speechEngine.beginSpeech();
      expect(typeof streamId).toBe('number');
      expect(Number.isFinite(streamId)).toBe(true);
      expect(streamId).toBeGreaterThan(initialSeq);

      speechEngine.pushSpeech(streamId, '第一句。');
      expect(customTtsWithoutSpeakSeq.speak).toHaveBeenCalledWith(
        '第一句。',
        {}
      );
    });

    it('should protect frozen customEngines.tts/stt writes, tolerate undefined getState(), sync isListening to store, and catch async startListening rejection', async () => {
      const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
      const captured: {
        sttOptions: {
          onStatusChange?: (
            isListening: boolean,
            statusMessage?: string
          ) => void;
        } | null;
        listeningListener: ((val: boolean) => void) | null;
      } = {
        sttOptions: null,
        listeningListener: null
      };

      const frozenTts = Object.freeze({
        speak: vi.fn(),
        stop: vi.fn(),
        computeMouth: vi.fn(() => 0.25),
        setGender: vi.fn(),
        setLocale: vi.fn(),
        isSpeaking: false,
        isMuted: false,
        playbackRate: 1.0,
        getState: vi.fn(() => undefined)
      });

      const frozenStt = Object.freeze({
        isListening: false,
        consecutiveNoSpeechCount: 0,
        startListening: vi.fn(() => Promise.reject(new Error('Mic denied'))),
        stopListening: vi.fn(),
        subscribe: vi.fn((key: string, cb: (val: boolean) => void) => {
          if (key === 'isListening') {
            captured.listeningListener = cb;
          }
          return () => {};
        })
      });

      try {
        const speechEngine = await initSpeechEngine({
          locale: 'zh-TW',
          gender: GENDER_MAP.female,
          customEngines: {
            tts: frozenTts as unknown as NonNullable<
              NonNullable<
                Parameters<typeof initSpeechEngine>[0]
              >['customEngines']
            >['tts'],
            stt: ((opts: unknown) => {
              captured.sttOptions = opts as typeof captured.sttOptions;
              return frozenStt;
            }) as unknown as NonNullable<
              NonNullable<
                Parameters<typeof initSpeechEngine>[0]
              >['customEngines']
            >['stt']
          }
        });

        // P2 + T2: frozen tts/stt writes & undefined getState() must not throw
        expect(() => {
          speechEngine.isMuted = true;
          speechEngine.playbackRate = 1.4;
          speechEngine.neuralVoice = 'en-US-JennyNeural';
          speechEngine.consecutiveNoSpeechCount = 3;
        }).not.toThrow();
        expect(warnSpy).toHaveBeenCalled();

        // T1: speechEngine.store isListening syncs from both onStatusChange and sttEngine.subscribe('isListening')
        const listeningEvents: boolean[] = [];
        speechEngine.subscribe('isListening', (val) => {
          listeningEvents.push(Boolean(val));
        });

        captured.sttOptions?.onStatusChange?.(true, 'listening');
        expect(speechEngine.getState().isListening).toBe(true);

        captured.listeningListener?.(false);
        expect(speechEngine.getState().isListening).toBe(false);
        expect(listeningEvents).toEqual([true, false]);

        // T3: async sttEngine.startListening() rejection is caught cleanly
        captured.sttOptions?.onStatusChange?.(true, 'listening');
        expect(speechEngine.getState().isListening).toBe(true);

        speechEngine.startListening();
        await Promise.resolve();
        await Promise.resolve();

        expect(speechEngine.getState().isListening).toBe(false);
        expect(warnSpy).toHaveBeenCalledWith(
          '[AvatarBot] sttEngine.startListening failed:',
          expect.any(Error)
        );
      } finally {
        warnSpy.mockRestore();
      }
    });

    it('should sync ttsEndpoint to ttsEngine (S2), update assistantSpeechStartedAt on streaming start (S3), forward initial TTS options (S5), and expose readonly ttsEngine/sttEngine (S6-3)', async () => {
      const ttsSetStateSpy = vi.fn();
      const capturedSpeaking: { cb: ((val: boolean) => void) | null } = {
        cb: null
      };
      let capturedTtsOpts: Record<string, unknown> | undefined;
      const customFetchAudio = vi.fn(async () => null);

      const speechEngine = await initSpeechEngine({
        ttsEndpoint: '',
        isMuted: true,
        playbackRate: 1.35,
        ttsFetchAudio: customFetchAudio,
        neuralVoice: { 'zh-TW': { female: 'tw-f', male: 'tw-m' } },
        customEngines: {
          tts: (opts) => {
            capturedTtsOpts = opts as Record<string, unknown>;
            return {
              speak: vi.fn(),
              stop: vi.fn(),
              computeMouth: vi.fn(() => 0),
              setGender: vi.fn(),
              setLocale: vi.fn(),
              isSpeaking: false,
              isMuted: true,
              playbackRate: 1.35,
              locale: 'zh-TW',
              getState: vi.fn(
                () =>
                  ({
                    ttsEndpoint: '',
                    neuralVoice: 'tw-f',
                    speakSeq: 1
                  }) as never
              ),
              setState: ttsSetStateSpy,
              subscribe: vi.fn((key: string, cb: (val: boolean) => void) => {
                if (key === 'isSpeaking') {
                  capturedSpeaking.cb = cb;
                }
                return () => {};
              })
            } as unknown as TTSEngine;
          }
        }
      });

      // S5: explicit empty ttsEndpoint, isMuted, playbackRate, ttsFetchAudio, and JSON neuralVoice forwarded
      expect(speechEngine.ttsEndpoint).toBe('');
      expect(speechEngine.isMuted).toBe(true);
      expect(speechEngine.playbackRate).toBe(1.35);
      expect(speechEngine.neuralVoice).toBe('tw-f');
      expect(capturedTtsOpts?.fetchAudio).toBe(customFetchAudio);
      expect(capturedTtsOpts?.neuralVoice).toEqual({
        'zh-TW': { female: 'tw-f', male: 'tw-m' }
      });

      // S6-3: readonly sub-engine exposure
      expect(speechEngine.ttsEngine).toBeDefined();
      expect(speechEngine.sttEngine).toBeDefined();

      // S2: dynamic ttsEndpoint forwarded to ttsEngine.setState
      speechEngine.ttsEndpoint = 'https://new-tts.example.com/api';
      expect(ttsSetStateSpy).toHaveBeenCalledWith({
        ttsEndpoint: 'https://new-tts.example.com/api'
      });

      // S3: assistantSpeechStartedAt updated on ttsEngine isSpeaking false -> true
      expect(speechEngine.assistantSpeechStartedAt).toBe(0);
      capturedSpeaking.cb?.(true);
      expect(speechEngine.assistantSpeechStartedAt).toBeGreaterThan(0);

      // N3: drainSentences ignores legacy { buf } without sentenceBuffer
      expect(
        drainSentences({ buf: '舊欄位。' } as unknown as {
          sentenceBuffer: string;
        })
      ).toEqual([]);
    });

    it('should reverse-sync prebuilt TTS/STT state (S6-1), auto-chain callbacks without double-wrapping on remount (S6-2), and provide minimal TTS speaking-end fallback', async () => {
      // 1. Prebuilt initDefaultTTSEngine & initDefaultSTTEngine
      const userTtsEnd = vi.fn();
      const prebuiltTts = initDefaultTTSEngine({
        locale: 'en-US',
        gender: GENDER_MAP.male,
        ttsEndpoint: 'https://prebuilt.tts/api',
        isMuted: true,
        playbackRate: 1.4,
        onSpeakEnd: userTtsEnd
      });
      const setLocaleSpy = vi.spyOn(prebuiltTts, 'setLocale');
      const setGenderSpy = vi.spyOn(prebuiltTts, 'setGender');

      const userSttResult = vi.fn();
      const prebuiltStt = initDefaultSTTEngine({
        locale: 'en-US',
        onResult: userSttResult
      });

      const coordEnd1 = vi.fn();
      const coordInput1 = vi.fn();
      const speech1 = await initSpeechEngine({
        customEngines: { tts: prebuiltTts, stt: prebuiltStt },
        onSpeakEnd: coordEnd1,
        onUserInput: coordInput1
      });

      // S6-1: reverse synced without mutating prebuilt TTS setLocale/setGender
      expect(speech1.locale).toBe('en-US');
      expect(speech1.gender).toBe(GENDER_MAP.male);
      expect(speech1.isMuted).toBe(true);
      expect(speech1.playbackRate).toBe(1.4);
      expect(speech1.ttsEndpoint).toBe('https://prebuilt.tts/api');
      expect(speech1.neuralVoice).toBe('en-US-GuyNeural');
      expect(setLocaleSpy).not.toHaveBeenCalled();
      expect(setGenderSpy).not.toHaveBeenCalled();
      expect(speech1.ttsEngine).toBe(prebuiltTts);
      expect(speech1.sttEngine).toBe(prebuiltStt);

      // S6-2: auto-chained TTS & STT callbacks + auto-wired STT query getters
      prebuiltTts.speak('Muted triggers chained onSpeakEnd');
      expect(userTtsEnd).toHaveBeenCalledTimes(1);
      expect(coordEnd1).toHaveBeenCalledTimes(1);

      prebuiltStt.onResult?.('hello world', true, false);
      expect(userSttResult).toHaveBeenCalledTimes(1);
      expect(coordInput1).toHaveBeenCalledWith('hello world');

      speech1.isContinuousSession = true;
      expect(prebuiltStt.getContinuousSession?.()).toBe(true);

      // SPA remount reusing the SAME prebuiltTts & prebuiltStt: WeakMap prevents double-wrapping & updates STT getters
      const coordEnd2 = vi.fn();
      const coordInput2 = vi.fn();
      const speech2 = await initSpeechEngine({
        isMuted: true,
        playbackRate: 1.2,
        customEngines: { tts: prebuiltTts, stt: prebuiltStt },
        onSpeakEnd: coordEnd2,
        onUserInput: coordInput2
      });

      expect(speech2.playbackRate).toBe(1.2);
      expect(prebuiltTts.playbackRate).toBe(1.2);

      userTtsEnd.mockClear();
      userSttResult.mockClear();
      coordEnd1.mockClear();
      coordInput1.mockClear();

      prebuiltTts.speak('Second mount');
      expect(userTtsEnd).toHaveBeenCalledTimes(1);
      expect(coordEnd1).not.toHaveBeenCalled();
      expect(coordEnd2).toHaveBeenCalledTimes(1);

      prebuiltStt.onResult?.('second mount text', true, false);
      expect(userSttResult).toHaveBeenCalledTimes(1);
      expect(coordInput1).not.toHaveBeenCalled();
      expect(coordInput2).toHaveBeenCalledWith('second mount text');

      speech2.isContinuousSession = false;
      expect(prebuiltStt.getContinuousSession?.()).toBe(false);

      // 2. Minimal third-party prebuilt TTS without onSpeakEnd property uses subscribe('isSpeaking') fallback
      const minimalStore = createBaseStore({
        isSpeaking: false,
        speechQueue: [] as unknown[],
        speechEnded: true
      });
      const minimalTts: TTSEngine = {
        subscribe: minimalStore.subscribe as unknown as TTSEngine['subscribe'],
        getState: minimalStore.getState as unknown as TTSEngine['getState'],
        setState: minimalStore.setState as unknown as TTSEngine['setState'],
        get isSpeaking() {
          return minimalStore.getState().isSpeaking;
        },
        isMuted: false,
        locale: 'zh-TW',
        playbackRate: 1.0,
        speak: vi.fn(),
        stop: vi.fn(() => {
          minimalStore.setState({ isSpeaking: false });
        }),
        computeMouth: vi.fn(() => 0),
        setGender: vi.fn(),
        setLocale: vi.fn()
      };

      const minimalEndSpy = vi.fn();
      const speechMinimal = await initSpeechEngine({
        customEngines: { tts: minimalTts },
        onSpeakEnd: minimalEndSpy
      });

      // Natural true -> false triggers fallback _onTTSSpeakEnd
      minimalStore.setState({ isSpeaking: true });
      minimalStore.setState({ isSpeaking: false });
      expect(minimalEndSpy).toHaveBeenCalledTimes(1);

      // Explicit stopSpeaking() must NOT fire fallback _onTTSSpeakEnd
      minimalStore.setState({ isSpeaking: true });
      speechMinimal.stopSpeaking();
      expect(minimalEndSpy).toHaveBeenCalledTimes(1);
    });
  });
});
