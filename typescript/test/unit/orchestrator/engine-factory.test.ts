import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  setupI18nEngine,
  setupUiEngine,
  setupBrainEngine,
  setupSpeechEngine,
  setupToolsEngine,
  setupSkinEngine
} from '@/core/orchestrator/engine-factory';
import { createBaseStore } from '@/core/store';
import { initI18nEngine } from '@/core/i18n';
import {
  ENGINE_MODE_MAP,
  DEFAULT_EMOTION_TOOL_NAME,
  DEFAULT_GESTURE_TOOL_NAME
} from '@/core/constants';
import type {
  I18nEngine,
  BrainEngine,
  SpeechEngine,
  ToolsEngine,
  SkinEngine,
  KnowledgeEntry
} from '@/core';
import type { UiDom } from '@/core/ui';
import type {
  AiAvatarWidget,
  AvatarBotOptions,
  AvatarBotStore,
  AvatarBotStoreState
} from '@/core/orchestrator/types';
import type { StreamPipeline } from '@/core/orchestrator/pipeline-stream';

import * as SpeechModule from '@/core/speech';
import * as SkinModule from '@/core/skin';

interface MockCapturedBrainOptions {
  onLlmLoading: () => void;
  onLlmLoadProgress: (info: { progress: number }) => void;
  onLlmLoaded: () => void;
  onLlmLoadError: (err: Error) => void;
  onLlmChatting: (response?: unknown) => void;
  onLlmStreamChatting: (chunk?: unknown) => void;
  onSentimentChange: (sentiment: string) => void;
  onAiProviderConnecting: () => void;
  onAiProviderConnected: (...args: unknown[]) => void;
  onAiProviderError?: (err: Error) => void;
  onAiProviderChatting: (response?: unknown) => void;
  onAiProviderStreamChatting: (chunk?: unknown) => void;
  onAddChatMessage: (...args: unknown[]) => void;
  onUpdateChatMessage: (...args: unknown[]) => void;
  onSummaryUpdate: (summary: string) => void;
  onChatHistoryChange: (history: unknown[]) => void;
  onSpokenAudioPlayNow: (text: string) => void;
  onSpokenDisplayTextChange: (text: string) => void;
  onSpokenAudioTextChange: (text: string) => void;
  onBrainFallback: (...args: unknown[]) => void;
  getTools: () => unknown[];
  getToolByName: (name: string) => unknown;
  offerToolConfirmation: (name: string, args: unknown, opts: unknown) => void;
  executeTool: (name: string, args: unknown, opts: unknown) => Promise<unknown>;
  onToolNotFound: (info: unknown) => void;
  onToolError: (info: unknown) => void;
  [key: string]: unknown;
}

interface MockCapturedSpeechOptions {
  onSpeakStart: (text: string) => void;
  onSpeaking: (text: string) => void;
  onSpeakEnd: () => void;
  onMicStateChange: (...args: unknown[]) => void;
  onVoiceStatusChange: (...args: unknown[]) => void;
  onSpokenDisplayTextChange: (text: string) => void;
  onSpokenDisplayTextTimeout: () => void;
  onLanguageChange: (...args: unknown[]) => void;
  onUserInput: (text: string) => void;
  onTapAvatar: () => void;
  onInterrupt: () => void;
  onSpeechWait: (id: string) => void;
  gender: string;
  [key: string]: unknown;
}

interface MockCapturedToolsOptions {
  confirmationTimeoutMs?: number;
  onToolCall: (tool: unknown) => void;
  onSetHistoryOpen: (open: boolean) => void;
  onRenderHistory: () => void;
  onSpokenAudioPlayNow: (text: string) => void;
  handleUser?: (text: string) => void;
  onAddChatMessage: (...args: unknown[]) => void;
  onUpdateChatMessage: (...args: unknown[]) => void;
  getChatLog: () => unknown[];
  getChatSeq: () => number;
  isConvoOn: () => boolean;
  [key: string]: unknown;
}

interface MockCapturedSkinOptions {
  on3DError: (err: Error) => void;
  on2DError: (err: Error) => void;
  onVrmFileChangeFail: (err: Error) => void;
  onVrmFileChangeSuccess: (vrmUrl?: string) => void;
  onGestureStart: (gestureName?: string, skinEngine?: unknown) => void;
  onGestureEnd: (gestureName?: string, skinEngine?: unknown) => void;
  onGestureError: (
    err?: Error,
    gestureName?: string,
    skinEngine?: unknown
  ) => void;
  onModelChangeStart: (...args: unknown[]) => void;
  onModelChangeEnd: (...args: unknown[]) => void;
  onModelChangeError: (err?: Error) => void;
  computeMouth: () => number;
  onMounted: () => Promise<void> | void;
  skin2d?: {
    tapMotions?: string[];
    motionMap?: Record<string, string>;
    expressionMap?: Record<string, string>;
  };
  skin3d?: {
    tapGestures?: string[];
  };
  [key: string]: unknown;
}

interface MockBrainEngine {
  addChatMessage?: ReturnType<typeof vi.fn>;
  updateChatMessage?: ReturnType<typeof vi.fn>;
  getWelcomeText?: ReturnType<typeof vi.fn>;
  chatLog?: unknown[];
  chatSeq?: number;
  [key: string]: unknown;
}

interface MockSpeechEngine {
  spokenDisplayText: string;
  spokenAudioText: string;
  speak: ReturnType<typeof vi.fn>;
  computeMouth: ReturnType<typeof vi.fn>;
  triggerTap: ReturnType<typeof vi.fn>;
  [key: string]: unknown;
}

interface MockSkinRenderer {
  canvas: HTMLCanvasElement;
  TAP_GESTURES?: string[];
  playGesture?: ReturnType<typeof vi.fn>;
  [key: string]: unknown;
}

interface MockSkinEngine {
  setEmotion: ReturnType<typeof vi.fn>;
  setIsSpeaking: ReturnType<typeof vi.fn>;
  has2D: boolean;
  has3D: boolean;
  engineMode: unknown;
  avatarModel?: {
    on?: ReturnType<typeof vi.fn>;
    [key: string]: unknown;
  };
  renderer: MockSkinRenderer;
  gestureName?: string;
  [key: string]: unknown;
}

interface MockToolsEngine {
  getAiAvailableTools: ReturnType<typeof vi.fn>;
  getToolByName?: ReturnType<typeof vi.fn>;
  tools: Array<{
    name: string;
    execute: ReturnType<typeof vi.fn>;
    [key: string]: unknown;
  }>;
  executeToolDirectly: ReturnType<typeof vi.fn>;
  offerTool: ReturnType<typeof vi.fn>;
  [key: string]: unknown;
}

