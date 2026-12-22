import { assignPropertySafely } from '@/core/utils';
import {
  copyText,
  applyHiddenFallback,
  applyOpacityHiddenFallback
} from './utils';
import type { UiContext } from './types';
import type { ToolChatMessage, ToolRouteCandidate } from '@/core/tools';

/**
 * Toggles the open/closed state of the conversation history panel and synchronizes aria attributes and related elements.
 */
export function setHistoryOpen(context: UiContext, open: boolean): void {
  const uiDom = context?.uiDom;
  if (typeof uiDom !== 'object' || uiDom === null) {
    return;
  }
  const historyPanelEl = uiDom.historyPanelEl;
  const historyButtonEl = uiDom.historyButtonEl;
  const suggestionsEl = uiDom.suggestionsEl;
  const bubbleEl = uiDom.bubbleEl;

  const isOpen = open === true;
  assignPropertySafely(uiDom, 'isHistoryOpen', isOpen, 'uiDom');

  if (historyPanelEl instanceof HTMLElement) {
    const hasOpenAttr = historyPanelEl.getAttribute('css-is-open') === 'true';
    if (isOpen === true && hasOpenAttr === false) {
      historyPanelEl.setAttribute('css-is-open', 'true');
    } else if (isOpen === false && hasOpenAttr === true) {
      historyPanelEl.removeAttribute('css-is-open');
    }
    if (historyPanelEl.inert !== (isOpen !== true)) {
      historyPanelEl.inert = isOpen !== true;
    }
    applyHiddenFallback(historyPanelEl, isOpen !== true);
  }
  if (historyButtonEl instanceof HTMLElement) {
    const expectedExpanded = String(isOpen);
    if (historyButtonEl.getAttribute('aria-expanded') !== expectedExpanded) {
      historyButtonEl.setAttribute('aria-expanded', expectedExpanded);
    }
  }

  if (suggestionsEl instanceof HTMLElement) {
    const suggestionsIsClose =
      isOpen === true ||
      context.speechEngine?.isListening === true ||
      context.speechEngine?.isContinuousSession === true;
    suggestionsEl.setAttribute('css-is-close', `${suggestionsIsClose}`);
    applyHiddenFallback(suggestionsEl, suggestionsIsClose);
  }

  if (bubbleEl instanceof HTMLElement) {
    if (isOpen === true) {
      bubbleEl.setAttribute('css-is-hidden', 'true');
      applyOpacityHiddenFallback(bubbleEl, true);
    } else {
      bubbleEl.removeAttribute('css-is-hidden');
      applyOpacityHiddenFallback(bubbleEl, false);
    }
  }

  if (isOpen === true) {
    renderHistory(context);
  }
}

/**
 * Renders or refreshes the multi-turn chat history message timeline, pending tool confirmations, and copy/replay actions.
 */
