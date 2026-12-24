import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  validateTTSEngine,
  loadVoice,
  splitSentences,
  localeVoice,
  resolveNeuralVoice,
  initDefaultTTSEngine
} from '@/core/speech/tts';
import { GENDER_MAP } from '@/core/constants';
import type { TTSEngine } from '@core';

describe('Unit Test: core/speech/tts.js', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  describe('validateTTSEngine', () => {
    it('should report missing methods when invalid or non-object engine is passed', () => {
      expect(validateTTSEngine(null).isValid).toBe(false);
      expect(validateTTSEngine(null).missing).toContain('engine instance');

      const result = validateTTSEngine({});
      expect(result.isValid).toBe(false);
      expect(result.missing).toContain('speak()');
      expect(result.missing).toContain('stop()');
      expect(result.missing).toContain('computeMouth()');
      expect(result.missing).toContain('setGender()');
      expect(result.missing).toContain('setLocale()');
      expect(result.missing).toContain('isSpeaking');
      expect(result.missing).toContain('isMuted');
    });

    it('should pass validation for valid engine implementation', () => {
      const engine = {
        speak: vi.fn(),
        stop: vi.fn(),
        computeMouth: vi.fn(),
        setGender: vi.fn(),
        setLocale: vi.fn(),
        isSpeaking: false,
        isMuted: false
      };
      const result = validateTTSEngine(engine);
      expect(result.isValid).toBe(true);
      expect(result.missing).toEqual([]);
    });
  });

  describe('splitSentences', () => {
    it('should split text into sentences by punctuation marks', () => {
      const text = '你好！我是虛擬人。很高興認識你？今天天氣真好～';
      const sentences = splitSentences(text);

      expect(sentences).toEqual([
        '你好！',
        '我是虛擬人。',
        '很高興認識你？',
        '今天天氣真好～'
      ]);
    });

    it('should split long sentences exceeding 80 characters with comma', () => {
      const longTextWithComma =
        '這是一段非常非常非常長的一段測試用文本用來測試切分機制'.repeat(2) +
        '，' +
        '而後半段依然是非常非常長的一段文字必須要在逗號處切開'.repeat(2);
      const sentences = splitSentences(longTextWithComma);
      expect(sentences.length).toBeGreaterThan(1);
    });

    it('should split long sentences exceeding 80 characters without comma', () => {
      const longTextNoComma = '測試'.repeat(50);
      const sentences = splitSentences(longTextNoComma);
      expect(sentences.length).toBeGreaterThan(1);
    });

    it('should merge very short sentence fragments (< 3 chars)', () => {
      const shortFragments = '好。的。沒問題！';
      const sentences = splitSentences(shortFragments);
      expect(sentences.length).toBeLessThanOrEqual(2);
    });

    it('should merge when sentence count exceeds 10', () => {
      const manySentences = Array.from(
        { length: 15 },
        (_, i) => `第${i}句。`
      ).join('');
      const sentences = splitSentences(manySentences);
      expect(sentences.length).toBeLessThanOrEqual(10);
    });

    it('should return whole text if no punctuation exists', () => {
      expect(splitSentences('這是一段沒有標點符號的文字')).toEqual([
        '這是一段沒有標點符號的文字'
      ]);
      expect(splitSentences('')).toEqual([]);
      expect(splitSentences(null as unknown as string)).toEqual([]);
    });
  });

  describe('localeVoice', () => {
    it('should return correct default neural voices for each supported locale and gender', () => {
      // Female (default)
      expect(localeVoice('en-US')).toBe('en-US-JennyNeural');
      expect(localeVoice('ja-JP')).toBe('ja-JP-NanamiNeural');
      expect(localeVoice('ko-KR')).toBe('ko-KR-SunHiNeural');
      expect(localeVoice('zh-TW')).toBe('zh-TW-HsiaoChenNeural');
      expect(localeVoice('')).toBe('zh-TW-HsiaoChenNeural');

      // Male
      expect(localeVoice('en-US', GENDER_MAP.male)).toBe('en-US-GuyNeural');
      expect(localeVoice('ja-JP', GENDER_MAP.male)).toBe('ja-JP-KeitaNeural');
      expect(localeVoice('ko-KR', GENDER_MAP.male)).toBe('ko-KR-InJoonNeural');
      expect(localeVoice('zh-TW', GENDER_MAP.male)).toBe('zh-TW-YunJheNeural');
      expect(localeVoice('', GENDER_MAP.male)).toBe('zh-TW-YunJheNeural');
    });
  });

  describe('loadVoice', () => {
    it('should return null when speechSynthesis is not supported', () => {
      const origSpeech = window.speechSynthesis;
      Reflect.deleteProperty(window, 'speechSynthesis');
      expect(loadVoice('female', 'zh-TW')).toBeNull();
      Object.defineProperty(window, 'speechSynthesis', {
        value: origSpeech,
        configurable: true,
        writable: true
      });
    });

    it('should match en-US male and female voices', () => {
      const mockVoices = [
        {
          name: 'Microsoft Guy Online (Natural) - English (United States)',
          lang: 'en-US'
        },
        {
          name: 'Microsoft Jenny Online (Natural) - English (United States)',
          lang: 'en-US'
        }
      ];
      vi.spyOn(speechSynthesis, 'getVoices').mockReturnValue(
        mockVoices as unknown as SpeechSynthesisVoice[]
      );

      const maleVoice = loadVoice(GENDER_MAP.male, 'en-US');
      expect(maleVoice?.name).toContain('Guy');

      const femaleVoice = loadVoice(GENDER_MAP.female, 'en-US');
      expect(femaleVoice?.name).toContain('Jenny');
    });

    it('should match ja-JP male and female voices', () => {
      const mockVoices = [
        {
          name: 'Microsoft Keita Online (Natural) - Japanese (Japan)',
          lang: 'ja-JP'
        },
        {
          name: 'Microsoft Nanami Online (Natural) - Japanese (Japan)',
          lang: 'ja-JP'
        }
      ];
      vi.spyOn(speechSynthesis, 'getVoices').mockReturnValue(
        mockVoices as unknown as SpeechSynthesisVoice[]
      );

      const maleVoice = loadVoice(GENDER_MAP.male, 'ja-JP');
      expect(maleVoice?.name).toContain('Keita');

      const femaleVoice = loadVoice(GENDER_MAP.female, 'ja-JP');
      expect(femaleVoice?.name).toContain('Nanami');
    });

    it('should match ko-KR male and female voices', () => {
      const mockVoices = [
        {
          name: 'Microsoft InJoon Online (Natural) - Korean (Korea)',
          lang: 'ko-KR'
        },
        {
          name: 'Microsoft SunHi Online (Natural) - Korean (Korea)',
          lang: 'ko-KR'
        }
      ];
      vi.spyOn(speechSynthesis, 'getVoices').mockReturnValue(
        mockVoices as unknown as SpeechSynthesisVoice[]
      );

      const maleVoice = loadVoice(GENDER_MAP.male, 'ko-KR');
      expect(maleVoice?.name).toContain('InJoon');

      const femaleVoice = loadVoice(GENDER_MAP.female, 'ko-KR');
      expect(femaleVoice?.name).toContain('SunHi');
    });

    it('should match zh-TW male and female voices', () => {
      const mockVoices = [
        {
          name: 'Microsoft YunJhe Online (Natural) - Chinese (Taiwan)',
          lang: 'zh-TW'
        },
        {
          name: 'Microsoft HsiaoChen Online (Natural) - Chinese (Taiwan)',
          lang: 'zh-TW'
        }
      ];
      vi.spyOn(speechSynthesis, 'getVoices').mockReturnValue(
        mockVoices as unknown as SpeechSynthesisVoice[]
      );

      const maleVoice = loadVoice(GENDER_MAP.male, 'zh-TW');
      expect(maleVoice?.name).toContain('YunJhe');

      const femaleVoice = loadVoice(GENDER_MAP.female, 'zh-TW');
      expect(femaleVoice?.name).toContain('HsiaoChen');
    });

    it('should fallback to simplified Chinese male voice (e.g. Liang on macOS/iOS) when traditional male voice is unavailable', () => {
      const mockVoices = [
        {
          name: 'Mei-Jia',
          lang: 'zh-TW'
        },
        {
          name: 'Liang',
          lang: 'zh-CN'
        }
      ];
      vi.spyOn(speechSynthesis, 'getVoices').mockReturnValue(
        mockVoices as unknown as SpeechSynthesisVoice[]
      );

      const maleVoice = loadVoice(GENDER_MAP.male, 'zh-TW');
      expect(maleVoice?.name).toBe('Liang');

      const femaleVoice = loadVoice(GENDER_MAP.female, 'zh-TW');
      expect(femaleVoice?.name).toBe('Mei-Jia');
    });

    it('should match Google voice on Android or mobile when only Google voices are available', () => {
      const mockVoices = [
        {
          name: 'Google 國語（台灣）',
          lang: 'zh-TW'
        }
      ];
      vi.spyOn(speechSynthesis, 'getVoices').mockReturnValue(
        mockVoices as unknown as SpeechSynthesisVoice[]
      );

      const voice = loadVoice(GENDER_MAP.female, 'zh-TW');
      expect(voice?.name).toContain('Google');
    });
  });

  describe('initDefaultTTSEngine', () => {
    it('should handle isMuted and playbackRate getters and setters', () => {
      const tts: TTSEngine = initDefaultTTSEngine();
      expect(tts.isMuted).toBe(false);

      tts.isMuted = true;
      expect(tts.isMuted).toBe(true);

      expect(tts.playbackRate).toBe(1.0);

      tts.playbackRate = 1.25;
      expect(tts.playbackRate).toBe(1.25);

      tts.playbackRate = 1.5;
      expect(tts.playbackRate).toBe(1.5);

      // invalid rate guard
      tts.playbackRate = -0.5;
      expect(tts.playbackRate).toBe(1.0);
    });

    it('should early return and trigger onSpeakEnd when isMuted is true in speak()', () => {
      const onSpeakEnd = vi.fn();
      const tts: TTSEngine = initDefaultTTSEngine({ onSpeakEnd });
      tts.isMuted = true;

      tts.speak('這句不會播放');
      expect(onSpeakEnd).toHaveBeenCalled();
    });

    it('should manage beginSpeech, pushSpeech, and endSpeech queue transitions', () => {
      const onSpeechWait = vi.fn();
      const onSpeakEnd = vi.fn();
      const tts: TTSEngine = initDefaultTTSEngine({ onSpeechWait, onSpeakEnd });

      const seq = tts.beginSpeech?.() ?? 1;
      expect(seq).toBeGreaterThan(0);

      // push with wrong seq or empty string
      tts.pushSpeech?.(seq + 99, '無視');
      tts.pushSpeech?.(seq, '   ');

      // push valid text
      tts.pushSpeech?.(seq, '第一句。');
      tts.endSpeech?.(seq);
    });

    it('should compute smooth mouth openness in different speaking states', () => {
      const tts: TTSEngine = initDefaultTTSEngine();

      // State 1: isSpeaking = false (closing mouth)
      tts.setState({ isSpeaking: false, mouthValue: 0.5 });
      const val1 = tts.computeMouth();
      expect(val1).toBeLessThan(0.5);

      // State 2: isSpeaking = true, useAudioMouth = false (browser rhythm simulation)
      tts.setState({
        isSpeaking: true,
        useAudioMouth: false,
        mouthTarget: 0.8,
        mouthValue: 0.2
      });
      const val2 = tts.computeMouth();
      expect(val2).toBeGreaterThanOrEqual(0);

      // State 3: isSpeaking = true, useAudioMouth = true (audio responsive)
      tts.setState({
        isSpeaking: true,
        useAudioMouth: true,
        audioMouth: 0.9,
        mouthValue: 0.3
      });
      const val3 = tts.computeMouth();
      expect(val3).toBeGreaterThan(0.3);

      tts.setState({
        isSpeaking: true,
        useAudioMouth: true,
        audioMouth: 0.1,
        mouthValue: 0.5
      });
      const val4 = tts.computeMouth();
      expect(val4).toBeLessThan(0.5);
    });

    it('should stop active playback and clear state in stop()', () => {
      const tts: TTSEngine = initDefaultTTSEngine();
      tts.setState({
        isSpeaking: true,
        speechQueue: [
          { text: '測試', prefetchPromise: null, error: null, instant: false }
        ],
        audioMouth: 0.8,
        mouthValue: 0.8
      });

      tts.stop();

      expect(tts.isSpeaking).toBe(false);
      expect(tts.getState().speechQueue).toEqual([]);
      expect(tts.getState().audioMouth).toBe(0);
      expect(tts.getState().mouthValue).toBe(0);
    });

    it('should update gender and locale with matched voice (both male and female neural voices)', () => {
      const tts: TTSEngine = initDefaultTTSEngine({
        gender: GENDER_MAP.female,
        locale: 'zh-TW',
        neuralVoice: 'zh-TW-HsiaoChenNeural'
      });

      tts.setGender(GENDER_MAP.male);
      expect(tts.getState().gender).toBe(GENDER_MAP.male);
      expect(tts.getState().neuralVoice).toBe('zh-TW-YunJheNeural');

      // Switching locale while male preserves male gender voice
      tts.setLocale('ja-JP');
      expect(tts.locale).toBe('ja-JP');
      expect(tts.getState().neuralVoice).toBe('ja-JP-KeitaNeural');

      // Switching back to female in ja-JP updates neuralVoice to female voice
      tts.setGender(GENDER_MAP.female);
      expect(tts.getState().neuralVoice).toBe('ja-JP-NanamiNeural');
    });

    it('should handle preloadAudio caching, cache reuse in speak(), and neuralDisabled state', async () => {
      const mockBufferSource = {
        buffer: null as AudioBuffer | null,
        playbackRate: { value: 1.0 },
        connect: vi.fn(),
        start: vi.fn(),
        stop: vi.fn(),
        onended: null as (() => void) | null
      };

      const mockAnalyser = {
        fftSize: 2048,
        smoothingTimeConstant: 0.8,
        frequencyBinCount: 1024,
        getByteFrequencyData: vi.fn(),
        getByteTimeDomainData: vi.fn(),
        connect: vi.fn()
      };

      const onSpeakStart = vi.fn();
      const tts: TTSEngine = initDefaultTTSEngine({
        ttsEndpoint: 'https://tts.example.com/api',
        onSpeakStart
      });

      // neuralDisabled: true
      (
        tts as unknown as { setState: (s: Record<string, unknown>) => void }
      ).setState({ neuralDisabled: true });
      const resNull = await tts.preloadAudio?.('哈囉');
      expect(resNull).toBeNull();

      (
        tts as unknown as { setState: (s: Record<string, unknown>) => void }
      ).setState({ neuralDisabled: false });

      // mock global fetch & AudioContext
      const mockAudioBuffer = { duration: 1.5 };
      (window as unknown as { AudioContext: unknown }).AudioContext =
        class MockAudioContext {
          destination = {};
          state = 'running';
          createBufferSource() {
            return mockBufferSource;
          }
          createAnalyser() {
            return mockAnalyser;
          }
          decodeAudioData() {
            return Promise.resolve(mockAudioBuffer);
          }
          resume() {
            return Promise.resolve();
          }
        };

      const fetchSpy = vi.fn().mockResolvedValue({
        ok: true,
        arrayBuffer: async () => new ArrayBuffer(1024)
      });
      global.fetch = fetchSpy;

      const buffer = await tts.preloadAudio?.('歡迎光臨');
      expect(buffer).toBe(mockAudioBuffer);
      expect(fetchSpy).toHaveBeenCalledTimes(1);

      // cached retrieval via preloadAudio
      const cached = await tts.preloadAudio?.('歡迎光臨');
      expect(cached).toBe(mockAudioBuffer);
      expect(fetchSpy).toHaveBeenCalledTimes(1);

      // speak() should reuse cachedAudioBuffer without calling fetch again, and pass text to onSpeakStart
      tts.speak('歡迎光臨');
      await new Promise((r) => setTimeout(r, 30));
      expect(fetchSpy).toHaveBeenCalledTimes(1);
      expect(onSpeakStart).toHaveBeenCalledWith('歡迎光臨');
    });

    it('should trigger onvoiceschanged and playBuffer with audio context during neural speech', async () => {
      const mockBufferSource = {
        buffer: null as AudioBuffer | null,
        playbackRate: { value: 1.0 },
        connect: vi.fn(),
        start: vi.fn(),
        stop: vi.fn(),
        onended: null as (() => void) | null
      };

      const mockAnalyser = {
        fftSize: 2048,
        smoothingTimeConstant: 0.8,
        frequencyBinCount: 1024,
        getByteFrequencyData: vi.fn(),
        getByteTimeDomainData: vi.fn(),
        connect: vi.fn()
      };

      const mockAudioBuffer = { duration: 1.0 };
      (window as unknown as { AudioContext: unknown }).AudioContext =
        class MockAudioContext {
          destination = {};
          state = 'suspended';
          createBufferSource() {
            return mockBufferSource;
          }
          createAnalyser() {
            return mockAnalyser;
          }
          decodeAudioData() {
            return Promise.resolve(mockAudioBuffer);
          }
          resume() {
            this.state = 'running';
            return Promise.resolve();
          }
        };

      global.fetch = vi.fn().mockResolvedValue({
        ok: true,
        arrayBuffer: async () => new ArrayBuffer(1024)
      });

      const onSpeakStart = vi.fn();
      const onSpeakEnd = vi.fn();
      const tts: TTSEngine = initDefaultTTSEngine({
        ttsEndpoint: 'https://tts.example.com/api?existing=1',
        onSpeakStart,
        onSpeakEnd
      });

      // Trigger voiceschanged
      if (typeof window.speechSynthesis?.onvoiceschanged === 'function') {
        (
          window.speechSynthesis as unknown as { onvoiceschanged: () => void }
        ).onvoiceschanged();
      }

      // Speak neural chunk
      tts.speak('神經語音測試');
      // Wait for fetch & decode microtasks and queue processing
      await new Promise((r) => setTimeout(r, 50));

      expect(mockBufferSource.start).toHaveBeenCalled();
      expect(onSpeakStart).toHaveBeenCalledWith('神經語音測試');

      // Trigger onended
      if (typeof mockBufferSource.onended === 'function') {
        mockBufferSource.onended();
      }
      expect(onSpeakEnd).toHaveBeenCalled();
    });

    it('should handle small audio buffer error (< 800 bytes) and HTTP errors in fetchTTSBuffer', async () => {
      (window as unknown as { AudioContext: unknown }).AudioContext =
        class MockAudioContext {
          decodeAudioData() {
            return Promise.resolve({});
          }
        };

      // 1. Audio too small
      global.fetch = vi.fn().mockResolvedValueOnce({
        ok: true,
        arrayBuffer: async () => new ArrayBuffer(100) // < 800 bytes
      });

      const tts: TTSEngine = initDefaultTTSEngine({
        ttsEndpoint: 'https://tts.example.com/api'
      });
      await expect(tts.preloadAudio?.('太短的音訊')).rejects.toThrow(
        'audio too small'
      );

      // 2. HTTP error
      global.fetch = vi.fn().mockResolvedValueOnce({
        ok: false,
        status: 503
      });
      await expect(tts.preloadAudio?.('伺服器錯誤')).rejects.toThrow(
        'http 503'
      );
    });

    it('should fallback to browser speech synthesis when ttsEndpoint is empty', async () => {
      class MockUtterance {
        static latest: MockUtterance | null = null;
        text: string;
        onstart: (() => void) | null = null;
        onend: (() => void) | null = null;
        onerror: ((err: unknown) => void) | null = null;
        constructor(text: string) {
          this.text = text;
          MockUtterance.latest = this;
        }
      }
      (
        window as unknown as { SpeechSynthesisUtterance: unknown }
      ).SpeechSynthesisUtterance = MockUtterance;

      window.speechSynthesis.speak = vi.fn((utt: SpeechSynthesisUtterance) => {
        if (typeof utt.onstart === 'function') {
          utt.onstart({} as SpeechSynthesisEvent);
        }
      });

      const onSpeechWait = vi.fn();
      const onSpeakEnd = vi.fn();
      const tts: TTSEngine = initDefaultTTSEngine({
        ttsEndpoint: '', // Pure browser mode
        onSpeechWait,
        onSpeakEnd
      });

      tts.speak('瀏覽器原生語音合成測試');
      await new Promise((r) => setTimeout(r, 50));
      expect(window.speechSynthesis.speak).toHaveBeenCalled();
      expect(tts.isSpeaking).toBe(true);

      // Trigger onend
      if (typeof MockUtterance.latest?.onend === 'function') {
        MockUtterance.latest.onend();
      }
      expect(tts.isSpeaking).toBe(false);
      expect(onSpeakEnd).toHaveBeenCalled();
    });

    it('should handle onvoiceschanged event and reload browser voice when null', () => {
      let voicesChangedCb: ((ev?: Event) => void) | null = null;
      Object.defineProperty(window.speechSynthesis, 'onvoiceschanged', {
        set(cb: ((ev?: Event) => void) | null) {
          voicesChangedCb = cb;
        },
        get() {
          return voicesChangedCb;
        },
        configurable: true
      });

      const tts: TTSEngine = initDefaultTTSEngine();
      expect(typeof voicesChangedCb).toBe('function');
      (voicesChangedCb as ((ev?: Event) => void) | null)?.();
      expect(tts.getState().browserVoice).toBeDefined();
    });

    it('should handle pending or active speech synthesis cancel and boundary events', async () => {
      class MockUtterance {
        static latest: MockUtterance | null = null;
        text: string;
        onstart: (() => void) | null = null;
        onend: (() => void) | null = null;
        onboundary: (() => void) | null = null;
        constructor(text: string) {
          this.text = text;
          MockUtterance.latest = this;
        }
      }
      (
        window as unknown as { SpeechSynthesisUtterance: unknown }
      ).SpeechSynthesisUtterance = MockUtterance;

      const synth = window.speechSynthesis as unknown as {
        speaking: boolean;
        pending: boolean;
        cancel: ReturnType<typeof vi.fn>;
        resume: ReturnType<typeof vi.fn>;
      };
      synth.speaking = true;
      synth.pending = true;
      window.speechSynthesis.cancel = vi.fn(() => {
        synth.speaking = false;
        synth.pending = false;
      });
      synth.resume = vi.fn(() => {
        throw new Error('Resume failed');
      });

      const onSpeakStart = vi.fn();
      const tts: TTSEngine = initDefaultTTSEngine({
        ttsEndpoint: '',
        onSpeakStart
      });

      tts.speak('測試打斷與邊界事件');
      await new Promise((r) => setTimeout(r, 160));

      expect(window.speechSynthesis.cancel).toHaveBeenCalled();
      expect(tts.isSpeaking).toBe(true);

      // Trigger boundary event
      if (typeof MockUtterance.latest?.onboundary === 'function') {
        MockUtterance.latest.onboundary();
        expect(tts.getState().mouthTarget).toBeGreaterThanOrEqual(0.5);
      }

      // Finish utterance
      if (typeof MockUtterance.latest?.onend === 'function') {
        MockUtterance.latest.onend();
      }
      expect(tts.isSpeaking).toBe(false);
    });

    it('should handle neural TTS rate limiting and network error fallback', async () => {
      const tts: TTSEngine = initDefaultTTSEngine({
        ttsEndpoint: 'https://tts.example.com/api'
      });

      // 1. Rate limited 429
      global.fetch = vi.fn().mockResolvedValueOnce({
        ok: false,
        status: 429
      });
      const seq1 = tts.beginSpeech?.() ?? 1;
      tts.pushSpeech?.(seq1, '頻率限制測試');
      tts.endSpeech?.(seq1);
      await new Promise((r) => setTimeout(r, 50));
      expect(
        (tts.getState() as unknown as { neuralDisabled: boolean })
          .neuralDisabled
      ).toBe(false);

      // 2. Fatal 404 / Network error disables neural TTS
      global.fetch = vi.fn().mockResolvedValueOnce({
        ok: false,
        status: 404
      });
      const seq2 = tts.beginSpeech?.() ?? 2;
      tts.pushSpeech?.(seq2, '網路錯誤測試');
      tts.endSpeech?.(seq2);
      await new Promise((r) => setTimeout(r, 50));
      expect(
        (tts.getState() as unknown as { neuralDisabled: boolean })
          .neuralDisabled
      ).toBe(true);
    });

    it('should trigger preloadAudio and instant browser speak when cachedAudioBuffer is null and neural is disabled', async () => {
      class MockUtterance {
        static latest: MockUtterance | null = null;
        text: string;
        onend: (() => void) | null = null;
        constructor(text: string) {
          this.text = text;
          MockUtterance.latest = this;
        }
      }
      (
        window as unknown as { SpeechSynthesisUtterance: unknown }
      ).SpeechSynthesisUtterance = MockUtterance;

      const tts: TTSEngine = initDefaultTTSEngine({
        ttsEndpoint: 'https://tts.example.com/api'
      });

      (
        tts as unknown as { setState: (s: Record<string, unknown>) => void }
      ).setState({
        neuralDisabled: true,
        cachedAudioBuffer: null
      });

      const seq = tts.beginSpeech?.() ?? 1;
      tts.pushSpeech?.(seq, '哈囉你好！', { instant: true });
      tts.endSpeech?.(seq);

      await new Promise((r) => setTimeout(r, 50));
      expect(window.speechSynthesis.speak).toHaveBeenCalled();
      if (MockUtterance.latest?.onend) {
        MockUtterance.latest.onend();
      }
    });

    it('should test fetchTTSBuffer rejection in playNextChunk and onvoiceschanged handler', async () => {
      // 1. fetch rejecting with network error during playNextChunk
      global.fetch = vi.fn().mockRejectedValue(new Error('Network offline'));

      const tts: TTSEngine = initDefaultTTSEngine({
        ttsEndpoint: 'https://tts.example.com/api'
      });

      const seq = tts.beginSpeech?.() ?? 1;
      tts.pushSpeech?.(seq, '斷線合成測試');
      tts.endSpeech?.(seq);

      await new Promise((r) => setTimeout(r, 50));
      expect(window.speechSynthesis.speak).toHaveBeenCalled();

      // 2. onvoiceschanged event handler
      tts.setState({ browserVoice: null });
      if (typeof window.speechSynthesis.onvoiceschanged === 'function') {
        (
          window.speechSynthesis as unknown as { onvoiceschanged: () => void }
        ).onvoiceschanged();
        expect(tts.getState().browserVoice).toBeDefined();
      }
    });

    it('should queue consecutive browser fallback chunks without canceling active utterance until onend', async () => {
      class TestUtterance {
        static latest: TestUtterance | null = null;
        text: string;
        onstart: (() => void) | null = null;
        onend: (() => void) | null = null;
        onerror: (() => void) | null = null;
        onboundary: (() => void) | null = null;
        constructor(text: string) {
          this.text = text;
          TestUtterance.latest = this;
        }
      }
      (
        window as unknown as { SpeechSynthesisUtterance: unknown }
      ).SpeechSynthesisUtterance = TestUtterance;

      const cancelSpy = vi.spyOn(window.speechSynthesis, 'cancel');
      const speakSpy = vi.spyOn(window.speechSynthesis, 'speak');

      const tts: TTSEngine = initDefaultTTSEngine({
        ttsEndpoint: ''
      });

      const seq = tts.beginSpeech?.() ?? 1;
      cancelSpy.mockClear();

      tts.pushSpeech?.(seq, '第一句長語句正在朗讀。');
      tts.pushSpeech?.(seq, '第二句接續語句。');
      tts.endSpeech?.(seq);

      await new Promise((r) => setTimeout(r, 60));
      expect(speakSpy).toHaveBeenCalledTimes(1);
      expect(cancelSpy).not.toHaveBeenCalled();

      if (typeof TestUtterance.latest?.onend === 'function') {
        TestUtterance.latest.onend();
      }

      await new Promise((r) => setTimeout(r, 60));
      expect(speakSpy).toHaveBeenCalledTimes(2);
      expect(cancelSpy).not.toHaveBeenCalled();

      if (typeof TestUtterance.latest?.onend === 'function') {
        TestUtterance.latest.onend();
      }
      expect(tts.isSpeaking).toBe(false);
    });

    it('should fire onSpeakStart once and onSpeaking for every sentence in multi-sentence browser TTS (Mode A)', async () => {
      class SequenceUtterance {
        static latest: SequenceUtterance | null = null;
        text: string;
        onend: (() => void) | null = null;
        onerror: (() => void) | null = null;
        onboundary: (() => void) | null = null;
        constructor(text: string) {
          this.text = text;
          SequenceUtterance.latest = this;
        }
      }
      (
        window as unknown as { SpeechSynthesisUtterance: unknown }
      ).SpeechSynthesisUtterance = SequenceUtterance;

      const events: string[] = [];
      const onSpeakStart = vi.fn((text?: string) => {
        events.push(`start:${text}`);
      });
      const onSpeaking = vi.fn((text?: string) => {
        events.push(`speaking:${text}`);
      });
      const onSpeakEnd = vi.fn(() => {
        events.push('end');
      });

      const tts: TTSEngine = initDefaultTTSEngine({
        ttsEndpoint: '',
        onSpeakStart,
        onSpeaking,
        onSpeakEnd
      });

      const seq = tts.beginSpeech?.() ?? 1;
      tts.pushSpeech?.(seq, '第一句。');
      tts.pushSpeech?.(seq, '第二句。');
      tts.endSpeech?.(seq);

      await new Promise((r) => setTimeout(r, 60));
      expect(onSpeakStart).toHaveBeenCalledTimes(1);
      expect(onSpeakStart).toHaveBeenCalledWith('第一句。');
      expect(onSpeaking).toHaveBeenCalledTimes(1);
      expect(onSpeaking).toHaveBeenCalledWith('第一句。');

      SequenceUtterance.latest?.onend?.();
      await new Promise((r) => setTimeout(r, 60));

      expect(onSpeakStart).toHaveBeenCalledTimes(1);
      expect(onSpeaking).toHaveBeenCalledTimes(2);
      expect(onSpeaking).toHaveBeenNthCalledWith(2, '第二句。');

      SequenceUtterance.latest?.onend?.();
      expect(onSpeakEnd).toHaveBeenCalledTimes(1);
      expect(events).toEqual([
        'start:第一句。',
        'speaking:第一句。',
        'speaking:第二句。',
        'end'
      ]);
    });

    it('should fire onSpeakStart once and onSpeaking for every sentence in multi-sentence neural TTS (Mode A)', async () => {
      const createdSources: Array<{
        buffer: unknown;
        playbackRate: { value: number };
        connect: ReturnType<typeof vi.fn>;
        start: ReturnType<typeof vi.fn>;
        stop: ReturnType<typeof vi.fn>;
        onended: (() => void) | null;
      }> = [];

      const mockAnalyser = {
        fftSize: 128,
        smoothingTimeConstant: 0,
        connect: vi.fn(),
        getByteTimeDomainData: vi.fn()
      };
      const mockAudioBuffer = { duration: 1.0 };

      (window as unknown as { AudioContext: unknown }).AudioContext =
        class MockMultiAudioContext {
          state = 'running';
          destination = {};
          createBufferSource() {
            const source = {
              buffer: null as unknown,
              playbackRate: { value: 1 },
              connect: vi.fn(),
              start: vi.fn(),
              stop: vi.fn(),
              onended: null as (() => void) | null
            };
            createdSources.push(source);
            return source;
          }
          createAnalyser() {
            return mockAnalyser;
          }
          decodeAudioData() {
            return Promise.resolve(mockAudioBuffer);
          }
          resume() {
            return Promise.resolve();
          }
        };

      global.fetch = vi.fn().mockResolvedValue({
        ok: true,
        arrayBuffer: async () => new ArrayBuffer(1024)
      });

      const events: string[] = [];
      const onSpeakStart = vi.fn((text?: string) => {
        events.push(`start:${text}`);
      });
      const onSpeaking = vi.fn((text?: string) => {
        events.push(`speaking:${text}`);
      });
      const onSpeakEnd = vi.fn(() => {
        events.push('end');
      });

      const tts: TTSEngine = initDefaultTTSEngine({
        ttsEndpoint: 'https://tts.example.com/api',
        onSpeakStart,
        onSpeaking,
        onSpeakEnd
      });

      const seq = tts.beginSpeech?.() ?? 1;
      tts.pushSpeech?.(seq, '神經第一句。');
      tts.pushSpeech?.(seq, '神經第二句。');
      tts.endSpeech?.(seq);

      await new Promise((r) => setTimeout(r, 60));
      expect(createdSources).toHaveLength(1);
      expect(onSpeakStart).toHaveBeenCalledTimes(1);
      expect(onSpeaking).toHaveBeenCalledTimes(1);

      createdSources[0].onended?.();
      await new Promise((r) => setTimeout(r, 60));

      expect(createdSources).toHaveLength(2);
      expect(onSpeakStart).toHaveBeenCalledTimes(1);
      expect(onSpeaking).toHaveBeenCalledTimes(2);
      expect(onSpeaking).toHaveBeenNthCalledWith(2, '神經第二句。');

      createdSources[1].onended?.();
      expect(onSpeakEnd).toHaveBeenCalledTimes(1);
      expect(events).toEqual([
        'start:神經第一句。',
        'speaking:神經第一句。',
        'speaking:神經第二句。',
        'end'
      ]);
    });

    it('should auto-derive neuralVoice from (locale, gender) when omitted in standalone initDefaultTTSEngine()', () => {
      const enMaleTts: TTSEngine = initDefaultTTSEngine({
        locale: 'en-US',
        gender: GENDER_MAP.male
      });
      expect(enMaleTts.getState?.().neuralVoice).toBe('en-US-GuyNeural');

      const jaFemaleTts: TTSEngine = initDefaultTTSEngine({
        locale: 'ja-JP',
        gender: GENDER_MAP.female
      });
      expect(jaFemaleTts.getState?.().neuralVoice).toBe('ja-JP-NanamiNeural');

      const explicitTts: TTSEngine = initDefaultTTSEngine({
        locale: 'en-US',
        gender: GENDER_MAP.male,
        neuralVoice: 'en-US-CustomVoice'
      });
      expect(explicitTts.getState?.().neuralVoice).toBe('en-US-CustomVoice');
    });

    it('should resolve NeuralVoiceConfig JSON maps, prefix keys, flat gender maps, and resolver functions across locale/gender switches (S5)', () => {
      const jsonConfig = {
        'zh-TW': { female: 'tw-f', male: 'tw-m' },
        en: { female: 'en-f', male: 'en-m' },
        'ja-JP': 'ja-fixed'
      };
      expect(resolveNeuralVoice(jsonConfig, 'zh-tw', GENDER_MAP.male)).toBe(
        'tw-m'
      );
      expect(resolveNeuralVoice(jsonConfig, 'en-GB', GENDER_MAP.female)).toBe(
        'en-f'
      );
      expect(resolveNeuralVoice(jsonConfig, 'ja-JP', GENDER_MAP.male)).toBe(
        'ja-fixed'
      );
      expect(resolveNeuralVoice(jsonConfig, 'ko-KR', GENDER_MAP.female)).toBe(
        'ko-KR-SunHiNeural'
      );
      expect(
        resolveNeuralVoice({ male: 'flat-male' }, 'fr-FR', GENDER_MAP.male)
      ).toBe('flat-male');

      const ttsFromJson = initDefaultTTSEngine({
        locale: 'zh-TW',
        gender: GENDER_MAP.female,
        neuralVoice: jsonConfig
      });
      expect(ttsFromJson.getState().neuralVoice).toBe('tw-f');
      ttsFromJson.setGender(GENDER_MAP.male);
      expect(ttsFromJson.getState().neuralVoice).toBe('tw-m');
      ttsFromJson.setLocale('en-US');
      expect(ttsFromJson.getState().neuralVoice).toBe('en-m');
      ttsFromJson.setLocale('ja-JP');
      expect(ttsFromJson.getState().neuralVoice).toBe('ja-fixed');

      const resolverSpy = vi.fn(
        (loc: string, gen: string) => `dyn-${loc}-${gen}`
      );
      const ttsFromFn = initDefaultTTSEngine({
        locale: 'fr-FR',
        gender: GENDER_MAP.female,
        neuralVoice: resolverSpy
      });
      expect(ttsFromFn.getState().neuralVoice).toBe('dyn-fr-FR-female');
      ttsFromFn.setLocale('de-DE');
      expect(ttsFromFn.getState().neuralVoice).toBe('dyn-de-DE-female');

      // Plain string neuralVoice applies at init only and falls back to localeVoice on setLocale/setGender
      const ttsFromString = initDefaultTTSEngine({
        locale: 'zh-TW',
        gender: GENDER_MAP.female,
        neuralVoice: 'custom-init-only'
      });
      expect(ttsFromString.getState().neuralVoice).toBe('custom-init-only');
      ttsFromString.setLocale('en-US');
      expect(ttsFromString.getState().neuralVoice).toBe('en-US-JennyNeural');
    });

    it('should preserve arbitrary custom locales in setLocale and dynamically match custom locales in loadVoice without falling back to zh (S5)', () => {
      const mockVoices = [
        { name: 'Microsoft HsiaoChen', lang: 'zh-TW', localService: true },
        { name: 'Google français', lang: 'fr-FR', localService: true },
        { name: 'Deutsch Voice', lang: 'de-DE', localService: false }
      ] as unknown as SpeechSynthesisVoice[];

      vi.stubGlobal('speechSynthesis', {
        getVoices: vi.fn(() => mockVoices),
        speak: vi.fn(),
        cancel: vi.fn()
      });

      const frVoice = loadVoice(GENDER_MAP.female, 'fr-FR');
      expect(frVoice?.lang).toBe('fr-FR');

      const frPrefixVoice = loadVoice(GENDER_MAP.female, 'fr-CA');
      expect(frPrefixVoice?.lang).toBe('fr-FR');

      const unmatchedVoice = loadVoice(GENDER_MAP.female, 'es-ES');
      expect(unmatchedVoice).toBeNull();

      const tts = initDefaultTTSEngine({ locale: 'fr-FR' });
      expect(tts.locale).toBe('fr-FR');
      tts.setLocale('de-DE');
      expect(tts.locale).toBe('de-DE');
    });

    it('should skip HTTP fetch when ttsEndpoint is empty (S1), reset neuralDisabled on dynamic ttsEndpoint update (S2), and support fetchAudio / playbackRate / isMuted (S5)', async () => {
      const fetchSpy = vi.fn();
      global.fetch = fetchSpy;
      const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
      const speakSpy = vi.fn();
      vi.stubGlobal('speechSynthesis', {
        getVoices: vi.fn(() => []),
        speak: speakSpy,
        cancel: vi.fn()
      });
      vi.stubGlobal(
        'SpeechSynthesisUtterance',
        class {
          text: string;
          lang = '';
          rate = 1;
          voice: SpeechSynthesisVoice | null = null;
          onstart: (() => void) | null = null;
          onend: (() => void) | null = null;
          onerror: (() => void) | null = null;
          constructor(text: string) {
            this.text = text;
          }
        }
      );

      // 1. S1: empty ttsEndpoint skips fetch and preloadAudio returns null cleanly
      const pureBrowserTts = initDefaultTTSEngine({
        ttsEndpoint: '',
        playbackRate: 1.3,
        isMuted: true
      });
      expect(pureBrowserTts.playbackRate).toBe(1.3);
      expect(pureBrowserTts.isMuted).toBe(true);
      expect(await pureBrowserTts.preloadAudio?.('測試')).toBeNull();
      expect(fetchSpy).not.toHaveBeenCalled();

      pureBrowserTts.isMuted = false;
      pureBrowserTts.speak('純瀏覽器測試。');
      await new Promise((r) => setTimeout(r, 20));
      expect(fetchSpy).not.toHaveBeenCalled();
      expect(warnSpy).not.toHaveBeenCalled();

      // 2. S2: dynamic ttsEndpoint update resets neuralDisabled & allows subsequent neural fetch
      const mockAudioBuffer = { duration: 0.1 } as AudioBuffer;
      const mockSource = {
        buffer: null as AudioBuffer | null,
        playbackRate: { value: 1 },
        connect: vi.fn(),
        start: vi.fn(),
        stop: vi.fn(),
        onended: null as (() => void) | null
      };
      (window as unknown as { AudioContext?: unknown }).AudioContext = class {
        state = 'running';
        destination = {};
        createBufferSource() {
          return mockSource;
        }
        createAnalyser() {
          return {
            fftSize: 128,
            smoothingTimeConstant: 0,
            connect: vi.fn(),
            getByteTimeDomainData: vi.fn()
          };
        }
        decodeAudioData() {
          return Promise.resolve(mockAudioBuffer);
        }
        resume() {
          return Promise.resolve();
        }
      };

      fetchSpy.mockResolvedValueOnce({
        ok: true,
        arrayBuffer: async () => new ArrayBuffer(1024)
      });
      pureBrowserTts.setState({ ttsEndpoint: 'https://tts.example.com/api' });
      const preloaded = await pureBrowserTts.preloadAudio?.('動態端點');
      expect(preloaded).toBe(mockAudioBuffer);
      expect(fetchSpy).toHaveBeenCalledTimes(1);

      // 3. S5: custom fetchAudio returning null silently falls back to browser synthesis without warning
      const customFetchAudio = vi
        .fn()
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce(new ArrayBuffer(1024));
      const customFetchTts = initDefaultTTSEngine({
        ttsEndpoint: '',
        fetchAudio: customFetchAudio
      });
      expect(await customFetchTts.preloadAudio?.('降級句')).toBeNull();
      expect(warnSpy).not.toHaveBeenCalled();
      expect(await customFetchTts.preloadAudio?.('自訂成功句')).toBe(
        mockAudioBuffer
      );
      expect(customFetchAudio).toHaveBeenCalledTimes(2);
      expect(customFetchAudio).toHaveBeenLastCalledWith(
        '自訂成功句',
        expect.objectContaining({
          voice: 'zh-TW-HsiaoChenNeural',
          locale: 'zh-TW',
          gender: GENDER_MAP.female,
          endpoint: '',
          signal: expect.any(AbortSignal)
        })
      );

      warnSpy.mockRestore();
    });

    it('should allow runtime get/set replacement of all 5 TTS event callbacks (S6-2)', () => {
      const initialEnd = vi.fn();
      const replacedEnd = vi.fn();
      const replacedStart = vi.fn();
      const replacedSpeaking = vi.fn();
      const replacedWait = vi.fn();
      const replacedDisplay = vi.fn();

      const tts = initDefaultTTSEngine({
        isMuted: true,
        onSpeakEnd: initialEnd
      });

      expect(tts.onSpeakEnd).toBe(initialEnd);
      tts.onSpeakStart = replacedStart;
      tts.onSpeaking = replacedSpeaking;
      tts.onSpeakEnd = replacedEnd;
      tts.onSpeechWait = replacedWait;
      tts.onSpokenDisplayTextChange = replacedDisplay;

      expect(tts.onSpeakStart).toBe(replacedStart);
      expect(tts.onSpeaking).toBe(replacedSpeaking);
      expect(tts.onSpeakEnd).toBe(replacedEnd);
      expect(tts.onSpeechWait).toBe(replacedWait);
      expect(tts.onSpokenDisplayTextChange).toBe(replacedDisplay);

      tts.speak('靜音觸發結束');
      expect(initialEnd).not.toHaveBeenCalled();
      expect(replacedEnd).toHaveBeenCalledTimes(1);

      tts.onSpeakEnd = undefined;
      expect(tts.onSpeakEnd).toBeUndefined();
    });
  });
});
