import { DEFAULT_LOCALE, LOCALE_MAP } from '@/core/constants';
import { createBaseStore } from '@/core/store';
import type {
  ISpeechRecognition,
  SpeechRecognitionErrorEvent,
  SpeechRecognitionEvent,
  STTEngine,
  STTEngineOptions,
  STTEngineState
} from './types';

interface WindowWithSpeech extends Window {
  SpeechRecognition?: { new (): ISpeechRecognition };
  webkitSpeechRecognition?: { new (): ISpeechRecognition };
}

/**
 * Validates whether the provided Speech-to-Text (STT) engine complies with the STTEngine interface specification.
 *
 * @param engine - STT engine instance to validate.
 * @returns Object containing validation result and missing properties/methods array.
 */
export function validateSTTEngine(engine: unknown): {
  isValid: boolean;
  missing: string[];
} {
  const missing: string[] = [];
  if (typeof engine !== 'object' || engine === null) {
    missing.push('engine instance');
  } else {
    const rec = engine as Record<string, unknown>;
    ['startListening', 'stopListening'].forEach((methodName) => {
      if (typeof rec[methodName] !== 'function') {
        missing.push(`${methodName}()`);
      }
    });
    ['isListening'].forEach((propertyName) => {
      if (!(propertyName in rec)) {
        missing.push(propertyName);
      }
    });
  }
  return { isValid: missing.length === 0, missing };
}

/**
 * Default localized message dictionary for the STT engine.
 */
export const DEFAULT_STT_MESSAGES: Record<string, Record<string, string>> = {
  [LOCALE_MAP.ZH_TW]: {
    unsupported: '你的瀏覽器不支援語音辨識，建議用 Chrome 開喔。',
    requestPermission: '正在取得麥克風權限…',
    micError: '無法啟動語音功能，請檢查麥克風與瀏覽器設定。',
    startFailed: '語音辨識啟動失敗：{error}',
    listening: '請說話，可以隨時插話…',
    permissionDenied: '我需要麥克風權限才能聽你說話喔。',
    noSpeech: '沒聽清楚（{error}），再試一次。',
    sessionEnded: '即時語音對話已結束。',
    bgStop: '頁面進入背景，即時語音已停止。',
    noSpeechAbort: '連續幾次沒有聽到聲音，即時對話已暫停。'
  },
  [LOCALE_MAP.EN_US]: {
    unsupported:
      'Your browser does not support speech recognition. Chrome is recommended.',
    requestPermission: 'Requesting microphone permission...',
    micError:
      'Unable to start voice service. Please check microphone permissions and browser settings.',
    startFailed: 'Failed to start speech recognition: {error}',
    listening: 'Please speak, you can interrupt anytime...',
    permissionDenied: 'Microphone permission is required to listen.',
    noSpeech: "Didn't catch that ({error}), please try again.",
    sessionEnded: 'Voice session ended.',
    bgStop: 'Page entered background, voice session stopped.',
    noSpeechAbort: 'No speech detected multiple times, voice session paused.'
  },
  [LOCALE_MAP.JA_JP]: {
    unsupported:
      'お使いのブラウザは音声認識に対応していません。Chromeをお勧めします。',
    requestPermission: 'マイクの権限を取得中…',
    micError:
      '音声機能を開始できません。マイクの許可と設定を確認してください。',
    startFailed: '音声認識の開始に失敗しました：{error}',
    listening: '話しかけてください。いつでも遮って話せます…',
    permissionDenied: 'マイクの権限が必要です。',
    noSpeech: '聞き取れませんでした（{error}）、もう一度お試しください。',
    sessionEnded: '音声対話が終了しました。',
    bgStop: 'バックグラウンドに移動したため、音声対話を停止しました。',
    noSpeechAbort: '音声が検出されなかったため、対話を一時停止しました。'
  },
  [LOCALE_MAP.KO_KR]: {
    unsupported:
      '현재 브라우저는 음성 인식을 지원하지 않습니다. Chrome 브라우저를 권장합니다.',
    requestPermission: '마이크 권한 요청 중…',
    micError:
      '음성 기능을 시작할 수 없습니다. 마이크 권한과 브라우저 설정을 확인해 주세요.',
    startFailed: '음성 인식 시작 실패: {error}',
    listening: '말씀해 주세요. 언제든 중간에 말씀하셔도 됩니다…',
    permissionDenied: '말씀을 듣기 위해 마이크 권한이 필요합니다.',
    noSpeech: '잘 듣지 못했습니다 ({error}), 다시 시도해 주세요.',
    sessionEnded: '실시간 음성 대화가 종료되었습니다.',
    bgStop: '페이지가 백그라운드로 전환되어 음성 대화가 중지되었습니다.',
    noSpeechAbort:
      '여러 번 음성이 감지되지 않아 실시간 대화가 일시 중지되었습니다.'
  }
};

