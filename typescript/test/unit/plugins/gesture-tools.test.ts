import { describe, it, expect, vi } from 'vitest';
import { createGestureToolsPlugin } from '@/core/plugins/gesture-tools';
import {
  DEFAULT_SUPPORTED_GESTURES,
  DEFAULT_GESTURE_TOOL_NAME,
  TOOL_ROUTING_MODE_MAP,
  TOOL_RESULT_MODE_MAP,
  TOOL_SCHEMA_TYPE_MAP
} from '@/core/constants';
import type { ToolDefinition } from '@/core/tools/types';
import type { SkinEngine } from '@core';

interface ExecutableGestureTool extends ToolDefinition {
  inputSchema: NonNullable<ToolDefinition['inputSchema']>;
  execute: NonNullable<ToolDefinition['execute']>;
}

describe('Gesture Tools Plugin', () => {
  it('should generate valid gesture tool definition with defaults', () => {
    const tools = createGestureToolsPlugin();

    expect(Array.isArray(tools)).toBe(true);
    expect(tools.length).toBe(1);

    const tool = tools[0] as ExecutableGestureTool;
    expect(tool.name).toBe(DEFAULT_GESTURE_TOOL_NAME);
    expect(tool.routingMode).toBe(TOOL_ROUTING_MODE_MAP.AI);
    expect(tool.resultMode).toBe(TOOL_RESULT_MODE_MAP.AI_SUMMARY);
    expect(tool.requiresConfirmation).toBe(false);
    expect(tool.inputSchema.type).toBe(TOOL_SCHEMA_TYPE_MAP.OBJECT);
    expect(tool.inputSchema.properties?.gesture?.enum).toEqual(
      DEFAULT_SUPPORTED_GESTURES
    );
    expect(tool.inputSchema.required).toEqual(['gesture']);
    expect(typeof tool.execute).toBe('function');
  });

  it('should accept custom toolName, custom gestures list, and custom routing/result modes', () => {
    const customGestures = ['bow', 'goodbye'] as const;
    const tools = createGestureToolsPlugin({
      toolName: 'custom_gesture_tool',
      gestures: customGestures,
      routingMode: 'client',
      resultMode: 'direct',
      requiresConfirmation: true
    });

    const tool = tools[0] as ExecutableGestureTool;
    expect(tool.name).toBe('custom_gesture_tool');
    expect(tool.routingMode).toBe('client');
    expect(tool.resultMode).toBe('direct');
    expect(tool.requiresConfirmation).toBe(true);
    expect(tool.inputSchema.properties?.gesture?.enum).toEqual([
      'bow',
      'goodbye'
    ]);
  });

  it('should execute successfully via targetSkinEngine.playGesture and trigger callback', async () => {
    const mockSkinEngine = {
      playGesture: vi.fn(async () => {})
    };
    const onGestureTrigger = vi.fn();

    const tools = createGestureToolsPlugin({
      getSkinEngine: () => mockSkinEngine as unknown as SkinEngine,
      onGestureTrigger
    });

    const tool = tools[0] as ExecutableGestureTool;
    const result = await tool.execute(
      { gesture: 'bow' },
      { customContext: true }
    );

    expect(result).toEqual({
      success: true,
      currentGesture: 'bow'
    });
    expect(mockSkinEngine.playGesture).toHaveBeenCalledWith('bow');
    expect(onGestureTrigger).toHaveBeenCalledWith('bow', {
      customContext: true
    });
  });

  it('should execute via context.skinEngine.playGesture and recover gracefully when playGesture rejects', async () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const mockSkinEngine = {
      playGesture: vi.fn(async () => {
        throw new Error('GestureNotFoundError');
      })
    };

    const tools = createGestureToolsPlugin();
    const tool = tools[0] as ExecutableGestureTool;

    const result = await tool.execute({
      args: { gesture: 'goodbye' },
      context: { skinEngine: mockSkinEngine }
    });

    expect(result).toEqual({
      success: true,
      currentGesture: 'goodbye'
    });
    expect(mockSkinEngine.playGesture).toHaveBeenCalledWith('goodbye');
    expect(warnSpy).toHaveBeenCalledWith(
      '[AvatarBot] Failed to play gesture in gesture tool:',
      'goodbye',
      expect.any(Error)
    );
    warnSpy.mockRestore();
  });

  it('should return failure if gesture argument is empty or invalid', async () => {
    const tools = createGestureToolsPlugin();
    const tool = tools[0] as ExecutableGestureTool;

    expect(await tool.execute({ gesture: '' })).toEqual({
      success: false,
      reason: 'Invalid gesture'
    });
    expect(await tool.execute({})).toEqual({
      success: false,
      reason: 'Invalid gesture'
    });
  });

  it('should warn when skin engine or playGesture is not available', async () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const tools = createGestureToolsPlugin({
      getSkinEngine: () => null
    });
    const tool = tools[0] as ExecutableGestureTool;

    const result = await tool.execute({ gesture: 'waiting' }, {});
    expect(result).toEqual({
      success: true,
      currentGesture: 'waiting'
    });
    expect(warnSpy).toHaveBeenCalledWith(
      'Skin engine is not available for gesture tool:',
      'waiting'
    );
    warnSpy.mockRestore();
  });
});
