import {
  GENDER_MAP,
  DEFAULT_LOCALE,
  SUPPORTED_LOCALES,
  DEFAULT_FEMALE_NEURAL_VOICE,
  DEFAULT_MALE_NEURAL_VOICE
} from '@/core/constants';
import { createBaseStore } from '@/core/store';
import type { Gender } from '@/core/types';
import type {
  NeuralVoiceConfig,
  NeuralVoiceGenderMap,
  TTSEngine,
  TTSEngineOptions,
  TTSEngineState,
  TTSSpeakOptions
} from './types';

/**
 * Extended internal state for the Text-to-Speech (TTS) engine.
 */
export interface InternalTTSEngineState extends TTSEngineState {
  audioCtx: AudioContext | null;
  isSpeechPlaying: boolean;
  speechEnded: boolean;
  hasStartedSpeaking: boolean;
  speakBrowserTimer: ReturnType<typeof setTimeout> | number | null;
  mouthRafId: number;
  currentSource: AudioBufferSourceNode | null;
  neuralDisabled: boolean;
  audioCacheKey: string | null;
  audioPrep: Promise<AudioBuffer | null> | null;
  cachedAudioBuffer: AudioBuffer | null;
}

/**
 * Validates whether the provided Text-to-Speech (TTS) engine complies with the TTSEngine interface specification.
 *
 * @param engine - TTS engine instance to validate.
 * @returns Object containing validation result and missing properties/methods array.
 */
export function validateTTSEngine(engine: unknown): {
  isValid: boolean;
  missing: string[];
} {
  const missing: string[] = [];
  if (typeof engine !== 'object' || engine === null) {
    missing.push('engine instance');
  } else {
    const rec = engine as Record<string, unknown>;
    ['speak', 'stop', 'computeMouth', 'setGender', 'setLocale'].forEach(
      (methodName) => {
        if (typeof rec[methodName] !== 'function') {
          missing.push(`${methodName}()`);
        }
      }
    );
    ['isSpeaking', 'isMuted'].forEach((propertyName) => {
      if (!(propertyName in rec)) {
        missing.push(propertyName);
      }
    });
  }
  return { isValid: missing.length === 0, missing };
}

/**
 * Loads the matching browser native voice (SpeechSynthesisVoice) based on specified gender and locale.
 * Prioritizes high-quality natural voices by name patterns, falling back to locale-matched default voices.
 *
 * @param gender - Voice gender ('female' | 'male').
 * @param locale - Language locale code (e.g., 'zh-TW', 'en-US', 'ja-JP', 'ko-KR').
 * @returns Matched voice object, or null if unavailable.
 */