/**
 * Retrieves the localized prompt/notification message for the specified language locale and message key.
 *
 * @param locale - Language locale code (e.g., 'zh-TW', 'en-US', 'ja-JP', 'ko-KR').
 * @param key - Message dictionary key identifier.
 * @param params - Parameters for template interpolation (e.g. `{ error: '...' }`).
 * @returns Formatted localized message string.
 */
export function getSttMessage(
  locale?: string,
  key?: string,
  params: Record<string, unknown> = {}
): string {
  const currentLocale =
    typeof locale === 'string' && locale !== '' ? locale : DEFAULT_LOCALE;
  const targetKey = typeof key === 'string' ? key : '';
  const messageDictionary =
    DEFAULT_STT_MESSAGES[currentLocale] ||
    DEFAULT_STT_MESSAGES[DEFAULT_LOCALE] ||
    {};
  let formattedMessage =
    messageDictionary[targetKey] ||
    DEFAULT_STT_MESSAGES[DEFAULT_LOCALE]?.[targetKey] ||
    targetKey;
  if (typeof params === 'object' && params !== null) {
    for (const paramKey in params) {
      if (Object.prototype.hasOwnProperty.call(params, paramKey)) {
        formattedMessage = formattedMessage.replace(
          new RegExp(`\\{${paramKey}\\}`, 'g'),
          String(params[paramKey])
        );
      }
    }
  }
  return formattedMessage;
}

/**
 * Extended internal state for the Speech-to-Text (STT) engine.
 */
export interface InternalSTTEngineState extends STTEngineState {
  micStream: MediaStream | null;
  micAudioCtx: AudioContext | null;
  micAnalyser: AnalyserNode | null;
  micData: Uint8Array<ArrayBuffer> | null;
  micNoiseFloor: number;
  voiceFrames: number;
  lastBargeIn: number;
  micRaf: number;
  recognition: ISpeechRecognition | null;
  isListening: boolean;
  locale: string;
  consecutiveNoSpeechCount: number;
  interimStartTime: number;
  isAborted: boolean;
}

/**
 * Creates and initializes the default Speech-to-Text (STT) engine.
 * Manages microphone media streams, real-time volume RMS calculation, and the Web Speech API (SpeechRecognition).
 *
 * @param options - Initialization options and event callbacks.
 * @returns Initialized STT engine controller instance.
 */
