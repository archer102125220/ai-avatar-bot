import { describe, it, expect, vi, beforeEach } from 'vitest';
import { createUserPipeline } from '@/core/orchestrator/pipeline-user';
import { createStreamPipeline } from '@/core/orchestrator/pipeline-stream';
import {
  createTapAvatarHandler,
  createModelDropHandler
} from '@/core/orchestrator/interaction';
import { createBaseStore } from '@/core/store';
import { initI18nEngine } from '@/core/i18n';
import type { I18nEngine } from '@core';
import type {
  AiAvatarWidget,
  AvatarBotStore,
  AvatarBotStoreState,
  OrchestratorEngines
} from '@/core/orchestrator/types';
import type { UpdateBubbleOptions } from '@/core/ui/types';

describe('Orchestrator Pipelines & Interactions', () => {
  let rootStore: AvatarBotStore;
  let i18nEngine: I18nEngine;
  let mockWidget: AiAvatarWidget;
  let mockEngines: ReturnType<typeof createMockEngines>;
  let autoContinueState: {
    isActive: boolean;
    continuationIndex: number;
    maxContinuations: number;
    accumulatedText: string;
  };
  let streamSpeechState: {
    sentenceBuffer: string;
  };

  function createMockEngines() {
    return {
      brainEngine: {
        addChatMessage: vi.fn(),
        answerQuestion: vi.fn(),
        memory: {
          enabled: true,
          data: { visits: 1, name: 'Alice' },
          clear: vi.fn(),
          captureName: vi.fn(),
          addTurn: vi.fn()
        },
        llm: {
          controller: {
            abort: vi.fn()
          }
        }
      },
      speechEngine: {
        speakSeq: 1,
        isContinuousSession: false,
        isListening: false,
        isProcessing: false,
        spokenDisplayText: '',
        spokenAudioText: '',
        isMuted: false,
        onTapTimer: false,
        stopSpeaking: vi.fn(),
        beginSpeech: vi.fn(() => 1),
        pushSpeech: vi.fn(),
        endSpeech: vi.fn(),
        onUtteranceEnd: vi.fn()
      },
      skinEngine: {
        gestureName: 'neutral',
        setEmotion: vi.fn(),
        loadVRMFile: vi.fn(),
        avatarModel: {
          motion: vi.fn()
        }
      },
      toolsEngine: {
        pendingToolConfirmation: null as unknown,
        pendingToolChoice: null as unknown,
        pendingToolInput: null as unknown,
        continueToolConfirmation: vi.fn(() => false),
        continueToolChoice: vi.fn(() => false),
        continueToolInput: vi.fn(() => false),
        routeTool: vi.fn((_text?: string) => ({
          match: null as unknown,
          ambiguous: [] as unknown[]
        })),
        offerToolChoices: vi.fn(),
        prepareTool: vi.fn()
      }
    };
  }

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
      autoContinueMode: 'stream',
      autoContinuePrompt: null,
      aiProviderStatus: 'idle',
      aiProviderError: null,
      modes: {},
      locale: 'zh-TW',
      isMinimal: false,
      enableModelDrop: true,
      enableSkinModeToggle: true,
      reasoning: { mode: 'auto', showThinkingInBubble: true }
    });

    i18nEngine = initI18nEngine({ locale: 'zh-TW' });

    mockWidget = {
      name: 'MockWidget'
    } as unknown as AiAvatarWidget;

    autoContinueState = {
      isActive: false,
      continuationIndex: 0,
      maxContinuations: 0,
      accumulatedText: ''
    };

    streamSpeechState = {
      sentenceBuffer: ''
    };

    mockEngines = createMockEngines();
  });

  const getEngines = () => mockEngines as unknown as OrchestratorEngines;
  const getWidget = () => mockWidget;

  describe('createUserPipeline (handleUser)', () => {
    it('should reset autoContinueState, stop previous speech, add turn, and answer question', async () => {
      autoContinueState.isActive = true;
      autoContinueState.continuationIndex = 2;

      let resolveAnswer!: () => void;
      mockEngines.brainEngine.answerQuestion = vi.fn(
        () =>
          new Promise<void>((resolve) => {
            resolveAnswer = resolve;
          })
      );

      const handleUser = createUserPipeline({
        getWidget,
        rootStore,
        i18nEngine,
        getEngines,
        autoContinueState
      });

      handleUser('你好，請問天氣如何？');

      expect(autoContinueState.isActive).toBe(false);
      expect(autoContinueState.continuationIndex).toBe(0);
      expect(mockEngines.speechEngine.stopSpeaking).toHaveBeenCalled();
      expect(mockEngines.brainEngine.addChatMessage).toHaveBeenCalledWith(
        'user',
        '你好，請問天氣如何？'
      );
      expect(mockEngines.speechEngine.spokenDisplayText).toContain(
        '你好，請問天氣如何？'
      );
      expect(mockEngines.brainEngine.memory.captureName).toHaveBeenCalledWith(
        '你好，請問天氣如何？'
      );
      expect(mockEngines.brainEngine.memory.addTurn).toHaveBeenCalledWith(
        'user',
        '你好，請問天氣如何？'
      );
      expect(mockEngines.skinEngine.gestureName).toBe('thinking');
      expect(mockEngines.brainEngine.answerQuestion).toHaveBeenCalledWith(
        '你好，請問天氣如何？'
      );

      // Once non-streaming answer resolves, thinking gesture resets to neutral
      resolveAnswer();
      await Promise.resolve();
      expect(mockEngines.skinEngine.gestureName).toBe('neutral');
    });

    it('should reset thinking gesture and isProcessing on synchronous completion or answerQuestion error', async () => {
      const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
      const handleUser = createUserPipeline({
        getWidget,
        rootStore,
        i18nEngine,
        getEngines,
        autoContinueState
      });

      // 1. Synchronous answerQuestion (e.g. custom sync retrieval) resets thinking on return
      let gestureDuringAnswer = '';
      mockEngines.brainEngine.answerQuestion = vi.fn(() => {
        gestureDuringAnswer = mockEngines.skinEngine.gestureName;
      });
      handleUser('同步知識庫問題');
      expect(gestureDuringAnswer).toBe('thinking');
      expect(mockEngines.skinEngine.gestureName).toBe('neutral');

      // 2. Rejected Promise resets both thinking gesture and isProcessing (when not speaking)
      mockEngines.brainEngine.answerQuestion = vi.fn(() =>
        Promise.reject(new Error('Network down'))
      );
      handleUser('非同步失敗問題');
      expect(mockEngines.skinEngine.gestureName).toBe('thinking');
      expect(mockEngines.speechEngine.isProcessing).toBe(true);
      await new Promise((resolve) => setTimeout(resolve, 0));
      expect(mockEngines.skinEngine.gestureName).toBe('neutral');
      expect(mockEngines.speechEngine.isProcessing).toBe(false);

      // 3. Synchronous throw resets both thinking gesture and isProcessing
      mockEngines.brainEngine.answerQuestion = vi.fn(() => {
        throw new Error('Sync failure');
      });
      handleUser('同步失敗問題');
      expect(mockEngines.skinEngine.gestureName).toBe('neutral');
      expect(mockEngines.speechEngine.isProcessing).toBe(false);
      expect(errorSpy).toHaveBeenCalledTimes(2);

      errorSpy.mockRestore();
    });

    it('should handle wipe memory request when user asks to forget', () => {
      const handleUser = createUserPipeline({
        getWidget,
        rootStore,
        i18nEngine,
        getEngines,
        autoContinueState
      });

      handleUser('請忘記我');

      expect(mockEngines.brainEngine.memory.clear).toHaveBeenCalled();
      expect(mockEngines.speechEngine.spokenAudioText).toContain(
        '記憶都清掉了'
      );
      expect(mockEngines.brainEngine.answerQuestion).not.toHaveBeenCalled();

      // Wipe memory in English without i18nEngine
      const handleUserNoI18n = createUserPipeline({
        getWidget,
        rootStore,
        i18nEngine: null,
        getEngines,
        autoContinueState
      });
      handleUserNoI18n('please forget me');
      expect(mockEngines.speechEngine.spokenAudioText).toBe(
        '好，我把記憶都清掉了，我們重新認識吧！'
      );

      // Empty or non-string input guard
      expect(() => handleUser('')).not.toThrow();
      expect(() => handleUser(null)).not.toThrow();
      expect(() => handleUser(undefined)).not.toThrow();
      expect(() => handleUser()).not.toThrow();
    });

    it('should intercept pending tool actions if toolsEngine is awaiting input', () => {
      mockEngines.toolsEngine.pendingToolConfirmation = 'confirm_1';
      mockEngines.toolsEngine.continueToolConfirmation = vi.fn(() => true);

      const handleUser = createUserPipeline({
        getWidget,
        rootStore,
        i18nEngine,
        getEngines,
        autoContinueState
      });

      handleUser('確認');

      expect(
        mockEngines.toolsEngine.continueToolConfirmation
      ).toHaveBeenCalledWith('確認');
      expect(mockEngines.brainEngine.answerQuestion).not.toHaveBeenCalled();
    });

    it('should route tools and trigger prepareTool or offerToolChoices if matched', () => {
      // 1. Tool match
      mockEngines.toolsEngine.routeTool = vi.fn(() => ({
        match: { tool: { name: 'search' }, score: 0.9, reason: 'keyword' },
        ambiguous: []
      }));

      const handleUser = createUserPipeline({
        getWidget,
        rootStore,
        i18nEngine,
        getEngines,
        autoContinueState
      });

      handleUser('搜尋台北天氣');
      expect(mockEngines.toolsEngine.prepareTool).toHaveBeenCalled();
      expect(mockEngines.toolsEngine.prepareTool.mock.calls[0][3]).toEqual({});
      expect(mockEngines.toolsEngine.prepareTool.mock.calls[0][4]).toEqual(
        expect.objectContaining({
          skinEngine: mockEngines.skinEngine,
          brainEngine: mockEngines.brainEngine
        })
      );
      expect(mockEngines.brainEngine.answerQuestion).not.toHaveBeenCalled();

      // Test createUserPipeline with explicit getWidget accessor
      const handleUserWithWidget = createUserPipeline({
        getWidget,
        rootStore,
        i18nEngine,
        getEngines,
        autoContinueState
      });
      handleUserWithWidget('搜尋台北天氣');
      expect(mockEngines.toolsEngine.prepareTool).toHaveBeenCalled();

      // 2. Ambiguous tool choice
      mockEngines.toolsEngine.routeTool = vi.fn(() => ({
        match: null,
        ambiguous: [{ tool: { name: 'a' } }, { tool: { name: 'b' } }]
      }));
      handleUser('曖昧指令');
      expect(mockEngines.toolsEngine.offerToolChoices).toHaveBeenCalled();
      expect(mockEngines.toolsEngine.offerToolChoices.mock.calls[0][0]).toBe(
        '曖昧指令'
      );
      expect(
        Array.isArray(mockEngines.toolsEngine.offerToolChoices.mock.calls[0][1])
      ).toBe(true);

      // 3. Pending tool choice and pending tool input
      mockEngines.toolsEngine.pendingToolChoice = { options: [] };
      mockEngines.toolsEngine.continueToolChoice = vi.fn(() => true);
      handleUser('選項 1');
      expect(mockEngines.toolsEngine.continueToolChoice).toHaveBeenCalledWith(
        '選項 1'
      );

      delete mockEngines.toolsEngine.pendingToolChoice;
      mockEngines.toolsEngine.pendingToolInput = { field: 'name' };
      mockEngines.toolsEngine.continueToolInput = vi.fn(() => true);
      handleUser('填入名字');
      expect(mockEngines.toolsEngine.continueToolInput).toHaveBeenCalledWith(
        '填入名字'
      );
    });
  });

  describe('createStreamPipeline', () => {
    it('should begin speech on stream start and push chunks as sentences arrive', () => {
      const options = {
        onStreamStart: vi.fn(),
        onStreamEnd: vi.fn()
      };

      const streamPipeline = createStreamPipeline({
        getWidget,
        options,
        getEngines,
        autoContinueState,
        streamSpeechState
      });

      streamPipeline.onStreamStart();
      expect(options.onStreamStart).toHaveBeenCalledTimes(1);
      // Speech playback is lazily deferred until the first answer chunk arrives
      expect(mockEngines.speechEngine.beginSpeech).not.toHaveBeenCalled();
      expect(streamPipeline.getStreamSpeechId()).toBeNull();

      streamPipeline.onStreamChunk('今天天氣真好。');
      expect(mockEngines.speechEngine.beginSpeech).toHaveBeenCalled();
      expect(streamPipeline.getStreamSpeechId()).toBe(1);
      expect(mockEngines.speechEngine.pushSpeech).toHaveBeenCalledWith(
        1,
        '今天天氣真好。'
      );

      streamPipeline.onStreamEnd('今天天氣真好。下雨機率低。');
      expect(mockEngines.speechEngine.endSpeech).toHaveBeenCalledWith(1);
      expect(options.onStreamEnd).toHaveBeenCalledWith(
        '今天天氣真好。下雨機率低。'
      );
    });

    it('should handle reasoning pipeline silently without starting speech, and crossfade to talking on answer chunk', () => {
      const options = {
        onReasoningStart: vi.fn(),
        onReasoningChunk: vi.fn(),
        onReasoningEnd: vi.fn(),
        onStreamChunk: vi.fn(),
        onStreamEnd: vi.fn()
      };

      const streamPipeline = createStreamPipeline({
        getWidget,
        options,
        getEngines,
        autoContinueState,
        streamSpeechState
      });

      // 1. Stream starts - isThinkingState false, no speech started yet
      streamPipeline.onStreamStart();
      expect(mockEngines.speechEngine.isProcessing).toBe(true);
      expect(mockEngines.speechEngine.beginSpeech).not.toHaveBeenCalled();
      expect(streamPipeline.isThinking()).toBe(false);

      // 2. Reasoning starts - avatar switches to thinking gesture and emotion
      streamPipeline.onReasoningStart({
        model: 'Hermes-3-8B',
        timestamp: 123456
      });
      expect(streamPipeline.isThinking()).toBe(true);
      expect(mockEngines.skinEngine.gestureName).toBe('thinking');
      expect(mockEngines.skinEngine.setEmotion).toHaveBeenCalledWith(
        'thinking'
      );
      expect(mockEngines.speechEngine.beginSpeech).not.toHaveBeenCalled();
      expect(options.onReasoningStart).toHaveBeenCalledWith({
        model: 'Hermes-3-8B',
        timestamp: 123456
      });

      // 3. Reasoning chunks arrive - silent track, speechEngine.pushSpeech is called 0 times
      streamPipeline.onReasoningChunk({
        chunkDelta: '思考中...',
        accumulatedReasoning: '思考中...',
        rawChunk: { rawId: 'c1' }
      });
      expect(mockEngines.speechEngine.pushSpeech).not.toHaveBeenCalled();
      expect(mockEngines.speechEngine.beginSpeech).not.toHaveBeenCalled();
      expect(options.onReasoningChunk).toHaveBeenCalledWith(
        expect.objectContaining({
          chunkDelta: '思考中...',
          accumulatedReasoning: '思考中...',
          rawChunk: { rawId: 'c1' }
        })
      );

      // 4. Reasoning ends - switches emotion to neutral and prepares answer
      streamPipeline.onReasoningEnd({
        fullReasoning: '思考完成。',
        durationMs: 1500,
        model: 'Hermes-3-8B'
      });
      expect(streamPipeline.isThinking()).toBe(false);
      expect(mockEngines.skinEngine.setEmotion).toHaveBeenCalledWith('neutral');
      expect(mockEngines.skinEngine.gestureName).toBe('neutral');
      expect(mockEngines.speechEngine.beginSpeech).not.toHaveBeenCalled();
      expect(options.onReasoningEnd).toHaveBeenCalledWith(
        expect.objectContaining({
          fullReasoning: '思考完成。',
          durationMs: 1500,
          model: 'Hermes-3-8B'
        })
      );

      // 5. Answer chunks start arriving - now speech begins and gesture is neutral
      const rawAnswerChunk = {
        choices: [{ delta: { content: '正式回答第一句。' } }]
      };
      streamPipeline.onStreamChunk('正式回答第一句。', rawAnswerChunk);
      expect(mockEngines.speechEngine.beginSpeech).toHaveBeenCalled();
      expect(streamPipeline.getStreamSpeechId()).toBe(1);
      expect(mockEngines.skinEngine.gestureName).toBe('neutral');
      expect(mockEngines.speechEngine.pushSpeech).toHaveBeenCalledWith(
        1,
        '正式回答第一句。'
      );
      expect(options.onStreamChunk).toHaveBeenCalledWith(
        '正式回答第一句。',
        rawAnswerChunk
      );

      // 6. Stream ends
      streamPipeline.onStreamEnd('正式回答第一句。');
      expect(mockEngines.speechEngine.endSpeech).toHaveBeenCalledWith(1);
      expect(options.onStreamEnd).toHaveBeenCalledWith('正式回答第一句。');
    });

    it('should reset thinking state and gesture to neutral on interrupt during reasoning and fire onInterrupt callback', () => {
      const onInterrupt = vi.fn();
      const streamPipeline = createStreamPipeline({
        getWidget,
        options: { onInterrupt },
        getEngines,
        autoContinueState,
        streamSpeechState
      });

      streamPipeline.onStreamStart();
      streamPipeline.onReasoningStart({ model: 'Qwen' });
      expect(streamPipeline.isThinking()).toBe(true);
      expect(mockEngines.skinEngine.gestureName).toBe('thinking');

      streamPipeline.onInterrupt();
      expect(streamPipeline.isThinking()).toBe(false);
      expect(mockEngines.skinEngine.gestureName).toBe('neutral');
      expect(mockEngines.speechEngine.isProcessing).toBe(false);
      expect(mockEngines.brainEngine.llm.controller.abort).toHaveBeenCalled();
      expect(onInterrupt).toHaveBeenCalledTimes(1);
    });

    it('should synchronize bubble thinking indicator and reset on answering or interrupt', () => {
      const mockBubbleEl = document.createElement('p');
      const mockUiDom = {
        bubbleEl: mockBubbleEl,
        updateBubble: vi.fn((text?: string, options?: UpdateBubbleOptions) => {
          if (typeof text === 'string') mockBubbleEl.textContent = text;
          if (typeof options?.show === 'boolean') {
            if (options.show === true)
              mockBubbleEl.setAttribute('css-is-show', 'true');
            else mockBubbleEl.removeAttribute('css-is-show');
          }
          if (typeof options?.isThinking === 'boolean') {
            if (options.isThinking === true)
              mockBubbleEl.setAttribute('css-is-thinking', 'true');
            else mockBubbleEl.removeAttribute('css-is-thinking');
          }
        })
      };

      const customWidget = {
        name: 'CustomWidget',
        uiDom: mockUiDom,
        i18nEngine
      } as unknown as AiAvatarWidget;

      const streamPipeline = createStreamPipeline({
        getWidget: () => customWidget,
        options: {
          reasoning: {
            showThinkingInBubble: true
          }
        },
        getEngines,
        autoContinueState,
        streamSpeechState
      });

      // 1. Reasoning starts -> bubble shows thinking
      streamPipeline.onStreamStart();
      streamPipeline.onReasoningStart({ model: 'Hermes-3-8B' });
      expect(mockUiDom.updateBubble).toHaveBeenCalledWith('讓我想想…', {
        show: true,
        isThinking: true
      });
      expect(mockBubbleEl.getAttribute('css-is-thinking')).toBe('true');
      expect(mockBubbleEl.getAttribute('css-is-show')).toBe('true');

      // 2. Answering starts (onStreamChunk) -> removes css-is-thinking
      streamPipeline.onStreamChunk('答案第一句');
      expect(mockUiDom.updateBubble).toHaveBeenCalledWith(undefined, {
        isThinking: false
      });
      expect(mockBubbleEl.getAttribute('css-is-thinking')).toBeNull();

      // 3. Test interrupt resets thinking attribute
      streamPipeline.onReasoningStart({ model: 'Hermes-3-8B' });
      expect(mockBubbleEl.getAttribute('css-is-thinking')).toBe('true');
      streamPipeline.onInterrupt();
      expect(mockBubbleEl.getAttribute('css-is-thinking')).toBeNull();
      expect(mockBubbleEl.getAttribute('css-is-show')).toBeNull();
    });

    it('should respect reasoning.showThinkingInBubble = false and not update bubble', () => {
      const mockBubbleEl = document.createElement('p');
      const mockUiDom = {
        bubbleEl: mockBubbleEl,
        updateBubble: vi.fn()
      };

      const customWidget = {
        name: 'CustomWidget',
        uiDom: mockUiDom,
        i18nEngine
      } as unknown as AiAvatarWidget;

      const streamPipeline = createStreamPipeline({
        getWidget: () => customWidget,
        options: {
          reasoning: {
            showThinkingInBubble: false
          }
        },
        getEngines,
        autoContinueState,
        streamSpeechState
      });

      streamPipeline.onReasoningStart({ model: 'Hermes-3-8B' });
      expect(mockUiDom.updateBubble).not.toHaveBeenCalled();
      expect(mockBubbleEl.getAttribute('css-is-thinking')).toBeNull();
    });

    it('should dynamically read showThinkingInBubble from widget.store.getState().reasoning', () => {
      const mockBubbleEl = document.createElement('p');
      const mockUiDom = {
        bubbleEl: mockBubbleEl,
        updateBubble: vi.fn()
      };
      const dynamicStore = createBaseStore({
        reasoning: { mode: 'always', showThinkingInBubble: true }
      });

      const customWidget = {
        name: 'CustomWidget',
        store: dynamicStore,
        uiDom: mockUiDom,
        i18nEngine
      } as unknown as AiAvatarWidget;

      const streamPipeline = createStreamPipeline({
        getWidget: () => customWidget,
        options: {
          reasoning: {
            mode: 'always',
            showThinkingInBubble: true
          }
        },
        getEngines,
        autoContinueState,
        streamSpeechState
      });

      // Initially enabled -> updates bubble
      streamPipeline.onReasoningStart({ model: 'Hermes-3-8B' });
      expect(mockUiDom.updateBubble).toHaveBeenCalledTimes(1);

      // Dynamically disable via rootStore -> skips bubble update
      dynamicStore.setState({
        reasoning: { mode: 'always', showThinkingInBubble: false }
      });
      mockUiDom.updateBubble.mockClear();
      streamPipeline.onReasoningStart({ model: 'Hermes-3-8B' });
      expect(mockUiDom.updateBubble).not.toHaveBeenCalled();
    });

    it('should update bubble and spokenDisplayText with complete fullText on onStreamEnd', () => {
      const mockBubbleEl = document.createElement('p');
      const mockUiDom = {
        bubbleEl: mockBubbleEl,
        updateBubble: vi.fn((text?: string, options?: UpdateBubbleOptions) => {
          if (typeof text === 'string') mockBubbleEl.textContent = text;
          if (typeof options?.show === 'boolean') {
            if (options.show === true)
              mockBubbleEl.setAttribute('css-is-show', 'true');
            else mockBubbleEl.removeAttribute('css-is-show');
          }
          if (typeof options?.isThinking === 'boolean') {
            if (options.isThinking === true)
              mockBubbleEl.setAttribute('css-is-thinking', 'true');
            else mockBubbleEl.removeAttribute('css-is-thinking');
          }
        })
      };

      const customWidget = {
        name: 'CustomWidget',
        uiDom: mockUiDom,
        i18nEngine
      } as unknown as AiAvatarWidget;

      const streamPipeline = createStreamPipeline({
        getWidget: () => customWidget,
        options: {},
        getEngines,
        autoContinueState,
        streamSpeechState
      });

      streamPipeline.onStreamStart();
      streamPipeline.onStreamEnd('這是完整的第一段。這是完整的第二段。');

      expect(mockUiDom.updateBubble).toHaveBeenCalledWith(
        '這是完整的第一段。這是完整的第二段。',
        {
          show: true,
          isThinking: false
        }
      );
      expect(mockBubbleEl.textContent).toBe(
        '這是完整的第一段。這是完整的第二段。'
      );
      expect(mockBubbleEl.getAttribute('css-is-show')).toBe('true');
      expect(mockBubbleEl.getAttribute('css-is-thinking')).toBeNull();
      expect(mockEngines.speechEngine.spokenDisplayText).toBe(
        '這是完整的第一段。這是完整的第二段。'
      );
    });

    it('should push remaining sentences on onStreamEnd when speechEngine matches sequence id', () => {
      const getEnginesFn = () => mockEngines;
      const getWidgetFn = () => mockWidget;
      const options = { onStreamEnd: vi.fn(), onAutoContinueWait: vi.fn() };

      mockEngines.speechEngine.speakSeq = 10;
      mockEngines.speechEngine.beginSpeech = vi.fn(() => 10);

      const pipeline = createStreamPipeline({
        getEngines: getEnginesFn as unknown as Parameters<
          typeof createStreamPipeline
        >[0]['getEngines'],
        getWidget: getWidgetFn as unknown as Parameters<
          typeof createStreamPipeline
        >[0]['getWidget'],
        options,
        streamSpeechState,
        autoContinueState
      });

      // Stream start establishes clean buffer; buffer remaining text before onStreamEnd
      pipeline.onStreamStart();
      streamSpeechState.sentenceBuffer = '剩餘第一句。剩餘第二句。';
      // Stream end should drain via pure drainSentences() and push remaining
      pipeline.onStreamEnd('全文內容');

      expect(mockEngines.speechEngine.pushSpeech).toHaveBeenCalledWith(
        10,
        '剩餘第一句。'
      );
      expect(mockEngines.speechEngine.pushSpeech).toHaveBeenCalledWith(
        10,
        '剩餘第二句。'
      );
      expect(mockEngines.speechEngine.endSpeech).toHaveBeenCalledWith(10);
      expect(options.onStreamEnd).toHaveBeenCalledWith('全文內容');

      // Test onSpeechWait and onAutoContinueWait with gestureName fallback (when setEmotion missing)
      mockEngines.skinEngine = {
        gestureName: 'neutral'
      } as unknown as typeof mockEngines.skinEngine;
      pipeline.onAutoContinueStart({
        continuationIndex: 1,
        maxContinuations: 3,
        accumulatedText: ''
      });
      pipeline.onAutoContinueWait({
        continuationIndex: 1,
        maxContinuations: 3,
        accumulatedText: ''
      });
      expect(mockEngines.skinEngine.gestureName).toBe('thinking');

      pipeline.onSpeechWait(10);
      expect(mockEngines.skinEngine.gestureName).toBe('thinking');
    });

    it('should handle auto-continue lifecycle and interrupt properly', () => {
      const options = {
        onAutoContinueStart: vi.fn(),
        onAutoContinueWait: vi.fn(),
        onAutoContinueResume: vi.fn(),
        onAutoContinueEnd: vi.fn()
      };

      const streamPipeline = createStreamPipeline({
        getWidget,
        options,
        getEngines,
        autoContinueState,
        streamSpeechState
      });

      streamPipeline.onAutoContinueStart({
        continuationIndex: 1,
        maxContinuations: 3,
        accumulatedText: 'Part 1'
      });
      expect(autoContinueState.isActive).toBe(true);
      expect(autoContinueState.continuationIndex).toBe(1);
      expect(options.onAutoContinueStart).toHaveBeenCalled();

      streamPipeline.onAutoContinueWait({
        continuationIndex: 1,
        maxContinuations: 3,
        accumulatedText: 'Part 1'
      });
      expect(mockEngines.skinEngine.setEmotion).toHaveBeenCalledWith(
        'thinking'
      );
      expect(options.onAutoContinueWait).toHaveBeenCalled();

      streamPipeline.onSpeechWait(10);
      expect(mockEngines.skinEngine.setEmotion).toHaveBeenCalledWith(
        'thinking'
      );

      streamPipeline.onAutoContinueResume({
        continuationIndex: 2,
        maxContinuations: 3,
        accumulatedText: 'Part 1 Part 2',
        chunk: ' Part 2'
      });
      expect(autoContinueState.continuationIndex).toBe(2);
      expect(options.onAutoContinueResume).toHaveBeenCalled();

      streamPipeline.onAutoContinueEnd({
        totalContinuations: 2,
        maxContinuations: 3,
        accumulatedText: 'Part 1 Part 2',
        reason: 'stop'
      });
      expect(autoContinueState.isActive).toBe(false);
      expect(options.onAutoContinueEnd).toHaveBeenCalled();

      // Interrupt
      streamPipeline.onInterrupt();
      expect(mockEngines.brainEngine.llm.controller.abort).toHaveBeenCalled();
    });

    it('should handle muted TTS on stream start, sequence mismatch on stream chunk, and abort exceptions in stream pipeline', () => {
      const options = { onStreamEnd: vi.fn() };
      const pipeline = createStreamPipeline({
        getWidget,
        options,
        getEngines,
        autoContinueState,
        streamSpeechState
      });

      // 1. setStreamSpeechId and getStreamSpeechId
      pipeline.setStreamSpeechId(42);
      expect(pipeline.getStreamSpeechId()).toBe(42);

      // 2. Muted TTS on stream start
      mockEngines.speechEngine.isMuted = true;
      pipeline.onStreamStart();
      expect(pipeline.getStreamSpeechId()).toBeNull();

      // 3. onStreamChunk when streamSpeechId is null -> does not push
      pipeline.onStreamChunk('chunk text');
      expect(mockEngines.speechEngine.pushSpeech).not.toHaveBeenCalled();

      // 4. onStreamChunk when streamSpeechId !== speechEngine.speakSeq
      pipeline.setStreamSpeechId(5);
      mockEngines.speechEngine.speakSeq = 6;
      pipeline.onStreamChunk('chunk text');
      expect(mockEngines.speechEngine.pushSpeech).not.toHaveBeenCalled();

      // 5. onStreamEnd when streamSpeechId is null -> calls onUtteranceEnd
      pipeline.setStreamSpeechId(null);
      pipeline.onStreamEnd('full text');
      expect(mockEngines.speechEngine.onUtteranceEnd).toHaveBeenCalled();

      // 6. onInterrupt when abort throws
      mockEngines.brainEngine.llm.controller.abort = vi.fn(() => {
        throw new Error('Abort failed');
      });
      expect(() => pipeline.onInterrupt()).not.toThrow();
    });

    it('should handle isMuted, missing speechEngine, and setStreamSpeechId', () => {
      const localStreamSpeechState = { sentenceBuffer: '' };
      const localAutoContinueState = {
        isActive: false,
        continuationIndex: 0,
        maxContinuations: 0,
        accumulatedText: ''
      };
      let speechEngine: {
        isMuted?: boolean;
        beginSpeech: ReturnType<typeof vi.fn>;
        speakSeq: number;
        pushSpeech: ReturnType<typeof vi.fn>;
        endSpeech: ReturnType<typeof vi.fn>;
        onUtteranceEnd: ReturnType<typeof vi.fn>;
      } | null = {
        isMuted: true,
        beginSpeech: vi.fn(() => 10),
        speakSeq: 10,
        pushSpeech: vi.fn(),
        endSpeech: vi.fn(),
        onUtteranceEnd: vi.fn()
      };

      const streamPipeline = createStreamPipeline({
        getWidget: () => ({ id: 'test-w' }) as unknown as AiAvatarWidget,
        options: {},
        getEngines: () =>
          ({
            speechEngine,
            skinEngine: null,
            brainEngine: null
          }) as unknown as OrchestratorEngines,
        autoContinueState: localAutoContinueState,
        streamSpeechState: localStreamSpeechState
      });

      // 1. isMuted is true -> streamSpeechId = null
      streamPipeline.onStreamStart();
      expect(streamPipeline.getStreamSpeechId()).toBeNull();

      // onStreamChunk does nothing when streamSpeechId is null
      streamPipeline.onStreamChunk('文字');
      expect(speechEngine.pushSpeech).not.toHaveBeenCalled();

      // onStreamEnd calls speechEngine.onUtteranceEnd() when streamSpeechId is null
      streamPipeline.onStreamEnd('文字');
      expect(speechEngine.onUtteranceEnd).toHaveBeenCalled();

      // Test setStreamSpeechId
      streamPipeline.setStreamSpeechId(99);
      expect(streamPipeline.getStreamSpeechId()).toBe(99);

      // 2. speechEngine is null
      speechEngine = null;
      streamPipeline.onStreamStart();
      expect(streamPipeline.getStreamSpeechId()).toBeNull();
      streamPipeline.onStreamChunk('文字2');
      streamPipeline.onStreamEnd('文字2');
    });

    it('should support custom speechEngine whose beginSpeech() returns 0', () => {
      const localStreamSpeechState = { sentenceBuffer: '' };
      const localAutoContinueState = {
        isActive: false,
        continuationIndex: 0,
        maxContinuations: 0,
        accumulatedText: ''
      };
      const zeroSeqSpeechEngine = {
        isMuted: false,
        speakSeq: 0,
        beginSpeech: vi.fn(() => 0),
        pushSpeech: vi.fn(),
        endSpeech: vi.fn(),
        onUtteranceEnd: vi.fn()
      };

      const streamPipeline = createStreamPipeline({
        getWidget: () => ({}) as unknown as AiAvatarWidget,
        options: {},
        getEngines: () =>
          ({
            speechEngine: zeroSeqSpeechEngine,
            skinEngine: null,
            brainEngine: null
          }) as unknown as OrchestratorEngines,
        autoContinueState: localAutoContinueState,
        streamSpeechState: localStreamSpeechState
      });

      streamPipeline.onStreamStart();
      expect(streamPipeline.getStreamSpeechId()).toBeNull();

      streamPipeline.onStreamChunk('零號序號測試。');
      expect(zeroSeqSpeechEngine.beginSpeech).toHaveBeenCalledTimes(1);
      expect(streamPipeline.getStreamSpeechId()).toBe(0);
      expect(zeroSeqSpeechEngine.pushSpeech).toHaveBeenCalledWith(
        0,
        '零號序號測試。'
      );

      streamPipeline.onStreamChunk('尾句');
      streamPipeline.onStreamEnd('零號序號測試。尾句');
      expect(zeroSeqSpeechEngine.pushSpeech).toHaveBeenCalledWith(0, '尾句');
      expect(zeroSeqSpeechEngine.endSpeech).toHaveBeenCalledWith(0);
    });

    it('should handle speech sequence mismatch (barge-in chunk discard) and skinEngine gestureName', () => {
      const localStreamSpeechState = { sentenceBuffer: '' };
      const localAutoContinueState = {
        isActive: false,
        continuationIndex: 0,
        maxContinuations: 0,
        accumulatedText: ''
      };
      const speechEngine = {
        isMuted: false,
        beginSpeech: vi.fn(() => 5),
        speakSeq: 6, // mismatch! (5 !== 6)
        pushSpeech: vi.fn(),
        endSpeech: vi.fn(),
        onUtteranceEnd: vi.fn()
      };
      const skinEngine = {
        gestureName: 'idle'
      };
      const options = {
        onAutoContinueWait: vi.fn()
      };

      const streamPipeline = createStreamPipeline({
        getWidget: () => ({}) as unknown as AiAvatarWidget,
        options,
        getEngines: () =>
          ({
            speechEngine,
            skinEngine,
            brainEngine: { llm: { controller: null } }
          }) as unknown as OrchestratorEngines,
        autoContinueState: localAutoContinueState,
        streamSpeechState: localStreamSpeechState
      });

      streamPipeline.onStreamStart();
      expect(streamPipeline.getStreamSpeechId()).toBeNull();

      // Chunk is discarded because speakSeq (6) !== streamSpeechId (5)
      streamPipeline.onStreamChunk('忽略這句');
      expect(speechEngine.beginSpeech).toHaveBeenCalled();
      expect(streamPipeline.getStreamSpeechId()).toBe(5);
      expect(speechEngine.pushSpeech).not.toHaveBeenCalled();

      // onStreamEnd sequence mismatch -> does not call pushSpeech / endSpeech
      streamPipeline.onStreamEnd('忽略這句');
      expect(speechEngine.endSpeech).not.toHaveBeenCalled();

      // onAutoContinueWait with gestureName
      streamPipeline.onAutoContinueWait({
        continuationIndex: 1,
        maxContinuations: 3,
        accumulatedText: ''
      });
      expect(skinEngine.gestureName).toBe('thinking');

      // onSpeechWait with isActive true
      localAutoContinueState.isActive = true;
      streamPipeline.onSpeechWait(5);
      expect(skinEngine.gestureName).toBe('thinking');
      expect(options.onAutoContinueWait).toHaveBeenCalledWith(
        expect.objectContaining({ speechSequenceId: 5 })
      );

      // onInterrupt with error during abort
      const throwingBrain = {
        llm: {
          controller: {
            abort: vi.fn(() => {
              throw new Error('Abort fail');
            })
          }
        }
      };
      const pipelineWithThrowingBrain = createStreamPipeline({
        getWidget: () => ({}) as unknown as AiAvatarWidget,
        options: {},
        getEngines: () =>
          ({
            speechEngine,
            skinEngine,
            brainEngine: throwingBrain
          }) as unknown as OrchestratorEngines,
        autoContinueState: localAutoContinueState,
        streamSpeechState: localStreamSpeechState
      });
      expect(() => pipelineWithThrowingBrain.onInterrupt()).not.toThrow();
    });
  });

  describe('createTapAvatarHandler', () => {
    it('should trigger tap motion and speak greeting based on avatar mode', () => {
      const options = {
        onTapAvatar: vi.fn()
      };

      const onTap = createTapAvatarHandler({
        getWidget,
        options: options as unknown as Parameters<
          typeof createTapAvatarHandler
        >[0]['options'],
        rootStore,
        i18nEngine,
        getEngines
      });

      onTap();

      expect(options.onTapAvatar).toHaveBeenCalled();
      expect(mockEngines.skinEngine.avatarModel.motion).toHaveBeenCalledWith(
        'Tap'
      );
      expect(mockEngines.speechEngine.spokenAudioText).toContain('虛擬人');

      // Test throttle guard
      mockEngines.speechEngine.onTapTimer = true;
      onTap();
      expect(mockEngines.skinEngine.avatarModel.motion).toHaveBeenCalledTimes(
        1
      );
    });
  });

  describe('createModelDropHandler', () => {
    it('should register and unregister drag and drop event listeners', () => {
      const container = document.createElement('div');
      const addSpy = vi.spyOn(container, 'addEventListener');
      const removeSpy = vi.spyOn(container, 'removeEventListener');

      const updateModelDropListeners = createModelDropHandler({
        container,
        getSkinEngine: () =>
          mockEngines.skinEngine as unknown as Parameters<
            typeof createModelDropHandler
          >[0]['getSkinEngine'] extends () => infer R
            ? R
            : never
      });

      updateModelDropListeners(true);
      expect(addSpy).toHaveBeenCalledTimes(3);
      expect(addSpy.mock.calls[0][0]).toBe('dragenter');
      expect(typeof addSpy.mock.calls[0][1]).toBe('function');
      expect(addSpy.mock.calls[1][0]).toBe('dragover');
      expect(typeof addSpy.mock.calls[1][1]).toBe('function');
      expect(addSpy.mock.calls[2][0]).toBe('drop');
      expect(typeof addSpy.mock.calls[2][1]).toBe('function');

      updateModelDropListeners(false);
      expect(removeSpy).toHaveBeenCalledTimes(3);
      expect(removeSpy.mock.calls[0][0]).toBe('dragenter');
      expect(typeof removeSpy.mock.calls[0][1]).toBe('function');
      expect(removeSpy.mock.calls[1][0]).toBe('dragover');
      expect(typeof removeSpy.mock.calls[1][1]).toBe('function');
      expect(removeSpy.mock.calls[2][0]).toBe('drop');
      expect(typeof removeSpy.mock.calls[2][1]).toBe('function');
    });

    it('should load VRM file when file is dropped onto container', () => {
      const container = document.createElement('div');
      const updateModelDropListeners = createModelDropHandler({
        container,
        getSkinEngine: () =>
          mockEngines.skinEngine as unknown as Parameters<
            typeof createModelDropHandler
          >[0]['getSkinEngine'] extends () => infer R
            ? R
            : never
      });

      updateModelDropListeners(true);

      const fakeFile = new File(['dummy content'], 'avatar.vrm', {
        type: 'application/octet-stream'
      });
      const dropEvent = new Event('drop');
      Object.defineProperty(dropEvent, 'dataTransfer', {
        value: { files: [fakeFile] }
      });

      container.dispatchEvent(dropEvent);

      expect(mockEngines.skinEngine.loadVRMFile).toHaveBeenCalledWith(fakeFile);
    });

    it('should handle forget me command and host tool routing in user pipeline', () => {
      const getWidgetFn = () => mockWidget;
      const getEnginesFn = () => mockEngines as unknown as OrchestratorEngines;
      const handleUserMessage = createUserPipeline({
        getWidget: getWidgetFn,
        getEngines: getEnginesFn,
        rootStore,
        i18nEngine,
        autoContinueState
      });

      // 1. Forget me command
      handleUserMessage('請忘記我');
      expect(mockEngines.brainEngine.memory.clear).toHaveBeenCalled();
      expect(mockEngines.speechEngine.spokenAudioText).toContain(
        '好，我把記憶都清掉了'
      );

      // 2. Tool ambiguous routing
      mockEngines.toolsEngine.routeTool = vi.fn().mockReturnValue({
        ambiguous: [{ name: 'tool_1' }, { name: 'tool_2' }],
        match: null
      });
      mockEngines.toolsEngine.offerToolChoices = vi.fn();
      handleUserMessage('搜尋');
      expect(mockEngines.toolsEngine.offerToolChoices).toHaveBeenCalled();

      // 3. Tool exact match routing
      mockEngines.toolsEngine.routeTool = vi.fn().mockReturnValue({
        ambiguous: [],
        match: {
          tool: { name: 'weather_tool' },
          score: 0.95,
          reason: 'keyword'
        }
      });
      mockEngines.toolsEngine.prepareTool = vi.fn();
      handleUserMessage('查天氣');
      expect(mockEngines.toolsEngine.prepareTool).toHaveBeenCalled();

      // 4. Normal question
      let gestureDuringNormalQuestion = '';
      mockEngines.brainEngine.answerQuestion = vi.fn(() => {
        gestureDuringNormalQuestion = mockEngines.skinEngine.gestureName;
      });
      mockEngines.toolsEngine.routeTool = vi.fn().mockReturnValue({
        ambiguous: [],
        match: null
      });
      handleUserMessage('一般問題');
      expect(mockEngines.brainEngine.answerQuestion).toHaveBeenCalledWith(
        '一般問題'
      );
      expect(gestureDuringNormalQuestion).toBe('thinking');
      expect(mockEngines.skinEngine.gestureName).toBe('neutral');
    });

    it('should test pendingTool confirmations/choices/inputs early returns with getWidget in createUserPipeline', () => {
      // 1. Access widget via getWidget
      const handleUserWithWidget = createUserPipeline({
        getWidget: () => mockWidget,
        getEngines: () => mockEngines as unknown as OrchestratorEngines,
        rootStore,
        i18nEngine,
        autoContinueState
      });

      // 2. Empty string input
      handleUserWithWidget('');
      handleUserWithWidget(undefined as unknown as string);

      // 3. pendingToolConfirmation returns true
      mockEngines.toolsEngine.pendingToolConfirmation = 'msg_1';
      mockEngines.toolsEngine.continueToolConfirmation = vi.fn(() => true);
      handleUserWithWidget('好的');
      expect(
        mockEngines.toolsEngine.continueToolConfirmation
      ).toHaveBeenCalledWith('好的');

      // 4. pendingToolChoice returns true
      mockEngines.toolsEngine.pendingToolConfirmation = null;
      mockEngines.toolsEngine.pendingToolChoice = { messageId: 'm1' };
      mockEngines.toolsEngine.continueToolChoice = vi.fn(() => true);
      handleUserWithWidget('第一個');
      expect(mockEngines.toolsEngine.continueToolChoice).toHaveBeenCalledWith(
        '第一個'
      );

      // 5. pendingToolInput returns true
      mockEngines.toolsEngine.pendingToolChoice = null;
      mockEngines.toolsEngine.pendingToolInput = { name: 't1' };
      mockEngines.toolsEngine.continueToolInput = vi.fn(() => true);
      handleUserWithWidget('參數值');
      expect(mockEngines.toolsEngine.continueToolInput).toHaveBeenCalledWith(
        '參數值'
      );

      // 6. Handle with null speechEngine / brainEngine
      const handleUserNullEngines = createUserPipeline({
        getWidget: () => null as unknown as AiAvatarWidget,
        getEngines: () =>
          ({
            brainEngine: null,
            speechEngine: null,
            skinEngine: null,
            toolsEngine: null
          }) as unknown as OrchestratorEngines,
        rootStore,
        i18nEngine,
        autoContinueState
      });
      expect(() => handleUserNullEngines('隨意文字')).not.toThrow();
    });

    it('should forward answerQuestion failures to widget.onError and guard onInterrupt abort warnings by NODE_ENV', async () => {
      const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
      const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
      const widgetOnError = vi.fn();
      const localWidget = {
        ...mockWidget,
        onError: widgetOnError
      } as unknown as AiAvatarWidget;

      const asyncErr = new Error('Async answer failure');
      mockEngines.brainEngine.answerQuestion = vi
        .fn()
        .mockRejectedValueOnce(asyncErr);

      const handleUser = createUserPipeline({
        getWidget: () => localWidget,
        getEngines: () => mockEngines as unknown as OrchestratorEngines,
        rootStore,
        i18nEngine,
        autoContinueState
      });

      handleUser('測試異常');
      await new Promise((resolve) => setTimeout(resolve, 10));
      expect(widgetOnError).toHaveBeenCalledWith(asyncErr, localWidget);

      // onInterrupt abort warning: prints in non-production, silent in production
      mockEngines.brainEngine.llm.controller.abort = vi.fn(() => {
        throw new Error('Abort controller error');
      });
      const streamPipeline = createStreamPipeline({
        getWidget: () => localWidget,
        options: {},
        getEngines: () => mockEngines as unknown as OrchestratorEngines,
        autoContinueState,
        streamSpeechState
      });

      const originalNodeEnv = process.env.NODE_ENV;
      try {
        process.env.NODE_ENV = 'development';
        streamPipeline.onInterrupt();
        expect(warnSpy).toHaveBeenCalledWith(
          '[AvatarBot] Failed to abort LLM controller:',
          expect.any(Error)
        );

        warnSpy.mockClear();
        process.env.NODE_ENV = 'production';
        streamPipeline.onInterrupt();
        expect(warnSpy).not.toHaveBeenCalled();
      } finally {
        process.env.NODE_ENV = originalNodeEnv;
        warnSpy.mockRestore();
        errorSpy.mockRestore();
      }
    });
  });
});
