import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  initMemory,
  createDefaultMemoryData,
  migrateMemoryData,
  triggerRollingSummaryIfNeeded
} from '@/core/brain/memory';
import {
  createBrainStore,
  registerBrainStore
} from '@/core/brain/internal-store';
import {
  CURRENT_MEMORY_VERSION,
  CURRENT_MODE_MEMORY_VERSION,
  DEFAULT_ISOLATE_MODE_HISTORY,
  DEFAULT_MEMORY_KEY,
  DEFAULT_MAX_HISTORY_TURNS,
  MEMORY_CLEAR_TARGET_MAP,
  COMPRESSION_STRATEGY_MAP,
  STATE_MAP
} from '@/core/constants';
import type {
  MemoryInstance,
  MemoryData,
  BrainEngine,
  MemoryAdapter
} from '@core';

type MemoryEngine = MemoryInstance;

describe('Brain Memory Subsystem (Deep Branch Coverage)', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  describe('createDefaultMemoryData & migrateMemoryData', () => {
    it('should generate pristine default memory data', () => {
      const data = createDefaultMemoryData();
      expect(data.version).toBe(CURRENT_MEMORY_VERSION);
      expect(data.name).toBe('');
      expect(data.visits).toBe(0);
      expect(data.history).toEqual([]);
      expect(data.metadata).toEqual({});
    });

    it('should safely migrate null, undefined, or old v0 data structures', () => {
      expect(migrateMemoryData(null)).toEqual(createDefaultMemoryData());
      expect(migrateMemoryData(undefined)).toEqual(createDefaultMemoryData());

      const v0Data = {
        name: 'Bob',
        visits: 3,
        last: 123456,
        lastSummarizedTurnIndex: 2,
        metadata: { role: 'admin' },
        summary: '先前摘要',
        history: [
          null,
          'invalid item',
          { role: 'user', content: 'hello' },
          { role: 'assistant', text: 'hi there' },
          { role: 'assistant', content: { text: 'rich object' } },
          { role: 'user', content: { nested: 'data' } },
          { role: 'assistant', content: 999 },
          { role: 'unknown_role', content: 'fallback assistant' },
          {
            role: 'assistant',
            content: 'thoughtful answer',
            reasoning: 'step 1, step 2',
            reasoningTimeMs: 1420
          },
          {
            role: 'assistant',
            content: 'answer with invalid reasoning types',
            reasoning: 123,
            reasoningTimeMs: 'invalid-ms'
          }
        ]
      };

      const migrated = migrateMemoryData(v0Data);
      expect(migrated.version).toBe(1);
      expect(migrated.name).toBe('Bob');
      expect(migrated.visits).toBe(3);
      expect(migrated.last).toBe(123456);
      expect(migrated.lastSummarizedTurnIndex).toBe(2);
      expect(migrated.metadata).toEqual({ role: 'admin' });
      expect(migrated.summary).toBe('先前摘要');
      expect(migrated.history.length).toBe(8);
      expect(migrated.history[0].content).toBe('hello');
      expect(migrated.history[1].content).toBe('hi there');
      expect(migrated.history[2].content).toBe('rich object');
      expect(migrated.history[3].content).toBe('{"nested":"data"}');
      expect(migrated.history[4].content).toBe('999');
      expect(migrated.history[5].role).toBe('assistant');
      expect(migrated.history[6].content).toBe('thoughtful answer');
      expect(migrated.history[6].reasoning).toBe('step 1, step 2');
      expect(migrated.history[6].reasoningTimeMs).toBe(1420);
      expect(migrated.history[7].content).toBe(
        'answer with invalid reasoning types'
      );
      expect(migrated.history[7].reasoning).toBeUndefined();
      expect(migrated.history[7].reasoningTimeMs).toBeUndefined();
    });

    it('should sanitize invalid property types in migrateMemoryData', () => {
      const corruptedData = {
        version: 1,
        name: 12345, // invalid type
        visits: 'five', // invalid type
        last: null, // invalid type
        history: 'not an array', // invalid type
        summary: {}, // invalid type
        lastSummarizedTurnIndex: NaN, // invalid type
        metadata: 'not an object' // invalid type
      };

      const sanitized = migrateMemoryData(corruptedData);
      expect(sanitized.name).toBe('');
      expect(sanitized.visits).toBe(0);
      expect(sanitized.last).toBe(0);
      expect(sanitized.history).toEqual([]);
      expect(sanitized.summary).toBe('');
      expect(sanitized.lastSummarizedTurnIndex).toBe(0);
      expect(sanitized.metadata).toEqual({});
    });
  });

  describe('initMemory operations and adapters', () => {
    it('should auto-enable memory when avatarMode is companion', () => {
      const memory: MemoryEngine = initMemory({
        avatarMode: 'companion',
        enableMemory: undefined,
        memoryKey: ''
      });
      expect(memory.enabled).toBe(true);
      expect(memory.key).toBe(DEFAULT_MEMORY_KEY);
      expect(memory.maxHistoryTurns).toBe(DEFAULT_MAX_HISTORY_TURNS);
    });

    it('should stay disabled when enableMemory is false and ignore operations', () => {
      const memory: MemoryEngine = initMemory({
        enableMemory: false,
        maxHistoryTurns: -5
      });

      expect(memory.enabled).toBe(false);
      expect(memory.maxHistoryTurns).toBe(DEFAULT_MAX_HISTORY_TURNS);

      memory.load();
      memory.save();
      memory.addTurn('user', 'test message');
      memory.captureName('我叫小明');
      memory.setMetadata({ key: 'val' });

      expect(memory.data.history).toEqual([]);
      expect(memory.data.name).toBe('');
    });

    it('should load and save through custom adapter and support versioning/metadata', () => {
      const customStorage: Record<string, MemoryData> = {};
      const customAdapter: MemoryAdapter = {
        load: vi.fn((k: string) => customStorage[k] ?? null),
        save: vi.fn((k: string, d: MemoryData) => {
          customStorage[k] = d;
        }),
        clear: vi.fn((k: string) => {
          delete customStorage[k];
        })
      };

      const memory: MemoryEngine = initMemory({
        memoryKey: 'custom_key',
        enableMemory: true,
        memoryAdapter: customAdapter
      });

      expect(memory.getVersion()).toBe(CURRENT_MEMORY_VERSION);
      expect(memory.getMetadata()).toEqual({});

      // setMetadata with object
      memory.setMetadata({ tag: 'vip' });
      expect(memory.getMetadata()).toEqual({ tag: 'vip' });

      // setMetadata with updater function returning valid object
      memory.setMetadata((prev: Record<string, unknown>) => ({
        ...prev,
        score: 100
      }));
      expect(memory.getMetadata()).toEqual({ tag: 'vip', score: 100 });

      // setMetadata with updater function returning invalid
      memory.setMetadata(
        (() => null) as unknown as Parameters<typeof memory.setMetadata>[0]
      );
      expect(memory.getMetadata()).toEqual({ tag: 'vip', score: 100 });

      // captureName variations
      memory.captureName('你好，我叫小華！');
      expect(memory.data.name).toBe('小華');

      memory.captureName('我是大明，很高興見到你');
      expect(memory.data.name).toBe('大明');

      memory.captureName('叫我阿強');
      expect(memory.data.name).toBe('阿強');

      // negative captureName filters
      memory.captureName('我是誰呀？');
      expect(memory.data.name).toBe('阿強'); // unchanged

      memory.captureName('我叫什麼名字呢');
      expect(memory.data.name).toBe('阿強'); // unchanged

      memory.captureName('');
      expect(memory.data.name).toBe('阿強'); // unchanged

      // addTurn ignores non-string or empty content
      memory.addTurn('user', '');
      memory.addTurn('user', null as unknown as string);
      expect(memory.data.history.length).toBe(0);

      // addTurn with reasoning trace and elapsed duration
      memory.addTurn(
        'assistant',
        'Final answer to user',
        'Step 1: Analyzed input. Step 2: Formulated answer.',
        1520
      );
      expect(memory.data.history.length).toBe(1);
      expect(memory.data.history[0].role).toBe('assistant');
      expect(memory.data.history[0].content).toBe('Final answer to user');
      expect(memory.data.history[0].reasoning).toBe(
        'Step 1: Analyzed input. Step 2: Formulated answer.'
      );
      expect(memory.data.history[0].reasoningTimeMs).toBe(1520);
      memory.clear();

      // addTurn and 100 items capacity limit
      for (let i = 0; i < 110; i++) {
        memory.addTurn('user', `Message ${i}`);
      }
      expect(memory.data.history.length).toBe(100);
      expect(memory.data.history[99].content).toBe('Message 109');

      // clear
      memory.clear();
      expect(memory.data.visits).toBe(1);
      expect(customAdapter.clear).toHaveBeenCalledWith('custom_key');
    });

    it('should handle localStorage fallback, parsing errors and clear without adapter function', () => {
      // Mock localStorage throwing error on save
      const origSetItem = localStorage.setItem;
      localStorage.setItem = vi.fn(() => {
        throw new Error('QuotaExceeded');
      });

      const memory: MemoryEngine = initMemory({
        memoryKey: 'local_test_key',
        enableMemory: true
      });

      memory.data.name = 'TestUser';
      memory.save(); // Should not throw

      localStorage.setItem = origSetItem;

      // Mock localStorage containing corrupted JSON
      localStorage.setItem('corrupted_key', '{ invalid json');
      const corruptedMem: MemoryEngine = initMemory({
        memoryKey: 'corrupted_key',
        enableMemory: true
      });
      expect(corruptedMem.data.visits).toBe(1);

      // Clear with adapter without clear method
      corruptedMem.adapter = {} as unknown as MemoryAdapter;
      corruptedMem.clear(); // Should not throw
      expect(corruptedMem.data.visits).toBe(1);
    });

    it('should persist and restore reasoning and reasoningTimeMs across memory reloads', () => {
      const memory1 = initMemory({
        memoryKey: 'reasoning_persistence_test',
        enableMemory: true
      });

      memory1.addTurn(
        'assistant',
        'Here is my response',
        'Detailed internal thought process...',
        1850
      );

      // Re-initialize memory with the same key
      const memory2 = initMemory({
        memoryKey: 'reasoning_persistence_test',
        enableMemory: true
      });

      expect(memory2.data.history.length).toBe(1);
      expect(memory2.data.history[0].role).toBe('assistant');
      expect(memory2.data.history[0].content).toBe('Here is my response');
      expect(memory2.data.history[0].reasoning).toBe(
        'Detailed internal thought process...'
      );
      expect(memory2.data.history[0].reasoningTimeMs).toBe(1850);
    });
  });

  describe('triggerRollingSummaryIfNeeded (Background Summarization)', () => {
    it('should trigger rolling summary when unsummarized turns exceed threshold', async () => {
      vi.useFakeTimers();

      const brainStore = createBrainStore();
      const onSummaryUpdate = vi.fn();
      const mockBrainEngine = {
        locale: 'zh-TW',
        memory: {
          enabled: true,
          data: {
            summary: '舊摘要',
            history: [
              { role: 'user', content: '我喜歡吃蘋果' },
              { role: 'assistant', content: '蘋果很甜' },
              { role: 'user', content: '我也喜歡香蕉' },
              { role: 'assistant', content: '香蕉很有營養' }
            ],
            lastSummarizedTurnIndex: 0
          },
          save: vi.fn()
        },
        compression: {
          strategy: COMPRESSION_STRATEGY_MAP.ROLLING_SUMMARY,
          summaryThresholdTurns: 1,
          summaryGenerator: undefined as
            ((params: unknown) => Promise<string>) | undefined
        },
        aiProvider: {
          enabled: true,
          isReady: true,
          chat: vi.fn(async () => ({ content: '最新精煉摘要：喜歡蘋果與香蕉' }))
        },
        onSummaryUpdate,
        get isSummarizing() {
          return brainStore.getState().isSummarizing;
        }
      };
      registerBrainStore(mockBrainEngine, brainStore);

      await triggerRollingSummaryIfNeeded(
        mockBrainEngine as unknown as BrainEngine
      );
      expect(mockBrainEngine.isSummarizing).toBe(true);

      // Fast-forward background timer
      await vi.advanceTimersByTimeAsync(100);

      expect(mockBrainEngine.memory.data.summary).toBe(
        '最新精煉摘要：喜歡蘋果與香蕉'
      );
      expect(mockBrainEngine.memory.data.lastSummarizedTurnIndex).toBe(4);
      expect(onSummaryUpdate).toHaveBeenCalledWith(
        '最新精煉摘要：喜歡蘋果與香蕉'
      );
      expect(mockBrainEngine.isSummarizing).toBe(false);

      // Trigger again with empty summary generated (should not update summary)
      mockBrainEngine.compression.summaryGenerator = vi.fn(async () => '');
      mockBrainEngine.memory.data.lastSummarizedTurnIndex = 0;
      await triggerRollingSummaryIfNeeded(
        mockBrainEngine as unknown as BrainEngine
      );
      await vi.advanceTimersByTimeAsync(100);
      expect(mockBrainEngine.memory.data.summary).toBe(
        '最新精煉摘要：喜歡蘋果與香蕉'
      ); // preserved

      vi.useRealTimers();
    });

    it('should support WebLLM engine for background summarization and handle errors', async () => {
      vi.useFakeTimers();

      const brainStore = createBrainStore();
      const mockBrainEngine = {
        locale: 'zh-TW',
        memory: {
          enabled: true,
          data: {
            summary: '',
            history: [
              { role: 'user', content: '第一句' },
              { role: 'assistant', content: '第一句回覆' }
            ],
            lastSummarizedTurnIndex: 0
          },
          save: vi.fn()
        },
        compression: {
          strategy: COMPRESSION_STRATEGY_MAP.ROLLING_SUMMARY,
          summaryThresholdTurns: 1
        },
        aiProvider: { enabled: false },
        llm: {
          state: STATE_MAP.READY,
          engine: {
            chat: {
              completions: {
                create: vi.fn().mockResolvedValue({
                  choices: [{ message: { content: 'WebLLM 產出的摘要' } }]
                })
              }
            }
          }
        },
        get isSummarizing() {
          return brainStore.getState().isSummarizing;
        }
      };
      registerBrainStore(mockBrainEngine, brainStore);

      await triggerRollingSummaryIfNeeded(
        mockBrainEngine as unknown as BrainEngine
      );
      await vi.advanceTimersByTimeAsync(100);

      expect(mockBrainEngine.memory.data.summary).toBe('WebLLM 產出的摘要');

      // Test error handling
      mockBrainEngine.llm.engine.chat.completions.create.mockRejectedValueOnce(
        new Error('LLM summary failed')
      );
      mockBrainEngine.memory.data.lastSummarizedTurnIndex = 0;
      await triggerRollingSummaryIfNeeded(
        mockBrainEngine as unknown as BrainEngine
      );
      await vi.advanceTimersByTimeAsync(100);
      expect(mockBrainEngine.isSummarizing).toBe(false);

      // Test guard conditions
      expect(
        await triggerRollingSummaryIfNeeded(null as unknown as BrainEngine)
      ).toBeUndefined();
      expect(
        await triggerRollingSummaryIfNeeded({
          memory: { enabled: false }
        } as unknown as BrainEngine)
      ).toBeUndefined();
      expect(
        await triggerRollingSummaryIfNeeded({
          memory: { enabled: true },
          isSummarizing: true
        } as unknown as BrainEngine)
      ).toBeUndefined();
      expect(
        await triggerRollingSummaryIfNeeded({
          memory: { enabled: true, data: { history: [] } },
          compression: {
            strategy:
              'other' as unknown as typeof COMPRESSION_STRATEGY_MAP.ROLLING_SUMMARY
          }
        } as unknown as BrainEngine)
      ).toBeUndefined();

      vi.useRealTimers();
    });
  });

  describe('Phase 4: Mode-Scoped Memory History Isolation & Synchronization', () => {
    describe('Constants and Defaults', () => {
      it('should export correct version numbers and clear target maps', () => {
        expect(CURRENT_MODE_MEMORY_VERSION).toBe(1);
        expect(DEFAULT_ISOLATE_MODE_HISTORY).toBe(false);
        expect(MEMORY_CLEAR_TARGET_MAP.ALL).toBe('all');
        expect(MEMORY_CLEAR_TARGET_MAP.CURRENT).toBe('current');
        expect(MEMORY_CLEAR_TARGET_MAP.GLOBAL).toBe('global');
      });
    });

    describe('Mode Bucket Creation & Smooth Inheritance', () => {
      it('should inherit global history and summary on first access to a mode', () => {
        const memory = initMemory({
          enableMemory: true,
          isolateModeHistory: true,
          avatarMode: 'assistant'
        });

        // Seed initial global history before switching
        memory.isolateModeHistory = false;
        memory.addTurn('user', 'Global question');
        memory.addTurn('assistant', 'Global answer');
        memory.data.summary = 'User asked about global topic';
        memory.isolateModeHistory = true;

        // Ensure mode bucket for 'financial' mode
        const bucket = memory.ensureModeBucket('financial');

        expect(bucket.version).toBe(1);
        expect(bucket.history).toHaveLength(2);
        expect(bucket.history[0].content).toBe('Global question');
        expect(bucket.history[1].content).toBe('Global answer');
        expect(bucket.summary).toBe('User asked about global topic');
        expect(typeof bucket.lastActive).toBe('number');
      });

      it('should return existing bucket without overwriting if already initialized', () => {
        const memory = initMemory({
          enableMemory: true,
          isolateModeHistory: true,
          avatarMode: 'assistant'
        });

        const bucket1 = memory.ensureModeBucket('sales');
        bucket1.history.push({ role: 'user', content: 'Car inquiry' });

        const bucket2 = memory.ensureModeBucket('sales');
        expect(bucket2.history).toHaveLength(1);
        expect(bucket2.history[0].content).toBe('Car inquiry');
      });
    });

    describe('Isolated History Read & Write', () => {
      it('should isolate history writes between modes and preserve global history', () => {
        let currentMode = 'assistant';
        const memory = initMemory({
          enableMemory: true,
          isolateModeHistory: true,
          getAvatarMode: () => currentMode
        });

        // Add turn to assistant
        currentMode = 'assistant';
        memory.addTurn('user', 'Assistant message');

        // Switch to companion
        currentMode = 'companion';
        memory.addTurn('user', 'Companion message');

        // Check assistant mode history
        const assistantHistory = memory.getHistory('assistant');
        expect(assistantHistory.map((h) => h.content)).toContain(
          'Assistant message'
        );
        expect(assistantHistory.map((h) => h.content)).not.toContain(
          'Companion message'
        );

        // Check companion mode history
        const companionHistory = memory.getHistory('companion');
        expect(companionHistory.map((h) => h.content)).toContain(
          'Companion message'
        );

        // Check active mode getter
        expect(memory.getHistory()).toEqual(companionHistory);
      });

      it('should isolate summary reads between modes', () => {
        const memory = initMemory({
          enableMemory: true,
          isolateModeHistory: true
        });

        const bucketA = memory.ensureModeBucket('mode_a');
        bucketA.summary = 'Summary A';

        const bucketB = memory.ensureModeBucket('mode_b');
        bucketB.summary = 'Summary B';

        expect(memory.getSummary('mode_a')).toBe('Summary A');
        expect(memory.getSummary('mode_b')).toBe('Summary B');
      });
    });

    describe('Granular Clear Operations', () => {
      it('should clear specific mode bucket when target is specified modeKey', () => {
        const memory = initMemory({
          enableMemory: true,
          isolateModeHistory: true
        });

        const bucketA = memory.ensureModeBucket('mode_a');
        bucketA.history.push({ role: 'user', content: 'Msg A' });
        bucketA.summary = 'Summary A';

        const bucketB = memory.ensureModeBucket('mode_b');
        bucketB.history.push({ role: 'user', content: 'Msg B' });
        bucketB.summary = 'Summary B';

        memory.clear('mode_a');

        expect(memory.getHistory('mode_a')).toEqual([]);
        expect(memory.getSummary('mode_a')).toBe('');
        expect(memory.getHistory('mode_b')).toHaveLength(1);
        expect(memory.getSummary('mode_b')).toBe('Summary B');
      });

      it('should clear only active mode when target is current', () => {
        const currentMode = 'mode_x';
        const memory = initMemory({
          enableMemory: true,
          isolateModeHistory: true,
          getAvatarMode: () => currentMode
        });

        const bucketX = memory.ensureModeBucket('mode_x');
        bucketX.history.push({ role: 'user', content: 'Msg X' });
        bucketX.summary = 'Summary X';

        const bucketY = memory.ensureModeBucket('mode_y');
        bucketY.history.push({ role: 'user', content: 'Msg Y' });

        memory.clear(MEMORY_CLEAR_TARGET_MAP.CURRENT);

        expect(memory.getHistory('mode_x')).toEqual([]);
        expect(memory.getHistory('mode_y')).toHaveLength(1);
      });

      it('should clear only global history and summary when target is global', () => {
        const memory = initMemory({
          enableMemory: true,
          isolateModeHistory: true
        });

        memory.data.history.push({ role: 'user', content: 'Global msg' });
        memory.data.summary = 'Global summary';

        const bucket = memory.ensureModeBucket('mode_m');
        bucket.history.push({ role: 'user', content: 'Mode M msg' });

        memory.clear(MEMORY_CLEAR_TARGET_MAP.GLOBAL);

        expect(memory.data.history).toEqual([]);
        expect(memory.data.summary).toBe('');
        expect(memory.getHistory('mode_m')).toHaveLength(2);
        expect(memory.getHistory('mode_m')[0].content).toBe('Global msg');
        expect(memory.getHistory('mode_m')[1].content).toBe('Mode M msg');
      });

      it('should clear everything when target is all', () => {
        const memory = initMemory({
          enableMemory: true,
          isolateModeHistory: true
        });

        memory.data.history.push({ role: 'user', content: 'Global msg' });
        const bucket = memory.ensureModeBucket('mode_n');
        bucket.history.push({ role: 'user', content: 'Mode N msg' });

        memory.clear(MEMORY_CLEAR_TARGET_MAP.ALL);

        expect(memory.data.history).toEqual([]);
        expect(memory.data.modes).toEqual({});
        expect(memory.data.visits).toBe(1);
      });
    });

    describe('Rolling Summary Mode Perception', () => {
      it('should summarize and update mode bucket without contaminating global summary when isolated', async () => {
        vi.useFakeTimers();

        const fakeBrainEngine = {
          avatarMode: 'support',
          isolateModeHistory: true,
          locale: 'zh-TW',
          isSummarizing: false,
          compression: {
            strategy: COMPRESSION_STRATEGY_MAP.ROLLING_SUMMARY,
            summaryThresholdTurns: 2
          },
          aiProvider: {
            enabled: true,
            isReady: true,
            chat: vi.fn().mockResolvedValue('支援模式對話摘要')
          },
          memory: initMemory({
            enableMemory: true,
            isolateModeHistory: true,
            avatarMode: 'support'
          }),
          onSummaryUpdate: vi.fn(),
          onSummarizingChange: vi.fn()
        };

        const bucket = fakeBrainEngine.memory.ensureModeBucket('support');
        // Add 4 turns (2 unsummarized turns >= threshold 2)
        bucket.history.push({ role: 'user', content: 'Q1' });
        bucket.history.push({ role: 'assistant', content: 'A1' });
        bucket.history.push({ role: 'user', content: 'Q2' });
        bucket.history.push({ role: 'assistant', content: 'A2' });

        await triggerRollingSummaryIfNeeded(
          fakeBrainEngine as unknown as BrainEngine
        );
        await vi.advanceTimersByTimeAsync(100);

        expect(bucket.summary).toBe('支援模式對話摘要');
        expect(bucket.lastSummarizedTurnIndex).toBe(4);
        expect(fakeBrainEngine.memory.data.summary).toBe(''); // Global summary remains untouched!
        expect(fakeBrainEngine.onSummaryUpdate).toHaveBeenCalledWith(
          '支援模式對話摘要'
        );

        vi.useRealTimers();
      });
    });
  });
});
