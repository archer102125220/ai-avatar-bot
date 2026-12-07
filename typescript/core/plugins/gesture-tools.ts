import {
  DEFAULT_SUPPORTED_GESTURES,
  DEFAULT_GESTURE_TOOL_NAME,
  TOOL_ROUTING_MODE_MAP,
  TOOL_RESULT_MODE_MAP,
  TOOL_SCHEMA_TYPE_MAP
} from '@/core/constants';
import type { ToolRoutingMode, ToolResultMode } from '@/core/types';
import type { ToolDefinition } from '@/core/tools';
import type { SkinEngine } from '@/core/skin';

/**
 * Options for configuring the body gesture tools plugin.
 */
export interface GestureToolsPluginOptions {
  /** Function providing the SkinEngine instance when used standalone. */
  getSkinEngine?: () => SkinEngine | null;
  /** List of supported body gesture / animation names. */
  gestures?: readonly string[];
  /** Name of the tool registered for gesture dispatching. */
  toolName?: string;
  /** Natural language description explaining to the LLM when to call this tool. */
  description?: string;
  /** Routing decision mode ('client' | 'ai' | 'hybrid'). */
  routingMode?: ToolRoutingMode;
  /** Result handling mode ('ai_summary' | 'direct'). */
  resultMode?: ToolResultMode;
  /**
   * 是否需要使用者點擊核准確認。
   * 人像肢體動作預設為 false（由 AI 直接驅動人像，不阻礙流暢對話）。
   */
  requiresConfirmation?: boolean;
  /** Optional callback fired when a body gesture is triggered. */
  onGestureTrigger?:
    ((gestureName: string, context?: Record<string, unknown>) => void) | null;
}

/**
 * Factory function to create the body gesture control tools plugin.
 *
 * @param options - Plugin configuration options.
 * @returns Array of registered tool definitions.
 */
export function createGestureToolsPlugin(
  options: GestureToolsPluginOptions = {}
): ToolDefinition[] {
  const {
    getSkinEngine = null,
    gestures = DEFAULT_SUPPORTED_GESTURES,
    toolName = DEFAULT_GESTURE_TOOL_NAME,
    description = '當對話情境需要搭配肢體動作（如揮手道別、鞠躬致謝、放鬆、登場、點讚或等待姿勢）時呼叫此工具。',
    routingMode = TOOL_ROUTING_MODE_MAP.AI,
    resultMode = TOOL_RESULT_MODE_MAP.AI_SUMMARY,
    requiresConfirmation = false,
    onGestureTrigger = null
  } = options;

  const validGestures: string[] =
    Array.isArray(gestures) === true && gestures.length > 0
      ? Array.from(gestures)
      : Array.from(DEFAULT_SUPPORTED_GESTURES);

  const safeToolName =
    typeof toolName === 'string' && toolName !== ''
      ? toolName
      : DEFAULT_GESTURE_TOOL_NAME;

  return [
    {
      name: safeToolName,
      description,
      routingMode,
      resultMode,
      requiresConfirmation,
      inputSchema: {
        type: TOOL_SCHEMA_TYPE_MAP.OBJECT,
        properties: {
          gesture: {
            type: TOOL_SCHEMA_TYPE_MAP.STRING,
            enum: validGestures,
            description: '要播放的肢體動作名稱'
          }
        },
        required: ['gesture']
      },
      execute: async (
        executionPayloadOrArgs: unknown,
        fallbackContext?: Record<string, unknown>
      ) => {
        const isExecutionPayloadObject =
          typeof executionPayloadOrArgs === 'object' &&
          executionPayloadOrArgs !== null;

        const payloadRecord = isExecutionPayloadObject
          ? (executionPayloadOrArgs as Record<string, unknown>)
          : null;

        const resolvedArgs =
          payloadRecord !== null && payloadRecord.args !== undefined
            ? (payloadRecord.args as Record<string, unknown>)
            : payloadRecord !== null
              ? payloadRecord
              : {};

        const resolvedContext =
          payloadRecord !== null && payloadRecord.context !== undefined
            ? (payloadRecord.context as Record<string, unknown>)
            : typeof fallbackContext === 'object' && fallbackContext !== null
              ? fallbackContext
              : {};

        const gesture = resolvedArgs?.gesture;
        const safeGesture = typeof gesture === 'string' ? gesture.trim() : '';
        if (safeGesture === '') {
          return { success: false, reason: 'Invalid gesture' };
        }

        const skinEngineFromGetter =
          typeof getSkinEngine === 'function' ? getSkinEngine() : null;
        const targetSkinEngine =
          skinEngineFromGetter !== null && skinEngineFromGetter !== undefined
            ? (skinEngineFromGetter as unknown as Record<string, unknown>)
            : (resolvedContext?.skinEngine as
                Record<string, unknown> | undefined);

        if (
          typeof targetSkinEngine === 'object' &&
          targetSkinEngine !== null &&
          typeof targetSkinEngine.playGesture === 'function'
        ) {
          try {
            await (
              targetSkinEngine.playGesture as (
                gestureName: string
              ) => Promise<void> | void
            )(safeGesture);
          } catch (error: unknown) {
            console.warn(
              '[AvatarBot] Failed to play gesture in gesture tool:',
              safeGesture,
              error
            );
          }
        } else {
          console.warn(
            'Skin engine is not available for gesture tool:',
            safeGesture
          );
        }

        if (typeof onGestureTrigger === 'function') {
          onGestureTrigger(safeGesture, resolvedContext);
        }

        return {
          success: true,
          currentGesture: safeGesture
        };
      }
    }
  ];
}
