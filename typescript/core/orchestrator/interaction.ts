import { AVATAR_MODE_MAP, DEFAULT_LOCALE } from '@/core/constants';
import { resolveLocalized } from '@/core/i18n';
import { assignPropertySafely } from '@/core/utils';
import { callOptionEvent } from './options';
import type {
  AiAvatarWidget,
  AvatarBotOptions,
  AvatarBotStore,
  I18nEngine,
  GetEnginesFn,
  SkinEngine
} from './types';

/**
 * Default Live2D motion group name used as a fallback when tapping the avatar.
 * Module-private constant; not exported as part of the public SDK API.
 */
const LIVE2D_DEFAULT_TAP_MOTION = 'Tap';

export interface TapAvatarParams {
  getWidget: () => AiAvatarWidget;
  options: AvatarBotOptions;
  rootStore: AvatarBotStore;
  i18nEngine: I18nEngine;
  getEngines: GetEnginesFn;
}

/**
 * Creates the avatar tap interaction event handler (`onTapAvatar`).
 */
export function createTapAvatarHandler({
  getWidget,
  options,
  rootStore,
  i18nEngine,
  getEngines
}: TapAvatarParams): () => void {
  return function onTapAvatar(): void {
    const { brainEngine, speechEngine, skinEngine } = getEngines();
    const resolvedWidget = getWidget();

    callOptionEvent(options, resolvedWidget, 'onTapAvatar', resolvedWidget);
    if (speechEngine?.onTapTimer === true) {
      return;
    }
    if (speechEngine !== null && typeof speechEngine === 'object') {
      assignPropertySafely(speechEngine, 'onTapTimer', true, 'speechEngine');
      setTimeout(() => {
        assignPropertySafely(speechEngine, 'onTapTimer', false, 'speechEngine');
      }, 400);
    }

    if (typeof skinEngine?.playTapGesture === 'function') {
      const tapGestureResult: unknown = skinEngine.playTapGesture();
      if (tapGestureResult instanceof Promise) {
        tapGestureResult.catch((error: unknown) => {
          console.warn('[AvatarBot] playTapGesture failed:', error);
        });
      }
    } else {
      const avatarModel = skinEngine?.avatarModel as
        { motion?: (name: string) => void } | undefined;
      if (typeof avatarModel?.motion === 'function') {
        try {
          avatarModel.motion(LIVE2D_DEFAULT_TAP_MOTION);
        } catch (error) {
          console.warn('[AvatarBot] avatarModel.motion Tap failed:', error);
        }
      }
    }

    let greeting = '你好～';
    const stateLocale = rootStore.getState().locale;
    const currentLocale: string =
      typeof i18nEngine?.locale === 'string' && i18nEngine.locale !== ''
        ? i18nEngine.locale
        : typeof stateLocale === 'string' && stateLocale !== ''
          ? stateLocale
          : DEFAULT_LOCALE;
    const currentAvatarMode = String(rootStore.getState().avatarMode || '');
    const templateContext = {
      isMemoryEnabled: brainEngine?.memory?.enabled,
      isCompanion: currentAvatarMode === AVATAR_MODE_MAP.companion,
      visits: brainEngine?.memory?.data?.visits,
      name: brainEngine?.memory?.data?.name,
      locale: currentLocale
    };

    const brainModes =
      typeof brainEngine?.modes === 'object' && brainEngine.modes !== null
        ? (brainEngine.modes as Record<
            string,
            { greeting?: unknown } | undefined
          >)
        : null;
    const stateModes = rootStore.getState().modes;
    const optionModes =
      typeof options.modes === 'object' && options.modes !== null
        ? (options.modes as Record<string, { greeting?: unknown } | undefined>)
        : null;
    const currentModeConfig =
      brainModes?.[currentAvatarMode] ??
      (typeof stateModes === 'object' && stateModes !== null
        ? (stateModes as Record<string, { greeting?: unknown } | undefined>)[
            currentAvatarMode
          ]
        : undefined) ??
      optionModes?.[currentAvatarMode];

    if (
      typeof currentModeConfig?.greeting !== 'undefined' &&
      currentModeConfig?.greeting !== null
    ) {
      const resolved = resolveLocalized(
        currentModeConfig.greeting,
        currentLocale,
        '你好～',
        templateContext
      );
      greeting =
        typeof resolved === 'string' && resolved !== '' ? resolved : '你好～';
    } else if (
      typeof options.greeting !== 'undefined' &&
      options.greeting !== null
    ) {
      const resolved = resolveLocalized(
        options.greeting,
        currentLocale,
        '你好～',
        templateContext
      );
      greeting =
        typeof resolved === 'string' && resolved !== '' ? resolved : '你好～';
    } else if (currentAvatarMode === AVATAR_MODE_MAP.companion) {
      let defaultCompanionGreeting: string;
      const userName =
        typeof brainEngine?.memory?.data?.name === 'string' &&
        brainEngine.memory.data.name !== ''
          ? brainEngine.memory.data.name
          : '';
      if (/en/i.test(currentLocale) === true) {
        defaultCompanionGreeting =
          (userName !== '' ? userName + '~ ' : 'Hello~ ') +
          'We can chat about anything! Click 💬 to start.';
      } else if (/ja/i.test(currentLocale) === true) {
        defaultCompanionGreeting =
          (userName !== '' ? userName + 'さん〜 ' : 'こんにちは〜 ') +
          '何でもお話ししましょう！💬 を押してスタートです。';
      } else if (/ko/i.test(currentLocale) === true) {
        defaultCompanionGreeting =
          (userName !== '' ? userName + '님~ ' : '안녕하세요~ ') +
          '무엇이든 이야기해요! 💬를 누르면 시작해요.';
      } else {
        defaultCompanionGreeting =
          (userName !== '' ? userName + '～' : '你好～') +
          '想聊什麼都可以，點 💬 我們就開始！';
      }

      const resolved = resolveLocalized(
        options.companionGreeting,
        currentLocale,
        defaultCompanionGreeting,
        templateContext
      );
      greeting =
        typeof resolved === 'string' && resolved !== ''
          ? resolved
          : defaultCompanionGreeting;
    } else if (currentAvatarMode === AVATAR_MODE_MAP.assistant) {
      let defaultAssistantGreeting =
        '你好～我是 @ai-avatar-bot/sdk 虛擬人，問我怎麼安裝、切換 3D 或工具調用都行！';
      if (/en/i.test(currentLocale) === true) {
        defaultAssistantGreeting =
          'Hello~ I am the @ai-avatar-bot/sdk avatar. Ask me how to install, switch 3D, or use tools!';
      } else if (/ja/i.test(currentLocale) === true) {
        defaultAssistantGreeting =
          'こんにちは〜！@ai-avatar-bot/sdk アバターです。導入方法や3D切り替え、ツール機能について何でも聞いてください！';
      } else if (/ko/i.test(currentLocale) === true) {
        defaultAssistantGreeting =
          '안녕하세요~ @ai-avatar-bot/sdk 아바타입니다. 설치 방법, 3D 전환, 도구 기능 등을 편하게 물어보세요!';
      }

      const resolved = resolveLocalized(
        options.assistantGreeting,
        currentLocale,
        defaultAssistantGreeting,
        templateContext
      );
      greeting =
        typeof resolved === 'string' && resolved !== ''
          ? resolved
          : defaultAssistantGreeting;
    }

    if (speechEngine !== null && typeof speechEngine === 'object') {
      assignPropertySafely(
        speechEngine,
        'spokenAudioText',
        greeting,
        'speechEngine'
      );
    }
  };
}

