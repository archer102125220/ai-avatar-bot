import {
  CHAT_ROLE_MAP,
  DEFAULT_AI_PROVIDER_MODEL,
  DEFAULT_AI_PROVIDER_MAX_TOKENS,
  DEFAULT_AI_PROVIDER_TEMPERATURE,
  LLM_FINISH_REASON_MAP,
  BRAIN_ENGINE_TYPE_MAP,
  AUTO_CONTINUE_MODE_MAP,
  DEFAULT_AUTO_CONTINUE_MODE,
  DEFAULT_MAX_AUTO_CONTINUATIONS,
  REASONING_MODE_MAP,
  AI_PROVIDER_PING_STRATEGY_MAP,
  DEFAULT_AI_PROVIDER_PING_STRATEGY,
  AI_PROVIDER_STATUS_MAP,
  DEFAULT_AI_PROVIDER_STATUS,
  type AiProviderPingStrategy,
  type AiProviderStatus
} from '@/core/constants';
import { toOpenAiTools, type ToolDefinition } from '@/core/tools';
import type {
  ReasoningStartInfo,
  ReasoningChunkInfo,
  ReasoningEndInfo
} from '@/core/types';
import type {
  AiProviderOptions,
  AiProviderEngine,
  AiProviderChatResult,
  BrainEngine,
  LLMMessage,
  ParsedToolCall
} from './types';
import { extractToolCallsFromText, executeToolCallsLoop } from './tool-calling';
import {
  getBrainMessage,
  resolveAutoContinuePrompt,
  buildDefaultLLMMessages
} from './messages';
import { createStreamParser } from './stream-parser';

export type { AiProviderOptions, AiProviderEngine };

/**
 * Resolves the default health-check ping endpoint based on provider base URL and custom override.
 * - Ollama default port 11434 or host containing 'ollama' -> `/api/tags` (or `/tags` if baseUrl already ends with `/api`).
 * - Standard OpenAI-compatible APIs -> `/models`.
 * - Custom pingUrl override always takes priority.
 *
 * @param baseUrl - Base URL of AI provider.
 * @param customPingUrl - Custom ping URL or path.
 * @returns Resolved ping endpoint path or URL.
 */
export function resolveAiProviderPingUrl(
  baseUrl: string = '',
  customPingUrl: string = ''
): string {
  if (typeof customPingUrl === 'string' && customPingUrl.trim() !== '') {
    return customPingUrl.trim();
  }

  const cleanBase =
    typeof baseUrl === 'string' ? baseUrl.trim().toLowerCase() : '';

  if (cleanBase.includes('11434') || cleanBase.includes('ollama')) {
    if (cleanBase.endsWith('/api') || cleanBase.endsWith('/api/')) {
      return '/tags';
    }
    return '/api/tags';
  }

  return '/models';
}

/**
 * Safely resolves and concatenates a base URL and an endpoint path.
 * Handles trailing slashes, leading slashes, and absolute URLs.
 *
 * @param baseUrl - Provider base URL.
 * @param endpoint - Subpath or absolute URL.
 * @returns Fully qualified endpoint URL.
 */
export function resolveAiProviderEndpoint(
  baseUrl: string = '',
  endpoint: string = ''
): string {
  const trimmedEndpoint = typeof endpoint === 'string' ? endpoint.trim() : '';
  if (/^https?:\/\//i.test(trimmedEndpoint)) {
    return trimmedEndpoint;
  }
  const cleanBase = (typeof baseUrl === 'string' ? baseUrl.trim() : '').replace(
    /\/+$/,
    ''
  );
  const cleanEndpoint = trimmedEndpoint.replace(/^\/+/, '');
  if (cleanBase === '') {
    return cleanEndpoint !== '' ? `/${cleanEndpoint}` : '';
  }
  return cleanEndpoint !== '' ? `${cleanBase}/${cleanEndpoint}` : cleanBase;
}

/**
 * Sanitizes and validates a record of custom HTTP headers.
 * Ensures all keys and values are non-empty strings.
 *
 * @param raw - Candidate headers object.
 * @returns Clean record of valid string headers.
 */
export function sanitizeAiProviderHeaders(
  raw: unknown
): Record<string, string> {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw) === true) {
    return {};
  }
  return Object.entries(raw as Record<string, unknown>).reduce<
    Record<string, string>
  >((acc, [key, val]) => {
    if (
      typeof key === 'string' &&
      key.trim() !== '' &&
      typeof val === 'string'
    ) {
      acc[key.trim()] = val;
    }
    return acc;
  }, {});
}

/**
 * Initializes the AI Provider backend connection and client interface.
 *
 * @param options - AI Provider options (unprefixed canonical fields).
 * @param brain - Optional parent BrainEngine instance.
 * @returns Initialized AI Provider engine instance.
 */
