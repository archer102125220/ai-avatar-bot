import {
  AVATAR_MODE_MAP,
  DEFAULT_AVATAR_MODE,
  DEFAULT_ENABLE_MEMORY,
  DEFAULT_MEMORY_KEY,
  CURRENT_MEMORY_VERSION,
  CURRENT_MODE_MEMORY_VERSION,
  DEFAULT_ISOLATE_MODE_HISTORY,
  DEFAULT_MAX_HISTORY_TURNS,
  DEFAULT_SUMMARY_THRESHOLD_TURNS,
  MEMORY_CLEAR_TARGET_MAP,
  COMPRESSION_STRATEGY_MAP,
  BRAIN_ENGINE_TYPE_MAP,
  STATE_MAP
} from '@/core/constants';
import type {
  MemoryData,
  MemoryAdapter,
  MemoryInstance,
  AvatarMode,
  BrainEngine,
  ChatHistoryItem,
  ModeMemoryBucket
} from './types';
import type { MemoryClearTarget } from '@/core/constants';
import {
  resolveCompressionLimits,
  generateRollingSummary
} from './compression';
import { getBrainStore } from './internal-store';

/**
 * Creates default memory data conforming to the latest schema version.
 *
 * @returns Default memory structure.
 */
export function createDefaultMemoryData(): MemoryData {
  return {
    version: CURRENT_MEMORY_VERSION,
    name: '',
    visits: 0,
    last: 0,
    history: [],
    summary: '',
    lastSummarizedTurnIndex: 0,
    modes: {},
    metadata: {}
  };
}

/**
 * Version migration mapping for conversation memory schemas.
 */
const MIGRATIONS: Record<
  number,
  (oldData: Record<string, unknown>) => MemoryData
> = {
  1: (oldData: Record<string, unknown>): MemoryData => {
    const rawHistory = Array.isArray(oldData?.history) ? oldData.history : [];
    const sanitizedHistory = rawHistory
      .filter((item: unknown) => typeof item === 'object' && item !== null)
      .map((itemObj: unknown) => {
        const item = itemObj as Record<string, unknown>;
        let safeContent = '';
        if (typeof item.content === 'string') {
          safeContent = item.content;
        } else if (
          typeof item.content === 'object' &&
          item.content !== null &&
          typeof (item.content as { text?: unknown }).text === 'string'
        ) {
          safeContent = (item.content as { text: string }).text;
        } else if (typeof item.text === 'string') {
          safeContent = item.text;
        } else if (typeof item.content === 'object' && item.content !== null) {
          safeContent = JSON.stringify(item.content);
        } else if (
          typeof item.content !== 'undefined' &&
          item.content !== null
        ) {
          safeContent = String(item.content);
        }
        const sanitizedItem: ChatHistoryItem = {
          role: item.role === 'user' ? 'user' : 'assistant',
          content: safeContent
        };
        if (typeof item.reasoning === 'string' && item.reasoning !== '') {
          sanitizedItem.reasoning = item.reasoning;
        }
        if (
          typeof item.reasoningTimeMs === 'number' &&
          Number.isFinite(item.reasoningTimeMs) === true
        ) {
          sanitizedItem.reasoningTimeMs = item.reasoningTimeMs;
        }
        return sanitizedItem;
      });

    return {
      version: 1,
      name: typeof oldData?.name === 'string' ? oldData.name : '',
      visits:
        typeof oldData?.visits === 'number' &&
        Number.isFinite(oldData.visits) === true
          ? oldData.visits
          : 0,
      last:
        typeof oldData?.last === 'number' &&
        Number.isFinite(oldData.last) === true
          ? oldData.last
          : 0,
      history: sanitizedHistory,
      summary: typeof oldData?.summary === 'string' ? oldData.summary : '',
      lastSummarizedTurnIndex:
        typeof oldData?.lastSummarizedTurnIndex === 'number' &&
        Number.isFinite(oldData.lastSummarizedTurnIndex) === true
          ? oldData.lastSummarizedTurnIndex
          : 0,
      metadata:
        typeof oldData?.metadata === 'object' && oldData.metadata !== null
          ? (oldData.metadata as Record<string, unknown>)
          : {}
    };
  }
};

