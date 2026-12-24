import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { initAvatarBot } from '@/core/orchestrator';
import { createBaseStore } from '@/core/store';
import {
  DEFAULT_FIT_MODE,
  DEFAULT_GENDER,
  DEFAULT_START_MODE,
  ENGINE_MODE_MAP,
  type EngineMode
} from '@/core/constants';
import { initI18nEngine } from '@/core/i18n';
import { initUi } from '@/core/ui';
import type { AiAvatarWidget, CustomI18nContext } from '@/core/orchestrator';
import { initDefaultSTTEngine, initDefaultTTSEngine } from '@/core/speech';
import { initSkinEngine } from '@/core/skin';
import type { STTEngine, TTSEngine } from '@/core/speech';
import type { ChatLogItem } from '@/core/brain';
import type {
  Skin2DConfig,
  Skin3DActionConfig,
  Skin3DConfig,
  SkinEngine,
  SkinEngineState
} from '@/core/skin';
import type {
  FitMode,
  Gender,
  ReasoningChunkInfo,
  ReasoningEndInfo,
  ReasoningStartInfo
} from '@/core/types';

interface MockBufferSourceNode {
  buffer: AudioBuffer | null;
  playbackRate: { value: number };
  connect: ReturnType<typeof vi.fn>;
  start: ReturnType<typeof vi.fn>;
  stop: ReturnType<typeof vi.fn>;
  onended: (() => void) | null;
}

interface MockAudioContextFactoryResult {
  AudioContextClass: typeof window.AudioContext;
  sources: MockBufferSourceNode[];
}

/**
 * Creates a reusable mock AudioContext class for jsdom TTS playback tests.
 * Automatically triggers `onended` after `start()` so queued sentences drain cleanly.
 */
function createMockAudioContextClass(
  autoEndDelayMs: number = 5
): MockAudioContextFactoryResult {
  const sources: MockBufferSourceNode[] = [];

  class MockAudioContext {
    state = 'running';
    destination = {};
    resume = vi.fn(async () => {});
    decodeAudioData = vi.fn(async () => ({
      duration: 0.05,
      numberOfChannels: 1,
      length: 1200,
      sampleRate: 24000
    }));
    createBufferSource = vi.fn(() => {
      const sourceNode: MockBufferSourceNode = {
        buffer: null,
        playbackRate: { value: 1 },
        connect: vi.fn(),
        start: vi.fn(() => {
          setTimeout(() => {
            if (typeof sourceNode.onended === 'function') {
              sourceNode.onended();
            }
          }, autoEndDelayMs);
        }),
        stop: vi.fn(),
        onended: null
      };
      sources.push(sourceNode);
      return sourceNode;
    });
    createAnalyser = vi.fn(() => ({
      fftSize: 128,
      smoothingTimeConstant: 0,
      frequencyBinCount: 64,
      connect: vi.fn(),
      getByteFrequencyData: vi.fn(),
      getByteTimeDomainData: vi.fn((target: Uint8Array) => {
        target.fill(128);
      })
    }));
  }

  return {
    AudioContextClass:
      MockAudioContext as unknown as typeof window.AudioContext,
    sources
  };
}

/**
 * Creates a standard SSE Response backed by a ReadableStream of UTF-8 chunks.
 */
function createSseResponse(chunks: string[]): Response {
  const encoder = new TextEncoder();
  let chunkIndex = 0;

  const stream = new ReadableStream<Uint8Array>({
    async pull(controller) {
      if (chunkIndex >= chunks.length) {
        controller.close();
        return;
      }
      const nextChunk = chunks[chunkIndex];
      chunkIndex += 1;
      await Promise.resolve();
      controller.enqueue(encoder.encode(nextChunk));
    }
  });

  return {
    ok: true,
    status: 200,
    statusText: 'OK',
    headers: new Headers({ 'Content-Type': 'text/event-stream' }),
    body: stream,
    text: async () => chunks.join(''),
    json: async () => ({})
  } as unknown as Response;
}

interface SpySkinEngine extends SkinEngine {
  setGender: ReturnType<typeof vi.fn<(gender: Gender) => void>>;
  loadVRMFile: ReturnType<typeof vi.fn<(file: File) => void>>;
  setEmotion: ReturnType<typeof vi.fn<(emotion: string) => void>>;
  setIsSpeaking: ReturnType<typeof vi.fn<(isSpeaking: boolean) => void>>;
  setFitMode: ReturnType<typeof vi.fn<(fitMode: FitMode) => void>>;
  setSkin2d: ReturnType<typeof vi.fn<(updates: Partial<Skin2DConfig>) => void>>;
  setSkin3d: ReturnType<typeof vi.fn<(updates: Partial<Skin3DConfig>) => void>>;
  playGesture: ReturnType<
    typeof vi.fn<
      (name: string, optionOverride?: Skin3DActionConfig) => Promise<void>
    >
  >;
}

/**
 * Creates a lightweight SkinEngine test double that satisfies `validateSkinEngine`
 * without attempting to load external Live2D/Three.js CDN scripts in jsdom.
 */
function createSpySkinEngine(
  stageEl: HTMLElement,
  initialGender: Gender = DEFAULT_GENDER
): SpySkinEngine {
  const store = createBaseStore<SkinEngineState>({
    gender: initialGender,
    emotion: 'neutral',
    isSpeaking: false,
    fitMode: DEFAULT_FIT_MODE as FitMode,
    skin2d: {},
    skin3d: {}
  });

  const setGender = vi.fn((gender: Gender) => {
    store.setState({ gender });
  });
  const loadVRMFile = vi.fn((_file: File) => {});
  const setEmotion = vi.fn((emotion: string) => {
    store.setState({ emotion });
  });
  const setIsSpeaking = vi.fn((isSpeaking: boolean) => {
    store.setState({ isSpeaking });
  });
  const setFitMode = vi.fn((fitMode: FitMode) => {
    store.setState({ fitMode });
  });
  const setSkin2d = vi.fn((updates: Partial<Skin2DConfig>) => {
    store.setState({
      skin2d: { ...store.getState().skin2d, ...updates }
    });
  });
  const setSkin3d = vi.fn((updates: Partial<Skin3DConfig>) => {
    store.setState({
      skin3d: { ...store.getState().skin3d, ...updates }
    });
  });
  const playGesture = vi.fn(
    async (_name: string, _optionOverride?: Skin3DActionConfig) => {}
  );

  let currentEngineMode: EngineMode | null = ENGINE_MODE_MAP.threeDimensional;
  let currentGestureName = 'neutral';

  const spySkin: SpySkinEngine = {
    subscribe: store.subscribe,
    getState: store.getState,
    setState: store.setState,
    stageEl,
    has2D: true,
    has3D: true,
    get engineMode() {
      return currentEngineMode;
    },
    set engineMode(mode: EngineMode | null) {
      currentEngineMode = mode;
    },
    renderer: null,
    setGender,
    loadVRMFile,
    setEmotion,
    setIsSpeaking,
    setFitMode,
    setSkin2d,
    setSkin3d,
    playGesture,
    get skin2d() {
      return store.getState().skin2d;
    },
    get skin3d() {
      return store.getState().skin3d;
    },
    get gender() {
      return store.getState().gender;
    },
    live2dUrl: '',
    vrmUrl: '',
    get gestureName() {
      return currentGestureName;
    },
    set gestureName(name: string) {
      currentGestureName = name;
    },
    startMode: DEFAULT_START_MODE as EngineMode,
    fitMode: DEFAULT_FIT_MODE as FitMode,
    isSwitching: false
  };

  return spySkin;
}

/**
 * Polls a condition until true or throws after timeoutMs.
 */
async function waitForCondition(
  predicate: () => boolean,
  timeoutMs: number = 2000
): Promise<void> {
  const startTime = Date.now();
  while (predicate() === false) {
    if (Date.now() - startTime > timeoutMs) {
      throw new Error(
        `[integration.test] Condition not met within ${timeoutMs}ms`
      );
    }
    await new Promise((resolve) => setTimeout(resolve, 10));
  }
}