export function loadVoice(
  gender: string,
  locale: string = DEFAULT_LOCALE
): SpeechSynthesisVoice | null {
  if (
    typeof window === 'undefined' ||
    typeof window.speechSynthesis !== 'object' ||
    window.speechSynthesis === null ||
    typeof window.speechSynthesis.getVoices !== 'function'
  ) {
    return null;
  }
  const voices = window.speechSynthesis.getVoices();
  const findMatchingVoice = (
    voicePattern: RegExp
  ): SpeechSynthesisVoice | undefined => {
    // 優先挑選非 Google 遠端語音（避免桌機 Chrome 遠端連線問題）
    const preferredVoice = voices.find(
      (voice) =>
        voicePattern.test(`${voice.name} ${voice.lang}`) === true &&
        !/Google/i.test(voice.name)
    );
    if (preferredVoice !== undefined) {
      return preferredVoice;
    }
    // 若無非 Google 語音（如 Android 裝置），允許選用 Google 語音
    return voices.find(
      (voice) => voicePattern.test(`${voice.name} ${voice.lang}`) === true
    );
  };

  const normalizedLocale =
    typeof locale === 'string' && locale !== ''
      ? locale.toLowerCase()
      : 'zh-tw';
  let matchedVoice: SpeechSynthesisVoice | undefined = undefined;

  if (normalizedLocale.startsWith('en') === true) {
    if (gender === GENDER_MAP.male) {
      matchedVoice = findMatchingVoice(
        /(Guy|Christopher|Eric|Davis|Alex|Daniel|Fred|Oliver|Aaron).*en/i
      );
    } else if (gender === GENDER_MAP.female) {
      matchedVoice = findMatchingVoice(
        /(Jenny|Aria|Sara|Zira|Samantha|Victoria|Karen).*en/i
      );
    }
    return (
      matchedVoice ||
      findMatchingVoice(/Microsoft.*en/i) ||
      findMatchingVoice(/en[-_]US/i) ||
      findMatchingVoice(/^en/i) ||
      voices.find((voice) => /en/i.test(voice.lang) === true) ||
      null
    );
  }

  if (normalizedLocale.startsWith('ja') === true) {
    if (gender === GENDER_MAP.male) {
      matchedVoice = findMatchingVoice(
        /(Keita|Daichi|Ichiro|Otoya|Takumi).*ja/i
      );
    } else if (gender === GENDER_MAP.female) {
      matchedVoice = findMatchingVoice(/(Nanami|Ayumi|Haruka|Kyoko).*ja/i);
    }
    return (
      matchedVoice ||
      findMatchingVoice(/Microsoft.*ja/i) ||
      findMatchingVoice(/ja[-_]JP/i) ||
      findMatchingVoice(/^ja/i) ||
      voices.find((voice) => /ja/i.test(voice.lang) === true) ||
      null
    );
  }

  if (normalizedLocale.startsWith('ko') === true) {
    if (gender === GENDER_MAP.male) {
      matchedVoice = findMatchingVoice(/(InJoon|GookMin|Minsu).*ko/i);
    } else if (gender === GENDER_MAP.female) {
      matchedVoice = findMatchingVoice(/(SunHi|Heami|Yuna).*ko/i);
    }
    return (
      matchedVoice ||
      findMatchingVoice(/Microsoft.*ko/i) ||
      findMatchingVoice(/ko[-_]KR/i) ||
      findMatchingVoice(/^ko/i) ||
      voices.find((voice) => /ko/i.test(voice.lang) === true) ||
      null
    );
  }

  if (normalizedLocale.startsWith('zh') === true) {
    if (gender === GENDER_MAP.male) {
      // 階梯 1：優先繁體中文男聲 (zh-TW / zh-HK，例如 Windows 雲哲、志偉；macOS/iOS Danny)
      matchedVoice =
        findMatchingVoice(
          /(YunJhe|YunJian|YunXia|雲哲|雲健|雲夏|Zhiwei|志偉|Danny).*zh[-_](TW|HK)/i
        ) || findMatchingVoice(/(YunJhe|雲哲|Zhiwei|志偉|Danny)/i);

      // 階梯 2：次選簡體中文男聲 (例如 macOS/iOS 內建之 Liang 梁、Bowen 博文；Windows 之 Yunxi 雲希、Kangkang 康康)
      if (matchedVoice === undefined) {
        matchedVoice = findMatchingVoice(
          /(Liang|Bowen|Dawei|Yunxi|Yunyang|Kangkang|梁|博文|大衛|雲希|雲揚|康康).*zh/i
        );
      }

      // 階梯 3：泛用男聲標籤 (如包含 'Male' 或 '男' 之中文語音)
      if (matchedVoice === undefined) {
        matchedVoice = findMatchingVoice(/(Male|男).*zh/i);
      }

      // 階梯 4（保底）：若設備完全無男聲，先排除已知女聲再尋找，若無才退回任何中文語音
      if (matchedVoice === undefined) {
        matchedVoice =
          voices.find(
            (voice) =>
              /zh/i.test(voice.lang) === true &&
              !/(HsiaoChen|HsiaoYu|Mei-Jia|Ting-Ting|Sin-ji|Yating|Hanhan|曉臻|曉雨|美佳|婷婷|善知|雅婷|涵涵|Female|女)/i.test(
                voice.name
              )
          ) ||
          findMatchingVoice(/Microsoft.*zh[-_]TW/i) ||
          findMatchingVoice(/zh[-_]TW/i) ||
          findMatchingVoice(/^zh/i) ||
          voices.find((voice) => /zh/i.test(voice.lang) === true);
      }

      return matchedVoice || null;
    } else if (gender === GENDER_MAP.female) {
      // 繁體中文女聲 (Windows: HsiaoChen, HsiaoYu, Yating; macOS/iOS: Mei-Jia)
      matchedVoice =
        findMatchingVoice(
          /(HsiaoChen|HsiaoYu|Mei-Jia|Yating|Hanhan|曉臻|曉雨|美佳|雅婷|涵涵).*zh/i
        ) ||
        findMatchingVoice(
          /(Xiaoxiao|Xiaoyi|Ting-Ting|Sin-ji|曉曉|曉伊|婷婷|善知).*zh/i
        ) ||
        findMatchingVoice(/(Female|女).*zh/i);

      return (
        matchedVoice ||
        findMatchingVoice(/Microsoft.*zh[-_]TW/i) ||
        findMatchingVoice(/zh[-_]TW/i) ||
        findMatchingVoice(/^zh/i) ||
        voices.find((voice) => /zh/i.test(voice.lang) === true) ||
        null
      );
    }

    return (
      findMatchingVoice(/Microsoft.*zh[-_]TW/i) ||
      findMatchingVoice(/zh[-_]TW/i) ||
      findMatchingVoice(/^zh/i) ||
      voices.find((voice) => /zh/i.test(voice.lang) === true) ||
      null
    );
  }

  // Dynamic match for any other custom locale (e.g. 'fr-FR', 'de-DE', 'es-ES')
  const normalizedLangTag = normalizedLocale.replace(/_/g, '-');
  const langPrefix = normalizedLangTag.split('-')[0];

  const exactLocaleMatch =
    voices.find(
      (voice) =>
        voice.lang.replace(/_/g, '-').toLowerCase() === normalizedLangTag &&
        !/Google/i.test(voice.name)
    ) ||
    voices.find(
      (voice) =>
        voice.lang.replace(/_/g, '-').toLowerCase() === normalizedLangTag
    );

  if (exactLocaleMatch !== undefined) {
    return exactLocaleMatch;
  }

  if (langPrefix !== '') {
    const prefixLocaleMatch =
      voices.find((voice) => {
        const voiceLang = voice.lang.replace(/_/g, '-').toLowerCase();
        return (
          (voiceLang === langPrefix ||
            voiceLang.startsWith(`${langPrefix}-`)) &&
          !/Google/i.test(voice.name)
        );
      }) ||
      voices.find((voice) => {
        const voiceLang = voice.lang.replace(/_/g, '-').toLowerCase();
        return (
          voiceLang === langPrefix || voiceLang.startsWith(`${langPrefix}-`)
        );
      });

    if (prefixLocaleMatch !== undefined) {
      return prefixLocaleMatch;
    }
  }

  return null;
}

/**
 * Splits a continuous long text into an array of short, speakable sentences for TTS playback.
 * Performs intelligent segmentation based on punctuation marks and sentence length limits, merging short fragments.
 *
 * @param text - Full raw text to segment.
 * @returns Array of segmented speakable sentences.
 */
