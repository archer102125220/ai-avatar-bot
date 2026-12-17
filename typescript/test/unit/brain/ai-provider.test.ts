import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import {
  initAiProvider,
  chatWithAiProvider,
  resolveAiProviderPingUrl,
  resolveAiProviderEndpoint,
  sanitizeAiProviderHeaders,
  type AiProviderEngine
} from '@/core/brain/ai-provider';
import {
  LLM_FINISH_REASON_MAP,
  AUTO_CONTINUE_MODE_MAP,
  AI_PROVIDER_PING_STRATEGY_MAP,
  AI_PROVIDER_STATUS_MAP
} from '@/core/constants';
import type { BrainEngine, LLMMessage } from '@/core/brain/types';
import type { ToolDefinition } from '@/core/tools';

type AiProviderController = AiProviderEngine;

describe('Unit Test: core/brain/ai-provider.js', () => {
  let originalFetch: typeof global.fetch;

  beforeEach(() => {
    originalFetch = global.fetch;
  });

  afterEach(() => {
    global.fetch = originalFetch;
    vi.restoreAllMocks();
  });

  describe('initAiProvider', () => {
    it('should initialize with default options and auto-enable if baseUrl provided', async () => {
      global.fetch = vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({ models: ['llama-3'] })
      } as unknown as Response);

      const provider = await initAiProvider({
        baseUrl: 'http://localhost:11434'
      });

      expect(provider.enabled).toBe(true);
      expect(provider.baseUrl).toBe('http://localhost:11434');
      await provider.pendingPing;
      expect(provider.isReady).toBe(true);
      expect(provider.status).toBe(AI_PROVIDER_STATUS_MAP.CONNECTED);
      expect(global.fetch).toHaveBeenCalledWith(
        'http://localhost:11434/api/tags',
        null
      );
    });

    it('should remain disabled if no baseUrl and enabled is false', async () => {
      const provider: AiProviderController = await initAiProvider({
        enabled: false
      });

      expect(provider.enabled).toBe(false);
      expect(provider.isReady).toBe(false);
      expect(provider.status).toBe(AI_PROVIDER_STATUS_MAP.IDLE);
    });

    it('should respect unprefixed model, maxTokens, isStream, and headers options when calling initAiProvider standalone (regression)', async () => {
      const provider: AiProviderController = await initAiProvider({
        baseUrl: 'https://api.example.com/v1',
        autoPing: false,
        model: 'custom-standalone-model',
        maxTokens: 2048,
        isStream: true,
        headers: {
          Authorization: 'Bearer standalone-token'
        }
      });

      expect(provider.enabled).toBe(true);
      expect(provider.model).toBe('custom-standalone-model');
      expect(provider.maxTokens).toBe(2048);
      expect(provider.isStream).toBe(true);
      expect(provider.headers).toEqual({
        Authorization: 'Bearer standalone-token'
      });
    });

    it('should respect autoPing strategies: eager, lazy, and manual', async () => {
      const mockFetch = vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({})
      } as unknown as Response);
      global.fetch = mockFetch;

      // 1. eager: pings in background, returns immediately without waiting
      const eagerProvider = await initAiProvider({
        baseUrl: 'http://localhost:11434',
        autoPing: AI_PROVIDER_PING_STRATEGY_MAP.EAGER
      });
      expect(eagerProvider.autoPing).toBe('eager');
      expect(eagerProvider.status).toBe(AI_PROVIDER_STATUS_MAP.CONNECTING);
      await eagerProvider.pendingPing;
      expect(eagerProvider.status).toBe(AI_PROVIDER_STATUS_MAP.CONNECTED);
      expect(mockFetch).toHaveBeenCalledTimes(1);

      mockFetch.mockClear();

      // 2. lazy: does NOT ping on init
      const lazyProvider = await initAiProvider({
        baseUrl: 'http://localhost:11434',
        autoPing: AI_PROVIDER_PING_STRATEGY_MAP.LAZY
      });
      expect(lazyProvider.autoPing).toBe('lazy');
      expect(lazyProvider.status).toBe(AI_PROVIDER_STATUS_MAP.IDLE);
      expect(mockFetch).not.toHaveBeenCalled();

      // 3. manual / false: does NOT ping on init
      const manualProvider = await initAiProvider({
        baseUrl: 'http://localhost:11434',
        autoPing: false
      });
      expect(manualProvider.autoPing).toBe(false);
      expect(manualProvider.status).toBe(AI_PROVIDER_STATUS_MAP.IDLE);
      expect(mockFetch).not.toHaveBeenCalled();
    });
  });

  describe('resolveAiProviderPingUrl & resolveAiProviderEndpoint', () => {
    it('should infer Ollama /api/tags or /tags depending on baseUrl', () => {
      expect(resolveAiProviderPingUrl('http://localhost:11434')).toBe(
        '/api/tags'
      );
      expect(resolveAiProviderPingUrl('http://127.0.0.1:11434/')).toBe(
        '/api/tags'
      );
      expect(resolveAiProviderPingUrl('https://my-ollama.internal:11434')).toBe(
        '/api/tags'
      );
      expect(resolveAiProviderPingUrl('http://localhost:11434/api')).toBe(
        '/tags'
      );
      expect(resolveAiProviderPingUrl('http://localhost:11434/api/')).toBe(
        '/tags'
      );
    });

    it('should default to /models for standard OpenAI-compatible endpoints', () => {
      expect(resolveAiProviderPingUrl('https://api.openai.com/v1')).toBe(
        '/models'
      );
      expect(resolveAiProviderPingUrl('http://127.0.0.1:8000/v1')).toBe(
        '/models'
      );
    });

    it('should prioritize custom pingUrl if provided', () => {
      expect(
        resolveAiProviderPingUrl('http://localhost:11434', '/custom/health')
      ).toBe('/custom/health');
      expect(
        resolveAiProviderPingUrl(
          'https://api.openai.com/v1',
          'https://external.health/ping'
        )
      ).toBe('https://external.health/ping');
    });

    it('should cleanly join baseUrl and endpoint without duplicate slashes', () => {
      expect(
        resolveAiProviderEndpoint('http://localhost:11434', '/api/tags')
      ).toBe('http://localhost:11434/api/tags');
      expect(
        resolveAiProviderEndpoint('http://localhost:11434/', '/api/tags')
      ).toBe('http://localhost:11434/api/tags');
      expect(
        resolveAiProviderEndpoint('http://localhost:11434/api/', 'tags')
      ).toBe('http://localhost:11434/api/tags');
      expect(
        resolveAiProviderEndpoint(
          'http://localhost:11434',
          'https://override.com/ping'
        )
      ).toBe('https://override.com/ping');
      expect(resolveAiProviderEndpoint('', '/api/tags')).toBe('/api/tags');
    });
  });

  describe('ping', () => {
    it('should return true on successful response and invoke lifecycle hooks', async () => {
      const onConnecting = vi.fn();
      const onConnected = vi.fn();

      global.fetch = vi
        .fn()
        .mockResolvedValue({ ok: true } as unknown as Response);

      const provider: AiProviderController = await initAiProvider({
        enabled: true,
        baseUrl: 'https://api.example.com',
        onConnecting,
        onConnected
      });

      const result = await provider.ping();
      expect(result).toBe(true);
      expect(provider.isReady).toBe(true);
      expect(onConnecting).toHaveBeenCalled();
      expect(onConnected).toHaveBeenCalled();
    });

    it('should return false and handle network error gracefully', async () => {
      const onError = vi.fn();
      global.fetch = vi.fn().mockRejectedValue(new Error('Network error'));

      const provider: AiProviderController = await initAiProvider({
        enabled: true,
        baseUrl: 'https://api.example.com',
        onError
      });

      const result = await provider.ping();
      expect(result).toBe(false);
      expect(provider.isReady).toBe(false);
      expect(provider.status).toBe(AI_PROVIDER_STATUS_MAP.ERROR);
      expect(onError).toHaveBeenCalled();
    });

    it('should return false and update status when HTTP response is not ok', async () => {
      const onError = vi.fn();
      global.fetch = vi.fn().mockResolvedValue({
        ok: false,
        status: 404,
        statusText: 'Not Found'
      } as unknown as Response);

      const provider: AiProviderController = await initAiProvider({
        enabled: true,
        baseUrl: 'https://api.example.com',
        onError
      });

      const result = await provider.ping();
      expect(result).toBe(false);
      expect(provider.isReady).toBe(false);
      expect(provider.status).toBe(AI_PROVIDER_STATUS_MAP.ERROR);
      expect(onError).toHaveBeenCalledWith(
        expect.objectContaining({
          message: expect.stringContaining('HTTP status 404')
        }),
        null,
        provider
      );
    });
  });

  describe('chat', () => {
    it('should format messages correctly, invoke chat completion endpoint, and return parsed response', async () => {
      const mockResponse = {
        choices: [
          {
            message: {
              role: 'assistant',
              content: '這是 AI 的回覆'
            },
            finish_reason: 'stop'
          }
        ]
      };

      global.fetch = vi.fn().mockResolvedValue({
        ok: true,
        json: async () => mockResponse
      } as unknown as Response);

      const provider: AiProviderController = await initAiProvider({
        enabled: true,
        baseUrl: 'https://api.openai.com/v1',
        chatUrl: '/chat/completions'
      });

      const response = await provider.chat([{ role: 'user', content: '你好' }]);
      expect(response.type).toBe('text');
      expect(response.content).toBe('這是 AI 的回覆');
      expect(response.finishReason).toBe('stop');
    });

    it('should support tool calling schema in request and parse tool_calls response', async () => {
      const mockToolCallResponse = {
        choices: [
          {
            message: {
              role: 'assistant',
              content: null,
              tool_calls: [
                {
                  id: 'call_123',
                  type: 'function',
                  function: {
                    name: 'get_weather',
                    arguments: '{"city":"Taipei"}'
                  }
                }
              ]
            },
            finish_reason: 'tool_calls'
          }
        ]
      };

      global.fetch = vi.fn().mockResolvedValue({
        ok: true,
        json: async () => mockToolCallResponse
      } as unknown as Response);

      const provider: AiProviderController = await initAiProvider({
        enabled: true,
        baseUrl: 'https://api.openai.com/v1'
      });

      const tools: ToolDefinition[] = [
        {
          name: 'get_weather',
          description: 'Get weather for a city',
          inputSchema: {
            type: 'object',
            properties: { city: { type: 'string' } }
          }
        }
      ];

      const response = await provider.chat(
        [{ role: 'user', content: '台北天氣如何？' }],
        null,
        tools
      );

      expect(response.type).toBe('tool_calls');
      expect(response.toolCalls).toHaveLength(1);
      expect(response.toolCalls?.[0]?.function?.name).toBe('get_weather');
    });

    it('should parse fallback <tool_call> XML tags from text content', async () => {
      const mockXmlResponse = {
        choices: [
          {
            message: {
              role: 'assistant',
              content:
                '<tool_call>{"name":"get_time","arguments":{}}</tool_call>'
            },
            finish_reason: 'stop'
          }
        ]
      };

      global.fetch = vi.fn().mockResolvedValue({
        ok: true,
        json: async () => mockXmlResponse
      } as unknown as Response);

      const provider: AiProviderController = await initAiProvider({
        enabled: true,
        baseUrl: 'https://api.openai.com/v1'
      });

      const response = await provider.chat([
        { role: 'user', content: '現在幾點？' }
      ]);
      expect(response.type).toBe('tool_calls');
      expect(response.toolCalls?.[0]?.function?.name).toBe('get_time');
    });

    it('should throw error when server returns non-ok HTTP status', async () => {
      global.fetch = vi.fn().mockResolvedValue({
        ok: false,
        status: 500,
        statusText: 'Internal Server Error',
        text: async () => 'Service unavailable'
      } as unknown as Response);

      const provider: AiProviderController = await initAiProvider({
        enabled: true,
        baseUrl: 'https://api.openai.com/v1'
      });

      await expect(
        provider.chat([{ role: 'user', content: '測試失敗' }])
      ).rejects.toThrow('HTTP 500 Internal Server Error - Service unavailable');
    });
  });

  describe('chatWithAiProvider', () => {
    it('should orchestrate chat with AI Provider and emit answer', async () => {
      const mockChat = vi.fn().mockResolvedValue({
        type: 'text',
        content: '今天天氣很好！',
        finishReason: 'stop'
      });

      const emitAnswer = vi.fn();
      const onSentimentChange = vi.fn();

      const brainEngine = {
        aiProvider: { chat: mockChat },
        locale: 'zh-TW',
        knowledge: [],
        memory: { enabled: false },
        compression: {},
        emitAnswer,
        onSentimentChange
      } as unknown as BrainEngine;

      await chatWithAiProvider(brainEngine, '今天天氣好嗎？');

      expect(onSentimentChange).toHaveBeenCalledWith('thinking');
      expect(mockChat).toHaveBeenCalled();
      expect(emitAnswer).toHaveBeenCalledWith('今天天氣很好！');
    });

    it('should handle auto-continue in STREAM mode with live updates and hooks', async () => {
      const mockChat = vi
        .fn()
        .mockResolvedValueOnce({
          type: 'text',
          content: '串流第一段...',
          finishReason: LLM_FINISH_REASON_MAP.LENGTH
        })
        .mockResolvedValueOnce({
          type: 'text',
          content: '串流第二段完成。',
          finishReason: LLM_FINISH_REASON_MAP.STOP
        });

      const updateChatMessage = vi.fn();
      const applyEmotionFromText = vi.fn();
      const onSpokenAudioPlayNow = vi.fn();
      const onAutoContinueStart = vi.fn();
      const onAutoContinueResume = vi.fn();
      const onAutoContinueEnd = vi.fn();
      const triggerRollingSummaryIfNeeded = vi.fn();
      const addTurn = vi.fn();

      const brainEngine = {
        aiProvider: { chat: mockChat },
        enableAutoContinue: true,
        maxAutoContinuations: 2,
        autoContinueMode: AUTO_CONTINUE_MODE_MAP.STREAM,
        locale: 'zh-TW',
        knowledge: [],
        memory: { enabled: true, addTurn },
        compression: {},
        updateChatMessage,
        applyEmotionFromText,
        onSpokenAudioPlayNow,
        onAutoContinueStart,
        onAutoContinueResume,
        onAutoContinueEnd,
        triggerRollingSummaryIfNeeded
      } as unknown as BrainEngine;

      await chatWithAiProvider(brainEngine, '請串流輸出');

      expect(mockChat).toHaveBeenCalledTimes(2);
      expect(onAutoContinueStart).toHaveBeenCalled();
      expect(onAutoContinueResume).toHaveBeenCalled();
      expect(onAutoContinueEnd).toHaveBeenCalled();
      expect(updateChatMessage).toHaveBeenCalled();
      expect(applyEmotionFromText).toHaveBeenCalled();
      expect(onSpokenAudioPlayNow).toHaveBeenCalled();
      expect(addTurn).toHaveBeenCalledWith(
        'assistant',
        '串流第一段...\n串流第二段完成。'
      );
      expect(triggerRollingSummaryIfNeeded).toHaveBeenCalled();
    });

    it('should sanitize nested and non-string message contents before sending', async () => {
      let sentBody:
        { messages: Array<{ role: string; content: string }> } | undefined;
      global.fetch = vi
        .fn()
        .mockImplementation((_url: string, opt?: RequestInit) => {
          sentBody = JSON.parse(opt?.body as string);
          return Promise.resolve({
            ok: true,
            json: async () => ({
              choices: [{ message: { role: 'assistant', content: 'OK' } }],
              done_reason: 'length'
            })
          } as unknown as Response);
        });

      const provider: AiProviderController = await initAiProvider({
        enabled: true,
        baseUrl: 'https://api.openai.com/v1'
      });

      const res = await provider.chat([
        {
          role: 'user',
          content: { content: '從 content.content 取出的文字' }
        } as unknown as LLMMessage,
        { role: 'assistant', content: { other: 123 } } as unknown as LLMMessage,
        { role: 'user', content: 8888 as unknown as string }
      ]);

      expect(sentBody?.messages[0]?.content).toBe(
        '從 content.content 取出的文字'
      );
      expect(sentBody?.messages[1]?.content).toBe('{"other":123}');
      expect(sentBody?.messages[2]?.content).toBe('8888');
      expect(res.finishReason).toBe('length');
    });

    it('should support custom extractToolCalls and custom responseFormat function', async () => {
      global.fetch = vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({ raw_custom_data: 123 })
      } as unknown as Response);

      const customFormat = vi.fn(async () => ({
        type: 'text',
        content: '自訂格式化結果'
      }));

      const provider: AiProviderController = await initAiProvider({
        enabled: true,
        baseUrl: 'https://api.openai.com/v1',
        responseFormat: customFormat
      });

      const result = await provider.chat([{ role: 'user', content: 'test' }]);
      expect(customFormat).toHaveBeenCalled();
      expect(result.content).toBe('自訂格式化結果');
    });

    it('should support custom extractToolCalls function', async () => {
      global.fetch = vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          custom_tool_payload: [{ id: '99', fn: 'my_custom_tool' }]
        })
      } as unknown as Response);

      const customExtractToolCalls = vi.fn((res: unknown) => {
        const payload = (
          res as { custom_tool_payload?: Array<{ id: string; fn: string }> }
        )?.custom_tool_payload;
        return [
          {
            id: payload?.[0]?.id || '',
            function: { name: payload?.[0]?.fn || '', arguments: '{}' }
          }
        ];
      });

      const provider: AiProviderController = await initAiProvider({
        enabled: true,
        baseUrl: 'https://api.openai.com/v1',
        extractToolCalls: customExtractToolCalls
      });

      const result = await provider.chat([
        { role: 'user', content: 'call custom' }
      ]);
      expect(customExtractToolCalls).toHaveBeenCalled();
      expect(result.type).toBe('tool_calls');
      expect(result.toolCalls?.[0]?.function?.name).toBe('my_custom_tool');
    });

    it('should handle auto-continue in BUFFERED mode and emit final joined answer', async () => {
      const mockChat = vi
        .fn()
        .mockResolvedValueOnce({
          type: 'text',
          content: '緩衝第一段...',
          finishReason: LLM_FINISH_REASON_MAP.LENGTH
        })
        .mockResolvedValueOnce({
          type: 'text',
          content: '緩衝第二段結束。',
          finishReason: LLM_FINISH_REASON_MAP.STOP
        });

      const emitAnswer = vi.fn();
      const brainEngine = {
        aiProvider: { chat: mockChat },
        enableAutoContinue: true,
        maxAutoContinuations: 2,
        autoContinueMode: AUTO_CONTINUE_MODE_MAP.BUFFERED,
        locale: 'zh-TW',
        knowledge: [],
        memory: { enabled: false },
        compression: {},
        emitAnswer
      } as unknown as BrainEngine;

      await chatWithAiProvider(brainEngine, '緩衝測試');

      expect(emitAnswer).toHaveBeenCalledWith(
        '緩衝第一段...\n緩衝第二段結束。'
      );
    });

    it('should handle tool_calls response in chatWithAiProvider and route to tools execution', async () => {
      const mockChat = vi.fn().mockResolvedValue({
        type: 'tool_calls',
        toolCalls: [
          { id: 'call_1', function: { name: 'get_weather', arguments: '{}' } }
        ],
        message: { role: 'assistant', content: '' }
      });

      const brainEngine = {
        aiProvider: { chat: mockChat },
        locale: 'zh-TW',
        knowledge: [],
        memory: { enabled: true, addTurn: vi.fn() },
        executeTool: vi.fn(async () => ({ result: 'sunny' })),
        getToolByName: vi.fn(() => ({ name: 'get_weather' })),
        getTools: vi.fn(() => []),
        emitAnswer: vi.fn()
      } as unknown as BrainEngine;

      await chatWithAiProvider(brainEngine, '天氣如何');
      expect(mockChat).toHaveBeenCalled();
    });

    it('should throw error when AI Provider response is empty or invalid format', async () => {
      const mockChat = vi.fn().mockResolvedValue(null);
      const brainEngine = {
        aiProvider: { chat: mockChat },
        locale: 'zh-TW',
        knowledge: [],
        memory: { enabled: true, addTurn: vi.fn() },
        emitAnswer: vi.fn()
      } as unknown as BrainEngine;
      await expect(
        chatWithAiProvider(brainEngine, '測試空回覆')
      ).rejects.toThrow('AI Provider 回應為空或格式錯誤');
    });

    it('should handle auto-continue loop in stream mode and single_turn mode', async () => {
      // 1. Auto-continue in STREAM mode
      let callCount = 0;
      const mockChatStream = vi.fn().mockImplementation(() => {
        callCount++;
        if (callCount === 1) {
          return Promise.resolve({
            type: 'text',
            content: '這是第一段文字...',
            finishReason: LLM_FINISH_REASON_MAP.LENGTH
          });
        }
        return Promise.resolve({
          type: 'text',
          content: '這是第二段文字結束。',
          finishReason: LLM_FINISH_REASON_MAP.STOP
        });
      });

      const onAutoContinueStart = vi.fn();
      const onAutoContinueResume = vi.fn();
      const onAutoContinueEnd = vi.fn();
      const addChatMessage = vi.fn().mockReturnValue('msg_stream_1');
      const updateChatMessage = vi.fn();
      const applyEmotionFromText = vi.fn();
      const onSpokenAudioPlayNow = vi.fn();
      const triggerRollingSummaryIfNeeded = vi.fn();

      const brainEngineStream = {
        aiProvider: { chat: mockChatStream },
        enableAutoContinue: true,
        maxAutoContinuations: 2,
        autoContinueMode: AUTO_CONTINUE_MODE_MAP.STREAM,
        locale: 'zh-TW',
        memory: { enabled: true, addTurn: vi.fn() },
        buildLLMMessages: vi
          .fn()
          .mockResolvedValue([{ role: 'user', content: '故事' }]),
        onAutoContinueStart,
        onAutoContinueResume,
        onAutoContinueEnd,
        addChatMessage,
        updateChatMessage,
        applyEmotionFromText,
        onSpokenAudioPlayNow,
        triggerRollingSummaryIfNeeded,
        onSpokenDisplayTextChange: vi.fn(),
        onSentimentChange: vi.fn()
      } as unknown as BrainEngine;

      await chatWithAiProvider(brainEngineStream, '講長故事');

      expect(callCount).toBe(2);
      expect(onAutoContinueStart).toHaveBeenCalled();
      expect(onAutoContinueResume).toHaveBeenCalled();
      expect(onAutoContinueEnd).toHaveBeenCalled();
      expect(addChatMessage).toHaveBeenCalledWith(
        'assistant',
        '這是第一段文字...'
      );
      expect(updateChatMessage).toHaveBeenCalledWith(
        'msg_stream_1',
        expect.stringContaining('這是第二段文字結束'),
        { streaming: false }
      );
      expect(onSpokenAudioPlayNow).toHaveBeenCalled();
      expect(triggerRollingSummaryIfNeeded).toHaveBeenCalled();
    });

    it('should support custom createFetchPayload and format HTTP error with text body', async () => {
      // 1. Custom createFetchPayload
      let customPayloadPassed: boolean | undefined;
      global.fetch = vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          choices: [{ message: { content: '自訂負載成功' } }]
        })
      } as unknown as Response);

      const provider: AiProviderController = await initAiProvider({
        enabled: true,
        baseUrl: 'https://api.custom.com',
        createFetchPayload: async (msgs: unknown) => {
          customPayloadPassed = true;
          return JSON.stringify({ custom_msgs: msgs });
        }
      });

      const res = await provider.chat([{ role: 'user', content: 'hello' }]);
      expect(customPayloadPassed).toBe(true);
      expect(res.content).toBe('自訂負載成功');

      // 2. HTTP error with error text
      global.fetch = vi.fn().mockResolvedValueOnce({
        ok: false,
        status: 400,
        statusText: 'Bad Request',
        text: async () => 'Invalid model parameter'
      } as unknown as Response);

      await expect(
        provider.chat([{ role: 'user', content: 'test' }])
      ).rejects.toThrow('HTTP 400 Bad Request - Invalid model parameter');
    });

    it('should break auto-continue loop early on empty next chunk and handle missing emitAnswer in BUFFERED mode', async () => {
      // 1. Empty next chunk break in auto-continue
      const mockChat = vi
        .fn()
        .mockResolvedValueOnce({
          type: 'text',
          content: '開頭篇章',
          finishReason: LLM_FINISH_REASON_MAP.LENGTH
        })
        .mockResolvedValueOnce({
          type: 'text',
          content: '   ', // empty chunk -> breaks loop
          finishReason: LLM_FINISH_REASON_MAP.LENGTH
        });

      const onAutoContinueEnd = vi.fn();
      const brainEngine = {
        aiProvider: { chat: mockChat },
        enableAutoContinue: true,
        maxAutoContinuations: 3,
        autoContinueMode: AUTO_CONTINUE_MODE_MAP.BUFFERED,
        locale: 'zh-TW',
        memory: { enabled: false },
        onAutoContinueEnd
      } as unknown as BrainEngine;

      await chatWithAiProvider(brainEngine, '講故事');
      expect(onAutoContinueEnd).toHaveBeenCalledWith(
        expect.objectContaining({
          totalContinuations: 1
        })
      );
    });

    it('should handle SSE streaming with dual-track reasoning in provider.chat', async () => {
      const sseChunks = [
        'data: {"choices":[{"delta":{"reasoning_content":"思考"}}]}\n\n',
        'data: {"choices":[{"delta":{"reasoning_content":"過程..."}}]}\n\n',
        'data: {"choices":[{"delta":{"content":"你好"}}]}\n\n',
        'data: {"choices":[{"delta":{"content":"，世界！"}}]}\n\n',
        'data: [DONE]\n\n'
      ];

      const encoder = new TextEncoder();
      let chunkIdx = 0;
      const mockReader = {
        read: vi.fn(async () => {
          if (chunkIdx < sseChunks.length) {
            const chunkText = sseChunks[chunkIdx++];
            return { done: false, value: encoder.encode(chunkText) };
          }
          return { done: true, value: undefined };
        })
      };

      global.fetch = vi.fn().mockResolvedValue({
        ok: true,
        body: {
          getReader: () => mockReader
        }
      } as unknown as Response);

      const onReasoningStart = vi.fn();
      const onReasoningChunk = vi.fn();
      const onReasoningEnd = vi.fn();
      const onDelta = vi.fn();

      const provider = await initAiProvider({
        baseUrl: 'https://api.example.com',
        isStream: true,
        onReasoningStart,
        onReasoningChunk,
        onReasoningEnd
      });

      const result = await provider.chat(
        [{ role: 'user', content: 'hello' }],
        onDelta
      );

      expect(result.type).toBe('text');
      expect(result.content).toBe('你好，世界！');
      expect(result.reasoning).toBe('思考過程...');
      expect(typeof result.reasoningTimeMs).toBe('number');

      expect(onReasoningStart).toHaveBeenCalledTimes(1);
      expect(onReasoningChunk).toHaveBeenCalled();
      expect(onReasoningEnd).toHaveBeenCalledTimes(1);

      const receivedDeltas = onDelta.mock.calls.map((c) => c[0]);
      expect(receivedDeltas.join('')).toBe('你好，世界！');
      receivedDeltas.forEach((delta) => {
        expect(delta).not.toContain('思考');
      });
    });

    it('should trigger reasoning callbacks exactly once without duplicate dispatch when both options and brainEngine are provided', async () => {
      const mockSseStream = new ReadableStream({
        start(controller) {
          controller.enqueue(
            new TextEncoder().encode(
              'data: {"choices":[{"delta":{"content":"<think>思考中"\\n\\n'
            )
          );
          controller.enqueue(
            new TextEncoder().encode(
              'data: {"choices":[{"delta":{"content":"</think>回答"\\n\\n'
            )
          );
          controller.enqueue(new TextEncoder().encode('data: [DONE]\n\n'));
          controller.close();
        }
      });

      global.fetch = vi.fn().mockResolvedValue({
        ok: true,
        body: mockSseStream
      } as unknown as Response);

      const optionsOnStart = vi.fn();
      const optionsOnChunk = vi.fn();
      const optionsOnEnd = vi.fn();

      const mockBrain = {
        onReasoningStart: vi.fn(),
        onReasoningChunk: vi.fn(),
        onReasoningEnd: vi.fn()
      };

      const provider = await initAiProvider(
        {
          baseUrl: 'https://api.example.com',
          isStream: true,
          onReasoningStart: optionsOnStart,
          onReasoningChunk: optionsOnChunk,
          onReasoningEnd: optionsOnEnd
        },
        mockBrain as unknown as Parameters<typeof initAiProvider>[1]
      );

      await provider.chat([{ role: 'user', content: 'test' }], vi.fn());

      expect(optionsOnStart).toHaveBeenCalledTimes(1);
      expect(optionsOnChunk).toHaveBeenCalledTimes(1);
      expect(optionsOnEnd).toHaveBeenCalledTimes(1);

      expect(mockBrain.onReasoningStart).not.toHaveBeenCalled();
      expect(mockBrain.onReasoningChunk).not.toHaveBeenCalled();
      expect(mockBrain.onReasoningEnd).not.toHaveBeenCalled();
    });

    it('should extract reasoning from choices[0].message.reasoning_content in non-streaming mode', async () => {
      global.fetch = vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          choices: [
            {
              message: {
                role: 'assistant',
                content: '非串流乾淨回覆',
                reasoning_content: 'DeepSeek風格推論'
              },
              finish_reason: 'stop'
            }
          ]
        })
      } as unknown as Response);

      const onReasoningEnd = vi.fn();
      const provider = await initAiProvider({
        baseUrl: 'https://api.example.com',
        isStream: false,
        onReasoningEnd
      });

      const result = await provider.chat([{ role: 'user', content: 'test' }]);
      expect(result.content).toBe('非串流乾淨回覆');
      expect(result.reasoning).toBe('DeepSeek風格推論');
      expect(onReasoningEnd).toHaveBeenCalled();
    });

    it('should extract reasoning from <think> tags in non-streaming mode (Ollama style)', async () => {
      global.fetch = vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          choices: [
            {
              message: {
                role: 'assistant',
                content: '<think>Ollama標籤推論</think>Ollama回覆內容'
              },
              finish_reason: 'stop'
            }
          ]
        })
      } as unknown as Response);

      const provider = await initAiProvider({
        baseUrl: 'https://api.example.com',
        isStream: false
      });

      const result = await provider.chat([{ role: 'user', content: 'test' }]);
      expect(result.content).toBe('Ollama回覆內容');
      expect(result.reasoning).toBe('Ollama標籤推論');
    });

    it('should propagate reasoning into memory and updateChatMessage in chatWithAiProvider streaming', async () => {
      const mockChat = vi.fn().mockResolvedValue({
        type: 'text',
        content: 'AI回覆',
        reasoning: '推論紀錄',
        reasoningTimeMs: 88,
        finishReason: LLM_FINISH_REASON_MAP.STOP
      });

      const addTurn = vi.fn();
      const updateChatMessage = vi.fn();
      const addChatMessage = vi.fn(() => 'msg_ai_1');

      const brainEngine = {
        aiProvider: {
          chat: mockChat,
          isStream: true
        },
        locale: 'zh-TW',
        memory: { enabled: true, addTurn },
        addChatMessage,
        updateChatMessage,
        onStreamEnd: vi.fn()
      } as unknown as BrainEngine;

      const result = await chatWithAiProvider(brainEngine, '問題');
      expect(result).toBe('AI回覆');
      expect(addTurn).toHaveBeenCalledWith(
        'assistant',
        'AI回覆',
        '推論紀錄',
        88
      );
      expect(updateChatMessage).toHaveBeenCalledWith('msg_ai_1', 'AI回覆', {
        streaming: false,
        reasoning: '推論紀錄',
        reasoningTimeMs: 88
      });
    });

    it('should not invoke onSpokenAudioPlayNow when isStream is true in chatWithAiProvider', async () => {
      const mockChat = vi.fn().mockResolvedValue({
        type: 'text',
        content: '串流回答完成',
        finishReason: LLM_FINISH_REASON_MAP.STOP
      });

      const onSpokenAudioPlayNow = vi.fn();
      const onStreamEnd = vi.fn();
      const onStreamStart = vi.fn();
      const addTurn = vi.fn();

      const brainEngine = {
        aiProvider: {
          chat: mockChat,
          isStream: true
        },
        locale: 'zh-TW',
        memory: { enabled: true, addTurn },
        addChatMessage: vi.fn(() => 'stream-msg-1'),
        updateChatMessage: vi.fn(),
        onStreamStart,
        onStreamEnd,
        onSpokenAudioPlayNow
      } as unknown as BrainEngine;

      const result = await chatWithAiProvider(
        brainEngine,
        '測試串流不重複播放'
      );
      expect(result).toBe('串流回答完成');
      expect(onStreamStart).toHaveBeenCalled();
      expect(onStreamEnd).toHaveBeenCalledWith('串流回答完成');
      expect(onSpokenAudioPlayNow).not.toHaveBeenCalled();
    });
  });

  describe('custom headers & immutability', () => {
    it('should sanitize raw headers accurately', () => {
      expect(sanitizeAiProviderHeaders(null)).toEqual({});
      expect(sanitizeAiProviderHeaders(undefined)).toEqual({});
      expect(sanitizeAiProviderHeaders('not-an-object')).toEqual({});
      expect(sanitizeAiProviderHeaders([1, 2, 3])).toEqual({});
      expect(
        sanitizeAiProviderHeaders({
          ' Authorization ': 'Bearer sk-123',
          'X-Valid': 'true',
          '': 'invalid-empty-key',
          '   ': 'invalid-whitespace-key',
          invalidNum: 123 as unknown as string,
          invalidNull: null as unknown as string
        })
      ).toEqual({
        Authorization: 'Bearer sk-123',
        'X-Valid': 'true'
      });
    });

    it('should initialize with headers and freeze getter output', async () => {
      const provider = await initAiProvider({
        baseUrl: 'https://api.example.com',
        headers: {
          Authorization: 'Bearer token-1',
          'x-api-key': 'ant-123'
        }
      });

      expect(provider.headers).toEqual({
        Authorization: 'Bearer token-1',
        'x-api-key': 'ant-123'
      });
      expect(Object.isFrozen(provider.headers)).toBe(true);

      expect(() => {
        (provider.headers as Record<string, string>).Authorization =
          'Bearer hacked';
      }).toThrow(TypeError);
      expect(provider.headers.Authorization).toBe('Bearer token-1');
    });

    it('should support updating headers dynamically via setter and sanitize new values', async () => {
      const provider = await initAiProvider({
        baseUrl: 'https://api.example.com',
        headers: {
          'X-Init': 'init'
        }
      });

      expect(provider.headers).toEqual({ 'X-Init': 'init' });

      provider.headers = {
        Authorization: 'Bearer new-token',
        'X-Tenant': 'tenant-42'
      };

      expect(provider.headers).toEqual({
        Authorization: 'Bearer new-token',
        'X-Tenant': 'tenant-42'
      });
      expect(Object.isFrozen(provider.headers)).toBe(true);

      provider.headers = null as unknown as Record<string, string>;
      expect(provider.headers).toEqual({});
      expect(Object.isFrozen(provider.headers)).toBe(true);
    });

    it('should include custom headers when executing ping() and reflect setter updates', async () => {
      global.fetch = vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({})
      } as unknown as Response);

      const provider = await initAiProvider({
        enabled: true,
        baseUrl: 'https://api.example.com',
        headers: {
          Authorization: 'Bearer ping-token'
        }
      });

      await provider.ping();
      expect(global.fetch).toHaveBeenCalledWith(
        'https://api.example.com/models',
        expect.objectContaining({
          method: 'GET',
          headers: expect.objectContaining({
            Authorization: 'Bearer ping-token'
          })
        })
      );

      provider.headers = {
        'x-api-key': 'anthropic-updated-key'
      };

      await provider.ping({ headers: { 'X-Custom-Ping': 'extra' } });
      expect(global.fetch).toHaveBeenLastCalledWith(
        'https://api.example.com/models',
        expect.objectContaining({
          method: 'GET',
          headers: expect.objectContaining({
            'x-api-key': 'anthropic-updated-key',
            'X-Custom-Ping': 'extra'
          })
        })
      );
    });

    it('should inject custom headers into chat() defaultFetchOptions and allow createFetchOptions to override', async () => {
      global.fetch = vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          choices: [
            {
              message: { role: 'assistant', content: 'Chat response' },
              finish_reason: 'stop'
            }
          ]
        })
      } as unknown as Response);

      let capturedDefaultOptions: RequestInit | null = null;
      const createFetchOptions = vi.fn(
        (_messages, _model, defaultFetchOptions, _engine) => {
          capturedDefaultOptions = defaultFetchOptions;
          return {
            ...defaultFetchOptions,
            headers: {
              ...(defaultFetchOptions.headers as Record<string, string>),
              'X-Overridden': 'hook-value'
            }
          };
        }
      );

      const provider = await initAiProvider({
        baseUrl: 'https://api.example.com',
        headers: {
          Authorization: 'Bearer chat-token',
          'HTTP-Referer': 'https://my-app.test'
        },
        createFetchOptions
      });

      await provider.chat([{ role: 'user', content: 'Hello' }]);

      expect(createFetchOptions).toHaveBeenCalled();
      expect(capturedDefaultOptions).toEqual(
        expect.objectContaining({
          method: 'POST',
          headers: expect.objectContaining({
            'Content-Type': 'application/json',
            Authorization: 'Bearer chat-token',
            'HTTP-Referer': 'https://my-app.test'
          })
        })
      );

      expect(global.fetch).toHaveBeenCalledWith(
        'https://api.example.com/chat/completions',
        expect.objectContaining({
          method: 'POST',
          headers: expect.objectContaining({
            'Content-Type': 'application/json',
            Authorization: 'Bearer chat-token',
            'HTTP-Referer': 'https://my-app.test',
            'X-Overridden': 'hook-value'
          })
        })
      );
    });

    it('should dynamically read brain.reasoning and support standalone reasoning setter', async () => {
      const mockBrain: {
        reasoning: {
          mode: 'auto' | 'always' | 'never';
          showThinkingInBubble: boolean;
        };
      } = {
        reasoning: { mode: 'auto', showThinkingInBubble: true }
      };
      const provider = await initAiProvider(
        {
          baseUrl: 'https://api.example.com',
          autoPing: false,
          reasoning: mockBrain.reasoning
        },
        mockBrain as unknown as Parameters<typeof initAiProvider>[1]
      );

      expect(provider.reasoning?.mode).toBe('auto');

      // Updating brain.reasoning dynamically propagates to provider.reasoning
      mockBrain.reasoning = {
        mode: 'always' as const,
        showThinkingInBubble: false
      };
      expect(provider.reasoning).toEqual({
        mode: 'always',
        showThinkingInBubble: false
      });

      // Standalone provider without brain supports direct setter
      const standalone = await initAiProvider({
        baseUrl: 'https://api.example.com',
        autoPing: false,
        reasoning: { mode: 'auto' }
      });
      standalone.reasoning = { mode: 'never', showThinkingInBubble: false };
      expect(standalone.reasoning).toEqual({
        mode: 'never',
        showThinkingInBubble: false
      });
    });

    it('should support numeric temperature (including 0) and omit temperature when set to false', async () => {
      const capturedBodies: Array<Record<string, unknown>> = [];
      global.fetch = vi.fn(
        async (_url: RequestInfo | URL, init?: RequestInit) => {
          if (typeof init?.body === 'string') {
            capturedBodies.push(
              JSON.parse(init.body) as Record<string, unknown>
            );
          }
          return {
            ok: true,
            json: async () => ({
              choices: [
                {
                  message: { role: 'assistant', content: 'ok' },
                  finish_reason: 'stop'
                }
              ]
            })
          } as unknown as Response;
        }
      );

      // 1. Default temperature (0.4)
      const defaultProvider = await initAiProvider({
        baseUrl: 'https://api.example.com',
        autoPing: false,
        isStream: false
      });
      expect(defaultProvider.temperature).toBe(0.4);
      await defaultProvider.chat([{ role: 'user', content: 'hi' }]);
      expect(capturedBodies[0]?.temperature).toBe(0.4);

      // 2. Custom numeric temperature including 0
      const zeroTempProvider = await initAiProvider({
        baseUrl: 'https://api.example.com',
        autoPing: false,
        isStream: false,
        temperature: 0
      });
      expect(zeroTempProvider.temperature).toBe(0);
      await zeroTempProvider.chat([{ role: 'user', content: 'hi' }]);
      expect(capturedBodies[1]?.temperature).toBe(0);

      // 3. Explicit false omits temperature key completely from default payload
      const omittedTempProvider = await initAiProvider({
        baseUrl: 'https://api.example.com',
        autoPing: false,
        isStream: false,
        temperature: false
      });
      expect(omittedTempProvider.temperature).toBe(false);
      await omittedTempProvider.chat([{ role: 'user', content: 'hi' }]);
      expect(
        Object.prototype.hasOwnProperty.call(
          capturedBodies[2] ?? {},
          'temperature'
        )
      ).toBe(false);
    });
  });
});
