import { describe, it, expect, vi, beforeEach } from 'vitest';
import { initUi } from '@/core/ui/dom';
import { initI18nEngine } from '@/core/i18n';
import { AVATAR_MODE_MAP } from '@/core/constants';
import type { I18nEngine } from '@core';
import type { UiDom } from '@/core/ui/types';

describe('UI DOM & Scaffolding (initUi)', () => {
  let container: HTMLElement;
  let stageEl: HTMLElement;
  let i18nEngine: I18nEngine;

  beforeEach(() => {
    container = document.createElement('div');
    stageEl = document.createElement('div');
    stageEl.id = 'stage';
    i18nEngine = initI18nEngine({ locale: 'zh-TW' });
  });

  it('should return undefined and log error if container or stageEl is invalid', () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

    expect(
      initUi(null as unknown as HTMLElement, stageEl, i18nEngine)
    ).toBeUndefined();
    expect(
      initUi(container, null as unknown as HTMLElement, i18nEngine)
    ).toBeUndefined();
    expect(errorSpy).toHaveBeenCalled();

    errorSpy.mockRestore();
  });

  it('should create all required DOM elements and attach them to container and stage', () => {
    const uiDom: UiDom = initUi(container, stageEl, i18nEngine)!;

    expect(uiDom).toBeDefined();
    expect(uiDom.stageEl).toBe(stageEl);
    expect(uiDom.bubbleEl.id).toBe('bubble');
    expect(uiDom.suggestionsEl.id).toBe('suggestions');
    expect(uiDom.historyPanelEl.id).toBe('history-panel');
    expect(uiDom.controlBarEl.id).toBe('control-bar');
    expect(uiDom.voiceLiveEl.id).toBe('voice-live');
    expect(uiDom.voiceLiveEl.style.display).toBe('none');
    expect(uiDom.voiceStatusEl.id).toBe('voice-status');
    expect(uiDom.voiceLevelEl.id).toBe('voice-level');
    expect(uiDom.questionInputEl.id).toBe('type-input');
    expect(uiDom.sendButtonEl.id).toBe('btn-send');
    expect(uiDom.micButtonEl.id).toBe('btn-mic');
    expect(uiDom.llmButtonEl.id).toBe('btn-llm');
    expect(uiDom.skinModeButtonEl.id).toBe('btn-skin-mode');
    expect(uiDom.skinModeButtonEl.getAttribute('data-i18n-aria')).toBe(
      'ui.skinMode.ariaLabel'
    );
    expect(uiDom.skinModeButtonEl.getAttribute('css-is-hidden')).toBe('true');
    expect(uiDom.skinModeButtonEl.style.display).toBe('none');
    expect(uiDom.muteButtonEl.id).toBe('btn-mute');
    expect(uiDom.speedButtonEl.id).toBe('btn-speed');
    expect(uiDom.langButtonEl.id).toBe('btn-lang');
    expect(uiDom.historyButtonEl.id).toBe('btn-history');
    expect(uiDom.closeButtonEl.id).toBe('btn-close');
    expect(uiDom.dockRow1El).toBeDefined();
    expect(uiDom.dockRow2El).toBeDefined();
    expect(uiDom.directWarnEl).toBeDefined();
    expect(uiDom.directWarnEl.style.display).toBe('none');
    expect(uiDom.minimalEl.className).toBe('aw-minimal');

    expect(container.contains(stageEl)).toBe(true);
    expect(container.contains(uiDom.minimalEl)).toBe(true);
    expect(stageEl.contains(uiDom.bubbleEl)).toBe(true);
    expect(stageEl.contains(uiDom.suggestionsEl)).toBe(true);
    expect(stageEl.contains(uiDom.historyPanelEl)).toBe(true);
    expect(stageEl.contains(uiDom.controlBarEl)).toBe(true);
  });

  it('should update voice status properly via uiDom.updateVoiceStatus', () => {
    const uiDom: UiDom = initUi(container, stageEl, i18nEngine)!;

    uiDom.updateVoiceStatus({
      isContinuousSession: true,
      text: '正在聆聽…',
      state: 'listening',
      level: 75,
      i18nEngine,
    });

    expect(uiDom.getState().voiceLive.isActive).toBe(true);
    expect(uiDom.voiceLiveEl.getAttribute('css-is-active')).toBe('true');
    expect(uiDom.voiceLiveEl.style.display).toBe('');
    expect(uiDom.voiceLiveEl.getAttribute('css-state')).toBe('listening');
    expect(uiDom.voiceStatusEl.textContent).toBe('正在聆聽…');
    expect(uiDom.voiceLevelEl.style.width).toBe('75%');

    // Convo active but state is empty string -> removes css-state, empty text uses i18n standby
    uiDom.updateVoiceStatus({
      isContinuousSession: true,
      text: '',
      state: '',
      level: 50,
    });
    expect(uiDom.voiceLiveEl.getAttribute('css-state')).toBeNull();
    expect(uiDom.voiceStatusEl.textContent).toBe(
      i18nEngine.t('ui.voice.standby')
    );

    // Negative volume level clamps to 0%
    uiDom.updateVoiceStatus({
      isContinuousSession: true,
      text: '講話中',
      state: 'speaking',
      level: -10,
    });
    expect(uiDom.voiceLevelEl.style.width).toBe('0%');

    uiDom.updateVoiceStatus({
      isContinuousSession: false,
      level: 0,
      i18nEngine,
    });
    expect(uiDom.getState().voiceLive.isActive).toBe(false);
    expect(uiDom.voiceLiveEl.getAttribute('css-is-active')).toBeNull();
    expect(uiDom.voiceLiveEl.getAttribute('css-state')).toBeNull();
    expect(uiDom.voiceLiveEl.style.display).toBe('none');
  });

  it('should update mic button and suggestions visibility via uiDom.updateMicState', () => {
    const uiDom: UiDom = initUi(container, stageEl, i18nEngine)!;

    // 1. Listening + companion
    uiDom.updateMicState({
      isListening: true,
      isContinuousSession: true,
      avatarMode: AVATAR_MODE_MAP.companion,
      i18nEngine,
    });
    expect(uiDom.micButtonEl.getAttribute('css-state')).toBe('listening');
    expect(uiDom.micButtonEl.getAttribute('aria-pressed')).toBe('true');
    expect(uiDom.suggestionsEl.getAttribute('css-is-close')).toBe('true');
    expect(uiDom.suggestionsEl.style.display).toBe('none');

    // 2. Continuous session without listening (consecutive closed state must stay hidden)
    uiDom.updateMicState({
      isListening: false,
      isContinuousSession: true,
      avatarMode: AVATAR_MODE_MAP.assistant,
    });
    expect(uiDom.micButtonEl.getAttribute('css-state')).toBeNull();
    expect(uiDom.micButtonEl.getAttribute('aria-pressed')).toBe('true');
    expect(uiDom.suggestionsEl.getAttribute('css-is-close')).toBe('true');
    expect(uiDom.suggestionsEl.style.display).toBe('none');

    // 3. Completely idle
    uiDom.updateMicState({
      isListening: false,
      isContinuousSession: false,
      avatarMode: AVATAR_MODE_MAP.assistant,
      i18nEngine,
    });
    expect(uiDom.micButtonEl.getAttribute('css-state')).toBeNull();
    expect(uiDom.micButtonEl.getAttribute('aria-pressed')).toBe('false');
    expect(uiDom.suggestionsEl.getAttribute('css-is-close')).toBe('false');
    expect(uiDom.suggestionsEl.style.display).toBe('');
  });

  it('should handle static container positioning and fallback mic/voice translations without i18nEngine', () => {
    const staticContainer = document.createElement('div');
    staticContainer.style.position = 'static';
    const subStage = document.createElement('div');

    const uiDom: UiDom = initUi(
      staticContainer,
      subStage,
      null as unknown as I18nEngine
    )!;
    expect(uiDom).toBeDefined();
    expect(staticContainer.style.position).toBe('relative');

    // 1. Listening in assistant mode without i18nEngine
    uiDom.updateMicState({
      isListening: true,
      isContinuousSession: true,
      avatarMode: AVATAR_MODE_MAP.assistant,
      i18nEngine: null,
    });
    expect(uiDom.micButtonEl.textContent).toBe('● 聆聽中');

    // 2. Listening in companion mode without i18nEngine
    uiDom.updateMicState({
      isListening: true,
      isContinuousSession: true,
      avatarMode: AVATAR_MODE_MAP.companion,
      i18nEngine: null,
    });
    expect(uiDom.micButtonEl.textContent).toBe('● 對話中');

    // 3. Convo standby without i18nEngine
    uiDom.updateMicState({
      isListening: false,
      isContinuousSession: true,
      avatarMode: AVATAR_MODE_MAP.assistant,
      i18nEngine: null,
    });
    expect(uiDom.micButtonEl.textContent).toBe('◌ 對話中');

    // 4. Idle live without i18nEngine
    uiDom.updateMicState({
      isListening: false,
      isContinuousSession: false,
      avatarMode: AVATAR_MODE_MAP.assistant,
      i18nEngine: null,
    });
    expect(uiDom.micButtonEl.textContent).toBe('🎙️ 即時');

    // 5. Voice status with empty text and no i18nEngine fallback
    uiDom.updateVoiceStatus({
      isContinuousSession: true,
      text: '',
      state: 'processing',
      level: 150,
      i18nEngine: null,
    });
    expect(uiDom.voiceStatusEl.textContent).toBe('即時語音待命');
    expect(uiDom.voiceLevelEl.style.width).toBe('100%');
  });

  it('should update bubble text, visibility, and thinking indicator via uiDom.updateBubble', () => {
    const uiDom: UiDom = initUi(container, stageEl, i18nEngine)!;

    // 1. Thinking state
    uiDom.updateBubble('思考中…', { show: true, isThinking: true });
    expect(uiDom.bubbleEl.textContent).toBe('思考中…');
    expect(uiDom.bubbleEl.getAttribute('css-is-show')).toBe('true');
    expect(uiDom.bubbleEl.getAttribute('css-is-thinking')).toBe('true');

    // 2. Answering state (remove thinking, update text)
    uiDom.updateBubble('正式回答文字', { show: true, isThinking: false });
    expect(uiDom.bubbleEl.textContent).toBe('正式回答文字');
    expect(uiDom.bubbleEl.getAttribute('css-is-show')).toBe('true');
    expect(uiDom.bubbleEl.getAttribute('css-is-thinking')).toBeNull();

    // 3. Hide bubble (triggers opacity fallback when no CSS hides it)
    uiDom.updateBubble(undefined, { show: false });
    expect(uiDom.bubbleEl.getAttribute('css-is-show')).toBeNull();
    expect(uiDom.bubbleEl.style.opacity).toBe('0');
    expect(uiDom.bubbleEl.style.pointerEvents).toBe('none');
    expect(uiDom.isBubbleVisible).toBe(false);

    // 4. Show bubble again clears opacity fallback
    uiDom.updateBubble('再次顯示', { show: true });
    expect(uiDom.bubbleEl.getAttribute('css-is-show')).toBe('true');
    expect(uiDom.bubbleEl.style.opacity).toBe('');
    expect(uiDom.bubbleEl.style.pointerEvents).toBe('');
  });

  it('should automatically create default #stage when stageEl is omitted (standalone usage)', () => {
    const uiDom: UiDom = initUi(container)!;

    expect(uiDom).toBeDefined();
    expect(uiDom.stageEl).toBeInstanceOf(HTMLElement);
    expect(uiDom.stageEl.id).toBe('stage');
    expect(container.contains(uiDom.stageEl)).toBe(true);
  });

  it('should synchronize reactive UiEngineState via store, getters/setters, and auto-dismiss toast timer', () => {
    vi.useFakeTimers();
    try {
      const uiDom: UiDom = initUi(container, stageEl, i18nEngine)!;
      const bubbleTextChanges: string[] = [];

      const unsubscribe = uiDom.subscribe('bubbleText', (newText) => {
        bubbleTextChanges.push(newText);
      });

      // 1. Trigger toast with 3000ms duration
      uiDom.toast('已複製回答', 3000);
      expect(uiDom.bubbleText).toBe('已複製回答');
      expect(uiDom.isBubbleVisible).toBe(true);
      expect(uiDom.isThinking).toBe(false);
      expect(uiDom.bubbleEl.textContent).toBe('已複製回答');
      expect(uiDom.bubbleEl.getAttribute('css-is-show')).toBe('true');
      expect(bubbleTextChanges).toEqual(['已複製回答']);

      // 2. Before timeout expires, bubble remains visible
      vi.advanceTimersByTime(2999);
      expect(uiDom.isBubbleVisible).toBe(true);
      expect(uiDom.bubbleEl.getAttribute('css-is-show')).toBe('true');

      // 3. After timeout expires, bubble auto-dismisses with defensive opacity fallback
      vi.advanceTimersByTime(1);
      expect(uiDom.isBubbleVisible).toBe(false);
      expect(uiDom.bubbleEl.getAttribute('css-is-show')).toBeNull();
      expect(uiDom.bubbleEl.style.opacity).toBe('0');
      expect(uiDom.bubbleEl.style.pointerEvents).toBe('none');

      // 4. Reactive property setters
      uiDom.bubbleText = '直接設定文字';
      expect(uiDom.getState().bubbleText).toBe('直接設定文字');
      expect(uiDom.bubbleEl.textContent).toBe('直接設定文字');

      uiDom.isBubbleVisible = true;
      expect(uiDom.bubbleEl.getAttribute('css-is-show')).toBe('true');

      uiDom.isThinking = true;
      expect(uiDom.bubbleEl.getAttribute('css-is-thinking')).toBe('true');

      // Initial history panel state & reactive toggling
      expect(uiDom.historyPanelEl.getAttribute('css-is-open')).toBeNull();
      expect(uiDom.historyPanelEl.inert).toBe(true);
      expect(uiDom.historyPanelEl.style.display).toBe('none');
      expect(uiDom.historyButtonEl.getAttribute('aria-expanded')).toBe('false');

      uiDom.isHistoryOpen = true;
      expect(uiDom.getState().isHistoryOpen).toBe(true);
      expect(uiDom.historyPanelEl.getAttribute('css-is-open')).toBe('true');
      expect(uiDom.historyPanelEl.inert).toBe(false);
      expect(uiDom.historyPanelEl.style.display).toBe('');
      expect(uiDom.historyButtonEl.getAttribute('aria-expanded')).toBe('true');

      uiDom.isHistoryOpen = false;
      expect(uiDom.getState().isHistoryOpen).toBe(false);
      expect(uiDom.historyPanelEl.getAttribute('css-is-open')).toBeNull();
      expect(uiDom.historyPanelEl.inert).toBe(true);
      expect(uiDom.historyPanelEl.style.display).toBe('none');
      expect(uiDom.historyButtonEl.getAttribute('aria-expanded')).toBe('false');

      // Initial minimal state attributes & focus isolation
      expect(container.getAttribute('css-is-minimal')).toBe('false');
      expect(stageEl.getAttribute('css-is-minimal')).toBe('false');
      expect(stageEl.inert).toBe(false);
      expect(uiDom.minimalEl.getAttribute('css-is-minimal')).toBe('false');
      expect(uiDom.minimalEl.inert).toBe(true);
      expect(uiDom.minimalEl.style.display).toBe('none');

      uiDom.isMinimal = true;
      expect(uiDom.getState().isMinimal).toBe(true);
      expect(container.getAttribute('css-is-minimal')).toBe('true');
      expect(stageEl.getAttribute('css-is-minimal')).toBe('true');
      expect(stageEl.inert).toBe(true);
      expect(stageEl.style.display).toBe('');
      expect(stageEl.style.left).toBe('100vw');
      expect(uiDom.minimalEl.getAttribute('css-is-minimal')).toBe('true');
      expect(uiDom.minimalEl.inert).toBe(false);
      expect(uiDom.minimalEl.style.display).toBe('');

      uiDom.isMinimal = false;
      expect(uiDom.getState().isMinimal).toBe(false);
      expect(container.getAttribute('css-is-minimal')).toBe('false');
      expect(stageEl.getAttribute('css-is-minimal')).toBe('false');
      expect(stageEl.inert).toBe(false);
      expect(stageEl.style.left).toBe('');
      expect(uiDom.minimalEl.getAttribute('css-is-minimal')).toBe('false');
      expect(uiDom.minimalEl.inert).toBe(true);
      expect(uiDom.minimalEl.style.display).toBe('none');

      unsubscribe();
    } finally {
      vi.useRealTimers();
    }
  });
});
