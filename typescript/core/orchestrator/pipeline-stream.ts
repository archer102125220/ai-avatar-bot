import { drainSentences } from '@/core/speech';
import { assignPropertySafely, isNonProductionEnv } from '@/core/utils';
import { callOptionEvent } from './options';
import type { AiAvatarWidget, AvatarBotOptions, GetEnginesFn } from './types';
import type {
  AutoContinueStartInfo,
  AutoContinueResumeInfo,
  AutoContinueEndInfo,
  ReasoningStartInfo,
  ReasoningChunkInfo,
  ReasoningEndInfo
} from '@/core/types';

export interface AutoContinueState {
  isActive: boolean;
  continuationIndex: number;
  maxContinuations: number;
  accumulatedText: string;
}

export interface StreamSpeechState {
  sentenceBuffer: string;
}

export interface StreamPipelineParams {
  getWidget: () => AiAvatarWidget;
  options: AvatarBotOptions;
  getEngines: GetEnginesFn;
  autoContinueState: AutoContinueState;
  streamSpeechState: StreamSpeechState;
}

export interface StreamPipeline {
  getStreamSpeechId: () => number | null;
  setStreamSpeechId: (id: number | null) => void;
  isThinking: () => boolean;
  onStreamStart: () => void;
  onStreamChunk: (chunkDelta: string, rawChunk?: unknown) => void;
  onStreamEnd: (fullText: string) => void;
  onReasoningStart: (info?: ReasoningStartInfo) => void;
  onReasoningChunk: (info?: ReasoningChunkInfo) => void;
  onReasoningEnd: (info?: ReasoningEndInfo) => void;
  onAutoContinueStart: (info: AutoContinueStartInfo) => void;
  onAutoContinueWait: (info: AutoContinueStartInfo) => void;
  onAutoContinueResume: (info: AutoContinueResumeInfo) => void;
  onAutoContinueEnd: (info: AutoContinueEndInfo) => void;
  onInterrupt: () => void;
  onSpeechWait: (speechSequenceId?: number | string) => void;
}

/**
 * Creates the Brain streaming text and Speech audio/lip-sync synchronization pipeline (Stream Pipeline).
 */
