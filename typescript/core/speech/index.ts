import {
  DEFAULT_LOCALE,
  DEFAULT_TTS_ENDPOINT,
  GENDER_MAP
} from '@/core/constants';
import { createBaseStore } from '@/core/store';
import { assignPropertySafely } from '@/core/utils';
import type { Gender } from '@/core/types';
import { getSttMessage, initDefaultSTTEngine, validateSTTEngine } from './stt';
import {
  resolveNeuralVoice,
  initDefaultTTSEngine,
  validateTTSEngine
} from './tts';
import type {
  SpeechEngine,
  SpeechEngineOptions,
  SpeechEngineState,
  STTEngine,
  STTEngineOptions,
  TTSEngine,
  TTSEngineOptions,
  TTSEngineState,
  TTSSpeakOptions,
  SpokenAudioState
} from './types';

interface OriginalTtsCallbacks {
  onSpeakStart?: TTSEngineOptions['onSpeakStart'];
  onSpeaking?: TTSEngineOptions['onSpeaking'];
  onSpeakEnd?: TTSEngineOptions['onSpeakEnd'];
  onSpeechWait?: TTSEngineOptions['onSpeechWait'];
  onSpokenDisplayTextChange?: TTSEngineOptions['onSpokenDisplayTextChange'];
}

interface OriginalSttCallbacks {
  onResult?: STTEngineOptions['onResult'];
  onMicLevel?: STTEngineOptions['onMicLevel'];
  onBargeIn?: STTEngineOptions['onBargeIn'];
  onError?: STTEngineOptions['onError'];
  onStatusChange?: STTEngineOptions['onStatusChange'];
  onNoSpeechAbort?: STTEngineOptions['onNoSpeechAbort'];
  hasCustomGetAssistantActive: boolean;
  hasCustomGetSpeechDuration: boolean;
  hasCustomGetContinuousSession: boolean;
}

const prebuiltTtsOriginalCallbacks = new WeakMap<
  object,
  OriginalTtsCallbacks
>();

const prebuiltSttOriginalCallbacks = new WeakMap<
  object,
  OriginalSttCallbacks
>();

function chainCallback<TArgs extends unknown[]>(
  originalFn: ((...args: TArgs) => void) | undefined,
  coordinatorFn: ((...args: TArgs) => void) | undefined
): (...args: TArgs) => void {
  return (...args: TArgs): void => {
    if (typeof originalFn === 'function') {
      try {
        originalFn(...args);
      } finally {
        if (typeof coordinatorFn === 'function') {
          coordinatorFn(...args);
        }
      }
      return;
    }
    if (typeof coordinatorFn === 'function') {
      coordinatorFn(...args);
    }
  };
}

export * from './types';
export * from './tts';
export * from './stt';

/**
 * Validates whether the provided SpeechEngine instance complies with the SpeechEngine interface specification.
 *
 * @param engine - SpeechEngine instance to validate.
 * @returns Object containing validation result and missing properties/methods array.
 */
export function validateSpeechEngine(engine: unknown): {
  isValid: boolean;
  missing: string[];
} {
  const missing: string[] = [];
  if (typeof engine !== 'object' || engine === null) {
    missing.push('engine instance');
  } else {
    const rec = engine as Record<string, unknown>;
    [
      'speak',
      'stopSpeaking',
      'computeMouth',
      'beginSpeech',
      'pushSpeech',
      'endSpeech',
      'setLocale',
      'setGender'
    ].forEach((methodName) => {
      if (typeof rec[methodName] !== 'function') {
        missing.push(`${methodName}()`);
      }
    });
    ['isSpeaking', 'isListening'].forEach((propertyName) => {
      if (!(propertyName in rec)) {
        missing.push(propertyName);
      }
    });
  }
  return { isValid: missing.length === 0, missing };
}

/**
 * Segments a streaming sentence text buffer into ready-to-synthesize sentences.
 * Monitors character accumulation and immediately slices complete sentences upon encountering end punctuation.
 * Features safeguards for long clauses that split early at comma boundaries to reduce initial speech synthesis latency.
 *
 * @param state - State object containing the streaming text buffer.
 * @param force - Whether to forcefully extract all remaining buffer content (e.g. stream finished).
 * @returns Array of sentences ready for TTS synthesis.
 */
export function drainSentences(
  state: { sentenceBuffer: string },
  force: boolean = false
): string[] {
  if (
    typeof state !== 'object' ||
    state === null ||
    typeof state.sentenceBuffer !== 'string'
  ) {
    return [];
  }

  let sentenceBuffer = state.sentenceBuffer;
  const extractedSentences: string[] = [];

  while (sentenceBuffer.length > 0) {
    // Look for end-of-sentence punctuation: Chinese punctuation [。！？!?；;\n…\r] or English period + whitespace/newline
    const punctuationMatch = sentenceBuffer.match(/[。！？!?；;\n…\r]|\.\s+/);
    if (
      punctuationMatch !== null &&
      typeof punctuationMatch.index === 'number'
    ) {
      const cutPosition = punctuationMatch.index + punctuationMatch[0].length;
      const sentence = sentenceBuffer.slice(0, cutPosition).trim();
      sentenceBuffer = sentenceBuffer.slice(cutPosition);
      if (sentence !== '') {
        extractedSentences.push(sentence);
      }
    } else if (sentenceBuffer.length >= 40) {
      // If length reaches 40 characters without end punctuation, split early at comma to avoid delay
      const commaMatch = sentenceBuffer.match(/[，,]\s*/);
      if (
        commaMatch !== null &&
        typeof commaMatch.index === 'number' &&
        commaMatch.index >= 12
      ) {
        const cutPosition = commaMatch.index + commaMatch[0].length;
        const sentence = sentenceBuffer.slice(0, cutPosition).trim();
        sentenceBuffer = sentenceBuffer.slice(cutPosition);
        if (sentence !== '') {
          extractedSentences.push(sentence);
        }
      } else if (sentenceBuffer.length >= 80) {
        // 80-character fallback split
        const sentence = sentenceBuffer.slice(0, 80).trim();
        sentenceBuffer = sentenceBuffer.slice(80);
        if (sentence !== '') {
          extractedSentences.push(sentence);
        }
      } else {
        break;
      }
    } else {
      break;
    }
  }

  if (force === true && sentenceBuffer.trim() !== '') {
    extractedSentences.push(sentenceBuffer.trim());
    sentenceBuffer = '';
  }

  state.sentenceBuffer = sentenceBuffer;
  return extractedSentences;
}