export function splitSentences(text: string): string[] {
  const sentenceList: string[] = [];
  let currentBuffer = '';
  const rawText = typeof text === 'string' ? text : '';

  for (const character of rawText) {
    currentBuffer += character;
    if (/[。！？!?；;\n…]/.test(character) === true) {
      if (currentBuffer.trim() !== '') {
        sentenceList.push(currentBuffer.trim());
      }
      currentBuffer = '';
    } else if (currentBuffer.length >= 80) {
      const splitIndex = Math.max(
        currentBuffer.lastIndexOf('，'),
        currentBuffer.lastIndexOf(',')
      );
      if (splitIndex > 20) {
        sentenceList.push(currentBuffer.slice(0, splitIndex + 1).trim());
        currentBuffer = currentBuffer.slice(splitIndex + 1);
      } else {
        sentenceList.push(currentBuffer.trim());
        currentBuffer = '';
      }
    }
  }

  if (currentBuffer.trim() !== '') {
    sentenceList.push(currentBuffer.trim());
  }

  const mergedSentences: string[] = [];
  for (const sentence of sentenceList) {
    if (
      mergedSentences.length > 0 &&
      (sentence.length < 3 ||
        mergedSentences[mergedSentences.length - 1].length < 3)
    ) {
      mergedSentences[mergedSentences.length - 1] += sentence;
    } else {
      mergedSentences.push(sentence);
    }
  }

  while (mergedSentences.length > 10) {
    const combinedSentences: string[] = [];
    for (let index = 0; index < mergedSentences.length; index += 2) {
      const nextSentence =
        typeof mergedSentences[index + 1] === 'string'
          ? mergedSentences[index + 1]
          : '';
      combinedSentences.push(mergedSentences[index] + nextSentence);
    }
    mergedSentences.length = 0;
    mergedSentences.push(...combinedSentences);
  }

  return mergedSentences;
}

/**
 * Resolves the default neural voice model identifier for the specified language locale and gender.
 *
 * @param locale - Language locale code (e.g., 'zh-TW', 'en-US', 'ja-JP', 'ko-KR').
 * @param gender - Character voice gender ('female' | 'male'). Defaults to 'female'.
 * @returns Default neural voice model identifier string.
 */
export function localeVoice(
  locale?: string,
  gender: string = GENDER_MAP.female
): string {
  const normalizedLocale = typeof locale === 'string' ? locale : '';
  const isMale = gender === GENDER_MAP.male;

  if (/^en/i.test(normalizedLocale) === true) {
    return isMale ? 'en-US-GuyNeural' : 'en-US-JennyNeural';
  }
  if (/^ja/i.test(normalizedLocale) === true) {
    return isMale ? 'ja-JP-KeitaNeural' : 'ja-JP-NanamiNeural';
  }
  if (/^ko/i.test(normalizedLocale) === true) {
    return isMale ? 'ko-KR-InJoonNeural' : 'ko-KR-SunHiNeural';
  }
  return isMale ? DEFAULT_MALE_NEURAL_VOICE : DEFAULT_FEMALE_NEURAL_VOICE;
}

/**
 * Extracts a neural voice ID string from a per-locale entry (fixed string or gender map).
 */
function extractVoiceFromGenderMap(
  entry: NeuralVoiceGenderMap | undefined,
  gender: Gender
): string {
  if (typeof entry === 'string') {
    const trimmed = entry.trim();
    if (trimmed !== '') {
      return trimmed;
    }
    return '';
  }
  if (typeof entry === 'object' && entry !== null) {
    const genderVoice = entry[gender];
    if (typeof genderVoice === 'string' && genderVoice.trim() !== '') {
      return genderVoice.trim();
    }
  }
  return '';
}

/**
 * Resolves a neural voice identifier from a declarative `NeuralVoiceConfig` (string, JSON map, or resolver function)
 * for the given locale and gender, falling back to built-in `localeVoice()`.
 *
 * Resolution priority:
 * 1. Function resolver `(locale, gender) => voiceId`
 * 2. Non-empty string (initial voice ID)
 * 3. JSON object: exact locale key (case-insensitive) -> language prefix key -> flat gender key (`{ female, male }`)
 * 4. Built-in `localeVoice(locale, gender)`
 *
 * @param config - Neural voice string, locale/gender JSON map, or resolver function.
 * @param locale - Target language locale code (e.g. 'zh-TW', 'en-US', 'fr-FR').
 * @param gender - Target character voice gender ('female' | 'male').
 * @returns Resolved neural voice model identifier string.
 */
export function resolveNeuralVoice(
  config?: NeuralVoiceConfig | null,
  locale?: string,
  gender: Gender = GENDER_MAP.female
): string {
  const resolvedLocale =
    typeof locale === 'string' && locale.trim() !== ''
      ? locale.trim()
      : DEFAULT_LOCALE;
  const resolvedGender: Gender =
    typeof gender === 'string' && gender !== '' ? gender : GENDER_MAP.female;

  if (typeof config === 'function') {
    const dynamicVoice = config(resolvedLocale, resolvedGender);
    if (typeof dynamicVoice === 'string' && dynamicVoice.trim() !== '') {
      return dynamicVoice.trim();
    }
    return localeVoice(resolvedLocale, resolvedGender);
  }

  if (typeof config === 'string') {
    const trimmed = config.trim();
    if (trimmed !== '') {
      return trimmed;
    }
    return localeVoice(resolvedLocale, resolvedGender);
  }

  if (
    typeof config === 'object' &&
    config !== null &&
    Array.isArray(config) === false
  ) {
    const normalizedLocaleLower = resolvedLocale
      .replace(/_/g, '-')
      .toLowerCase();
    const langPrefix = normalizedLocaleLower.split('-')[0];
    const configKeys = Object.keys(config);

    // 1. Exact locale key (case-insensitive)
    const exactKey = configKeys.find(
      (key) => key.replace(/_/g, '-').toLowerCase() === normalizedLocaleLower
    );
    if (typeof exactKey === 'string') {
      const matched = extractVoiceFromGenderMap(
        config[exactKey],
        resolvedGender
      );
      if (matched !== '') {
        return matched;
      }
    }

    // 2. Language prefix key (e.g. 'fr' for 'fr-FR')
    if (langPrefix !== '' && langPrefix !== normalizedLocaleLower) {
      const prefixKey = configKeys.find(
        (key) => key.replace(/_/g, '-').toLowerCase() === langPrefix
      );
      if (typeof prefixKey === 'string') {
        const matched = extractVoiceFromGenderMap(
          config[prefixKey],
          resolvedGender
        );
        if (matched !== '') {
          return matched;
        }
      }
    }

    // 3. Flat gender key (e.g. { female: '...', male: '...' })
    const flatGenderEntry = config[resolvedGender];
    if (typeof flatGenderEntry === 'string' && flatGenderEntry.trim() !== '') {
      return flatGenderEntry.trim();
    }
  }

  return localeVoice(resolvedLocale, resolvedGender);
}