/**
 * Validates and migrates raw stored memory data to the latest schema version.
 *
 * @param rawData - Raw data retrieved from storage.
 * @returns Migrated memory data object.
 */
export function migrateMemoryData(rawData: unknown): MemoryData {
  if (typeof rawData !== 'object' || rawData === null) {
    return createDefaultMemoryData();
  }

  const rawObj = rawData as Record<string, unknown>;
  let currentVersion =
    typeof rawObj.version === 'number' &&
    Number.isFinite(rawObj.version) === true
      ? rawObj.version
      : 0;

  let migratedData: Record<string, unknown> = { ...rawObj };

  while (currentVersion < CURRENT_MEMORY_VERSION) {
    const nextVersion = currentVersion + 1;
    const migrationFn = MIGRATIONS[nextVersion];

    if (typeof migrationFn === 'function') {
      try {
        const result = migrationFn(migratedData);
        migratedData = result as unknown as Record<string, unknown>;
        currentVersion = nextVersion;
      } catch (migrationError) {
        console.warn(
          `[Memory Migration] Failed migrating to v${nextVersion}:`,
          migrationError
        );
        return createDefaultMemoryData();
      }
    } else {
      migratedData.version = CURRENT_MEMORY_VERSION;
      break;
    }
  }

  const validatedMemoryData: MemoryData = {
    version: CURRENT_MEMORY_VERSION,
    name: typeof migratedData.name === 'string' ? migratedData.name : '',
    visits:
      typeof migratedData.visits === 'number' &&
      Number.isFinite(migratedData.visits) === true
        ? migratedData.visits
        : 0,
    last:
      typeof migratedData.last === 'number' &&
      Number.isFinite(migratedData.last) === true
        ? migratedData.last
        : 0,
    history: Array.isArray(migratedData.history)
      ? (migratedData.history as ChatHistoryItem[])
      : [],
    summary:
      typeof migratedData.summary === 'string' ? migratedData.summary : '',
    lastSummarizedTurnIndex:
      typeof migratedData.lastSummarizedTurnIndex === 'number' &&
      Number.isFinite(migratedData.lastSummarizedTurnIndex) === true
        ? migratedData.lastSummarizedTurnIndex
        : 0,
    modes:
      typeof migratedData.modes === 'object' && migratedData.modes !== null
        ? (migratedData.modes as Record<string, ModeMemoryBucket>)
        : {},
    metadata:
      typeof migratedData.metadata === 'object' &&
      migratedData.metadata !== null
        ? (migratedData.metadata as Record<string, unknown>)
        : {}
  };

  return validatedMemoryData;
}

/**
 * Initializes the conversation memory subsystem.
 *
 * @param params - Initialization parameters.
 * @returns Initialized memory controller instance.
 */
