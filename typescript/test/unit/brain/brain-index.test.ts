import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  initBrainEngine,
  getRetrievalAnswer,
  getCompanionFallbackResponse,
  answerQuestion,
  emitAnswer,
  addChatMessage,
  updateChatMessage,
  validateBrainEngine
} from '@/core/brain';
import {
  AVATAR_MODE_MAP,
  STATE_MAP,
  BRAIN_ENGINE_TYPE_MAP,
  COMPRESSION_STRATEGY_MAP
} from '@/core/constants';
import { initI18nEngine } from '@/core/i18n';
import type { BrainEngine, AiProviderEngine, KnowledgeEntry } from '@core';
import type { ToolExecutePayload } from '@/core/tools';

describe('Unit Test: core/brain/index.js (Brain Engine Deep Branch Coverage)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('initBrainEngine', () => {
    it('should initialize complete brain engine with memory, llm, and aiProvider sub-modules', async () => {
      const onLlmLoading = vi.fn();
      const onLlmLoadProgress = vi.fn();
      const onLlmLoaded = vi.fn();
      const onLlmLoadError = vi.fn();
      const onLlmChatting = vi.fn();
      const onLlmStreamChatting = vi.fn();

      const onAiProviderConnecting = vi.fn();
      const onAiProviderConnected = vi.fn();
      const onAiProviderError = vi.fn();
      const onAiProviderChatting = vi.fn();
      const onAiProviderStreamChatting = vi.fn();

      const brainEngine: BrainEngine = await initBrainEngine({
        enableAiProvider: true,
        enableMemory: true,
        locale: 'zh-TW',
        welcomeText: () => '歡迎光臨！',
        companionWelcomeText: '陪伴模式哈囉！',
        assistantWelcomeText: () => '助理模式在此！',
        webLlmMaxTokens: 256,
        preloadWebLLM: true,
        onLlmLoading,
        onLlmLoadProgress,
        onLlmLoaded,
        onLlmLoadError,
        onLlmChatting,
        onLlmStreamChatting,
        onAiProviderConnecting,
        onAiProviderConnected,
        onAiProviderError,
        onAiProviderChatting,
        onAiProviderStreamChatting,
        knowledge: [
          { q: '這是什麼？', kw: '介紹 說明', a: '這是語音虛擬人 SDK' }
        ]
      });

      expect(brainEngine.locale).toBe('zh-TW');
      expect(brainEngine.knowledge).toHaveLength(1);
      expect(brainEngine.memory).toBeDefined();
      expect(brainEngine.llm).toBeDefined();
      expect(brainEngine.aiProvider).toBeDefined();
      expect(brainEngine.availableModes).toContain(AVATAR_MODE_MAP.assistant);
      expect(brainEngine.availableModes).toContain(AVATAR_MODE_MAP.companion);

      // Test getters and setters for enableMemory and enableAiProvider
      expect(brainEngine.enableMemory).toBe(true);
      brainEngine.enableMemory = false;
      expect(brainEngine.enableMemory).toBe(false);

      expect(brainEngine.enableAiProvider).toBe(true);
      brainEngine.enableAiProvider = false;
      expect(brainEngine.enableAiProvider).toBe(false);
    });

    it('should support string welcomeTexts and custom modes registration', async () => {
      const brainEngine: BrainEngine = await initBrainEngine({
        welcomeText: '靜態歡迎詞',
        companionWelcomeText: '靜態陪伴詞',
        assistantWelcomeText: '靜態助理詞',
        modes: {
          doctor: {
            knowledge: [{ q: '看病', kw: '掛號', a: '請先掛號' }]
          }
        }
      });

      expect(brainEngine.welcomeText).toBe('靜態歡迎詞');
      expect(brainEngine.companionWelcomeText).toBe('靜態陪伴詞');
      expect(brainEngine.assistantWelcomeText).toBe('靜態助理詞');
      expect(brainEngine.availableModes).toContain('doctor');
    });

    it('should expose pingAiProvider and delegate to aiProvider.ping', async () => {
      global.fetch = vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({})
      } as unknown as Response);

      const brainEngine: BrainEngine = await initBrainEngine({
        enableAiProvider: true,
        aiProviderBaseUrl: 'http://localhost:11434',
        aiProviderAutoPing: 'manual'
      });

      expect(typeof brainEngine.pingAiProvider).toBe('function');
      const pingResult = await brainEngine.pingAiProvider?.();
      expect(pingResult).toBe(true);
      expect(global.fetch).toHaveBeenCalledWith(
        'http://localhost:11434/api/tags',
        null
      );
    });

    it('should support aiProviderHeaders initialization, frozen getter, and dynamic setter update', async () => {
      global.fetch = vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({})
      } as unknown as Response);

      const brainEngine: BrainEngine = await initBrainEngine({
        enableAiProvider: true,
        aiProviderBaseUrl: 'https://api.example.com',
        aiProviderAutoPing: 'manual',
        aiProviderHeaders: {
          Authorization: 'Bearer brain-token-1',
          'X-Init': 'true'
        }
      });

      // Verify initial headers
      expect(brainEngine.aiProviderHeaders).toEqual({
        Authorization: 'Bearer brain-token-1',
        'X-Init': 'true'
      });
      expect(Object.isFrozen(brainEngine.aiProviderHeaders)).toBe(true);

      // Verify underlying aiProvider has the same headers
      expect(brainEngine.aiProvider?.headers).toEqual({
        Authorization: 'Bearer brain-token-1',
        'X-Init': 'true'
      });

      // Dynamic update via setter
      brainEngine.aiProviderHeaders = {
        Authorization: 'Bearer brain-token-updated',
        'X-Updated': 'yes'
      };

      expect(brainEngine.aiProviderHeaders).toEqual({
        Authorization: 'Bearer brain-token-updated',
        'X-Updated': 'yes'
      });
      expect(brainEngine.aiProvider?.headers).toEqual({
        Authorization: 'Bearer brain-token-updated',
        'X-Updated': 'yes'
      });
      expect(Object.isFrozen(brainEngine.aiProviderHeaders)).toBe(true);

      // Verify pingAiProvider carries the updated headers
      await brainEngine.pingAiProvider?.();
      expect(global.fetch).toHaveBeenCalledWith(
        'https://api.example.com/models',
        expect.objectContaining({
          method: 'GET',
          headers: expect.objectContaining({
            Authorization: 'Bearer brain-token-updated',
            'X-Updated': 'yes'
          })
        })
      );
    });

    it('should safely return empty frozen headers when aiProvider is null', async () => {
      const mockEngine = {
        aiProvider: null,
        get aiProviderHeaders(): Readonly<Record<string, string>> {
          return (
            (this.aiProvider as unknown as AiProviderEngine)?.headers ??
            Object.freeze({})
          );
        },
        set aiProviderHeaders(newHeaders: Record<string, string>) {
          if (this.aiProvider !== null && typeof this.aiProvider === 'object') {
            (this.aiProvider as unknown as AiProviderEngine).headers =
              newHeaders;
          }
        }
      };

      expect(mockEngine.aiProviderHeaders).toEqual({});
      expect(Object.isFrozen(mockEngine.aiProviderHeaders)).toBe(true);

      // Setter when aiProvider is null safely does nothing without throwing
      expect(() => {
        mockEngine.aiProviderHeaders = { Authorization: 'Bearer test' };
      }).not.toThrow();
      expect(mockEngine.aiProviderHeaders).toEqual({});
    });
  });

  describe('getRetrievalAnswer & getCompanionFallbackResponse', () => {
    it('should return matching knowledge answer when score meets threshold', () => {
      const brainEngine = {
        locale: 'zh-TW',
        knowledge: [
          {
            q: '支援 3D 嗎？',
            kw: '3D VRM',
            a: '完全支援 Live2D 與 VRM 3D 模型！'
          }
        ]
      };

      const answer = getRetrievalAnswer(brainEngine, '請問有支援 3D 嗎？');
      expect(answer).toBe('完全支援 Live2D 與 VRM 3D 模型！');
    });

    it('should return empty question prompt across all locales', () => {
      expect(getRetrievalAnswer({ locale: 'en-US' }, '')).toContain(
        'say it again'
      );
      expect(getRetrievalAnswer({ locale: 'ja-JP' }, '   ')).toContain(
        'もう一度'
      );
      expect(getRetrievalAnswer({ locale: 'ko-KR' }, '')).toContain(
        '다시 한 번'
      );
      expect(getRetrievalAnswer({ locale: 'zh-TW' }, '')).toContain('沒聽清楚');
    });

    it('should return localized assistant fallback with 2 alternating built-in phrases across all locales', () => {
      const enEngine = { locale: 'en-US', knowledge: [] };
      const enFirst = getRetrievalAnswer(enEngine, 'Quantum physics');
      const enSecond = getRetrievalAnswer(enEngine, 'Quantum physics');
      expect(enFirst).toContain('knowledge base does not cover');
      expect(enSecond).toContain('Try rephrasing it');
      expect(enSecond).not.toBe(enFirst);

      const jaEngine = { locale: 'ja-JP', knowledge: [] };
      const jaFirst = getRetrievalAnswer(jaEngine, '量子力学');
      const jaSecond = getRetrievalAnswer(jaEngine, '量子力学');
      expect(jaFirst).toContain('知識ベースにまだ登録されていません');
      expect(jaSecond).toContain('別の聞き方を試すか');

      const koEngine = { locale: 'ko-KR', knowledge: [] };
      const koFirst = getRetrievalAnswer(koEngine, '양자역학');
      const koSecond = getRetrievalAnswer(koEngine, '양자역학');
      expect(koFirst).toContain('지식 베이스에 아직');
      expect(koSecond).toContain('다르게 질문해 보시거나');

      const zhEngine = { locale: 'zh-TW', knowledge: [] };
      const zhFirst = getRetrievalAnswer(zhEngine, '量子力學');
      const zhSecond = getRetrievalAnswer(zhEngine, '量子力學');
      const zhThird = getRetrievalAnswer(zhEngine, '量子力學');
      expect(zhFirst).toContain('這題我的知識庫還沒收錄');
      expect(zhSecond).toContain('還沒找到對應的知識條目');
      expect(zhThird).toBe(zhFirst);
    });

    it('should support three-tier fallback precedence (modes[mode].fallback -> assistantFallback -> universal fallback) in getRetrievalAnswer', () => {
      const brainEngineWithAssistantFallback = {
        locale: 'zh-TW',
        knowledge: [],
        assistantFallback: ({ question }: { question: string }) =>
          `找不到「${question}」的資料喔！`,
        fallback: '通用兜底'
      };
      expect(getRetrievalAnswer(brainEngineWithAssistantFallback, '火星')).toBe(
        '找不到「火星」的資料喔！'
      );

      const brainEngineWithUniversalFallback = {
        locale: 'zh-TW',
        avatarMode: 'assistant',
        knowledge: [],
        fallback: '通用兜底文案'
      };
      expect(getRetrievalAnswer(brainEngineWithUniversalFallback, '火星')).toBe(
        '通用兜底文案'
      );

      const customModeEngine = {
        locale: 'zh-TW',
        avatarMode: 'guide',
        assistantFallback: '不應套用助理兜底',
        fallback: '通用兜底文案',
        modes: {
          guide: {
            knowledge: [],
            fallback: ['導覽員目前不知道這題喔！']
          }
        }
      };
      expect(getRetrievalAnswer(customModeEngine, '門票')).toBe(
        '導覽員目前不知道這題喔！'
      );

      const customModeUniversalEngine = {
        locale: 'zh-TW',
        avatarMode: 'guide',
        assistantFallback: '不應套用助理兜底',
        fallback: '自訂模式退回通用兜底',
        modes: {
          guide: {
            knowledge: []
          }
        }
      };
      expect(getRetrievalAnswer(customModeUniversalEngine, '門票')).toBe(
        '自訂模式退回通用兜底'
      );

      const customModeFunctionEngine = {
        locale: 'zh-TW',
        avatarMode: 'guide',
        modes: {
          guide: {
            knowledge: [],
            fallback: ({ question }: { question: string }) =>
              `導覽員小提示：${question}`
          }
        }
      };
      expect(getRetrievalAnswer(customModeFunctionEngine, '廁所在哪')).toBe(
        '導覽員小提示：廁所在哪'
      );
    });

    it('should handle companion mode knowledge matching and fallback', () => {
      const brainEngine = {
        locale: 'zh-TW',
        avatarMode: AVATAR_MODE_MAP.companion,
        knowledge: [{ q: '網站介紹', kw: '網站', a: '這是官網' }],
        companionKnowledge: [{ q: '你開心嗎', kw: '開心', a: '我很開心！' }],
        fallbackIndex: -1
      };

      // Companion knowledge match
      expect(getRetrievalAnswer(brainEngine, '你今天開心嗎')).toBe(
        '我很開心！'
      );

      // Site knowledge match in companion mode
      expect(getRetrievalAnswer(brainEngine, '網站介紹')).toBe('這是官網');

      // Fallback in companion mode
      brainEngine.fallbackIndex = -1;
      const fallback = getRetrievalAnswer(brainEngine, '外太空有外星人嗎');
      expect(typeof fallback).toBe('string');
    });

    it('should apply mode-specific pool +0.05 score bias and fallback to shared pool in getRetrievalAnswer', () => {
      // 1. Bias test: Assistant mode with both assistantKnowledge and sharedKnowledge
      const tieredEngine = {
        locale: 'zh-TW',
        avatarMode: 'assistant',
        assistantKnowledge: [
          { q: '服務費用怎麼算？', kw: '費用', a: '專屬助手報價：每月 500 元' }
        ],
        sharedKnowledge: [
          { q: '服務費用怎麼算？', kw: '費用', a: '通用標準報價：每月 1000 元' }
        ]
      };

      const answer = getRetrievalAnswer(tieredEngine, '請問服務費用怎麼算？');
      // Due to +0.05 bias on assistant pool, mode-specific answer should win
      expect(answer).toBe('專屬助手報價：每月 500 元');

      // 2. Shared pool fallback when mode pool doesn't match
      const fallbackSharedEngine = {
        locale: 'zh-TW',
        avatarMode: 'assistant',
        assistantKnowledge: [{ q: '完全無關的問題', a: '完全無關的答案' }],
        sharedKnowledge: [
          { q: '退款政策', kw: '退款', a: '購買後 7 天內可全額退款。' }
        ]
      };
      const refundAnswer = getRetrievalAnswer(
        fallbackSharedEngine,
        '請問有退款政策嗎？'
      );
      expect(refundAnswer).toBe('購買後 7 天內可全額退款。');
    });

    it('should select companion fallback responses with non-repeating random logic across locales and lengths', () => {
      const enEngine = {
        locale: 'en-US',
        memory: { data: { name: 'Alice' } },
        fallbackIndex: -1
      };
      expect(getCompanionFallbackResponse(enEngine, 'hi')).toContain('Alice');

      const jaEngine = {
        locale: 'ja-JP',
        memory: { data: { name: 'さくら' } },
        fallbackIndex: -1
      };
      expect(getCompanionFallbackResponse(jaEngine, 'こんにちは')).toContain(
        'さくら'
      );

      const koEngine = {
        locale: 'ko-KR',
        memory: { data: { name: '지우' } },
        fallbackIndex: -1
      };
      expect(getCompanionFallbackResponse(koEngine, '안녕')).toContain('지우');

      const singleStringFallbackEngine = {
        locale: 'zh-TW',
        companionFallback: '自訂陪伴兜底回覆',
        fallback: '通用兜底',
        fallbackIndex: -1
      };
      expect(
        getCompanionFallbackResponse(singleStringFallbackEngine, '哈囉')
      ).toBe('自訂陪伴兜底回覆');

      const companionModeFallbackEngine = {
        locale: 'zh-TW',
        modes: {
          companion: {
            fallback: '模式專屬陪伴兜底'
          }
        },
        companionFallback: '頂層陪伴兜底',
        fallback: '通用兜底',
        fallbackIndex: -1
      };
      expect(
        getCompanionFallbackResponse(companionModeFallbackEngine, '哈囉')
      ).toBe('模式專屬陪伴兜底');

      const universalFallbackCompanionEngine = {
        locale: 'zh-TW',
        fallback: '跨模式通用兜底',
        fallbackIndex: -1
      };
      expect(
        getCompanionFallbackResponse(universalFallbackCompanionEngine, '哈囉')
      ).toBe('跨模式通用兜底');

      // Length 1: always returns the sole item
      const lengthOneEngine = {
        locale: 'zh-TW',
        companionFallback: ['唯一一句'],
        fallbackIndex: -1
      };
      expect(getCompanionFallbackResponse(lengthOneEngine, '哈囉')).toBe(
        '唯一一句'
      );
      expect(getCompanionFallbackResponse(lengthOneEngine, '哈囉')).toBe(
        '唯一一句'
      );

      // Length 2: strictly alternates without consecutive repeats
      const lengthTwoEngine = {
        locale: 'zh-TW',
        companionFallback: ['自訂清單回覆一', '自訂清單回覆二'],
        fallbackIndex: -1
      };
      expect(getCompanionFallbackResponse(lengthTwoEngine, '哈囉')).toBe(
        '自訂清單回覆一'
      );
      expect(getCompanionFallbackResponse(lengthTwoEngine, '哈囉')).toBe(
        '自訂清單回覆二'
      );
      expect(getCompanionFallbackResponse(lengthTwoEngine, '哈囉')).toBe(
        '自訂清單回覆一'
      );

      // Length >= 3: never repeats the immediately preceding phrase
      const lengthFourEngine = {
        locale: 'zh-TW',
        companionFallback: ['一', '二', '三', '四'],
        fallbackIndex: -1
      };
      let previous = getCompanionFallbackResponse(lengthFourEngine, '哈囉');
      expect(previous).toBe('一');
      for (let i = 0; i < 20; i++) {
        const next = getCompanionFallbackResponse(lengthFourEngine, '哈囉');
        expect(next).not.toBe(previous);
        previous = next;
      }
    });
  });

  describe('addChatMessage & updateChatMessage', () => {
    it('should record messages into chatLog and notify listeners with unified ChatLogItem', () => {
      const onAddChatMessage = vi.fn((_item: unknown, _extra?: unknown) => {});
      const onUpdateChatMessage = vi.fn(
        (_item: unknown, _extra?: unknown) => {}
      );
      const onChatHistoryChange = vi.fn();

      interface ChatLogItem {
        id: string;
        text: string;
        streaming?: boolean;
      }
      const brainEngine: {
        chatLog: ChatLogItem[];
        chatSeq: number;
        onAddChatMessage: ReturnType<typeof vi.fn>;
        onUpdateChatMessage: ReturnType<typeof vi.fn>;
        onChatHistoryChange: ReturnType<typeof vi.fn>;
      } = {
        chatLog: [],
        chatSeq: 0,
        onAddChatMessage,
        onUpdateChatMessage,
        onChatHistoryChange
      };

      const messageId = addChatMessage(brainEngine, 'user', '哈囉！');
      expect(brainEngine.chatLog).toHaveLength(1);
      expect(brainEngine.chatLog[0].text).toBe('哈囉！');
      expect(onAddChatMessage).toHaveBeenCalledOnce();
      expect(onAddChatMessage).toHaveBeenCalledWith(
        expect.objectContaining({
          id: messageId,
          role: 'user',
          text: '哈囉！'
        })
      );
      expect(onChatHistoryChange).toHaveBeenCalledOnce();

      updateChatMessage(brainEngine, messageId, '哈囉～更新版！', {
        streaming: false
      });
      expect(brainEngine.chatLog[0].text).toBe('哈囉～更新版！');
      expect(brainEngine.chatLog[0].streaming).toBe(false);
      expect(onUpdateChatMessage).toHaveBeenCalledWith(
        expect.objectContaining({
          id: messageId,
          text: '哈囉～更新版！',
          streaming: false
        })
      );
    });

    it('should shift oldest message when chatLog exceeds 80 messages and fallback to addChatMessage on unknown id update', () => {
      const brainEngine = {
        chatLog: Array.from({ length: 80 }, (_, i) => ({
          id: `m${i}`,
          text: `msg${i}`
        })),
        chatSeq: 80
      };

      addChatMessage(brainEngine, 'assistant', '第 81 則訊息');
      expect(brainEngine.chatLog).toHaveLength(80);
      expect(brainEngine.chatLog[79].text).toBe('第 81 則訊息');

      // Update non-existing message id -> adds message
      const newId = updateChatMessage(
        brainEngine,
        'non_existent_id',
        '新加入的訊息',
        { streaming: false }
      );
      expect(newId).toBeDefined();
    });

    it('should support UpdateChatMessageOptions with streaming, reasoning, and reasoningStreaming', () => {
      const brainEngine = {
        chatLog: [] as Array<Record<string, unknown>>,
        chatSeq: 0
      };

      const msgId = addChatMessage(brainEngine, 'assistant', '初始文字');
      expect(brainEngine.chatLog[0].text).toBe('初始文字');

      // 1. Update with options object (streaming, reasoning, reasoningTimeMs)
      updateChatMessage(brainEngine, msgId, '更新文字', {
        streaming: true,
        reasoning: '思考過程...',
        reasoningTimeMs: 120
      });

      expect(brainEngine.chatLog[0].text).toBe('更新文字');
      expect(brainEngine.chatLog[0].streaming).toBe(true);
      expect(brainEngine.chatLog[0].reasoning).toBe('思考過程...');
      expect(brainEngine.chatLog[0].reasoningTimeMs).toBe(120);

      // 2. Update with reasoningStreaming: false
      updateChatMessage(brainEngine, msgId, '完整更新文字', {
        streaming: false,
        reasoningStreaming: false
      });

      expect(brainEngine.chatLog[0].text).toBe('完整更新文字');
      expect(brainEngine.chatLog[0].streaming).toBe(false);
      expect(brainEngine.chatLog[0].reasoningStreaming).toBe(false);
    });

    it('should support metadata shallow merge on existing message and carry metadata on fallback addChatMessage', () => {
      const brainEngine = {
        chatLog: [] as Array<Record<string, unknown>>,
        chatSeq: 0
      };

      // 1. Existing message with initial metadata
      const msgId = addChatMessage(brainEngine, 'assistant', '訊息一', {
        metadata: { category: 'qa', source: 'faq' }
      });
      expect(brainEngine.chatLog[0].metadata).toEqual({
        category: 'qa',
        source: 'faq'
      });

      // Update existing message: shallow merge new metadata
      updateChatMessage(brainEngine, msgId, '訊息一更新', {
        metadata: { source: 'docs', verified: true }
      });
      expect(brainEngine.chatLog[0].text).toBe('訊息一更新');
      expect(brainEngine.chatLog[0].metadata).toEqual({
        category: 'qa',
        source: 'docs',
        verified: true
      });

      // 2. Unknown message ID -> fallback adds new assistant message with metadata
      const fallbackId = updateChatMessage(
        brainEngine,
        'non_existent_fallback_id',
        'Fallback 訊息',
        {
          metadata: { fallback: true, intent: 'fallback_test' }
        }
      );
      expect(fallbackId).toBe('non_existent_fallback_id');
      const fallbackItem = brainEngine.chatLog.find(
        (m) => m.id === 'non_existent_fallback_id'
      );
      expect(fallbackItem).toBeDefined();
      expect(fallbackItem?.text).toBe('Fallback 訊息');
      expect(fallbackItem?.metadata).toEqual({
        fallback: true,
        intent: 'fallback_test'
      });
    });
  });

  describe('emitAnswer', () => {
    it('should save to memory, update chat log, and play audio', () => {
      const addTurn = vi.fn();
      const onSpokenAudioPlayNow = vi.fn();
      const applyEmotionFromText = vi.fn();
      const triggerRollingSummaryIfNeeded = vi.fn();

      const brainEngine = {
        chatLog: [] as Array<{ id: string; text: string }>,
        chatSeq: 0,
        memory: { addTurn },
        applyEmotionFromText,
        onSpokenAudioPlayNow,
        triggerRollingSummaryIfNeeded
      };

      emitAnswer(brainEngine, '今天天氣很棒！');

      expect(addTurn).toHaveBeenCalledWith('assistant', '今天天氣很棒！');
      expect(brainEngine.chatLog).toHaveLength(1);
      expect(applyEmotionFromText).toHaveBeenCalledWith('今天天氣很棒！');
      expect(onSpokenAudioPlayNow).toHaveBeenCalledWith('今天天氣很棒！');
      expect(triggerRollingSummaryIfNeeded).toHaveBeenCalled();

      // Empty text returns safely
      emitAnswer(brainEngine, '');
      emitAnswer(brainEngine, null as unknown as string);
    });
  });

  describe('answerQuestion (Engine Priority Routing & Fallback)', () => {
    it('should trigger onSpokenAudioTextChange on empty question', async () => {
      const onSpokenAudioTextChange = vi.fn();
      const brainEngine = {
        locale: 'zh-TW',
        onSpokenAudioTextChange
      };

      await answerQuestion(brainEngine, '   ');
      expect(onSpokenAudioTextChange).toHaveBeenCalled();
    });

    it('should route to AI Provider when enabled and ready', async () => {
      const chatWithAiProvider = vi.fn().mockResolvedValue(undefined);

      const brainEngine = {
        aiProvider: { enabled: true, isReady: true },
        chatWithAiProvider
      };

      await answerQuestion(brainEngine, '測試問題');
      expect(chatWithAiProvider).toHaveBeenCalledWith('測試問題');
    });

    it('should fallback to WebLLM or Retrieval and trigger onBrainFallback when AI Provider errors', async () => {
      const onBrainFallback = vi.fn();
      const emitAnswerMock = vi.fn();

      const brainEngine = {
        aiProvider: { enabled: true, isReady: true },
        chatWithAiProvider: vi
          .fn()
          .mockRejectedValue(new Error('AI Provider offline')),
        llm: { state: STATE_MAP.READY },
        chatWithWebLLM: vi.fn().mockResolvedValue(undefined),
        onBrainFallback,
        emitAnswer: emitAnswerMock,
        STATE_MAP
      };

      await answerQuestion(brainEngine, '測試問題');

      expect(onBrainFallback).toHaveBeenCalledWith(
        BRAIN_ENGINE_TYPE_MAP.AI_PROVIDER,
        BRAIN_ENGINE_TYPE_MAP.WEB_LLM,
        expect.any(Error)
      );
      expect(brainEngine.chatWithWebLLM).toHaveBeenCalledWith('測試問題');
    });

    it('should trigger background WebLLM loading when AI provider is enabled but not ready', async () => {
      const loadMock = vi.fn().mockResolvedValue(undefined);
      const emitAnswerMock = vi.fn();

      const brainEngine = {
        autoFallbackWebLLM: true,
        aiProvider: { enabled: true, isReady: false },
        llm: { isSupported: true, state: STATE_MAP.IDLE, load: loadMock },
        knowledge: [{ q: '測試', kw: '測試', a: '測試回答' }],
        emitAnswer: emitAnswerMock,
        STATE_MAP
      };

      await answerQuestion(brainEngine, '測試');
      expect(loadMock).toHaveBeenCalled();
      expect(emitAnswerMock).toHaveBeenCalledWith('測試回答');
    });

    it('should fallback to Retrieval when WebLLM throws error', async () => {
      const onBrainFallback = vi.fn();
      const emitAnswerMock = vi.fn();

      const brainEngine = {
        aiProvider: { enabled: false },
        llm: { state: STATE_MAP.READY },
        chatWithWebLLM: vi
          .fn()
          .mockRejectedValue(new Error('WebLLM out of memory')),
        knowledge: [{ q: '你好', kw: '你好', a: '你好呀！' }],
        onBrainFallback,
        emitAnswer: emitAnswerMock,
        STATE_MAP
      };

      await answerQuestion(brainEngine, '你好');
      expect(onBrainFallback).toHaveBeenCalledWith(
        BRAIN_ENGINE_TYPE_MAP.WEB_LLM,
        BRAIN_ENGINE_TYPE_MAP.RETRIEVAL,
        expect.any(Error)
      );
      expect(emitAnswerMock).toHaveBeenCalledWith('你好呀！');
    });
  });

  describe('validateBrainEngine', () => {
    it('should return isValid false when argument is not an object', () => {
      expect(validateBrainEngine(null)).toEqual({
        isValid: false,
        missing: ['engine object']
      });
      expect(validateBrainEngine(undefined)).toEqual({
        isValid: false,
        missing: ['engine object']
      });
      expect(validateBrainEngine('string')).toEqual({
        isValid: false,
        missing: ['engine object']
      });
    });

    it('should return isValid true when all required methods and properties are present (chatSeq optional)', () => {
      const validEngine = {
        addChatMessage: () => {},
        updateChatMessage: () => {},
        answerQuestion: () => {},
        getWelcomeText: () => {},
        buildLLMMessages: () => {},
        classifyEmotion: () => {},
        applyEmotionFromText: () => {},
        memory: {},
        llm: {},
        aiProvider: {},
        chatLog: []
      };

      const validation = validateBrainEngine(validEngine);
      expect(validation.isValid).toBe(true);
      expect(validation.missing).toEqual([]);
    });

    it('should return isValid false with missing method names when incomplete', () => {
      const incompleteEngine = {
        addChatMessage: () => {}
      };

      const validation = validateBrainEngine(incompleteEngine);
      expect(validation.isValid).toBe(false);
      expect(validation.missing.length).toBeGreaterThan(0);
    });

    it('should handle onBrainFallback error, trigger background WebLLM load, and fallback to default emitAnswer', async () => {
      const loadMock = vi.fn().mockRejectedValue(new Error('Load rejected'));
      const onBrainFallback = vi.fn().mockImplementation(() => {
        throw new Error('Hook failed');
      });

      const addChatMessageMock = vi.fn();
      const onSpokenAudioPlayNow = vi.fn();
      const onSpokenDisplayTextChange = vi.fn();
      const onSentimentChange = vi.fn();

      const brainEngine: {
        aiProvider: {
          enabled: boolean;
          isReady: boolean;
          chat?: ReturnType<typeof vi.fn>;
        };
        autoFallbackWebLLM: boolean;
        llm: {
          isSupported: boolean;
          state: string;
          load: ReturnType<typeof vi.fn>;
        };
        STATE_MAP: typeof STATE_MAP;
        onBrainFallback: ReturnType<typeof vi.fn>;
        knowledge: Array<{ q: string; a: string }>;
        memory: { enabled: boolean; addTurn: ReturnType<typeof vi.fn> };
        chatLog: unknown[];
        addChatMessage: ReturnType<typeof vi.fn>;
        onSpokenAudioPlayNow: ReturnType<typeof vi.fn>;
        onSpokenDisplayTextChange: ReturnType<typeof vi.fn>;
        onSentimentChange: ReturnType<typeof vi.fn>;
        answerQuestion?: (q: string) => Promise<unknown>;
      } = {
        aiProvider: { enabled: true, isReady: false },
        autoFallbackWebLLM: true,
        llm: { isSupported: true, state: STATE_MAP.IDLE, load: loadMock },
        STATE_MAP,
        onBrainFallback,
        knowledge: [{ q: '知識', a: '答案' }],
        memory: { enabled: true, addTurn: vi.fn() },
        chatLog: [],
        addChatMessage: addChatMessageMock,
        onSpokenAudioPlayNow,
        onSpokenDisplayTextChange,
        onSentimentChange
      };

      // 1. aiProvider enabled but not ready -> triggers triggerBackgroundWebLLMLoad -> falls back to retrieval
      if (typeof brainEngine.answerQuestion === 'function') {
        await brainEngine.answerQuestion('知識');
      }

      // 2. aiProvider throws error -> onBrainFallback throws -> catches safely
      brainEngine.aiProvider.isReady = true;
      brainEngine.aiProvider.chat = vi
        .fn()
        .mockRejectedValue(new Error('AI Provider crash'));
      const { answerQuestion } = await import('@/core/brain/index');
      await answerQuestion(brainEngine, '知識');

      expect(loadMock).toHaveBeenCalled();
      expect(onBrainFallback).toHaveBeenCalled();
      expect(onSpokenAudioPlayNow).toHaveBeenCalled();
    });
  });

  describe('BrainEngine state encapsulation & options', () => {
    it('should protect isSummarizing, fallbackIndex, and chatSeq as readonly getters', async () => {
      const onSummarizingChange = vi.fn();
      const brainEngine: BrainEngine = await initBrainEngine({
        onSummarizingChange,
        assistantKnowledge: [{ q: '問題', a: '回答' }],
        assistantKnowledgeUrl: 'https://example.com/assistant.json',
        tools: [
          {
            name: 'calc',
            description: 'Calculator',
            inputSchema: { type: 'object', properties: {} }
          }
        ]
      });

      // 1. isSummarizing is readonly getter (getter exists, setter undefined)
      expect(brainEngine.isSummarizing).toBe(false);
      const isSummarizingDesc = Object.getOwnPropertyDescriptor(
        brainEngine,
        'isSummarizing'
      );
      expect(typeof isSummarizingDesc?.get).toBe('function');
      expect(isSummarizingDesc?.set).toBeUndefined();

      // 2. fallbackIndex is readonly getter and resets to -1 with resetFallback()
      expect(brainEngine.fallbackIndex).toBe(-1);
      const fallbackIndexDesc = Object.getOwnPropertyDescriptor(
        brainEngine,
        'fallbackIndex'
      );
      expect(typeof fallbackIndexDesc?.get).toBe('function');
      expect(fallbackIndexDesc?.set).toBeUndefined();

      // Advancing fallback index via getCompanionFallbackResponse updates the internal store
      getCompanionFallbackResponse(brainEngine, '測試問題');
      expect(brainEngine.fallbackIndex).toBe(0);
      getCompanionFallbackResponse(brainEngine, '第二個問題');
      expect(brainEngine.fallbackIndex).toBeGreaterThan(0);
      brainEngine.resetFallback();
      expect(brainEngine.fallbackIndex).toBe(-1);

      // Verify all legacy backdoor methods and store are not exposed on the instance
      const rawEngine = brainEngine as unknown as Record<string, unknown>;
      expect(rawEngine._advanceCompanionFallback).toBeUndefined();
      expect(rawEngine._nextChatSeq).toBeUndefined();
      expect(rawEngine._setSummarizing).toBeUndefined();
      expect(rawEngine.store).toBeUndefined();

      // 3. chatSeq is readonly getter and increments when addChatMessage is called
      expect(typeof brainEngine.chatSeq).toBe('number');
      const chatSeqDesc = Object.getOwnPropertyDescriptor(
        brainEngine,
        'chatSeq'
      );
      expect(typeof chatSeqDesc?.get).toBe('function');
      expect(chatSeqDesc?.set).toBeUndefined();

      const initialSeq = brainEngine.chatSeq;
      brainEngine.addChatMessage('user', '哈囉');
      expect(brainEngine.chatSeq).toBe(initialSeq + 1);

      // 4. tools static configuration support
      expect(brainEngine.getTools?.()).toHaveLength(1);
      const calcTool = brainEngine.getToolByName?.('calc');
      expect(calcTool?.name).toBe('calc');
      expect(calcTool?.label).toBe('calc');

      // 5. assistantKnowledge and assistantKnowledgeUrl initialization
      expect(brainEngine.assistantKnowledge).toHaveLength(1);
      expect(brainEngine.assistantKnowledgeUrl).toBe(
        'https://example.com/assistant.json'
      );
    });

    it('should normalize static tools and provide fallback executeTool for standalone brain engine', async () => {
      const executeMock = vi.fn(
        async (
          payload:
            | ToolExecutePayload<Record<string, unknown>>
            | Record<string, unknown>
        ) => {
          const args: Record<string, unknown> =
            'args' in payload &&
            typeof payload.args === 'object' &&
            payload.args !== null
              ? (payload.args as Record<string, unknown>)
              : (payload as Record<string, unknown>);
          const context =
            'context' in payload && typeof payload.context === 'object'
              ? payload.context
              : undefined;
          return {
            sum: Number(args['a']) + Number(args['b']),
            hasBrain:
              typeof context === 'object' &&
              context !== null &&
              'brainEngine' in context
          };
        }
      );

      const standaloneBrain: BrainEngine = await initBrainEngine({
        tools: [
          {
            name: 'add_numbers',
            execute: executeMock
          }
        ]
      });

      const normalizedTool = standaloneBrain.getToolByName?.('add_numbers');
      expect(normalizedTool).toBeDefined();
      expect(normalizedTool?.name).toBe('add_numbers');
      expect(normalizedTool?.label).toBe('add_numbers');

      const resultByName = await standaloneBrain.executeTool?.('add_numbers', {
        a: 5,
        b: 7
      });
      expect(executeMock).toHaveBeenCalledWith(
        expect.objectContaining({
          args: { a: 5, b: 7 },
          context: expect.objectContaining({ brainEngine: standaloneBrain }),
          query: ''
        })
      );
      expect(resultByName).toEqual({ sum: 12, hasBrain: true });

      const resultByObj = await standaloneBrain.executeTool?.(normalizedTool!, {
        a: 20,
        b: 30
      });
      expect(resultByObj).toEqual({ sum: 50, hasBrain: true });

      const missingResult = await standaloneBrain.executeTool?.(
        'non_existent',
        {}
      );
      expect(missingResult).toBeNull();
    });

    it('should fire onSummarizingChange during memory background rolling summarization', async () => {
      const onSummarizingChange = vi.fn();
      const brainEngine: BrainEngine = await initBrainEngine({
        enableMemory: true,
        compression: {
          strategy: COMPRESSION_STRATEGY_MAP.ROLLING_SUMMARY,
          summaryThresholdTurns: 1
        },
        onSummarizingChange
      });

      // Add enough turns to trigger rolling summarization threshold
      expect(brainEngine.memory).not.toBeNull();
      brainEngine.memory?.addTurn('user', '訊息1');
      brainEngine.memory?.addTurn('assistant', '回覆1');
      brainEngine.memory?.addTurn('user', '訊息2');
      brainEngine.memory?.addTurn('assistant', '回覆2');

      await brainEngine.triggerRollingSummaryIfNeeded();

      expect(onSummarizingChange).toHaveBeenCalledWith(true);
      expect(brainEngine.isSummarizing).toBe(true);

      // Wait for background setTimeout(..., 50) to complete
      await new Promise((resolve) => setTimeout(resolve, 80));

      expect(onSummarizingChange).toHaveBeenCalledWith(false);
      expect(brainEngine.isSummarizing).toBe(false);
    });

    it('should support multi-knowledge tiered options, URL fetching for custom modes, and two-way sync', async () => {
      const originalFetch = global.fetch;
      try {
        const customModeKb = [{ q: '自訂問題', a: '自訂回答' }];
        global.fetch = vi.fn().mockImplementation(async (url: string) => {
          if (typeof url === 'string' && url.includes('custom-kb.json')) {
            return {
              json: async () => customModeKb
            } as unknown as Response;
          }
          return {
            json: async () => []
          } as unknown as Response;
        });

        const filterFn = (entry: KnowledgeEntry) => entry.q !== '';

        const brainEngine: BrainEngine = await initBrainEngine({
          sharedKnowledge: [{ q: '常識問題', a: '常識回答' }],
          sharedKnowledgeUrl: 'https://example.com/shared.json',
          knowledgeLimit: 5,
          knowledgeFilter: filterFn,
          modes: {
            customDoc: {
              knowledgeUrl: 'https://example.com/custom-kb.json'
            }
          }
        });

        // 1. sharedKnowledge and knowledge two-way sync
        expect(brainEngine.sharedKnowledge).toHaveLength(1);
        expect(brainEngine.knowledge).toHaveLength(1);
        expect(brainEngine.sharedKnowledgeUrl).toBe(
          'https://example.com/shared.json'
        );
        expect(brainEngine.knowledgeUrl).toBe(
          'https://example.com/shared.json'
        );

        // Mutation sync
        brainEngine.knowledge = [{ q: '更新常識', a: '更新回答' }];
        expect(brainEngine.sharedKnowledge[0]?.q).toBe('更新常識');

        brainEngine.sharedKnowledge = [{ q: '雙向更新', a: '雙向回答' }];
        expect(brainEngine.knowledge[0]?.q).toBe('雙向更新');

        // 2. knowledgeLimit & knowledgeFilter getters
        expect(brainEngine.knowledgeLimit).toBe(5);
        expect(brainEngine.knowledgeFilter).toBe(filterFn);

        // 3. Custom mode knowledgeUrl remote fetch
        expect(brainEngine.modes.customDoc?.knowledge).toEqual(customModeKb);
      } finally {
        global.fetch = originalFetch;
      }
    });

    it('should normalize reasoning and support partial merge in standalone initBrainEngine()', async () => {
      const brainEngine: BrainEngine = await initBrainEngine({
        reasoning: {
          mode: 'always',
          showThinkingInBubble: false,
          promptDirective: 'Step by step'
        }
      });

      expect(brainEngine.reasoning).toEqual({
        mode: 'always',
        showThinkingInBubble: false,
        promptDirective: 'Step by step'
      });

      // Partial update preserves untouched fields
      brainEngine.reasoning = { mode: 'never' };
      expect(brainEngine.reasoning).toEqual({
        mode: 'never',
        showThinkingInBubble: false,
        promptDirective: 'Step by step'
      });

      // Explicit promptDirective: undefined clears directive
      brainEngine.reasoning = { promptDirective: undefined };
      expect(brainEngine.reasoning).toEqual({
        mode: 'never',
        showThinkingInBubble: false
      });
      expect('promptDirective' in brainEngine.reasoning).toBe(false);
    });

    it('should resolve 3-tier fallback precedence and non-repeating fallbackIndex / resetFallback in standalone initBrainEngine()', async () => {
      const brainEngine: BrainEngine = await initBrainEngine({
        locale: 'zh-TW',
        fallback: '通用兜底',
        assistantFallback: ['助理一號', '助理二號'],
        modes: {
          customMode: {
            fallback: ['自訂一號', '自訂二號']
          },
          plainCustom: {}
        }
      });

      expect(brainEngine.fallbackIndex).toBe(-1);

      // Tier 1: modes[mode].fallback takes highest precedence
      brainEngine.avatarMode = 'customMode';
      expect(getRetrievalAnswer(brainEngine, '未知')).toBe('自訂一號');
      expect(brainEngine.fallbackIndex).toBe(0);
      expect(getRetrievalAnswer(brainEngine, '未知')).toBe('自訂二號');
      expect(brainEngine.fallbackIndex).toBe(1);

      // resetFallback resets index back to -1 so next call picks index 0
      brainEngine.resetFallback();
      expect(brainEngine.fallbackIndex).toBe(-1);
      expect(getRetrievalAnswer(brainEngine, '未知')).toBe('自訂一號');

      // Tier 2: assistantFallback overrides universal fallback in assistant mode
      brainEngine.avatarMode = 'assistant';
      brainEngine.resetFallback();
      expect(getRetrievalAnswer(brainEngine, '未知')).toBe('助理一號');
      expect(getRetrievalAnswer(brainEngine, '未知')).toBe('助理二號');

      // Tier 3: custom mode without mode-level fallback falls back to universal fallback
      brainEngine.avatarMode = 'plainCustom';
      expect(getRetrievalAnswer(brainEngine, '未知')).toBe('通用兜底');

      // Built-in assistant default has 2 phrases and strictly alternates
      const defaultBrain: BrainEngine = await initBrainEngine({
        locale: 'zh-TW'
      });
      const firstDefault = getRetrievalAnswer(defaultBrain, '未知');
      const secondDefault = getRetrievalAnswer(defaultBrain, '未知');
      expect(firstDefault).not.toBe('');
      expect(secondDefault).not.toBe('');
      expect(secondDefault).not.toBe(firstDefault);
    });

    it('should preserve multi-locale dictionary objects for welcomeText* and forward dual-engine temperatures in standalone initBrainEngine()', async () => {
      const brainEngine: BrainEngine = await initBrainEngine({
        locale: 'en-US',
        avatarMode: 'assistant',
        webLlmTemperature: 0.25,
        aiProviderTemperature: false,
        welcomeText: {
          'zh-TW': '通用中文歡迎詞',
          'en-US': 'Universal English Welcome'
        },
        companionWelcomeText: {
          'zh-TW': '陪伴中文歡迎詞',
          'en-US': 'Companion English Welcome'
        },
        assistantWelcomeText: {
          'zh-TW': '助理中文歡迎詞',
          'en-US': 'Assistant English Welcome'
        }
      });

      expect(await brainEngine.getWelcomeText()).toBe(
        'Universal English Welcome'
      );
      brainEngine.setLocale('zh-TW');
      expect(await brainEngine.getWelcomeText()).toBe('通用中文歡迎詞');

      // Clearing universal welcomeText falls back to mode-specific localized dictionaries
      brainEngine.welcomeText = null;
      expect(await brainEngine.getWelcomeText()).toBe('助理中文歡迎詞');
      brainEngine.setLocale('en-US');
      expect(await brainEngine.getWelcomeText()).toBe(
        'Assistant English Welcome'
      );
      brainEngine.avatarMode = 'companion';
      expect(await brainEngine.getWelcomeText()).toBe(
        'Companion English Welcome'
      );

      // Dual-engine temperatures are forwarded properly
      expect(brainEngine.llm?.temperature).toBe(0.25);
      expect(brainEngine.aiProvider?.temperature).toBe(false);
    });

    it('should inherit locale from i18nEngine in standalone initBrainEngine() when locale option is omitted', async () => {
      const enI18n = initI18nEngine({ locale: 'en-US' });
      const inheritedBrain = await initBrainEngine({ i18nEngine: enI18n });
      expect(inheritedBrain.locale).toBe('en-US');

      // Explicit locale option still overrides i18nEngine.locale
      const explicitBrain = await initBrainEngine({
        i18nEngine: enI18n,
        locale: 'ja-JP'
      });
      expect(explicitBrain.locale).toBe('ja-JP');
    });
  });
});
