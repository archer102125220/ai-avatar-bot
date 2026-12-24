import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { initSkinEngine, resolveSkinModelUrl } from '@/core/skin';
import {
  FIT_MODE_MAP,
  GENDER_MAP,
  EMOTION_TARGET_MAP,
  DEFAULT_FEMALE_2D_MODEL_URL,
  DEFAULT_FEMALE_3D_MODEL_URL,
  DEFAULT_MALE_2D_MODEL_URL,
  DEFAULT_MALE_3D_MODEL_URL,
  DEFAULT_3D_FEMALE_MODEL_ROTATION,
  DEFAULT_3D_MALE_MODEL_ROTATION
} from '@/core/constants';
import type { SkinEngine } from '@core';

describe('Unit Test: core/skin/skin-state-mutations.js (State & Parameter Updates)', () => {
  let stageEl: HTMLElement;

  beforeEach(() => {
    vi.useFakeTimers();
    stageEl = document.createElement('div');
    document.body.appendChild(stageEl);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  describe('setGender', () => {
    it('should update gender state and synchronize 2D and 3D default model assets and 3D rotation', () => {
      const engine: SkinEngine = initSkinEngine({
        stageEl,
        gender: GENDER_MAP.female
      }) as SkinEngine;
      expect(engine.gender).toBe(GENDER_MAP.female);
      expect(engine.live2dUrl).toBe(DEFAULT_FEMALE_2D_MODEL_URL);
      expect(engine.vrmUrl).toBe(DEFAULT_FEMALE_3D_MODEL_URL);
      expect(engine.skin3d.modelTransform?.rotation).toEqual(
        DEFAULT_3D_FEMALE_MODEL_ROTATION
      );

      engine.setGender(GENDER_MAP.male);
      expect(engine.getState().gender).toBe(GENDER_MAP.male);
      expect(engine.gender).toBe(GENDER_MAP.male);
      expect(engine.live2dUrl).toBe(DEFAULT_MALE_2D_MODEL_URL);
      expect(engine.vrmUrl).toBe(DEFAULT_MALE_3D_MODEL_URL);
      expect(engine.skin3d.modelTransform?.rotation).toEqual(
        DEFAULT_3D_MALE_MODEL_ROTATION
      );

      engine.setGender(GENDER_MAP.female);
      expect(engine.getState().gender).toBe(GENDER_MAP.female);
      expect(engine.gender).toBe(GENDER_MAP.female);
      expect(engine.skin3d.modelTransform?.rotation).toEqual(
        DEFAULT_3D_FEMALE_MODEL_ROTATION
      );
    });

    it('should preserve custom modelTransform.rotation when switching gender and reload active engine when idle', () => {
      const onModelChangeStart = vi.fn();
      const customRotation = { x: 0, y: 1.57, z: 0 };
      const engine: SkinEngine = initSkinEngine({
        stageEl,
        gender: GENDER_MAP.male,
        skin3d: {
          modelTransform: {
            rotation: customRotation
          }
        },
        onModelChangeStart
      }) as SkinEngine;

      expect(engine.skin3d.modelTransform?.rotation).toEqual(customRotation);

      // Simulate idle state after initial boot completes
      engine.isSwitching = false;
      onModelChangeStart.mockClear();

      engine.setGender(GENDER_MAP.female);
      expect(engine.skin3d.modelTransform?.rotation).toEqual(customRotation);
      expect(onModelChangeStart).toHaveBeenCalledTimes(1);

      // Updating rotation via setSkin3d should also be preserved across subsequent setGender calls
      const runtimeCustomRotation = { x: 0.1, y: 2.0, z: 0 };
      engine.setSkin3d({
        modelTransform: {
          rotation: runtimeCustomRotation
        }
      });
      engine.setGender(GENDER_MAP.male);
      expect(engine.skin3d.modelTransform?.rotation).toEqual(
        runtimeCustomRotation
      );
    });

    it('should early-return on same gender, protect custom single-string URLs without reloading, and support { female, male } JSON URL maps', () => {
      // Pure helper check
      expect(
        resolveSkinModelUrl(
          'https://cdn.example.com/fixed.model3.json',
          GENDER_MAP.male,
          () => DEFAULT_MALE_2D_MODEL_URL
        )
      ).toBe('https://cdn.example.com/fixed.model3.json');
      expect(
        resolveSkinModelUrl(
          { female: '/f.vrm' },
          GENDER_MAP.male,
          () => DEFAULT_MALE_3D_MODEL_URL
        )
      ).toBe(DEFAULT_MALE_3D_MODEL_URL);

      // 1. Custom single-string live2dUrl is preserved across setGender() without reloading 2D renderer
      const onModelChangeStartSingle = vi.fn();
      const singleUrlEngine = initSkinEngine({
        stageEl,
        gender: GENDER_MAP.female,
        startMode: '2d',
        live2dUrl: 'https://cdn.example.com/custom.model3.json',
        onModelChangeStart: onModelChangeStartSingle
      }) as SkinEngine;

      singleUrlEngine.isSwitching = false;
      onModelChangeStartSingle.mockClear();

      // Same-gender early return
      singleUrlEngine.setGender(GENDER_MAP.female);
      expect(onModelChangeStartSingle).not.toHaveBeenCalled();

      // Switch to male -> custom live2dUrl preserved, 2D renderer NOT reloaded
      singleUrlEngine.setGender(GENDER_MAP.male);
      expect(singleUrlEngine.gender).toBe(GENDER_MAP.male);
      expect(singleUrlEngine.live2dUrl).toBe(
        'https://cdn.example.com/custom.model3.json'
      );
      expect(singleUrlEngine.vrmUrl).toBe(DEFAULT_MALE_3D_MODEL_URL);
      expect(onModelChangeStartSingle).not.toHaveBeenCalled();

      // 2. JSON map { female, male } updates URL and reloads active renderer on gender switch
      const onModelChangeStartJson = vi.fn();
      const jsonUrlEngine = initSkinEngine({
        stageEl,
        gender: GENDER_MAP.female,
        startMode: '2d',
        live2dUrl: {
          female: '/models/female.model3.json',
          male: '/models/male.model3.json'
        },
        vrmUrl: {
          male: '/models/male.vrm'
        },
        onModelChangeStart: onModelChangeStartJson
      }) as SkinEngine;

      expect(jsonUrlEngine.live2dUrl).toBe('/models/female.model3.json');
      expect(jsonUrlEngine.vrmUrl).toBe(DEFAULT_FEMALE_3D_MODEL_URL);

      jsonUrlEngine.isSwitching = false;
      onModelChangeStartJson.mockClear();

      jsonUrlEngine.setGender(GENDER_MAP.male);
      expect(jsonUrlEngine.live2dUrl).toBe('/models/male.model3.json');
      expect(jsonUrlEngine.vrmUrl).toBe('/models/male.vrm');
      expect(onModelChangeStartJson).toHaveBeenCalledTimes(1);

      jsonUrlEngine.isSwitching = false;
      onModelChangeStartJson.mockClear();

      jsonUrlEngine.setGender(GENDER_MAP.female);
      expect(jsonUrlEngine.live2dUrl).toBe('/models/female.model3.json');
      expect(jsonUrlEngine.vrmUrl).toBe(DEFAULT_FEMALE_3D_MODEL_URL);
      expect(onModelChangeStartJson).toHaveBeenCalledTimes(1);

      // 3. Runtime public setter locks custom URL against subsequent setGender()
      jsonUrlEngine.isSwitching = false;
      onModelChangeStartJson.mockClear();
      jsonUrlEngine.live2dUrl = '/models/runtime-locked.model3.json';
      jsonUrlEngine.setGender(GENDER_MAP.male);
      expect(jsonUrlEngine.live2dUrl).toBe(
        '/models/runtime-locked.model3.json'
      );
      expect(onModelChangeStartJson).not.toHaveBeenCalled();
    });
  });

  describe('setFitMode', () => {
    it('should update fitMode in state store when valid FIT_MODE is provided', () => {
      const engine: SkinEngine = initSkinEngine({
        stageEl,
        fitMode: FIT_MODE_MAP.HALF
      }) as SkinEngine;
      expect(engine.fitMode).toBe(FIT_MODE_MAP.HALF);

      engine.setFitMode(FIT_MODE_MAP.FULL);
      expect(engine.getState().fitMode).toBe(FIT_MODE_MAP.FULL);
      expect(engine.fitMode).toBe(FIT_MODE_MAP.FULL);

      // 無效模式應被忽略
      engine.setFitMode('invalid-mode');
      expect(engine.getState().fitMode).toBe(FIT_MODE_MAP.FULL);
    });
  });

  describe('setSkin2d', () => {
    it('should deeply merge partial 2D configuration including mode overrides', () => {
      const engine: SkinEngine = initSkinEngine({
        stageEl,
        skin2d: { zoom: 1.5, offsetX: 10 }
      }) as SkinEngine;

      engine.setSkin2d({
        offsetY: 25,
        anchor: { x: 0.5, y: 0.8 },
        half: { zoom: 2.2 }
      });

      const updated = engine.skin2d;
      expect(updated.zoom).toBe(1.5);
      expect(updated.offsetX).toBe(10);
      expect(updated.offsetY).toBe(25);
      expect(updated.anchor).toEqual({ x: 0.5, y: 0.8 });
      expect(updated.half?.zoom).toBe(2.2);
    });
  });

  describe('setSkin3d', () => {
    it('should deeply merge partial 3D camera and model spatial configurations', () => {
      const engine: SkinEngine = initSkinEngine({ stageEl }) as SkinEngine;

      engine.setSkin3d({
        camera: { fov: 35, near: 0.05 },
        modelTransform: { position: { x: 0, y: -0.5, z: 0 }, scale: 1.2 },
        pointerLook: false
      });

      const updated = engine.skin3d;
      expect(updated.camera?.fov).toBe(35);
      expect(updated.camera?.near).toBe(0.05);
      expect(updated.modelTransform?.position).toEqual({ x: 0, y: -0.5, z: 0 });
      expect(updated.modelTransform?.scale).toBe(1.2);
      expect(updated.pointerLook).toBe(false);
    });
  });

  describe('setEmotion & setIsSpeaking (Auto-restore Lifecycle)', () => {
    it('should set emotion, trigger target weight, and auto-restore to neutral after 3 seconds if not speaking', () => {
      const engine: SkinEngine = initSkinEngine({ stageEl }) as SkinEngine;
      expect(engine.getState().emotion).toBe('neutral');

      engine.setEmotion('happy');
      expect(engine.getState().emotion).toBe('happy');
      expect(engine.emotionBlend?.name).toBe('happy');
      expect(engine.emotionBlend?.target).toBe(EMOTION_TARGET_MAP.happy);

      // 前進 2.9 秒：仍為 happy
      vi.advanceTimersByTime(2900);
      expect(engine.getState().emotion).toBe('happy');

      // 前進至 3.0 秒：自動恢復 neutral
      vi.advanceTimersByTime(200);
      expect(engine.getState().emotion).toBe('neutral');
    });

    it('should maintain emotion while speaking and restore immediately when speaking ends', () => {
      const engine: SkinEngine = initSkinEngine({ stageEl }) as SkinEngine;

      engine.setIsSpeaking(true);
      engine.setEmotion('surprised');

      // 說話中超過 3 秒不應被自動恢復中性
      vi.advanceTimersByTime(4000);
      expect(engine.getState().emotion).toBe('surprised');

      // 說話結束立即復原
      engine.setIsSpeaking(false);
      expect(engine.getState().emotion).toBe('neutral');
    });
  });

  describe('computeMouth and Property Setters', () => {
    it('should return undefined when computeMouth is omitted and allow dynamic binding/clearing via setter (P4 4-A)', async () => {
      const engine: SkinEngine = initSkinEngine({
        stageEl
      }) as SkinEngine;

      expect(engine.computeMouth).toBeUndefined();

      const dynamicFn = vi.fn().mockReturnValue(0.62);
      engine.computeMouth = dynamicFn;
      expect(engine.computeMouth).toBe(dynamicFn);
      expect(await engine.computeMouth?.(engine)).toBe(0.62);
      expect(dynamicFn).toHaveBeenCalledWith(engine);

      engine.computeMouth = undefined;
      expect(engine.computeMouth).toBeUndefined();

      engine.computeMouth = dynamicFn;
      expect(engine.computeMouth).toBe(dynamicFn);
      (engine as unknown as { computeMouth: null }).computeMouth = null;
      expect(engine.computeMouth).toBeUndefined();
    });

    it('should bind custom computeMouth function and evaluate amplitude', async () => {
      const computeMouthMock = vi.fn().mockReturnValue(0.75);
      const engine: SkinEngine = initSkinEngine({
        stageEl,
        computeMouth: computeMouthMock
      }) as SkinEngine;

      const val = await engine.computeMouth?.(engine);
      expect(val).toBe(0.75);
      expect(computeMouthMock).toHaveBeenCalledWith(engine);
    });

    it('should handle isSwitching, lipIds, startMode, fitMode, vrmUrl, engineMode setters and edge branches', () => {
      const engine: SkinEngine = initSkinEngine({ stageEl }) as SkinEngine;

      expect(typeof engine.isSwitching).toBe('boolean');
      engine.isSwitching = true;
      expect(engine.isSwitching).toBe(true);
      engine.isSwitching = false;
      expect(engine.isSwitching).toBe(false);
      // 非 boolean 應被忽略
      (engine as unknown as { isSwitching: unknown }).isSwitching = 'invalid';
      expect(engine.isSwitching).toBe(false);
      (engine as unknown as { isSwitching: unknown }).isSwitching = null;
      expect(engine.isSwitching).toBe(false);

      expect(engine.lipIds).toEqual(['ParamMouthOpenY']);
      engine.lipIds = ['ParamA', 'ParamI'];
      expect(engine.lipIds).toEqual(['ParamA', 'ParamI']);
      // 非陣列且非 null 應被忽略
      (engine as unknown as { lipIds: unknown }).lipIds = 'invalid';
      expect(engine.lipIds).toEqual(['ParamA', 'ParamI']);
      engine.lipIds = null as unknown as string[];
      expect(engine.lipIds).toBeNull();

      expect(engine.startMode).toBe('2d');
      engine.startMode = '3d';
      expect(engine.startMode).toBe('3d');
      // 空字串或非字串應被忽略
      engine.startMode = '';
      expect(engine.startMode).toBe('3d');
      (engine as unknown as { startMode: unknown }).startMode = 123;
      expect(engine.startMode).toBe('3d');

      // vrmUrl setter
      const prevVrm = engine.vrmUrl;
      engine.vrmUrl = '';
      expect(engine.vrmUrl).toBe(prevVrm);
      (engine as unknown as { vrmUrl: unknown }).vrmUrl = 123;
      expect(engine.vrmUrl).toBe(prevVrm);
      engine.vrmUrl = 'https://example.com/custom.vrm';
      expect(engine.vrmUrl).toBe('https://example.com/custom.vrm');

      // engineMode setter guard (空字串應被忽略)
      const currentMode = engine.engineMode;
      engine.engineMode = '' as unknown as null;
      expect(engine.engineMode).toBe(currentMode);

      engine.fitMode = FIT_MODE_MAP.HALF;
      expect(engine.fitMode).toBe(FIT_MODE_MAP.HALF);
      engine.fitMode = 'unknown_fit' as unknown as typeof FIT_MODE_MAP.FULL;
      expect(engine.fitMode).toBe(FIT_MODE_MAP.FULL); // DEFAULT_FIT_MODE is full
    });

    it('should invoke onVrmFileChangeFail, onVrmFileChangeSuccess and handle emotionBlend.name branch conditions', () => {
      const onVrmFileChangeFail = vi.fn();
      const onVrmFileChangeSuccess = vi.fn();

      const engine: SkinEngine = initSkinEngine({
        stageEl,
        onVrmFileChangeFail,
        onVrmFileChangeSuccess
      }) as SkinEngine;

      const mockError = new Error('VRM file invalid');
      engine.onVrmFileChangeFail?.(mockError);
      expect(onVrmFileChangeFail).toHaveBeenCalledWith(mockError);

      engine.onVrmFileChangeSuccess?.('blob:http://localhost/new_vrm');
      expect(onVrmFileChangeSuccess).toHaveBeenCalledWith(
        'blob:http://localhost/new_vrm'
      );

      // Test emotionBlend.name branches
      expect(engine.emotionBlend?.name).toBe('neutral');
      // 1. same name
      if (engine.emotionBlend) {
        engine.emotionBlend.name = 'neutral';
        expect(engine.emotionBlend.target).toBe(0);

        // 2. valid target emotion
        engine.emotionBlend.name = 'happy';
        expect(engine.emotionBlend.name).toBe('happy');
        expect(engine.emotionBlend.target).toBe(EMOTION_TARGET_MAP.happy);

        // 3. invalid emotion name (not in map and not neutral)
        engine.emotionBlend.name = 'non_existent_emo';
        expect(engine.emotionBlend.name).toBe('happy');

        // 4. reset back to neutral
        engine.emotionBlend.name = 'neutral';
        expect(engine.emotionBlend.name).toBe('neutral');
        expect(engine.emotionBlend.target).toBe(0);

        // 5. fallback to 'neutral' when _name is empty
        (engine.emotionBlend as unknown as { _name: string })._name = '';
        expect(engine.emotionBlend.name).toBe('neutral');
      }
    });
  });
});