export function initMemory({
  avatarMode = DEFAULT_AVATAR_MODE as AvatarMode,
  enableMemory = DEFAULT_ENABLE_MEMORY,
  isolateModeHistory = DEFAULT_ISOLATE_MODE_HISTORY,
  memoryKey = DEFAULT_MEMORY_KEY,
  maxHistoryTurns = DEFAULT_MAX_HISTORY_TURNS,
  memoryAdapter = null,
  getAvatarMode
}: {
  avatarMode?: AvatarMode;
  enableMemory?: boolean;
  isolateModeHistory?: boolean;
  memoryKey?: string;
  maxHistoryTurns?: number;
  memoryAdapter?: MemoryAdapter | null;
  getAvatarMode?: () => string;
} = {}): MemoryInstance {
  const isEnabled =
    typeof enableMemory === 'boolean'
      ? enableMemory
      : avatarMode === AVATAR_MODE_MAP.companion;

  const defaultLocalStorageAdapter: MemoryAdapter = {
    load(storageKey: string): MemoryData | null {
      try {
        if (typeof localStorage !== 'undefined') {
          const rawData = localStorage.getItem(storageKey);
          return rawData !== null ? (JSON.parse(rawData) as MemoryData) : null;
        }
      } catch (_error) {
        // Fallback on storage read error
      }
      return null;
    },
    save(storageKey: string, data: MemoryData): void {
      try {
        if (typeof localStorage !== 'undefined') {
          localStorage.setItem(storageKey, JSON.stringify(data));
        }
      } catch (_error) {
        // Fallback on storage write error
      }
    },
    clear(storageKey: string): void {
      try {
        if (typeof localStorage !== 'undefined') {
          localStorage.removeItem(storageKey);
        }
      } catch (_error) {
        // Fallback on storage delete error
      }
    }
  };

  const adapter: MemoryAdapter =
    typeof memoryAdapter === 'object' && memoryAdapter !== null
      ? memoryAdapter
      : defaultLocalStorageAdapter;

  const memory: MemoryInstance = {
    key:
      typeof memoryKey === 'string' && memoryKey !== ''
        ? memoryKey
        : DEFAULT_MEMORY_KEY,
    enabled: isEnabled,
    isolateModeHistory:
      typeof isolateModeHistory === 'boolean'
        ? isolateModeHistory
        : DEFAULT_ISOLATE_MODE_HISTORY,
    maxHistoryTurns:
      typeof maxHistoryTurns === 'number' && maxHistoryTurns > 0
        ? maxHistoryTurns
        : DEFAULT_MAX_HISTORY_TURNS,
    adapter,
    data: createDefaultMemoryData(),

    load(): void {
      if (this.enabled === false) {
        return;
      }
      try {
        const localData = this.adapter.load(this.key);
        this.data = migrateMemoryData(localData);
      } catch (_error) {
        this.data = createDefaultMemoryData();
      }
      this.data.visits = (this.data.visits || 0) + 1;
      this.save();
    },

    save(): Promise<void> | void {
      if (this.enabled === false) {
        return;
      }
      try {
        this.data.last = Date.now();
        return this.adapter.save(this.key, this.data);
      } catch (_error) {
        // Ignore save error
      }
    },

    ensureModeBucket(targetMode: string): ModeMemoryBucket {
      if (typeof this.data.modes !== 'object' || this.data.modes === null) {
        this.data.modes = {};
      }
      const resolvedMode =
        typeof targetMode === 'string' && targetMode.trim() !== ''
          ? targetMode.trim()
          : DEFAULT_AVATAR_MODE;

      let bucket = this.data.modes[resolvedMode];
      if (typeof bucket !== 'object' || bucket === null) {
        const inheritedHistory = Array.isArray(this.data.history)
          ? [...this.data.history]
          : [];
        bucket = {
          version: CURRENT_MODE_MEMORY_VERSION,
          history: inheritedHistory,
          summary: typeof this.data.summary === 'string' ? this.data.summary : '',
          lastSummarizedTurnIndex:
            typeof this.data.lastSummarizedTurnIndex === 'number' &&
            Number.isFinite(this.data.lastSummarizedTurnIndex) === true
              ? this.data.lastSummarizedTurnIndex
              : 0,
          lastActive: Date.now()
        };
        this.data.modes[resolvedMode] = bucket;
        this.save();
      }
      return bucket;
    },

    getHistory(mode?: string): ChatHistoryItem[] {
      if (this.isolateModeHistory === true) {
        const targetMode =
          (typeof mode === 'string' && mode !== '' ? mode : undefined) ||
          (typeof getAvatarMode === 'function' ? getAvatarMode() : undefined) ||
          avatarMode ||
          DEFAULT_AVATAR_MODE;
        return this.ensureModeBucket(targetMode).history;
      }
      return Array.isArray(this.data.history) ? this.data.history : [];
    },

    getSummary(mode?: string): string {
      if (this.isolateModeHistory === true) {
        const targetMode =
          (typeof mode === 'string' && mode !== '' ? mode : undefined) ||
          (typeof getAvatarMode === 'function' ? getAvatarMode() : undefined) ||
          avatarMode ||
          DEFAULT_AVATAR_MODE;
        return this.ensureModeBucket(targetMode).summary || '';
      }
      return typeof this.data.summary === 'string' ? this.data.summary : '';
    },

    addTurn(
      role: string,
      content: string,
      reasoning?: string,
      reasoningTimeMs?: number,
      mode?: string
    ): void {
      if (
        this.enabled === false ||
        typeof content !== 'string' ||
        content === ''
      ) {
        return;
      }
      const turnItem: ChatHistoryItem = { role, content: String(content) };
      if (typeof reasoning === 'string' && reasoning !== '') {
        turnItem.reasoning = reasoning;
      }
      if (
        typeof reasoningTimeMs === 'number' &&
        Number.isFinite(reasoningTimeMs) === true
      ) {
        turnItem.reasoningTimeMs = reasoningTimeMs;
      }

      if (this.isolateModeHistory === true) {
        const targetMode =
          (typeof mode === 'string' && mode !== '' ? mode : undefined) ||
          (typeof getAvatarMode === 'function' ? getAvatarMode() : undefined) ||
          avatarMode ||
          DEFAULT_AVATAR_MODE;
        const bucket = this.ensureModeBucket(targetMode);
        bucket.history.push(turnItem);
        if (bucket.history.length > 100) {
          bucket.history.splice(0, bucket.history.length - 100);
        }
        bucket.lastActive = Date.now();
      } else {
        if (Array.isArray(this.data.history) === false) {
          this.data.history = [];
        }
        this.data.history.push(turnItem);
        if (this.data.history.length > 100) {
          this.data.history.splice(0, this.data.history.length - 100);
        }
      }
      this.save();
    },

    captureName(text: string): void {
      if (this.enabled === false) {
        return;
      }
      const match = /(?:我叫|我是|叫我)\s*([^\s，。、,.!！?？的]{1,10})/.exec(
        text || ''
      );
      if (match !== null && /誰|什麼|不知|沒有/.test(match[1]) === false) {
        this.data.name = match[1];
        this.save();
      }
    },

    getVersion(): number {
      return this.data?.version || CURRENT_MEMORY_VERSION;
    },

    getMetadata(): Record<string, unknown> {
      return typeof this.data?.metadata === 'object' &&
        this.data.metadata !== null
        ? this.data.metadata
        : {};
    },

    setMetadata(
      patchOrUpdater:
        | Record<string, unknown>
        | ((prev: Record<string, unknown>) => Record<string, unknown>)
    ): void {
      if (this.enabled === false) {
        return;
      }
      const currentMetadata = this.getMetadata();
      if (typeof patchOrUpdater === 'function') {
        const nextMeta = patchOrUpdater(currentMetadata);
        if (typeof nextMeta === 'object' && nextMeta !== null) {
          this.data.metadata = nextMeta;
        }
      } else if (
        typeof patchOrUpdater === 'object' &&
        patchOrUpdater !== null
      ) {
        this.data.metadata = Object.assign({}, currentMetadata, patchOrUpdater);
      }
      this.save();
    },

    clear(target?: MemoryClearTarget): Promise<void> | void {
      const activeMode =
        (typeof getAvatarMode === 'function' ? getAvatarMode() : undefined) ||
        avatarMode ||
        DEFAULT_AVATAR_MODE;

      // 1. 全部清除 ('all')
      if (target === MEMORY_CLEAR_TARGET_MAP.ALL) {
        this.data = createDefaultMemoryData();
        this.data.visits = 1;
        try {
          if (typeof this.adapter.clear === 'function') {
            return this.adapter.clear(this.key);
          }
        } catch (_error) {
          // Ignore clear error
        }
        return this.save();
      }

      // 2. 全域清除 ('global')
      if (target === MEMORY_CLEAR_TARGET_MAP.GLOBAL) {
        this.data.history = [];
        this.data.summary = '';
        this.data.lastSummarizedTurnIndex = 0;
        return this.save();
      }

      // 3. 當前模式清除 ('current')
      if (target === MEMORY_CLEAR_TARGET_MAP.CURRENT) {
        if (this.isolateModeHistory === true) {
          if (
            typeof this.data.modes === 'object' &&
            this.data.modes !== null &&
            this.data.modes[activeMode]
          ) {
            this.data.modes[activeMode].history = [];
            this.data.modes[activeMode].summary = '';
            this.data.modes[activeMode].lastSummarizedTurnIndex = 0;
          }
        } else {
          this.data.history = [];
          this.data.summary = '';
          this.data.lastSummarizedTurnIndex = 0;
        }
        return this.save();
      }

      // 4. 無參數傳入時：若為隔離模式清除 current；非隔離模式重置全部（保持完全向後相容）
      if (typeof target === 'undefined') {
        if (this.isolateModeHistory === true) {
          if (
            typeof this.data.modes === 'object' &&
            this.data.modes !== null &&
            this.data.modes[activeMode]
          ) {
            this.data.modes[activeMode].history = [];
            this.data.modes[activeMode].summary = '';
            this.data.modes[activeMode].lastSummarizedTurnIndex = 0;
          }
          return this.save();
        }
        this.data = createDefaultMemoryData();
        this.data.visits = 1;
        try {
          if (typeof this.adapter.clear === 'function') {
            return this.adapter.clear(this.key);
          }
        } catch (_error) {
          // Ignore clear error
        }
        return this.save();
      }

      // 5. 指定模式清除 (如 'companion', 自訂 modeKey)
      if (typeof target === 'string' && target !== '') {
        if (
          typeof this.data.modes === 'object' &&
          this.data.modes !== null &&
          this.data.modes[target]
        ) {
          this.data.modes[target].history = [];
          this.data.modes[target].summary = '';
          this.data.modes[target].lastSummarizedTurnIndex = 0;
        }
        return this.save();
      }
    }
  };

  memory.load();

  return memory;
}

