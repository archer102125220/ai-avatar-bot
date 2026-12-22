import { assignPropertySafely } from '@/core/utils';
import { notifyWidgetError } from './options';
import type {
  AiAvatarWidget,
  AvatarBotStore,
  I18nEngine,
  GetEnginesFn
} from './types';
import type { AutoContinueState } from './pipeline-stream';

export interface UserPipelineParams {
  getWidget: () => AiAvatarWidget;
  rootStore: AvatarBotStore;
  i18nEngine?: I18nEngine | null;
  getEngines: GetEnginesFn;
  autoContinueState: AutoContinueState;
}

/**
 * Creates the user input handling pipeline (`handleUser`).
 */
export function createUserPipeline({
  getWidget,
  rootStore,
  i18nEngine,
  getEngines,
  autoContinueState
}: UserPipelineParams): (text?: string | null) => void {
  return function handleUser(rawText?: string | null): void {
    const text = typeof rawText === 'string' ? rawText : '';
    const { brainEngine, speechEngine, skinEngine, toolsEngine } = getEngines();

    autoContinueState.isActive = false;
    autoContinueState.continuationIndex = 0;
    autoContinueState.maxContinuations = 0;
    autoContinueState.accumulatedText = '';

    if (typeof text === 'string' && text !== '') {
      if (typeof speechEngine?.stopSpeaking === 'function') {
        speechEngine.stopSpeaking();
      }
      if (typeof brainEngine?.addChatMessage === 'function') {
        brainEngine.addChatMessage('user', text);
      }
      if (speechEngine !== null && typeof speechEngine === 'object') {
        assignPropertySafely(
          speechEngine,
          'spokenDisplayText',
          typeof i18nEngine?.t === 'function'
            ? i18nEngine.t('brain.userPrefix', { text })
            : '你：' + text,
          'speechEngine'
        );
      }
    }

    if (
      typeof text === 'string' &&
      text !== '' &&
      toolsEngine !== null &&
      typeof toolsEngine === 'object'
    ) {
      if (
        typeof toolsEngine.pendingToolConfirmation === 'string' &&
        toolsEngine.pendingToolConfirmation !== '' &&
        toolsEngine.continueToolConfirmation(text) === true
      ) {
        return;
      }
      if (
        typeof toolsEngine.pendingToolChoice === 'object' &&
        toolsEngine.pendingToolChoice !== null &&
        toolsEngine.continueToolChoice(text) === true
      ) {
        return;
      }
      if (
        typeof toolsEngine.pendingToolInput === 'object' &&
        toolsEngine.pendingToolInput !== null &&
        toolsEngine.continueToolInput(text) === true
      ) {
        return;
      }
    }

    if (
      brainEngine?.memory?.enabled === true &&
      typeof text === 'string' &&
      text !== ''
    ) {
      if (/忘記我|清除記憶|forget me/i.test(text) === true) {
        if (typeof brainEngine.memory.clear === 'function') {
          brainEngine.memory.clear();
        }
        if (speechEngine !== null && typeof speechEngine === 'object') {
          assignPropertySafely(
            speechEngine,
            'spokenAudioText',
            typeof i18nEngine?.t === 'function'
              ? i18nEngine.t('brain.wipeMemory')
              : '好，我把記憶都清掉了，我們重新認識吧！',
            'speechEngine'
          );
        }
        return;
      }
      if (typeof brainEngine.memory.captureName === 'function') {
        brainEngine.memory.captureName(text);
      }
      if (typeof brainEngine.memory.addTurn === 'function') {
        brainEngine.memory.addTurn('user', text);
      }
    }

    if (
      toolsEngine !== null &&
      typeof toolsEngine === 'object' &&
      typeof toolsEngine.routeTool === 'function'
    ) {
      const routedTool = toolsEngine.routeTool(text);
      if (
        Array.isArray(routedTool?.ambiguous) === true &&
        routedTool.ambiguous.length > 0
      ) {
        if (speechEngine !== null && typeof speechEngine === 'object') {
          assignPropertySafely(
            speechEngine,
            'isProcessing',
            false,
            'speechEngine'
          );
        }
        toolsEngine.offerToolChoices(text, routedTool.ambiguous, {
          skinEngine,
          brainEngine,
          speechEngine,
          aiAvatarWidget: getWidget(),
          store: rootStore,
          i18nEngine
        });
        return;
      }
      if (typeof routedTool?.match === 'object' && routedTool.match !== null) {
        if (speechEngine !== null && typeof speechEngine === 'object') {
          assignPropertySafely(
            speechEngine,
            'isProcessing',
            false,
            'speechEngine'
          );
        }
        toolsEngine.prepareTool(
          routedTool.match.tool,
          text,
          {
            confidence: routedTool.match.score,
            reason: routedTool.match.reason
          },
          {},
          {
            skinEngine,
            brainEngine,
            speechEngine,
            aiAvatarWidget: getWidget(),
            store: rootStore,
            i18nEngine
          }
        );
        return;
      }
    }

    if (speechEngine !== null && typeof speechEngine === 'object') {
      assignPropertySafely(speechEngine, 'isProcessing', true, 'speechEngine');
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

    const resetThinkingGesture = (): void => {
      const currentSkin = getEngines().skinEngine;
      if (
        typeof currentSkin === 'object' &&
        currentSkin !== null &&
        currentSkin.gestureName === 'thinking'
      ) {
        assignPropertySafely(
          currentSkin,
          'gestureName',
          'neutral',
          'skinEngine'
        );
      }
    };

    const handleAnswerError = (error: unknown): void => {
      console.error('[AvatarBot] brainEngine.answerQuestion failed:', error);
      resetThinkingGesture();
      const currentSpeech = getEngines().speechEngine;
      if (
        currentSpeech !== null &&
        typeof currentSpeech === 'object' &&
        currentSpeech.isSpeaking !== true
      ) {
        assignPropertySafely(
          currentSpeech,
          'isProcessing',
          false,
          'speechEngine'
        );
      }
      const resolvedWidget = getWidget();
      notifyWidgetError(resolvedWidget, error, 'Answer pipeline error');
    };

    if (typeof brainEngine?.answerQuestion === 'function') {
      try {
        const answerResult: unknown = brainEngine.answerQuestion(text);
        if (
          typeof answerResult === 'object' &&
          answerResult !== null &&
          'then' in answerResult &&
          typeof (answerResult as Promise<unknown>).then === 'function'
        ) {
          (answerResult as Promise<unknown>).then(
            () => {
              resetThinkingGesture();
            },
            (error: unknown) => {
              handleAnswerError(error);
            }
          );
        } else {
          resetThinkingGesture();
        }
      } catch (error: unknown) {
        handleAnswerError(error);
      }
    } else {
      resetThinkingGesture();
      if (
        speechEngine !== null &&
        typeof speechEngine === 'object' &&
        speechEngine.isSpeaking !== true
      ) {
        assignPropertySafely(
          speechEngine,
          'isProcessing',
          false,
          'speechEngine'
        );
      }
    }
  };
}