export async function initAiProvider(
  options: AiProviderOptions = {},
  brain?: BrainEngine | Record<string, unknown>
): Promise<AiProviderEngine> {
  const {
    enabled,
    baseUrl = '',
    pingUrl = '',
    autoPing,
    chatUrl = '',
    model,
    headers,
    createFetchOptions = null,
    createFetchPayload = null,
    responseFormat = null,
    extractToolCalls = null,
    maxTokens,
    temperature,
    isStream,

    onConnecting = null,
    onConnected = null,
    onError = null,
    onChatting = null,
    onStreamChatting = null,
    onReasoningStart = null,
    onReasoningChunk = null,
    onReasoningEnd = null,
    reasoning
  } = options;

  let _reasoning = reasoning;
  const resolvedBaseUrl = typeof baseUrl === 'string' ? baseUrl : '';
  const rawPingUrl = typeof pingUrl === 'string' ? pingUrl : '';
  const resolvedPingUrl = resolveAiProviderPingUrl(resolvedBaseUrl, rawPingUrl);
  const resolvedAutoPing: AiProviderPingStrategy =
    autoPing === false
      ? false
      : typeof autoPing === 'string' &&
          (Object.values(AI_PROVIDER_PING_STRATEGY_MAP) as string[]).includes(
            autoPing
          ) === true
        ? autoPing
        : DEFAULT_AI_PROVIDER_PING_STRATEGY;
  const resolvedChatUrl = typeof chatUrl === 'string' ? chatUrl : '';
  const resolvedModel =
    typeof model === 'string' && model !== ''
      ? model
      : DEFAULT_AI_PROVIDER_MODEL;
  const resolvedCreateFetchOptions = createFetchOptions || null;
  const resolvedCreateFetchPayload = createFetchPayload || null;
  const resolvedResponseFormat = responseFormat || null;
  const resolvedExtractToolCalls = extractToolCalls || null;
  const resolvedMaxTokens =
    typeof maxTokens === 'number' &&
    Number.isFinite(maxTokens) === true &&
    maxTokens > 0
      ? maxTokens
      : DEFAULT_AI_PROVIDER_MAX_TOKENS;
  const resolvedTemperature: number | false =
    temperature === false
      ? false
      : typeof temperature === 'number' &&
          Number.isFinite(temperature) === true &&
          temperature >= 0
        ? temperature
        : DEFAULT_AI_PROVIDER_TEMPERATURE;
  const resolvedIsStream = typeof isStream === 'boolean' ? isStream : false;

  const isEnabled: boolean =
    typeof enabled === 'boolean'
      ? enabled
      : typeof resolvedBaseUrl === 'string' && resolvedBaseUrl !== '';
  let _enabled = isEnabled;
  let _headers: Record<string, string> = sanitizeAiProviderHeaders(headers);

  const aiProvider: AiProviderEngine = {
    baseUrl: resolvedBaseUrl,
    pingUrl: resolvedPingUrl,
    chatUrl: resolvedChatUrl,

    get createFetchOptions() {
      return resolvedCreateFetchOptions;
    },
    get createFetchPayload() {
      return resolvedCreateFetchPayload;
    },
    get responseFormat() {
      return resolvedResponseFormat;
    },
    get extractToolCalls() {
      return resolvedExtractToolCalls;
    },
    get maxTokens() {
      return resolvedMaxTokens;
    },
    get temperature() {
      return resolvedTemperature;
    },
    get isStream() {
      return resolvedIsStream;
    },

    get onConnecting() {
      return function _onConnecting(...args: unknown[]) {
        if (typeof onConnecting === 'function') {
          return onConnecting(...args);
        }
      };
    },
    get onConnected() {
      return function _onConnected(...args: unknown[]) {
        if (typeof onConnected === 'function') {
          return onConnected(...args);
        }
      };
    },
    get onError() {
      return function _onError(...args: unknown[]) {
        if (typeof onError === 'function') {
          return onError(...args);
        }
      };
    },
    get onChatting() {
      return function _onChatting(...args: unknown[]) {
        if (typeof onChatting === 'function') {
          return onChatting(...args);
        }
      };
    },
    get onStreamChatting() {
      return function _onStreamChatting(...args: unknown[]) {
        if (typeof onStreamChatting === 'function') {
          return onStreamChatting(...args);
        }
      };
    },
    get onReasoningStart() {
      return function _onReasoningStart(info: ReasoningStartInfo) {
        if (typeof onReasoningStart === 'function') {
          onReasoningStart(info);
        } else if (
          typeof (brain as Partial<BrainEngine>)?.onReasoningStart ===
          'function'
        ) {
          (brain as Partial<BrainEngine>).onReasoningStart!(info);
        }
      };
    },
    get onReasoningChunk() {
      return function _onReasoningChunk(info: ReasoningChunkInfo) {
        if (typeof onReasoningChunk === 'function') {
          onReasoningChunk(info);
        } else if (
          typeof (brain as Partial<BrainEngine>)?.onReasoningChunk ===
          'function'
        ) {
          (brain as Partial<BrainEngine>).onReasoningChunk!(info);
        }
      };
    },
    get onReasoningEnd() {
      return function _onReasoningEnd(info: ReasoningEndInfo) {
        if (typeof onReasoningEnd === 'function') {
          onReasoningEnd(info);
        } else if (
          typeof (brain as Partial<BrainEngine>)?.onReasoningEnd === 'function'
        ) {
          (brain as Partial<BrainEngine>).onReasoningEnd!(info);
        }
      };
    },
    get reasoning() {
      const brainReasoning = (brain as Partial<BrainEngine>)?.reasoning;
      return typeof brainReasoning === 'object' && brainReasoning !== null
        ? brainReasoning
        : _reasoning;
    },
    set reasoning(value) {
      _reasoning = value;
      if (typeof brain === 'object' && brain !== null) {
        (brain as Partial<BrainEngine>).reasoning = value;
      }
    },

    model: resolvedModel,
    get headers(): Readonly<Record<string, string>> {
      return Object.freeze({ ..._headers });
    },
    set headers(newHeaders: Record<string, string>) {
      _headers = sanitizeAiProviderHeaders(newHeaders);
    },
    get enabled() {
      return _enabled;
    },
    set enabled(value: boolean) {
      if (typeof value === 'boolean') {
        _enabled = value;
      }
    },
    autoPing: resolvedAutoPing,
    status: DEFAULT_AI_PROVIDER_STATUS as AiProviderStatus,
    isReady: false,
    pendingPing: null,
    async ping(fetchOptions: RequestInit | null = null): Promise<boolean> {
      if (this.enabled === false) {
        this.status = AI_PROVIDER_STATUS_MAP.IDLE;
        this.isReady = false;
        return false;
      }
      this.status = AI_PROVIDER_STATUS_MAP.CONNECTING;
      try {
        await this.onConnecting(fetchOptions, this);
        const targetUrl = resolveAiProviderEndpoint(
          this.baseUrl,
          this.pingUrl || resolveAiProviderPingUrl(this.baseUrl)
        );
        const customHeaders =
          typeof fetchOptions?.headers === 'object' &&
          fetchOptions.headers !== null
            ? (fetchOptions.headers as Record<string, string>)
            : {};
        const hasHeaders =
          Object.keys(_headers).length > 0 ||
          Object.keys(customHeaders).length > 0;
        const resolvedPingOptions: RequestInit | null =
          hasHeaders === true ||
          (typeof fetchOptions === 'object' && fetchOptions !== null)
            ? {
                method: 'GET',
                ...(fetchOptions || {}),
                headers: {
                  ..._headers,
                  ...customHeaders
                }
              }
            : fetchOptions;
        const response = await fetch(
          targetUrl,
          resolvedPingOptions as RequestInit
        );
        this.isReady = response.ok === true;
        this.status =
          response.ok === true
            ? AI_PROVIDER_STATUS_MAP.CONNECTED
            : AI_PROVIDER_STATUS_MAP.ERROR;
        if (response.ok === true) {
          await this.onConnected(response, fetchOptions, this);
        } else {
          const statusError = new Error(
            `[AiProvider] Ping failed with HTTP status ${response.status} (${response.statusText})`
          );
          await this.onError(statusError, fetchOptions, this);
        }
        return response.ok === true;
      } catch (error) {
        this.isReady = false;
        this.status = AI_PROVIDER_STATUS_MAP.ERROR;
        await this.onError(error, fetchOptions, this);
        return false;
      }
    },
    async chat(
      messages: LLMMessage[] | Array<Record<string, unknown>>,
      onDeltaOrFetchOptions?:
        | ((
            chunkDelta: string,
            accumulatedText: string,
            engine?: unknown,
            brain?: unknown,
            rawChunk?: unknown
          ) => void)
        | unknown,
      tools?: ToolDefinition[]
    ): Promise<AiProviderChatResult> {
      try {
        if (
          this.autoPing === AI_PROVIDER_PING_STRATEGY_MAP.LAZY &&
          this.status === AI_PROVIDER_STATUS_MAP.IDLE
        ) {
          await this.ping(
            typeof onDeltaOrFetchOptions === 'object' &&
              onDeltaOrFetchOptions !== null
              ? (onDeltaOrFetchOptions as RequestInit)
              : null
          ).catch(() => false);
        }
        const onDelta =
          typeof onDeltaOrFetchOptions === 'function'
            ? (onDeltaOrFetchOptions as (
                chunkDelta: string,
                accumulatedText: string,
                engine?: unknown,
                brain?: unknown,
                rawChunk?: unknown
              ) => void)
            : null;
        const fetchOptions =
          typeof onDeltaOrFetchOptions === 'object' &&
          onDeltaOrFetchOptions !== null
            ? (onDeltaOrFetchOptions as RequestInit)
            : null;
        const defaultFetchOptions: RequestInit = {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ..._headers
          }
        };
        const sanitizedMessages =
          Array.isArray(messages) === true
            ? messages.map((messageItem) => {
                if (typeof messageItem !== 'object' || messageItem === null) {
                  return messageItem;
                }
                const typedItem = messageItem as Record<string, unknown>;
                let safeContent = '';
                if (typeof typedItem.content === 'string') {
                  safeContent = typedItem.content;
                } else if (
                  typeof typedItem.content === 'object' &&
                  typedItem.content !== null
                ) {
                  const contentObj = typedItem.content as Record<
                    string,
                    unknown
                  >;
                  if (typeof contentObj.text === 'string') {
                    safeContent = contentObj.text;
                  } else if (typeof contentObj.content === 'string') {
                    safeContent = contentObj.content;
                  } else {
                    safeContent = JSON.stringify(typedItem.content);
                  }
                } else if (
                  typeof typedItem.content !== 'undefined' &&
                  typedItem.content !== null
                ) {
                  safeContent = String(typedItem.content);
                }
                return {
                  ...typedItem,
                  content: safeContent
                };
              })
            : [];

        const defaultPayload: Record<string, unknown> = {
          model: this.model,
          messages: sanitizedMessages,
          ...(typeof this.temperature === 'number' &&
          Number.isFinite(this.temperature) === true &&
          this.temperature >= 0
            ? { temperature: this.temperature }
            : {}),
          max_tokens: this.maxTokens,
          stream: this.isStream,
          ...(this.reasoning?.mode === REASONING_MODE_MAP.never
            ? {
                extra_body: { enable_thinking: false },
                enable_thinking: false
              }
            : this.reasoning?.mode === REASONING_MODE_MAP.always ||
                this.reasoning?.mode === REASONING_MODE_MAP.auto
              ? {
                  extra_body: { enable_thinking: true },
                  enable_thinking: true
                }
              : {})
        };

        if (Array.isArray(tools) === true && tools.length > 0) {
          const openAiTools = toOpenAiTools(tools);
          if (openAiTools.length > 0) {
            defaultPayload.tools = openAiTools;
          }
        }

        let resolvedFetchOptions = fetchOptions;
        const createOptionsFn = this.createFetchOptions as
          | ((
              messages: LLMMessage[] | Array<Record<string, unknown>>,
              model: string,
              defaultFetchOptions: RequestInit,
              engine: AiProviderEngine
            ) => Promise<RequestInit> | RequestInit)
          | null;
        if (typeof createOptionsFn === 'function') {
          const currentFetchOptions = await createOptionsFn(
            messages,
            this.model,
            defaultFetchOptions,
            this
          );
          if (
            typeof currentFetchOptions === 'object' &&
            currentFetchOptions !== null
          ) {
            resolvedFetchOptions = currentFetchOptions;
          }
        }

        if (
          typeof resolvedFetchOptions !== 'object' ||
          resolvedFetchOptions === null
        ) {
          resolvedFetchOptions = defaultFetchOptions;
        } else {
          resolvedFetchOptions.headers = {
            ...(defaultFetchOptions.headers as Record<string, string>),
            ...((resolvedFetchOptions.headers as Record<string, string>) || {})
          };
          if (
            typeof resolvedFetchOptions.method !== 'string' ||
            resolvedFetchOptions.method === ''
          ) {
            resolvedFetchOptions.method = 'POST';
          }
        }

        const createPayloadFn = this.createFetchPayload as
          | ((
              messages: LLMMessage[] | Array<Record<string, unknown>>,
              tools: ToolDefinition[] | undefined,
              model: string,
              defaultPayload: Record<string, unknown>,
              fetchOptions: RequestInit,
              engine: AiProviderEngine
            ) =>
              | Promise<BodyInit | null | undefined>
              | BodyInit
              | null
              | undefined)
          | null;
        if (typeof createPayloadFn === 'function') {
          const currentPayload = await createPayloadFn(
            messages,
            tools,
            this.model,
            defaultPayload,
            resolvedFetchOptions,
            this
          );
          if (
            typeof currentPayload !== 'undefined' &&
            currentPayload !== null
          ) {
            resolvedFetchOptions.body = currentPayload;
          }
        }

        if (typeof resolvedFetchOptions.body === 'undefined') {
          resolvedFetchOptions.body = JSON.stringify(defaultPayload);
        }

        const targetChatUrl = resolveAiProviderEndpoint(
          this.baseUrl,
          this.chatUrl || '/chat/completions'
        );

        const response = await fetch(targetChatUrl, resolvedFetchOptions);

        if (response.ok !== true) {
          let errorMsg = `HTTP ${response.status} ${response.statusText}`;
          try {
            const errorText = await response.text();
            if (typeof errorText === 'string' && errorText !== '') {
              errorMsg += ` - ${errorText}`;
            }
          } catch (_parseError) {
            // Ignore parse error
          }
          throw new Error(errorMsg);
        }

        const formatResponseFn = this.responseFormat as
          | ((
              response: Response,
              fetchOptions: RequestInit,
              messages: LLMMessage[] | Array<Record<string, unknown>>,
              engine: AiProviderEngine
            ) => Promise<unknown> | unknown)
          | null;
        if (typeof formatResponseFn === 'function') {
          return (await formatResponseFn(
            response,
            resolvedFetchOptions,
            messages,
            this
          )) as AiProviderChatResult;
        }

        if (
          this.isStream === true &&
          typeof onDelta === 'function' &&
          response.body &&
          typeof response.body.getReader === 'function'
        ) {
          const reader = response.body.getReader();
          const decoder = new TextDecoder('utf-8');
          let buffer = '';
          let streamFinishReason: string = LLM_FINISH_REASON_MAP.STOP;
          const toolCallsMap: Record<
            number,
            {
              id: string;
              type: string;
              function: { name: string; arguments: string };
            }
          > = {};
          let hasToolCalls = false;

          const parser = createStreamParser({
            model: this.model,
            mode: this.reasoning?.mode,
            onReasoningStart: (info) => this.onReasoningStart?.(info),
            onReasoningChunk: (info) => this.onReasoningChunk?.(info),
            onReasoningEnd: (info) => this.onReasoningEnd?.(info),
            onAnswerChunk: (chunkDelta, accumulatedAnswer, rawChunk) => {
              onDelta(chunkDelta, accumulatedAnswer, this, brain, rawChunk);
              this.onStreamChatting(chunkDelta, accumulatedAnswer, brain);
            }
          });

          while (true) {
            const { done, value } = await reader.read();
            if (done === true) {
              break;
            }
            buffer += decoder.decode(value, { stream: true });
            const lines = buffer.split('\n');
            buffer = lines.pop() ?? '';

            for (let i = 0; i < lines.length; i++) {
              const line = lines[i].trim();
              if (line === '' || line.startsWith(':')) {
                continue;
              }
              if (line.startsWith('data:')) {
                const dataStr = line.slice(5).trim();
                if (dataStr === '[DONE]') {
                  continue;
                }
                try {
                  const parsed = JSON.parse(dataStr) as {
                    choices?: Array<{
                      delta?: {
                        content?: string;
                        reasoning_content?: string;
                        reasoning?: string;
                        tool_calls?: Array<{
                          index?: number;
                          id?: string;
                          function?: {
                            name?: string;
                            arguments?: string;
                          };
                        }>;
                      };
                      finish_reason?: string;
                    }>;
                  };
                  const choice = parsed?.choices?.[0];
                  if (
                    typeof choice?.finish_reason === 'string' &&
                    choice.finish_reason !== ''
                  ) {
                    streamFinishReason = choice.finish_reason;
                  }
                  const delta = choice?.delta;
                  if (
                    Array.isArray(delta?.tool_calls) === true &&
                    delta.tool_calls.length > 0
                  ) {
                    hasToolCalls = true;
                    delta.tool_calls.forEach((toolCallDelta) => {
                      const callIndex =
                        typeof toolCallDelta.index === 'number'
                          ? toolCallDelta.index
                          : 0;
                      if (toolCallsMap[callIndex] === undefined) {
                        toolCallsMap[callIndex] = {
                          id: toolCallDelta.id || `call_${callIndex}`,
                          type: 'function',
                          function: { name: '', arguments: '' }
                        };
                      }
                      if (
                        typeof toolCallDelta.id === 'string' &&
                        toolCallDelta.id !== ''
                      ) {
                        toolCallsMap[callIndex].id = toolCallDelta.id;
                      }
                      if (typeof toolCallDelta.function?.name === 'string') {
                        toolCallsMap[callIndex].function.name +=
                          toolCallDelta.function.name;
                      }
                      if (
                        typeof toolCallDelta.function?.arguments === 'string'
                      ) {
                        toolCallsMap[callIndex].function.arguments +=
                          toolCallDelta.function.arguments;
                      }
                    });
                  } else {
                    parser.feed(parsed);
                  }
                } catch (_jsonErr) {
                  parser.feed(dataStr);
                }
              }
            }
          }

          if (buffer.trim() !== '') {
            const line = buffer.trim();
            if (line.startsWith('data:')) {
              const dataStr = line.slice(5).trim();
              if (dataStr !== '[DONE]') {
                try {
                  const parsed = JSON.parse(dataStr);
                  parser.feed(parsed);
                } catch (_e) {
                  parser.feed(dataStr);
                }
              }
            }
          }

          const parseResult = parser.finish();

          if (hasToolCalls === true) {
            const toolCalls = Object.values(toolCallsMap);
            const toolMessage = {
              role: CHAT_ROLE_MAP.ASSISTANT,
              content: parseResult.answer,
              tool_calls: toolCalls
            };
            this.onChatting(toolMessage, messages, brain);
            return {
              type: 'tool_calls',
              toolCalls,
              message: toolMessage,
              finishReason: streamFinishReason
            };
          }

          const fallbackStreamToolCalls = extractToolCallsFromText(
            parseResult.answer
          );
          if (fallbackStreamToolCalls.length > 0) {
            const toolMessage = {
              role: CHAT_ROLE_MAP.ASSISTANT,
              content: parseResult.answer,
              tool_calls: fallbackStreamToolCalls
            };
            this.onChatting(toolMessage, messages, brain);
            return {
              type: 'tool_calls',
              toolCalls: fallbackStreamToolCalls,
              message: toolMessage,
              finishReason: streamFinishReason
            };
          }

          this.onChatting(parseResult.answer, messages, brain);
          return {
            type: 'text',
            content: parseResult.answer,
            reasoning: parseResult.reasoning,
            reasoningTimeMs: parseResult.reasoningTimeMs,
            finishReason: streamFinishReason
          };
        }

        const result = (await response.json()) as {
          choices?: Array<{
            message?: {
              content?: string;
              reasoning_content?: string;
              reasoning?: string;
              thinking?: string;
              tool_calls?: unknown[];
            };
            finish_reason?: string;
          }>;
          done_reason?: string;
        };
        let toolCalls: unknown = null;
        const extractToolCallsFn = this.extractToolCalls as
          | ((
              result: unknown,
              engine: AiProviderEngine
            ) => Promise<unknown> | unknown)
          | null;
        if (typeof extractToolCallsFn === 'function') {
          toolCalls = await extractToolCallsFn(result, this);
        } else {
          toolCalls = result?.choices?.[0]?.message?.tool_calls || null;
        }

        const choice = result?.choices?.[0];
        const finishReason =
          typeof choice?.finish_reason === 'string' &&
          choice.finish_reason !== ''
            ? choice.finish_reason
            : typeof result?.done_reason === 'string' &&
                result.done_reason !== ''
              ? result.done_reason
              : LLM_FINISH_REASON_MAP.STOP;

        const rawContent = choice?.message?.content || '';
        const parser = createStreamParser({
          model: this.model,
          mode: this.reasoning?.mode,
          onReasoningStart: (info) => this.onReasoningStart?.(info),
          onReasoningChunk: (info) => this.onReasoningChunk?.(info),
          onReasoningEnd: (info) => this.onReasoningEnd?.(info)
        });
        parser.feed(choice || result || rawContent);
        const parseResult = parser.finish();

        if (
          (toolCalls === null ||
            (Array.isArray(toolCalls) === true && toolCalls.length === 0)) &&
          typeof rawContent === 'string' &&
          rawContent !== ''
        ) {
          const fallbackToolCalls = extractToolCallsFromText(
            parseResult.answer !== '' ? parseResult.answer : rawContent
          );
          if (fallbackToolCalls.length > 0) {
            toolCalls = fallbackToolCalls;
          }
        }

        if (Array.isArray(toolCalls) === true && toolCalls.length > 0) {
          return {
            type: 'tool_calls',
            toolCalls,
            message: choice?.message || {
              role: CHAT_ROLE_MAP.ASSISTANT,
              content: parseResult.answer,
              tool_calls: toolCalls
            },
            finishReason
          };
        }

        this.onChatting(result, messages, brain);
        return {
          type: 'text',
          content: parseResult.answer,
          reasoning: parseResult.reasoning,
          reasoningTimeMs: parseResult.reasoningTimeMs,
          finishReason
        };
      } catch (error) {
        console.error('[AiProvider] 請求或回應解析失敗:', error);
        this.isReady = false;
        throw error;
      }
    }
  };

  if (aiProvider?.enabled === true) {
    if (resolvedAutoPing === AI_PROVIDER_PING_STRATEGY_MAP.EAGER) {
      aiProvider.pendingPing = aiProvider.ping().catch(() => false);
    }
  }

  return aiProvider;
}