describe('Orchestrator Cross-Layer Integration Tests', () => {
  let container: HTMLDivElement;
  let originalFetch: typeof global.fetch;
  let originalAudioContext: typeof window.AudioContext;

  beforeEach(() => {
    originalFetch = global.fetch;
    originalAudioContext = window.AudioContext;
    if (typeof window.localStorage?.clear === 'function') {
      window.localStorage.clear();
    }
    container = document.createElement('div');
    document.body.appendChild(container);
  });

  afterEach(() => {
    global.fetch = originalFetch;
    window.AudioContext = originalAudioContext;
    if (typeof window.localStorage?.clear === 'function') {
      window.localStorage.clear();
    }
    if (container.parentNode !== null) {
      container.parentNode.removeChild(container);
    }
    vi.restoreAllMocks();
  });

  it('Chain 1: streams <think> reasoning and formal answer across AI Provider, stream-parser, pipeline-stream, drainSentences, speechEngine, and skinEngine', async () => {
    const { AudioContextClass } = createMockAudioContextClass(5);
    window.AudioContext = AudioContextClass;

    const ttsFetchUrls: string[] = [];
    const llmChatUrls: string[] = [];
    const fakeAudioBytes = new Uint8Array(1024).buffer;

    const sseChunks = [
      `data: ${JSON.stringify({ choices: [{ delta: { content: '<think>先分析' } }] })}\n\n`,
      `data: ${JSON.stringify({ choices: [{ delta: { content: '問題</think>' } }] })}\n\n`,
      `data: ${JSON.stringify({ choices: [{ delta: { content: '正式回答第一句。' } }] })}\n\n`,
      `data: ${JSON.stringify({ choices: [{ delta: { content: '第二句。' } }] })}\n\n`,
      'data: [DONE]\n\n'
    ];

    global.fetch = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes('/models') === true) {
        return {
          ok: true,
          status: 200,
          statusText: 'OK',
          json: async () => ({ data: [{ id: 'mock-reasoning-model' }] })
        } as unknown as Response;
      }
      if (url.includes('/chat/completions') === true) {
        llmChatUrls.push(url);
        return createSseResponse(sseChunks);
      }
      if (url.includes('/api/tts') === true) {
        ttsFetchUrls.push(url);
        return {
          ok: true,
          status: 200,
          statusText: 'OK',
          arrayBuffer: async () => fakeAudioBytes
        } as unknown as Response;
      }
      return {
        ok: true,
        status: 200,
        statusText: 'OK',
        json: async () => ({})
      } as unknown as Response;
    });

    let spySkin: SpySkinEngine | null = null;
    const ttsCountSnapshotsDuringReasoning: number[] = [];
    let skinGestureDuringReasoning = '';

    const onReasoningStart = vi.fn((_info: ReasoningStartInfo) => {
      ttsCountSnapshotsDuringReasoning.push(ttsFetchUrls.length);
      if (spySkin !== null) {
        skinGestureDuringReasoning = spySkin.gestureName;
      }
    });
    const onReasoningChunk = vi.fn((_info: ReasoningChunkInfo) => {
      ttsCountSnapshotsDuringReasoning.push(ttsFetchUrls.length);
    });
    const onReasoningEnd = vi.fn((_info: ReasoningEndInfo) => {
      ttsCountSnapshotsDuringReasoning.push(ttsFetchUrls.length);
    });
    const onStreamChunk = vi.fn(
      (_chunkDelta: string, _rawChunk?: unknown) => {}
    );
    const onStreamEnd = vi.fn((_fullText: string) => {});

    const widget = await initAvatarBot({
      container,
      locale: 'zh-TW',
      gender: 'female',
      ttsEndpoint: 'https://tts.example.com/api/tts',
      aiProviderBaseUrl: 'https://llm.example.com/v1',
      aiProviderModel: 'mock-reasoning-model',
      aiProviderIsStream: true,
      aiProviderAutoPing: false,
      reasoning: { mode: 'always' },
      customEngines: {
        skin: (skinOptions) => {
          spySkin = createSpySkinEngine(
            skinOptions.stageEl,
            skinOptions.gender
          );
          return spySkin;
        }
      },
      onReasoningStart,
      onReasoningChunk,
      onReasoningEnd,
      onStreamChunk,
      onStreamEnd
    });

    expect(widget).toBeDefined();
    expect(spySkin).not.toBeNull();

    // Establish AI Provider readiness via real ping() flow
    const pingOk = await widget?.brainEngine?.aiProvider?.ping();
    expect(pingOk).toBe(true);
    expect(widget?.brainEngine?.aiProvider?.isReady).toBe(true);

    // Trigger user pipeline end-to-end
    widget?.handleUser('請推論後回答');

    // Wait for stream completion and both drained sentences to hit TTS fetch
    await waitForCondition(
      () => onStreamEnd.mock.calls.length === 1 && ttsFetchUrls.length >= 2
    );

    expect(llmChatUrls).toEqual([
      'https://llm.example.com/v1/chat/completions'
    ]);

    // 1. Reasoning lifecycle: zero TTS requests during thinking & strict single-object callbacks
    expect(ttsCountSnapshotsDuringReasoning.length).toBeGreaterThan(0);
    expect(ttsCountSnapshotsDuringReasoning.every((count) => count === 0)).toBe(
      true
    );
    expect(skinGestureDuringReasoning).toBe('thinking');

    expect(onReasoningStart).toHaveBeenCalledTimes(1);
    expect(onReasoningStart.mock.calls[0]).toHaveLength(1);

    expect(onReasoningChunk.mock.calls.length).toBeGreaterThan(0);
    const reconstructedReasoning = onReasoningChunk.mock.calls
      .map((callArgs) => {
        expect(callArgs).toHaveLength(1);
        const info = callArgs[0];
        expect(typeof info).toBe('object');
        expect(info).not.toBeNull();
        expect(typeof info.chunkDelta).toBe('string');
        expect(info.chunkDelta).not.toBe('');
        return info.chunkDelta;
      })
      .join('');
    expect(reconstructedReasoning).toBe('先分析問題');

    expect(onReasoningEnd).toHaveBeenCalledTimes(1);
    expect(onReasoningEnd.mock.calls[0]).toHaveLength(1);
    const reasoningEndInfo = onReasoningEnd.mock.calls[0][0];
    expect(reasoningEndInfo.fullReasoning).toBe('先分析問題');
    expect(typeof reasoningEndInfo.durationMs).toBe('number');
    expect(Number.isFinite(reasoningEndInfo.durationMs)).toBe(true);
    expect(reasoningEndInfo.durationMs).toBeGreaterThanOrEqual(0);

    // 2. Formal answer sentences drained via pure drainSentences() -> TTS fetch without <think>
    const decodedTtsTexts = ttsFetchUrls.map((rawUrl) => {
      const parsed = new URL(rawUrl);
      return parsed.searchParams.get('text') ?? '';
    });
    expect(decodedTtsTexts).toEqual(['正式回答第一句。', '第二句。']);
    for (const spokenSentence of decodedTtsTexts) {
      expect(spokenSentence).not.toContain('<think>');
      expect(spokenSentence).not.toContain('先分析問題');
    }

    // 3. Stream answer chunks and final onStreamEnd receive clean formal answer; skin gesture resets
    const streamedAnswer = onStreamChunk.mock.calls
      .map((callArgs) => callArgs[0])
      .join('');
    expect(streamedAnswer).toBe('正式回答第一句。第二句。');
    expect(onStreamEnd).toHaveBeenCalledWith('正式回答第一句。第二句。');
    expect(spySkin!.gestureName).toBe('neutral');
  });

  it('Chain 2: completes non-streaming knowledge retrieval -> emitAnswer -> chatLog, single-arg onAddChatMessage, and thinking/isProcessing reset (normal & muted)', async () => {
    const { AudioContextClass } = createMockAudioContextClass(5);
    window.AudioContext = AudioContextClass;

    const ttsFetchUrls: string[] = [];
    const fakeAudioBytes = new Uint8Array(1024).buffer;

    global.fetch = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes('/api/tts') === true) {
        ttsFetchUrls.push(url);
        return {
          ok: true,
          status: 200,
          statusText: 'OK',
          arrayBuffer: async () => fakeAudioBytes
        } as unknown as Response;
      }
      return {
        ok: true,
        status: 200,
        statusText: 'OK',
        json: async () => ({})
      } as unknown as Response;
    });

    let spySkin: SpySkinEngine | null = null;
    const onAddChatMessage = vi.fn((_item?: ChatLogItem) => {});

    const widget = await initAvatarBot({
      container,
      locale: 'zh-TW',
      gender: 'female',
      ttsEndpoint: 'https://tts.example.com/api/tts',
      enableAiProvider: false,
      preloadWebLLM: false,
      autoFallbackWebLLM: false,
      knowledge: [{ q: '你是誰', a: '我是虛擬助理。' }],
      customEngines: {
        skin: (skinOptions) => {
          spySkin = createSpySkinEngine(
            skinOptions.stageEl,
            skinOptions.gender
          );
          return spySkin;
        }
      },
      onAddChatMessage
    });

    expect(widget).toBeDefined();
    expect(spySkin).not.toBeNull();

    // Case 2A: Normal non-streaming knowledge retrieval
    widget?.handleUser('你是誰');

    await waitForCondition(
      () =>
        Array.isArray(widget?.brainEngine?.chatLog) === true &&
        widget.brainEngine.chatLog.length === 2 &&
        ttsFetchUrls.length === 1 &&
        widget?.speechEngine?.isProcessing === false
    );

    const chatLogAfterFirstTurn = widget?.brainEngine?.chatLog ?? [];
    expect(chatLogAfterFirstTurn).toHaveLength(2);
    expect(chatLogAfterFirstTurn[0].role).toBe('user');
    expect(chatLogAfterFirstTurn[0].text).toBe('你是誰');
    expect(chatLogAfterFirstTurn[1].role).toBe('assistant');
    expect(chatLogAfterFirstTurn[1].text).toBe('我是虛擬助理。');

    // Verify single-argument ChatLogItem contract on onAddChatMessage
    expect(onAddChatMessage).toHaveBeenCalledTimes(2);
    for (const callArgs of onAddChatMessage.mock.calls) {
      expect(callArgs).toHaveLength(1);
      const item = callArgs[0];
      expect(typeof item).toBe('object');
      expect(item).not.toBeNull();
      expect(typeof item?.id).toBe('string');
      expect(item?.id).not.toBe('');
      expect(typeof item?.role).toBe('string');
      expect(typeof item?.text).toBe('string');
    }
    expect(onAddChatMessage.mock.calls[0][0]?.role).toBe('user');
    expect(onAddChatMessage.mock.calls[0][0]?.text).toBe('你是誰');
    expect(onAddChatMessage.mock.calls[1][0]?.role).toBe('assistant');
    expect(onAddChatMessage.mock.calls[1][0]?.text).toBe('我是虛擬助理。');

    const spokenText = new URL(ttsFetchUrls[0]).searchParams.get('text') ?? '';
    expect(spokenText).toBe('我是虛擬助理。');
    expect(spySkin!.gestureName).toBe('neutral');
    expect(widget?.speechEngine?.isProcessing).toBe(false);

    // Case 2B: Muted non-streaming retrieval must still reset thinking & isProcessing
    ttsFetchUrls.length = 0;
    widget!.speechEngine!.isMuted = true;
    widget?.handleUser('你是誰');

    await waitForCondition(
      () =>
        Array.isArray(widget?.brainEngine?.chatLog) === true &&
        widget.brainEngine.chatLog.length === 4 &&
        widget?.speechEngine?.isProcessing === false
    );

    expect(ttsFetchUrls).toHaveLength(0);
    expect(spySkin!.gestureName).toBe('neutral');
    expect(widget?.speechEngine?.isProcessing).toBe(false);
    expect(onAddChatMessage).toHaveBeenCalledTimes(4);
    expect(onAddChatMessage.mock.calls[2]).toHaveLength(1);
    expect(onAddChatMessage.mock.calls[3]).toHaveLength(1);
  });

  it('Chain 3: routes express_emotion and play_gesture independently via auto-injected context.skinEngine, tolerates playGesture failure, and respects enableGestureTools: false', async () => {
    let spySkin: SpySkinEngine | null = null;

    const widget = await initAvatarBot({
      container,
      locale: 'zh-TW',
      gender: 'female',
      enableAiProvider: false,
      preloadWebLLM: false,
      autoFallbackWebLLM: false,
      customEngines: {
        skin: (skinOptions) => {
          spySkin = createSpySkinEngine(
            skinOptions.stageEl,
            skinOptions.gender
          );
          return spySkin;
        }
      }
    });

    expect(widget).toBeDefined();
    expect(spySkin).not.toBeNull();
    expect(widget?.toolsEngine).not.toBeNull();

    const registeredToolNames = (widget?.toolsEngine?.tools ?? []).map(
      (tool) => tool.name
    );
    expect(registeredToolNames).toContain('express_emotion');
    expect(registeredToolNames).toContain('play_gesture');

    const emotionTool = widget?.toolsEngine?.getToolByName('express_emotion');
    const gestureTool = widget?.toolsEngine?.getToolByName('play_gesture');
    expect(emotionTool).not.toBeNull();
    expect(gestureTool).not.toBeNull();

    // 1. Execute express_emotion without manually passing skinEngine -> only setEmotion fires
    spySkin!.setEmotion.mockClear();
    spySkin!.playGesture.mockClear();

    const emotionResult = await widget!.toolsEngine!.executeToolDirectly(
      emotionTool!,
      { emotion: 'happy' }
    );
    expect(emotionResult).toEqual({
      success: true,
      currentEmotion: 'happy'
    });
    expect(spySkin!.setEmotion).toHaveBeenCalledTimes(1);
    expect(spySkin!.setEmotion).toHaveBeenCalledWith('happy');
    expect(spySkin!.playGesture).not.toHaveBeenCalled();

    // 2. Execute play_gesture without manually passing skinEngine -> only playGesture fires
    spySkin!.setEmotion.mockClear();
    spySkin!.playGesture.mockClear();

    const gestureResult = await widget!.toolsEngine!.executeToolDirectly(
      gestureTool!,
      { gesture: 'bow' }
    );
    expect(gestureResult).toEqual({
      success: true,
      currentGesture: 'bow'
    });
    expect(spySkin!.playGesture).toHaveBeenCalledTimes(1);
    expect(spySkin!.playGesture).toHaveBeenCalledWith('bow');
    expect(spySkin!.setEmotion).not.toHaveBeenCalled();

    // 3. playGesture rejection (e.g. missing VRMA file) must not break the tool execution pipeline
    spySkin!.playGesture.mockRejectedValueOnce(
      new Error('Missing VRMA animation file: goodbye.vrma')
    );

    const resilientResult = await widget!.toolsEngine!.executeToolDirectly(
      gestureTool!,
      { gesture: 'goodbye' }
    );
    expect(resilientResult).toEqual({
      success: true,
      currentGesture: 'goodbye'
    });
    expect(spySkin!.playGesture).toHaveBeenCalledWith('goodbye');

    // 4. Independent switch: enableGestureTools: false registers only express_emotion
    const secondContainer = document.createElement('div');
    document.body.appendChild(secondContainer);
    try {
      const widgetNoGesture = await initAvatarBot({
        container: secondContainer,
        locale: 'zh-TW',
        gender: 'female',
        enableAiProvider: false,
        preloadWebLLM: false,
        autoFallbackWebLLM: false,
        enableGestureTools: false,
        customEngines: {
          skin: (skinOptions) =>
            createSpySkinEngine(skinOptions.stageEl, skinOptions.gender)
        }
      });

      const noGestureToolNames = (
        widgetNoGesture?.toolsEngine?.tools ?? []
      ).map((tool) => tool.name);
      expect(noGestureToolNames).toContain('express_emotion');
      expect(noGestureToolNames).not.toContain('play_gesture');
      expect(
        widgetNoGesture?.toolsEngine?.getToolByName('express_emotion')
      ).not.toBeNull();
      expect(
        widgetNoGesture?.toolsEngine?.getToolByName('play_gesture')
      ).toBeNull();
    } finally {
      if (secondContainer.parentNode !== null) {
        secondContainer.parentNode.removeChild(secondContainer);
      }
    }
  });

  it('Chain 4: dynamically switching widget.avatarMode isolates mode history, switches & restores mode voice in TTS fetch, and re-renders uiDom.suggestionsEl', async () => {
    const { AudioContextClass } = createMockAudioContextClass(5);
    window.AudioContext = AudioContextClass;

    const ttsFetchUrls: string[] = [];
    const fakeAudioBytes = new Uint8Array(1024).buffer;

    global.fetch = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes('/api/tts') === true) {
        ttsFetchUrls.push(url);
        return {
          ok: true,
          status: 200,
          statusText: 'OK',
          arrayBuffer: async () => fakeAudioBytes
        } as unknown as Response;
      }
      return {
        ok: true,
        status: 200,
        statusText: 'OK',
        json: async () => ({})
      } as unknown as Response;
    });

    const widget = await initAvatarBot({
      container,
      locale: 'zh-TW',
      gender: 'female',
      ttsEndpoint: 'https://tts.example.com/api/tts',
      enableAiProvider: false,
      preloadWebLLM: false,
      autoFallbackWebLLM: false,
      isolateModeHistory: true,
      memoryKey: 'integration_chain4_mode_isolation',
      avatarMode: 'assistant',
      assistantSuggestedQuestions: ['怎麼安裝？'],
      knowledge: [{ q: '怎麼安裝', a: '使用 yarn 安裝。' }],
      modes: {
        mentor: {
          name: '導師',
          voice: 'zh-TW-YunJheNeural',
          suggestedQuestions: ['架構怎麼拆？'],
          knowledge: [{ q: '架構怎麼拆', a: '依模組分層拆分。' }]
        }
      },
      customEngines: {
        skin: (skinOptions) =>
          createSpySkinEngine(skinOptions.stageEl, skinOptions.gender)
      }
    });

    expect(widget).toBeDefined();
    expect(widget?.avatarMode).toBe('assistant');
    expect(widget?.speechEngine?.neuralVoice).toBe('zh-TW-HsiaoChenNeural');
    expect(widget?.uiDom?.suggestionsEl?.textContent ?? '').toContain(
      '怎麼安裝？'
    );
    expect(widget?.uiDom?.suggestionsEl?.textContent ?? '').not.toContain(
      '架構怎麼拆？'
    );

    // 1. Converse in 'assistant' mode
    widget?.handleUser('怎麼安裝？');
    await waitForCondition(
      () =>
        Array.isArray(widget?.brainEngine?.chatLog) === true &&
        widget.brainEngine.chatLog.length === 2 &&
        ttsFetchUrls.length === 1 &&
        widget?.speechEngine?.isProcessing === false
    );
    expect(ttsFetchUrls[0]).toContain('voice=zh-TW-HsiaoChenNeural');
    expect(widget?.brainEngine?.chatLog.map((item) => item.text)).toEqual([
      '怎麼安裝？',
      '使用 yarn 安裝。'
    ]);

    // 2. Switch to 'mentor' mode -> clean isolated history, mode voice, and re-rendered suggestions
    widget!.avatarMode = 'mentor';

    expect(widget?.avatarMode).toBe('mentor');
    expect(widget?.brainEngine?.chatLog).toHaveLength(0);
    expect(widget?.brainEngine?.memory?.getHistory('mentor')).toHaveLength(0);
    expect(widget?.speechEngine?.neuralVoice).toBe('zh-TW-YunJheNeural');
    expect(widget?.uiDom?.suggestionsEl?.textContent ?? '').toContain(
      '架構怎麼拆？'
    );
    expect(widget?.uiDom?.suggestionsEl?.textContent ?? '').not.toContain(
      '怎麼安裝？'
    );

    // Converse in 'mentor' mode -> TTS fetch uses mentor's voice & history stays isolated
    widget?.handleUser('架構怎麼拆？');
    await waitForCondition(
      () =>
        Array.isArray(widget?.brainEngine?.chatLog) === true &&
        widget.brainEngine.chatLog.length === 2 &&
        ttsFetchUrls.length === 2 &&
        widget?.speechEngine?.isProcessing === false
    );
    expect(ttsFetchUrls[1]).toContain('voice=zh-TW-YunJheNeural');
    expect(widget?.brainEngine?.chatLog.map((item) => item.text)).toEqual([
      '架構怎麼拆？',
      '依模組分層拆分。'
    ]);

    // 3. Switch back to 'assistant' -> original history intact, default voice & suggestions restored
    widget!.avatarMode = 'assistant';

    expect(widget?.avatarMode).toBe('assistant');
    expect(widget?.brainEngine?.chatLog.map((item) => item.text)).toEqual([
      '怎麼安裝？',
      '使用 yarn 安裝。'
    ]);
    expect(widget?.speechEngine?.neuralVoice).toBe('zh-TW-HsiaoChenNeural');
    expect(widget?.uiDom?.suggestionsEl?.textContent ?? '').toContain(
      '怎麼安裝？'
    );
    expect(widget?.uiDom?.suggestionsEl?.textContent ?? '').not.toContain(
      '架構怎麼拆？'
    );

    widget?.speechEngine?.speak('切回預設女聲');
    await waitForCondition(() => ttsFetchUrls.length === 3);
    expect(ttsFetchUrls[2]).toContain('voice=zh-TW-HsiaoChenNeural');
  });

  it('Chain 5: enforces sub-engine gender override priority (speechGender/brainGender/skinGender vs global gender) and restores global tracking on null', async () => {
    const { AudioContextClass } = createMockAudioContextClass(5);
    window.AudioContext = AudioContextClass;

    const ttsFetchUrls: string[] = [];
    const fakeAudioBytes = new Uint8Array(1024).buffer;

    global.fetch = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes('/api/tts') === true) {
        ttsFetchUrls.push(url);
        return {
          ok: true,
          status: 200,
          statusText: 'OK',
          arrayBuffer: async () => fakeAudioBytes
        } as unknown as Response;
      }
      return {
        ok: true,
        status: 200,
        statusText: 'OK',
        json: async () => ({})
      } as unknown as Response;
    });

    let spySkin: SpySkinEngine | null = null;

    const widget = await initAvatarBot({
      container,
      gender: 'female',
      speechGender: 'male',
      locale: 'zh-TW',
      ttsEndpoint: 'https://tts.example.com/api/tts',
      enableAiProvider: false,
      preloadWebLLM: false,
      autoFallbackWebLLM: false,
      customEngines: {
        skin: (skinOptions) => {
          spySkin = createSpySkinEngine(
            skinOptions.stageEl,
            skinOptions.gender
          );
          return spySkin;
        }
      }
    });

    expect(widget).toBeDefined();
    expect(spySkin).not.toBeNull();

    // 1. Initial state: skin & brain follow global 'female', speech locked to 'male'
    expect(widget?.gender).toBe('female');
    expect(widget?.speechGender).toBe('male');
    expect(widget?.brainGender).toBeNull();
    expect(widget?.skinGender).toBeNull();
    expect(spySkin!.gender).toBe('female');
    expect(widget?.brainEngine?.gender).toBe('female');
    expect(widget?.speechEngine?.gender).toBe('male');
    expect(widget?.speechEngine?.neuralVoice).toBe('zh-TW-YunJheNeural');

    widget?.speechEngine?.speak('初始男聲覆寫');
    await waitForCondition(() => ttsFetchUrls.length === 1);
    expect(ttsFetchUrls[0]).toContain('voice=zh-TW-YunJheNeural');

    // 2. Switching global gender ('male' -> 'female') updates unlocked engines but keeps speech locked to 'male'
    widget!.gender = 'male';
    expect(spySkin!.gender).toBe('male');
    expect(widget?.brainEngine?.gender).toBe('male');
    expect(widget?.speechEngine?.gender).toBe('male');
    expect(widget?.speechEngine?.neuralVoice).toBe('zh-TW-YunJheNeural');

    widget!.gender = 'female';
    expect(spySkin!.gender).toBe('female');
    expect(widget?.brainEngine?.gender).toBe('female');
    expect(widget?.speechEngine?.gender).toBe('male');
    expect(widget?.speechEngine?.neuralVoice).toBe('zh-TW-YunJheNeural');

    widget?.speechEngine?.speak('鎖定男聲不受全域影響');
    await waitForCondition(() => ttsFetchUrls.length === 2);
    expect(ttsFetchUrls[1]).toContain('voice=zh-TW-YunJheNeural');

    // 3. Independent brainGender & skinGender overrides also resist global gender changes and restore on null
    widget!.brainGender = 'male';
    widget!.skinGender = 'male';
    expect(widget?.brainEngine?.gender).toBe('male');
    expect(spySkin!.gender).toBe('male');

    widget!.gender = 'male';
    widget!.gender = 'female';
    expect(widget?.brainEngine?.gender).toBe('male');
    expect(spySkin!.gender).toBe('male');

    widget!.brainGender = null;
    widget!.skinGender = null;
    expect(widget?.brainEngine?.gender).toBe('female');
    expect(spySkin!.gender).toBe('female');

    // 4. Clearing speechGender = null immediately restores global 'female' voice in TTS fetch
    widget!.speechGender = null;
    expect(widget?.speechGender).toBeNull();
    expect(widget?.speechEngine?.gender).toBe('female');
    expect(widget?.speechEngine?.neuralVoice).toBe('zh-TW-HsiaoChenNeural');

    widget?.speechEngine?.speak('解除覆寫恢復全域女聲');
    await waitForCondition(() => ttsFetchUrls.length === 3);
    expect(ttsFetchUrls[2]).toContain('voice=zh-TW-HsiaoChenNeural');
  });

  it('Chain 6: injects widget into all TODO-8 customEngines slots (i18n/ui/tts/stt), applies startup mode voice override & restore, and drives widget.reasoning reactively', async () => {
    let i18nContextCaptured: CustomI18nContext | undefined;
    let i18nWidgetDuringBoot: AiAvatarWidget | null | undefined;
    let uiWidgetCaptured: AiAvatarWidget | null = null;
    let ttsWidgetCaptured: AiAvatarWidget | null = null;
    let sttWidgetCaptured: AiAvatarWidget | null = null;
    const uiReasoningUpdates: unknown[] = [];

    const customTts: TTSEngine = {
      isSpeaking: false,
      isMuted: false,
      locale: 'zh-TW',
      playbackRate: 1,
      speak: vi.fn(),
      stop: vi.fn(),
      computeMouth: vi.fn(() => 0),
      setGender: vi.fn(),
      setLocale: vi.fn(),
      preloadAudio: vi.fn(async () => null),
      subscribe: vi.fn(() => () => {}),
      getState: vi.fn(() => ({}) as ReturnType<TTSEngine['getState']>),
      setState: vi.fn()
    };
    const customStt: STTEngine = {
      isListening: false,
      locale: 'zh-TW',
      consecutiveNoSpeechCount: 0,
      startListening: vi.fn(async () => {}),
      stopListening: vi.fn(),
      setLocale: vi.fn(),
      subscribe: vi.fn(() => () => {}),
      getState: vi.fn(() => ({}) as ReturnType<STTEngine['getState']>),
      setState: vi.fn()
    };

    const botWidget = await initAvatarBot({
      container,
      locale: 'zh-TW',
      neuralVoice: 'zh-TW-HsiaoYuNeural',
      avatarMode: 'guide',
      modes: {
        guide: {
          voice: 'ja-JP-NanamiNeural'
        }
      },
      reasoning: { mode: 'auto', showThinkingInBubble: true },
      enableAiProvider: false,
      preloadWebLLM: false,
      autoFallbackWebLLM: false,
      customEngines: {
        i18n: (i18nOpts, ctx) => {
          i18nContextCaptured = ctx;
          i18nWidgetDuringBoot = ctx?.getWidget();
          return initI18nEngine(i18nOpts);
        },
        ui: (uiContainer, stageEl, i18nEng, widget) => {
          uiWidgetCaptured = widget;
          widget.store.subscribe('reasoning', (nextVal) => {
            uiReasoningUpdates.push(nextVal);
          });
          return initUi(uiContainer, stageEl, i18nEng)!;
        },
        tts: (_ttsOpts, widget) => {
          ttsWidgetCaptured = widget;
          return customTts;
        },
        stt: (_sttOpts, widget) => {
          sttWidgetCaptured = widget;
          return customStt;
        },
        skin: (skinOpts) =>
          createSpySkinEngine(skinOpts.stageEl, skinOpts.gender)
      }
    });

    expect(botWidget).toBeDefined();

    // 1. Verify TODO-8 all 4 slots received widget access cleanly
    expect(i18nWidgetDuringBoot).toBeNull();
    expect(i18nContextCaptured?.getWidget()).toBe(botWidget);
    expect(uiWidgetCaptured).toBe(botWidget);
    expect(ttsWidgetCaptured).toBe(botWidget);
    expect(sttWidgetCaptured).toBe(botWidget);

    // 2. Verify startup mode voice override & restore on switching back to assistant
    expect(botWidget?.speechEngine?.neuralVoice).toBe('ja-JP-NanamiNeural');
    botWidget!.avatarMode = 'assistant';
    expect(botWidget?.speechEngine?.neuralVoice).toBe('zh-TW-HsiaoYuNeural');

    // 3. Verify reactive widget.reasoning updates propagate across rootStore -> UI subscriber -> brain -> aiProvider -> llm
    botWidget!.reasoning = { mode: 'always', showThinkingInBubble: false };
    expect(botWidget?.reasoning).toEqual({
      mode: 'always',
      showThinkingInBubble: false
    });
    expect(botWidget?.brainEngine?.reasoning).toEqual({
      mode: 'always',
      showThinkingInBubble: false
    });
    expect(botWidget?.brainEngine?.aiProvider?.reasoning).toEqual({
      mode: 'always',
      showThinkingInBubble: false
    });
    expect(botWidget?.brainEngine?.llm?.reasoning).toEqual({
      mode: 'always',
      showThinkingInBubble: false
    });
    expect(uiReasoningUpdates).toEqual([
      { mode: 'always', showThinkingInBubble: false }
    ]);
  });

  it('Chain 7: supports partial replacement with Headless customEngines.ui, minimal customEngines.speech (no setMic/speakSeq), and minimal customEngines.tts (no subscribe)', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});

    try {
      // 7A: Headless customEngines.ui (no updateVoiceStatus, no DOM controls) + minimal customEngines.tts (no subscribe)
      let capturedTtsCallbacks:
        | { onSpeakStart?: (text?: string) => void; onSpeakEnd?: () => void }
        | undefined;
      const spySkinRef: { current: SpySkinEngine | null } = { current: null };

      const headlessWidget = await initAvatarBot({
        container,
        enableAiProvider: false,
        preloadWebLLM: false,
        autoFallbackWebLLM: false,
        customEngines: {
          ui: () =>
            ({
              stageEl: document.createElement('div')
            }) as unknown as ReturnType<typeof initUi> &
              Record<string, unknown>,
          tts: (ttsOpts) => {
            capturedTtsCallbacks = ttsOpts as {
              onSpeakStart?: (text?: string) => void;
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
            } as unknown as TTSEngine;
          },
          skin: (skinOpts) => {
            const created = createSpySkinEngine(
              skinOpts.stageEl,
              skinOpts.gender
            );
            spySkinRef.current = created;
            return created;
          }
        }
      });

      expect(headlessWidget).toBeDefined();
      expect(errorSpy).not.toHaveBeenCalled();
      expect(warnSpy).not.toHaveBeenCalled();

      capturedTtsCallbacks?.onSpeakStart?.('自訂語音開始');
      expect(headlessWidget?.speechEngine?.isSpeaking).toBe(true);
      expect(spySkinRef.current?.setIsSpeaking).toHaveBeenLastCalledWith(true);

      capturedTtsCallbacks?.onSpeakEnd?.();
      expect(headlessWidget?.speechEngine?.isSpeaking).toBe(false);
      expect(spySkinRef.current?.setIsSpeaking).toHaveBeenLastCalledWith(false);

      // 7B: Minimal customEngines.speech satisfying validateSpeechEngine (no setMic, no speakSeq) receives streaming speech
      const sseFrames = [
        `data: ${JSON.stringify({ choices: [{ delta: { content: '哈囉，這是自訂語音測試！' } }] })}\n\n`,
        'data: [DONE]\n\n'
      ];
      global.fetch = vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input);
        if (url.includes('/models') === true) {
          return {
            ok: true,
            status: 200,
            statusText: 'OK',
            json: async () => ({ data: [{ id: 'mock-speech-model' }] })
          } as unknown as Response;
        }
        if (url.includes('/chat/completions') === true) {
          return createSseResponse(sseFrames);
        }
        return {
          ok: true,
          status: 200,
          statusText: 'OK',
          json: async () => ({ status: 'ok' })
        } as unknown as Response;
      });

      const pushedChunks: string[] = [];
      const endSpeechSpy = vi.fn();
      const minimalSpeechEngine = {
        speak: vi.fn(),
        stopSpeaking: vi.fn(),
        computeMouth: vi.fn(() => 0),
        beginSpeech: vi.fn(() => 1),
        pushSpeech: vi.fn((_seq: number, text: string) => {
          pushedChunks.push(text);
        }),
        endSpeech: endSpeechSpy,
        setLocale: vi.fn(),
        setGender: vi.fn(),
        isSpeaking: false,
        isListening: false,
        isProcessing: false
      };

      const containerB = document.createElement('div');
      document.body.appendChild(containerB);
      try {
        const speechWidget = await initAvatarBot({
          container: containerB,
          enableAiProvider: true,
          aiProviderBaseUrl: 'https://api.example.com/v1',
          aiProviderModel: 'mock-speech-model',
          aiProviderIsStream: true,
          preloadWebLLM: false,
          autoFallbackWebLLM: false,
          customEngines: {
            speech: () =>
              minimalSpeechEngine as unknown as NonNullable<
                AiAvatarWidget['speechEngine']
              >,
            skin: (skinOpts) =>
              createSpySkinEngine(skinOpts.stageEl, skinOpts.gender)
          }
        });

        expect(speechWidget).toBeDefined();
        await waitForCondition(
          () => speechWidget?.brainEngine?.aiProvider?.status === 'connected'
        );
        speechWidget?.handleUser('測試精簡語音');

        await waitForCondition(() => endSpeechSpy.mock.calls.length > 0);
        expect(pushedChunks.join('')).toContain('哈囉，這是自訂語音測試！');
        expect(endSpeechSpy).toHaveBeenCalledWith(1);
      } finally {
        containerB.remove();
      }
    } finally {
      errorSpy.mockRestore();
      warnSpy.mockRestore();
    }
  });

  it('Chain 8: renders mode-specific suggestions with minimal customEngines.brain (no .modes), keeps Headless customEngines.ui warning-free across dynamic state changes, and propagates dual-engine temperatures', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});

    try {
      // 8A: Minimal customEngines.brain (omits `.modes`) + default UI -> widget.modes feeds renderSuggestions
      const customBrain = {
        addChatMessage: vi.fn(() => 'msg-1'),
        updateChatMessage: vi.fn(),
        answerQuestion: vi.fn(async () => 'ok'),
        getWelcomeText: vi.fn(async () => 'hello'),
        buildLLMMessages: vi.fn(() => []),
        classifyEmotion: vi.fn(() => 'neutral'),
        applyEmotionFromText: vi.fn(),
        memory: { enabled: false },
        llm: {},
        aiProvider: {},
        chatLog: []
      };

      const widgetA = await initAvatarBot({
        container,
        enableAiProvider: false,
        preloadWebLLM: false,
        autoFallbackWebLLM: false,
        avatarMode: 'assistant',
        modes: {
          concierge: {
            name: '禮賓專員',
            suggestedTitle: '🏨 禮賓服務：',
            suggestedQuestions: ['預約接駁車', '查詢早餐時間']
          }
        },
        customEngines: {
          brain: () =>
            customBrain as unknown as NonNullable<
              AiAvatarWidget['brainEngine']
            >,
          skin: (skinOpts) =>
            createSpySkinEngine(skinOpts.stageEl, skinOpts.gender)
        }
      });

      expect(widgetA).toBeDefined();
      expect(widgetA?.modes.concierge?.name).toBe('禮賓專員');

      widgetA!.avatarMode = 'concierge';
      expect(widgetA?.uiDom.suggestionsEl.textContent).toContain(
        '🏨 禮賓服務：'
      );
      expect(widgetA?.uiDom.suggestionsEl.textContent).toContain('預約接駁車');
      expect(widgetA?.uiDom.suggestionsEl.textContent).toContain(
        '查詢早餐時間'
      );

      // 8B: Headless customEngines.ui (no suggestionsEl, no skinModeButtonEl) stays silent during dynamic updates & VRM swap
      let capturedOnVrmSuccess: ((vrmUrl?: string) => void) | undefined;
      const containerB = document.createElement('div');
      document.body.appendChild(containerB);
      try {
        const headlessWidget = await initAvatarBot({
          container: containerB,
          enableAiProvider: false,
          preloadWebLLM: false,
          autoFallbackWebLLM: false,
          webLlmTemperature: 0.2,
          aiProviderTemperature: false,
          modes: {
            guide: { name: '導覽' }
          },
          customEngines: {
            ui: () =>
              ({
                stageEl: document.createElement('div')
              }) as unknown as ReturnType<typeof initUi> &
                Record<string, unknown>,
            skin: (skinOpts) => {
              capturedOnVrmSuccess = skinOpts.onVrmFileChangeSuccess;
              return createSpySkinEngine(skinOpts.stageEl, skinOpts.gender);
            }
          }
        });

        expect(headlessWidget).toBeDefined();
        expect(headlessWidget?.brainEngine?.llm?.temperature).toBe(0.2);
        expect(headlessWidget?.brainEngine?.aiProvider?.temperature).toBe(
          false
        );

        headlessWidget!.avatarMode = 'guide';
        headlessWidget!.suggestedQuestions = ['問題一'];
        headlessWidget!.locale = 'en-US';
        headlessWidget!.i18nEngine.addMessages('en-US', {
          customNotice: 'Updated'
        });
        capturedOnVrmSuccess?.('blob:custom.vrm');

        expect(errorSpy).not.toHaveBeenCalled();
        expect(warnSpy).not.toHaveBeenCalled();
      } finally {
        containerB.remove();
      }
    } finally {
      errorSpy.mockRestore();
      warnSpy.mockRestore();
    }
  });

  it('Chain 9: verifies Class/pre-built brain, minimal/frozen tools, Headless/strict-Proxy UI, pre-built & sync skin, and minimal tts speakSeq safety', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});

    try {
      // 9A: Class-instance pre-built brain + minimal frozen tools + pre-built skin (onReady + welcome) + Headless UI with updateBubble
      class PrebuiltClassBrain {
        public avatarMode = 'concierge';
        public emotion = 'neutral';
        public chatLog: unknown[] = [];
        public modes = {
          concierge: {
            name: 'VIP 禮賓',
            voice: 'en-US-AriaNeural'
          }
        };
        public memory = { enabled: false };
        public llm = {};
        public aiProvider = {
          enabled: true,
          isReady: true,
          headers: { 'X-Custom-Brain': 'ready' },
          ping: vi.fn(async () => true)
        };
        private readonly tag = 'vip-cls';

        addChatMessage = vi.fn(() => 'msg-cls-1');
        updateChatMessage = vi.fn();
        buildLLMMessages = vi.fn(() => []);

        async getWelcomeText(): Promise<string> {
          return `${this.tag}:歡迎光臨`;
        }

        classifyEmotion(text: string): string {
          return `${this.tag}:${text}`;
        }

        applyEmotionFromText(text: string): void {
          this.emotion = `${this.tag}:${text}`;
        }

        async answerQuestion(q: string): Promise<string> {
          return `${this.tag}:ans:${q}`;
        }
      }

      const prebuiltBrain = new PrebuiltClassBrain();
      const prebuiltSkin = createSpySkinEngine(
        document.createElement('div'),
        'female'
      );
      const onReadySpy = vi.fn();
      const updateBubbleSpy = vi.fn();

      const minimalFrozenTools = Object.freeze({
        tools: [
          { name: 'client_tool', routingMode: 'client' },
          { name: 'ai_lookup', routingMode: 'both' }
        ],
        routeTool: vi.fn(() => ({ matched: false })),
        prepareTool: vi.fn(),
        continueToolInput: vi.fn(),
        offerToolChoices: vi.fn(),
        continueToolChoice: vi.fn(),
        chooseTool: vi.fn(),
        offerTool: vi.fn(),
        executePendingTool: vi.fn(),
        cancelPendingTool: vi.fn(),
        continueToolConfirmation: vi.fn(),
        handleToolResult: vi.fn()
      });

      const widgetA = await initAvatarBot({
        container,
        enableAiProvider: false,
        preloadWebLLM: false,
        autoFallbackWebLLM: false,
        enableEmotionTools: false,
        enableGestureTools: false,
        onReady: onReadySpy,
        customEngines: {
          brain: prebuiltBrain as unknown as NonNullable<
            AiAvatarWidget['brainEngine']
          >,
          tools: minimalFrozenTools as unknown as NonNullable<
            AiAvatarWidget['toolsEngine']
          >,
          skin: prebuiltSkin as unknown as NonNullable<
            AiAvatarWidget['skinEngine']
          >,
          ui: () =>
            ({
              stageEl: document.createElement('div'),
              updateBubble: updateBubbleSpy
            }) as unknown as ReturnType<typeof initUi> & Record<string, unknown>
        }
      });

      expect(widgetA).toBeDefined();
      // Inherited pre-built brain avatarMode & voice & availableModes
      expect(widgetA?.avatarMode).toBe('concierge');
      expect(widgetA?.availableModes).toContain('concierge');
      expect(widgetA?.speechEngine?.neuralVoice).toBe('en-US-AriaNeural');
      // Synced pre-built brain aiProvider.isReady -> rootStore.aiProviderStatus
      expect(widgetA?.isAiProviderReady).toBe(true);
      expect(widgetA?.aiProviderHeaders).toEqual({
        'X-Custom-Brain': 'ready'
      });
      // Preserved `this` binding on class-instance brain methods
      const classify = widgetA?.classifyEmotion;
      expect(classify?.('happy')).toBe('vip-cls:happy');
      // Pre-built skin triggered onReady + welcome message propagated to Headless ui.updateBubble
      expect(onReadySpy).toHaveBeenCalledTimes(1);
      expect(onReadySpy).toHaveBeenCalledWith(widgetA);
      expect(updateBubbleSpy).toHaveBeenCalledWith('vip-cls:歡迎光臨', {
        show: true,
        isThinking: false
      });

      // 9B: Strict Proxy UI (set => false) + sync onModelChangeEnd skin + minimal tts (no speakSeq in getState)
      const containerB = document.createElement('div');
      document.body.appendChild(containerB);
      const skinModeButtonEl = document.createElement('button');
      const syncHitSpy = vi.fn();

      const rawUiTarget = {
        stageEl: document.createElement('div'),
        skinModeButtonEl
      };
      const strictProxyUi = new Proxy(rawUiTarget, {
        set() {
          return false;
        }
      });

      try {
        warnSpy.mockClear();
        const widgetB = await initAvatarBot({
          container: containerB,
          enableAiProvider: false,
          preloadWebLLM: false,
          autoFallbackWebLLM: false,
          customEngines: {
            ui: () =>
              strictProxyUi as unknown as ReturnType<typeof initUi> &
                Record<string, unknown>,
            tts: () =>
              ({
                speak: vi.fn(),
                stop: vi.fn(),
                computeMouth: vi.fn(() => 0),
                setGender: vi.fn(),
                setLocale: vi.fn(),
                isSpeaking: false,
                isMuted: false,
                getState: () => ({})
              }) as unknown as TTSEngine,
            skin: (skinOpts) => {
              skinOpts.onModelChangeEnd?.(
                {
                  avatarModel: { on: syncHitSpy },
                  canvas: { addEventListener: vi.fn() }
                } as unknown as Parameters<
                  NonNullable<typeof skinOpts.onModelChangeEnd>
                >[0],
                '3d'
              );
              return createSpySkinEngine(skinOpts.stageEl, skinOpts.gender);
            }
          }
        });

        expect(widgetB).toBeDefined();
        // Strict Proxy rejected isMinimal write -> non-prod warning emitted, zero crash
        expect(warnSpy).toHaveBeenCalled();
        expect(() => {
          widgetB!.isMinimal = true;
        }).not.toThrow();

        // Sync onModelChangeEnd updated button & bound hit event
        expect(skinModeButtonEl.textContent).toBe('3D');
        expect(syncHitSpy).toHaveBeenCalledWith('hit', expect.any(Function));

        // Minimal TTS returning `{}` from getState() never corrupts speechEngine.speakSeq into NaN
        widgetB?.speechEngine?.speak('測試序號保護');
        const nextSeq = widgetB?.speechEngine?.beginSpeech();
        expect(typeof nextSeq).toBe('number');
        expect(Number.isFinite(nextSeq)).toBe(true);
      } finally {
        containerB.remove();
      }
    } finally {
      errorSpy.mockRestore();
      warnSpy.mockRestore();
    }
  });

  it('Chain 10: verifies minimal tools fallback (10A), frozen engines & beginSpeech=0 (10B), partial UI history without bubbleEl (10C), prebuilt skin/brain/speech handoff (10D), and single-side tts/stt replacement (10E)', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});

    try {
      // =========================================================================
      // 10A: Minimal-contract customEngines.tools (no executeToolDirectly)
      //      executing custom AI tools + built-in emotion/gesture plugins
      // =========================================================================
      const containerA = document.createElement('div');
      document.body.appendChild(containerA);
      let spySkinA: SpySkinEngine | null = null;
      const lookupPriceExecute = vi.fn(async (rawPayload: unknown) => {
        const payload =
          typeof rawPayload === 'object' && rawPayload !== null
            ? (rawPayload as {
                args?: Record<string, unknown>;
                context?: Record<string, unknown>;
                query?: string;
              })
            : {};
        const args = payload.args ?? {};
        const context = payload.context ?? {};
        const query = typeof payload.query === 'string' ? payload.query : '';
        return {
          item: args.sku,
          price: 420,
          query,
          hasWidget:
            typeof context.aiAvatarWidget === 'object' &&
            context.aiAvatarWidget !== null
        };
      });

      const minimalToolsA = {
        tools: [] as unknown[],
        routeTool: vi.fn(() => ({ matched: false })),
        prepareTool: vi.fn(),
        continueToolInput: vi.fn(),
        offerToolChoices: vi.fn(),
        continueToolChoice: vi.fn(),
        chooseTool: vi.fn(),
        offerTool: vi.fn(),
        executePendingTool: vi.fn(),
        cancelPendingTool: vi.fn(),
        continueToolConfirmation: vi.fn(),
        handleToolResult: vi.fn()
      };

      try {
        const widgetA = await initAvatarBot({
          container: containerA,
          enableAiProvider: false,
          preloadWebLLM: false,
          autoFallbackWebLLM: false,
          enableEmotionTools: true,
          enableGestureTools: true,
          tools: [
            {
              name: 'lookup_price',
              description: 'Lookup SKU price',
              routingMode: 'ai',
              execute: lookupPriceExecute
            }
          ],
          customEngines: {
            tools: minimalToolsA as unknown as NonNullable<
              AiAvatarWidget['toolsEngine']
            >,
            skin: (skinOpts) => {
              spySkinA = createSpySkinEngine(skinOpts.stageEl, skinOpts.gender);
              return spySkinA;
            }
          }
        });

        expect(widgetA).toBeDefined();
        expect(widgetA?.toolsEngine).toBe(minimalToolsA);

        const lookupResult = await widgetA?.brainEngine?.executeTool?.(
          'lookup_price',
          { sku: 'AVATAR-PRO' },
          { input: { query: '價格多少？' } }
        );
        expect(lookupResult).toEqual({
          item: 'AVATAR-PRO',
          price: 420,
          query: '價格多少？',
          hasWidget: true
        });
        expect(lookupPriceExecute).toHaveBeenCalledTimes(1);

        const emotionResult = await widgetA?.brainEngine?.executeTool?.(
          'express_emotion',
          { emotion: 'happy' }
        );
        expect(emotionResult).toEqual({
          success: true,
          currentEmotion: 'happy'
        });
        expect(spySkinA!.setEmotion).toHaveBeenCalledWith('happy');

        const gestureResult = await widgetA?.brainEngine?.executeTool?.(
          'play_gesture',
          { gesture: 'bow' }
        );
        expect(gestureResult).toEqual({
          success: true,
          currentGesture: 'bow'
        });
        expect(spySkinA!.playGesture).toHaveBeenCalledWith('bow');
      } finally {
        containerA.remove();
      }

      // =========================================================================
      // 10B: Frozen customEngines.{brain,speech,skin,tts,stt} zero-throw
      //      + stream speech with beginSpeech() returning 0
      // =========================================================================
      const containerB1 = document.createElement('div');
      const containerB2 = document.createElement('div');
      document.body.appendChild(containerB1);
      document.body.appendChild(containerB2);

      try {
        const pushSpeechSpy = vi.fn();
        const endSpeechSpy = vi.fn();
        const beginSpeechZeroSpy = vi.fn(() => 0);

        const frozenSpeech = Object.freeze({
          speak: vi.fn(),
          stopSpeaking: vi.fn(),
          computeMouth: vi.fn(() => 0),
          beginSpeech: beginSpeechZeroSpy,
          pushSpeech: pushSpeechSpy,
          endSpeech: endSpeechSpy,
          setLocale: vi.fn(),
          setGender: vi.fn(),
          isSpeaking: false,
          isListening: false,
          isMuted: false
        });

        const frozenSkin = Object.freeze({
          stageEl: document.createElement('div'),
          engineMode: '2d',
          has2D: true,
          has3D: false,
          gestureName: 'neutral',
          setEmotion: vi.fn(),
          setIsSpeaking: vi.fn(),
          setGender: vi.fn(),
          loadVRMFile: vi.fn(),
          switchMode: vi.fn(),
          playGesture: vi.fn(),
          destroy: vi.fn()
        });

        const capturedBrainCallbacks: {
          onStreamStart?: () => void;
          onStreamChunk?: (chunk: string) => void;
          onStreamEnd?: (full: string) => void;
        } = {};

        const widgetB1 = await initAvatarBot({
          container: containerB1,
          enableAiProvider: false,
          preloadWebLLM: false,
          autoFallbackWebLLM: false,
          customEngines: {
            brain: (brainOpts) => {
              capturedBrainCallbacks.onStreamStart = brainOpts.onStreamStart;
              capturedBrainCallbacks.onStreamChunk = brainOpts.onStreamChunk;
              capturedBrainCallbacks.onStreamEnd = brainOpts.onStreamEnd;
              return Object.freeze({
                avatarMode: 'companion',
                locale: 'zh-TW',
                gender: 'female',
                chatLog: [],
                memory: Object.freeze({ enabled: false }),
                llm: Object.freeze({}),
                aiProvider: Object.freeze({ isReady: false }),
                addChatMessage: vi.fn(() => 'msg-frozen-1'),
                updateChatMessage: vi.fn(),
                answerQuestion: vi.fn(async () => '凍結大腦回答'),
                getWelcomeText: vi.fn(async () => '凍結歡迎語'),
                buildLLMMessages: vi.fn(() => []),
                classifyEmotion: vi.fn(() => 'neutral'),
                applyEmotionFromText: vi.fn()
              }) as unknown as NonNullable<AiAvatarWidget['brainEngine']>;
            },
            speech: frozenSpeech as unknown as NonNullable<
              AiAvatarWidget['speechEngine']
            >,
            skin: frozenSkin as unknown as NonNullable<
              AiAvatarWidget['skinEngine']
            >
          }
        });

        expect(widgetB1).toBeDefined();
        expect(() => {
          widgetB1!.avatarMode = 'assistant';
          widgetB1!.reasoning = { mode: 'never' };
          widgetB1!.enableMemory = true;
          widgetB1!.isolateModeHistory = true;
          widgetB1!.enableAutoContinue = false;
        }).not.toThrow();

        // Stream pipeline with custom speech.beginSpeech() returning 0
        capturedBrainCallbacks.onStreamStart?.();
        capturedBrainCallbacks.onStreamChunk?.('第一句話。');
        capturedBrainCallbacks.onStreamEnd?.('第一句話。');

        expect(beginSpeechZeroSpy).toHaveBeenCalledTimes(1);
        expect(pushSpeechSpy).toHaveBeenCalledWith(0, '第一句話。');
        expect(endSpeechSpy).toHaveBeenCalledWith(0);

        // Frozen single-side tts (getState => undefined) & stt (async startListening reject)
        const frozenTts = Object.freeze({
          locale: 'zh-TW',
          isSpeaking: false,
          isMuted: false,
          playbackRate: 1,
          speak: vi.fn(),
          stop: vi.fn(),
          computeMouth: vi.fn(() => 0),
          setGender: vi.fn(),
          setLocale: vi.fn(),
          preloadAudio: vi.fn(),
          getState: () => undefined
        });
        const frozenStt = Object.freeze({
          locale: 'zh-TW',
          isListening: false,
          consecutiveNoSpeechCount: 0,
          setLocale: vi.fn(),
          startListening: vi.fn(() =>
            Promise.reject(new Error('Mic hardware blocked'))
          ),
          stopListening: vi.fn()
        });

        const widgetB2 = await initAvatarBot({
          container: containerB2,
          enableAiProvider: false,
          preloadWebLLM: false,
          autoFallbackWebLLM: false,
          customEngines: {
            tts: frozenTts as unknown as TTSEngine,
            stt: frozenStt as unknown as STTEngine,
            skin: (skinOpts) =>
              createSpySkinEngine(skinOpts.stageEl, skinOpts.gender)
          }
        });

        expect(() => {
          widgetB2!.speechEngine!.isMuted = true;
          widgetB2!.speechEngine!.playbackRate = 1.4;
          widgetB2!.speechEngine!.consecutiveNoSpeechCount = 2;
          widgetB2!.speechEngine!.neuralVoice = 'en-US-AriaNeural';
          widgetB2!.speechEngine!.startListening();
        }).not.toThrow();

        // Flush microtask queue so async rejection catch handler executes cleanly
        await Promise.resolve();
        await Promise.resolve();
        expect(widgetB2?.speechEngine?.getState().isListening).toBe(false);
      } finally {
        containerB1.remove();
        containerB2.remove();
      }

      // =========================================================================
      // 10C: Partial customEngines.ui (has historyPanelEl, NO bubbleEl)
      //      rendering history via both button click and tool onSetHistoryOpen
      // =========================================================================
      const containerC = document.createElement('div');
      document.body.appendChild(containerC);
      const historyPanelEl = document.createElement('div');
      const historyListEl = document.createElement('div');
      historyListEl.id = 'history-list';
      historyPanelEl.appendChild(historyListEl);
      const historyButtonEl = document.createElement('button');
      const suggestionsEl = document.createElement('div');
      const partialStageEl = document.createElement('div');
      partialStageEl.append(historyPanelEl, historyButtonEl, suggestionsEl);
      containerC.appendChild(partialStageEl);

      const capturedToolsCallbacks: {
        onSetHistoryOpen?: (isOpen: boolean) => void;
      } = {};

      try {
        const widgetC = await initAvatarBot({
          container: containerC,
          enableAiProvider: false,
          preloadWebLLM: false,
          autoFallbackWebLLM: false,
          customEngines: {
            ui: () =>
              ({
                stageEl: partialStageEl,
                historyPanelEl,
                historyListEl,
                historyButtonEl,
                suggestionsEl
              }) as unknown as ReturnType<typeof initUi> &
                Record<string, unknown>,
            tools: (toolsOpts) => {
              capturedToolsCallbacks.onSetHistoryOpen =
                toolsOpts.onSetHistoryOpen;
              return {
                tools: [],
                routeTool: vi.fn(() => ({ matched: false })),
                prepareTool: vi.fn(),
                continueToolInput: vi.fn(),
                offerToolChoices: vi.fn(),
                continueToolChoice: vi.fn(),
                chooseTool: vi.fn(),
                offerTool: vi.fn(),
                executePendingTool: vi.fn(),
                cancelPendingTool: vi.fn(),
                continueToolConfirmation: vi.fn(),
                handleToolResult: vi.fn()
              } as unknown as NonNullable<AiAvatarWidget['toolsEngine']>;
            },
            skin: (skinOpts) =>
              createSpySkinEngine(skinOpts.stageEl, skinOpts.gender)
          }
        });

        expect(widgetC).toBeDefined();
        widgetC?.brainEngine?.addChatMessage('user', '無氣泡歷史測試訊息');

        // 1. Open via button click (no bubbleEl)
        historyButtonEl.click();
        expect(historyPanelEl.getAttribute('css-is-open')).toBe('true');
        expect(suggestionsEl.getAttribute('css-is-close')).toBe('true');
        expect(historyListEl.textContent).toContain('無氣泡歷史測試訊息');

        // 2. Close & re-open via tools onSetHistoryOpen (delegates to setHistoryOpen)
        capturedToolsCallbacks.onSetHistoryOpen?.(false);
        expect(historyPanelEl.hasAttribute('css-is-open')).toBe(false);
        expect(suggestionsEl.getAttribute('css-is-close')).toBe('false');

        widgetC?.brainEngine?.addChatMessage('assistant', '工具重開歷史回覆');
        capturedToolsCallbacks.onSetHistoryOpen?.(true);
        expect(historyPanelEl.getAttribute('css-is-open')).toBe('true');
        expect(suggestionsEl.getAttribute('css-is-close')).toBe('true');
        expect(historyListEl.textContent).toContain('工具重開歷史回覆');
      } finally {
        containerC.remove();
      }

      // =========================================================================
      // 10D: Prebuilt skin canvas tap delegation + computeMouth auto-bridge
      //      (preserves custom) + zero-exception 3-engine gender handoff
      // =========================================================================
      const containerD1 = document.createElement('div');
      const containerD2 = document.createElement('div');
      document.body.appendChild(containerD1);
      document.body.appendChild(containerD2);

      try {
        // 10D-1: Prebuilt skin WITHOUT computeMouth (paired with default speech + custom tts computeMouth)
        //        -> verifies canvas tap delegation, button non-misfire, computeMouth auto-bridge,
        //           and global gender alone does NOT call prebuilt skin.setGender()
        const prebuiltStageD1 = document.createElement('div');
        containerD1.appendChild(prebuiltStageD1);
        const prebuiltSkinNoMouth = createSpySkinEngine(
          prebuiltStageD1,
          'female'
        );
        const onTapAvatarSpy = vi.fn();

        const widgetD1 = await initAvatarBot({
          container: containerD1,
          gender: 'male',
          enableAiProvider: false,
          preloadWebLLM: false,
          autoFallbackWebLLM: false,
          onTapAvatar: onTapAvatarSpy,
          customEngines: {
            skin: prebuiltSkinNoMouth,
            tts: () =>
              ({
                locale: 'zh-TW',
                isSpeaking: false,
                isMuted: false,
                playbackRate: 1,
                speak: vi.fn(),
                stop: vi.fn(),
                computeMouth: vi.fn(() => 0.73),
                setGender: vi.fn(),
                setLocale: vi.fn(),
                preloadAudio: vi.fn(async () => null),
                getState: () => ({ neuralVoice: '' }),
                setState: vi.fn(),
                subscribe: vi.fn(() => vi.fn())
              }) as unknown as TTSEngine
          }
        });

        expect(widgetD1).toBeDefined();
        // Global gender alone must NOT auto-call setGender on prebuilt skin
        expect(prebuiltSkinNoMouth.setGender).not.toHaveBeenCalled();

        // Auto-bridged computeMouth reads from speechEngine.computeMouth()
        expect(typeof prebuiltSkinNoMouth.computeMouth).toBe('function');
        expect(prebuiltSkinNoMouth.computeMouth?.(prebuiltSkinNoMouth)).toBe(
          0.73
        );

        // Dynamically mounted UI button vs <canvas> inside stageEl
        const dynamicControlBtn = document.createElement('button');
        const dynamicCanvas = document.createElement('canvas');
        prebuiltStageD1.append(dynamicControlBtn, dynamicCanvas);

        dynamicControlBtn.dispatchEvent(
          new Event('pointerdown', { bubbles: true })
        );
        expect(onTapAvatarSpy).not.toHaveBeenCalled();

        dynamicCanvas.dispatchEvent(
          new Event('pointerdown', { bubbles: true })
        );
        expect(onTapAvatarSpy).toHaveBeenCalledTimes(1);

        // 10D-2: Prebuilt skin WITH custom computeMouth + prebuilt brain & speech
        //        -> verifies custom computeMouth preserved and explicit locale /
        //           brainGender / speechGender / skinGender symmetrically synced
        const prebuiltStageD2 = document.createElement('div');
        containerD2.appendChild(prebuiltStageD2);
        const prebuiltSkinCustomMouth = createSpySkinEngine(
          prebuiltStageD2,
          'female'
        );
        const customMouthFn = vi.fn(() => 0.91);
        prebuiltSkinCustomMouth.computeMouth = customMouthFn;

        const prebuiltBrainD = {
          locale: 'zh-TW',
          gender: 'female',
          avatarMode: 'companion',
          chatLog: [],
          memory: { enabled: false },
          llm: {},
          aiProvider: { isReady: false },
          setLocale: vi.fn(),
          setGender: vi.fn(),
          addChatMessage: vi.fn(() => 'msg-d-1'),
          updateChatMessage: vi.fn(),
          answerQuestion: vi.fn(async () => 'ok'),
          getWelcomeText: vi.fn(async () => 'Welcome'),
          buildLLMMessages: vi.fn(() => []),
          classifyEmotion: vi.fn(() => 'neutral'),
          applyEmotionFromText: vi.fn()
        };

        const prebuiltSpeechD = {
          locale: 'zh-TW',
          gender: 'female',
          speak: vi.fn(),
          stopSpeaking: vi.fn(),
          computeMouth: vi.fn(() => 0.25),
          beginSpeech: vi.fn(() => 1),
          pushSpeech: vi.fn(),
          endSpeech: vi.fn(),
          setLocale: vi.fn(),
          setGender: vi.fn(),
          isSpeaking: false,
          isListening: false,
          isMuted: false
        };

        await initAvatarBot({
          container: containerD2,
          locale: 'en-US',
          brainGender: 'male',
          speechGender: 'male',
          skinGender: 'male',
          enableAiProvider: false,
          preloadWebLLM: false,
          autoFallbackWebLLM: false,
          customEngines: {
            skin: prebuiltSkinCustomMouth,
            brain: prebuiltBrainD as unknown as NonNullable<
              AiAvatarWidget['brainEngine']
            >,
            speech: prebuiltSpeechD as unknown as NonNullable<
              AiAvatarWidget['speechEngine']
            >
          }
        });

        expect(prebuiltSkinCustomMouth.setGender).toHaveBeenCalledTimes(1);
        expect(prebuiltSkinCustomMouth.setGender).toHaveBeenCalledWith('male');
        expect(prebuiltSkinCustomMouth.computeMouth).toBe(customMouthFn);
        expect(
          prebuiltSkinCustomMouth.computeMouth?.(prebuiltSkinCustomMouth)
        ).toBe(0.91);
        expect(prebuiltBrainD.setLocale).toHaveBeenCalledWith('en-US');
        expect(prebuiltBrainD.setGender).toHaveBeenCalledWith('male');
        expect(prebuiltSpeechD.setLocale).toHaveBeenCalledWith('en-US');
        expect(prebuiltSpeechD.setGender).toHaveBeenCalledWith('male');
      } finally {
        containerD1.remove();
        containerD2.remove();
      }

      // =========================================================================
      // 10E: Single-side customEngines.tts only & customEngines.stt only
      // =========================================================================
      const containerE1 = document.createElement('div');
      const containerE2 = document.createElement('div');
      document.body.appendChild(containerE1);
      document.body.appendChild(containerE2);

      const originalSpeechRecognition = (
        window as unknown as Record<string, unknown>
      ).SpeechRecognition;
      const originalWebkitSpeechRecognition = (
        window as unknown as Record<string, unknown>
      ).webkitSpeechRecognition;
      const originalMediaDevices = navigator.mediaDevices;

      try {
        // 10E-1: Replace ONLY customEngines.tts (factory) -> default STT drives handleUser & custom TTS speaks
        const createdRecognitions: MockSpeechRecognition[] = [];

        class MockSpeechRecognition {
          continuous = false;
          interimResults = false;
          lang = 'zh-TW';
          maxAlternatives = 1;
          onstart?: () => void;
          onresult?: (event: unknown) => void;
          onend?: () => void;
          onerror?: (event: unknown) => void;
          start = vi.fn(() => {
            this.onstart?.();
          });
          stop = vi.fn(() => {
            this.onend?.();
          });
          abort = vi.fn();

          constructor() {
            createdRecognitions.push(this);
          }
        }

        (window as unknown as Record<string, unknown>).SpeechRecognition =
          MockSpeechRecognition;
        (window as unknown as Record<string, unknown>).webkitSpeechRecognition =
          undefined;
        Object.defineProperty(navigator, 'mediaDevices', {
          configurable: true,
          value: {
            getUserMedia: vi.fn(async () => ({
              getTracks: () => [{ stop: vi.fn() }]
            }))
          }
        });

        const customTtsSpeakSpy = vi.fn();
        let capturedTtsWidget: AiAvatarWidget | null = null;
        const customTtsStore = createBaseStore({
          isSpeaking: false,
          neuralVoice: 'custom-tts-voice',
          speakSeq: 0,
          gender: 'female'
        });

        const widgetE1 = await initAvatarBot({
          container: containerE1,
          locale: 'zh-TW',
          enableAiProvider: false,
          preloadWebLLM: false,
          autoFallbackWebLLM: false,
          knowledge: [
            {
              q: '你好',
              a: '你好！單邊自訂語音運作正常。'
            }
          ],
          customEngines: {
            tts: (ttsOptions, widgetArg) => {
              capturedTtsWidget = widgetArg;
              return {
                locale: ttsOptions.locale || 'zh-TW',
                isSpeaking: false,
                isMuted: false,
                playbackRate: 1,
                speak: (text: string) => {
                  customTtsSpeakSpy(text);
                  customTtsStore.setState({ isSpeaking: true });
                  ttsOptions.onSpeakStart?.(text);
                  ttsOptions.onSpeaking?.(text);
                  customTtsStore.setState({ isSpeaking: false });
                  ttsOptions.onSpeakEnd?.();
                },
                stop: vi.fn(),
                computeMouth: vi.fn(() => 0.55),
                setGender: vi.fn(),
                setLocale: vi.fn(),
                preloadAudio: vi.fn(async () => null),
                getState: customTtsStore.getState,
                setState: customTtsStore.setState,
                subscribe: customTtsStore.subscribe
              } as unknown as TTSEngine;
            },
            skin: (skinOpts) =>
              createSpySkinEngine(skinOpts.stageEl, skinOpts.gender)
          }
        });

        expect(widgetE1).toBeDefined();
        expect(capturedTtsWidget).toBe(widgetE1);
        expect(widgetE1?.speechEngine?.computeMouth()).toBe(0.55);

        // Start default STT & emit final recognition result -> drives brain -> custom TTS
        widgetE1?.speechEngine?.startListening();
        await waitForCondition(() => createdRecognitions.length > 0);
        expect(widgetE1?.speechEngine?.getState().isListening).toBe(true);

        createdRecognitions[createdRecognitions.length - 1].onresult?.({
          resultIndex: 0,
          results: {
            length: 1,
            0: {
              isFinal: true,
              0: { transcript: '你好' }
            }
          }
        });

        await waitForCondition(() => customTtsSpeakSpy.mock.calls.length > 0);
        expect(customTtsSpeakSpy.mock.calls[0][0]).toContain(
          '單邊自訂語音運作正常'
        );

        // 10E-2: Replace ONLY customEngines.stt (factory) -> isListening syncs & default TTS speaks + drives skinEngine.setIsSpeaking
        const mockAudio = createMockAudioContextClass(5);
        vi.stubGlobal('AudioContext', mockAudio.AudioContextClass);
        const fetchMockE2 = vi.fn(async (input: RequestInfo | URL) => {
          const url = String(input);
          if (url.includes('/api/tts')) {
            return {
              ok: true,
              status: 200,
              arrayBuffer: async () => new ArrayBuffer(16)
            } as unknown as Response;
          }
          return {
            ok: true,
            status: 200,
            json: async () => ({})
          } as unknown as Response;
        });
        vi.stubGlobal('fetch', fetchMockE2);

        let spySkinE2: SpySkinEngine | null = null;
        let capturedSttOptions: {
          onResult?: (text: string, isFinal: boolean) => void;
          onStatusChange?: (isListening: boolean, msg?: string) => void;
        } | null = null;
        const customSttStore = createBaseStore({
          isListening: false,
          locale: 'zh-TW',
          consecutiveNoSpeechCount: 0
        });

        const widgetE2 = await initAvatarBot({
          container: containerE2,
          locale: 'zh-TW',
          ttsEndpoint: 'https://tts.example.com/api/tts',
          enableAiProvider: false,
          preloadWebLLM: false,
          autoFallbackWebLLM: false,
          knowledge: [
            {
              q: '你是誰',
              a: '我是單邊自訂辨識測試化身。'
            }
          ],
          customEngines: {
            stt: (sttOptions) => {
              capturedSttOptions = sttOptions;
              return {
                locale: sttOptions.locale || 'zh-TW',
                get isListening() {
                  return customSttStore.getState().isListening;
                },
                consecutiveNoSpeechCount: 0,
                setLocale: vi.fn(),
                startListening: vi.fn(async () => {
                  customSttStore.setState({ isListening: true });
                  sttOptions.onStatusChange?.(true, '正在聆聽');
                }),
                stopListening: vi.fn(() => {
                  customSttStore.setState({ isListening: false });
                  sttOptions.onStatusChange?.(false, '');
                }),
                getState: customSttStore.getState,
                setState: customSttStore.setState,
                subscribe: customSttStore.subscribe
              } as unknown as STTEngine;
            },
            skin: (skinOpts) => {
              spySkinE2 = createSpySkinEngine(
                skinOpts.stageEl,
                skinOpts.gender
              );
              return spySkinE2;
            }
          }
        });

        expect(widgetE2).toBeDefined();
        const listeningStates: boolean[] = [];
        widgetE2?.speechEngine?.subscribe('isListening', (val: boolean) => {
          listeningStates.push(val);
        });

        widgetE2?.speechEngine?.startListening();
        expect(widgetE2?.speechEngine?.getState().isListening).toBe(true);
        expect(listeningStates).toContain(true);

        // Emit final STT transcript -> default brain -> default TTS -> skinEngine.setIsSpeaking(true -> false)
        capturedSttOptions!.onResult?.('你是誰', true);

        await waitForCondition(
          () =>
            spySkinE2!.setIsSpeaking.mock.calls.some(
              (args) => args[0] === true
            ) === true &&
            spySkinE2!.setIsSpeaking.mock.calls.some(
              (args) => args[0] === false
            ) === true
        );

        expect(
          fetchMockE2.mock.calls.some(([url]) =>
            String(url).includes('/api/tts')
          )
        ).toBe(true);
      } finally {
        (window as unknown as Record<string, unknown>).SpeechRecognition =
          originalSpeechRecognition;
        (window as unknown as Record<string, unknown>).webkitSpeechRecognition =
          originalWebkitSpeechRecognition;
        Object.defineProperty(navigator, 'mediaDevices', {
          configurable: true,
          value: originalMediaDevices
        });
        containerE1.remove();
        containerE2.remove();
      }
    } finally {
      errorSpy.mockRestore();
      warnSpy.mockRestore();
    }
  });

  it('Chain 11: verifies minimal speech without subscribe (11A), SPA stageEl remount & prebuilt i18n locale sync (11B), prebuilt TTS/STT auto-chaining (11C), NeuralVoice/SkinModelUrl JSON & derived selector zero-lifecycle (11D), and tools factory vs prebuilt & frozen toolbar clicks (11E)', async () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

    try {
      // =========================================================================
      // 11A: Minimal customEngines.speech without subscribe drives skin.setIsSpeaking
      // =========================================================================
      const container11A = document.createElement('div');
      document.body.appendChild(container11A);
      try {
        let spySkin11A: SpySkinEngine | null = null;
        let capturedSpeechOpts: {
          onSpeakStart?: (t: string) => void;
          onSpeakEnd?: () => void;
        } | null = null;

        await initAvatarBot({
          container: container11A,
          enableAiProvider: false,
          preloadWebLLM: false,
          autoFallbackWebLLM: false,
          customEngines: {
            speech: (opts) => {
              capturedSpeechOpts = opts;
              return {
                locale: opts.locale || 'zh-TW',
                gender: opts.gender || 'female',
                speak: vi.fn(),
                stopSpeaking: vi.fn(),
                computeMouth: vi.fn(() => 0),
                beginSpeech: vi.fn(() => 1),
                pushSpeech: vi.fn(),
                endSpeech: vi.fn(),
                setLocale: vi.fn(),
                setGender: vi.fn(),
                isSpeaking: false,
                isListening: false,
                isMuted: false
              } as unknown as NonNullable<AiAvatarWidget['speechEngine']>;
            },
            skin: (skinOpts) => {
              spySkin11A = createSpySkinEngine(
                skinOpts.stageEl,
                skinOpts.gender
              );
              return spySkin11A;
            }
          }
        });

        capturedSpeechOpts!.onSpeakStart?.('Hello 11A');
        expect(spySkin11A!.setIsSpeaking).toHaveBeenCalledWith(true);

        capturedSpeechOpts!.onSpeakEnd?.();
        expect(spySkin11A!.setIsSpeaking).toHaveBeenCalledWith(false);
        expect(spySkin11A!.setEmotion).toHaveBeenCalledWith('neutral');
      } finally {
        container11A.remove();
      }

      // =========================================================================
      // 11B: SPA remount on same prebuilt stageEl delegates to latest widget.tap()
      //      without stacking listeners + prebuilt i18n explicit options.locale sync
      // =========================================================================
      const container11B1 = document.createElement('div');
      const container11B2 = document.createElement('div');
      const sharedStage11B = document.createElement('div');
      const sharedCanvas11B = document.createElement('canvas');
      sharedStage11B.appendChild(sharedCanvas11B);
      document.body.append(container11B1, container11B2, sharedStage11B);

      try {
        const prebuiltSkin11B = createSpySkinEngine(sharedStage11B, 'female');
        const prebuiltI18n11B = initI18nEngine({ locale: 'zh-TW' });
        const tap1 = vi.fn();
        const tap2 = vi.fn();

        await initAvatarBot({
          container: container11B1,
          locale: 'en-US',
          enableAiProvider: false,
          preloadWebLLM: false,
          autoFallbackWebLLM: false,
          onTapAvatar: tap1,
          customEngines: {
            skin: prebuiltSkin11B,
            i18n: prebuiltI18n11B
          }
        });
        expect(prebuiltI18n11B.locale).toBe('en-US');

        // SPA remount reusing the SAME prebuiltSkin11B (same stageEl)
        const widget11B2 = await initAvatarBot({
          container: container11B2,
          locale: 'ja-JP',
          enableAiProvider: false,
          preloadWebLLM: false,
          autoFallbackWebLLM: false,
          onTapAvatar: tap2,
          customEngines: {
            skin: prebuiltSkin11B,
            i18n: prebuiltI18n11B
          }
        });
        expect(prebuiltI18n11B.locale).toBe('ja-JP');
        expect(widget11B2?.locale).toBe('ja-JP');

        sharedCanvas11B.dispatchEvent(
          new Event('pointerdown', { bubbles: true })
        );
        expect(tap1).not.toHaveBeenCalled();
        expect(tap2).toHaveBeenCalledTimes(1);
      } finally {
        container11B1.remove();
        container11B2.remove();
        sharedStage11B.remove();
      }

      // =========================================================================
      // 11C: Prebuilt initDefaultTTSEngine / initDefaultSTTEngine auto-chaining
      // =========================================================================
      const container11C = document.createElement('div');
      document.body.appendChild(container11C);
      try {
        const userTtsEnd = vi.fn();
        const userSttResult = vi.fn();
        const botSpeakEnd = vi.fn();
        const prebuiltTts11C = initDefaultTTSEngine({
          ttsEndpoint: '',
          isMuted: true,
          playbackRate: 1.3,
          onSpeakEnd: userTtsEnd
        });
        const prebuiltStt11C = initDefaultSTTEngine({
          onResult: userSttResult
        });

        const widget11C = await initAvatarBot({
          container: container11C,
          enableAiProvider: false,
          preloadWebLLM: false,
          autoFallbackWebLLM: false,
          onSpeakEnd: botSpeakEnd,
          knowledge: [{ q: '早安', a: '早安！今天也要加油喔！' }],
          customEngines: {
            tts: prebuiltTts11C,
            stt: prebuiltStt11C,
            skin: (skinOpts) =>
              createSpySkinEngine(skinOpts.stageEl, skinOpts.gender)
          }
        });

        expect(widget11C?.speechEngine?.ttsEngine).toBe(prebuiltTts11C);
        expect(widget11C?.speechEngine?.sttEngine).toBe(prebuiltStt11C);
        expect(widget11C?.speechEngine?.isMuted).toBe(true);
        expect(widget11C?.speechEngine?.playbackRate).toBe(1.3);
        expect(widget11C?.uiDom.muteButtonEl.textContent).toBe('🔇');
        expect(widget11C?.uiDom.speedButtonEl.textContent).toBe('1.3×');

        // Trigger prebuilt STT final result -> user callback preserved + bot handles user -> muted TTS fires chained onSpeakEnd -> isProcessing resets cleanly
        prebuiltStt11C.onResult?.('早安', true, false);
        await waitForCondition(
          () =>
            botSpeakEnd.mock.calls.length > 0 &&
            widget11C?.speechEngine?.isProcessing === false
        );
        expect(userSttResult).toHaveBeenCalledWith('早安', true, false);
        expect(userTtsEnd).toHaveBeenCalled();
        expect(botSpeakEnd).toHaveBeenCalled();
        expect(widget11C?.speechEngine?.isProcessing).toBe(false);
      } finally {
        container11C.remove();
      }

      // =========================================================================
      // 11D: NeuralVoiceConfig JSON + modes[mode].voice coexistence,
      //      SkinModelUrlConfig JSON switching, and derived selector zero-lifecycle
      // =========================================================================
      const container11D = document.createElement('div');
      document.body.appendChild(container11D);
      try {
        let skin11D: SkinEngine | null = null;
        let skinSetGenderSpy: ReturnType<typeof vi.spyOn> | null = null;

        const widget11D = await initAvatarBot({
          container: container11D,
          locale: 'zh-TW',
          gender: 'female',
          avatarMode: 'guide',
          modes: {
            guide: { voice: 'guide-special-voice' }
          },
          neuralVoice: {
            'zh-TW': { female: 'tw-json-f', male: 'tw-json-m' },
            'en-US': { female: 'en-json-f', male: 'en-json-m' }
          },
          live2dUrl: {
            female: '/models/f.model3.json',
            male: '/models/m.model3.json'
          },
          vrmUrl: 'https://cdn.example.com/fixed-3d.vrm',
          enableAiProvider: false,
          preloadWebLLM: false,
          autoFallbackWebLLM: false,
          customEngines: {
            skin: (skinOpts) => {
              const realSkin = initSkinEngine({
                ...skinOpts,
                startMode: '2d'
              }) as SkinEngine;
              realSkin.isSwitching = false;
              skin11D = realSkin;
              skinSetGenderSpy = vi.spyOn(realSkin, 'setGender');
              return realSkin;
            }
          }
        });

        // Initial boot: mode voice wins while JSON map persists
        expect(widget11D?.speechEngine?.neuralVoice).toBe(
          'guide-special-voice'
        );
        expect(skin11D!.live2dUrl).toBe('/models/f.model3.json');
        expect(skin11D!.vrmUrl).toBe('https://cdn.example.com/fixed-3d.vrm');

        // Leaving guide mode restores JSON base voice
        widget11D!.avatarMode = 'assistant';
        expect(widget11D?.speechEngine?.neuralVoice).toBe('tw-json-f');

        // Lock skinGender to 'female' first, then switch global gender to 'male' -> 0 skinEngine.setGender calls!
        widget11D!.skinGender = 'female';
        expect(skinSetGenderSpy).not.toHaveBeenCalled();

        widget11D!.gender = 'male';
        expect(widget11D?.speechEngine?.neuralVoice).toBe('tw-json-m');
        expect(skinSetGenderSpy).not.toHaveBeenCalled();
        expect(skin11D!.live2dUrl).toBe('/models/f.model3.json');

        // Unlock skinGender -> switches to global 'male' -> JSON 2D URL switches to male, fixed 3D URL preserved
        widget11D!.skinGender = null;
        expect(skinSetGenderSpy).toHaveBeenCalledTimes(1);
        expect(skin11D!.live2dUrl).toBe('/models/m.model3.json');
        expect(skin11D!.vrmUrl).toBe('https://cdn.example.com/fixed-3d.vrm');

        // Atomic store.setState keeping effective skinGender at 'male' while global gender changes -> 0 extra calls
        widget11D!.store.setState({ gender: 'female', skinGender: 'male' });
        expect(skinSetGenderSpy).toHaveBeenCalledTimes(1);
        expect(widget11D?.speechEngine?.neuralVoice).toBe('tw-json-f');

        // Switch locale to en-US -> resolves from persisted JSON map
        widget11D!.locale = 'en-US';
        expect(widget11D?.speechEngine?.neuralVoice).toBe('en-json-f');
      } finally {
        container11D.remove();
      }

      // =========================================================================
      // 11E: Factory vs prebuilt customEngines.tools (O3) + frozen toolbar clicks (O5)
      // =========================================================================
      const container11E1 = document.createElement('div');
      const container11E2 = document.createElement('div');
      document.body.append(container11E1, container11E2);
      try {
        const makeMinimalTools = (toolNames: string[]) => ({
          tools: toolNames.map((name) => ({ name, execute: vi.fn() })),
          routeTool: vi.fn(),
          prepareTool: vi.fn(),
          continueToolInput: vi.fn(),
          offerToolChoices: vi.fn(),
          continueToolChoice: vi.fn(),
          chooseTool: vi.fn(),
          offerTool: vi.fn(),
          executePendingTool: vi.fn(),
          cancelPendingTool: vi.fn(),
          continueToolConfirmation: vi.fn(),
          handleToolResult: vi.fn()
        });

        // 1. Factory tools retains filtered list without force-reinserting initialTools
        const factoryWidget = await initAvatarBot({
          container: container11E1,
          tools: [{ name: 'filtered_out_tool', execute: vi.fn() }],
          enableEmotionTools: true,
          enableGestureTools: true,
          enableAiProvider: false,
          preloadWebLLM: false,
          autoFallbackWebLLM: false,
          customEngines: {
            tools: () =>
              makeMinimalTools(['factory_only_tool']) as unknown as NonNullable<
                AiAvatarWidget['toolsEngine']
              >,
            skin: (skinOpts) =>
              createSpySkinEngine(skinOpts.stageEl, skinOpts.gender)
          }
        });
        expect(factoryWidget?.toolsEngine?.tools.map((t) => t.name)).toEqual([
          'factory_only_tool'
        ]);

        // 2. Prebuilt tools auto-merges missing initialTools + frozen speech/skin handle toolbar clicks cleanly
        const prebuiltTools11E = makeMinimalTools(['prebuilt_only_tool']);
        const frozenSpeech11E = Object.freeze({
          locale: 'zh-TW',
          gender: 'female',
          speak: vi.fn(),
          stopSpeaking: vi.fn(),
          computeMouth: vi.fn(() => 0),
          beginSpeech: vi.fn(() => 1),
          pushSpeech: vi.fn(),
          endSpeech: vi.fn(),
          setLocale: vi.fn(),
          setGender: vi.fn(),
          startListening: vi.fn(),
          stopVoiceSession: vi.fn(),
          isSpeaking: false,
          isListening: false,
          isMuted: false,
          playbackRate: 1.0,
          isContinuousSession: false,
          consecutiveNoSpeechCount: 0
        });
        const frozenSkin11E = Object.freeze({
          stageEl: document.createElement('div'),
          engineMode: '2d',
          gender: 'female',
          has2D: true,
          has3D: true,
          setGender: vi.fn(),
          loadVRMFile: vi.fn(),
          setEmotion: vi.fn(),
          setIsSpeaking: vi.fn()
        });

        const prebuiltWidget = await initAvatarBot({
          container: container11E2,
          avatarMode: 'companion',
          tools: [{ name: 'merged_top_tool', execute: vi.fn() }],
          enableEmotionTools: false,
          enableGestureTools: false,
          enableAiProvider: false,
          preloadWebLLM: false,
          autoFallbackWebLLM: false,
          customEngines: {
            tools: prebuiltTools11E as unknown as NonNullable<
              AiAvatarWidget['toolsEngine']
            >,
            speech: frozenSpeech11E as unknown as NonNullable<
              AiAvatarWidget['speechEngine']
            >,
            skin: frozenSkin11E as unknown as NonNullable<
              AiAvatarWidget['skinEngine']
            >
          }
        });

        expect(prebuiltWidget?.toolsEngine?.tools.map((t) => t.name)).toEqual([
          'prebuilt_only_tool',
          'merged_top_tool'
        ]);

        // Clicking toolbar buttons against frozen custom engines must not throw
        expect(() => prebuiltWidget?.uiDom.muteButtonEl.click()).not.toThrow();
        expect(() => prebuiltWidget?.uiDom.speedButtonEl.click()).not.toThrow();
        expect(() => prebuiltWidget?.uiDom.micButtonEl.click()).not.toThrow();
        expect(() =>
          prebuiltWidget?.uiDom.skinModeButtonEl.click()
        ).not.toThrow();
        expect(() => prebuiltWidget?.uiDom.closeButtonEl.click()).not.toThrow();
        expect(() => prebuiltWidget?.uiDom.minimalEl.click()).not.toThrow();
      } finally {
        container11E1.remove();
        container11E2.remove();
      }
    } finally {
      errorSpy.mockRestore();
      warnSpy.mockRestore();
    }
  });
});
