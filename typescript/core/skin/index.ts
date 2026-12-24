import { createBaseStore } from '@/core/store';
import {
  EMOTION_TARGET_MAP,
  ENGINE_MODE_MAP,
  DEFAULT_START_MODE,
  FIT_MODE_MAP,
  DEFAULT_FIT_MODE,
  DEFAULT_GENDER,
  getDefault2DModelUrl,
  getDefault3DModelUrl,
  DEFAULT_2D_OFFSET_X,
  DEFAULT_2D_OFFSET_Y,
  DEFAULT_3D_CAMERA_NEAR,
  DEFAULT_3D_CAMERA_FAR,
  DEFAULT_3D_MODEL_POSITION,
  DEFAULT_3D_MODEL_SCALE,
  DEFAULT_3D_POINTER_LOOK,
  getDefault3DModelRotation
} from '@/core/constants';
import { initSkinMode } from './canvas';
import { defaultGesture2D, bootAvatar } from './renderer-2d';
import { loadVRMFile, bootVRM } from './renderer-3d';
import {
  GestureNotFoundError,
  isRenderer2D,
  isRenderer3D,
  type EngineMode,
  type SkinEngine,
  type SkinEngineOptions,
  type Skin2DConfig,
  type Skin3DConfig,
  type Skin3DActionConfig,
  type SkinEmotionBlendState,
  type Renderer2D,
  type Renderer3D,
  type SkinComputeMouthFn,
  type SkinMountedCallback,
  type SkinErrorCallback,
  type SkinVRMFileFailCallback,
  type SkinVRMFileSuccessCallback,
  type SkinGestureCallback,
  type SkinGestureErrorCallback,
  type SkinModelChangeStartCallback,
  type SkinModelChangeEndCallback,
  type SkinModelChangeErrorCallback,
  type SkinGestureContext,
  type SkinUnifiedGestureHandler,
  type SkinModelUrlConfig
} from './types';

export * from './types';
export * from './canvas';
export * from './renderer-2d';
export * from './renderer-3d';

/**
 * Resolves the active 2D/3D model URL from a `SkinModelUrlConfig` for a given gender.
 * - Non-empty string: returns the custom single URL unchanged (preserved across `setGender()`).
 * - Object map `{ female?, male? }`: returns the gender-matched URL if non-empty, otherwise falls back to `getDefaultUrl(gender)`.
 * - Empty or omitted: falls back to `getDefaultUrl(gender)`.
 */
export function resolveSkinModelUrl(
  config: SkinModelUrlConfig | undefined,
  gender: string,
  getDefaultUrl: (targetGender: string) => string
): string {
  if (typeof config === 'string' && config.trim() !== '') {
    return config;
  }
  if (typeof config === 'object' && config !== null) {
    const matched = config[gender];
    if (typeof matched === 'string' && matched.trim() !== '') {
      return matched;
    }
  }
  return getDefaultUrl(gender);
}

/**
 * Extended internal interface for SkinEngine state store.
 */
export interface InternalSkinStoreState {
  gender: string;
  emotion: string;
  isSpeaking: boolean;
  fitMode: string;
  skin2d: Skin2DConfig;
  skin3d: Skin3DConfig;
}

interface InternalSkinEngine extends SkinEngine {
  _live2dUrl: string;
  _renderer: Renderer2D | Renderer3D | null;
  _engineMode: string | null;
  _customUnifiedGesture?: SkinUnifiedGestureHandler | null;
  _gestureName: string;
  _vrmUrl: string;
  _isSwitching: boolean;
  _lipIds: string[];
  _startMode: string;
  emotionBlend: SkinEmotionBlendState;
  playGesture: (
    gestureName: string,
    optionOverride?: Skin3DActionConfig
  ) => Promise<void> | void;
  playTapGesture: () => Promise<void>;
}

/**
 * Factory function to initialize and create a new SkinEngine controller instance.
 *
 * @param options - Skin engine initialization options.
 * @returns Initialized skin engine instance, or void on error.
 */