export interface ModelDropParams {
  container: HTMLElement;
  getSkinEngine: () => SkinEngine | null;
}

/**
 * Creates drag-and-drop event handlers for dynamically loading 3D VRM models onto the avatar canvas.
 */
export function createModelDropHandler({
  container,
  getSkinEngine
}: ModelDropParams): (enabled: boolean) => void {
  function handleDragPrevent(event: DragEvent): void {
    event.preventDefault();
  }

  function handleModelDrop(event: DragEvent): void {
    event.preventDefault();
    const droppedFile = event?.dataTransfer?.files?.[0];
    const skinEngine = getSkinEngine();
    if (
      typeof window !== 'undefined' &&
      droppedFile instanceof window.File &&
      typeof skinEngine?.loadVRMFile === 'function'
    ) {
      skinEngine.loadVRMFile(droppedFile);
    }
  }

  return function updateModelDropListeners(enabled: boolean): void {
    if (container instanceof HTMLElement === false) {
      return;
    }
    if (enabled === true) {
      container.addEventListener(
        'dragenter',
        handleDragPrevent as EventListener
      );
      container.addEventListener(
        'dragover',
        handleDragPrevent as EventListener
      );
      container.addEventListener('drop', handleModelDrop as EventListener);
    } else {
      container.removeEventListener(
        'dragenter',
        handleDragPrevent as EventListener
      );
      container.removeEventListener(
        'dragover',
        handleDragPrevent as EventListener
      );
      container.removeEventListener('drop', handleModelDrop as EventListener);
    }
  };
}
