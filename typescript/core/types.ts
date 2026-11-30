import type { BaseStore } from '@/core/store';
import type { ToolDefinition } from '@/core/tools/types';
import type { LocaleLabelInfo, SupportedLocale } from '@/core/i18n/types';

// Re-export I18n shared types from `./i18n/types` (二次導出：使 `@ai-avatar-bot/sdk/types` 成為完整型別入口)
export type { LocaleLabelInfo, SupportedLocale };

// ============================================================================
// 1. Reactive State & Subscribable Store
// ============================================================================

/**
 * Standard reactive store interface for all bot sub-engines.
 */
export type SubscribableStore<T extends object> = BaseStore<T>;

// ============================================================================
// 2. Spatial Geometry & Vectors (2D & 3D)
// ============================================================================

/** 2D coordinate point { x?: number, y?: number } */
export interface Point2D {
  x?: number;
  y?: number;
}

/** 2D coordinate point { x, y } */
export interface Vector2Coord {
  x: number;
  y: number;
}

/** 2D coordinate tuple [x, y] */
export type Vector2Tuple = [number, number];

/** Acceptable 2D coordinate inputs */
export type Vector2Input = Vector2Coord | Point2D;

/** 3D coordinate point { x, y, z } */
export interface Vector3Coord {
  x: number;
  y: number;
  z: number;
}

/** 3D coordinate tuple [x, y, z] */
export type Vector3Tuple = [number, number, number];

/** Acceptable 3D coordinate or spatial inputs */
export type Vector3Input = Vector3Coord | Vector3Tuple;

/** Acceptable 3D scale inputs (vector or uniform scalar multiplier) */
export type Vector3Scale = Vector3Input | number;

/**
 * Default 2D Live2D transform configuration interface.
 */
export interface Default2DConfig {
  zoom: number;
  offsetX: number;
  offsetY: number;
  anchor: Readonly<{ x: number; y: number }>;
}

/**
 * Default 3D VRM camera configuration interface.
 */
export interface Default3DCameraConfig {
  fov: number;
  near: number;
  far: number;
  position: Readonly<{ x: number; y: number; z: number }>;
  lookAt: Readonly<{ x: number; y: number; z: number }>;
}

// ============================================================================
// 3. Literal Unions & Shared Constant-Derived Types (SSOT)
// ============================================================================
// Note: These types are the Single Source of Truth (SSOT) for constant-derived
// union types across the SDK, and are re-exported by `core/constants.ts`.

/** Avatar lifecycle state ('idle' | 'loading' | 'ready' | 'error') */
export type AvatarState = 'idle' | 'loading' | 'ready' | 'error';

/** Avatar personality mode: built-in presets or any custom registered mode */
export type AvatarMode = 'assistant' | 'companion' | (string & {});

/** Avatar gender mode: built-in presets or any custom string */
export type Gender = 'female' | 'male' | (string & {});

/** Viewport fit mode: half-body or full-body */
export type FitMode = 'half' | 'full' | (string & {});

/** Rendering engine mode: 2D Live2D or 3D VRM */
export type EngineMode = '2d' | '3d' | (string & {});

/** Auto-continuation delivery mode */
export type AutoContinueMode = 'stream' | 'buffered' | (string & {});

/** Chat dialogue role */
export type ChatRole = 'system' | 'user' | 'assistant' | 'tool' | (string & {});

/** Chat message source ('tool' | 'ai' | 'system') */
export type ChatSource = 'tool' | 'ai' | 'system';

/** Conversation context compression strategy */
export type CompressionStrategy =
  | 'sliding-window'
  | 'rolling-summary'
  | 'none'
  | (string & {});

/** Conversation memory clear target ('all' | 'current' | 'global' or custom mode key) */
export type MemoryClearTarget = 'all' | 'current' | 'global' | (string & {});

/** AI Provider health-check ping strategy ('eager' | 'lazy' | 'manual' | false) */
export type AiProviderPingStrategy = 'eager' | 'lazy' | 'manual' | false;

/** AI Provider connection status ('idle' | 'connecting' | 'connected' | 'error') */
export type AiProviderStatus = 'idle' | 'connecting' | 'connected' | 'error';

/** Prompt template placeholder token */
export type PromptPlaceholder =
  | '{{rag}}'
  | '{{persona}}'
  | '{{style}}'
  | '{{memory}}'
  | '{{summary}}'
  | '{{custom}}';

/** Untrusted external data fence XML tag name */
export type DataFenceTag = 'reference_data' | 'custom_context';

/** Tool routing decision mode ('client' | 'ai' | 'hybrid') */
export type ToolRoutingMode = 'client' | 'ai' | 'hybrid';

/** Tool execution result handling mode ('ai_summary' | 'direct') */
export type ToolResultMode = 'ai_summary' | 'direct';

/** Tool cancellation and expiry reason */
export type ToolCancelReason =
  | 'user_cancel'
  | 'timeout'
  | 'new_input'
  | 'consent_declined';

/** LLM inference finish reason (OpenAI / WebLLM standard) */
export type LlmFinishReason =
  | 'stop'
  | 'length'
  | 'tool_calls'
  | 'content_filter';

/** Brain inference and fallback engine type ('aiProvider' | 'webLLM' | 'retrieval') */
export type BrainEngineType = 'aiProvider' | 'webLLM' | 'retrieval';

// ============================================================================
// 4. Dynamic & Localizable Value Resolvers
// ============================================================================

/**
 * Universal localized or dynamic resolver type.
 * Supports static value, multi-locale dictionary mapping, or resolver function.
 */
export type LocalizableOrResolver<T, C = Record<string, unknown>> =
  T | Record<string, T> | ((context: C) => T);