/**
 * Extended internal interface for SpeechEngine state.
 */
export type InternalSpeechStoreState = SpeechEngineState;

/**
 * Extended interface for SpeechEngine with internal helper properties.
 */
export interface InternalSpeechEngine extends SpeechEngine {
  _onTTSSpeakEnd: () => void;
  consecutiveNoSpeechCount: number;
  onTapTimer: boolean;
}

/**
 * Creates and initializes the central Speech Orchestrator engine coordinating STT and TTS subsystems.
 * Handles speech recognition, audio synthesis, barge-in interrupts, event dispatching, and streaming LLM chunk queuing.
 * Supports custom STT and TTS engine injection via `customEngines`.
 *
 * @param options - Speech engine initialization options.
 * @returns SpeechEngine controller instance.
 */
export async function initSpeechEngine(
  options: SpeechEngineOptions = {}
): Promise<SpeechEngine> {
  const {
    customEngines = {},
    ttsEndpoint,
    neuralVoice,
    ttsFetchAudio,
    playbackRate,
    isMuted
  } = options;
  let sttEngine: STTEngine | null = null;
  let ttsEngine: TTSEngine | null = null;

  const resolvedGender: Gender =
    typeof options.gender === 'string' &&
    options.gender !== '' &&
    (Object.values(GENDER_MAP) as string[]).includes(options.gender)
      ? options.gender
      : GENDER_MAP.female;

  const resolvedLocale =
    typeof options.locale === 'string' && options.locale !== ''
      ? options.locale
      : DEFAULT_LOCALE;

  const resolvedTtsEndpoint =
    typeof ttsEndpoint === 'string' ? ttsEndpoint : DEFAULT_TTS_ENDPOINT;

  const resolvedNeuralVoice = resolveNeuralVoice(
    neuralVoice,
    resolvedLocale,
    resolvedGender
  );

  const resolvedIsMuted = isMuted === true;

  const resolvedPlaybackRate =
    typeof playbackRate === 'number' &&
    Number.isFinite(playbackRate) === true &&
    playbackRate > 0
      ? playbackRate
      : 1.0;

  const store = createBaseStore<InternalSpeechStoreState>({
    isSpeaking: false,
    isListening: false,
    spokenDisplayText: '',
    spokenAudioState: {
      text: '',
      seq: 0,
      options: {}
    },
    gender: resolvedGender,
    ttsEndpoint: resolvedTtsEndpoint,
    neuralVoice: resolvedNeuralVoice,
    speakSeq: 0,
    isMuted: resolvedIsMuted,
    playbackRate: resolvedPlaybackRate,
    isContinuousSession: false,
    isProcessing: false,
    assistantSpeechStartedAt: 0,
    locale: resolvedLocale
  });

  const emitSpeakStart = (audioText: string): void => {
    if (typeof options.onSpeakStart === 'function') {
      options.onSpeakStart(audioText);
    }
  };

  const emitSpeaking = (audioText: string): void => {
    if (typeof options.onSpeaking === 'function') {
      options.onSpeaking(audioText);
    }
  };

  const emitSpeakEnd = (): void => {
    if (typeof options.onSpeakEnd === 'function') {
      options.onSpeakEnd();
    }
  };

  const emitVoiceStatusChange = (
    isContinuousSession: boolean,
    text?: string,
    state?: string,
    level?: number
  ): void => {
    if (typeof speechEngine.onVoiceStatusChange === 'function') {
      speechEngine.onVoiceStatusChange(isContinuousSession, text, state, level);
    }
  };

  const emitMicStateChange = (
    isListening: boolean,
    isContinuousSession: boolean
  ): void => {
    if (typeof speechEngine.onMicStateChange === 'function') {
      speechEngine.onMicStateChange(isListening, isContinuousSession);
    }
  };

  const emitLanguageChange = (
    locale: string,
    label: string,
    shortLabel?: string
  ): void => {
    if (typeof speechEngine.onLanguageChange === 'function') {
      speechEngine.onLanguageChange(locale, label, shortLabel);
    }
  };

  let isSpokenAudioStateDispatching = false;
  let spokenAudioStartNotifiedSeq: number | null = null;
  let spokenAudioSpeakingNotifiedSeq: number | null = null;

  let spokenDisplayTextTimer: ReturnType<typeof setTimeout> | null = null;
  store.subscribe('spokenDisplayText', (displayText: string) => {
    if (typeof displayText === 'string' && displayText !== '') {
      if (typeof options.onSpokenDisplayTextChange === 'function') {
        options.onSpokenDisplayTextChange(displayText);
      }
      if (spokenDisplayTextTimer !== null) {
        clearTimeout(spokenDisplayTextTimer);
      }
      spokenDisplayTextTimer = setTimeout(() => {
        if (
          store.getState().isSpeaking !== true &&
          typeof options.onSpokenDisplayTextTimeout === 'function'
        ) {
          options.onSpokenDisplayTextTimeout();
          store.setState({ spokenDisplayText: '' });
        }
      }, 6000);
    }
  });

  let isSyncingFromSubEngine = false;
  let isStoppingTts = false;

  const syncNeuralVoiceFromTts = (): void => {
    if (ttsEngine !== null && typeof ttsEngine.getState === 'function') {
      const ttsNeuralVoice = ttsEngine.getState()?.neuralVoice;
      if (
        typeof ttsNeuralVoice === 'string' &&
        ttsNeuralVoice !== '' &&
        store.getState().neuralVoice !== ttsNeuralVoice
      ) {
        isSyncingFromSubEngine = true;
        try {
          store.setState({ neuralVoice: ttsNeuralVoice });
        } finally {
          isSyncingFromSubEngine = false;
        }
      }
    }
  };

  store.subscribe('gender', (newGender: Gender) => {
    if (isSyncingFromSubEngine === true) {
      return;
    }
    if (
      ttsEngine !== null &&
      typeof ttsEngine.setGender === 'function' &&
      (typeof ttsEngine.getState !== 'function' ||
        ttsEngine.getState()?.gender !== newGender)
    ) {
      ttsEngine.setGender(newGender);
      syncNeuralVoiceFromTts();
    }
  });

  store.subscribe('locale', (newLocale: string) => {
    if (isSyncingFromSubEngine === true) {
      return;
    }
    if (
      sttEngine !== null &&
      typeof sttEngine.setLocale === 'function' &&
      sttEngine.locale !== newLocale
    ) {
      sttEngine.setLocale(newLocale);
    }
    if (
      ttsEngine !== null &&
      typeof ttsEngine.setLocale === 'function' &&
      ttsEngine.locale !== newLocale
    ) {
      ttsEngine.setLocale(newLocale);
      syncNeuralVoiceFromTts();
    }
  });

  store.subscribe('isMuted', (isMuted: boolean) => {
    if (isSyncingFromSubEngine === true) {
      return;
    }
    if (ttsEngine !== null) {
      assignPropertySafely(ttsEngine, 'isMuted', isMuted, 'ttsEngine');
    }
  });

  store.subscribe('playbackRate', (newRate: number) => {
    if (isSyncingFromSubEngine === true) {
      return;
    }
    if (ttsEngine !== null) {
      assignPropertySafely(ttsEngine, 'playbackRate', newRate, 'ttsEngine');
    }
  });

  store.subscribe('ttsEndpoint', (newEndpoint: string) => {
    if (isSyncingFromSubEngine === true) {
      return;
    }
    const resolvedEndpoint = typeof newEndpoint === 'string' ? newEndpoint : '';
    if (
      ttsEngine !== null &&
      typeof ttsEngine.setState === 'function' &&
      (typeof ttsEngine.getState !== 'function' ||
        ttsEngine.getState()?.ttsEndpoint !== resolvedEndpoint)
    ) {
      ttsEngine.setState({ ttsEndpoint: resolvedEndpoint });
    }
  });

  store.subscribe('neuralVoice', (newVoice?: string) => {
    if (isSyncingFromSubEngine === true) {
      return;
    }
    const resolvedVoice = newVoice || '';
    if (
      ttsEngine !== null &&
      typeof ttsEngine.setState === 'function' &&
      (typeof ttsEngine.getState !== 'function' ||
        ttsEngine.getState()?.neuralVoice !== resolvedVoice)
    ) {
      ttsEngine.setState({ neuralVoice: resolvedVoice });
    }
  });

  store.subscribe('spokenAudioState', (audioState: SpokenAudioState) => {
    if (typeof audioState?.text === 'string' && audioState.text.trim() !== '') {
      store.setState({ spokenDisplayText: audioState.text });
      emitSpeakStart(audioState.text);
      emitSpeaking(audioState.text);
      isSpokenAudioStateDispatching = true;
      try {
        speechEngine.speak(
          audioState.text,
          typeof audioState.options === 'object' && audioState.options !== null
            ? audioState.options
            : { instant: true }
        );
        spokenAudioStartNotifiedSeq = speechEngine.speakSeq;
        spokenAudioSpeakingNotifiedSeq = speechEngine.speakSeq;
      } finally {
        isSpokenAudioStateDispatching = false;
      }
    }
  });

  // --- TTS Setup ---
  const ttsOptions: TTSEngineOptions = {
    ttsEndpoint: resolvedTtsEndpoint,
    neuralVoice:
      typeof neuralVoice !== 'undefined' ? neuralVoice : resolvedNeuralVoice,
    fetchAudio: typeof ttsFetchAudio === 'function' ? ttsFetchAudio : undefined,
    playbackRate: resolvedPlaybackRate,
    isMuted: resolvedIsMuted,
    gender: store.getState().gender,
    locale: store.getState().locale,
    onSpokenDisplayTextChange: (audioText?: string) => {
      store.setState({ spokenDisplayText: audioText || '' });
    },
    onSpeakStart: (audioText?: string) => {
      store.setState({
        isSpeaking: true,
        assistantSpeechStartedAt: performance.now()
      });
      if (
        isSpokenAudioStateDispatching === true ||
        (spokenAudioStartNotifiedSeq !== null &&
          spokenAudioStartNotifiedSeq === speechEngine.speakSeq)
      ) {
        spokenAudioStartNotifiedSeq = null;
        return;
      }
      if (typeof audioText === 'string' && audioText !== '') {
        emitSpeakStart(audioText);
      }
    },
    onSpeaking: (audioText?: string) => {
      if (
        isSpokenAudioStateDispatching === true ||
        (spokenAudioSpeakingNotifiedSeq !== null &&
          spokenAudioSpeakingNotifiedSeq === speechEngine.speakSeq)
      ) {
        spokenAudioSpeakingNotifiedSeq = null;
        return;
      }
      if (typeof audioText === 'string' && audioText !== '') {
        emitSpeaking(audioText);
      }
    },
    onSpeakEnd: () => {
      if (
        typeof (speechEngine as InternalSpeechEngine)._onTTSSpeakEnd ===
        'function'
      ) {
        (speechEngine as InternalSpeechEngine)._onTTSSpeakEnd();
      }
    },
    onSpeechWait: (speechSequenceId?: number) => {
      if (typeof options.onSpeechWait === 'function') {
        options.onSpeechWait(speechSequenceId);
      }
    }
  };

  if (typeof customEngines?.tts !== 'undefined' && customEngines.tts !== null) {
    try {
      const customInstance =
        typeof customEngines.tts === 'function'
          ? await customEngines.tts(ttsOptions)
          : customEngines.tts;
      const validation = validateTTSEngine(customInstance);
      if (validation.isValid === true) {
        ttsEngine = customInstance;
      } else {
        console.error(
          `[AvatarBot] Custom ttsEngine validation failed, missing implementations: ${validation.missing.join(', ')}. Falling back to default engine.`
        );
      }
    } catch (error) {
      console.error('[AvatarBot] Error initializing custom ttsEngine:', error);
    }
  }
  if (ttsEngine === null) {
    ttsEngine = initDefaultTTSEngine(ttsOptions);
  }

  const isPrebuiltCustomTts =
    typeof customEngines?.tts === 'object' &&
    customEngines.tts !== null &&
    ttsEngine === customEngines.tts;

  let didChainOnSpeakEnd = false;

  if (isPrebuiltCustomTts === true) {
    const ttsState =
      typeof ttsEngine.getState === 'function'
        ? ttsEngine.getState()
        : undefined;
    const reverseSyncUpdates: Partial<InternalSpeechStoreState> = {};

    const existingIsMuted =
      typeof ttsEngine.isMuted === 'boolean'
        ? ttsEngine.isMuted
        : typeof ttsState?.isMuted === 'boolean'
          ? ttsState.isMuted
          : undefined;
    if (typeof existingIsMuted === 'boolean') {
      reverseSyncUpdates.isMuted = existingIsMuted;
    }

    const existingPlaybackRate =
      typeof ttsEngine.playbackRate === 'number' &&
      Number.isFinite(ttsEngine.playbackRate) === true &&
      ttsEngine.playbackRate > 0
        ? ttsEngine.playbackRate
        : typeof ttsState?.playbackRate === 'number' &&
            Number.isFinite(ttsState.playbackRate) === true &&
            ttsState.playbackRate > 0
          ? ttsState.playbackRate
          : undefined;
    if (typeof existingPlaybackRate === 'number') {
      reverseSyncUpdates.playbackRate = existingPlaybackRate;
    }

    if (
      typeof ttsState?.neuralVoice === 'string' &&
      ttsState.neuralVoice !== ''
    ) {
      reverseSyncUpdates.neuralVoice = ttsState.neuralVoice;
    }

    if (
      typeof ttsState?.gender === 'string' &&
      ttsState.gender !== '' &&
      (Object.values(GENDER_MAP) as string[]).includes(ttsState.gender)
    ) {
      reverseSyncUpdates.gender = ttsState.gender;
    }

    const existingLocale =
      typeof ttsEngine.locale === 'string' && ttsEngine.locale !== ''
        ? ttsEngine.locale
        : typeof ttsState?.locale === 'string' && ttsState.locale !== ''
          ? ttsState.locale
          : undefined;
    if (typeof existingLocale === 'string') {
      reverseSyncUpdates.locale = existingLocale;
    }

    if (typeof ttsState?.ttsEndpoint === 'string') {
      reverseSyncUpdates.ttsEndpoint = ttsState.ttsEndpoint;
    }

    if (Object.keys(reverseSyncUpdates).length > 0) {
      isSyncingFromSubEngine = true;
      try {
        store.setState(reverseSyncUpdates);
      } finally {
        isSyncingFromSubEngine = false;
      }
    }

    if (typeof isMuted === 'boolean') {
      const didApplyMuted =
        ttsEngine.isMuted === isMuted ||
        assignPropertySafely(ttsEngine, 'isMuted', isMuted, 'ttsEngine');
      if (didApplyMuted === true && store.getState().isMuted !== isMuted) {
        isSyncingFromSubEngine = true;
        try {
          store.setState({ isMuted });
        } finally {
          isSyncingFromSubEngine = false;
        }
      }
    }

    if (
      typeof playbackRate === 'number' &&
      Number.isFinite(playbackRate) === true &&
      playbackRate > 0
    ) {
      const didApplyRate =
        ttsEngine.playbackRate === playbackRate ||
        assignPropertySafely(
          ttsEngine,
          'playbackRate',
          playbackRate,
          'ttsEngine'
        );
      if (
        didApplyRate === true &&
        store.getState().playbackRate !== playbackRate
      ) {
        isSyncingFromSubEngine = true;
        try {
          store.setState({ playbackRate });
        } finally {
          isSyncingFromSubEngine = false;
        }
      }
    }

    let originals = prebuiltTtsOriginalCallbacks.get(ttsEngine);
    if (originals === undefined) {
      originals = {
        onSpeakStart:
          typeof ttsEngine.onSpeakStart === 'function'
            ? ttsEngine.onSpeakStart
            : undefined,
        onSpeaking:
          typeof ttsEngine.onSpeaking === 'function'
            ? ttsEngine.onSpeaking
            : undefined,
        onSpeakEnd:
          typeof ttsEngine.onSpeakEnd === 'function'
            ? ttsEngine.onSpeakEnd
            : undefined,
        onSpeechWait:
          typeof ttsEngine.onSpeechWait === 'function'
            ? ttsEngine.onSpeechWait
            : undefined,
        onSpokenDisplayTextChange:
          typeof ttsEngine.onSpokenDisplayTextChange === 'function'
            ? ttsEngine.onSpokenDisplayTextChange
            : undefined
      };
      prebuiltTtsOriginalCallbacks.set(ttsEngine, originals);
    }

    if ('onSpeakStart' in ttsEngine) {
      assignPropertySafely(
        ttsEngine,
        'onSpeakStart',
        chainCallback(originals.onSpeakStart, ttsOptions.onSpeakStart),
        'ttsEngine'
      );
    }
    if ('onSpeaking' in ttsEngine) {
      assignPropertySafely(
        ttsEngine,
        'onSpeaking',
        chainCallback(originals.onSpeaking, ttsOptions.onSpeaking),
        'ttsEngine'
      );
    }
    if ('onSpeakEnd' in ttsEngine) {
      didChainOnSpeakEnd = assignPropertySafely(
        ttsEngine,
        'onSpeakEnd',
        chainCallback(originals.onSpeakEnd, ttsOptions.onSpeakEnd),
        'ttsEngine'
      );
    }
    if ('onSpeechWait' in ttsEngine) {
      assignPropertySafely(
        ttsEngine,
        'onSpeechWait',
        chainCallback(originals.onSpeechWait, ttsOptions.onSpeechWait),
        'ttsEngine'
      );
    }
    if ('onSpokenDisplayTextChange' in ttsEngine) {
      assignPropertySafely(
        ttsEngine,
        'onSpokenDisplayTextChange',
        chainCallback(
          originals.onSpokenDisplayTextChange,
          ttsOptions.onSpokenDisplayTextChange
        ),
        'ttsEngine'
      );
    }
  } else {
    syncNeuralVoiceFromTts();
  }

  const shouldUseSpeakingEndFallback =
    isPrebuiltCustomTts === true && didChainOnSpeakEnd === false;

  const speechEngine: InternalSpeechEngine = {
    subscribe: store.subscribe,
    getState: store.getState,
    setState: store.setState,

    get ttsEngine(): TTSEngine | null {
      return ttsEngine;
    },

    get sttEngine(): STTEngine | null {
      return sttEngine;
    },

    get gender(): Gender {
      return store.getState().gender;
    },
    setGender(newGender: Gender): void {
      store.setState({ gender: newGender });
    },

    onVoiceStatusChange: options.onVoiceStatusChange,
    onMicStateChange: options.onMicStateChange,
    onLanguageChange: options.onLanguageChange,

    get ttsEndpoint(): string {
      return store.getState().ttsEndpoint;
    },
    set ttsEndpoint(newEndpoint: string) {
      store.setState({ ttsEndpoint: newEndpoint });
    },

    get neuralVoice(): string {
      return store.getState().neuralVoice || '';
    },
    set neuralVoice(newNeuralVoice: string) {
      store.setState({ neuralVoice: newNeuralVoice });
    },

    get speakSeq(): number {
      return store.getState().speakSeq;
    },
    set speakSeq(newSpeakSeq: number) {
      store.setState({ speakSeq: newSpeakSeq });
    },

    get isSpeaking(): boolean {
      return (
        store.getState().isSpeaking === true || ttsEngine?.isSpeaking === true
      );
    },
    get isListening(): boolean {
      return sttEngine !== null ? sttEngine.isListening : false;
    },

    get isMuted(): boolean {
      return store.getState().isMuted;
    },
    set isMuted(newIsMuted: boolean) {
      store.setState({ isMuted: newIsMuted });
    },

    get playbackRate(): number {
      return store.getState().playbackRate;
    },
    set playbackRate(newRate: number) {
      const safeRate =
        typeof newRate === 'number' &&
        Number.isFinite(newRate) === true &&
        newRate > 0
          ? newRate
          : 1.0;
      store.setState({ playbackRate: safeRate });
      if (ttsEngine !== null && ttsEngine.playbackRate !== safeRate) {
        assignPropertySafely(ttsEngine, 'playbackRate', safeRate, 'ttsEngine');
      }
    },

    get consecutiveNoSpeechCount(): number {
      if (sttEngine !== null) {
        return typeof sttEngine.consecutiveNoSpeechCount === 'number'
          ? sttEngine.consecutiveNoSpeechCount
          : 0;
      }
      return 0;
    },
    set consecutiveNoSpeechCount(value: number) {
      if (sttEngine !== null) {
        assignPropertySafely(
          sttEngine,
          'consecutiveNoSpeechCount',
          value,
          'sttEngine'
        );
      }
    },

    onTapTimer: false,

    get isContinuousSession(): boolean {
      return store.getState().isContinuousSession;
    },
    set isContinuousSession(newIsContinuousSession: boolean) {
      store.setState({ isContinuousSession: newIsContinuousSession });
    },
    get isProcessing(): boolean {
      return store.getState().isProcessing;
    },
    set isProcessing(newIsProcessing: boolean) {
      store.setState({ isProcessing: newIsProcessing });
    },
    get assistantSpeechStartedAt(): number {
      return store.getState().assistantSpeechStartedAt;
    },
    set assistantSpeechStartedAt(timestamp: number) {
      store.setState({ assistantSpeechStartedAt: timestamp });
    },

    get spokenDisplayText(): string {
      return store.getState().spokenDisplayText;
    },
    set spokenDisplayText(newDisplayText: string) {
      store.setState({ spokenDisplayText: newDisplayText });
    },

    speak(text: string, speakOptions?: TTSSpeakOptions): void {
      speechEngine.assistantSpeechStartedAt = performance.now();
      if (typeof text === 'string' && text.trim() !== '') {
        speechEngine.spokenDisplayText = text.trim();
      }
      if (ttsEngine !== null) {
        ttsEngine.speak(text, speakOptions);
        if (typeof ttsEngine.getState === 'function') {
          const ttsSpeakSeq = ttsEngine.getState()?.speakSeq;
          if (
            typeof ttsSpeakSeq === 'number' &&
            Number.isFinite(ttsSpeakSeq) === true
          ) {
            speechEngine.speakSeq = ttsSpeakSeq;
          }
        }
      }
    },

    get spokenAudioText(): string {
      return store.getState().spokenAudioState?.text || '';
    },
    set spokenAudioText(newAudioText: string) {
      const safeText = typeof newAudioText === 'string' ? newAudioText : '';
      store.setState((prevState) => ({
        spokenAudioState: {
          text: safeText,
          seq: (prevState.spokenAudioState?.seq || 0) + 1,
          options: { instant: true },
          timestamp: Date.now()
        }
      }));
    },

    get spokenAudioState(): SpokenAudioState {
      return store.getState().spokenAudioState;
    },

    stopSpeaking(): void {
      speechEngine.speakSeq++;
      spokenAudioStartNotifiedSeq = null;
      spokenAudioSpeakingNotifiedSeq = null;
      store.setState({ isSpeaking: false });
      if (ttsEngine !== null) {
        isStoppingTts = true;
        try {
          ttsEngine.stop();
        } finally {
          isStoppingTts = false;
        }
      }
    },

    interruptForVoice(): void {
      speechEngine.speakSeq++;
      if (typeof options.onInterrupt === 'function') {
        options.onInterrupt();
      }
      speechEngine.stopSpeaking();
      speechEngine.isProcessing = false;
      emitVoiceStatusChange(
        speechEngine.isContinuousSession,
        '已停止回答，請繼續說…',
        'listening',
        0
      );
      setTimeout(() => {
        if (
          speechEngine.isContinuousSession === true &&
          speechEngine.isListening !== true
        ) {
          speechEngine.startListening();
        }
      }, 100);
    },

    computeMouth(): number {
      return ttsEngine !== null ? ttsEngine.computeMouth() : 0;
    },

    triggerTap(): void {
      if (typeof options.onTapAvatar === 'function') {
        options.onTapAvatar();
      }
    },

    stopVoiceSession(message?: string): void {
      speechEngine.isContinuousSession = false;
      speechEngine.isProcessing = false;
      speechEngine.stopSpeaking();
      if (sttEngine !== null && typeof sttEngine.stopListening === 'function') {
        sttEngine.stopListening();
      }
      emitVoiceStatusChange(false, '', '', 0);
      if (typeof message === 'string' && message !== '') {
        speechEngine.spokenDisplayText = message;
      }
    },

    setMic(isListening: boolean): void {
      emitMicStateChange(isListening, speechEngine.isContinuousSession);
    },

    startListening(): void {
      if (
        speechEngine.isSpeaking === true ||
        speechEngine.isProcessing === true
      ) {
        speechEngine.stopSpeaking();
      }
      if (
        sttEngine !== null &&
        typeof sttEngine.startListening === 'function'
      ) {
        const startResult: unknown = sttEngine.startListening();
        if (
          typeof startResult === 'object' &&
          startResult !== null &&
          'catch' in startResult &&
          typeof (startResult as Promise<void>).catch === 'function'
        ) {
          (startResult as Promise<void>).catch((error: unknown) => {
            store.setState({ isListening: false });
            console.warn('[AvatarBot] sttEngine.startListening failed:', error);
          });
        }
      }
    },

    preloadAudio(text: string): Promise<AudioBuffer | null> | void {
      if (typeof ttsEngine?.preloadAudio === 'function') {
        return ttsEngine.preloadAudio(text);
      }
    },

    get locale(): string {
      return store.getState().locale;
    },
    setLocale(locale: string): void {
      store.setState({ locale });
      let label = '語音預設';
      let shortLabel = '';
      if (/en/i.test(locale)) {
        label = '英文 (English)';
        shortLabel = 'English';
      } else if (/ja/i.test(locale)) {
        label = '日文 (日本語)';
        shortLabel = '日本語';
      } else if (/ko/i.test(locale)) {
        label = '韓文 (한국어)';
        shortLabel = '한국어';
      } else if (/zh/i.test(locale)) {
        label = '繁體中文';
        shortLabel = '中文';
      }
      emitLanguageChange(locale, label, shortLabel);
    },

    beginSpeech(): number {
      speechEngine.stopSpeaking();
      if (ttsEngine !== null && typeof ttsEngine.beginSpeech === 'function') {
        speechEngine.speakSeq = ttsEngine.beginSpeech();
      } else {
        speechEngine.speakSeq++;
      }
      return speechEngine.speakSeq;
    },

    pushSpeech(
      speechSequenceId: number,
      text: string,
      speakOptions: TTSSpeakOptions = {}
    ): void {
      if (speechSequenceId !== speechEngine.speakSeq) {
        return;
      }

      if (ttsEngine !== null) {
        if (typeof ttsEngine.pushSpeech === 'function') {
          ttsEngine.pushSpeech(speechSequenceId, text, speakOptions);
        } else {
          ttsEngine.speak(text, speakOptions);
        }
      }
    },

    endSpeech(speechSequenceId: number): void {
      if (speechSequenceId !== speechEngine.speakSeq) {
        return;
      }
      if (ttsEngine !== null) {
        if (typeof ttsEngine.endSpeech === 'function') {
          ttsEngine.endSpeech(speechSequenceId);
        } else {
          if (ttsEngine.isSpeaking !== true) {
            speechEngine.onUtteranceEnd();
          }
        }
      }
    },

    _onTTSSpeakEnd(): void {
      store.setState({ isSpeaking: false });
      speechEngine.onUtteranceEnd();
      if (spokenDisplayTextTimer !== null) {
        clearTimeout(spokenDisplayTextTimer);
      }
      spokenDisplayTextTimer = setTimeout(() => {
        if (typeof options.onSpokenDisplayTextTimeout === 'function') {
          options.onSpokenDisplayTextTimeout();
          store.setState({ spokenDisplayText: '' });
        }
      }, 4000);
      emitSpeakEnd();
    },

    onUtteranceEnd(): void {
      speechEngine.isProcessing = false;
      if (
        speechEngine.isContinuousSession === true &&
        speechEngine.isListening !== true
      ) {
        speechEngine.startListening();
      }
    }
  };

  if (typeof ttsEngine.subscribe === 'function') {
    let prevTtsSpeaking = ttsEngine.isSpeaking === true;
    ttsEngine.subscribe('isSpeaking', (isSpeakingState: boolean) => {
      const nextSpeaking = isSpeakingState === true;
      const updates: Partial<InternalSpeechStoreState> = {
        isSpeaking: nextSpeaking
      };
      if (prevTtsSpeaking === false && nextSpeaking === true) {
        updates.assistantSpeechStartedAt = performance.now();
      }
      const wasSpeaking = prevTtsSpeaking;
      prevTtsSpeaking = nextSpeaking;
      store.setState(updates);

      if (
        shouldUseSpeakingEndFallback === true &&
        isStoppingTts === false &&
        wasSpeaking === true &&
        nextSpeaking === false
      ) {
        const ttsState =
          typeof ttsEngine?.getState === 'function'
            ? (ttsEngine.getState() as
                | (Partial<TTSEngineState> & { speechEnded?: boolean })
                | undefined)
            : undefined;
        const hasPendingQueue =
          Array.isArray(ttsState?.speechQueue) &&
          ttsState.speechQueue.length > 0;
        const isStreamOpen = ttsState?.speechEnded === false;
        if (hasPendingQueue === false && isStreamOpen === false) {
          speechEngine._onTTSSpeakEnd();
        }
      }
    });
  }

  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', () => {
      if (
        document.hidden === true &&
        speechEngine.isContinuousSession === true
      ) {
        speechEngine.stopVoiceSession(
          getSttMessage(speechEngine.locale, 'bgStop')
        );
      }
    });
  }

  // --- STT Setup ---
  const sttOptions: STTEngineOptions = {
    locale: store.getState().locale,
    getAssistantActive: () =>
      speechEngine.isSpeaking === true || speechEngine.isProcessing === true,
    getSpeechDuration: () =>
      performance.now() -
      (typeof speechEngine.assistantSpeechStartedAt === 'number' &&
      speechEngine.assistantSpeechStartedAt > 0
        ? speechEngine.assistantSpeechStartedAt
        : performance.now()),
    getContinuousSession: () => speechEngine.isContinuousSession,
    onResult: (text: string, isFinal: boolean) => {
      if (isFinal === true) {
        if (typeof options.onUserInput === 'function') {
          options.onUserInput(text);
        }
      } else {
        speechEngine.spokenDisplayText = '你：' + text + '…';
        emitVoiceStatusChange(
          speechEngine.isContinuousSession,
          '正在辨識：' + text,
          'listening',
          0
        );
      }
    },
    onMicLevel: (
      _rmsLevel: number,
      showVoiceUI: boolean,
      stateString: string,
      levelAmp: number
    ) => {
      emitVoiceStatusChange(showVoiceUI, undefined, stateString, levelAmp);
    },
    onBargeIn: () => {
      if (typeof speechEngine.interruptForVoice === 'function') {
        speechEngine.interruptForVoice();
      }
    },
    onError: (errorMessage: string, isNotAllowed: boolean) => {
      if (isNotAllowed === true) {
        speechEngine.isContinuousSession = false;
        speechEngine.spokenDisplayText = errorMessage;
        emitVoiceStatusChange(
          speechEngine.isContinuousSession,
          '麥克風權限被拒絕',
          '',
          0
        );
      } else {
        speechEngine.spokenDisplayText = errorMessage;
      }
    },
    onStatusChange: (isListening: boolean, statusMessage?: string) => {
      store.setState({ isListening });
      emitMicStateChange(isListening, speechEngine.isContinuousSession);
      if (typeof statusMessage === 'string' && statusMessage !== '') {
        emitVoiceStatusChange(
          speechEngine.isContinuousSession,
          statusMessage,
          isListening === true ? 'listening' : 'thinking',
          0
        );
      }
    },
    onNoSpeechAbort: () => {
      speechEngine.stopVoiceSession(
        getSttMessage(speechEngine.locale, 'noSpeechAbort')
      );
    }
  };

  if (typeof customEngines?.stt !== 'undefined' && customEngines.stt !== null) {
    try {
      const customInstance =
        typeof customEngines.stt === 'function'
          ? await customEngines.stt(sttOptions)
          : customEngines.stt;
      const validation = validateSTTEngine(customInstance);
      if (validation.isValid === true) {
        sttEngine = customInstance;
      } else {
        console.error(
          `[AvatarBot] Custom sttEngine validation failed, missing implementations: ${validation.missing.join(', ')}. Falling back to default engine.`
        );
      }
    } catch (error) {
      console.error('[AvatarBot] Error initializing custom sttEngine:', error);
    }
  }
  if (sttEngine === null) {
    sttEngine = initDefaultSTTEngine(sttOptions);
  }

  const isPrebuiltCustomStt =
    typeof customEngines?.stt === 'object' &&
    customEngines.stt !== null &&
    sttEngine === customEngines.stt;

  if (isPrebuiltCustomStt === true) {
    const sttState =
      typeof sttEngine.getState === 'function'
        ? sttEngine.getState()
        : undefined;
    const existingIsListening =
      typeof sttEngine.isListening === 'boolean'
        ? sttEngine.isListening
        : typeof sttState?.isListening === 'boolean'
          ? sttState.isListening
          : undefined;
    if (
      typeof existingIsListening === 'boolean' &&
      store.getState().isListening !== existingIsListening
    ) {
      isSyncingFromSubEngine = true;
      try {
        store.setState({ isListening: existingIsListening });
      } finally {
        isSyncingFromSubEngine = false;
      }
    }

    let originals = prebuiltSttOriginalCallbacks.get(sttEngine);
    if (originals === undefined) {
      originals = {
        onResult:
          typeof sttEngine.onResult === 'function'
            ? sttEngine.onResult
            : undefined,
        onMicLevel:
          typeof sttEngine.onMicLevel === 'function'
            ? sttEngine.onMicLevel
            : undefined,
        onBargeIn:
          typeof sttEngine.onBargeIn === 'function'
            ? sttEngine.onBargeIn
            : undefined,
        onError:
          typeof sttEngine.onError === 'function'
            ? sttEngine.onError
            : undefined,
        onStatusChange:
          typeof sttEngine.onStatusChange === 'function'
            ? sttEngine.onStatusChange
            : undefined,
        onNoSpeechAbort:
          typeof sttEngine.onNoSpeechAbort === 'function'
            ? sttEngine.onNoSpeechAbort
            : undefined,
        hasCustomGetAssistantActive:
          typeof sttEngine.getAssistantActive === 'function',
        hasCustomGetSpeechDuration:
          typeof sttEngine.getSpeechDuration === 'function',
        hasCustomGetContinuousSession:
          typeof sttEngine.getContinuousSession === 'function'
      };
      prebuiltSttOriginalCallbacks.set(sttEngine, originals);
    }

    if ('onResult' in sttEngine) {
      assignPropertySafely(
        sttEngine,
        'onResult',
        chainCallback(originals.onResult, sttOptions.onResult),
        'sttEngine'
      );
    }
    if ('onMicLevel' in sttEngine) {
      assignPropertySafely(
        sttEngine,
        'onMicLevel',
        chainCallback(originals.onMicLevel, sttOptions.onMicLevel),
        'sttEngine'
      );
    }
    if ('onBargeIn' in sttEngine) {
      assignPropertySafely(
        sttEngine,
        'onBargeIn',
        chainCallback(originals.onBargeIn, sttOptions.onBargeIn),
        'sttEngine'
      );
    }
    if ('onError' in sttEngine) {
      assignPropertySafely(
        sttEngine,
        'onError',
        chainCallback(originals.onError, sttOptions.onError),
        'sttEngine'
      );
    }
    if ('onStatusChange' in sttEngine) {
      assignPropertySafely(
        sttEngine,
        'onStatusChange',
        chainCallback(originals.onStatusChange, sttOptions.onStatusChange),
        'sttEngine'
      );
    }
    if ('onNoSpeechAbort' in sttEngine) {
      assignPropertySafely(
        sttEngine,
        'onNoSpeechAbort',
        chainCallback(originals.onNoSpeechAbort, sttOptions.onNoSpeechAbort),
        'sttEngine'
      );
    }

    if (
      originals.hasCustomGetAssistantActive === false &&
      'getAssistantActive' in sttEngine
    ) {
      assignPropertySafely(
        sttEngine,
        'getAssistantActive',
        sttOptions.getAssistantActive,
        'sttEngine'
      );
    }
    if (
      originals.hasCustomGetSpeechDuration === false &&
      'getSpeechDuration' in sttEngine
    ) {
      assignPropertySafely(
        sttEngine,
        'getSpeechDuration',
        sttOptions.getSpeechDuration,
        'sttEngine'
      );
    }
    if (
      originals.hasCustomGetContinuousSession === false &&
      'getContinuousSession' in sttEngine
    ) {
      assignPropertySafely(
        sttEngine,
        'getContinuousSession',
        sttOptions.getContinuousSession,
        'sttEngine'
      );
    }
  }

  if (typeof sttEngine.subscribe === 'function') {
    sttEngine.subscribe('isListening', (isListeningState: boolean) => {
      store.setState({ isListening: isListeningState });
    });
  }

  return speechEngine;
}