/**
 * Executes a conversational query using the server-side AI Provider backend with auto-continuation support.
 *
 * @param brainEngine - Brain engine instance.
 * @param question - User question text.
 */
export async function chatWithAiProvider(
  brainEngine: BrainEngine | Record<string, unknown>,
  question: string
): Promise<string | void> {
  const engine = brainEngine as Partial<BrainEngine>;
  try {
    if (typeof engine.onSpokenDisplayTextChange === 'function') {
      engine.onSpokenDisplayTextChange(
        getBrainMessage(engine, 'brain.thinking')
      );
    }
    if (typeof engine.onSentimentChange === 'function') {
      engine.onSentimentChange('thinking');
    }

    let messages: LLMMessage[];
    if (typeof engine.buildLLMMessages === 'function') {
      messages = await engine.buildLLMMessages(
        question,
        BRAIN_ENGINE_TYPE_MAP.AI_PROVIDER
      );
    } else {
      messages = await buildDefaultLLMMessages(
        engine,
        question,
        BRAIN_ENGINE_TYPE_MAP.AI_PROVIDER
      );
    }
    const tools =
      typeof engine.getTools === 'function' ? engine.getTools() : [];

    let streamMessageId: string | void = undefined;
    if (engine.aiProvider?.isStream === true) {
      if (typeof engine.onStreamStart === 'function') {
        engine.onStreamStart();
      }
      if (typeof engine.addChatMessage === 'function') {
        streamMessageId = engine.addChatMessage('assistant', '', {
          streaming: true
        });
      }
    }

    const onDeltaCallback =
      engine.aiProvider?.isStream === true
        ? (
            chunkDelta: string,
            currentStreamText: string,
            _engine?: unknown,
            _brain?: unknown,
            rawChunk?: unknown
          ) => {
            if (typeof engine.onSpokenDisplayTextChange === 'function') {
              engine.onSpokenDisplayTextChange(currentStreamText);
            }
            if (
              typeof engine.updateChatMessage === 'function' &&
              typeof streamMessageId === 'string'
            ) {
              engine.updateChatMessage(streamMessageId, currentStreamText, {
                streaming: true
              });
            }
            if (typeof engine.applyEmotionFromText === 'function') {
              engine.applyEmotionFromText(currentStreamText);
            }
            if (typeof engine.onStreamChunk === 'function') {
              engine.onStreamChunk(chunkDelta, rawChunk);
            }
          }
        : null;

    const chatResponse = (await engine.aiProvider?.chat(
      messages,
      onDeltaCallback,
      tools
    )) as
      | {
          type?: string;
          toolCalls?: ParsedToolCall[];
          content?: string;
          reasoning?: string;
          reasoningTimeMs?: number;
          finishReason?: string;
        }
      | string
      | null
      | undefined;

    if (
      typeof chatResponse === 'object' &&
      chatResponse !== null &&
      chatResponse.type === 'tool_calls'
    ) {
      if (
        typeof engine.updateChatMessage === 'function' &&
        typeof streamMessageId === 'string'
      ) {
        engine.updateChatMessage(streamMessageId, '', { streaming: false });
      }
      return await executeToolCallsLoop(
        engine as BrainEngine,
        chatResponse,
        messages,
        BRAIN_ENGINE_TYPE_MAP.AI_PROVIDER
      );
    }

    const initialText =
      typeof chatResponse === 'string'
        ? chatResponse
        : typeof chatResponse?.content === 'string'
          ? chatResponse.content
          : '';
    const chatResponseObj =
      typeof chatResponse === 'object' && chatResponse !== null
        ? chatResponse
        : null;
    let finishReason =
      typeof chatResponseObj?.finishReason === 'string'
        ? chatResponseObj.finishReason
        : LLM_FINISH_REASON_MAP.STOP;
    const initialReasoning =
      typeof chatResponseObj?.reasoning === 'string' &&
      chatResponseObj.reasoning !== ''
        ? chatResponseObj.reasoning
        : undefined;
    const initialReasoningTimeMs =
      typeof chatResponseObj?.reasoningTimeMs === 'number' &&
      Number.isFinite(chatResponseObj.reasoningTimeMs) === true
        ? chatResponseObj.reasoningTimeMs
        : undefined;

    if (initialText.trim() === '') {
      throw new Error(
        'AI Provider 回應為空或格式錯誤 (response is empty or malformed)'
      );
    }

    let accumulatedText = initialText.trim();
    const enableAutoContinue = engine.enableAutoContinue === true;
    const maxAutoContinuations =
      typeof engine.maxAutoContinuations === 'number' &&
      Number.isFinite(engine.maxAutoContinuations) === true &&
      engine.maxAutoContinuations > 0
        ? engine.maxAutoContinuations
        : DEFAULT_MAX_AUTO_CONTINUATIONS;
    const autoContinueMode =
      engine.autoContinueMode || DEFAULT_AUTO_CONTINUE_MODE;

    let continuationIndex = 0;
    let currentMessages = [...messages];
    let currentAssistantContent = initialText.trim();
    let chatMessageId: string | void = undefined;

    if (
      enableAutoContinue === true &&
      finishReason === LLM_FINISH_REASON_MAP.LENGTH
    ) {
      if (autoContinueMode === AUTO_CONTINUE_MODE_MAP.STREAM) {
        if (typeof engine.addChatMessage === 'function') {
          chatMessageId = engine.addChatMessage('assistant', accumulatedText);
        }
        if (typeof engine.applyEmotionFromText === 'function') {
          engine.applyEmotionFromText(accumulatedText);
        }
        if (
          engine.aiProvider?.isStream !== true &&
          typeof engine.onSpokenAudioPlayNow === 'function'
        ) {
          engine.onSpokenAudioPlayNow(accumulatedText);
        }
      }

      while (
        finishReason === LLM_FINISH_REASON_MAP.LENGTH &&
        continuationIndex < maxAutoContinuations
      ) {
        continuationIndex++;
        const continuePrompt = resolveAutoContinuePrompt(
          engine,
          continuationIndex,
          accumulatedText
        );

        if (typeof engine.onAutoContinueStart === 'function') {
          engine.onAutoContinueStart({
            continuationIndex,
            maxContinuations: maxAutoContinuations,
            accumulatedText
          });
        }

        currentMessages = [
          ...currentMessages,
          {
            role: CHAT_ROLE_MAP.ASSISTANT,
            content: currentAssistantContent
          },
          {
            role: CHAT_ROLE_MAP.USER,
            content: continuePrompt
          }
        ];

        const continueResponse = (await engine.aiProvider?.chat(
          currentMessages,
          null,
          []
        )) as
          | { content?: string; finishReason?: string }
          | string
          | null
          | undefined;

        const nextChunk =
          typeof continueResponse === 'string'
            ? continueResponse
            : typeof continueResponse?.content === 'string'
              ? continueResponse.content
              : '';
        const continueResponseObj =
          typeof continueResponse === 'object' && continueResponse !== null
            ? continueResponse
            : null;
        finishReason =
          typeof continueResponseObj?.finishReason === 'string'
            ? continueResponseObj.finishReason
            : LLM_FINISH_REASON_MAP.STOP;

        if (nextChunk.trim() === '') {
          break;
        }

        accumulatedText += '\n' + nextChunk.trim();
        currentAssistantContent = nextChunk.trim();

        if (typeof engine.onAutoContinueResume === 'function') {
          engine.onAutoContinueResume({
            continuationIndex,
            maxContinuations: maxAutoContinuations,
            accumulatedText,
            chunk: nextChunk.trim()
          });
        }

        if (autoContinueMode === AUTO_CONTINUE_MODE_MAP.STREAM) {
          if (typeof engine.updateChatMessage === 'function') {
            engine.updateChatMessage(
              typeof chatMessageId === 'string' ? chatMessageId : '',
              accumulatedText,
              { streaming: false }
            );
          }
          if (typeof engine.applyEmotionFromText === 'function') {
            engine.applyEmotionFromText(nextChunk.trim());
          }
          if (typeof engine.onSpokenAudioPlayNow === 'function') {
            engine.onSpokenAudioPlayNow(nextChunk.trim());
          }
        }
      }

      if (typeof engine.onAutoContinueEnd === 'function') {
        engine.onAutoContinueEnd({
          totalContinuations: continuationIndex,
          maxContinuations: maxAutoContinuations,
          accumulatedText,
          reason: finishReason
        });
      }

      if (autoContinueMode === AUTO_CONTINUE_MODE_MAP.BUFFERED) {
        if (typeof engine.emitAnswer === 'function') {
          if (
            typeof initialReasoning === 'string' ||
            typeof initialReasoningTimeMs === 'number'
          ) {
            return engine.emitAnswer(
              accumulatedText,
              initialReasoning,
              initialReasoningTimeMs
            );
          }
          return engine.emitAnswer(accumulatedText);
        }
        return;
      } else {
        if (engine.memory?.enabled === true) {
          if (
            typeof initialReasoning === 'string' ||
            typeof initialReasoningTimeMs === 'number'
          ) {
            engine.memory.addTurn(
              'assistant',
              accumulatedText,
              initialReasoning,
              initialReasoningTimeMs
            );
          } else {
            engine.memory.addTurn('assistant', accumulatedText);
          }
        }
        if (typeof engine.triggerRollingSummaryIfNeeded === 'function') {
          engine.triggerRollingSummaryIfNeeded();
        }
        return;
      }
    }

    if (engine.aiProvider?.isStream === true) {
      if (engine.memory?.enabled === true) {
        if (
          typeof initialReasoning === 'string' ||
          typeof initialReasoningTimeMs === 'number'
        ) {
          engine.memory.addTurn(
            'assistant',
            accumulatedText,
            initialReasoning,
            initialReasoningTimeMs
          );
        } else {
          engine.memory.addTurn('assistant', accumulatedText);
        }
      }
      if (
        typeof engine.updateChatMessage === 'function' &&
        typeof streamMessageId === 'string'
      ) {
        engine.updateChatMessage(streamMessageId, accumulatedText, {
          streaming: false,
          reasoning: initialReasoning,
          reasoningTimeMs: initialReasoningTimeMs
        });
      }
      if (typeof engine.applyEmotionFromText === 'function') {
        engine.applyEmotionFromText(accumulatedText);
      }
      if (typeof engine.onStreamEnd === 'function') {
        engine.onStreamEnd(accumulatedText);
      }
      if (typeof engine.triggerRollingSummaryIfNeeded === 'function') {
        engine.triggerRollingSummaryIfNeeded();
      }
      return accumulatedText;
    }

    if (typeof engine.emitAnswer === 'function') {
      if (
        typeof initialReasoning === 'string' ||
        typeof initialReasoningTimeMs === 'number'
      ) {
        return engine.emitAnswer(
          accumulatedText,
          initialReasoning,
          initialReasoningTimeMs
        );
      }
      return engine.emitAnswer(accumulatedText);
    }
  } catch (error) {
    console.error('[AiProvider] chatWithAiProvider 執行失敗:', error);
    throw error;
  }
}
