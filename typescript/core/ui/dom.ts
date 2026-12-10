import '@/style/style.scss';
import type { I18nEngine } from '@/core/i18n';
import { AVATAR_MODE_MAP, DEFAULT_BUBBLE_DISMISS_MS } from '@/core/constants';
import { createUiStore } from './store';
import {
  applyHiddenFallback,
  applyOpacityHiddenFallback,
  applyStageMinimalFallback
} from './utils';
import type {
  UiDom,
  VoiceStatusOptions,
  MicStateOptions,
  UpdateBubbleOptions
} from './types';

/**
 * Initializes and mounts UI elements (dialogue bubble, suggestions container, history panel, control dock) into the target container.
 */
export function initUi(
  container: HTMLElement,
  stageEl?: HTMLElement | null,
  i18nEngine: I18nEngine | null = null
): UiDom | undefined {
  if (container instanceof HTMLElement === false) {
    console.error('[aiAvatar initUi] container is not an HTMLElement');
    return;
  }

  let resolvedStageEl: HTMLElement;
  if (typeof stageEl === 'undefined') {
    resolvedStageEl = document.createElement('div');
    resolvedStageEl.setAttribute('id', 'stage');
  } else if (stageEl instanceof HTMLElement) {
    resolvedStageEl = stageEl;
  } else {
    console.error('[aiAvatar initUi] stageEl is not an HTMLElement');
    return;
  }

  const store = createUiStore();
  let currentI18nEngine = i18nEngine;
  let bubbleTimer: ReturnType<typeof setTimeout> | null = null;

  if (
    ['relative', 'absolute', 'fixed', 'sticky'].includes(
      getComputedStyle(container).position
    ) === false
  ) {
    container.style.position = 'relative';
  }

  const bubbleEl = document.createElement('p');
  bubbleEl.setAttribute('id', 'bubble');
  const suggestionsEl = document.createElement('div');
  suggestionsEl.setAttribute('id', 'suggestions');
  suggestionsEl.setAttribute('css-is-close', 'false');
  const historyPanelEl = document.createElement('section');
  historyPanelEl.setAttribute('id', 'history-panel');
  historyPanelEl.setAttribute('aria-label', '聊天紀錄');
  historyPanelEl.setAttribute('data-i18n-aria', 'ui.history.title');
  historyPanelEl.inert = true;

  const historyHead = document.createElement('div');
  historyHead.setAttribute('class', 'history-head');
  const historyTitle = document.createElement('p');
  historyTitle.setAttribute('class', 'history-title');
  historyTitle.setAttribute('data-i18n', 'ui.history.title');
  historyTitle.textContent = '聊天紀錄';
  const historyNote = document.createElement('span');
  historyNote.setAttribute('class', 'history-note');
  historyNote.setAttribute('data-i18n', 'ui.history.note');
  historyNote.textContent = '只保留在這次開啟期間';
  historyTitle.appendChild(historyNote);
  const historyClear = document.createElement('button');
  historyClear.setAttribute('class', 'history-action');
  historyClear.setAttribute('id', 'btn-history-clear');
  historyClear.setAttribute('type', 'button');
  historyClear.setAttribute('data-i18n', 'ui.history.clear');
  historyClear.textContent = '清除';
  const historyClose = document.createElement('button');
  historyClose.setAttribute('class', 'history-action');
  historyClose.setAttribute('id', 'btn-history-close');
  historyClose.setAttribute('type', 'button');
  historyClose.setAttribute('aria-label', '關閉聊天紀錄');
  historyClose.setAttribute('data-i18n-aria', 'ui.history.closeAria');
  historyClose.textContent = '✕';
  historyHead.appendChild(historyTitle);
  historyHead.appendChild(historyClear);
  historyHead.appendChild(historyClose);

  const historyList = document.createElement('div');
  historyList.setAttribute('id', 'history-list');
  historyList.setAttribute('role', 'log');
  historyList.setAttribute('aria-live', 'polite');

  historyPanelEl.appendChild(historyHead);
  historyPanelEl.appendChild(historyList);

  const controlBarEl = document.createElement('div');
  controlBarEl.setAttribute('id', 'control-bar');

  const voiceLiveEl = document.createElement('div');
  voiceLiveEl.setAttribute('id', 'voice-live');
  voiceLiveEl.setAttribute('role', 'status');
  voiceLiveEl.setAttribute('aria-live', 'polite');
  const voiceDotEl = document.createElement('span');
  voiceDotEl.classList.add('voice-dot');
  voiceDotEl.setAttribute('aria-hidden', 'true');

  const voiceStatusEl = document.createElement('span');
  voiceStatusEl.setAttribute('id', 'voice-status');
  voiceStatusEl.setAttribute('data-i18n', 'ui.voice.standby');
  voiceStatusEl.textContent = '即時語音待命';

  const voiceMeterEl = document.createElement('span');
  voiceMeterEl.classList.add('voice-meter');
  voiceMeterEl.setAttribute('aria-hidden', 'true');

  const voiceLevelEl = document.createElement('i');
  voiceLevelEl.setAttribute('id', 'voice-level');
  voiceMeterEl.appendChild(voiceLevelEl);

  voiceLiveEl.appendChild(voiceDotEl);
  voiceLiveEl.appendChild(voiceStatusEl);
  voiceLiveEl.appendChild(voiceMeterEl);

  const dockRow1El = document.createElement('div');
  dockRow1El.classList.add('dock-row');

  const questionInputEl = document.createElement('input');
  questionInputEl.setAttribute('id', 'type-input');
  questionInputEl.setAttribute('type', 'text');
  questionInputEl.setAttribute('placeholder', '打字問我也可以…');
  questionInputEl.setAttribute('data-i18n-placeholder', 'ui.input.placeholder');
  questionInputEl.setAttribute('maxlength', '200');
  questionInputEl.setAttribute('aria-label', '輸入文字問題');
  questionInputEl.setAttribute('data-i18n-aria', 'ui.input.ariaLabel');

  const sendButtonEl = document.createElement('button');
  sendButtonEl.setAttribute('id', 'btn-send');
  sendButtonEl.classList.add('ctrl');
  sendButtonEl.classList.add('primary');
  sendButtonEl.setAttribute('aria-label', '送出文字問題');
  sendButtonEl.setAttribute('data-i18n-aria', 'ui.send.ariaLabel');
  const sendButtonSpan = document.createElement('span');
  sendButtonSpan.setAttribute('aria-hidden', 'true');
  sendButtonSpan.textContent = '➤';
  sendButtonEl.appendChild(sendButtonSpan);

  const dockRow2El = document.createElement('div');
  dockRow2El.classList.add('dock-row');
  dockRow2El.setAttribute('role', 'toolbar');
  dockRow2El.setAttribute('aria-label', '虛擬人控制列');
  dockRow2El.setAttribute('data-i18n-aria', 'ui.toolbar.ariaLabel');

  const micButtonEl = document.createElement('button');
  micButtonEl.setAttribute('id', 'btn-mic');
  micButtonEl.setAttribute(
    'aria-label',
    typeof currentI18nEngine?.t === 'function'
      ? currentI18nEngine.t('ui.mic.ariaLabel')
      : '開始即時語音對話'
  );
  micButtonEl.setAttribute('data-i18n-aria', 'ui.mic.ariaLabel');
  micButtonEl.setAttribute('aria-pressed', 'false');
  micButtonEl.classList.add('ctrl');
  micButtonEl.classList.add('primary');
  micButtonEl.textContent =
    typeof currentI18nEngine?.t === 'function'
      ? currentI18nEngine.t('ui.mic.live')
      : '🎙️ 即時';

  const skinModeButtonEl = document.createElement('button');
  skinModeButtonEl.setAttribute('id', 'btn-skin-mode');
  skinModeButtonEl.setAttribute('aria-label', '切換 2D / 3D 角色');
  skinModeButtonEl.setAttribute('data-i18n-aria', 'ui.skinMode.ariaLabel');
  skinModeButtonEl.setAttribute('css-is-hidden', 'true');
  skinModeButtonEl.classList.add('ctrl');
  skinModeButtonEl.textContent = '2D／3D';

  const muteButtonEl = document.createElement('button');
  muteButtonEl.setAttribute('id', 'btn-mute');
  muteButtonEl.setAttribute('aria-label', '靜音');
  muteButtonEl.setAttribute('data-i18n-aria', 'ui.mute.ariaLabel');
  muteButtonEl.setAttribute('aria-pressed', 'false');
  muteButtonEl.classList.add('ctrl');
  const muteButtonSpanEl = document.createElement('span');
  muteButtonSpanEl.setAttribute('aria-hidden', 'true');
  muteButtonSpanEl.textContent = '🔊';
  muteButtonEl.appendChild(muteButtonSpanEl);

  const llmButtonEl = document.createElement('button');
  llmButtonEl.setAttribute('id', 'btn-llm');
  llmButtonEl.setAttribute(
    'aria-label',
    '啟用瀏覽器內 AI 大腦（首次需下載模型）'
  );
  llmButtonEl.setAttribute('data-i18n-aria', 'ui.llm.ariaLabel');
  llmButtonEl.setAttribute('aria-pressed', 'false');
  llmButtonEl.classList.add('ctrl');
  const llmButtonSpanEl = document.createElement('span');
  llmButtonSpanEl.setAttribute('aria-hidden', 'true');
  llmButtonSpanEl.textContent = '🧠';
  llmButtonEl.appendChild(llmButtonSpanEl);

  const speedButtonEl = document.createElement('button');
  speedButtonEl.setAttribute('id', 'btn-speed');
  speedButtonEl.setAttribute('aria-label', '調整語速');
  speedButtonEl.setAttribute('data-i18n-aria', 'ui.speed.ariaLabel');
  speedButtonEl.setAttribute('aria-pressed', 'false');
  speedButtonEl.classList.add('ctrl');
  const speedButtonSpanEl = document.createElement('span');
  speedButtonSpanEl.setAttribute('aria-hidden', 'true');
  speedButtonSpanEl.textContent = '1.0×';
  speedButtonEl.append(speedButtonSpanEl);

  const langButtonEl = document.createElement('button');
  langButtonEl.setAttribute('id', 'btn-lang');
  langButtonEl.setAttribute('aria-label', '切換對話語言');
  langButtonEl.setAttribute('data-i18n-aria', 'ui.lang.ariaLabel');
  langButtonEl.classList.add('ctrl');
  langButtonEl.textContent =
    typeof currentI18nEngine?.labels?.shortLabel === 'string' &&
    currentI18nEngine.labels.shortLabel !== ''
      ? currentI18nEngine.labels.shortLabel
      : typeof currentI18nEngine?.labels?.label === 'string' &&
          currentI18nEngine.labels.label !== ''
        ? currentI18nEngine.labels.label
        : '繁中';

  const historyButtonEl = document.createElement('button');
  historyButtonEl.setAttribute('id', 'btn-history');
  historyButtonEl.setAttribute('aria-label', '開啟聊天紀錄');
  historyButtonEl.setAttribute('data-i18n-aria', 'ui.history.ariaLabel');
  historyButtonEl.setAttribute('aria-expanded', 'false');
  historyButtonEl.classList.add('ctrl');
  const historyButtonSpanEl = document.createElement('span');
  historyButtonSpanEl.setAttribute('aria-hidden', 'true');
  historyButtonSpanEl.textContent = '☰';
  historyButtonEl.appendChild(historyButtonSpanEl);

  const closeButtonEl = document.createElement('button');
  closeButtonEl.setAttribute('id', 'btn-close');
  closeButtonEl.setAttribute('aria-label', '收起助理');
  closeButtonEl.setAttribute('data-i18n-aria', 'ui.close.ariaLabel');
  closeButtonEl.classList.add('ctrl');
  const closeButtonSpanEl = document.createElement('span');
  closeButtonSpanEl.setAttribute('aria-hidden', 'true');
  closeButtonSpanEl.textContent = '✕';
  closeButtonEl.appendChild(closeButtonSpanEl);

  const directWarnEl = document.createElement('p');
  directWarnEl.setAttribute('id', 'direct-warn');
  directWarnEl.setAttribute('data-i18n-html', 'ui.directWarn');
  directWarnEl.textContent = '請透過 <code>embed.js</code> 載入此元件。';

  const minimalEl = document.createElement('button');
  minimalEl.type = 'button';
  minimalEl.className = 'aw-minimal';
  minimalEl.setAttribute('aria-label', '開啟 AI 虛擬人助理');
  minimalEl.setAttribute('data-i18n-aria', 'ui.minimal.ariaLabel');
  minimalEl.textContent = '💬';

  container.appendChild(minimalEl);

  resolvedStageEl.appendChild(bubbleEl);
  resolvedStageEl.appendChild(suggestionsEl);
  resolvedStageEl.appendChild(historyPanelEl);
  resolvedStageEl.appendChild(controlBarEl);
  controlBarEl.appendChild(voiceLiveEl);
  controlBarEl.appendChild(dockRow1El);
  controlBarEl.appendChild(dockRow2El);
  dockRow1El.appendChild(questionInputEl);
  dockRow1El.appendChild(sendButtonEl);
  dockRow2El.appendChild(micButtonEl);
  dockRow2El.appendChild(llmButtonEl);
  dockRow2El.appendChild(skinModeButtonEl);
  dockRow2El.appendChild(muteButtonEl);
  dockRow2El.appendChild(speedButtonEl);
  dockRow2El.appendChild(langButtonEl);
  dockRow2El.appendChild(historyButtonEl);
  dockRow2El.appendChild(closeButtonEl);
  container.appendChild(resolvedStageEl);
  container.appendChild(directWarnEl);

  const uiDom: UiDom = {
    getState: store.getState,
    setState: store.setState,
    subscribe: store.subscribe,
    get stageEl() {
      return resolvedStageEl;
    },
    get bubbleEl() {
      return bubbleEl;
    },
    get suggestionsEl() {
      return suggestionsEl;
    },
    get historyPanelEl() {
      return historyPanelEl;
    },
    get voiceLiveEl() {
      return voiceLiveEl;
    },
    get voiceStatusEl() {
      return voiceStatusEl;
    },
    get voiceLevelEl() {
      return voiceLevelEl;
    },
    get bubbleText() {
      return store.getState().bubbleText;
    },
    set bubbleText(value: string) {
      const safeText = typeof value === 'string' ? value : '';
      bubbleEl.textContent = safeText;
      store.setState({ bubbleText: safeText });
    },
    get isBubbleVisible() {
      return store.getState().isBubbleVisible;
    },
    set isBubbleVisible(value: boolean) {
      uiDom.updateBubble(undefined, { show: value === true });
    },
    get isThinking() {
      return store.getState().isThinking;
    },
    set isThinking(value: boolean) {
      uiDom.updateBubble(undefined, { isThinking: value === true });
    },
    get isHistoryOpen() {
      return store.getState().isHistoryOpen;
    },
    set isHistoryOpen(value: boolean) {
      store.setState({ isHistoryOpen: value === true });
    },
    get isMinimal() {
      return store.getState().isMinimal;
    },
    set isMinimal(value: boolean) {
      store.setState({ isMinimal: value === true });
    },
    toast(message: string, durationMs: number = DEFAULT_BUBBLE_DISMISS_MS) {
      if (typeof message !== 'string' || message === '') {
        return;
      }
      uiDom.updateBubble(message, {
        show: true,
        isThinking: false,
        autoDismissMs: durationMs
      });
    },
    updateVoiceStatus(options?: VoiceStatusOptions) {
      if (
        typeof options?.i18nEngine === 'object' &&
        options.i18nEngine !== null
      ) {
        currentI18nEngine = options.i18nEngine;
      }
      const prevState = store.getState();
      const nextIsContinuousSession =
        typeof options?.isContinuousSession === 'boolean'
          ? options.isContinuousSession
          : prevState.mic.isContinuousSession;
      const nextVoiceState =
        typeof options?.state === 'string'
          ? options.state
          : prevState.voiceLive.state;

      if (nextIsContinuousSession === true) {
        voiceLiveEl.setAttribute('css-is-active', 'true');
        applyHiddenFallback(voiceLiveEl, false);
        if (typeof options?.state === 'string' && options.state !== '') {
          voiceLiveEl.setAttribute('css-state', options.state);
        } else {
          voiceLiveEl.removeAttribute('css-state');
        }
      } else {
        voiceLiveEl.removeAttribute('css-is-active');
        voiceLiveEl.removeAttribute('css-state');
        applyHiddenFallback(voiceLiveEl, true);
      }

      let nextVoiceText = prevState.voiceLive.text;
      if (
        voiceStatusEl instanceof HTMLElement &&
        typeof options?.text !== 'undefined'
      ) {
        nextVoiceText =
          typeof options.text === 'string' && options.text !== ''
            ? options.text
            : typeof currentI18nEngine?.t === 'function'
              ? currentI18nEngine.t('ui.voice.standby')
              : '即時語音待命';
        voiceStatusEl.textContent = nextVoiceText;
      }

      let nextVoiceLevel = prevState.voiceLive.level;
      if (
        typeof options?.level === 'number' &&
        Number.isFinite(options.level) &&
        voiceLevelEl instanceof HTMLElement
      ) {
        nextVoiceLevel = Math.max(0, Math.min(100, options.level));
        voiceLevelEl.style.width = nextVoiceLevel + '%';
      }

      store.setState({
        mic: {
          ...prevState.mic,
          isContinuousSession: nextIsContinuousSession
        },
        voiceLive: {
          isActive: nextIsContinuousSession,
          text: nextVoiceText,
          state: nextIsContinuousSession === true ? nextVoiceState : '',
          level: nextVoiceLevel
        }
      });
    },
    updateMicState(options?: MicStateOptions) {
      const prevState = store.getState();
      const nextListening =
        typeof options?.isListening === 'boolean'
          ? options.isListening
          : prevState.mic.isListening;
      const nextIsContinuousSession =
        typeof options?.isContinuousSession === 'boolean'
          ? options.isContinuousSession
          : prevState.mic.isContinuousSession;
      const nextAvatarMode =
        typeof options?.avatarMode === 'string' && options.avatarMode !== ''
          ? options.avatarMode
          : prevState.avatarMode;

      if (
        typeof options?.i18nEngine === 'object' &&
        options.i18nEngine !== null
      ) {
        currentI18nEngine = options.i18nEngine;
      }

      store.setState({
        avatarMode: nextAvatarMode,
        mic: {
          isListening: nextListening,
          isContinuousSession: nextIsContinuousSession
        }
      });

      if (nextListening === true) {
        micButtonEl.setAttribute('css-state', 'listening');
      } else {
        micButtonEl.removeAttribute('css-state');
      }

      micButtonEl.setAttribute(
        'aria-pressed',
        String(nextIsContinuousSession === true)
      );

      const translate = (key: string, defaultValue: string) => {
        return typeof currentI18nEngine?.t === 'function'
          ? currentI18nEngine.t(key)
          : defaultValue;
      };

      micButtonEl.textContent =
        nextListening === true
          ? nextAvatarMode === AVATAR_MODE_MAP.companion
            ? translate('ui.mic.chatting', '● 對話中')
            : translate('ui.mic.listening', '● 聆聽中')
          : nextIsContinuousSession === true
            ? translate('ui.mic.convoStandby', '◌ 對話中')
            : translate('ui.mic.live', '🎙️ 即時');

      if (suggestionsEl instanceof HTMLElement) {
        const suggestionsIsClose =
          nextListening === true || nextIsContinuousSession === true;
        suggestionsEl.setAttribute('css-is-close', `${suggestionsIsClose}`);
        applyHiddenFallback(suggestionsEl, suggestionsIsClose);
      }
    },
    updateBubble(text?: string, options?: UpdateBubbleOptions) {
      if (bubbleTimer !== null) {
        clearTimeout(bubbleTimer);
        bubbleTimer = null;
      }

      const prevState = store.getState();
      let nextBubbleText = prevState.bubbleText;
      let nextIsBubbleVisible = prevState.isBubbleVisible;
      let nextIsThinking = prevState.isThinking;

      if (typeof text === 'string' && text !== '') {
        bubbleEl.textContent = text;
        nextBubbleText = text;
      }
      if (typeof options?.show === 'boolean') {
        nextIsBubbleVisible = options.show;
        if (options.show === true) {
          bubbleEl.setAttribute('css-is-show', 'true');
          if (bubbleEl.getAttribute('css-is-hidden') !== 'true') {
            applyOpacityHiddenFallback(bubbleEl, false);
          }
        } else {
          bubbleEl.removeAttribute('css-is-show');
          applyOpacityHiddenFallback(bubbleEl, true);
        }
      }
      if (typeof options?.isThinking === 'boolean') {
        nextIsThinking = options.isThinking;
        if (options.isThinking === true) {
          bubbleEl.setAttribute('css-is-thinking', 'true');
        } else {
          bubbleEl.removeAttribute('css-is-thinking');
        }
      }

      store.setState({
        bubbleText: nextBubbleText,
        isBubbleVisible: nextIsBubbleVisible,
        isThinking: nextIsThinking
      });

      if (
        typeof options?.autoDismissMs === 'number' &&
        Number.isFinite(options.autoDismissMs) &&
        options.autoDismissMs > 0
      ) {
        bubbleTimer = setTimeout(() => {
          bubbleTimer = null;
          bubbleEl.removeAttribute('css-is-show');
          applyOpacityHiddenFallback(bubbleEl, true);
          store.setState({ isBubbleVisible: false });
        }, options.autoDismissMs);
      }
    },
    get controlBarEl() {
      return controlBarEl;
    },
    get dockRow1El() {
      return dockRow1El;
    },
    get dockRow2El() {
      return dockRow2El;
    },
    get questionInputEl() {
      return questionInputEl;
    },
    get sendButtonEl() {
      return sendButtonEl;
    },
    get micButtonEl() {
      return micButtonEl;
    },
    get skinModeButtonEl() {
      return skinModeButtonEl;
    },
    get muteButtonEl() {
      return muteButtonEl;
    },
    get llmButtonEl() {
      return llmButtonEl;
    },
    get speedButtonEl() {
      return speedButtonEl;
    },
    get langButtonEl() {
      return langButtonEl;
    },
    get historyButtonEl() {
      return historyButtonEl;
    },
    get closeButtonEl() {
      return closeButtonEl;
    },
    get directWarnEl() {
      return directWarnEl;
    },
    get minimalEl() {
      return minimalEl;
    }
  };

  /**
   * Synchronizes the `[css-is-minimal]` state attribute, focus isolation (`inert`),
   * and defensive no-CSS fallbacks across `container`, `resolvedStageEl`, and `minimalEl`.
   *
   * @param isMinimal - `true` when minimized to floating launcher; `false` when expanded.
   */
  const syncMinimalDom = (isMinimal: boolean): void => {
    const minimalAttr = isMinimal === true ? 'true' : 'false';
    container.setAttribute('css-is-minimal', minimalAttr);

    resolvedStageEl.setAttribute('css-is-minimal', minimalAttr);
    resolvedStageEl.inert = isMinimal === true;
    applyStageMinimalFallback(resolvedStageEl, isMinimal === true);

    minimalEl.setAttribute('css-is-minimal', minimalAttr);
    minimalEl.inert = isMinimal !== true;
    applyHiddenFallback(minimalEl, isMinimal !== true);
  };

  /**
   * Synchronizes the history panel `[css-is-open]` attribute, focus isolation (`inert`),
   * toggle button `aria-expanded` state, and defensive no-CSS display fallback.
   *
   * @param isOpen - `true` when history panel is open; `false` when closed.
   */
  const syncHistoryOpenDom = (isOpen: boolean): void => {
    if (isOpen === true) {
      historyPanelEl.setAttribute('css-is-open', 'true');
    } else {
      historyPanelEl.removeAttribute('css-is-open');
    }
    historyPanelEl.inert = isOpen !== true;
    historyButtonEl.setAttribute('aria-expanded', String(isOpen === true));
    applyHiddenFallback(historyPanelEl, isOpen !== true);
  };

  applyHiddenFallback(skinModeButtonEl, true);
  applyHiddenFallback(voiceLiveEl, true);
  applyHiddenFallback(directWarnEl, true);

  syncMinimalDom(store.getState().isMinimal === true);
  store.subscribe('isMinimal', (nextIsMinimal: boolean) => {
    syncMinimalDom(nextIsMinimal === true);
  });

  syncHistoryOpenDom(store.getState().isHistoryOpen === true);
  store.subscribe('isHistoryOpen', (nextIsOpen: boolean) => {
    syncHistoryOpenDom(nextIsOpen === true);
  });

  return uiDom;
}
