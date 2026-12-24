import { DEFAULT_LOCALE, LOCALE_MAP, SUPPORTED_LOCALES } from '@/core/i18n';
import { STATE_MAP, AVATAR_MODE_MAP } from '@/core/constants';
import { assignPropertySafely } from '@/core/utils';
import { setHistoryOpen, renderHistory } from './history';
import type { UiContext } from './types';

/**
 * Binds keyboard Enter key and send button click events for user question submission.
 */
export function bindTyping(context: UiContext | null = null): void {
  if (context === null) {
    return;
  }
  const questionInputEl = context.uiDom?.questionInputEl;
  if (questionInputEl instanceof HTMLInputElement === false) {
    console.error(
      '[aiAvatar bindTyping] context?.uiDom?.questionInputEl is not an HTMLElement'
    );
    return;
  }

  const handleSendMessage = () => {
    const text = questionInputEl.value.trim();
    if (typeof text !== 'string' || text === '') {
      return;
    }
    questionInputEl.value = '';
    if (typeof context.handleUser === 'function') {
      context.handleUser(text);
    }
  };
  if (context.uiDom?.sendButtonEl) {
    context.uiDom.sendButtonEl.onclick = handleSendMessage;
  }
  questionInputEl.addEventListener('keydown', (event: KeyboardEvent) => {
    if (
      event.key === 'Enter' &&
      event.isComposing !== true &&
      event.keyCode !== 229
    ) {
      event.preventDefault();
      handleSendMessage();
    }
  });
}

/**
 * Binds click events and interactive handlers for toolbar control buttons (mic, mute, speed, lang, history, LLM, minimize).
 */