describe('Orchestrator Engine Factory', () => {
  let rootStore: AvatarBotStore;
  let i18nEngine: I18nEngine;
  let mockWidget: AiAvatarWidget;
  let mockUiDom: UiDom;
  let mockEngines: {
    brainEngine: MockBrainEngine | null;
    speechEngine: MockSpeechEngine;
    skinEngine: MockSkinEngine;
    toolsEngine: MockToolsEngine;
  };
  let mockStreamPipeline: StreamPipeline;

  beforeEach(() => {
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
      enableSkinModeToggle: true,
      modes: {},
      enableModelDrop: true,
      aiProviderStatus: 'idle',
      aiProviderError: null,
      reasoning: { mode: 'auto', showThinkingInBubble: true }
    });

    i18nEngine = initI18nEngine({ locale: 'zh-TW' });

    const historyPanelEl = document.createElement('section');
    const historyListEl = document.createElement('div');
    historyListEl.id = 'history-list';
    historyPanelEl.appendChild(historyListEl);

    const llmButton = document.createElement('button');
    mockUiDom = {
      llmButtonEl: llmButton,
      bubbleEl: document.createElement('p'),
      historyPanelEl,
      historyButtonEl: document.createElement('button'),
      directWarnEl: document.createElement('p'),
      skinModeButtonEl: document.createElement('button'),
      langButtonEl: document.createElement('button'),
      updateMicState: vi.fn(),
      updateVoiceStatus: vi.fn()
    } as unknown as UiDom;

    mockWidget = {
      name: 'MockWidget',
      uiDom: mockUiDom,
      brainEngine: { chatLog: [] },
      i18nEngine,
      store: rootStore,
      onReady: vi.fn(),
      onError: vi.fn()
    } as unknown as AiAvatarWidget;

    mockStreamPipeline = {
      isThinking: vi.fn(() => false),
      onStreamStart: vi.fn(),
      onStreamChunk: vi.fn(),
      onStreamEnd: vi.fn(),
      onReasoningStart: vi.fn(),
      onReasoningChunk: vi.fn(),
      onReasoningEnd: vi.fn(),
      onAutoContinueStart: vi.fn(),
      onAutoContinueWait: vi.fn(),
      onAutoContinueResume: vi.fn(),
      onAutoContinueEnd: vi.fn(),
      onInterrupt: vi.fn(),
      onSpeechWait: vi.fn()
    } as unknown as StreamPipeline;

    mockEngines = {
      brainEngine: null,
      speechEngine: {
        spokenDisplayText: '',
        spokenAudioText: '',
        speak: vi.fn(),
        computeMouth: vi.fn(() => 0.4),
        triggerTap: vi.fn()
      } as unknown as MockSpeechEngine,
      skinEngine: {
        setEmotion: vi.fn(),
        setIsSpeaking: vi.fn(),
        has2D: true,
        has3D: true,
        engineMode: ENGINE_MODE_MAP.twoDimensional,
        avatarModel: { on: vi.fn() },
        renderer: {
          canvas: document.createElement('canvas'),
          playGesture: vi.fn()
        }
      } as unknown as MockSkinEngine,
      toolsEngine: {
        getAiAvailableTools: vi.fn(() => []),
        getToolByName: vi.fn((name: string) =>
          name === 'test_tool' ? { name: 'test_tool', execute: vi.fn() } : null
        ),
        tools: [{ name: 'test_tool', execute: vi.fn() }],
        executeToolDirectly: vi.fn(async (tool: unknown, args: unknown) => ({
          result: 'ok',
          tool,
          args
        })),
        offerTool: vi.fn()
      } as unknown as MockToolsEngine
    };
  });

  const getEngines = () =>
    mockEngines as unknown as {
      brainEngine: BrainEngine | null;
      speechEngine: SpeechEngine | null;
      skinEngine: SkinEngine | null;
      toolsEngine: ToolsEngine | null;
    };
  const getUiDom = () => mockUiDom;

  describe('setupBrainEngine', () => {
    it('should create default brain engine with resolved options', async () => {
      rootStore.setState({ isolateModeHistory: true });
      const brainEngine = await setupBrainEngine({
        options: {
          webLlmMaxTokens: 256,
          fallback: '通用兜底',
          assistantFallback: '助理兜底',
          companionFallback: '陪伴兜底'
        },
        widget: mockWidget,
        rootStore,
        i18nEngine,
        getEngines,
        getUiDom,
        streamPipeline: mockStreamPipeline
      });

      expect(brainEngine).toBeDefined();
      expect(brainEngine?.llm?.maxTokens).toBe(256);
      expect(brainEngine?.fallback).toBe('通用兜底');
      expect(brainEngine?.assistantFallback).toBe('助理兜底');
      expect(brainEngine?.companionFallback).toBe('陪伴兜底');
      expect(brainEngine?.isolateModeHistory).toBe(true);
      expect(typeof brainEngine?.answerQuestion).toBe('function');
    });

    it('should forward sharedKnowledge, knowledgeLimit, and knowledgeFilter to BrainEngine instance', async () => {
      const customFilter = (entry: KnowledgeEntry) => entry.q !== '';
      const testKnowledge = [{ q: '工廠提問', a: '工廠回答' }];

      rootStore.setState({ isolateModeHistory: true });
      const brainEngine = await setupBrainEngine({
        options: {
          sharedKnowledge: testKnowledge,
          sharedKnowledgeUrl: 'https://example.com/shared-factory.json',
          knowledgeLimit: 7,
          knowledgeFilter: customFilter
        },
        widget: mockWidget,
        rootStore,
        i18nEngine,
        getEngines,
        getUiDom,
        streamPipeline: mockStreamPipeline
      });

      expect(brainEngine).toBeDefined();
      expect(brainEngine?.isolateModeHistory).toBe(true);
      expect(brainEngine?.sharedKnowledge).toEqual(testKnowledge);
      expect(brainEngine?.knowledge).toEqual(testKnowledge);
      expect(brainEngine?.sharedKnowledgeUrl).toBe(
        'https://example.com/shared-factory.json'
      );
      expect(brainEngine?.knowledgeLimit).toBe(7);
      expect(brainEngine?.knowledgeFilter).toBe(customFilter);
    });

    it('should accept valid custom brain engine', async () => {
      const customBrain = {
        name: 'CustomBrain',
        addChatMessage: vi.fn(),
        updateChatMessage: vi.fn(),
        answerQuestion: vi.fn(),
        getWelcomeText: vi.fn(async () => 'Welcome!'),
        buildLLMMessages: vi.fn(),
        classifyEmotion: vi.fn(),
        applyEmotionFromText: vi.fn(),
        memory: {},
        llm: {},
        aiProvider: {},
        chatLog: [],
        chatSeq: 0
      };

      const brainEngine = await setupBrainEngine({
        options: {
          customEngines: { brain: customBrain as unknown as BrainEngine }
        },
        widget: mockWidget,
        rootStore,
        i18nEngine,
        getEngines,
        getUiDom,
        streamPipeline: mockStreamPipeline
      });

      expect(brainEngine).toBe(customBrain);
    });

    it('should fallback to default brain engine if custom engine fails validation', async () => {
      const invalidBrain = {
        name: 'InvalidBrain' // missing required methods & props
      };

      const brainEngine = await setupBrainEngine({
        options: {
          customEngines: { brain: invalidBrain as unknown as BrainEngine }
        },
        widget: mockWidget,
        rootStore,
        i18nEngine,
        getEngines,
        getUiDom,
        streamPipeline: mockStreamPipeline
      });

      expect(brainEngine).not.toBe(invalidBrain);
      expect(typeof brainEngine?.answerQuestion).toBe('function');
    });

    it('should route tools execution through getTools and executeTool in brainOptions', async () => {
      let capturedBrainOptions!: Record<string, unknown> & {
        getTools: () => unknown[];
        getToolByName: (name: string) => unknown;
        onBrainFallback: (...args: unknown[]) => unknown;
        offerToolConfirmation: (...args: unknown[]) => unknown;
        executeTool: (...args: unknown[]) => Promise<unknown>;
      };
      const customBrainFactory = vi.fn(async (opts: unknown) => {
        capturedBrainOptions = opts as typeof capturedBrainOptions;
        return {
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
          chatSeq: 0
        } as unknown as BrainEngine;
      });

      await setupBrainEngine({
        options: {
          customEngines: {
            brain: customBrainFactory as unknown as (
              opts: unknown
            ) => Promise<BrainEngine>
          }
        },
        widget: mockWidget,
        rootStore,
        i18nEngine,
        getEngines,
        getUiDom,
        streamPipeline: mockStreamPipeline
      });

      expect(capturedBrainOptions.getTools()).toEqual([]);
      expect(capturedBrainOptions.getToolByName('test_tool')).toEqual(
        expect.objectContaining({ name: 'test_tool' })
      );

      // Test default onBrainFallback
      expect(
        capturedBrainOptions.onBrainFallback(
          'webllm',
          'ai_provider',
          new Error('WebLLM failed')
        )
      ).toBeUndefined();

      // Test offerToolConfirmation
      capturedBrainOptions.offerToolConfirmation('test_tool', { a: 1 }, {});
      expect(mockEngines.toolsEngine?.offerTool).toHaveBeenCalled();

      const execResult = await capturedBrainOptions.executeTool(
        'test_tool',
        { foo: 'bar' },
        {
          input: { query: '使用者問題', context: { customContext: true } }
        }
      );
      expect(execResult).toEqual({
        result: 'ok',
        tool: 'test_tool',
        args: { foo: 'bar' }
      });
      expect(mockEngines.toolsEngine?.executeToolDirectly).toHaveBeenCalled();
    });

    it('should trigger UI and speech updates on LLM lifecycle callbacks', async () => {
      let capturedBrainOptions!: MockCapturedBrainOptions;
      const customBrainFactory = vi.fn(async (opts: unknown) => {
        capturedBrainOptions = opts as MockCapturedBrainOptions;
        return {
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
          chatSeq: 0
        } as unknown as BrainEngine;
      });

      const onEmotionChange = vi.fn();
      const onLlmChatting = vi.fn();
      const onLlmStreamChatting = vi.fn();
      const onAiProviderChatting = vi.fn();
      const onAiProviderStreamChatting = vi.fn();

      await setupBrainEngine({
        options: {
          customEngines: { brain: customBrainFactory },
          onEmotionChange,
          onLlmChatting,
          onLlmStreamChatting,
          onAiProviderChatting,
          onAiProviderStreamChatting
        },
        widget: mockWidget,
        rootStore,
        i18nEngine,
        getEngines,
        getUiDom,
        streamPipeline: mockStreamPipeline
      });

      // test onLlmLoading
      capturedBrainOptions.onLlmLoading();
      expect(mockEngines.speechEngine.spokenDisplayText).toContain('開始下載');

      // test onLlmLoadProgress
      capturedBrainOptions.onLlmLoadProgress({ progress: 0.5 });
      expect(mockUiDom.llmButtonEl.textContent).toBe('🧠 50%');

      // test onLlmLoaded
      capturedBrainOptions.onLlmLoaded();
      expect(mockUiDom.llmButtonEl.textContent).toBe('🧠✓');
      expect(mockUiDom.llmButtonEl.getAttribute('css-llm-on')).toBe('true');

      // test onLlmLoadError
      capturedBrainOptions.onLlmLoadError(new Error('LLM load failed'));
      expect(mockUiDom.llmButtonEl.textContent).toBe('🧠✗');
      expect(mockEngines.speechEngine.spokenDisplayText).toContain(
        'LLM load failed'
      );

      // test low-level chatting callbacks forwarding
      capturedBrainOptions.onLlmChatting({ text: 'llm-resp' });
      expect(onLlmChatting).toHaveBeenCalledWith({ text: 'llm-resp' });
      capturedBrainOptions.onLlmStreamChatting({ delta: 'llm-chunk' });
      expect(onLlmStreamChatting).toHaveBeenCalledWith({ delta: 'llm-chunk' });
      capturedBrainOptions.onAiProviderChatting({ text: 'provider-resp' });
      expect(onAiProviderChatting).toHaveBeenCalledWith({
        text: 'provider-resp'
      });
      capturedBrainOptions.onAiProviderStreamChatting({
        delta: 'provider-chunk'
      });
      expect(onAiProviderStreamChatting).toHaveBeenCalledWith({
        delta: 'provider-chunk'
      });

      // test onSentimentChange -> skinEngine.setEmotion & top-level onEmotionChange
      capturedBrainOptions.onSentimentChange('happy');
      expect(mockEngines.skinEngine.setEmotion).toHaveBeenCalledWith('happy');
      expect(onEmotionChange).toHaveBeenCalledWith('happy');

      // test onSentimentChange fallback to gestureName & still emits top-level onEmotionChange
      const skinWithoutSetEmotion = { gestureName: 'neutral' };
      mockEngines.skinEngine =
        skinWithoutSetEmotion as unknown as MockSkinEngine;
      capturedBrainOptions.onSentimentChange('sad');
      expect(skinWithoutSetEmotion.gestureName).toBe('sad');
      expect(onEmotionChange).toHaveBeenCalledWith('sad');

      // test onSpokenAudioPlayNow resets thinking gesture and calls onUtteranceEnd when isMuted
      const onUtteranceEndSpy = vi.fn();
      mockEngines.skinEngine = {
        ...mockEngines.skinEngine,
        gestureName: 'thinking'
      } as unknown as MockSkinEngine;
      mockEngines.speechEngine = {
        ...mockEngines.speechEngine,
        isMuted: true,
        onUtteranceEnd: onUtteranceEndSpy
      } as unknown as typeof mockEngines.speechEngine;
      capturedBrainOptions.onSpokenAudioPlayNow('檢索式回答內容');
      expect(mockEngines.skinEngine.gestureName).toBe('neutral');
      expect(mockEngines.speechEngine.speak).toHaveBeenCalledWith(
        '檢索式回答內容'
      );
      expect(onUtteranceEndSpy).toHaveBeenCalledTimes(1);
    });

    it('should test all AI provider callbacks and state transitions in setupBrainEngine', async () => {
      vi.useFakeTimers();
      let capturedBrainOptions!: MockCapturedBrainOptions;
      const customBrainFactory = vi.fn(async (opts: unknown) => {
        capturedBrainOptions = opts as MockCapturedBrainOptions;
        return {
          addChatMessage: vi.fn(),
          updateChatMessage: vi.fn(),
          answerQuestion: vi.fn(),
          getWelcomeText: vi.fn(),
          buildLLMMessages: vi.fn(),
          classifyEmotion: vi.fn(),
          applyEmotionFromText: vi.fn(),
          memory: {},
          llm: {},
          aiProvider: { model: 'gpt-4o' },
          chatLog: [],
          chatSeq: 0
        } as unknown as BrainEngine;
      });

      const onBrainFallback = vi.fn();
      const onToolNotFound = vi.fn();
      const onToolError = vi.fn();
      const onAiProviderError = vi.fn();

      await setupBrainEngine({
        options: {
          customEngines: { brain: customBrainFactory },
          aiProviderPingUrl: 'http://custom/ping',
          aiProviderAutoPing: 'manual',
          onBrainFallback,
          onToolNotFound,
          onToolError,
          onAiProviderError
        },
        widget: mockWidget,
        rootStore,
        i18nEngine,
        getEngines,
        getUiDom,
        streamPipeline: mockStreamPipeline
      });

      expect(capturedBrainOptions.aiProviderPingUrl).toBe('http://custom/ping');
      expect(capturedBrainOptions.aiProviderAutoPing).toBe('manual');

      // onAiProviderConnecting
      capturedBrainOptions.onAiProviderConnecting();
      expect(rootStore.getState().aiProviderStatus).toBe('connecting');
      expect(rootStore.getState().aiProviderError).toBe(null);
      expect(mockUiDom.llmButtonEl.textContent).toBe('🧠…');
      expect(mockUiDom.llmButtonEl.title).toBe('AI 伺服器大腦（連線中）');

      // onAiProviderConnected (success)
      capturedBrainOptions.onAiProviderConnected(
        { ok: true },
        {},
        { model: 'gpt-4o' }
      );
      expect(rootStore.getState().aiProviderStatus).toBe('connected');
      expect(rootStore.getState().aiProviderError).toBe(null);
      expect(mockUiDom.llmButtonEl.textContent).toBe('🧠✓');
      expect(mockUiDom.llmButtonEl.getAttribute('css-llm-on')).toBe('true');
      expect(mockUiDom.llmButtonEl.getAttribute('aria-pressed')).toBe('true');
      expect(mockUiDom.llmButtonEl.title).toContain('gpt-4o');

      vi.advanceTimersByTime(1400);
      expect(mockEngines.speechEngine.spokenDisplayText).toContain(
        '已接上 AI 伺服器大腦'
      );

      // onAiProviderConnected (failure)
      capturedBrainOptions.onAiProviderConnected(
        { ok: false },
        {},
        { model: 'gpt-4o' }
      );
      expect(rootStore.getState().aiProviderStatus).toBe('error');
      expect(rootStore.getState().aiProviderError).toBe(
        'AI Provider connection failed'
      );
      expect(mockUiDom.llmButtonEl.textContent).toBe('🧠✗');
      expect(mockUiDom.llmButtonEl.hasAttribute('css-llm-on')).toBe(false);
      expect(mockUiDom.llmButtonEl.getAttribute('aria-pressed')).toBe('false');
      expect(mockUiDom.llmButtonEl.title).toContain('AI 伺服器連不上');

      // onAiProviderError
      capturedBrainOptions.onAiProviderError?.(new Error('Network timeout'));
      expect(rootStore.getState().aiProviderStatus).toBe('error');
      expect(rootStore.getState().aiProviderError).toBe('Network timeout');
      expect(onAiProviderError).toHaveBeenCalledWith(expect.any(Error));
      expect(mockUiDom.llmButtonEl.textContent).toBe('🧠✗');

      // onSummaryUpdate, onChatHistoryChange, onSpokenAudioPlayNow, onSpokenDisplayTextChange, onSpokenAudioTextChange
      capturedBrainOptions.onSummaryUpdate('New Summary');
      capturedBrainOptions.onChatHistoryChange([
        { role: 'user', content: 'hi' }
      ]);
      capturedBrainOptions.onSpokenAudioPlayNow('Hello audio');
      expect(mockEngines.speechEngine.speak).toHaveBeenCalledWith(
        'Hello audio'
      );

      capturedBrainOptions.onSpokenDisplayTextChange('Display text');
      expect(mockEngines.speechEngine.spokenDisplayText).toBe('Display text');

      capturedBrainOptions.onSpokenAudioTextChange('Audio text');
      expect(mockEngines.speechEngine.spokenAudioText).toBe('Audio text');

      // onAddChatMessage & onUpdateChatMessage with history panel open
      mockUiDom.historyPanelEl.setAttribute('css-is-open', 'true');
      capturedBrainOptions.onAddChatMessage({ id: 1, text: 'Hello' });
      capturedBrainOptions.onUpdateChatMessage({
        id: 1,
        text: 'Hello updated'
      });

      // onBrainFallback
      capturedBrainOptions.onBrainFallback(
        'aiProvider',
        'webLLM',
        new Error('Err')
      );
      expect(onBrainFallback).toHaveBeenCalled();

      // onToolNotFound & onToolError
      capturedBrainOptions.onToolNotFound({ name: 'unknown' });
      expect(onToolNotFound).toHaveBeenCalled();
      capturedBrainOptions.onToolError({ name: 'calc', error: 'failed' });
      expect(onToolError).toHaveBeenCalled();

      vi.useRealTimers();
    });

    it('should test tool delegation edge branches in setupBrainEngine', async () => {
      let capturedBrainOptions!: MockCapturedBrainOptions;
      const customBrainFactory = vi.fn(async (opts: unknown) => {
        capturedBrainOptions = opts as MockCapturedBrainOptions;
        return {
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
          chatSeq: 0
        } as unknown as BrainEngine;
      });

      await setupBrainEngine({
        options: {
          customEngines: { brain: customBrainFactory }
        },
        widget: mockWidget,
        rootStore,
        i18nEngine,
        getEngines: () =>
          ({
            ...mockEngines,
            toolsEngine: null
          }) as unknown as ReturnType<
            Parameters<typeof setupBrainEngine>[0]['getEngines']
          >,
        getUiDom,
        streamPipeline: mockStreamPipeline
      });

      expect(capturedBrainOptions.getTools()).toEqual([]);
      expect(capturedBrainOptions.getToolByName('any')).toBeNull();
      capturedBrainOptions.offerToolConfirmation('any', {}, {});
      const nullExec = await capturedBrainOptions.executeTool('any', {}, {});
      expect(nullExec).toBeNull();
    });

    it('should fallback to targetTool.execute when customEngines.tools omits executeToolDirectly', async () => {
      let capturedBrainOptions!: {
        executeTool: (
          tool: unknown,
          args?: Record<string, unknown>,
          opts?: unknown
        ) => Promise<unknown>;
      };
      const customBrainFactory = vi.fn(async (opts: unknown) => {
        capturedBrainOptions = opts as typeof capturedBrainOptions;
        return {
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
          chatSeq: 0
        } as unknown as BrainEngine;
      });

      const weatherExecute = vi.fn(
        async (payload: Record<string, unknown>) => ({
          ok: true,
          city: (payload.args as Record<string, unknown>).city,
          hasWidget:
            (payload.context as Record<string, unknown>).aiAvatarWidget ===
            mockWidget
        })
      );
      const minimalToolsEngine = {
        tools: [
          {
            name: 'get_weather',
            description: 'Query weather',
            execute: weatherExecute
          }
        ]
      };

      await setupBrainEngine({
        options: {
          customEngines: { brain: customBrainFactory }
        },
        widget: mockWidget,
        rootStore,
        i18nEngine,
        getEngines: () =>
          ({
            ...mockEngines,
            toolsEngine: minimalToolsEngine
          }) as unknown as ReturnType<
            Parameters<typeof setupBrainEngine>[0]['getEngines']
          >,
        getUiDom,
        streamPipeline: mockStreamPipeline
      });

      // 1. Direct ToolDefinition object without executeToolDirectly
      const resByObj = await capturedBrainOptions.executeTool(
        minimalToolsEngine.tools[0],
        { city: 'Taipei' },
        { input: { query: '台北天氣', context: { extra: 1 } } }
      );
      expect(resByObj).toEqual({
        ok: true,
        city: 'Taipei',
        hasWidget: true
      });
      expect(weatherExecute).toHaveBeenCalledWith(
        expect.objectContaining({
          args: { city: 'Taipei' },
          query: '台北天氣',
          context: expect.objectContaining({
            aiAvatarWidget: mockWidget,
            extra: 1
          })
        })
      );

      // 2. Tool name string resolved via getToolByName fallback
      const resByName = await capturedBrainOptions.executeTool('get_weather', {
        city: 'Tokyo'
      });
      expect(resByName).toEqual({
        ok: true,
        city: 'Tokyo',
        hasWidget: true
      });
    });

    it('should forward OOM fallback options and reasoning stream callbacks to brainOptions', async () => {
      let capturedBrainOptions!: Record<string, unknown> & {
        webLlmFallbackModel: string;
        enableOomFallback: boolean;
        onLlmOomFallback: (info: {
          failedModel: string;
          fallbackModel: string;
          error: unknown;
        }) => unknown;
        onReasoningStart: unknown;
        onReasoningChunk: unknown;
        onReasoningEnd: unknown;
      };
      const customBrainFactory = vi.fn(async (opts: unknown) => {
        capturedBrainOptions = opts as typeof capturedBrainOptions;
        return {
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
          chatSeq: 0
        } as unknown as BrainEngine;
      });

      const onLlmOomFallback = vi.fn();
      await setupBrainEngine({
        options: {
          webLlmFallbackModel: 'Qwen2.5-1.5B',
          enableOomFallback: true,
          onLlmOomFallback,
          customEngines: { brain: customBrainFactory }
        },
        widget: mockWidget,
        rootStore,
        i18nEngine,
        getEngines,
        getUiDom,
        streamPipeline: mockStreamPipeline
      });

      expect(customBrainFactory).toHaveBeenCalledWith(
        expect.objectContaining({
          webLlmFallbackModel: 'Qwen2.5-1.5B',
          enableOomFallback: true
        }),
        mockWidget
      );
      expect(capturedBrainOptions.webLlmFallbackModel).toBe('Qwen2.5-1.5B');
      expect(capturedBrainOptions.enableOomFallback).toBe(true);
      expect(capturedBrainOptions.onReasoningStart).toBe(
        mockStreamPipeline.onReasoningStart
      );
      expect(capturedBrainOptions.onReasoningChunk).toBe(
        mockStreamPipeline.onReasoningChunk
      );
      expect(capturedBrainOptions.onReasoningEnd).toBe(
        mockStreamPipeline.onReasoningEnd
      );

      const oomError = new Error('OOM');
      const oomInfo = {
        failedModel: 'Hermes-8B',
        fallbackModel: 'Qwen-1.5B',
        error: oomError
      };
      capturedBrainOptions.onLlmOomFallback(oomInfo);
      expect(onLlmOomFallback).toHaveBeenCalledTimes(1);
      expect(onLlmOomFallback).toHaveBeenCalledWith(oomInfo);
    });

    it('should handle custom brain factory throwing error and fallback to default', async () => {
      const brainEngine = await setupBrainEngine({
        options: {
          customEngines: {
            brain: () => {
              throw new Error('Factory crashed');
            }
          }
        },
        widget: mockWidget,
        rootStore,
        i18nEngine,
        getEngines,
        getUiDom,
        streamPipeline: mockStreamPipeline
      });

      expect(brainEngine).toBeDefined();
      expect(typeof brainEngine?.answerQuestion).toBe('function');
    });

    it('should forward unified ChatLogItem object for onAddChatMessage and onUpdateChatMessage regardless of callback arity', async () => {
      const singleArgAdd = vi.fn((_item: unknown) => {});
      const multiArgAdd = vi.fn((_item: unknown, _extra?: unknown) => {});
      const singleArgUpdate = vi.fn((_item: unknown) => {});
      const multiArgUpdate = vi.fn((_item: unknown, _extra?: unknown) => {});

      let capturedBrainOptions!: MockCapturedBrainOptions;
      const validBrain = {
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
        chatLog: []
      } as unknown as BrainEngine;

      // 1. Multi-parameter callback still receives ChatLogItem as first argument
      await setupBrainEngine({
        options: {
          customEngines: {
            brain: (opts) => {
              capturedBrainOptions =
                opts as unknown as MockCapturedBrainOptions;
              return validBrain;
            }
          },
          onAddChatMessage: multiArgAdd,
          onUpdateChatMessage: multiArgUpdate
        },
        widget: mockWidget,
        rootStore,
        i18nEngine,
        getEngines,
        getUiDom,
        streamPipeline: mockStreamPipeline
      });

      capturedBrainOptions.onAddChatMessage({
        id: 'm1',
        role: 'user',
        text: '你好'
      });
      expect(multiArgAdd).toHaveBeenCalledWith({
        id: 'm1',
        role: 'user',
        text: '你好'
      });

      capturedBrainOptions.onUpdateChatMessage({
        id: 'm1',
        role: 'user',
        text: '更新你好'
      });
      expect(multiArgUpdate).toHaveBeenCalledWith({
        id: 'm1',
        role: 'user',
        text: '更新你好'
      });

      // 2. Single-parameter callback receives ChatLogItem
      await setupBrainEngine({
        options: {
          customEngines: {
            brain: (opts) => {
              capturedBrainOptions =
                opts as unknown as MockCapturedBrainOptions;
              return validBrain;
            }
          },
          onAddChatMessage: singleArgAdd,
          onUpdateChatMessage: singleArgUpdate
        },
        widget: mockWidget,
        rootStore,
        i18nEngine,
        getEngines,
        getUiDom,
        streamPipeline: mockStreamPipeline
      });

      capturedBrainOptions.onAddChatMessage({
        id: 'm2',
        role: 'assistant',
        text: '回覆'
      });
      expect(singleArgAdd).toHaveBeenCalledWith({
        id: 'm2',
        role: 'assistant',
        text: '回覆'
      });

      capturedBrainOptions.onUpdateChatMessage({
        id: 'm2',
        role: 'assistant',
        text: '更新回覆'
      });
      expect(singleArgUpdate).toHaveBeenCalledWith({
        id: 'm2',
        role: 'assistant',
        text: '更新回覆'
      });
    });

    it('should sync rootStore.aiProviderStatus on handoff when custom brainEngine.aiProvider.isReady is true', async () => {
      const prebuiltReadyBrain = {
        avatarMode: 'assistant',
        emotion: 'neutral',
        addChatMessage: vi.fn(),
        updateChatMessage: vi.fn(),
        getWelcomeText: vi.fn(),
        answerQuestion: vi.fn(),
        classifyEmotion: vi.fn(),
        applyEmotionFromText: vi.fn(),
        buildLLMMessages: vi.fn(),
        memory: {},
        llm: {},
        aiProvider: { isReady: true },
        chatLog: []
      } as unknown as BrainEngine;

      expect(rootStore.getState().aiProviderStatus).toBe('idle');

      const result = await setupBrainEngine({
        options: {
          customEngines: {
            brain: prebuiltReadyBrain
          }
        },
        widget: mockWidget,
        rootStore,
        i18nEngine,
        getEngines,
        getUiDom,
        streamPipeline: mockStreamPipeline
      });

      expect(result).toBe(prebuiltReadyBrain);
      expect(rootStore.getState().aiProviderStatus).toBe('connected');
      expect(rootStore.getState().aiProviderError).toBeNull();
    });

    it('should sync explicit options.avatarMode to pre-built custom brainEngine at handoff without throwing on frozen instance', async () => {
      rootStore.setState({ avatarMode: 'sales' });

      const mutableBrain = {
        avatarMode: 'assistant',
        emotion: 'neutral',
        addChatMessage: vi.fn(),
        updateChatMessage: vi.fn(),
        getWelcomeText: vi.fn(),
        answerQuestion: vi.fn(),
        classifyEmotion: vi.fn(),
        applyEmotionFromText: vi.fn(),
        buildLLMMessages: vi.fn(),
        memory: {},
        llm: {},
        aiProvider: {},
        chatLog: []
      } as unknown as BrainEngine;

      await setupBrainEngine({
        options: {
          avatarMode: 'sales',
          customEngines: {
            brain: mutableBrain
          }
        },
        widget: mockWidget,
        rootStore,
        i18nEngine,
        getEngines,
        getUiDom,
        streamPipeline: mockStreamPipeline
      });

      expect(mutableBrain.avatarMode).toBe('sales');

      // Frozen pre-built brain does not throw when syncing explicit avatarMode
      const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
      const frozenBrain = Object.freeze({
        avatarMode: 'assistant',
        emotion: 'neutral',
        addChatMessage: vi.fn(),
        updateChatMessage: vi.fn(),
        getWelcomeText: vi.fn(),
        answerQuestion: vi.fn(),
        classifyEmotion: vi.fn(),
        applyEmotionFromText: vi.fn(),
        buildLLMMessages: vi.fn(),
        memory: {},
        llm: {},
        aiProvider: {},
        chatLog: []
      }) as unknown as BrainEngine;

      await expect(
        setupBrainEngine({
          options: {
            avatarMode: 'sales',
            customEngines: {
              brain: frozenBrain
            }
          },
          widget: mockWidget,
          rootStore,
          i18nEngine,
          getEngines,
          getUiDom,
          streamPipeline: mockStreamPipeline
        })
      ).resolves.toBe(frozenBrain);
      expect(warnSpy).toHaveBeenCalled();
      warnSpy.mockRestore();
    });
  });

  describe('setupSpeechEngine', () => {
    it('should initialize default speech engine and forward voice/mic status', async () => {
      const handleUser = vi.fn();
      const onTapAvatar = vi.fn();

      const speechEngine = await setupSpeechEngine({
        options: {},
        widget: mockWidget,
        rootStore,
        i18nEngine,
        getEngines,
        getUiDom,
        handleUser,
        onTapAvatar,
        streamPipeline: mockStreamPipeline,
        neuralVoice: 'zh-TW-HsiaoChenNeural'
      });

      expect(speechEngine).toBeDefined();
      expect(typeof speechEngine.speak).toBe('function');
      expect(typeof speechEngine.startListening).toBe('function');
    });

    it('should support customEngines.speech injection and fallback on invalid or throwing custom speech engine', async () => {
      const consoleErrorSpy = vi
        .spyOn(console, 'error')
        .mockImplementation(() => {});
      const handleUser = vi.fn();
      const onTapAvatar = vi.fn();

      const validCustomSpeechEngine = {
        speak: vi.fn(),
        stopSpeaking: vi.fn(),
        computeMouth: vi.fn(() => 0),
        beginSpeech: vi.fn(() => 1),
        pushSpeech: vi.fn(),
        endSpeech: vi.fn(),
        setLocale: vi.fn(),
        setGender: vi.fn(),
        isSpeaking: false,
        isListening: false
      } as unknown as SpeechEngine;

      // 1. Valid custom speech engine instance
      const engineFromInstance = await setupSpeechEngine({
        options: {
          customEngines: { speech: validCustomSpeechEngine }
        },
        widget: mockWidget,
        rootStore,
        i18nEngine,
        getEngines,
        getUiDom,
        handleUser,
        onTapAvatar,
        streamPipeline: mockStreamPipeline,
        neuralVoice: 'zh-TW-HsiaoChenNeural'
      });
      expect(engineFromInstance).toBe(validCustomSpeechEngine);

      // 2. Valid custom speech engine factory (receives speechOptions + widget)
      const customSpeechFactory = vi.fn(async () => validCustomSpeechEngine);
      const engineFromFactory = await setupSpeechEngine({
        options: {
          customEngines: { speech: customSpeechFactory }
        },
        widget: mockWidget,
        rootStore,
        i18nEngine,
        getEngines,
        getUiDom,
        handleUser,
        onTapAvatar,
        streamPipeline: mockStreamPipeline,
        neuralVoice: 'zh-TW-HsiaoChenNeural'
      });
      expect(engineFromFactory).toBe(validCustomSpeechEngine);
      expect(customSpeechFactory).toHaveBeenCalledWith(
        expect.objectContaining({
          neuralVoice: 'zh-TW-HsiaoChenNeural'
        }),
        mockWidget
      );

      // 3. Invalid custom speech engine -> fallback to default
      const engineFallbackInvalid = await setupSpeechEngine({
        options: {
          customEngines: {
            speech: { invalid: true } as unknown as SpeechEngine
          }
        },
        widget: mockWidget,
        rootStore,
        i18nEngine,
        getEngines,
        getUiDom,
        handleUser,
        onTapAvatar,
        streamPipeline: mockStreamPipeline,
        neuralVoice: 'zh-TW-HsiaoChenNeural'
      });
      expect(engineFallbackInvalid).toBeDefined();
      expect(engineFallbackInvalid).not.toBe(validCustomSpeechEngine);
      expect(consoleErrorSpy).toHaveBeenCalledWith(
        expect.stringContaining('自訂 speechEngine 驗證失敗')
      );

      // 4. Throwing custom speech engine factory -> fallback to default
      const engineFallbackThrow = await setupSpeechEngine({
        options: {
          customEngines: {
            speech: () => {
              throw new Error('Custom speech factory error');
            }
          }
        },
        widget: mockWidget,
        rootStore,
        i18nEngine,
        getEngines,
        getUiDom,
        handleUser,
        onTapAvatar,
        streamPipeline: mockStreamPipeline,
        neuralVoice: 'zh-TW-HsiaoChenNeural'
      });
      expect(engineFallbackThrow).toBeDefined();
      expect(consoleErrorSpy).toHaveBeenCalledWith(
        expect.stringContaining('初始化自訂 speechEngine 發生錯誤:'),
        expect.any(Error),
        expect.any(String)
      );

      consoleErrorSpy.mockRestore();
    });

    it('should trigger all callbacks and UI updates in setupSpeechEngine', async () => {
      let capturedSpeechOptions!: MockCapturedSpeechOptions;
      const initSpeechSpy = vi
        .spyOn(SpeechModule, 'initSpeechEngine')
        .mockImplementation(async (opts: unknown) => {
          capturedSpeechOptions = opts as MockCapturedSpeechOptions;
          return {
            speak: vi.fn(),
            startListening: vi.fn(),
            stopListening: vi.fn(),
            toggleVoice: vi.fn(),
            setGender: vi.fn(),
            spokenDisplayText: '',
            spokenAudioText: '',
            isContinuousSession: false,
            isListening: false
          } as unknown as SpeechEngine;
        });

      const onSpeakStart = vi.fn();
      const onSpeaking = vi.fn();
      const onSpeakEnd = vi.fn();
      const onLocaleChange = vi.fn();
      const onMicStateChange = vi.fn();
      const onVoiceStatusChange = vi.fn();
      const onSpokenDisplayTextChange = vi.fn();
      const onSpokenDisplayTextTimeout = vi.fn();
      const handleUser = vi.fn();
      const onTapAvatar = vi.fn();

      await setupSpeechEngine({
        options: {
          onSpeakStart,
          onSpeaking,
          onSpeakEnd,
          onLocaleChange,
          onMicStateChange,
          onVoiceStatusChange,
          onSpokenDisplayTextChange,
          onSpokenDisplayTextTimeout
        },
        widget: mockWidget,
        rootStore,
        i18nEngine,
        getEngines,
        getUiDom,
        handleUser,
        onTapAvatar,
        streamPipeline: mockStreamPipeline,
        neuralVoice: 'zh-TW-HsiaoChenNeural'
      });

      expect(capturedSpeechOptions.gender).toBe('female');
      rootStore.setState({ speechGender: 'male' });
      expect(capturedSpeechOptions.gender).toBe('male');
      rootStore.setState({ speechGender: null });
      expect(capturedSpeechOptions.gender).toBe('female');

      // onSpokenDisplayTextChange
      capturedSpeechOptions.onSpokenDisplayTextChange('Hello bubble');
      expect(mockUiDom.bubbleEl.textContent).toBe('Hello bubble');
      expect(mockUiDom.bubbleEl.getAttribute('css-is-show')).toBe('true');
      expect(onSpokenDisplayTextChange).toHaveBeenCalledWith('Hello bubble');

      // onSpokenDisplayTextTimeout
      capturedSpeechOptions.onSpokenDisplayTextTimeout();
      expect(mockUiDom.bubbleEl.hasAttribute('css-is-show')).toBe(false);
      expect(onSpokenDisplayTextTimeout).toHaveBeenCalled();

      // onMicStateChange
      capturedSpeechOptions.onMicStateChange(true, true);
      expect(mockUiDom.updateMicState).toHaveBeenCalled();
      expect(onMicStateChange).toHaveBeenCalledWith(true, true);

      // onVoiceStatusChange
      capturedSpeechOptions.onVoiceStatusChange(true, 'Ready', 'standby', 0);
      expect(mockUiDom.updateVoiceStatus).toHaveBeenCalled();
      expect(onVoiceStatusChange).toHaveBeenCalledWith(
        true,
        'Ready',
        'standby',
        0
      );

      // onUserInput, onTapAvatar, onInterrupt, onSpeechWait
      capturedSpeechOptions.onUserInput('Hello AI');
      expect(handleUser).toHaveBeenCalledWith('Hello AI');

      capturedSpeechOptions.onTapAvatar();
      expect(onTapAvatar).toHaveBeenCalled();

      capturedSpeechOptions.onInterrupt();
      expect(mockStreamPipeline.onInterrupt).toHaveBeenCalled();

      capturedSpeechOptions.onSpeechWait('seq_123');
      expect(mockStreamPipeline.onSpeechWait).toHaveBeenCalledWith('seq_123');

      // onLanguageChange -> top-level onLocaleChange
      capturedSpeechOptions.onLanguageChange('zh-TW', '繁體中文', '繁中');
      expect(mockUiDom.langButtonEl.textContent).toBe('繁中');
      expect(onLocaleChange).toHaveBeenCalledWith('zh-TW', '繁體中文', '繁中');

      // onSpeakStart, onSpeaking & onSpeakEnd
      capturedSpeechOptions.onSpeakStart('First sentence');
      expect(onSpeakStart).toHaveBeenCalledWith('First sentence');

      capturedSpeechOptions.onSpeaking('Second sentence');
      expect(onSpeaking).toHaveBeenCalledWith('Second sentence');

      capturedSpeechOptions.onSpeakEnd();
      expect(mockEngines.skinEngine.setEmotion).toHaveBeenCalledWith('neutral');
      expect(onSpeakEnd).toHaveBeenCalled();

      initSpeechSpy.mockRestore();
    });
  });

  describe('setupToolsEngine', () => {
    it('should create default tools engine and merge emotion and gesture tools if enabled', async () => {
      const toolsEngine = await setupToolsEngine({
        options: {
          tools: [{ name: 'custom_search', description: 'search' }],
          enableEmotionTools: true,
          enableGestureTools: true
        },
        widget: mockWidget,
        getEngines,
        getUiDom
      });

      expect(toolsEngine).toBeDefined();
      expect(Array.isArray(toolsEngine?.tools)).toBe(true);
      const toolNames = (toolsEngine?.tools || []).map(
        (t) => (t as { name?: string }).name
      );
      expect(toolNames).toContain('custom_search');
      expect(toolNames).toContain(DEFAULT_EMOTION_TOOL_NAME);
      expect(toolNames).toContain(DEFAULT_GESTURE_TOOL_NAME);

      const customGestureOnly = await setupToolsEngine({
        options: {
          enableEmotionTools: false,
          enableGestureTools: true,
          gestureToolsOptions: {
            toolName: 'perform_custom_gesture',
            gestures: ['bow']
          }
        },
        widget: mockWidget,
        getEngines,
        getUiDom
      });
      const gestureOnlyNames = (customGestureOnly?.tools || []).map(
        (t) => (t as { name?: string }).name
      );
      expect(gestureOnlyNames).toEqual(['perform_custom_gesture']);

      const disabledBoth = await setupToolsEngine({
        options: {
          enableEmotionTools: false,
          enableGestureTools: false
        },
        widget: mockWidget,
        getEngines,
        getUiDom
      });
      expect(disabledBoth?.tools || []).toEqual([]);
    });

    it('should accept custom tools engine if valid and merge tools (including async factory with widget)', async () => {
      const customTools = {
        name: 'CustomTools',
        tools: [{ name: 'preset_tool', execute: vi.fn() }],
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
      };

      const toolsEngine = await setupToolsEngine({
        options: {
          tools: [{ name: 'injected_tool' }],
          customEngines: { tools: customTools as unknown as ToolsEngine },
          enableEmotionTools: true
        },
        widget: mockWidget,
        getEngines,
        getUiDom
      });

      expect(toolsEngine).toBe(customTools);
      const toolNames = customTools.tools.map((t) => t.name);
      expect(toolNames).toContain('preset_tool');
      expect(toolNames).toContain('injected_tool');
      expect(toolNames).toContain(DEFAULT_EMOTION_TOOL_NAME);

      const asyncCustomTools = {
        ...customTools,
        tools: [{ name: 'async_preset_tool', execute: vi.fn() }]
      };
      const asyncToolsFactory = vi.fn(async () => {
        return asyncCustomTools as unknown as ToolsEngine;
      });
      const asyncToolsEngine = await setupToolsEngine({
        options: {
          tools: [{ name: 'injected_async_tool' }],
          customEngines: { tools: asyncToolsFactory },
          enableEmotionTools: false,
          enableGestureTools: false
        },
        widget: mockWidget,
        getEngines,
        getUiDom
      });

      expect(asyncToolsEngine).toBe(asyncCustomTools);
      expect(asyncToolsFactory).toHaveBeenCalledWith(
        expect.objectContaining({
          tools: expect.arrayContaining([
            expect.objectContaining({ name: 'injected_async_tool' })
          ])
        }),
        mockWidget
      );
      // Factory retains full control of its returned tools list (O3 Option A)
      expect(asyncCustomTools.tools.map((t) => t.name)).toEqual([
        'async_preset_tool'
      ]);
    });

    it('should test tools callbacks and history toggling in setupToolsEngine', async () => {
      let capturedToolsOptions!: MockCapturedToolsOptions;
      const customToolsFactory = vi.fn((opts: unknown) => {
        capturedToolsOptions = opts as MockCapturedToolsOptions;
        return {
          tools: [],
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
        } as unknown as ToolsEngine;
      });

      const onToolCall = vi.fn();
      const onToolOffer = vi.fn();
      const onToolInputRequired = vi.fn();
      const onToolAmbiguous = vi.fn();
      const onToolConfirm = vi.fn();
      const onToolCancel = vi.fn();
      const onToolExecute = vi.fn();
      const onToolResult = vi.fn();
      const onToolEvent = vi.fn();
      const onSetHistoryOpen = vi.fn();
      const onRenderHistory = vi.fn();
      const onSpokenAudioPlayNow = vi.fn();

      mockEngines.brainEngine = {
        addChatMessage: vi.fn(),
        updateChatMessage: vi.fn(),
        chatLog: [{ role: 'user', content: 'test' }],
        chatSeq: 4
      };

      await setupToolsEngine({
        options: {
          customEngines: { tools: customToolsFactory },
          confirmationTimeoutMs: 5000,
          onToolCall,
          onToolOffer,
          onToolInputRequired,
          onToolAmbiguous,
          onToolConfirm,
          onToolCancel,
          onToolExecute,
          onToolResult,
          onToolEvent,
          onSetHistoryOpen,
          onRenderHistory,
          onSpokenAudioPlayNow,
          enableEmotionTools: false
        },
        widget: mockWidget,
        getEngines,
        getUiDom
      });

      expect(capturedToolsOptions.confirmationTimeoutMs).toBe(5000);

      // context getter
      const contextResolver = capturedToolsOptions.context as () => Record<
        string,
        unknown
      >;
      const resolvedCtx = contextResolver();
      expect(resolvedCtx.brainEngine).toBe(mockEngines.brainEngine);
      expect(resolvedCtx.skinEngine).toBe(mockEngines.skinEngine);
      expect(resolvedCtx.speechEngine).toBe(mockEngines.speechEngine);
      expect(resolvedCtx.aiAvatarWidget).toBe(mockWidget);

      // onToolCall
      capturedToolsOptions.onToolCall({ name: 'calc' });
      expect(onToolCall).toHaveBeenCalled();

      // Tool event callbacks
      const untypedOptions = capturedToolsOptions as Record<
        string,
        (payload: unknown, extra?: unknown) => void
      >;
      untypedOptions.onToolOffer({ name: 'calc', confirmation: true });
      expect(onToolOffer).toHaveBeenCalledWith(
        { name: 'calc', confirmation: true },
        mockWidget
      );

      untypedOptions.onToolInputRequired({ name: 'calc', field: 'arg' });
      expect(onToolInputRequired).toHaveBeenCalledWith(
        { name: 'calc', field: 'arg' },
        mockWidget
      );

      untypedOptions.onToolAmbiguous({ names: ['calc', 'time'] });
      expect(onToolAmbiguous).toHaveBeenCalledWith(
        { names: ['calc', 'time'] },
        mockWidget
      );

      untypedOptions.onToolConfirm({ name: 'calc' });
      expect(onToolConfirm).toHaveBeenCalledWith({ name: 'calc' }, mockWidget);

      untypedOptions.onToolCancel({ name: 'calc', reason: 'user_cancel' });
      expect(onToolCancel).toHaveBeenCalledWith(
        { name: 'calc', reason: 'user_cancel' },
        mockWidget
      );

      untypedOptions.onToolExecute({ name: 'calc', confirmation: false });
      expect(onToolExecute).toHaveBeenCalledWith(
        { name: 'calc', confirmation: false },
        mockWidget
      );

      untypedOptions.onToolResult({ callId: 'c1', name: 'calc', ok: true });
      expect(onToolResult).toHaveBeenCalledWith(
        { callId: 'c1', name: 'calc', ok: true },
        mockWidget
      );

      const eventCaller = capturedToolsOptions.onToolEvent as (
        event: string,
        payload: unknown
      ) => void;
      eventCaller('tool_offer', { name: 'calc' });
      expect(onToolEvent).toHaveBeenCalledWith(
        'tool_offer',
        { name: 'calc' },
        mockWidget
      );

      // onAddChatMessage & onUpdateChatMessage
      capturedToolsOptions.onAddChatMessage('assistant', 'Text', {});
      expect(mockEngines.brainEngine.addChatMessage).toHaveBeenCalledWith(
        'assistant',
        'Text',
        {}
      );

      capturedToolsOptions.onUpdateChatMessage('msg_1', 'New Text', {
        streaming: false
      });
      expect(mockEngines.brainEngine.updateChatMessage).toHaveBeenCalledWith(
        'msg_1',
        'New Text',
        { streaming: false }
      );

      // onSetHistoryOpen true / false (unified via setHistoryOpen)
      const suggestionsEl = document.createElement('div');
      const bubbleEl = document.createElement('p');
      (mockUiDom as unknown as Record<string, unknown>).suggestionsEl =
        suggestionsEl;
      (mockUiDom as unknown as Record<string, unknown>).bubbleEl = bubbleEl;

      capturedToolsOptions.onSetHistoryOpen(true);
      expect(mockUiDom.isHistoryOpen).toBe(true);
      expect(mockUiDom.historyPanelEl.getAttribute('css-is-open')).toBe('true');
      expect(mockUiDom.historyPanelEl.inert).toBe(false);
      expect(mockUiDom.historyPanelEl.style.display).toBe('');
      expect(mockUiDom.historyButtonEl.getAttribute('aria-expanded')).toBe(
        'true'
      );
      expect(suggestionsEl.getAttribute('css-is-close')).toBe('true');
      expect(bubbleEl.getAttribute('css-is-hidden')).toBe('true');
      expect(onSetHistoryOpen).toHaveBeenCalledWith(true);

      capturedToolsOptions.onSetHistoryOpen(false);
      expect(mockUiDom.isHistoryOpen).toBe(false);
      expect(mockUiDom.historyPanelEl.hasAttribute('css-is-open')).toBe(false);
      expect(mockUiDom.historyPanelEl.inert).toBe(true);
      expect(mockUiDom.historyPanelEl.style.display).toBe('none');
      expect(mockUiDom.historyButtonEl.getAttribute('aria-expanded')).toBe(
        'false'
      );
      expect(suggestionsEl.getAttribute('css-is-close')).toBe('false');
      expect(bubbleEl.getAttribute('css-is-hidden')).toBeNull();
      expect(onSetHistoryOpen).toHaveBeenCalledWith(false);

      // onRenderHistory
      capturedToolsOptions.onRenderHistory();
      expect(onRenderHistory).toHaveBeenCalled();

      // onSpokenAudioPlayNow
      capturedToolsOptions.onSpokenAudioPlayNow('Voice now');
      expect(mockEngines.speechEngine.speak).toHaveBeenCalledWith('Voice now');
      expect(onSpokenAudioPlayNow).toHaveBeenCalledWith('Voice now');

      // getChatLog, getChatSeq, isConvoOn
      expect(capturedToolsOptions.getChatLog()).toEqual([
        { role: 'user', content: 'test' }
      ]);
      expect(capturedToolsOptions.getChatSeq()).toBe(4);
      expect(capturedToolsOptions.isConvoOn()).toBe(false);
    });

    it('should fallback to default tools engine when custom engine is invalid or throws', async () => {
      const toolsEngineInvalid = await setupToolsEngine({
        options: {
          customEngines: { tools: { invalid: true } as unknown as ToolsEngine }
        },
        widget: mockWidget,
        getEngines,
        getUiDom
      });
      expect(toolsEngineInvalid).toBeDefined();

      const toolsEngineThrows = await setupToolsEngine({
        options: {
          customEngines: {
            tools: () => {
              throw new Error('Factory crashed');
            }
          }
        },
        widget: mockWidget,
        getEngines,
        getUiDom
      });
      expect(toolsEngineThrows).toBeDefined();
    });

    it('should protect onAddChatMessage lifeline returning messageId and prevent duplicate broadcast', async () => {
      let capturedToolsOptions!: MockCapturedToolsOptions;
      const customToolsFactory = vi.fn((opts: unknown) => {
        capturedToolsOptions = opts as MockCapturedToolsOptions;
        return {
          tools: [],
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
        } as unknown as ToolsEngine;
      });

      const onAddChatMessage = vi.fn();
      const onUpdateChatMessage = vi.fn();
      mockEngines.brainEngine = {
        addChatMessage: vi.fn().mockReturnValue('returned_message_id_999'),
        updateChatMessage: vi.fn().mockReturnValue('returned_update_id_888'),
        chatLog: [],
        chatSeq: 0
      };

      await setupToolsEngine({
        options: {
          customEngines: { tools: customToolsFactory },
          onAddChatMessage,
          onUpdateChatMessage
        },
        widget: mockWidget,
        getEngines,
        getUiDom
      });

      // 1. With brainEngine: must return messageId and not duplicate options.onAddChatMessage / onUpdateChatMessage
      const resId = capturedToolsOptions.onAddChatMessage(
        'assistant',
        'Tool msg',
        {
          id: 'custom_id'
        }
      );
      expect(resId).toBe('returned_message_id_999');
      expect(mockEngines.brainEngine.addChatMessage).toHaveBeenCalledWith(
        'assistant',
        'Tool msg',
        { id: 'custom_id' }
      );
      expect(onAddChatMessage).not.toHaveBeenCalled();

      const updateResId = capturedToolsOptions.onUpdateChatMessage(
        'custom_id',
        'Updated tool msg',
        false
      );
      expect(updateResId).toBe('returned_update_id_888');
      expect(mockEngines.brainEngine.updateChatMessage).toHaveBeenCalledWith(
        'custom_id',
        'Updated tool msg',
        { streaming: false }
      );
      expect(onUpdateChatMessage).not.toHaveBeenCalled();

      // 2. Without brainEngine: constructs unified ChatLogItem and returns message ID
      mockEngines.brainEngine =
        null as unknown as typeof mockEngines.brainEngine;
      const fallbackRes = capturedToolsOptions.onAddChatMessage(
        'user',
        'User msg',
        {
          id: 'fallback_1'
        }
      );
      expect(fallbackRes).toBe('fallback_1');
      expect(onAddChatMessage).toHaveBeenCalledWith({
        id: 'fallback_1',
        role: 'user',
        text: 'User msg'
      });

      const fallbackUpdateRes = capturedToolsOptions.onUpdateChatMessage(
        'm_1',
        'Fallback update',
        true
      );
      expect(fallbackUpdateRes).toBe('m_1');
      expect(onUpdateChatMessage).toHaveBeenCalledWith({
        id: 'm_1',
        role: 'assistant',
        text: 'Fallback update',
        streaming: true
      });
    });
  });

  describe('setupSkinEngine', () => {
    it('should initialize default skin engine and bind lifecycle hooks', async () => {
      const stageEl = document.createElement('div');
      const skinEngine = await setupSkinEngine({
        options: {
          startMode: ENGINE_MODE_MAP.twoDimensional
        },
        widget: mockWidget,
        rootStore,
        getEngines,
        getUiDom,
        stageEl
      });

      expect(skinEngine).toBeDefined();
      expect(typeof skinEngine?.setEmotion).toBe('function');
    });

    it('should accept custom skin engine if valid (instance and async factory with full SkinEngineOptions + widget)', async () => {
      const stageEl = document.createElement('div');
      const customSkin = {
        name: 'CustomSkin',
        has2D: true,
        has3D: false,
        stageEl,
        setGender: vi.fn(),
        loadVRMFile: vi.fn()
      };

      const skinEngine = await setupSkinEngine({
        options: {
          customEngines: { skin: customSkin as unknown as SkinEngine }
        },
        widget: mockWidget,
        rootStore,
        getEngines,
        getUiDom,
        stageEl
      });

      expect(skinEngine).toBe(customSkin);

      const customSkinFactory = vi.fn(
        async () => customSkin as unknown as SkinEngine
      );
      const customUnifiedGesture = vi.fn();
      const skinEngineFromFactory = await setupSkinEngine({
        options: {
          live2dUrl: '/models/custom.model3.json',
          vrmUrl: '/models/custom.vrm',
          startMode: ENGINE_MODE_MAP.threeDimensional,
          fitMode: 'full',
          skin2d: { zoom: 1.5 },
          skin3d: { pointerLook: false },
          gesture: customUnifiedGesture,
          customEngines: { skin: customSkinFactory }
        },
        widget: mockWidget,
        rootStore,
        getEngines,
        getUiDom,
        stageEl
      });

      expect(skinEngineFromFactory).toBe(customSkin);
      expect(customSkinFactory).toHaveBeenCalledWith(
        expect.objectContaining({
          stageEl,
          live2dUrl: '/models/custom.model3.json',
          vrmUrl: '/models/custom.vrm',
          startMode: ENGINE_MODE_MAP.threeDimensional,
          fitMode: 'full',
          skin2d: { zoom: 1.5 },
          skin3d: { pointerLook: false },
          gesture: customUnifiedGesture,
          computeMouth: expect.any(Function),
          onMounted: expect.any(Function)
        }),
        mockWidget
      );
    });

    it('should test all skin callbacks and canvas pointerdown bindings', async () => {
      let capturedSkinOptions!: MockCapturedSkinOptions;
      const initSkinSpy = vi
        .spyOn(SkinModule, 'initSkinEngine')
        .mockImplementation((opts: unknown) => {
          capturedSkinOptions = opts as MockCapturedSkinOptions;
          return {
            name: 'CustomSkin',
            has2D: true,
            has3D: false,
            stageEl: (opts as { stageEl?: HTMLElement }).stageEl,
            setGender: vi.fn(),
            loadVRMFile: vi.fn(),
            setEmotion: vi.fn()
          } as unknown as SkinEngine;
        });

      const onThreeDimensionalError = vi.fn();
      const onTwoDimensionalError = vi.fn();
      const VRMFileChangeFail = vi.fn();
      const VRMFileChangeSuccess = vi.fn();
      const onModelChangeStart = vi.fn();
      const onModelChangeEnd = vi.fn();
      const stageEl = document.createElement('div');

      mockEngines.brainEngine = {
        getWelcomeText: vi.fn(async () => 'Welcome!')
      };

      const customUnifiedGesture = vi.fn();
      await setupSkinEngine({
        options: {
          gesture: customUnifiedGesture,
          skin2d: {
            tapMotions: ['custom_motion'],
            motionMap: { wave: 'CustomWave' },
            expressionMap: { happy: 'CustomHappy' }
          },
          skin3d: {
            tapGestures: ['custom_tap']
          },
          on3DError: onThreeDimensionalError,
          on2DError: onTwoDimensionalError,
          onVrmFileChangeFail: VRMFileChangeFail,
          onVrmFileChangeSuccess: VRMFileChangeSuccess,
          onModelChangeStart,
          onModelChangeEnd
        },
        widget: mockWidget,
        rootStore,
        getEngines,
        getUiDom,
        stageEl
      });

      // verify unified gesture options forwarded
      expect(capturedSkinOptions.gesture).toBe(customUnifiedGesture);
      expect(capturedSkinOptions.skin3d?.tapGestures).toEqual(['custom_tap']);
      expect(capturedSkinOptions.skin2d?.tapMotions).toEqual(['custom_motion']);
      expect(capturedSkinOptions.skin2d?.motionMap).toEqual({
        wave: 'CustomWave'
      });
      expect(capturedSkinOptions.skin2d?.expressionMap).toEqual({
        happy: 'CustomHappy'
      });

      // computeMouth
      expect(capturedSkinOptions.computeMouth()).toBe(0.4);

      // onMounted
      await capturedSkinOptions.onMounted();
      expect(mockEngines.speechEngine.spokenDisplayText).toBe('Welcome!');
      expect(mockWidget.onReady).toHaveBeenCalledWith(mockWidget);

      // on3DError
      capturedSkinOptions.on3DError(new Error('3D failed'));
      expect(mockWidget.onError).toHaveBeenCalled();
      expect(onThreeDimensionalError).toHaveBeenCalled();

      // on2DError
      capturedSkinOptions.on2DError(new Error('2D failed'));
      expect(mockUiDom.directWarnEl.textContent).toContain('2D 啟動失敗');
      expect(mockUiDom.directWarnEl.getAttribute('css-is-show')).toBe('true');
      expect(mockUiDom.directWarnEl.style.display).toBe('');
      expect(onTwoDimensionalError).toHaveBeenCalled();

      // onVrmFileChangeFail
      capturedSkinOptions.onVrmFileChangeFail(new Error('VRM failed'));
      expect(mockEngines.speechEngine.spokenDisplayText).toBe('VRM failed');
      expect(VRMFileChangeFail).toHaveBeenCalled();

      // onVrmFileChangeSuccess
      capturedSkinOptions.onVrmFileChangeSuccess();
      expect(mockEngines.speechEngine.spokenDisplayText).toContain(
        '換上你的角色了'
      );
      expect(VRMFileChangeSuccess).toHaveBeenCalled();

      // onModelChangeStart (3D vs 2D)
      capturedSkinOptions.onModelChangeStart(ENGINE_MODE_MAP.threeDimensional);
      expect(mockUiDom.skinModeButtonEl.textContent).toBe('3D');
      expect(onModelChangeStart).toHaveBeenCalledWith(
        ENGINE_MODE_MAP.threeDimensional
      );

      capturedSkinOptions.onModelChangeStart(ENGINE_MODE_MAP.twoDimensional);
      expect(mockUiDom.skinModeButtonEl.textContent).toBe('2D');

      // onModelChangeEnd in 3D mode with TAP_GESTURES
      mockEngines.skinEngine.engineMode = ENGINE_MODE_MAP.threeDimensional;
      mockEngines.skinEngine.renderer = {
        canvas: document.createElement('canvas'),
        TAP_GESTURES: ['wave', 'nod'],
        playGesture: vi.fn()
      };
      capturedSkinOptions.onModelChangeEnd();
      expect(mockUiDom.skinModeButtonEl.textContent).toBe('3D');
      expect(onModelChangeEnd).toHaveBeenCalled();

      // simulate pointerdown on 3D canvas (unified triggerTap)
      mockEngines.skinEngine.renderer.canvas.dispatchEvent(
        new Event('pointerdown')
      );
      expect(mockEngines.speechEngine.triggerTap).toHaveBeenCalled();

      // onModelChangeEnd in 2D mode with avatarModel hit
      mockEngines.skinEngine.engineMode = ENGINE_MODE_MAP.twoDimensional;
      const hitHandlers: Array<() => void> = [];
      mockEngines.skinEngine.avatarModel = {
        on: vi.fn((event: string, cb: () => void) => {
          if (event === 'hit') hitHandlers.push(cb);
        })
      };
      mockEngines.skinEngine.renderer = {
        canvas: document.createElement('canvas')
      };
      capturedSkinOptions.onModelChangeEnd();
      expect(mockUiDom.skinModeButtonEl.textContent).toBe('2D');

      // trigger hit handler
      expect(hitHandlers.length).toBeGreaterThan(0);
      hitHandlers[0]();
      expect(mockEngines.speechEngine.triggerTap).toHaveBeenCalled();

      // trigger 2D canvas pointerdown
      mockEngines.skinEngine.renderer.canvas.dispatchEvent(
        new Event('pointerdown')
      );
      expect(mockEngines.speechEngine.triggerTap).toHaveBeenCalled();

      // onModelChangeStart (3D and 2D)
      capturedSkinOptions.onModelChangeStart(ENGINE_MODE_MAP.threeDimensional);
      expect(mockUiDom.skinModeButtonEl.textContent).toBe('3D');

      capturedSkinOptions.onModelChangeStart(ENGINE_MODE_MAP.twoDimensional);
      expect(mockUiDom.skinModeButtonEl.textContent).toBe('2D');

      // onModelChangeEnd in 3D mode
      mockEngines.skinEngine.engineMode = ENGINE_MODE_MAP.threeDimensional;
      const playGestureMock = vi.fn();
      mockEngines.skinEngine.renderer = {
        canvas: document.createElement('canvas'),
        TAP_GESTURES: ['Wave', 'Bow'],
        playGesture: playGestureMock
      };
      capturedSkinOptions.onModelChangeEnd();
      expect(mockUiDom.skinModeButtonEl.textContent).toBe('3D');

      mockEngines.skinEngine.renderer.canvas.dispatchEvent(
        new Event('pointerdown')
      );
      expect(mockEngines.speechEngine.triggerTap).toHaveBeenCalled();

      // simulate pointerdown when speechEngine is null -> falls back to widget.tap
      mockEngines.speechEngine =
        null as unknown as typeof mockEngines.speechEngine;
      const widgetTapSpy = vi.fn();
      mockWidget.tap = widgetTapSpy;
      mockEngines.skinEngine.renderer.canvas.dispatchEvent(
        new Event('pointerdown')
      );
      expect(widgetTapSpy).toHaveBeenCalled();

      initSkinSpy.mockRestore();
    });

    it('should fallback to default skin engine when custom engine is invalid or throws', async () => {
      const stageEl = document.createElement('div');
      const skinInvalid = await setupSkinEngine({
        options: {
          customEngines: { skin: { invalid: true } as unknown as SkinEngine }
        },
        widget: mockWidget,
        rootStore,
        getEngines,
        getUiDom,
        stageEl
      });
      expect(skinInvalid).toBeDefined();

      const skinThrows = await setupSkinEngine({
        options: {
          customEngines: {
            skin: () => {
              throw new Error('Factory crashed');
            }
          }
        },
        widget: mockWidget,
        rootStore,
        getEngines,
        getUiDom,
        stageEl
      });
      expect(skinThrows).toBeDefined();
    });

    it('should test onTwoDimensionalError, VRMFileChangeFail, and VRMFileChangeSuccess handlers in setupSkinEngine options', async () => {
      let capturedSkinOptions: MockCapturedSkinOptions | null = null;
      const initSkinSpy = vi
        .spyOn(SkinModule, 'initSkinEngine')
        .mockImplementation((opts: unknown) => {
          capturedSkinOptions = opts as MockCapturedSkinOptions;
          return mockEngines.skinEngine as unknown as SkinEngine;
        });

      const onTwoDimensionalError = vi.fn();
      const VRMFileChangeFail = vi.fn();
      const VRMFileChangeSuccess = vi.fn();
      const onGestureStart = vi.fn();
      const onGestureEnd = vi.fn();
      const onGestureError = vi.fn();
      const onModelChangeEnd = vi.fn();
      const onModelChangeError = vi.fn();

      const stageEl = document.createElement('div');
      await setupSkinEngine({
        options: {
          on2DError: onTwoDimensionalError,
          onVrmFileChangeFail: VRMFileChangeFail,
          onVrmFileChangeSuccess: VRMFileChangeSuccess,
          onGestureStart,
          onGestureEnd,
          onGestureError,
          onModelChangeEnd,
          onModelChangeError
        },
        widget: mockWidget,
        rootStore,
        getEngines,
        getUiDom,
        stageEl
      });

      expect(capturedSkinOptions).toBeDefined();

      // 1. on2DError
      capturedSkinOptions!.on2DError?.(new Error('2D failed'));
      expect(mockUiDom.directWarnEl?.textContent).toContain('2D 啟動失敗');
      expect(mockUiDom.directWarnEl?.getAttribute('css-is-show')).toBe('true');
      expect(mockUiDom.directWarnEl?.style.display).toBe('');
      expect(mockWidget.onError).toHaveBeenCalled();
      expect(onTwoDimensionalError).toHaveBeenCalled();

      // 2. onVrmFileChangeFail
      capturedSkinOptions!.onVrmFileChangeFail?.(new Error('VRM drop failed'));
      expect(mockEngines.speechEngine?.spokenDisplayText).toBe(
        'VRM drop failed'
      );
      expect(VRMFileChangeFail).toHaveBeenCalled();

      // 3. onVrmFileChangeSuccess forwards vrmUrl (regression)
      capturedSkinOptions!.onVrmFileChangeSuccess?.(
        'blob:https://example.com/avatar.vrm'
      );
      expect(mockEngines.speechEngine?.spokenDisplayText).toBe(
        '換上你的角色了！🎭'
      );
      expect(VRMFileChangeSuccess).toHaveBeenCalledWith(
        'blob:https://example.com/avatar.vrm'
      );

      // 3b. Gesture lifecycle and model change error forwarding (regression)
      const gestureErr = new Error('Gesture not found');
      capturedSkinOptions!.onGestureStart?.('wave', mockEngines.skinEngine);
      capturedSkinOptions!.onGestureEnd?.('wave', mockEngines.skinEngine);
      capturedSkinOptions!.onGestureError?.(
        gestureErr,
        'wave',
        mockEngines.skinEngine
      );
      expect(onGestureStart).toHaveBeenCalledWith(
        'wave',
        mockEngines.skinEngine
      );
      expect(onGestureEnd).toHaveBeenCalledWith('wave', mockEngines.skinEngine);
      expect(onGestureError).toHaveBeenCalledWith(
        gestureErr,
        'wave',
        mockEngines.skinEngine
      );

      const modeSwitchErr = new Error('3D WebGL init failed');
      capturedSkinOptions!.onModelChangeError?.(modeSwitchErr);
      expect(onModelChangeError).toHaveBeenCalledWith(modeSwitchErr);

      // 4. onModelChangeEnd with 3D skin forwards renderer and newMode (regression)
      let pointerDown3DHandler: (() => void) | undefined;
      let hitHandler: (() => void) | undefined;
      const mockCanvas3D = {
        addEventListener: vi.fn((event: string, handler: () => void) => {
          if (event === 'pointerdown') {
            pointerDown3DHandler = handler;
          }
        })
      };
      const playGestureMock = vi.fn();
      const currentSkin3D = {
        engineMode: ENGINE_MODE_MAP.threeDimensional,
        avatarModel: {
          on: vi.fn((event: string, cb: () => void) => {
            if (event === 'hit') hitHandler = cb;
          })
        },
        renderer: {
          canvas: mockCanvas3D,
          TAP_GESTURES: ['goodbye', 'bow'],
          playGesture: playGestureMock
        }
      };

      mockEngines.skinEngine = currentSkin3D as unknown as MockSkinEngine;
      capturedSkinOptions!.onModelChangeEnd?.(
        currentSkin3D.renderer,
        ENGINE_MODE_MAP.threeDimensional
      );
      expect(onModelChangeEnd).toHaveBeenCalledWith(
        currentSkin3D.renderer,
        ENGINE_MODE_MAP.threeDimensional
      );

      // 4b. When newMode is omitted, falls back to currentSkin.engineMode (resolvedMode)
      onModelChangeEnd.mockClear();
      capturedSkinOptions!.onModelChangeEnd?.(currentSkin3D.renderer);
      expect(onModelChangeEnd).toHaveBeenCalledWith(
        currentSkin3D.renderer,
        ENGINE_MODE_MAP.threeDimensional
      );
      hitHandler?.();
      expect(mockEngines.speechEngine?.triggerTap).toHaveBeenCalled();

      // Trigger 3D pointerdown event
      pointerDown3DHandler?.();
      expect(mockEngines.speechEngine?.triggerTap).toHaveBeenCalled();

      // 5. onModelChangeEnd with 2D skin and pointerdown
      let pointerDown2DHandler: (() => void) | undefined;
      const mockCanvas2D = {
        addEventListener: vi.fn((event: string, handler: () => void) => {
          if (event === 'pointerdown') {
            pointerDown2DHandler = handler;
          }
        })
      };
      const currentSkin2D = {
        engineMode: ENGINE_MODE_MAP.twoDimensional,
        renderer: {
          canvas: mockCanvas2D
        }
      };

      mockEngines.skinEngine = currentSkin2D as unknown as MockSkinEngine;
      capturedSkinOptions!.onModelChangeEnd?.(
        currentSkin2D.renderer,
        ENGINE_MODE_MAP.twoDimensional
      );
      expect(onModelChangeEnd).toHaveBeenCalledWith(
        currentSkin2D.renderer,
        ENGINE_MODE_MAP.twoDimensional
      );
      pointerDown2DHandler?.();
      expect(mockEngines.speechEngine?.triggerTap).toHaveBeenCalled();

      initSkinSpy.mockRestore();
    });

    it('should forward webLlmIsStream and aiProviderChatUrl in setupBrainEngine (regression)', async () => {
      let capturedBrainOptions: Record<string, unknown> | null = null;
      const customBrainFactory = vi.fn(async (opts: unknown) => {
        capturedBrainOptions = opts as Record<string, unknown>;
        return {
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
          chatLog: []
        } as unknown as BrainEngine;
      });

      await setupBrainEngine({
        options: {
          webLlmIsStream: false,
          aiProviderChatUrl: '/v2/custom-chat',
          customEngines: { brain: customBrainFactory }
        },
        widget: mockWidget,
        rootStore,
        i18nEngine,
        getEngines,
        getUiDom,
        streamPipeline: mockStreamPipeline
      });

      expect(capturedBrainOptions).toEqual(
        expect.objectContaining({
          webLlmIsStream: false,
          aiProviderChatUrl: '/v2/custom-chat'
        })
      );
    });
  });

  describe('setupI18nEngine', () => {
    it('should create default i18n engine and support async customEngines.i18n factory', async () => {
      const defaultEngine = await setupI18nEngine({
        options: {
          locale: 'en-US',
          localeLabels: {
            'en-US': { label: 'English Custom', shortLabel: 'EN*' }
          }
        }
      });
      expect(defaultEngine.locale).toBe('en-US');
      expect(defaultEngine.labels.shortLabel).toBe('EN*');

      const customI18n = initI18nEngine({ locale: 'ja-JP' });
      const asyncFactory = vi.fn(async () => customI18n);
      const getWidget = vi.fn(() => mockWidget);
      const fromFactory = await setupI18nEngine({
        options: {
          locale: 'ja-JP',
          i18nMessages: { 'ja-JP': { customKey: 'カスタム' } },
          localeLabels: { 'ja-JP': { label: '日本語', shortLabel: 'JP' } },
          customEngines: { i18n: asyncFactory }
        },
        getWidget
      });

      expect(fromFactory).toBe(customI18n);
      expect(asyncFactory).toHaveBeenCalledWith(
        {
          locale: 'ja-JP',
          messages: { 'ja-JP': { customKey: 'カスタム' } },
          localeLabels: { 'ja-JP': { label: '日本語', shortLabel: 'JP' } }
        },
        expect.objectContaining({ getWidget })
      );
      const receivedCtx = (asyncFactory.mock.calls[0] as unknown[])[1] as {
        getWidget: () => AiAvatarWidget | null;
      };
      expect(receivedCtx.getWidget()).toBe(mockWidget);
    });

    it('should fallback to default i18n engine when custom i18n fails validation or throws', async () => {
      const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

      const fallbackInvalid = await setupI18nEngine({
        options: {
          locale: 'en-US',
          customEngines: {
            i18n: { invalid: true } as unknown as I18nEngine
          }
        }
      });
      expect(fallbackInvalid.locale).toBe('en-US');
      expect(typeof fallbackInvalid.t).toBe('function');

      const fallbackThrow = await setupI18nEngine({
        options: {
          locale: 'ko-KR',
          customEngines: {
            i18n: async () => {
              throw new Error('i18n factory failed');
            }
          }
        }
      });
      expect(fallbackThrow.locale).toBe('ko-KR');
      expect(typeof fallbackThrow.t).toBe('function');
      expect(errorSpy).toHaveBeenCalledTimes(2);

      errorSpy.mockRestore();
    });
  });

  describe('setupUiEngine', () => {
    it('should support headless custom UI object/async factory and fallback to default initUi on invalid return or throw', async () => {
      const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
      const container = document.createElement('div');
      const stageEl = document.createElement('div');
      stageEl.id = 'stage';

      const headlessUi = {
        updateVoiceStatus: vi.fn(),
        updateMicState: vi.fn(),
        updateBubble: vi.fn(),
        toast: vi.fn(),
        isMinimal: false
      } as unknown as UiDom;

      const asyncUiFactory = vi.fn(async () => headlessUi);
      const fromFactory = await setupUiEngine({
        options: { customEngines: { ui: asyncUiFactory } },
        container,
        stageEl,
        i18nEngine,
        widget: mockWidget
      });
      expect(fromFactory).toBe(headlessUi);
      expect(asyncUiFactory).toHaveBeenCalledWith(
        container,
        stageEl,
        i18nEngine,
        mockWidget
      );

      const fallbackInvalid = await setupUiEngine({
        options: {
          customEngines: {
            ui: (async () => null) as unknown as NonNullable<
              Parameters<typeof setupUiEngine>[0]['options']['customEngines']
            >['ui']
          }
        },
        container: document.createElement('div'),
        stageEl: document.createElement('div'),
        i18nEngine
      });
      expect(fallbackInvalid).toBeDefined();
      expect(typeof fallbackInvalid.updateBubble).toBe('function');

      const fallbackThrow = await setupUiEngine({
        options: {
          customEngines: {
            ui: async () => {
              throw new Error('UI factory crashed');
            }
          }
        },
        container: document.createElement('div'),
        stageEl: document.createElement('div'),
        i18nEngine
      });
      expect(fallbackThrow).toBeDefined();
      expect(typeof fallbackThrow.updateBubble).toBe('function');
      expect(errorSpy).toHaveBeenCalledTimes(2);

      errorSpy.mockRestore();
    });
  });

  describe('Step 3 Global Error Routing & Callback Binding', () => {
    it('should bind this to widget in onBrainFallback and route brain/tool/skin errors to widget.onError', async () => {
      let capturedBrainOptions: Record<string, unknown> = {};
      let capturedSkinOptions: Record<string, unknown> = {};
      const widgetOnError = vi.fn();
      const localWidget = {
        ...mockWidget,
        onError: widgetOnError
      } as unknown as AiAvatarWidget;

      const onBrainFallback = vi.fn();
      const onLlmLoadError = vi.fn();
      const onAiProviderError = vi.fn();
      const onGestureError = vi.fn();
      const onModelChangeStart = vi.fn();
      const onModelChangeError = vi.fn();

      await setupBrainEngine({
        options: {
          onBrainFallback,
          onLlmLoadError,
          onAiProviderError,
          customEngines: {
            brain: (opts) => {
              capturedBrainOptions = opts as Record<string, unknown>;
              return {
                answerQuestion: vi.fn(),
                addChatMessage: vi.fn(),
                updateChatMessage: vi.fn(),
                getWelcomeText: vi.fn(),
                setLocale: vi.fn(),
                setGender: vi.fn(),
                chatLog: []
              } as unknown as BrainEngine;
            }
          }
        },
        widget: localWidget,
        rootStore,
        i18nEngine,
        getEngines,
        getUiDom: () => mockUiDom as unknown as UiDom,
        streamPipeline: mockStreamPipeline as unknown as StreamPipeline
      });

      // 1. onBrainFallback binds `this` to widget
      (capturedBrainOptions.onBrainFallback as (...a: unknown[]) => void)(
        'aiProvider',
        'webLLM',
        new Error('Fallback boom')
      );
      expect(onBrainFallback).toHaveBeenCalledTimes(1);
      expect(onBrainFallback.mock.contexts[0]).toBe(localWidget);

      // 2. onLlmLoadError & onAiProviderError notify widget.onError
      const llmErr = new Error('WebLLM load failed');
      (capturedBrainOptions.onLlmLoadError as (e: unknown) => void)(llmErr);
      expect(onLlmLoadError).toHaveBeenCalledWith(llmErr);
      expect(widgetOnError).toHaveBeenCalledWith(llmErr, localWidget);

      const providerErr = new Error('Provider offline');
      (capturedBrainOptions.onAiProviderError as (e: unknown) => void)(
        providerErr
      );
      expect(onAiProviderError).toHaveBeenCalledWith(providerErr);
      expect(widgetOnError).toHaveBeenCalledWith(providerErr, localWidget);

      // 3. onToolError Scheme B: without options.onToolError -> notifies widget.onError
      const toolErr = new Error('Weather API timeout');
      (capturedBrainOptions.onToolError as (info: unknown) => unknown)({
        toolName: 'get_weather',
        error: toolErr
      });
      expect(widgetOnError).toHaveBeenCalledWith(toolErr, localWidget);

      // 4. onToolError Scheme B: with options.onToolError -> does NOT duplicate to widget.onError
      widgetOnError.mockClear();
      const customOnToolError = vi.fn(() => ({ ok: false, recovered: true }));
      let capturedBrainOptionsWithToolHook: Record<string, unknown> = {};
      await setupBrainEngine({
        options: {
          onToolError: customOnToolError,
          customEngines: {
            brain: (opts) => {
              capturedBrainOptionsWithToolHook = opts as Record<
                string,
                unknown
              >;
              return {
                answerQuestion: vi.fn(),
                addChatMessage: vi.fn(),
                updateChatMessage: vi.fn(),
                getWelcomeText: vi.fn(),
                setLocale: vi.fn(),
                setGender: vi.fn(),
                chatLog: []
              } as unknown as BrainEngine;
            }
          }
        },
        widget: localWidget,
        rootStore,
        i18nEngine,
        getEngines,
        getUiDom: () => mockUiDom as unknown as UiDom,
        streamPipeline: mockStreamPipeline as unknown as StreamPipeline
      });
      const hookResult = (
        capturedBrainOptionsWithToolHook.onToolError as (
          info: unknown
        ) => unknown
      )({
        toolName: 'get_weather',
        error: toolErr
      });
      expect(customOnToolError).toHaveBeenCalledTimes(1);
      expect(hookResult).toEqual({ ok: false, recovered: true });
      expect(widgetOnError).not.toHaveBeenCalled();

      // 5. Skin onGestureError, onModelChangeError, and onModelChangeStart extra args
      await setupSkinEngine({
        options: {
          onGestureError,
          onModelChangeStart,
          onModelChangeError,
          customEngines: {
            skin: (opts) => {
              capturedSkinOptions = opts as unknown as Record<string, unknown>;
              return {
                stageEl: document.createElement('div'),
                has2D: true,
                has3D: true,
                engineMode: '2d',
                renderer: null,
                setGender: vi.fn(),
                loadVRMFile: vi.fn(),
                setEmotion: vi.fn(),
                setIsSpeaking: vi.fn(),
                setFitMode: vi.fn(),
                setSkin2d: vi.fn(),
                setSkin3d: vi.fn(),
                skin2d: {},
                skin3d: {},
                gender: 'female',
                live2dUrl: '',
                vrmUrl: '',
                gestureName: 'neutral',
                startMode: '2d',
                fitMode: 'half',
                isSwitching: false,
                subscribe: vi.fn(),
                getState: vi.fn(),
                setState: vi.fn()
              } as unknown as SkinEngine;
            }
          }
        },
        widget: localWidget,
        rootStore,
        getEngines,
        getUiDom: () => mockUiDom as unknown as UiDom,
        stageEl: document.createElement('div')
      });

      const gestureErr = new Error('Missing gesture clip');
      (capturedSkinOptions.onGestureError as (e: Error, g: string) => void)(
        gestureErr,
        'dance'
      );
      expect(onGestureError).toHaveBeenCalledWith(
        gestureErr,
        'dance',
        undefined
      );
      expect(widgetOnError).toHaveBeenCalledWith(gestureErr, localWidget);

      const modelChangeErr = new Error('WebGL context lost');
      (capturedSkinOptions.onModelChangeError as (e: Error) => void)(
        modelChangeErr
      );
      expect(onModelChangeError).toHaveBeenCalledWith(modelChangeErr);
      expect(widgetOnError).toHaveBeenCalledWith(modelChangeErr, localWidget);

      (
        capturedSkinOptions.onModelChangeStart as (
          mode: string,
          extra: string
        ) => void
      )('3d', 'extra-arg');
      expect(onModelChangeStart).toHaveBeenCalledWith('3d', 'extra-arg');
    });

    it('should forward widget to customEngines.tts and customEngines.stt factories via thin adapters in setupSpeechEngine', async () => {
      const customTtsInstance = {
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
        getState: vi.fn(() => ({})),
        setState: vi.fn()
      };
      const customSttInstance = {
        isListening: false,
        locale: 'zh-TW',
        consecutiveNoSpeechCount: 0,
        startListening: vi.fn(async () => {}),
        stopListening: vi.fn(),
        setLocale: vi.fn(),
        subscribe: vi.fn(() => () => {}),
        getState: vi.fn(() => ({})),
        setState: vi.fn()
      };
      const ttsFactory = vi.fn(
        async (_opts: unknown, _widget: AiAvatarWidget) => customTtsInstance
      );
      const sttFactory = vi.fn(
        async (_opts: unknown, _widget: AiAvatarWidget) => customSttInstance
      );

      await setupSpeechEngine({
        options: {
          customEngines: {
            tts: ttsFactory as unknown as NonNullable<
              Parameters<
                typeof setupSpeechEngine
              >[0]['options']['customEngines']
            >['tts'],
            stt: sttFactory as unknown as NonNullable<
              Parameters<
                typeof setupSpeechEngine
              >[0]['options']['customEngines']
            >['stt']
          }
        },
        widget: mockWidget,
        rootStore,
        i18nEngine,
        getEngines,
        getUiDom: () => mockUiDom as unknown as UiDom,
        handleUser: vi.fn(),
        onTapAvatar: vi.fn(),
        streamPipeline: mockStreamPipeline as unknown as StreamPipeline,
        neuralVoice: 'zh-TW-HsiaoChenNeural'
      });

      expect(ttsFactory).toHaveBeenCalledTimes(1);
      expect(ttsFactory.mock.calls[0][1]).toBe(mockWidget);
      expect(sttFactory).toHaveBeenCalledTimes(1);
      expect(sttFactory.mock.calls[0][1]).toBe(mockWidget);
    });

    it('should forward webLlmTemperature and aiProviderTemperature (including 0 and false) from setupBrainEngine', async () => {
      const capturedBrainOptions: Array<Record<string, unknown>> = [];
      const customBrainFactory = vi.fn((brainOpts: Record<string, unknown>) => {
        capturedBrainOptions.push(brainOpts);
        return {
          addChatMessage: vi.fn(),
          updateChatMessage: vi.fn(),
          answerQuestion: vi.fn(),
          getWelcomeText: vi.fn(() => ''),
          buildLLMMessages: vi.fn(() => []),
          classifyEmotion: vi.fn(() => 'neutral'),
          applyEmotionFromText: vi.fn(),
          memory: { enabled: false },
          llm: {},
          aiProvider: {},
          chatLog: []
        };
      });

      await setupBrainEngine({
        options: {
          webLlmTemperature: 0,
          aiProviderTemperature: false,
          customEngines: {
            brain: customBrainFactory as unknown as NonNullable<
              Parameters<typeof setupBrainEngine>[0]['options']['customEngines']
            >['brain']
          }
        },
        widget: mockWidget,
        rootStore,
        i18nEngine,
        getEngines,
        getUiDom: () => mockUiDom as unknown as UiDom,
        streamPipeline: mockStreamPipeline as unknown as StreamPipeline
      });

      expect(capturedBrainOptions).toHaveLength(1);
      expect(capturedBrainOptions[0]?.webLlmTemperature).toBe(0);
      expect(capturedBrainOptions[0]?.aiProviderTemperature).toBe(false);
    });

    it('should fallback getTools and getToolByName to toolsEngine.tools with client-tool filtering and normalization (A2)', async () => {
      let capturedBrainOptions: Record<string, unknown> = {};
      const minimalToolsEngine = {
        tools: [
          {
            name: 'client_only_tool',
            description: 'Client only',
            routingMode: 'client',
            execute: vi.fn()
          },
          {
            name: 'ai_weather_tool',
            description: 'Fetch weather',
            routingMode: 'both',
            execute: vi.fn()
          }
        ]
      } as unknown as ToolsEngine;

      await setupBrainEngine({
        options: {
          customEngines: {
            brain: (brainOpts) => {
              capturedBrainOptions = brainOpts as unknown as Record<
                string,
                unknown
              >;
              return {
                addChatMessage: vi.fn(),
                updateChatMessage: vi.fn(),
                answerQuestion: vi.fn(),
                getWelcomeText: vi.fn(() => ''),
                buildLLMMessages: vi.fn(() => []),
                classifyEmotion: vi.fn(() => 'neutral'),
                applyEmotionFromText: vi.fn(),
                memory: { enabled: false },
                llm: {},
                aiProvider: {},
                chatLog: []
              } as unknown as BrainEngine;
            }
          }
        },
        widget: mockWidget,
        rootStore,
        i18nEngine,
        getEngines: () => ({
          ...getEngines(),
          toolsEngine: minimalToolsEngine
        }),
        getUiDom: () => mockUiDom as unknown as UiDom,
        streamPipeline: mockStreamPipeline as unknown as StreamPipeline
      });

      const getToolsFn = capturedBrainOptions.getTools as () => Array<{
        name: string;
        routingMode?: string;
      }>;
      const getToolByNameFn = capturedBrainOptions.getToolByName as (
        name: string
      ) => { name: string; inputSchema?: unknown } | null;

      const available = getToolsFn();
      expect(available.map((t) => t.name)).toEqual(['ai_weather_tool']);

      const normalized = getToolByNameFn(' ai_weather_tool ');
      expect(normalized).not.toBeNull();
      expect(normalized?.name).toBe('ai_weather_tool');
      expect(normalized?.inputSchema).toBeDefined();
      expect(getToolByNameFn('nonexistent_tool')).toBeNull();
    });

    it('should guard frozen custom toolsEngine.tools safely with assignPropertySafely (A2/A8)', async () => {
      const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
      const baseToolsMethods = {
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
      };

      // 1. Frozen tools engine missing an initial tool -> warns without throwing
      const frozenMissingTools = Object.freeze({
        ...baseToolsMethods,
        tools: [{ name: 'existing_tool' }]
      }) as unknown as ToolsEngine;

      const res1 = await setupToolsEngine({
        options: {
          tools: [{ name: 'extra_tool' }],
          enableEmotionTools: false,
          enableGestureTools: false,
          customEngines: { tools: frozenMissingTools }
        },
        widget: mockWidget,
        getEngines,
        getUiDom: () => mockUiDom as unknown as UiDom
      });
      expect(res1).toBe(frozenMissingTools);
      expect(warnSpy).toHaveBeenCalledTimes(1);

      // 2. Frozen tools engine already containing all initialTools -> zero warnings
      warnSpy.mockClear();
      const frozenCompleteTools = Object.freeze({
        ...baseToolsMethods,
        tools: [{ name: 'extra_tool' }]
      }) as unknown as ToolsEngine;

      const res2 = await setupToolsEngine({
        options: {
          tools: [{ name: 'extra_tool' }],
          enableEmotionTools: false,
          enableGestureTools: false,
          customEngines: { tools: frozenCompleteTools }
        },
        widget: mockWidget,
        getEngines,
        getUiDom: () => mockUiDom as unknown as UiDom
      });
      expect(res2).toBe(frozenCompleteTools);
      expect(warnSpy).not.toHaveBeenCalled();

      warnSpy.mockRestore();
    });

    it('should prefer uiDom.updateBubble over raw bubbleEl in setupSpeechEngine (A5)', async () => {
      let capturedSpeechOptions: Record<string, (...args: unknown[]) => void> =
        {};
      const updateBubbleSpy = vi.fn();
      const headlessUiDom = {
        stageEl: document.createElement('div'),
        updateBubble: updateBubbleSpy
      } as unknown as UiDom;

      await setupSpeechEngine({
        options: {
          customEngines: {
            speech: (opts) => {
              capturedSpeechOptions = opts as unknown as Record<
                string,
                (...args: unknown[]) => void
              >;
              return {
                speak: vi.fn(),
                stopSpeaking: vi.fn(),
                computeMouth: vi.fn(() => 0),
                beginSpeech: vi.fn(() => 1),
                pushSpeech: vi.fn(),
                endSpeech: vi.fn(),
                setLocale: vi.fn(),
                setGender: vi.fn(),
                isSpeaking: false,
                isListening: false
              } as unknown as SpeechEngine;
            }
          }
        },
        widget: mockWidget,
        rootStore,
        i18nEngine,
        getEngines,
        getUiDom: () => headlessUiDom,
        handleUser: vi.fn(),
        onTapAvatar: vi.fn(),
        streamPipeline: mockStreamPipeline as unknown as StreamPipeline,
        neuralVoice: 'zh-TW-HsiaoChenNeural'
      });

      capturedSpeechOptions.onSpokenDisplayTextChange('你好世界');
      expect(updateBubbleSpy).toHaveBeenLastCalledWith('你好世界', {
        show: true,
        isThinking: false
      });

      capturedSpeechOptions.onSpokenDisplayTextChange('');
      expect(updateBubbleSpy).toHaveBeenLastCalledWith(undefined, {
        show: false,
        isThinking: false
      });

      capturedSpeechOptions.onSpokenDisplayTextTimeout();
      expect(updateBubbleSpy).toHaveBeenLastCalledWith(undefined, {
        show: false
      });
    });

    it('should support any HTMLElement directWarnEl on 2D error and synchronous onModelChangeEnd before skinEngine is assigned (A6)', async () => {
      const spanWarnEl = document.createElement('span');
      const skinModeButtonEl = document.createElement('button');
      const customUiDom = {
        stageEl: document.createElement('div'),
        directWarnEl: spanWarnEl,
        skinModeButtonEl
      } as unknown as UiDom;

      const hitOnSpy = vi.fn();
      const canvasAddEventSpy = vi.fn();
      const mockRenderer = {
        avatarModel: { on: hitOnSpy },
        canvas: { addEventListener: canvasAddEventSpy }
      };

      const stageEl = document.createElement('div');

      await setupSkinEngine({
        options: {
          customEngines: {
            skin: (skinOpts) => {
              // Trigger onModelChangeEnd synchronously BEFORE skinEngine is assigned in orchestrator
              skinOpts.onModelChangeEnd?.(
                mockRenderer as unknown as Parameters<
                  NonNullable<typeof skinOpts.onModelChangeEnd>
                >[0],
                '3d'
              );
              skinOpts.on2DError?.(new Error('2D boot boom'));
              return {
                stageEl,
                engineMode: '3d',
                has2D: false,
                has3D: true,
                setEmotion: vi.fn(),
                setIsSpeaking: vi.fn(),
                setGender: vi.fn(),
                loadVRMFile: vi.fn(),
                switchMode: vi.fn(),
                playGesture: vi.fn(),
                destroy: vi.fn()
              } as unknown as SkinEngine;
            }
          }
        },
        widget: mockWidget,
        rootStore,
        getEngines: () => ({
          ...getEngines(),
          skinEngine: null
        }),
        getUiDom: () => customUiDom,
        stageEl
      });

      expect(skinModeButtonEl.textContent).toBe('3D');
      expect(hitOnSpy).toHaveBeenCalledWith('hit', expect.any(Function));
      expect(canvasAddEventSpy).toHaveBeenCalledWith(
        'pointerdown',
        expect.any(Function)
      );
      expect(spanWarnEl.textContent).toContain('2D 啟動失敗：2D boot boom');
      expect(spanWarnEl.getAttribute('css-is-show')).toBe('true');
    });

    it('should sync explicit locale and brainGender on prebuilt brainEngine while preserving defaults when omitted (P4 4-B)', async () => {
      rootStore.setState({ locale: 'en-US', brainGender: 'male' });

      const createValidPrebuiltBrain = (
        locale: string,
        gender: 'female' | 'male'
      ) =>
        ({
          locale,
          gender,
          avatarMode: 'companion',
          setLocale: vi.fn(),
          setGender: vi.fn(),
          addChatMessage: vi.fn(),
          updateChatMessage: vi.fn(),
          answerQuestion: vi.fn(),
          getWelcomeText: vi.fn(),
          buildLLMMessages: vi.fn(),
          classifyEmotion: vi.fn(),
          applyEmotionFromText: vi.fn(),
          memory: { clear: vi.fn(), data: { history: [] } },
          llm: {},
          aiProvider: { isReady: false },
          chatLog: []
        }) as unknown as BrainEngine;

      const prebuiltBrainWithExplicit = createValidPrebuiltBrain(
        'zh-TW',
        'female'
      );

      const resExplicit = await setupBrainEngine({
        options: {
          locale: 'en-US',
          brainGender: 'male',
          customEngines: { brain: prebuiltBrainWithExplicit }
        },
        widget: mockWidget,
        rootStore,
        i18nEngine,
        getEngines,
        getUiDom,
        streamPipeline: mockStreamPipeline as unknown as StreamPipeline
      });

      expect(resExplicit).toBe(prebuiltBrainWithExplicit);
      expect(prebuiltBrainWithExplicit.setLocale).toHaveBeenCalledWith('en-US');
      expect(prebuiltBrainWithExplicit.setGender).toHaveBeenCalledWith('male');

      const prebuiltBrainOmitted = createValidPrebuiltBrain('ja-JP', 'female');

      const resOmitted = await setupBrainEngine({
        options: {
          gender: 'male',
          customEngines: { brain: prebuiltBrainOmitted }
        },
        widget: mockWidget,
        rootStore,
        i18nEngine,
        getEngines,
        getUiDom,
        streamPipeline: mockStreamPipeline as unknown as StreamPipeline
      });

      expect(resOmitted).toBe(prebuiltBrainOmitted);
      expect(prebuiltBrainOmitted.setLocale).not.toHaveBeenCalled();
      expect(prebuiltBrainOmitted.setGender).not.toHaveBeenCalled();
    });

    it('should sync explicit locale and speechGender on prebuilt speech, tts, and stt engines while preserving defaults when omitted (P4 4-B & T4)', async () => {
      rootStore.setState({ locale: 'en-US', speechGender: 'male' });

      // 1. Prebuilt speechEngine: explicit locale + speechGender
      const prebuiltSpeech = {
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
        isSpeaking: false,
        isListening: false
      } as unknown as SpeechEngine;

      await setupSpeechEngine({
        options: {
          locale: 'en-US',
          speechGender: 'male',
          customEngines: { speech: prebuiltSpeech }
        },
        widget: mockWidget,
        rootStore,
        i18nEngine,
        getEngines,
        getUiDom,
        handleUser: vi.fn(),
        onTapAvatar: vi.fn(),
        streamPipeline: mockStreamPipeline as unknown as StreamPipeline,
        neuralVoice: 'en-US-AndrewNeural'
      });

      expect(prebuiltSpeech.setLocale).toHaveBeenCalledWith('en-US');
      expect(prebuiltSpeech.setGender).toHaveBeenCalledWith('male');

      // 2. Prebuilt speechEngine: omitted locale + speechGender -> preserved
      const prebuiltSpeechOmitted = {
        locale: 'ja-JP',
        gender: 'female',
        speak: vi.fn(),
        stopSpeaking: vi.fn(),
        computeMouth: vi.fn(() => 0),
        beginSpeech: vi.fn(() => 1),
        pushSpeech: vi.fn(),
        endSpeech: vi.fn(),
        setLocale: vi.fn(),
        setGender: vi.fn(),
        isSpeaking: false,
        isListening: false
      } as unknown as SpeechEngine;

      await setupSpeechEngine({
        options: {
          gender: 'male',
          customEngines: { speech: prebuiltSpeechOmitted }
        },
        widget: mockWidget,
        rootStore,
        i18nEngine,
        getEngines,
        getUiDom,
        handleUser: vi.fn(),
        onTapAvatar: vi.fn(),
        streamPipeline: mockStreamPipeline as unknown as StreamPipeline,
        neuralVoice: 'zh-TW-HsiaoChenNeural'
      });

      expect(prebuiltSpeechOmitted.setLocale).not.toHaveBeenCalled();
      expect(prebuiltSpeechOmitted.setGender).not.toHaveBeenCalled();

      // 3. Single-side prebuilt tts + stt: explicit locale + speechGender
      const prebuiltTts = {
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
        getState: vi.fn(() => ({ gender: 'female', neuralVoice: '' })),
        setState: vi.fn(),
        subscribe: vi.fn(() => vi.fn())
      };
      const prebuiltStt = {
        locale: 'zh-TW',
        isListening: false,
        consecutiveNoSpeechCount: 0,
        setLocale: vi.fn(),
        startListening: vi.fn(async () => {}),
        stopListening: vi.fn(),
        getState: vi.fn(() => ({ isListening: false })),
        setState: vi.fn(),
        subscribe: vi.fn(() => vi.fn())
      };

      await setupSpeechEngine({
        options: {
          locale: 'en-US',
          speechGender: 'male',
          customEngines: {
            tts: prebuiltTts as unknown as NonNullable<
              AvatarBotOptions['customEngines']
            >['tts'],
            stt: prebuiltStt as unknown as NonNullable<
              AvatarBotOptions['customEngines']
            >['stt']
          }
        },
        widget: mockWidget,
        rootStore,
        i18nEngine,
        getEngines,
        getUiDom,
        handleUser: vi.fn(),
        onTapAvatar: vi.fn(),
        streamPipeline: mockStreamPipeline as unknown as StreamPipeline,
        neuralVoice: 'en-US-AndrewNeural'
      });

      expect(prebuiltTts.setLocale).toHaveBeenCalledWith('en-US');
      expect(prebuiltTts.setGender).toHaveBeenCalledWith('male');
      expect(prebuiltStt.setLocale).toHaveBeenCalledWith('en-US');

      // 4. Single-side prebuilt tts + stt: omitted locale + speechGender -> preserved
      prebuiltTts.setLocale.mockClear();
      prebuiltTts.setGender.mockClear();
      prebuiltStt.setLocale.mockClear();

      await setupSpeechEngine({
        options: {
          gender: 'male',
          customEngines: {
            tts: prebuiltTts as unknown as NonNullable<
              AvatarBotOptions['customEngines']
            >['tts'],
            stt: prebuiltStt as unknown as NonNullable<
              AvatarBotOptions['customEngines']
            >['stt']
          }
        },
        widget: mockWidget,
        rootStore,
        i18nEngine,
        getEngines,
        getUiDom,
        handleUser: vi.fn(),
        onTapAvatar: vi.fn(),
        streamPipeline: mockStreamPipeline as unknown as StreamPipeline,
        neuralVoice: 'zh-TW-HsiaoChenNeural'
      });

      expect(prebuiltTts.setLocale).not.toHaveBeenCalled();
      expect(prebuiltTts.setGender).not.toHaveBeenCalled();
      expect(prebuiltStt.setLocale).not.toHaveBeenCalled();
    });

    it('should sync explicit skinGender to prebuilt skinEngine during boot handoff while ignoring global gender (O4-B)', async () => {
      const stageEl = document.createElement('div');
      const createPrebuiltSkin = () =>
        ({
          stageEl,
          engineMode: '2d',
          gender: 'female',
          has2D: true,
          has3D: true,
          setEmotion: vi.fn(),
          setIsSpeaking: vi.fn(),
          setGender: vi.fn(),
          loadVRMFile: vi.fn(),
          switchMode: vi.fn(),
          playGesture: vi.fn(),
          destroy: vi.fn()
        }) as unknown as SkinEngine;

      // 1. Global gender alone must NOT mutate prebuilt skinEngine
      rootStore.setState({ gender: 'male', skinGender: null });
      const prebuiltSkinGlobalOnly = createPrebuiltSkin();
      const resGlobal = await setupSkinEngine({
        options: {
          gender: 'male',
          customEngines: { skin: prebuiltSkinGlobalOnly }
        },
        widget: mockWidget,
        rootStore,
        getEngines,
        getUiDom,
        stageEl
      });
      expect(resGlobal).toBe(prebuiltSkinGlobalOnly);
      expect(prebuiltSkinGlobalOnly.setGender).not.toHaveBeenCalled();

      // 2. Explicit skinGender syncs symmetrically to prebuilt skinEngine
      rootStore.setState({ gender: 'female', skinGender: 'male' });
      const prebuiltSkinExplicit = createPrebuiltSkin();
      const resExplicit = await setupSkinEngine({
        options: {
          skinGender: 'male',
          customEngines: { skin: prebuiltSkinExplicit }
        },
        widget: mockWidget,
        rootStore,
        getEngines,
        getUiDom,
        stageEl
      });
      expect(resExplicit).toBe(prebuiltSkinExplicit);
      expect(prebuiltSkinExplicit.setGender).toHaveBeenCalledTimes(1);
      expect(prebuiltSkinExplicit.setGender).toHaveBeenCalledWith('male');
    });

    it('should bridge minimal custom speech without subscribe to skinEngine.setIsSpeaking (O1), dedup onModelChangeEnd listeners (O2), sync prebuilt i18n locale (O4-A), and fallback onAiProviderConnected model name (N5)', async () => {
      // 1. O1: minimal custom speech without subscribe calls skinEngine.setIsSpeaking(true/false)
      let capturedSpeechOpts:
        | { onSpeakStart?: (t: string) => void; onSpeakEnd?: () => void }
        | undefined;
      const minimalSpeech = {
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
        isSpeaking: false,
        isListening: false,
        isMuted: false
      };
      const skinSetIsSpeaking = vi.fn();
      const skinSetEmotion = vi.fn();
      await setupSpeechEngine({
        options: {
          customEngines: {
            speech: ((opts: unknown) => {
              capturedSpeechOpts = opts as typeof capturedSpeechOpts;
              return minimalSpeech;
            }) as unknown as NonNullable<
              AvatarBotOptions['customEngines']
            >['speech']
          }
        },
        widget: mockWidget,
        rootStore,
        i18nEngine,
        getEngines: () =>
          ({
            ...mockEngines,
            speechEngine: minimalSpeech,
            skinEngine: {
              ...mockEngines.skinEngine,
              setIsSpeaking: skinSetIsSpeaking,
              setEmotion: skinSetEmotion
            }
          }) as unknown as ReturnType<typeof getEngines>,
        getUiDom,
        handleUser: vi.fn(),
        onTapAvatar: vi.fn(),
        streamPipeline: mockStreamPipeline as unknown as StreamPipeline,
        neuralVoice: 'zh-TW-HsiaoChenNeural'
      });

      capturedSpeechOpts?.onSpeakStart?.('Hello');
      expect(skinSetIsSpeaking).toHaveBeenCalledWith(true);
      capturedSpeechOpts?.onSpeakEnd?.();
      expect(skinSetIsSpeaking).toHaveBeenCalledWith(false);
      expect(skinSetEmotion).toHaveBeenCalledWith('neutral');

      // 2. O2: onModelChangeEnd deduplicates canvas & avatarModel tap listeners and updates delegate
      let capturedSkinOpts:
        | { onModelChangeEnd?: (renderer?: unknown, mode?: string) => void }
        | undefined;
      const sharedCanvas = document.createElement('canvas');
      const hitHandlers: Array<() => void> = [];
      const sharedAvatarModel = {
        on: vi.fn((event: string, cb: () => void) => {
          if (event === 'hit') {
            hitHandlers.push(cb);
          }
        })
      };
      const firstTap = vi.fn();
      const secondTap = vi.fn();
      let activeTap = firstTap;
      const stageEl = document.createElement('div');
      await setupSkinEngine({
        options: {
          customEngines: {
            skin: ((opts: unknown) => {
              capturedSkinOpts = opts as typeof capturedSkinOpts;
              return {
                stageEl,
                engineMode: '2d',
                gender: 'female',
                has2D: true,
                has3D: false,
                avatarModel: sharedAvatarModel,
                renderer: { canvas: sharedCanvas },
                setGender: vi.fn(),
                loadVRMFile: vi.fn()
              };
            }) as unknown as NonNullable<
              AvatarBotOptions['customEngines']
            >['skin']
          }
        },
        widget: { ...mockWidget, tap: () => activeTap() },
        rootStore,
        getEngines: () =>
          ({
            ...mockEngines,
            speechEngine: { triggerTap: () => activeTap() },
            skinEngine: {
              ...mockEngines.skinEngine,
              avatarModel: sharedAvatarModel,
              renderer: { canvas: sharedCanvas }
            }
          }) as unknown as ReturnType<typeof getEngines>,
        getUiDom,
        stageEl
      });

      capturedSkinOpts?.onModelChangeEnd?.(
        { canvas: sharedCanvas, avatarModel: sharedAvatarModel },
        '2d'
      );
      capturedSkinOpts?.onModelChangeEnd?.(
        { canvas: sharedCanvas, avatarModel: sharedAvatarModel },
        '2d'
      );
      expect(sharedAvatarModel.on).toHaveBeenCalledTimes(1);
      sharedCanvas.dispatchEvent(new Event('pointerdown'));
      expect(firstTap).toHaveBeenCalledTimes(1);

      activeTap = secondTap;
      hitHandlers[0]?.();
      expect(secondTap).toHaveBeenCalledTimes(1);

      // 3. O4-A: setupI18nEngine syncs explicit options.locale to prebuilt customEngines.i18n
      const prebuiltI18n = initI18nEngine({ locale: 'zh-TW' });
      const i18nSetLocaleSpy = vi.spyOn(prebuiltI18n, 'setLocale');
      await setupI18nEngine({
        options: { customEngines: { i18n: prebuiltI18n } }
      });
      expect(i18nSetLocaleSpy).not.toHaveBeenCalled();

      await setupI18nEngine({
        options: { locale: 'ja-JP', customEngines: { i18n: prebuiltI18n } }
      });
      expect(i18nSetLocaleSpy).toHaveBeenCalledWith('ja-JP');
      expect(prebuiltI18n.locale).toBe('ja-JP');

      // 4. N5: onAiProviderConnected delayed message uses aiProviderModelName when brain.aiProvider.model is missing
      vi.useFakeTimers();
      try {
        let capturedBrainOpts:
          | {
              onAiProviderConnected?: (
                res: unknown,
                fetchOpts: unknown,
                aiProvider: unknown
              ) => void;
            }
          | undefined;
        const speechTarget = { spokenDisplayText: '' };
        await setupBrainEngine({
          options: {
            customEngines: {
              brain: ((opts: unknown) => {
                capturedBrainOpts = opts as typeof capturedBrainOpts;
                return {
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
                  chatLog: []
                };
              }) as unknown as NonNullable<
                AvatarBotOptions['customEngines']
              >['brain']
            }
          },
          widget: mockWidget,
          rootStore,
          i18nEngine,
          getEngines: () =>
            ({
              ...mockEngines,
              brainEngine: { aiProvider: {} },
              speechEngine: speechTarget
            }) as unknown as ReturnType<typeof getEngines>,
          getUiDom,
          streamPipeline: mockStreamPipeline as unknown as StreamPipeline
        });

        capturedBrainOpts?.onAiProviderConnected?.(
          { ok: true },
          {},
          { model: 'fallback-model-4o' }
        );
        vi.advanceTimersByTime(1350);
        expect(speechTarget.spokenDisplayText).toContain('fallback-model-4o');
      } finally {
        vi.useRealTimers();
      }
    });

    it('should preserve JSON NeuralVoiceConfig with initial modes[mode].voice override and mirror prebuilt customTts updates to speechEngine (S5 / S6-1)', async () => {
      const customFetchAudio = vi.fn(async () => null);
      const speechWithJson = await setupSpeechEngine({
        options: {
          locale: 'zh-TW',
          neuralVoice: {
            'zh-TW': { female: 'tw-f', male: 'tw-m' },
            'en-US': { female: 'en-f', male: 'en-m' }
          },
          ttsFetchAudio: customFetchAudio,
          ttsPlaybackRate: 1.25,
          isMuted: true
        },
        widget: mockWidget,
        rootStore,
        i18nEngine,
        getEngines,
        getUiDom,
        handleUser: vi.fn(),
        onTapAvatar: vi.fn(),
        streamPipeline: mockStreamPipeline as unknown as StreamPipeline,
        neuralVoice: 'mode-override-voice',
        baseNeuralVoice: 'tw-f'
      });

      expect(speechWithJson.neuralVoice).toBe('mode-override-voice');
      expect(speechWithJson.isMuted).toBe(true);
      expect(speechWithJson.playbackRate).toBe(1.25);

      // Switching locale resolves from persisted JSON config
      speechWithJson.setLocale('en-US');
      expect(speechWithJson.neuralVoice).toBe('en-f');

      // Mirror prebuilt customTts locale/gender sync back to speechEngine.store
      const { initDefaultTTSEngine } = await import('@/core/speech');
      const prebuiltTts = initDefaultTTSEngine({
        locale: 'zh-TW',
        gender: 'female',
        isMuted: true,
        playbackRate: 1.4
      });
      rootStore.setState({ locale: 'en-US', speechGender: 'male' });
      const speechWithPrebuiltTts = await setupSpeechEngine({
        options: {
          locale: 'en-US',
          speechGender: 'male',
          customEngines: { tts: prebuiltTts }
        },
        widget: mockWidget,
        rootStore,
        i18nEngine,
        getEngines,
        getUiDom,
        handleUser: vi.fn(),
        onTapAvatar: vi.fn(),
        streamPipeline: mockStreamPipeline as unknown as StreamPipeline,
        neuralVoice: 'en-US-GuyNeural'
      });

      expect(speechWithPrebuiltTts.locale).toBe('en-US');
      expect(speechWithPrebuiltTts.gender).toBe('male');
      expect(speechWithPrebuiltTts.neuralVoice).toBe('en-US-GuyNeural');
      expect(speechWithPrebuiltTts.isMuted).toBe(true);
      expect(speechWithPrebuiltTts.playbackRate).toBe(1.4);
    });
  });
});