/**
 * Creates and initializes the default Text-to-Speech (TTS) engine.
 * Manages neural voice API fetching, Web Audio playback, browser SpeechSynthesis fallback, and real-time lip sync viseme computation.
 *
 * @param options - Initialization options and event callbacks.
 * @returns Initialized TTS engine controller instance.
 */
export function initDefaultTTSEngine(
  options: TTSEngineOptions = {}
): TTSEngine {
  const {
    ttsEndpoint = '',
    neuralVoice = '',
    fetchAudio,
    playbackRate,
    isMuted,
    gender = GENDER_MAP.female,
    locale = DEFAULT_LOCALE
  } = options;

  let currentOnSpeakStart = options.onSpeakStart;
  let currentOnSpeaking = options.onSpeaking;
  let currentOnSpeakEnd = options.onSpeakEnd;
  let currentOnSpeechWait = options.onSpeechWait;
  let currentOnSpokenDisplayTextChange = options.onSpokenDisplayTextChange;

  const customFetchAudio = typeof fetchAudio === 'function' ? fetchAudio : null;

  // Preserve JSON map or function resolver across setLocale() / setGender().
  // A plain string neuralVoice applies on initialization only, preserving built-in localeVoice() switching on locale/gender change.
  const persistentVoiceConfig: NeuralVoiceConfig | null =
    typeof neuralVoice === 'function' ||
    (typeof neuralVoice === 'object' &&
      neuralVoice !== null &&
      Array.isArray(neuralVoice) === false)
      ? neuralVoice
      : null;

  const initialLocale =
    typeof locale === 'string' && locale.trim() !== ''
      ? locale.trim()
      : DEFAULT_LOCALE;

  const resolvedNeuralVoice = resolveNeuralVoice(
    neuralVoice,
    initialLocale,
    gender
  );

  const resolvedPlaybackRate =
    typeof playbackRate === 'number' &&
    Number.isFinite(playbackRate) === true &&
    playbackRate > 0
      ? playbackRate
      : 1.0;

  const resolvedIsMuted = isMuted === true;

  const store = createBaseStore<InternalTTSEngineState>({
    ttsEndpoint: typeof ttsEndpoint === 'string' ? ttsEndpoint : '',
    neuralVoice: resolvedNeuralVoice,
    gender,
    locale: initialLocale,
    isSpeaking: false,
    isMuted: resolvedIsMuted,
    speechQueue: [],
    audioCtx: null,
    browserVoice: null,
    speakSeq: 0,
    isSpeechPlaying: false,
    speechEnded: false,
    hasStartedSpeaking: false,
    speakBrowserTimer: 0,
    mouthRafId: 0,
    currentSource: null,
    neuralDisabled: false,
    audioCacheKey: null,
    audioPrep: null,
    cachedAudioBuffer: null,
    playbackRate: resolvedPlaybackRate,
    mouthTarget: 0.7,
    mouthValue: 0,
    audioMouth: 0,
    useAudioMouth: false
  });

  const state = store.getState();
  const activeTTSAbortControllers = new Set<AbortController>();
  let activeUtterance: SpeechSynthesisUtterance | null = null;

  const hasNeuralSource = (): boolean => {
    if (customFetchAudio !== null) {
      return true;
    }
    const currentEndpoint = store.getState().ttsEndpoint;
    return typeof currentEndpoint === 'string' && currentEndpoint.trim() !== '';
  };

  store.subscribe('ttsEndpoint', (nextEndpoint: string) => {
    if (typeof nextEndpoint === 'string' && nextEndpoint.trim() !== '') {
      state.neuralDisabled = false;
      state.audioCacheKey = null;
      state.audioPrep = null;
      state.cachedAudioBuffer = null;
    }
  });

  const buildAudioCacheKey = (targetText: string): string => {
    const currentState = store.getState();
    return [
      currentState.gender,
      currentState.locale,
      currentState.neuralVoice || '',
      targetText
    ].join('\n');
  };

  const engine: TTSEngine = {
    subscribe: store.subscribe,
    getState: store.getState as () => TTSEngineState,
    setState: store.setState as (
      updates:
        | Partial<TTSEngineState>
        | ((state: TTSEngineState) => Partial<TTSEngineState>)
    ) => void,

    get isSpeaking(): boolean {
      return store.getState().isSpeaking;
    },
    get isMuted(): boolean {
      return store.getState().isMuted;
    },
    set isMuted(value: boolean) {
      store.setState({ isMuted: value });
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
      store.setState({
        playbackRate: safeRate
      });
    },

    beginSpeech(): number {
      engine.stop();
      state.speechQueue = [];
      state.speechEnded = false;
      state.hasStartedSpeaking = false;
      state.isSpeechPlaying = false;
      state.useAudioMouth = false;
      state.audioMouth = 0;
      state.speakSeq += 1;
      return state.speakSeq;
    },

    pushSpeech(
      speechSequenceId: number,
      text: string,
      pushOptions: TTSSpeakOptions = {}
    ): void {
      if (speechSequenceId !== state.speakSeq || this.isMuted === true) {
        return;
      }
      const safeText = typeof text === 'string' ? text.trim() : '';
      if (safeText === '') {
        return;
      }
      state.speechQueue.push({
        text: safeText,
        prefetchPromise: null,
        error: null,
        instant: Boolean(pushOptions.instant)
      });
      prefetchSpeech(speechSequenceId);
      processSpeechQueue(speechSequenceId);
    },

    endSpeech(speechSequenceId: number): void {
      if (speechSequenceId !== state.speakSeq) {
        return;
      }
      state.speechEnded = true;
      processSpeechQueue(speechSequenceId);
    },

    speak(text: string, speakOptions: TTSSpeakOptions = {}): void {
      if (this.isMuted === true) {
        if (typeof currentOnSpeakEnd === 'function') {
          currentOnSpeakEnd();
        }
        return;
      }

      const safeText = (typeof text === 'string' ? text : '').slice(0, 600);
      if (
        speakOptions.updateDisplay !== false &&
        typeof currentOnSpokenDisplayTextChange === 'function'
      ) {
        currentOnSpokenDisplayTextChange(safeText);
      }

      const speechSequenceId = this.beginSpeech ? this.beginSpeech() : 1;
      for (const sentence of splitSentences(safeText)) {
        if (sentence.trim() === '') {
          continue;
        }
        if (typeof this.pushSpeech === 'function') {
          this.pushSpeech(speechSequenceId, sentence.trim(), speakOptions);
        }
      }
      if (typeof this.endSpeech === 'function') {
        this.endSpeech(speechSequenceId);
      }
    },

    stop(): void {
      state.speakSeq += 1;
      state.speechQueue = [];
      state.speechEnded = true;
      state.isSpeechPlaying = false;
      store.setState({ isSpeaking: false });
      for (const abortController of activeTTSAbortControllers) {
        try {
          abortController.abort();
        } catch (_error) {}
      }
      activeTTSAbortControllers.clear();
      try {
        if (
          typeof window === 'object' &&
          window !== null &&
          'speechSynthesis' in window &&
          window.speechSynthesis !== null
        ) {
          window.speechSynthesis.cancel();
        }
      } catch (_error) {}
      try {
        if (state.speakBrowserTimer !== null && state.speakBrowserTimer !== 0) {
          clearTimeout(state.speakBrowserTimer);
          state.speakBrowserTimer = null;
        }
      } catch (_error) {}
      if (activeUtterance !== null) {
        activeUtterance.onend = null;
        activeUtterance.onerror = null;
        activeUtterance.onboundary = null;
        activeUtterance = null;
      }
      if (state.mouthRafId > 0) {
        cancelAnimationFrame(state.mouthRafId);
        state.mouthRafId = 0;
      }
      if (state.currentSource !== null) {
        try {
          state.currentSource.onended = null;
          state.currentSource.disconnect();
          state.currentSource.stop();
        } catch (_error) {}
        state.currentSource = null;
      }
      state.useAudioMouth = false;
      state.audioMouth = 0;
      state.mouthValue = 0;
    },

    computeMouth(): number {
      const currentState = store.getState();
      if (this.isSpeaking === true && currentState.useAudioMouth === true) {
        // Smooth opening response: lower coefficient to naturally transition without high-frequency jitter
        const smoothingFactor =
          currentState.audioMouth > currentState.mouthValue ? 0.42 : 0.22;
        currentState.mouthValue +=
          (currentState.audioMouth - currentState.mouthValue) * smoothingFactor;
      } else if (this.isSpeaking === true) {
        // Browser voice / fallback mode: sample at natural speaking rhythm (~1.6/sec) with smooth lerp
        const currentTimeInSeconds = performance.now() / 1000;
        const targetMouth =
          0.06 +
          0.68 *
            currentState.mouthTarget *
            Math.pow(Math.sin(currentTimeInSeconds * 5.2), 2);
        currentState.mouthValue +=
          (targetMouth - currentState.mouthValue) * 0.32;
      } else {
        // Smooth fade-out close when stopped speaking
        currentState.mouthValue = Math.max(0, currentState.mouthValue - 0.12);
      }
      return currentState.mouthValue;
    },

    setGender(newGender: string): void {
      const currentLocale = store.getState().locale;
      store.setState({
        gender: newGender,
        neuralVoice: resolveNeuralVoice(
          persistentVoiceConfig,
          currentLocale,
          newGender
        ),
        browserVoice: loadVoice(newGender, currentLocale)
      });
    },

    get locale(): string {
      const currentLocale = store.getState().locale;
      return typeof currentLocale === 'string' && currentLocale !== ''
        ? currentLocale
        : DEFAULT_LOCALE;
    },

    setLocale(localeStr: string): void {
      const trimmedLocale =
        typeof localeStr === 'string' ? localeStr.trim() : '';
      const builtInMatched = SUPPORTED_LOCALES.find(
        (supportedLocale) =>
          supportedLocale.toLowerCase() === trimmedLocale.toLowerCase()
      );
      const nextLocale =
        typeof builtInMatched === 'string'
          ? builtInMatched
          : trimmedLocale !== ''
            ? trimmedLocale
            : DEFAULT_LOCALE;
      const currentGender = store.getState().gender;
      store.setState({
        locale: nextLocale,
        neuralVoice: resolveNeuralVoice(
          persistentVoiceConfig,
          nextLocale,
          currentGender
        ),
        browserVoice: loadVoice(currentGender, nextLocale)
      });
    },

    get onSpeakStart() {
      return currentOnSpeakStart;
    },
    set onSpeakStart(listener: ((audioText?: string) => void) | undefined) {
      currentOnSpeakStart =
        typeof listener === 'function' ? listener : undefined;
    },

    get onSpeaking() {
      return currentOnSpeaking;
    },
    set onSpeaking(listener: ((audioText?: string) => void) | undefined) {
      currentOnSpeaking = typeof listener === 'function' ? listener : undefined;
    },

    get onSpeakEnd() {
      return currentOnSpeakEnd;
    },
    set onSpeakEnd(listener: (() => void) | undefined) {
      currentOnSpeakEnd = typeof listener === 'function' ? listener : undefined;
    },

    get onSpeechWait() {
      return currentOnSpeechWait;
    },
    set onSpeechWait(
      listener: ((speechSequenceId?: number) => void) | undefined
    ) {
      currentOnSpeechWait =
        typeof listener === 'function' ? listener : undefined;
    },

    get onSpokenDisplayTextChange() {
      return currentOnSpokenDisplayTextChange;
    },
    set onSpokenDisplayTextChange(
      listener: ((text: string) => void) | undefined
    ) {
      currentOnSpokenDisplayTextChange =
        typeof listener === 'function' ? listener : undefined;
    },

    preloadAudio(text: string): Promise<AudioBuffer | null> {
      if (state.neuralDisabled === true || hasNeuralSource() === false) {
        return Promise.resolve(null);
      }
      const currentState = store.getState();
      const cacheKey = buildAudioCacheKey(text);
      if (
        currentState.audioPrep !== null &&
        currentState.audioPrep !== undefined &&
        currentState.audioCacheKey === cacheKey
      ) {
        return currentState.audioPrep;
      }
      currentState.audioCacheKey = cacheKey;
      currentState.cachedAudioBuffer = null;
      currentState.audioPrep = fetchTTSBuffer(text, true)
        .then((audioBuffer) => {
          if (currentState.audioCacheKey === cacheKey) {
            currentState.cachedAudioBuffer = audioBuffer;
          }
          return audioBuffer;
        })
        .catch((error: unknown) => {
          if (currentState.audioCacheKey === cacheKey) {
            currentState.audioPrep = null;
            currentState.cachedAudioBuffer = null;
          }
          throw error;
        });
      return currentState.audioPrep;
    }
  };

  const getAudioContext = async (): Promise<AudioContext | null> => {
    const currentState = store.getState();
    const AudioContextClass =
      typeof window === 'object' && window !== null
        ? window.AudioContext ||
          (window as unknown as { webkitAudioContext?: typeof AudioContext })
            .webkitAudioContext
        : null;
    if (
      typeof AudioContextClass === 'function' &&
      (currentState.audioCtx instanceof AudioContextClass === false ||
        currentState.audioCtx === null)
    ) {
      store.setState({ audioCtx: new AudioContextClass() });
    }
    const currentAudioContext = store.getState().audioCtx;
    if (
      currentAudioContext !== null &&
      typeof currentAudioContext === 'object' &&
      currentAudioContext.state === 'suspended'
    ) {
      try {
        await currentAudioContext.resume();
      } catch (_error) {}
    }
    return currentAudioContext;
  };

  const fetchTTSBuffer = async (
    text: string,
    isPersistent: boolean = false
  ): Promise<AudioBuffer | null> => {
    if (hasNeuralSource() === false) {
      return null;
    }
    const audioContext = await getAudioContext();
    if (audioContext === null) {
      throw new Error('AudioContext not available');
    }
    const currentState = store.getState();
    const abortController = new AbortController();
    if (isPersistent !== true) {
      activeTTSAbortControllers.add(abortController);
    }
    try {
      if (customFetchAudio !== null) {
        const customArrayBuffer = await customFetchAudio(text, {
          voice: currentState.neuralVoice,
          locale: currentState.locale,
          gender: currentState.gender,
          endpoint: currentState.ttsEndpoint,
          signal: abortController.signal
        });
        if (customArrayBuffer === null) {
          return null;
        }
        if (
          customArrayBuffer instanceof ArrayBuffer === false ||
          customArrayBuffer.byteLength === 0
        ) {
          throw new Error('audio too small');
        }
        return await audioContext.decodeAudioData(customArrayBuffer);
      }

      const querySeparator =
        currentState.ttsEndpoint.indexOf('?') < 0 ? '?' : '&';
      const response = await fetch(
        currentState.ttsEndpoint +
          querySeparator +
          'voice=' +
          encodeURIComponent(currentState.neuralVoice) +
          '&text=' +
          encodeURIComponent(text),
        { signal: abortController.signal }
      );
      if (response.ok === false) {
        throw new Error('http ' + response.status);
      }
      const responseArrayBuffer = await response.arrayBuffer();
      if (responseArrayBuffer.byteLength < 800) {
        throw new Error('audio too small');
      }
      return await audioContext.decodeAudioData(responseArrayBuffer);
    } finally {
      if (isPersistent !== true) {
        activeTTSAbortControllers.delete(abortController);
      }
    }
  };

  const prefetchSpeech = (speechSequenceId: number): void => {
    if (
      speechSequenceId !== state.speakSeq ||
      state.neuralDisabled === true ||
      hasNeuralSource() === false
    ) {
      return;
    }
    for (const queueItem of state.speechQueue.slice(0, 2)) {
      if (queueItem.prefetchPromise === null && queueItem.error === null) {
        const itemCacheKey = buildAudioCacheKey(queueItem.text);
        if (
          state.audioCacheKey === itemCacheKey &&
          state.audioPrep !== null &&
          state.audioPrep !== undefined
        ) {
          if (queueItem.instant !== true || state.cachedAudioBuffer !== null) {
            queueItem.prefetchPromise = state.audioPrep.catch(
              (error: Error) => {
                queueItem.error = error;
                return null;
              }
            );
          }
        } else {
          queueItem.prefetchPromise = fetchTTSBuffer(queueItem.text).catch(
            (error: Error) => {
              queueItem.error = error;
              return null;
            }
          );
        }
      }
    }
  };

  const playBuffer = (
    audioBuffer: AudioBuffer,
    onPlayCompleted?: () => void,
    text?: string
  ): void => {
    const currentState = store.getState();
    if (currentState.audioCtx === null) {
      return;
    }
    const bufferSourceNode = currentState.audioCtx.createBufferSource();
    bufferSourceNode.buffer = audioBuffer;
    if (
      typeof currentState.playbackRate === 'number' &&
      currentState.playbackRate > 0
    ) {
      bufferSourceNode.playbackRate.value = currentState.playbackRate;
    }
    const analyserNode = currentState.audioCtx.createAnalyser();
    analyserNode.fftSize = 128;
    analyserNode.smoothingTimeConstant = 0;
    bufferSourceNode.connect(analyserNode);
    analyserNode.connect(currentState.audioCtx.destination);
    const timeDomainData = new Uint8Array(analyserNode.fftSize);
    currentState.currentSource = bufferSourceNode;
    currentState.useAudioMouth = true;
    store.setState({ isSpeaking: true });
    currentState.audioMouth = 0.12;
    currentState.mouthValue = Math.max(currentState.mouthValue, 0.12);

    const safeText = typeof text === 'string' ? text : '';
    if (currentState.hasStartedSpeaking !== true) {
      currentState.hasStartedSpeaking = true;
      if (typeof currentOnSpeakStart === 'function') {
        currentOnSpeakStart(safeText);
      }
    }
    if (typeof currentOnSpeaking === 'function') {
      currentOnSpeaking(safeText);
    }

    function runAudioVisualizationLoop(): void {
      if (currentState.currentSource !== bufferSourceNode) {
        return;
      }
      analyserNode.getByteTimeDomainData(timeDomainData);
      let sumOfSquares = 0;
      for (
        let sampleIndex = 0;
        sampleIndex < timeDomainData.length;
        sampleIndex += 1
      ) {
        const normalizedSample = (timeDomainData[sampleIndex] - 128) / 128;
        sumOfSquares += normalizedSample * normalizedSample;
      }
      const rootMeanSquare = Math.sqrt(sumOfSquares / timeDomainData.length);
      currentState.audioMouth = Math.min(
        1,
        Math.max(0, (rootMeanSquare - 0.006) * 5.2)
      );
      currentState.mouthRafId = requestAnimationFrame(
        runAudioVisualizationLoop
      );
    }
    currentState.mouthRafId = requestAnimationFrame(runAudioVisualizationLoop);
    bufferSourceNode.onended = () => {
      if (currentState.currentSource !== bufferSourceNode) {
        return;
      }
      if (currentState.mouthRafId > 0) {
        cancelAnimationFrame(currentState.mouthRafId);
        currentState.mouthRafId = 0;
      }
      store.setState({ isSpeaking: false });
      currentState.useAudioMouth = false;
      currentState.audioMouth = 0;
      currentState.currentSource = null;
      if (typeof onPlayCompleted === 'function') {
        onPlayCompleted();
      }
    };
    bufferSourceNode.start(0);
  };

  const handleNeuralVoiceError = (error: unknown): void => {
    const currentState = store.getState();
    const errorMessage =
      typeof error === 'object' &&
      error !== null &&
      'message' in error &&
      typeof (error as { message: unknown }).message === 'string'
        ? (error as { message: string }).message
        : '';
    if (/http 429/.test(errorMessage) === true) {
      console.warn(
        '[AvatarBot] TTS rate limited, falling back to browser synthesis for this sentence'
      );
      return;
    }
    if (
      /http 4\d\d|Failed to fetch|NetworkError|Load failed/i.test(
        errorMessage
      ) === true
    ) {
      currentState.neuralDisabled = true;
    }
    console.warn(
      '[AvatarBot] Neural TTS failed, falling back to browser synthesis:',
      errorMessage
    );
  };

  const speakBrowserChunk = (
    text: string,
    speechSequenceId: number,
    onChunkCompleted?: () => void
  ): void => {
    if (
      engine.isMuted === true ||
      typeof window !== 'object' ||
      window === null ||
      'speechSynthesis' in window === false ||
      window.speechSynthesis === null
    ) {
      if (typeof onChunkCompleted === 'function') {
        onChunkCompleted();
      }
      return;
    }
    const utterance = new SpeechSynthesisUtterance(text);
    activeUtterance = utterance;

    const currentState = store.getState();
    if (currentState.browserVoice === null) {
      store.setState({
        browserVoice: loadVoice(currentState.gender, currentState.locale)
      });
    }
    const currentVoice = store.getState().browserVoice;
    if (currentVoice !== null && currentVoice !== undefined) {
      utterance.voice = currentVoice;
    }
    utterance.lang = currentVoice?.lang || currentState.locale;
    utterance.rate =
      typeof currentState.playbackRate === 'number' &&
      currentState.playbackRate > 0
        ? currentState.playbackRate
        : 1.0;
    utterance.pitch = 1.0;
    utterance.onboundary = () => {
      currentState.mouthTarget = 0.5 + Math.random() * 0.5;
    };

    let isFinished = false;
    const cleanup = (): void => {
      if (
        currentState.speakBrowserTimer !== null &&
        currentState.speakBrowserTimer !== 0
      ) {
        clearTimeout(currentState.speakBrowserTimer);
        currentState.speakBrowserTimer = null;
      }
      if (activeUtterance === utterance) {
        activeUtterance = null;
      }
      utterance.onend = null;
      utterance.onerror = null;
      utterance.onboundary = null;
    };

    const handleFinish = (): void => {
      if (isFinished === true) {
        return;
      }
      isFinished = true;
      cleanup();
      store.setState({ isSpeaking: false });
      if (typeof onChunkCompleted === 'function') {
        onChunkCompleted();
      }
    };

    utterance.onend = handleFinish;
    utterance.onerror = () => {
      handleFinish();
    };

    const effectiveRate =
      typeof currentState.playbackRate === 'number' &&
      currentState.playbackRate > 0
        ? currentState.playbackRate
        : 1.0;
    const baseDurationMs = Math.max(1200, (text.length * 200) / effectiveRate);
    const watchdogDurationMs = Math.min(
      60000,
      Math.max(6000, baseDurationMs * 2.5 + 3000)
    );

    const playUtterance = (): void => {
      if (speechSequenceId !== state.speakSeq) {
        cleanup();
        return;
      }
      try {
        window.speechSynthesis.resume();
      } catch (_error) {}
      window.speechSynthesis.speak(utterance);
      store.setState({ isSpeaking: true });
      currentState.mouthTarget = 0.7;
      const safeText = typeof text === 'string' ? text : '';
      if (currentState.hasStartedSpeaking !== true) {
        currentState.hasStartedSpeaking = true;
        if (typeof currentOnSpeakStart === 'function') {
          currentOnSpeakStart(safeText);
        }
      }
      if (typeof currentOnSpeaking === 'function') {
        currentOnSpeaking(safeText);
      }
      currentState.speakBrowserTimer = setTimeout(() => {
        try {
          window.speechSynthesis.cancel();
        } catch (_error) {}
        handleFinish();
      }, watchdogDurationMs);
    };

    if (
      window.speechSynthesis.pending === true ||
      (window.speechSynthesis.speaking === true &&
        state.isSpeechPlaying === false)
    ) {
      window.speechSynthesis.cancel();
      setTimeout(playUtterance, 120);
    } else {
      playUtterance();
    }
  };

  const processSpeechQueue = async (
    speechSequenceId: number
  ): Promise<void> => {
    if (state.isSpeechPlaying === true || speechSequenceId !== state.speakSeq) {
      return;
    }
    const speechItem = state.speechQueue.shift();
    if (speechItem === undefined) {
      if (state.speechEnded === true) {
        store.setState({ isSpeaking: false });
        if (typeof currentOnSpeakEnd === 'function') {
          currentOnSpeakEnd();
        }
      } else {
        store.setState({ isSpeaking: false });
        if (typeof currentOnSpeechWait === 'function') {
          currentOnSpeechWait(speechSequenceId);
        }
      }
      return;
    }
    state.isSpeechPlaying = true;
    const handleChunkDone = (): void => {
      if (speechSequenceId !== state.speakSeq) {
        return;
      }
      state.isSpeechPlaying = false;
      prefetchSpeech(speechSequenceId);
      processSpeechQueue(speechSequenceId);
    };

    const itemCacheKey = buildAudioCacheKey(speechItem.text);
    const cachedKeyText =
      typeof state.audioCacheKey === 'string'
        ? state.audioCacheKey.split('\n').slice(3).join('\n') ||
          state.audioCacheKey.split('\n')[1]
        : undefined;
    if (
      speechItem.instant === true &&
      state.cachedAudioBuffer === null &&
      speechItem.text === cachedKeyText
    ) {
      if (typeof engine.preloadAudio === 'function') {
        engine.preloadAudio(speechItem.text);
      }
      speakBrowserChunk(speechItem.text, speechSequenceId, handleChunkDone);
      return;
    }

    let audioBuffer: AudioBuffer | null = null;
    if (
      state.neuralDisabled !== true &&
      hasNeuralSource() === true &&
      speechItem.error === null
    ) {
      if (
        state.audioCacheKey === itemCacheKey &&
        state.cachedAudioBuffer !== null
      ) {
        audioBuffer = state.cachedAudioBuffer;
      } else {
        if (speechItem.prefetchPromise === null) {
          const existingPrep =
            state.audioCacheKey === itemCacheKey &&
            state.audioPrep !== null &&
            state.audioPrep !== undefined
              ? state.audioPrep
              : fetchTTSBuffer(speechItem.text);
          speechItem.prefetchPromise = existingPrep.catch((error: Error) => {
            speechItem.error = error;
            return null;
          });
        }
        audioBuffer = await speechItem.prefetchPromise;
      }
    }
    if (speechSequenceId !== state.speakSeq) {
      return;
    }
    if (audioBuffer !== null) {
      prefetchSpeech(speechSequenceId);
      playBuffer(audioBuffer, handleChunkDone, speechItem.text);
    } else {
      if (speechItem.error !== null) {
        handleNeuralVoiceError(speechItem.error);
      }
      speakBrowserChunk(speechItem.text, speechSequenceId, handleChunkDone);
    }
  };

  if (
    typeof window === 'object' &&
    window !== null &&
    'speechSynthesis' in window === true &&
    window.speechSynthesis !== null
  ) {
    window.speechSynthesis.onvoiceschanged = () => {
      if (state.browserVoice === null) {
        state.browserVoice = loadVoice(state.gender, state.locale);
      }
    };
    state.browserVoice = loadVoice(state.gender, state.locale);
  }

  return engine;
}