export function createStreamPipeline({
  getWidget,
  options,
  getEngines,
  autoContinueState,
  streamSpeechState
}: StreamPipelineParams): StreamPipeline {
  let streamSpeechId: number | null = null;
  let hasSpeechStarted = false;
  let isThinkingState = false;

  const resolveWidget = (): AiAvatarWidget => getWidget();

  function ensureSpeechStarted(): void {
    if (hasSpeechStarted === true) {
      return;
    }
    hasSpeechStarted = true;
    const { speechEngine, skinEngine } = getEngines();
    if (
      speechEngine !== null &&
      typeof speechEngine === 'object' &&
      speechEngine.isMuted !== true
    ) {
      const nextSpeechId = speechEngine.beginSpeech();
      streamSpeechId =
        typeof nextSpeechId === 'number' &&
        Number.isFinite(nextSpeechId) === true
          ? nextSpeechId
          : null;
    } else {
      streamSpeechId = null;
    }
    if (typeof skinEngine === 'object' && skinEngine !== null) {
      if (skinEngine.gestureName === 'thinking') {
        assignPropertySafely(
          skinEngine,
          'gestureName',
          'neutral',
          'skinEngine'
        );
      }
    }
    const widgetInstance = resolveWidget();
    if (typeof widgetInstance?.uiDom?.updateBubble === 'function') {
      widgetInstance.uiDom.updateBubble(undefined, { isThinking: false });
    } else if (widgetInstance?.uiDom?.bubbleEl instanceof HTMLElement) {
      widgetInstance.uiDom.bubbleEl.removeAttribute('css-is-thinking');
    }
  }

  return {
    getStreamSpeechId: () => streamSpeechId,
    setStreamSpeechId: (id: number | null) => {
      streamSpeechId =
        typeof id === 'number' && Number.isFinite(id) === true ? id : null;
      hasSpeechStarted = streamSpeechId !== null;
    },
    isThinking: () => isThinkingState,

    onStreamStart() {
      const { speechEngine } = getEngines();
      if (speechEngine !== null && typeof speechEngine === 'object') {
        assignPropertySafely(
          speechEngine,
          'isProcessing',
          true,
          'speechEngine'
        );
      }
      isThinkingState = false;
      hasSpeechStarted = false;
      streamSpeechId = null;
      streamSpeechState.sentenceBuffer = '';
      callOptionEvent(options, resolveWidget(), 'onStreamStart');
    },

    onReasoningStart(info?: ReasoningStartInfo) {
      isThinkingState = true;
      const { speechEngine, skinEngine } = getEngines();
      if (speechEngine !== null && typeof speechEngine === 'object') {
        assignPropertySafely(
          speechEngine,
          'isProcessing',
          true,
          'speechEngine'
        );
      }
      if (typeof skinEngine === 'object' && skinEngine !== null) {
        if (skinEngine.gestureName !== undefined) {
          assignPropertySafely(
            skinEngine,
            'gestureName',
            'thinking',
            'skinEngine'
          );
        }
        if (typeof skinEngine.setEmotion === 'function') {
          skinEngine.setEmotion('thinking');
        }
      }
      const widgetInstance = resolveWidget();
      const activeReasoning =
        widgetInstance?.store?.getState?.().reasoning ?? options.reasoning;
      if (activeReasoning?.showThinkingInBubble !== false) {
        const i18n = widgetInstance?.i18nEngine;
        const thinkingText =
          typeof i18n?.t === 'function'
            ? i18n.t('brain.thinking')
            : '讓我想想…';
        if (typeof widgetInstance?.uiDom?.updateBubble === 'function') {
          widgetInstance.uiDom.updateBubble(thinkingText, {
            show: true,
            isThinking: true
          });
        } else if (widgetInstance?.uiDom?.bubbleEl instanceof HTMLElement) {
          widgetInstance.uiDom.bubbleEl.textContent = thinkingText;
          widgetInstance.uiDom.bubbleEl.setAttribute('css-is-show', 'true');
          widgetInstance.uiDom.bubbleEl.setAttribute('css-is-thinking', 'true');
        }
      }
      const safeInfo = typeof info === 'object' && info !== null ? info : {};
      callOptionEvent(options, resolveWidget(), 'onReasoningStart', safeInfo);
    },

    onReasoningChunk(info?: ReasoningChunkInfo) {
      const safeInfo =
        typeof info === 'object' && info !== null
          ? info
          : { chunkDelta: '', accumulatedReasoning: '' };
      callOptionEvent(options, resolveWidget(), 'onReasoningChunk', safeInfo);
    },

    onReasoningEnd(info?: ReasoningEndInfo) {
      isThinkingState = false;
      const { skinEngine } = getEngines();
      if (typeof skinEngine === 'object' && skinEngine !== null) {
        if (skinEngine.gestureName === 'thinking') {
          assignPropertySafely(
            skinEngine,
            'gestureName',
            'neutral',
            'skinEngine'
          );
        }
        if (typeof skinEngine.setEmotion === 'function') {
          skinEngine.setEmotion('neutral');
        }
      }
      const widgetInstance = resolveWidget();
      if (typeof widgetInstance?.uiDom?.updateBubble === 'function') {
        widgetInstance.uiDom.updateBubble(undefined, { isThinking: false });
      } else if (widgetInstance?.uiDom?.bubbleEl instanceof HTMLElement) {
        widgetInstance.uiDom.bubbleEl.removeAttribute('css-is-thinking');
      }
      const safeInfo =
        typeof info === 'object' && info !== null
          ? info
          : { fullReasoning: '', durationMs: 0 };
      callOptionEvent(options, resolveWidget(), 'onReasoningEnd', safeInfo);
    },

    onStreamChunk(chunkDelta: string, rawChunk?: unknown) {
      ensureSpeechStarted();

      const { speechEngine } = getEngines();
      if (
        streamSpeechId !== null &&
        speechEngine !== null &&
        typeof speechEngine === 'object'
      ) {
        if (
          typeof speechEngine.speakSeq === 'number' &&
          streamSpeechId !== speechEngine.speakSeq
        ) {
          return;
        }
        streamSpeechState.sentenceBuffer += chunkDelta;
        for (const sentence of drainSentences(streamSpeechState, false)) {
          speechEngine.pushSpeech(streamSpeechId, sentence);
        }
      } else if (
        speechEngine !== null &&
        typeof speechEngine === 'object' &&
        speechEngine.isMuted === true
      ) {
        streamSpeechState.sentenceBuffer += chunkDelta;
        drainSentences(streamSpeechState, false);
        assignPropertySafely(
          speechEngine,
          'spokenDisplayText',
          streamSpeechState.sentenceBuffer,
          'speechEngine'
        );
      }

      callOptionEvent(
        options,
        resolveWidget(),
        'onStreamChunk',
        chunkDelta,
        rawChunk
      );
    },

    /**
     * Callback invoked when the Brain LLM stream completes.
     * Flushes any remaining text to the speech synthesis queue and emits the `onStreamEnd` event.
     */
    onStreamEnd(fullText: string) {
      const { speechEngine, skinEngine } = getEngines();

      if (
        speechEngine !== null &&
        typeof speechEngine === 'object' &&
        speechEngine.isMuted !== true
      ) {
        if (hasSpeechStarted === false) {
          const remainingSentences = drainSentences(streamSpeechState, true);
          if (remainingSentences.length > 0) {
            const nextSpeechId = speechEngine.beginSpeech();
            streamSpeechId =
              typeof nextSpeechId === 'number' &&
              Number.isFinite(nextSpeechId) === true
                ? nextSpeechId
                : null;
            hasSpeechStarted = true;
            if (streamSpeechId !== null) {
              for (const sentence of remainingSentences) {
                speechEngine.pushSpeech(streamSpeechId, sentence);
              }
              speechEngine.endSpeech(streamSpeechId);
            } else if (typeof speechEngine?.onUtteranceEnd === 'function') {
              speechEngine.onUtteranceEnd();
            }
          } else if (typeof speechEngine?.onUtteranceEnd === 'function') {
            speechEngine.onUtteranceEnd();
          }
        } else if (
          streamSpeechId !== null &&
          (typeof speechEngine.speakSeq !== 'number' ||
            streamSpeechId === speechEngine.speakSeq)
        ) {
          const remainingSentences = drainSentences(streamSpeechState, true);
          for (const sentence of remainingSentences) {
            speechEngine.pushSpeech(streamSpeechId, sentence);
          }
          speechEngine.endSpeech(streamSpeechId);
        } else if (
          streamSpeechId === null &&
          typeof speechEngine?.onUtteranceEnd === 'function'
        ) {
          speechEngine.onUtteranceEnd();
        }
      } else if (
        speechEngine !== null &&
        typeof speechEngine === 'object' &&
        speechEngine.isMuted === true
      ) {
        drainSentences(streamSpeechState, true);
        assignPropertySafely(
          speechEngine,
          'spokenDisplayText',
          fullText,
          'speechEngine'
        );
        if (typeof speechEngine?.onUtteranceEnd === 'function') {
          speechEngine.onUtteranceEnd();
        }
      } else if (
        streamSpeechId === null &&
        typeof speechEngine?.onUtteranceEnd === 'function'
      ) {
        speechEngine.onUtteranceEnd();
      }

      if (typeof skinEngine === 'object' && skinEngine !== null) {
        if (skinEngine.gestureName === 'thinking') {
          assignPropertySafely(
            skinEngine,
            'gestureName',
            'neutral',
            'skinEngine'
          );
        }
      }

      const widgetInstance = resolveWidget();
      const safeFullText = typeof fullText === 'string' ? fullText.trim() : '';

      if (safeFullText !== '') {
        if (speechEngine !== null && typeof speechEngine === 'object') {
          assignPropertySafely(
            speechEngine,
            'spokenDisplayText',
            safeFullText,
            'speechEngine'
          );
        }
        if (typeof widgetInstance?.uiDom?.updateBubble === 'function') {
          widgetInstance.uiDom.updateBubble(safeFullText, {
            show: true,
            isThinking: false
          });
        } else if (widgetInstance?.uiDom?.bubbleEl instanceof HTMLElement) {
          widgetInstance.uiDom.bubbleEl.textContent = safeFullText;
          widgetInstance.uiDom.bubbleEl.setAttribute('css-is-show', 'true');
          widgetInstance.uiDom.bubbleEl.removeAttribute('css-is-thinking');
        }
      } else if (
        hasSpeechStarted === false &&
        (typeof speechEngine?.spokenDisplayText !== 'string' ||
          speechEngine.spokenDisplayText === '')
      ) {
        if (typeof widgetInstance?.uiDom?.updateBubble === 'function') {
          widgetInstance.uiDom.updateBubble('', {
            show: false,
            isThinking: false
          });
        } else if (widgetInstance?.uiDom?.bubbleEl instanceof HTMLElement) {
          widgetInstance.uiDom.bubbleEl.removeAttribute('css-is-thinking');
          widgetInstance.uiDom.bubbleEl.removeAttribute('css-is-show');
        }
      } else {
        if (typeof widgetInstance?.uiDom?.updateBubble === 'function') {
          widgetInstance.uiDom.updateBubble(undefined, { isThinking: false });
        } else if (widgetInstance?.uiDom?.bubbleEl instanceof HTMLElement) {
          widgetInstance.uiDom.bubbleEl.removeAttribute('css-is-thinking');
        }
      }

      isThinkingState = false;
      hasSpeechStarted = false;
      callOptionEvent(options, resolveWidget(), 'onStreamEnd', fullText);
    },

    onAutoContinueStart(info: AutoContinueStartInfo) {
      const infoObj =
        typeof info === 'object' && info !== null
          ? (info as unknown as Record<string, unknown>)
          : null;
      autoContinueState.isActive = true;
      autoContinueState.continuationIndex =
        typeof infoObj?.continuationIndex === 'number'
          ? infoObj.continuationIndex
          : 0;
      autoContinueState.maxContinuations =
        typeof infoObj?.maxContinuations === 'number'
          ? infoObj.maxContinuations
          : 0;
      autoContinueState.accumulatedText =
        typeof infoObj?.accumulatedText === 'string'
          ? infoObj.accumulatedText
          : '';
      callOptionEvent(options, resolveWidget(), 'onAutoContinueStart', info);
    },

    onAutoContinueWait(info: AutoContinueStartInfo) {
      const { skinEngine } = getEngines();
      if (typeof skinEngine === 'object' && skinEngine !== null) {
        if (typeof skinEngine.setEmotion === 'function') {
          skinEngine.setEmotion('thinking');
        } else if (skinEngine.gestureName !== undefined) {
          assignPropertySafely(
            skinEngine,
            'gestureName',
            'thinking',
            'skinEngine'
          );
        }
      }
      callOptionEvent(options, resolveWidget(), 'onAutoContinueWait', info);
    },

    onAutoContinueResume(info: AutoContinueResumeInfo) {
      const infoObj =
        typeof info === 'object' && info !== null
          ? (info as unknown as Record<string, unknown>)
          : null;
      autoContinueState.continuationIndex =
        typeof infoObj?.continuationIndex === 'number'
          ? infoObj.continuationIndex
          : 0;
      autoContinueState.maxContinuations =
        typeof infoObj?.maxContinuations === 'number'
          ? infoObj.maxContinuations
          : 0;
      autoContinueState.accumulatedText =
        typeof infoObj?.accumulatedText === 'string'
          ? infoObj.accumulatedText
          : '';
      callOptionEvent(options, resolveWidget(), 'onAutoContinueResume', info);
    },

    onAutoContinueEnd(info: AutoContinueEndInfo) {
      autoContinueState.isActive = false;
      callOptionEvent(options, resolveWidget(), 'onAutoContinueEnd', info);
    },

    onInterrupt() {
      const { brainEngine, skinEngine, speechEngine } = getEngines();
      isThinkingState = false;
      hasSpeechStarted = false;
      streamSpeechId = null;
      autoContinueState.isActive = false;
      autoContinueState.continuationIndex = 0;
      autoContinueState.maxContinuations = 0;
      autoContinueState.accumulatedText = '';
      if (typeof skinEngine === 'object' && skinEngine !== null) {
        if (skinEngine.gestureName === 'thinking') {
          assignPropertySafely(
            skinEngine,
            'gestureName',
            'neutral',
            'skinEngine'
          );
        }
      }
      if (speechEngine !== null && typeof speechEngine === 'object') {
        assignPropertySafely(
          speechEngine,
          'isProcessing',
          false,
          'speechEngine'
        );
      }
      const widgetInstance = resolveWidget();
      if (typeof widgetInstance?.uiDom?.updateBubble === 'function') {
        widgetInstance.uiDom.updateBubble(undefined, {
          show: false,
          isThinking: false
        });
      } else if (widgetInstance?.uiDom?.bubbleEl instanceof HTMLElement) {
        widgetInstance.uiDom.bubbleEl.removeAttribute('css-is-thinking');
      }
      // Defensive inference-cancellation hook for voice barge-in interrupts.
      // Currently takes effect when a custom `brainEngine` exposes `llm.controller` (AbortController-like).
      // TODO 1: Wire up built-in Brain inference cancellation (`aiProvider` AbortController,
      // `WebLLM` `interruptGenerate()`, and a unified `brainEngine.abort()` facade).
      const llmObj = brainEngine?.llm as Record<string, unknown> | undefined;
      const controller = llmObj?.controller as
        { abort?: () => void } | undefined;
      if (typeof controller?.abort === 'function') {
        try {
          controller.abort();
        } catch (error: unknown) {
          if (isNonProductionEnv() === true) {
            console.warn('[AvatarBot] Failed to abort LLM controller:', error);
          }
        }
      }
      callOptionEvent(options, widgetInstance, 'onInterrupt');
    },

    onSpeechWait(speechSequenceId?: number | string) {
      const { skinEngine } = getEngines();
      if (autoContinueState.isActive === true) {
        if (typeof skinEngine === 'object' && skinEngine !== null) {
          if (typeof skinEngine.setEmotion === 'function') {
            skinEngine.setEmotion('thinking');
          } else if (skinEngine.gestureName !== undefined) {
            assignPropertySafely(
              skinEngine,
              'gestureName',
              'thinking',
              'skinEngine'
            );
          }
        }
        callOptionEvent(options, resolveWidget(), 'onAutoContinueWait', {
          continuationIndex: autoContinueState.continuationIndex,
          maxContinuations: autoContinueState.maxContinuations,
          accumulatedText: autoContinueState.accumulatedText,
          speechSequenceId
        });
      }
    }
  };
}