export function initSkinEngine(
  options: Partial<SkinEngineOptions> = {}
): SkinEngine | void {
  const {
    stageEl,
    live2dUrl = '',
    startMode = DEFAULT_START_MODE,
    fitMode = DEFAULT_FIT_MODE,
    vrmUrl = '',
    computeMouth = null,
    gesture = null,
    on3DError,
    on2DError,
    onVrmFileChangeFail,
    onVrmFileChangeSuccess,
    onMounted,
    onGestureStart,
    onGestureEnd,
    onGestureError,
    onModelChangeStart,
    onModelChangeEnd,
    onModelChangeError
  } = options;

  if (stageEl instanceof HTMLElement === false) {
    console.error('[aiAvatar initSkinMode] stageEl is not an HTMLElement');
    return;
  }

  let currentComputeMouth: SkinComputeMouthFn | null =
    typeof computeMouth === 'function' ? computeMouth : null;

  const initialGender = options.gender || DEFAULT_GENDER;

  let live2dUrlConfig: SkinModelUrlConfig | undefined =
    typeof live2dUrl === 'string'
      ? live2dUrl.trim() !== ''
        ? live2dUrl
        : undefined
      : typeof live2dUrl === 'object' && live2dUrl !== null
        ? { ...live2dUrl }
        : undefined;

  let vrmUrlConfig: SkinModelUrlConfig | undefined =
    typeof vrmUrl === 'string'
      ? vrmUrl.trim() !== ''
        ? vrmUrl
        : undefined
      : typeof vrmUrl === 'object' && vrmUrl !== null
        ? { ...vrmUrl }
        : undefined;

  const safeLive2dUrl = resolveSkinModelUrl(
    live2dUrlConfig,
    initialGender,
    getDefault2DModelUrl
  );

  const safeVrmUrl =
    typeof vrmUrlConfig !== 'undefined'
      ? resolveSkinModelUrl(vrmUrlConfig, initialGender, getDefault3DModelUrl)
      : /\.vrm($|\?)/i.test(safeLive2dUrl) === true
        ? safeLive2dUrl
        : getDefault3DModelUrl(initialGender);

  const skin2dOption =
    typeof options.skin2d === 'object' && options.skin2d !== null
      ? options.skin2d
      : {};

  const initialSkin2d: Skin2DConfig = {
    ...skin2dOption,
    offsetX:
      typeof skin2dOption.offsetX === 'number' &&
      Number.isFinite(skin2dOption.offsetX)
        ? skin2dOption.offsetX
        : DEFAULT_2D_OFFSET_X,
    offsetY:
      typeof skin2dOption.offsetY === 'number' &&
      Number.isFinite(skin2dOption.offsetY)
        ? skin2dOption.offsetY
        : DEFAULT_2D_OFFSET_Y,
    anchor: {
      ...(typeof skin2dOption.anchor === 'object' &&
      skin2dOption.anchor !== null
        ? skin2dOption.anchor
        : {})
    },
    half: {
      ...(typeof skin2dOption.half === 'object' && skin2dOption.half !== null
        ? skin2dOption.half
        : {})
    },
    full: {
      ...(typeof skin2dOption.full === 'object' && skin2dOption.full !== null
        ? skin2dOption.full
        : {})
    }
  };

  const skin3dOption =
    typeof options.skin3d === 'object' && options.skin3d !== null
      ? options.skin3d
      : {};
  const cameraOption = skin3dOption.camera || {};
  const modelTransformOption = skin3dOption.modelTransform || {};
  let customModelRotation = modelTransformOption.rotation;
  let pendingModelReload = false;

  const initialSkin3d: Skin3DConfig = {
    ...skin3dOption,
    camera: {
      fov:
        typeof cameraOption.fov === 'number' &&
        Number.isFinite(cameraOption.fov)
          ? cameraOption.fov
          : undefined,
      near:
        typeof cameraOption.near === 'number' &&
        Number.isFinite(cameraOption.near)
          ? cameraOption.near
          : DEFAULT_3D_CAMERA_NEAR,
      far:
        typeof cameraOption.far === 'number' &&
        Number.isFinite(cameraOption.far)
          ? cameraOption.far
          : DEFAULT_3D_CAMERA_FAR,
      position: cameraOption.position || undefined,
      lookAt: cameraOption.lookAt || undefined
    },
    modelTransform: {
      position: modelTransformOption.position || DEFAULT_3D_MODEL_POSITION,
      scale: modelTransformOption.scale ?? DEFAULT_3D_MODEL_SCALE,
      rotation:
        customModelRotation ||
        getDefault3DModelRotation(options.gender || DEFAULT_GENDER)
    },
    half: {
      ...(typeof skin3dOption.half === 'object' && skin3dOption.half !== null
        ? skin3dOption.half
        : {})
    },
    full: {
      ...(typeof skin3dOption.full === 'object' && skin3dOption.full !== null
        ? skin3dOption.full
        : {})
    },
    pointerLook:
      typeof skin3dOption.pointerLook === 'boolean'
        ? skin3dOption.pointerLook
        : DEFAULT_3D_POINTER_LOOK
  };

  const store = createBaseStore<InternalSkinStoreState>({
    gender: options.gender || DEFAULT_GENDER,
    emotion: 'neutral',
    isSpeaking: false,
    fitMode: fitMode || DEFAULT_FIT_MODE,
    skin2d: initialSkin2d,
    skin3d: initialSkin3d
  });

  let emotionAutoRestoreTimer: ReturnType<typeof setTimeout> | null = null;

  const clearEmotionAutoRestoreTimer = (): void => {
    if (emotionAutoRestoreTimer !== null) {
      clearTimeout(emotionAutoRestoreTimer);
      emotionAutoRestoreTimer = null;
    }
  };

  const skinEngine: InternalSkinEngine = {
    // --- Store Pattern Methods ---
    getState: store.getState,
    setState: store.setState,
    subscribe: store.subscribe,
    setGender: (gender: string) => {
      if (typeof gender !== 'string' || gender === '') {
        return;
      }
      const currentGender = store.getState().gender;
      if (gender === currentGender) {
        return;
      }

      const prevLive2dUrl = skinEngine._live2dUrl;
      const prevVrmUrl = skinEngine._vrmUrl;
      const nextLive2dUrl = resolveSkinModelUrl(
        live2dUrlConfig,
        gender,
        getDefault2DModelUrl
      );
      const nextVrmUrl =
        typeof vrmUrlConfig !== 'undefined'
          ? resolveSkinModelUrl(vrmUrlConfig, gender, getDefault3DModelUrl)
          : /\.vrm($|\?)/i.test(nextLive2dUrl) === true
            ? nextLive2dUrl
            : getDefault3DModelUrl(gender);

      const nextRotation =
        typeof customModelRotation !== 'undefined'
          ? customModelRotation
          : getDefault3DModelRotation(gender);

      store.setState((prevState) => ({
        gender,
        skin3d: {
          ...prevState.skin3d,
          modelTransform: {
            ...prevState.skin3d?.modelTransform,
            rotation: nextRotation
          }
        }
      }));
      skinEngine._live2dUrl = nextLive2dUrl;
      skinEngine._vrmUrl = nextVrmUrl;

      const currentMode = skinEngine.engineMode;
      const didActiveModelUrlChange =
        (currentMode === ENGINE_MODE_MAP.twoDimensional &&
          nextLive2dUrl !== prevLive2dUrl) ||
        (currentMode === ENGINE_MODE_MAP.threeDimensional &&
          nextVrmUrl !== prevVrmUrl);

      if (didActiveModelUrlChange === true) {
        if (skinEngine.isSwitching === true) {
          pendingModelReload = true;
        } else {
          skinEngine._engineMode = null;
          skinEngine.engineMode = currentMode;
        }
      }
    },
    setEmotion: (emotion: string) => {
      store.setState({ emotion });
      skinEngine.emotionBlend.name = emotion;

      if (skinEngine.engineMode === ENGINE_MODE_MAP.twoDimensional) {
        void defaultGesture2D(skinEngine, emotion);
      }

      clearEmotionAutoRestoreTimer();
      if (
        typeof emotion === 'string' &&
        emotion !== 'neutral' &&
        emotion !== ''
      ) {
        emotionAutoRestoreTimer = setTimeout(() => {
          if (store.getState().isSpeaking !== true) {
            skinEngine.setEmotion('neutral');
          }
        }, 3000);
      }
    },
    setIsSpeaking: (isSpeaking: boolean) => {
      store.setState({ isSpeaking });
      if (isSpeaking === false) {
        clearEmotionAutoRestoreTimer();
        skinEngine.setEmotion('neutral');
      }
    },
    setFitMode: (newFitMode: string) => {
      if (
        typeof newFitMode === 'string' &&
        (Object.values(FIT_MODE_MAP) as string[]).includes(newFitMode) === true
      ) {
        store.setState({ fitMode: newFitMode });
      }
    },
    setSkin2d: (partialConfig: Partial<Skin2DConfig> = {}) => {
      if (typeof partialConfig === 'object' && partialConfig !== null) {
        store.setState((prevState) => ({
          skin2d: {
            ...prevState.skin2d,
            ...partialConfig,
            anchor: {
              ...prevState.skin2d?.anchor,
              ...(typeof partialConfig.anchor === 'object' &&
              partialConfig.anchor !== null
                ? partialConfig.anchor
                : {})
            },
            half: {
              ...prevState.skin2d?.half,
              ...(typeof partialConfig.half === 'object' &&
              partialConfig.half !== null
                ? partialConfig.half
                : {})
            },
            full: {
              ...prevState.skin2d?.full,
              ...(typeof partialConfig.full === 'object' &&
              partialConfig.full !== null
                ? partialConfig.full
                : {})
            }
          }
        }));
      }
    },
    setSkin3d: (partialConfig: Partial<Skin3DConfig> = {}) => {
      if (typeof partialConfig === 'object' && partialConfig !== null) {
        if (
          typeof partialConfig.modelTransform === 'object' &&
          partialConfig.modelTransform !== null &&
          'rotation' in partialConfig.modelTransform
        ) {
          customModelRotation = partialConfig.modelTransform.rotation;
        }
        store.setState((prevState) => ({
          skin3d: {
            ...prevState.skin3d,
            ...partialConfig,
            camera: {
              ...prevState.skin3d?.camera,
              ...(typeof partialConfig.camera === 'object' &&
              partialConfig.camera !== null
                ? partialConfig.camera
                : {})
            },
            modelTransform: {
              ...prevState.skin3d?.modelTransform,
              ...(typeof partialConfig.modelTransform === 'object' &&
              partialConfig.modelTransform !== null
                ? partialConfig.modelTransform
                : {})
            },
            half: {
              ...prevState.skin3d?.half,
              ...(typeof partialConfig.half === 'object' &&
              partialConfig.half !== null
                ? partialConfig.half
                : {})
            },
            full: {
              ...prevState.skin3d?.full,
              ...(typeof partialConfig.full === 'object' &&
              partialConfig.full !== null
                ? partialConfig.full
                : {})
            }
          }
        }));
      }
    },
    get skin2d(): Skin2DConfig {
      return store.getState().skin2d;
    },
    get skin3d(): Skin3DConfig {
      return store.getState().skin3d;
    },

    get stageEl(): HTMLElement {
      return stageEl;
    },

    get gender(): string {
      return store.getState().gender || options.gender || DEFAULT_GENDER;
    },

    _live2dUrl: safeLive2dUrl,
    get live2dUrl(): string {
      return this._live2dUrl;
    },
    set live2dUrl(newLive2dUrl: string) {
      if (typeof newLive2dUrl === 'string' && newLive2dUrl !== '') {
        this._live2dUrl = newLive2dUrl;
        live2dUrlConfig = newLive2dUrl;
      }
    },

    get loadVRMFile() {
      return function _loadVRMFile(file: File) {
        return loadVRMFile(skinEngine, file);
      };
    },

    get computeMouth(): SkinComputeMouthFn | undefined {
      return currentComputeMouth !== null ? currentComputeMouth : undefined;
    },
    set computeMouth(newComputeMouth: SkinComputeMouthFn | null | undefined) {
      currentComputeMouth =
        typeof newComputeMouth === 'function' ? newComputeMouth : null;
    },

    get onMounted(): SkinMountedCallback {
      return (...args: unknown[]) => {
        if (typeof onMounted === 'function') {
          return onMounted(...args);
        }
      };
    },

    get on3DError(): SkinErrorCallback {
      return (...args: Parameters<SkinErrorCallback>) => {
        if (typeof on3DError === 'function') {
          return on3DError(...args);
        }
      };
    },

    get on2DError(): SkinErrorCallback {
      return (...args: Parameters<SkinErrorCallback>) => {
        if (typeof on2DError === 'function') {
          return on2DError(...args);
        }
      };
    },

    get onVrmFileChangeFail(): SkinVRMFileFailCallback {
      return (...args: Parameters<SkinVRMFileFailCallback>) => {
        if (typeof onVrmFileChangeFail === 'function') {
          return onVrmFileChangeFail(...args);
        }
      };
    },

    get onVrmFileChangeSuccess(): SkinVRMFileSuccessCallback {
      return (...args: Parameters<SkinVRMFileSuccessCallback>) => {
        if (typeof onVrmFileChangeSuccess === 'function') {
          return onVrmFileChangeSuccess(...args);
        }
      };
    },

    emotionBlend: {
      _name: 'neutral',
      get name(): string {
        return this._name || 'neutral';
      },
      set name(newName: string) {
        const newTarget = (EMOTION_TARGET_MAP as Record<string, number>)[
          newName
        ];

        if (
          (typeof newTarget !== 'number' && newName !== 'neutral') ||
          this._name === newName
        ) {
          return;
        }

        this._name = newName;
        this.target = typeof newTarget === 'number' ? newTarget : 0;
      },
      target: 0,
      weight: 0,
      applied: ''
    },

    get has2D(): boolean {
      return typeof this.live2dUrl === 'string' && this.live2dUrl !== '';
    },

    get has3D(): boolean {
      return typeof this.vrmUrl === 'string' && this.vrmUrl !== '';
    },

    _renderer: null,
    get renderer(): Renderer2D | Renderer3D | null {
      return this._renderer;
    },
    set renderer(newRenderer: Renderer2D | Renderer3D | null) {
      this._renderer = newRenderer;
    },

    get onGestureStart(): SkinGestureCallback {
      return (...args: Parameters<SkinGestureCallback>) => {
        if (typeof onGestureStart === 'function') {
          return onGestureStart(...args);
        }
      };
    },
    get onGestureError(): SkinGestureErrorCallback {
      return (...args: Parameters<SkinGestureErrorCallback>) => {
        if (typeof onGestureError === 'function') {
          return onGestureError(...args);
        }
      };
    },
    get onGestureEnd(): SkinGestureCallback {
      return (...args: Parameters<SkinGestureCallback>) => {
        if (typeof onGestureEnd === 'function') {
          return onGestureEnd(...args);
        }
      };
    },

    get onModelChangeStart(): SkinModelChangeStartCallback {
      return (...args: Parameters<SkinModelChangeStartCallback>) => {
        if (typeof onModelChangeStart === 'function') {
          return onModelChangeStart(...args);
        }
      };
    },
    get onModelChangeEnd(): SkinModelChangeEndCallback {
      return (...args: Parameters<SkinModelChangeEndCallback>) => {
        if (typeof onModelChangeEnd === 'function') {
          return onModelChangeEnd(...args);
        }
      };
    },
    get onModelChangeError(): SkinModelChangeErrorCallback {
      return (...args: Parameters<SkinModelChangeErrorCallback>) => {
        if (typeof onModelChangeError === 'function') {
          return onModelChangeError(...args);
        }
      };
    },

    _engineMode: null,
    get engineMode(): string | null {
      return this._engineMode;
    },
    set engineMode(newEngineMode: string | null) {
      if (this.isSwitching === true || newEngineMode === this.engineMode) {
        return;
      }

      if (
        (typeof newEngineMode === 'string' && newEngineMode !== '') ||
        newEngineMode === null
      ) {
        this._engineMode = newEngineMode;

        if (typeof this.onModelChangeStart === 'function') {
          this.onModelChangeStart(newEngineMode ?? '');
        }

        (async () => {
          this.isSwitching = true;

          if (typeof this.renderer?.dispose === 'function') {
            try {
              this.renderer.dispose();
            } catch (_error) {}
            this.renderer = null;
          }
          try {
            const booted =
              newEngineMode === ENGINE_MODE_MAP.threeDimensional
                ? await bootVRM(this, this.skin3d)
                : await bootAvatar(this, this.live2dUrl);
            this.renderer = booted || null;
          } catch (error) {
            console.error(error);

            if (typeof this.onModelChangeError === 'function') {
              const normalizedError =
                error instanceof Error ? error : new Error(String(error));
              this.onModelChangeError(normalizedError);
            }
          }

          if (typeof this.onModelChangeEnd === 'function') {
            this.onModelChangeEnd(this.renderer, newEngineMode ?? '');
          }
          this.isSwitching = false;
          if (
            pendingModelReload === true &&
            (this.engineMode === ENGINE_MODE_MAP.twoDimensional ||
              this.engineMode === ENGINE_MODE_MAP.threeDimensional)
          ) {
            pendingModelReload = false;
            const reloadMode = this.engineMode;
            this._engineMode = null;
            this.engineMode = reloadMode;
          }
        })();
      }
    },

    _customUnifiedGesture: typeof gesture === 'function' ? gesture : null,

    async playGesture(
      gestureName: string,
      optionOverride?: Skin3DActionConfig
    ): Promise<void> {
      const currentMode: EngineMode | null =
        this.engineMode === ENGINE_MODE_MAP.twoDimensional
          ? '2d'
          : this.engineMode === ENGINE_MODE_MAP.threeDimensional
            ? '3d'
            : null;

      if (typeof gestureName !== 'string' || gestureName === '') {
        const error = new GestureNotFoundError(
          String(gestureName),
          currentMode
        );
        if (typeof this.onGestureError === 'function') {
          this.onGestureError(error, String(gestureName), this);
        }
        throw error;
      }

      this._gestureName = gestureName;

      // TODO: 未來擴充「正在動作中」事件與狀態（如 `SkinEngineState.isPlayingGesture`、`activeGesture`、`onGestureProgress`，並將 `onGestureEnd` 對齊至 Three.js `AnimationMixer` `finished` 與 Live2D 動作實際播完事件）。
      if (typeof this.onGestureStart === 'function') {
        this.onGestureStart(gestureName, this);
      }

      try {
        const context: SkinGestureContext = {
          mode: currentMode,
          renderer: this.renderer,
          gesture2D: (name?: string): Promise<void> | void => {
            const target =
              typeof name === 'string' && name !== '' ? name : gestureName;
            if (
              isRenderer2D(this.renderer) &&
              typeof this.renderer.playGesture === 'function'
            ) {
              return this.renderer.playGesture(target);
            }
          },
          gesture3D: (name?: string): Promise<void> | void => {
            const target =
              typeof name === 'string' && name !== '' ? name : gestureName;
            if (
              isRenderer3D(this.renderer) &&
              typeof this.renderer.playGesture === 'function'
            ) {
              return typeof optionOverride !== 'undefined'
                ? this.renderer.playGesture(target, optionOverride)
                : this.renderer.playGesture(target);
            }
          }
        };

        if (typeof this._customUnifiedGesture === 'function') {
          await this._customUnifiedGesture(this, gestureName, context);
          return;
        }

        if (currentMode === '2d') {
          await context.gesture2D(gestureName);
        } else if (currentMode === '3d') {
          await context.gesture3D(gestureName);
        }
      } catch (error) {
        const normalizedError =
          error instanceof Error ? error : new Error(String(error));
        if (typeof this.onGestureError === 'function') {
          this.onGestureError(normalizedError, gestureName, this);
        }
        throw normalizedError;
      } finally {
        if (typeof this.onGestureEnd === 'function') {
          this.onGestureEnd(gestureName, this);
        }
      }
    },

    async playTapGesture(): Promise<void> {
      const currentMode: '2d' | '3d' =
        this.engineMode === ENGINE_MODE_MAP.twoDimensional ? '2d' : '3d';
      const tapGestures = this.renderer?.TAP_GESTURES;
      let selectedGesture = '';

      if (Array.isArray(tapGestures) && tapGestures.length > 0) {
        const randomIndex = Math.floor(Math.random() * tapGestures.length);
        selectedGesture = tapGestures[randomIndex];
      } else {
        selectedGesture = currentMode === '2d' ? 'tap' : 'goodbye';
      }

      await this.playGesture(selectedGesture);
    },

    _gestureName: 'neutral',
    get gestureName(): string {
      return this._gestureName;
    },
    set gestureName(newGestureName: string) {
      if (typeof newGestureName === 'string' && newGestureName !== '') {
        this._gestureName = newGestureName;
        const gesturePromise = this.playGesture(newGestureName);
        if (gesturePromise instanceof Promise) {
          gesturePromise.catch((error: unknown) => {
            console.error(error);
          });
        }
      }
    },

    _vrmUrl: safeVrmUrl,
    get vrmUrl(): string {
      return this._vrmUrl;
    },
    set vrmUrl(newVrmUrl: string) {
      if (typeof newVrmUrl === 'string' && newVrmUrl !== '') {
        this._vrmUrl = newVrmUrl;
        vrmUrlConfig = newVrmUrl;
      }
    },

    _isSwitching: false,
    get isSwitching(): boolean {
      return this._isSwitching;
    },
    set isSwitching(newIsSwitching: boolean) {
      if (typeof newIsSwitching === 'boolean') {
        this._isSwitching = newIsSwitching;
      }
    },

    _lipIds: ['ParamMouthOpenY'],
    get lipIds(): string[] {
      return this._lipIds;
    },
    set lipIds(newLipIds: string[]) {
      if (Array.isArray(newLipIds) || newLipIds === null) {
        this._lipIds = newLipIds;
      }
    },

    _startMode: startMode || DEFAULT_START_MODE,
    get startMode(): string {
      return this._startMode;
    },
    set startMode(newStartMode: string) {
      if (typeof newStartMode === 'string' && newStartMode !== '') {
        this._startMode = newStartMode;
      }
    },

    get fitMode(): string {
      return store.getState().fitMode || DEFAULT_FIT_MODE;
    },
    set fitMode(newFitMode: string) {
      if (typeof newFitMode === 'string' && newFitMode !== '') {
        if ((Object.values(FIT_MODE_MAP) as string[]).includes(newFitMode)) {
          store.setState({ fitMode: newFitMode });
        } else {
          store.setState({ fitMode: DEFAULT_FIT_MODE });
        }
      }
    }
  };

  initSkinMode(skinEngine);

  return skinEngine;
}

export {
  resolveCascadeValue,
  resolve2DMotion,
  resolve2DExpression,
  normalize3DActionItem,
  resolve3DAction,
  resolve3DActionPool,
  resolveAll3DPools,
  type Resolved2DMotion,
  type Resolved3DAction
} from './resolver';