export function initDefaultSTTEngine(
  options: STTEngineOptions = {}
): STTEngine {
  const { locale = DEFAULT_LOCALE } = options;

  let currentOnResult =
    typeof options.onResult === 'function' ? options.onResult : undefined;
  let currentOnMicLevel =
    typeof options.onMicLevel === 'function' ? options.onMicLevel : undefined;
  let currentOnBargeIn =
    typeof options.onBargeIn === 'function' ? options.onBargeIn : undefined;
  let currentOnError =
    typeof options.onError === 'function' ? options.onError : undefined;
  let currentOnStatusChange =
    typeof options.onStatusChange === 'function'
      ? options.onStatusChange
      : undefined;
  let currentOnNoSpeechAbort =
    typeof options.onNoSpeechAbort === 'function'
      ? options.onNoSpeechAbort
      : undefined;
  let currentGetAssistantActive =
    typeof options.getAssistantActive === 'function'
      ? options.getAssistantActive
      : undefined;
  let currentGetSpeechDuration =
    typeof options.getSpeechDuration === 'function'
      ? options.getSpeechDuration
      : undefined;
  let currentGetContinuousSession =
    typeof options.getContinuousSession === 'function'
      ? options.getContinuousSession
      : undefined;

  const initialLocale =
    typeof locale === 'string' && locale !== '' ? locale : DEFAULT_LOCALE;

  const store = createBaseStore<InternalSTTEngineState>({
    micStream: null,
    micAudioCtx: null,
    micAnalyser: null,
    micData: null,
    micNoiseFloor: 0,
    voiceFrames: 0,
    lastBargeIn: 0,
    micRaf: 0,
    recognition: null,
    isListening: false,
    locale: initialLocale,
    consecutiveNoSpeechCount: 0,
    interimStartTime: 0,
    isAborted: false
  });

  const state = store.getState();

  const monitorMicLevel = (): void => {
    if (
      typeof state.micAnalyser !== 'object' ||
      state.micAnalyser === null ||
      typeof state.micData !== 'object' ||
      state.micData === null
    ) {
      return;
    }

    state.micAnalyser.getByteFrequencyData(state.micData);

    let sumOfSquares = 0;
    const bufferLength = state.micData.length;
    for (let index = 0; index < bufferLength; index++) {
      const normalizedSample = (state.micData[index] - 128) / 128;
      sumOfSquares += normalizedSample * normalizedSample;
    }
    const rms = Math.sqrt(sumOfSquares / bufferLength);

    state.micNoiseFloor =
      typeof state.micNoiseFloor === 'number' && state.micNoiseFloor > 0
        ? state.micNoiseFloor * 0.995 + rms * 0.005
        : rms;

    const speechThreshold = Math.max(0.06, state.micNoiseFloor * 3.5);
    const isSpeaking = rms > speechThreshold;
    const levelAmp = Math.min(1, rms * 8);

    const isContinuousSession =
      typeof currentGetContinuousSession === 'function'
        ? currentGetContinuousSession()
        : false;
    const showVoiceUI =
      isContinuousSession === true || state.isListening === true;

    let stateString = '';
    const isAssistantActive =
      typeof currentGetAssistantActive === 'function'
        ? currentGetAssistantActive()
        : false;

    if (isAssistantActive === true) {
      stateString = 'speaking';
    } else if (isSpeaking === true) {
      stateString = 'user-speaking';
    } else if (state.isListening === true) {
      stateString = 'listening';
    }

    if (typeof currentOnMicLevel === 'function') {
      currentOnMicLevel(rms, showVoiceUI, stateString, levelAmp);
    }

    const speechDuration =
      typeof currentGetSpeechDuration === 'function'
        ? currentGetSpeechDuration()
        : 0;
    const immuneBargeIn = speechDuration < 1200;

    if (
      isSpeaking === true &&
      isAssistantActive === true &&
      immuneBargeIn === false
    ) {
      state.voiceFrames = (state.voiceFrames || 0) + 1;
    } else {
      state.voiceFrames = Math.max(0, (state.voiceFrames || 0) - 2);
    }

    if (
      state.voiceFrames >= 9 &&
      performance.now() - state.lastBargeIn > 1400
    ) {
      state.lastBargeIn = performance.now();
      state.voiceFrames = 0;
      if (typeof currentOnBargeIn === 'function') {
        currentOnBargeIn();
      }
    }

    state.micRaf = requestAnimationFrame(monitorMicLevel);
  };

  const ensureMicMonitor = async (): Promise<void> => {
    if (typeof state.micStream === 'object' && state.micStream !== null) {
      return;
    }
    if (
      typeof navigator !== 'object' ||
      navigator === null ||
      typeof navigator.mediaDevices !== 'object' ||
      navigator.mediaDevices === null ||
      typeof navigator.mediaDevices.getUserMedia !== 'function'
    ) {
      throw new Error('media-not-supported');
    }

    state.micStream = await navigator.mediaDevices.getUserMedia({
      audio: {
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true
      },
      video: false
    });
    const AudioContextClass =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (AudioContextClass) {
      const audioCtx = new AudioContextClass();
      state.micAudioCtx = audioCtx;
      if (audioCtx.state === 'suspended') {
        try {
          await audioCtx.resume();
        } catch (_resumeError) {}
      }

      const analyser = audioCtx.createAnalyser();
      analyser.fftSize = 256;
      analyser.smoothingTimeConstant = 0.35;
      state.micAnalyser = analyser;
      audioCtx.createMediaStreamSource(state.micStream).connect(analyser);
      state.micData = new Uint8Array(new ArrayBuffer(analyser.fftSize));
    }

    state.micNoiseFloor = 0;
    state.voiceFrames = 0;
    state.lastBargeIn = 0;

    monitorMicLevel();
  };

  const stopMicMonitor = (): void => {
    if (typeof state.micRaf === 'number' && state.micRaf > 0) {
      cancelAnimationFrame(state.micRaf);
    }
    state.micRaf = 0;

    if (typeof state.micStream === 'object' && state.micStream !== null) {
      state.micStream.getTracks().forEach((audioTrack) => {
        audioTrack.stop();
      });
    }
    state.micStream = null;
    state.micAnalyser = null;
    state.micData = null;

    if (typeof state.micAudioCtx === 'object' && state.micAudioCtx !== null) {
      try {
        state.micAudioCtx.close();
      } catch (_closeError) {}
    }
    state.micAudioCtx = null;
    if (typeof currentOnMicLevel === 'function') {
      const isContinuousSession =
        typeof currentGetContinuousSession === 'function'
          ? currentGetContinuousSession()
          : false;
      currentOnMicLevel(0, isContinuousSession, '', 0);
    }
  };

  const engine: STTEngine = {
    subscribe: store.subscribe,
    getState: store.getState as () => STTEngineState,
    setState: store.setState as (
      updates:
        | Partial<STTEngineState>
        | ((state: STTEngineState) => Partial<STTEngineState>)
    ) => void,

    get locale(): string {
      const currentLocale = state.locale || store.getState().locale;
      return typeof currentLocale === 'string' && currentLocale !== ''
        ? currentLocale
        : DEFAULT_LOCALE;
    },

    setLocale(newLocale: string): void {
      const targetLocale =
        typeof newLocale === 'string' && newLocale !== ''
          ? newLocale
          : DEFAULT_LOCALE;
      state.locale = targetLocale;
      store.setState({ locale: targetLocale });
      if (typeof state.recognition === 'object' && state.recognition !== null) {
        state.recognition.lang = targetLocale;
      }
    },

    get isListening(): boolean {
      return state.isListening === true;
    },

    get consecutiveNoSpeechCount(): number {
      return typeof state.consecutiveNoSpeechCount === 'number'
        ? state.consecutiveNoSpeechCount
        : 0;
    },

    set consecutiveNoSpeechCount(value: number) {
      const safeValue =
        typeof value === 'number' &&
        Number.isFinite(value) === true &&
        value >= 0
          ? Math.floor(value)
          : 0;
      state.consecutiveNoSpeechCount = safeValue;
    },

    get onResult() {
      return currentOnResult;
    },
    set onResult(listener: STTEngineOptions['onResult']) {
      currentOnResult = typeof listener === 'function' ? listener : undefined;
    },

    get onMicLevel() {
      return currentOnMicLevel;
    },
    set onMicLevel(listener: STTEngineOptions['onMicLevel']) {
      currentOnMicLevel = typeof listener === 'function' ? listener : undefined;
    },

    get onBargeIn() {
      return currentOnBargeIn;
    },
    set onBargeIn(listener: STTEngineOptions['onBargeIn']) {
      currentOnBargeIn = typeof listener === 'function' ? listener : undefined;
    },

    get onError() {
      return currentOnError;
    },
    set onError(listener: STTEngineOptions['onError']) {
      currentOnError = typeof listener === 'function' ? listener : undefined;
    },

    get onStatusChange() {
      return currentOnStatusChange;
    },
    set onStatusChange(listener: STTEngineOptions['onStatusChange']) {
      currentOnStatusChange =
        typeof listener === 'function' ? listener : undefined;
    },

    get onNoSpeechAbort() {
      return currentOnNoSpeechAbort;
    },
    set onNoSpeechAbort(listener: STTEngineOptions['onNoSpeechAbort']) {
      currentOnNoSpeechAbort =
        typeof listener === 'function' ? listener : undefined;
    },

    get getAssistantActive() {
      return currentGetAssistantActive;
    },
    set getAssistantActive(getter: STTEngineOptions['getAssistantActive']) {
      currentGetAssistantActive =
        typeof getter === 'function' ? getter : undefined;
    },

    get getSpeechDuration() {
      return currentGetSpeechDuration;
    },
    set getSpeechDuration(getter: STTEngineOptions['getSpeechDuration']) {
      currentGetSpeechDuration =
        typeof getter === 'function' ? getter : undefined;
    },

    get getContinuousSession() {
      return currentGetContinuousSession;
    },
    set getContinuousSession(getter: STTEngineOptions['getContinuousSession']) {
      currentGetContinuousSession =
        typeof getter === 'function' ? getter : undefined;
    },

    async startListening(): Promise<void> {
      const speechWindow =
        typeof window === 'object' && window !== null
          ? (window as unknown as WindowWithSpeech)
          : null;
      const SpeechRecognition = speechWindow
        ? speechWindow.SpeechRecognition || speechWindow.webkitSpeechRecognition
        : null;

      if (typeof SpeechRecognition !== 'function') {
        const unsupportedMessage = getSttMessage(engine.locale, 'unsupported');
        if (typeof currentOnError === 'function') {
          currentOnError(unsupportedMessage, false);
        }
        return;
      }

      if (typeof state.recognition === 'object' && state.recognition !== null) {
        try {
          state.recognition.abort();
        } catch (_abortError) {}
        state.recognition = null;
      }

      try {
        if (typeof currentOnStatusChange === 'function') {
          currentOnStatusChange(
            false,
            getSttMessage(engine.locale, 'requestPermission')
          );
        }
        await ensureMicMonitor();
      } catch (_permissionError) {
        const micErrorMessage = getSttMessage(engine.locale, 'micError');
        if (typeof currentOnError === 'function') {
          currentOnError(micErrorMessage, true);
        }
        return;
      }

      const recognitionInstance = new SpeechRecognition();
      recognitionInstance.continuous = false;
      recognitionInstance.interimResults = true;
      recognitionInstance.lang = engine.locale || DEFAULT_LOCALE;
      recognitionInstance.maxAlternatives = 1;

      recognitionInstance.onstart = (): void => {
        state.isListening = true;
        store.setState({ isListening: true });
        state.interimStartTime = 0;
        if (typeof currentOnStatusChange === 'function') {
          currentOnStatusChange(
            true,
            getSttMessage(engine.locale, 'listening')
          );
        }
      };

      recognitionInstance.onend = (): void => {
        const wasListening = state.isListening;
        state.isListening = false;
        store.setState({ isListening: false });
        if (typeof currentOnStatusChange === 'function') {
          currentOnStatusChange(false, '', state.isAborted);
        }

        const isContinuousSession =
          typeof currentGetContinuousSession === 'function'
            ? currentGetContinuousSession()
            : false;
        if (isContinuousSession === false && wasListening === true) {
          stopMicMonitor();
        }
      };

      recognitionInstance.onerror = (
        event: SpeechRecognitionErrorEvent
      ): void => {
        const recognitionError = event.error;
        if (recognitionError === 'aborted') {
          return;
        }

        if (recognitionError === 'not-allowed') {
          const permissionDeniedMessage = getSttMessage(
            engine.locale,
            'permissionDenied'
          );
          if (typeof currentOnError === 'function') {
            currentOnError(permissionDeniedMessage, true);
          }
          return;
        }

        if (recognitionError === 'no-speech') {
          engine.consecutiveNoSpeechCount += 1;
          const isContinuousSession =
            typeof currentGetContinuousSession === 'function'
              ? currentGetContinuousSession()
              : false;
          if (
            engine.consecutiveNoSpeechCount >= 4 &&
            isContinuousSession === true
          ) {
            if (typeof currentOnNoSpeechAbort === 'function') {
              currentOnNoSpeechAbort();
            }
            return;
          }
        }

        const noSpeechMessage = getSttMessage(engine.locale, 'noSpeech', {
          error: recognitionError
        });
        if (typeof currentOnError === 'function') {
          currentOnError(noSpeechMessage, false);
        }
      };

      recognitionInstance.onresult = (event: SpeechRecognitionEvent): void => {
        let recognizedText = '';
        let isFinal = false;

        const resultsLength = event.results.length;
        for (
          let resultIndex = event.resultIndex;
          resultIndex < resultsLength;
          resultIndex++
        ) {
          const speechResult = event.results[resultIndex];
          if (typeof speechResult?.[0]?.transcript === 'string') {
            recognizedText += speechResult[0].transcript;
          }
          if (speechResult.isFinal === true) {
            isFinal = true;
          }
        }

        if (recognizedText.trim() === '') {
          return;
        }

        engine.consecutiveNoSpeechCount = 0;

        if (isFinal === true) {
          state.interimStartTime = 0;
          if (typeof currentOnResult === 'function') {
            currentOnResult(recognizedText, true, false);
          }
          return;
        }

        if (state.interimStartTime === 0) {
          state.interimStartTime = performance.now();
        }

        const elapsed = performance.now() - state.interimStartTime;
        if (elapsed > 2000 && recognizedText.trim().length >= 4) {
          state.interimStartTime = 0;
          try {
            recognitionInstance.stop();
          } catch (_stopError) {}
          if (typeof currentOnResult === 'function') {
            currentOnResult(recognizedText, true, false);
          }
          return;
        }

        if (typeof currentOnResult === 'function') {
          currentOnResult(recognizedText, false, true);
        }
      };

      recognitionInstance.onaudiostart = (): void => {};
      recognitionInstance.onspeechstart = (): void => {
        engine.consecutiveNoSpeechCount = 0;
      };
      recognitionInstance.onspeechend = (): void => {};
      recognitionInstance.onaudioend = (): void => {};

      state.recognition = recognitionInstance;
      state.isAborted = false;
      store.setState({ isAborted: false });

      try {
        recognitionInstance.start();
      } catch (startError: unknown) {
        state.isListening = false;
        store.setState({ isListening: false });
        const startFailedMessage = getSttMessage(engine.locale, 'startFailed', {
          error:
            typeof startError === 'object' &&
            startError !== null &&
            'message' in startError &&
            typeof (startError as { message: unknown }).message === 'string'
              ? (startError as { message: string }).message
              : String(startError)
        });
        if (typeof currentOnError === 'function') {
          currentOnError(startFailedMessage, false);
        }
      }
    },

    stopListening(): void {
      state.isAborted = true;
      store.setState({ isAborted: true });
      if (typeof state.recognition === 'object' && state.recognition !== null) {
        try {
          state.recognition.abort();
        } catch (_abortError) {}
        state.recognition = null;
      }
      state.isListening = false;
      store.setState({ isListening: false });
      stopMicMonitor();
    }
  };

  return engine;
}