/**
 * Dynamic text template or resolver function.
 */
export type DynamicTextOrResolver<C = Record<string, unknown>> =
  string | ((context: C, ...args: unknown[]) => string);

/**
 * Auto-continuation prompt template, multi-locale mapping, or resolver function.
 */
export type AutoContinuePromptResolver =
  | string
  | Record<string, string>
  | ((accumulatedText: string, ...args: unknown[]) => string)
  | ((context: Record<string, unknown>, ...args: unknown[]) => string)
  | ((
      brain: unknown,
      continuationIndex?: number,
      accumulatedText?: string
    ) => string);

// ============================================================================
// 5. Tool & Dialogue State
// ============================================================================

/**
 * State representing a tool execution pending confirmation or parameter extraction.
 */
export interface PendingToolState {
  /** Tool identifier name. */
  name?: string;
  /** Human-readable display label. */
  label?: string;
  /** Target tool definition. */
  tool?: ToolDefinition;
  /** Unique tool call identifier. */
  toolCallId?: string | null;
  /** Extracted or pending parameter inputs. */
  input?: { args?: Record<string, unknown> };
  /** Index signature for custom metadata. */
  [key: string]: unknown;
}

// ============================================================================
// 6. Lifecycle & Event Payloads
// ============================================================================

/** Payload emitted when auto-continuation starts or waits */
export interface AutoContinueStartInfo {
  continuationIndex: number;
  maxContinuations: number;
  accumulatedText: string;
}

/** Payload emitted when auto-continuation stream resumes with next chunk */
export interface AutoContinueResumeInfo extends AutoContinueStartInfo {
  chunk: string;
}

/** Payload emitted when auto-continuation ends */
export interface AutoContinueEndInfo {
  totalContinuations: number;
  maxContinuations: number;
  accumulatedText: string;
  reason: string;
}

/** Payload emitted when a requested tool definition is not found */
export interface ToolNotFoundErrorInfo {
  toolName: string;
  args: unknown;
  toolCall: unknown;
}

/** Payload emitted when an error occurs during tool execution */
export interface ToolErrorInfo {
  tool: unknown;
  toolName: string;
  args: unknown;
  toolCall: unknown;
  error: Error;
}

/** Progress payload emitted during LLM model loading */
export type LlmLoadProgressInfo =
  number | { progress?: number; [key: string]: unknown };

/**
 * Payload emitted when AI reasoning/thinking process starts.
 * @experimental AI reasoning / thinking output is currently an experimental feature and stability may vary across models and runtimes.
 */
export interface ReasoningStartInfo {
  /** Optional model identifier used for reasoning. */
  model?: string;
  /** Timestamp (ms) when reasoning started. */
  timestamp?: number;
  /** Index signature for custom metadata. */
  [key: string]: unknown;
}

/**
 * Payload emitted when a chunk of reasoning content is received.
 * @experimental AI reasoning / thinking output is currently an experimental feature and stability may vary across models and runtimes.
 */
export interface ReasoningChunkInfo {
  /** Incremental reasoning text chunk. */
  chunkDelta: string;
  /** Accumulated reasoning text so far. */
  accumulatedReasoning: string;
  /** Original raw chunk delta from the engine. */
  rawChunk?: unknown;
  /** Index signature for custom metadata. */
  [key: string]: unknown;
}

/**
 * Payload emitted when AI reasoning/thinking process completes.
 * @experimental AI reasoning / thinking output is currently an experimental feature and stability may vary across models and runtimes.
 */
export interface ReasoningEndInfo {
  /** Complete reasoning text generated. */
  fullReasoning: string;
  /** Duration of the reasoning process in milliseconds. */
  durationMs: number;
  /** Optional model identifier used for reasoning. */
  model?: string;
  /** Index signature for custom metadata. */
  [key: string]: unknown;
}

/** Payload emitted when in-browser WebLLM triggers an OOM fallback */
export interface LlmOomFallbackInfo {
  /** The model identifier that encountered Out-Of-Memory. */
  failedModel: string;
  /** The fallback model identifier being switched to. */
  fallbackModel: string;
  /** The underlying error that triggered fallback. */
  error: Error | unknown;
  /** Index signature for custom metadata. */
  [key: string]: unknown;
}

/**
 * AI reasoning / thinking capture and enforcement mode.
 * @experimental AI reasoning / thinking output is currently an experimental feature.
 */
export type ReasoningMode = 'auto' | 'always' | 'never';

/**
 * Configuration options for AI reasoning/thinking capture and display.
 * @experimental AI reasoning / thinking output is currently an experimental feature and stability may vary across models and runtimes.
 */
export interface ReasoningOptions {
  /**
   * Whether to capture and display reasoning content.
   * - 'auto': Automatically detect if the model outputs reasoning (<think>, <thought>, reasoning_content).
   * - 'always': Force reasoning by automatically injecting step-by-step thinking instructions into the system prompt.
   * - 'never': Disable reasoning capture and instruct the engine to skip thinking.
   * @default 'auto'
   */
  mode?: ReasoningMode;
  /**
   * Whether to show brief thinking dynamic status in speech bubble.
   * @default true
   */
  showThinkingInBubble?: boolean;
  /**
   * Custom step-by-step thinking instruction/directive to inject in 'always' mode.
   * - string: Custom prompt instruction text to inject.
   * - (locale: string) => string: Function returning localized instruction.
   * - false: Disables automatic injection (developer manages prompt manually).
   * - undefined: Defaults to standard localized thinking instruction.
   * @default undefined
   */
  promptDirective?: string | ((locale: string) => string) | false;
}