export function renderHistory(context: UiContext): void {
  const historyListEl =
    context?.uiDom?.historyPanelEl?.querySelector('#history-list');
  if (historyListEl instanceof HTMLElement === false) {
    return;
  }

  const translate = (key: string, defaultValue: string) => {
    return typeof context.i18nEngine?.t === 'function'
      ? context.i18nEngine.t(key)
      : defaultValue;
  };

  historyListEl.replaceChildren();

  if (
    Array.isArray(context.brainEngine?.chatLog) === false ||
    (context.brainEngine?.chatLog?.length ?? 0) === 0
  ) {
    const emptyLogEl = document.createElement('div');
    emptyLogEl.className = 'history-empty';
    emptyLogEl.textContent = translate(
      'ui.history.empty',
      '還沒有對話。問我一個問題，紀錄會出現在這裡。'
    );
    historyListEl.appendChild(emptyLogEl);
    return;
  }

  context.brainEngine?.chatLog?.forEach((chatItem: ToolChatMessage) => {
    const historyItemRowEl = document.createElement('div');
    historyItemRowEl.className = 'history-item ' + chatItem.role;

    const hasReasoning =
      typeof chatItem.reasoning === 'string' && chatItem.reasoning !== '';
    const isReasoningStreaming = chatItem.reasoningStreaming === true;

    if (
      chatItem.role === 'assistant' &&
      (hasReasoning === true || isReasoningStreaming === true)
    ) {
      const thoughtDetailsEl = document.createElement('details');
      thoughtDetailsEl.className = 'history-item__thought';

      const thoughtSummaryEl = document.createElement('summary');
      thoughtSummaryEl.className = 'history-item__thought-summary';

      let durationLabel = '';
      if (
        typeof chatItem.reasoningTimeMs === 'number' &&
        Number.isFinite(chatItem.reasoningTimeMs) === true &&
        chatItem.reasoningTimeMs > 0
      ) {
        const seconds = (chatItem.reasoningTimeMs / 1000).toFixed(1);
        const secondUnit = translate('ui.history.secondUnit', '秒');
        durationLabel = ` (${seconds}${secondUnit})`;
      }

      const thoughtTitle =
        isReasoningStreaming === true && hasReasoning === false
          ? translate('ui.history.thinking', '思考中…')
          : translate('ui.history.thought', '思考過程');

      thoughtSummaryEl.textContent = `🤔 ${thoughtTitle}${durationLabel}`;

      const thoughtContentEl = document.createElement('div');
      thoughtContentEl.className = 'history-item__thought-content';
      thoughtContentEl.textContent =
        hasReasoning === true ? (chatItem.reasoning as string) : '…';

      thoughtDetailsEl.appendChild(thoughtSummaryEl);
      thoughtDetailsEl.appendChild(thoughtContentEl);
      historyItemRowEl.appendChild(thoughtDetailsEl);
    }

    const messageEl = document.createElement('div');
    messageEl.className = 'history-message';
    messageEl.textContent =
      typeof chatItem.text === 'string' && chatItem.text !== ''
        ? chatItem.text
        : chatItem.streaming === true
          ? '…'
          : '';
    historyItemRowEl.appendChild(messageEl);

    if (
      typeof chatItem.pendingTool !== 'undefined' &&
      chatItem.pendingTool !== null
    ) {
      const confirmContainerEl = document.createElement('div');
      confirmContainerEl.className = 'history-confirm';
      const confirmButtonEl = document.createElement('button');
      confirmButtonEl.type = 'button';
      confirmButtonEl.className = 'confirm';
      confirmButtonEl.textContent = translate('ui.history.confirm', '確認執行');
      const cancelButtonEl = document.createElement('button');
      cancelButtonEl.type = 'button';
      cancelButtonEl.className = 'cancel';
      cancelButtonEl.textContent = translate('ui.history.cancel', '取消');

      const isInactive =
        chatItem.cancelled === true ||
        chatItem.timedOut === true ||
        chatItem.executed === true;

      if (isInactive === true) {
        confirmButtonEl.disabled = true;
        confirmButtonEl.setAttribute('disabled', 'true');
        cancelButtonEl.disabled = true;
        cancelButtonEl.setAttribute('disabled', 'true');
        confirmContainerEl.setAttribute('css-disabled', 'true');

        if (chatItem.timedOut === true) {
          confirmButtonEl.textContent = translate(
            'ui.history.timedOut',
            '已逾時'
          );
        } else if (chatItem.cancelled === true) {
          cancelButtonEl.textContent = translate(
            'ui.history.cancelled',
            '已取消'
          );
        }
      } else {
        confirmButtonEl.onclick = () => {
          if (typeof chatItem.id === 'string') {
            context.toolsEngine?.executePendingTool(chatItem.id);
          }
        };
        cancelButtonEl.onclick = () => {
          if (typeof chatItem.id === 'string') {
            context.toolsEngine?.cancelPendingTool(chatItem.id);
          }
        };
      }

      confirmContainerEl.append(confirmButtonEl, cancelButtonEl);
      historyItemRowEl.appendChild(confirmContainerEl);
    } else if (
      Array.isArray(chatItem.pendingChoices) &&
      chatItem.pendingChoices.length > 0
    ) {
      const choicesContainerEl = document.createElement('div');
      choicesContainerEl.className = 'history-confirm';
      chatItem.pendingChoices.forEach(
        (choice: ToolRouteCandidate, index: number) => {
          const choiceButtonEl = document.createElement('button');
          choiceButtonEl.type = 'button';
          choiceButtonEl.className = 'confirm';
          choiceButtonEl.textContent = choice.tool?.label || '';
          choiceButtonEl.onclick = () => {
            if (typeof chatItem.id === 'string') {
              context.toolsEngine?.chooseTool(chatItem.id, index);
            }
          };
          choicesContainerEl.appendChild(choiceButtonEl);
        }
      );
      historyItemRowEl.appendChild(choicesContainerEl);
    }

    if (
      chatItem.role === 'assistant' &&
      typeof chatItem.text === 'string' &&
      chatItem.text !== '' &&
      chatItem.streaming !== true
    ) {
      const toolsContainerEl = document.createElement('div');
      toolsContainerEl.className = 'history-tools';
      const copyButtonEl = document.createElement('button');
      copyButtonEl.type = 'button';
      copyButtonEl.className = 'history-tool';
      copyButtonEl.textContent = translate('ui.history.copy', '複製');
      const replayButtonEl = document.createElement('button');
      replayButtonEl.type = 'button';
      replayButtonEl.className = 'history-tool';
      replayButtonEl.textContent = translate('ui.history.replay', '重播');

      copyButtonEl.onclick = () => {
        if (typeof chatItem.text === 'string') {
          copyText(chatItem.text).then(() => {
            context.uiDom?.toast?.(
              translate('ui.history.copied', '已複製回答')
            );
          });
        }
      };
      replayButtonEl.onclick = () => {
        if (typeof chatItem.text === 'string') {
          context.speechEngine?.speak(chatItem.text);
        }
      };

      toolsContainerEl.append(copyButtonEl, replayButtonEl);
      historyItemRowEl.appendChild(toolsContainerEl);
    }

    historyListEl.appendChild(historyItemRowEl);
  });

  historyListEl.scrollTop = historyListEl.scrollHeight;
}