export function bindUiEvent(context: UiContext | null = null): void {
  if (context === null) {
    return;
  }
  const uiDom = context.uiDom || {};

  if (uiDom.minimalEl instanceof HTMLElement) {
    uiDom.minimalEl.onclick = function () {
      assignPropertySafely(context, 'isMinimal', false, 'context');
      if ('isMinimal' in uiDom && uiDom.isMinimal !== false) {
        assignPropertySafely(uiDom, 'isMinimal', false, 'uiDom');
      }
    };
  }

  // ===== Control Bar =====
  if (uiDom.closeButtonEl instanceof HTMLElement) {
    uiDom.closeButtonEl.onclick = () => {
      if (context.isIframe === true) {
        if (typeof context.onMinimalTrigger === 'function') {
          context.onMinimalTrigger(true, context);
        }
      } else {
        assignPropertySafely(context, 'isMinimal', true, 'context');
        if ('isMinimal' in uiDom && uiDom.isMinimal !== true) {
          assignPropertySafely(uiDom, 'isMinimal', true, 'uiDom');
        }
      }
    };
  }

  if (uiDom.micButtonEl instanceof HTMLElement) {
    uiDom.micButtonEl.onclick = () => {
      const speechEngine = context.speechEngine;
      if (!speechEngine) {
        return;
      }
      const sessionEndedMsg =
        typeof context.i18nEngine?.t === 'function'
          ? context.i18nEngine.t('speech.sessionEnded')
          : '即時語音對話已結束。';

      if (context.avatarMode === AVATAR_MODE_MAP.companion) {
        const isIdle =
          speechEngine.isListening !== true &&
          speechEngine.isProcessing !== true;
        if (isIdle === true) {
          assignPropertySafely(
            speechEngine,
            'isContinuousSession',
            true,
            'speechEngine'
          );
          assignPropertySafely(
            speechEngine,
            'consecutiveNoSpeechCount',
            0,
            'speechEngine'
          );
          speechEngine.startListening?.();
        } else {
          assignPropertySafely(
            speechEngine,
            'isContinuousSession',
            false,
            'speechEngine'
          );
          speechEngine.stopVoiceSession?.(sessionEndedMsg);
        }
        return;
      }

      // Non-companion mode
      if (speechEngine.isSpeaking === true) {
        speechEngine.interruptForVoice?.();
        speechEngine.startListening?.();
      } else {
        const isActive =
          speechEngine.isListening === true ||
          speechEngine.isProcessing === true;
        if (isActive === true) {
          speechEngine.stopVoiceSession?.(sessionEndedMsg);
        } else {
          speechEngine.startListening?.();
        }
      }
    };
  }

  if (uiDom.muteButtonEl instanceof HTMLElement) {
    uiDom.muteButtonEl.onclick = () => {
      const speechEngine = context.speechEngine;
      if (!speechEngine) {
        return;
      }
      const muteButtonEl = uiDom.muteButtonEl;
      assignPropertySafely(
        speechEngine,
        'isMuted',
        !speechEngine.isMuted,
        'speechEngine'
      );
      muteButtonEl.textContent = speechEngine.isMuted === true ? '🔇' : '🔊';
      muteButtonEl.setAttribute(
        'aria-pressed',
        String(speechEngine.isMuted === true)
      );
      if (
        speechEngine.isMuted === true &&
        typeof speechEngine.stopSpeaking === 'function'
      ) {
        speechEngine.stopSpeaking();
      }
      uiDom.toast?.(
        speechEngine.isMuted === true
          ? typeof context.i18nEngine?.t === 'function'
            ? context.i18nEngine.t('ui.mute.muted')
            : '已靜音'
          : typeof context.i18nEngine?.t === 'function'
            ? context.i18nEngine.t('ui.mute.unmuted')
            : '已開啟語音'
      );
    };
  }

  if (uiDom.speedButtonEl instanceof HTMLElement) {
    uiDom.speedButtonEl.onclick = () => {
      const speechEngine = context.speechEngine;
      if (!speechEngine) {
        return;
      }
      const speedButtonEl = uiDom.speedButtonEl;
      const steps = [0.9, 1.0, 1.2, 1.4];
      const currentRate =
        typeof speechEngine.playbackRate === 'number' &&
        Number.isFinite(speechEngine.playbackRate) === true
          ? speechEngine.playbackRate
          : 1.0;
      const nextRate =
        steps[(steps.indexOf(currentRate) + 1) % steps.length] || 1.0;
      assignPropertySafely(
        speechEngine,
        'playbackRate',
        nextRate,
        'speechEngine'
      );
      const displayRate =
        typeof speechEngine.playbackRate === 'number' &&
        Number.isFinite(speechEngine.playbackRate) === true
          ? speechEngine.playbackRate
          : nextRate;
      speedButtonEl.textContent = displayRate.toFixed(1) + '×';
      uiDom.toast?.(
        typeof context.i18nEngine?.t === 'function'
          ? context.i18nEngine.t('ui.speed.text', {
              rate: displayRate.toFixed(1)
            })
          : '語速：' + displayRate.toFixed(1) + '×'
      );
    };
  }

  if (uiDom.langButtonEl instanceof HTMLElement) {
    uiDom.langButtonEl.onclick = () => {
      const locales = SUPPORTED_LOCALES;
      const currentLocale =
        context.locale || context.i18nEngine?.locale || DEFAULT_LOCALE;
      const nextLocale =
        locales[(locales.indexOf(currentLocale) + 1) % locales.length];

      if (
        context.i18nEngine &&
        typeof context.i18nEngine.setLocale === 'function'
      ) {
        context.i18nEngine.setLocale(nextLocale);
      } else {
        assignPropertySafely(context, 'locale', nextLocale, 'context');
      }

      uiDom.toast?.(
        typeof context.i18nEngine?.t === 'function'
          ? context.i18nEngine.t('ui.lang.statusText')
          : nextLocale === LOCALE_MAP.EN_US
            ? 'Language: English'
            : nextLocale === LOCALE_MAP.JA_JP
              ? '言語：日本語'
              : nextLocale === LOCALE_MAP.KO_KR
                ? '언어: 한국어'
                : '語言：繁體中文'
      );
    };
  }

  if (uiDom.historyButtonEl instanceof HTMLElement) {
    uiDom.historyButtonEl.onclick = () => {
      const isOpen =
        uiDom.historyPanelEl?.getAttribute('css-is-open') === 'true';
      setHistoryOpen(context, !isOpen);
    };
  }

  if (uiDom.historyPanelEl instanceof HTMLElement) {
    const btnHistoryClose =
      uiDom.historyPanelEl.querySelector('#btn-history-close');
    const btnHistoryClear =
      uiDom.historyPanelEl.querySelector('#btn-history-clear');

    if (btnHistoryClose instanceof HTMLElement) {
      btnHistoryClose.onclick = () => {
        setHistoryOpen(context, false);
      };
    }
    if (btnHistoryClear instanceof HTMLElement) {
      btnHistoryClear.onclick = () => {
        if (typeof context.brainEngine?.memory?.clear === 'function') {
          context.brainEngine.memory.clear();
        }
        if (Array.isArray(context.brainEngine?.chatLog) === true) {
          context.brainEngine.chatLog.length = 0;
        }
        renderHistory(context);
        uiDom.toast?.(
          typeof context.i18nEngine?.t === 'function'
            ? context.i18nEngine.t('ui.history.cleared')
            : '已清除這次的聊天紀錄'
        );
      };
    }
  }

  const llmButtonEl = uiDom.llmButtonEl;
  if (llmButtonEl instanceof HTMLElement) {
    llmButtonEl.onclick = async () => {
      const brainEngine = context.brainEngine;
      if (!brainEngine) {
        return;
      }

      if (brainEngine.aiProvider?.enabled === true) {
        const isServerReady =
          brainEngine.aiProvider.isReady === true ||
          (typeof brainEngine.aiProvider.ping === 'function'
            ? await brainEngine.aiProvider.ping()
            : false);
        llmButtonEl.textContent = isServerReady === true ? '🧠✓' : '🧠✗';
        if (isServerReady === true) {
          llmButtonEl.setAttribute('css-llm-on', 'true');
        } else {
          llmButtonEl.removeAttribute('css-llm-on');
        }
        llmButtonEl.setAttribute(
          'aria-pressed',
          String(isServerReady === true)
        );
        uiDom.toast?.(
          isServerReady === true
            ? 'AI 伺服器大腦運作中（' + brainEngine.aiProvider.model + '）🧠'
            : 'AI 伺服器連不上：確認 AI 伺服器在跑、且 AI_PROVIDER_ORIGINS 已允許這個網站。'
        );

        return;
      }
      if (brainEngine.llm?.isSupported !== true) {
        uiDom.toast?.(
          '這個裝置不支援 WebGPU，先用知識庫模式就好（功能一樣可用）。'
        );
        return;
      }
      const readyState = STATE_MAP.READY;
      const loadingState = STATE_MAP.LOADING;
      if (brainEngine.llm?.state === readyState) {
        uiDom.toast?.('AI 大腦已啟用，問我問題吧 🧠');
        return;
      } else if (
        typeof loadingState === 'string' &&
        brainEngine.llm?.state === loadingState
      ) {
        uiDom.toast?.(
          'AI 大腦載入中… ' +
            Math.round((brainEngine.llm.progress ?? 0) * 100) +
            '%'
        );
        return;
      }

      if (typeof brainEngine.llm?.load === 'function') {
        await brainEngine.llm.load();
      }
    };
  }
}