/**
 * Checks and triggers non-blocking background rolling summarization if criteria are met.
 *
 * @param brainEngine - Brain engine instance.
 */
export async function triggerRollingSummaryIfNeeded(
  brainEngine: BrainEngine | Record<string, unknown> | null | undefined
): Promise<void> {
  const engine = brainEngine as Partial<BrainEngine> | null | undefined;
  if (
    typeof engine !== 'object' ||
    engine === null ||
    typeof engine.memory !== 'object' ||
    engine.memory === null ||
    engine.memory.enabled !== true ||
    engine.isSummarizing === true
  ) {
    return;
  }

  const memory = engine.memory;
  const compressionOptions = engine.compression || {};
  const currentEngineType =
    engine.aiProvider?.enabled === true && engine.aiProvider.isReady === true
      ? BRAIN_ENGINE_TYPE_MAP.AI_PROVIDER
      : BRAIN_ENGINE_TYPE_MAP.WEB_LLM;

  const limits = resolveCompressionLimits(
    compressionOptions,
    currentEngineType
  );
  if (limits.strategy !== COMPRESSION_STRATEGY_MAP.ROLLING_SUMMARY) {
    return;
  }

  const isIsolated = engine.isolateModeHistory === true;
  const activeMode = engine.avatarMode || DEFAULT_AVATAR_MODE;
  const currentBucket =
    isIsolated === true && typeof memory.ensureModeBucket === 'function'
      ? memory.ensureModeBucket(activeMode)
      : null;

  const history =
    currentBucket !== null
      ? currentBucket.history || []
      : memory.data.history || [];
  const threshold =
    typeof compressionOptions.summaryThresholdTurns === 'number' &&
    compressionOptions.summaryThresholdTurns > 0
      ? compressionOptions.summaryThresholdTurns
      : DEFAULT_SUMMARY_THRESHOLD_TURNS;

  const lastIndex =
    currentBucket !== null
      ? typeof currentBucket.lastSummarizedTurnIndex === 'number'
        ? currentBucket.lastSummarizedTurnIndex
        : 0
      : typeof memory.data.lastSummarizedTurnIndex === 'number'
        ? memory.data.lastSummarizedTurnIndex
        : 0;
  const unsummarizedCount = history.length - lastIndex;

  const unsummarizedTurns = Math.floor(unsummarizedCount / 2);
  if (unsummarizedTurns < threshold) {
    return;
  }

  const store = getBrainStore(engine);
  if (store !== undefined) {
    store.setState({ isSummarizing: true });
  } else if (typeof engine.onSummarizingChange === 'function') {
    engine.onSummarizingChange(true);
  }

  setTimeout(async () => {
    try {
      const activeMemory = engine.memory;
      if (typeof activeMemory !== 'object' || activeMemory === null) {
        return;
      }
      const oldSummary =
        currentBucket !== null
          ? currentBucket.summary || ''
          : activeMemory.data.summary || '';
      const newTurns = history.slice(lastIndex);

      let llmChat:
        | ((
            promptMsgs: Array<{ role: string; content: string }>
          ) => Promise<string>)
        | null = null;
      const aiProvider = engine.aiProvider;
      const llm = engine.llm;
      if (
        typeof aiProvider === 'object' &&
        aiProvider !== null &&
        aiProvider.enabled === true &&
        aiProvider.isReady === true &&
        typeof aiProvider.chat === 'function'
      ) {
        llmChat = async (
          promptMsgs: Array<{ role: string; content: string }>
        ): Promise<string> => {
          const summaryResponse = await aiProvider.chat(promptMsgs);
          if (typeof summaryResponse === 'string') {
            return summaryResponse;
          }
          if (
            typeof summaryResponse === 'object' &&
            summaryResponse !== null &&
            'content' in summaryResponse &&
            typeof (summaryResponse as { content: unknown }).content ===
              'string'
          ) {
            return (summaryResponse as { content: string }).content;
          }
          return '';
        };
      } else if (
        typeof llm === 'object' &&
        llm !== null &&
        llm.state === STATE_MAP.READY &&
        typeof llm.engine?.chat?.completions?.create === 'function'
      ) {
        llmChat = async (
          promptMsgs: Array<{ role: string; content: string }>
        ): Promise<string> => {
          const completionResult = (await llm.engine!.chat!.completions!.create(
            {
              messages: promptMsgs,
              temperature: 0.3
            }
          )) as {
            choices?: Array<{
              message?: {
                content?: string | null;
              };
            }>;
          };
          return completionResult?.choices?.[0]?.message?.content || '';
        };
      }

      const newSummary = await generateRollingSummary({
        oldSummary,
        newTurns,
        locale: engine.locale,
        llmChat,
        customGenerator: compressionOptions.summaryGenerator
      });

      if (typeof newSummary === 'string' && newSummary.trim() !== '') {
        if (currentBucket !== null) {
          currentBucket.summary = newSummary.trim();
          currentBucket.lastSummarizedTurnIndex = history.length;
        } else {
          activeMemory.data.summary = newSummary.trim();
          activeMemory.data.lastSummarizedTurnIndex = history.length;
        }
        activeMemory.save();

        if (typeof engine.onSummaryUpdate === 'function') {
          engine.onSummaryUpdate(newSummary.trim());
        }
      }
    } catch (summaryError) {
      console.warn(
        '[triggerRollingSummaryIfNeeded] Background summarization failed:',
        summaryError
      );
    } finally {
      if (store !== undefined) {
        store.setState({ isSummarizing: false });
      } else if (typeof engine.onSummarizingChange === 'function') {
        engine.onSummarizingChange(false);
      }
    }
  }, 50);
}
